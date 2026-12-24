"""Build the playable class records from the map script and object data.

The hero selection triggers (Trig_Select_<Attr>_Hero_Actions) are the source of truth:
each branch names the hero unit, its talent shop items, its abilities and its
specialization ability. Specializations are the levels of that ability, limited by its
level count; its higher levels hold stale texts the game never reads.
Specialization change triggers supply additional abilities named by those effects.
"""
import re

from objects import field

ATTRIBUTES = {'Str': 'Strength', 'Agi': 'Agility', 'Int': 'Intelligence'}
PAGE_BUTTON_ITEMS = {'I0MD', 'I0MC'}  # "Next Page" and "Previous Page" in the talent shop
TALENTS_PER_PAGE_SLOTS = 10
MAXIMUM_SPECIALIZATIONS = 3
COLOR_CODE = re.compile(r'\|c[0-9a-fA-F]{8}|\|r')
LEADING_BULLET = re.compile(r'^\s*(\|c[0-9a-fA-F]{8})?[\u2022\ufffd](\|r)?\s*')
# Ability tooltips end with "Cooldown: " and the game appends the value at runtime.
EMPTY_COOLDOWN = re.compile(r'\n*\|c[0-9a-fA-F]{8}Cooldown: ?(\|r)?\s*$')
SPEC_INTRO = re.compile(r'^.*?switches between the different [^\n]*?Specializations(\|r)?\.\s*', re.S)
REPLACEMENT = re.compile(r'Replaces (.+?) with (.+?)\.$')
# Effects use a shorter name than the ability itself.
ABILITY_ALIASES = {'Tree of Life': 'Tree of Life Form'}
EXCLUDED_UNIT_ABILITIES = {'A0H2', 'A06A', 'A0BU'}


def specialization_icon_paths(script):
    actions = function_body(script.replace('\r', ''), 'Trig_Specialization_Change_Actions')
    icons = {}
    parts = re.split(r'set udg_Mastery_Unit=(udg_Hero_\w+?)(?=if\(|\s)', actions)
    for hero, branch in zip(parts[1::2], parts[2::2]):
        for level, target, path in re.findall(
            r"SetUnitAbilityLevelSwapped\(GetSpellAbilityId\(\),GetTriggerUnit\(\),(\d+)\)\s*"
            r"""call BlzSetAbilityIcon\(('(?:\w{4})'|GetSpellAbilityId\(\)),"([^"]+)"\)""", branch
        ):
            key = hero if target == 'GetSpellAbilityId()' else target.strip("'")
            icons.setdefault(key, {})[int(level)] = path.replace('\\\\', '\\')
    return icons


def append_unit_abilities(branches, objects):
    for branch in branches:
        unit = objects['units'][branch['unit_id']]
        added = branch['abilities']
        for field_id in ('uabi', 'uhab'):
            for ability_id in (field(unit, field_id) or '').split(','):
                if ability_id in added or ability_id in EXCLUDED_UNIT_ABILITIES:
                    continue
                ability = objects['abilities'].get(ability_id)
                record = _ability(ability_id, ability, {})
                if record['name'] != 'Attribute Bonus' and plain(record['tooltip']).strip():
                    added.append(ability_id)


def append_priest_inner_faith(branches, script, abilities):
    """Include the Inner Faith variants swapped without a specialization effect line."""
    actions = function_body(script.replace('\r', ''), 'Trig_Specialization_Change_Actions')
    candidates = re.findall(r"UnitAddAbilityBJ\('([\w]{4})',\s*udg_Hero_Priest\)", actions)
    priest = next((branch for branch in branches if branch['hero_variable'] == 'udg_Hero_Priest'), None)
    if priest is None:
        return
    added = priest['abilities']
    for ability_id in candidates:
        if ability_id in added:
            continue
        record = _ability(ability_id, abilities.get(ability_id), {})
        if record['name'].startswith('Inner Faith: ') and plain(record['tooltip']).strip():
            added.append(ability_id)


def plain(text):
    return COLOR_CODE.sub('', text or '')


def clean(text):
    return (text or '').replace('\r', '').replace('�', '•')


