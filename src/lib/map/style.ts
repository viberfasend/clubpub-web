// Pure MapLibre style data for the map island and picker (spec §5.15).
// The basemap is a self-hosted PMTiles vector archive of the Saarland
// (public/map/saarland.pmtiles, built by scripts/build-basemap.sh from
// Geofabrik OSM data); labels use self-hosted Noto Sans glyph PBFs
// (public/map/fonts, SIL OFL). No external requests (UI-AC10).
// This module intentionally has no runtime maplibre-gl import so it can be
// unit-tested in Node; colours are passed in resolved from the design tokens.
import type { DataDrivenPropertyValueSpecification, LayerSpecification, StyleSpecification } from 'maplibre-gl';

/** All colours of a map, resolved from the --map-* design tokens (spec §7.9). */
export interface MapColors {
  background: string;
  cluster: string;
  clusterStroke: string;
  clusterText: string;
  event: string;
  club: string;
  pointStroke: string;
  water: string;
  waterLine: string;
  green: string;
  roadMajor: string;
  roadMajorCasing: string;
  roadMedium: string;
  roadMediumCasing: string;
  roadMinor: string;
  placeText: string;
  placeHalo: string;
}

export const BASEMAP_URL = 'pmtiles:///map/saarland.pmtiles';
export const GLYPHS_URL = '/map/fonts/{fontstack}/{range}.pbf';
export const LABEL_FONT = ['Noto Sans Regular'];

const MAJOR_ROADS = ['motorway', 'trunk', 'primary', 'motorway_link', 'trunk_link', 'primary_link'];
const MEDIUM_ROADS = ['secondary', 'tertiary', 'secondary_link', 'tertiary_link'];
const MINOR_ROADS = ['residential', 'unclassified', 'living_street'];

type SymbolLayer = Extract<LayerSpecification, { type: 'symbol' }>;

/** Line width growing with zoom between two zoom levels. */
function zoomWidth(z0: number, w0: number, z1: number, w1: number): DataDrivenPropertyValueSpecification<number> {
  return ['interpolate', ['linear'], ['zoom'], z0, w0, z1, w1] as DataDrivenPropertyValueSpecification<number>;
}

/** Basemap layers from the vector tiles. Source-layer names match the
 *  tippecanoe layers produced by scripts/build-basemap.sh. */
export function basemapLayers(c: MapColors): LayerSpecification[] {
  const placeLayout = (size: number): SymbolLayer['layout'] => ({
    'text-field': ['get', 'name'],
    'text-font': LABEL_FONT,
    'text-size': size,
  }) as SymbolLayer['layout'];
  const placePaint = { 'text-color': c.placeText, 'text-halo-color': c.placeHalo, 'text-halo-width': 1.5 };
  return [
    {
      id: 'green', type: 'fill', source: 'basemap', 'source-layer': 'green',
      paint: { 'fill-color': c.green },
    },
    {
      id: 'water_poly', type: 'fill', source: 'basemap', 'source-layer': 'water_poly',
      paint: { 'fill-color': c.water },
    },
    {
      id: 'water_line', type: 'line', source: 'basemap', 'source-layer': 'water_line',
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': c.waterLine, 'line-width': zoomWidth(5, 1, 14, 3) },
    },
    {
      id: 'road-major-casing', type: 'line', source: 'basemap', 'source-layer': 'roads', minzoom: 5,
      filter: ['match', ['get', 'highway'], MAJOR_ROADS, true, false],
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': c.roadMajorCasing, 'line-width': zoomWidth(5, 2, 14, 10) },
    },
    {
      id: 'road-major', type: 'line', source: 'basemap', 'source-layer': 'roads', minzoom: 5,
      filter: ['match', ['get', 'highway'], MAJOR_ROADS, true, false],
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': c.roadMajor, 'line-width': zoomWidth(5, 1, 14, 7) },
    },
    {
      id: 'road-medium-casing', type: 'line', source: 'basemap', 'source-layer': 'roads', minzoom: 9,
      filter: ['match', ['get', 'highway'], MEDIUM_ROADS, true, false],
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': c.roadMediumCasing, 'line-width': zoomWidth(9, 2, 14, 7) },
    },
    {
      id: 'road-medium', type: 'line', source: 'basemap', 'source-layer': 'roads', minzoom: 9,
      filter: ['match', ['get', 'highway'], MEDIUM_ROADS, true, false],
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': c.roadMedium, 'line-width': zoomWidth(9, 1, 14, 4.5) },
    },
    {
      id: 'road-minor', type: 'line', source: 'basemap', 'source-layer': 'roads', minzoom: 12,
      filter: ['match', ['get', 'highway'], MINOR_ROADS, true, false],
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: { 'line-color': c.roadMinor, 'line-width': zoomWidth(12, 1, 14, 2.5) },
    },
    {
      id: 'place-city', type: 'symbol', source: 'basemap', 'source-layer': 'places', minzoom: 5,
      filter: ['match', ['get', 'place'], ['city'], true, false],
      layout: placeLayout(18),
      paint: placePaint,
    },
    {
      id: 'place-town', type: 'symbol', source: 'basemap', 'source-layer': 'places', minzoom: 8,
      filter: ['match', ['get', 'place'], ['town'], true, false],
      layout: placeLayout(15),
      paint: placePaint,
    },
    {
      id: 'place-village', type: 'symbol', source: 'basemap', 'source-layer': 'places', minzoom: 10,
      filter: ['match', ['get', 'place'], ['village', 'hamlet', 'suburb'], true, false],
      layout: placeLayout(12),
      paint: placePaint,
    },
  ];
}

/** Complete basemap style: background, vector source and basemap layers.
 *  All resources are same-origin (UI-AC10). */
export function basemapStyle(c: MapColors): StyleSpecification {
  return {
    version: 8,
    name: 'clubpub-basemap',
    glyphs: GLYPHS_URL,
    sources: {
      basemap: {
        type: 'vector',
        url: BASEMAP_URL,
        // ODbL attribution for the OpenStreetMap data (backend §7.3).
        attribution: '© OpenStreetMap contributors',
      },
    },
    layers: [
      { id: 'background', type: 'background', paint: { 'background-color': c.background } },
      ...basemapLayers(c),
    ],
  };
}
