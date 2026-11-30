## [2026-11-29] add | kb recipe film-timeline-director (1.22.0)

Harvest mt-party (MengTo/a-long-expected-party, MIT). Shot table drives camera (CatmullRomCurve3, eased with a 15 % linear share), cut veils, look and audio stems from one film clock. Verified on a scratch page: `tw check --eval` of renderFrame(180,30) gave "-6.009,2.004,6.000 40.000 1" twice; `tw video` 12 s at 30 fps = 360 frames, blackdetect only at 0-0.2, 5.9-6.13 (cut) and 11.73-11.97. First draft replaced window.__tw and broke tw check ("__tw.summary is not a function"); fixed with Object.assign onto `window.__tw ??= {}`.
