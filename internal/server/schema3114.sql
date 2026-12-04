CREATE TABLE IF NOT EXISTS notification_receipts (
 user_id bigint NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 kind text NOT NULL,
 event_key text NOT NULL,
 PRIMARY KEY (user_id,kind,event_key)
);
CREATE TABLE IF NOT EXISTS notification_preferences (
 user_id bigint PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
 options jsonb NOT NULL DEFAULT '{}' CHECK (jsonb_typeof(options)='object')
);

-- Receipts survive inbox deletion so retries cannot recreate dismissed items.
CREATE OR REPLACE FUNCTION aj_notice(recipient bigint, category text, event_key text, severity text, title text, payload jsonb)
RETURNS boolean LANGUAGE plpgsql AS $$
DECLARE queued boolean;
BEGIN
 WITH receipt AS (
  INSERT INTO notification_receipts(user_id,kind,event_key)
  SELECT id,category,event_key FROM users WHERE id=recipient AND NOT is_bot
  ON CONFLICT DO NOTHING RETURNING user_id
 ), notification AS (
  INSERT INTO notifications(user_id,kind,level,message,data)
  SELECT user_id,category,severity,title,COALESCE(payload,'{}'::jsonb) FROM receipt RETURNING true
 )
 SELECT EXISTS(SELECT 1 FROM notification) INTO queued;
 RETURN queued;
END $$;

CREATE OR REPLACE FUNCTION aj_company_notice(company bigint, permission text, category text, event_key text, severity text, title text, payload jsonb)
RETURNS void LANGUAGE plpgsql AS $$
BEGIN
 PERFORM aj_notice(u.id,category,event_key,severity,title,payload)
 FROM users u JOIN companies c ON c.id=u.company_id
 LEFT JOIN company_roles r ON r.id=u.company_role AND r.company_id=c.id
 WHERE c.id=company AND NOT u.is_bot
 AND (u.id=c.owner_id OR permission<>'' AND COALESCE(r.permissions,'[]'::jsonb)?permission)
 ORDER BY u.id;
END $$;

CREATE OR REPLACE FUNCTION aj_notice_transition() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
 body jsonb;
 event_id text;
 label text;
 row_user bigint;
 added jsonb;
 removed jsonb;
 previous jsonb;
 next_permissions jsonb;
