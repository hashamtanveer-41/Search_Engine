"""
Size-balanced Barrels Builder & Store.

Writes into <index_dir>/barrels/:
  - barrel_000.bin, barrel_001.bin, ... : chunks of inverted.bin (~target_bytes each)
  - barrel_map.bin                      : per word_id (20 bytes, little-endian <IQII):
                                            barrel_id (u32)
                                            local_offset (u64)
                                            byte_length (u32)
                                            n_docs (u32)
  - barrels_meta.json                   : summary metadata & per-barrel ranges
"""

from dataclasses import dataclass
import json
from pathlib import Path
import struct
import time
from typing import Iterator, Tuple

# Format from inverted.bin / inverted.offsets (little-endian, standard sizes)
WORD_HDR = struct.Struct("<I")           # 4 bytes: n_docs (u32) at start of each word block
INV_OFFSET_ENTRY = struct.Struct("<QI")  # 12 bytes: byte_offset (u64), byte_length (u32)

# Format for barrel_map.bin: 20 bytes per word_id
#   barrel_id (u32), local_offset (u64), byte_length (u32), n_docs (u32)
MAP_ENTRY = struct.Struct("<IQII")

BARREL_MAP_FILE = "barrel_map.bin"
BARRELS_META_FILE = "barrels_meta.json"


@dataclass(slots=True)
class BarrelBuildStats:
    """This is a summary returned by builds_barrels()."""
    num_words: int
    num_barrels: int
    target_bytes: int
    total_bytes: int
    min_barrel_bytes: int
    max_barrel_bytes: int
    elapsed_seconds: float


def barrel_filename(barrel_id: int) -> str:
    """Standard barrel filename: barrel_000.bin, barrel_001.bin, ..."""
    return f"barrel_{barrel_id:03d}.bin"


def _iter_inverted_offsets(offsets_path: Path) -> Tuple[int, Iterator[Tuple[int, int, int]]]:
    """
    Validate inverted.offsets and return (num_words, iterator of (word_id, offset, length)).
    Streaming the offsets file sequentially so that the whole table is not loaded at once.
    """
    file_size = offsets_path.stat().st_size
    if file_size % INV_OFFSET_ENTRY.size != 0:
        raise ValueError(
            f"{offsets_path} size ({file_size} bytes) is not a multiple of "
            f"{INV_OFFSET_ENTRY.size} bytes (<QI). Check how inverted.offsets is packed."
        )
    num_words = file_size // INV_OFFSET_ENTRY.size

    def _gen() -> Iterator[Tuple[int, int, int]]:
        with open(offsets_path, "rb") as off_f:
            for word_id in range(num_words):
                entry = off_f.read(INV_OFFSET_ENTRY.size)
                byte_offset, byte_length = INV_OFFSET_ENTRY.unpack(entry)
                yield word_id, byte_offset, byte_length

    return num_words, _gen()


