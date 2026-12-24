"""Extract the Sunken City database (classes, glyphs, shop items, drops) from a .w3x map file.

    python -I -B tools/extract/extract.py MAP.w3x [--data-dir src/data] [--icons-dir public/icons] [--csv-dir exports/]
                                          [--game-dir "C:/Program Files (x86)/Warcraft III" | --no-game]

Writes the site data (tooltips keep their WC3 colour codes), one WebP file per icon,
and optionally CSV exports with plain text. Needs Pillow for the icons.
Icons from the base game are not in the map: they are read from a local Warcraft III installation when one is found.
"""
import argparse
import csv
import io
import json
import os
import re
import shutil
import struct
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from casc import GameStorage  # noqa: E402
from classes import (append_priest_inner_faith, append_specialization_abilities, append_unit_abilities, build_class,  # noqa: E402
                     find_hero_branches, icon_paths, plain, specialization_icon_paths)
from drops import build_drops  # noqa: E402
from mpq import MapArchive  # noqa: E402
from objects import ability_defaults, fill_default_icons, load_objects, parse_strings  # noqa: E402
from shop import build_glyphs, build_shop, shop_icon_paths  # noqa: E402

ICON_SIZE_IN_PIXELS = 64
ICON_WEBP_QUALITY = 82
INFO_VERSION_WITH_GAME_VERSION = 28
DEFAULT_GAME_FOLDERS = ['C:/Program Files (x86)/Warcraft III', 'C:/Program Files/Warcraft III']


def main():
    arguments = parse_arguments()
    archive = MapArchive(arguments.map)
    objects = load_objects(archive)
    game = open_game(arguments)
    if game:
        fill_default_icons(objects, game)
    script = archive.read('scripts\\war3map.j') or archive.read('war3map.j')
    if not script:
        sys.exit('No JASS script found in the map (Lua maps are not supported).')
    script = script.decode('latin1')
    branches = list(find_hero_branches(script))
    append_specialization_abilities(branches, script, objects['abilities'])
    paths = icon_paths(branches, objects) + shop_icon_paths(script, objects['items'])
    try:
        drops = build_drops(script, objects)
    except ValueError as error:
        sys.exit(str(error))
    paths.extend(item['icon'] for item in drops if item['icon'])
    append_unit_abilities(branches, objects)
    append_priest_inner_faith(branches, script, objects['abilities'])
    spec_icons = specialization_icon_paths(script)
    specialization_paths = list(dict.fromkeys(path for levels in spec_icons.values() for path in levels.values()))
    paths.extend(icon_paths(branches, objects))
    paths.extend(specialization_paths)
    icons = write_icons([archive, game], list(dict.fromkeys(paths)), arguments.icons_dir)
    for path in specialization_paths:
        if path not in icons['names']:
            print(f'Missing specialization icon: {path}')
    for item in drops:
        icon = icons['names'].get(item['icon'])
        if icon is None and not arguments.no_game:
            sys.exit(f"Missing drop icon for {item['id']}: {item['icon']}")
        item['icon'] = icon
    map_name = read_map_name(archive)
    defaults = ability_defaults(game)
    database = {
        'classes': {
            'map': map_name,
            'classes': [build_class(branch, objects, icons['names'], spec_icons, defaults) for branch in branches],
        },
        'glyphs': {'map': map_name, 'glyphs': build_glyphs(objects['items'], icons['names'])},
        'drops': {'map': map_name, 'items': drops},
        'items': dict({'map': map_name}, **build_shop(script, objects['items'], icons['names'])),
    }
    for name, content in database.items():
        write_json(content, os.path.join(arguments.data_dir, name + '.json'))
    if arguments.csv_dir:
        write_csv_exports(database, arguments.csv_dir)
    report(map_name, database, icons)


def parse_arguments():
    parser = argparse.ArgumentParser(description='Extract the Sunken City database from a map file.')
    parser.add_argument('map', help='path to the .w3x map file')
    parser.add_argument('--data-dir', default='src/data')
    parser.add_argument('--icons-dir', default='public/icons')
    parser.add_argument('--game-dir', help='Warcraft III installation for the base-game icons (default: standard folder)')
    parser.add_argument('--no-game', action='store_true', help='leave base-game icons missing')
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