BEGIN
 event_id := txid_current()::text;
 CASE TG_TABLE_NAME
 WHEN 'deliveries' THEN
  IF OLD.status IS NOT DISTINCT FROM NEW.status THEN RETURN NEW; END IF;
  body := jsonb_build_object('delivery',NEW.id,'status',NEW.status,'ship',NEW.ship_id,'carrier',NEW.carrier,
          'deadline',NEW.deadline,'resource',NEW.resource,'quantity',NEW.quantity);
  IF OLD.status='open' AND NEW.status='carrying' THEN
   PERFORM aj_notice(NEW.owner,'delivery_accepted',NEW.id::text,'success',
    format('Заказ доставки №%s принят. Срок: %s UTC',NEW.id,to_char(NEW.deadline AT TIME ZONE 'UTC','YYYY-MM-DD HH24:MI')),
    body||jsonb_build_object('star',NEW.to_star,'station',NEW.to_station));
  ELSIF NEW.status='expired' AND OLD.status IN ('open','carrying') THEN
   IF OLD.status='open' THEN
    PERFORM aj_notice(NEW.owner,'delivery_expired',NEW.id::text,'warning',
     format('Заказ №%s истёк. Груз возвращён на исходный склад, %s кр. зачислены',NEW.id,NEW.reward),
     body||jsonb_build_object('star',NEW.from_star,'station',NEW.from_station,'refund',NEW.reward,'cargo_returned',true));
   ELSE
    PERFORM aj_notice(NEW.owner,'delivery_expired',NEW.id::text,'warning',
     format('Срок доставки №%s истёк. Возвращено %s кр., получено обеспечение %s кр.',NEW.id,NEW.reward,NEW.collateral),
     body||jsonb_build_object('refund',NEW.reward,'collateral_received',NEW.collateral));
    PERFORM aj_notice(NEW.carrier,'delivery_expired',NEW.id::text,'warning',
     format('Вы просрочили доставку №%s. Потеряно обеспечение %s кр.',NEW.id,NEW.collateral),
     body||jsonb_build_object('collateral_lost',NEW.collateral));
   END IF;
  END IF;
 WHEN 'sell_orders' THEN
  IF NEW.quantity < OLD.quantity AND current_setting('cosmos.reason',true)='order_buy' THEN
   body := jsonb_build_object('order',NEW.id,'quantity',OLD.quantity-NEW.quantity,'remaining',NEW.quantity,
    'resource',NEW.resource,'star',NEW.star,'station',NEW.station,'credited',(OLD.quantity-NEW.quantity)*NEW.price);
   label := format('Ордер №%s: продано %s, начислено %s кр. Остаток %s',NEW.id,OLD.quantity-NEW.quantity,(OLD.quantity-NEW.quantity)*NEW.price,NEW.quantity);
   IF NEW.quantity=0 THEN
    PERFORM aj_notice(NEW.seller,'market_sale',NEW.id::text||':0','success',label,body);
   ELSE
    -- The order row already serializes fills. Use an individual receipt for
    -- each fill and fold it into an unread digest for the same order.
    WITH claimed AS (
     INSERT INTO notification_receipts(user_id,kind,event_key)
     SELECT id,'market_sale',NEW.id::text||':'||NEW.quantity FROM users WHERE id=NEW.seller AND NOT is_bot
     ON CONFLICT DO NOTHING RETURNING user_id
    ), existing AS (
     SELECT n.id,n.user_id,(n.data->>'quantity')::bigint+(OLD.quantity-NEW.quantity) AS quantity,
      (n.data->>'credited')::bigint+(OLD.quantity-NEW.quantity)*NEW.price AS credited
     FROM notifications n JOIN claimed c ON c.user_id=n.user_id WHERE n.kind='market_sale' AND NOT n.seen
       AND n.data->>'order'=NEW.id::text AND (n.data->>'remaining')::int>0 AND n.created_at>now()-interval '30 minutes'
     ORDER BY n.id DESC LIMIT 1
    ), revised AS (
     UPDATE notifications n SET data=body||jsonb_build_object('quantity', e.quantity,'credited',e.credited),
      message=format('Ордер №%s: продано %s, начислено %s кр. Остаток %s',NEW.id,e.quantity,e.credited,NEW.quantity)
     FROM existing e WHERE n.id=e.id AND NOT n.seen RETURNING n.user_id
    )
    INSERT INTO notifications(user_id,kind,level,message,data)
    SELECT user_id,'market_sale','success',label,body FROM claimed
    WHERE NOT EXISTS(SELECT 1 FROM revised);
   END IF;
  END IF;
 WHEN 'company_requests' THEN
  body := jsonb_build_object('request',NEW.id,'company',NEW.company_id,'applicant',NEW.user_id);
  IF NEW.kind='application' THEN
   PERFORM aj_company_notice(NEW.company_id,'manage','company_application',NEW.id::text,'success','Поступила заявка в корпорацию',body);
  ELSE
   PERFORM aj_notice(NEW.user_id,'company_invitation',NEW.id::text,'success','Получено приглашение в корпорацию',body);
  END IF;
 WHEN 'companies' THEN
  IF TG_OP='DELETE' THEN
   -- The application snapshots members before clearing company_id.
   RETURN OLD;
  END IF;
  IF OLD.owner_id IS DISTINCT FROM NEW.owner_id AND OLD.owner_id IS NOT NULL AND NEW.owner_id IS NOT NULL THEN
   body := jsonb_build_object('company',NEW.id,'old_owner',OLD.owner_id,'new_owner',NEW.owner_id);
   PERFORM aj_notice(NEW.owner_id,'company_owner',event_id||':'||NEW.id,'warning','Вы стали владельцем корпорации',body);
   PERFORM aj_notice(OLD.owner_id,'company_owner',event_id||':'||NEW.id,'warning','Владение корпорацией передано',body);
  END IF;
 WHEN 'company_roles' THEN
  IF TG_OP='DELETE' THEN next_permissions := '[]'::jsonb; ELSE next_permissions := NEW.permissions; END IF;
  SELECT COALESCE(jsonb_agg(p),'[]'::jsonb) INTO removed FROM jsonb_array_elements_text(OLD.permissions) p WHERE NOT next_permissions?p;
  SELECT COALESCE(jsonb_agg(p),'[]'::jsonb) INTO added FROM jsonb_array_elements_text(next_permissions) p WHERE NOT OLD.permissions?p;
  IF removed<>'[]'::jsonb OR added<>'[]'::jsonb THEN
   body := jsonb_build_object('company',OLD.company_id,'role',OLD.id,'added',added,'removed',removed);
   label := CASE WHEN removed<>'[]'::jsonb THEN 'Отозваны корпоративные полномочия' ELSE 'Выданы корпоративные полномочия' END;
   PERFORM aj_notice(id,'company_permissions',event_id||':'||OLD.company_id,
    CASE WHEN removed<>'[]'::jsonb THEN 'warning' ELSE 'success' END,label,body)
   FROM users WHERE company_id=OLD.company_id AND company_role=OLD.id ORDER BY id;
  END IF;
  IF TG_OP='DELETE' THEN RETURN OLD; END IF;
 WHEN 'users' THEN
  IF NEW.is_bot THEN RETURN NEW; END IF;
  IF NEW.company_role IS DISTINCT FROM OLD.company_role THEN
   SELECT COALESCE((SELECT permissions FROM company_roles WHERE id=OLD.company_role),'[]'::jsonb),
          COALESCE((SELECT permissions FROM company_roles WHERE id=NEW.company_role),'[]'::jsonb) INTO previous,next_permissions;
   SELECT COALESCE(jsonb_agg(p),'[]'::jsonb) INTO removed FROM jsonb_array_elements_text(previous) p WHERE NOT next_permissions?p;
   SELECT COALESCE(jsonb_agg(p),'[]'::jsonb) INTO added FROM jsonb_array_elements_text(next_permissions) p WHERE NOT previous?p;
   IF removed<>'[]'::jsonb OR added<>'[]'::jsonb THEN
    body := jsonb_build_object('company',COALESCE(NEW.company_id,OLD.company_id),'added',added,'removed',removed);
    PERFORM aj_notice(NEW.id,'company_permissions',event_id||':'||COALESCE(NEW.company_id,OLD.company_id),
      CASE WHEN removed<>'[]'::jsonb THEN 'warning' ELSE 'success' END,
      CASE WHEN removed<>'[]'::jsonb THEN 'Отозваны корпоративные полномочия' ELSE 'Выданы корпоративные полномочия' END,body);
   END IF;
  END IF;
  IF OLD.company_id IS NOT NULL AND NEW.company_id IS NULL AND current_setting('cosmos.reason',true)='company_leave' THEN
   PERFORM aj_company_notice(OLD.company_id,'manage','company_member_left',event_id||':'||NEW.id,'success','Участник покинул корпорацию',
     jsonb_build_object('company',OLD.company_id,'member',NEW.id));
  END IF;
  IF NEW.role IS DISTINCT FROM OLD.role OR NEW.password_hash IS DISTINCT FROM OLD.password_hash THEN
   PERFORM aj_notice(NEW.id,'account_security',event_id,'warning','Администратор изменил параметры безопасности аккаунта. Прежние сеансы завершены',
    jsonb_build_object('role_changed',NEW.role IS DISTINCT FROM OLD.role,'password_reset',NEW.password_hash IS DISTINCT FROM OLD.password_hash));
  END IF;
  IF current_setting('cosmos.reason',true)='admin_adjustment'
    AND (NEW.credits,NEW.xp,NEW.level,NEW.username) IS DISTINCT FROM (OLD.credits,OLD.xp,OLD.level,OLD.username) THEN
   PERFORM aj_notice(NEW.id,'account_adjusted',event_id,'warning','Администратор изменил данные аккаунта',
    jsonb_build_object('credits_delta',NEW.credits-OLD.credits,'xp_delta',NEW.xp-OLD.xp,'level',NEW.level,'name',NEW.username));
  END IF;
  IF NEW.level<1000000 AND NEW.xp>=NEW.level::bigint*100 AND NEW.credits>=NEW.level::bigint*100
    AND (OLD.level<>NEW.level OR OLD.xp<NEW.level::bigint*100 OR OLD.credits<NEW.level::bigint*100)
    AND COALESCE((SELECT options->>'milestones' FROM notification_preferences WHERE user_id=NEW.id),'false')='true' THEN
   PERFORM aj_notice(NEW.id,'profile_upgrade',NEW.level::text,'success','Доступно повышение уровня',jsonb_build_object('level',NEW.level+1));
  END IF;
 WHEN 'company_finance' THEN
  IF NEW.reason IN ('company_withdraw','company_deposit') THEN
   PERFORM aj_company_notice(NEW.company_id,'finance','company_finance',NEW.id::text,
    CASE WHEN NEW.amount<0 THEN 'warning' ELSE 'success' END,
    format('Казна корпорации: %s кр.',NEW.amount),jsonb_build_object('company',NEW.company_id,'transaction',NEW.id,'amount',NEW.amount));
  END IF;
 WHEN 'company_projects' THEN
  IF TG_OP='INSERT' AND NEW.status='active' THEN
   PERFORM aj_company_notice(NEW.company_id,'projects','company_project_started',NEW.id::text,'success','Создан корпоративный проект',
    jsonb_build_object('company',NEW.company_id,'project',NEW.id,'star',NEW.star,'station',NEW.station));
  ELSIF TG_OP='UPDATE' AND NEW.status='complete' AND OLD.status IS DISTINCT FROM NEW.status THEN
   body := jsonb_build_object('company',NEW.company_id,'project',NEW.id,'star',NEW.star,'station',NEW.station,'project_kind',NEW.kind);
   PERFORM aj_company_notice(NEW.company_id,'projects','project_complete',NEW.id::text,'success',
    format('Корпоративный проект «%s» завершён',NEW.name),body);
   PERFORM aj_notice(uid,'project_complete',NEW.id::text,'success',format('Корпоративный проект «%s» завершён',NEW.name),body)
    FROM (SELECT NEW.created_by AS uid UNION SELECT user_id FROM project_contributions WHERE project_id=NEW.id) recipients
    ORDER BY uid;
  ELSIF TG_OP='UPDATE' AND NEW.status='active' AND NEW.contributed IS DISTINCT FROM OLD.contributed THEN
   IF NOT EXISTS (SELECT 1 FROM jsonb_each_text(NEW.required) r WHERE COALESCE((NEW.contributed->>r.key)::int,0)*2<r.value::int)
     AND EXISTS (SELECT 1 FROM jsonb_each_text(OLD.required) r WHERE COALESCE((OLD.contributed->>r.key)::int,0)*2<r.value::int) THEN
    PERFORM aj_company_notice(NEW.company_id,'projects','company_project_half',NEW.id::text,'success',
     'Собрана половина ресурсов корпоративного проекта',jsonb_build_object('company',NEW.company_id,'project',NEW.id,'required',NEW.required,'contributed',NEW.contributed));
   END IF;
  END IF;
 WHEN 'planet_projects' THEN
  IF OLD.status IS NOT DISTINCT FROM NEW.status OR NEW.status NOT IN ('building','cancelled','expired') THEN RETURN NEW; END IF;
  label := CASE NEW.status WHEN 'building' THEN 'Началось строительство колонии'
   WHEN 'expired' THEN 'Срок финансирования колонии истёк' ELSE 'Проект колонии отменён' END;
  body := jsonb_build_object('project',NEW.id,'surface',NEW.surface,'sector',NEW.sector,'status',NEW.status,'build_ticks',NEW.build_ticks);
  PERFORM aj_company_notice(NEW.owner_company,'colonize','colony_'||NEW.status,NEW.id::text,'success',label,body);
  PERFORM aj_notice(uid,'colony_'||NEW.status,NEW.id::text,
   CASE WHEN NEW.status='building' THEN 'success' ELSE 'warning' END,label,body)
  FROM (SELECT NEW.initiator AS uid UNION SELECT NEW.owner_user UNION
        SELECT actor FROM planet_contributions WHERE project=NEW.id AND NOT admin_grant) recipients ORDER BY uid;
 WHEN 'planet_refunds' THEN
  SELECT claimed::int INTO row_user FROM planet_refunds WHERE id=NEW.id;
  IF NOT FOUND THEN RETURN NEW; END IF;
  label := CASE WHEN row_user=1 THEN 'Возврат колониального взноса зачислен' ELSE 'Колониальный взнос ожидает получения' END;
  PERFORM aj_notice(NEW.user_id,CASE WHEN row_user=1 THEN 'colony_refund_paid' ELSE 'colony_refund_pending' END,
   NEW.id::text,CASE WHEN row_user=1 THEN 'success' ELSE 'warning' END,
   format('%s: %s × %s',label,NEW.resource,NEW.amount),
   jsonb_build_object('refund',NEW.id,'contribution',NEW.contribution,'resource',NEW.resource,'quantity',NEW.amount,'star',NEW.star,'station',NEW.station));
 WHEN 'player_ideas' THEN
  IF OLD.status IS DISTINCT FROM NEW.status THEN
   label := CASE NEW.status WHEN 'approved' THEN 'Ваше предложение одобрено'
    WHEN 'rejected' THEN 'Ваше предложение отклонено' ELSE 'Ваше предложение возвращено на рассмотрение' END;
   PERFORM aj_notice(NEW.user_id,'idea_reviewed',event_id||':'||NEW.id,'success',label,
    jsonb_build_object('idea',NEW.id,'status',NEW.status));
  END IF;
 WHEN 'aj_discovery_objects' THEN
  IF NEW.kind='system' AND OLD.claim_state='unclaimed' AND NEW.claim_state='claimed' THEN
   PERFORM aj_notice(NEW.discoverer_id,'discovery_naming',NEW.star_id::text,'success','Вы получили право дать имя системе',
    jsonb_build_object('star',NEW.star_id));
  END IF;
 WHEN 'aj_discovery_name_history' THEN
  IF NEW.actor_source='admin' AND NEW.old_name IS DISTINCT FROM NEW.new_name THEN
   SELECT discoverer_id INTO row_user FROM aj_discovery_objects WHERE kind=NEW.kind AND star_id=NEW.star_id AND planet_id=NEW.planet_id;
   PERFORM aj_notice(row_user,'discovery_name_corrected',NEW.operation_id::text,'warning','Администратор исправил название открытого объекта',
    jsonb_build_object('star',NEW.star_id,'planet',NEW.planet_id,'old_name',NEW.old_name,'new_name',NEW.new_name));
  END IF;
 WHEN 'aj_colony_name_history' THEN
  IF NEW.actor_source='corporate_manager' AND NEW.old_name IS DISTINCT FROM NEW.new_name THEN
   SELECT owner_company INTO row_user FROM planet_colonies WHERE id=NEW.colony_id;
   PERFORM aj_notice(u.id,'colony_renamed',NEW.operation_id::text,'success',
    format('Колония «%s» переименована в «%s»',NEW.old_name,NEW.new_name),jsonb_build_object('colony',NEW.colony_id))
   FROM users u JOIN companies c ON c.id=u.company_id
   LEFT JOIN company_roles r ON r.id=u.company_role AND r.company_id=c.id
   WHERE c.id=row_user AND u.id IS DISTINCT FROM NEW.actor_id AND (u.id=c.owner_id OR COALESCE(r.permissions,'[]')?'colonize')
   ORDER BY u.id;
  END IF;
 WHEN 'admin_log' THEN
  IF NEW.action='resource_grant' THEN
   body := NEW.data - 'before' - 'after' - 'user';
   IF NEW.data->>'target'='company' THEN
    PERFORM aj_company_notice((NEW.data->>'company')::bigint,'warehouse','resource_granted',NEW.id::text,'success','Администратор выдал ресурсы корпорации',body);
   ELSE
    PERFORM aj_notice((NEW.data->>'user')::bigint,'resource_granted',NEW.id::text,'success',
     format('Администратор выдал ресурсы: %s × %s',body->>'resource',body->>'quantity'),body);
   END IF;
  ELSIF NEW.action IN ('galaxy_update','galaxy_delete','gameplay') OR
        (NEW.action='planet_surface_reset' AND NEW.data->>'result'='success') THEN
   PERFORM aj_notice(id,'world_admin_change',NEW.id::text,'success','Применено административное изменение мира',
    jsonb_build_object('operation',NEW.action,'audit',NEW.id)) FROM users WHERE role='admin' ORDER BY id;
  END IF;
 WHEN 'planet_transfer_controls' THEN
  IF OLD.reserved_ship IS NOT NULL AND NEW.reserved_ship IS NULL AND OLD.revoke_requested_at IS NOT NULL THEN
   PERFORM aj_notice(NEW.user_id,'planet_ship_released',OLD.generation::text,'success','Корабль снова доступен',
    jsonb_build_object('ship',OLD.reserved_ship));
  END IF;
 ELSE NULL;
 END CASE;
 RETURN NEW;
