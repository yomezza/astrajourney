package notifications

import (
	"errors"
	"net/http"

	"github.com/jackc/pgx/v5"

	"github.com/yomezza/cosmosimulator/internal/platform/httpkit"
	"github.com/yomezza/cosmosimulator/internal/platform/identifiers"
)

type quotaWatch struct {
	Star   int `json:"star"`
	Object int `json:"object"`
}

type preferences struct {
	Milestones        bool         `json:"milestones"`
	Portals           bool         `json:"portals"`
	Guide             bool         `json:"guide"`
	CorporateBuilding bool         `json:"corporate_building"`
	GuideCategories   []string     `json:"guide_categories,omitempty"`
	QuotaWatches      []quotaWatch `json:"quota_watches,omitempty"`
}

func (s *Service) Preferences(w http.ResponseWriter, r *http.Request) {
	u, ok := s.Auth.User(w, r)
	if !ok {
		return
	}
	var p preferences
	if r.Method == http.MethodPost {
		if !httpkit.Decode(w, r, &p) {
			return
		}
		if len(p.GuideCategories) > 32 || len(p.QuotaWatches) > 16 {
			httpkit.Fail(w, 400, "Слишком много подписок")
			return
		}
		for _, category := range p.GuideCategories {
			if !identifiers.ValidUUID(category) {
				httpkit.Fail(w, 400, "Некорректная категория справочника")
				return
			}
		}
		for _, watch := range p.QuotaWatches {
			if watch.Star < 1 || watch.Object < 1 {
				httpkit.Fail(w, 400, "Некорректное месторождение")
				return
			}
			var visible bool
			err := s.DB.QueryRow(r.Context(), `SELECT EXISTS (SELECT 1 FROM resource_quotas q JOIN surveys v ON v.star=q.star
				WHERE q.star=$1 AND q.object=$2 AND q.resource='*' AND v.user_id=$3)`, watch.Star, watch.Object, u.ID).Scan(&visible)
			if err != nil {
				httpkit.Internal(w, err)
				return
			}
			if !visible {
				httpkit.Fail(w, 404, "Месторождение недоступно")
				return
			}
		}
		_, err := s.DB.Exec(r.Context(), `INSERT INTO notification_preferences (user_id,options) VALUES ($1,$2)
			ON CONFLICT(user_id) DO UPDATE SET options=EXCLUDED.options`, u.ID, p)
		if err != nil {
			httpkit.Internal(w, err)
			return
		}
	} else {
		err := s.DB.QueryRow(r.Context(), `SELECT options FROM notification_preferences WHERE user_id=$1`, u.ID).Scan(&p)
		if err != nil && !errors.Is(err, pgx.ErrNoRows) {
			httpkit.Internal(w, err)
			return
		}
	}
	httpkit.Reply(w, 200, p)
}
