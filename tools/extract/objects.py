"""Parse Warcraft III object data (units, items, abilities) and the map string table.

Text fields of Reforged maps live in the war3mapSkin.* files, so both halves are merged.
Strings that reference the table (TRIGSTR_123) are resolved to their text.
Object data only stores what the map changes: an icon the map keeps comes from the game's profile files.
"""
import re
import struct

OBJECT_FILES = {
    'units': ('war3map.w3u', 'war3mapSkin.w3u', False),
    'items': ('war3map.w3t', 'war3mapSkin.w3t', False),
    'abilities': ('war3map.w3a', 'war3mapSkin.w3a', True),
}
TYPE_INT, TYPE_REAL, TYPE_UNREAL, TYPE_STRING = 0, 1, 2, 3
NO_ID = '\0\0\0\0'
GAME_ICON_PROFILES = {
    'units': ('uico', 'Units\\UnitSkin.txt'),
    'items': ('iico', 'Units\\ItemFunc.txt'),
    'abilities': ('aart', 'Units\\AbilitySkin.txt'),
}


def parse_strings(text):
    pattern = re.compile(r'STRING (\d+)[^\n]*\n(?://[^\n]*\n)?\{\r?\n(.*?)\r?\n\}', re.S)
    return {int(match.group(1)): match.group(2) for match in pattern.finditer(text)}


def _decode(raw):
    try:
        return raw.decode('utf-8')
    except UnicodeDecodeError:
        return raw.decode('cp1252', 'replace')


class _Reader:
    def __init__(self, buffer):
        self.buffer = buffer
        self.position = 0

    def integer(self):
        value = struct.unpack_from('<i', self.buffer, self.position)[0]
        self.position += 4
        return value

    def real(self):
        value = struct.unpack_from('<f', self.buffer, self.position)[0]
        self.position += 4
        return value

    def identifier(self):
        value = self.buffer[self.position:self.position + 4].decode('latin1')
        self.position += 4
        return value

    def string(self):
        end = self.buffer.index(b'\0', self.position)
        value = _decode(self.buffer[self.position:end])
        self.position = end + 1
        return value


def _read_value(reader, field_type):
    if field_type == TYPE_INT:
        return reader.integer()
    if field_type in (TYPE_REAL, TYPE_UNREAL):
        return reader.real()
    if field_type == TYPE_STRING:
        return reader.string()
    raise ValueError('Unknown field type %d at byte %d' % (field_type, reader.position))


def parse_object_file(buffer, has_levels, strings):
    """Return {object id: {'base': id, 'fields': {field id: {level: value}}}}."""
    reader = _Reader(buffer)
    version = reader.integer()
    objects = {}
    for _table in ('original', 'custom'):
        for _ in range(reader.integer()):
            base_id, new_id = reader.identifier(), reader.identifier()
            fields = _read_modifications(reader, version, has_levels, strings)
            objects[new_id if new_id != NO_ID else base_id] = {'base': base_id, 'fields': fields}
    return objects


def _read_modifications(reader, version, has_levels, strings):
    fields = {}
    set_count = reader.integer() if version >= 3 else 1
    for _ in range(set_count):
        if version >= 3:
            reader.integer()
        for _ in range(reader.integer()):
            field_id, field_type = reader.identifier(), reader.integer()
            level = 0
            if has_levels:
                level = reader.integer()
                reader.integer()
            value = _read_value(reader, field_type)
            reader.identifier()
            fields.setdefault(field_id, {})[level] = _resolve(value, strings)
    return fields


def _resolve(value, strings):
    if isinstance(value, str):
        match = re.fullmatch(r'TRIGSTR_(\d+)', value)
        if match:
            return strings.get(int(match.group(1)), value)
    return value


def load_objects(archive):
    """Return {'units': ..., 'items': ..., 'abilities': ...} with skin text merged in."""
    strings = parse_strings(_decode(archive.read('war3map.wts')).lstrip('﻿'))
    result = {}
    for kind, (data_file, skin_file, has_levels) in OBJECT_FILES.items():
        merged = parse_object_file(archive.read(data_file), has_levels, strings)
        skin_buffer = archive.read(skin_file)
        if skin_buffer:
            for object_id, skin in parse_object_file(skin_buffer, has_levels, strings).items():
                target = merged.setdefault(object_id, skin)
                if target is not skin:
                    for field_id, levels in skin['fields'].items():
                        target['fields'].setdefault(field_id, {}).update(levels)
        result[kind] = merged
    return result


def field(game_object, field_id, level=0):
    """The value of a field at a level, falling back to level 1, or None."""
    levels = (game_object or {}).get('fields', {}).get(field_id, {})
    if level in levels:
        return levels[level]
    return levels.get(1)


def fill_default_icons(objects, game):
    """Give objects whose icon the map keeps the icon of their base object in the game."""
    for kind, (field_id, profile_path) in GAME_ICON_PROFILES.items():
        default_icons = _read_profile_values(game.read(profile_path) or b'', 'Art')
        for game_object in objects[kind].values():
            default_icon = default_icons.get(game_object['base'])
            if default_icon and not field(game_object, field_id):
                game_object['fields'][field_id] = {0: default_icon}


def ability_defaults(game):
    """Read rank 1 mana and cooldown by base ability alias from AbilityData.slk."""
    if game is None:
        return {}
    rows = {}
    row = 1
    for line in _decode(game.read('units\\abilitydata.slk') or b'').splitlines():
        match = re.match(r'C;X(\d+)(?:;Y(\d+))?;K(.*)', line)
        if match:
            column, new_row, value = match.groups()
            row = int(new_row) if new_row else row
            rows.setdefault(row, {})[column] = value.strip('"').strip()
    columns = {name: column for column, name in rows.pop(1, {}).items()}
    if not columns:
        return {}
    return {
        cells[columns['alias']]: {
            field_id: float(cells[columns[name]])
            for field_id, name in (('amcs', 'Cost1'), ('acdn', 'Cool1'))
            if cells.get(columns[name], '-') not in ('', '-')
        }
        for cells in rows.values() if columns['alias'] in cells
    }


def _read_profile_values(buffer, key):
    """{object id: first value of key} from a game profile file ('[gcel]' sections of 'Key=value' lines)."""
    values, section = {}, None
    for line in _decode(buffer).splitlines():
        line = line.strip()
        if line.startswith('[') and line.endswith(']'):
            section = line[1:-1]
        elif section and line.startswith(key + '='):
            values.setdefault(section, line[len(key) + 1:].split(',')[0].strip('"'))
    return values