END $$;

DO $$
DECLARE hook record;
BEGIN
 FOR hook IN SELECT * FROM (VALUES
 ('deliveries','AFTER UPDATE OF status'),('sell_orders','AFTER UPDATE OF quantity'),
 ('company_requests','AFTER INSERT'),('companies','AFTER UPDATE OF owner_id'),
 ('company_roles','BEFORE UPDATE OF permissions OR DELETE'),
 ('users','AFTER UPDATE OF company_role,company_id,role,password_hash,xp,level,credits,username'),
 ('company_finance','AFTER INSERT'),('company_projects','AFTER INSERT OR UPDATE OF status,contributed'),
 ('planet_projects','AFTER UPDATE OF status'),('player_ideas','AFTER UPDATE OF status'),
 ('aj_discovery_objects','AFTER UPDATE OF claim_state'),('aj_discovery_name_history','AFTER INSERT'),
 ('aj_colony_name_history','AFTER INSERT'),('admin_log','AFTER INSERT'),
 ('planet_transfer_controls','AFTER UPDATE OF reserved_ship')
 ) AS x(relation,timing) LOOP
  EXECUTE format('DROP TRIGGER IF EXISTS aj_notification_transition ON %I',hook.relation);
  EXECUTE format('CREATE TRIGGER aj_notification_transition %s ON %I FOR EACH ROW EXECUTE FUNCTION aj_notice_transition()',hook.timing,hook.relation);
 END LOOP;
