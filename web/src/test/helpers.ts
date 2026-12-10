import { vi } from "vitest";
import type { Catalog, Player, SkillLevel } from "@/lib/types";

function trail(region: string, enemies: [string, string, string, string, string]): Catalog["regions"][number]["path"] {
  return enemies.map((enemy, i) => ({ id: `${region}-${i + 1}`, enemy, ...(i === 4 ? { boss: true } : {}) }));
}

export const REGIONS: Catalog["regions"] = [
  { id: "vila", name: "VILA LOCALHOST", tag: "HUB", minLevel: 1, description: "hub", path: trail("vila", ["slime", "slime", "vila", "vila", "boss_vila"]) },
  { id: "floresta", name: "FLORESTA DE LOGS", tag: "EXPLORAR", minLevel: 1, description: "logs", path: trail("floresta", ["slime_verde", "slime_verde", "floresta", "floresta", "boss_floresta"]) },
  { id: "mercado", name: "MERCADO DE PACOTES", tag: "LOJA", minLevel: 2, description: "pacotes", path: trail("mercado", ["mercado", "mercado", "mercado", "mercado", "boss_mercado"]) },
  { id: "caverna", name: "CAVERNA DOS BUGS", tag: "COMBATE", minLevel: 5, description: "bugs", path: trail("caverna", ["monstro", "monstro", "caverna", "caverna", "boss_caverna"]) },
  { id: "torre", name: "TORRE DE DEPLOY", tag: "CHEFE", minLevel: 8, description: "torre", path: trail("torre", ["torre", "torre", "torre", "torre", "boss_torre"]) },
  { id: "nuvem", name: "PICOS DA NUVEM", tag: "ENDGAME", minLevel: 12, description: "nuvem", path: trail("nuvem", ["nuvem", "nuvem", "nuvem", "nuvem", "boss_nuvem"]) },
];

export const DEPLOY_TYPES: Catalog["deployTypes"] = [
  { id: "backend", name: "BACKEND", glyph: "$_" },
  { id: "frontend", name: "FRONTEND", glyph: "</>" },
  { id: "mobile", name: "MOBILE", glyph: "[]" },
  { id: "database", name: "BANCO DE DADOS", glyph: "##" },
  { id: "microservices", name: "MICROSSERVIÇOS", glyph: "::" },
];

export const DEPLOY_LEVELS: Catalog["deployLevels"] = [
  { level: 1, minLevel: 1, minutes: 15, xp: 80, coins: 40, gems: 0 },
  { level: 2, minLevel: 3, minutes: 30, xp: 150, coins: 70, gems: 1 },
  { level: 3, minLevel: 6, minutes: 60, xp: 260, coins: 110, gems: 2 },
  { level: 4, minLevel: 10, minutes: 180, xp: 420, coins: 180, gems: 4 },
  { level: 5, minLevel: 15, minutes: 360, xp: 700, coins: 300, gems: 8 },
];

const levels = (b: number): SkillLevel[] => [
  { cost: 1, bonus: b, scale: 100 },
  { cost: 2, bonus: Math.round(b * 1.5), scale: 125 },
  { cost: 3, bonus: b * 2, scale: 150 },
];

export const SKILL_TREES: Catalog["skillTrees"] = [
  { id: "frontend", name: "FRONTEND", class: "FRONTEND", role: "SUPORTE", nodes: [
    { id: "fe1", glyph: "</>", name: "HOTFIX DE CSS", description: "um ajuste de estilo que salva a sprint", bonus: { type: "sp" }, levels: levels(8) },
    { id: "fe2", glyph: "{}", name: "PAIR REVIEW", description: "dois olhos acham o bug mais rápido", bonus: { type: "hp" }, levels: levels(10) },
    { id: "fe3", glyph: "~", name: "DESIGN SYSTEM", description: "componentes prontos, menos retrabalho", bonus: { type: "sp" }, levels: levels(12) },
  ] },
  { id: "backend", name: "BACKEND", class: "BACKEND", role: "ATAQUE", nodes: [
    { id: "be1", glyph: "$_", name: "ENDPOINT", description: "uma rota direta ao ponto fraco", bonus: { type: "dmg" }, levels: levels(8) },
    { id: "be2", glyph: "[]", name: "QUERY PESADA", description: "um JOIN que derruba qualquer um", bonus: { type: "dmg" }, levels: levels(10) },
    { id: "be3", glyph: "##", name: "DEADLOCK", description: "trava o bug no lugar", bonus: { type: "dmg" }, levels: levels(12) },
    { id: "be4", glyph: "%", name: "CACHE HIT", description: "o cache quente devolve o fôlego", bonus: { type: "sp" }, levels: levels(8) },
    { id: "be5", glyph: "=>", name: "MIGRATION", description: "muda o schema e deixa a fraqueza à mostra", bonus: { type: "dmg" }, levels: levels(8) },
    { id: "be6", glyph: "&&", name: "THREAD POOL", description: "muitos golpes em paralelo", bonus: { type: "dmg" }, levels: levels(10) },
    { id: "be7", glyph: "!!", name: "HOT PATH", description: "otimiza o caminho quente e aguenta a carga", bonus: { type: "hp" }, levels: levels(10) },
  ] },
  { id: "devops", name: "DEVOPS", class: "DEVOPS", role: "DEFESA", nodes: [
    { id: "do1", glyph: ">_", name: "HEALTHCHECK", description: "sabe quando algo vai cair", bonus: { type: "hp" }, levels: levels(15) },
    { id: "do2", glyph: "::", name: "FIREWALL", description: "bloqueia o tráfego malicioso", bonus: { type: "hp" }, levels: levels(12) },
    { id: "do3", glyph: "^", name: "CIRCUIT BREAKER", description: "corta a falha antes que ela se espalhe", bonus: { type: "hp" }, levels: levels(18) },
  ] },
  { id: "fullstack", name: "FULLSTACK", class: "FULLSTACK", role: "HÍBRIDO", nodes: [
    { id: "fs1", glyph: "</>", name: "SNACK DE CSS", description: "um lanche rápido entre deploys", bonus: { type: "sp" }, levels: levels(6) },
    { id: "fs2", glyph: "$_", name: "SCRIPT", description: "automatiza o golpe", bonus: { type: "dmg" }, levels: levels(6) },
    { id: "fs3", glyph: "::", name: "PAGER", description: "acorda na hora certa", bonus: { type: "hp" }, levels: levels(10) },
  ] },
];

export const ENEMIES: Catalog["enemies"] = [
  { id: "vila", region: "vila", name: "NULL SLIME", level: 3, hp: 60, sp: 50, weakness: "null-check", drop: "null_shard", glyph: "(0x0)" },
  { id: "slime", region: "vila", name: "SLIME DE CACHE", level: 2, hp: 45, sp: 40, weakness: "cache invalidado", drop: "null_shard", glyph: "(o.o)" },
  { id: "floresta", region: "floresta", name: "LOG WISP", level: 5, hp: 70, sp: 55, weakness: "referência circular", drop: "log_essence", glyph: "(~.~)" },
  { id: "slime_verde", region: "floresta", name: "SLIME DE LOG", level: 4, hp: 55, sp: 45, weakness: "log rotacionado", drop: "log_essence", glyph: "(-.-)" },
  { id: "boss_floresta", region: "floresta", name: "LOG INFINITO", level: 7, hp: 110, sp: 75, weakness: "tail -f", drop: "log_essence", glyph: "LOG~", boss: true },
];

