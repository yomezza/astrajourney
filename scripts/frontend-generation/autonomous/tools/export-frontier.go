// Run in a scratch Astra Journey checkout with go run ./cmd/frontier.
package main

import (
	"encoding/json"
	"github.com/yomezza/cosmosimulator/internal/resources"
	"github.com/yomezza/cosmosimulator/internal/universe"
	"os"
)

func main() {
	g := universe.Generate(3000, 44031)
	universe.InitializeGalaxyCatalog(&g)
	if err := universe.AppendGalaxySystems(&g, "asterion", 1000); err != nil {
		panic(err)
	}
	universe.AssignGalaxyContent(&g, "asterion")
	universe.RebuildGalaxyLanes(&g, "asterion", nil)
	first := 0
	stars := make([]map[string]any, 0, 1000)
	sites := map[int][]universe.Site{}
	for _, s := range g.Stars {
		if universe.GalaxyKey(s) != "asterion" {
			continue
		}
		if s.Number == 1 {
			first = s.ID
		}
		stars = append(stars, map[string]any{"id": s.ID, "name": s.Name, "x": s.X, "y": s.Y, "class": s.Class, "mass": s.Mass, "luminosity": s.Luminosity, "region": s.Region, "galaxy": "asterion"})
		list := universe.SystemSites(s)
		for i := range list {
			if list[i].Planet > 0 {
				list[i].Concentration = resourcecatalog.Concentration(s.ID, list[i].Planet)
				list[i].Quality = resourcecatalog.Quality(s.ID, list[i].Planet)
			}
		}
		sites[s.ID] = list
	}
	lanes := []universe.Lane{}
	for _, lane := range g.Lanes {
		if sites[lane.From] != nil && sites[lane.To] != nil {
			lanes = append(lanes, lane)
		}
	}
	out := map[string]any{"stars": stars, "sites": sites, "lanes": lanes, "entry": first, "cores": map[string][]int{
		"edem": universe.CoreSystems(&g, "edem"), "asterion": universe.CoreSystems(&g, "asterion"),
	}, "regions": universe.AllRegions()}
	if err := json.NewEncoder(os.Stdout).Encode(out); err != nil {
		panic(err)
	}
}
