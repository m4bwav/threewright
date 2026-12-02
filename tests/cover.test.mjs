// tw sheet --views auto:N view picker. node --test tests/cover.test.mjs
// harvestwright: hsl-cover https://github.com/humansensinglab/CoVeR tier - 2026-12-01
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseAuto, nearestName, pickViews } from '../scripts/lib/cover.mjs';

// Axis-aligned box as 12 outward-facing triangles.
function box([x0, y0, z0], [x1, y1, z1]) {
  const c = [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]];
  const q = [[0, 3, 2, 1], [4, 5, 6, 7], [0, 1, 5, 4], [3, 7, 6, 2], [0, 4, 7, 3], [1, 2, 6, 5]];
  return q.flatMap(([a, b, d, e]) => [a, b, d, a, d, e].flatMap((i) => c[i]));
}

// Courtyard: floor, four walls with a gap, an inner block and an overhang on the back.
const courtyard = [
  ...box([-2, 0, -2], [2, 0.2, 2]),
  ...box([-2, 0.2, -2], [-1.6, 2, 2]), ...box([1.6, 0.2, -2], [2, 2, 2]),
  ...box([-2, 0.2, -2], [2, 2, -1.6]), ...box([-0.6, 0.2, 1.6], [0.6, 2, 2]),
  ...box([-0.75, 0.2, -0.75], [0.75, 1.2, 0.75]),
  ...box([1, 1.4, -2.9], [2, 1.5, -1.9]),
];

test('auto:3 sees more of a courtyard than front,right,top and is deterministic', () => {
  const a = pickViews(courtyard, 3, { fixed: ['front', 'right', 'top'], samples: 3000, res: 160 });
  const b = pickViews(courtyard, 3, { fixed: ['front', 'right', 'top'], samples: 3000, res: 160 });
  assert.deepEqual(a, b);
  assert.equal(a.views[0].label, 'front');
  assert.equal(a.views.length, 3);
  const fixed = a.fixed.coverage.at(-1);
  assert.ok(a.coverage > fixed + 5, `auto ${a.coverage} vs fixed ${fixed}`);
  for (let i = 1; i < 3; i++) assert.ok(a.views[i].coverage >= a.views[i - 1].coverage);
});

test('auto view names and arguments', () => {
  assert.equal(parseAuto('auto:6'), 6);
  assert.equal(parseAuto('auto'), 3);
  assert.equal(parseAuto('front'), null);
  assert.throws(() => parseAuto('auto:0'));
  assert.equal(nearestName([0.1, 0.98, 0.1]), 'top');
  assert.equal(nearestName([0.6, 0.5, -0.6]), 'back-right-top');
});