export const COMMANDS: Catalog["commands"] = [
  { id: "fix", label: "FIX", hint: "corrige o bug", cost: 10, damage: [14, 20] },
  { id: "test", label: "TEST", hint: "expõe a fraqueza", cost: 8, exposesWeakness: true },
  { id: "refactor", label: "REFACTOR", hint: "recupera 18 HP", cost: 14, heal: 18 },
  { id: "plain", label: "PLAIN", hint: "defende e recupera 3 SP", cost: 0, shield: true, spGain: 3 },
  { id: "fe1", label: "</> HOTFIX", hint: "cura 26 HP", cost: 12, heal: 26, skill: "fe1" },
  { id: "be1", label: "$_ ENDPOINT", hint: "golpe forte · 18-24 dano", cost: 12, damage: [18, 24], skill: "be1" },
  { id: "be2", label: "[] QUERY", hint: "query pesada · 24-32", cost: 16, damage: [24, 32], skill: "be2" },
  { id: "hot_reload", label: "HOT RELOAD", hint: "especial · 40 dano, cura 60 HP e recupera 50 SP", cost: 0, damage: [40, 40], heal: 60, spGain: 50, limit: true, class: "FRONTEND" },
  { id: "ship", label: "SHIP IT", hint: "o deploy que resolve · 80 dano", cost: 0, damage: [80, 80], limit: true, class: "BACKEND" },
  { id: "rollback", label: "ROLLBACK", hint: "volta para o mapa", cost: 0, flee: true },
];

export const ITEMS: Catalog["items"] = [
  { id: "null_shard", name: "FRAGMENTO NULL", glyph: "0x0", rarity: "COMUM", description: "resto de slime" },
  { id: "log_essence", name: "ESSÊNCIA DE LOG", glyph: "</>", rarity: "COMUM", description: "resto de wisp" },
  { id: "corrupt_dep", name: "DEPENDÊNCIA CORROMPIDA", glyph: "!pkg", rarity: "INCOMUM", description: "resto de pacote" },
  { id: "wild_trace", name: "STACK TRACE SELVAGEM", glyph: "{!}", rarity: "INCOMUM", description: "resto de exceção" },
  { id: "race_core", name: "NÚCLEO DE CONCORRÊNCIA", glyph: "//", rarity: "RARO", description: "resto de race" },
  { id: "memory_crystal", name: "CRISTAL DE MEMÓRIA", glyph: "^^", rarity: "LENDÁRIO", description: "resto de leak" },
  { id: "sp_potion", name: "POÇÃO DE CACHE", glyph: "++", rarity: "COMUM", description: "30 SP", restore: { stat: "sp", amount: 30 }, price: { currency: "gems", amount: 15 } },
  { id: "hp_potion", name: "POÇÃO DE MEMÓRIA", glyph: "HP+", rarity: "COMUM", description: "40 HP", restore: { stat: "hp", amount: 40 }, price: { currency: "gems", amount: 12 } },
  { id: "xp_potion", name: "POÇÃO DE XP", glyph: "XP+", rarity: "COMUM", description: "+150 XP", xp: 150, price: { currency: "coins", amount: 120 } },
  { id: "xp_elixir", name: "ELIXIR DE XP", glyph: "XP++", rarity: "RARO", description: "+500 XP", xp: 500, price: { currency: "gems", amount: 50 } },
  { id: "boost_deploy", name: "ACELERADOR DE DEPLOY", glyph: ">>", rarity: "COMUM", description: "-15 min", price: { currency: "gems", amount: 35 } },
  { id: "redesign_token", name: "TOKEN DE REDESIGN", glyph: "<~>", rarity: "RARO", description: "Abre o editor visual do avatar. Trocar o corpo (masculino/feminino) consome 1 token.", price: { currency: "gems", amount: 100 } },
];

export const GEAR_SLOTS: Catalog["gearSlots"] = [
  { id: "cabeca", name: "CABEÇA" },
  { id: "oculos", name: "ÓCULOS" },
  { id: "brinco", name: "BRINCO" },
  { id: "colar", name: "COLAR" },
  { id: "torso", name: "TORSO" },
  { id: "cinto", name: "CINTO" },
  { id: "pernas", name: "PERNAS" },
  { id: "pe", name: "PÉ" },
  { id: "maos", name: "MÃOS" },
  { id: "acessorio", name: "ACESSÓRIO" },
  { id: "bebida", name: "BEBIDA" },
];

