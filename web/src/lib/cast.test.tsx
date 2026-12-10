// @vitest-environment node
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import manifest from "../../cast/manifest.json";
import sheets from "../../cast/sheets.json";
import {
  CAST_ENEMY,
  CAST_FX,
  CAST_GEAR,
  CAST_ITEM,
  CAST_OFFICE,
  CAST_OFFICE_TEMPLATE,
  CAST_RACK,
  CAST_SKILL,
  castBattlePose,
  castBox,
  castById,
  castFitHeight,
  castHeroId,
  castMapPose,
  castRackArtId,
  castShopArtId,
  castSkillArtId,
} from "./cast";

const ROOT = fileURLToPath(new URL("../../../", import.meta.url));

describe("cast catalog", () => {
  it("every sheet id is a 2x-capped webp on disk", () => {
    const ids = sheets.sheets.flatMap((sheet) => sheet.ids).sort();
    const items = [...manifest.items].sort((a, b) => a.id.localeCompare(b.id));
    expect(items.map((item) => item.id)).toEqual(ids);
    for (const item of items) {
      expect(item.src).toBe(`/cast/${item.id}.webp`);
      expect(existsSync(`${ROOT}web/public${item.src}`), item.src).toBe(true);
      expect(item.cellH).toBeLessThanOrEqual(item.id.startsWith("plate-") ? 960 : 384);
      if (item.frames === 1) {
        expect(item.w).toBe(item.cellW);
        expect(item.h).toBe(item.cellH);
      } else {
        expect(item.frames).toBe(4);
        expect(item.w).toBe(item.cellW * 4);
        expect(item.h).toBe(item.cellH);
      }
    }
  });

  it("battle maps only name catalog ids", () => {
    for (const id of Object.values(CAST_ENEMY)) expect([1, 4]).toContain(castById(id).frames);
    expect(Object.keys(CAST_ENEMY)).toHaveLength(15);
    for (const id of Object.values(CAST_FX)) expect(castById(id!).id).toBe(id);
    expect(castById("fx-fire").frames).toBe(4);
    expect(castById("fx-teleport").frames).toBe(4);
    expect(castById(CAST_FX.data!).frames).toBe(4);
    expect(castById(CAST_FX.vortex!).frames).toBe(4);
    expect(castById(CAST_FX.ship!).id).toBe("fx-crit");
    expect(CAST_FX.scan).toBeUndefined();
  });

  it("battle pose is attack only on a strike or a cast", () => {
    expect(castBattlePose("lunge")).toBe("attack");
    expect(castBattlePose("cast")).toBe("attack");
    expect(castBattlePose("special")).toBe("attack");
    expect(castBattlePose("hit")).toBe("idle");
    expect(castBattlePose("fall")).toBe("idle");
    expect(castBattlePose("flee")).toBe("idle");
    expect(castBattlePose(undefined)).toBe("idle");
  });

  it("map pose walks only while moving", () => {
    expect(castMapPose(true)).toBe("walk");
    expect(castMapPose(false)).toBe("idle");
  });

  it("hero sheet follows the body", () => {
    expect(castHeroId("masculino", "attack")).toBe("hero-m-attack");
    expect(castHeroId("feminino", "walk")).toBe("hero-f-walk");
    expect(castHeroId("outro", "idle")).toBe("hero-m-idle");
    expect(castById(castHeroId("feminino", "idle")).frames).toBe(1);
    expect(castById(castHeroId("masculino", "attack")).frames).toBe(4);
    expect(castById(castHeroId("feminino", "interact")).frames).toBe(4);
    expect(castById(castHeroId("masculino", "run")).frames).toBe(4);
  });

  it("shop maps only name catalog ids and fit inside square boxes", () => {
    for (const [id, castId] of Object.entries(CAST_ITEM)) {
      expect(castShopArtId("item", id)).toBe(castId);
      expect(castById(castId).frames).toBe(1);
    }
    for (const [id, castId] of Object.entries(CAST_GEAR)) {
      expect(castShopArtId("gear", id)).toBe(castId);
      expect(castById(castId).frames).toBe(1);
    }
    expect(castShopArtId("item", "unknown_loot")).toBeNull();
    expect(castShopArtId("gear", "unknown_gear")).toBeNull();
    expect(castById("npc-dev").frames).toBe(1);

    for (const castId of [...Object.values(CAST_ITEM), ...Object.values(CAST_GEAR)]) {
      const h = castFitHeight(castId, 44);
      const box = castBox(castById(castId), h);
      expect(box.height).toBeLessThanOrEqual(44);
      expect(box.width).toBeLessThanOrEqual(44);
      expect(Math.max(box.height, box.width)).toBeGreaterThanOrEqual(42);
    }
  });

  it("skill map only names catalog ids and fits inside square boxes", () => {
    for (const [id, castId] of Object.entries(CAST_SKILL)) {
      expect(castSkillArtId(id)).toBe(castId);
      const item = castById(castId);
      const h = castFitHeight(castId, 42);
      const box = castBox(item, h);
      expect(box.height).toBeLessThanOrEqual(42);
      expect(box.width).toBeLessThanOrEqual(42);
    }
    expect(castSkillArtId("unknown_skill")).toBeNull();
  });

  it("rack map only names catalog ids and fits inside square boxes", () => {
    for (const [id, castId] of Object.entries(CAST_RACK)) {
      expect(castRackArtId(id)).toBe(castId);
      const item = castById(castId);
      expect(item.frames).toBe(1);
      const h = castFitHeight(castId, 42);
      const box = castBox(item, h);
      expect(box.height).toBeLessThanOrEqual(42);
      expect(box.width).toBeLessThanOrEqual(42);
    }
    expect(castRackArtId("unknown_rack")).toBeNull();
    expect(castById("mob-robo").frames).toBe(1);
  });

  it("office maps only name catalog ids and templates exist", () => {
    for (const castId of Object.values(CAST_OFFICE)) {
      expect(castById(castId).frames).toBe(1);
    }
    for (const castId of Object.values(CAST_OFFICE_TEMPLATE)) {
      expect(castById(castId).frames).toBe(1);
    }
    expect(castById("plate-office").frames).toBe(1);
  });
});