END $$;
DROP TRIGGER IF EXISTS aj_notification_refund ON planet_refunds;
CREATE CONSTRAINT TRIGGER aj_notification_refund AFTER INSERT OR UPDATE ON planet_refunds
 DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION aj_notice_transition();

-- Keep the event journal. Events with dedicated recipient/transition rules
-- are sent by the producer instead of the legacy journal projection.
CREATE OR REPLACE FUNCTION event_notification() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE title text; payload jsonb := NEW.data;
BEGIN
 IF NEW.kind='arrival' THEN
  IF payload->>'result'='waypoint_arrived' THEN RETURN NEW; END IF;
  IF payload->>'result' <> 'rescue_arrived' AND EXISTS(SELECT 1 FROM automation_tasks
   WHERE ship_id=(payload->>'ship')::bigint AND status='running') THEN RETURN NEW; END IF;
  title := CASE payload->>'result'
    WHEN 'rescue_arrived' THEN format('Спасение завершено. Система №%s, топливо %s, стоимость %s кр.',payload->>'star',payload->>'fuel',payload->>'cost')
    WHEN 'docked' THEN 'Корабль состыкован'
    WHEN 'orbit' THEN 'Корабль вышел на орбиту'
    WHEN 'approach' THEN 'Локальный манёвр завершён'
    ELSE 'Корабль прибыл в пункт назначения' END;
 ELSIF NEW.kind='mining_complete' THEN
  IF payload->>'task' IS NOT NULL THEN RETURN NEW; END IF;
  title := '';
 ELSIF NEW.kind='delivery_complete' THEN
  title := CASE WHEN payload?'reward' THEN format('Доставка выполнена. Награда %s кр., возвращено обеспечение %s кр.',
   payload->>'reward',payload->>'collateral_returned') ELSE format('Доставка выполнена. Груз на складе станции %s',payload->>'station') END;
 ELSIF NEW.kind='research_complete' THEN
  title := format('Исследование системы №%s завершено. Получено %s опыта',payload->>'star',COALESCE(payload->>'xp','10'));
 ELSIF NEW.kind='portal_open' THEN title := '';
 ELSE RETURN NEW;
 END IF;
 PERFORM aj_notice(NEW.user_id,NEW.kind,NEW.id::text,'success',title,payload);
 RETURN NEW;