export const GEAR: Catalog["gear"] = [
  { id: "macbook", name: "MACBOOK PRO", glyph: "[Mac]", slot: "acessorio", rarity: "RARO", description: "compila sem travar", price: { currency: "gems", amount: 120 }, bonus: { type: "dmg", amount: 8 } },
  { id: "monitor", name: "MONITOR ULTRAWIDE", glyph: "[==]", slot: "acessorio", rarity: "LENDÁRIO", description: "mais tela", price: { currency: "gems", amount: 200 }, bonus: { type: "sp", amount: 20 } },
  { id: "cafe", name: "CAFÉ EXPRESSO", glyph: "{C}", slot: "bebida", rarity: "COMUM", description: "cafeína", price: { currency: "coins", amount: 50 }, bonus: { type: "sp", amount: 12 } },
  { id: "moletom", name: "MOLETOM CONFORTÁVEL", glyph: "[[]]", slot: "torso", rarity: "COMUM", description: "conforto", price: { currency: "coins", amount: 70 }, bonus: { type: "hp", amount: 15 }, look: { part: "top", option: "top_moletom_gear" } },
  { id: "cadeira", name: "CADEIRA ERGONÔMICA", glyph: "[|]", slot: "torso", rarity: "RARO", description: "postura", price: { currency: "gems", amount: 150 }, bonus: { type: "hp", amount: 30 } },
  { id: "fone", name: "FONE COM CANCELAMENTO", glyph: "((o))", slot: "acessorio", rarity: "INCOMUM", description: "foco", price: { currency: "gems", amount: 90 }, bonus: { type: "dmg", amount: 6 } },
  { id: "bone", name: "BONÉ DE HACKATHON", glyph: "[^]", slot: "cabeca", rarity: "COMUM", description: "brinde", price: { currency: "coins", amount: 60 }, bonus: { type: "hp", amount: 10 } },
  { id: "oculos_luz", name: "ÓCULOS ANTI LUZ AZUL", glyph: "(oo)", slot: "oculos", rarity: "INCOMUM", description: "enxerga o bug", price: { currency: "gems", amount: 50 }, bonus: { type: "dmg", amount: 4 } },
  { id: "brinco_bit", name: "BRINCO DE BIT", glyph: "o1", slot: "brinco", rarity: "INCOMUM", description: "binário", price: { currency: "gems", amount: 40 }, bonus: { type: "sp", amount: 8 } },
  { id: "cracha", name: "CRACHÁ DE ACESSO", glyph: "[ID]", slot: "colar", rarity: "COMUM", description: "acesso", price: { currency: "coins", amount: 80 }, bonus: { type: "hp", amount: 12 } },
  { id: "cinto_util", name: "CINTO DE UTILIDADES", glyph: "[=]", slot: "cinto", rarity: "INCOMUM", description: "ferramentas", price: { currency: "coins", amount: 110 }, bonus: { type: "sp", amount: 10 } },
  { id: "calca_cargo", name: "CALÇA CARGO", glyph: "||", slot: "pernas", rarity: "COMUM", description: "bolsos", price: { currency: "coins", amount: 90 }, bonus: { type: "hp", amount: 18 } },
  { id: "tenis_sprint", name: "TÊNIS DE SPRINT", glyph: "_/>", slot: "pe", rarity: "COMUM", description: "prazo", price: { currency: "coins", amount: 70 }, bonus: { type: "sp", amount: 6 } },
  { id: "luvas_dev", name: "LUVAS SEM DEDO", glyph: "[m]", slot: "maos", rarity: "RARO", description: "digitação", price: { currency: "gems", amount: 100 }, bonus: { type: "dmg", amount: 7 } },
  // Copied by value from api/catalog/shop.json (forge C29 asserts the same values).
  { id: "caneca_log", name: "CANECA DE LOGS", glyph: "[u]", slot: "bebida", rarity: "INCOMUM", description: "Café coado no filtro de stack trace.", bonus: { type: "sp", amount: 16 } },
  { id: "hoodie_trace", name: "MOLETOM STACK TRACE", glyph: "{#}", slot: "torso", rarity: "RARO", description: "Cada linha do erro costurada à mão.", bonus: { type: "hp", amount: 36 }, look: { part: "top", option: "top_hoodie_trace" } },
  { id: "teclado_race", name: "TECLADO RACE CONDITION", glyph: "[kbd]", slot: "acessorio", rarity: "LENDÁRIO", description: "As teclas chegam antes de você apertar.", bonus: { type: "dmg", amount: 12 } },
];

export const SKINS: Catalog["skins"] = [
  { id: "default", name: "DEV PADRÃO", rarity: "PADRÃO", description: "visual clássico", palette: {}, price: { currency: "gems", amount: 0 }, bonus: null },
  { id: "neon", name: "DEV NEON", rarity: "INCOMUM", description: "ciano", palette: {tone: ["#1a6a70", "#2a9aa0", "#5ad2d2", "#a0f4f0"], hairColor: ["#6a1a4a", "#9c2a6c", "#d04a98", "#f080c0"], eyes: ["#0c3060", "#1450a0", "#2a78d0", "#62a8f0"]}, price: { currency: "gems", amount: 60 }, bonus: { type: "dmg", amount: 5 } },
  { id: "shadow", name: "DEV SOMBRIO", rarity: "RARO", description: "roxa", palette: {tone: ["#3a2a5a", "#54407e", "#7058a2", "#9478c4"], hairColor: ["#0c0818", "#1a1030", "#2a1c48", "#3e2c66"], eyes: ["#2e3640", "#4a5460", "#6c7884", "#98a4b0"]}, price: { currency: "gems", amount: 80 }, bonus: { type: "sp", amount: 10 } },
  { id: "golden", name: "DEV DOURADO", rarity: "LENDÁRIO", description: "dourada", palette: {tone: ["#886018", "#c08c20", "#f0c040", "#fce484"], hairColor: ["#a08a50", "#c8b070", "#e8d498", "#fff4c8"], eyes: ["#6a4210", "#946018", "#be8424", "#e0aa40"]}, price: { currency: "gems", amount: 150 }, bonus: { type: "hp", amount: 20 } },
];

