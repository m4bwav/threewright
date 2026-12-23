# Learnings: threewright

Procedural lessons for [SKILL.md](SKILL.md). Research findings live in [RESEARCH.md](RESEARCH.md); every change is logged in [CHANGELOG.md](CHANGELOG.md); test runs in [TESTS.md](TESTS.md); state in `evergreen.json`. Format and write-time gate: the evergreen plugin's protocol/LEARNINGS-FORMAT.md. Retired entries go to LEARNINGS-ARCHIVE.md with a reason.

Write an entry the moment a real signal happens: a user correction, the same error twice, a discovered workaround, an environment fact, a stated preference, a failed test or a failure in use. Check existing entries first (add / update / retire / none). Trigger and Hypothesis are required. Promote after three confirmations; retire when harmful > helpful.

## Active

<!-- Entry shape:
### L-YYYYMMDD-n · date · One-line lesson in plain words
- Trigger: what happened, with dates or counts
- Hypothesis: why
- Rule: the shortest instruction that prevents the trigger
- Evidence: C-..., T-..., confirmed date
- Scope: skill | repo:<slug> | env:<name> | global
- Status: active · helpful 1 · harmful 0 · last_confirmed date
-->

### L-20260927-5 · 2026-09-27 · tw --eval takes one expression and the shot follows at once; test page interactions with instant motion
- Trigger: checking a carousel on markdavidrogers.com. `--eval "a.click(); a.click()"` failed with "SyntaxError: Unexpected token ';'". A comma expression with a `setTimeout` second click never fired, and the shot caught a smooth `scrollTo` part-way (the slide sat 40 to 65 px off), which looked like a layout bug.
- Hypothesis: tw wraps --eval as an expression and captures right after it resolves; compositor-driven smooth scrolling and later timers are not waited for.
- Rule: chain actions with commas inside one expression, and pass `--reduced-motion` when the page honours it (its motion becomes instant), so the shot shows the settled state. Read an offset in a smooth-scroll shot as timing until the instant run disagrees.
- Evidence: site project PR #14, `/scripts/carousel.js`; the reduced-motion run showed slide 3 of 10 exactly aligned.
- Scope: skill (tw shot and check usage)
- Status: active · helpful 0 · harmful 0 · last_confirmed 2026-09-27

### L-20260927-4 · 2026-09-27 · On the real production page tw check misses a bundled three.js; judge the clicked state by the shot
- Trigger: after integrating the vapor3d island into a site project, `tw check http://localhost:5080/ --eval "document.querySelector('.hero button').click()" --wait 4000` printed "three: not detected ... no three.js scene observed ... PROBLEMS FOUND", while `tw shot` with the same --eval showed the live scene drawn and the button reading "Picture".
- Hypothesis: tw finds scenes through hooks that a bundled, minified three.js on a page it does not control never exposes (the harness in L-20260927-2 sets `window.__tw.ready`); the pixel statistics of `shot` still see the canvas.
- Rule: on a production page, prove an opt-in scene with `tw shot` plus `--eval` for the click and read the picture and its pixel line; keep `tw check` for the harness. Candidate tw change: when no scene is hooked but a WebGL canvas exists and is painting, say so instead of "not loaded".
- Evidence: site project, `docs/screenshots/home-3d-dark.png`, PR #14.
- Scope: skill (verification on real sites) and scripts/tw.mjs
- Status: active · helpful 0 · harmful 0 · last_confirmed 2026-09-27

### L-20260927-1 · 2026-09-27 · A perspective floor grid needs rows faded early and columns late, or the horizon turns into a moire band
- Trigger: 2026-09-27, a site project's vapor3d hero (synthwave floor grid, eye height 1, square 0.3 cells, linear Fog 6 to 58): the first two `tw shot`s showed a solid magenta crosshatch band 40 to 60 px tall under the horizon, and a dark empty strip between the sun and where the fogged grid began.
- Hypothesis: on screen, row spacing shrinks with the square of depth (eye * row / d^2) while column spacing shrinks only linearly (col / d), so rows go sub-pixel from about 13 units out while columns stay readable to about 50. One fog fades both kinds equally, so it either leaves the row band or wipes out the columns, and it hides the far floor so the horizon no longer meets the sun.
- Rule: draw the floor as one LineSegments with a per-vertex `kind` attribute (row, column, horizon) and a small ShaderMaterial that fades each kind by view depth (rows 4 to 19 units, columns 6 to 46 for eye height 1), with cells wider than deep (0.32 across, 0.8 deep). End the columns on a faint horizon line and cut the sun exactly there: cut NDC = horizon NDC - eye / (depth * tan(fov / 2)). Scroll by moving the group modulo one row. Check the far floor in a crop of the shot, not the downscaled full frame.
- Evidence: site project, client/src/islands/vapor3d-scene.ts (GRID_FRAGMENT, SUN_CUT_NDC); shots 1 to 5 of the session, the last one clean at 1280x600 dpr 1 and 390x844 dpr 2; confirmed 2026-09-27
- Scope: skill
- Status: active · helpful 1 · harmful 0 · last_confirmed 2026-09-27

