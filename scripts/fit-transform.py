#!/usr/bin/env python3
"""Fit the Fandom -> gtadb coordinate transform, robustly.

Plain least squares on all matched pairs is dragged around by a handful of
bad matches (a name that exists in both datasets but refers to different
places). We fit, then drop the worst residuals and refit until the estimate
stabilises - a trimmed least-squares fit.

Usage:
    python3 scripts/fit-transform.py pairs.json out.json [--trim 0.15]
"""

import json
import math
import sys


def solve(src, dst):
    """Least squares: dst = a*sx + b*sy + c, via normal equations."""
    a = [[0.0] * 3 for _ in range(3)]
    b = [0.0] * 3
    for (sx, sy), value in zip(src, dst):
        row = (sx, sy, 1.0)
        for i in range(3):
            b[i] += row[i] * value
            for j in range(3):
                a[i][j] += row[i] * row[j]

    m = [a[i][:] + [b[i]] for i in range(3)]
    for i in range(3):
        pivot = max(range(i, 3), key=lambda r: abs(m[r][i]))
        m[i], m[pivot] = m[pivot], m[i]
        if abs(m[i][i]) < 1e-12:
            raise SystemExit("Degenerate input: source points are collinear.")
        for r in range(3):
            if r == i:
                continue
            factor = m[r][i] / m[i][i]
            for c in range(i, 4):
                m[r][c] -= factor * m[i][c]
    return [m[i][3] / m[i][i] for i in range(3)]


def fit(pairs):
    src = [(p["src"][0], p["src"][1]) for p in pairs]
    cx = solve(src, [p["dst"][0] for p in pairs])
    cy = solve(src, [p["dst"][1] for p in pairs])
    return cx, cy


def residuals(pairs, cx, cy):
    out = []
    for p in pairs:
        px = cx[0] * p["src"][0] + cx[1] * p["src"][1] + cx[2]
        py = cy[0] * p["src"][0] + cy[1] * p["src"][1] + cy[2]
        out.append((math.hypot(px - p["dst"][0], py - p["dst"][1]), p["name"]))
    return sorted(out)


def main():
    if len(sys.argv) < 3:
        print(__doc__)
        return 1
    pairs = json.load(open(sys.argv[1]))
    out_path = sys.argv[2]
    trim = 0.15

    kept = list(pairs)
    cx, cy = fit(kept)
    for _ in range(8):
        res = residuals(kept, cx, cy)
        cut = res[int(len(res) * (1 - trim))][0]
        new_kept = [p for p in kept if True]
        # recompute which pairs survive the cut
        surviving = []
        for p in kept:
            px = cx[0] * p["src"][0] + cx[1] * p["src"][1] + cx[2]
            py = cy[0] * p["src"][0] + cy[1] * p["src"][1] + cy[2]
            if math.hypot(px - p["dst"][0], py - p["dst"][1]) <= cut:
                surviving.append(p)
        if len(surviving) == len(kept) or len(surviving) < 12:
            break
        kept = surviving
        cx, cy = fit(kept)

    res = residuals(kept, cx, cy)
    median = res[len(res) // 2][0]
    p90 = res[int(len(res) * 0.9)][0]

    det = cx[0] * cy[1] - cx[1] * cy[0]
    inv = [[cy[1] / det, -cx[1] / det], [-cy[0] / det, cx[0] / det]]

    # Metres per fandom pixel: the gtadb->fandom scale is ~1.97 px per metre.
    scale = math.sqrt(abs(det))

    print(f"pairs kept: {len(kept)} of {len(pairs)}")
    print(f"fandom_x = {cx[0]:.8f}*gtadb_x + {cx[1]:.8f}*gtadb_y + {cx[2]:.3f}")
    print(f"fandom_y = {cy[0]:.8f}*gtadb_x + {cy[1]:.8f}*gtadb_y + {cy[2]:.3f}")
    print(f"residual px: median={median:.1f} p90={p90:.1f} max={res[-1][0]:.1f}")
    print(f"scale: {scale:.4f} fandom px per gtadb metre")
    print(f"residual in game metres: median={median / scale:.1f} m  p90={p90 / scale:.1f} m")
    print("inverse (fandom -> gtadb):")
    tx = -(inv[0][0] * cx[2] + inv[0][1] * cy[2])
    ty = -(inv[1][0] * cx[2] + inv[1][1] * cy[2])
    print(f"  x = {inv[0][0]:.8f}*fx + {inv[0][1]:.8f}*fy + {tx:.3f}")
    print(f"  y = {inv[1][0]:.8f}*fx + {inv[1][1]:.8f}*fy + {ty:.3f}")

    json.dump(
        {
            "cx": cx,
            "cy": cy,
            "inv": inv,
            "invTx": tx,
            "invTy": ty,
            "scalePxPerMetre": scale,
            "residualMedianMetres": median / scale,
            "pairsUsed": len(kept),
        },
        open(out_path, "w"),
        indent=1,
    )
    print(f"wrote {out_path}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
