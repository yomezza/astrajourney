package notifications

import (
	"context"
	"log/slog"
	"time"
)

const dueReminders = `
WITH candidates AS (
 SELECT d.carrier AS recipient,'delivery_due' AS kind,d.id::text AS event_key,
  format('Приближается срок доставки №%s',d.id) AS message,
  jsonb_build_object('delivery',d.id,'deadline',d.deadline,'star',d.to_star,'station',d.to_station) AS data
 FROM deliveries d WHERE d.status='carrying' AND d.deadline>now() AND d.deadline<=now()+interval '30 minutes'
 UNION ALL
 SELECT r.user_id,'reservation_due',r.id::text,format('Приближается срок брони №%s',r.id),
  jsonb_build_object('reservation',r.id,'deadline',r.expires_at,'star',r.star,'station',r.station,'resource',r.resource,'quantity',r.quantity)
 FROM reservations r WHERE r.status='reserved' AND r.expires_at>now() AND r.expires_at<=now()+interval '1 hour'
 UNION ALL
 SELECT u.id,'colony_due',p.id::text,format('Приближается срок финансирования колонии №%s',p.id),
  jsonb_build_object('project',p.id,'surface',p.surface,'sector',p.sector,'deadline',p.expires_at,
   'missing',(SELECT jsonb_object_agg(key,value::int-COALESCE((p.received->>key)::int,0))
              FROM jsonb_each_text(p.required) WHERE value::int>COALESCE((p.received->>key)::int,0)))
 FROM planet_projects p JOIN users u ON u.id IN(p.initiator,p.owner_user) OR u.company_id=p.owner_company
 LEFT JOIN companies c ON c.id=p.owner_company
 LEFT JOIN company_roles r ON r.id=u.company_role AND r.company_id=p.owner_company
 WHERE p.status='funding' AND p.expires_at>now() AND p.expires_at<=now()+interval '1 day'
   AND (u.id IN (p.initiator,p.owner_user,c.owner_id) OR COALESCE(r.permissions,'[]'::jsonb)?'colonize')
 UNION ALL
 SELECT t.user_id,'planner_waiting',t.id::text,format('Задача №%s ожидает освобождения корабля',t.id),
  jsonb_build_object('task',t.id,'ship',t.ship_id,'reason',
   CASE WHEN EXISTS(SELECT 1 FROM planet_transfer_controls WHERE reserved_ship=t.ship_id) THEN 'Корабль закреплён за визитом'
   WHEN EXISTS(SELECT 1 FROM research_jobs WHERE ship_id=t.ship_id AND NOT paused) THEN 'Корабль исследует систему'
   ELSE 'Корабль выполняет доставку' END)
 FROM automation_tasks t WHERE t.status IN('queued','running') AND t.created_at<now()-interval '30 minutes'
 AND (EXISTS(SELECT 1 FROM planet_transfer_controls WHERE reserved_ship=t.ship_id)
  OR EXISTS(SELECT 1 FROM research_jobs WHERE ship_id=t.ship_id AND NOT paused)
  OR EXISTS(SELECT 1 FROM deliveries WHERE ship_id=t.ship_id AND status='carrying'))
 UNION ALL
 SELECT t.user_id,'planner_queue_blocked',t.id::text,format('Приостановленная задача №%s блокирует очередь корабля',t.id),
  jsonb_build_object('task',t.id,'ship',t.ship_id,'carried',t.carried,'pending',t.pending)
 FROM automation_tasks t WHERE t.status='paused' AND (t.carried>0 OR t.pending>0)
 AND EXISTS(SELECT 1 FROM automation_tasks q WHERE q.ship_id=t.ship_id AND q.id<>t.id AND q.status IN('queued','running'))
 UNION ALL
 SELECT v.user_id,'planet_recovery_required',v.visit_id::text||':'||v.generation,'Планетарный визит требует восстановления',
  jsonb_build_object('visit',v.visit_id,'ship',v.ship)
 FROM planet_visits v JOIN planet_transfer_controls c ON c.user_id=v.user_id AND c.reserved_ship=v.ship
 CROSS JOIN planet_runtime_leases l
 WHERE l.id=1 AND v.visit_id IS NOT NULL AND v.state IN('active','disconnected') AND c.revoke_requested_at IS NULL
 AND ((l.owner_id IS NULL OR l.expires_at<now()-interval '15 seconds')
 OR EXISTS(SELECT 1 FROM aj_planet_recovery_diagnostics d WHERE d.user_id=v.user_id AND d.visit_id=v.visit_id
 AND d.generation=v.generation AND d.connection_epoch=v.connection_epoch AND d.runtime_fence=l.fence AND d.expires_at>now())
 OR NOT EXISTS(SELECT 1 FROM planet_landing_sites s WHERE s.id=v.landing_site AND s.enabled))
 UNION ALL
 SELECT p.user_id,'quota_reopened',format('%s:%s:%s',q.star,q.object,extract(epoch from q.window_start)::bigint),
  'Квота добычи на выбранном месторождении восстановилась',
  jsonb_build_object('star',q.star,'object',q.object)
 FROM notification_preferences p
 CROSS JOIN LATERAL jsonb_to_recordset(COALESCE(p.options->'quota_watches','[]')) AS watch(star int,object int)
 JOIN resource_quotas q ON q.star=watch.star AND q.object=watch.object AND q.resource='*'
 WHERE q.reset_at<=now() AND q.used>=q.capacity AND q.capacity>0
 AND EXISTS(SELECT 1 FROM surveys WHERE user_id=p.user_id AND star=q.star)
 UNION ALL
 SELECT u.id,'corporate_building_digest',format('%s:%s:%s',b.surface,b.sector,extract(epoch from date_trunc('hour',b.notification_changed_at))::bigint),
  'Постройки на корпоративной территории изменились',jsonb_build_object('surface',b.surface,'sector',b.sector)
 FROM planet_sector_buildings b JOIN planet_colonies c ON b.surface=c.surface AND b.sector=c.sector
 JOIN companies co ON co.id=c.owner_company JOIN users u ON u.company_id=co.id
 JOIN notification_preferences p ON p.user_id=u.id AND p.options->>'corporate_building'='true'
 LEFT JOIN company_roles r ON r.company_id=co.id AND r.id=u.company_role
 WHERE b.notification_changed_at>=now()-interval '2 hours' AND b.notification_changed_at<date_trunc('hour',now())
 AND (co.owner_id=u.id OR COALESCE(r.permissions,'[]')?'colonize')
 UNION ALL
 SELECT u.id,'idea_queue_digest',extract(epoch from date_trunc('hour',now()))::bigint::text,
  format('Предложения на рассмотрении: %s',incoming.count),jsonb_build_object('count',incoming.count)
 FROM users u CROSS JOIN LATERAL (SELECT count(*) FROM player_ideas WHERE status='pending' AND created_at>=now()-interval '1 hour') incoming
 WHERE u.role='admin' AND incoming.count>0

)
SELECT aj_notice(recipient,kind,event_key,'warning',message,data)
FROM (
 SELECT c.* FROM candidates c JOIN users u ON u.id=c.recipient AND NOT u.is_bot
 WHERE NOT EXISTS(SELECT 1 FROM notification_receipts r WHERE r.user_id=c.recipient AND r.kind=c.kind AND r.event_key=c.event_key)
 ORDER BY c.recipient,c.kind,c.event_key LIMIT 200
) pending`