### L-20260927-2 · 2026-09-27 · Verify a bundled island whose real page needs a backend with a scratch root and a harness page carrying the site's CSP
- Trigger: 2026-09-27, the vapor3d island mounts in an ASP.NET Core Razor page that `tw` cannot start, and three.js had to be proven to load lazily from `/app/chunks/` under a strict `script-src 'self' 'nonce-...'` policy.
- Hypothesis: `tw check` serves one static root, so the built output and the page's static assets have to sit together under that root; a meta CSP reproduces the server's header closely enough to catch eval or inline scripts in the chunk.
- Rule: after `vite build`, copy the output folder (here `wwwroot/app`) plus the CSS and images the page uses into a scratch folder, add a harness HTML with the site's CSP as `<meta http-equiv="Content-Security-Policy">` and a nonce'd boot script that sets `window.__tw.ready` once the island marks its canvas ready, then `tw check "<harness>?query" --root <scratch>`. Prove lazy loading with `--actions "click x,y"` and `--eval` over `performance.getEntriesByType("resource")`: no chunk before the click, the hashed chunk from the expected path after it. Vite 8 warns that the three chunk is over 500 kB (541 kB raw, 136 kB gzip here); that is expected, not a reason to split three.
- Evidence: site project, session 2026-09-27 (harness in the session scratchpad; eval showed `/app/chunks/vapor3d-scene-*.js` only after the click; result OK under the meta CSP); confirmed 2026-09-27
- Scope: skill
- Status: active · helpful 1 · harmful 0 · last_confirmed 2026-09-27

### L-20260927-3 · 2026-09-27 · For an opt-in scene, read reduced motion and teardown from tw's text lines, and expect a detached-canvas problem after switching off
- Trigger: 2026-09-27, vapor3d toggle: `tw check` after clicking 3D and then Picture printed `result: PROBLEMS FOUND` with the single check "renderer canvas is not attached to the document", although teardown was correct.
- Hypothesis: tw keeps every renderer three announced; a disposed renderer whose canvas was removed on purpose still looks like a page fault to the check.
- Rule: end an `--actions` toggle sequence in the on state (an odd number of clicks) when you want `result: OK`; when checking the off state, read the renderer line instead: `NOT IN DOM ... geometries 0 · textures 0 · programs 0` proves disposal. Prove the reduced-motion still frame with `render calls` (2 with `--reduced-motion` against 165 without, same wait). A 21-click run with `--strict` showed 10 disposed renderers, one live canvas and no context warnings.
- Evidence: site project, session 2026-09-27 (tw check runs listed in the rule); possible tw change: report a detached canvas with 0 programs as information, not a problem; confirmed 2026-09-27
- Scope: skill
- Status: active · helpful 1 · harmful 0 · last_confirmed 2026-09-27

### L-20260929-1 · 2026-09-29 · On a real page, tw check sees a lazily created renderer after a click; count draw calls with an eval when perf prints "?"
- Trigger: 2026-09-29, a site project's vapor3d hero (three bundled by Vite, loaded on a toggle). Earlier notes said `tw check` reports "no three.js scene observed" there. With `--actions "click 1187,597; wait 3000"` it printed the full renderer line (draw calls 37, geometries, programs). `tw perf` on the same page gave 60 fps but `draw calls ? · triangles ?`.
- Hypothesis: tw hooks the renderer when three announces it. That happens when the island imports the chunk, so a check without the click finds nothing. perf's per-frame counters need a hook it does not have for a bundled copy.
- Rule: check an opt-in scene with the click in `--actions` and read its renderer line. For draw calls per frame, pass `--eval` with a promise that wraps `WebGL2RenderingContext.prototype.drawArrays` and `drawElements` with counters (patching the prototype also counts the context that already exists), counts 60 `requestAnimationFrame`s and resolves `calls / frames`. Take two waits to compare a state with and without an object (37.0 against 41.0 here).
- Evidence: site project, session 2026-09-29 (branch feat/hero-buggy-highway, log entry); confirmed 2026-09-29
- Scope: skill
- Status: active · helpful 1 · harmful 0 · last_confirmed 2026-09-29