def icon_file_name(path, taken):
    """'ReplaceableTextures\\CommandButtons\\BTNPlateBar.blp' -> 'btnplatebar', suffixed when already taken."""
    base = re.sub(r'[^a-z0-9]+', '-', os.path.splitext(path.replace('\\', '/').split('/')[-1])[0].lower()).strip('-')
    name, suffix = base, 2
    while name in taken:
        name, suffix = '%s-%d' % (base, suffix), suffix + 1
    return name


def open_game(arguments):
    """The local game installation, or None: base-game icons then stay missing."""
    if arguments.no_game:
        return None
    if arguments.game_dir:
        return GameStorage(arguments.game_dir)
    folder = next((f for f in DEFAULT_GAME_FOLDERS if os.path.isfile(os.path.join(f, '.build.info'))), None)
    if folder is None:
        print('No Warcraft III installation found: base-game icons stay missing (see --game-dir).')
        return None
    return GameStorage(folder)


def write_icons(sources, paths, folder):
    """Write one WebP per icon, read from the first source holding it (the map, then the game)."""
    from PIL import Image

    shutil.rmtree(folder, ignore_errors=True)
    os.makedirs(folder)
    names, from_game = {}, 0
    for path in paths:
        source = next((s for s in sources if s is not None and s.contains(path)), None)
        if source is None:
            continue
        from_game += source is not sources[0]
        name = icon_file_name(path, set(names.values()))
        image = Image.open(io.BytesIO(source.read(path))).convert('RGB')
        if image.size != (ICON_SIZE_IN_PIXELS, ICON_SIZE_IN_PIXELS):
            image = image.resize((ICON_SIZE_IN_PIXELS, ICON_SIZE_IN_PIXELS), Image.LANCZOS)
        image.save(os.path.join(folder, name + '.webp'), quality=ICON_WEBP_QUALITY, method=6)
        names[path] = name
    return {'names': names, 'fromGame': from_game, 'missing': len(paths) - len(names)}


def write_json(database, destination):
    os.makedirs(os.path.dirname(destination) or '.', exist_ok=True)
    with open(destination, 'w', encoding='utf-8', newline='\n') as handle:
        json.dump(database, handle, ensure_ascii=False, indent='\t')
        handle.write('\n')


def write_csv_exports(database, folder):
    os.makedirs(folder, exist_ok=True)
    classes = database['classes']['classes']
    category_names = {category['id']: category['name'] for category in database['items']['categories']}
    item_names = {item['id']: item['name'] for item in database['items']['items']}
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
        'glyphs.csv': (['glyph', 'type', 'description'],
                       [[g['name'], g['type'], plain(g['tooltip'])] for g in database['glyphs']['glyphs']]),
        'drops.csv': (['item_id', 'item', 'group', 'rarity', 'class', 'source', 'description'],
                      [[i['id'], i['name'], i['group'], i['rarity'], i['classId'], i['source'], plain(i['tooltip'])]
                       for i in database['drops']['items']]),
        'items.csv': (['item_id', 'item', 'kind', 'cost', 'categories', 'built_from', 'description'],
                      [[i['id'], i['name'], i['kind'], i['cost'], ' / '.join(category_names[c] for c in i['categories']),
                        ' + '.join(item_names.get(m, m) for m in i['components']), plain(i['tooltip'])]
                       for i in database['items']['items']]),
    }
    for name, (header, rows) in tables.items():
        with open(os.path.join(folder, name), 'w', newline='', encoding='utf-8-sig') as handle:
            writer = csv.writer(handle, delimiter=';')
            writer.writerow(header)
            writer.writerows(rows)


def report(map_name, database, icons):
    classes = database['classes']['classes']
    shop = database['items']
    print('%s: %d classes, %d specializations, %d talents, %d glyphs, %d shop items in %d categories '
          '(%d recipes), %d icons (%d from the game, %d missing)' % (
              map_name, len(classes), sum(len(c['specializations']) for c in classes),
              sum(len(c['talents']) for c in classes), len(database['glyphs']['glyphs']), len(shop['items']),
              len(shop['categories']), sum(1 for i in shop['items'] if i['components']), len(icons['names']),
              icons['fromGame'], icons['missing']))


if __name__ == '__main__':
    main()