END $$;

INSERT INTO game_release(id,version,migration) VALUES(1,'0.31.14',3114)
 ON CONFLICT(id) DO UPDATE SET version=excluded.version,migration=excluded.migration,updated_at=now()
 WHERE game_release.migration<excluded.migration;

ALTER TABLE ships ADD COLUMN IF NOT EXISTS arrival_notice text NOT NULL DEFAULT '';
ALTER TABLE ships ADD COLUMN IF NOT EXISTS arrival_notice_cost bigint NOT NULL DEFAULT 0;
ALTER TABLE planet_sector_buildings ADD COLUMN IF NOT EXISTS notification_changed_at timestamptz;
CREATE INDEX IF NOT EXISTS planet_building_notification_changed ON planet_sector_buildings(notification_changed_at)
 WHERE notification_changed_at IS NOT NULL;

CREATE OR REPLACE FUNCTION aj_notice_stock() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE removed jsonb; added jsonb; body jsonb; event_id text;
BEGIN
 SELECT COALESCE(jsonb_object_agg(resource,before-after) FILTER (WHERE before>after),'{}'),
        COALESCE(jsonb_object_agg(resource,after-before) FILTER (WHERE after>before),'{}')
 INTO removed,added FROM (
  SELECT resource,COALESCE((OLD.cargo->>resource)::bigint,0) before,COALESCE((NEW.cargo->>resource)::bigint,0) after
  FROM (SELECT jsonb_object_keys(COALESCE(OLD.cargo,'{}')) AS resource UNION SELECT jsonb_object_keys(NEW.cargo)) names
 ) changes;
 body := jsonb_build_object('company',NEW.company_id,'star',NEW.star,'station',NEW.station);
 event_id := txid_current()::text||':'||NEW.star||':'||NEW.station;
 IF removed<>'{}'::jsonb THEN
  PERFORM aj_company_notice(NEW.company_id,'warehouse','company_stock_withdrawn',event_id,'warning',
   format('Со склада корпорации на станции %s выведены ресурсы',NEW.station),body||jsonb_build_object('resources',removed));
 END IF;
 IF added<>'{}'::jsonb AND COALESCE(current_setting('cosmos.reason',true),'')<>'admin_resources' THEN
  PERFORM aj_company_notice(NEW.company_id,'warehouse','company_stock_deposit',event_id,'success',
   format('Склад корпорации на станции %s пополнен',NEW.station),body||jsonb_build_object('resources',added));
 END IF;
 RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS aj_notification_stock ON company_storage;
