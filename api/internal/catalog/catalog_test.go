package catalog_test

import (
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"reflect"
	"regexp"
	"strings"
	"testing"

	"devserver/api/internal/apptest"
	"devserver/api/internal/catalog"
)

type body struct {
	Version string `json:"version"`
	Regions []struct {
		ID       string `json:"id"`
		MinLevel int    `json:"minLevel"`
	} `json:"regions"`
}

// C31
func TestCatalog_ServesRegions(t *testing.T) {
	env := apptest.New(t)
	rec := env.Do(http.MethodGet, "/api/catalog", nil)
	if rec.Code != http.StatusOK {
		t.Fatalf("status %d, want 200 without a cookie", rec.Code)
	}
	b := apptest.Decode[body](t, rec)
	if b.Version == "" {
		t.Fatal("empty version")
	}
	want := []struct {
		id  string
		min int
	}{{"vila", 1}, {"floresta", 1}, {"mercado", 2}, {"caverna", 5}, {"torre", 8}, {"nuvem", 12}}
	if len(b.Regions) != len(want) {
		t.Fatalf("regions = %d, want 6", len(b.Regions))
	}
	for i, w := range want {
		if b.Regions[i].ID != w.id || b.Regions[i].MinLevel != w.min {
			t.Errorf("region %d = %s/%d, want %s/%d", i, b.Regions[i].ID, b.Regions[i].MinLevel, w.id, w.min)
		}
	}
}

// C32
func TestCatalog_ETag(t *testing.T) {
	env := apptest.New(t)
	first := env.Do(http.MethodGet, "/api/catalog", nil)
	etag := first.Header().Get("ETag")
	if v := apptest.Decode[body](t, first).Version; etag != `"`+v+`"` {
		t.Fatalf("ETag %s is not the quoted version %s", etag, v)
	}

	withINM := func(v string) (int, int) {
		r := httptest.NewRequest(http.MethodGet, "/api/catalog", nil)
		r.Header.Set("If-None-Match", v)
		rec := env.Serve(r)
		return rec.Code, rec.Body.Len()
	}
	if code, n := withINM(etag); code != http.StatusNotModified || n != 0 {
		t.Errorf("matching If-None-Match: %d with %d body bytes, want 304 empty", code, n)
	}
	if code, _ := withINM(`"other"`); code != http.StatusOK {
		t.Errorf("different If-None-Match: %d, want 200", code)
	}
}

// C12
func TestCatalog_ServesDeploys(t *testing.T) {
	env := apptest.New(t)
	b := apptest.Decode[struct {
		DeployTypes []struct {
			ID    string `json:"id"`
			Name  string `json:"name"`
			Glyph string `json:"glyph"`
		} `json:"deployTypes"`
		DeployLevels []struct {
			Level, MinLevel, Minutes, XP, Coins, Gems int
		} `json:"deployLevels"`
	}](t, env.Do(http.MethodGet, "/api/catalog", nil))
	var ids []string
	for _, d := range b.DeployTypes {
		ids = append(ids, d.ID)
	}
	if strings.Join(ids, ",") != "backend,frontend,mobile,database,microservices" {
		t.Errorf("deployTypes = %v", ids)
	}
	wantTypes := map[string][2]string{
		"backend": {"BACKEND", "$_"}, "frontend": {"FRONTEND", "</>"}, "mobile": {"MOBILE", "[]"},
		"database": {"BANCO DE DADOS", "##"}, "microservices": {"MICROSSERVIÇOS", "::"},
	}
	for _, d := range b.DeployTypes {
		if got := [2]string{d.Name, d.Glyph}; got != wantTypes[d.ID] {
			t.Errorf("type %s name/glyph = %v, want %v", d.ID, got, wantTypes[d.ID])
		}
	}
	want := [][6]int{{1, 1, 15, 80, 40, 0}, {2, 3, 30, 150, 70, 1}, {3, 6, 60, 260, 110, 2}, {4, 10, 180, 420, 180, 4}, {5, 15, 360, 700, 300, 8}}
	if len(b.DeployLevels) != 5 {
		t.Fatalf("deployLevels = %d, want 5", len(b.DeployLevels))
	}
	for i, l := range b.DeployLevels {
		got := [6]int{l.Level, l.MinLevel, l.Minutes, l.XP, l.Coins, l.Gems}
		if got != want[i] {
			t.Errorf("level %d = %v, want %v", i+1, got, want[i])
		}
	}
}

// skill-loadout AC 1: every node by value - id, glyph, name, bonus type and the three levels.
var skillNodes = map[string][][4]string{
	"frontend": {{"fe1", "</>", "HOTFIX DE CSS", "sp 8/12/16"}, {"fe2", "{}", "PAIR REVIEW", "hp 10/15/20"}, {"fe3", "~", "DESIGN SYSTEM", "sp 12/18/24"},
		{"fe4", "<a>", "ACESSIBILIDADE", "hp 12/18/24"}, {"fe5", "@", "MEDIA QUERY", "sp 10/15/20"}, {"fe6", "#", "LIGHTHOUSE", "dmg 6/9/12"},
		{"fe7", "*", "SERVICE WORKER", "hp 15/23/30"}, {"fe8", "&", "HYDRATION", "sp 16/24/32"}},
	"backend": {{"be1", "$_", "ENDPOINT", "dmg 8/12/16"}, {"be2", "[]", "QUERY PESADA", "dmg 10/15/20"}, {"be3", "##", "DEADLOCK", "dmg 12/18/24"},
		{"be4", "%", "CACHE HIT", "sp 8/12/16"}, {"be5", "=>", "MIGRATION", "dmg 8/12/16"}, {"be6", "&&", "THREAD POOL", "dmg 10/15/20"},
		{"be7", "!!", "HOT PATH", "hp 10/15/20"}, {"be8", ">>", "SHARDING", "dmg 14/21/28"}},
	"devops": {{"do1", ">_", "HEALTHCHECK", "hp 15/23/30"}, {"do2", "::", "FIREWALL", "hp 12/18/24"}, {"do3", "^", "CIRCUIT BREAKER", "hp 18/27/36"},
		{"do4", "[+]", "BACKUP", "hp 14/21/28"}, {"do5", "<>", "LOAD BALANCER", "sp 10/15/20"}, {"do6", "@@", "CANARY", "hp 16/24/32"},
		{"do7", "||", "RÉPLICA", "hp 20/30/40"}, {"do8", "{#}", "TERRAFORM", "dmg 8/12/16"}},
	"fullstack": {{"fs1", "</>", "SNACK DE CSS", "sp 6/9/12"}, {"fs2", "$_", "SCRIPT", "dmg 6/9/12"}, {"fs3", "::", "PAGER", "hp 10/15/20"},
		{"fs4", "?", "STACK OVERFLOW", "sp 8/12/16"}, {"fs5", "$$", "FREELA", "dmg 8/12/16"}, {"fs6", "++", "CRUD", "hp 12/18/24"},
		{"fs7", "~>", "DEPLOY NA SEXTA", "dmg 10/15/20"}, {"fs8", "<$>", "MVP", "hp 15/23/30"}},
}

// C12, skill-loadout AC 1
func TestCatalog_ServesSkillTrees(t *testing.T) {
	env := apptest.New(t)
	type node struct {
		ID, Glyph, Name, Description string
		Bonus                        map[string]any
		Levels                       []struct{ Cost, Bonus, Scale int }
	}
	b := apptest.Decode[struct {
		SkillSlots int `json:"skillSlots"`
		SkillTrees []struct {
			ID, Name, Class, Role string
			Nodes                 []node
		} `json:"skillTrees"`
	}](t, env.Do(http.MethodGet, "/api/catalog", nil))
	if b.SkillSlots != 4 {
		t.Errorf("skillSlots = %d, want 4", b.SkillSlots)
	}
	want := [][4]string{{"frontend", "FRONTEND", "FRONTEND", "SUPORTE"}, {"backend", "BACKEND", "BACKEND", "ATAQUE"},
		{"devops", "DEVOPS", "DEVOPS", "DEFESA"}, {"fullstack", "FULLSTACK", "FULLSTACK", "HÍBRIDO"}}
	if len(b.SkillTrees) != 4 {
		t.Fatalf("skillTrees = %d, want 4", len(b.SkillTrees))
	}
	for i, w := range want {
		tr := b.SkillTrees[i]
		if [4]string{tr.ID, tr.Name, tr.Class, tr.Role} != w || len(tr.Nodes) != 8 {
			t.Errorf("tree %d = %s/%s/%s/%s with %d nodes, want %v with 8", i, tr.ID, tr.Name, tr.Class, tr.Role, len(tr.Nodes), w)
			continue
		}
		for j, wn := range skillNodes[w[0]] {
			n := tr.Nodes[j]
			if len(n.Levels) != 3 {
				t.Errorf("node %s levels = %d, want 3", wn[0], len(n.Levels))
				continue
			}
			if _, ok := n.Bonus["amount"]; ok || len(n.Bonus) != 1 {
				t.Errorf("node %s bonus = %v, want only its type", wn[0], n.Bonus)
			}
			bonus := fmt.Sprintf("%v %d/%d/%d", n.Bonus["type"], n.Levels[0].Bonus, n.Levels[1].Bonus, n.Levels[2].Bonus)
			if got := [4]string{n.ID, n.Glyph, n.Name, bonus}; got != wn || n.Description == "" {
				t.Errorf("node %d.%d = %v (description %q), want %v", i, j, got, n.Description, wn)
			}
			for k, l := range n.Levels {
				if l.Cost != k+1 || l.Scale != []int{100, 125, 150}[k] {
					t.Errorf("node %s level %d = cost %d scale %d, want cost %d scale %d", n.ID, k+1, l.Cost, l.Scale, k+1, []int{100, 125, 150}[k])
				}
			}
		}
	}
}

// C27 (own layer): catalog position of skill ids, unknown ids last.
func TestCatalog_SkillPosition(t *testing.T) {
	c := catalog.Default()
	i := 0
	for _, tree := range []string{"frontend", "backend", "devops", "fullstack"} {
		for _, n := range skillNodes[tree] {
			if got := c.SkillPosition(n[0]); got != i {
				t.Errorf("SkillPosition(%s) = %d, want %d", n[0], got, i)
			}
			i++
		}
	}
	if got := c.SkillPosition("zz"); got != 32 {
		t.Errorf("SkillPosition(unknown) = %d, want 32 (after every node)", got)
	}
}

// skill-loadout: Level clamps to the node's levels, and a node without levels plays at 100%.
func TestSkillNode_Level(t *testing.T) {
	n := catalog.SkillNode{Levels: []catalog.SkillLevel{{Cost: 1, Bonus: 8, Scale: 100}, {Cost: 2, Bonus: 12, Scale: 125}, {Cost: 3, Bonus: 16, Scale: 150}}}
	for _, tc := range []struct{ level, bonus int }{{0, 8}, {1, 8}, {2, 12}, {3, 16}, {4, 16}} {
		if got := n.Level(tc.level).Bonus; got != tc.bonus {
			t.Errorf("Level(%d).Bonus = %d, want %d", tc.level, got, tc.bonus)
		}
	}
	if got := (catalog.SkillNode{}).Level(1); got.Scale != 100 || got.Bonus != 0 {
		t.Errorf("Level on a node without levels = %+v, want scale 100 bonus 0", got)
	}
}