// Copied by value from api/catalog/office.json (api C1 and C2 of office-keyart assert the same values).
export const OFFICE: Catalog["office"] = {
  zones: [
    { id: "mesa", name: "MESA", cells: 1 },
    { id: "cadeira", name: "CADEIRA", cells: 1 },
    { id: "notebook", name: "NOTEBOOK", cells: 1 },
    { id: "monitor", name: "MONITORES", cells: 3 },
    { id: "mesa_item", name: "NA MESA", cells: 2 },
    { id: "quadro", name: "QUADROS", cells: 6 },
    { id: "planta", name: "PLANTAS", cells: 4 },
    { id: "sofa", name: "SOFÁ", cells: 1 },
    { id: "tapete", name: "TAPETE", cells: 1 },
    { id: "estante", name: "ESTANTE", cells: 2 },
    { id: "decor", name: "DECORAÇÃO", cells: 3 },
    { id: "tech", name: "TECH", cells: 2 },
    { id: "mascote", name: "MASCOTES", cells: 2 },
  ],
  categories: [
    { id: "moveis", name: "MÓVEIS" },
    { id: "decoracoes", name: "DECORAÇÕES" },
    { id: "tecnologias", name: "TECNOLOGIAS" },
    { id: "mascotes", name: "MASCOTES" },
  ],
  furniture: [
    { id: "mesa", category: "moveis", name: "MESA EM L", glyph: "[==]", color: "#ffc93c", zone: "mesa", price: { currency: "coins", amount: 60 }, comfort: 8, bonus: { type: "xp", amount: 3 }, description: "Espaço para dois monitores e o café." },
    { id: "cadeira_gamer", category: "moveis", name: "CADEIRA GAMER", glyph: "[|]", color: "#e05252", zone: "cadeira", price: { currency: "gems", amount: 40 }, comfort: 10, bonus: { type: "spregen", amount: 1 }, description: "Plantão de madrugada sem dor nas costas." },
    { id: "monitor", category: "moveis", name: "MONITOR", glyph: "[_]", color: "#45b7ff", zone: "monitor", price: { currency: "gems", amount: 30 }, comfort: 6, bonus: { type: "deploy", amount: 2 }, description: "Terminal verde sempre aberto no log." },
    { id: "laptop", category: "moveis", name: "LAPTOP", glyph: "[.]", color: "#dbeeff", zone: "notebook", price: { currency: "coins", amount: 80 }, comfort: 5, bonus: { type: "xp", amount: 2 }, description: "Codar no sofá também conta." },
    { id: "estante", category: "moveis", name: "ESTANTE DE LIVROS", glyph: "|||", color: "#b46cf0", zone: "estante", price: { currency: "coins", amount: 45 }, comfort: 6, bonus: { type: "xp", amount: 2 }, description: "Documentação que ninguém lê, mas inspira." },
    { id: "sofa", category: "moveis", name: "SOFÁ", glyph: "(==)", color: "#45b7ff", zone: "sofa", price: { currency: "coins", amount: 90 }, comfort: 12, bonus: { type: "spregen", amount: 1 }, description: "Pausa estratégica entre dois bugs." },
    { id: "puff", category: "moveis", name: "PUFF", glyph: "()", color: "#8b6cf0", zone: "sofa", price: { currency: "coins", amount: 40 }, comfort: 7, bonus: null, description: "Afunda e esquece o sprint." },
    { id: "cama", category: "moveis", name: "CAMA", glyph: "[~~]", color: "#45b7ff", zone: "sofa", price: { currency: "coins", amount: 120 }, comfort: 14, bonus: { type: "spregen", amount: 2 }, description: "Dormir também é refatorar o cérebro." },
    { id: "gaveteiro", category: "moveis", name: "GAVETEIRO", glyph: "[=]", color: "#8fc3e8", zone: "estante", price: { currency: "coins", amount: 35 }, comfort: 4, bonus: null, description: "Cabos, adaptadores e um HD antigo." },
    { id: "prateleira", category: "moveis", name: "PRATELEIRA", glyph: "_=_", color: "#ffc93c", zone: "quadro", price: { currency: "coins", amount: 30 }, comfort: 4, bonus: { type: "xp", amount: 1 }, description: "Livros e plantinhas ao alcance da mão." },
    { id: "planta", category: "moveis", name: "PLANTA DE CANTO", glyph: "^", color: "#6bd425", zone: "planta", price: { currency: "coins", amount: 25 }, comfort: 5, bonus: null, description: "Oxigênio e um pouco de sanidade." },
    { id: "luminaria", category: "moveis", name: "LUMINÁRIA", glyph: "/\\", color: "#ffc93c", zone: "decor", price: { currency: "coins", amount: 25 }, comfort: 5, bonus: null, description: "Luz quente para o turno da noite." },
    { id: "setup2", category: "moveis", name: "SETUP 2 TELAS", glyph: "][", color: "#45b7ff", zone: "monitor", price: { currency: "gems", amount: 90 }, comfort: 14, bonus: { type: "deploy", amount: 5 }, description: "Build de um lado, log do outro." },
    { id: "cafeteira", category: "moveis", name: "CAFETEIRA", glyph: "{C}", color: "#ffc93c", zone: "mesa_item", price: { currency: "coins", amount: 55 }, comfort: 7, bonus: { type: "spregen", amount: 2 }, description: "Combustível renovável do dev." },
    { id: "quadro", category: "decoracoes", name: "QUADRO", glyph: "</>", color: "#6bd425", zone: "quadro", price: { currency: "coins", amount: 20 }, comfort: 3, bonus: null, description: "A tag que resume a carreira." },
    { id: "poster", category: "decoracoes", name: "PÔSTER RETRÔ", glyph: "[#]", color: "#ffc93c", zone: "quadro", price: { currency: "coins", amount: 20 }, comfort: 4, bonus: null, description: "Key art do DevServer emoldurada." },
    { id: "relogio", category: "decoracoes", name: "RELÓGIO", glyph: "(o)", color: "#dbeeff", zone: "quadro", price: { currency: "coins", amount: 30 }, comfort: 3, bonus: { type: "deploy", amount: 1 }, description: "Lembra que o deploy é às cinco." },
    { id: "trofeu", category: "decoracoes", name: "TROFÉU", glyph: "\\Y/", color: "#ffc93c", zone: "mesa_item", price: { currency: "gems", amount: 25 }, comfort: 6, bonus: { type: "xp", amount: 2 }, description: "Primeiro lugar no hackathon." },
    { id: "guitarra", category: "decoracoes", name: "GUITARRA", glyph: "-o", color: "#e0873c", zone: "decor", price: { currency: "coins", amount: 70 }, comfort: 8, bonus: { type: "spregen", amount: 1 }, description: "Um riff enquanto o build roda." },
    { id: "estatua", category: "decoracoes", name: "ESTÁTUA", glyph: "[R]", color: "#8fc3e8", zone: "mesa_item", price: { currency: "gems", amount: 30 }, comfort: 7, bonus: null, description: "O robô que guarda o repositório." },
    { id: "livros", category: "decoracoes", name: "LIVROS", glyph: "|||", color: "#b46cf0", zone: "estante", price: { currency: "coins", amount: 20 }, comfort: 3, bonus: { type: "xp", amount: 1 }, description: "Clean Code, SICP e um mangá." },
    { id: "almofada", category: "decoracoes", name: "ALMOFADA", glyph: "<>", color: "#b46cf0", zone: "decor", price: { currency: "coins", amount: 15 }, comfort: 3, bonus: null, description: "Macia o bastante para um cochilo." },
    { id: "tapete", category: "decoracoes", name: "TAPETE PIXELADO", glyph: "##", color: "#8b6cf0", zone: "tapete", price: { currency: "coins", amount: 30 }, comfort: 4, bonus: null, description: "Aquece a sala e abafa o teclado." },
    { id: "caixa", category: "decoracoes", name: "CAIXA", glyph: "[x]", color: "#e0873c", zone: "decor", price: { currency: "coins", amount: 10 }, comfort: 1, bonus: null, description: "Mudança que nunca foi desempacotada." },
    { id: "camiseta", category: "decoracoes", name: "CAMISETA", glyph: "T", color: "#6bd425", zone: "quadro", price: { currency: "coins", amount: 25 }, comfort: 3, bonus: null, description: "Brinde da conferência, emoldurado." },
    { id: "boneco", category: "decoracoes", name: "BONECO", glyph: "@", color: "#8b6cf0", zone: "mesa_item", price: { currency: "coins", amount: 35 }, comfort: 4, bonus: null, description: "Colecionável de edição limitada." },
    { id: "neon", category: "decoracoes", name: "LETREIRO NEON", glyph: "~~", color: "#45b7ff", zone: "quadro", price: { currency: "gems", amount: 35 }, comfort: 12, bonus: null, description: "IT WORKS ON MY MACHINE em ciano." },
    { id: "kanban", category: "decoracoes", name: "QUADRO KANBAN", glyph: "[+]", color: "#dbeeff", zone: "quadro", price: { currency: "coins", amount: 50 }, comfort: 5, bonus: { type: "xp", amount: 2 }, description: "Post-its que viram sprint." },
    { id: "janela", category: "decoracoes", name: "JANELA COM VISTA", glyph: "[/]", color: "#8fc3e8", zone: "quadro", price: { currency: "gems", amount: 60 }, comfort: 15, bonus: null, description: "Luz natural entre dois deploys." },
    { id: "servidor", category: "tecnologias", name: "SERVIDOR", glyph: "[::]", color: "#6bd425", zone: "tech", price: { currency: "gems", amount: 80 }, comfort: 8, bonus: { type: "deploy", amount: 5 }, description: "LEDs verdes, uptime de respeito." },
    { id: "pc", category: "tecnologias", name: "PC", glyph: "[#]", color: "#45b7ff", zone: "tech", price: { currency: "coins", amount: 150 }, comfort: 7, bonus: { type: "deploy", amount: 3 }, description: "Compila o monorepo sem suar." },
    { id: "nas", category: "tecnologias", name: "NAS", glyph: "[:]", color: "#8fc3e8", zone: "tech", price: { currency: "gems", amount: 50 }, comfort: 5, bonus: { type: "deploy", amount: 3 }, description: "Backup de tudo, até dos memes." },
    { id: "router", category: "tecnologias", name: "ROUTER", glyph: "-^-", color: "#45b7ff", zone: "mesa_item", price: { currency: "coins", amount: 60 }, comfort: 4, bonus: { type: "deploy", amount: 2 }, description: "Wi-Fi que alcança a cozinha." },
    { id: "nuvem", category: "tecnologias", name: "NUVEM", glyph: "~o~", color: "#45b7ff", zone: "quadro", price: { currency: "gems", amount: 45 }, comfort: 10, bonus: { type: "deploy", amount: 3 }, description: "Letreiro neon do deploy na nuvem." },
    { id: "painel", category: "tecnologias", name: "PAINEL", glyph: "[/\\]", color: "#6bd425", zone: "quadro", price: { currency: "gems", amount: 55 }, comfort: 6, bonus: { type: "xp", amount: 3 }, description: "Métricas ao vivo na parede." },
    { id: "monitor_ops", category: "tecnologias", name: "MONITORAMENTO", glyph: "[~]", color: "#45b7ff", zone: "monitor", price: { currency: "gems", amount: 40 }, comfort: 5, bonus: { type: "deploy", amount: 2 }, description: "Gráfico subindo, alerta calado." },
    { id: "rack", category: "tecnologias", name: "RACK CASEIRO", glyph: "::", color: "#6bd425", zone: "tech", price: { currency: "gems", amount: 70 }, comfort: 9, bonus: { type: "deploy", amount: 6 }, description: "Servidor local zumbindo no canto." },
    { id: "github", category: "mascotes", name: "GITHUB", glyph: "=^.^=", color: "#dbeeff", zone: "mascote", price: { currency: "gems", amount: 50 }, comfort: 10, bonus: { type: "xp", amount: 3 }, description: "Mascote que revisa seus PRs." },
    { id: "python", category: "mascotes", name: "PYTHON", glyph: "~S~", color: "#ffc93c", zone: "mascote", price: { currency: "gems", amount: 50 }, comfort: 10, bonus: { type: "xp", amount: 3 }, description: "Indentação impecável." },
    { id: "java", category: "mascotes", name: "JAVA", glyph: "{J}", color: "#e05252", zone: "mascote", price: { currency: "gems", amount: 45 }, comfort: 9, bonus: { type: "spregen", amount: 1 }, description: "Verboso, mas nunca te abandona." },
    { id: "go", category: "mascotes", name: "GO", glyph: "(G)", color: "#45b7ff", zone: "mascote", price: { currency: "gems", amount: 50 }, comfort: 10, bonus: { type: "deploy", amount: 3 }, description: "Goroutines correndo pela sala." },
    { id: "nodejs", category: "mascotes", name: "NODE.JS", glyph: "{N}", color: "#6bd425", zone: "mascote", price: { currency: "gems", amount: 45 }, comfort: 9, bonus: { type: "spregen", amount: 1 }, description: "Assíncrono até no abraço." },
    { id: "react", category: "mascotes", name: "REACT", glyph: "(*)", color: "#45b7ff", zone: "mascote", price: { currency: "gems", amount: 45 }, comfort: 9, bonus: { type: "xp", amount: 2 }, description: "Re-renderiza a sala com estilo." },
    { id: "rust", category: "mascotes", name: "RUST", glyph: "}R{", color: "#e05252", zone: "mascote", price: { currency: "gems", amount: 55 }, comfort: 10, bonus: { type: "spregen", amount: 2 }, description: "O borrow checker aprova." },
    { id: "docker", category: "mascotes", name: "DOCKER", glyph: "[W]", color: "#45b7ff", zone: "mascote", price: { currency: "gems", amount: 55 }, comfort: 10, bonus: { type: "deploy", amount: 4 }, description: "Leva a sala inteira num contêiner." },
  ],
  levels: [
    { min: 0, name: "CANTINHO" },
    { min: 30, name: "HOME OFFICE" },
    { min: 70, name: "ESTÚDIO" },
    { min: 120, name: "LAB DEV" },
    { min: 180, name: "SEDE DEVSERVE" },
  ],
  lights: [
    { id: "natural", name: "NATURAL", comfort: 0 },
    { id: "quente", name: "LUZ QUENTE", comfort: 30 },
    { id: "noite", name: "NOITE", comfort: 70 },
    { id: "neon", name: "NEON", comfort: 120 },
  ],
  templates: [
    { id: "basico", name: "BÁSICO", description: "Mesa, laptop e o essencial para começar.", pieces: [{ zone: "quadro", position: 2, furniture: "quadro" }, { zone: "quadro", position: 4, furniture: "relogio" }, { zone: "planta", position: 0, furniture: "planta" }, { zone: "mesa", position: 0, furniture: "mesa" }, { zone: "notebook", position: 0, furniture: "laptop" }, { zone: "decor", position: 0, furniture: "luminaria" }, { zone: "tapete", position: 0, furniture: "tapete" }] },
    { id: "conforto", name: "CONFORTO", description: "Sofá, estante e luz de fim de tarde.", pieces: [{ zone: "quadro", position: 0, furniture: "prateleira" }, { zone: "quadro", position: 2, furniture: "quadro" }, { zone: "quadro", position: 3, furniture: "janela" }, { zone: "estante", position: 0, furniture: "estante" }, { zone: "sofa", position: 0, furniture: "sofa" }, { zone: "decor", position: 0, furniture: "luminaria" }, { zone: "mesa", position: 0, furniture: "mesa" }, { zone: "planta", position: 0, furniture: "planta" }, { zone: "tapete", position: 0, furniture: "tapete" }, { zone: "decor", position: 1, furniture: "almofada" }] },
    { id: "profissional", name: "PROFISSIONAL", description: "Servidores, kanban e duas telas.", pieces: [{ zone: "quadro", position: 2, furniture: "kanban" }, { zone: "quadro", position: 3, furniture: "janela" }, { zone: "quadro", position: 5, furniture: "painel" }, { zone: "tech", position: 0, furniture: "servidor" }, { zone: "tech", position: 1, furniture: "rack" }, { zone: "mesa", position: 0, furniture: "mesa" }, { zone: "monitor", position: 0, furniture: "setup2" }, { zone: "mesa_item", position: 0, furniture: "cafeteira" }, { zone: "planta", position: 0, furniture: "planta" }, { zone: "tapete", position: 0, furniture: "tapete" }, { zone: "cadeira", position: 0, furniture: "cadeira_gamer" }] },
    { id: "gamer", name: "GAMER", description: "Neon, PC parrudo e cadeira gamer.", pieces: [{ zone: "quadro", position: 2, furniture: "neon" }, { zone: "quadro", position: 3, furniture: "nuvem" }, { zone: "quadro", position: 4, furniture: "poster" }, { zone: "tech", position: 0, furniture: "pc" }, { zone: "mesa_item", position: 0, furniture: "router" }, { zone: "monitor", position: 0, furniture: "setup2" }, { zone: "mesa_item", position: 1, furniture: "boneco" }, { zone: "sofa", position: 0, furniture: "puff" }, { zone: "decor", position: 1, furniture: "guitarra" }, { zone: "cadeira", position: 0, furniture: "cadeira_gamer" }, { zone: "tapete", position: 0, furniture: "tapete" }] },
  ],
  maxDeployCut: 40,
};

