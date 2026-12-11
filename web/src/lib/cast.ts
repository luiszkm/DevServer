import type { CSSProperties } from "react";
import type { FxId } from "./battleFx";
import manifest from "../../cast/manifest.json";

export type CastItem = {
  id: string;
  src: string;
  w: number;
  h: number;
  frames: number;
  cellW: number;
  cellH: number;
  source: string;
};

const BY_ID = new Map((manifest.items as CastItem[]).map((item) => [item.id, item]));

export function castById(id: string): CastItem {
  const item = BY_ID.get(id);
  if (!item) throw new Error(`unknown cast ${id}`);
  return item;
}

/** Enemy ids that have a painted cast sprite (all 15 unique mobs & bosses). Anything else stays on `/art`. */
export const CAST_ENEMY: Record<string, string> = {
  slime: "enemy-slime",
  vila: "enemy-slime-dark",
  slime_verde: "enemy-slime-verde",
  floresta: "enemy-floresta",
  mercado: "enemy-mercado",
  caverna: "enemy-snake",
  monstro: "enemy-monstro",
  torre: "enemy-spider",
  nuvem: "enemy-nuvem",
  boss_vila: "enemy-boss-vila",
  boss_floresta: "enemy-boss-floresta",
  boss_mercado: "enemy-boss-mercado",
  boss_caverna: "enemy-boss-caverna",
  boss_torre: "enemy-boss-torre",
  boss_nuvem: "enemy-boss-nuvem",
};

/** Visual aura variant for bosses and elemental mobs (pure drop-shadow aura, preserving painted colors). */
export const CAST_ENEMY_VARIANT: Record<string, string> = {
  floresta: "wisp",
  mercado: "corrupt",
  nuvem: "spectral",
  boss_vila: "boss-crimson",
  boss_floresta: "boss-emerald",
  boss_mercado: "boss-quantum",
  boss_caverna: "boss-quantum",
  boss_torre: "boss-crimson",
  boss_nuvem: "boss-panic",
};

/** Fx ids that play a cast piece. `scan` and the rest stay on `/art/fx`. */
export const CAST_FX: Partial<Record<FxId, string>> = {
  slash: "fx-slash",
  impact: "fx-impact",
  code: "fx-code",
  bolt: "fx-bolt",
  heal: "fx-heal",
  shield: "fx-shield",
  data: "fx-data",
  ship: "fx-crit",
  glitch: "fx-glitch",
  earth: "fx-earth",
  ice: "fx-ice",
  arc: "fx-arc",
  vortex: "fx-vortex",
};

/** Shop item ids that have a painted cast sprite. Anything else stays on `/art`. */
export const CAST_ITEM: Record<string, string> = {
  sp_potion: "item-sp_potion",
  hp_potion: "item-hp_potion",
  xp_potion: "item-xp_potion",
  xp_elixir: "item-xp_elixir",
  boost_deploy: "item-boost_deploy",
  redesign_token: "item-redesign_token",
};

/** Gear ids that have a painted cast sprite. Anything else stays on `/art`. */
export const CAST_GEAR: Record<string, string> = {
  macbook: "gear-macbook",
  monitor: "gear-monitor",
  cafe: "gear-cafe",
  moletom: "gear-moletom",
  cadeira: "gear-cadeira",
  fone: "gear-fone",
  bone: "gear-bone",
  oculos_luz: "gear-oculos_luz",
  brinco_bit: "gear-brinco_bit",
  cracha: "gear-cracha",
  cinto_util: "gear-cinto_util",
  calca_cargo: "gear-calca_cargo",
  tenis_sprint: "gear-tenis_sprint",
  luvas_dev: "gear-luvas_dev",
  caneca_log: "gear-caneca_log",
  hoodie_trace: "gear-hoodie_trace",
  teclado_race: "gear-teclado_race",
};

export function castShopArtId(kind: "item" | "gear", id: string): string | null {
  return (kind === "item" ? CAST_ITEM[id] : CAST_GEAR[id]) ?? null;
}

/** Skill, base-command and class-special ids mapped to painted 2x WebP cast FX. */
export const CAST_SKILL: Record<string, string> = {
  // Base commands
  fix: "fx-slash",
  test: "fx-glitch",
  refactor: "fx-heal",
  plain: "fx-shield",
  // Class specials
  hot_reload: "fx-heal-crown",
  ship: "fx-crit",
  zero_downtime: "fx-shield-crown",
  monolito: "fx-vortex",
  // Frontend
  fe1: "fx-heal",
  fe2: "fx-code",
  fe3: "fx-heal-crown",
  fe4: "fx-shield",
  fe5: "fx-teleport",
  fe6: "fx-arc",
  fe7: "fx-ice",
  fe8: "fx-vortex",
  // Backend
  be1: "fx-slash",
  be2: "fx-data",
  be3: "fx-ice",
  be4: "fx-heal",
  be5: "fx-glitch",
  be6: "fx-bolt",
  be7: "fx-fire",
  be8: "fx-vortex",
  // DevOps
  do1: "fx-heal",
  do2: "fx-shield",
  do3: "fx-bolt",
  do4: "fx-heal-crown",
  do5: "fx-arc",
  do6: "fx-stealth",
  do7: "fx-shield-crown",
  do8: "fx-earth",
  // Fullstack
  fs1: "fx-heal",
  fs2: "fx-data",
  fs3: "fx-shield",
  fs4: "fx-arc",
  fs5: "fx-code",
  fs6: "fx-heal-crown",
  fs7: "fx-fire",
  fs8: "fx-impact",
};

