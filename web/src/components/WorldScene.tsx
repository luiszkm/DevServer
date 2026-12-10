"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { post } from "@/lib/api";
import { CAST_ENEMY, MAP_CAST_HEIGHT, castBox, castById, castFitHeight, castFxStyle, castHeroId, castMapPose } from "@/lib/cast";
import type { Player, Region } from "@/lib/types";
import { CastSprite } from "./CastSprite";
import { GameArt } from "./GameArt";
import { useGame } from "./GameContext";

// Map positions are presentation only; aligned with the 6 landmarks painted on plate-world.webp.
const POSITIONS: Record<string, { x: string; y: string }> = {
  vila: { x: "20%", y: "64%" },
  floresta: { x: "40%", y: "34%" },
  mercado: { x: "61%", y: "72%" },
  caverna: { x: "74%", y: "30%" },
  torre: { x: "86%", y: "58%" },
  nuvem: { x: "48%", y: "12%" },
};

const FALLBACK_POS = { x: "50%", y: "50%" };

const MAP_FX_H = 112;
const FIRE = castById("fx-fire");
const FIRE_BOX = castBox(FIRE, MAP_FX_H);
const TELEPORT = castById("fx-teleport");

// A region above the player's level shows its marker greyed out (plan assumptions: marker states).
const LOCKED = "grayscale(1) brightness(.6)";

// Boss and endgame regions wear the crown on their tag (assets-apply assumptions).
const CROWNED = ["CHEFE", "ENDGAME"];

function posOf(id: string) {
  return POSITIONS[id] ?? FALLBACK_POS;
}

function posNum(id: string) {
  const p = posOf(id);
  return { x: parseFloat(p.x), y: parseFloat(p.y) };
}

function regionProgress(player: Player, region: Region) {
  const total = region.path?.length ?? 0;
  const cleared = Math.min(player.progress?.[region.id] ?? 0, total);
  const done = total > 0 && cleared >= total;
  return { cleared, total, done };
}

