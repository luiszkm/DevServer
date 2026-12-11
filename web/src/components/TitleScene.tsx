"use client";

import Link from "next/link";
import { useContext } from "react";
import { castHeroId } from "@/lib/cast";
import { CastSprite } from "./CastSprite";
import { GameArt } from "./GameArt";
import { GameContext } from "./GameContext";

export function TitleScene() {
  const game = useContext(GameContext);
  const player = game?.player ?? null;
  const catalog = game?.catalog ?? null;

  const currentRegion = catalog?.regions.find((r) => r.id === player?.region) ?? catalog?.regions[0] ?? null;
  const totalNodes = catalog ? catalog.regions.reduce((sum, r) => sum + r.path.length, 0) : 0;
  const clearedNodes =
    catalog && player
      ? catalog.regions.reduce((sum, r) => sum + Math.min(player.progress[r.id] ?? 0, r.path.length), 0)
      : 0;
  const installedRack = player ? player.rack.filter(Boolean).length : 0;
  const rackSlots = player ? player.rack.length : 6;
  const notebookRarity = player?.notebook.rarity ?? "basico";
  const notebookLevel = player?.notebook.level ?? 1;

  return (
    <section className="scene title-scene" aria-label="TÍTULO">
      <div className="title-backdrop" aria-hidden="true" />
      <div className="title-scrim" aria-hidden="true" />

      <div className="title-layout">
        {/* Top Hero Emblem + Player Status Ribbon */}
        <header className="title-hero">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/cast/logo-devserver.webp"
            alt="DEVSERVER — CODE · DEPLOY · PLAY"
            className="title-logo pixelated"
          />

          {player && (
            <div className="title-ribbon">
              <span className="pixel title-ribbon-name">{player.devName}</span>
              <span className="title-ribbon-sep" aria-hidden="true">·</span>
              <span className="title-ribbon-meta">
                {player.class.toUpperCase()} · NV.{player.level}
              </span>
              {currentRegion && (
                <>
                  <span className="title-ribbon-sep" aria-hidden="true">·</span>
                  <span className="title-ribbon-region">{currentRegion.name}</span>
                </>
              )}
              {totalNodes > 0 && (
                <span className="pixel title-ribbon-prog">
                  {clearedNodes}/{totalNodes} FASES
                </span>
              )}
            </div>
          )}
        </header>

        {/* Main 3-Column Living RPG Hub */}
        <div className="title-hub">
          {/* Left Column: Primary Adventure Signpost */}
          <nav className="title-col" aria-label="Aventura">
            <div className="pixel title-col-head">AVENTURA</div>

            <Link href="/mundo" aria-label="MUNDO" className="title-sign title-sign-primary">
              <span className="title-sign-icon">
                <GameArt
                  kind="region"
                  id={player?.region ?? "vila"}
                  scale={2}
                  size={44}
                  alt=""
                  fallback="M"
                />
              </span>
              <span className="title-sign-body">
                <span className="pixel title-sign-title">MUNDO</span>
                <span className="title-sign-sub">
                  {currentRegion ? currentRegion.name : "Explorar regiões"}
                </span>
              </span>
              <span className="pixel title-sign-arrow" aria-hidden="true">▶</span>
            </Link>

            <Link href="/deploy" aria-label="DEPLOY" className="title-sign">
              <span className="title-sign-icon">
                <GameArt kind="deploy" id="backend" scale={2} size={40} alt="" fallback="D" />
              </span>
              <span className="title-sign-body">
                <span className="pixel title-sign-title">DEPLOY</span>
                <span className="title-sign-sub">Pipelines CI/CD</span>
              </span>
              <span className="pixel title-sign-arrow" aria-hidden="true">▶</span>
            </Link>

            <Link href="/skills" aria-label="SKILLS" className="title-sign">
              <span className="title-sign-icon">
                <GameArt kind="skill" id="be_api" scale={2} size={40} alt="" fallback="S" />
              </span>
              <span className="title-sign-body">
                <span className="pixel title-sign-title">SKILLS</span>
                <span className="title-sign-sub">
                  {player && player.skillPoints > 0
                    ? `${player.skillPoints} pts disponíveis`
                    : "Árvore de poder"}
                </span>
              </span>
              <span className="pixel title-sign-arrow" aria-hidden="true">▶</span>
            </Link>

            <Link href="/server" aria-label="SERVER" className="title-sign">
              <span className="title-sign-icon">
                <GameArt kind="rack" id="gpu" scale={2} size={40} alt="" fallback="R" />
              </span>
              <span className="title-sign-body">
                <span className="pixel title-sign-title">SERVER</span>
                <span className="title-sign-sub">Rack & hardware</span>
              </span>
              <span className="pixel title-sign-arrow" aria-hidden="true">▶</span>
            </Link>
          </nav>

          {/* Center Stage: Live Hero + Bug Encounter */}
          <div className="title-stage">
            <div className="title-stage-glow" aria-hidden="true" />
            <div className="title-stage-cast">
              <Link href="/bug-fight" aria-label="BUG" className="title-bug-spot">
                <span className="pixel title-spot-chip title-spot-bug">BUG FIGHT</span>
                <CastSprite id="enemy-slime-dark" alt="Null Slime" height={78} anim="idle" />
              </Link>

              <Link href="/avatar" aria-label="AVATAR" className="title-hero-spot">
                <span className="pixel title-spot-chip title-spot-hero">
                  {player ? player.devName : "HERÓI"}
                </span>
                <CastSprite
                  id={castHeroId(player?.body ?? "masculino", "idle")}
                  alt={player ? player.devName : "Dev"}
                  height={168}
                  anim="idle"
                  skin={player?.skin}
                />
              </Link>
            </div>
            <div className="title-pedestal" aria-hidden="true" />
          </div>

          {/* Right Column: Base & Gear */}
          <nav className="title-col" aria-label="Base do Dev">
            <div className="pixel title-col-head">BASE DO DEV</div>

            <Link href="/server" aria-label="SALA DE SERVIDORES" className="title-sign title-sign-cyan">
              <span className="title-sign-icon">
                <GameArt kind="rack" id="load_balancer" scale={2} size={40} alt="" fallback="S" />
              </span>
              <span className="title-sign-body">
                <span className="pixel title-sign-title">SALA DE SERVIDORES</span>
                <span className="title-sign-sub">
                  {player ? `${installedRack}/${rackSlots} slots ativos` : "Infraestrutura"}
                </span>
              </span>
              <span className="pixel title-sign-arrow" aria-hidden="true">▶</span>
            </Link>

            <Link href="/office" aria-label="OFFICE" className="title-sign">
              <span className="title-sign-icon">
                <GameArt kind="office" id="mesa" scale={2} size={40} alt="" fallback="O" />
              </span>
              <span className="title-sign-body">
                <span className="pixel title-sign-title">OFFICE</span>
                <span className="title-sign-sub">Seu escritório</span>
              </span>
              <span className="pixel title-sign-arrow" aria-hidden="true">▶</span>
            </Link>

            <Link href="/notebook" aria-label="NOTEBOOK" className="title-sign">
              <span className="title-sign-icon">
                <GameArt kind="notebook" id={notebookRarity} scale={2} size={40} alt="" fallback="N" />
              </span>
              <span className="title-sign-body">
                <span className="pixel title-sign-title">NOTEBOOK</span>
                <span className="title-sign-sub">
                  NV.{notebookLevel} · {notebookRarity.toUpperCase()}
                </span>
              </span>
              <span className="pixel title-sign-arrow" aria-hidden="true">▶</span>
            </Link>

            <Link href="/loja" aria-label="LOJA" className="title-sign">
              <span className="title-sign-icon">
                <GameArt kind="item" id="xp_elixir" scale={2} size={40} alt="" fallback="L" />
              </span>
              <span className="title-sign-body">
                <span className="pixel title-sign-title">LOJA</span>
                <span className="title-sign-sub">Itens & equipamentos</span>
              </span>
              <span className="pixel title-sign-arrow" aria-hidden="true">▶</span>
            </Link>
          </nav>
        </div>

        {/* Bottom Hint Bar */}
        <footer className="title-footer">
          <div className="pixel title-hint">CLIQUE NAS PLACAS PARA NAVEGAR</div>
        </footer>
      </div>
    </section>
  );
}
