import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import OfficePage from "@/app/(game)/office/page";
import { CAST_OFFICE, CAST_OFFICE_TEMPLATE, OFFICE_CARD_CAST_BOX, OFFICE_DETAIL_CAST_BOX, castById } from "@/lib/cast";
import type { Player } from "@/lib/types";
import { CATALOG, OFFICE, json, mockFetch, player, room } from "@/test/helpers";
import { GameContext } from "./GameContext";

const officeSrc = (id: string) => (CAST_OFFICE[id] ? castById(CAST_OFFICE[id]).src : `/art/icon/office-${id}.png`);

function renderOffice(p: Player = player(), setPlayer = vi.fn()) {
  render(
    <GameContext.Provider value={{ player: p, catalog: CATALOG, setPlayer }}>
      <OfficePage />
    </GameContext.Provider>,
  );
  return { setPlayer };
}

const card = (id: string) => document.querySelector(`[data-card="${id}"]`) as HTMLButtonElement;
const cardIds = () => Array.from(document.querySelectorAll("[data-card]")).map((c) => c.getAttribute("data-card"));
const cell = (zone: string, i: number) => document.querySelector(`[data-cell="${zone}-${i}"]`) as HTMLButtonElement;
const allCells = () => Array.from(document.querySelectorAll("[data-cell]")) as HTMLButtonElement[];
const zonePill = (zone: string) => document.querySelector(`[data-zone-pill="${zone}"]`) as HTMLButtonElement;
const detail = () => screen.getByRole("region", { name: "detalhe" });
const status = () => screen.getByRole("status");
const filter = (name: string) => screen.getByRole("button", { name });
const stat = (label: string) => document.querySelector(`[data-stat="${label}"] .office-stat-value`)?.textContent;
const foot = () => document.querySelector(".office-foot")?.textContent;
const level = () => document.querySelector(".office-level")?.textContent;
const MOVEIS = ["mesa", "cadeira_gamer", "monitor", "laptop", "estante", "sofa", "puff", "cama", "gaveteiro", "prateleira", "planta", "luminaria", "setup2", "cafeteira"];
const DECORACOES = ["quadro", "poster", "relogio", "trofeu", "guitarra", "estatua", "livros", "almofada", "tapete", "caixa", "camiseta", "boneco", "neon", "kanban", "janela"];
const TECNOLOGIAS = ["servidor", "pc", "nas", "router", "nuvem", "painel", "monitor_ops", "rack"];
const MASCOTES = ["github", "python", "java", "go", "nodejs", "react", "rust", "docker"];
const ALL = [...MOVEIS, ...DECORACOES, ...TECNOLOGIAS, ...MASCOTES];
const HINT = " · clique num espaço destacado para instalar/trocar ou num móvel para guardar (50% reembolso).";

afterEach(() => vi.unstubAllGlobals());

