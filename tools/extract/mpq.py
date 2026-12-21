"""Read files from a Warcraft III map archive (MPQ format v1), including protected maps.

Supports encrypted files and zlib/bzip2 sector compression, which covers the data files
of Sunken City. PKWARE implode, LZMA and audio codecs are not supported and raise an error.
"""
import bz2
import struct
import zlib

HASH_TABLE_OFFSET = 0
HASH_NAME_A = 1
HASH_NAME_B = 2
HASH_FILE_KEY = 3
EMPTY_HASH_SLOT = 0xFFFFFFFF
MASK_32 = 0xFFFFFFFF

FLAG_COMPRESSED = 0x0000FF00
FLAG_IMPLODED = 0x00000100
FLAG_ENCRYPTED = 0x00010000
FLAG_FIX_KEY = 0x00020000
FLAG_SINGLE_UNIT = 0x01000000

COMPRESSION_ZLIB = 0x02
COMPRESSION_BZIP2 = 0x10


def _build_crypt_table():
    seed = 0x00100001
    table = {}
    for index in range(256):
        position = index
        for _ in range(5):
            seed = (seed * 125 + 3) % 0x2AAAAB
            high = (seed & 0xFFFF) << 16
            seed = (seed * 125 + 3) % 0x2AAAAB
            table[position] = high | (seed & 0xFFFF)
            position += 256
    return table


CRYPT_TABLE = _build_crypt_table()


def hash_string(text, hash_type):
    seed1, seed2 = 0x7FED7FED, 0xEEEEEEEE
    for character in text.upper():
        value = ord(character)
        seed1 = CRYPT_TABLE[(hash_type << 8) + value] ^ ((seed1 + seed2) & MASK_32)
        seed2 = (value + seed1 + seed2 + (seed2 << 5) + 3) & MASK_32
    return seed1


def decrypt(buffer, key):
    count = len(buffer) // 4
    words = struct.unpack('<%dI' % count, buffer[:count * 4])
    seed = 0xEEEEEEEE
    decoded = []
    for word in words:
        seed = (seed + CRYPT_TABLE[0x400 + (key & 0xFF)]) & MASK_32
        plain = (word ^ ((key + seed) & MASK_32)) & MASK_32
        decoded.append(plain)
        key = ((((~key) << 0x15) + 0x11111111) & MASK_32) | (key >> 0x0B)
        seed = (plain + seed + (seed << 5) + 3) & MASK_32
    return struct.pack('<%dI' % count, *decoded) + buffer[count * 4:]


class MapArchive:
    """An MPQ archive loaded in memory. read(name) returns the file bytes or None."""

    def __init__(self, path):
        with open(path, 'rb') as handle:
            self.bytes = handle.read()
        if self.bytes[:4] != b'MPQ\x1a':
            raise ValueError('Not an MPQ archive: %s' % path)
        header = struct.unpack('<4sIIHHIIII', self.bytes[:32])
        sector_shift, hash_offset, block_offset, hash_count, block_count = header[4:]
        self.sector_size = 512 << sector_shift
        hashes = decrypt(self.bytes[hash_offset:hash_offset + hash_count * 16], hash_string('(hash table)', HASH_FILE_KEY))
        blocks_raw = self.bytes[block_offset:block_offset + block_count * 16].ljust(block_count * 16, b'\0')
        blocks = decrypt(blocks_raw, hash_string('(block table)', HASH_FILE_KEY))
        self.hashes = [struct.unpack('<IIHHI', hashes[i * 16:i * 16 + 16]) for i in range(hash_count)]
        self.blocks = [struct.unpack('<IIII', blocks[i * 16:i * 16 + 16]) for i in range(block_count)]

    def contains(self, name):
        return self._find_block(name) is not None

    def read(self, name):
        block_index = self._find_block(name)
        if block_index is None:
            return None
        return self._read_block(self.blocks[block_index], name)

    def _find_block(self, name):
        name_a, name_b = hash_string(name, HASH_NAME_A), hash_string(name, HASH_NAME_B)
        start = hash_string(name, HASH_TABLE_OFFSET) % len(self.hashes)
        index = start
        while True:
            entry = self.hashes[index]
            if entry[4] == EMPTY_HASH_SLOT:
                return None
            if entry[0] == name_a and entry[1] == name_b and entry[4] < len(self.blocks):
                return entry[4]
            index = (index + 1) % len(self.hashes)
            if index == start:
                return None

    def _file_key(self, block, name):
        offset, _, file_size, flags = block
        key = hash_string(name.split('\\')[-1], HASH_FILE_KEY)
        if flags & FLAG_FIX_KEY:
            key = ((key + offset) ^ file_size) & MASK_32
        return key

    def _read_block(self, block, name):
        offset, packed_size, file_size, flags = block
        if flags & FLAG_IMPLODED:
            raise NotImplementedError('PKWARE implode is not supported: %s' % name)
        key = self._file_key(block, name) if flags & FLAG_ENCRYPTED else None
        packed = self.bytes[offset:offset + packed_size]
        if flags & FLAG_SINGLE_UNIT or not flags & FLAG_COMPRESSED:
            if key is not None:
                packed = decrypt(packed, key)
            return _decompress(packed, file_size) if flags & FLAG_COMPRESSED else packed[:file_size]
        return self._read_sectors(packed, file_size, key)

    def _read_sectors(self, packed, file_size, key):
        sector_count = (file_size + self.sector_size - 1) // self.sector_size
        table = packed[:(sector_count + 1) * 4]
        if key is not None:
            table = decrypt(table, (key - 1) & MASK_32)
        offsets = struct.unpack('<%dI' % (sector_count + 1), table)
        output = bytearray()
        for index in range(sector_count):
            sector = packed[offsets[index]:offsets[index + 1]]
            if key is not None:
                sector = decrypt(sector, (key + index) & MASK_32)
            expected = min(self.sector_size, file_size - index * self.sector_size)
            output += _decompress(sector, expected)
        return bytes(output)


def _decompress(sector, expected_size):
    if len(sector) >= expected_size:
        return sector[:expected_size]
    method, payload = sector[0], sector[1:]
    if method & COMPRESSION_BZIP2:
        payload = bz2.decompress(payload)
        method &= ~COMPRESSION_BZIP2
    if method & COMPRESSION_ZLIB:
        payload = zlib.decompress(payload)
        method &= ~COMPRESSION_ZLIB
    if method:
        raise NotImplementedError('Unsupported compression 0x%x' % method)
    return payload
