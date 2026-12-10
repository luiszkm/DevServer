"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { post } from "@/lib/api";
import { CAST_ENEMY, MAP_CAST_HEIGHT, castFitHeight, castHeroId, castMapPose } from "@/lib/cast";
import type { Player } from "@/lib/types";
import { CastSprite } from "./CastSprite";
import { GameArt } from "./GameArt";
import { useGame } from "./GameContext";

// Centers of the painted trail, as a share of the 16:9 scenic backdrop. Index 0 is the entrance.
const TRAIL = [
  { x: 10, y: 82 },
  { x: 24, y: 69 },
  { x: 40, y: 56 },
  { x: 56, y: 64 },
  { x: 72, y: 44 },
  { x: 86, y: 28 },
];

const REGION_PLATES = new Set(["vila", "floresta", "mercado", "caverna", "torre", "nuvem"]);

const WALK_MS = 950;

const reducedMotion = () =>
  typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

export function RegionScene({ regionId }: { regionId: string }) {
  const { player, catalog, setPlayer } = useGame();
  const router = useRouter();
  const region = catalog.regions.find((r) => r.id === regionId);
  const cleared = region ? (player.progress?.[region.id] ?? 0) : 0;
  const here = region?.id === player.region;
  const [heroAt, setHeroAt] = useState(cleared);
  const [walking, setWalking] = useState(false);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const startRef = useRef<(() => void) | null>(null);
  const walkTimer = useRef<number | null>(null);
  useEffect(() => () => {
    if (walkTimer.current !== null) window.clearTimeout(walkTimer.current);
  }, []);

  if (!region) {
    return (
      <section className="scene region" aria-label="região">
        <p className="pixel">região desconhecida</p>
        <a className="btn btn-dark" href="/mundo">
          VOLTAR AO MUNDO
        </a>
      </section>
    );
  }

  const path = region.path ?? [];
  const total = path.length;
  const pct = total > 0 ? Math.min(100, Math.round((cleared / total) * 100)) : 0;
  const hero = TRAIL[Math.min(heroAt, TRAIL.length - 1)] ?? TRAIL[0];
  const spot = cleared === 0 ? "entrada" : path[cleared - 1]?.id;
  const nextNode = path[cleared];
  const nextEnemy = nextNode ? catalog.enemies.find((e) => e.id === nextNode.enemy) : undefined;
  const bossNode = path.find((n) => n.boss);
  const bossEnemy = bossNode ? catalog.enemies.find((e) => e.id === bossNode.enemy) : undefined;
  const bgUrl = REGION_PLATES.has(region.id) ? `/cast/plate-region-${region.id}.webp` : `/art/background/region-${region.id}.png`;

  async function start(nodeId: string) {
    setPending(true);
    setMessage(null);
    try {
      const r = await post<{ player: Player }>("/api/me/battle", { node: nodeId });
      if (!r.ok) {
        setMessage(r.error?.message ?? "erro ao entrar na luta");
        return;
      }
      setPlayer(r.data.player);
      router.push("/bug-fight");
    } catch {
      setMessage("SERVIDOR FORA DO AR");
    } finally {
      setPending(false);
      setWalking(false);
    }
  }

  function enter(index: number) {
    if (!here || pending || walking) return;
    const node = path[index];
    if (!node) return;
    const go = () => {
      if (startRef.current !== go) return;
      startRef.current = null;
      if (walkTimer.current !== null) window.clearTimeout(walkTimer.current);
      walkTimer.current = null;
      void start(node.id);
    };
    startRef.current = go;
    if (reducedMotion()) {
      go();
      return;
    }
    // The walk is decoration. If the CSS transition never ends, the fight still starts.
    setWalking(true);
    requestAnimationFrame(() => setHeroAt(index + 1));
    walkTimer.current = window.setTimeout(go, WALK_MS);
  }

  const regionPose = castMapPose(walking || pending);

  // Curved SVG path segments connecting entrance -> stage 1 -> ... -> boss.
  const segments = path.map((node, index) => {
    const a = TRAIL[index] ?? TRAIL[0];
    const b = TRAIL[index + 1] ?? TRAIL[TRAIL.length - 1];
    const mx = (a.x + b.x) / 2;
    const my = (a.y + b.y) / 2 - (index % 2 === 0 ? 4 : -4);
    const state = index < cleared ? "done" : here && index === cleared ? "next" : "locked";
    return { key: node.id, d: `M ${a.x} ${a.y} Q ${mx} ${my} ${b.x} ${b.y}`, state };
  });

  return (
    <section className="scene region" aria-label={region.name}>
      <div className="panel panel-wood region-topbar">
        <div className="region-topbar-left">
          <a className="btn btn-dark region-back-link" href="/mundo">
            VOLTAR AO MUNDO
          </a>
          <span className="pixel region-topbar-title">{region.name}</span>
          <span className="pixel chip chip-green">{region.tag}</span>
        </div>
        <div className="region-topbar-progress">
          <span className="term">{`${Math.min(cleared, total)}/${total} etapas`}</span>
          <div className="bar region-prog-bar" role="progressbar" aria-label="progresso da região" aria-valuemin={0} aria-valuenow={pct} aria-valuemax={100}>
            <div style={{ width: `${pct}%` }} />
          </div>
          {bossEnemy && (
            <span className="term region-topbar-boss">{`chefe: ${bossEnemy.name}`}</span>
          )}
        </div>
      </div>

      <div
        className="region-map"
        style={{ backgroundImage: `url(${bgUrl})` }}
      >
        <svg className="region-trail-svg" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          {segments.map((seg) => (
            <path key={seg.key} d={seg.d} className={`region-trail-seg is-${seg.state}`} />
          ))}
        </svg>

        {path.map((node, index) => {
          const enemy = catalog.enemies.find((e) => e.id === node.enemy);
          const enemyCast = enemy ? CAST_ENEMY[enemy.id] : undefined;
          const beaten = index < cleared;
          const next = here && index === cleared;
          const open = next && !pending && !walking;
          const place = TRAIL[index + 1] ?? TRAIL[TRAIL.length - 1];
          const showPreview = !!enemyCast && (next || (node.boss && !beaten));
          const mark = ["region-stop", node.boss && "is-boss", beaten && "is-done", next && "is-next", !next && !beaten && "is-locked"]
            .filter(Boolean)
            .join(" ");
          return (
            <button
              key={node.id}
              type="button"
              className={mark}
              style={{ left: `${place.x}%`, top: `${place.y}%` }}
              data-node={node.id}
              aria-label={enemy?.name ?? node.enemy}
              disabled={!open}
              onClick={() => enter(index)}
            >
              {showPreview && enemyCast && (
                <span className={`region-stop-preview${node.boss ? " is-boss" : ""}`} aria-hidden="true">
                  <CastSprite id={enemyCast} alt="" height={castFitHeight(enemyCast, node.boss ? 62 : 46)} />
                </span>
              )}
              <span className="pixel region-stop-badge">
                {node.boss && <GameArt kind="ic" id="crown" scale={1} alt="" fallback="" />}
                {beaten && <GameArt kind="build" id="flag" scale={1} alt="" fallback="" />}
                {!node.boss && !beaten && index + 1}
              </span>
              <span className={`term region-stop-label${next ? " is-next" : ""}`}>
                {enemy ? enemy.name : node.enemy}
              </span>
            </button>
          );
        })}

        <div
          className={`region-hero${walking ? " walking" : ""}`}
          style={{ left: `${hero.x}%`, top: `${hero.y}%` }}
          data-at={spot}
          onTransitionEnd={(e) => {
            if (e.target !== e.currentTarget || e.propertyName !== "left") return;
            startRef.current?.();
          }}
        >
          <CastSprite id={castHeroId(player.body, regionPose)} alt="" anim={regionPose} skin={player.skin} height={MAP_CAST_HEIGHT} className={regionPose === "walk" ? "cast-walk" : undefined} />
        </div>

        <div className="region-banner">
          {here && nextEnemy && (
            <p className="pixel region-caption">{`clique em ${cleared + 1} para enfrentar ${nextEnemy.name}`}</p>
          )}
          {here && !nextNode && path.length > 0 && <p className="pixel region-caption">caminho concluído</p>}
          {!here && <p className="pixel region-note">você não está nesta região</p>}
          {message && (
            <p role="alert" className="term region-note region-error">
              {message}
            </p>
          )}
        </div>
      </div>

      <div className="region-stages" role="region" aria-label="etapas da região">
        {path.map((node, index) => {
          const enemy = catalog.enemies.find((e) => e.id === node.enemy);
          const beaten = index < cleared;
          const next = here && index === cleared;
          return (
            <div
              key={node.id}
              className={`region-stage-chip${beaten ? " done" : ""}${next ? " next" : ""}${node.boss ? " boss" : ""}`}
            >
              <span className="pixel region-stage-num">{node.boss ? "CHEFE" : `FASE ${index + 1}`}</span>
              <span className="term region-stage-enemy">{enemy?.name ?? node.enemy}</span>
              <span className="term region-stage-state">
                {beaten ? "✓ vencido" : next ? "▶ próximo" : enemy ? `Lv.${enemy.level}` : "bloqueado"}
              </span>
            </div>
          );
        })}
      </div>
    </section>
  );
}