/** An office with the given cells filled: room({ mesa: { 0: "mesa" }, quadro: { 1: "neon" } }). */
export function room(filled: Record<string, Record<number, string>> = {}): Player["office"] {
  const out: Player["office"] = {};
  for (const z of OFFICE.zones) {
    const cells = filled[z.id] ?? {};
    out[z.id] = Array.from({ length: z.cells }, (_, i) => cells[i] ?? null);
  }
  return out;
}

// Copied by value from api/catalog/rack.json (api C1 asserts the same values).
export const RACK: Catalog["rack"] = {
  slots: 6,
  stats: [
    { id: "power", name: "POWER", color: "#45b7ff", base: 20, max: 100, step: 10, bonus: "dmg" },
    { id: "ram", name: "RAM", color: "#6bd425", base: 15, max: 100, step: 5, bonus: "sp" },
    { id: "uptime", name: "UPTIME", color: "#ffc93c", base: 60, max: 99, step: 1, bonus: "coins" },
  ],
  components: [
    { id: "cpu", name: "CPU 8-CORE", glyph: "::", color: "#45b7ff", price: { currency: "coins", amount: 80 }, effects: [{ stat: "power", amount: 25 }] },
    { id: "ram", name: "RAM 32GB", glyph: "[]", color: "#6bd425", price: { currency: "coins", amount: 60 }, effects: [{ stat: "ram", amount: 30 }] },
    { id: "ssd", name: "SSD NVME", glyph: "=", color: "#ffc93c", price: { currency: "coins", amount: 70 }, effects: [{ stat: "power", amount: 12 }, { stat: "uptime", amount: 8 }] },
    { id: "cache", name: "CACHE REDIS", glyph: "~", color: "#e05252", price: { currency: "coins", amount: 90 }, effects: [{ stat: "power", amount: 18 }] },
    { id: "lb", name: "LOAD BALANCER", glyph: ">>", color: "#b46cf0", price: { currency: "coins", amount: 120 }, effects: [{ stat: "uptime", amount: 20 }] },
    { id: "gpu", name: "GPU EDGE", glyph: "#", color: "#45b7ff", price: { currency: "coins", amount: 150 }, effects: [{ stat: "power", amount: 40 }] },
  ],
};