CREATE TRIGGER aj_notification_stock AFTER INSERT OR UPDATE OF cargo ON company_storage
 FOR EACH ROW EXECUTE FUNCTION aj_notice_stock();

CREATE OR REPLACE FUNCTION aj_notice_guide() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF NEW.locale<>'ru' OR (TG_OP='UPDATE' AND NEW.revision=OLD.revision) THEN RETURN NEW; END IF;
 PERFORM aj_notice(p.user_id,'guide_published',NEW.article_id::text||':'||NEW.revision,'success',
  format('Справочник пилота: «%s»',r.title),jsonb_build_object('article',NEW.article_id,'revision',NEW.revision))
 FROM notification_preferences p
 JOIN aj_guide_articles a ON a.id=NEW.article_id AND a.status='active'
 JOIN aj_guide_article_revisions r ON r.article_id=NEW.article_id AND r.revision=NEW.revision AND r.locale=NEW.locale
 WHERE p.options->>'guide'='true'
 AND (COALESCE(jsonb_array_length(p.options->'guide_categories'),0)=0 OR (p.options->'guide_categories')?a.category_id::text)
 ORDER BY p.user_id;
 RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS aj_notification_guide ON aj_guide_publications;
CREATE TRIGGER aj_notification_guide AFTER INSERT OR UPDATE OF revision ON aj_guide_publications
 FOR EACH ROW EXECUTE FUNCTION aj_notice_guide();