// skill-loadout AC 15 (own layer): only equipped ids count, each at its level; nil and unknown add nothing.
func TestCatalog_SkillBonus(t *testing.T) {
	c := catalog.Default()
	s := func(id string) *string { return &id }
	for _, tc := range []struct {
		name    string
		loadout []*string
		levels  map[string]int
		typ     string
		want    int
	}{
		{"empty", []*string{nil, nil, nil, nil}, nil, "dmg", 0},
		{"one at level 1", []*string{s("be1"), nil, nil, nil}, map[string]int{"be1": 1}, "dmg", 8},
		{"one at level 2", []*string{s("be1"), nil, nil, nil}, map[string]int{"be1": 2}, "dmg", 12},
		{"one at level 3", []*string{s("be1"), nil, nil, nil}, map[string]int{"be1": 3}, "dmg", 16},
		{"two summed", []*string{s("be1"), s("be8"), nil, nil}, map[string]int{"be1": 1, "be8": 3}, "dmg", 36},
		{"other type ignored", []*string{s("be7"), s("be1"), nil, nil}, map[string]int{"be7": 1, "be1": 1}, "hp", 10},
		{"unknown id", []*string{s("zz"), nil, nil, nil}, map[string]int{"zz": 1}, "dmg", 0},
	} {
		if got := c.SkillBonus(tc.loadout, tc.levels, tc.typ); got != tc.want {
			t.Errorf("%s: SkillBonus = %d, want %d", tc.name, got, tc.want)
		}
	}
}

// C37
func TestCatalog_ServesCombat(t *testing.T) {
	env := apptest.New(t)
	var b struct {
		Enemies []struct {
			ID, Region, Name, Weakness, Drop, Glyph string
			Level, HP, SP                           int
		} `json:"enemies"`
		Commands []struct {
			ID, Label, Hint, Skill, Class        string
			Cost, Heal, SPGain                   int
			Damage                               []int
			ExposesWeakness, Shield, Flee, Limit bool
		} `json:"commands"`
		Items []struct {
			ID, Name, Glyph, Rarity, Description string
			Restore                              *struct {
				Stat   string
				Amount int
			}
			XP int
		} `json:"items"`
		Combat struct {
			Counter            []int
			SPRegen            int
			WeaknessMultiplier float64
			Victory            struct{ XP, Coins, Gems int }
			DropChance         int
			PotionChance       int
			Potion             string
			StartingItems      []struct {
				Item     string
				Quantity int
			}
			Power struct{ Max, PerHit, PerCrit int }
		} `json:"combat"`
	}
	if err := json.Unmarshal(env.Do(http.MethodGet, "/api/catalog", nil).Body.Bytes(), &b); err != nil {
		t.Fatal(err)
	}
	// assets-apply C1: every enemy has a unique id; the six original ones keep id = region (door 3)
	enemies := []string{
		"vila|vila|NULL SLIME|3|60|50|null-check|null_shard",
		"slime|vila|SLIME DE CACHE|2|45|40|cache invalidado|null_shard",
		"floresta|floresta|LOG WISP|5|70|55|referência circular|log_essence",
		"slime_verde|floresta|SLIME DE LOG|4|55|45|log rotacionado|log_essence",
		"mercado|mercado|PACOTE MALICIOSO|7|85|60|versão não travada|corrupt_dep",
		"caverna|caverna|EXCEÇÃO SELVAGEM|10|110|70|catch ausente|wild_trace",
		"monstro|caverna|BUG DE PRODUÇÃO|9|100|65|hotfix|wild_trace",
		"torre|torre|RACE CONDITION|15|160|85|mutex ausente|race_core",
		"nuvem|nuvem|MEMORY LEAK ANCESTRAL|22|220|100|garbage collector|memory_crystal",
	}
	if len(b.Enemies) != 15 {
		t.Fatalf("enemies = %d, want 15", len(b.Enemies))
	}
	glyphs := map[string]string{"slime": "(o.o)", "slime_verde": "(-.-)", "monstro": "{>_<}"}
	for _, e := range b.Enemies {
		if want, ok := glyphs[e.ID]; ok && e.Glyph != want {
			t.Errorf("enemy %s glyph = %q, want %q", e.ID, e.Glyph, want)
		}
	}
	ids := map[string]bool{}
	for i, e := range b.Enemies[:len(enemies)] {
		if ids[e.ID] {
			t.Errorf("enemy id %q repeated", e.ID)
		}
		ids[e.ID] = true
		if got := fmt.Sprintf("%s|%s|%s|%d|%d|%d|%s|%s", e.ID, e.Region, e.Name, e.Level, e.HP, e.SP, e.Weakness, e.Drop); got != enemies[i] || e.Glyph == "" {
			t.Errorf("enemy %d = %s (glyph %q), want %s", i, got, e.Glyph, enemies[i])
		}
	}
	commands := []string{
		"fix|FIX|10|14-20|0|false|false|0|false|", "test|TEST|8||0|true|false|0|false|",
		"refactor|REFACTOR|14||18|false|false|0|false|", "plain|PLAIN|0||0|false|true|3|false|",
		"fe1|</> HOTFIX|12||26|false|false|0|false|fe1", "fe2|{} PAIR|10||0|true|false|4|false|fe2",
		"fe3|~ DESIGN|18||32|false|false|8|false|fe3", "fe4|<a> A11Y|12|12-16|8|false|true|0|false|fe4",
		"fe5|@ MEDIA|6||0|false|false|16|false|fe5", "fe6|# LIGHTHOUSE|16|22-30|0|false|false|0|false|fe6",
		"fe7|* WORKER|20||40|false|false|0|false|fe7", "fe8|& HYDRATE|26||45|false|false|12|false|fe8",
		"be1|$_ ENDPOINT|12|18-24|0|false|false|0|false|be1", "be2|[] QUERY|16|24-32|0|false|false|0|false|be2",
		"be3|## DEADLOCK|22|32-42|0|false|false|0|false|be3", "be4|% CACHE|12||18|false|false|0|false|be4",
		"be5|=> MIGRATE|14|10-14|0|true|false|0|false|be5", "be6|&& THREADS|24|34-42|0|false|false|0|false|be6",
		"be7|!! HOTPATH|14||8|false|true|0|false|be7", "be8|>> SHARD|30|40-50|0|false|false|0|false|be8",
		"do1|>_ HEALTHCHECK|10||10|false|true|0|false|do1", "do2|:: FIREWALL|14||16|false|true|0|false|do2",
		"do3|^ CIRCUIT|12||0|false|true|6|false|do3", "do4|[+] BACKUP|16||30|false|false|0|false|do4",
		"do5|<> BALANCE|8||0|false|true|10|false|do5", "do6|@@ CANARY|12|14-20|0|true|true|0|false|do6",
		"do7||| REPLICA|20||28|false|true|0|false|do7", "do8|{#} TERRAFORM|20|28-38|0|false|false|0|false|do8",
		"fs1|</> SNACK|12||22|false|false|0|false|fs1", "fs2|$_ SCRIPT|12|16-22|0|false|false|0|false|fs2",
		"fs3|:: PAGER|10||8|false|true|0|false|fs3", "fs4|? OVERFLOW|10||16|false|false|0|false|fs4",
		"fs5|$$ FREELA|16|20-28|0|false|false|0|false|fs5", "fs6|++ CRUD|14||20|false|false|0|false|fs6",
		"fs7|~> SEXTA|22|28-38|0|false|false|0|false|fs7", "fs8|<$> MVP|20||20|false|true|6|false|fs8",
		"hot_reload|HOT RELOAD|0|40-40|60|false|false|50|false|", "ship|SHIP IT|0|80-80|0|false|false|0|false|",
		"zero_downtime|ZERO DOWNTIME|0|50-50|60|false|true|0|false|", "monolito|MONOLITO|0|60-60|30|false|false|0|false|",
		"rollback|ROLLBACK|0||0|false|false|0|true|",
	}
	hints := []string{
		"corrige o bug · 14-20 dano", "expõe a fraqueza · crítico", "recupera 18 HP", "defende e recupera 3 SP",
		"cura 26 HP", "expõe a fraqueza e recupera 4 SP", "cura 32 HP e recupera 8 SP",
		"escudo · cura 8 HP · 12-16 dano", "recupera 16 SP", "auditoria · 22-30 dano", "cura 40 HP", "cura 45 HP e recupera 12 SP",
		"golpe forte · 18-24 dano", "query pesada · 24-32", "deadlock · 32-42",
		"recupera 18 HP", "expõe a fraqueza · 10-14", "golpes paralelos · 34-42", "escuda e cura 8 HP", "sharding · 40-50",
		"escuda e cura 10 HP", "escuda e cura 16 HP", "escuda e recupera 6 SP",
		"cura 30 HP", "escuda e recupera 10 SP", "escuda, expõe fraqueza · 14-20", "escuda e cura 28 HP", "revida · 28-38 dano",
		"cura 22 HP", "golpe · 16-22 dano", "escuda e cura 8 HP",
		"cura 16 HP", "entrega · 20-28 dano", "cura 20 HP", "deploy na sexta · 28-38", "escuda, cura 20 HP e recupera 6 SP",
		"especial · 40 dano, cura 60 HP e recupera 50 SP", "o deploy que resolve · 80 dano",
		"especial · escuda, cura 60 HP e 50 dano", "especial · 60 dano e cura 30 HP",
		"volta para o mapa",
	}
	// skill-loadout AC 2: one limit command per class, no skill, after the skill commands.
	limits := map[string]string{"hot_reload": "FRONTEND", "ship": "BACKEND", "zero_downtime": "DEVOPS", "monolito": "FULLSTACK"}
	if len(b.Commands) != len(commands) {
		t.Fatalf("commands = %d, want %d", len(b.Commands), len(commands))
	}
	for i, c := range b.Commands {
		dmg := ""
		if len(c.Damage) == 2 {
			dmg = fmt.Sprintf("%d-%d", c.Damage[0], c.Damage[1])
		}
		got := fmt.Sprintf("%s|%s|%d|%s|%d|%v|%v|%d|%v|%s", c.ID, c.Label, c.Cost, dmg, c.Heal, c.ExposesWeakness, c.Shield, c.SPGain, c.Flee, c.Skill)
		if got != commands[i] || c.Hint != hints[i] {
			t.Errorf("command %d = %s (hint %q), want %s (hint %q)", i, got, c.Hint, commands[i], hints[i])
		}
		if c.Limit != (limits[c.ID] != "") || c.Class != limits[c.ID] {
			t.Errorf("command %s limit %v class %q, want limit %v class %q", c.ID, c.Limit, c.Class, limits[c.ID] != "", limits[c.ID])
		}
	}
	if p := b.Combat.Power; p.Max != 100 || p.PerHit != 10 || p.PerCrit != 20 {
		t.Errorf("combat.power = %+v, want max 100 perHit 10 perCrit 20", p)
	}
	items := []string{
		"null_shard|FRAGMENTO NULL|0x0|COMUM||", "log_essence|ESSÊNCIA DE LOG|</>|COMUM||",
		"corrupt_dep|DEPENDÊNCIA CORROMPIDA|!pkg|INCOMUM||", "wild_trace|STACK TRACE SELVAGEM|{!}|INCOMUM||",
		"race_core|NÚCLEO DE CONCORRÊNCIA|//|RARO||", "memory_crystal|CRISTAL DE MEMÓRIA|^^|LENDÁRIO||",
		"sp_potion|POÇÃO DE CACHE|++|COMUM|sp 30|", "hp_potion|POÇÃO DE MEMÓRIA|HP+|COMUM|hp 40|",
		// XP potions restore nothing in combat; they grant XP when used from the inventory.
		"xp_potion|POÇÃO DE XP|XP+|COMUM||xp 150", "xp_elixir|ELIXIR DE XP|XP++|RARO||xp 500",
		// shop-inventory-avatar AC 1 adds the deploy booster, which restores nothing in combat.
		"boost_deploy|ACELERADOR DE DEPLOY|>>|COMUM||",
		// The body contract adds the redesign token, which restores nothing in combat.
		"redesign_token|TOKEN DE REDESIGN|<~>|RARO||",
	}
	if len(b.Items) != len(items) {
		t.Fatalf("items = %d", len(b.Items))
	}
	for i, it := range b.Items {
		restore, xp := "", ""
		if it.Restore != nil {
			restore = fmt.Sprintf("%s %d", it.Restore.Stat, it.Restore.Amount)
		}
		if it.XP != 0 {
			xp = fmt.Sprintf("xp %d", it.XP)
		}
		if got := fmt.Sprintf("%s|%s|%s|%s|%s|%s", it.ID, it.Name, it.Glyph, it.Rarity, restore, xp); got != items[i] || it.Description == "" {
			t.Errorf("item %d = %s, want %s", i, got, items[i])
		}
	}
	r := b.Combat
	if fmt.Sprint(r.Counter) != "[7 14]" || r.SPRegen != 5 || r.WeaknessMultiplier != 1.8 || r.Victory.XP != 90 || r.Victory.Coins != 40 ||
		r.Victory.Gems != 1 || r.DropChance != 65 || r.PotionChance != 30 || r.Potion != "sp_potion" ||
		len(r.StartingItems) != 1 || r.StartingItems[0].Item != "sp_potion" || r.StartingItems[0].Quantity != 2 {
		t.Errorf("combat rules = %+v", r)
	}
}

