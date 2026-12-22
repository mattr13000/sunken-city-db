"""Render supplied map heroes offline with Chrome and encode transparent site assets."""
import argparse
import base64
import io
import json
import os
from pathlib import Path
import struct
import subprocess
import sys
import tempfile

from PIL import Image

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / 'extract'))
from casc import GameStorage
from classes import find_hero_branches, plain, slug
from mpq import MapArchive
from objects import load_objects, field

FPS = 30
CHROME = Path(os.environ.get('PROGRAMFILES', '')) / 'Google/Chrome/Application/chrome.exe'
GAME = Path(os.environ.get('PROGRAMFILES(X86)', '')) / 'Warcraft III'
# Only fall back to another form of the same named hero in this map.
ALTERNATE_FORMS = {'tinker': 'N04I', 'shaman': 'O016'}
TEXTURE_ALIASES = {r'textures\clouds8x8.blp': r'ReplaceableTextures\Weather\Clouds8x8.blp'}


def hero_models(archive):
    units = load_objects(archive)['units']
    script = archive.read('scripts\\war3map.j') or archive.read('war3map.j')
    for branch in find_hero_branches(script.decode('latin1')):
        unit = units[branch['unit_id']]
        hero = slug(plain(field(unit, 'unam')))
        path = field(unit, 'umdl')
        model = path.rsplit('.', 1)[0] + '.mdx' if path else None
        alternate = units.get(ALTERNATE_FORMS.get(hero))
        if alternate and (not model or not archive.contains(model)):
            if field(alternate, 'upro') == field(unit, 'upro') and field(alternate, 'umdl'):
                model = field(alternate, 'umdl').rsplit('.', 1)[0] + '.mdx'
        yield hero, model


def model_textures(model):
    offset = 4
    while offset < len(model):
        tag, size = struct.unpack_from('<4sI', model, offset)
        offset += 8
        if tag == b'TEXS':
            for _, raw_path, _ in struct.iter_unpack('<I260sI', model[offset:offset + size]):
                path = raw_path.split(b'\0')[0].decode('latin1')
                if path:
                    yield path
            return
        offset += size
    raise ValueError('Missing texture list')


def encoded(data):
    return base64.b64encode(data).decode('ascii')


def load_textures(model, archive, game):
    textures = {}
    for path in model_textures(model):
        data = archive.read(path)
        if not data and game:
            data = game.read(path)
            if not data and path.lower() in TEXTURE_ALIASES:
                data = game.read(TEXTURE_ALIASES[path.lower()])
        if not data:
            raise ValueError(f'Missing texture: {path}')
        if data.startswith(b'DDS '):
            with Image.open(io.BytesIO(data)) as image:
                textures[path] = dict(width=image.width, height=image.height,
                                      pixels=encoded(image.convert('RGBA').tobytes()))
        else:
            textures[path] = encoded(data)
    return textures


def capture(folder, args, settings):
    page = folder / 'render.html'
    modules = (HERE / 'node_modules').as_uri()
    page.write_text(f'''<!doctype html><body>
        <script src="{modules}/gl-matrix/gl-matrix-min.js"></script>
        <script src="{modules}/war3-model/dist/war3-model.browser.js"></script>
        <script src="{(HERE / 'render.js').as_uri()}"></script>
        <script>capture({json.dumps(settings).replace('<', chr(92) + 'u003c')})</script>''', encoding='utf8')
    result = subprocess.run([args.chrome, '--headless', '--no-first-run', '--disable-background-networking',
                             '--user-data-dir=' + str(folder / 'profile'), '--dump-dom', page.as_uri()],
                            capture_output=True, check=True, timeout=120)
    output = result.stdout.partition(b'<body>')[2].partition(b'</body>')[0]
    if not output.startswith(b'data:image/png;base64,'):
        raise RuntimeError(output[:400].decode(errors='replace') + result.stderr[-400:].decode(errors='replace'))
    frames = output.splitlines()
    for index, frame in enumerate(frames):
        path = folder / f'{index:04}.png'
        path.write_bytes(base64.b64decode(frame.split(b',')[1], validate=True))
        with Image.open(path) as image:
            bounds = image.getchannel('A').getbbox()
            if not bounds or min(bounds[:2]) <= 0 or max(bounds[2:]) >= image.width:
                raise ValueError(f'Empty or cropped frame {index}: {bounds}')
    return len(frames)


def encode(folder, hero):
    destination = HERE.parents[1] / 'public/portraits'
    destination.mkdir(parents=True, exist_ok=True)
    subprocess.run(['ffmpeg', '-v', 'error', '-framerate', str(FPS), '-i', str(folder / '%04d.png'),
                    '-c:v', 'libvpx-vp9', '-pix_fmt', 'yuva420p', '-crf', '25', '-b:v', '0',
                    '-row-mt', '1', '-auto-alt-ref', '0', str(folder / 'loop.webm')], check=True)
    with Image.open(folder / '0000.png') as image:
        image.save(destination / f'{hero}.webp', quality=90)
    (folder / 'loop.webm').replace(destination / f'{hero}.webm')


def render(args, hero, model, textures):
    settings = dict(model=encoded(model), textures=textures, fps=FPS, angle=args.angle,
                    zoom=args.zoom, fit=hero != 'druid')
    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as directory:
        folder = Path(directory)
        count = capture(folder, args, settings)
        encode(folder, hero)
        print(f'{hero}: {count} frames at {FPS} fps')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('map')
    parser.add_argument('heroes', nargs='*', help='Class slugs, defaults to every class')
    parser.add_argument('--game-dir', type=Path, default=GAME)
    parser.add_argument('--chrome', type=Path, default=CHROME)
    parser.add_argument('--angle', type=float, default=28)
    parser.add_argument('--zoom', type=float, default=1)
    args = parser.parse_args()
    archive = MapArchive(args.map)
    models = dict(hero_models(archive))
    game = GameStorage(args.game_dir) if args.game_dir.is_dir() else None
    failures = []
    for hero in args.heroes or models:
        try:
            path = models.get(hero)
            model = archive.read(path) if path else None
            if not model:
                print(f'{hero}: no embedded model')
                if hero in args.heroes:
                    failures.append(hero)
                continue
            render(args, hero, model, load_textures(model, archive, game))
        except (ValueError, RuntimeError, OSError, subprocess.SubprocessError) as error:
            print(f'{hero}: {error}')
            failures.append(hero)
    if failures:
        sys.exit('Failed: ' + ', '.join(failures))


if __name__ == '__main__':
    main()