export function castSkillArtId(id: string): string | null {
  return CAST_SKILL[id] ?? null;
}

/** Server rack component ids mapped to painted 2x WebP cast sprites. */
export const CAST_RACK: Record<string, string> = {
  cpu: "rack-cpu",
  ram: "rack-ram",
  ssd: "rack-ssd",
  cache: "rack-cache",
  lb: "rack-lb",
  gpu: "rack-gpu",
};

export function castRackArtId(id: string): string | null {
  return CAST_RACK[id] ?? null;
}

/** Office furniture/decor/tech/mascot ids mapped to painted 2x WebP cast sprites. */
export const CAST_OFFICE: Record<string, string> = {
  mesa: "office-mesa",
  cadeira_gamer: "office-cadeira_gamer",
  monitor: "office-monitor",
  laptop: "office-laptop",
  estante: "office-estante",
  sofa: "office-sofa",
  puff: "office-puff",
  cama: "office-cama",
  gaveteiro: "office-gaveteiro",
  prateleira: "office-prateleira",
  planta: "office-planta",
  luminaria: "office-luminaria",
  setup2: "gear-monitor",
  cafeteira: "gear-cafe",
  quadro: "office-quadro",
  poster: "office-poster",
  relogio: "office-relogio",
  trofeu: "office-trofeu",
  guitarra: "office-guitarra",
  estatua: "office-estatua",
  livros: "office-livros",
  almofada: "office-almofada",
  tapete: "office-tapete",
  caixa: "office-caixa",
  camiseta: "office-camiseta",
  boneco: "office-boneco",
  servidor: "office-servidor",
  pc: "office-pc",
  nas: "office-nas",
  router: "office-router",
  nuvem: "office-nuvem",
  painel: "office-painel",
  monitor_ops: "office-monitor_ops",
  rack: "office-rack",
  github: "office-github",
  python: "office-python",
  java: "office-java",
  go: "office-go",
  nodejs: "office-nodejs",
  react: "office-react",
  rust: "office-rust",
  docker: "office-docker",
};

/** Office layout template preview thumbnails. */
export const CAST_OFFICE_TEMPLATE: Record<string, string> = {
  basico: "office-template-basico",
  conforto: "office-template-conforto",
  profissional: "office-template-profissional",
  gamer: "office-template-gamer",
};

/** Notebook weapon rarity sprites (extracted from notebook_keyart.png). */
export const CAST_NOTEBOOK: Record<string, string> = {
  basico: "notebook-basico",
  raro: "notebook-raro",
  epico: "notebook-epico",
  lendario: "notebook-lendario",
};

/** Notebook hardware upgrade module icons (extracted from notebook_keyart.png). */
export const CAST_NBUP: Record<string, string> = {
  cpu_turbo: "nbup-cpu_turbo",
  bateria: "nbup-bateria",
  ssd_nvme: "nbup-ssd_nvme",
  rede_5g: "nbup-rede_5g",
};

/** Deploy pipeline type icons (2x WebP cast). */
export const CAST_DEPLOY: Record<string, string> = {
  backend: "deploy-backend",
  frontend: "deploy-frontend",
  mobile: "deploy-mobile",
  database: "deploy-database",
  microservices: "deploy-microservices",
};

/** Single source of truth: maps any GameArt `(kind, id)` to its 2x WebP cast id, or null for legacy `/art`. */
export function castArtId(kind: string, id: string): string | null {
  switch (kind) {
    case "item":
      return CAST_ITEM[id] ?? null;
    case "gear":
      return CAST_GEAR[id] ?? null;
    case "skill":
      return CAST_SKILL[id] ?? null;
    case "rack":
      return CAST_RACK[id] ?? null;
    case "office":
      return CAST_OFFICE[id] ?? null;
    case "deploy":
      return CAST_DEPLOY[id] ?? null;
    case "notebook":
      return CAST_NOTEBOOK[id] ?? null;
    case "nbup":
      return CAST_NBUP[id] ?? null;
    case "enemy":
      return CAST_ENEMY[id] ?? null;
    case "npc":
      return id === "dev" ? "npc-dev" : null;
    case "mob":
      return id === "robo" ? "mob-robo" : null;
    default:
      return null;
  }
}

export function castFxItem(fx: FxId): CastItem | null {
  const id = CAST_FX[fx];
  return id ? castById(id) : null;
}

/** Arena height for painted cast. Matches `.cast-sprite`, `.cast-strip` and `.battle-fx.cast-fx`. */
export const CAST_HEIGHT = 176;

