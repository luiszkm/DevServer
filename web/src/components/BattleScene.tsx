"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { post } from "@/lib/api";
import { beatOf, type Beat, type FxId } from "@/lib/battleFx";
import {
  BATTLE_POTION_CAST_BOX,
  BATTLE_SKILL_CAST_BOX,
  BOSS_CAST_HEIGHT,
  CAST_ENEMY,
  CAST_ENEMY_VARIANT,
  CAST_FX,
  CAST_HEIGHT,
  castBattlePose,
  castById,
  castFxItem,
  castFxStyle,
  castHeroId,
} from "@/lib/cast";
import { eventText } from "@/lib/battleLog";
import { baseCommands, classSpecial, commandForSkill, levelOf, skillLevel } from "@/lib/skills";
import type { Battle, BattleEvent, Command, Player } from "@/lib/types";
import { CastSprite } from "./CastSprite";
import { GameArt, nativeSize } from "./GameArt";
import { FxOnce, LoadingFx } from "./LoadingFx";
import { useGame } from "./GameContext";

// Whole-number zoom per native enemy size, so every enemy fits the 180x150 sprite box.
const ENEMY_SCALE: Record<number, number> = { 32: 4, 48: 3, 64: 2 };
const BATTLE_PLATES = new Set(["vila", "floresta", "mercado", "caverna", "torre", "nuvem"]);

function battleBg(region: string) {
  return BATTLE_PLATES.has(region) ? `/cast/plate-region-${region}.webp` : `/art/background/battle-${region}.png`;
}

type TurnResponse = { battle: Battle | null; player: Player; events: BattleEvent[] };
type Shown = { heroHp?: number; enemyHp?: number };

const reducedMotion = () => typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function BattleFx({ id, limit }: { id: FxId; limit: boolean }) {
  const cast = castFxItem(id);
  if (!cast) {
    return <span className={`battle-fx${limit ? " battle-fx-limit" : ""}`} data-fx={id} style={{ backgroundImage: `url(/art/fx/${id}.png)` }} aria-hidden="true" />;
  }
  const still = cast.frames === 1;
  return (
    <span
      className={`battle-fx cast-fx ${still ? "cast-fx-still" : "cast-fx-strip"}${limit ? " battle-fx-limit" : ""}`}
      data-fx={id}
      data-frames={cast.frames}
      style={castFxStyle(cast)}
      aria-hidden="true"
    />
  );
}