### L-20260929-2 · 2026-09-29 · An object that must stand on procedural meshes gets the mesh data from the same pure module as its motion
- Trigger: 2026-09-29, a dune buggy had to drive over the vapor3d hero's faceted ridges (seeded random peaks built inside the scene file) and pitch and roll with the rock. Its height had to match what is drawn, and the tests had to prove it without three.js.
- Hypothesis: when two copies of the shape exist (one drawn, one guessed for motion), they drift apart. When the mesh is data that both the scene and the motion read, they match by construction.
- Rule: move the mesh generator into the three-free motion module as plain arrays (points, triangle index), keeping the same random draws in the same order. The scene only wraps them in a BufferGeometry. The surface height at (x, z) is the highest barycentric height over the triangles under the point, with a reach test per mesh first. Pose a wheeled vehicle from four contact heights: y is their mean, pitch is atan2(front minus rear, 2 wheelbase), roll is atan2(left minus right, 2 track), with Euler order YXZ (heading, then pitch, then roll). Then pixel-diff the still frame against main with `tw diff` (0 pixels here) to prove the seeded stream is unchanged.
- Evidence: site project, client/src/islands/vapor3d-motion.ts (peakShape, terrainHeight, buggyPose) and its tests; confirmed 2026-09-29
- Scope: skill
- Status: active · helpful 1 · harmful 0 · last_confirmed 2026-09-29

### L-20260929-3 · 2026-09-29 · Lines on top of other lines: no depth writes stops z-fighting, and a fixed renderOrder stops blend flicker
- Trigger: 2026-09-29, a highway's dashed centre line lies exactly on the floor grid's middle column, and both are transparent line sets that scroll.
- Hypothesis: if neither writes depth, they cannot depth-fight. But three sorts transparent objects by the distance of their origins, and origins that scroll change that order, so which colour is on top would flip from frame to frame.
- Rule: give coplanar decal lines `depthWrite: false` like the floor, and an explicit `renderOrder` between the floor and the objects on it (grid -0.5, road -0.25, the rest 0). Put parallel edges midway between grid lines (half-width 1.12 with columns every 0.32), not on them. Fade the dashes with depth like the grid's rows (their period shrinks with the square of depth) and let two long edges run on to the horizon at low alpha.
- Evidence: site project, vapor3d-scene.ts (ROAD_FRAGMENT, renderOrder); screenshots at 1280x800 in dark and light; confirmed 2026-09-29
- Scope: skill
- Status: active · helpful 1 · harmful 0 · last_confirmed 2026-09-29

### L-20260929-4 · 2026-09-29 · Time screenshots of seeded animation from the plan and look at one contact sheet
- Trigger: 2026-09-29, a buggy that appears for about 15 s every 20 to 40 s had to be caught on the flat, on a ridge and leaving. Guessed waits would each cost a full-page image read.
- Hypothesis: when every appearance is planned from a seed as a pure function of time, a script can print the schedule. Parallel shots cropped to the canvas and tiled cost one image read.
- Rule: keep a small timeline script next to the scene that replays the scene's seeds and prints when each event happens (Node 23.6+ runs a `.mts` file directly; a `.ts` file outside a `"type": "module"` package fails to import). Shoot the chosen moments in parallel, crop to the canvas, tile at half scale with labels, and read only the sheet. Crop at full resolution only where a detail needs checking. Under light load, headless shots in parallel kept to the plan's timing within about half a second.
- Update 2026-09-29: fixed seeds made every visit play the same show, and the owner asked for a different run each load. Pick the run's seed at random when the scene starts (`crypto.getRandomValues`), derive one seed per generator from it (hash the run seed with a salt, so adding a generator does not shift the others), and keep everything the still frame shows on its own fixed seeds. Let the page pin a run with a URL parameter (`?hero-seed=`), write the seed onto the canvas (`data-seed`) so a good run can be replayed, and give the timeline and shot scripts the same `--seed`. Make first appearances random within a range too, not just the gaps.
- Evidence: site project, scripts/hero-timeline.mts and scripts/hero-shots.py; three sheets of six to seven moments; confirmed 2026-09-29. Random runs: PR #27 (`runSeeds`, `mixSeed`, `options.seed`); timelines of seeds 1, 2 and 3 differ; the still frame 0 pixels from main; confirmed 2026-09-29
- Scope: skill
- Status: active · helpful 2 · harmful 0 · last_confirmed 2026-09-29