// Skin palettes of the avatar contract: tone, hair color and eyes of each paid skin.
var palettes = map[string]map[string][]string{
	"neon": {
		"tone":      {"#1a6a70", "#2a9aa0", "#5ad2d2", "#a0f4f0"},
		"hairColor": {"#6a1a4a", "#9c2a6c", "#d04a98", "#f080c0"},
		"eyes":      {"#0c3060", "#1450a0", "#2a78d0", "#62a8f0"},
	},
	"shadow": {
		"tone":      {"#3a2a5a", "#54407e", "#7058a2", "#9478c4"},
		"hairColor": {"#0c0818", "#1a1030", "#2a1c48", "#3e2c66"},
		"eyes":      {"#2e3640", "#4a5460", "#6c7884", "#98a4b0"},
	},
	"golden": {
		"tone":      {"#886018", "#c08c20", "#f0c040", "#fce484"},
		"hairColor": {"#a08a50", "#c8b070", "#e8d498", "#fff4c8"},
		"eyes":      {"#6a4210", "#946018", "#be8424", "#e0aa40"},
	},
}

// C1
func TestCatalog_ServesShop(t *testing.T) {
	env := apptest.New(t)
	type price struct {
		Currency string `json:"currency"`
		Amount   int    `json:"amount"`
	}
	type bonus struct {
		Type   string `json:"type"`
		Amount int    `json:"amount"`
	}
	var b struct {
		GearSlots []struct{ ID, Name string } `json:"gearSlots"`
		Gear      []struct {
			ID, Name, Glyph, Slot, Rarity, Description string
			Price                                      *price
			Bonus                                      *bonus
		} `json:"gear"`
		Skins []struct {
			ID, Name, Rarity, Description string
			Palette                       map[string][]string
			Price                         *price
			Bonus                         *bonus
		} `json:"skins"`
		Items []struct {
			ID, Name, Glyph, Rarity, Description string
			Price                                *price
		} `json:"items"`
	}
	rec := env.Do(http.MethodGet, "/api/catalog", nil)
	if err := json.Unmarshal(rec.Body.Bytes(), &b); err != nil {
		t.Fatal(err)
	}
	var raw struct {
		Skins []map[string]json.RawMessage `json:"skins"`
	}
	if err := json.Unmarshal(rec.Body.Bytes(), &raw); err != nil {
		t.Fatal(err)
	}

	slots := []string{
		"cabeca|CABEÇA", "oculos|ÓCULOS", "brinco|BRINCO", "colar|COLAR", "torso|TORSO", "cinto|CINTO",
		"pernas|PERNAS", "pe|PÉ", "maos|MÃOS", "acessorio|ACESSÓRIO", "bebida|BEBIDA",
	}
	if len(b.GearSlots) != len(slots) {
		t.Fatalf("gearSlots = %d, want %d", len(b.GearSlots), len(slots))
	}
	for i, s := range b.GearSlots {
		if got := s.ID + "|" + s.Name; got != slots[i] {
			t.Errorf("slot %d = %s, want %s", i, got, slots[i])
		}
	}

	gear := []string{
		"macbook|MACBOOK PRO|acessorio|RARO|gems 120|dmg 8",
		"monitor|MONITOR ULTRAWIDE|acessorio|LENDÁRIO|gems 200|sp 20",
		"cafe|CAFÉ EXPRESSO|bebida|COMUM|coins 50|sp 12",
		"moletom|MOLETOM CONFORTÁVEL|torso|COMUM|coins 70|hp 15",
		"cadeira|CADEIRA ERGONÔMICA|torso|RARO|gems 150|hp 30",
		"fone|FONE COM CANCELAMENTO|acessorio|INCOMUM|gems 90|dmg 6",
		"bone|BONÉ DE HACKATHON|cabeca|COMUM|coins 60|hp 10",
		"oculos_luz|ÓCULOS ANTI LUZ AZUL|oculos|INCOMUM|gems 50|dmg 4",
		"brinco_bit|BRINCO DE BIT|brinco|INCOMUM|gems 40|sp 8",
		"cracha|CRACHÁ DE ACESSO|colar|COMUM|coins 80|hp 12",
		"cinto_util|CINTO DE UTILIDADES|cinto|INCOMUM|coins 110|sp 10",
		"calca_cargo|CALÇA CARGO|pernas|COMUM|coins 90|hp 18",
		"tenis_sprint|TÊNIS DE SPRINT|pe|COMUM|coins 70|sp 6",
		"luvas_dev|LUVAS SEM DEDO|maos|RARO|gems 100|dmg 7",
	}
	glyphs := map[string]string{
		"bone": "[^]", "oculos_luz": "(oo)", "brinco_bit": "o1", "cracha": "[ID]",
		"cinto_util": "[=]", "calca_cargo": "||", "tenis_sprint": "_/>", "luvas_dev": "[m]",
	}
	descriptions := map[string]string{
		"bone":         "Brinde do último hackathon. Segura o sol e o burnout.",
		"oculos_luz":   "Enxerga o bug antes dele aparecer na tela.",
		"brinco_bit":   "Um 0 e um 1 pendurados. Equilíbrio binário.",
		"cracha":       "Libera todas as salas do servidor, até a de produção.",
		"cinto_util":   "Pendrive, cabo USB e chave de fenda sempre à mão.",
		"calca_cargo":  "Bolsos para adaptadores, snacks e mais adaptadores.",
		"tenis_sprint": "Entrega a sprint sem tropeçar no prazo.",
		"luvas_dev":    "Mãos quentes no ar-condicionado e digitação a mil.",
	}
	// The forge's craft-only gear follows these priced pieces (forge C2).
	if len(b.Gear) < len(gear) {
		t.Fatalf("gear = %d, want at least %d", len(b.Gear), len(gear))
	}
	for i, g := range b.Gear[:len(gear)] {
		if g.Price == nil || g.Bonus == nil {
			t.Errorf("gear %s lacks price or bonus", g.ID)
			continue
		}
		got := fmt.Sprintf("%s|%s|%s|%s|%s %d|%s %d", g.ID, g.Name, g.Slot, g.Rarity, g.Price.Currency, g.Price.Amount, g.Bonus.Type, g.Bonus.Amount)
		if got != gear[i] || g.Glyph == "" || g.Description == "" {
			t.Errorf("gear %d = %s (glyph %q), want %s", i, got, g.Glyph, gear[i])
		}
		if want, ok := glyphs[g.ID]; ok && g.Glyph != want {
			t.Errorf("gear %s glyph = %q, want %q", g.ID, g.Glyph, want)
		}
		if want, ok := descriptions[g.ID]; ok && g.Description != want {
			t.Errorf("gear %s description = %q, want %q", g.ID, g.Description, want)
		}
	}
	// Every avatar slot has at least one piece the shop sells.
	for _, s := range b.GearSlots {
		sold := false
		for _, g := range b.Gear {
			sold = sold || (g.Slot == s.ID && g.Price != nil)
		}
		if !sold {
			t.Errorf("slot %s has no priced gear", s.ID)
		}
	}

	skins := []string{
		"default|DEV PADRÃO|PADRÃO|gems 0|-",
		"neon|DEV NEON|INCOMUM|gems 60|dmg 5",
		"shadow|DEV SOMBRIO|RARO|gems 80|sp 10",
		"golden|DEV DOURADO|LENDÁRIO|gems 150|hp 20",
	}
	if len(b.Skins) != len(skins) {
		t.Fatalf("skins = %d, want 4", len(b.Skins))
	}
	for i, s := range b.Skins {
		bonusTxt := "-"
		if s.Bonus != nil {
			bonusTxt = fmt.Sprintf("%s %d", s.Bonus.Type, s.Bonus.Amount)
		}
		if s.Price == nil {
			t.Errorf("skin %s lacks price", s.ID)
			continue
		}
		got := fmt.Sprintf("%s|%s|%s|%s %d|%s", s.ID, s.Name, s.Rarity, s.Price.Currency, s.Price.Amount, bonusTxt)
		if got != skins[i] || s.Description == "" {
			t.Errorf("skin %d = %s, want %s", i, got, skins[i])
		}
		if _, has := raw.Skins[i]["filter"]; has {
			t.Errorf("skin %s still has a filter: %s", s.ID, raw.Skins[i]["filter"])
		}
		if s.ID == "default" {
			if string(raw.Skins[i]["palette"]) != "{}" {
				t.Errorf("default palette = %s, want {}", raw.Skins[i]["palette"])
			}
			if string(raw.Skins[i]["bonus"]) != "null" {
				t.Errorf("default bonus = %s, want null", raw.Skins[i]["bonus"])
			}
		} else if !reflect.DeepEqual(s.Palette, palettes[s.ID]) {
			t.Errorf("skin %s palette = %v, want %v", s.ID, s.Palette, palettes[s.ID])
		}
	}

	prices := map[string]string{
		"sp_potion": "gems 15", "hp_potion": "gems 12", "xp_potion": "coins 120", "xp_elixir": "gems 50",
		"boost_deploy": "gems 35", "redesign_token": "gems 100",
	}
	seen := map[string]bool{}
	for _, it := range b.Items {
		want, priced := prices[it.ID]
		switch {
		case priced && (it.Price == nil || fmt.Sprintf("%s %d", it.Price.Currency, it.Price.Amount) != want):
			t.Errorf("item %s price = %+v, want %s", it.ID, it.Price, want)
		case it.ID == "null_shard" && it.Price != nil:
			t.Errorf("null_shard price = %+v, want none", it.Price)
		}
		if it.ID == "boost_deploy" && (it.Name != "ACELERADOR DE DEPLOY" || it.Glyph != ">>" || it.Rarity != "COMUM") {
			t.Errorf("boost_deploy = %+v", it)
		}
		if it.ID == "redesign_token" && (it.Name != "TOKEN DE REDESIGN" || it.Glyph != "<~>" || it.Rarity != "RARO") {
			t.Errorf("redesign_token = %+v", it)
		}
		if it.ID == "xp_potion" && it.Description != "Concede 150 XP. Use pelo inventário, fora do Bug Fight." {
			t.Errorf("xp_potion description = %q", it.Description)
		}
		if it.ID == "xp_elixir" && it.Description != "Concede 500 XP. Use pelo inventário, fora do Bug Fight." {
			t.Errorf("xp_elixir description = %q", it.Description)
		}
		seen[it.ID] = true
	}
	for id := range prices {
		if !seen[id] {
			t.Errorf("item %s missing", id)
		}
	}
	if !seen["null_shard"] {
		t.Error("null_shard missing")
	}
}

