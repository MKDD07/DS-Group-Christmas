Candy Santa Run
Open index.html in a browser (or run: python3 -m http.server, then open http://localhost:8000).
level.js = edit the level blocks. assets/ = all art as PNG files (santa, candy, tiles, decor, bg).
Controls: arrows/WASD + Space (jump) + Shift/X (dash), or the on-screen buttons on mobile.

UI update: ui.js = menu, HUD, pause, level select, level complete/failed screens. Art in assets/ui/ (sliced from the UI sheet; layout offsets in assets/ui/ui_data.js).
Extra keys: P / Esc = pause. 3 lives, shield after respawn, ice-spike sprites, coins/gems/stars saved in localStorage.
Hints: Santa banners (assets/hints/hint_*.png) show at start, near the first spikes and on the first gem; speech bubbles over Santa for gem/coin pickups, danger ahead, respawn and idle.
