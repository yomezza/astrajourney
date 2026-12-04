package chat

import (
	"context"
	"encoding/json"

	"github.com/jackc/pgx/v5"
)

func chatNotice(ctx context.Context, tx pgx.Tx, target int64, kind, reference, message string, data map[string]any) error {
	if target == 0 {
		return nil
	}
	if data == nil {
		data = map[string]any{}
	}
	payload, err := json.Marshal(data)
	if err != nil {
		return err
	}
	_, err = tx.Exec(ctx, `INSERT INTO chat_notifications(id,user_id,type,ref_id,message,data)
		SELECT $1,id,$2,$3,$4,$5 FROM users WHERE id=$6 AND NOT is_bot ON CONFLICT DO NOTHING`,
		UUID(), kind, reference, message, payload, target)
	return err
}
