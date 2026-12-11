"use client";

import { useState } from "react";
import { type ApiResult, post, put } from "@/lib/api";
import { availableFor } from "@/lib/avatar";
import {
  PORTRAIT_CAST_HEIGHT,
  SHOP_CARD_CAST_BOX,
  SHOP_DETAIL_CAST_BOX,
  SHOP_NPC_CAST_HEIGHT,
  THUMB_CAST_HEIGHT,
  castHeroId,
  castLookId,
} from "@/lib/cast";
import {
  CONNECTION_FAILED,
  bonusLong,
  bonusShort,
  canPay,
  insufficient,
  isEquipped,
  priceLong,
  priceShort,
  quantity,
} from "@/lib/gear";
import type { AvatarOption, Gear, Item, Player, Price, Recipe, Skin } from "@/lib/types";
import { CastSprite } from "./CastSprite";
import { GameArt, PriceArt, RarityArt } from "./GameArt";
import { useGame } from "./GameContext";

type Selection = { kind: "item" | "gear" | "skin" | "look" | "recipe"; id: string };
type ShopTab = "pocoes" | "equip" | "skins" | "estilos" | "forja";

const SHOP_TABS: { id: ShopTab; label: string; title: string }[] = [
  { id: "pocoes", label: "POÇÕES", title: "POÇÕES" },
  { id: "equip", label: "EQUIP", title: "EQUIPAMENTOS DO DEV" },
  { id: "skins", label: "SKINS", title: "SKINS DO AVATAR" },
  { id: "estilos", label: "ESTILOS", title: "ESTILOS DO AVATAR" },
  { id: "forja", label: "FORJA", title: "FORJA" },
];

const LOOK_DESC: Record<string, string> = {
  hair: "Novo corte exclusivo para o seu dev. Compre uma vez e troque quando quiser no Avatar.",
  hairColor: "Tintura especial para o cabelo do seu dev. Fica salva no guarda-roupa.",
  beard: "Estilo de barba exclusivo para o rosto do seu dev. Fica salvo no guarda-roupa.",
  glasses: "Acessório facial de destaque para o seu dev. Compre e equipe quando quiser.",
  top: "Peça exclusiva de vestuário para o seu dev. Disponível sempre no editor visual.",
  laptop: "Visual customizado para o notebook carregado pelo seu dev.",
};

// What a forge recipe can do for this player, in the button's priority order.
function forgeState(player: Player, r: Recipe) {
  const owned = r.output.kind === "gear" && player.gear.includes(r.output.id);
  const materials = r.ingredients.every((i) => quantity(player, i.item) >= i.quantity);
  const afford = !r.price || canPay(player, r.price);
  return { owned, materials, afford, ready: !owned && materials && afford };
}

