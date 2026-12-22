#!/usr/bin/env bash
# Rebuild the self-hosted basemap assets of the map island (spec §5.15).
#
# Pipeline: Geofabrik Saarland OSM extract -> pyosmium -> per-layer GeoJSON
# (scripts/osm2geojson.py) -> tippecanoe -> MBTiles -> PMTiles CLI ->
# public/map/saarland.pmtiles. Glyph PBFs for the place labels come from the
# OpenMapTiles Noto Sans release (SIL OFL, see public/map/fonts/OFL.txt).
#
# All tools are fetched into a temporary work directory; nothing is installed
# system-wide. Requires: bash, curl, python3 (venv), gcc/g++/make (tippecanoe).
# The PMTiles CLI binary is fetched for Linux x86_64.
#
# Usage: scripts/build-basemap.sh
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
WORK="${TMPDIR:-/tmp}/clubpub-basemap"
OUT="$ROOT/public/map"
PBF_URL="https://download.geofabrik.de/europe/germany/saarland-latest.osm.pbf"
TIPECANOE_VERSION="1.36.0"
PMTILES_VERSION="1.31.2"
FONTS_URL="https://github.com/openmaptiles/fonts/releases/download/v2.0/noto-sans.zip"

mkdir -p "$WORK" "$OUT/fonts"
cd "$WORK"

echo "==> OSM extract"
curl -sL "$PBF_URL" -o saarland.osm.pbf

echo "==> GeoJSON layers (pyosmium)"
if [ ! -x venv/bin/python ]; then
  python3 -m venv venv
  venv/bin/pip install --quiet osmium
fi
mkdir -p geojson
venv/bin/python "$ROOT/scripts/osm2geojson.py" saarland.osm.pbf geojson

echo "==> tippecanoe"
if [ ! -x "tippecanoe-$TIPECANOE_VERSION/tippecanoe" ]; then
  curl -sL "https://github.com/mapbox/tippecanoe/archive/refs/tags/$TIPECANOE_VERSION.tar.gz" -o tippecanoe.tar.gz
  tar xzf tippecanoe.tar.gz
  make -C "tippecanoe-$TIPECANOE_VERSION" -j"$(nproc)"
fi
TIPECANOE="$WORK/tippecanoe-$TIPECANOE_VERSION/tippecanoe"

echo "==> MBTiles"
"$TIPECANOE" -o saarland.mbtiles -Z0 -z14 -n "ClubPub Saarland basemap" \
  geojson/roads.geojson geojson/water_line.geojson geojson/water_poly.geojson \
  geojson/green.geojson geojson/places.geojson

echo "==> PMTiles"
if [ ! -x pmtiles ]; then
  curl -sL "https://github.com/protomaps/go-pmtiles/releases/download/v$PMTILES_VERSION/go-pmtiles_${PMTILES_VERSION}_Linux_x86_64.tar.gz" -o go-pmtiles.tar.gz
  tar xzf go-pmtiles.tar.gz
fi
./pmtiles convert saarland.mbtiles saarland.pmtiles
./pmtiles verify saarland.pmtiles
cp saarland.pmtiles "$OUT/saarland.pmtiles"

echo "==> Glyph PBFs (Noto Sans Regular, ranges 0-255 and 256-511)"
curl -sL "$FONTS_URL" -o noto-sans.zip
python3 - "$OUT/fonts" <<'EOF'
import sys, zipfile
out = sys.argv[1]
z = zipfile.ZipFile('noto-sans.zip')
for name in ('Noto Sans Regular/0-255.pbf', 'Noto Sans Regular/256-511.pbf'):
    target = f'{out}/Noto Sans Regular/{name.rsplit("/", 1)[1]}'
    with z.open(name) as src, open(target, 'wb') as dst:
        dst.write(src.read())
    print('wrote', target)
EOF

echo "==> Done: $OUT/saarland.pmtiles and $OUT/fonts/"
