"""Extract the Sunken City class database from a .w3x map file.

    python -I tools/extract/extract.py MAP.w3x [--out src/data/classes.json]
        [--icons public/icons.jpg] [--csv-dir exports/]

Writes the site data (tooltips keep their WC3 colour codes), an icon atlas, and
optionally CSV exports with plain text. Needs Pillow for the icon atlas.
"""
import argparse
import csv
import io
import json
import os
import re
import struct
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from classes import build_class, find_hero_branches, icon_paths, plain  # noqa: E402
from mpq import MapArchive  # noqa: E402
from objects import load_objects, parse_strings  # noqa: E402

ICON_SIZE_IN_PIXELS = 56
ICON_ATLAS_COLUMNS = 24
ICON_JPEG_QUALITY = 86
INFO_VERSION_WITH_GAME_VERSION = 28


def main():
    arguments = parse_arguments()
    archive = MapArchive(arguments.map)
    objects = load_objects(archive)
    script = archive.read('scripts\\war3map.j') or archive.read('war3map.j')
    if not script:
        sys.exit('No JASS script found in the map (Lua maps are not supported).')
    branches = list(find_hero_branches(script.decode('latin1')))
    atlas = write_icon_atlas(archive, icon_paths(branches, objects), arguments.icons)
    database = {
        'map': read_map_name(archive),
        'icons': {key: atlas[key] for key in ('size', 'columns', 'rows')},
        'classes': [build_class(branch, objects, atlas['index']) for branch in branches],
    }
    write_json(database, arguments.out)
    if arguments.csv_dir:
        write_csv_exports(database, arguments.csv_dir)
    report(database, atlas)


def parse_arguments():
    parser = argparse.ArgumentParser(description='Extract the Sunken City class database from a map file.')
    parser.add_argument('map', help='path to the .w3x map file')
    parser.add_argument('--out', default='src/data/classes.json')
    parser.add_argument('--icons', default='public/icons.jpg')
    parser.add_argument('--csv-dir', help='also write plain-text CSV exports to this folder')
    return parser.parse_args()


def read_map_name(archive):
    info = archive.read('war3map.w3i')
    version = struct.unpack_from('<i', info, 0)[0]
    position = 12 + (16 if version >= INFO_VERSION_WITH_GAME_VERSION else 0)
    raw_name = info[position:info.index(b'\0', position)].decode('utf-8', 'replace')
    match = re.fullmatch(r'TRIGSTR_(\d+)', raw_name)
    if match:
        strings = parse_strings(archive.read('war3map.wts').decode('utf-8', 'replace').lstrip('﻿'))
        return plain(strings.get(int(match.group(1)), raw_name))
    return plain(raw_name)


def write_icon_atlas(archive, paths, destination):
    from PIL import Image

    images, index = [], {}
    for path in paths:
        if not archive.contains(path):
            continue
        image = Image.open(io.BytesIO(archive.read(path)))
        index[path] = len(images)
        images.append(image.convert('RGB').resize((ICON_SIZE_IN_PIXELS, ICON_SIZE_IN_PIXELS), Image.LANCZOS))
    rows = (len(images) + ICON_ATLAS_COLUMNS - 1) // ICON_ATLAS_COLUMNS
    atlas = Image.new('RGB', (ICON_ATLAS_COLUMNS * ICON_SIZE_IN_PIXELS, rows * ICON_SIZE_IN_PIXELS))
    for position, image in enumerate(images):
        column, row = position % ICON_ATLAS_COLUMNS, position // ICON_ATLAS_COLUMNS
        atlas.paste(image, (column * ICON_SIZE_IN_PIXELS, row * ICON_SIZE_IN_PIXELS))
    os.makedirs(os.path.dirname(destination) or '.', exist_ok=True)
    atlas.save(destination, quality=ICON_JPEG_QUALITY, optimize=True)
    return {'size': ICON_SIZE_IN_PIXELS, 'columns': ICON_ATLAS_COLUMNS, 'rows': rows, 'index': index,
            'missing': len(paths) - len(images)}


def write_json(database, destination):
    os.makedirs(os.path.dirname(destination) or '.', exist_ok=True)
    with open(destination, 'w', encoding='utf-8', newline='\n') as handle:
        json.dump(database, handle, ensure_ascii=False, indent='\t')
        handle.write('\n')


def write_csv_exports(database, folder):
    os.makedirs(folder, exist_ok=True)
    classes = database['classes']
    tables = {
        'classes.csv': (['class', 'hero', 'attribute', 'specializations'],
                        [[c['name'], c['hero'], c['attribute'], ' / '.join(s['name'] for s in c['specializations'])]
                         for c in classes]),
        'specializations.csv': (['class', 'specialization', 'mastery_effect', 'other_effects'],
                                [[c['name'], s['name'], ' | '.join(map(plain, s['mastery'])),
                                  ' | '.join(map(plain, s['effects']))] for c in classes for s in c['specializations']]),
        'talents.csv': (['class', 'talent_id', 'talent', 'page', 'description'],
                        [[c['name'], t['id'], t['name'], t['page'], plain(t['tooltip'])]
                         for c in classes for t in c['talents']]),
        'abilities.csv': (['class', 'ability_id', 'ability', 'hotkey', 'description'],
                          [[c['name'], a['id'], a['name'], a['hotkey'], plain(a['tooltip'])]
                           for c in classes for a in c['abilities']]),
    }
    for name, (header, rows) in tables.items():
        with open(os.path.join(folder, name), 'w', newline='', encoding='utf-8-sig') as handle:
            writer = csv.writer(handle, delimiter=';')
            writer.writerow(header)
            writer.writerows(rows)


def report(database, atlas):
    classes = database['classes']
    print('%s: %d classes, %d specializations, %d talents, %d icons (%d missing from the map)' % (
        database['map'], len(classes), sum(len(c['specializations']) for c in classes),
        sum(len(c['talents']) for c in classes), len(atlas['index']), atlas['missing']))


if __name__ == '__main__':
    main()