describe("OfficeScene", () => {
  // C28
  it("catalog panel", () => {
    renderOffice();
    expect(screen.getByText("CATÁLOGO")).toBeInTheDocument();
    expect(screen.getByText("escolha um modelo e clique no espaço destacado")).toBeInTheDocument();
    expect(cardIds()).toEqual(ALL);
    const want: [string, string][] = [
      ["mesa", "60C"], ["cadeira_gamer", "40G"], ["setup2", "90G"], ["rack", "70G"],
      ["cafeteira", "55C"], ["estante", "45C"], ["planta", "25C"], ["tapete", "30C"],
      ["neon", "35G"], ["poster", "20C"], ["kanban", "50C"], ["janela", "60G"],
    ];
    for (const [id, tag] of want) {
      expect(card(id).querySelector(".office-glyph img")?.getAttribute("src")).toBe(officeSrc(id));
      expect(card(id).querySelector(".office-tag")).toHaveTextContent(tag);
    }
    expect(card("mesa")).toHaveAttribute("aria-pressed", "true");
    expect(cardIds().filter((id) => card(id!).getAttribute("aria-pressed") === "true")).toEqual(["mesa"]);
    expect(detail()).toHaveTextContent("MESA EM L");
  });

  // office-keyart C5
  it("category filters and cards", () => {
    renderOffice();
    const names = Array.from(document.querySelectorAll(".office-filter")).map((b) => b.textContent);
    expect(names).toEqual(["TODOS", "MÓVEIS", "DECORAÇÕES", "TECNOLOGIAS", "MASCOTES"]);
    expect(filter("TODOS")).toHaveAttribute("aria-pressed", "true");
    for (const n of ["MÓVEIS", "DECORAÇÕES", "TECNOLOGIAS", "MASCOTES"]) expect(filter(n)).toHaveAttribute("aria-pressed", "false");
    expect(cardIds()).toEqual(ALL);
    for (const id of ALL) {
      expect(card(id).querySelector(".office-glyph img")?.getAttribute("src")).toBe(officeSrc(id));
    }
  });

  // office-keyart C6
  it.each([
    ["MÓVEIS", MOVEIS],
    ["DECORAÇÕES", DECORACOES],
    ["TECNOLOGIAS", TECNOLOGIAS],
    ["MASCOTES", MASCOTES],
  ])("filter by category %s", async (name, ids) => {
    renderOffice();
    await userEvent.click(filter(name));
    expect(cardIds()).toEqual(ids);
    const pressed = Array.from(document.querySelectorAll(".office-filter[aria-pressed='true']")).map((b) => b.textContent);
    expect(pressed).toEqual([name]);
  });

  it("zone pills filter compatible models and show slot counts", async () => {
    renderOffice(player({ office: room({ monitor: { 0: "monitor", 1: "setup2" } }) }));
    expect(zonePill("monitor")).toHaveTextContent("MONITORES2/3");
    expect(zonePill("mesa")).toHaveTextContent("MESA0/1");
    await userEvent.click(zonePill("monitor"));
    expect(zonePill("monitor")).toHaveAttribute("aria-pressed", "true");
    expect(cardIds()).toEqual(["monitor", "setup2", "monitor_ops"]);
    // Clicking again clears the zone filter
    await userEvent.click(zonePill("monitor"));
    expect(zonePill("monitor")).toHaveAttribute("aria-pressed", "false");
    expect(cardIds()).toEqual(ALL);
  });

  // C30
  it("detail per furniture", async () => {
    renderOffice();
    const desc = () => detail().querySelector(".office-detail-desc")?.textContent;
    const cost = () => detail().querySelector(".office-detail-cost")?.textContent;
    const name = () => detail().querySelector(".office-detail-name")?.textContent;
    expect(name()).toBe("MESA EM L");
    expect(cost()).toBe("60 COINS");
    expect(detail().querySelector(".office-detail-glyph img")?.getAttribute("src")).toBe(officeSrc("mesa"));
    expect(desc()).toBe("Espaço para dois monitores e o café. · MESA · conforto +8 · +3% XP");
    await userEvent.click(card("setup2"));
    expect(name()).toBe("SETUP 2 TELAS");
    expect(cost()).toBe("90 GEMS");
    expect(desc()).toBe("Build de um lado, log do outro. · MONITORES · conforto +14 · -5% tempo");
    await userEvent.click(card("cadeira_gamer"));
    expect(desc()).toBe("Plantão de madrugada sem dor nas costas. · CADEIRA · conforto +10 · +1 SP/turno");
    await userEvent.click(card("planta"));
    expect(desc()).toBe("Oxigênio e um pouco de sanidade. · PLANTAS · conforto +5");
    await userEvent.click(card("neon"));
    expect(desc()).toBe("IT WORKS ON MY MACHINE em ciano. · QUADROS · conforto +12");
  });

  // C31
  it("dedicated room spots", () => {
    renderOffice();
    expect(level()).toBe("CANTINHO");
    expect(screen.getByText("0 móveis instalados")).toBeInTheDocument();
    expect(allCells()).toHaveLength(29);
    for (const z of OFFICE.zones) {
      const grp = screen.getByRole("group", { name: z.name });
      expect(within(grp).getAllByRole("button")).toHaveLength(z.cells);
    }
    for (const c of allCells()) expect(c.querySelector(".office-cell-glyph")).toHaveTextContent(/^\+$/);
  });

  it("room spots with furniture", () => {
    renderOffice(player({ office: room({ quadro: { 1: "neon" }, mesa: { 0: "mesa" } }) }));
    expect(cell("quadro", 1).querySelector("img")?.getAttribute("src")).toBe(officeSrc("neon"));
    expect(cell("quadro", 1)).toHaveTextContent("LETREIRO NEON");
    expect(cell("mesa", 0).querySelector("img")?.getAttribute("src")).toBe(officeSrc("mesa"));
    expect(cell("mesa", 0)).toHaveTextContent("MESA EM L");
    const empty = allCells().filter((c) => c !== cell("quadro", 1) && c !== cell("mesa", 0));
    expect(empty).toHaveLength(27);
    for (const c of empty) expect(c.querySelector(".office-cell-glyph")).toHaveTextContent(/^\+$/);
    expect(screen.getByText("2 móveis instalados")).toBeInTheDocument();
  });

  // C32
  it("footer", () => {
    renderOffice();
    expect(foot()).toBe(`faltam 30 de conforto para HOME OFFICE${HINT}`);
  });

  it("footer at the top level", () => {
    // 6 janelas (90) + 3 setup2 (42) + 2 mascotes rust (20) + 1 cama (14) + 1 cadeira_gamer (10) + 1 tapete (4) = 180
    renderOffice(player({
      office: room({
        quadro: { 0: "janela", 1: "janela", 2: "janela", 3: "janela", 4: "janela", 5: "janela" },
        monitor: { 0: "setup2", 1: "setup2", 2: "setup2" },
        mascote: { 0: "rust", 1: "docker" },
        sofa: { 0: "cama" },
        cadeira: { 0: "cadeira_gamer" },
        tapete: { 0: "tapete" },
      }),
    }));
    expect(stat("CONFORTO")).toBe("180");
    expect(foot()).toBe(`escritório no nível máximo de conforto${HINT}`);
  });

  // C33
  it("level and stats", () => {
    const cases: [number, Player["office"], string][] = [
      [0, room(), "CANTINHO"],
      [29, room({ quadro: { 0: "janela" }, monitor: { 0: "setup2" } }), "CANTINHO"],
      [30, room({ quadro: { 0: "janela", 1: "janela" } }), "HOME OFFICE"],
      [69, room({ quadro: { 0: "janela", 1: "janela", 2: "janela" }, monitor: { 0: "setup2" }, cadeira: { 0: "cadeira_gamer" } }), "HOME OFFICE"],
      [70, room({ quadro: { 0: "janela", 1: "janela" }, monitor: { 0: "setup2", 1: "setup2" }, neon: {}, sofa: { 0: "sofa" } }), "ESTÚDIO"],
      [119, room({ quadro: { 0: "janela", 1: "janela", 2: "janela", 3: "janela", 4: "janela" }, monitor: { 0: "setup2", 1: "setup2" }, tech: { 0: "rack" }, estante: { 0: "cafeteira" } }), "ESTÚDIO"],
      [120, room({ quadro: { 0: "janela", 1: "janela", 2: "janela", 3: "janela", 4: "janela", 5: "janela" }, mascote: { 0: "rust", 1: "docker" }, cadeira: { 0: "cadeira_gamer" } }), "LAB DEV"],
      [179, room({ quadro: { 0: "janela", 1: "janela", 2: "janela", 3: "janela", 4: "janela", 5: "janela" }, monitor: { 0: "setup2", 1: "setup2", 2: "setup2" }, mascote: { 0: "rust", 1: "docker" }, sofa: { 0: "cama" }, tech: { 0: "rack" }, tapete: { 0: "tapete" } }), "LAB DEV"],
      [180, room({ quadro: { 0: "janela", 1: "janela", 2: "janela", 3: "janela", 4: "janela", 5: "janela" }, monitor: { 0: "setup2", 1: "setup2", 2: "setup2" }, mascote: { 0: "rust", 1: "docker" }, sofa: { 0: "cama" }, cadeira: { 0: "cadeira_gamer" }, tapete: { 0: "tapete" } }), "SEDE DEVSERVE"],
    ];
    for (const [comfort, office, name] of cases) {
      const { unmount } = render(
        <GameContext.Provider value={{ player: player({ office }), catalog: CATALOG, setPlayer: vi.fn() }}>
          <OfficePage />
        </GameContext.Provider>,
      );
      expect(stat("CONFORTO"), `comfort ${comfort}`).toBe(String(comfort));
      expect(level(), `comfort ${comfort}`).toBe(name);
      unmount();
    }

    // Deploy cap at 40%: 3 setup2 (15) + 2 rack (12) + 2 docker (8) + 6 nuvem (18) = 53 -> capped at 40
    renderOffice(player({
      office: room({
        mesa: { 0: "mesa" },
        estante: { 0: "estante" },
        mesa_item: { 0: "cafeteira" },
        cadeira: { 0: "cadeira_gamer" },
        monitor: { 0: "setup2", 1: "setup2", 2: "setup2" },
        tech: { 0: "rack", 1: "rack" },
        mascote: { 0: "docker", 1: "docker" },
        quadro: { 0: "nuvem", 1: "nuvem", 2: "nuvem", 3: "nuvem", 4: "nuvem", 5: "nuvem" },
      }),
    }));
    expect(stat("XP DE DEPLOY")).toBe("+5%");
    expect(stat("TEMPO DE DEPLOY")).toBe("-40%");
    expect(stat("SP POR TURNO")).toBe("+3");
  });

  // C34
  it("wrong zone", async () => {
    const { fn } = mockFetch({});
    renderOffice(player({ gems: 1000, coins: 1000 }));
    await userEvent.click(card("neon"));
    await userEvent.click(cell("mesa", 0));
    expect(status()).toHaveTextContent("ESSE MÓVEL VAI EM QUADROS");
    await userEvent.click(card("mesa"));
    await userEvent.click(cell("quadro", 0));
    expect(status()).toHaveTextContent("ESSE MÓVEL VAI EM MESA");
    expect(fn).not.toHaveBeenCalled();
  });

  // C35
  it("insufficient balance", async () => {
    const cases: { name: string; p: Player; pick?: string; zone: string; blocked: string | null }[] = [
      { name: "59 coins", p: player({ coins: 59, gems: 1000 }), zone: "mesa", blocked: "COINS INSUFICIENTES" },
      { name: "60 coins", p: player({ coins: 60, gems: 1000 }), zone: "mesa", blocked: null },
      { name: "39 gems", p: player({ coins: 1000, gems: 39 }), pick: "cadeira_gamer", zone: "cadeira", blocked: "GEMS INSUFICIENTES" },
      { name: "40 gems", p: player({ coins: 1000, gems: 40 }), pick: "cadeira_gamer", zone: "cadeira", blocked: null },
    ];
    for (const tc of cases) {
      const url = `POST /api/me/office/${tc.zone}/0`;
      const m = mockFetch({ [url]: json(200, { player: tc.p }) });
      const { unmount } = render(
        <GameContext.Provider value={{ player: tc.p, catalog: CATALOG, setPlayer: vi.fn() }}>
          <OfficePage />
        </GameContext.Provider>,
      );
      if (tc.pick) await userEvent.click(card(tc.pick));
      await userEvent.click(cell(tc.zone, 0));
      if (tc.blocked) {
        expect(status(), tc.name).toHaveTextContent(tc.blocked);
        expect(m.fn, tc.name).not.toHaveBeenCalled();
      } else {
        expect(m.calls(url), tc.name).toBe(1);
      }
      unmount();
      vi.unstubAllGlobals();
    }
  });

  // C36
  it("install and swap", async () => {
    const after = player({ coins: 40, office: room({ mesa: { 0: "mesa" } }) });
    const m = mockFetch({ "POST /api/me/office/mesa/0": json(200, { player: after }) });
    const { setPlayer } = renderOffice(player({ coins: 100 }));
    await userEvent.click(cell("mesa", 0));
    expect(m.calls("POST /api/me/office/mesa/0")).toBe(1);
    const init = m.fn.mock.calls[0][1] as RequestInit;
    expect(JSON.parse(String(init.body))).toEqual({ furniture: "mesa" });
    expect(setPlayer).toHaveBeenCalledWith(after);
    expect(status()).toHaveTextContent("MESA EM L INSTALADO");
    cleanup();
    vi.unstubAllGlobals();

    // Swapping puff -> sofa in sofa-0 refunds 50% of puff (20C) and installs sofa (90C)
    const swapped = player({ coins: 30, office: room({ sofa: { 0: "sofa" } }) });
    const ms = mockFetch({ "POST /api/me/office/sofa/0": json(200, { player: swapped }) });
    const setPlayer2 = vi.fn();
    renderOffice(player({ coins: 100, office: room({ sofa: { 0: "puff" } }) }), setPlayer2);
    await userEvent.click(card("sofa"));
    await userEvent.click(cell("sofa", 0));
    expect(ms.calls("POST /api/me/office/sofa/0")).toBe(1);
    expect(JSON.parse(String((ms.fn.mock.calls[0][1] as RequestInit).body))).toEqual({ furniture: "sofa" });
    expect(setPlayer2).toHaveBeenCalledWith(swapped);
    expect(status()).toHaveTextContent("SOFÁ INSTALADO · +20 COINS");
  });

  // C37
  it("remove", async () => {
    const before = player({ office: room({ quadro: { 2: "janela" }, mesa: { 0: "mesa" }, mesa_item: { 0: "cafeteira" } }) });
    const after = player();
    const m = mockFetch({
      "POST /api/me/office/mesa/0/remove": json(200, { player: after }),
      "POST /api/me/office/mesa_item/0/remove": json(200, { player: after }),
      "POST /api/me/office/quadro/2/remove": json(200, { player: after }),
    });
    const { setPlayer } = renderOffice(before);
    await userEvent.click(cell("mesa", 0));
    expect(m.calls("POST /api/me/office/mesa/0/remove")).toBe(1);
    expect((m.fn.mock.calls[0][1] as RequestInit).body).toBeUndefined();
    expect(setPlayer).toHaveBeenCalledWith(after);
    expect(status()).toHaveTextContent("GUARDADO · +30 COINS");
    await userEvent.click(cell("mesa_item", 0));
    expect(status()).toHaveTextContent("GUARDADO · +27 COINS");
    await userEvent.click(cell("quadro", 2));
    expect(status()).toHaveTextContent("GUARDADO · +30 GEMS");
    expect(m.calls("POST /api/me/office/quadro/2/remove")).toBe(1);
  });

  // C38
  it("action errors", async () => {
    const occupied = json(409, { error: { code: "cell_occupied", message: "o espaço já tem um móvel" } });
    const cases: [string, () => Response | Promise<Response>, string][] = [
      ["409", () => occupied, "o espaço já tem um móvel"],
      ["500 no body", () => new Response(null, { status: 500 }), "falha na conexão. tente de novo."],
      ["network", () => Promise.reject(new TypeError("fetch failed")), "falha na conexão. tente de novo."],
    ];
    for (const [name, respond, text] of cases) {
      mockFetch({ "POST /api/me/office/mesa/0": respond, "POST /api/me/office/estante/0/remove": respond });
      const setPlayer = vi.fn();
      const { unmount } = render(
        <GameContext.Provider value={{ player: player({ office: room({ estante: { 0: "estante" } }) }), catalog: CATALOG, setPlayer }}>
          <OfficePage />
        </GameContext.Provider>,
      );
      await userEvent.click(cell("mesa", 0));
      expect(status(), `install ${name}`).toHaveTextContent(text);
      expect(screen.getByRole("region", { name: "sala" })).toBeInTheDocument();
      await userEvent.click(screen.getByRole("button", { name: "TODOS" }));
      await userEvent.click(cell("estante", 0));
      expect(status(), `remove ${name}`).toHaveTextContent(text);
      expect(screen.getByRole("region", { name: "sala" })).toBeInTheDocument();
      expect(setPlayer).not.toHaveBeenCalled();
      unmount();
      vi.unstubAllGlobals();
    }
  });

  // C39
  it("pending disables room", async () => {
    let release!: (r: Response) => void;
    mockFetch({ "POST /api/me/office/mesa/0": () => new Promise<Response>((r) => (release = r)) });
    renderOffice(player({ coins: 100 }));
    await userEvent.click(cell("mesa", 0));
    const all = allCells();
    expect(all).toHaveLength(29);
    for (const c of all) expect(c).toBeDisabled();
    await act(async () => release(json(200, { player: player({ coins: 40, office: room({ mesa: { 0: "mesa" } }) }) })));
    for (const c of all) expect(c).toBeEnabled();
  });

  // C45
  it("unknown furniture", async () => {
    const m = mockFetch({ "POST /api/me/office/sofa/0/remove": json(200, { player: player({ office: room({ mesa: { 0: "mesa" } }) }) }) });
    renderOffice(player({ office: room({ sofa: { 0: "sofa_velho" }, mesa: { 0: "mesa" } }) }));
    expect(cell("sofa", 0).querySelector(".office-cell-glyph")).toHaveTextContent(/^\?$/);
    expect(screen.getByText("1 móveis instalados")).toBeInTheDocument();
    expect(stat("CONFORTO")).toBe("8");
    await userEvent.click(cell("sofa", 0));
    expect(m.calls("POST /api/me/office/sofa/0/remove")).toBe(1);
    expect(status()).toHaveTextContent(/^GUARDADO$/);
  });

  // game-art C29
  it("furniture art", async () => {
    renderOffice(player({ office: room({ mesa: { 0: "mesa" }, sofa: { 0: "sofa_velho" } }) }));
    for (const f of OFFICE.furniture) {
      const box = card(f.id).querySelector(".office-glyph") as HTMLElement;
      const img = box.querySelector("img")!;
      expect(img.getAttribute("src")).toBe(officeSrc(f.id));
      expect(img.getAttribute("alt")).toBe("");
      expect(Number(img.getAttribute("width"))).toBeLessThanOrEqual(OFFICE_CARD_CAST_BOX);
      expect(Number(img.getAttribute("height"))).toBeLessThanOrEqual(OFFICE_CARD_CAST_BOX);
      expect(box.textContent).not.toContain(f.glyph);
      expect(box.style.color).toBe("");

      await userEvent.click(card(f.id));
      const head = detail().querySelector(".office-detail-glyph img")!;
      expect(head.getAttribute("src")).toBe(officeSrc(f.id));
      expect(head.getAttribute("alt")).toBe("");
      expect(Number(head.getAttribute("width"))).toBeLessThanOrEqual(OFFICE_DETAIL_CAST_BOX);
    }

    const mesa = cell("mesa", 0).querySelector(".office-cell-glyph img")!;
    expect(mesa.getAttribute("src")).toBe(officeSrc("mesa"));
    expect(mesa.getAttribute("alt")).toBe("");
    expect(cell("planta", 0).querySelector("img")).toBeNull();
    expect(cell("planta", 0).querySelector(".office-cell-glyph")?.textContent).toBe("+");
    expect(cell("sofa", 0).querySelector("img")).toBeNull();
    expect(cell("sofa", 0).querySelector(".office-cell-glyph")?.textContent).toBe("?");

    fireEvent.error(card("neon").querySelector("img")!);
    expect(card("neon").querySelector(".office-glyph img")).toBeNull();
    expect(card("neon").querySelector(".office-glyph")).toHaveTextContent("~~");
  });

  // game-art C30
  it("office background", () => {
    renderOffice();
    const r = screen.getByRole("region", { name: "sala" });
    expect(r).toHaveClass("office-room");
    expect(r.style.backgroundImage.replace(/"/g, "")).toBe("url(/cast/plate-office.webp?v=2)");
  });
});

function expectIcon(img: Element | null | undefined, src: string, width = 16) {
  expect(img?.tagName).toBe("IMG");
  expect(img!.getAttribute("src")).toBe(src);
  expect(img!.getAttribute("alt")).toBe("");
  expect(img!.getAttribute("width")).toBe(String(width));
}

describe("OfficeScene assets", () => {
  // assets C22
  it("price icon", () => {
    renderOffice(player({ office: room() }));
    const coins = card("mesa").querySelector(".office-tag")!;
    expect(coins.textContent).toBe("60C");
    expectIcon(coins.firstElementChild, "/art/icon/hud-coin.png");
    expect(coins.firstChild).toBe(coins.firstElementChild);
    const gems = card("janela").querySelector(".office-tag")!;
    expect(gems.textContent).toBe("60G");
    expectIcon(gems.firstElementChild, "/art/icon/hud-gem.png");
    expect(gems.firstChild).toBe(gems.firstElementChild);
  });

  // assets C24: comfort 0 / 30 / 75 / 120 / 180 reach levels 1..5
  const windows = (n: number) => Object.fromEntries(Array.from({ length: n }, (_, i) => [i, "janela"]));
  const setups = (n: number) => Object.fromEntries(Array.from({ length: n }, (_, i) => [i, "setup2"]));
  it.each([
    [room(), "CANTINHO", "bronze"],
    [room({ quadro: windows(2) }), "HOME OFFICE", "prata"],
    [room({ quadro: windows(5) }), "ESTÚDIO", "ouro"],
    [room({ quadro: windows(6), mascote: { 0: "rust", 1: "docker" }, cadeira: { 0: "cadeira_gamer" } }), "LAB DEV", "azul"],
    [room({ quadro: windows(6), monitor: setups(3), mascote: { 0: "rust", 1: "docker" }, sofa: { 0: "cama" }, cadeira: { 0: "cadeira_gamer" }, tapete: { 0: "tapete" } }), "SEDE DEVSERVE", "roxo"],
  ])("level medal (%#)", (office, name, medal) => {
    renderOffice(player({ office }));
    const lv = document.querySelector(".office-level")!;
    expect(lv.textContent).toBe(name);
    expectIcon(lv.firstElementChild, `/art/icon/medal-${medal}.png`, 32);
    expect(lv.firstChild).toBe(lv.firstElementChild);
  });
});

describe("OfficeScene applied assets", () => {
  // assets-apply C11
  it("wood header", () => {
    renderOffice();
    expect(document.querySelector(".office-head")).toHaveClass("panel-wood");
  });
});

describe("OfficeScene keyart", () => {
  const light = (id: string) => document.querySelector(`[data-light-option="${id}"]`) as HTMLButtonElement;
  const lightIds = () => Array.from(document.querySelectorAll("[data-light-option]")).map((b) => b.getAttribute("data-light-option"));
  const template = (id: string) => document.querySelector(`[data-template="${id}"]`) as HTMLElement;
  const apply = (id: string) => within(template(id)).getByRole("button", { name: "APLICAR" });
  const sala = () => screen.getByRole("region", { name: "sala" });
  // neon 12 + cadeira_gamer 10 + mesa 8 = 30; janela 15 + setup2 14 = 29
  const comfort30 = room({ quadro: { 0: "neon" }, cadeira: { 0: "cadeira_gamer" }, mesa: { 0: "mesa" } });
  const comfort29 = room({ quadro: { 0: "janela" }, monitor: { 0: "setup2" } });

  // C16
  it("lighting panel", () => {
    const { unmount } = render(
      <GameContext.Provider value={{ player: player({ office: comfort30, officeLight: "quente" }), catalog: CATALOG, setPlayer: vi.fn() }}>
        <OfficePage />
      </GameContext.Provider>,
    );
    const panel = screen.getByRole("group", { name: "ILUMINAÇÃO" });
    expect(within(panel).getByText("ILUMINAÇÃO")).toBeInTheDocument();
    expect(lightIds()).toEqual(["natural", "quente", "noite", "neon"]);
    expect(lightIds().map((id) => light(id!).querySelector(".pixel")?.textContent)).toEqual(["NATURAL", "LUZ QUENTE", "NOITE", "NEON"]);
    expect(light("quente")).toHaveAttribute("aria-pressed", "true");
    for (const id of ["natural", "noite", "neon"]) expect(light(id)).toHaveAttribute("aria-pressed", "false");
    expect(light("natural")).toBeEnabled();
    expect(light("quente")).toBeEnabled();
    expect(light("quente")).not.toHaveTextContent("conforto");
    expect(light("noite")).toBeDisabled();
    expect(light("noite")).toHaveTextContent("conforto 70");
    expect(light("neon")).toBeDisabled();
    expect(light("neon")).toHaveTextContent("conforto 120");
    expect(sala()).toHaveAttribute("data-light", "quente");
    unmount();

    renderOffice(player({ office: comfort29 }));
    expect(light("natural")).toHaveAttribute("aria-pressed", "true");
    expect(light("quente")).toBeDisabled();
    expect(light("quente")).toHaveTextContent("conforto 30");
    expect(sala()).toHaveAttribute("data-light", "natural");
  });

  // C17
  it("change light", async () => {
    const after = player({ office: comfort30, officeLight: "quente" });
    const m = mockFetch({ "POST /api/me/office/light": json(200, { player: after }) });
    const setPlayer = vi.fn();
    const { rerender } = render(
      <GameContext.Provider value={{ player: player({ office: comfort30 }), catalog: CATALOG, setPlayer }}>
        <OfficePage />
      </GameContext.Provider>,
    );
    await userEvent.click(light("quente"));
    expect(m.calls("POST /api/me/office/light")).toBe(1);
    expect(JSON.parse(String((m.fn.mock.calls[0][1] as RequestInit).body))).toEqual({ light: "quente" });
    expect(setPlayer).toHaveBeenCalledWith(after);
    expect(status()).toHaveTextContent("LUZ LUZ QUENTE");
    rerender(
      <GameContext.Provider value={{ player: after, catalog: CATALOG, setPlayer }}>
        <OfficePage />
      </GameContext.Provider>,
    );
    expect(sala()).toHaveAttribute("data-light", "quente");
    cleanup();
    vi.unstubAllGlobals();

    for (const [name, respond, text] of [
      ["409", () => json(409, { error: { code: "light_locked", message: "falta conforto para essa luz" } }), "falta conforto para essa luz"],
      ["network", () => Promise.reject(new TypeError("fetch failed")), "falha na conexão. tente de novo."],
    ] as [string, () => Response | Promise<Response>, string][]) {
      mockFetch({ "POST /api/me/office/light": respond });
      const failed = vi.fn();
      const { unmount } = render(
        <GameContext.Provider value={{ player: player({ office: comfort30 }), catalog: CATALOG, setPlayer: failed }}>
          <OfficePage />
        </GameContext.Provider>,
      );
      await userEvent.click(light("quente"));
      expect(status(), name).toHaveTextContent(text);
      expect(failed).not.toHaveBeenCalled();
      unmount();
      vi.unstubAllGlobals();
    }
  });

  // C26
  it("templates panel", () => {
    renderOffice();
    const panel = screen.getByRole("region", { name: "templates de layout" });
    expect(within(panel).getByText("TEMPLATES DE LAYOUT")).toBeInTheDocument();
    const ids = Array.from(panel.querySelectorAll("[data-template]")).map((t) => t.getAttribute("data-template"));
    expect(ids).toEqual(["basico", "conforto", "profissional", "gamer"]);
    const want: [string, string, string, number][] = [
      ["basico", "BÁSICO", "270C", 7],
      ["conforto", "CONFORTO", "340C + 60G", 10],
      ["profissional", "PROFISSIONAL", "220C + 395G", 11],
      ["gamer", "GAMER", "405C + 210G", 11],
    ];
    for (const [id, name, price, pieces] of want) {
      const t = template(id);
      expect(t.querySelector(".office-template-preview img")?.getAttribute("src")).toBe(castById(CAST_OFFICE_TEMPLATE[id]).src);
      expect(t.querySelector(".office-template-name")?.textContent).toBe(name);
      expect(t.querySelector(".office-template-desc")?.textContent).toBe(OFFICE.templates.find((x) => x.id === id)!.description);
      expect(t.querySelector(".office-template-price")?.textContent).toBe(price);
      const icons = Array.from(t.querySelectorAll(".office-template-pieces img")).map((i) => i.getAttribute("src"));
      expect(icons).toEqual(OFFICE.templates.find((x) => x.id === id)!.pieces.map((p) => officeSrc(p.furniture)));
      expect(icons).toHaveLength(pieces);
      expect(apply(id)).toBeEnabled();
    }
  });

  // C27
  it("apply template", async () => {
    const after = player({ coins: 9729, office: room({ mesa: { 0: "mesa" } }) });
    const m = mockFetch({ "POST /api/me/office/template": json(200, { player: after }) });
    const { setPlayer } = renderOffice();
    await userEvent.click(apply("basico"));
    expect(m.calls("POST /api/me/office/template")).toBe(1);
    expect(JSON.parse(String((m.fn.mock.calls[0][1] as RequestInit).body))).toEqual({ template: "basico" });
    expect(setPlayer).toHaveBeenCalledWith(after);
    expect(status()).toHaveTextContent("LAYOUT BÁSICO APLICADO");
    cleanup();
    vi.unstubAllGlobals();

    for (const [name, respond, text] of [
      ["409", () => json(409, { error: { code: "cell_occupied", message: "o espaço já tem um móvel" } }), "o espaço já tem um móvel"],
      ["500 no body", () => new Response(null, { status: 500 }), "falha na conexão. tente de novo."],
    ] as [string, () => Response | Promise<Response>, string][]) {
      mockFetch({ "POST /api/me/office/template": respond });
      const failed = vi.fn();
      const { unmount } = render(
        <GameContext.Provider value={{ player: player(), catalog: CATALOG, setPlayer: failed }}>
          <OfficePage />
        </GameContext.Provider>,
      );
      await userEvent.click(apply("basico"));
      expect(status(), name).toHaveTextContent(text);
      expect(failed).not.toHaveBeenCalled();
      unmount();
      vi.unstubAllGlobals();
    }
  });

  // C28
  it("pending disables layout and light", async () => {
    let release!: (r: Response) => void;
    mockFetch({ "POST /api/me/office/template": () => new Promise<Response>((r) => (release = r)) });
    renderOffice(player({ office: comfort30 }));
    const buttons = () => [...["basico", "conforto", "profissional", "gamer"].map(apply), light("natural"), light("quente")];
    for (const b of buttons()) expect(b).toBeEnabled();
    await userEvent.click(apply("gamer"));
    for (const b of buttons()) expect(b).toBeDisabled();
    await act(async () => release(json(200, { player: player({ office: comfort30 }) })));
    for (const b of buttons()) expect(b).toBeEnabled();
    cleanup();
    vi.unstubAllGlobals();

    mockFetch({ "POST /api/me/office/light": () => new Promise<Response>((r) => (release = r)) });
    renderOffice(player({ office: comfort30 }));
    await userEvent.click(light("quente"));
    for (const b of buttons()) expect(b).toBeDisabled();
    await act(async () => release(json(200, { player: player({ office: comfort30 }) })));
    for (const b of buttons()) expect(b).toBeEnabled();
  });

  // C36 (web half)
  it("template bonuses in stats", () => {
    const pieces = OFFICE.templates.find((t) => t.id === "profissional")!.pieces;
    const filled: Record<string, Record<number, string>> = {};
    for (const p of pieces) {
      filled[p.zone] ??= {};
      filled[p.zone][p.position] = p.furniture;
    }
    renderOffice(player({ office: room(filled) }));
    expect(stat("TEMPO DE DEPLOY")).toBe("-16%");
  });
});
