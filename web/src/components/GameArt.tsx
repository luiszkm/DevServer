"use client";

import { useState } from "react";
import { castArtId, castFitHeight } from "@/lib/cast";
import { CastSprite } from "./CastSprite";

/**
 * A `kind` of game art (door 1): catalog kinds keyed by the catalog `id` (`enemy` by region), and the
 * asset sheet's kinds keyed by their fixed name.
 */
export type ArtKind =
  | "enemy" | "item" | "gear" | "skill" | "deploy" | "rack" | "office" | "notebook" | "nbup" | "region" | "hud" | "menu"
  | "btn" | "ic" | "medal" | "prop" | "build" | "mob" | "npc" | "extra";

const SPRITE_KINDS: ArtKind[] = ["enemy", "notebook", "prop", "build", "mob", "npc", "extra"];

// Sprites bigger than the 32x32 grid: the bosses, and the server hut (plan assumptions: native sizes).
const BIG_SPRITES: Record<string, number> = {
  "enemy-torre": 48,
  "enemy-nuvem": 64,
  "enemy-boss_vila": 48,
  "enemy-boss_floresta": 48,
  "enemy-boss_mercado": 48,
  "enemy-boss_caverna": 48,
  "enemy-boss_torre": 48,
  "enemy-boss_nuvem": 48,
  "build-server-hut": 96,
};

export function artSrc(kind: ArtKind, id: string) {
  return `/art/${SPRITE_KINDS.includes(kind) ? "sprite" : "icon"}/${kind}-${id}.png`;
}

export function nativeSize(kind: ArtKind, id: string) {
  return SPRITE_KINDS.includes(kind) ? (BIG_SPRITES[`${kind}-${id}`] ?? 32) : 16;
}

type Props = {
  kind: ArtKind;
  id: string;
  scale: number;
  alt: string;
  fallback: string;
  className?: string;
  /** Optional square bounding box override (px) when rendered as a painted cast sprite. */
  size?: number;
  /** Optional animation attribute forwarded to CastSprite (e.g. "idle"). */
  anim?: string;
};

// Rarity -> the medal before it (assets-apply assumptions); PADRÃO and anything else get none.
const RARITY_MEDAL: Record<string, string> = { COMUM: "bronze", INCOMUM: "prata", RARO: "ouro", "LENDÁRIO": "rubi" };

/** The medal for a rarity label ("RARO" or "RARO · SLOT"), or nothing. */
export function RarityArt({ rarity }: { rarity: string }) {
  const medal = RARITY_MEDAL[rarity.split(" ")[0]];
  return medal ? <GameArt kind="medal" id={medal} scale={1} alt="" fallback="" className="inline-icon" /> : null;
}

/** The HUD coin or gem at 1x, before a price's number; the number stays text. */
export function PriceArt({ currency }: { currency: "coins" | "gems" }) {
  return <GameArt kind="hud" id={currency === "gems" ? "gem" : "coin"} scale={1} alt="" fallback="" className="inline-icon" />;
}

/**
 * Single source of truth for game art: renders a high-density 2x WebP CastSprite whenever
 * `castArtId(kind, id)` is registered, otherwise falls back to legacy `/art` at a whole-number
 * scale (with catalog `glyph` fallback if the PNG fails to load).
 */
export function GameArt({ kind, id, scale, alt, fallback, className, size: boxOverride, anim }: Props) {
  const castId = castArtId(kind, id);
  const size = boxOverride ?? nativeSize(kind, id) * scale;
  const src = artSrc(kind, id);
  const [failed, setFailed] = useState<string | null>(null);
  if (castId) {
    return <CastSprite id={castId} alt={alt} height={castFitHeight(castId, size)} anim={anim} className={className} />;
  }
  if (failed === src) return fallback ? <span className="pixel">{fallback}</span> : null;
  return (
    // eslint-disable-next-line @next/next/no-img-element -- pixel art at a fixed integer scale; no optimisation wanted
    <img
      src={src}
      alt={alt}
      width={size}
      height={size}
      className={`pixelated ${className ?? ""}`}
      onError={() => setFailed(src)}
    />
  );
}