def slug(text):
    return re.sub(r'[^a-z0-9]+', '-', text.lower()).strip('-')


def function_body(script, name):
    match = re.search(r'function ' + re.escape(name) + r' takes.*?endfunction', script, re.S)
    return match.group(0) if match else ''


def find_hero_branches(script):
    """Yield one dict per playable hero found in the three hero selection triggers."""
    for short_attribute in ATTRIBUTES:
        actions = function_body(script, 'Trig_Select_%s_Hero_Actions' % short_attribute)
        parts = re.split(r'if\((Trig_Select_%s_Hero_Func\w+C)\(\)\)then' % short_attribute, actions)
        for condition, branch in zip(parts[1::2], parts[2::2]):
            branch = branch.split('if(Trig_Select')[0]
            if 'set udg_Talents_%s[1]' % short_attribute not in branch:
                continue
            unit_ids = re.findall(r"'(\w{4})'", function_body(script, condition))
            yield {
                'attribute': ATTRIBUTES[short_attribute],
                'hero_variable': re.search(r'set (udg_Hero_\w+)\s*=\s*GetSoldUnit\(\)', branch).group(1),
                'unit_id': unit_ids[0],
                'talents': _indexed_ids(branch, 'udg_Talents_' + short_attribute),
                'abilities': _indexed_ids(branch, 'udg_Ability_' + short_attribute),
                'spec_candidates': re.findall(r"BlzGetAbilityExtendedTooltip\('(\w{4})'", branch),
            }


def _indexed_ids(branch, variable):
    pairs = re.findall(r"set %s\[(\d+)\]='(\w{4})'" % re.escape(variable), branch)
    return [object_id for _, object_id in sorted(pairs, key=lambda pair: int(pair[0]))]


def build_specializations(ability):
    level_count = int(field(ability, 'alev') or MAXIMUM_SPECIALIZATIONS)
    specializations = []
    for level in range(1, min(level_count, MAXIMUM_SPECIALIZATIONS) + 1):
        title = ability['fields'].get('atp1', {}).get(level)
        if not title:
            continue
        name = plain(title).split(':')[-1].strip()
        body = SPEC_INTRO.sub('', clean(ability['fields'].get('aub1', {}).get(level)))
        lines = [LEADING_BULLET.sub('', line) for line in body.split('\n') if line.strip()]
        if lines and plain(lines[0]).strip().rstrip(':').strip() == name:
            lines = lines[1:]
        specializations.append({
            'name': name,
            'mastery': [line for line in lines if 'Mastery' in line],
            'effects': [line for line in lines if 'Mastery' not in line],
        })
    return specializations


def _pick_spec_ability(candidates, abilities):
    named = [ability_id for ability_id in candidates if plain(field(abilities[ability_id], 'anam')) == 'Specialization']
    return named[0] if named else candidates[-1]


def append_specialization_abilities(branches, script, abilities):
    """Append named replacements in trigger order, before looking up icons."""
    candidates = {}
    # The script can put carriage returns inside statements.
    for body in re.findall(r'function Trig_Specialization_Change_\w+ takes\b(.*?)endfunction',
                           script.replace('\r', ''), re.S):
        for ability_id, hero in re.findall(
            r"Unit(?:Add|Remove)AbilityBJ\(\s*'(\w{4})'\s*,\s*(udg_Hero_\w+)\s*\)", body
        ):
            candidates.setdefault(hero, {})[ability_id] = None

    for branch in branches:
        spec_id = _pick_spec_ability(branch['spec_candidates'], abilities)
        names = {
            ABILITY_ALIASES.get(name, name)
            for spec in build_specializations(abilities[spec_id])
            for effect in spec['effects']
            for pair in REPLACEMENT.findall(plain(effect).strip())
            for name in pair
        }
        added = branch['abilities']
        known_names = {_ability(ability_id, abilities.get(ability_id), {})['name'] for ability_id in added}
        for ability_id in candidates.get(branch['hero_variable'], {}):
            ability = abilities.get(ability_id)
            if not ability or ability_id in added:
                continue
            record = _ability(ability_id, ability, {})
            name = record['name']
            if name in names and name not in known_names and plain(record['tooltip']).strip():
                added.append(ability_id)
                known_names.add(name)