// C1 (office)
func TestCatalog_ServesOffice(t *testing.T) {
	env := apptest.New(t)
	rec := env.Do(http.MethodGet, "/api/catalog", nil)
	var b struct {
		Office struct {
			Zones []struct {
				ID, Name string
				Cells    int
			} `json:"zones"`
			Categories []struct{ ID, Name string }  `json:"categories"`
			Furniture  []map[string]json.RawMessage `json:"furniture"`
			Levels     []struct {
				Min  int
				Name string
			} `json:"levels"`
			MaxDeployCut int `json:"maxDeployCut"`
		} `json:"office"`
	}
	if err := json.Unmarshal(rec.Body.Bytes(), &b); err != nil {
		t.Fatal(err)
	}
	o := b.Office

	zones := []string{
		"mesa|MESA|1", "cadeira|CADEIRA|1", "notebook|NOTEBOOK|1", "monitor|MONITORES|3",
		"mesa_item|NA MESA|2", "quadro|QUADROS|6", "planta|PLANTAS|4", "sofa|SOFÁ|1", "tapete|TAPETE|1",
		"estante|ESTANTE|2", "decor|DECORAÇÃO|3", "tech|TECH|2", "mascote|MASCOTES|2",
	}
	if len(o.Zones) != len(zones) {
		t.Fatalf("zones = %d, want %d", len(o.Zones), len(zones))
	}
	for i, z := range o.Zones {
		if got := fmt.Sprintf("%s|%s|%d", z.ID, z.Name, z.Cells); got != zones[i] {
			t.Errorf("zone %d = %s, want %s", i, got, zones[i])
		}
	}

	levels := []string{"0|CANTINHO", "30|HOME OFFICE", "70|ESTÚDIO", "120|LAB DEV", "180|SEDE DEVSERVE"}
	if len(o.Levels) != len(levels) {
		t.Fatalf("levels = %d, want 5", len(o.Levels))
	}
	for i, l := range o.Levels {
		if got := fmt.Sprintf("%d|%s", l.Min, l.Name); got != levels[i] {
			t.Errorf("level %d = %s, want %s", i, got, levels[i])
		}
	}

	if o.MaxDeployCut != 40 {
		t.Errorf("maxDeployCut = %d, want 40", o.MaxDeployCut)
	}

	// id, category, name, zone, price, comfort, bonus - the fields the office-keyart plan fixes, for all 45.
	furniture := [][7]string{
		{"mesa", "moveis", "MESA EM L", "mesa", "coins 60", "8", "xp 3"},
		{"cadeira_gamer", "moveis", "CADEIRA GAMER", "cadeira", "gems 40", "10", "spregen 1"},
		{"monitor", "moveis", "MONITOR", "monitor", "gems 30", "6", "deploy 2"},
		{"laptop", "moveis", "LAPTOP", "notebook", "coins 80", "5", "xp 2"},
		{"estante", "moveis", "ESTANTE DE LIVROS", "estante", "coins 45", "6", "xp 2"},
		{"sofa", "moveis", "SOFÁ", "sofa", "coins 90", "12", "spregen 1"},
		{"puff", "moveis", "PUFF", "sofa", "coins 40", "7", "-"},
		{"cama", "moveis", "CAMA", "sofa", "coins 120", "14", "spregen 2"},
		{"gaveteiro", "moveis", "GAVETEIRO", "estante", "coins 35", "4", "-"},
		{"prateleira", "moveis", "PRATELEIRA", "quadro", "coins 30", "4", "xp 1"},
		{"planta", "moveis", "PLANTA DE CANTO", "planta", "coins 25", "5", "-"},
		{"luminaria", "moveis", "LUMINÁRIA", "decor", "coins 25", "5", "-"},
		{"setup2", "moveis", "SETUP 2 TELAS", "monitor", "gems 90", "14", "deploy 5"},
		{"cafeteira", "moveis", "CAFETEIRA", "mesa_item", "coins 55", "7", "spregen 2"},
		{"quadro", "decoracoes", "QUADRO", "quadro", "coins 20", "3", "-"},
		{"poster", "decoracoes", "PÔSTER RETRÔ", "quadro", "coins 20", "4", "-"},
		{"relogio", "decoracoes", "RELÓGIO", "quadro", "coins 30", "3", "deploy 1"},
		{"trofeu", "decoracoes", "TROFÉU", "mesa_item", "gems 25", "6", "xp 2"},
		{"guitarra", "decoracoes", "GUITARRA", "decor", "coins 70", "8", "spregen 1"},
		{"estatua", "decoracoes", "ESTÁTUA", "mesa_item", "gems 30", "7", "-"},
		{"livros", "decoracoes", "LIVROS", "estante", "coins 20", "3", "xp 1"},
		{"almofada", "decoracoes", "ALMOFADA", "decor", "coins 15", "3", "-"},
		{"tapete", "decoracoes", "TAPETE PIXELADO", "tapete", "coins 30", "4", "-"},
		{"caixa", "decoracoes", "CAIXA", "decor", "coins 10", "1", "-"},
		{"camiseta", "decoracoes", "CAMISETA", "quadro", "coins 25", "3", "-"},
		{"boneco", "decoracoes", "BONECO", "mesa_item", "coins 35", "4", "-"},
		{"neon", "decoracoes", "LETREIRO NEON", "quadro", "gems 35", "12", "-"},
		{"kanban", "decoracoes", "QUADRO KANBAN", "quadro", "coins 50", "5", "xp 2"},
		{"janela", "decoracoes", "JANELA COM VISTA", "quadro", "gems 60", "15", "-"},
		{"servidor", "tecnologias", "SERVIDOR", "tech", "gems 80", "8", "deploy 5"},
		{"pc", "tecnologias", "PC", "tech", "coins 150", "7", "deploy 3"},
		{"nas", "tecnologias", "NAS", "tech", "gems 50", "5", "deploy 3"},
		{"router", "tecnologias", "ROUTER", "mesa_item", "coins 60", "4", "deploy 2"},
		{"nuvem", "tecnologias", "NUVEM", "quadro", "gems 45", "10", "deploy 3"},
		{"painel", "tecnologias", "PAINEL", "quadro", "gems 55", "6", "xp 3"},
		{"monitor_ops", "tecnologias", "MONITORAMENTO", "monitor", "gems 40", "5", "deploy 2"},
		{"rack", "tecnologias", "RACK CASEIRO", "tech", "gems 70", "9", "deploy 6"},
		{"github", "mascotes", "GITHUB", "mascote", "gems 50", "10", "xp 3"},
		{"python", "mascotes", "PYTHON", "mascote", "gems 50", "10", "xp 3"},
		{"java", "mascotes", "JAVA", "mascote", "gems 45", "9", "spregen 1"},
		{"go", "mascotes", "GO", "mascote", "gems 50", "10", "deploy 3"},
		{"nodejs", "mascotes", "NODE.JS", "mascote", "gems 45", "9", "spregen 1"},
		{"react", "mascotes", "REACT", "mascote", "gems 45", "9", "xp 2"},
		{"rust", "mascotes", "RUST", "mascote", "gems 55", "10", "spregen 2"},
		{"docker", "mascotes", "DOCKER", "mascote", "gems 55", "10", "deploy 4"},
	}
	// glyph, color, description of the 12 pieces that predate the keyart, unchanged.
	kept := map[string][3]string{
		"mesa":          {"[==]", "#ffc93c", "Espaço para dois monitores e o café."},
		"cadeira_gamer": {"[|]", "#e05252", "Plantão de madrugada sem dor nas costas."},
		"setup2":        {"][", "#45b7ff", "Build de um lado, log do outro."},
		"rack":          {"::", "#6bd425", "Servidor local zumbindo no canto."},
		"cafeteira":     {"{C}", "#ffc93c", "Combustível renovável do dev."},
		"estante":       {"|||", "#b46cf0", "Documentação que ninguém lê, mas inspira."},
		"planta":        {"^", "#6bd425", "Oxigênio e um pouco de sanidade."},
		"tapete":        {"##", "#8b6cf0", "Aquece a sala e abafa o teclado."},
		"neon":          {"~~", "#45b7ff", "IT WORKS ON MY MACHINE em ciano."},
		"poster":        {"[#]", "#ffc93c", "Key art do DevServer emoldurada."},
		"kanban":        {"[+]", "#dbeeff", "Post-its que viram sprint."},
		"janela":        {"[/]", "#8fc3e8", "Luz natural entre dois deploys."},
	}
	if len(o.Furniture) != len(furniture) {
		t.Fatalf("furniture = %d, want %d", len(o.Furniture), len(furniture))
	}
	keys := []string{"id", "category", "name", "glyph", "color", "zone", "price", "comfort", "bonus", "description"}
	for i, f := range o.Furniture {
		if len(f) != len(keys) {
			t.Errorf("furniture %d has %d fields, want %d", i, len(f), len(keys))
		}
		for _, key := range keys {
			if _, ok := f[key]; !ok {
				t.Errorf("furniture %d lacks %s", i, key)
			}
		}
		var p struct {
			ID, Category, Name, Glyph, Color, Zone, Description string
			Price                                               struct {
				Currency string
				Amount   int
			}
			Comfort int
			Bonus   *struct {
				Type   string
				Amount int
			}
		}
		raw, _ := json.Marshal(f)
		if err := json.Unmarshal(raw, &p); err != nil {
			t.Fatal(err)
		}
		bonus := "-"
		if p.Bonus != nil {
			bonus = fmt.Sprintf("%s %d", p.Bonus.Type, p.Bonus.Amount)
		}
		got := [7]string{p.ID, p.Category, p.Name, p.Zone, fmt.Sprintf("%s %d", p.Price.Currency, p.Price.Amount), fmt.Sprint(p.Comfort), bonus}
		if got != furniture[i] {
			t.Errorf("furniture %d = %v, want %v", i, got, furniture[i])
		}
		if k, ok := kept[p.ID]; ok {
			if g := [3]string{p.Glyph, p.Color, p.Description}; g != k {
				t.Errorf("furniture %s glyph/color/description = %v, want %v", p.ID, g, k)
			}
		} else if p.Glyph == "" || p.Color == "" || p.Description == "" {
			t.Errorf("furniture %s lacks glyph, color or description", p.ID)
		}
	}

	categories := []string{"moveis|MÓVEIS", "decoracoes|DECORAÇÕES", "tecnologias|TECNOLOGIAS", "mascotes|MASCOTES"}
	if len(o.Categories) != len(categories) {
		t.Fatalf("categories = %d, want 4", len(o.Categories))
	}
	for i, c := range o.Categories {
		if got := c.ID + "|" + c.Name; got != categories[i] {
			t.Errorf("category %d = %s, want %s", i, got, categories[i])
		}
	}
}

