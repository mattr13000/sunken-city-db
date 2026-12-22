"""Build the glyph list and the item shop (filter categories, items, recipes) from the script and item data.

The shop is TasItemShop configured through GUI triggers:
- Trig_ItemshopGUI_Init_Categories_Actions declares each filter category (text, icon) into a udg_ShopCategory_* variable;
- Trig_ItemshopGUI_Init_Items_1/2_Actions register each item with the sum of its category variables;
- Trig_ItemshopGUI_Init_Recipes_Actions lists the materials of each fused item.
In game the filter keeps items holding all selected categories, or any of them when its mode button is toggled.
"""
import re

from classes import clean, function_body, plain, slug
from objects import field

CATEGORY_DECLARATION = re.compile(
    r'set udg_TasItemShop_Text="([^"]*)"\s*set udg_TasItemShop_Icon="([^"]*)"\s*'
    r'call TriggerExecute\(udg_TasItemShopCategory\)\s*set (udg_ShopCategory_\w+)=udg_TasItemShop_Category')
ITEM_REGISTRATION = re.compile(
    r"set udg_TasItemShop_Item='(\w{4})'\s*set udg_TasItemShop_Category=(.*?)\s*call TriggerExecute\(udg_TasItemShopAdd\)",
    re.S)
RECIPE = re.compile(
    r"set udg_TasItemShop_Item='(\w{4})'\s*((?:set udg_TasItemShop_Mats\[\d+\]='\w{4}'\s*)+)"
    r"call TriggerExecute\(udg_TasItemShopFusion\)")
CATEGORY_VARIABLE = re.compile(r'udg_ShopCategory_\w+')
STAT_PREFIX = 'Stat: '
GLYPH_DESCRIPTION = 'A generic Glyph.'
NOT_A_GLYPH = {'Reset Glyphs'}
FIRST_LINE_TAG = re.compile(r'^\|c[0-9a-fA-F]{8}([^|\n]*)\|r\n?')
NAME_COLOR = re.compile(r'^\|c[0-9a-fA-F]{2}([0-9a-fA-F]{6})')
SHOP_ITEM_FUNCTIONS = ('Trig_ItemshopGUI_Init_Items_1_Actions', 'Trig_ItemshopGUI_Init_Items_2_Actions')


def _split_tag(tooltip):
    """('Defensive Glyph', rest) when the tooltip starts with a coloured tag line, else (None, tooltip)."""
    match = FIRST_LINE_TAG.match(tooltip)
    if not match:
        return None, tooltip
    return match.group(1).strip(), tooltip[match.end():]


def find_categories(script):
    categories = []
    for text, icon_path, variable in CATEGORY_DECLARATION.findall(
            function_body(script, 'Trig_ItemshopGUI_Init_Categories_Actions')):
        is_stat = text.startswith(STAT_PREFIX)
        name = text[len(STAT_PREFIX):] if is_stat else text
        categories.append({'id': slug(name), 'name': name, 'group': 'Stats' if is_stat else 'Traits',
                           'variable': variable, 'iconPath': icon_path.replace('\\\\', '\\')})
    return categories


def find_shop_items(script):
    """[(item id, [category variables])] in shop order."""
    registrations = []
    for function_name in SHOP_ITEM_FUNCTIONS:
        for item_id, expression in ITEM_REGISTRATION.findall(function_body(script, function_name)):
            registrations.append((item_id, CATEGORY_VARIABLE.findall(expression)))
    return registrations


def find_recipes(script):
    recipes = {}
    for item_id, materials in RECIPE.findall(function_body(script, 'Trig_ItemshopGUI_Init_Recipes_Actions')):
        recipes[item_id] = re.findall(r"='(\w{4})'", materials)
    return recipes


def build_shop(script, items, icon_names):
    categories = find_categories(script)
    category_by_variable = {category['variable']: category['id'] for category in categories}
    recipes = find_recipes(script)
    shop_items = []
    for item_id, variables in find_shop_items(script):
        item = items.get(item_id)
        raw_name = field(item, 'unam') or item_id
        color = NAME_COLOR.match(raw_name)
        kind, tooltip = _split_tag(clean(field(item, 'utub')))
        shop_items.append({
            'id': item_id,
            'name': plain(raw_name),
            'color': '#' + color.group(1).lower() if color else None,
            'kind': kind or 'Item',
            'cost': field(item, 'igol') or 0,
            'categories': [category_by_variable[variable] for variable in variables if variable in category_by_variable],
            'tooltip': tooltip,
            'icon': icon_names.get(field(item, 'iico')),
            'components': recipes.get(item_id, []),
        })
    public_categories = [{'id': c['id'], 'name': c['name'], 'group': c['group'], 'icon': icon_names.get(c['iconPath'])}
                         for c in categories]
    return {'categories': public_categories, 'items': shop_items}


def build_glyphs(items, icon_names):
    glyphs = []
    for item_id, item in items.items():
        name = plain(field(item, 'unam') or '')
        if field(item, 'ides') != GLYPH_DESCRIPTION or name in NOT_A_GLYPH:
            continue
        glyph_type, tooltip = _split_tag(clean(field(item, 'utub')))
        glyphs.append({'id': slug(name), 'itemId': item_id, 'name': name,
                       'type': (glyph_type or 'Glyph').replace(' Glyph', ''),
                       'tooltip': tooltip, 'icon': icon_names.get(field(item, 'iico'))})
    return sorted(glyphs, key=lambda glyph: (glyph['type'], glyph['name']))


def shop_icon_paths(script, items):
    paths = [category['iconPath'] for category in find_categories(script)]
    paths += [field(items.get(item_id), 'iico') for item_id, _ in find_shop_items(script)]
    paths += [field(item, 'iico') for item in items.values() if field(item, 'ides') == GLYPH_DESCRIPTION]
    return [path for path in paths if path]