### L-20260929-5 · 2026-09-29 · Render a still-image fallback from the live scene's still frame, pinned at the image's size, so switching does not jump
- Trigger: 2026-09-29, markdavidrogers.com's hero had a generated picture and an opt-in three.js scene "of the same world". Their ridges, sun, grid and colours differed, and the owner saw the jump when switching. The first capture of a 1536x640 canvas in a 1280x800 viewport came back 1536 wide, but everything right of x 1280 was page background.
- Hypothesis: `Page.captureScreenshot` with a clip does not paint beyond the viewport (tw sets captureBeyondViewport false), so an element wider than the viewport is cut. An image generated separately never matches a scene built "to look like it"; one rendered from the scene matches by construction. WebGL draws 1 device-pixel lines, so rendering at dpr 2 and scaling down gives thinner, dimmer lines than the live canvas shows at dpr 1.
- Rule: make the fallback the scene's reduced-motion still. Use `tw shot <page> --canvas --reduced-motion --size <w+64>x<h+64> --dpr 1 --eval "<click the toggle by element; pin the container position:fixed at 0,0 with the exact width and height; hide overlays with an injected style>" --evalWait 3000`, check the PNG's size, and save WebP with Pillow. Keep a script for it next to the scene and re-run it whenever the still changes. Compare the displayed picture with the canvas by the mean absolute difference, not by `tw diff`'s pixel count: the scaled 1536 picture against the native 1152 canvas differs at every line edge (6.7% of pixels, mean 4/255 per channel, against 15/255 for the old generated image).
- Evidence: site project PR #23, scripts/hero-picture.py; confirmed 2026-09-29
- Scope: skill (tw shot usage, poster images for opt-in scenes)
- Status: active · helpful 1 · harmful 0 · last_confirmed 2026-09-29

### L-20260929-6 · 2026-09-29 · To clear line geometry under an overlay, mask it in the fragment shader by floor x and view depth, with the reveal as a tested pure function
- Trigger: 2026-09-29, a highway drawn over a synthwave floor grid had the grid's rows and a column running through it and under its centre dashes; the owner called it "stupid". The road sweeps out over 4 s, so the clearing had to grow with it.
- Hypothesis: rebuilding the grid geometry per frame or splitting it would be heavy, and a depth or stencil trick fights the no-depth-write lines. The grid shader already knows each fragment's floor x (the grid only slides in z) and its view depth, which is what the road's reach is measured in.
- Rule: pass the reveal as uniforms (reach, half width, margin, tip length) and multiply alpha by `1 - across * along`, with `across = 1 - smoothstep(half - fwidth(x), half + margin + fwidth(x), abs(x))` and `along = 1 - smoothstep(reach - tip, reach, depth)`, the same tip the overlay fades in over, so the lines cross-fade behind its tip. Leave lines that should stay (the horizon line) out by kind, and discard below a tiny alpha. Write the same formula as a pure function in the motion module and test it: nothing cleared in the still frame, all cleared once out, never the nearest lines outside, nothing ahead of the tip.
- Evidence: site project PR #23, `roadClearing` in client/src/islands/vapor3d-motion.ts and GRID_FRAGMENT; four tests; contact sheet at 2, 3.5 and 6 s; confirmed 2026-09-29
- Scope: skill (line-based scenes)
- Status: active · helpful 1 · harmful 0 · last_confirmed 2026-09-29