export function ShopScene() {
  const { player, catalog, setPlayer } = useGame();
  const forSale = catalog.items.filter((i): i is Item & { price: Price } => !!i.price);
  const [tab, setTab] = useState<ShopTab>("pocoes");
  const [sel, setSel] = useState<Selection>({ kind: "item", id: forSale[0]?.id ?? "" });
  const [message, setMessage] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function run(path: string, done: string, request: () => Promise<ApiResult<{ player: Player }>> = () => post(path)) {
    setPending(true);
    try {
      const r = await request();
      if (!r.ok) return setMessage(r.error?.message ?? CONNECTION_FAILED);
      setPlayer(r.data.player);
      setMessage(done);
    } catch {
      setMessage(CONNECTION_FAILED);
    } finally {
      setPending(false);
    }
  }

  const slotName = (id: string) => catalog.gearSlots.find((s) => s.id === id)?.name ?? id;
  const price = (p: Price) => (
    <>
      <PriceArt currency={p.currency} />
      {priceShort(p)}
    </>
  );
  const gearStatus = (g: Gear) =>
    isEquipped(player, g.id, g.slot) ? "EQUIPADO" : player.gear.includes(g.id) ? "NO INVENTÁRIO" : g.price ? price(g.price) : "FORJA";
  const skinStatus = (s: Skin) =>
    player.skin === s.id ? "EQUIPADA" : player.skins.includes(s.id) ? "NO GUARDA-ROUPA" : price(s.price);
  // Only the styles this dev's body can wear are for sale here.
  const looks = catalog.avatar.options.filter((o): o is AvatarOption & { price: Price } => !!o.price && availableFor(o, player.body));
  const partName = (id: string) => catalog.avatar.parts.find((p) => p.id === id)?.name ?? id;
  const lookStatus = (o: AvatarOption & { price: Price }) =>
    player.appearance[o.part] === o.id ? "EM USO" : player.looks.includes(o.id) ? "NO GUARDA-ROUPA" : price(o.price);
  const picked = (kind: Selection["kind"], id: string) => sel.kind === kind && sel.id === id;
  const output = (r: Recipe) =>
    r.output.kind === "gear" ? catalog.gear.find((g) => g.id === r.output.id) : catalog.items.find((i) => i.id === r.output.id);
  const itemName = (id: string) => catalog.items.find((i) => i.id === id)?.name ?? id;
  const recipeStatus = (r: Recipe) => {
    const st = forgeState(player, r);
    return st.owned ? "JÁ POSSUI" : st.ready ? "PRONTO" : "FALTAM MATERIAIS";
  };
  const current = SHOP_TABS.find((t) => t.id === tab)!;

  function firstOf(next: ShopTab): Selection {
    switch (next) {
      case "pocoes":
        return { kind: "item", id: forSale[0]?.id ?? "" };
      case "equip":
        return { kind: "gear", id: catalog.gear[0]?.id ?? "" };
      case "skins":
        return { kind: "skin", id: catalog.skins[0]?.id ?? "" };
      case "estilos":
        return { kind: "look", id: looks[0]?.id ?? "" };
      case "forja":
        return { kind: "recipe", id: catalog.recipes[0]?.id ?? "" };
      default: {
        const unreachable: never = next;
        return unreachable;
      }
    }
  }

  function openTab(next: ShopTab) {
    if (next === tab) return;
    setTab(next);
    setSel(firstOf(next));
  }

  return (
    <section className="scene shop" aria-label="LOJA" style={{ backgroundImage: "url(/art/background/scene-dungeon.png)" }}>
      <div className="shop-npc">
        <GameArt kind="npc" id="dev" scale={2} size={SHOP_NPC_CAST_HEIGHT} alt="lojista" fallback="" className="shop-npc-sprite" anim="idle" />
        <p className="pixel shop-bubble">FORJE GEAR COM OS DROPS DO BUG FIGHT!</p>
      </div>
      <div className="shop-main">
        <div className="panel panel-wood shop-head">
          <span className="pixel">LOJA DEVSERVER</span>
          <span className="pixel shop-gems">{`GEMS: ${player.gems}`}</span>
        </div>
        <div className="shop-tabs" role="tablist" aria-label="categorias da loja">
          {SHOP_TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              className="shop-tab pixel"
              aria-selected={tab === t.id}
              aria-controls={`shop-panel-${t.id}`}
              onClick={() => openTab(t.id)}
            >
              {t.label}
            </button>
          ))}
        </div>
        <div id={`shop-panel-${tab}`} className="panel shop-section" role="tabpanel" aria-label={current.title}>
          <span className="pixel shop-section-title">{current.title}</span>
          {list()}
        </div>
      </div>
      <div className="shop-side">
        <div className="panel shop-detail" role="region" aria-label="detalhe">
          {detail()}
        </div>
        <div className="panel shop-message term" role="status">
          {message ?? "Skins são recolors do mesmo sprite — a troca reflete no AVATAR e no Bug Fight."}
        </div>
      </div>
    </section>
  );

  function list() {
    switch (tab) {
      case "pocoes":
        return (
          <div className="shop-grid shop-grid-2">
            {forSale.map((it) => (
              <button
                key={it.id}
                type="button"
                className="shop-card"
                data-card={it.id}
                aria-pressed={picked("item", it.id)}
                onClick={() => setSel({ kind: "item", id: it.id })}
              >
                <span className="pixel shop-glyph">
                  <GameArt kind="item" id={it.id} scale={2} size={SHOP_CARD_CAST_BOX} alt="" fallback={it.glyph} className="shop-art-sprite" />
                </span>
                <span className="shop-card-text">
                  <span className="pixel shop-card-name">{it.name}</span>
                  <span className="term">{`possui: ${quantity(player, it.id)}`}</span>
                </span>
                <span className="pixel shop-price">{price(it.price)}</span>
              </button>
            ))}
          </div>
        );
      case "equip":
        return (
          <div className="shop-grid shop-grid-3">
            {catalog.gear.map((g) => (
              <button
                key={g.id}
                type="button"
                className="shop-card"
                data-card={g.id}
                aria-pressed={picked("gear", g.id)}
                onClick={() => setSel({ kind: "gear", id: g.id })}
              >
                <span className="pixel shop-glyph">
                  <GameArt kind="gear" id={g.id} scale={2} size={SHOP_CARD_CAST_BOX} alt="" fallback={g.glyph} className="shop-art-sprite" />
                </span>
                <span className="shop-card-text">
                  <span className="pixel shop-card-name">{g.name}</span>
                  <span className="term shop-bonus">{bonusShort(g.bonus)}</span>
                </span>
                <span className="pixel shop-status">{gearStatus(g)}</span>
              </button>
            ))}
          </div>
        );
      case "skins":
        return (
          <div className="shop-grid shop-grid-4">
            {catalog.skins.map((s) => (
              <button
                key={s.id}
                type="button"
                className="shop-card shop-skin"
                data-card={s.id}
                aria-pressed={picked("skin", s.id)}
                onClick={() => setSel({ kind: "skin", id: s.id })}
              >
                <CastSprite id={castHeroId(player.body, "idle")} alt="" height={THUMB_CAST_HEIGHT} className="shop-skin-sprite" skin={s.id} />
                <span className="pixel shop-card-name">{s.name}</span>
                <span className="term shop-bonus">{bonusShort(s.bonus)}</span>
                <span className="pixel shop-status">{skinStatus(s)}</span>
              </button>
            ))}
          </div>
        );
      case "estilos":
        return (
          <div className="shop-grid shop-grid-4">
            {looks.map((o) => (
              <button
                key={o.id}
                type="button"
                className="shop-card shop-skin shop-look"
                data-card={o.id}
                data-part={o.part}
                aria-pressed={picked("look", o.id)}
                onClick={() => setSel({ kind: "look", id: o.id })}
              >
                <div className="shop-look-frame">
                  <CastSprite
                    id={castLookId(o.id, player.body)}
                    alt={o.name}
                    height={THUMB_CAST_HEIGHT}
                    className="shop-skin-sprite shop-look-avatar"
                    skin={o.ramp ? undefined : player.skin}
                  />
                  {o.ramp && (
                    <span className="shop-look-swatch" aria-hidden="true">
                      {o.ramp.map((hex) => (
                        <span key={hex} style={{ background: hex }} />
                      ))}
                    </span>
                  )}
                </div>
                <span className="pixel shop-card-name">{o.name}</span>
                <span className="term shop-bonus">{partName(o.part)}</span>
                <span className="pixel shop-status">{lookStatus(o)}</span>
              </button>
            ))}
          </div>
        );
      case "forja":
        return (
          <div className="shop-grid shop-grid-3">
            {catalog.recipes.map((r) => {
              const out = output(r);
              return (
                <button
                  key={r.id}
                  type="button"
                  className="shop-card"
                  data-recipe={r.id}
                  aria-pressed={picked("recipe", r.id)}
                  onClick={() => setSel({ kind: "recipe", id: r.id })}
                >
                  <span className="pixel shop-glyph">
                    <GameArt kind={r.output.kind} id={r.output.id} scale={2} size={SHOP_CARD_CAST_BOX} alt="" fallback={out?.glyph ?? "?"} className="shop-art-sprite" />
                  </span>
                  <span className="shop-card-text">
                    <span className="pixel shop-card-name">{out?.name ?? r.output.id}</span>
                  </span>
                  <span className="pixel shop-status">{recipeStatus(r)}</span>
                </button>
              );
            })}
          </div>
        );
      default: {
        const unreachable: never = tab;
        return unreachable;
      }
    }
  }

  function detail() {
    if (sel.kind === "item") {
      const it = forSale.find((i) => i.id === sel.id);
      if (!it) return null;
      const afford = canPay(player, it.price);
      return (
        <>
          <span className="pixel shop-detail-glyph">
            <GameArt kind="item" id={it.id} scale={4} size={SHOP_DETAIL_CAST_BOX} alt="" fallback={it.glyph} className="shop-art-sprite" />
          </span>
          <span className="pixel shop-rarity">
            <RarityArt rarity={it.rarity} />
            {it.rarity}
          </span>
          <span className="pixel shop-detail-name">{it.name}</span>
          <span className="term shop-desc">{it.description}</span>
          <span className="term">{`você possui: ${quantity(player, it.id)} · custo: ${priceLong(it.price)}`}</span>
          <div className="shop-spacer" />
          <button type="button" className={`btn ${afford ? "btn-green" : "btn-locked"}`} disabled={pending || !afford}
            onClick={() => run(`/api/me/shop/items/${it.id}`, `+1 ${it.name}`)}>
            <ActionLabel label={afford ? "COMPRAR" : insufficient(it.price)} />
          </button>
        </>
      );
    }
    if (sel.kind === "recipe") return recipeDetail();
    if (sel.kind === "look") {
      const o = looks.find((x) => x.id === sel.id);
      return o ? lookDetail(o) : null;
    }
    if (sel.kind === "gear") {
      const g = catalog.gear.find((x) => x.id === sel.id)!;
      const owned = player.gear.includes(g.id);
      const equipped = isEquipped(player, g.id, g.slot);
      const afford = !!g.price && canPay(player, g.price);
      const label = equipped ? "EQUIPADO" : owned ? "EQUIPAR" : !g.price ? "SÓ NA FORJA" : afford ? "COMPRAR E EQUIPAR" : insufficient(g.price);
      const action = owned
        ? () => run(`/api/me/gear/${g.id}/equip`, "ITEM EQUIPADO")
        : () => run(`/api/me/shop/gear/${g.id}`, "ITEM COMPRADO E EQUIPADO");
      return (
        <>
          <span className="pixel shop-detail-glyph">
            <GameArt kind="gear" id={g.id} scale={4} size={SHOP_DETAIL_CAST_BOX} alt="" fallback={g.glyph} className="shop-art-sprite" />
          </span>
          <span className="pixel shop-rarity">
            <RarityArt rarity={g.rarity} />
            {`${g.rarity} · ${slotName(g.slot)}`}
          </span>
          <span className="pixel shop-detail-name">{g.name}</span>
          <span className="term shop-desc">{g.description}</span>
          <span className="term shop-bonus">{`bônus: ${bonusLong(g.bonus)}`}</span>
          <span className="term">{`custo: ${owned ? "já possui" : g.price ? priceLong(g.price) : "só na forja"}`}</span>
          {equipped && (
            <button type="button" className="btn btn-dark" disabled={pending}
              onClick={() => run(`/api/me/gear/${g.id}/unequip`, "ITEM REMOVIDO")}>
              REMOVER EQUIPAMENTO
            </button>
          )}
          <div className="shop-spacer" />
          <button type="button" className={`btn ${!equipped && (owned || afford) ? "btn-green" : "btn-locked"}`}
            disabled={pending || equipped || (!owned && !afford)} onClick={action}>
            <ActionLabel label={label} />
          </button>
        </>
      );
    }
    const s = catalog.skins.find((x) => x.id === sel.id)!;
    return skinDetail(s);
  }

  function recipeDetail() {
    const r = catalog.recipes.find((x) => x.id === sel.id);
    const out = r && output(r);
    if (!r || !out) return null;
    const st = forgeState(player, r);
    const gear = r.output.kind === "gear" ? (out as Gear) : null;
    const label = st.ready
      ? gear ? "FORJAR E EQUIPAR" : "FORJAR"
      : st.owned ? "JÁ POSSUI" : !st.materials ? "FALTAM MATERIAIS" : insufficient(r.price!);
    return (
      <>
        <span className="pixel shop-detail-glyph">
          <GameArt kind={r.output.kind} id={out.id} scale={4} size={SHOP_DETAIL_CAST_BOX} alt="" fallback={out.glyph} className="shop-art-sprite" />
        </span>
        <span className="pixel shop-rarity">
          <RarityArt rarity={out.rarity} />
          {out.rarity}
        </span>
        <span className="pixel shop-detail-name">{out.name}</span>
        <span className="term shop-desc">{out.description}</span>
        {gear && <span className="term shop-bonus">{`bônus: ${bonusLong(gear.bonus)}`}</span>}
        <ul className="forge-materials" aria-label="materiais">
          {r.ingredients.map((i) => (
            <li key={i.item} className="term">{`${itemName(i.item)} ${quantity(player, i.item)}/${i.quantity}`}</li>
          ))}
        </ul>
        {r.price && <span className="term">{`custo: ${priceLong(r.price)}`}</span>}
        <div className="shop-spacer" />
        <button type="button" className={`btn ${st.ready ? "btn-green" : "btn-locked"}`} disabled={pending || !st.ready}
          onClick={() => run(`/api/me/forge/${r.id}`, gear ? "ITEM FORJADO E EQUIPADO" : `+1 ${out.name}`)}>
          <ActionLabel label={label} />
        </button>
      </>
    );
  }

  function lookDetail(o: AvatarOption & { price: Price }) {
    const owned = player.looks.includes(o.id);
    const worn = player.appearance[o.part] === o.id;
    const afford = canPay(player, o.price);
    const label = worn ? "EM USO" : owned ? "USAR" : afford ? "COMPRAR E USAR" : insufficient(o.price);
    const action = owned
      ? () => run("/api/me/appearance", "VISUAL SALVO", () => put("/api/me/appearance", { appearance: { [o.part]: o.id } }))
      : () => run(`/api/me/shop/looks/${o.id}`, `${o.name} COMPRADO`);
    return (
      <>
        <div className="shop-look-stage">
          <CastSprite
            id={castLookId(o.id, player.body)}
            alt={o.name}
            height={PORTRAIT_CAST_HEIGHT}
            className="shop-detail-sprite shop-look-detail-avatar"
            skin={o.ramp ? undefined : player.skin}
          />
          {o.ramp && (
            <span className="shop-look-swatch shop-look-swatch-lg" aria-hidden="true">
              {o.ramp.map((hex) => (
                <span key={hex} style={{ background: hex }} />
              ))}
            </span>
          )}
        </div>
        <span className="pixel shop-rarity">{partName(o.part)}</span>
        <span className="pixel shop-detail-name">{o.name}</span>
        <span className="term shop-desc">
          {LOOK_DESC[o.part] ?? "Estilo extra para o seu dev. Compre e use quando quiser na Loja."}
        </span>
        <span className="term">{`custo: ${owned ? "já possui" : priceLong(o.price)}`}</span>
        <div className="shop-spacer" />
        <button type="button" className={`btn ${!worn && (owned || afford) ? "btn-green" : "btn-locked"}`}
          disabled={pending || worn || (!owned && !afford)} onClick={action}>
          <ActionLabel label={label} />
        </button>
      </>
    );
  }

  function skinDetail(s: Skin) {
    const owned = player.skins.includes(s.id);
    const worn = player.skin === s.id;
    const afford = canPay(player, s.price);
    const label = worn ? "EQUIPADA" : owned ? "EQUIPAR" : afford ? "COMPRAR E EQUIPAR" : insufficient(s.price);
    const action = owned
      ? () => run(`/api/me/skins/${s.id}/equip`, "SKIN EQUIPADA")
      : () => run(`/api/me/shop/skins/${s.id}`, "SKIN COMPRADA E EQUIPADA");
    return (
      <>
        <CastSprite id={castHeroId(player.body, "idle")} alt="" height={PORTRAIT_CAST_HEIGHT} className="shop-detail-sprite" skin={s.id} />
        <span className="pixel shop-rarity">
          <RarityArt rarity={s.rarity} />
          {s.rarity}
        </span>
        <span className="pixel shop-detail-name">{s.name}</span>
        <span className="term shop-desc">{s.description}</span>
        <span className="term shop-bonus">{`bônus: ${bonusLong(s.bonus)}`}</span>
        <span className="term">{`custo: ${owned ? "já possui" : priceLong(s.price)}`}</span>
        <div className="shop-spacer" />
        <button type="button" className={`btn ${!worn && (owned || afford) ? "btn-green" : "btn-locked"}`}
          disabled={pending || worn || (!owned && !afford)} onClick={action}>
          <ActionLabel label={label} />
        </button>
      </>
    );
  }
}

// A buy button carries the shop cart, a forge button the terminal (assets-apply assumptions: button icons).
function ActionLabel({ label }: { label: string }) {
  const icon = label.startsWith("COMPRAR") ? "shop" : label.startsWith("FORJAR") ? "build" : null;
  return (
    <>
      {icon && <GameArt kind="btn" id={icon} scale={1} alt="" fallback="" className="inline-icon" />}
      {label}
    </>
  );
}
