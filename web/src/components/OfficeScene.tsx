"use client";

import { useState } from "react";
import { post } from "@/lib/api";
import { CAST_OFFICE_TEMPLATE, OFFICE_CARD_CAST_BOX, OFFICE_CELL_CAST_BOX, OFFICE_DETAIL_CAST_BOX } from "@/lib/cast";
import { CONNECTION_FAILED, canPay, insufficient, priceLong, priceShort } from "@/lib/gear";
import { furnitureBonus, officeLevel, officeStats, refundText, templatePrice } from "@/lib/office";
import type { Furniture, OfficeLight, OfficeTemplate, Player } from "@/lib/types";
import { CastSprite } from "./CastSprite";
import { GameArt, PriceArt } from "./GameArt";
import { useGame } from "./GameContext";

type Filter = "all" | string;

type SpotLayout = { x: number; y: number; h: number; w?: number; anchor: "bottom" | "center"; z: number; shadow?: boolean };

// Office level 1..5 -> the medal before its name (plan assumptions: office medal).
const MEDALS = ["bronze", "prata", "ouro", "azul", "roxo"];

// Perspective room anchor coordinates (% of the 684x338 office plate) per dedicated zone/slot.
// Floor & tabletop spots use anchor="bottom" so feet/bases rest directly on the floor, baseboard, or desk surface;
// wall-mounted spots use anchor="center" clear of the panoramic window and baseboard.
const SPOT_LAYOUT: Record<string, SpotLayout[]> = {
  tapete: [{ x: 50, y: 97.5, h: 22, w: 35, anchor: "bottom", z: 1 }],
  quadro: [
    { x: 6.2, y: 23, h: 16, anchor: "center", z: 2 },
    { x: 6.2, y: 41, h: 13.5, anchor: "center", z: 2 },
    { x: 22, y: 20, h: 14, anchor: "center", z: 2 },
    { x: 78.5, y: 20, h: 13, anchor: "center", z: 2 },
    { x: 93.8, y: 23, h: 14, anchor: "center", z: 2 },
    { x: 93.8, y: 41, h: 14.5, anchor: "center", z: 2 },
  ],
  estante: [
    { x: 15.5, y: 56.5, h: 28, anchor: "bottom", z: 3, shadow: true },
    { x: 85, y: 56.5, h: 25, anchor: "bottom", z: 3, shadow: true },
  ],
  tech: [
    { x: 75, y: 57.5, h: 26, anchor: "bottom", z: 3, shadow: true },
    { x: 68.5, y: 74, h: 21, anchor: "bottom", z: 5, shadow: true },
  ],
  planta: [
    { x: 6.5, y: 94, h: 20, anchor: "bottom", z: 8, shadow: true },
    { x: 31, y: 58.5, h: 16, anchor: "bottom", z: 3, shadow: true },
    { x: 69, y: 58.5, h: 16, anchor: "bottom", z: 3, shadow: true },
    { x: 93.5, y: 94, h: 20, anchor: "bottom", z: 8, shadow: true },
  ],
  mesa: [{ x: 50, y: 75, h: 33, w: 31, anchor: "bottom", z: 4, shadow: true }],
  monitor: [
    { x: 50, y: 49.5, h: 14.5, anchor: "bottom", z: 5 },
    { x: 42, y: 50, h: 12.5, anchor: "bottom", z: 5 },
    { x: 58, y: 50, h: 12.5, anchor: "bottom", z: 5 },
  ],
  notebook: [{ x: 38.8, y: 56, h: 10.5, anchor: "bottom", z: 6 }],
  mesa_item: [
    { x: 62, y: 55.5, h: 9.5, anchor: "bottom", z: 6 },
    { x: 56, y: 56, h: 8.5, anchor: "bottom", z: 6 },
  ],
  sofa: [{ x: 19, y: 77, h: 21, anchor: "bottom", z: 5, shadow: true }],
  decor: [
    { x: 28.5, y: 72, h: 21, anchor: "bottom", z: 5, shadow: true },
    { x: 13.5, y: 91, h: 20, anchor: "bottom", z: 7, shadow: true },
    { x: 85.5, y: 80.5, h: 15, anchor: "bottom", z: 6, shadow: true },
  ],
  cadeira: [{ x: 50, y: 86.5, h: 27, anchor: "bottom", z: 7, shadow: true }],
  mascote: [
    { x: 61, y: 90, h: 15, anchor: "bottom", z: 8, shadow: true },
    { x: 39, y: 90, h: 15, anchor: "bottom", z: 8, shadow: true },
  ],
};

