#!/usr/bin/env python3
"""District place rows from Overture Places, in each district's own frame.

Overture carries real business names at real positions; the curated list is 1,911 hand-written names
that neither Overture nor OSM carries under those names in these boxes (161 placeable at best). So the
panel is built from Overture and the curated rows keep only what already has a position.

Rules, all of them the parent's:
  * inside the district's own box, or the row does not go in that district;
  * ATMs, bank branches and cash machines out: fourteen Axis Bank ATMs is not a map of places;
  * one row per branch at its own coordinates, never one coordinate shared - a row is dropped only when
    it repeats another row's name AND lands within 15 m of it;
  * a category is carried through, because a panel of unnamed things is not a map.

Run from src/: python3 scripts/make-places-overture.py
Reads /workspace/osm/overture-vizag.json (duckdb export), writes districts/osmkit/places-overture.json.
"""
import json, math, collections

SRC = '/workspace/osm/overture-vizag.json'
OUT = 'src/game/districts/osmkit/places-overture.json'
KZ = 110574
DROP = ('atm', 'bank', 'financial_service', 'money_transfer', 'currency_exchange')
DISTRICTS = ['rkbeach', 'jagadamba', 'mvpcolony', 'dwarakanagar', 'siripuram', 'gajuwaka',
             'lawsonsbay', 'maddilapalem', 'nad', 'rushikonda', 'simhachalam', 'araku']

key = lambda v: ''.join(ch for ch in v.lower() if ch.isalnum())
ov = json.load(open(SRC))
out = {}
for d in DISTRICTS:
    try:
        o = json.load(open(f'src/game/districts/{d}/osm.json'))
    except Exception:
        continue
    lat0, lon0 = o['origin']
    KX = 111320 * math.cos(math.radians(lat0))
    xs = [q[0] for b in o.get('buildings', []) for q in b['p']]
    zs = [q[1] for b in o.get('buildings', []) for q in b['p']]
    if not xs:
        continue
    lo0, lo1 = lon0 + min(xs) / KX, lon0 + max(xs) / KX
    la0, la1 = lat0 - max(zs) / KZ, lat0 - min(zs) / KZ
    rows, seen = [], {}
    dropped_cat = 0
    for p in ov:
        n, c = p.get('n'), (p.get('c') or '')
        if not n:
            continue
        if any(k in c.lower() for k in DROP):
            dropped_cat += 1
            continue
        if not (la0 <= p['lat'] <= la1 and lo0 <= p['lon'] <= lo1):
            continue
        x = round((p['lon'] - lon0) * KX, 1)
        z = round(-(p['lat'] - lat0) * KZ, 1)
        k = key(n)
        near = seen.get(k)
        if near is not None and math.hypot(near[0] - x, near[1] - z) < 15:
            continue  # the same branch recorded twice; a different branch is 100s of metres away
        seen[k] = (x, z)
        rows.append({'n': n, 'c': c or 'Place', 'x': x, 'z': z})
    out[d] = rows
    print(f'{d:14s} rows {len(rows):5d} (category-dropped {dropped_cat})')
json.dump(out, open(OUT, 'w'), separators=(',', ':'))
print('wrote', OUT, 'total', sum(len(v) for v in out.values()))
