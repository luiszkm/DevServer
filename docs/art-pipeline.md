# Pipeline de Arte — DevServer

## Fluxo atual (Cast pintado em WebP 2× Retina)

As fontes brutas de arte ficam **fora** de `web/public/` para manter o bundle servido enxuto:

- `art-sources/rendered/`: folhas/frames gerados (JPEGs e PNGs de recorte).
- `art-sources/keyarts/`: keyarts de referência usados para inspeção e design.
- `web/public/keyart.png`: único keyart servido em runtime (tela inicial `TitleScene`).

### Geração do Cast (`web/public/cast/*.webp`)

1. Coloque novos frames/folhas em `art-sources/rendered/` e registre a entrada em `web/cast/sheets.json`.
2. Para strips de herói ou ciclos de idle, rode os montadores auxiliares:
   ```bash
   python3 web/scripts/build_hero_sheets.py
   python3 web/scripts/build_idle_sheets.py
   ```
3. Gere os WebPs finais e o manifesto (`web/cast/manifest.json`):
   ```bash
   python3 web/scripts/slice_cast.py
   ```
   - `slice_cast.py` remove o fundo, empacota os frames em células iguais, redimensiona frame a frame para o teto **2× Retina** (`384px` de altura para sprites/FX; `960px` para plates) sem vazamento entre bordas e exporta em **WebP** (`quality=88, method=6`).
4. Valide o pipeline:
   ```bash
   python3 -m unittest web/scripts/test_slice_cast.py
   cd web && npx vitest run src/lib/cast.test.tsx
   ```

## UI, ícones e pixel art legado (`web/public/art/`)

- Ícones `16×16`, tiles `32×32`, chrome 9-slice (`ui-*.png`) e backgrounds `320×180` ficam em `web/public/art/` com specs em `web/art/` e paleta compartilhada em `web/art/palette.json`.
- Em cenas de combate, chefes (`boss: true`) usam `BOSS_CAST_HEIGHT` (`216px`) e mobs comuns usam `CAST_HEIGHT` (`176px`).
- Skins do avatar (`neon`, `shadow`, `golden`) são aplicadas via `data-skin` no `CastSprite`.
