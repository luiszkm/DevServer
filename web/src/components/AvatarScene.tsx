"use client";

import Link from "next/link";
import { type ReactNode, useState } from "react";
import { type ApiResult, post, put } from "@/lib/api";
import { availableFor, resolveLook } from "@/lib/avatar";
import { PORTRAIT_CAST_HEIGHT, THUMB_CAST_HEIGHT, castHeroId } from "@/lib/cast";
import { CONNECTION_FAILED, bonusLong, canPay, insufficient, isEquipped, priceLong, priceShort, quantity, totalBonus } from "@/lib/gear";
import { rarityOf } from "@/lib/notebook";
import type { AvatarOption, Player } from "@/lib/types";
import { CastSprite } from "./CastSprite";
import { GameArt, PriceArt, RarityArt } from "./GameArt";
import { useGame } from "./GameContext";

type Bag = "equip" | "pocao" | "loot" | "skin";
type Entry = { kind: "gear" | "item" | "skin"; id: string; name: string; glyph: string; tag: string; active: boolean };

const BAGS: { id: Bag; label: string; hint: string }[] = [
  { id: "equip", label: "EQUIP", hint: "clique para equipar" },
  { id: "pocao", label: "POÇÕES", hint: "use no Bug Fight" },
  { id: "loot", label: "LOOT", hint: "material de craft" },
  { id: "skin", label: "SKINS", hint: "clique para vestir" },
];

const SLOT_TAG: Record<string, string> = {
  cabeca: "cabeça", oculos: "óculos", brinco: "brinco", colar: "colar", torso: "torso", cinto: "cinto",
  pernas: "pernas", pe: "pé", maos: "mãos", notebook: "note", acessorio: "acess", bebida: "bebida",
};