type officeJSON struct {
	Zones []struct {
		ID    string
		Cells int
	} `json:"zones"`
	Categories []struct{ ID string } `json:"categories"`
	Furniture  []struct {
		ID, Category, Zone string
	} `json:"furniture"`
	Lights []struct {
		ID, Name string
		Comfort  int
	} `json:"lights"`
	Templates []struct {
		ID, Name, Description string
		Pieces                []struct {
			Zone      string
			Position  int
			Furniture string
		}
	} `json:"templates"`
}

func servedOffice(t *testing.T) officeJSON {
	t.Helper()
	rec := apptest.New(t).Do(http.MethodGet, "/api/catalog", nil)
	var b struct {
		Office officeJSON `json:"office"`
	}
	if err := json.Unmarshal(rec.Body.Bytes(), &b); err != nil {
		t.Fatal(err)
	}
	return b.Office
}

// C2 (office-keyart)
func TestCatalog_ServesOfficeLightsAndTemplates(t *testing.T) {
	o := servedOffice(t)
	lights := []string{"natural|NATURAL|0", "quente|LUZ QUENTE|30", "noite|NOITE|70", "neon|NEON|120"}
	if len(o.Lights) != len(lights) {
		t.Fatalf("lights = %d, want 4", len(o.Lights))
	}
	for i, l := range o.Lights {
		if got := fmt.Sprintf("%s|%s|%d", l.ID, l.Name, l.Comfort); got != lights[i] {
			t.Errorf("light %d = %s, want %s", i, got, lights[i])
		}
	}
	templates := []string{
		"basico|BÁSICO|quadro 2 quadro,quadro 4 relogio,planta 0 planta,mesa 0 mesa,notebook 0 laptop,decor 0 luminaria,tapete 0 tapete",
		"conforto|CONFORTO|quadro 0 prateleira,quadro 2 quadro,quadro 3 janela,estante 0 estante,sofa 0 sofa,decor 0 luminaria,mesa 0 mesa,planta 0 planta,tapete 0 tapete,decor 1 almofada",
		"profissional|PROFISSIONAL|quadro 2 kanban,quadro 3 janela,quadro 5 painel,tech 0 servidor,tech 1 rack,mesa 0 mesa,monitor 0 setup2,mesa_item 0 cafeteira,planta 0 planta,tapete 0 tapete,cadeira 0 cadeira_gamer",
		"gamer|GAMER|quadro 2 neon,quadro 3 nuvem,quadro 4 poster,tech 0 pc,mesa_item 0 router,monitor 0 setup2,mesa_item 1 boneco,sofa 0 puff,decor 1 guitarra,cadeira 0 cadeira_gamer,tapete 0 tapete",
	}
	if len(o.Templates) != len(templates) {
		t.Fatalf("templates = %d, want 4", len(o.Templates))
	}
	for i, tp := range o.Templates {
		pieces := []string{}
		for _, p := range tp.Pieces {
			pieces = append(pieces, fmt.Sprintf("%s %d %s", p.Zone, p.Position, p.Furniture))
		}
		if got := tp.ID + "|" + tp.Name + "|" + strings.Join(pieces, ","); got != templates[i] {
			t.Errorf("template %d = %s, want %s", i, got, templates[i])
		}
		if tp.Description == "" {
			t.Errorf("template %s has no description", tp.ID)
		}
	}
}

// C3 (office-keyart)
func TestCatalog_OfficeReferencesResolve(t *testing.T) {
	o := servedOffice(t)
	cells := map[string]int{}
	for _, z := range o.Zones {
		cells[z.ID] = z.Cells
	}
	categories := map[string]bool{}
	for _, c := range o.Categories {
		categories[c.ID] = true
	}
	zoneOf := map[string]string{}
	for _, f := range o.Furniture {
		zoneOf[f.ID] = f.Zone
		if !categories[f.Category] {
			t.Errorf("furniture %s category %q is not a catalog category", f.ID, f.Category)
		}
	}
	for _, tp := range o.Templates {
		seen := map[string]bool{}
		for _, p := range tp.Pieces {
			cell := fmt.Sprintf("%s %d", p.Zone, p.Position)
			n, ok := cells[p.Zone]
			switch {
			case !ok || p.Position < 0 || p.Position >= n:
				t.Errorf("template %s: %s is not a catalog cell", tp.ID, cell)
			case zoneOf[p.Furniture] == "":
				t.Errorf("template %s: %s is not catalog furniture", tp.ID, p.Furniture)
			case zoneOf[p.Furniture] != p.Zone:
				t.Errorf("template %s: %s goes in %s, not %s", tp.ID, p.Furniture, zoneOf[p.Furniture], p.Zone)
			case seen[cell]:
				t.Errorf("template %s: %s twice", tp.ID, cell)
			}
			seen[cell] = true
		}
	}
}

// C1 (server-room)
func TestCatalog_ServesRack(t *testing.T) {
	env := apptest.New(t)
	rec := env.Do(http.MethodGet, "/api/catalog", nil)
	var b struct {
		Rack any `json:"rack"`
	}
	if err := json.Unmarshal(rec.Body.Bytes(), &b); err != nil {
		t.Fatal(err)
	}
	// Every field by value, key names included; the order of stats and components is the prototype's.
	const want = `{
		"slots": 6,
		"stats": [
			{"id": "power", "name": "POWER", "color": "#45b7ff", "base": 20, "max": 100, "step": 10, "bonus": "dmg"},
			{"id": "ram", "name": "RAM", "color": "#6bd425", "base": 15, "max": 100, "step": 5, "bonus": "sp"},
			{"id": "uptime", "name": "UPTIME", "color": "#ffc93c", "base": 60, "max": 99, "step": 1, "bonus": "coins"}
		],
		"components": [
			{"id": "cpu", "name": "CPU 8-CORE", "glyph": "::", "color": "#45b7ff", "price": {"currency": "coins", "amount": 80}, "effects": [{"stat": "power", "amount": 25}]},
			{"id": "ram", "name": "RAM 32GB", "glyph": "[]", "color": "#6bd425", "price": {"currency": "coins", "amount": 60}, "effects": [{"stat": "ram", "amount": 30}]},
			{"id": "ssd", "name": "SSD NVME", "glyph": "=", "color": "#ffc93c", "price": {"currency": "coins", "amount": 70}, "effects": [{"stat": "power", "amount": 12}, {"stat": "uptime", "amount": 8}]},
			{"id": "cache", "name": "CACHE REDIS", "glyph": "~", "color": "#e05252", "price": {"currency": "coins", "amount": 90}, "effects": [{"stat": "power", "amount": 18}]},
			{"id": "lb", "name": "LOAD BALANCER", "glyph": ">>", "color": "#b46cf0", "price": {"currency": "coins", "amount": 120}, "effects": [{"stat": "uptime", "amount": 20}]},
			{"id": "gpu", "name": "GPU EDGE", "glyph": "#", "color": "#45b7ff", "price": {"currency": "coins", "amount": 150}, "effects": [{"stat": "power", "amount": 40}]}
		]
	}`
	var w any
	if err := json.Unmarshal([]byte(want), &w); err != nil {
		t.Fatal(err)
	}
	if !reflect.DeepEqual(b.Rack, w) {
		got, _ := json.Marshal(b.Rack)
		t.Fatalf("rack = %s", got)
	}
}

type forgePrice struct {
	Currency string `json:"currency"`
	Amount   int    `json:"amount"`
}

// C1 (forge)
func TestCatalog_ServesForge(t *testing.T) {
	env := apptest.New(t)
	rec := env.Do(http.MethodGet, "/api/catalog", nil)
	var b struct {
		Recipes []struct {
			ID     string `json:"id"`
			Output struct {
				Kind string `json:"kind"`
				ID   string `json:"id"`
			} `json:"output"`
			Ingredients []struct {
				Item     string `json:"item"`
				Quantity int    `json:"quantity"`
			} `json:"ingredients"`
			Price *forgePrice `json:"price"`
		} `json:"recipes"`
	}
	if err := json.Unmarshal(rec.Body.Bytes(), &b); err != nil {
		t.Fatal(err)
	}
	var raw struct {
		Recipes []map[string]json.RawMessage `json:"recipes"`
	}
	if err := json.Unmarshal(rec.Body.Bytes(), &raw); err != nil {
		t.Fatal(err)
	}
	want := []string{
		"forja_cache|item sp_potion|null_shard 2|-",
		"forja_memoria|item hp_potion|log_essence 2|-",
		"forja_acelerador|item boost_deploy|corrupt_dep 1,wild_trace 1|coins 20",
		"forja_caneca|gear caneca_log|log_essence 3,null_shard 2|coins 40",
		"forja_hoodie|gear hoodie_trace|wild_trace 3,corrupt_dep 2|coins 80",
		"forja_teclado|gear teclado_race|race_core 2,memory_crystal 1,wild_trace 3|coins 150",
	}
	if len(b.Recipes) != len(want) {
		t.Fatalf("recipes = %d, want %d", len(b.Recipes), len(want))
	}
	for i, r := range b.Recipes {
		ings := []string{}
		for _, in := range r.Ingredients {
			ings = append(ings, fmt.Sprintf("%s %d", in.Item, in.Quantity))
		}
		price := "-"
		if r.Price != nil {
			price = fmt.Sprintf("%s %d", r.Price.Currency, r.Price.Amount)
		}
		got := fmt.Sprintf("%s|%s %s|%s|%s", r.ID, r.Output.Kind, r.Output.ID, strings.Join(ings, ","), price)
		if got != want[i] {
			t.Errorf("recipe %d = %s, want %s", i, got, want[i])
		}
		if _, has := raw.Recipes[i]["price"]; has != (r.Price != nil) || (price == "-") == has {
			t.Errorf("recipe %s: price key present = %v, want %v", r.ID, has, price != "-")
		}
	}
}

// C2 (forge)
func TestCatalog_ServesForgeGear(t *testing.T) {
	env := apptest.New(t)
	rec := env.Do(http.MethodGet, "/api/catalog", nil)
	var b struct {
		Gear []struct {
			ID, Name, Glyph, Slot, Rarity, Description string
			Price                                      *forgePrice
			Bonus                                      *struct {
				Type   string `json:"type"`
				Amount int    `json:"amount"`
			}
		} `json:"gear"`
	}
	if err := json.Unmarshal(rec.Body.Bytes(), &b); err != nil {
		t.Fatal(err)
	}
	var raw struct {
		Gear []map[string]json.RawMessage `json:"gear"`
	}
	if err := json.Unmarshal(rec.Body.Bytes(), &raw); err != nil {
		t.Fatal(err)
	}
	want := []string{
		"macbook|price gems 120",
		"monitor|price gems 200",
		"cafe|price coins 50",
		"moletom|price coins 70",
		"cadeira|price gems 150",
		"fone|price gems 90",
		"bone|price coins 60",
		"oculos_luz|price gems 50",
		"brinco_bit|price gems 40",
		"cracha|price coins 80",
		"cinto_util|price coins 110",
		"calca_cargo|price coins 90",
		"tenis_sprint|price coins 70",
		"luvas_dev|price gems 100",
		"caneca_log|CANECA DE LOGS|[u]|bebida|INCOMUM|Café coado no filtro de stack trace.|sp 16",
		"hoodie_trace|MOLETOM STACK TRACE|{#}|torso|RARO|Cada linha do erro costurada à mão.|hp 36",
		"teclado_race|TECLADO RACE CONDITION|[kbd]|acessorio|LENDÁRIO|As teclas chegam antes de você apertar.|dmg 12",
	}
	const priced = 14
	if len(b.Gear) != len(want) {
		t.Fatalf("gear = %d, want %d", len(b.Gear), len(want))
	}
	for i, g := range b.Gear {
		_, hasPrice := raw.Gear[i]["price"]
		var got string
		if i < priced {
			if g.Price == nil {
				t.Errorf("gear %s lacks price", g.ID)
				continue
			}
			got = fmt.Sprintf("%s|price %s %d", g.ID, g.Price.Currency, g.Price.Amount)
		} else {
			if hasPrice {
				t.Errorf("gear %s has a price key: %s", g.ID, raw.Gear[i]["price"])
			}
			if g.Bonus == nil {
				t.Errorf("gear %s lacks bonus", g.ID)
				continue
			}
			got = fmt.Sprintf("%s|%s|%s|%s|%s|%s|%s %d", g.ID, g.Name, g.Glyph, g.Slot, g.Rarity, g.Description, g.Bonus.Type, g.Bonus.Amount)
		}
		if got != want[i] {
			t.Errorf("gear %d = %s, want %s", i, got, want[i])
		}
	}
}

