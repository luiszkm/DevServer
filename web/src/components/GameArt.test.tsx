import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { GameArt, type ArtKind } from "./GameArt";

describe("GameArt", () => {
  // C1: legacy /art kinds keep door 1 address, native size x scale, and pixelated class
  it.each<[ArtKind, string, number, string, number]>([
    ["item", "null_shard", 2, "/art/icon/item-null_shard.png", 32],
    ["deploy", "unknown_pipeline", 2, "/art/icon/deploy-unknown_pipeline.png", 32],
    ["office", "neon", 2, "/art/icon/office-neon.png", 32],
    ["region", "vila", 2, "/art/icon/region-vila.png", 32],
    ["hud", "coin", 2, "/art/icon/hud-coin.png", 32],
    ["enemy", "unknown_mob", 4, "/art/sprite/enemy-unknown_mob.png", 128],
  ])("legacy address and size (%s %s x%i)", (kind, id, scale, src, size) => {
    render(<GameArt kind={kind} id={id} scale={scale} alt="retrato" fallback="?" />);
    const img = screen.getByRole("img");
    expect(img.getAttribute("src")).toBe(src);
    expect(img.getAttribute("width")).toBe(String(size));
    expect(img.getAttribute("height")).toBe(String(size));
    expect(img.getAttribute("alt")).toBe("retrato");
    expect(img.className.split(/\s+/)).toContain("pixelated");
  });

  // Cast-backed kinds automatically resolve to high-density 2x WebP sprites fitted inside nativeSize * scale
  it.each<[ArtKind, string, number, string, number]>([
    ["item", "hp_potion", 2, "/cast/item-hp_potion.webp", 32],
    ["gear", "macbook", 4, "/cast/gear-macbook.webp", 64],
    ["skill", "be1", 2, "/cast/fx-slash.webp", 32],
    ["rack", "gpu", 3, "/cast/rack-gpu.webp", 48],
    ["office", "mesa", 2, "/cast/office-mesa.webp", 32],
    ["deploy", "backend", 2, "/cast/deploy-backend.webp", 32],
    ["notebook", "raro", 2, "/cast/notebook-raro.webp", 64],
    ["nbup", "cpu_turbo", 2, "/cast/nbup-cpu_turbo.webp", 32],
    ["mob", "robo", 2, "/cast/mob-robo.webp", 64],
    ["npc", "dev", 2, "/cast/npc-dev.webp", 64],
  ])("cast address and fitted box (%s %s x%i)", (kind, id, scale, src, box) => {
    render(<GameArt kind={kind} id={id} scale={scale} alt="retrato" fallback="?" />);
    const img = screen.getByRole("img");
    expect(img.getAttribute("src")).toBe(src);
    expect(Number(img.getAttribute("width"))).toBeLessThanOrEqual(box);
    expect(Number(img.getAttribute("height"))).toBeLessThanOrEqual(box);
    expect(img.getAttribute("alt")).toBe("retrato");
    expect(img).toHaveClass("cast-sprite");
  });

  it("cast animated strip resolves through GameArt (enemy vila)", () => {
    render(<GameArt kind="enemy" id="vila" scale={4} alt="slime" fallback="?" />);
    const el = screen.getByRole("img", { name: "slime" }) as HTMLElement;
    expect(el).toHaveClass("cast-strip");
    expect(el.style.backgroundImage.replace(/"/g, "")).toBe("url(/cast/enemy-slime-dark.webp)");
  });

  it("address and size (empty alt stays empty)", () => {
    const { container } = render(<GameArt kind="item" id="hp_potion" scale={2} alt="" fallback="HP+" />);
    const img = container.querySelector("img")!;
    expect(img.getAttribute("alt")).toBe("");
  });

  // game-menu C3: the scene menu kind (door 2)
  it("menu address", () => {
    render(<GameArt kind="menu" id="loja" scale={2} alt="" fallback="" />);
    const img = document.querySelector("img")!;
    expect(img.getAttribute("src")).toBe("/art/icon/menu-loja.png");
    expect(img.getAttribute("width")).toBe("32");
    expect(img.getAttribute("height")).toBe("32");
    expect(img.className.split(/\s+/)).toContain("pixelated");
  });

  // assets C8: the kinds added by the asset sheet (door 1); icons are 16, sprites 32, the server hut 96
  it.each<[ArtKind, string, string, number]>([
    ["btn", "exit", "/art/icon/btn-exit.png", 16],
    ["ic", "lock", "/art/icon/ic-lock.png", 16],
    ["medal", "ouro", "/art/icon/medal-ouro.png", 16],
    ["prop", "rack", "/art/sprite/prop-rack.png", 32],
    ["build", "flag", "/art/sprite/build-flag.png", 32],
    ["build", "server-hut", "/art/sprite/build-server-hut.png", 96],
    ["extra", "bau", "/art/sprite/extra-bau.png", 32],
  ])("new kinds (%s %s)", (kind, id, src, size) => {
    render(<GameArt kind={kind} id={id} scale={1} alt="" fallback="" />);
    const img = document.querySelector("img")!;
    expect(img.getAttribute("src")).toBe(src);
    expect(img.getAttribute("width")).toBe(String(size));
    expect(img.getAttribute("height")).toBe(String(size));
  });

  // C2: legacy fallback replaces the image after an error
  it("fallback replaces the image after an error", () => {
    const { container } = render(<GameArt kind="item" id="null_shard" scale={2} alt="" fallback="0x0" />);
    const img = container.querySelector("img")!;
    expect(screen.queryByText("0x0")).not.toBeInTheDocument();
    fireEvent.error(img);
    expect(container.querySelector("img")).toBeNull();
    expect(screen.getByText("0x0")).toBeInTheDocument();
  });

  it("fallback resets when the id changes", () => {
    const { container, rerender } = render(<GameArt kind="item" id="null_shard" scale={2} alt="" fallback="0x0" />);
    fireEvent.error(container.querySelector("img")!);
    rerender(<GameArt kind="item" id="log_essence" scale={2} alt="" fallback="</>" />);
    expect(container.querySelector("img")?.getAttribute("src")).toBe("/art/icon/item-log_essence.png");
  });
});
