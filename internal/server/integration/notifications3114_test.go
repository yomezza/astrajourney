package integration

import (
	"fmt"
	"strings"
	"testing"

	"github.com/yomezza/cosmosimulator/internal/wallet"
)

func TestNotificationDeliveryLifecycle3114(t *testing.T) {
	f := newFixture033(t)
	owner, uid := f.signup("notice_owner")
	carrier, cid := f.signup("notice_carrier")
	read := func(user int64, kind string) int64 {
		t.Helper()
		return f.integer("SELECT count(*) FROM notifications WHERE user_id=$1 AND kind=$2", user, kind)
	}
	delivery := f.integer(`INSERT INTO deliveries(owner,from_star,from_station,to_star,to_station,resource,quantity,reward,collateral,deadline)
		VALUES($1,1,'station',5,'station','iron',3,45,20,now()+interval '20 minutes') RETURNING id`, uid)
	f.exec("UPDATE deliveries SET carrier=$2,status='carrying' WHERE id=$1", delivery, cid)
	if read(uid, "delivery_accepted") != 1 {
		t.Fatal("acceptance missing")
	}
	for range 2 {
		if err := f.app.Notifications.SendReminders(f.ctx); err != nil {
			t.Fatal(err)
		}
	}
	if read(cid, "delivery_due") != 1 || read(uid, "delivery_due") != 0 {
		t.Fatal("reminder audience or repeat incorrect")
	}
	f.exec("UPDATE deliveries SET deadline=now()-interval '1 minute' WHERE id=$1", delivery)
	f.exec("UPDATE users SET credits=$2 WHERE id=$1", uid, wallet.MaxCredits)
	for range 2 {
		if err := f.app.Commerce.AdvanceLogistics(f.ctx); err != nil {
			t.Fatal(err)
		}
	}
	if read(uid, "settlement_pending") != 1 || read(uid, "delivery_expired") != 0 {
		t.Fatal("pending settlement reported as expired")
	}
	f.exec("UPDATE users SET credits=100 WHERE id=$1", uid)
	for range 2 {
		if err := f.app.Commerce.AdvanceLogistics(f.ctx); err != nil {
			t.Fatal(err)
		}
	}
	if read(uid, "delivery_expired") != 1 || read(cid, "delivery_expired") != 1 {
		t.Fatal("expiry audience or repeat incorrect")
	}
	if got := f.integer("SELECT credits FROM users WHERE id=$1", uid); got != 165 {
		t.Fatalf("settlement = %d", got)
	}
	f.req(carrier, "GET", "/api/notifications", nil, 200)
	f.req(owner, "POST", "/api/notifications", map[string]string{"action": "clear"}, 200)
	f.exec(`SELECT aj_notice($1,'delivery_expired',$2::bigint::text,'warning','Повтор','{}')`, uid, delivery)
	if read(uid, "delivery_expired") != 0 {
		t.Fatal("dismissed receipt returned")
	}
	tx, err := f.db.Begin(f.ctx)
	if err != nil {
		t.Fatal(err)
	}
	if _, err = tx.Exec(f.ctx, `SELECT aj_notice($1,'rollback_probe','request','warning','Проверка','{}')`, uid); err != nil {
		tx.Rollback(f.ctx)
		t.Fatal(err)
	}
	if err = tx.Rollback(f.ctx); err != nil {
		t.Fatal(err)
	}
	if read(uid, "rollback_probe") != 0 {
		t.Fatal("rolled-back event visible")
	}
}

func TestNotificationCoverage3114(t *testing.T) {
	f := newFixture033(t)
	owner, uid := f.signup("notice_seller")
	buyer, bid := f.signup("notice_buyer")
	_, admin := f.signup("notice_staff")
	f.exec("UPDATE users SET role='admin' WHERE id=$1", admin)
	f.exec("UPDATE users SET credits=1000 WHERE id=$1", bid)
	order := f.integer(`INSERT INTO sell_orders(seller,star,station,resource,quantity,price)
		VALUES($1,1,'station','iron',4,10) RETURNING id`, uid)
	f.cmd(buyer, map[string]any{"action": "order_buy", "id": order, "quantity": 1}, 200)
	f.cmd(buyer, map[string]any{"action": "order_buy", "id": order, "quantity": 1}, 200)
	f.cmd(buyer, map[string]any{"action": "order_buy", "id": order, "quantity": 2}, 200)
	if got := f.integer(`SELECT count(*) FROM notifications WHERE user_id=$1 AND kind='market_sale'`, uid); got != 2 {
		t.Fatalf("sales = %d", got)
	}
	reservation := f.integer(`INSERT INTO reservations(user_id,star,station,resource,quantity,cost,expires_at)
		VALUES($1,1,'station','iron',1,12,now()-interval '1 minute') RETURNING id`, uid)
	if err := f.app.Commerce.AdvanceLogistics(f.ctx); err != nil {
		t.Fatal(err)
	}
	if got := f.integer(`SELECT (data->>'refund')::int FROM notifications WHERE user_id=$1 AND kind='reservation_expired'
		AND (data->>'reservation')::bigint=$2`, uid, reservation); got != 12 {
		t.Fatalf("refund = %d", got)
	}
	idea := f.integer(`INSERT INTO player_ideas(user_id,author_name,request_id,category,title,description)
	 VALUES($1,'notice_seller',$2,'gameplay','Проверка','Тестовое предложение') RETURNING id`, uid, strings.Repeat("a", 32))
	f.exec("UPDATE player_ideas SET status='approved' WHERE id=$1", idea)
	f.exec("UPDATE player_ideas SET status='approved' WHERE id=$1", idea)
	feed := f.req(owner, "GET", "/api/notifications", nil, 200).Body.String()
	if strings.Count(feed, "idea_reviewed") != 1 || !strings.Contains(feed, "Ваше предложение одобрено") {
		t.Fatalf("unexpected feed: %s", feed)
	}

	f.exec("UPDATE world SET last_tick=now()-interval '1 hour' WHERE id=1")
	for i := range 3 {
		if err := f.app.Notifications.ObserveOperations(f.ctx); err != nil {
			t.Fatal(err)
		}
		if i == 0 && f.integer("SELECT count(*) FROM notifications WHERE user_id=$1 AND kind='operator_incident'", admin) != 0 {
			t.Fatal("incident opened before second observation")
		}
	}
	f.exec("UPDATE world SET last_tick=now() WHERE id=1")
	if err := f.app.Notifications.ObserveOperations(f.ctx); err != nil {
		t.Fatal(err)
	}
	if n := f.integer(`SELECT count(*) FROM notifications WHERE user_id=$1 AND kind='operator_incident' AND data->>'incident'='cosmic_ticks'`, admin); n != 2 {
		t.Fatal(fmt.Sprintf("incident transitions = %d", n))
	}
}
