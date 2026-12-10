import type { BattleEvent } from "./types";

export type HeroAnim = "lunge" | "hit" | "cast" | "fall" | "flee" | "special";
export type EnemyAnim = "lunge" | "cast" | "hit" | "defeat";
/** A battle FX id: resolved via CAST_FX when present, or `/art/fx/<id>.png`. */
export type FxId = "slash" | "impact" | "code" | "data" | "bolt" | "scan" | "heal" | "shield" | "ship" | "glitch" | "earth" | "ice" | "arc" | "vortex";
export type Tone = "damage" | "crit" | "heal" | "sp" | "info" | "reward";
export type Side = "hero" | "enemy";

/**
 * How one turn event plays on the stage. `heroHp`/`enemyHp` are the HP change shown while the
 * turn plays; the server's state replaces them once the last beat ends.
 */
export type Beat = {
  hero?: HeroAnim;
  enemy?: EnemyAnim;
  fx?: { id: FxId; on: Side };
  float?: { text: string; tone: Tone; on: Side; item?: string };
  shake?: boolean;
  /** A limit command's hit: the long 128px strip, gold stage flash, and cut-in banner. */
  limit?: boolean;
  limitLabel?: string;
  heroHp?: number;
  enemyHp?: number;
  ms: number;
};

// Damage commands grouped by skill identity; anything else lands a plain slash.
const COMMAND_FX: Record<string, FxId> = {
  fix: "slash",
  fe6: "arc",
  be1: "data",
  be2: "data",
  be3: "data",
  be5: "glitch",
  be6: "bolt",
  be8: "vortex",
  do8: "earth",
  fs2: "data",
  fs5: "code",
  fs7: "vortex",
};

export function fxOf(command?: string): FxId {
  return (command && COMMAND_FX[command]) || "slash";
}

// Signature counter-attack VFX per enemy/boss; anything unmapped lands an impact.
const ENEMY_COUNTER_FX: Record<string, FxId> = {
  vila: "glitch",
  slime: "impact",
  slime_verde: "ice",
  floresta: "arc",
  mercado: "glitch",
  caverna: "slash",
  monstro: "earth",
  torre: "bolt",
  nuvem: "vortex",
  boss_vila: "code",
  boss_floresta: "data",
  boss_mercado: "bolt",
  boss_caverna: "glitch",
  boss_torre: "vortex",
  boss_nuvem: "code",
};

export function enemyCounterFx(enemyId?: string): FxId {
  return (enemyId && ENEMY_COUNTER_FX[enemyId]) || "impact";
}

const HIT_MS = 600;
const BOSS_HIT_MS = 680;
const BEAT_MS = 450;
const LIMIT_MS = 1200;

/**
 * `limitLabel` is the label of the command when it is a limit command (a class special): its
 * damage plays the `ship` strip for 1.2s with the label in the float.
 */
export function beatOf(e: BattleEvent, limitLabel?: string, enemy?: { id: string; boss?: boolean }): Beat {
  const n = e.amount ?? 0;
  switch (e.type) {
    case "damage":
      if (limitLabel) {
        return {
          hero: "special",
          enemy: "hit",
          fx: { id: "ship", on: "enemy" },
          float: { text: `-${n} ${limitLabel}!`, tone: "crit", on: "enemy" },
          shake: true,
          limit: true,
          limitLabel,
          enemyHp: -n,
          ms: LIMIT_MS,
        };
      }
      return {
        hero: "lunge",
        enemy: "hit",
        fx: { id: fxOf(e.command), on: "enemy" },
        float: e.weakness ? { text: `-${n} CRÍTICO!`, tone: "crit", on: "enemy" } : { text: `-${n}`, tone: "damage", on: "enemy" },
        shake: e.weakness,
        enemyHp: -n,
        ms: HIT_MS,
      };
    case "heal":
      return { hero: "cast", fx: { id: "heal", on: "hero" }, float: { text: `+${n} HP`, tone: "heal", on: "hero" }, heroHp: n, ms: BEAT_MS };
    case "weakness":
      return { hero: "cast", fx: { id: "scan", on: "enemy" }, float: { text: "FRAQUEZA!", tone: "info", on: "enemy" }, ms: BEAT_MS };
    case "shield":
      return { hero: "cast", fx: { id: "shield", on: "hero" }, ms: BEAT_MS };
    case "sp":
      return { hero: "cast", float: { text: `+${n} SP`, tone: "sp", on: "hero" }, ms: BEAT_MS };
    case "item":
      return {
        hero: "cast",
        fx: { id: "heal", on: "hero" },
        float: { text: `+${n} ${e.stat!.toUpperCase()}`, tone: e.stat === "hp" ? "heal" : "sp", on: "hero" },
        heroHp: e.stat === "hp" ? n : undefined,
        ms: BEAT_MS,
      };
    case "counter": {
      const boss = !!enemy?.boss;
      return {
        hero: "hit",
        enemy: boss ? "cast" : "lunge",
        fx: { id: e.blocked ? "shield" : enemyCounterFx(enemy?.id), on: "hero" },
        float: { text: `-${n}`, tone: "damage", on: "hero" },
        ...(boss && !e.blocked ? { shake: true } : {}),
        heroHp: -n,
        ms: boss ? BOSS_HIT_MS : HIT_MS,
      };
    }
    case "victory":
      return { enemy: "defeat", ms: 700 };
    case "reward":
      return { float: { text: `+${e.xp} XP`, tone: "reward", on: "hero" }, ms: BEAT_MS };
    case "drop":
      return { float: { text: "+1", tone: "reward", on: "enemy", item: e.item }, ms: BEAT_MS };
    case "defeat":
      return { hero: "fall", ms: 700 };
    case "fled":
      return { hero: "flee", ms: BEAT_MS };
  }
}