// C3 (forge)
func TestCatalog_RecipesReferenceCatalog(t *testing.T) {
	c, err := catalog.Load()
	if err != nil {
		t.Fatal(err)
	}
	made := map[string]bool{}
	for _, r := range c.Recipes {
		switch r.Output.Kind {
		case "item":
			if _, ok := c.Item(r.Output.ID); !ok {
				t.Errorf("recipe %s makes unknown item %q", r.ID, r.Output.ID)
			}
		case "gear":
			if _, ok := c.GearItem(r.Output.ID); !ok {
				t.Errorf("recipe %s makes unknown gear %q", r.ID, r.Output.ID)
			}
			made[r.Output.ID] = true
		default:
			t.Errorf("recipe %s output kind = %q, want item or gear", r.ID, r.Output.Kind)
		}
		if len(r.Ingredients) == 0 {
			t.Errorf("recipe %s has no ingredients", r.ID)
		}
		for _, in := range r.Ingredients {
			if _, ok := c.Item(in.Item); !ok {
				t.Errorf("recipe %s uses unknown item %q", r.ID, in.Item)
			}
			if in.Quantity < 1 {
				t.Errorf("recipe %s uses %d of %s, want at least 1", r.ID, in.Quantity, in.Item)
			}
		}
	}
	for _, g := range c.Gear {
		if g.Price == nil && !made[g.ID] {
			t.Errorf("gear %s has no price and no recipe", g.ID)
		}
	}
}

// Avatar C1: parts, every option and the defaults by value, as the avatar contract lists them.
func TestCatalog_ServesAvatar(t *testing.T) {
	env := apptest.New(t)
	rec := env.Do(http.MethodGet, "/api/catalog", nil)
	var b struct {
		Avatar struct {
			Parts    []map[string]string          `json:"parts"`
			Bodies   []map[string]json.RawMessage `json:"bodies"`
			Options  []map[string]json.RawMessage `json:"options"`
			Defaults map[string]string            `json:"defaults"`
		} `json:"avatar"`
	}
	if err := json.Unmarshal(rec.Body.Bytes(), &b); err != nil {
		t.Fatal(err)
	}
	a := b.Avatar

	parts := []string{
		"tone|PELE|color|", "eyes|OLHOS|color|", "hair|CABELO|style|", "hairColor|COR DO CABELO|color|",
		"beard|BARBA|style|", "glasses|ÓCULOS|style|",
		"top|ROUPA|style|torso", "topColor|COR DA ROUPA|color|", "bottomColor|CALÇA|color|", "laptop|NOTEBOOK|style|",
	}
	if len(a.Parts) != len(parts) {
		t.Fatalf("parts = %d, want %d", len(a.Parts), len(parts))
	}
	for i, p := range a.Parts {
		if got := p["id"] + "|" + p["name"] + "|" + p["kind"] + "|" + p["gearSlot"]; got != parts[i] {
			t.Errorf("part %d = %s, want %s", i, got, parts[i])
		}
	}

	// Body contract: the two bodies, masculino (the original look) first; only feminino overrides a default.
	bodies := []string{`{"id":"masculino","name":"MASCULINO"}`, `{"id":"feminino","name":"FEMININO","defaults":{"bottomColor":"bottom_preto","eyes":"eyes_cinza","hair":"hair_rabo","hairColor":"hair_castanho"}}`}
	if len(a.Bodies) != len(bodies) {
		t.Fatalf("bodies = %d, want %d", len(a.Bodies), len(bodies))
	}
	for i, raw := range a.Bodies {
		b, err := json.Marshal(struct {
			ID       json.RawMessage `json:"id"`
			Name     json.RawMessage `json:"name"`
			Defaults json.RawMessage `json:"defaults,omitempty"`
		}{raw["id"], raw["name"], raw["defaults"]})
		if err != nil {
			t.Fatal(err)
		}
		if len(raw) > 3 || string(b) != bodies[i] {
			t.Errorf("body %d = %v, want %s", i, raw, bodies[i])
		}
	}

	// id|part|name|ramp or layer|flags|price|bodies, in the contract's order within each part.
	options := []string{
		"tone_clara|tone|CLARA|#b07858,#d8a07c,#f8cfa8,#ffe8cc|-|-|-",
		"tone_padrao|tone|PADRÃO|#8a5234,#b8764a,#f6ba72,#ffd8a0|-|-|-",
		"tone_morena|tone|MORENA|#6e3e22,#9a6038,#c88a58,#e4b07c|-|-|-",
		"tone_parda|tone|PARDA|#5a3018,#80492a,#a8683e,#c88c5c|-|-|-",
		"tone_negra|tone|NEGRA|#3a1e10,#5a3220,#7c4a30,#9c6844|-|-|-",
		"tone_retinta|tone|RETINTA|#24120a,#3a2014,#553222,#704834|-|-|-",
		"eyes_castanho|eyes|CASTANHO|#3a2010,#5c3418,#7e4c26,#a06a3a|-|-|-",
		"eyes_preto|eyes|PRETO|#101014,#1c1c24,#2a2a34,#3a3a46|-|-|-",
		"eyes_azul|eyes|AZUL|#0c3060,#1450a0,#2a78d0,#62a8f0|-|-|-",
		"eyes_verde|eyes|VERDE|#0e4020,#1a6630,#2e8c44,#56b464|-|-|-",
		"eyes_mel|eyes|MEL|#6a4210,#946018,#be8424,#e0aa40|-|-|-",
		"eyes_cinza|eyes|CINZA|#2e3640,#4a5460,#6c7884,#98a4b0|-|-|-",
		"hair_espetado|hair|ESPETADO|hair-espetado|-|-|-",
		"hair_curto|hair|CURTO|hair-curto|-|-|-",
		"hair_careca|hair|CARECA|hair-careca|-|-|-",
		"hair_longo|hair|LONGO|hair-longo|-|-|-",
		"hair_cacheado|hair|CACHEADO|hair-cacheado|-|-|-",
		"hair_coque|hair|COQUE|hair-coque|-|-|-",
		"hair_moicano|hair|MOICANO|hair-moicano|-|gems 30|-",
		"hair_topete|hair|TOPETE|hair-topete|-|gems 30|-",
		"hair_rabo|hair|RABO DE CAVALO|hair-rabo|-|-|feminino",
		"hair_trancas|hair|TRANÇAS|hair-trancas|-|gems 30|feminino",
		"hair_franja|hair|FRANJA CHANEL|hair-franja|-|-|feminino",
		"hair_preto|hairColor|PRETO|#141420,#24242e,#34343e,#4a4a56|-|-|-",
		"hair_castanho|hairColor|CASTANHO|#2a160c,#462814,#643c20,#88562e|-|-|-",
		"hair_loiro|hairColor|LOIRO|#8a6420,#b88a2c,#e0b44a,#f8dc84|-|-|-",
		"hair_ruivo|hairColor|RUIVO|#5a1a0c,#8a2c14,#b8461e,#de6a30|-|-|-",
		"hair_grisalho|hairColor|GRISALHO|#4a4e56,#70767e,#9ca2aa,#cfd4da|-|-|-",
		"hair_azul|hairColor|AZUL|#0a2a66,#12449c,#2066d0,#4c96f0|-|coins 80|-",
		"hair_rosa|hairColor|ROSA|#6a1a4a,#9c2a6c,#d04a98,#f080c0|-|coins 80|-",
		"hair_verde|hairColor|VERDE NEON|#1a4a08,#2e7410,#4ea41c,#7cd23a|-|coins 80|-",
		"beard_nenhuma|beard|SEM BARBA||-|-|-",
		"beard_bigode|beard|BIGODE|beard-bigode|-|-|masculino",
		"beard_cavanhaque|beard|CAVANHAQUE|beard-cavanhaque|-|-|masculino",
		"beard_curta|beard|BARBA CURTA|beard-curta|-|-|masculino",
		"beard_cheia|beard|BARBA CHEIA|beard-cheia|-|-|masculino",
		"beard_lenhador|beard|BARBA LENHADOR|beard-lenhador|-|gems 30|masculino",
		"glasses_nenhum|glasses|SEM ÓCULOS||-|-|-",
		"glasses_redondo|glasses|REDONDO|glasses-redondo|fixed|-|-",
		"glasses_quadrado|glasses|QUADRADO|glasses-quadrado|fixed|-|-",
		"glasses_escuro|glasses|ÓCULOS ESCUROS|glasses-escuro|fixed|-|-",
		"glasses_cyber|glasses|VISOR CYBER|glasses-cyber|fixed|gems 40|-",
		"top_moletom|top|MOLETOM|top-moletom|-|-|-",
		"top_camiseta|top|CAMISETA|top-camiseta|-|-|-",
		"top_xadrez|top|CAMISA XADREZ|top-xadrez|-|-|-",
		"top_jaqueta|top|JAQUETA DE COURO|top-jaqueta|fixed|coins 150|-",
		"top_moletom_gear|top|MOLETOM CONFORTÁVEL|top-moletom_gear|fixed,gearOnly|-|-",
		"top_hoodie_trace|top|MOLETOM STACK TRACE|top-hoodie_trace|fixed,gearOnly|-|-",
		"top_grafite|topColor|GRAFITE|#202030,#2c3838,#383844,#4c4c5a|-|-|-",
		"top_azul|topColor|AZUL|#102040,#1a3464,#284c88,#3c68ac|-|-|-",
		"top_vinho|topColor|VINHO|#3a0c18,#5a1426,#7c2036,#9c3048|-|-|-",
		"top_verde|topColor|VERDE|#10301a,#1a4a28,#286a3a,#3a8a4e|-|-|-",
		"top_mostarda|topColor|MOSTARDA|#5a4210,#80601a,#a88026,#cca238|-|-|-",
		"top_branco|topColor|BRANCO|#8a929a,#b0b8c0,#d4dade,#eef2f4|-|-|-",
		"bottom_jeans|bottomColor|JEANS|#121e36,#1e364e,#2a4e66,#3e6a86|-|-|-",
		"bottom_preto|bottomColor|PRETO|#0e0e14,#18181f,#24242c,#32323c|-|-|-",
		"bottom_caqui|bottomColor|CÁQUI|#4a3c22,#6a5832,#8c7646,#ae965e|-|-|-",
		"bottom_cinza|bottomColor|CINZA|#2a2e34,#40464e,#5a626a,#7a828a|-|-|-",
		"laptop_basico|laptop|NOTEBOOK|laptop-basico|fixed|-|-",
		"laptop_preto|laptop|NOTEBOOK PRETO|laptop-preto|fixed|-|-",
		"laptop_gamer|laptop|NOTEBOOK GAMER RGB|laptop-gamer|fixed|gems 40|-",
		"laptop_raro|laptop|NOTEBOOK RARO|laptop-raro|fixed,gearOnly|-|-",
		"laptop_epico|laptop|NOTEBOOK ÉPICO|laptop-epico|fixed,gearOnly|-|-",
		"laptop_lendario|laptop|NOTEBOOK LENDÁRIO|laptop-lendario|fixed,gearOnly|-|-",
	}
	if len(a.Options) != len(options) {
		t.Fatalf("options = %d, want %d", len(a.Options), len(options))
	}
	for i, o := range a.Options {
		var id, part, name, layer string
		var ramp []string
		var fixed, gearOnly bool
		var optBodies []string
		var price *struct {
			Currency string `json:"currency"`
			Amount   int    `json:"amount"`
		}
		for key, dst := range map[string]any{"id": &id, "part": &part, "name": &name, "layer": &layer, "ramp": &ramp,
			"fixed": &fixed, "gearOnly": &gearOnly, "price": &price, "bodies": &optBodies} {
			if raw, ok := o[key]; ok {
				if err := json.Unmarshal(raw, dst); err != nil {
					t.Fatalf("option %d %s: %v", i, key, err)
				}
			}
		}
		if len(o) > 9 {
			t.Errorf("option %s has unexpected keys: %v", id, o)
		}
		look := layer
		if ramp != nil {
			look = strings.Join(ramp, ",")
		}
		flags := []string{}
		if fixed {
			flags = append(flags, "fixed")
		}
		if gearOnly {
			flags = append(flags, "gearOnly")
		}
		if len(flags) == 0 {
			flags = []string{"-"}
		}
		priceTxt := "-"
		if price != nil {
			priceTxt = fmt.Sprintf("%s %d", price.Currency, price.Amount)
		}
		bodiesTxt := "-"
		if optBodies != nil {
			bodiesTxt = strings.Join(optBodies, ",")
		}
		if got := strings.Join([]string{id, part, name, look, strings.Join(flags, ","), priceTxt, bodiesTxt}, "|"); got != options[i] {
			t.Errorf("option %d = %s, want %s", i, got, options[i])
		}
	}

	defaults := map[string]string{
		"tone": "tone_padrao", "eyes": "eyes_castanho", "hair": "hair_espetado", "hairColor": "hair_preto",
		"beard": "beard_nenhuma", "glasses": "glasses_nenhum", "top": "top_moletom", "topColor": "top_grafite", "bottomColor": "bottom_jeans", "laptop": "laptop_basico",
	}
	if !reflect.DeepEqual(a.Defaults, defaults) {
		t.Errorf("defaults = %v, want %v", a.Defaults, defaults)
	}
}

