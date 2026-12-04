package notifications

import (
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"time"

	"github.com/yomezza/cosmosimulator/internal/platform/configuration"
)

type observation struct {
	kind   string
	title  string
	active bool
	data   map[string]any
}

func (s *Service) ObserveOperations(ctx context.Context) error {
	var tickLag, stuck, cleanup, landing int
	var planetReady bool
	err := s.DB.QueryRow(ctx, `SELECT
		(SELECT count(*) FROM world w CROSS JOIN game_settings g WHERE w.id=1 AND g.id=1 AND w.last_tick<now()-make_interval(secs=>greatest(30,g.tick_seconds*3))),
		(SELECT count(*) FROM reservations WHERE status='reserved' AND expires_at<now()-interval '10 minutes')+
		(SELECT count(*) FROM deliveries WHERE (status='bot' AND arrival<now()-interval '10 minutes') OR
		 (status IN ('open','carrying') AND deadline<now()-interval '10 minutes'))+
		(SELECT count(*) FROM planet_refunds WHERE NOT claimed AND created_at<now()-interval '10 minutes')+
		(SELECT count(*) FROM planet_transfer_controls WHERE reserved_ship IS NOT NULL AND revoke_requested_at<now()-interval '10 minutes'),
		(SELECT count(*) FROM planet_runtime_controls WHERE state='retiring' AND notice_retiring_since<now()-interval '10 minutes'),
		(SELECT count(*) FROM planet_runtime_controls WHERE notice_failures>=3),
		EXISTS(SELECT 1 FROM planet_runtime_leases WHERE id=1 AND owner_id IS NOT NULL AND expires_at>clock_timestamp()) AND
		EXISTS(SELECT 1 FROM planet_schema_state WHERE id=1 AND version=10)`).Scan(&tickLag, &stuck, &cleanup, &landing, &planetReady)
	if err != nil {
		return err
	}
	var chatInstalled bool
	if err = s.DB.QueryRow(ctx, `SELECT to_regclass('chat_company_deletion_requests') IS NOT NULL`).Scan(&chatInstalled); err != nil {
		return err
	}
	if chatInstalled {
		var pending int
		err = s.DB.QueryRow(ctx, `SELECT
		 (SELECT count(*) FROM chat_company_deletion_requests WHERE state='deleting' AND initiated_at<now()-interval '10 minutes')+
		 (SELECT count(*) FROM chat_surface_cleanup_requests r WHERE r.initiated_at<now()-interval '10 minutes'
		 AND NOT EXISTS(SELECT 1 FROM chat_surface_cleanup_receipts c WHERE c.operation_id=r.operation_id))`).Scan(&pending)
		if err != nil {
			return err
		}
		cleanup += pending
	}
	checks := []observation{
		{"cosmic_ticks", "Cosmic перестал продвигать мир", tickLag > 0, nil},
		{"planet_readiness", "Planet не готов к обработке визитов", configuration.Getenv("PLANET_ENABLED") == "true" && !planetReady, nil},
		{"settlement_queue", "Задержаны возвраты, расчёты или освобождение кораблей", stuck > 0, map[string]any{"count": stuck}},
		{"cleanup_queue", "Задержана очистка поверхности или роспуск корпорации", cleanup > 0, map[string]any{"count": cleanup}},
		{"landing_worker", "Повторяются ошибки воркера посадочных площадок", landing > 0, map[string]any{"count": landing}},
	}
	for _, endpoint := range []struct{ kind, variable, title string }{
		{"web_pack", "NOTIFICATION_WEB_HEALTH_URL", "Web не смог синхронизировать пакет"},
		{"cdn_pack", "NOTIFICATION_CDN_HEALTH_URL", "CDN не смог синхронизировать пакет"},
		{"chat_health", "NOTIFICATION_CHAT_HEALTH_URL", "Chat недоступен или отстаёт в обработке"},
	} {
		if url := configuration.Getenv(endpoint.variable); url != "" {
			active, data := probeHealth(ctx, url)
			checks = append(checks, observation{endpoint.kind, endpoint.title, active, data})
		}
	}
	for _, check := range checks {
		if err = s.saveObservation(ctx, check); err != nil {
			return err
		}
	}
	return nil
}

func probeHealth(ctx context.Context, url string) (bool, map[string]any) {
	request, err := http.NewRequestWithContext(ctx, http.MethodGet, url, nil)
	if err != nil {
		return true, nil
	}
	client := http.Client{Timeout: 1500 * time.Millisecond, CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }}
	response, err := client.Do(request)
	if err != nil {
		return true, nil
	}
	defer response.Body.Close()
	var health struct {
		Ready       bool
		Version     string
		Revision    string
		Revisions   []string
		SyncError   string `json:"sync_error"`
		Maintenance string
	}
	err = json.NewDecoder(io.LimitReader(response.Body, 65536)).Decode(&health)
	return err != nil || response.StatusCode != 200 || !health.Ready || health.SyncError != "" ||
			(health.Maintenance != "" && health.Maintenance != "ready" && health.Maintenance != "ok"),
		map[string]any{"version": health.Version, "revision": health.Revision, "revisions": health.Revisions}
}

func (s *Service) saveObservation(ctx context.Context, o observation) error {
	raw, err := json.Marshal(o.data)
	if err != nil {
		return err
	}
	// Serialize observations for one incident and keep its inbox transition
	// with the state update.
	tx, err := s.DB.Begin(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback(context.Background())
	if _, err = tx.Exec(ctx, `INSERT INTO notification_incidents(kind,failures,sequence,active) VALUES($1,0,0,false) ON CONFLICT DO NOTHING`, o.kind); err != nil {
		return err
	}
	var failures int
	var sequence int64
	var oldActive bool
	if err = tx.QueryRow(ctx, `SELECT failures,sequence,active FROM notification_incidents WHERE kind=$1 FOR UPDATE`, o.kind).
		Scan(&failures, &sequence, &oldActive); err != nil {
		return err
	}
	newFailures := 0
	if o.active {
		newFailures = min(2, failures+1)
	}
	active := newFailures == 2
	if active && !oldActive {
		sequence++
	}
	if _, err = tx.Exec(ctx, `UPDATE notification_incidents SET failures=$2,sequence=$3,active=$4 WHERE kind=$1`, o.kind, newFailures, sequence, active); err != nil {
		return err
	}
	if active != oldActive {
		title, level := o.title, "warning"
		if !active {
			title, level = "Восстановлено: "+o.title, "success"
		}
		_, err = tx.Exec(ctx, `SELECT aj_notice(id,'operator_incident',$1,$2,$3,
			COALESCE(NULLIF($4::jsonb,'null'),'{}')||jsonb_build_object('incident',$5::text,'active',$6::boolean))
			FROM users WHERE role='admin' ORDER BY id`, fmt.Sprintf("%s:%d:%t", o.kind, sequence, active), level, title, raw, o.kind, active)
		if err != nil {
			return err
		}
	}
	return tx.Commit(ctx)
}
