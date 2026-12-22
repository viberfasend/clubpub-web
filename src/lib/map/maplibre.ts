// Client-side MapLibre GL initialization for the map island (spec §5.15).
// Bundled by Vite; all assets same-origin (spec §7.3, UI-AC10).
// The basemap is a self-hosted PMTiles archive of the Saarland; the map
// fetches /map.geojson (proxied to the backend) and renders clusters
// with popups linking to the UI pages. Keyboard operable (spec §7.2).
import * as maplibregl from 'maplibre-gl';
import type { AllPaintProperties } from 'maplibre-gl';
import { Protocol } from 'pmtiles';
import 'maplibre-gl/dist/maplibre-gl.css';
// MapLibre cannot find its worker inside a bundle; Vite builds it same-origin.
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';
import { basemapStyle, LABEL_FONT, type MapColors } from './style';

maplibregl.setWorkerUrl(workerUrl);

// PMTiles archives are read through the pmtiles protocol handler (spec §5.15).
let pmtilesProtocol = false;
function ensurePmtilesProtocol(): void {
  if (pmtilesProtocol) return;
  const protocol = new Protocol();
  maplibregl.addProtocol('pmtiles', protocol.tile);
  pmtilesProtocol = true;
}

interface MapFeatureProperties {
  name?: string;
  url?: string;
  type?: 'club' | 'event';
  category?: string;
  date?: string;
}

interface MapFeature {
  type: 'Feature';
  geometry: { type: 'Point'; coordinates: [number, number] };
  properties: MapFeatureProperties;
}

interface GeoJsonResponse {
  type: 'FeatureCollection';
  features: MapFeature[];
}

/** Resolved value of a colour token (spec §7.9). MapLibre parses its own style
 *  values and knows neither `var()` nor `light-dark()`, so let the browser
 *  compute them. (Setting `style.color` from script is allowed by the CSP.) */
function token(el: HTMLElement, name: string): string {
  el.style.color = `var(${name})`;
  const color = getComputedStyle(el).color;
  el.style.removeProperty('color');
  return color;
}

/** All map colours resolved from the --map-* design tokens (spec §7.9). */
function mapColors(el: HTMLElement): MapColors {
  return {
    background: token(el, '--map-bg'),
    cluster: token(el, '--map-cluster'),
    clusterStroke: token(el, '--map-cluster-stroke'),
    clusterText: token(el, '--map-cluster-text'),
    event: token(el, '--map-event'),
    club: token(el, '--map-club'),
    pointStroke: token(el, '--map-point-stroke'),
    water: token(el, '--map-water'),
    waterLine: token(el, '--map-water-line'),
    green: token(el, '--map-green'),
    roadMajor: token(el, '--map-road-major'),
    roadMajorCasing: token(el, '--map-road-major-casing'),
    roadMedium: token(el, '--map-road-medium'),
    roadMediumCasing: token(el, '--map-road-medium-casing'),
    roadMinor: token(el, '--map-road-minor'),
    placeText: token(el, '--map-place-text'),
    placeHalo: token(el, '--map-place-halo'),
  };
}

/** Re-apply every map colour from the design tokens (after a theme toggle).
 *  Layers not present yet are skipped; they pick up current colours when
 *  they are added. */
function applyColors(map: maplibregl.Map, el: HTMLElement): void {
  const c = mapColors(el);
  const set = (layer: string, property: string, value: unknown): void => {
    if (map.getLayer(layer)) map.setPaintProperty(layer, property as keyof AllPaintProperties, value as never);
  };
  set('background', 'background-color', c.background);
  set('green', 'fill-color', c.green);
  set('water_poly', 'fill-color', c.water);
  set('water_line', 'line-color', c.waterLine);
  set('road-major-casing', 'line-color', c.roadMajorCasing);
  set('road-major', 'line-color', c.roadMajor);
  set('road-medium-casing', 'line-color', c.roadMediumCasing);
  set('road-medium', 'line-color', c.roadMedium);
  set('road-minor', 'line-color', c.roadMinor);
  for (const id of ['place-city', 'place-town', 'place-village']) {
    set(id, 'text-color', c.placeText);
    set(id, 'text-halo-color', c.placeHalo);
  }
  set('clusters', 'circle-color', c.cluster);
  set('clusters', 'circle-stroke-color', c.clusterStroke);
  set('cluster-count', 'text-color', c.clusterText);
  set('point', 'circle-color', ['match', ['get', 'type'], 'event', c.event, c.club]);
  set('point', 'circle-stroke-color', c.pointStroke);
}

/** Live maps whose colours follow the color scheme (theme toggle). */
const themedMaps = new Map<maplibregl.Map, HTMLElement>();
let schemeWatcher = false;

/** Re-resolve the colours of all live maps when the theme changes. The
 *  theme toggle switches meta[name="color-scheme"]; the OS can also change. */