CREATE TABLE IF NOT EXISTS notification_incidents (
 kind text PRIMARY KEY,failures int NOT NULL,sequence bigint NOT NULL,active boolean NOT NULL
);
ALTER TABLE planet_runtime_controls ADD COLUMN IF NOT EXISTS notice_retiring_since timestamptz;
ALTER TABLE planet_runtime_controls ADD COLUMN IF NOT EXISTS notice_failures integer NOT NULL DEFAULT 0;
ALTER TABLE ships ADD COLUMN IF NOT EXISTS route_problem text NOT NULL DEFAULT '';
ALTER TABLE ships ADD COLUMN IF NOT EXISTS route_problem_at timestamptz;
CREATE INDEX IF NOT EXISTS logistics_operations_notice_batch ON logistics_operations USING gin ((result->'tasks'));

CREATE OR REPLACE FUNCTION aj_notice_chat_moderator(recipient bigint) RETURNS boolean LANGUAGE plpgsql AS $$
BEGIN
 IF to_regclass('chat_game_moderator_grants') IS NULL THEN RETURN false; END IF;
 RETURN EXISTS (SELECT 1 FROM chat_game_moderator_grants WHERE user_id=recipient AND revoked_at IS NULL);
END $$;

CREATE OR REPLACE FUNCTION aj_notice_quota() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF OLD.resource='*' AND OLD.capacity>0 AND OLD.used>=OLD.capacity AND OLD.window_start IS DISTINCT FROM NEW.window_start
    AND OLD.reset_at<=now() AND NEW.capacity>NEW.used THEN
   PERFORM aj_notice(p.user_id,'quota_reopened',format('%s:%s:%s',OLD.star,OLD.object,extract(epoch from OLD.window_start)::bigint),
    'success','Квота добычи на выбранном месторождении восстановилась',jsonb_build_object('star',OLD.star,'object',OLD.object))
   FROM notification_preferences p JOIN surveys v ON v.user_id=p.user_id AND v.star=OLD.star
   WHERE p.options->'quota_watches' @> jsonb_build_array(jsonb_build_object('star',OLD.star,'object',OLD.object))
   ORDER BY p.user_id;
 END IF;
 RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS aj_notification_quota ON resource_quotas;
CREATE TRIGGER aj_notification_quota AFTER UPDATE OF window_start ON resource_quotas
 FOR EACH ROW EXECUTE FUNCTION aj_notice_quota();
