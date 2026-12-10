import { act, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import BugFightPage from "@/app/(game)/bug-fight/page";
import { BATTLE_POTION_CAST_BOX, CAST_ENEMY, CAST_SKILL, castById } from "@/lib/cast";
import type { Battle, BattleEvent, Catalog, Player } from "@/lib/types";
import { CATALOG, ENEMIES, COMMANDS, REGIONS, json, mockFetch, player } from "@/test/helpers";
import { GameContext } from "./GameContext";
import { BattleScene } from "./BattleScene";

// A battle's enemy defaults to its region's original enemy, whose id is the region (assets-apply door 3).
const battle = (o: Partial<Battle> = {}): Battle => ({
  enemy: o.region ?? "vila", region: "vila", enemyHp: 60, enemyHpMax: 60, sp: 50, spMax: 50, weakness: false, status: "active", ...o,
});

// Stubs the OS "reduce motion" setting the scene reads to decide between playback and an instant turn.
const motion = (reduce: boolean) =>
  vi.stubGlobal("matchMedia", (q: string) => ({ matches: reduce && q === "(prefers-reduced-motion: reduce)", media: q }));

function renderScene(opts: { p?: Player; catalog?: Catalog; setPlayer?: (p: Player) => void } = {}) {
  const setPlayer = opts.setPlayer ?? vi.fn();
  const view = render(
    <GameContext.Provider value={{ player: opts.p ?? player(), catalog: opts.catalog ?? CATALOG, setPlayer }}>
      <BattleScene />
    </GameContext.Provider>,
  );
  return { setPlayer, unmount: view.unmount };
}

const startWith = (b: Battle | null = battle(), p: Player = player()) => json(200, { battle: b, player: p });
const turn = (b: Battle | null, events: BattleEvent[], p: Player = player()) => json(200, { battle: b, player: p, events });
const command = (id: string) => document.querySelector(`[data-command="${id}"]`) as HTMLButtonElement;
const potion = (id: string) => document.querySelector(`[data-item="${id}"]`) as HTMLButtonElement;
const logText = () => screen.getByRole("log").textContent;

// Every region's enemy (api/catalog/combat.json), for the art checks that walk all six.
const ALL_ENEMIES: Catalog["enemies"] = [
  ...ENEMIES,
  { id: "mercado", region: "mercado", name: "PACOTE MALICIOSO", level: 7, hp: 85, sp: 60, weakness: "versão não travada", drop: "corrupt_dep", glyph: "[!pkg]" },
  { id: "caverna", region: "caverna", name: "EXCEÇÃO SELVAGEM", level: 10, hp: 110, sp: 70, weakness: "catch ausente", drop: "wild_trace", glyph: "{!!}" },
  { id: "torre", region: "torre", name: "RACE CONDITION", level: 15, hp: 160, sp: 85, weakness: "mutex ausente", drop: "race_core", glyph: "//=//" },
  { id: "nuvem", region: "nuvem", name: "MEMORY LEAK ANCESTRAL", level: 22, hp: 220, sp: 100, weakness: "garbage collector", drop: "memory_crystal", glyph: "^^^^" },
];
const EVERY_ENEMY: Catalog = { ...CATALOG, enemies: ALL_ENEMIES };
const sprite = () => document.querySelector(".battle-sprite") as HTMLElement;

describe("BattleScene", () => {
  // These prove what a turn leaves behind; with reduced motion the turn lands at once. Playback has its own describe.
  beforeEach(() => motion(true));

  // C41
  it("starts and shows the enemy", async () => {
    const f = mockFetch({ "POST /api/me/battle": startWith() });
    renderScene();
    const enemy = await screen.findByLabelText("inimigo");
    expect(screen.getByText("ENCONTRO · VILA LOCALHOST")).toBeInTheDocument();
    expect(enemy).toHaveTextContent("NULL SLIME");
    expect(enemy).toHaveTextContent("Lv.3");
    expect(enemy).toHaveTextContent("HP 60/60");
    expect(enemy).toHaveTextContent("fraqueza: null-check");
    expect(f.calls("POST /api/me/battle")).toBe(1);
  });

  // C42: loadout grid, base kit row, and class special are separate; costs come from the catalog.
  it("lists the loadout, base kit and special with costs", async () => {
    const p = player({ skills: ["be1"], skillLevels: { be1: 1 }, loadout: ["be1", null, null, null] });
    mockFetch({ "POST /api/me/battle": startWith(battle({ sp: 11 }), p) });
    renderScene({ p });
    await screen.findByLabelText("inimigo");
    const grid = document.querySelector(".battle-commands") as HTMLElement;
    const base = screen.getByLabelText("comandos base");
    expect(Array.from(grid.querySelectorAll("[data-command]")).map((b) => (b as HTMLElement).dataset.command)).toEqual(["be1"]);
    expect(grid.querySelectorAll(".battle-command-empty")).toHaveLength(3);
    expect(Array.from(base.querySelectorAll("[data-command]")).map((b) => (b as HTMLElement).dataset.command)).toEqual([
      "fix",
      "test",
      "refactor",
      "plain",
      "rollback",
    ]);
    expect(command("ship").closest(".battle-commands")).toBeNull();
    expect(command("ship").closest(".battle-base")).toBeNull();
    expect(document.querySelector('[data-command="fe1"]')).toBeNull();
    const costs: Record<string, string> = { fix: "10 SP", test: "8 SP", refactor: "14 SP", plain: "grátis", be1: "12 SP", ship: "PODER", rollback: "grátis" };
    for (const [id, cost] of Object.entries(costs)) expect(command(id)).toHaveTextContent(cost);
    for (const c of COMMANDS.filter((c) => !c.skill && !c.limit)) {
      expect(command(c.id)).toHaveTextContent(c.label);
      expect(command(c.id)).not.toHaveTextContent(c.hint);
      expect(command(c.id)).toHaveAttribute("title", `${c.hint} · ${costs[c.id]}`);
    }
    for (const c of COMMANDS.filter((c) => c.skill === "be1" || c.id === "ship")) {
      expect(command(c.id)).toHaveTextContent(c.label);
      expect(command(c.id)).toHaveTextContent(c.hint);
    }
    for (const id of ["refactor", "be1", "ship"]) expect(command(id)).toBeDisabled();
    for (const id of ["fix", "test", "plain", "rollback"]) expect(command(id)).toBeEnabled();
  });

  // skill-loadout AC 24: only equipped skills and the class's own special are offered.
  it.each([
    ["BACKEND", ["be1", "be2"], ["be2", null, null, null], ["be2", "ship"], ["be1", "fe1", "hot_reload"]],
    ["BACKEND", ["be1", "be2"], [null, null, null, null], ["ship"], ["be1", "be2", "hot_reload"]],
    ["FRONTEND", ["fe1"], ["fe1", null, null, null], ["fe1", "hot_reload"], ["be1", "be2", "ship"]],
  ])("offers the loadout and the special (%s, loadout %j)", async (cls, skills, loadout, shown, hidden) => {
    const p = player({ class: cls, skills, skillLevels: Object.fromEntries(skills.map((id) => [id, 1])), loadout });
    mockFetch({ "POST /api/me/battle": startWith(battle(), p) });
    renderScene({ p });
    await screen.findByLabelText("inimigo");
    const grid = document.querySelector(".battle-commands") as HTMLElement;
    for (const id of shown.filter((id) => !COMMANDS.find((c) => c.id === id)?.limit)) {
      const btn = grid.querySelector(`[data-command="${id}"]`)!;
      expect(btn).not.toBeNull();
      const cast = castById(CAST_SKILL[id]);
      if (cast.frames === 1) {
        expect(btn.querySelector("img")?.getAttribute("src")).toBe(cast.src);
      } else {
        expect((btn.querySelector(".cast-strip") as HTMLElement).style.backgroundImage.replace(/"/g, "")).toBe(`url(${cast.src})`);
      }
    }
    for (const id of shown) expect(command(id)).not.toBeNull();
    for (const id of hidden) expect(command(id)).toBeNull();
    // Base kit stays outside the loadout grid and remains clickable.
    for (const id of ["fix", "test", "refactor", "plain", "rollback"]) {
      expect(grid.querySelector(`[data-command="${id}"]`)).toBeNull();
      expect(command(id)).not.toBeNull();
    }
  });

  // skill-loadout AC 24: an upgraded skill shows its level and scale; level 1 shows neither.
  it.each([
    [1, "golpe forte · 18-24 dano · 12 SP"],
    [2, "golpe forte · 18-24 dano · Nv 2 125% · 12 SP"],
    [3, "golpe forte · 18-24 dano · Nv 3 150% · 12 SP"],
  ])("skill level %i in the hint", async (level, hint) => {
    const p = player({ skills: ["be1"], skillLevels: { be1: level }, loadout: ["be1", null, null, null] });
    mockFetch({ "POST /api/me/battle": startWith(battle(), p) });
    renderScene({ p });
    await screen.findByLabelText("inimigo");
    expect(command("be1").querySelector(".term")!.textContent).toBe(hint);
  });

  // limit-break AC 21–24
  it.each([
    ["empty bar", 0, battle({ sp: 0 }), CATALOG, "PODER 0/100", "0%", false],
    ["99 of 100", 99, battle({ sp: 0 }), CATALOG, "PODER 99/100", "99%", false],
    ["full, SP 0", 100, battle({ sp: 0 }), CATALOG, "PODER 100/100", "100%", true],
    ["full, fight won", 100, battle({ status: "won", enemyHp: 0 }), CATALOG, "PODER 100/100", "100%", false],
    ["catalog max 40, full", 40, battle(), { ...CATALOG, combat: { ...CATALOG.combat, power: { max: 40, perHit: 10, perCrit: 20 } } }, "PODER 40/40", "100%", true],
    ["catalog max 40, half", 20, battle(), { ...CATALOG, combat: { ...CATALOG.combat, power: { max: 40, perHit: 10, perCrit: 20 } } }, "PODER 20/40", "50%", false],
  ])("power bar and special (%s)", async (_n, power, b, catalog, text, width, enabled) => {
    const p = player({ power });
    mockFetch({ "POST /api/me/battle": startWith(b, p) });
    renderScene({ p, catalog });
    const hero = await screen.findByLabelText("dev em combate");
    expect(hero).toHaveTextContent(text);
    expect((hero.querySelector(".battle-power-bar > div") as HTMLElement).style.width).toBe(width);
    if (enabled) expect(command("ship")).toBeEnabled();
    else expect(command("ship")).toBeDisabled();
  });

  it("power bar stays after the encounter ends", async () => {
    const p = player({ power: 30 });
    mockFetch({ "POST /api/me/battle": startWith(battle(), p), "POST /api/me/battle/commands": turn(null, [{ type: "fled" }], p) });
    renderScene({ p });
    await screen.findByLabelText("inimigo");
    await userEvent.click(command("rollback"));
    await screen.findByText("ENCONTRO ENCERRADO", { selector: ".battle-head span" });
    expect(screen.getByLabelText("dev em combate")).toHaveTextContent("PODER 30/100");
  });

  // limit-break AC 26
  it("a refused special logs the api message and keeps the bar", async () => {
    const p = player({ power: 100 });
    const f = mockFetch({
      "POST /api/me/battle": startWith(battle({ sp: 0 }), p),
      "POST /api/me/battle/commands": json(409, { error: { code: "power_not_ready", message: "a barra de poder ainda não encheu" } }),
    });
    const setPlayer = vi.fn();
    renderScene({ p, setPlayer });
    await screen.findByLabelText("inimigo");
    setPlayer.mockClear();
    await userEvent.click(command("ship"));
    await screen.findByText("> a barra de poder ainda não encheu");
    const [, init] = f.fn.mock.calls.find(([u]) => String(u) === "/api/me/battle/commands")!;
    expect(JSON.parse(init!.body as string)).toEqual({ command: "ship" });
    expect(setPlayer).not.toHaveBeenCalled();
    expect(screen.getByLabelText("dev em combate")).toHaveTextContent("PODER 100/100");
  });

  // C57
  it("SP equal to cost pays", async () => {
    mockFetch({ "POST /api/me/battle": startWith(battle({ sp: 10 })) });
    renderScene();
    await screen.findByLabelText("inimigo");
    for (const id of ["fix", "test"]) expect(command(id)).toBeEnabled();
    expect(command("refactor")).toBeDisabled();
  });

  // C58
  it("active fight hides new encounter", async () => {
    mockFetch({ "POST /api/me/battle": startWith() });
    renderScene();
    await screen.findByLabelText("inimigo");
    expect(screen.queryByRole("button", { name: "NOVO ENCONTRO" })).toBeNull();
  });

  // C43
  it("shows hero bars and potions", async () => {
    const p = player({ hp: 80, hpMax: 100, inventory: [{ item: "sp_potion", quantity: 2 }] });
    const f = mockFetch({
      "POST /api/me/battle": startWith(battle({ sp: 40 }), p),
      "POST /api/me/battle/items": turn(battle({ sp: 50 }), [{ type: "item", item: "sp_potion", stat: "sp", amount: 30 }], p),
    });
    renderScene({ p });
    const hero = await screen.findByLabelText("dev em combate");
    expect(hero).toHaveTextContent("HP 80/100");
    expect(hero).toHaveTextContent("SP 40/50");
    expect(potion("sp_potion").querySelector("img")).toHaveAttribute("src", "/cast/item-sp_potion.webp");
    expect(potion("sp_potion").querySelector(".battle-potion-qty")).toHaveTextContent("2");
    expect(potion("sp_potion")).toHaveAttribute("aria-label", "POÇÃO DE CACHE x2");
    expect(potion("sp_potion")).not.toHaveTextContent("POÇÃO DE CACHE");
    expect(potion("hp_potion").querySelector("img")).toHaveAttribute("src", "/cast/item-hp_potion.webp");
    expect(potion("hp_potion").querySelector(".battle-potion-qty")).toHaveTextContent("0");
    expect(potion("hp_potion")).toHaveAttribute("aria-label", "POÇÃO DE MEMÓRIA x0");
    expect(potion("hp_potion")).not.toHaveTextContent("POÇÃO DE MEMÓRIA");
    expect(potion("hp_potion")).toBeDisabled();
    await userEvent.click(potion("sp_potion"));
    await screen.findByText(/POÇÃO DE CACHE usada/);
    const [, init] = f.fn.mock.calls.find(([u]) => String(u) === "/api/me/battle/items")!;
    expect(JSON.parse(init!.body as string)).toEqual({ item: "sp_potion" });
  });

  // C44
  it("writes events to the log", async () => {
    const cases: [BattleEvent, string][] = [
      [{ type: "damage", command: "fix", amount: 20 }, "> FIX: 20 de dano"],
      [{ type: "damage", command: "fix", amount: 36, weakness: true }, "> FIX: 36 de dano (crítico!)"],
      [{ type: "heal", amount: 18 }, "> +18 HP"],
      [{ type: "weakness" }, '> fraqueza "null-check" exposta: próximo golpe é crítico.'],
      [{ type: "shield" }, "> postura de defesa ativada: o próximo golpe é reduzido pela metade."],
      [{ type: "sp", amount: 3 }, "> +3 SP recuperado."],
      [{ type: "item", item: "hp_potion", stat: "hp", amount: 40 }, "> POÇÃO DE MEMÓRIA usada: +40 HP"],
      [{ type: "counter", amount: 9 }, "< NULL SLIME devolve um stack trace: -9 HP"],
      [{ type: "counter", amount: 5, blocked: true }, "< escudo absorve parte do golpe: -5 HP"],
      [{ type: "victory" }, "[OK] NULL SLIME resolvido. exceção tratada."],
      [{ type: "reward", xp: 90, coins: 40, gems: 1, levelsGained: 0 }, "+90 XP · +40 coins · +1 gems"],
      [{ type: "reward", xp: 90, coins: 40, gems: 1, levelsGained: 1 }, "+90 XP · +40 coins · +1 gems · +1 nível!"],
      [{ type: "drop", item: "null_shard" }, "+1 FRAGMENTO NULL · dropou!"],
      [{ type: "defeat" }, "> você caiu. respawn na Vila Localhost com HP cheio."],
      [{ type: "fled" }, "> ROLLBACK executado. de volta ao mapa."],
    ];
    const queue = cases.map(([e]) => e);
    mockFetch({
      "POST /api/me/battle": startWith(),
      "POST /api/me/battle/commands": () => turn(battle(), [queue.shift()!]),
    });
    renderScene();
    await screen.findByLabelText("inimigo");
    for (const [, text] of cases) {
      await userEvent.click(command("plain"));
      const lines = Array.from(screen.getByRole("log").children).map((c) => c.textContent);
      expect(lines[lines.length - 1]).toBe(text);
    }
    expect(screen.getByRole("log").children).toHaveLength(6);
  });

  // C45
  it("turn updates player and battle", async () => {
    const after = player({ hp: 93 });
    mockFetch({
      "POST /api/me/battle": startWith(),
      "POST /api/me/battle/commands": turn(battle({ enemyHp: 40, sp: 45 }), [{ type: "damage", command: "fix", amount: 20 }, { type: "counter", amount: 7 }], after),
    });
    const { setPlayer } = renderScene();
    await userEvent.click(await screen.findByRole("button", { name: /FIX/ }));
    expect(await screen.findByText(/HP 40\/60/)).toBeInTheDocument();
    expect(screen.getByLabelText("dev em combate")).toHaveTextContent("SP 45/50");
    expect(setPlayer).toHaveBeenLastCalledWith(after);
  });

  // C46
  it("won node links back to the region", async () => {
    mockFetch({
      "POST /api/me/battle": startWith(battle({ node: "floresta-1", region: "floresta", enemy: "slime_verde", status: "won", enemyHp: 0 })),
    });
    renderScene();
    const link = await screen.findByRole("link", { name: "VOLTAR AO MAPA" });
    expect(link).toHaveAttribute("href", "/mundo/floresta");
  });

  it("a random win has no map link", async () => {
    mockFetch({ "POST /api/me/battle": startWith(battle({ status: "won", enemyHp: 0 })) });
    renderScene();
    expect(await screen.findByText("RESOLVIDO")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "VOLTAR AO MAPA" })).not.toBeInTheDocument();
  });

  it("won shows RESOLVIDO and new encounter", async () => {
    let starts = 0;
    const f = mockFetch({
      "POST /api/me/battle": () => startWith(battle(starts++ === 0 ? { enemyHp: 0, status: "won" } : {})),
    });
    renderScene();
    expect(await screen.findByText("RESOLVIDO")).toBeInTheDocument();
    for (const id of ["fix", "plain"]) expect(command(id)).toBeDisabled();
    expect(potion("sp_potion")).toBeDisabled();
    await userEvent.click(screen.getByRole("button", { name: "NOVO ENCONTRO" }));
    expect(await screen.findByText(/HP 60\/60/)).toBeInTheDocument();
    expect(screen.queryByText("RESOLVIDO")).not.toBeInTheDocument();
    expect(f.calls("POST /api/me/battle")).toBe(2);
  });

  // C47
  it.each([
    ["fled", "> ROLLBACK executado. de volta ao mapa."],
    ["defeat", "> você caiu. respawn na Vila Localhost com HP cheio."],
  ])("ended shows new encounter (%s)", async (type, text) => {
    mockFetch({ "POST /api/me/battle": startWith(), "POST /api/me/battle/commands": turn(null, [{ type: type as BattleEvent["type"] }]) });
    renderScene();
    await userEvent.click(await screen.findByRole("button", { name: /ROLLBACK/ }));
    expect(await screen.findAllByText("ENCONTRO ENCERRADO")).not.toHaveLength(0);
    expect(screen.getByRole("button", { name: "NOVO ENCONTRO" })).toBeInTheDocument();
    expect(logText()).toContain(text);
    expect(screen.queryByLabelText("inimigo")).not.toBeInTheDocument();
    expect(command("fix")).toBeDisabled();
  });

  // C48
  it("disables actions while a turn is pending", async () => {
    mockFetch({ "POST /api/me/battle": startWith(), "POST /api/me/battle/commands": () => new Promise<Response>(() => {}) });
    renderScene();
    await userEvent.click(await screen.findByRole("button", { name: /FIX/ }));
    for (const b of document.querySelectorAll<HTMLButtonElement>("[data-command], [data-item]")) expect(b).toBeDisabled();
  });

  // C49
  it.each([
    ["not_enough_sp", () => json(409, { error: { code: "not_enough_sp", message: "SP insuficiente. use uma poção" } }), "> SP insuficiente. use uma poção"],
    ["no body", () => new Response(null, { status: 502 }), "> erro no combate"],
    ["network", () => Promise.reject(new TypeError("Failed to fetch")), "> SERVIDOR FORA DO AR"],
  ])("turn error goes to the log (%s)", async (_name, failure, text) => {
    mockFetch({ "POST /api/me/battle": startWith(), "POST /api/me/battle/commands": failure as () => Response });
    const setPlayer = vi.fn();
    renderScene({ setPlayer });
    await screen.findByLabelText("inimigo");
    setPlayer.mockClear();
    await userEvent.click(command("fix"));
    await screen.findByText(text);
    expect(screen.getByLabelText("inimigo")).toHaveTextContent("HP 60/60");
    expect(screen.getByLabelText("dev em combate")).toHaveTextContent("SP 50/50");
    expect(setPlayer).not.toHaveBeenCalled();
    expect(command("fix")).toBeEnabled();
  });

  // C50
  it("loading and load failure (pending)", () => {
    vi.stubGlobal("fetch", vi.fn(() => new Promise<Response>(() => {})));
    renderScene();
    expect(screen.getByText("CARREGANDO...")).toBeInTheDocument();
  });

  it.each([
    ["500", () => json(500, { error: { code: "internal", message: "x" } })],
    ["network", () => Promise.reject(new TypeError("Failed to fetch"))],
  ])("loading and load failure (%s)", async (_name, failure) => {
    const f = mockFetch({ "POST /api/me/battle": failure as () => Response });
    renderScene();
    expect(await screen.findByText("SERVIDOR FORA DO AR")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "TENTAR DE NOVO" }));
    await screen.findByText("SERVIDOR FORA DO AR");
    expect(f.calls("POST /api/me/battle")).toBe(2);
  });

  // C51
  it("enemy and commands come from catalog", async () => {
    const catalog = {
      ...CATALOG,
      enemies: ENEMIES.map((e) => (e.region === "vila" ? { ...e, name: "BUG DE TESTE" } : e)),
      commands: COMMANDS.map((c) => (c.id === "fix" ? { ...c, label: "PATCH" } : c)),
    };
    mockFetch({ "POST /api/me/battle": startWith() });
    renderScene({ catalog });
    expect(await screen.findByLabelText("inimigo")).toHaveTextContent("BUG DE TESTE");
    expect(command("fix")).toHaveTextContent("PATCH");
    expect(logText()).toContain("> um BUG DE TESTE apareceu em VILA LOCALHOST!");
  });

  // C52
  it("bug-fight page renders the scene", async () => {
    mockFetch({ "POST /api/me/battle": startWith() });
    render(
      <GameContext.Provider value={{ player: player(), catalog: CATALOG, setPlayer: vi.fn() }}>
        <BugFightPage />
      </GameContext.Provider>,
    );
    expect(await screen.findByLabelText("inimigo")).toBeInTheDocument();
    expect(screen.queryByText("EM BREVE")).not.toBeInTheDocument();
  });

  // shop-inventory-avatar C44
  it.each(["neon", "default"])("battle hero stays the painted idle (%s)", async (skin) => {
    const p = player({ skin, skins: ["default", "neon"] });
    mockFetch({ "POST /api/me/battle": startWith(battle(), p) });
    renderScene({ p });
    const hero = await screen.findByLabelText("herói na arena");
    const img = within(hero).getByRole("img", { name: "herói" });
    expect(img.getAttribute("src")).toBe("/cast/hero-m-idle.webp");
    expect(img.dataset.look).toBeUndefined();
  });

  // shop-inventory-avatar C49
  it("potions exclude the booster", async () => {
    const p = player({ inventory: [{ item: "boost_deploy", quantity: 1 }] });
    mockFetch({ "POST /api/me/battle": startWith(battle(), p) });
    renderScene({ p });
    await screen.findByLabelText("dev em combate");
    const items = [...document.querySelectorAll<HTMLButtonElement>("[data-item]")];
    expect(items.map((b) => b.dataset.item)).toEqual(["sp_potion", "hp_potion"]);
    expect(items[0]).toHaveAttribute("aria-label", "POÇÃO DE CACHE x0");
    expect(items[1]).toHaveAttribute("aria-label", "POÇÃO DE MEMÓRIA x0");
    expect(items[0].querySelector("img")).toHaveAttribute("src", "/cast/item-sp_potion.webp");
    expect(items[1].querySelector("img")).toHaveAttribute("src", "/cast/item-hp_potion.webp");
    expect(document.querySelector('[data-item="boost_deploy"]')).toBeNull();
    expect(screen.queryByRole("button", { name: /ACELERADOR DE DEPLOY/ })).not.toBeInTheDocument();
  });

  // game-art C7: all 15 enemies render unique high-density painted cast sprites with variant metadata
  it("every enemy and boss has a unique high-density cast sprite", () => {
    const ids = Object.values(CAST_ENEMY);
    expect(ids).toHaveLength(15);
    expect(new Set(ids).size).toBe(15);
    for (const id of ids) {
      const item = castById(id);
      expect(item.cellW, id).toBeGreaterThanOrEqual(200);
      expect(item.cellH, id).toBeGreaterThanOrEqual(150);
    }
  });

  it.each([
    ["nuvem", "nuvem", "MEMORY LEAK ANCESTRAL", "spectral", false],
    ["boss_torre", "torre", "DEADLOCK SUPREMO", "boss-crimson", true],
    ["monstro", "caverna", "BUG DE PRODUÇÃO", undefined, false],
  ])("enemy cast sprite (%s)", async (enemyId, region, name, variant, boss) => {
    const customCatalog: Catalog = {
      ...EVERY_ENEMY,
      enemies: [
        ...EVERY_ENEMY.enemies,
        { id: "boss_torre", region: "torre", name: "DEADLOCK SUPREMO", level: 17, hp: 240, sp: 90, weakness: "ordem de lock", drop: "race_core", glyph: "X|X", boss: true },
        { id: "monstro", region: "caverna", name: "BUG DE PRODUÇÃO", level: 9, hp: 100, sp: 65, weakness: "hotfix", drop: "wild_trace", glyph: "{>_<}" },
      ],
    };
    mockFetch({ "POST /api/me/battle": startWith(battle({ enemy: enemyId, region })) });
    renderScene({ catalog: customCatalog });
    await screen.findByLabelText("inimigo");
    const cast = castById(CAST_ENEMY[enemyId]);
    const el = within(sprite()).getByRole("img", { name });
    if (cast.frames === 1) {
      expect(el.getAttribute("src")).toBe(cast.src);
    } else {
      expect((el as HTMLElement).style.backgroundImage.replace(/"/g, "")).toBe(`url(${cast.src})`);
    }
    const actor = document.querySelector(".battle-enemy-actor") as HTMLElement;
    if (variant) expect(actor.dataset.variant).toBe(variant);
    if (boss) expect(actor).toHaveClass("is-boss");
  });

  it("unmapped enemy sprite falls back to the glyph", async () => {
    const customCatalog: Catalog = {
      ...EVERY_ENEMY,
      enemies: [...EVERY_ENEMY.enemies, { id: "ghost_bug", region: "floresta", name: "GHOST BUG", level: 5, hp: 60, sp: 50, weakness: "trace", drop: "log_essence", glyph: "(~.~)" }],
    };
    const stayed = battle({ enemy: "ghost_bug", region: "floresta" });
    mockFetch({
      "POST /api/me/battle": startWith(stayed),
      "POST /api/me/battle/commands": turn(battle({ enemy: "ghost_bug", region: "floresta", enemyHp: 50 }), [{ type: "damage", command: "fix", amount: 10 }]),
    });
    renderScene({ catalog: customCatalog });
    await screen.findByLabelText("inimigo");
    fireEvent.error(sprite().querySelector("img")!);
    expect(sprite().querySelector("img")).toBeNull();
    expect(sprite()).toHaveTextContent("(~.~)");
    // the glyph stays through the next turn's render
    await userEvent.click(command("fix"));
    await screen.findByText(/HP 50\/60/);
    expect(sprite().querySelector("img")).toBeNull();
    expect(sprite()).toHaveTextContent("(~.~)");
  });

  // game-art C8
  it.each(REGIONS.map((r) => r.id))("battle background (%s)", async (region) => {
    mockFetch({ "POST /api/me/battle": startWith(battle({ region })) });
    renderScene({ catalog: EVERY_ENEMY });
    await screen.findByLabelText("inimigo");
    const scene = document.querySelector("section.battle") as HTMLElement;
    expect(scene.style.backgroundImage.replace(/"/g, "")).toBe(`url(/cast/plate-region-${region}.webp)`);
  });

  // game-art C9
  it("potion art", async () => {
    const p = player({ inventory: [{ item: "sp_potion", quantity: 2 }] });
    mockFetch({ "POST /api/me/battle": startWith(battle(), p) });
    renderScene({ p });
    await screen.findByLabelText("dev em combate");
    for (const [id, glyph] of [["sp_potion", "++"], ["hp_potion", "HP+"]]) {
      const img = potion(id).querySelector("img")!;
      expect(img.getAttribute("src")).toBe(`/cast/item-${id}.webp`);
      expect(img.getAttribute("alt")).toBe("");
      expect(Number(img.getAttribute("width"))).toBeLessThanOrEqual(BATTLE_POTION_CAST_BOX);
      expect(Number(img.getAttribute("height"))).toBeLessThanOrEqual(BATTLE_POTION_CAST_BOX);
      expect(img).toHaveClass("cast-sprite");
      expect(potion(id).textContent).not.toContain(glyph);
    }
  });
});

describe("BattleScene turn playback", () => {
  beforeEach(() => motion(false));
  afterEach(() => vi.useRealTimers());

  const lines = () => Array.from(screen.getByRole("log").children).map((c) => c.textContent);
  const heroActor = () => screen.getByLabelText("herói na arena");
  const enemyActor = () => sprite().parentElement!;
  const fx = () => document.querySelector<HTMLElement>(".battle-fx");
  const float = () => document.querySelector<HTMLElement>(".battle-float");

  async function fightOneTurn(events: BattleEvent[], after: Battle | null, p = player({ hp: 100, hpMax: 100 })) {
    const setPlayer = vi.fn();
    const next = player({ hp: 91, hpMax: 100 });
    mockFetch({ "POST /api/me/battle": startWith(battle(), p), "POST /api/me/battle/commands": turn(after, events, next) });
    const view = renderScene({ p, setPlayer });
    await screen.findByLabelText("inimigo");
    setPlayer.mockClear();
    // Faked only now: RTL's findBy* polls with real timers.
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    fireEvent.click(command("fix"));
    await act(() => vi.advanceTimersByTimeAsync(0));
    return { ...view, setPlayer, next };
  }

  // assets C47: the beat on stage picks the hero's animation
  const heroAnim = () => within(heroActor()).getByRole("img", { name: "herói" });
  const heroSrc = (el: HTMLElement) =>
    el.tagName === "IMG" ? el.getAttribute("src") : el.style.backgroundImage.replace(/"/g, "");
  it.each<[string, BattleEvent[], string, string]>([
    ["lunge", [{ type: "damage", command: "fix", amount: 20 }], "attack", "url(/cast/hero-m-attack.webp)"],
    ["cast", [{ type: "heal", amount: 10 }], "attack", "url(/cast/hero-m-attack.webp)"],
    ["hit", [{ type: "counter", amount: 9 }], "idle", "/cast/hero-m-idle.webp"],
    ["fall", [{ type: "defeat" }], "idle", "/cast/hero-m-idle.webp"],
    ["flee", [{ type: "fled" }], "idle", "/cast/hero-m-idle.webp"],
  ])("hero anim on beat %s", async (_beat, events, anim, src) => {
    await fightOneTurn(events, battle({ enemyHp: 40 }));
    const hero = heroAnim();
    expect(hero.dataset.anim).toBe(anim);
    expect(heroSrc(hero)).toBe(src);
  });

  it("hero anim with no beat is idle", async () => {
    mockFetch({ "POST /api/me/battle": startWith(battle()) });
    renderScene();
    await screen.findByLabelText("inimigo");
    const hero = heroAnim();
    expect(hero.dataset.anim).toBe("idle");
    expect(heroSrc(hero)).toBe("/cast/hero-m-idle.webp");
  });

  it("hero anim when the battle is won stays idle", async () => {
    mockFetch({ "POST /api/me/battle": startWith(battle({ status: "won", enemyHp: 0 })) });
    renderScene();
    await screen.findByLabelText("inimigo");
    const hero = heroAnim();
    expect(hero.dataset.anim).toBe("idle");
    expect(heroSrc(hero)).toBe("/cast/hero-m-idle.webp");
  });

  it("feminine body uses the painted heroine", async () => {
    const p = player({ body: "feminino" });
    mockFetch({ "POST /api/me/battle": startWith(battle(), p) });
    renderScene({ p });
    await screen.findByLabelText("inimigo");
    expect(heroAnim().getAttribute("src")).toBe("/cast/hero-f-idle.webp");
  });

  // assets-apply C19: dust at the hero's feet while it runs in, never on a cast
  it("dust on the lunge beat", async () => {
    await fightOneTurn([{ type: "damage", command: "fix", amount: 20 }], battle({ enemyHp: 40 }));
    const dust = heroActor().querySelector('[data-fx="dust"]') as HTMLElement;
    expect(dust).not.toBeNull();
    expect(dust.style.backgroundImage.replace(/"/g, "")).toBe("url(/art/fx/dust.png)");
  });

  it("dust never on a cast beat", async () => {
    await fightOneTurn([{ type: "heal", amount: 10 }], battle({ enemyHp: 40 }));
    expect(heroActor().querySelector('[data-fx="dust"]')).toBeNull();
  });

  it("plays the turn one event at a time", async () => {
    const { setPlayer, next } = await fightOneTurn(
      [{ type: "damage", command: "be1", amount: 20 }, { type: "counter", amount: 9 }],
      battle({ enemyHp: 40, sp: 40 }),
    );
    // beat 1: the dev's hit
    expect(lines().at(-1)).toBe("> $_ ENDPOINT: 20 de dano");
    expect(heroActor()).toHaveClass("anim-lunge");
    expect(enemyActor()).toHaveClass("anim-hit");
    expect(fx()!.dataset.fx).toBe("data");
    expect(fx()!.dataset.frames).toBe("4");
    expect(fx()!.style.backgroundImage.replace(/"/g, "")).toBe("url(/cast/fx-data.webp)");
    expect(within(enemyActor()).getByText("-20")).toBeInTheDocument();
    expect(screen.getByLabelText("inimigo")).toHaveTextContent("HP 40/60");
    expect(screen.getByLabelText("dev em combate")).toHaveTextContent("HP 100/100");
    for (const b of document.querySelectorAll<HTMLButtonElement>("[data-command], [data-item]")) expect(b).toBeDisabled();
    expect(setPlayer).not.toHaveBeenCalled();

    // beat 2: the counter
    act(() => vi.advanceTimersByTime(600));
    expect(lines().at(-1)).toBe("< NULL SLIME devolve um stack trace: -9 HP");
    expect(heroActor()).toHaveClass("anim-hit");
    expect(enemyActor()).toHaveClass("anim-lunge");
    expect(fx()!.dataset.fx).toBe("glitch");
    expect(within(heroActor()).getByText("-9")).toBeInTheDocument();
    expect(screen.getByLabelText("dev em combate")).toHaveTextContent("HP 91/100");
    expect(command("fix")).toBeDisabled();
    expect(setPlayer).not.toHaveBeenCalled();

    // end: the server's state lands and the stage is quiet
    act(() => vi.advanceTimersByTime(600));
    expect(setPlayer).toHaveBeenCalledWith(next);
    expect(screen.getByLabelText("dev em combate")).toHaveTextContent("SP 40/50");
    expect(command("fix")).toBeEnabled();
    expect(fx()).toBeNull();
    expect(float()).toBeNull();
    expect(heroActor().className).not.toMatch(/anim-/);
  });

  it("crit shakes the stage", async () => {
    await fightOneTurn([{ type: "damage", command: "fix", amount: 36, weakness: true }], battle({ enemyHp: 24 }));
    expect(document.querySelector(".battle-stage")).toHaveClass("is-shake");
    expect(float()).toHaveTextContent("-36 CRÍTICO!");
    expect(float()).toHaveClass("tone-crit");
  });

  it("victory leaves the enemy down and RESOLVIDO after the last beat", async () => {
    const { setPlayer } = await fightOneTurn(
      [{ type: "damage", command: "fix", amount: 20 }, { type: "victory" }, { type: "reward", xp: 90, coins: 40, gems: 1, levelsGained: 0 }, { type: "drop", item: "null_shard" }],
      battle({ enemyHp: 0, status: "won" }),
    );
    act(() => vi.advanceTimersByTime(600));
    expect(enemyActor()).toHaveClass("anim-defeat");
    expect(enemyActor()).toHaveClass("is-down");
    expect(screen.queryByText("RESOLVIDO")).toBeNull();
    act(() => vi.advanceTimersByTime(700));
    expect(within(heroActor()).getByText("+90 XP")).toBeInTheDocument();
    act(() => vi.advanceTimersByTime(450));
    expect(within(enemyActor()).getByText("+1")).toBeInTheDocument();
    expect(float()!.querySelector("img")).toHaveAttribute("src", "/art/icon/item-null_shard.png");
    expect(lines().at(-1)).toBe("+1 FRAGMENTO NULL · dropou!");
    act(() => vi.advanceTimersByTime(450));
    expect(screen.getByText("RESOLVIDO")).toBeInTheDocument();
    expect(enemyActor()).toHaveClass("is-down");
    expect(setPlayer).toHaveBeenCalledTimes(1);
  });

  it("reduced motion lands the turn at once", async () => {
    motion(true);
    const { setPlayer, next } = await fightOneTurn(
      [{ type: "damage", command: "fix", amount: 20 }, { type: "counter", amount: 9 }],
      battle({ enemyHp: 40 }),
    );
    expect(lines().slice(-2)).toEqual(["> FIX: 20 de dano", "< NULL SLIME devolve um stack trace: -9 HP"]);
    expect(setPlayer).toHaveBeenCalledWith(next);
    expect(fx()).toBeNull();
    expect(heroActor().className).not.toMatch(/anim-/);
    expect(command("fix")).toBeEnabled();
  });

  // limit-break AC 25, 28: the special's long beat; the bar keeps its value until the last beat.
  it("a special plays the ship strip at 128px and lands after 1.2s", async () => {
    const p = player({ power: 100 });
    const next = player({ power: 0, hp: 93 });
    const setPlayer = vi.fn();
    mockFetch({
      "POST /api/me/battle": startWith(battle({ enemyHp: 60, sp: 0 }), p),
      "POST /api/me/battle/commands": turn(battle({ enemyHp: 5, sp: 5 }), [{ type: "damage", command: "ship", amount: 55 }, { type: "counter", amount: 7 }], next),
    });
    renderScene({ p, setPlayer });
    await screen.findByLabelText("inimigo");
    setPlayer.mockClear();
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    fireEvent.click(command("ship"));
    await act(() => vi.advanceTimersByTimeAsync(0));
    expect(fx()!.dataset.fx).toBe("ship");
    expect(fx()!.dataset.frames).toBe("1");
    expect(fx()).toHaveClass("battle-fx-limit");
    expect(fx()).toHaveClass("cast-fx-still");
    expect(fx()!.style.backgroundImage.replace(/"/g, "")).toBe("url(/cast/fx-crit.webp)");
    expect(document.querySelector(".battle-stage")).toHaveClass("is-limit");
    const cutin = document.querySelector(".battle-cutin");
    expect(cutin).toBeInTheDocument();
    expect(cutin).toHaveTextContent("LIMIT BREAK");
    expect(cutin).toHaveTextContent("SHIP IT");
    expect(heroActor()).toHaveClass("anim-special");
    const painted = within(heroActor()).getByRole("img", { name: "herói" });
    expect(painted.dataset.anim).toBe("attack");
    expect(painted.style.backgroundImage.replace(/"/g, "")).toBe("url(/cast/hero-m-attack.webp)");
    expect(painted).toHaveClass("cast-once");
    expect(float()).toHaveTextContent("-55 SHIP IT!");
    expect(lines().at(-1)).toBe("> SHIP IT: 55 de dano");
    expect(screen.getByLabelText("dev em combate")).toHaveTextContent("PODER 100/100");
    act(() => vi.advanceTimersByTime(1199));
    expect(fx()!.dataset.fx).toBe("ship");
    act(() => vi.advanceTimersByTime(1));
    expect(fx()!.dataset.fx).toBe("glitch");
    expect(document.querySelector(".battle-cutin")).toBeNull();
    expect(setPlayer).not.toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(600));
    expect(setPlayer).toHaveBeenCalledWith(next);
  });

  it("shield beat highlights the hero actor with is-shield", async () => {
    await fightOneTurn([{ type: "shield" }], battle());
    expect(heroActor()).toHaveClass("is-shield");
    act(() => vi.advanceTimersByTime(450));
    expect(heroActor()).not.toHaveClass("is-shield");
  });

  // limit-break AC 30
  it("a special under reduced motion logs the damage and lands at once", async () => {
    motion(true);
    const p = player({ power: 100 });
    const next = player({ power: 0 });
    const setPlayer = vi.fn();
    mockFetch({
      "POST /api/me/battle": startWith(battle({ sp: 0 }), p),
      "POST /api/me/battle/commands": turn(battle({ enemyHp: 1 }), [{ type: "damage", command: "ship", amount: 59 }], next),
    });
    renderScene({ p, setPlayer });
    await screen.findByLabelText("inimigo");
    await userEvent.click(command("ship"));
    await screen.findByText("> SHIP IT: 59 de dano");
    expect(fx()).toBeNull();
    expect(setPlayer).toHaveBeenLastCalledWith(next);
  });

  it("unmount mid-turn drops the rest of the playback", async () => {
    const { setPlayer, unmount } = await fightOneTurn(
      [{ type: "damage", command: "fix", amount: 20 }, { type: "counter", amount: 9 }],
      battle({ enemyHp: 40 }),
    );
    unmount();
    act(() => vi.advanceTimersByTime(5000));
    expect(setPlayer).not.toHaveBeenCalled();
  });
});

describe("BattleScene assets", () => {
  // assets C26
  it("sp icon", async () => {
    mockFetch({ "POST /api/me/battle": startWith(battle({ sp: 40 })) });
    renderScene();
    const hero = await screen.findByLabelText("dev em combate");
    const sp = within(hero).getByText("SP 40/50");
    const img = sp.firstElementChild!;
    expect(img.tagName).toBe("IMG");
    expect(img.getAttribute("src")).toBe("/art/icon/ic-sp.png");
    expect(img.getAttribute("alt")).toBe("");
    expect(img.getAttribute("width")).toBe("16");
    expect(sp.firstChild).toBe(img);
  });
});

function expectLoadingFx(text: HTMLElement) {
  const fx = text.querySelector("span.fx-loading") as HTMLElement;
  expect(fx).not.toBeNull();
  expect(fx.getAttribute("aria-hidden")).toBe("true");
  expect(fx.style.backgroundImage.replace(/"/g, "")).toBe("url(/art/fx/loading.png)");
}

describe("BattleScene loading", () => {
  // assets C30
  it("loading fx", () => {
    vi.stubGlobal("fetch", vi.fn(() => new Promise<Response>(() => {})));
    renderScene();
    expectLoadingFx(screen.getByText("CARREGANDO..."));
  });
});

describe("BattleScene enemy by id", () => {
  afterEach(() => vi.useRealTimers());
  // assets-apply C8: the battle's enemy comes from battle.enemy, not from the region
  const SLIME: Catalog["enemies"][number] = { id: "slime", region: "vila", name: "SLIME DE CACHE", level: 2, hp: 45, sp: 40, weakness: "cache invalidado", drop: "null_shard", glyph: "(o.o)" };
  it("enemy by id: slime in vila", async () => {
    mockFetch({ "POST /api/me/battle": startWith(battle({ enemy: "slime", region: "vila", enemyHp: 45, enemyHpMax: 45 })) });
    renderScene({ catalog: { ...CATALOG, enemies: [...CATALOG.enemies, SLIME] } });
    const enemy = await screen.findByLabelText("inimigo");
    expect(enemy).toHaveTextContent("SLIME DE CACHE");
    expect(enemy).toHaveTextContent("fraqueza: cache invalidado");
    expect(enemy).not.toHaveTextContent("NULL SLIME");
    const strip = sprite().querySelector<HTMLElement>(".cast-strip")!;
    expect(strip.style.backgroundImage.replace(/"/g, "")).toBe("url(/cast/enemy-slime.webp)");
    expect(strip.getAttribute("aria-label")).toBe("SLIME DE CACHE");
    expect(strip.dataset.frames).toBe("4");
    expect(strip.className).toContain("cast-strip");
    const hero = screen.getByLabelText("herói na arena");
    expect(hero.querySelector("img")).toHaveAttribute("src", "/cast/hero-m-idle.webp");
    expect(hero.querySelector("img")).toHaveAttribute("alt", "herói");
  });

  it("enemy by id: slime de log uses the green cast", async () => {
    mockFetch({ "POST /api/me/battle": startWith(battle({ enemy: "slime_verde", region: "floresta", enemyHp: 55, enemyHpMax: 55 })) });
    renderScene();
    await screen.findByLabelText("inimigo");
    expect(sprite().querySelector<HTMLElement>(".cast-strip")!.style.backgroundImage.replace(/"/g, "")).toBe("url(/cast/enemy-slime-verde.webp)");
  });

  it("enemy by id: kernel panic uses the cast boss", async () => {
    const boss = { id: "boss_nuvem", region: "nuvem", name: "KERNEL PANIC", level: 25, hp: 330, sp: 100, weakness: "reboot", drop: "memory_crystal", glyph: "PANIC", boss: true };
    mockFetch({ "POST /api/me/battle": startWith(battle({ enemy: "boss_nuvem", region: "nuvem", enemyHp: 330, enemyHpMax: 330 })) });
    renderScene({ catalog: { ...CATALOG, enemies: [...CATALOG.enemies, boss] } });
    await screen.findByLabelText("inimigo");
    const strip = sprite().querySelector<HTMLElement>(".cast-strip")!;
    expect(strip.style.backgroundImage.replace(/"/g, "")).toBe("url(/cast/enemy-boss-nuvem.webp)");
    expect(strip.getAttribute("aria-label")).toBe("KERNEL PANIC");
    expect(strip.style.height).toBe("216px");
    expect(document.querySelector(".battle-enemy-actor")).toHaveClass("is-boss");
  });

  it.each([
    ["vila", "NULL SLIME", "/cast/enemy-slime-dark.webp"],
    ["caverna", "EXCEÇÃO SELVAGEM", "/cast/enemy-snake.webp"],
    ["torre", "RACE CONDITION", "/cast/enemy-spider.webp"],
  ])("cast enemy by id: %s", async (enemy, name, src) => {
    mockFetch({ "POST /api/me/battle": startWith(battle({ enemy, region: enemy })) });
    renderScene({ catalog: EVERY_ENEMY });
    await screen.findByLabelText("inimigo");
    const strip = sprite().querySelector<HTMLElement>(".cast-strip")!;
    expect(strip.style.backgroundImage.replace(/"/g, "")).toBe(`url(${src})`);
    expect(strip.getAttribute("aria-label")).toBe(name);
    expect(strip.dataset.frames).toBe("4");
    expect(strip.className).toContain("cast-strip");
  });

  it("scan stays on the old fx strip", async () => {
    mockFetch({
      "POST /api/me/battle": startWith(),
      "POST /api/me/battle/commands": turn(battle(), [{ type: "weakness" }]),
    });
    renderScene();
    await screen.findByLabelText("inimigo");
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    fireEvent.click(command("test"));
    await act(() => vi.advanceTimersByTimeAsync(0));
    const fx = document.querySelector<HTMLElement>(".battle-fx")!;
    expect(fx.dataset.fx).toBe("scan");
    expect(fx.style.backgroundImage.replace(/"/g, "")).toBe("url(/art/fx/scan.png)");
    expect(fx.className).not.toContain("cast-fx");
  });
});

function expectFirstIcon(el: Element | null | undefined, src: string) {
  const img = el?.firstElementChild;
  expect(img?.tagName).toBe("IMG");
  expect(img!.getAttribute("src")).toBe(src);
  expect(img!.getAttribute("alt")).toBe("");
  expect(img!.getAttribute("width")).toBe("16");
  expect(el!.firstChild).toBe(img);
}

describe("BattleScene applied assets", () => {
  // assets-apply C11
  it("wood header", async () => {
    mockFetch({ "POST /api/me/battle": startWith() });
    renderScene();
    await screen.findByLabelText("inimigo");
    expect(document.querySelector(".battle-head")).toHaveClass("panel-wood");
  });

  // assets-apply C12
  it("button icon on NOVO ENCONTRO", async () => {
    mockFetch({ "POST /api/me/battle": startWith(battle({ status: "won", enemyHp: 0 })) });
    renderScene();
    expectFirstIcon(await screen.findByRole("button", { name: "NOVO ENCONTRO" }), "/art/icon/btn-play.png");
  });

  // assets-apply C13
  it("generic icon on the log header and the RESOLVIDO seal", async () => {
    mockFetch({ "POST /api/me/battle": startWith(battle({ status: "won", enemyHp: 0 })) });
    renderScene();
    await screen.findByRole("button", { name: "NOVO ENCONTRO" });
    expectFirstIcon(document.querySelector(".battle-log-title"), "/art/icon/ic-file.png");
    const seal = screen.getByText("RESOLVIDO");
    expectFirstIcon(seal, "/art/icon/ic-trophy.png");
  });
});