function watchScheme(): void {
  if (schemeWatcher) return;
  schemeWatcher = true;
  const refresh = () => {
    for (const [map, el] of themedMaps) applyColors(map, el);
  };
  const meta = document.querySelector('meta[name="color-scheme"]');
  if (meta) new MutationObserver(refresh).observe(meta, { attributes: true, attributeFilter: ['content'] });
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', refresh);
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function popupHtml(props: MapFeatureProperties): string {
  const name = escapeHtml(props.name ?? '');
  const url = props.url ? new URL(props.url, window.location.origin).pathname : '#';
  const safeUrl = escapeHtml(url);
  const kind = props.type === 'event' ? 'Termin' : 'Verein';
  const date = props.date ? `<span class="map-popup-date">${escapeHtml(props.date)}</span>` : '';
  return `<div class="map-popup"><strong class="map-popup-kind">${kind}</strong>` +
    `<a class="map-popup-link" href="${safeUrl}">${name}</a>${date}</div>`;
}

/** Resolve when the element has a non-zero layout size (i.e. is visible).
 *  Maps created in a 0×0 container (e.g. inside a closed <details>) render
 *  blank; we defer creation until the container is actually displayed. */
function whenSized(el: HTMLElement): Promise<void> {
  if (el.clientWidth > 0 && el.clientHeight > 0) return Promise.resolve();
  return new Promise((resolve) => {
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting && entry.target.clientWidth > 0 && entry.target.clientHeight > 0) {
          observer.disconnect();
          resolve();
        }
      }
    });
    observer.observe(el);
  });
}

async function initMap(el: HTMLElement): Promise<void> {
  const dataUrl = el.dataset.dataUrl;
  if (!dataUrl) return;

  const center = JSON.parse(el.dataset.center ?? '[7.0, 49.3]') as [number, number];
  const zoom = Number(el.dataset.zoom ?? '8');
  const canvas = el.querySelector<HTMLElement>('[data-map-canvas]');
  if (!canvas) return;

  await whenSized(canvas);

  ensurePmtilesProtocol();
  let map: maplibregl.Map;
  try {
    map = new maplibregl.Map({
      container: canvas,
      style: basemapStyle(mapColors(el)),
      center,
      zoom,
      attributionControl: { compact: true },
      dragRotate: false,
      pitchWithRotate: false,
      touchPitch: false,
    });
  } catch {
    return; // WebGL unavailable: keep the fallback text visible.
  }

  themedMaps.set(map, el);
  watchScheme();

  map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
  map.keyboard.enable();

  map.on('style.load', async () => {
    const c = mapColors(el);
    let geojson: GeoJsonResponse;
    try {
      const res = await fetch(dataUrl, { headers: { Accept: 'application/geo+json, application/json' } });
      if (!res.ok) return;
      geojson = (await res.json()) as GeoJsonResponse;
    } catch {
      return;
    }

    map.addSource('points', {
      type: 'geojson',
      data: geojson,
      cluster: true,
      clusterMaxZoom: 14,
      clusterRadius: 40,
    });

    // Clusters: circles sized by point count.
    map.addLayer({
      id: 'clusters',
      type: 'circle',
      source: 'points',
      filter: ['has', 'point_count'],
      paint: {
        'circle-color': c.cluster,
        'circle-radius': ['step', ['get', 'point_count'], 16, 10, 22, 50, 28],
        'circle-stroke-width': 2,
        'circle-stroke-color': c.clusterStroke,
      },
    });

    map.addLayer({
      id: 'cluster-count',
      type: 'symbol',
      source: 'points',
      filter: ['has', 'point_count'],
      layout: {
        'text-field': ['get', 'point_count_abbreviated'],
        'text-font': LABEL_FONT,
        'text-size': 12,
      },
      paint: { 'text-color': c.clusterText },
    });

    // Single points: smaller circles.
    map.addLayer({
      id: 'point',
      type: 'circle',
      source: 'points',
      filter: ['!', ['has', 'point_count']],
      paint: {
        'circle-color': ['match', ['get', 'type'], 'event', c.event, c.club],
        'circle-radius': 8,
        'circle-stroke-width': 2,
        'circle-stroke-color': c.pointStroke,
      },
    });

    // Click a cluster to zoom in.
    map.on('click', 'clusters', async (e: maplibregl.MapLayerMouseEvent) => {
      const features = map.queryRenderedFeatures(e.point, { layers: ['clusters'] });
      const id = features[0]?.properties?.cluster_id;
      const src = map.getSource('points') as maplibregl.GeoJSONSource;
      if (id == null || !src) return;
      try {
        const z = await src.getClusterExpansionZoom(id);
        const f = features[0];
        if (f.geometry.type !== 'Point') return;
        map.easeTo({ center: f.geometry.coordinates as [number, number], zoom: z });
      } catch {
        return;
      }
    });

    // Click a point to open a popup with a link to the UI page.
    map.on('click', 'point', (e: maplibregl.MapLayerMouseEvent) => {
      const f = e.features?.[0];
      if (!f || f.geometry.type !== 'Point') return;
      const props = (f.properties ?? {}) as MapFeatureProperties;
      new maplibregl.Popup({ closeButton: true, maxWidth: '18rem' })
        .setLngLat(f.geometry.coordinates as [number, number])
        .setHTML(popupHtml(props))
        .addTo(map);
    });

    map.on('mouseenter', 'clusters', () => { map.getCanvas().style.cursor = 'pointer'; });
    map.on('mouseleave', 'clusters', () => { map.getCanvas().style.cursor = ''; });
    map.on('mouseenter', 'point', () => { map.getCanvas().style.cursor = 'pointer'; });
    map.on('mouseleave', 'point', () => { map.getCanvas().style.cursor = ''; });

    // Fit the map to the data extent when points exist.
    if (geojson.features.length > 0) {
      const bounds = new maplibregl.LngLatBounds();
      for (const f of geojson.features) bounds.extend(f.geometry.coordinates);
      if (!bounds.isEmpty()) {
        map.fitBounds(bounds, { padding: 48, maxZoom: 12, duration: 0 });
      }
    }

    el.classList.add('map-ready');
  });
}