/** A rack with the given slots filled: rack({ 1: "gpu" }). */
export function rack(filled: Record<number, string> = {}): Player["rack"] {
  return Array.from({ length: 6 }, (_, i) => filled[i] ?? null);
}

// Copied by value from api/catalog/forge.json (forge C29 asserts the same values).
export const RECIPES: Catalog["recipes"] = [
  { id: "forja_cache", output: { kind: "item", id: "sp_potion" }, ingredients: [{ item: "null_shard", quantity: 2 }] },
  { id: "forja_memoria", output: { kind: "item", id: "hp_potion" }, ingredients: [{ item: "log_essence", quantity: 2 }] },
  { id: "forja_acelerador", output: { kind: "item", id: "boost_deploy" }, ingredients: [{ item: "corrupt_dep", quantity: 1 }, { item: "wild_trace", quantity: 1 }], price: { currency: "coins", amount: 20 } },
  { id: "forja_caneca", output: { kind: "gear", id: "caneca_log" }, ingredients: [{ item: "log_essence", quantity: 3 }, { item: "null_shard", quantity: 2 }], price: { currency: "coins", amount: 40 } },
  { id: "forja_hoodie", output: { kind: "gear", id: "hoodie_trace" }, ingredients: [{ item: "wild_trace", quantity: 3 }, { item: "corrupt_dep", quantity: 2 }], price: { currency: "coins", amount: 80 } },
  { id: "forja_teclado", output: { kind: "gear", id: "teclado_race" }, ingredients: [{ item: "race_core", quantity: 2 }, { item: "memory_crystal", quantity: 1 }, { item: "wild_trace", quantity: 3 }], price: { currency: "coins", amount: 150 } },
];