### L-20260929-7 · 2026-09-29 · Give a wireframe object on a line-drawn floor a fill in the background colour, or the floor shows through it and it reads as a ghost
- Trigger: 2026-09-29, a site project's hero road cars. The first full-resolution crops of seven wireframe cars on the highway showed the road's cyan edge line and the purple grid drawing straight through the van's and the wagon's bodies, and each car's far-side lines cluttered its shape. From behind, a van, a coupe and a wagon were all the same tangle of boxes.
- Hypothesis: line materials hide nothing, so everything behind a wireframe shows through it: the floor, the road and the object's own back. On a busy floor that destroys the silhouette, which is what makes a small object recognisable.
- Rule: build each solid part twice from the same outline: the lines, and triangles (a fan round each side profile's middle plus quads between neighbouring corners) drawn in the background colour with the same fade shader, `DoubleSide`, `polygonOffset` factor 1 and units 1, as the ridges' fill does. Give all the fills a `renderOrder` just below the lines (-0.1 against 0), after the floor and road decals, so every fill writes depth before any object's lines and one object hides another. Share the uniforms object between the line and fill materials, so palette and fade updates reach both. Leave thin parts (wheels, spoilers, rails) as lines only.
- Evidence: site project PR #25, `client/src/islands/vapor3d-cars.ts` (`hull`, `face`, `quad`, `fill`, `createCars`); before and after crops of the same passes; confirmed 2026-09-29
- Scope: skill (line-based scenes)
- Status: active · helpful 1 · harmful 0 · last_confirmed 2026-09-29

### L-20260929-8 · 2026-09-29 · Judge a small model from the ends the scene's camera sees, and drive it the way that shows its detail
- Trigger: 2026-09-29, a site project's hero road cars. The cars looked right in side and three-quarter views, but the hero camera looks down the road, so it sees every car nearly end-on (6 to 7 degrees of side at the closest full view). The scanner car's sweeping light is on its nose, so going away it was a plain wedge. The fire-trail car's trails are behind it, so coming toward the viewer it was a plain wedge too.
- Hypothesis: a detail that is only on one face of a model is invisible for the whole pass when the camera sees the other face, and a model tuned in a showroom view is tuned for a view the scene never shows.
- Rule: check each model in the scene's own camera at the depths it will be seen from, at native pixel size (for example with `camera.setViewOffset(fullW, fullH, x, y, w, h)` round its projected position), from both ends. Put the telling detail where that camera sees it (roof, nose, tail, trails) or fix the model's direction in the plan (here a `way` on the car kind, honoured when picking pair partners), and test that the rule holds.
- Evidence: site project PR #25, `CARS[].way` in `vapor3d-motion.ts` and its test; crops of the scanner at 112.9 and 113.6 s and the fire trails at 134 and 135.3 s; confirmed 2026-09-29. Again 2026-09-30 (PR #28): an old man's hunch did not show end-on, and his cane, under his hand, hid behind his leg until it was drawn in gold and angled out to the side.
- Scope: skill (modelling for a fixed camera)
- Status: active · helpful 2 · harmful 0 · last_confirmed 2026-09-30

### L-20260929-9 · 2026-09-29 · Iterate on small models in a scratch showroom page served by the project's Vite, not by waiting for them to appear in the scene
- Trigger: 2026-09-29, a site project's hero road cars. Each car appears for a few seconds every 25 to 50 s, the rarest first at 384 s, so checking a shape change in the real scene meant headless shots with waits of minutes.
- Hypothesis: the shape code is a plain module; any page that imports it can draw every model at once, in the scene's camera, instantly.
- Rule: add a throwaway `client/showroom/index.html` plus a small script that imports the model module and renders a grid of tiles with scissored viewports (`renderer.setScissorTest(true)`, then `setViewport` and `setScissor` per tile): a side view, a three-quarter view, and the scene camera cropped round the model at two or three depths each way with `setViewOffset`. Serve it with the project's own Vite dev server (the config's `base` applies: here `/app/showroom/index.html`), shoot it with `tw shot`, and keep the folder in `.git/info/exclude`; delete it before committing. Use the real scene only for the final contact sheets, timed from the plan (L-20260929-4).
- Evidence: site project PR #25 session: three showroom rounds of about 10 s each before the first real sheet; confirmed 2026-09-29
- Scope: skill (workflow)
- Status: active · helpful 1 · harmful 0 · last_confirmed 2026-09-29

