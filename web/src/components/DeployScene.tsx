"use client";

import { useCallback, useEffect, useState } from "react";
import { api, post } from "@/lib/api";
import { DEPLOY_TYPE_CAST_BOX, PORTRAIT_CAST_HEIGHT, castHeroId } from "@/lib/cast";
import { formatMinutes, formatRemaining } from "@/lib/time";
import type { DeployJob, DeployLevel, Player } from "@/lib/types";
import { CastSprite } from "./CastSprite";
import { GameArt, PriceArt } from "./GameArt";
import { FxOnce, LoadingFx } from "./LoadingFx";
import { useGame } from "./GameContext";

const STAGES = ["LINT", "BUILD", "TEST", "SHIP"];
/** The inventory item a boost consumes. */
const BOOST_ITEM = "boost_deploy";
const INITIAL_LOG = ["$ devserver --version  v0.4.2-alpha", "> escolha um tipo de deploy e um nível para iniciar."];

function rewardText(l: DeployLevel) {
  return `+${l.xp}XP · +${l.coins}coins` + (l.gems ? ` · +${l.gems}gems` : "");
}

function jobPct(job: DeployJob, remainingMs: number) {
  if (remainingMs <= 0) return 100;
  const total = Date.parse(job.endsAt) - Date.parse(job.startedAt);
  if (total <= 0) return 100;
  return Math.max(0, Math.min(100, ((total - remainingMs) / total) * 100));
}