def build_barrels(
    index_dir: str | Path,
    target_bytes: int = 8 * 1024 * 1024,
) -> BarrelBuildStats:
    """
    Split <index_dir>/inverted.bin into size-balanced barrel files inside
    <index_dir>/barrels/ without loading the full inverted index into RAM.

    Walk words in word_id order (0 .. num_words - 1). Whenever adding the next
    word would push the current non-empty barrel over target_bytes, close the
    current barrel and open a new one.
    """
    if target_bytes <= 0:
        raise ValueError("target_bytes must be a positive integer.")

    start_time = time.perf_counter()

    index_path = Path(index_dir)
    inv_bin_path = index_path / "inverted.bin"
    inv_offsets_path = index_path / "inverted.offsets"

    if not inv_bin_path.exists():
        raise FileNotFoundError(f"Missing {inv_bin_path}")
    if not inv_offsets_path.exists():
        raise FileNotFoundError(f"Missing {inv_offsets_path}")

    barrels_dir = index_path / "barrels"
    barrels_dir.mkdir(parents=True, exist_ok=True)

    # Remove old barrel files from previous runs
    for old_file in barrels_dir.glob("barrel_*.bin"):
        old_file.unlink()

    num_words, offset_iter = _iter_inverted_offsets(inv_offsets_path)

    barrel_id = 0
    current_barrel_file = None
    current_barrel_size = 0
    current_start_wid = 0
    current_word_count = 0
    total_bytes = 0
    barrel_infos = []

    map_path = barrels_dir / BARREL_MAP_FILE

    try:
        with open(inv_bin_path, "rb") as inv_bin, open(map_path, "wb") as map_file:
            for word_id, src_offset, byte_length in offset_iter:
                # Start a new barrel if the current barrel already has data AND adding this word would exceed target_bytes.
                if (
                    current_barrel_file is not None
                    and current_barrel_size > 0
                    and (current_barrel_size + byte_length > target_bytes)
                ):
                    current_barrel_file.close()
                    barrel_infos.append(
                        {
                            "barrel_id": barrel_id,
                            "file": barrel_filename(barrel_id),
                            "size_bytes": current_barrel_size,
                            "start_word_id": current_start_wid,
                            "end_word_id": word_id - 1,
                            "word_count": current_word_count,
                        }
                    )
                    barrel_id += 1
                    current_barrel_file = None
                    current_barrel_size = 0
                    current_word_count = 0

                # Open the barrel on its first word
                if current_barrel_file is None:
                    current_barrel_file = open(
                        barrels_dir / barrel_filename(barrel_id), "wb"
                    )
                    current_start_wid = word_id

                # Read ONLY this single word's raw bytes from inverted.bin
                inv_bin.seek(src_offset)
                raw = inv_bin.read(byte_length)
                if len(raw) != byte_length:
                    raise EOFError(
                        f"Truncated inverted.bin for word_id={word_id}: "
                        f"expected {byte_length} bytes, got {len(raw)}"
                    )

                # Extract n_docs (first 4 bytes of the word block) so BarrelStore.n_docs() can answer directly from barrel_map.bin without touching the disk.
                if byte_length >= WORD_HDR.size:
                    (n_docs,) = WORD_HDR.unpack_from(raw, 0)
                else:
                    n_docs = 0

                # Write the word block into the current barrel and record its map entry
                local_offset = current_barrel_size
                current_barrel_file.write(raw)
                current_barrel_size += byte_length
                current_word_count += 1
                total_bytes += byte_length

                map_file.write(
                    MAP_ENTRY.pack(barrel_id, local_offset, byte_length, n_docs)
                )

            # Close and record the final barrel
            if current_barrel_file is not None:
                current_barrel_file.close()
                current_barrel_file = None
                barrel_infos.append(
                    {
                        "barrel_id": barrel_id,
                        "file": barrel_filename(barrel_id),
                        "size_bytes": current_barrel_size,
                        "start_word_id": current_start_wid,
                        "end_word_id": num_words - 1,
                        "word_count": current_word_count,
                    }
                )
    finally:
        # Guarantee the file handle is closed even if an error interrupts the loop
        if current_barrel_file is not None:
            current_barrel_file.close()

    # Write a small JSON manifest for inspection and BarrelStore startup
    meta = {
        "num_words": num_words,
        "num_barrels": len(barrel_infos),
        "target_bytes": target_bytes,
        "total_bytes": total_bytes,
        "map_file": BARREL_MAP_FILE,
        "map_entry_format": "<IQII",
        "barrels": barrel_infos,
    }
    with open(barrels_dir / BARRELS_META_FILE, "w", encoding="utf-8") as meta_f:
        json.dump(meta, meta_f, indent=2)

    sizes = [b["size_bytes"] for b in barrel_infos]
    elapsed = time.perf_counter() - start_time

    return BarrelBuildStats(
        num_words=num_words,
        num_barrels=len(barrel_infos),
        target_bytes=target_bytes,
        total_bytes=total_bytes,
        min_barrel_bytes=min(sizes) if sizes else 0,
        max_barrel_bytes=max(sizes) if sizes else 0,
        elapsed_seconds=elapsed,
    )