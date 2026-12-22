#!/usr/bin/env python3
"""Convert an OSM PBF extract to per-layer GeoJSON for tippecanoe.

Usage: python3 osm2geojson.py input.osm.pbf outdir

Produces outdir/<layer>.geojson for the layers: roads, water_line,
water_poly, green, places. The layer names become the tippecanoe/source-layer
names used by src/lib/map/style.ts. Polygons come from closed ways only;
multipolygon relations are intentionally skipped (minimal basemap).
Requires pyosmium (pip install osmium). Part of scripts/build-basemap.sh.
"""
import json
import sys
from collections import defaultdict

import osmium

ROAD_CLASSES = {
    'motorway', 'trunk', 'primary', 'secondary', 'tertiary',
    'motorway_link', 'trunk_link', 'primary_link', 'secondary_link', 'tertiary_link',
    'unclassified', 'residential', 'living_street',
}
WATER_LINE_CLASSES = {'river', 'stream', 'canal'}
PLACE_CLASSES = {'city', 'town', 'village', 'hamlet', 'suburb'}
GREEN_LANDUSE = {'forest', 'grass', 'meadow', 'recreation_ground', 'cemetery', 'village_green'}
GREEN_NATURAL = {'wood', 'scrub', 'grassland', 'heath'}


def feature(geometry, properties):
    return {'type': 'Feature', 'geometry': geometry, 'properties': properties}


class Collector(osmium.SimpleHandler):
    def __init__(self):
        super().__init__()
        self.features = defaultdict(list)

    def node(self, n):
        place = n.tags.get('place', '')
        if place in PLACE_CLASSES and n.location.valid():
            self.features['places'].append(feature(
                {'type': 'Point', 'coordinates': [n.location.lon, n.location.lat]},
                {'name': n.tags.get('name', ''), 'place': place},
            ))

    def way(self, w):
        tags = w.tags
        coords = [[nd.lon, nd.lat] for nd in w.nodes if nd.location.valid()]
        if len(coords) < 2:
            return
        closed = len(coords) >= 4 and coords[0] == coords[-1]

        highway = tags.get('highway', '')
        if highway in ROAD_CLASSES:
            self.features['roads'].append(feature(
                {'type': 'LineString', 'coordinates': coords},
                {'highway': highway, 'name': tags.get('name', ''),
                 'bridge': tags.get('bridge', ''), 'tunnel': tags.get('tunnel', '')},
            ))
            return

        waterway = tags.get('waterway', '')
        if waterway in WATER_LINE_CLASSES:
            self.features['water_line'].append(feature(
                {'type': 'LineString', 'coordinates': coords},
                {'waterway': waterway, 'name': tags.get('name', '')},
            ))
            return

        if not closed:
            return
        natural = tags.get('natural', '')
        landuse = tags.get('landuse', '')
        leisure = tags.get('leisure', '')
        if natural == 'water' or waterway == 'riverbank' or landuse == 'reservoir':
            layer = 'water_poly'
        elif leisure == 'park' or landuse in GREEN_LANDUSE or natural in GREEN_NATURAL:
            layer = 'green'
        else:
            return
        self.features[layer].append(feature(
            {'type': 'Polygon', 'coordinates': [coords]},
            {'name': tags.get('name', '')},
        ))


def main():
    src, outdir = sys.argv[1], sys.argv[2]
    collector = Collector()
    collector.apply_file(src, locations=True)
    for layer in ('roads', 'water_line', 'water_poly', 'green', 'places'):
        features = collector.features.get(layer, [])
        path = f'{outdir}/{layer}.geojson'
        with open(path, 'w') as f:
            json.dump({'type': 'FeatureCollection', 'features': features}, f)
        print(f'{layer}: {len(features)} features -> {path}')


if __name__ == '__main__':
    main()