export function AvatarScene() {
  const { player, catalog, setPlayer } = useGame();
  const [bag, setBag] = useState<Bag>("equip");
  const [picked, setPicked] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  // Opened by using a redesign token; closed when leaving via a bag tab.
  const [editing, setEditing] = useState(false);
  // Unsaved avatar picks, shown on the preview until SALVAR or DESFAZER.
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [part, setPart] = useState(catalog.avatar.parts[0].id);

  async function run(path: string, done: string, request: () => Promise<ApiResult<{ player: Player }>> = () => post(path), after?: () => void) {
    setPending(true);
    try {
      const r = await request();
      if (!r.ok) return setMessage(r.error?.message ?? CONNECTION_FAILED);
      setPlayer(r.data.player);
      setMessage(done);
      after?.();
    } catch {
      setMessage(CONNECTION_FAILED);
    } finally {
      setPending(false);
    }
  }

  function openBag(b: Bag, id: string | null = null) {
    setEditing(false);
    setDraft({});
    setBag(b);
    setPicked(id);
  }

  function openVisual() {
    setEditing(true);
    setDraft({});
    setMessage(null);
  }

  const preview: Player = { ...player, appearance: { ...player.appearance, ...draft } };
  const entries: Entry[] =
    bag === "equip"
      ? catalog.gear
          .filter((g) => player.gear.includes(g.id))
          .map((g) => {
            const on = isEquipped(player, g.id, g.slot);
            return { kind: "gear", id: g.id, name: g.name, glyph: g.glyph, tag: on ? "EQUIP" : (SLOT_TAG[g.slot] ?? g.slot), active: on };
          })
      : bag === "skin"
        ? catalog.skins
            .filter((s) => player.skins.includes(s.id))
            .map((s) => {
              const on = player.skin === s.id;
              return { kind: "skin", id: s.id, name: s.name, glyph: "", tag: on ? "EM USO" : s.name.replace("DEV ", "").slice(0, 7).toLowerCase(), active: on };
            })
        : catalog.items
            // Shop items are the potions tab; everything else is loot from the Bug Fight.
            .filter((i) => (bag === "pocao") === !!i.price && quantity(player, i.id) > 0)
            .map((i) => ({ kind: "item", id: i.id, name: i.name, glyph: i.glyph, tag: `x${quantity(player, i.id)}`, active: false }));
  const current = entries.find((e) => e.id === picked) ?? entries[0];
  const skin = catalog.skins.find((s) => s.id === player.skin);
  const hint = editing ? "monte o seu dev" : BAGS.find((b) => b.id === bag)!.hint;
  const className = catalog.skillTrees.find((t) => t.class === player.class)?.name ?? player.class;

  return (
    <section className="scene avatar" aria-label="AVATAR" style={{ backgroundImage: "url(/art/background/scene-floresta.png)" }}>
      <h1 className="pixel avatar-title">AVATAR E INVENTÁRIO</h1>
      <div className="panel avatar-sheet">
        <span className="pixel avatar-sheet-title">AVATAR</span>
        <div className="avatar-sheet-top">
          <div className="avatar-preview">
            <CastSprite id={castHeroId(player.body, "idle")} alt="herói" height={PORTRAIT_CAST_HEIGHT} className="avatar-hero" anim="idle" skin={player.skin} />
          </div>
          <dl className="avatar-identity">
            <div><dt className="term">NOME</dt><dd className="pixel">{player.devName}</dd></div>
            <div><dt className="term">NÍVEL</dt><dd className="pixel">{player.level}</dd></div>
            <div><dt className="term">XP</dt><dd className="pixel">{`${player.xp}/${player.xpMax}`}</dd></div>
            <div><dt className="term">CLASSE</dt><dd className="pixel">{className}</dd></div>
          </dl>
        </div>
        <div className="avatar-stats" aria-label="atributos">
          <span className="term">{`HP máx ${player.hpMax}`}</span>
          <span className="term">{`dano +${totalBonus(catalog, player, "dmg")}%`}</span>
          <span className="term">{`SP +${totalBonus(catalog, player, "sp")}`}</span>
        </div>
        <Link href="/notebook" className="notebook-link">
          <img src={`/art/sprite/notebook-${player.notebook.rarity}.png`} alt="" width={32} height={24} />
          <span className="pixel">NOTEBOOK</span>
          <span className="term">{rarityOf(catalog, player).name}</span>
          <span className="term">{`NV ${player.notebook.level}`}</span>
        </Link>
        <div className="avatar-slots" role="group" aria-label="slots">
          {catalog.gearSlots.map((s) => slotButton(s.id))}
        </div>
        <div className="avatar-money term">
          <span><PriceArt currency="coins" />{player.coins}</span>
          <span><PriceArt currency="gems" />{player.gems}</span>
        </div>
        <span className="term avatar-skin-name">{skin?.name}</span>
      </div>

      <div className="avatar-bag">
        <div className="panel panel-wood avatar-bag-head">
          <span className="pixel">INVENTÁRIO</span>
          <span className="term">{hint}</span>
        </div>
        {editing ? editor() : cells()}
        <div className="avatar-tabs" role="tablist" aria-label="abas da mochila">
          {BAGS.map((b) => (
            <button key={b.id} type="button" role="tab" aria-selected={!editing && bag === b.id} className="avatar-tab pixel" onClick={() => openBag(b.id)}>
              {b.label}
            </button>
          ))}
        </div>
        <div className="panel avatar-detail" role="region" aria-label="detalhe do item">
          {detail()}
          <p className="term avatar-status" role="status">
            {message ?? "vista skins e equipe o que comprou na Loja."}
          </p>
        </div>
      </div>
    </section>
  );

  function slotButton(slot: string) {
    const id = player.equipment[slot];
    const g = id ? catalog.gear.find((x) => x.id === id) : undefined;
    const name = catalog.gearSlots.find((s) => s.id === slot)?.name ?? slot;
    return (
      <button key={slot} type="button" className="avatar-slot" data-slot={slot} data-filled={!!g} onClick={() => openBag("equip", g?.id ?? null)}>
        <span className="pixel avatar-slot-glyph">
          {g ? <GameArt kind="gear" id={g.id} scale={2} alt="" fallback={g.glyph} /> : "[ ]"}
        </span>
        <span className="term avatar-slot-label">{g ? g.name : name}</span>
      </button>
    );
  }

  function cells() {
    return (
      <div className="panel avatar-cells" role="region" aria-label="mochila">
        {entries.map((e) => (
          <button
            key={e.id}
            type="button"
            className="avatar-cell"
            data-entry={e.id}
            data-active={e.active}
            aria-pressed={current?.id === e.id}
            onClick={() => setPicked(e.id)}
          >
            {e.kind === "skin" ? (
              <CastSprite id={castHeroId(player.body, "idle")} alt="" height={THUMB_CAST_HEIGHT} className="avatar-cell-sprite" skin={e.id} />
            ) : (
              <GameArt kind={e.kind} id={e.id} scale={2} alt={e.name} fallback={e.glyph} />
            )}
            <span className="term avatar-cell-tag">{e.tag}</span>
          </button>
        ))}
      </div>
    );
  }

  function pickable(partId: string) {
    return catalog.avatar.options.filter((o) => o.part === partId && !o.gearOnly && availableFor(o, player.body));
  }

  function editor() {
    // A part whose only option for this body draws nothing (no beard for feminino) is not offered.
    const parts = catalog.avatar.parts.filter((p) => pickable(p.id).some((o) => o.layer || o.ramp));
    const current = parts.find((p) => p.id === part) ?? parts[0];
    const options = pickable(current.id);
    return (
      <div className="panel avatar-editor" role="region" aria-label="editor visual">
        {bodyRow()}
        <div className="avatar-parts" role="group" aria-label="partes">
          {parts.map((p) => (
            <button key={p.id} type="button" className="avatar-part pixel" data-part={p.id} aria-pressed={current.id === p.id} onClick={() => setPart(p.id)}>
              {p.name}
            </button>
          ))}
        </div>
        <div className={`avatar-options avatar-options-${current.kind}`} role="group" aria-label="opções">
          {options.map((o) => (
            <button
              key={o.id}
              type="button"
              className="avatar-option"
              data-option={o.id}
              data-locked={locked(o)}
              aria-label={o.name}
              aria-pressed={preview.appearance[current.id] === o.id}
              onClick={() => setDraft((d) => ({ ...d, [current.id]: o.id }))}
            >
              {o.ramp && (
                <span className="avatar-swatch" aria-hidden="true">
                  {o.ramp.map((hex) => (
                    <span key={hex} style={{ background: hex }} />
                  ))}
                </span>
              )}
              <span className="term avatar-option-name">{o.name}</span>
              {locked(o) && <span className="pixel avatar-option-price">{priceShort(o.price!)}</span>}
            </button>
          ))}
        </div>
      </div>
    );
  }

  // The body is fixed at creation; each change spends one redesign token.
  function bodyRow() {
    const body = catalog.avatar.bodies.find((b) => b.id === player.body);
    const tokens = quantity(player, "redesign_token");
    return (
      <div className="avatar-body" role="group" aria-label="corpo">
        <span className="pixel">{`CORPO: ${body?.name ?? player.body}`}</span>
        {catalog.avatar.bodies
          .filter((b) => b.id !== player.body)
          .map((b) => (
            <button
              key={b.id}
              type="button"
              className="btn btn-dark avatar-body-switch"
              disabled={pending || tokens === 0}
              onClick={() => run("/api/me/body", "CORPO TROCADO", () => post("/api/me/body", { body: b.id }), () => setDraft({}))}
            >
              {`TROCAR PARA ${b.name}`}
            </button>
          ))}
        <span className="term">{tokens ? `tokens de redesign: ${tokens}` : "precisa de 1 TOKEN DE REDESIGN — compre na Loja."}</span>
      </div>
    );
  }

  function locked(o: AvatarOption) {
    return !!o.price && !player.looks.includes(o.id);
  }

  function visualDetail() {
    const visible = catalog.avatar.parts.filter((x) => pickable(x.id).some((o) => o.layer || o.ramp));
    const p = visible.find((x) => x.id === part) ?? visible[0];
    const o = catalog.avatar.options.find((x) => x.id === preview.appearance[p.id]);
    const source = resolveLook(preview, catalog).parts[p.id];
    const lockedDraft = catalog.avatar.options.filter((x) => draft[x.part] === x.id && locked(x));
    const dirty = Object.entries(draft).some(([k, v]) => player.appearance[k] !== v);
    let note: string | null = null;
    if (source.by === "gear") {
      const g = catalog.gear.find((x) => x.id === player.equipment[p.gearSlot!])!;
      note = `em uso: ${g.name} — remova o item para usar a sua escolha.`;
    } else if (source.by === "skin") {
      note = `a skin ${catalog.skins.find((s) => s.id === player.skin)!.name} define esta cor.`;
    } else if (source.by === "notebook") {
      note = "definido pelo notebook";
    }
    return (
      <>
        <DetailHead icon="VIS" name={`${p.name} · ${o?.name ?? ""}`} rarity={o && locked(o) ? priceLong(o.price!) : o?.price ? "COMPRADO" : "GRÁTIS"} />
        {note && <span className="term avatar-visual-note">{note}</span>}
        {o && locked(o) && (
          <button
            type="button"
            className={`btn ${canPay(player, o.price!) ? "btn-yellow" : "btn-locked"}`}
            disabled={pending || !canPay(player, o.price!)}
            onClick={() =>
              run(`/api/me/shop/looks/${o.id}`, `${o.name} COMPRADO`, undefined, () =>
                setDraft((d) => Object.fromEntries(Object.entries(d).filter(([k]) => k !== o.part))),
              )
            }
          >
            {canPay(player, o.price!) ? `COMPRAR · ${priceLong(o.price!)}` : insufficient(o.price!)}
          </button>
        )}
        <div className="avatar-visual-actions">
          <button
            type="button"
            className="btn btn-green"
            disabled={pending || !dirty || lockedDraft.length > 0}
            onClick={() => run("/api/me/appearance", "VISUAL SALVO", () => put("/api/me/appearance", { appearance: draft }), () => setDraft({}))}
          >
            SALVAR
          </button>
          <button type="button" className="btn btn-dark" disabled={pending || !dirty} onClick={() => setDraft({})}>
            DESFAZER
          </button>
        </div>
        {lockedDraft.length > 0 && <span className="term">{`compre ${lockedDraft.map((x) => x.name).join(", ")} para salvar.`}</span>}
      </>
    );
  }

  function detail() {
    if (editing) return visualDetail();
    if (!current) {
      return (
        <>
          <span className="pixel avatar-detail-name">MOCHILA VAZIA</span>
          <span className="term">nada nesta aba ainda — derrote bugs e compre na Loja.</span>
        </>
      );
    }
    if (current.kind === "gear") {
      const g = catalog.gear.find((x) => x.id === current.id)!;
      const slot = catalog.gearSlots.find((s) => s.id === g.slot)?.name ?? g.slot;
      return (
        <>
          <DetailHead icon={<GameArt kind="gear" id={g.id} scale={2} alt="" fallback={g.glyph} />} name={g.name} rarity={g.rarity} />
          <span className="term">{`${g.description} · ${slot} · ${bonusLong(g.bonus)}`}</span>
          {current.active ? (
            <button type="button" className="btn btn-dark" disabled={pending} onClick={() => run(`/api/me/gear/${g.id}/unequip`, "ITEM REMOVIDO")}>
              REMOVER
            </button>
          ) : (
            <button type="button" className="btn btn-green" disabled={pending} onClick={() => run(`/api/me/gear/${g.id}/equip`, "ITEM EQUIPADO")}>
              EQUIPAR
            </button>
          )}
        </>
      );
    }
    if (current.kind === "skin") {
      const s = catalog.skins.find((x) => x.id === current.id)!;
      return (
        <>
          <DetailHead icon="SKN" name={s.name} rarity={s.rarity} />
          <span className="term">{s.description}</span>
          <button
            type="button"
            className={`btn ${current.active ? "btn-locked" : "btn-green"}`}
            disabled={pending || current.active}
            onClick={() => run(`/api/me/skins/${s.id}/equip`, "SKIN EQUIPADA")}
          >
            {current.active ? "EM USO" : "VESTIR"}
          </button>
        </>
      );
    }
    const it = catalog.items.find((x) => x.id === current.id)!;
    return (
      <>
        <DetailHead icon={<GameArt kind="item" id={it.id} scale={2} alt="" fallback={it.glyph} />} name={it.name} rarity={it.rarity} />
        <span className="term">{it.description}</span>
        <span className="term">{`quantidade: ${quantity(player, it.id)}`}</span>
        {it.id === "redesign_token" && (
          <button type="button" className="btn btn-green" disabled={pending} onClick={openVisual}>
            USAR
          </button>
        )}
        {!!it.xp && (
          <button type="button" className="btn btn-green" disabled={pending} onClick={() => run(`/api/me/items/${it.id}/use`, `+${it.xp} XP`)}>
            USAR
          </button>
        )}
        <button type="button" className="btn btn-dark" disabled={pending} onClick={() => run(`/api/me/items/${it.id}/discard`, `-1 ${it.name}`)}>
          DESCARTAR 1
        </button>
      </>
    );
  }
}

function DetailHead({ icon, name, rarity }: { icon: ReactNode; name: string; rarity: string }) {
  return (
    <div className="avatar-detail-head">
      <span className="pixel avatar-detail-glyph">{icon}</span>
      <span className="pixel avatar-detail-name">{name}</span>
      <span className="term avatar-detail-rarity">
        <RarityArt rarity={rarity} />
        {rarity}
      </span>
    </div>
  );
}
