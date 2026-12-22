// Unit tests for the basemap style data (spec §5.15, UI-AC10).
import { describe, expect, it } from 'vitest';
import { BASEMAP_URL, GLYPHS_URL, basemapLayers, basemapStyle, type MapColors } from './style';

const colors = (overrides: Partial<MapColors> = {}): MapColors => ({
  background: '#e3d8c4', cluster: '#a33c16', clusterStroke: '#ffffff', clusterText: '#ffffff',
  event: '#1b4a77', club: '#a33c16', pointStroke: '#ffffff',
  water: '#b9d2e8', waterLine: '#2f6aa0', green: '#d8e2c4',
  roadMajor: '#f6c667', roadMajorCasing: '#e09f3e',
  roadMedium: '#fbf7ef', roadMediumCasing: '#d8cec0', roadMinor: '#f4eee1',
  placeText: '#1b1714', placeHalo: '#fbf7ef',
  ...overrides,
});

describe('basemap style (spec §5.15, UI-AC10)', () => {
  it('loads tiles and glyphs only from the same origin', () => {
    const style = basemapStyle(colors());
    const urls = [
      style.glyphs ?? '',
      ...Object.values(style.sources).map((s) => (s as { url?: string }).url ?? ''),
    ];
    for (const url of urls) {
      expect(url.startsWith('/') || url.startsWith('pmtiles:///')).toBe(true);
      expect(url).not.toMatch(/^https?:/);
    }
    expect(style.glyphs).toBe(GLYPHS_URL);
    expect(style.sources.basemap).toMatchObject({ type: 'vector', url: BASEMAP_URL });
  });

  it('contains all basemap layers with the token colours', () => {
    const style = basemapStyle(colors());
    const ids = style.layers.map((l) => l.id);
    for (const id of ['background', 'green', 'water_poly', 'water_line', 'road-major-casing', 'road-major', 'road-medium-casing', 'road-medium', 'road-minor', 'place-city', 'place-town', 'place-village']) {
      expect(ids).toContain(id);
    }
    expect(style.layers.find((l) => l.id === 'green')).toMatchObject({ paint: { 'fill-color': '#d8e2c4' } });
    expect(style.layers.find((l) => l.id === 'background')).toMatchObject({ paint: { 'background-color': '#e3d8c4' } });
  });

  it('reflects different token colours (light/dark)', () => {
    const dark = basemapStyle(colors({ background: '#201b17', green: '#26301f' }));
    expect(dark.layers.find((l) => l.id === 'background')).toMatchObject({ paint: { 'background-color': '#201b17' } });
    expect(dark.layers.find((l) => l.id === 'green')).toMatchObject({ paint: { 'fill-color': '#26301f' } });
  });

  it('labels use the self-hosted font', () => {
    for (const layer of basemapLayers(colors())) {
      if (layer.type === 'symbol') {
        const layout = (layer as { layout?: Record<string, unknown> }).layout;
        expect(layout).toMatchObject({ 'text-font': ['Noto Sans Regular'] });
      }
    }
  });
});
