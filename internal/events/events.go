package events

import (
	"context"
	"encoding/json"

	"github.com/jackc/pgx/v5"
)

func RecordEvent(ctx context.Context, tx pgx.Tx, id int64, kind string, details any) error {
	raw, err := json.Marshal(details)
	if err != nil {
		return err
	}
	_, err = tx.Exec(ctx, `INSERT INTO game_events(user_id,kind,data) VALUES($1,$2,$3)`, id, kind, raw)
	return err
}

// Notify records a committed domain consequence in the same transaction as
// the authoritative operation. Keys remain reserved after inbox deletion.
func Notify(ctx context.Context, tx pgx.Tx, user int64, kind, key, level, message string, data any) error {
	raw, err := json.Marshal(data)
	if err != nil {
		return err
	}
	_, err = tx.Exec(ctx, `SELECT aj_notice($1,$2,$3,$4,$5,$6)`, user, kind, key, level, message, raw)
	return err
}

func NotifyCompany(ctx context.Context, tx pgx.Tx, company int64, permission, kind, key, level, message string, data any) error {
	raw, err := json.Marshal(data)
	if err != nil {
		return err
	}
	_, err = tx.Exec(ctx, `SELECT aj_company_notice($1,$2,$3,$4,$5,$6,$7)`, company, permission, kind, key, level, message, raw)
	return err
}