function spotLayout(zone: string, position: number): SpotLayout {
  const list = SPOT_LAYOUT[zone];
  if (list && list[position]) return list[position];
  return { x: 15 + ((position * 14) % 70), y: 75, h: 16, anchor: "bottom", z: 3 };
}

export function OfficeScene() {
  const { player, catalog, setPlayer } = useGame();
  const { zones, furniture, categories, lights, templates } = catalog.office;
  const [filter, setFilter] = useState<Filter>("all");
  const [zoneFilter, setZoneFilter] = useState<string | null>(null);
  const [selId, setSelId] = useState(furniture[0]?.id ?? "");
  const [message, setMessage] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const sel = furniture.find((f) => f.id === selId);
  const byId = (id: string) => furniture.find((f) => f.id === id);
  const zoneName = (id: string) => zones.find((z) => z.id === id)?.name ?? id;
  const stats = officeStats(catalog, player);
  const { level, next } = officeLevel(catalog, stats.comfort);

  const shown = furniture.filter((f) => {
    if (zoneFilter && f.zone !== zoneFilter) return false;
    return filter === "all" || f.category === filter;
  });

  async function run(path: string, body: unknown, done: string) {
    setPending(true);
    try {
      const r = await post<{ player: Player }>(path, body);
      if (!r.ok) return setMessage(r.error?.message ?? CONNECTION_FAILED);
      setPlayer(r.data.player);
      setMessage(done);
    } catch {
      setMessage(CONNECTION_FAILED);
    } finally {
      setPending(false);
    }
  }

  function canAffordSwap(nextItem: Furniture, prevItem: Furniture | undefined): boolean {
    if (!prevItem) return canPay(player, nextItem.price);
    const refund = Math.floor(prevItem.price.amount / 2);
    const coins = player.coins + (prevItem.price.currency === "coins" ? refund : 0);
    const gems = player.gems + (prevItem.price.currency === "gems" ? refund : 0);
    return nextItem.price.currency === "gems" ? gems >= nextItem.price.amount : coins >= nextItem.price.amount;
  }

  function tap(zone: string, position: number) {
    const current = player.office[zone]?.[position];
    if (current) {
      const installed = byId(current);
      // If a different model for this same zone is selected, swap directly with 50% refund.
      if (sel && sel.zone === zone && sel.id !== current && installed) {
        if (!canAffordSwap(sel, installed)) return setMessage(insufficient(sel.price));
        return run(`/api/me/office/${zone}/${position}`, { furniture: sel.id }, `${sel.name} INSTALADO · ${refundText(installed.price)}`);
      }
      // Otherwise remove and refund half (or no refund if item left the catalog).
      const done = installed ? `GUARDADO · ${refundText(installed.price)}` : "GUARDADO";
      return run(`/api/me/office/${zone}/${position}/remove`, undefined, done);
    }
    if (!sel) return;
    if (sel.zone !== zone) return setMessage(`ESSE MÓVEL VAI EM ${zoneName(sel.zone)}`);
    if (!canPay(player, sel.price)) return setMessage(insufficient(sel.price));
    return run(`/api/me/office/${zone}/${position}`, { furniture: sel.id }, `${sel.name} INSTALADO`);
  }

  function pickZoneFilter(zoneId: string) {
    if (zoneFilter === zoneId) {
      setZoneFilter(null);
      return;
    }
    setZoneFilter(zoneId);
    setFilter("all");
    const first = furniture.find((f) => f.zone === zoneId);
    if (first) setSelId(first.id);
  }

  function pickCategoryFilter(catId: Filter) {
    setZoneFilter(null);
    setFilter(catId);
  }

  const detailText = (f: Furniture) =>
    `${f.description} · ${zoneName(f.zone)} · conforto +${f.comfort}` + (f.bonus ? ` · ${furnitureBonus(f.bonus)}` : "");

  const filters: [Filter, string][] = [["all", "TODOS"], ...categories.map((c): [Filter, string] => [c.id, c.name])];

  const setLight = (l: OfficeLight) => run("/api/me/office/light", { light: l.id }, `LUZ ${l.name}`);
  const applyTemplate = (t: OfficeTemplate) => run("/api/me/office/template", { template: t.id }, `LAYOUT ${t.name} APLICADO`);

  // Target slot for the quick action button in the detail panel: first empty slot of sel.zone, or slot 0 to swap/remove.
  const selZoneCells = sel ? (player.office[sel.zone] ?? Array.from({ length: zones.find((z) => z.id === sel.zone)?.cells ?? 1 }, () => null)) : [];
  const quickPos = sel ? (() => {
    const emptyIdx = selZoneCells.indexOf(null);
    return emptyIdx >= 0 ? emptyIdx : 0;
  })() : 0;
  const quickCurrent = sel ? selZoneCells[quickPos] : null;
  const quickActionLabel = !sel
    ? ""
    : !quickCurrent
      ? "INSTALAR"
      : quickCurrent === sel.id
        ? "GUARDAR (50%)"
        : "TROCAR (50%)";

  return (
    <section className="scene office" aria-label="OFFICE">
      <div className="office-left">
        <div className="panel panel-wood office-head">
          <span className="pixel">CATÁLOGO</span>
          <span className="term">escolha um modelo e clique no espaço destacado</span>
        </div>
        <div className="office-zone-bar" role="group" aria-label="espaços da sala">
          {zones.map((z) => {
            const cells = player.office[z.id] ?? Array.from({ length: z.cells }, () => null);
            const used = cells.filter(Boolean).length;
            const active = zoneFilter === z.id || (!zoneFilter && sel?.zone === z.id);
            return (
              <button
                key={z.id}
                type="button"
                className="office-zone-pill"
                data-zone-pill={z.id}
                aria-pressed={zoneFilter === z.id}
                data-active={active ? "true" : "false"}
                onClick={() => pickZoneFilter(z.id)}
              >
                <span className="pixel">{z.name}</span>
                <span className="term">{`${used}/${z.cells}`}</span>
              </button>
            );
          })}
        </div>
        <div className="panel office-catalog" role="region" aria-label="catálogo">
          <div className="office-cards">
            {shown.map((f) => (
              <button
                key={f.id}
                type="button"
                className="office-card"
                data-card={f.id}
                aria-label={f.name}
                aria-pressed={selId === f.id}
                onClick={() => setSelId(f.id)}
              >
                <span className="pixel office-glyph">
                  <GameArt kind="office" id={f.id} scale={2} size={OFFICE_CARD_CAST_BOX} alt="" fallback={f.glyph} className="office-art-sprite" />
                </span>
                <span className={`term office-tag ${f.price.currency}`}>
                  <PriceArt currency={f.price.currency} />
                  {priceShort(f.price).toUpperCase()}
                </span>
              </button>
            ))}
          </div>
        </div>
        <div className="office-filters">
          {filters.map(([id, label]) => (
            <button key={id} type="button" className="office-filter" aria-pressed={!zoneFilter && filter === id} onClick={() => pickCategoryFilter(id)}>
              {label}
            </button>
          ))}
        </div>
        <div className="panel office-detail" role="region" aria-label="detalhe">
          {sel && (
            <>
              <div className="office-detail-head">
                <span className="pixel office-detail-glyph">
                  <GameArt kind="office" id={sel.id} scale={2} size={OFFICE_DETAIL_CAST_BOX} alt="" fallback={sel.glyph} className="office-art-sprite" />
                </span>
                <div className="office-detail-info">
                  <span className="pixel office-detail-name">{sel.name}</span>
                  <span className="term office-detail-cost">{priceLong(sel.price)}</span>
                </div>
                <button
                  type="button"
                  className="office-detail-action"
                  disabled={pending}
                  onClick={() => tap(sel.zone, quickPos)}
                >
                  {quickActionLabel}
                </button>
              </div>
              <span className="term office-detail-desc">{detailText(sel)}</span>
            </>
          )}
        </div>
      </div>

      <div className="panel office-room-panel">
        <div className="office-room-col">
          <div className="office-room-head">
            <span className="pixel office-level">
              <GameArt kind="medal" id={MEDALS[catalog.office.levels.indexOf(level)]} scale={2} alt="" fallback="" className="inline-icon" />
              {level.name}
            </span>
            <span className="term office-count">{`${stats.count} móveis instalados`}</span>
          </div>
          <div
            className="office-room"
            role="region"
            aria-label="sala"
            data-light={player.officeLight}
            data-selected-zone={sel?.zone}
            style={{ backgroundImage: "url(/cast/plate-office.webp?v=2)" }}
          >
            {zones.map((z) => {
              const cells = player.office[z.id] ?? Array.from({ length: z.cells }, () => null);
              const isTargetZone = sel?.zone === z.id;
              return (
                <div key={z.id} className="office-zone-layer" data-zone={z.id} role="group" aria-label={z.name}>
                  {cells.map((id, i) => {
                    const f = id ? byId(id) : undefined;
                    const pos = spotLayout(z.id, i);
                    const spotLabel = z.cells > 1 ? `${z.name} ${i + 1}` : z.name;
                    return (
                      <button
                        key={i}
                        type="button"
                        className={`office-spot ${z.id}${id ? " filled" : ""}${isTargetZone ? " target" : ""}${pos.shadow ? " grounded" : ""}`}
                        data-cell={`${z.id}-${i}`}
                        data-anchor={pos.anchor}
                        data-stretched={pos.w ? "true" : undefined}
                        aria-label={`${z.name} ${i}`}
                        title={f ? `${f.name} (${spotLabel})` : spotLabel}
                        disabled={pending}
                        onClick={() => tap(z.id, i)}
                        style={{
                          left: `${pos.x}%`,
                          top: `${pos.y}%`,
                          height: `${pos.h}%`,
                          width: pos.w ? `${pos.w}%` : undefined,
                          zIndex: isTargetZone && !id ? pos.z + 10 : pos.z,
                        }}
                      >
                        <span className="pixel office-cell-glyph">
                          {f ? (
                            <GameArt kind="office" id={f.id} scale={2} size={OFFICE_CELL_CAST_BOX} alt="" fallback={f.glyph} className="office-art-sprite" />
                          ) : id ? (
                            "?"
                          ) : (
                            "+"
                          )}
                        </span>
                        <span className="term office-cell-name">{f ? f.name : spotLabel}</span>
                      </button>
                    );
                  })}
                </div>
              );
            })}
          </div>
          <div className="term office-foot">
            {`${next ? `faltam ${next.min - stats.comfort} de conforto para ${next.name}` : "escritório no nível máximo de conforto"} · clique num espaço destacado para instalar/trocar ou num móvel para guardar (50% reembolso).`}
          </div>
          <div className="office-templates" role="region" aria-label="templates de layout">
            <span className="pixel office-section-title">TEMPLATES DE LAYOUT</span>
            <div className="office-template-cards">
              {templates.map((t) => (
                <div key={t.id} className="office-template" data-template={t.id}>
                  {CAST_OFFICE_TEMPLATE[t.id] && (
                    <div className="office-template-preview">
                      <CastSprite id={CAST_OFFICE_TEMPLATE[t.id]} alt="" height={76} className="office-template-img" />
                    </div>
                  )}
                  <span className="pixel office-template-name">{t.name}</span>
                  <span className="term office-template-desc">{t.description}</span>
                  <span className="office-template-pieces">
                    {t.pieces.map((p) => (
                      <GameArt key={`${p.zone}-${p.position}`} kind="office" id={p.furniture} scale={1} alt="" fallback="" />
                    ))}
                  </span>
                  <span className="term office-template-price">{templatePrice(catalog, t)}</span>
                  <button type="button" className="office-template-apply" disabled={pending} onClick={() => applyTemplate(t)}>
                    APLICAR
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
        <div className="office-stats" role="region" aria-label="bônus do escritório">
          <Stat label="CONFORTO" value={String(stats.comfort)} tone="purple" />
          <Stat label="XP DE DEPLOY" value={`+${stats.xp}%`} tone="green" />
          <Stat label="TEMPO DE DEPLOY" value={`-${stats.deploy}%`} tone="yellow" />
          <Stat label="SP POR TURNO" value={`+${stats.spregen}`} tone="cyan" />
          <div className="office-lights" role="group" aria-label="ILUMINAÇÃO">
            <span className="pixel office-section-title">ILUMINAÇÃO</span>
            {lights.map((l) => {
              const locked = stats.comfort < l.comfort;
              return (
                <button
                  key={l.id}
                  type="button"
                  className="office-light"
                  data-light-option={l.id}
                  aria-pressed={player.officeLight === l.id}
                  disabled={pending || locked}
                  onClick={() => setLight(l)}
                >
                  <span className="pixel">{l.name}</span>
                  {locked && <span className="term office-light-lock">{`conforto ${l.comfort}`}</span>}
                </button>
              );
            })}
          </div>
          <div className="panel office-message term" role="status">
            {message}
          </div>
        </div>
      </div>
    </section>
  );
}

function Stat({ label, value, tone }: { label: string; value: string; tone: string }) {
  return (
    <div className="office-stat" data-stat={label}>
      <span className="pixel office-stat-label">{label}</span>
      <span className={`pixel office-stat-value ${tone}`}>{value}</span>
    </div>
  );
}
