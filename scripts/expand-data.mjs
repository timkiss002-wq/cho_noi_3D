// Một lần (2026-12-13): dời toạ độ trong src/data/*.json sang quần đảo mở rộng (xem src/environments/expand.ts).
// Chạy: node --experimental-strip-types scripts/expand-data.mjs
import fs from 'node:fs';
import { shiftXZ } from '../src/environments/expand.ts';
const dir = new URL('../src/data/', import.meta.url);
const fix = {
  'places.json': (d) => d.forEach((p) => { [p.x, p.z] = shiftXZ(p.x, p.z); }),
  'treasures.json': (d) => d.forEach((p) => { [p.x, p.z] = shiftXZ(p.x, p.z); }),
  'gatherables.json': (d) => d.forEach((g) => { g.spots = g.spots.map(([x, z]) => shiftXZ(x, z)); }),
  'monsters.json': (d) => d.forEach((m) => { for (const s of m.spawn ?? []) [s.x, s.z] = shiftXZ(s.x, s.z); }),
  'npcs.json': (d) => d.forEach((n) => {
    if (n.position) { const [x, z] = shiftXZ(n.position[0], n.position[2]); n.position[0] = x; n.position[2] = z; }
    for (const s of n.schedule ?? []) s.route = s.route.map(([x, z]) => shiftXZ(x, z));
  }),
};
for (const [f, fn] of Object.entries(fix)) {
  const u = new URL(f, dir);
  const raw = fs.readFileSync(u, 'utf8');
  const d = JSON.parse(raw);
  fn(d);
  const indent = raw.match(/\n( +)/)?.[1].length ?? 2;
  fs.writeFileSync(u, JSON.stringify(d, null, indent) + '\n');
  console.log('ok', f);
}
