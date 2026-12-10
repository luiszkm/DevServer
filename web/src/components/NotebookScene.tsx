"use client";

import { useRef, useState } from "react";
import { post } from "@/lib/api";
import { NOTEBOOK_STAGE_CAST_BOX, NOTEBOOK_UPGRADE_CAST_BOX } from "@/lib/cast";
import { CONNECTION_FAILED } from "@/lib/gear";
import { effectText, notebookBonus, rarityOf } from "@/lib/notebook";
import type { Player } from "@/lib/types";
import { GameArt, PriceArt } from "./GameArt";
import { useGame } from "./GameContext";

const STATS = [
  ["dmg", "PODER", "yellow"],
  ["hp", "VIDA", "green"],
  ["sp", "SP", "cyan"],
  ["spregen", "REGEN SP", "purple"],
] as const;

export function NotebookScene() {
  const { player, catalog, setPlayer } = useGame();
  const [message, setMessage] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [pulseKey, setPulseKey] = useState(0);
  const busy = useRef(false);
  const nb = catalog.notebook;
  const rarity = rarityOf(catalog, player);
  const level = player.notebook.level;
  const max = nb.levels.length;
  const clampedLevel = Math.min(level, max);
  const atMax = level >= max;
  const currentStep = nb.levels[Math.max(0, clampedLevel - 1)];
  const next = atMax ? null : nb.levels[level];
  const cost = next?.cost ?? 0;
  const nextDmgDelta = next && currentStep ? next.dmg - currentStep.dmg : 0;
  const nextHpDelta = next && currentStep ? next.hp - currentStep.hp : 0;
  const nextRarity = !atMax ? nb.rarities.find((r) => r.from === level + 1) : undefined;

  const totalUpgradeLevels = nb.upgrades.reduce((acc, u) => acc + Math.min(player.notebook.upgrades[u.id] ?? 0, u.levels.length), 0);
  const maxUpgradeLevels = nb.upgrades.reduce((acc, u) => acc + u.levels.length, 0);

  async function run(path: string) {
    if (busy.current) return;
    busy.current = true;
    setPending(true);
    try {
      const r = await post<{ player: Player }>(path);
      if (!r.ok) return setMessage(r.error?.message ?? CONNECTION_FAILED);
      setPlayer(r.data.player);
      setMessage(null);
      setPulseKey((k) => k + 1);
    } catch {
      setMessage(CONNECTION_FAILED);
    } finally {
      busy.current = false;
      setPending(false);
    }
  }

  return (
    <section className="scene notebook" aria-label="NOTEBOOK" data-rarity={rarity.id}>
      <div className="panel panel-wood notebook-head">
        <div className="notebook-head-left">
          <span className="pixel notebook-head-title">ARMA / NOTEBOOK DO DEV</span>
          <span className={`pixel notebook-rarity-pill ${rarity.id}`}>{rarity.name}</span>
        </div>
        <span className="term notebook-head-sub">seu código também é uma arma · evolua e instale módulos</span>
      </div>

      {message && <p className="panel notebook-msg term" role="status">{message}</p>}

      <div className="notebook-layout">
        <div className="panel notebook-panel" data-rarity={rarity.id}>
          <div className="notebook-stage" data-rarity={rarity.id}>
            <div className="notebook-stage-grid" aria-hidden="true" />
            <div className="notebook-stage-glow" aria-hidden="true" />
            <div key={pulseKey} className={`notebook-hero-wrap${pulseKey > 0 ? " upgraded" : ""}`}>
              <GameArt
                kind="notebook"
                id={rarity.id}
                scale={2}
                size={NOTEBOOK_STAGE_CAST_BOX}
                alt=""
                fallback="[NB]"
                className="notebook-hero-sprite"
              />
            </div>
            <div className="notebook-stage-tags">
              <span className="pixel notebook-stage-tag">ARMA PRINCIPAL</span>
              <span className={`pixel notebook-rarity-pill ${rarity.id}`}>{`NV ${clampedLevel}/${max}`}</span>
            </div>
          </div>

          <div className="notebook-meta">
            <div className="notebook-title-row">
              <p className={`pixel notebook-title ${rarity.id}`}>{`NOTEBOOK ${rarity.name}`}</p>
              <p className="term notebook-level">{`NÍVEL ${clampedLevel}/${max}`}</p>
            </div>
            <div className={`bar notebook-bar ${rarity.id}`} role="progressbar" aria-valuemin={1} aria-valuenow={clampedLevel} aria-valuemax={max}>
              <div style={{ width: `${(clampedLevel / max) * 100}%` }} />
            </div>
            {next && (
              <p className="term notebook-next-preview">
                {`próximo nível: +${nextDmgDelta}% DANO · +${nextHpDelta} HP`}
                {nextRarity ? ` · evolui para ${nextRarity.name}!` : ""}
              </p>
            )}
          </div>

          <div className="notebook-tiers" role="group" aria-label="evolução de raridade">
            {nb.rarities.map((r) => {
              const reached = clampedLevel >= r.from;
              const current = r.id === rarity.id;
              return (
                <div
                  key={r.id}
                  className={`notebook-tier ${r.id}${reached ? " reached" : ""}${current ? " current" : ""}`}
                >
                  <span className="pixel notebook-tier-name">{r.name}</span>
                  <span className="term notebook-tier-lv">{`NV ${r.from}+`}</span>
                </div>
              );
            })}
          </div>

          <ul className="notebook-stats">
            {STATS.map(([type, label, tone]) => (
              <li key={type} className={`term notebook-stat ${tone}`}>
                {`${label} +${notebookBonus(catalog, player, type)}${type === "dmg" ? "%" : ""}`}
              </li>
            ))}
          </ul>

          <div className="notebook-enhance-foot">
            {atMax ? (
              <p className="pixel notebook-max-badge">NÍVEL MÁXIMO</p>
            ) : (
              <button
                type="button"
                className="btn btn-green notebook-enhance-btn"
                disabled={pending || player.coins < cost}
                onClick={() => run("/api/me/notebook/enhance")}
              >
                {player.coins < cost ? (
                  "COINS INSUFICIENTES"
                ) : (
                  <>
                    <PriceArt currency="coins" />
                    {`APRIMORAR · ${cost}c`}
                  </>
                )}
              </button>
            )}
          </div>
        </div>

        <div className="panel notebook-upgrades-panel">
          <div className="notebook-upgrades-head">
            <span className="pixel notebook-upgrades-title">UPGRADES DE HARDWARE</span>
            <span className="term notebook-upgrades-count">{`${totalUpgradeLevels}/${maxUpgradeLevels} níveis`}</span>
          </div>
          <ul className="notebook-upgrades">
            {nb.upgrades.map((u) => {
              const k = player.notebook.upgrades[u.id] ?? 0;
              const capped = Math.min(k, u.levels.length);
              const step = capped < u.levels.length ? u.levels[capped] : null;
              const locked = !!step && level < step.minLevel;
              const broke = !!step && !locked && player.coins < step.cost;
              const maxed = !step;
              return (
                <li
                  key={u.id}
                  className={`panel notebook-card${maxed ? " maxed" : ""}${locked ? " locked" : ""}`}
                  data-upgrade={u.id}
                >
                  <div className={`notebook-card-icon ${u.bonus}`}>
                    <GameArt
                      kind="nbup"
                      id={u.id}
                      scale={2}
                      size={NOTEBOOK_UPGRADE_CAST_BOX}
                      alt=""
                      fallback=""
                      className="notebook-up-sprite"
                    />
                  </div>
                  <div className="notebook-card-body">
                    <div className="notebook-card-top">
                      <p className="pixel notebook-card-name">{u.name}</p>
                      <p className="term notebook-card-lvl">{`NV ${capped}/${u.levels.length}`}</p>
                    </div>
                    <p className="term notebook-card-desc">{u.description}</p>
                    <div className="notebook-card-bottom">
                      <span className="notebook-pips" aria-hidden="true">
                        {u.levels.map((_, idx) => (
                          <span key={idx} className={`notebook-pip ${u.bonus}${idx < capped ? " filled" : ""}`} />
                        ))}
                      </span>
                      <p className={`term notebook-card-effect ${u.bonus}`}>{effectText(u, k)}</p>
                    </div>
                  </div>
                  <div className="notebook-card-action">
                    {step ? (
                      <button
                        type="button"
                        className={`btn notebook-up-btn${locked ? " btn-locked" : " btn-green"}`}
                        disabled={pending || locked || broke}
                        onClick={() => run(`/api/me/notebook/upgrades/${u.id}`)}
                      >
                        {locked ? (
                          `REQUER NOTEBOOK NV ${step.minLevel}`
                        ) : broke ? (
                          "COINS INSUFICIENTES"
                        ) : (
                          <>
                            <PriceArt currency="coins" />
                            {`UPGRADE · ${step.cost}c`}
                          </>
                        )}
                      </button>
                    ) : (
                      <p className="pixel notebook-card-max">NV MÁX.</p>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </section>
  );
}
