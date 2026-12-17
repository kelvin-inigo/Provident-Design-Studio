# ShotRef 1.15.0 (vendored, unmodified)

The 3D stage behind CASV's Previz (Generate page). MIT, © 2026 Ali Chehade Farhat,
https://github.com/alistotleLB/ShotRef. `ShotRef.html` is the release file as published:
sha256 `42676b15dfe6d143ff57c840e8c96a45317953720b08a3be91fd78493ce01f8e`.

Do not edit it. `previz.js` loads it into a frame and puts a small script in front of it (no browser
storage, no network, CASV's colours). To update: replace the file, check the release digest, then run
the Previz checks in `docs/notes/video-studio.md`. `previz.js` uses `window.__shotref` (state,
stateForSave, promptText, exportVideo, setView, goStep, T) and the ids it hides.