// Avatar C2: the gear that dresses the hero names its look; every other piece has no look key.
func TestCatalog_ServesGearLooks(t *testing.T) {
	env := apptest.New(t)
	var raw struct {
		Gear []map[string]json.RawMessage `json:"gear"`
	}
	if err := json.Unmarshal(env.Do(http.MethodGet, "/api/catalog", nil).Body.Bytes(), &raw); err != nil {
		t.Fatal(err)
	}
	want := map[string]string{
		"moletom":      `{"part":"top","option":"top_moletom_gear"}`,
		"hoodie_trace": `{"part":"top","option":"top_hoodie_trace"}`,
	}
	for _, g := range raw.Gear {
		var id string
		_ = json.Unmarshal(g["id"], &id)
		look, has := g["look"]
		if w, ok := want[id]; ok != has || (has && string(look) != w) {
			t.Errorf("gear %s look = %s, want %q", id, look, w)
		}
	}
}

var hexColor = regexp.MustCompile(`^#[0-9a-f]{6}$`)

func validRamp(r []string) bool {
	if len(r) != 4 {
		return false
	}
	for _, h := range r {
		if !hexColor.MatchString(h) {
			return false
		}
	}
	return true
}

// rarityLaptop is a notebook-band look: gear-only so the editor cannot pick it, and not the look of a gear piece.
func rarityLaptop(c *catalog.Catalog, id string) bool {
	for _, r := range c.Notebook.Rarities {
		if r.Look == id {
			return true
		}
	}
	return false
}

// Avatar C3: every reference inside avatar.json and from shop.json lands on a valid part/option.
func TestCatalog_AvatarReferencesCatalog(t *testing.T) {
	c, err := catalog.Load()
	if err != nil {
		t.Fatal(err)
	}
	seen := map[string]bool{}
	for _, o := range c.Avatar.Options {
		if seen[o.ID] {
			t.Errorf("option id %s is repeated", o.ID)
		}
		seen[o.ID] = true
		part, ok := c.AvatarPart(o.Part)
		switch {
		case !ok:
			t.Errorf("option %s names unknown part %q", o.ID, o.Part)
		case part.Kind == "color" && (!validRamp(o.Ramp) || o.Layer != ""):
			t.Errorf("color option %s: ramp %v layer %q, want 4 #rrggbb and no layer", o.ID, o.Ramp, o.Layer)
		// A style without a layer draws nothing (SEM BARBA, SEM ÓCULOS); only the part's default may be one.
		case part.Kind == "style" && (o.Ramp != nil || (o.Layer == "" && c.Avatar.Defaults[o.Part] != o.ID)):
			t.Errorf("style option %s: layer %q ramp %v, want a layer (or be the part's default) and no ramp", o.ID, o.Layer, o.Ramp)
		case part.Kind != "color" && part.Kind != "style":
			t.Errorf("part %s kind = %q, want color or style", part.ID, part.Kind)
		}
		if o.GearOnly && o.Price != nil {
			t.Errorf("gear-only option %s has a price", o.ID)
		}
	}

	if len(c.Avatar.Defaults) != len(c.Avatar.Parts) {
		t.Errorf("defaults = %d, want one per part (%d)", len(c.Avatar.Defaults), len(c.Avatar.Parts))
	}
	for _, p := range c.Avatar.Parts {
		o, ok := c.AvatarOption(c.Avatar.Defaults[p.ID])
		if !ok || o.Part != p.ID || o.GearOnly || o.Price != nil {
			t.Errorf("default of %s = %q, want a free, pickable option of that part", p.ID, c.Avatar.Defaults[p.ID])
		}
		if _, ok := slot(c, p.GearSlot); p.GearSlot != "" && !ok {
			t.Errorf("part %s gearSlot %q is not a gear slot", p.ID, p.GearSlot)
		}
	}

	// Body contract: body ids are unique, every option's bodies exist, every bodies[].defaults entry
	// is a free, pickable option of that part the body can wear, and so is each body's effective
	// default of every part.
	bodyIDs := map[string]bool{}
	for _, b := range c.Avatar.Bodies {
		if bodyIDs[b.ID] {
			t.Errorf("body id %s is repeated", b.ID)
		}
		bodyIDs[b.ID] = true
	}
	if !bodyIDs["masculino"] {
		t.Error("body masculino (the legacy look, players.body's default) is missing")
	}
	for _, o := range c.Avatar.Options {
		if o.Bodies != nil && len(o.Bodies) == 0 {
			t.Errorf("option %s has an empty bodies list, want it absent", o.ID)
		}
		for _, id := range o.Bodies {
			if !bodyIDs[id] {
				t.Errorf("option %s names unknown body %q", o.ID, id)
			}
		}
	}
	for _, b := range c.Avatar.Bodies {
		for partID, optID := range b.Defaults {
			o, ok := c.AvatarOption(optID)
			if _, okPart := c.AvatarPart(partID); !okPart || !ok || o.Part != partID || o.GearOnly || o.Price != nil || !o.AvailableTo(b.ID) {
				t.Errorf("body %s default of %s = %q, want a free, pickable option of that part available to %s", b.ID, partID, optID, b.ID)
			}
		}
		for _, p := range c.Avatar.Parts {
			id := c.AvatarDefault(b.ID, p.ID)
			o, ok := c.AvatarOption(id)
			if !ok || o.Part != p.ID || o.GearOnly || o.Price != nil || !o.AvailableTo(b.ID) {
				t.Errorf("body %s wears %q on %s by default, want a free, pickable option available to it", b.ID, id, p.ID)
			}
		}
	}

	dressed := map[string]bool{}
	for _, g := range c.Gear {
		if g.Look == nil {
			continue
		}
		part, okPart := c.AvatarPart(g.Look.Part)
		o, okOpt := c.AvatarOption(g.Look.Option)
		if !okPart || part.Kind != "style" || part.GearSlot != g.Slot || !okOpt || o.Part != part.ID || !o.GearOnly {
			t.Errorf("gear %s (slot %s) look %+v, want a gear-only option of a style part on that slot", g.ID, g.Slot, *g.Look)
		}
		dressed[g.Look.Option] = true
	}
	for _, o := range c.Avatar.Options {
		if o.GearOnly && !dressed[o.ID] && !rarityLaptop(c, o.ID) {
			t.Errorf("gear-only option %s is the look of no gear", o.ID)
		}
	}

	for _, s := range c.Skins {
		if s.Palette == nil {
			t.Errorf("skin %s has no palette, want {} at least", s.ID)
		}
		for partID, ramp := range s.Palette {
			if p, ok := c.AvatarPart(partID); !ok || p.Kind != "color" || !validRamp(ramp) {
				t.Errorf("skin %s palette %s = %v, want a color part with 4 #rrggbb", s.ID, partID, ramp)
			}
		}
	}
}

// Avatar C3: the renderer swaps colors hex to hex, so no two option ramps share a tone.
func TestCatalog_AvatarRampsAreDistinct(t *testing.T) {
	owner := map[string]string{}
	for _, o := range catalog.Default().Avatar.Options {
		for _, h := range o.Ramp {
			if prev, ok := owner[h]; ok {
				t.Errorf("%s is in both %s and %s", h, prev, o.ID)
			}
			owner[h] = o.ID
		}
	}
}

func slot(c *catalog.Catalog, id string) (catalog.GearSlot, bool) {
	for _, s := range c.GearSlots {
		if s.ID == id {
			return s, true
		}
	}
	return catalog.GearSlot{}, false
}

// Body contract (own layer): one case per row of option availability and of the per-body default.
func TestCatalog_AvatarBodyRules(t *testing.T) {
	for _, tc := range []struct {
		name   string
		bodies []string
		body   string
		want   bool
	}{
		{"no bodies: every body", nil, "feminino", true},
		{"listed body", []string{"feminino"}, "feminino", true},
		{"body not listed", []string{"feminino"}, "masculino", false},
	} {
		if got := (catalog.AvatarOption{Bodies: tc.bodies}).AvailableTo(tc.body); got != tc.want {
			t.Errorf("%s: AvailableTo = %v, want %v", tc.name, got, tc.want)
		}
	}
	c := catalog.Default()
	for _, tc := range []struct{ name, body, part, want string }{
		{"body overrides the part", "feminino", "hair", "hair_rabo"},
		{"body overrides a colour part", "feminino", "bottomColor", "bottom_preto"},
		{"body does not list the part", "feminino", "beard", "beard_nenhuma"},
		{"body without overrides", "masculino", "hair", "hair_espetado"},
		{"unknown body gets the shared default", "outro", "hair", "hair_espetado"},
	} {
		if got := c.AvatarDefault(tc.body, tc.part); got != tc.want {
			t.Errorf("%s: AvatarDefault(%s, %s) = %q, want %q", tc.name, tc.body, tc.part, got, tc.want)
		}
	}
}

