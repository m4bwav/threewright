# Transparency in the right order: peeling and weighted averages, measured (2027-01-01)

Source: Kakkar and Maurer, The Modern Vulkan Cookbook, ch. 5 (depth peeling, dual peeling, linked lists, weighted averages) and McGuire and Bavoil, Weighted Blended Order-Independent Transparency (https://jcgt.org/published/0002/02/09/), which three's `OITPassNode` follows. three 0.188.0, Chrome, RTX 5060 Ti.

- Truth: 40 peeled layers. Two checks on it: parallel panes, which sorting gets right, differ by 0.06 steps of 255; two crossing panes cut into halves and sorted by hand differ by less than 0.0005 of full range (`tests/crossing-glass-recipe.test.mjs`).
- Made scenes, colours and places from a seed; 6 or 12 views round each; error is the largest of the three channels in sRGB steps of 255. The recipe's table: seed 77, which was not used while the class was written, over the pixels where any of the methods is off.
- `oitPass` on the WebGPU backend, seed 77, six views, objects about 4.5 to 8.5 units from the camera; the fitted weight is the one in `transparency-and-blending`:

| scene | sorting, `depthWrite: false` | `oitPass` | `oitPass`, fitted weight |
|---|---|---|---|
| crossing panes | 14.2 | 13.8 | 8.1 |
| bowl, torus knot, tube | 15.8 | 12.1 | 7.6 |
| blocks in a case | 6.8 | 13.1 | 10.0 |
| smoke cards | 4.1 | 8.1 | 6.0 |
| bottles | 3.3 | 12.8 | 6.4 |
| rods in a ball | 4.7 | 6.4 | 7.2 |

- The same scenes 20 times smaller give the same numbers (11.5 on average for `oitPass`, 7.5 fitted). 20 times larger, at 90 to 170 units, the built-in weight works: 8.2, 7.5, 10.7, 5.4, 7.8 for the first five.
- Why: equation 9 of the paper divides 0.03 by 1e-5 + (z / 200)^4. Below about 10 units the second term vanishes and the weight is 3000 for everything; past about 260 it stays at its floor of 0.01.
- Steeper than exp2(-5 x depth share) got worse for eight parallel panes and for glass in glass (exponents 8 and 12), flatter for the case and the crossing panes.
- Left out: linked lists (need storage buffers and atomics, so WebGPU only), dual peeling (half the passes, needs float blending of depths), and GPU culling from the same book, which is queued apart.