// Copied by value from api/catalog/avatar.json (api catalog tests assert the same values).
export const AVATAR: Catalog["avatar"] = {
  bodies: [
    {"id": "masculino", "name": "MASCULINO"},
    {"id": "feminino", "name": "FEMININO", "defaults": {"eyes": "eyes_cinza", "hair": "hair_rabo", "hairColor": "hair_castanho", "bottomColor": "bottom_preto"}},
  ],
  parts: [
    {"id": "tone", "name": "PELE", "kind": "color"},
    {"id": "eyes", "name": "OLHOS", "kind": "color"},
    {"id": "hair", "name": "CABELO", "kind": "style"},
    {"id": "hairColor", "name": "COR DO CABELO", "kind": "color"},
    {"id": "beard", "name": "BARBA", "kind": "style"},
    {"id": "glasses", "name": "ÓCULOS", "kind": "style"},
    {"id": "top", "name": "ROUPA", "kind": "style", "gearSlot": "torso"},
    {"id": "topColor", "name": "COR DA ROUPA", "kind": "color"},
    {"id": "bottomColor", "name": "CALÇA", "kind": "color"},
    {"id": "laptop", "name": "NOTEBOOK", "kind": "style"},
  ],
  options: [
    {"id": "tone_clara", "part": "tone", "name": "CLARA", "ramp": ["#b07858", "#d8a07c", "#f8cfa8", "#ffe8cc"]},
    {"id": "tone_padrao", "part": "tone", "name": "PADRÃO", "ramp": ["#8a5234", "#b8764a", "#f6ba72", "#ffd8a0"]},
    {"id": "tone_morena", "part": "tone", "name": "MORENA", "ramp": ["#6e3e22", "#9a6038", "#c88a58", "#e4b07c"]},
    {"id": "tone_parda", "part": "tone", "name": "PARDA", "ramp": ["#5a3018", "#80492a", "#a8683e", "#c88c5c"]},
    {"id": "tone_negra", "part": "tone", "name": "NEGRA", "ramp": ["#3a1e10", "#5a3220", "#7c4a30", "#9c6844"]},
    {"id": "tone_retinta", "part": "tone", "name": "RETINTA", "ramp": ["#24120a", "#3a2014", "#553222", "#704834"]},
    {"id": "eyes_castanho", "part": "eyes", "name": "CASTANHO", "ramp": ["#3a2010", "#5c3418", "#7e4c26", "#a06a3a"]},
    {"id": "eyes_preto", "part": "eyes", "name": "PRETO", "ramp": ["#101014", "#1c1c24", "#2a2a34", "#3a3a46"]},
    {"id": "eyes_azul", "part": "eyes", "name": "AZUL", "ramp": ["#0c3060", "#1450a0", "#2a78d0", "#62a8f0"]},
    {"id": "eyes_verde", "part": "eyes", "name": "VERDE", "ramp": ["#0e4020", "#1a6630", "#2e8c44", "#56b464"]},
    {"id": "eyes_mel", "part": "eyes", "name": "MEL", "ramp": ["#6a4210", "#946018", "#be8424", "#e0aa40"]},
    {"id": "eyes_cinza", "part": "eyes", "name": "CINZA", "ramp": ["#2e3640", "#4a5460", "#6c7884", "#98a4b0"]},
    {"id": "hair_espetado", "part": "hair", "name": "ESPETADO", "layer": "hair-espetado"},
    {"id": "hair_curto", "part": "hair", "name": "CURTO", "layer": "hair-curto"},
    {"id": "hair_careca", "part": "hair", "name": "CARECA", "layer": "hair-careca"},
    {"id": "hair_longo", "part": "hair", "name": "LONGO", "layer": "hair-longo"},
    {"id": "hair_cacheado", "part": "hair", "name": "CACHEADO", "layer": "hair-cacheado"},
    {"id": "hair_coque", "part": "hair", "name": "COQUE", "layer": "hair-coque"},
    {"id": "hair_moicano", "part": "hair", "name": "MOICANO", "layer": "hair-moicano", "price": {"currency": "gems", "amount": 30}},
    {"id": "hair_topete", "part": "hair", "name": "TOPETE", "layer": "hair-topete", "price": {"currency": "gems", "amount": 30}},
    {"id": "hair_rabo", "part": "hair", "name": "RABO DE CAVALO", "layer": "hair-rabo", "bodies": ["feminino"]},
    {"id": "hair_trancas", "part": "hair", "name": "TRANÇAS", "layer": "hair-trancas", "bodies": ["feminino"], "price": {"currency": "gems", "amount": 30}},
    {"id": "hair_franja", "part": "hair", "name": "FRANJA CHANEL", "layer": "hair-franja", "bodies": ["feminino"]},
    {"id": "hair_preto", "part": "hairColor", "name": "PRETO", "ramp": ["#141420", "#24242e", "#34343e", "#4a4a56"]},
    {"id": "hair_castanho", "part": "hairColor", "name": "CASTANHO", "ramp": ["#2a160c", "#462814", "#643c20", "#88562e"]},
    {"id": "hair_loiro", "part": "hairColor", "name": "LOIRO", "ramp": ["#8a6420", "#b88a2c", "#e0b44a", "#f8dc84"]},
    {"id": "hair_ruivo", "part": "hairColor", "name": "RUIVO", "ramp": ["#5a1a0c", "#8a2c14", "#b8461e", "#de6a30"]},
    {"id": "hair_grisalho", "part": "hairColor", "name": "GRISALHO", "ramp": ["#4a4e56", "#70767e", "#9ca2aa", "#cfd4da"]},
    {"id": "hair_azul", "part": "hairColor", "name": "AZUL", "ramp": ["#0a2a66", "#12449c", "#2066d0", "#4c96f0"], "price": {"currency": "coins", "amount": 80}},
    {"id": "hair_rosa", "part": "hairColor", "name": "ROSA", "ramp": ["#6a1a4a", "#9c2a6c", "#d04a98", "#f080c0"], "price": {"currency": "coins", "amount": 80}},
    {"id": "hair_verde", "part": "hairColor", "name": "VERDE NEON", "ramp": ["#1a4a08", "#2e7410", "#4ea41c", "#7cd23a"], "price": {"currency": "coins", "amount": 80}},
    {"id": "beard_nenhuma", "part": "beard", "name": "SEM BARBA"},
    {"id": "beard_bigode", "part": "beard", "name": "BIGODE", "layer": "beard-bigode", "bodies": ["masculino"]},
    {"id": "beard_cavanhaque", "part": "beard", "name": "CAVANHAQUE", "layer": "beard-cavanhaque", "bodies": ["masculino"]},
    {"id": "beard_curta", "part": "beard", "name": "BARBA CURTA", "layer": "beard-curta", "bodies": ["masculino"]},
    {"id": "beard_cheia", "part": "beard", "name": "BARBA CHEIA", "layer": "beard-cheia", "bodies": ["masculino"]},
    {"id": "beard_lenhador", "part": "beard", "name": "BARBA LENHADOR", "layer": "beard-lenhador", "bodies": ["masculino"], "price": {"currency": "gems", "amount": 30}},
    {"id": "glasses_nenhum", "part": "glasses", "name": "SEM ÓCULOS"},
    {"id": "glasses_redondo", "part": "glasses", "name": "REDONDO", "layer": "glasses-redondo", "fixed": true},
    {"id": "glasses_quadrado", "part": "glasses", "name": "QUADRADO", "layer": "glasses-quadrado", "fixed": true},
    {"id": "glasses_escuro", "part": "glasses", "name": "ÓCULOS ESCUROS", "layer": "glasses-escuro", "fixed": true},
    {"id": "glasses_cyber", "part": "glasses", "name": "VISOR CYBER", "layer": "glasses-cyber", "fixed": true, "price": {"currency": "gems", "amount": 40}},
    {"id": "top_moletom", "part": "top", "name": "MOLETOM", "layer": "top-moletom"},
    {"id": "top_camiseta", "part": "top", "name": "CAMISETA", "layer": "top-camiseta"},
    {"id": "top_xadrez", "part": "top", "name": "CAMISA XADREZ", "layer": "top-xadrez"},
    {"id": "top_jaqueta", "part": "top", "name": "JAQUETA DE COURO", "layer": "top-jaqueta", "fixed": true, "price": {"currency": "coins", "amount": 150}},
    {"id": "top_moletom_gear", "part": "top", "name": "MOLETOM CONFORTÁVEL", "layer": "top-moletom_gear", "fixed": true, "gearOnly": true},
    {"id": "top_hoodie_trace", "part": "top", "name": "MOLETOM STACK TRACE", "layer": "top-hoodie_trace", "fixed": true, "gearOnly": true},
    {"id": "top_grafite", "part": "topColor", "name": "GRAFITE", "ramp": ["#202030", "#2c3838", "#383844", "#4c4c5a"]},
    {"id": "top_azul", "part": "topColor", "name": "AZUL", "ramp": ["#102040", "#1a3464", "#284c88", "#3c68ac"]},
    {"id": "top_vinho", "part": "topColor", "name": "VINHO", "ramp": ["#3a0c18", "#5a1426", "#7c2036", "#9c3048"]},
    {"id": "top_verde", "part": "topColor", "name": "VERDE", "ramp": ["#10301a", "#1a4a28", "#286a3a", "#3a8a4e"]},
    {"id": "top_mostarda", "part": "topColor", "name": "MOSTARDA", "ramp": ["#5a4210", "#80601a", "#a88026", "#cca238"]},
    {"id": "top_branco", "part": "topColor", "name": "BRANCO", "ramp": ["#8a929a", "#b0b8c0", "#d4dade", "#eef2f4"]},
    {"id": "bottom_jeans", "part": "bottomColor", "name": "JEANS", "ramp": ["#121e36", "#1e364e", "#2a4e66", "#3e6a86"]},
    {"id": "bottom_preto", "part": "bottomColor", "name": "PRETO", "ramp": ["#0e0e14", "#18181f", "#24242c", "#32323c"]},
    {"id": "bottom_caqui", "part": "bottomColor", "name": "CÁQUI", "ramp": ["#4a3c22", "#6a5832", "#8c7646", "#ae965e"]},
    {"id": "bottom_cinza", "part": "bottomColor", "name": "CINZA", "ramp": ["#2a2e34", "#40464e", "#5a626a", "#7a828a"]},
    {"id": "laptop_basico", "part": "laptop", "name": "NOTEBOOK", "layer": "laptop-basico", "fixed": true},
    {"id": "laptop_preto", "part": "laptop", "name": "NOTEBOOK PRETO", "layer": "laptop-preto", "fixed": true},
    {"id": "laptop_gamer", "part": "laptop", "name": "NOTEBOOK GAMER RGB", "layer": "laptop-gamer", "fixed": true, "price": {"currency": "gems", "amount": 40}},
    {"id": "laptop_raro", "part": "laptop", "name": "NOTEBOOK RARO", "layer": "laptop-raro", "fixed": true, "gearOnly": true},
    {"id": "laptop_epico", "part": "laptop", "name": "NOTEBOOK ÉPICO", "layer": "laptop-epico", "fixed": true, "gearOnly": true},
    {"id": "laptop_lendario", "part": "laptop", "name": "NOTEBOOK LENDÁRIO", "layer": "laptop-lendario", "fixed": true, "gearOnly": true},
  ],
  defaults: {"tone": "tone_padrao", "eyes": "eyes_castanho", "hair": "hair_espetado", "hairColor": "hair_preto", "beard": "beard_nenhuma", "glasses": "glasses_nenhum", "top": "top_moletom", "topColor": "top_grafite", "bottomColor": "bottom_jeans", "laptop": "laptop_basico"},
};