func TestCatalog_RegionPaths(t *testing.T) {
	cat := catalog.Default()
	want := map[string][]string{
		"vila":     {"slime", "slime", "vila", "vila", "boss_vila"},
		"floresta": {"slime_verde", "slime_verde", "floresta", "floresta", "boss_floresta"},
		"mercado":  {"mercado", "mercado", "mercado", "mercado", "boss_mercado"},
		"caverna":  {"monstro", "monstro", "caverna", "caverna", "boss_caverna"},
		"torre":    {"torre", "torre", "torre", "torre", "boss_torre"},
		"nuvem":    {"nuvem", "nuvem", "nuvem", "nuvem", "boss_nuvem"},
	}
	if len(cat.Regions) != len(want) {
		t.Fatalf("regions = %d, want %d", len(cat.Regions), len(want))
	}
	seen := map[string]bool{}
	for _, r := range cat.Regions {
		enemies, ok := want[r.ID]
		if !ok {
			t.Fatalf("unexpected region %s", r.ID)
		}
		seen[r.ID] = true
		if len(r.Path) != 5 {
			t.Fatalf("%s path = %d nodes, want 5", r.ID, len(r.Path))
		}
		for i, n := range r.Path {
			if n.ID != fmt.Sprintf("%s-%d", r.ID, i+1) {
				t.Errorf("%s node %d id = %s", r.ID, i, n.ID)
			}
			if n.Enemy != enemies[i] {
				t.Errorf("%s node %d enemy = %s, want %s", r.ID, i, n.Enemy, enemies[i])
			}
			if n.Boss != (i == 4) {
				t.Errorf("%s node %d boss = %v, want %v", r.ID, i, n.Boss, i == 4)
			}
			e, ok := cat.Enemy(n.Enemy)
			if !ok || e.Region != r.ID {
				t.Errorf("%s node %s enemy %s: found %v region %s", r.ID, n.ID, n.Enemy, ok, e.Region)
			}
		}
	}
	if len(seen) != len(want) {
		t.Fatalf("regions seen = %d, want %d", len(seen), len(want))
	}
}

func TestCatalog_Bosses(t *testing.T) {
	cat := catalog.Default()
	want := []catalog.Enemy{
		{ID: "boss_vila", Region: "vila", Name: "SEGFAULT", Level: 5, HP: 95, SP: 70, Weakness: "ponteiro nulo", Drop: "null_shard", Glyph: "SEGV", Boss: true, Counter: []int{10, 18}, Victory: &catalog.VictoryReward{XP: 150, Coins: 70, Gems: 2}},
		{ID: "boss_floresta", Region: "floresta", Name: "LOG INFINITO", Level: 7, HP: 110, SP: 75, Weakness: "tail -f", Drop: "log_essence", Glyph: "LOG~", Boss: true, Counter: []int{13, 22}, Victory: &catalog.VictoryReward{XP: 190, Coins: 90, Gems: 3}},
		{ID: "boss_mercado", Region: "mercado", Name: "LEFT-PAD", Level: 9, HP: 130, SP: 80, Weakness: "versão travada", Drop: "corrupt_dep", Glyph: "PAD!", Boss: true, Counter: []int{16, 26}, Victory: &catalog.VictoryReward{XP: 240, Coins: 115, Gems: 4}},
		{ID: "boss_caverna", Region: "caverna", Name: "HEISENBUG", Level: 12, HP: 165, SP: 85, Weakness: "log de debug", Drop: "wild_trace", Glyph: "???", Boss: true, Counter: []int{20, 32}, Victory: &catalog.VictoryReward{XP: 310, Coins: 150, Gems: 5}},
		{ID: "boss_torre", Region: "torre", Name: "DEADLOCK SUPREMO", Level: 17, HP: 240, SP: 90, Weakness: "ordem de lock", Drop: "race_core", Glyph: "X|X", Boss: true, Counter: []int{26, 40}, Victory: &catalog.VictoryReward{XP: 420, Coins: 200, Gems: 7}},
		{ID: "boss_nuvem", Region: "nuvem", Name: "KERNEL PANIC", Level: 25, HP: 330, SP: 100, Weakness: "reboot", Drop: "memory_crystal", Glyph: "PANIC", Boss: true, Counter: []int{34, 52}, Victory: &catalog.VictoryReward{XP: 600, Coins: 300, Gems: 12}},
	}
	for _, w := range want {
		got, ok := cat.Enemy(w.ID)
		if !ok || !reflect.DeepEqual(got, w) {
			t.Errorf("enemy %s = %+v, want %+v", w.ID, got, w)
		}
	}
}

func TestCatalog_EnemiesInSkipsBosses(t *testing.T) {
	cat := catalog.Default()
	want := map[string][]string{
		"vila":     {"vila", "slime"},
		"floresta": {"floresta", "slime_verde"},
		"mercado":  {"mercado"},
		"caverna":  {"caverna", "monstro"},
		"torre":    {"torre"},
		"nuvem":    {"nuvem"},
	}
	for region, ids := range want {
		got := cat.EnemiesIn(region)
		var have []string
		for _, e := range got {
			have = append(have, e.ID)
			if e.Boss {
				t.Errorf("%s: EnemiesIn included boss %s", region, e.ID)
			}
		}
		if !reflect.DeepEqual(have, ids) {
			t.Errorf("%s: EnemiesIn = %v, want %v", region, have, ids)
		}
	}
}

func TestCatalog_GearSlots(t *testing.T) {
	c := catalog.Default()
	want := []string{"cabeca", "oculos", "brinco", "colar", "torso", "cinto", "pernas", "pe", "maos", "acessorio", "bebida"}
	if len(c.GearSlots) != len(want) {
		t.Fatalf("gearSlots = %d, want %d", len(c.GearSlots), len(want))
	}
	for i, id := range want {
		if c.GearSlots[i].ID != id {
			t.Errorf("slot %d = %s, want %s", i, c.GearSlots[i].ID, id)
		}
	}
}

func TestCatalog_NotebookGearMoved(t *testing.T) {
	c := catalog.Default()
	for _, id := range []string{"macbook", "monitor"} {
		g, ok := c.GearItem(id)
		if !ok || g.Slot != "acessorio" || g.Look != nil {
			t.Errorf("%s = slot %s look %v, want acessorio and no look", id, g.Slot, g.Look)
		}
	}
}

func TestCatalog_LaptopRarityOptions(t *testing.T) {
	c := catalog.Default()
	var laptop catalog.AvatarPart
	for _, p := range c.Avatar.Parts {
		if p.ID == "laptop" {
			laptop = p
		}
	}
	if laptop.GearSlot != "" {
		t.Errorf("laptop gearSlot = %q, want empty", laptop.GearSlot)
	}
	if _, ok := c.AvatarOption("laptop_macbook"); ok {
		t.Error("laptop_macbook still exists")
	}
	want := map[string]string{"laptop_raro": "laptop-raro", "laptop_epico": "laptop-epico", "laptop_lendario": "laptop-lendario"}
	for id, layer := range want {
		o, ok := c.AvatarOption(id)
		if !ok || o.Part != "laptop" || o.Layer != layer || !o.Fixed || !o.GearOnly {
			t.Errorf("%s = %+v, want part laptop layer %s fixed gearOnly", id, o, layer)
		}
	}
}

func TestCatalog_Notebook(t *testing.T) {
	env := apptest.New(t)
	var body struct {
		Notebook catalog.Notebook `json:"notebook"`
	}
	if err := json.Unmarshal(env.Do(http.MethodGet, "/api/catalog", nil).Body.Bytes(), &body); err != nil {
		t.Fatal(err)
	}
	nb := body.Notebook
	rarities := []string{"basico|BÁSICO|1|", "raro|RARO|4|laptop_raro", "epico|ÉPICO|7|laptop_epico", "lendario|LENDÁRIO|10|laptop_lendario"}
	if len(nb.Rarities) != len(rarities) {
		t.Fatalf("rarities = %d, want %d", len(nb.Rarities), len(rarities))
	}
	for i, r := range nb.Rarities {
		if got := fmt.Sprintf("%s|%s|%d|%s", r.ID, r.Name, r.From, r.Look); got != rarities[i] {
			t.Errorf("rarity %d = %s, want %s", i, got, rarities[i])
		}
	}
	levels := []struct {
		cost *int
		dmg  int
		hp   int
	}{
		{nil, 0, 0}, {ptr(100), 1, 5}, {ptr(150), 2, 10}, {ptr(250), 3, 15}, {ptr(350), 4, 20},
		{ptr(450), 5, 25}, {ptr(600), 6, 30}, {ptr(750), 7, 35}, {ptr(900), 8, 40}, {ptr(1200), 10, 50},
	}
	if len(nb.Levels) != len(levels) {
		t.Fatalf("levels = %d, want %d", len(nb.Levels), len(levels))
	}
	for i, lv := range nb.Levels {
		if !sameCost(lv.Cost, levels[i].cost) || lv.Dmg != levels[i].dmg || lv.HP != levels[i].hp {
			t.Errorf("level %d = cost %v dmg %d hp %d, want cost %v dmg %d hp %d", i+1, lv.Cost, lv.Dmg, lv.HP, levels[i].cost, levels[i].dmg, levels[i].hp)
		}
	}
	ups := []struct {
		id, name, desc, bonus string
		steps                 string
	}{
		{"cpu_turbo", "CPU TURBO", "Aumenta o dano no Bug Fight.", "dmg", "1,300,2|4,500,4|7,800,6"},
		{"bateria", "BATERIA ESTENDIDA", "Aumenta o HP máximo.", "hp", "1,250,10|4,400,20|7,650,30"},
		{"ssd_nvme", "SSD NVME", "Aumenta o SP máximo no Bug Fight.", "sp", "1,300,5|4,450,10|7,700,15"},
		{"rede_5g", "CONECTIVIDADE 5G", "Recupera mais SP a cada turno.", "spregen", "1,200,1|4,350,2|7,550,3"},
	}
	if len(nb.Upgrades) != len(ups) {
		t.Fatalf("upgrades = %d, want %d", len(nb.Upgrades), len(ups))
	}
	for i, u := range nb.Upgrades {
		w := ups[i]
		got := u.ID + "|" + u.Name + "|" + u.Description + "|" + u.Bonus + "|" + steps(u)
		if got != w.id+"|"+w.name+"|"+w.desc+"|"+w.bonus+"|"+w.steps {
			t.Errorf("upgrade %d = %s, want %s|%s|%s|%s|%s", i, got, w.id, w.name, w.desc, w.bonus, w.steps)
		}
	}
}

func TestNotebookRarity_Bands(t *testing.T) {
	c := catalog.Default()
	for level, want := range map[int]string{1: "basico", 3: "basico", 4: "raro", 6: "raro", 7: "epico", 9: "epico", 10: "lendario", 12: "lendario"} {
		if got := c.NotebookRarity(level); got != want {
			t.Errorf("level %d rarity = %s, want %s", level, got, want)
		}
	}
}

func ptr(n int) *int { return &n }

func sameCost(a, b *int) bool {
	if a == nil || b == nil {
		return a == nil && b == nil
	}
	return *a == *b
}

func steps(u catalog.NotebookUpgrade) string {
	parts := make([]string, len(u.Levels))
	for i, s := range u.Levels {
		parts[i] = fmt.Sprintf("%d,%d,%d", s.MinLevel, s.Cost, s.Amount)
	}
	return strings.Join(parts, "|")
}
