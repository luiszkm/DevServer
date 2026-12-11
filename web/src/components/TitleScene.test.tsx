import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { CATALOG, player } from "@/test/helpers";
import { GameContext } from "./GameContext";
import { TitleScene } from "./TitleScene";

describe("TitleScene", () => {
  // C29
  it.each([
    ["MUNDO", "/mundo"],
    ["DEPLOY", "/deploy"],
    ["SKILLS", "/skills"],
    ["BUG", "/bug-fight"],
    ["SERVER", "/server"],
    ["SALA DE SERVIDORES", "/server"],
    ["OFFICE", "/office"],
    ["NOTEBOOK", "/notebook"],
    ["LOJA", "/loja"],
    ["AVATAR", "/avatar"],
  ])("hub signs link to scenes (%s)", (name, href) => {
    render(<TitleScene />);
    expect(screen.getByRole("link", { name })).toHaveAttribute("href", href);
  });

  it("renders brand logo and navigation hint", () => {
    render(<TitleScene />);
    expect(screen.getByAltText(/DEVSERVER/i)).toHaveAttribute("src", "/cast/logo-devserver.webp");
    expect(screen.getByText("CLIQUE NAS PLACAS PARA NAVEGAR")).toBeInTheDocument();
  });

  it("shows live player status, campaign progress, and base summary when signed in", () => {
    const p = player({
      devName: "LUIS",
      class: "fullstack",
      level: 7,
      region: "vila",
      skillPoints: 2,
      rack: ["gpu", "ram", null, null, null, null],
      notebook: { level: 4, rarity: "raro", upgrades: {} },
      progress: { vila: 3 },
    });

    render(
      <GameContext.Provider value={{ player: p, catalog: CATALOG, setPlayer: vi.fn() }}>
        <TitleScene />
      </GameContext.Provider>,
    );

    expect(screen.getAllByText("LUIS").length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/FULLSTACK · NV\.7/)).toBeInTheDocument();
    expect(screen.getByText(/3\/\d+ FASES/)).toBeInTheDocument();
    expect(screen.getByText("2 pts disponíveis")).toBeInTheDocument();
    expect(screen.getByText("2/6 slots ativos")).toBeInTheDocument();
    expect(screen.getByText("NV.4 · RARO")).toBeInTheDocument();
  });
});