func (s *Service) SendReminders(ctx context.Context) error {
	tx, err := s.DB.Begin(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback(context.Background())
	// Share the world mutation order with delivery settlement and colony expiry.
	if _, err = tx.Exec(ctx, `SELECT pg_advisory_xact_lock(784218)`); err != nil {
		return err
	}
	if _, err = tx.Exec(ctx, dueReminders); err != nil {
		return err
	}
	var chatInstalled bool
	if err = tx.QueryRow(ctx, `SELECT to_regclass('chat_reports') IS NOT NULL`).Scan(&chatInstalled); err != nil {
		return err
	}
	if chatInstalled {
		_, err = tx.Exec(ctx, `WITH incoming AS (SELECT count(*) AS total FROM chat_reports WHERE state IN ('open','in_review')
			AND created_at>=now()-interval '1 hour')
			SELECT aj_notice(id,'chat_report_digest',extract(epoch from date_trunc('hour',now()))::bigint::text,'warning',
			 format('Новые жалобы в Chat: %s',total),jsonb_build_object('count',total))
			FROM users CROSS JOIN incoming
			WHERE total>0 AND (role='admin' OR aj_notice_chat_moderator(id))
			ORDER BY id`)
		if err != nil {
			return err
		}
	}
	return tx.Commit(ctx)
}

func (s *Service) RunReminders(ctx context.Context) {
	tick := time.NewTicker(time.Minute)
	defer tick.Stop()
	for {
		select {
		case <-ctx.Done():
			return
		case <-tick.C:
			check, cancel := context.WithTimeout(ctx, 10*time.Second)
			err := s.SendReminders(check)
			if err == nil {
				err = s.ObserveOperations(check)
			}

			cancel()
			if err != nil && ctx.Err() == nil {
				slog.Warn("notification reminders failed", "error", err)
			}
		}
	}
}
