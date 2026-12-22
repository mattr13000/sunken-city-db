"""Read files from a local Warcraft III (Reforged) installation, to fill in the icons a map does not embed.

Minimal read-only CASC reader: .build.info names the build config, whose encoding file maps content keys to
storage keys, which the .idx files locate in the data.### archives as BLTE blobs. Warcraft III lists its files in a
text root ("War3.w3mod:Path/File.ext|content key|..."). Only plain and zlib BLTE chunks are supported.
"""
import os
import struct
import zlib

ROOT_FOLDER_OF_THE_CLASSIC_GAME = 'war3.w3mod:'
INDEX_ENTRY_SIZE = 18
INDEX_KEY_SIZE = 9
INDEX_OFFSET_BITS = 30
DATA_HEADER_SIZE = 30
ENCODING_HEADER_SIZE = 22
CONTENT_KEY_SIZE = 16
KILOBYTE = 1024


class GameStorage:
    def __init__(self, game_folder):
        self.data_folder = os.path.join(game_folder, 'Data')
        config = self._read_build_config(game_folder)
        self.locations = self._read_indexes()
        self.storage_keys = self._read_encoding(self._read_storage_key(bytes.fromhex(config['encoding'][1])))
        root = self._read_content_key(bytes.fromhex(config['root'][0]))
        self.content_keys = self._read_root(root)

    def contains(self, path):
        return self._root_path(path) is not None

    def read(self, path):
        """Read a classic game file by its in-game path ('Units\\ItemFunc.txt'), or None when the game lacks it."""
        root_path = self._root_path(path)
        return self._read_content_key(self.content_keys[root_path]) if root_path else None

    def _root_path(self, path):
        """Maps name textures .blp; Reforged stores the classic textures as .dds under the same name."""
        root_path = (ROOT_FOLDER_OF_THE_CLASSIC_GAME + path.replace('\\', '/')).lower()
        candidates = [root_path]
        if root_path.endswith('.blp'):
            candidates.append(root_path[:-len('.blp')] + '.dds')
        return next((candidate for candidate in candidates if candidate in self.content_keys), None)

    def _read_build_config(self, game_folder):
        with open(os.path.join(game_folder, '.build.info'), encoding='utf-8') as handle:
            header, first_build = handle.read().splitlines()[:2]
        columns = [column.split('!')[0] for column in header.split('|')]
        build_key = dict(zip(columns, first_build.split('|')))['Build Key']
        config = {}
        path = os.path.join(self.data_folder, 'config', build_key[:2], build_key[2:4], build_key)
        with open(path, encoding='utf-8') as handle:
            for line in handle:
                if '=' in line and not line.startswith('#'):
                    name, value = line.split('=', 1)
                    config[name.strip()] = value.split()
        return config

    def _read_indexes(self):
        """Each of the 16 buckets keeps several .idx versions; the highest one is current."""
        folder = os.path.join(self.data_folder, 'data')
        current = {}
        for name in sorted(os.listdir(folder)):
            if name.endswith('.idx'):
                current[name[:2]] = name
        locations = {}
        for name in current.values():
            with open(os.path.join(folder, name), 'rb') as handle:
                index = handle.read()
            header_size = struct.unpack_from('<I', index, 0)[0]
            position = (8 + header_size + 15) & ~15
            entries_size = struct.unpack_from('<I', index, position)[0]
            position += 8
            for start in range(position, position + entries_size - INDEX_ENTRY_SIZE + 1, INDEX_ENTRY_SIZE):
                key = index[start:start + INDEX_KEY_SIZE]
                packed_offset = int.from_bytes(index[start + 9:start + 14], 'big')
                size = struct.unpack_from('<I', index, start + 14)[0]
                locations.setdefault(key, (packed_offset >> INDEX_OFFSET_BITS,
                                           packed_offset & ((1 << INDEX_OFFSET_BITS) - 1), size))
        return locations

    def _read_storage_key(self, storage_key):
        archive, offset, size = self.locations[storage_key[:INDEX_KEY_SIZE]]
        with open(os.path.join(self.data_folder, 'data', 'data.%03d' % archive), 'rb') as handle:
            handle.seek(offset)
            blob = handle.read(size)
        return _decode_blte(blob[DATA_HEADER_SIZE:])

    def _read_content_key(self, content_key):
        return self._read_storage_key(self.storage_keys[content_key])

    @staticmethod
    def _read_encoding(encoding):
        storage_key_size, page_size_in_kilobytes = encoding[4], struct.unpack_from('>H', encoding, 5)[0]
        page_count = struct.unpack_from('>I', encoding, 9)[0]
        spec_block_size = struct.unpack_from('>I', encoding, 18)[0]
        page_size = page_size_in_kilobytes * KILOBYTE
        first_page = ENCODING_HEADER_SIZE + spec_block_size + page_count * 2 * CONTENT_KEY_SIZE
        storage_keys = {}
        for page_start in range(first_page, first_page + page_count * page_size, page_size):
            position, page_end = page_start, page_start + page_size
            while position + 6 + CONTENT_KEY_SIZE <= page_end and encoding[position]:
                key_count = encoding[position]
                content_key = encoding[position + 6:position + 6 + CONTENT_KEY_SIZE]
                first_storage_key = position + 6 + CONTENT_KEY_SIZE
                storage_keys[content_key] = encoding[first_storage_key:first_storage_key + storage_key_size]
                position = first_storage_key + key_count * storage_key_size
        return storage_keys

    @staticmethod
    def _read_root(root):
        content_keys = {}
        for line in root.decode('utf-8', 'replace').splitlines():
            fields = line.split('|')
            if len(fields) >= 2 and fields[0].lower().startswith(ROOT_FOLDER_OF_THE_CLASSIC_GAME):
                content_keys.setdefault(fields[0].lower(), bytes.fromhex(fields[1]))
        return content_keys


def _decode_blte(blob):
    if blob[:4] != b'BLTE':
        raise ValueError('not a BLTE blob')
    header_size = struct.unpack_from('>I', blob, 4)[0]
    if header_size == 0:
        chunk_sizes, position = [len(blob) - 8], 8
    else:
        chunk_count = int.from_bytes(blob[9:12], 'big')
        chunk_sizes = [struct.unpack_from('>I', blob, 12 + number * 24)[0] for number in range(chunk_count)]
        position = header_size
    content = bytearray()
    for size in chunk_sizes:
        chunk = blob[position:position + size]
        position += size
        mode = chunk[:1]
        if mode == b'N':
            content += chunk[1:]
        elif mode == b'Z':
            content += zlib.decompress(chunk[1:])
        else:
            raise ValueError('unsupported BLTE chunk mode %r' % mode)
    return bytes(content)