/** Taller arena height for bosses (`boss: true`) so they tower over regular mobs. */
export const BOSS_CAST_HEIGHT = 216;

/** Map token height. Taller than the old 64px rig, still small enough to sit on a marker. */
export const MAP_CAST_HEIGHT = 96;

/** Painted hero in the HUD. */
export const HUD_CAST_HEIGHT = 64;

/** Painted hero on a shop card or a body button. */
export const THUMB_CAST_HEIGHT = 72;

/** Painted hero in a portrait: shop detail, avatar preview, onboarding, deploy. */
export const PORTRAIT_CAST_HEIGHT = 160;

/** Painted shopkeeper NPC height. */
export const SHOP_NPC_CAST_HEIGHT = 68;

/** Square bounding box for painted item/gear icons inside a shop card. */
export const SHOP_CARD_CAST_BOX = 44;

/** Square bounding box for painted item/gear icons inside the shop detail panel. */
export const SHOP_DETAIL_CAST_BOX = 100;

/** Square bounding boxes for painted skill icons across SkillsScene. */
export const SKILL_NODE_CAST_BOX = 42;
export const SKILL_DETAIL_CAST_BOX = 88;
export const SKILL_BASE_CAST_BOX = 28;
export const SKILL_SPECIAL_CAST_BOX = 36;

/** Square bounding box for painted rack component sprites and robot height in ServerScene. */
export const RACK_CAST_BOX = 42;
export const SERVER_ROBO_CAST_HEIGHT = 68;

/** Square bounding boxes for painted loadout skills and potions inside BattleScene. */
export const BATTLE_SKILL_CAST_BOX = 34;
export const BATTLE_POTION_CAST_BOX = 32;

/** Square bounding boxes for painted office items across catalog, detail, and room cells. */
export const OFFICE_CARD_CAST_BOX = 44;
export const OFFICE_DETAIL_CAST_BOX = 52;
export const OFFICE_CELL_CAST_BOX = 56;

/** Square bounding boxes for painted notebook weapon and upgrade icons. */
export const NOTEBOOK_STAGE_CAST_BOX = 152;
export const NOTEBOOK_UPGRADE_CAST_BOX = 44;
export const NOTEBOOK_AVATAR_CAST_BOX = 34;

/** Square bounding box for painted deploy pipeline icons. */
export const DEPLOY_TYPE_CAST_BOX = 36;

/** Height that fits a cast piece inside a square `box` (width <= box and height <= box). */
export function castFitHeight(id: string, box: number): number {
  const item = castById(id);
  const aspect = item.cellW / item.cellH;
  return aspect > 1 ? Math.max(1, Math.floor(box / aspect)) : box;
}

const ATTACK_BEATS = new Set(["lunge", "cast", "special"]);

/** Battle pose for a beat. A strike or a cast plays the attack strip; anything else holds idle. There is no jump sheet. */
export function castBattlePose(hero?: string): "idle" | "attack" {
  return hero && ATTACK_BEATS.has(hero) ? "attack" : "idle";
}

/** Map pose. Walking or a pending travel plays the walk strip. */
export function castMapPose(moving: boolean): "idle" | "walk" {
  return moving ? "walk" : "idle";
}

/** Painted hero for a body. Anything other than `feminino` uses the masculine sheets. */
export function castHeroId(body: string, pose: "idle" | "walk" | "run" | "attack" | "interact"): string {
  return `hero-${body === "feminino" ? "f" : "m"}-${pose}`;
}

const CAST_LOOK_SHARED: Record<string, string> = {
  hair_moicano: "look-hair-moicano",
  hair_topete: "look-hair-topete",
  hair_trancas: "look-hair-trancas",
  beard_lenhador: "look-beard-lenhador",
  glasses_cyber: "look-glasses-cyber",
  top_jaqueta: "look-top-jaqueta",
  laptop_gamer: "look-laptop-gamer",
};

const CAST_LOOK_BY_BODY: Record<string, string> = {
  hair_azul: "hair-azul",
  hair_rosa: "hair-rosa",
  hair_verde: "hair-verde",
};

/** High-density painted cast sprite for a shop avatar style option, falling back to the base hero sprite. */
export function castLookId(optionId: string, body: string): string {
  const shared = CAST_LOOK_SHARED[optionId];
  if (shared) return shared;
  const byBody = CAST_LOOK_BY_BODY[optionId];
  if (byBody) return `look-${body === "feminino" ? "f" : "m"}-${byBody}`;
  return castHeroId(body, "idle");
}

/** Display box for a cast piece at the arena height. */
export function castBox(item: CastItem, height = CAST_HEIGHT) {
  const aspect = item.cellW / item.cellH;
  return { height, width: Math.round(height * aspect), aspect };
}

export function castFxStyle(item: CastItem, height = CAST_HEIGHT): CSSProperties {
  const { aspect } = castBox(item, height);
  return {
    backgroundImage: `url(${item.src})`,
    ["--cast-aspect" as string]: String(aspect),
    ["--cast-frames" as string]: String(item.frames),
    ["--cast-shift" as string]: `${-height * aspect * item.frames}px`,
  };
}