export const NOTEBOOK: Catalog["notebook"] = {
  rarities: [
    { id: "basico", name: "BÁSICO", from: 1 },
    { id: "raro", name: "RARO", from: 4, look: "laptop_raro" },
    { id: "epico", name: "ÉPICO", from: 7, look: "laptop_epico" },
    { id: "lendario", name: "LENDÁRIO", from: 10, look: "laptop_lendario" },
  ],
  levels: [
    { cost: null, dmg: 0, hp: 0 },
    { cost: 100, dmg: 1, hp: 5 },
    { cost: 150, dmg: 2, hp: 10 },
    { cost: 250, dmg: 3, hp: 15 },
    { cost: 350, dmg: 4, hp: 20 },
    { cost: 450, dmg: 5, hp: 25 },
    { cost: 600, dmg: 6, hp: 30 },
    { cost: 750, dmg: 7, hp: 35 },
    { cost: 900, dmg: 8, hp: 40 },
    { cost: 1200, dmg: 10, hp: 50 },
  ],
  upgrades: [
    { id: "cpu_turbo", name: "CPU TURBO", description: "Aumenta o dano no Bug Fight.", bonus: "dmg", levels: [{ minLevel: 1, cost: 300, amount: 2 }, { minLevel: 4, cost: 500, amount: 4 }, { minLevel: 7, cost: 800, amount: 6 }] },
    { id: "bateria", name: "BATERIA ESTENDIDA", description: "Aumenta o HP máximo.", bonus: "hp", levels: [{ minLevel: 1, cost: 250, amount: 10 }, { minLevel: 4, cost: 400, amount: 20 }, { minLevel: 7, cost: 650, amount: 30 }] },
    { id: "ssd_nvme", name: "SSD NVME", description: "Aumenta o SP máximo no Bug Fight.", bonus: "sp", levels: [{ minLevel: 1, cost: 300, amount: 5 }, { minLevel: 4, cost: 450, amount: 10 }, { minLevel: 7, cost: 700, amount: 15 }] },
    { id: "rede_5g", name: "CONECTIVIDADE 5G", description: "Recupera mais SP a cada turno.", bonus: "spregen", levels: [{ minLevel: 1, cost: 200, amount: 1 }, { minLevel: 4, cost: 350, amount: 2 }, { minLevel: 7, cost: 550, amount: 3 }] },
  ],
};

export const CATALOG: Catalog = {
  version: "v1", regions: REGIONS, deployTypes: DEPLOY_TYPES, deployLevels: DEPLOY_LEVELS, skillTrees: SKILL_TREES, skillSlots: 4,
  enemies: ENEMIES, commands: COMMANDS, items: ITEMS,
  combat: { counter: [7, 14], spRegen: 5, weaknessMultiplier: 1.8, victory: { xp: 90, coins: 40, gems: 1 }, dropChance: 65, potionChance: 30, potion: "sp_potion", power: { max: 100, perHit: 10, perCrit: 20 } },
  gearSlots: GEAR_SLOTS, gear: GEAR, skins: SKINS, avatar: AVATAR, office: OFFICE, rack: RACK, recipes: RECIPES, notebook: NOTEBOOK,
};

export function player(overrides: Partial<Player> = {}): Player {
  return {
    devName: "DEV_01", class: "BACKEND", level: 1, xp: 0, xpMax: 500, hp: 100, hpMax: 100,
    coins: 100, gems: 20, skillPoints: 1, region: "vila", skin: "default", skills: [], skillLevels: {}, loadout: [null, null, null, null], power: 0, inventory: [{ item: "sp_potion", quantity: 2 }],
    gear: [], equipment: { cabeca: null, oculos: null, brinco: null, colar: null, torso: null, cinto: null, pernas: null, pe: null, maos: null, acessorio: null, bebida: null }, skins: ["default"], office: room(), officeLight: "natural", rack: rack(), body: "masculino", appearance: { ...AVATAR.defaults }, looks: [], progress: {},
    notebook: { level: 1, rarity: "basico", upgrades: { cpu_turbo: 0, bateria: 0, ssd_nvme: 0, rede_5g: 0 } }, ...overrides,
  };
}

export function json(status: number, body: unknown): Response {
  return new Response(body === undefined ? null : JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

type Route = Response | (() => Response | Promise<Response>);

/** Stubs fetch with a table of "METHOD /path" -> response; unknown calls fail the test. */
export function mockFetch(routes: Record<string, Route>) {
  const fn = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const key = `${(init?.method ?? "GET").toUpperCase()} ${String(input)}`;
    const route = routes[key];
    if (!route) throw new Error(`unexpected fetch ${key}`);
    const res = typeof route === "function" ? await route() : route;
    return res.clone();
  });
  vi.stubGlobal("fetch", fn);
  return {
    fn,
    calls: (key: string) =>
      fn.mock.calls.filter(([input, init]) => `${(init?.method ?? "GET").toUpperCase()} ${String(input)}` === key).length,
  };
}
