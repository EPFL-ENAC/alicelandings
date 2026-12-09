#!/usr/bin/env python3
"""Round the coordinates of GeoJSON files and write them without white space.

Usage: python3 round_geojson.py IN_DIR OUT_DIR [--check-only]

Each .geojson file under IN_DIR goes to the same relative path under OUT_DIR.
Coordinates in meters (for example EPSG:2056) keep 2 decimals (1 cm).
Coordinates in degrees (CRS84, EPSG:4326, or no "crs" member) keep 7 decimals
(about 1 cm). Properties do not change. Other files are not copied.
"""
import gzip
import json
import re
import sys
from pathlib import Path

DEGREE_CODES = {"CRS84", "4326", "4258"}
METER_CODES = {"2056", "21781"}


def decimals_for(collection, source):
    name = ((collection.get("crs") or {}).get("properties") or {}).get("name", "CRS84")
    code = re.split(r"[:]+", name)[-1]
    if code in DEGREE_CODES:
        return 7
    if code in METER_CODES:
        return 2
    # An unknown unit must stop the run: 2 decimals on degrees is about 1 km.
    sys.exit(f"{source}: unknown CRS {name!r}. Add its code to the script.")


def round_coordinates(value, decimals):
    """Return (rounded value, number of positions, largest shift)."""
    if value and isinstance(value[0], (int, float)):
        rounded = [round(number, decimals) for number in value]
        # Degrees stay within 180. Swiss grid values are above 100 000.
        assert (abs(value[0]) <= 180) == (decimals == 7), f"unit mismatch: {value}"
        return rounded, 1, max(abs(a - b) for a, b in zip(value, rounded))
    out, count, shift = [], 0, 0.0
    for item in value:
        rounded, n, s = round_coordinates(item, decimals)
        out.append(rounded)
        count += n
        shift = max(shift, s)
    return out, count, shift


def round_geometry(geometry, decimals):
    if not geometry:
        return 0, 0.0
    if geometry["type"] == "GeometryCollection":
        results = [round_geometry(g, decimals) for g in geometry["geometries"]]
        return sum(r[0] for r in results), max((r[1] for r in results), default=0.0)
    geometry["coordinates"], count, shift = round_coordinates(
        geometry["coordinates"], decimals
    )
    return count, shift


def convert(source, target, write):
    raw = source.read_bytes()
    data = json.loads(raw)
    features = data["features"] if data.get("type") == "FeatureCollection" else [data]
    decimals = decimals_for(data, source)
    count, shift = 0, 0.0
    for feature in features:
        geometry = feature.get("geometry") if feature.get("type") == "Feature" else feature
        n, s = round_geometry(geometry, decimals)
        count += n
        shift = max(shift, s)
    # A rounding to N decimals moves a value by at most half of the last digit.
    assert shift <= 0.5 * 10**-decimals * 1.001, f"{source}: shift {shift}"
    out = json.dumps(data, ensure_ascii=False, separators=(",", ":")).encode()
    again = json.loads(out)
    assert again == data, f"{source}: the written file does not read back the same"
    if write:
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(out)
    return len(raw), len(out), len(gzip.compress(raw, 5)), len(gzip.compress(out, 5)), decimals, count


def main(argv):
    if len(argv) < 3:
        sys.exit(__doc__)
    in_dir, out_dir, write = Path(argv[1]), Path(argv[2]), "--check-only" not in argv
    assert in_dir.resolve() != out_dir.resolve(), "OUT_DIR must not be IN_DIR"
    totals = [0, 0, 0, 0]
    files = sorted(in_dir.rglob("*.geojson"))
    print("raw kB -> new kB | gzip kB -> new gzip kB | decimals | positions | file")
    for source in files:
        result = convert(source, out_dir / source.relative_to(in_dir), write)
        for i in range(4):
            totals[i] += result[i]
        a, b, c, d = (round(x / 1024) for x in result[:4])
        print(f"{a:>7} -> {b:>6} | {c:>6} -> {d:>6} | {result[4]} | {result[5]:>8} | {source.relative_to(in_dir)}")
    a, b, c, d = (round(x / 1024) for x in totals)
    print(f"{a:>7} -> {b:>6} | {c:>6} -> {d:>6} | total of {len(files)} files")


if __name__ == "__main__":
    main(sys.argv)