export function BattleScene() {
  const { player, catalog, setPlayer } = useGame();
  // undefined = loading, null = the encounter ended (rollback or defeat).
  const [battle, setBattle] = useState<Battle | null | undefined>(undefined);
  const [loadFailed, setLoadFailed] = useState(false);
  const [log, setLog] = useState<string[]>([]);
  const [pending, setPending] = useState(false);
  // The beat on stage while a turn plays; `key` restarts the fx and float animations.
  const [beat, setBeat] = useState<(Beat & { key: number }) | null>(null);
  const [shown, setShown] = useState<Shown>({});
  const [enemyDown, setEnemyDown] = useState(false);
  const timers = useRef<number[]>([]);
  const beatKey = useRef(0);

  const stopPlayback = () => {
    timers.current.forEach((t) => window.clearTimeout(t));
    timers.current = [];
    setBeat(null);
    setShown({});
    setEnemyDown(false);
  };
  useEffect(() => () => timers.current.forEach((t) => window.clearTimeout(t)), []);

  const addLog = (...lines: string[]) => setLog((l) => [...l, ...lines].slice(-6));
  const enemyOf = (b: Battle) => catalog.enemies.find((e) => e.id === b.enemy)!;
  const regionName = (id: string) => catalog.regions.find((r) => r.id === id)!.name;

  const start = useCallback(async () => {
    stopPlayback();
    setBattle(undefined);
    setLoadFailed(false);
    try {
      const r = await post<{ battle: Battle; player: Player }>("/api/me/battle");
      if (!r.ok) return setLoadFailed(true);
      setBattle(r.data.battle);
      setPlayer(r.data.player);
      const enemy = enemyOf(r.data.battle);
      setLog([`> um ${enemy.name} apareceu em ${regionName(r.data.battle.region)}!`, "> escolha um comando."]);
    } catch {
      setLoadFailed(true);
    }
    // regionName reads the same catalog and stopPlayback only touches refs and setters; listing catalog is enough.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [catalog, setPlayer]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial fetch of the encounter
    start();
  }, [start]);

  // Preload the hero's attack strip and battle FX so the first strike never flickers waiting on network.
  useEffect(() => {
    if (typeof Image === "undefined") return;
    const ids = new Set<string>([castHeroId(player.body, "attack"), ...Object.values(CAST_FX).filter((id): id is string => !!id)]);
    ids.forEach((id) => {
      const img = new Image();
      img.src = castById(id).src;
    });
  }, [player.body]);

  async function act(path: string, body: Record<string, string>) {
    if (!battle) return;
    const enemy = enemyOf(battle);
    setPending(true);
    let r;
    try {
      r = await post<TurnResponse>(path, body);
    } catch {
      addLog("> SERVIDOR FORA DO AR");
      return setPending(false);
    }
    if (!r.ok) {
      addLog(`> ${r.error?.message ?? "erro no combate"}`);
      return setPending(false);
    }
    const { events, player: next, battle: nextBattle } = r.data;
    const lines = events.map((e) => eventText(e, enemy, catalog));
    const limitLabel = (e: BattleEvent) => catalog.commands.find((c) => c.limit && c.id === e.command)?.label;
    const finish = () => {
      stopPlayback();
      setPlayer(next);
      setBattle(nextBattle);
      setPending(false);
    };
    if (reducedMotion()) {
      addLog(...lines);
      return finish();
    }
    // Play the turn one event at a time; the server's state lands after the last beat.
    let heroHp = player.hp;
    let enemyHp = battle.enemyHp;
    let at = 0;
    events.forEach((e, i) => {
      const b = beatOf(e, limitLabel(e), enemy);
      heroHp = Math.min(player.hpMax, Math.max(0, heroHp + (b.heroHp ?? 0)));
      enemyHp = Math.max(0, enemyHp + (b.enemyHp ?? 0));
      const hp = { heroHp, enemyHp };
      const show = () => {
        addLog(lines[i]);
        setBeat({ ...b, key: ++beatKey.current });
        setShown(hp);
        if (b.enemy === "defeat") setEnemyDown(true);
      };
      if (at === 0) show();
      else timers.current.push(window.setTimeout(show, at));
      at += b.ms;
    });
    timers.current.push(window.setTimeout(finish, at));
  }

  if (loadFailed) {
    return (
      <section className="scene battle battle-center" aria-label="BUG FIGHT">
        <p className="pixel alert">SERVIDOR FORA DO AR</p>
        <button type="button" className="btn btn-yellow" onClick={start}>
          TENTAR DE NOVO
        </button>
      </section>
    );
  }
  if (battle === undefined) {
    return (
      <section className="scene battle battle-center" aria-label="BUG FIGHT">
        <p className="term">
            <LoadingFx />
            CARREGANDO...
          </p>
      </section>
    );
  }

  const active = battle?.status === "active";
  // Loadout grid (AD-019), always-known base kit, and class special (AD-020) — separate groups.
  const kit = baseCommands(catalog);
  const special = classSpecial(catalog, player);
  const power = catalog.combat.power;
  const ready = player.power >= power.max;
  const potions = catalog.items.filter((i) => i.restore);
  const qty = (id: string) => player.inventory.find((i) => i.item === id)?.quantity ?? 0;
  const blocked = (c: Command) => pending || !active || (battle?.sp ?? 0) < c.cost || (!!c.limit && !ready);
  const fire = (c: Command) => act("/api/me/battle/commands", { command: c.id });

  const currentEnemy = battle ? enemyOf(battle) : undefined;
  const isBossFight = !!currentEnemy?.boss;

  return (
    <section
      className="scene battle"
      aria-label="BUG FIGHT"
      data-region={battle?.region}
      data-boss={isBossFight ? "true" : undefined}
      style={battle ? { backgroundImage: `url(${battleBg(battle.region)})` } : undefined}
    >
      <div className="panel panel-wood battle-head">
        <span className="pixel">{battle ? `ENCONTRO · ${regionName(battle.region)}` : "ENCONTRO ENCERRADO"}</span>
        {isBossFight && (
          <span className="pixel battle-boss-pill">
            <GameArt kind="ic" id="crown" scale={1} alt="" fallback="" className="inline-icon" />
            CHEFE
          </span>
        )}
      </div>
      <div className="battle-body">
        <div className="battle-enemy">
          {battle ? (
            <>
              {enemyCard(battle)}
              {stage(battle)}
            </>
          ) : (
            <div className="panel battle-ended">
              <span className="pixel">ENCONTRO ENCERRADO</span>
            </div>
          )}
          {!active && (
            <div className="battle-post-actions">
              <button type="button" className="btn btn-green" onClick={start}>
                <GameArt kind="btn" id="play" scale={1} alt="" fallback="" className="inline-icon" />
                NOVO ENCONTRO
              </button>
              {battle?.status === "won" && battle.node && (
                <a className="btn btn-dark" href={`/mundo/${battle.region}`}>
                  VOLTAR AO MAPA
                </a>
              )}
            </div>
          )}
        </div>
        <div className="battle-side">
          <span className="pixel battle-log-title">
            <GameArt kind="ic" id="file" scale={1} alt="" fallback="" className="inline-icon" />
            LOG DE COMBATE
          </span>
          <div className="panel battle-log" role="log" aria-label="log de combate">
            {log.map((line, i) => (
              <div key={i} className="term">
                {line}
              </div>
            ))}
          </div>
          <div className="battle-commands" aria-label="loadout">
            {player.loadout.map((id, i) => {
              const c = id ? commandForSkill(catalog, id) : undefined;
              if (!id || !c) {
                return (
                  <div key={i} className="battle-command battle-command-empty" data-slot={i}>
                    <span className="pixel">VAZIO</span>
                  </div>
                );
              }
              return (
                <button
                  key={i}
                  type="button"
                  className="battle-command battle-command-skill"
                  data-command={c.id}
                  data-slot={i}
                  disabled={blocked(c)}
                  onClick={() => fire(c)}
                >
                  <span className="battle-skill-glyph">
                    <GameArt kind="skill" id={id} scale={2} size={BATTLE_SKILL_CAST_BOX} alt="" fallback="" className="skill-art-sprite" />
                  </span>
                  <span className="battle-command-copy">
                    <span className="pixel">{c.label}</span>
                    <span className="term">{commandHint(c)}</span>
                  </span>
                </button>
              );
            })}
          </div>
          {special && (
            <button
              type="button"
              className="battle-command battle-command-limit"
              data-command={special.id}
              disabled={blocked(special)}
              onClick={() => fire(special)}
            >
              <span className="battle-skill-glyph battle-limit-glyph">
                <GameArt kind="skill" id={special.id} scale={2} size={BATTLE_SKILL_CAST_BOX} alt="" fallback="" className="skill-art-sprite" />
              </span>
              <span className="battle-command-copy">
                <span className="pixel">{special.label}</span>
                <span className="term">{commandHint(special)}</span>
              </span>
            </button>
          )}
          <div className="battle-base" aria-label="comandos base">
            {kit.map((c) => (
              <button
                key={c.id}
                type="button"
                className="battle-command battle-command-base"
                data-command={c.id}
                title={commandHint(c)}
                disabled={blocked(c)}
                onClick={() => fire(c)}
              >
                <span className="pixel">{c.label}</span>
                <span className="term">{commandCost(c)}</span>
              </button>
            ))}
          </div>
          <div className="battle-potions">
            {potions.map((i) => (
              <button
                key={i.id}
                type="button"
                className="battle-potion"
                data-item={i.id}
                aria-label={`${i.name} x${qty(i.id)}`}
                disabled={pending || !active || qty(i.id) === 0}
                onClick={() => act("/api/me/battle/items", { item: i.id })}
              >
                <span className="battle-potion-glyph">
                  <GameArt kind="item" id={i.id} scale={2} size={BATTLE_POTION_CAST_BOX} alt="" fallback={i.glyph} className="shop-art-sprite" />
                </span>
                <span className="battle-potion-qty term" aria-hidden="true">{qty(i.id)}</span>
              </button>
            ))}
          </div>
        </div>
      </div>
      <div className="panel battle-hero" aria-label="dev em combate">
        <span className="pixel">{player.devName}</span>
        <div className="bar battle-hero-bar">
          <div style={{ width: `${((shown.heroHp ?? player.hp) / player.hpMax) * 100}%`, background: "var(--green)" }} />
        </div>
        <span className="term">{`HP ${shown.heroHp ?? player.hp}/${player.hpMax}`}</span>
        {battle && (
          <span className="term">
            <GameArt kind="ic" id="sp" scale={1} alt="" fallback="" className="inline-icon" />
            {`SP ${battle.sp}/${battle.spMax}`}
          </span>
        )}
        <div className="bar battle-power-bar" data-ready={ready}>
          <div style={{ width: `${(Math.min(player.power, power.max) / power.max) * 100}%`, background: "var(--yellow)" }} />
        </div>
        <span className="term battle-power">{`PODER ${player.power}/${power.max}`}</span>
      </div>
    </section>
  );

  function commandCost(c: Command) {
    return c.limit ? "PODER" : c.cost ? `${c.cost} SP` : "grátis";
  }

  // "<hint> · <cost>", with the level and scale of an upgraded skill, and PODER for a special.
  function commandHint(c: Command) {
    const level = c.skill ? skillLevel(player, c.skill) : 0;
    const node = level > 1 ? catalog.skillTrees.flatMap((t) => t.nodes).find((n) => n.id === c.skill) : undefined;
    const tag = node ? ` · Nv ${level} ${levelOf(node, level).scale}%` : "";
    return `${c.hint}${tag} · ${commandCost(c)}`;
  }

  // A plain render function, not a nested component: a component declared here would remount on
  // every render and bring a failed enemy image back.
  function enemyCard(battle: Battle) {
    const enemy = enemyOf(battle);
    const hp = shown.enemyHp ?? battle.enemyHp;
    const pct = (hp / battle.enemyHpMax) * 100;
    return (
      <div className={`panel battle-enemy-card${enemy.boss ? " is-boss" : ""}`} aria-label="inimigo">
        <div className="battle-enemy-row">
          <span className="pixel">{enemy.name}</span>
          <span className="term">{`Lv.${enemy.level}`}</span>
        </div>
        <div className="bar">
          <div style={{ width: `${pct}%`, background: enemy.boss ? "linear-gradient(90deg, #e0466b, #b46cf0)" : "var(--purple)" }} />
        </div>
        <span className="term">{`HP ${hp}/${battle.enemyHpMax} · fraqueza: ${enemy.weakness}`}</span>
        {battle.status === "won" && (
          <span className="pixel battle-won">
            <GameArt kind="ic" id="trophy" scale={1} alt="" fallback="" className="inline-icon" />
            RESOLVIDO
          </span>
        )}
      </div>
    );
  }

  // Hero on the left, enemy on the right; the current beat drives the classes. The actors are not
  // keyed per beat, so the enemy image (and its glyph fallback) is never remounted.
  function stage(battle: Battle) {
    const enemy = enemyOf(battle);
    const down = enemyDown || battle.status === "won";
    const pose = castBattlePose(beat?.hero);
    const shielded = beat?.fx?.on === "hero" && beat.fx.id === "shield";
    return (
      <div className={`battle-stage${beat?.shake ? " is-shake" : ""}${beat?.limit ? " is-limit" : ""}`}>
        {beat?.limit && beat.limitLabel && (
          <div key={`cutin-${beat.key}`} className="battle-cutin" aria-hidden="true">
            <span className="pixel battle-cutin-tag">LIMIT BREAK</span>
            <span className="pixel battle-cutin-name">{beat.limitLabel}</span>
          </div>
        )}
        <div className={`battle-actor battle-hero-actor${beat?.hero ? ` anim-${beat.hero}` : ""}${shielded ? " is-shield" : ""}`} aria-label="herói na arena">
          <CastSprite id={castHeroId(player.body, pose)} alt="herói" anim={pose} skin={player.skin} className={pose === "attack" ? "cast-once" : undefined} />
          {effects("hero")}
          {beat?.hero === "lunge" && <FxOnce key={`dust-${beat.key}`} id="dust" className="fx-dust" />}
        </div>
        <div
          className={`battle-actor battle-enemy-actor${enemy.boss ? " is-boss" : ""}${beat?.enemy ? ` anim-${beat.enemy}` : ""}${down ? " is-down" : ""}`}
          data-variant={CAST_ENEMY_VARIANT[battle.enemy]}
        >
          <div className="battle-sprite pixel">
            {CAST_ENEMY[battle.enemy] ? (
              <CastSprite id={CAST_ENEMY[battle.enemy]} alt={enemy.name} height={enemy.boss ? BOSS_CAST_HEIGHT : CAST_HEIGHT} anim="idle" />
            ) : (
              <GameArt kind="enemy" id={battle.enemy} scale={ENEMY_SCALE[nativeSize("enemy", battle.enemy)]} alt={enemy.name} fallback={enemy.glyph} />
            )}
          </div>
          {effects("enemy")}
        </div>
      </div>
    );
  }

  function effects(on: "hero" | "enemy") {
    if (!beat) return null;
    const item = beat.float?.item && catalog.items.find((i) => i.id === beat.float!.item);
    return (
      <>
        {beat.fx?.on === on && <BattleFx key={`fx-${beat.key}`} id={beat.fx.id} limit={!!beat.limit} />}
        {beat.float?.on === on && (
          <span key={`float-${beat.key}`} className={`pixel battle-float tone-${beat.float.tone}`} aria-hidden="true">
            {item && <GameArt kind="item" id={item.id} scale={2} alt="" fallback={item.glyph} />}
            {beat.float.text}
          </span>
        )}
      </>
    );
  }
}