### L-20260929-10 · 2026-09-29 · A route planned for a moving floor can double back on itself; test the tightest turn per unit of every planned route
- Trigger: 2026-09-29, a site project's hero. Adding a dirt bike, whose heading comes from its two wheels on the route, showed its lean snapping in a frame. The cause was in the route planner the buggy had used for days: after a ridge climb far out to one side, the next waypoint lay back toward the middle, and the exit waypoint, placed where the scrolling floor will have carried it, could land behind the last one. The route ran out and came straight back, a U-turn on the spot. 81 of 800 planned drives turned more than 1.6 rad within one unit.
- Hypothesis: waypoints chosen in screen or world terms and converted to floor coordinates (subtracting the floor's drift over the time to get there) can fall behind the previous waypoint, and a smooth spline through them then makes a hairpin. A body whose position is its middle (the buggy) spins in place, so it went unnoticed; tests of per-frame position steps cannot see it.
- Rule: after a waypoint is converted to floor coordinates, skip it (or send it straight out sideways) when it would turn the route back past a right angle, and keep meanders heading toward the exit side. Measure the worst turn over any one unit of path across hundreds of planned routes, and keep a test that bounds it.
- Evidence: PR #27, `turnsBack` and the meander clamp in `planDrive` (vapor3d-motion.ts), the "never doubles back" test; 81 of 800 before, 0 after; confirmed 2026-09-29
- Scope: skill (planned motion over a scrolling world)
- Status: active · helpful 1 · harmful 0 · last_confirmed 2026-09-29

### L-20260929-11 · 2026-09-29 · Ride a two-wheeler with both wheels on the path, and lean it from curvature averaged over a window round it
- Trigger: 2026-09-29, a site project's hero dirt bike. Placed like the buggy (its middle on the route, heading from the route's tangent), the bike's rear wheel swung round on tight bends, and a lean from the curvature over plus or minus 0.5 units jumped up to 0.17 rad in one frame at 60 fps.
- Hypothesis: a bike follows its path with both tyres, so its heading is the chord between them, not the tangent at its middle. The lean a rider holds depends on the bend ahead and behind, not the instant curvature, and a short window or a single heading difference wraps or snaps on a hairpin.
- Rule: put the front and rear contact points on the path a wheelbase apart (extend the path straight past its ends), take the heading from the chord, and stand the model's origin on the rear contact, so pitching it is a wheelie. Lean = atan(v^2 x curvature / g), with g in scene units (9.8 m/s^2 times the model's scale) and the curvature a triangle-weighted average over about 2.7 wheelbases each way, summed from small heading steps so it cannot wrap; cap it (0.65 rad) and straighten up during a wheelie. Test that the lean never changes by more than 0.08 rad a frame and leans into the turn in over 90% of turning frames.
- Evidence: PR #27, `bikePose` and `routePointBeyond` (vapor3d-motion.ts), the dirt bike tests; crops of the bike at 11 to 15 s and 69.8 s; confirmed 2026-09-29
- Scope: skill (vehicles on planned paths)
- Status: active · helpful 1 · harmful 0 · last_confirmed 2026-09-29