export function WorldScene() {
  const { player, catalog, setPlayer } = useGame();
  const router = useRouter();
  const [pending, setPending] = useState(false);
  // The region just reached by a successful travel; `key` replays the teleport.
  const [arrived, setArrived] = useState<{ region: string; key: number } | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  // Marker the player opened on the map (info panel + walk target).
  const [focus, setFocus] = useState<string | null>(null);
  // Where the hero stands on the map (may lead player.region while walking to a preview).
  const [heroAt, setHeroAt] = useState(player.region);
  const [walking, setWalking] = useState(false);
  const [facingLeft, setFacingLeft] = useState(false);
  const current = catalog.regions.find((r) => r.id === player.region);
  const focused = focus ? catalog.regions.find((r) => r.id === focus) : null;
  const heroPos = posOf(heroAt);

  // Campaign-wide progression metrics.
  const campaign = catalog.regions.reduce(
    (acc, r) => {
      const { cleared, total, done } = regionProgress(player, r);
      acc.cleared += cleared;
      acc.total += total;
      if (done) acc.bosses += 1;
      if (!acc.nextRegion && !done && player.level >= r.minLevel) acc.nextRegion = r;
      return acc;
    },
    { cleared: 0, total: 0, bosses: 0, nextRegion: null as Region | null },
  );
  const campaignPct = campaign.total > 0 ? Math.round((campaign.cleared / campaign.total) * 100) : 0;

  useEffect(() => {
    setHeroAt(player.region);
    setWalking(false);
  }, [player.region]);

  function goTo(id: string) {
    if (pending || walking) return;
    setMessage(null);
    setFocus(id);
    if (id === heroAt) return;
    const fromX = parseFloat(posOf(heroAt).x);
    const toX = parseFloat(posOf(id).x);
    if (toX !== fromX) setFacingLeft(toX < fromX);
    setWalking(true);
    // Start the CSS transition from the current spot on the next frame. A hidden hero (the phone
    // map) never fires transitionend, which would leave ENTRAR disabled.
    requestAnimationFrame(() => {
      setHeroAt(id);
      requestAnimationFrame(() => {
        const hero = document.querySelector(".map-hero");
        const reduce = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
        // jsdom loads no stylesheet, so only a hero the page actually hides (the phone map) skips the walk.
        if (reduce || (hero && getComputedStyle(hero).display === "none")) setWalking(false);
      });
    });
  }

  async function travel(id: string) {
    setPending(true);
    setMessage(null);
    try {
      const r = await post<{ player: Player }>("/api/me/travel", { region: id });
      if (r.ok) {
        setArrived((a) => ({ region: r.data.player.region, key: (a?.key ?? 0) + 1 }));
        setPlayer(r.data.player);
        setFocus(r.data.player.region);
        router.push(`/mundo/${r.data.player.region}`);
      } else setMessage(r.error?.message ?? "erro ao viajar");
    } catch {
      setMessage("SERVIDOR FORA DO AR");
    } finally {
      setPending(false);
    }
  }

  const mapPose = castMapPose(walking || pending);

  // Build curved SVG routes connecting regions in catalog progression order.
  const routes = catalog.regions.slice(0, -1).map((from, i) => {
    const to = catalog.regions[i + 1];
    const a = posNum(from.id);
    const b = posNum(to.id);
    const mx = (a.x + b.x) / 2;
    const my = (a.y + b.y) / 2 - (i % 2 === 0 ? 5 : -5);
    const fromProg = regionProgress(player, from);
    const toOpen = player.level >= to.minLevel;
    const state = fromProg.done ? "done" : toOpen ? "open" : "locked";
    return { key: `${from.id}-${to.id}`, d: `M ${a.x} ${a.y} Q ${mx} ${my} ${b.x} ${b.y}`, state };
  });

  const focusedProg = focused ? regionProgress(player, focused) : null;
  const focusedBossNode = focused?.path?.find((n) => n.boss) ?? focused?.path?.[focused.path.length - 1];
  const focusedBoss = focusedBossNode ? catalog.enemies.find((e) => e.id === focusedBossNode.enemy) : undefined;
  const focusedBossCast = focusedBoss ? CAST_ENEMY[focusedBoss.id] : undefined;

  return (
    <section className="scene world" aria-label="MUNDO">
      <div className="panel panel-wood world-head">
        <div className="world-head-left">
          <span className="pixel world-head-title">MAPA DO MUNDO</span>
          <span className="term world-head-stat">{`${campaign.cleared}/${campaign.total} fases · ${campaign.bosses}/${catalog.regions.length} chefes`}</span>
        </div>
        <div className="world-head-progress">
          <div className="bar world-campaign-bar" role="progressbar" aria-label="progresso da campanha" aria-valuemin={0} aria-valuenow={campaignPct} aria-valuemax={100}>
            <div style={{ width: `${campaignPct}%` }} />
          </div>
          <span className="pixel world-campaign-pct">{`${campaignPct}%`}</span>
        </div>
        {campaign.nextRegion ? (
          <button
            type="button"
            className="world-objective-btn"
            disabled={pending || walking}
            onClick={() => goTo(campaign.nextRegion!.id)}
          >
            <span className="term">{`alvo: ${campaign.nextRegion.name}`}</span>
          </button>
        ) : (
          <span className="pixel world-complete-badge">CAMPANHA 100%</span>
        )}
      </div>

      <div className="world-map" style={{ backgroundImage: "url(/cast/plate-world.webp)" }}>
        <svg className="world-routes" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          {routes.map((rt) => (
            <path key={rt.key} d={rt.d} className={`world-route is-${rt.state}`} />
          ))}
        </svg>

        {catalog.regions.map((r) => {
          const pos = posOf(r.id);
          const here = r.id === player.region;
          const open = player.level >= r.minLevel;
          const selected = r.id === focus;
          const prog = regionProgress(player, r);
          return (
            <div
              key={r.id}
              className={`map-node${selected ? " selected" : ""}${prog.done ? " done" : ""}${!open ? " locked" : ""}`}
              style={{ left: pos.x, top: pos.y }}
              data-region={r.id}
              aria-current={here ? "location" : undefined}
            >
              <button
                type="button"
                className={`node-marker${here ? " here" : ""}${prog.done ? " done" : ""}`}
                style={open ? undefined : { filter: LOCKED }}
                aria-label={r.name}
                aria-pressed={selected}
                disabled={pending || walking}
                onClick={() => goTo(r.id)}
              >
                <GameArt kind="region" id={r.id} scale={2} alt="" fallback={r.tag} />
                {here && <GameArt kind="build" id="flag" scale={1} alt="" fallback="" className="node-flag" />}
              </button>
              {arrived?.region === r.id && (
                <span
                  key={arrived.key}
                  className="fx-once fx-cast-strip"
                  data-fx="teleport"
                  data-frames={TELEPORT.frames}
                  aria-hidden="true"
                  style={castFxStyle(TELEPORT, MAP_FX_H)}
                />
              )}
              <span className={`pixel node-chip${here ? " here" : ""}`}>{r.name}</span>
              {prog.total > 0 && (
                <span className={`term node-progress${prog.done ? " done" : !open ? " locked" : ""}`}>
                  {!open ? `NV ${r.minLevel}+` : prog.done ? "★ COMPLETA" : `${prog.cleared}/${prog.total}`}
                </span>
              )}
            </div>
          );
        })}

        <div
          className={`map-hero${walking ? " walking" : ""}${facingLeft ? " facing-left" : ""}`}
          style={{ left: heroPos.x, top: heroPos.y }}
          onTransitionEnd={(e) => {
            if (e.target !== e.currentTarget) return;
            if (e.propertyName === "left" || e.propertyName === "top") setWalking(false);
          }}
        >
          <CastSprite id={castHeroId(player.body, mapPose)} alt="" anim={mapPose} skin={player.skin} height={MAP_CAST_HEIGHT} className={mapPose === "walk" ? "cast-walk" : undefined} />
        </div>

        {/* the campfire centre stays on the old 64px box: 50% - 128px, 50% + 196px */}
        <span
          className="fx-fire"
          data-frames={FIRE.frames}
          aria-hidden="true"
          style={{
            ...castFxStyle(FIRE, MAP_FX_H),
            left: `calc(50% - ${128 + FIRE_BOX.width / 2}px)`,
            top: `calc(50% + ${196 - FIRE_BOX.height / 2}px)`,
          }}
        />

        <div className="term world-current">{`região atual: ${current?.name ?? player.region}`}</div>

        {focused && (
          <aside className="world-panel panel" role="dialog" aria-label={focused.name}>
            <div className="region-head">
              <span className="pixel chip chip-green">
                {CROWNED.includes(focused.tag) && (
                  <GameArt kind="ic" id="crown" scale={1} alt="" fallback="" className="inline-icon" />
                )}
                {focused.tag}
              </span>
              <span className="term">{`NÍVEL ${focused.minLevel}+`}</span>
              {focusedProg && focusedProg.total > 0 && (
                <span className={`term world-panel-prog${focusedProg.done ? " done" : ""}`}>
                  {`${focusedProg.cleared}/${focusedProg.total}`}
                </span>
              )}
            </div>
            <span className="pixel region-name">{focused.name}</span>
            <span className="term region-desc">{focused.description}</span>

            {focusedProg && focusedProg.total > 0 && (
              <div className="world-panel-pips" aria-hidden="true">
                {focused.path!.map((step, idx) => {
                  const isDone = idx < focusedProg.cleared;
                  const isNext = idx === focusedProg.cleared && player.level >= focused.minLevel;
                  return (
                    <span
                      key={step.id}
                      className={`world-panel-pip${isDone ? " done" : ""}${isNext ? " next" : ""}${step.boss ? " boss" : ""}`}
                    />
                  );
                })}
              </div>
            )}

            {focusedBoss && (
              <div className="world-panel-boss">
                {focusedBossCast && (
                  <span className="world-boss-thumb">
                    <CastSprite id={focusedBossCast} alt="" height={castFitHeight(focusedBossCast, 42)} />
                  </span>
                )}
                <div className="world-boss-copy">
                  <span className="pixel world-boss-label">{`CHEFE · ${focusedBoss.name}`}</span>
                  <span className="term world-boss-meta">
                    {`Lv.${focusedBoss.level} · ${focusedProg?.done ? "derrotado" : `fraqueza: ${focusedBoss.weakness}`}`}
                  </span>
                </div>
              </div>
            )}

            {message && focus === focused.id && (
              <p role="alert" className="term field-error">
                {message}
              </p>
            )}
            <div className="world-panel-actions">
              <button
                type="button"
                className={`btn ${player.level >= focused.minLevel || focused.id === player.region ? "btn-green" : "btn-locked"}`}
                disabled={(player.level < focused.minLevel && focused.id !== player.region) || pending || walking}
                onClick={() => (focused.id === player.region ? router.push(`/mundo/${focused.id}`) : travel(focused.id))}
              >
                <GameArt
                  kind={player.level >= focused.minLevel || focused.id === player.region ? "btn" : "ic"}
                  id={player.level >= focused.minLevel || focused.id === player.region ? "start" : "lock"}
                  scale={1}
                  alt=""
                  fallback=""
                  className="inline-icon"
                />
                {focused.id === player.region ? "EXPLORAR" : player.level >= focused.minLevel ? "ENTRAR" : `REQUER NÍVEL ${focused.minLevel}`}
              </button>
              <button type="button" className="btn btn-dark" disabled={pending || walking} onClick={() => setFocus(null)}>
                FECHAR
              </button>
            </div>
          </aside>
        )}
      </div>

      <div className="world-rail" role="region" aria-label="jornada das regiões">
        {catalog.regions.map((r, idx) => {
          const here = r.id === player.region;
          const open = player.level >= r.minLevel;
          const selected = r.id === focus;
          const prog = regionProgress(player, r);
          const pct = prog.total > 0 ? (prog.cleared / prog.total) * 100 : 0;
          return (
            <button
              key={r.id}
              type="button"
              className={`world-rail-card${here ? " here" : ""}${selected ? " selected" : ""}${prog.done ? " done" : ""}${!open ? " locked" : ""}`}
              data-rail-region={r.id}
              aria-label={`Ver região ${idx + 1}: ${r.name}`}
              disabled={pending || walking}
              onClick={() => goTo(r.id)}
            >
              <div className="world-rail-top">
                <span className="pixel world-rail-num">{`${idx + 1}`}</span>
                <span className="pixel world-rail-name">{r.name}</span>
              </div>
              <div className="world-rail-bar">
                <div style={{ width: `${pct}%` }} />
              </div>
              <span className="term world-rail-meta">
                {!open ? `Nv.${r.minLevel}+` : prog.done ? "Concluída" : here ? `${prog.cleared}/${prog.total} · aqui` : `${prog.cleared}/${prog.total} fases`}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
