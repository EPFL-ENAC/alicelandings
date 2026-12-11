#!/usr/bin/env python3
"""Remove the points of GeoJSON lines and polygons that the map cannot show.

Usage: python3 simplify_geojson.py IN_DIR OUT_DIR [TOLERANCE_IN_METERS]

Each .geojson file under IN_DIR goes to the same relative path under OUT_DIR.
Other files are not copied. Properties, feature order and point features do
not change.

A file changes only if the style file (.sld) next to it draws no dashes. A
dash starts at a distance along the line. Fewer points make the line a little
shorter, so all its dashes move, and a person can see that. A file with no
style file, or with a dashed style, is written with the same points.

The method is Ramer-Douglas-Peucker. For each line, it keeps the two ends,
finds the point that is the farthest from the straight line between them, and
keeps this point only if its distance is larger than the tolerance. Then it
does the same on the two halves. Thus no point that the script removes was
farther than the tolerance from the new line.

The default tolerance is 0.1 m. The map shows 0.5 m in one pixel at its
largest zoom (plhebiciteData.ts, maxZoom 26 on the swisstopo grid), so 0.1 m
is one fifth of a pixel. For coordinates in degrees, the script converts the
tolerance with the latitude of the first point.
"""
import json
import math
import re
import sys
from pathlib import Path

DEGREE_CODES = {"CRS84", "4326", "4258"}
METER_CODES = {"2056", "21781"}
METERS_PER_DEGREE = 111_320


def unit_of(collection, source):
    name = ((collection.get("crs") or {}).get("properties") or {}).get("name", "CRS84")
    code = re.split(r"[:]+", name)[-1]
    if code in DEGREE_CODES:
        return "degree"
    if code in METER_CODES:
        return "meter"
    sys.exit(f"{source}: unknown CRS {name!r}. Add its code to the script.")


def has_dashes(source):
    """True if the style of the file draws dashes or marks along the line,
    or if the file has no style file (its style is then in the site code)."""
    style = source.with_suffix(".sld")
    if not style.exists():
        return True
    text = style.read_text(encoding="utf-8", errors="replace")
    return "stroke-dasharray" in text or "GraphicStroke" in text


def simplify(points, tol_x, tol_y):
    """The points to keep. tol_x and tol_y are the tolerance on each axis:
    the distances are computed after a division by them, so the limit is 1."""
    count = len(points)
    if count < 3:
        return points
    keep = [False] * count
    keep[0] = keep[-1] = True
    stack = [(0, count - 1)]
    while stack:
        first, last = stack.pop()
        ax, ay = points[first][0] / tol_x, points[first][1] / tol_y
        bx, by = points[last][0] / tol_x, points[last][1] / tol_y
        dx, dy = bx - ax, by - ay
        length2 = dx * dx + dy * dy
        worst, index = 0.0, -1
        for i in range(first + 1, last):
            px, py = points[i][0] / tol_x - ax, points[i][1] / tol_y - ay
            if length2 == 0:
                d2 = px * px + py * py
            else:
                # Distance to the segment, not to the endless line.
                t = max(0.0, min(1.0, (px * dx + py * dy) / length2))
                ex, ey = px - t * dx, py - t * dy
                d2 = ex * ex + ey * ey
            if d2 > worst:
                worst, index = d2, i
        if worst > 1.0:
            keep[index] = True
            stack.append((first, index))
            stack.append((index, last))
    return [point for point, kept in zip(points, keep) if kept]


def simplify_ring(ring, tol_x, tol_y):
    """A ring is closed, and GeoJSON asks for 4 positions or more."""
    if len(ring) <= 4:
        return ring
    # The two ends of a ring are the same point: cut the ring in two halves,
    # so that each half has two different ends.
    middle = len(ring) // 2
    out = simplify(ring[: middle + 1], tol_x, tol_y)[:-1] + simplify(
        ring[middle:], tol_x, tol_y
    )
    if len(out) >= 4:
        return out
    # A ring smaller than the tolerance: keep a triangle, so that it stays.
    third = len(ring) // 3
    return [ring[0], ring[third], ring[2 * third], ring[-1]]


def simplify_geometry(geometry, tolerance, unit):
    """Return (points before, points after)."""
    if not geometry:
        return 0, 0
    kind = geometry["type"]
    if kind == "GeometryCollection":
        results = [simplify_geometry(g, tolerance, unit) for g in geometry["geometries"]]
        return sum(r[0] for r in results), sum(r[1] for r in results)
    coordinates = geometry["coordinates"]
    if kind == "Point":
        return 1, 1
    if kind == "MultiPoint":
        return len(coordinates), len(coordinates)
    lines = {
        "LineString": [coordinates],
        "MultiLineString": coordinates,
        "Polygon": coordinates,
        "MultiPolygon": [ring for polygon in coordinates for ring in polygon],
    }[kind]
    if not lines or not lines[0]:
        return 0, 0
    if unit == "meter":
        tol_x = tol_y = tolerance
    else:
        latitude = math.radians(lines[0][0][1])
        tol_y = tolerance / METERS_PER_DEGREE
        tol_x = tol_y / math.cos(latitude)
    one = simplify_ring if "Polygon" in kind else simplify
    before = sum(len(line) for line in lines)
    new = [one(line, tol_x, tol_y) for line in lines]
    if kind == "LineString":
        geometry["coordinates"] = new[0]
    elif kind == "MultiPolygon":
        rings = iter(new)
        geometry["coordinates"] = [[next(rings) for _ in polygon] for polygon in coordinates]
    else:
        geometry["coordinates"] = new
    return before, sum(len(line) for line in new)


def main():
    if len(sys.argv) < 3:
        sys.exit(__doc__)
    source_dir, target_dir = Path(sys.argv[1]), Path(sys.argv[2])
    tolerance = float(sys.argv[3]) if len(sys.argv) > 3 else 0.1
    if target_dir.resolve() == source_dir.resolve():
        sys.exit("IN_DIR and OUT_DIR must differ.")
    totals = [0, 0, 0, 0]
    skipped = 0
    for source in sorted(source_dir.rglob("*.geojson")):
        raw = source.read_bytes()
        collection = json.loads(raw)
        unit = unit_of(collection, source)
        features = (
            collection["features"] if collection["type"] == "FeatureCollection" else [collection]
        )
        before = after = 0
        if has_dashes(source):
            skipped += 1
            features = []
        for feature in features:
            b, a = simplify_geometry(feature.get("geometry"), tolerance, unit)
            before, after = before + b, after + a
        out = json.dumps(collection, ensure_ascii=False, separators=(",", ":")).encode()
        target = target_dir / source.relative_to(source_dir)
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(out)
        totals = [t + v for t, v in zip(totals, (before, after, len(raw), len(out)))]
        if before != after:
            print(f"{source.relative_to(source_dir)}: {before} -> {after} points, {len(raw)} -> {len(out)} bytes")
    print(
        f"Total: {totals[0]} -> {totals[1]} points, "
        f"{totals[2] / 1e6:.1f} -> {totals[3] / 1e6:.1f} MB (tolerance {tolerance} m). "
        f"Files with dashes or no style, not changed: {skipped}"
    )


if __name__ == "__main__":
    main()
