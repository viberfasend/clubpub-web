# 0002 – Self-hosted PMTiles basemap for the map island

- Status: Accepted
- Date: 2026-12-22
- Spec: §5.15, §7.3, §7.9; closes UQ-02

## Context

The map island (S2) shipped with a background-colour-only style because
runtime may load **no external resources** — no tiles, glyphs or sprites
(UI-AC10, spec §7.3, backend §5.10.4). A real basemap was deferred to S7
pending the source decision (UQ-02). Without tiles the map is an empty
coloured box with markers, which does not show where clubs and events are.

## Decision

Self-host a PMTiles vector archive of the Saarland plus self-hosted glyph
PBFs; every map resource stays same-origin.

- **Tiles:** Geofabrik `saarland-latest.osm.pbf` → `scripts/osm2geojson.py`
  (pyosmium; polygons from closed ways only, multipolygon relations skipped)
  → tippecanoe (layers `roads`, `water_line`, `water_poly`, `green`,
  `places`, zoom 0–14) → MBTiles → PMTiles CLI.
  Result: `public/map/saarland.pmtiles` (~16 MB), rebuilt with
  `scripts/build-basemap.sh`.
- **Glyphs:** Noto Sans Regular PBFs from the OpenMapTiles fonts release
  (SIL OFL; license in `public/map/fonts/OFL.txt`), ranges 0-255 and
  256-511, which cover German and French place names in the region.
- **Sprites:** none — the style uses no icon layers.
- **Style:** `src/lib/map/style.ts` (pure style data, unit-tested in
  `style.test.ts`, including the same-origin invariant of UI-AC10).
  Colours come from the `--map-*` design tokens with light/dark variants;
  the theme toggle re-resolves them at runtime via `setPaintProperty`.
- **Attribution:** `© OpenStreetMap contributors` on the vector source
  (ODbL), shown by MapLibre's compact attribution control.
- **Reading the archive:** the JS `pmtiles` protocol handler (already a
  dependency) registered as the `pmtiles://` MapLibre protocol.

## Alternatives considered

- **Protomaps basemaps styles and assets:** their vector tile schema does
  not match a self-built tippecanoe extract; adopting their style would
  have meant replicating their whole tile pipeline. Rejected.
- **External tile providers (CDN):** forbidden by UI-AC10. Rejected.
- **Plain MVT tile directory instead of PMTiles:** works just as well, but
  the single archive is one cacheable asset and the protocol handler is
  already in place. Keeps the door open for later region extracts.

## Consequences

- The deployment carries the static assets (~16 MB archive plus glyph
  PBFs) in the runtime image; see the image-size tasks in `docs/tasks.md`.
- The archive is regenerated with `scripts/build-basemap.sh` whenever the
  baseline data should be refreshed; the script fetches its tools into a
  temporary directory and installs nothing system-wide.
- The basemap covers the Saarland only. Instances in other regions need
  their own extract (the script's PBF URL and the style's centre/zoom are
  the only region-specific inputs).