### L-20260930-1 · 2026-09-30 · A player-controlled figure on a scrolling floor keeps its place by moving over the floor at the floor's pace; steer it by the world velocity asked for
- Trigger: 2026-09-30, a site project's hero: a controllable old man on a floor that slides toward the viewer at 0.9 units a second. Standing on it he would be carried out of the picture in about 9 s, and moving him in world terms alone would make him slide over the floor like ice, with his legs out of step.
- Hypothesis: what the eye reads as motion is motion over the floor. To stay put in the picture the figure must walk (or ride) against the floor's motion, and to go anywhere its speed over the floor is the asked world velocity less the floor's.
- Rule: keep the state as place, heading and speed over the floor. Each step, turn toward the heading of (asked world velocity minus the floor's velocity), at a turn rate per mode, and ease the speed toward that vector's length scaled by the cosine of the heading error. Move by heading times speed plus the floor's drift. Idle is then walking toward the horizon at the floor's pace, and asking to come toward the viewer turns the figure round. Drive the gait from the speed over the floor. Choose the model's scale so the floor's pace reads as the gait you want: here a brisk walk at 0.55 units a metre against the cars' 0.34. Keep the rules in a pure module with tests: stays put when idle, turns round, a vehicle turns more slowly, stays in bounds, reaches a clicked spot and stops.
- Evidence: PR #28, `stepMan` in `client/src/islands/vapor3d-old-man.ts` and its 9 tests; the controls sheet; confirmed 2026-09-30
- Scope: skill (interactive characters in moving scenes)
- Status: active · helpful 1 · harmful 0 · last_confirmed 2026-09-30

### L-20260930-2 · 2026-09-30 · Check interactive controls headlessly with tw --actions; focus first, aim clicks from the projection, hit-test taps against the projected outline
- Trigger: 2026-09-30, PR #28's first control shots. A tap aimed from a hand-computed position missed the old man by 75 px (he was still walking in at 9 s), so he never mounted the scooter. A "walk here" click at y 430 did nothing because it was above the horizon, where there is no ground. The first hit test was a fixed circle round his middle, too small at his size on screen.
- Hypothesis: interactive checks fail silently when the click misses or keys go to the page. Clicks must land where the scene says the target is, after it has settled, and a hit test must scale with how big the target is drawn.
- Rule: make the canvas focusable (`tabIndex = 0`, role `application`, an aria-label that says how to control it) and take keys only while it has focus, so arrows still scroll the page elsewhere. In tw, `click` on the canvas first (it focuses), then `key ArrowUp 1600` to hold a key. Wait until the character has settled, and aim clicks from the plan or the projection. Remember that clicks above the horizon hit no ground. Hit-test a tap against the target's projected outline (feet and head projected, a fraction of its height either side, a few pixels to spare), not a fixed radius. Shoot every control case in parallel, one per shot, and tile them.
- Evidence: PR #28, `onPointerDown` in `vapor3d-scene.ts`, the scratch script behind `docs/screenshots/hero-old-man-2026-09-30-controls.webp`: six cases, all acting as meant on the second try; confirmed 2026-09-30. Confirmed again 2026-10-04 (PR #37): a hand-computed 303 px per unit, which should have been 120 px at depth 7 (1280x800), sent the old man off the road instead of into the lane; computing the scale from the camera (depth x tan(fov/2) x aspect is half the canvas width) fixed it.
- Scope: skill (verification of interactive scenes)
- Status: active · helpful 2 · harmful 0 · last_confirmed 2026-10-04

### L-20261004-1 · 2026-10-04 · Float32BufferAttribute copies the array you pass it; write later updates into attribute.array
- Trigger: 2026-10-04, a site project's PR #37. The road's lines and the lamps were built in `Float32Array`s handed to `new Float32BufferAttribute(positions, 3)`, then rewritten every frame with `positions.set(...)` and `needsUpdate = true`. Nothing drew: no road, no lamps. Tests and typecheck were green, the console had no errors, and a whole round of contact sheets was shot before the pixels showed it. `tw check --eval` read the attribute's array and found zeros where the lines should be.
- Hypothesis: the typed subclasses (`Float32BufferAttribute`, `Uint16BufferAttribute` and the rest) call `new Float32Array(array)` in their constructor, so they always copy. Only the base `BufferAttribute(typedArray, itemSize)` keeps the array you give it. Code that writes to its own variable afterwards updates a copy the GPU never sees, and nothing fails.
- Rule: for any buffer you rewrite after creation, build the attribute first and take `const positions = attribute.array as Float32Array`, or use `new BufferAttribute(typedArray, n)`, which does not copy. When something dynamic does not draw but the scene runs cleanly, read the attribute's own array with `tw check --eval` before anything else.
- Evidence: PR #37 commit 1e0d849, `createRoadLines` and `createLamps` in `vapor3d-scene.ts`; the eval showed `first: [0,0,0,0,0,0]` and `alpha: [0,0,0,0]` with a draw range of 804. Fixed, the road and lamps draw. Confirmed 2026-10-04.
- Scope: global (three.js buffer geometry)
- Status: active · helpful 1 · harmful 0 · last_confirmed 2026-10-04

### L-20261004-2 · 2026-10-04 · Physics a test can check: replay from the event at a fixed step, snap resting bodies to the floor, use Coulomb friction
- Trigger: 2026-10-04, PR #37, the old man's death (`vapor3d-hit.ts`). The first version left the thrown body tilted at -8.05 rad after three seconds instead of lying flat. It also never quite reached the moving floor's speed, so a "comes to rest" test failed by 0.06 to 0.2 units a second.
- Hypothesis: a body settling flatter needs less height above the floor, so on most steps it hung just above it, in "flight". Friction and settling only applied on the steps it touched. And exponential drag only halves a slide, it never ends one.
- Rule: simulate pieces as point bodies with a turn and a spin, at a fixed step (1/120 s), replayed from the moment of the event each time a pose is asked for. That gives the same pose for the same time, in tests and on screen. Once a piece has stopped bouncing, mark it down and keep it on the floor every step. Slide with Coulomb friction: speed over the floor drops by `mu * g * dt` until it is zero, so it stops in finite time, and on a moving floor it then rides at the floor's speed. Kill spin fast once down, and ease each angle to its rest (an odd multiple of pi/2 to lie down, a multiple of pi to stand). Test that the body is at rest; for light pieces such as a wheel thrown hard, test only that they are slowing.
- Evidence: PR #37, `vapor3d-hit.test.ts` (10 tests); a trace of the body before and after the fix; the contact sheet `docs/screenshots/hero-traffic-2026-10-04-death-scooter-thrown.webp`. Confirmed 2026-10-04.
- Scope: skill (game physics in a scene)
- Status: active · helpful 1 · harmful 0 · last_confirmed 2026-10-04

### L-20261004-3 · 2026-10-04 · A floor feature whose shape varies along a scrolling road: plan it in road distance, sample it into a uniform array, keep the still frame exact
- Trigger: 2026-10-04, PR #37. A constant road half-width fed the grid shader, the lanes, the ridge and palm spacing and the tests; it had to become a highway that widens and narrows and comes in from the horizon with the floor.
- Hypothesis: on a floor that scrolls toward the viewer, a point keeps its distance along the road (`travelled - z`). So anything defined in that coordinate rides the floor for free, and anything standing on the floor (a ridge, a palm, a lamp) can ask the width beside it once.
- Rule: plan in road distance (`along = travelled - z`) and have everything read the width at its own `along`: lanes as functions of `along`, ridges pushed out once per lap. For the grid, sample the width every frame into a uniform `float[96]` along the visible road and index it in the fragment shader with a dynamic index (fine in WebGL2's GLSL ES 3.00). Pass world z as a varying (`(modelMatrix * vec4(position, 1.0)).z`) and do not name a variable `half` (reserved in GLSL). Rebuild changing lines into fixed-size buffers each frame (see L-20261004-1). For the still frame, multiply new clearing terms by factors that are exactly 1.0 there; `tw diff` then shows 0 pixels.
- Evidence: PR #37, `vapor3d-road.ts`, `GRID_FRAGMENT`; `tw diff` of the reduced-motion hero against main showed 0 pixels in dark and in light. Confirmed 2026-10-04.
- Scope: skill (procedural scenes on a scrolling floor)
- Status: active · helpful 1 · harmful 0 · last_confirmed 2026-10-04

### L-20261004-4 · 2026-10-04 · Spend shots and tokens on evidence: find seeds that show each thing early, tile moments from many runs on one sheet, stage interactions from the plan
- Trigger: 2026-10-04, PR #37 needed evidence for eight new vehicles, a highway, a train, emergency overtakes and three kinds of death. On a typical seed they come minutes apart; shooting one seed's timeline would have meant waits of several minutes and many sheets.
- Hypothesis: a seeded scene can be searched offline in milliseconds, but a browser shot costs real time and an image costs tokens.
- Rule: write a small offline finder (`hero-find-seed.mts`) that runs the same planners over hundreds of seeds and prints the earliest moment each feature shows, in view. Lane changes out in the fade do not count. Let the shot script take `SEED:MS` so one sheet tiles the best moment of each run. Shoot up to 8 to 11 in parallel; the GPU keeps up. For interactions, have the timeline print staging moments and send the actor in with tw actions a few seconds before. Crop at full resolution only for detail checks, and save the evidence sheets as WebP under 1 MB in all.
- Evidence: PR #37: nine sheets covered every requirement; `hero-shots.py` SEED:MS and `--pre`; `hero-find-seed.mts --kinds`. Confirmed 2026-10-04.
- Scope: skill (verification, efficiency)
- Status: active · helpful 1 · harmful 0 · last_confirmed 2026-10-04

### L-20261223-1 · 2026-12-23 · Run a comparison on two identical things first; a verdict rule is wrong until it calls that a tie
- Trigger: 2026-12-23, `tw perf --ab fast/ fast/ --rounds 2`, run as an example for the wiki, answered "B faster" by 0.1 ms with a noise floor of 0. A seeded simulation of `abCompare` then named a winner between identical pages in 39% of 4,000 comparisons at 2 rounds and 10% at 3, and found fewer real gaps at 8 rounds than at 4. The trials made when the command was written used 4 rounds only.
- Hypothesis: the spread (largest minus smallest) of what a fit leaves over is not an estimate of the error of the gap. With one value to spare it is often near zero, and it grows with every run added. An interval counts both: how much is left over, and from how many runs.
- Rule: give a tool that names a winner a test with two identical inputs, at the smallest number of runs it allows and at a large one: wrong winners in 5% or fewer at both, and more runs must see smaller gaps. Judge by the interval of the difference (Student's t with the runs to spare), and count in the step of the clock.
- Evidence: tests/unit.test.mjs, "two identical pages get a winner in 1 of 20 comparisons or fewer"; three real comparisons of one page with itself after the change, all "within noise". Confirmed 2026-12-23.
- Scope: global (any A/B verdict)
- Status: active · helpful 1 · harmful 0 · last_confirmed 2026-12-23