/** Find all map islands on the page and enhance them. */
export function initMapIsland(): void {
  for (const el of document.querySelectorAll<HTMLElement>('[data-map-island]')) {
    if (el.dataset.mapInitialized) continue;
    el.dataset.mapInitialized = 'true';
    initMap(el);
  }
}

/** Map picker: click or drag the marker to set lat/lon inputs (spec §5.15).
 *  Enhancement only; the numeric inputs work without JS (spec §7.1). */
async function initPicker(el: HTMLElement): Promise<void> {
  const latName = el.dataset.latName ?? 'location.lat';
  const lonName = el.dataset.lonName ?? 'location.lon';
  const center = JSON.parse(el.dataset.center ?? '[7.0, 49.3]') as [number, number];
  const zoom = Number(el.dataset.zoom ?? '8');
  const canvas = el.querySelector<HTMLElement>('[data-map-canvas]');
  if (!canvas) return;

  const form = el.closest('form');
  const latInput = form?.querySelector<HTMLInputElement>(`[name="${latName}"]`);
  const lonInput = form?.querySelector<HTMLInputElement>(`[name="${lonName}"]`);
  if (!latInput || !lonInput) return;
  const latEl = latInput;
  const lonEl = lonInput;

  await whenSized(canvas);

  ensurePmtilesProtocol();
  let map: maplibregl.Map;
  try {
    map = new maplibregl.Map({
      container: canvas,
      style: basemapStyle(mapColors(el)),
      center,
      zoom,
      attributionControl: { compact: true },
      dragRotate: false,
      pitchWithRotate: false,
      touchPitch: false,
    });
  } catch {
    return;
  }

  themedMaps.set(map, el);
  watchScheme();

  map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
  map.keyboard.enable();

  const marker = new maplibregl.Marker({ draggable: true, color: token(el, '--map-cluster') })
    .setLngLat(center)
    .addTo(map);

  function syncInputs(lngLat: maplibregl.LngLat): void {
    latEl.value = lngLat.lat.toFixed(6);
    lonEl.value = lngLat.lng.toFixed(6);
    latEl.dispatchEvent(new Event('input', { bubbles: true }));
    lonEl.dispatchEvent(new Event('input', { bubbles: true }));
  }

  map.on('click', (e: maplibregl.MapMouseEvent) => {
    marker.setLngLat(e.lngLat);
    syncInputs(e.lngLat);
  });

  marker.on('dragend', () => {
    syncInputs(marker.getLngLat());
  });

  // When the user types coordinates, move the marker.
  function inputsToMarker(): void {
    const lat = Number(latEl.value);
    const lon = Number(lonEl.value);
    if (Number.isFinite(lat) && Number.isFinite(lon) && lat !== 0 && lon !== 0) {
      marker.setLngLat([lon, lat]);
      map.easeTo({ center: [lon, lat], duration: 200 });
    }
  }
  latEl.addEventListener('change', inputsToMarker);
  lonEl.addEventListener('change', inputsToMarker);

  el.classList.add('map-ready');
}

/** Find all map pickers on the page and enhance them. */
export function initMapPicker(): void {
  for (const el of document.querySelectorAll<HTMLElement>('[data-map-picker]')) {
    if (el.dataset.mapInitialized) continue;
    el.dataset.mapInitialized = 'true';
    initPicker(el);
  }
}

// Astro view transitions: re-initialize after swap.
document.addEventListener('astro:page-load', () => {
  initMapIsland();
  initMapPicker();
});
