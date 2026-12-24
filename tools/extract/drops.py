"""Extract equipment drops and quest rewards from map registrations and item tooltips."""
import re
from collections import Counter

from classes import clean, function_body, plain, slug
from objects import field
from shop import NAME_COLOR, find_categories, find_shop_items, split_tag

WANDERER_ITEMS = ('I052', 'I048', 'I053', 'I04A', 'I0HU', 'I09E', 'I044', 'I0BR')
EXTRA_QUEST_ITEMS = ('I080', 'I0QS', 'I0QR', 'I0QQ', 'I0QP')
SOURCES = {
    **dict.fromkeys(WANDERER_ITEMS, 'Mysterious Wanderer, after selling him an Eye of the Titans'),
    'I0A9': 'Very rare random drop, once per game',
    'I0JH': 'Found on the ground',
    'I0HE': 'Vault puzzle: place the three Royal Rubies',
    'I0JJ': 'Tomb of the First King',
    'I0F8': 'Captain Drough',
    'I0F9': 'Skeletal Pirates or Captain Drough',
    'I0E9': 'No known source',
    'I06X': 'Quest: The Sinner',
    'I0DB': 'Quest: Graverobber',
    'I0GF': 'Quest: Awaken the Watchers',
    'I080': "Combine Queen's Tiara, Scepter of the King and the recipe",
    **dict.fromkeys(EXTRA_QUEST_ITEMS[1:], 'Challenge: Rolling in the Deep (one of four). Also a random uncommon drop'),
    'I01R': "Also drops from Atal'ai",
}
GROUP_COUNTS = {'legendary': 9, 'unique': 6, 'quest': 8, 'class': 99, 'epic': 174}
RARITIES = {'f28302': 'legendary', '7c2abb': 'epic', '1e53c9': 'rare', '40da00': 'uncommon'}
STAT_ALIASES = {
    'Damage': 'attack-damage',
    'Health per second': 'health-regen',
    'to Primary Attribute': 'primary-attribute',
    'to All Stats': 'all-stats',
}
EXTRA_STATS = {'strength', 'agility', 'intelligence', 'magic-find', 'movement-speed', 'lifesteal'}


def class_id(script_name):
    return slug(re.sub(r'(?<=[a-z])(?=[A-Z])', ' ', script_name))


def registrations(script, objects):
    wanderer = (field(objects['units'].get('h022'), 'usei') or '').split(',')
    legends = [(item_id, 'legendary', None) for item_id in [*wanderer, 'I0A9']]
    uniques = re.findall(r"udg_Drops_Epic\[udg_Epic_UniqueIndex\]='(\w{4})'",
                         function_body(script, 'Trig_Register_Unique_Epics_Actions'))
    quests = [item_id for item_id, item in objects['items'].items()
              if split_tag(clean(field(item, 'utub')).replace('|n', '\n'))[0] == 'Quest Reward']
    class_items = re.findall(r"udg_ClassItems_(\w+)\[\d+\]='(\w{4})'",
                             function_body(script, 'Trig_Acquisition_Actions'))
    epics = re.findall(r"udg_Drops_Epic\[\d+\]='(\w{4})'",
                       function_body(script, 'Trig_Initialization_Items_Actions'))
    return (legends + [(item_id, 'unique', None) for item_id in uniques]
            + [(item_id, 'quest', None) for item_id in [*quests, *EXTRA_QUEST_ITEMS]]
            + [(item_id, 'class', class_id(name))
               for name, item_id in class_items]
            + [(item_id, 'epic', None) for item_id in epics])


def positive_stats(tooltip, known_stats, item_id):
    stats = []
    for line in plain(tooltip).splitlines():
        match = re.fullmatch(r'\+(\d+(?:\.\d+)?)%?\s+(.+)', line.strip())
        if not match or float(match[1]) <= 0:
            continue
        label = match[2]
        stat = 'mana-regen' if re.fullmatch(r'Mana per \d+ seconds', label) else STAT_ALIASES.get(label, slug(label))
        if stat not in known_stats:
            raise ValueError(f'Unknown bonus for {item_id}: {line}')
        if stat not in stats:
            stats.append(stat)
    return stats


def build_drops(script, objects):
    items = objects['items']
    missing = SOURCES.keys() - items.keys()
    if missing:
        raise ValueError('Drop source table items missing from map: ' + ', '.join(sorted(missing)))
    shop_ids = {item_id for item_id, _ in find_shop_items(script)}
    known_stats = EXTRA_STATS | {c['id'] for c in find_categories(script) if c['group'] == 'Stats'}
    drops = []
    seen = set()
    for item_id, group, class_id in registrations(script, objects):
        source = SOURCES.get(item_id)
        if group in {'legendary', 'unique', 'quest'} and source is None:
            raise ValueError(f'Missing source for {group} drop {item_id}')
        if item_id in seen or item_id in shop_ids or item_id not in items:
            raise ValueError(f'Invalid {group} drop {item_id}: duplicate, shop item, or missing from map')
        seen.add(item_id)
        item = items[item_id]
        raw_name = field(item, 'unam') or ''
        color = NAME_COLOR.match(raw_name)
        rarity = RARITIES.get(color[1].lower()) if color else None
        if not rarity:
            raise ValueError(f'Unknown drop rarity for {item_id}: {raw_name}')
        tooltip = clean(field(item, 'utub')).replace('|n', '\n')
        tag, body = split_tag(tooltip)
        if tag == 'Quest Reward':
            tooltip = body
        drops.append({'id': item_id, 'name': plain(raw_name), 'group': group, 'rarity': rarity,
                      'classId': class_id, 'source': source, 'stats': positive_stats(tooltip, known_stats, item_id),
                      'tooltip': tooltip, 'icon': field(item, 'iico')})
    counts = Counter(item['group'] for item in drops)
    if counts != GROUP_COUNTS:
        raise ValueError(f'Unexpected drop counts: {dict(counts)}; expected {GROUP_COUNTS}')
    order = list(GROUP_COUNTS)
    return sorted(drops, key=lambda item: (order.index(item['group']), item['classId'] or '', item['name']))