def build_class(branch, objects, icon_names, spec_icons, defaults):
    units, items, abilities = objects['units'], objects['items'], objects['abilities']
    unit = units[branch['unit_id']]
    spec_ability_id = _pick_spec_ability(branch['spec_candidates'], abilities)
    specializations = build_specializations(abilities[spec_ability_id])
    paths = spec_icons.get(spec_ability_id, spec_icons.get(branch['hero_variable'], {}))
    for level, specialization in enumerate(specializations, 1):
        specialization['icon'] = icon_names.get(paths.get(level))
    name_with_color = field(unit, 'unam')
    color = re.match(r'\|c[0-9a-fA-F]{2}([0-9a-fA-F]{6})', name_with_color)
    return {
        'id': slug(plain(name_with_color)),
        'name': plain(name_with_color),
        'color': '#' + color.group(1).lower() if color else None,
        'hero': field(unit, 'upro'),
        'attribute': branch['attribute'],
        'unitId': branch['unit_id'],
        'stats': _base_stats(unit),
        'description': clean(field(unit, 'utub')),
        'icon': icon_names.get(field(unit, 'uico')),
        'specializations': specializations,
        'talents': _talents(branch['talents'], items, icon_names),
        'abilities': [
            _ability(ability_id, abilities.get(ability_id), icon_names, defaults)
            for ability_id in branch['abilities']
        ],
    }


def _base_stats(unit):
    keys = {
        'strength': 'ustr', 'agility': 'uagi', 'intelligence': 'uint',
        'strengthPerLevel': 'ustp', 'agilityPerLevel': 'uagp', 'intelligencePerLevel': 'uinp',
        'health': 'uhpm', 'mana': 'umpm', 'armor': 'udef', 'range': 'ua1r', 'attackCooldown': 'ua1c',
    }
    stats = {name: field(unit, field_id) for name, field_id in keys.items()}
    return {name: round(value, 2) if isinstance(value, float) else value for name, value in stats.items()}


def _talents(talent_ids, items, icon_names):
    talents = []
    for slot, talent_id in enumerate(talent_ids, 1):
        if talent_id in PAGE_BUTTON_ITEMS:
            continue
        item = items.get(talent_id)
        talents.append({
            'id': talent_id,
            'name': field(item, 'unam'),
            'tooltip': clean(field(item, 'utub')),
            'icon': icon_names.get(field(item, 'iico')),
            'page': 1 if slot <= TALENTS_PER_PAGE_SLOTS else 2,
        })
    return talents


def _ability(ability_id, ability, icon_names, defaults=None):
    title = (ability or {}).get('fields', {}).get('atp1', {}).get(1)
    name = plain(title or field(ability, 'anam') or ability_id).split(' [')[0].strip()
    record = {
        'id': ability_id,
        'name': name.removesuffix(' (Passive)'),
        'hotkey': field(ability, 'ahky') or None,
        'tooltip': EMPTY_COOLDOWN.sub('', clean((ability or {}).get('fields', {}).get('aub1', {}).get(1))),
        'icon': icon_names.get(field(ability, 'aart')),
    }
    if defaults is not None:
        base = defaults.get((ability or {}).get('base', ability_id), {})
        for name, field_id in (('mana', 'amcs'), ('cooldown', 'acdn')):
            value = field(ability, field_id, 1)
            value = base.get(field_id) if value is None else value
            record[name] = round(value, 3) if value else None
    return record


def icon_paths(branches, objects):
    """Every icon path used by the classes, in a stable order."""
    units, items, abilities = objects['units'], objects['items'], objects['abilities']
    paths = []
    for branch in branches:
        spec_ability = abilities[_pick_spec_ability(branch['spec_candidates'], abilities)]
        paths.append(field(units[branch['unit_id']], 'uico'))
        paths.append(field(spec_ability, 'aart'))
        paths += [field(items.get(talent_id), 'iico') for talent_id in branch['talents']]
        paths += [field(abilities.get(ability_id), 'aart') for ability_id in branch['abilities']]
    return list(dict.fromkeys(path for path in paths if path))
