#!/usr/bin/env bash
# Empaqueta la entrega de la etapa experimental para evaluación externa (Git Bash en Windows; usa tar.exe de Windows).
# Incluye documentación, resultados normalizados, informes y scripts. Excluye: caché de páginas, PDF y HTML descargados,
# exploraciones manuales, registros de ejecución, listas completas de elementos de menú (redistribución sin confirmar)
# y cualquier .env o credencial. Uso: bash research/enriquecimiento/empaquetar.sh
set -euo pipefail
cd "$(dirname "$0")/../.."
S=research/samples/enriquecimiento
FECHA=$(bun -e 'console.log(new Intl.DateTimeFormat("en-CA", { timeZone: "America/Monterrey" }).format(new Date()))') # Git Bash no trae base de zonas horarias
DEST=research/samples/entrega_enriquecimiento_$FECHA
ZIP=$DEST.zip
rm -rf "$DEST" "$ZIP"
mkdir -p "$DEST"/{docs,resultados,scripts/research/enriquecimiento,scripts/scripts/deduplicar}

cp PROYECTO.md AGENTS.md README.md "$DEST/docs/"
cp docs/VIABILIDAD.md docs/ROADMAP.md docs/ARQUITECTURA.md docs/PRODUCTO.md docs/LICENCIAS.md "$DEST/docs/"
for d in consolidado referencias calidad cobertura recreativos atp sic; do cp -r "$S/$d" "$DEST/resultados/"; done
mkdir -p "$DEST/resultados/eventos" "$DEST/resultados/menus"
cp "$S"/eventos/*.ndjson "$S"/eventos/*.json "$DEST/resultados/eventos/"
cp "$S/menus/resumen.json" "$S/menus/visitas.ndjson" "$DEST/resultados/menus/" # sin menus.ndjson (elementos completos)
cp research/enriquecimiento/*.ts research/enriquecimiento/*.sh research/enriquecimiento/LEEME.md "$DEST/scripts/research/enriquecimiento/"
cp scripts/deduplicar/comparar.ts "$DEST/scripts/scripts/deduplicar/" # dependencia de comun.ts
cp research/enriquecimiento/LEEME.md "$DEST/LEEME.md"

# Salvaguarda: nada de credenciales ni descargas crudas.
if find "$DEST" \( -name '.env*' -o -name '*.pdf' -o -name '*.html' -o -path '*cache*' \) | grep -q .; then echo "Archivo no permitido en la entrega" >&2; exit 1; fi
if grep -rIlE '(DATABASE_URL|PASSWORD|API_KEY|SECRET)=' "$DEST" | grep -v '\.md$' | grep -q .; then echo "Posible credencial en la entrega" >&2; exit 1; fi

(cd "$(dirname "$DEST")" && /c/Windows/System32/tar.exe -a -c -f "$(basename "$ZIP")" "$(basename "$DEST")")
rm -rf "$DEST"
ls -l "$ZIP"