export function DeployScene() {
  const { player, catalog, setPlayer } = useGame();
  const [jobs, setJobs] = useState<DeployJob[] | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  // serverTime - local clock, so the countdown follows the server even if this machine drifts.
  const [offset, setOffset] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const [selType, setSelType] = useState(catalog.deployTypes[0].id);
  const [selLevel, setSelLevel] = useState<Record<string, number>>({});
  const [log, setLog] = useState<string[]>(INITIAL_LOG);
  // Counts successful claims; while > 0 the opened chest banner shows, and the count replays its collect strip.
  const [claimed, setClaimed] = useState<{ key: number; type: string; level: number; xp: number; coins: number; gems: number } | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const sync = (serverTime: string) => setOffset(Date.parse(serverTime) - Date.now());
  const addLog = (...lines: string[]) => setLog((l) => [...l, ...lines].slice(-8));

  const load = useCallback(async () => {
    setJobs(null);
    setLoadFailed(false);
    try {
      const r = await api<{ serverTime: string; deploys: DeployJob[] }>("/api/me/deploys");
      if (!r.ok) return setLoadFailed(true);
      sync(r.data.serverTime);
      setNow(Date.now());
      setJobs(r.data.deploys);
    } catch {
      setLoadFailed(true);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial fetch of the player's pipelines
    load();
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [load]);

  const serverNow = now + offset;
  const remaining = (j: DeployJob) => Date.parse(j.endsAt) - serverNow;
  // Types and levels here always come from the catalog, so the lookups cannot miss.
  const typeName = (id: string) => catalog.deployTypes.find((t) => t.id === id)!.name;

  async function start() {
    const level = selLevel[selType] ?? 1;
    setPending(true);
    setMessage(null);
    try {
      const r = await post<{ player: Player; deploy: DeployJob; serverTime: string }>("/api/me/deploys", { type: selType, level });
      if (!r.ok) return setMessage(r.error?.message ?? "erro ao iniciar deploy");
      sync(r.data.serverTime);
      setNow(Date.now());
      setJobs((js) => [...(js ?? []), r.data.deploy]);
      setClaimed(null);
      setPlayer(r.data.player);
      const minutes = catalog.deployLevels.find((l) => l.level === level)!.minutes;
      addLog(`$ devserver deploy --tipo=${selType} --nivel=${level}`, `> pipeline de ${typeName(selType)} iniciado. estimativa: ${minutes}min.`);
    } catch {
      setMessage("SERVIDOR FORA DO AR");
    } finally {
      setPending(false);
    }
  }

  async function claim(job: DeployJob) {
    setPending(true);
    setMessage(null);
    try {
      const r = await post<{ player: Player; reward?: { xp: number; coins: number; gems: number } }>(`/api/me/deploys/${job.type}/claim`);
      if (!r.ok) return setMessage(r.error?.message ?? "erro ao coletar");
      setJobs((js) => (js ?? []).filter((j) => j.type !== job.type));
      const lv = catalog.deployLevels.find((l) => l.level === job.level);
      const rw = r.data.reward ?? { xp: lv?.xp ?? 0, coins: lv?.coins ?? 0, gems: lv?.gems ?? 0 };
      setClaimed((prev) => ({ key: (prev?.key ?? 0) + 1, type: job.type, level: job.level, ...rw }));
      setPlayer(r.data.player);
      addLog(`> release de ${typeName(job.type)} nível ${job.level} publicada.`);
    } catch {
      setMessage("SERVIDOR FORA DO AR");
    } finally {
      setPending(false);
    }
  }

  async function boost(job: DeployJob) {
    setPending(true);
    setMessage(null);
    try {
      const r = await post<{ deploy: DeployJob; player: Player; serverTime: string }>(`/api/me/deploys/${job.type}/boost`);
      if (!r.ok) return setMessage(r.error?.message ?? "erro ao acelerar");
      sync(r.data.serverTime);
      setNow(Date.now());
      setJobs((js) => (js ?? []).map((j) => (j.type === job.type ? r.data.deploy : j)));
      setPlayer(r.data.player);
      addLog(`> acelerador aplicado ao deploy de ${typeName(job.type)}: -15min.`);
    } catch {
      setMessage("SERVIDOR FORA DO AR");
    } finally {
      setPending(false);
    }
  }

  const current = jobs?.find((j) => j.type === selType);
  const boosters = player.inventory.find((i) => i.item === BOOST_ITEM)?.quantity ?? 0;
  const activeCount = jobs?.length ?? 0;
  const readyCount = jobs?.filter((j) => remaining(j) <= 0).length ?? 0;
  const currentReady = current ? remaining(current) <= 0 : false;

  return (
    <section className="scene deploy" aria-label="DEPLOY" style={{ backgroundImage: "url(/cast/plate-deploy.webp)" }}>
      <div className="panel panel-wood deploy-head">
        <div className="deploy-head-left">
          <span className="pixel deploy-head-title">PIPELINES DE DEPLOY</span>
          {jobs && (
            <span className={`pixel deploy-head-pill${readyCount > 0 ? " is-ready" : activeCount > 0 ? " is-running" : ""}`}>
              {readyCount > 0 ? `${readyCount} PRONTO${readyCount > 1 ? "S" : ""}` : `${activeCount}/${catalog.deployTypes.length} ATIVOS`}
            </span>
          )}
        </div>
        <span className="term deploy-head-sub">cada tipo roda em paralelo · tempo real por nível</span>
      </div>

      <div className="deploy-types">
        {catalog.deployTypes.map((t) => {
          const job = jobs?.find((j) => j.type === t.id);
          const rem = job ? remaining(job) : 0;
          const isReady = !!job && rem <= 0;
          const state = !job ? "idle" : isReady ? "ready" : "running";
          const pct = job ? jobPct(job, rem) : 0;
          const status = !job ? "ocioso" : isReady ? "pronto p/ coletar" : `${formatRemaining(rem)} restante`;
          return (
            <button
              key={t.id}
              type="button"
              className="deploy-type"
              aria-pressed={selType === t.id}
              aria-label={t.name}
              data-type={t.id}
              data-state={state}
              onClick={() => {
                setSelType(t.id);
                setClaimed(null);
              }}
            >
              <span className="pixel deploy-type-name">
                <span className="deploy-glyph">
                  <GameArt kind="deploy" id={t.id} scale={2} size={DEPLOY_TYPE_CAST_BOX} alt="" fallback={t.glyph} className="deploy-type-sprite" />
                </span>
                <span className="deploy-type-label">{t.name}</span>
              </span>
              <span className="deploy-type-foot">
                <span className={`deploy-dot is-${state}`} aria-hidden="true" />
                <span className="term deploy-status">{jobs ? status : ""}</span>
              </span>
              {job && (
                <span className="deploy-type-bar" aria-hidden="true">
                  <span style={{ width: `${pct}%` }} />
                </span>
              )}
            </button>
          );
        })}
      </div>

      <div className="deploy-body">
        <div className="panel deploy-panel" aria-label="painel de deploy" role="region">
          <div className="deploy-panel-head">
            <span className="pixel deploy-title">
              <GameArt kind="ic" id="laptop" scale={1} alt="" fallback="" className="inline-icon" />
              {typeName(selType)}
            </span>
            {jobs && (
              <span className={`pixel deploy-state-tag is-${!current ? "idle" : currentReady ? "ready" : "running"}`}>
                <span className={`deploy-dot is-${!current ? "idle" : currentReady ? "ready" : "running"}`} aria-hidden="true" />
                {!current ? "DISPONÍVEL" : currentReady ? "RELEASE PRONTA" : "EM EXECUÇÃO"}
              </span>
            )}
          </div>

          {claimed && claimed.type === selType && (
            <div className="deploy-claimed" key={claimed.key}>
              <div className="deploy-claimed-chest">
                <GameArt kind="extra" id="bau-aberto" scale={2} alt="" fallback="" />
                <FxOnce id="collect" />
              </div>
              <div className="deploy-claimed-copy">
                <span className="pixel deploy-claimed-title">{`RELEASE NV.${claimed.level} COLETADA!`}</span>
                <div className="deploy-reward-pills">
                  <span className="term deploy-pill is-xp">{`+${claimed.xp} XP`}</span>
                  <span className="term deploy-pill is-coins">
                    <PriceArt currency="coins" />
                    {`+${claimed.coins} COINS`}
                  </span>
                  {claimed.gems > 0 && (
                    <span className="term deploy-pill is-gems">
                      <PriceArt currency="gems" />
                      {`+${claimed.gems} GEMS`}
                    </span>
                  )}
                </div>
              </div>
            </div>
          )}
          {message && (
            <p role="alert" className="term field-error">
              {message}
            </p>
          )}
          {loadFailed ? (
            <div className="deploy-center">
              <p className="pixel alert">SERVIDOR FORA DO AR</p>
              <button type="button" className="btn btn-yellow" onClick={load}>
                TENTAR DE NOVO
              </button>
            </div>
          ) : jobs === null ? (
            <p className="term deploy-loading">
              <LoadingFx />
              CARREGANDO...
            </p>
          ) : current ? (
            <Running
              player={player}
              job={current}
              levelInfo={catalog.deployLevels.find((l) => l.level === current.level)}
              remainingMs={remaining(current)}
              pending={pending}
              boosters={boosters}
              onClaim={() => claim(current)}
              onBoost={() => boost(current)}
            />
          ) : (
            <>
              <span className="term deploy-hint">escolha o nível do deploy — níveis maiores levam mais tempo real, mas rendem mais recompensa.</span>
              <div className="deploy-levels">
                {catalog.deployLevels.map((l) => {
                  const locked = player.level < l.minLevel;
                  const picked = (selLevel[selType] ?? 1) === l.level;
                  return (
                    <button
                      key={l.level}
                      type="button"
                      className={`deploy-level${locked ? " is-locked" : ""}`}
                      aria-pressed={picked}
                      aria-label={`NV.${l.level}`}
                      disabled={locked}
                      onClick={() => setSelLevel((s) => ({ ...s, [selType]: l.level }))}
                    >
                      <span className="pixel deploy-level-tag">{`NV.${l.level}`}</span>
                      <span className="term deploy-level-time">{formatMinutes(l.minutes)}</span>
                      <span className="term deploy-reward">{rewardText(l)}</span>
                      {locked && (
                        <span className="pixel deploy-locked">
                          <GameArt kind="ic" id="lock" scale={1} alt="" fallback="" className="inline-icon" />
                          {`NÍVEL ${l.minLevel}`}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
              <button type="button" className="btn btn-green deploy-start-btn" disabled={pending} onClick={start}>
                <GameArt kind="btn" id="deploy" scale={1} alt="" fallback="" className="inline-icon" />
                INICIAR DEPLOY
              </button>
            </>
          )}
        </div>

        <div className="deploy-terminal-wrap">
          <div className="deploy-terminal-bar" aria-hidden="true">
            <span className="deploy-term-dots">
              <span className="dot-r" />
              <span className="dot-y" />
              <span className="dot-g" />
            </span>
            <span className="pixel deploy-term-title">devserver-cli</span>
          </div>
          <div className="panel deploy-log" aria-label="log do terminal" role="log">
            {log.map((line, i) => (
              <div key={i} className={`term deploy-log-line${line.startsWith("$") ? " is-cmd" : ""}`}>
                {line}
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

type RunningProps = {
  player: Player;
  job: DeployJob;
  levelInfo?: DeployLevel;
  remainingMs: number;
  pending: boolean;
  boosters: number;
  onClaim: () => void;
  onBoost: () => void;
};

function Running({ player, job, levelInfo, remainingMs, pending, boosters, onClaim, onBoost }: RunningProps) {
  const ready = remainingMs <= 0;
  const pct = jobPct(job, remainingMs);
  const stageIdx = ready ? STAGES.length : Math.min(3, Math.floor(pct / 25));
  const stage = ready ? "PRONTO PARA COLETAR" : STAGES[stageIdx];

  return (
    <div className="deploy-running">
      <div className={`deploy-stage-box${ready ? " is-ready" : ""}`}>
        <div className="deploy-stage-grid" aria-hidden="true" />
        <div className="deploy-stage-main">
          <div className="deploy-hero">
            <CastSprite
              id={castHeroId(player.body, ready ? "idle" : "interact")}
              alt="herói"
              anim={ready ? "idle" : "interact"}
              skin={player.skin}
              height={PORTRAIT_CAST_HEIGHT}
            />
          </div>
          {ready && levelInfo && (
            <div className="deploy-loot-preview" aria-label="recompensas prontas">
              <span className="pixel deploy-loot-head">{`RECOMPENSA · NV.${job.level}`}</span>
              <div className="deploy-reward-pills vertical">
                <span className="term deploy-pill is-xp">{`+${levelInfo.xp} XP`}</span>
                <span className="term deploy-pill is-coins">
                  <PriceArt currency="coins" />
                  {`+${levelInfo.coins} COINS`}
                </span>
                {levelInfo.gems > 0 && (
                  <span className="term deploy-pill is-gems">
                    <PriceArt currency="gems" />
                    {`+${levelInfo.gems} GEMS`}
                  </span>
                )}
              </div>
            </div>
          )}
        </div>
        <div className="deploy-stepper" aria-hidden="true">
          {STAGES.map((label, idx) => {
            const done = ready || idx < stageIdx;
            const active = !ready && idx === stageIdx;
            return (
              <span key={label} className="deploy-step-wrap">
                {idx > 0 && <span className={`deploy-step-line${done ? " is-done" : ""}`} />}
                <span
                  title={label}
                  className={`pixel deploy-step${done ? " is-done" : ""}${active ? " is-active" : ""}`}
                >
                  {done ? "✓" : `0${idx + 1}`}
                </span>
              </span>
            );
          })}
        </div>
      </div>

      <span className="term deploy-running-sub">
        {ready ? `deploy nível ${job.level} finalizado · clique abaixo para coletar` : `nível ${job.level} em andamento`}
      </span>

      <div className={`bar deploy-progress-bar${ready ? " is-ready" : ""}`} role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(pct)}>
        <div style={{ width: `${pct}%`, background: "var(--green)" }} />
      </div>

      <div className="deploy-run">
        <span className="pixel deploy-stage">{stage}</span>
        <span className="pixel deploy-remaining">{ready ? "CONCLUÍDO" : formatRemaining(remainingMs)}</span>
      </div>

      <div className="deploy-actions">
        {!ready && (
          <button type="button" className={`btn deploy-boost ${boosters ? "btn-yellow" : "btn-locked"}`} disabled={pending || !boosters} onClick={onBoost}>
            {boosters ? (
              <>
                <GameArt kind="item" id="boost_deploy" scale={1} size={18} alt="" fallback="" className="inline-icon" />
                {`ACELERAR (-15min) · ${boosters} disponíveis`}
              </>
            ) : (
              "SEM ACELERADORES · veja a Loja"
            )}
          </button>
        )}
        <button type="button" className={`btn btn-green deploy-claim-btn${ready ? " is-ready" : ""}`} disabled={!ready || pending} onClick={onClaim}>
          {ready && <GameArt kind="extra" id="bau" scale={1} alt="" fallback="" className="inline-icon" />}
          COLETAR RECOMPENSA
        </button>
      </div>
    </div>
  );
}
