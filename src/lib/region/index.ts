// Regional theme: outline map, decorative copy, pictogram overrides.
// Spec: §7.8 Regional theme
import * as saarland from './saarland-shape';

export interface RegionShape {
  view: { width: number; height: number };
  project(lon: number, lat: number): [number, number];
  outline: string;
  river: string;
  riverName: string;
}

export interface RegionTheme {
  key: string;
  shape?: RegionShape;
  copy: {
    events: string;
    clubs: string;
    noEvents: string;
    greeting?: string;
    mapCaption: string;
  };
  /** Category slug → pictogram name (see CategoryIcon). */
  icons: Record<string, string>;
}

const NEUTRAL: RegionTheme = {
  key: 'neutral',
  copy: {
    events: 'Was ist los?',
    clubs: 'Wer macht mit?',
    noEvents: 'Zurzeit sind keine Termine eingetragen.',
    mapCaption: 'Jeder Punkt ist ein Verein.',
  },
  icons: {},
};

const SAARLAND: RegionTheme = {
  key: 'saarland',
  shape: {
    view: saarland.VIEW,
    project(lon, lat) {
      const p = saarland.PROJECTION;
      return [(lon - p.lon0) * p.cosLat * p.scale, (p.lat1 - lat) * p.scale];
    },
    outline: saarland.OUTLINE,
    river: saarland.RIVER,
    riverName: 'Saar',
  },
  copy: {
    events: 'Was is los?',
    clubs: 'Wer is all debei?',
    noEvents: 'Grad is nix los. Schau bald wieder vorbei.',
    greeting: 'Glück auf!',
    mapCaption: 'Jeder Punkt ein Verein – je größer, desto mehr Termine.',
  },
  icons: { heritage: 'headframe' },
};

export function regionTheme(region: string | null | undefined): RegionTheme {
  return region?.trim().toLowerCase() === 'saarland' ? SAARLAND : NEUTRAL;
}
