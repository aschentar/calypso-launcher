export const css = `
/* Dark theme is the default. Light theme overrides the same variables below. */
:root {
  --bg-base: #0a1a26;
  --bg-glow-sky: #4fc3f733;
  --bg-glow-grass: #5edb3a1f;
  --bg-glow-deep: #0b3a4a80;
  --card: #132a38;
  --card-border: #ffffff1a;
  --card-shadow: #00000059;
  --field: #1d3a4c;
  --field-hover: #28475b;
  --hover: #ffffff12;
  --shadow: #0009;
  --pulse: #5edb3a26;
  --text: #eef6ff;
  --muted: #9fbccc;
  --sky: #4fc3f7;
  --selection: #4fc3f7;
  --play: #5edb3a;
  --play-text: #14213d;
  --play-edge: transparent;
  --yellow: #ffd32a;
  --cancel-text: #ffd32a;
  --cancel-bg: none;
  --cancel-border: #ffd32a;
  --danger: #ff6b6b;
  --pink: #ff5da2;
  --purple: #8e5cf7;

  color-scheme: dark;
  font-family: -apple-system, "Segoe UI", sans-serif;
  color: var(--text);
  background: var(--bg-base);
}

/* Light theme: cream cards on a sky-blue background, dark olive text.
   Play button: dark text on green (white text on this green is about 2.4:1). */
:root[data-theme="light"] {
  --bg-base: #6aa8e4;
  --bg-glow-sky: #b5dcef99;
  --bg-glow-grass: #9fd27f55;
  --bg-glow-deep: #4a8fd055;
  --card: #fef7e7;
  --card-border: #d8c79a;
  --card-shadow: #1f3a5a4d;
  --field: #eee6d3;
  --field-hover: #e4dac3;
  --hover: #222e1a12;
  --shadow: #222e1a33;
  --pulse: #7ab55b33;
  --text: #222e1a;
  --muted: #4f5d45;
  --sky: #3a86c8;
  --selection: #bfe0f7;
  --play: #7ab55b;
  --play-text: #222e1a;
  --play-edge: #50853f;
  --cancel-text: #7e5c15;
  --cancel-bg: #fffbe9;
  --cancel-border: #cfba8b;
  --danger: #c62828;

  color-scheme: light;
}

* { box-sizing: border-box; }
body { margin: 0; min-height: 100vh; display: grid; place-items: center; overflow: hidden; }
#root { width: 100%; display: grid; justify-items: center; }
::selection { background: var(--selection); color: var(--play-text); }
button, input, select { font: inherit; color: inherit; }
button { -webkit-appearance: none; appearance: none; cursor: pointer; box-shadow: none; }
:focus-visible { outline: 2px solid var(--sky); outline-offset: 2px; }

/* Background: slow drift, pauses when the window is hidden, off in settings */
.bg {
  position: fixed;
  inset: -20%;
  z-index: -2;
  pointer-events: none;
  background:
    radial-gradient(40% 35% at 30% 30%, var(--bg-glow-sky), transparent 70%),
    radial-gradient(35% 30% at 70% 65%, var(--bg-glow-grass), transparent 70%),
    radial-gradient(50% 40% at 50% 90%, var(--bg-glow-deep), transparent 75%),
    var(--bg-base);
  animation: drift 24s ease-in-out infinite alternate;
  will-change: transform;
}
.bg.still { animation: none; }


/* Launch feedback: a faint glow that breathes while the game starts */
.pulse {
  position: fixed;
  inset: 0;
  z-index: -1;
  pointer-events: none;
  opacity: 0;
  background: radial-gradient(circle at 50% 55%, var(--pulse), transparent 60%);
  transition: opacity 1s ease;
}
.pulse.on { opacity: 1; animation: breathe 3.2s ease-in-out infinite; }

@keyframes drift {
  from { transform: translate3d(-2%, -1%, 0) scale(1); }
  to { transform: translate3d(2%, 1.5%, 0) scale(1.04); }
}
@keyframes breathe {
  0%, 100% { opacity: 0.4; }
  50% { opacity: 1; }
}
html[data-hidden="true"] .bg,
html[data-hidden="true"] .pulse.on { animation-play-state: paused; }

.card {
  width: 340px;
  display: grid;
  gap: 10px;
  padding: 28px;
  border: 1px solid var(--card-border);
  border-radius: 24px;
  background: var(--card);
  box-shadow: 0 10px 30px var(--card-shadow);
}
h1 { margin: 0 0 10px; text-align: center; font-size: 28px; }
h2 { margin: 0; font-size: 18px; }

.head { display: flex; align-items: center; gap: 10px; margin-bottom: 4px; }
.back { width: 36px; height: 36px; border: 0; border-radius: 12px; background: var(--field); font-size: 18px; }
.back:hover { background: var(--field-hover); }
.sub { margin: -6px 0 4px; font-size: 13px; color: var(--muted); text-align: left; overflow-wrap: anywhere; }

.field {
  display: grid;
  gap: 2px;
  width: 100%;
  padding: 10px 16px;
  text-align: left;
  border: 2px solid transparent;
  border-radius: 14px;
  background: var(--field);
}
.field:focus-within { border-color: var(--sky); }
.field span { font-size: 13px; color: var(--muted); }
.field input { border: 0; outline: 0; padding: 0; background: none; font-weight: 600; width: 100%; }
.field select { padding: 4px 0; border: 0; background: none; font-weight: 600; }

.row { display: flex; gap: 8px; align-items: stretch; }
.row .picker { flex: 1; min-width: 0; }
.more { width: 52px; border: 0; border-radius: 14px; background: var(--field); font-size: 22px; line-height: 1; }
.more:hover { background: var(--field-hover); }

.picker { position: relative; }
/* The positioned box is the .menu wrapper (motion.div). The list inside it is static,
   so the wrapper's stacking context sits above the rows below the field. */
.picker .menu {
  position: absolute;
  z-index: 10;
  top: calc(100% + 4px);
  left: 0;
  right: 0;
}
.picker ul {
  position: static;
  max-height: 180px;
  overflow-y: auto;
  margin: 0;
  padding: 6px;
  list-style: none;
  border-radius: 14px;
  background: var(--field);
  box-shadow: 0 12px 30px var(--shadow);
}
.picker li button {
  width: 100%;
  padding: 8px 10px;
  text-align: left;
  border: 0;
  border-radius: 8px;
  background: none;
}
.picker li button:hover { background: var(--hover); }
.picker li button.selected { color: var(--sky); font-weight: 600; }

.check { display: flex; gap: 8px; align-items: center; font-size: 14px; }
.check input { accent-color: var(--sky); }

/* Graphics presets on the version page: one active chip at a time */
.presets { display: flex; gap: 8px; }
.presets .chip {
  flex: 1;
  padding: 10px;
  border: 0;
  border-radius: 12px;
  background: var(--field);
  color: var(--text);
  font-weight: 600;
}
.presets .chip:hover { background: var(--field-hover); }
.presets .chip.on { background: var(--play); color: var(--play-text); }

/* Primary action. Dark navy text on grass green (contrast about 8.9 in dark theme). */
.play {
  margin-top: 8px;
  padding: 18px;
  border: 0;
  border-radius: 16px;
  background: var(--play);
  color: var(--play-text);
  font-size: 18px;
  font-weight: 700;
  box-shadow: 0 4px 0 var(--play-edge);
}
.play:disabled { opacity: 0.55; cursor: default; }

/* Launcher settings: list of categories */
.cats { display: grid; gap: 8px; }
.cat {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
  padding: 12px 16px;
  border: 0;
  border-radius: 14px;
  background: var(--field);
  color: inherit;
  font: inherit;
  font-weight: 600;
  text-align: left;
  cursor: pointer;
}
.cat:hover { background: var(--field-hover); }
.cat span:last-child { color: var(--muted); font-size: 18px; }

/* Recent launches: a column to the left of the card, top-aligned with it */
.stage { position: relative; }
.recent {
  position: absolute;
  top: 0;
  right: calc(100% + 24px);
  z-index: 1;
  width: 210px;
  box-sizing: border-box;
  display: grid;
  gap: 8px;
  padding: 16px;
  border: 1px solid var(--card-border);
  border-radius: 20px;
  background: var(--card);
  box-shadow: 0 10px 30px var(--card-shadow);
}
.recent h2 { margin: 0 4px; font-size: 15px; color: var(--muted); }
.recent-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
  padding: 0;
  border: 0;
  background: none;
  color: var(--muted);
  font: inherit;
  cursor: pointer;
}
.recent ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 6px; grid-template-columns: minmax(0, 1fr); }
.recent li { display: flex; align-items: center; min-width: 0; border-radius: 12px; background: var(--field); }
.recent li.selected { outline: 2px solid var(--play); }
.recent li input {
  flex: 1 1 0;
  width: 0;
  min-width: 0;
  margin: 6px 8px;
  padding: 6px 8px;
  border: 0;
  border-radius: 8px;
  background: var(--card);
  color: inherit;
  font: inherit;
}
.recent-pick {
  flex: 1;
  min-width: 0;
  display: grid;
  gap: 2px;
  padding: 8px 10px;
  border: 0;
  background: none;
  color: inherit;
  font: inherit;
  text-align: left;
  overflow-wrap: anywhere;
}
.recent-pick small { font-size: 12px; color: var(--muted); }
.recent-edit { width: 30px; height: 30px; margin-right: 4px; border: 0; border-radius: 10px; background: none; color: var(--muted); }
.recent-edit:hover { background: var(--field-hover); }

/* Secondary action: sun yellow outline in dark theme, yellow fill in light theme */
.cancel {
  padding: 10px;
  border: 1px solid var(--cancel-border);
  border-radius: 12px;
  background: var(--cancel-bg);
  color: var(--cancel-text);
}

/* About page: one left edge, one rhythm */
.about { display: grid; gap: 8px; }
.about-name { font-size: 20px; font-weight: 700; }
.info { margin: 0; font-size: 13px; color: var(--muted); text-align: left; overflow-wrap: anywhere; min-height: 0; }
.divider { width: 100%; margin: 4px 0; border: 0; border-top: 1px solid var(--card-border); }
.danger {
  padding: 10px;
  border: 1px solid var(--danger);
  border-radius: 12px;
  background: none;
  color: var(--danger);
  font-weight: 600;
}

/* Confirmation for dangerous actions */
.confirm { display: grid; gap: 8px; padding: 12px; border-radius: 14px; background: var(--field); }
.confirm-actions { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
.confirm-actions button { padding: 10px; border-radius: 12px; font-weight: 600; }

/* Update banner on the main screen */
.update { display: grid; gap: 8px; padding: 12px; border-radius: 14px; background: var(--field); font-size: 14px; }
.update-actions { display: flex; gap: 8px; }
.update-actions button { flex: 1; padding: 8px; border-radius: 12px; font-weight: 600; }
.update-actions button:not(.cancel) { background: var(--play); color: var(--play-text); border: 0; }

/* Contact links on the About page */
.links { display: flex; flex-wrap: wrap; gap: 8px; }
.links button {
  padding: 8px 12px;
  border: 0;
  border-radius: 12px;
  background: var(--field);
  color: var(--text);
  font-weight: 600;
}
.links button:hover { background: var(--field-hover); }
.links button.icon { display: grid; place-items: center; width: 44px; height: 44px; padding: 0; }
.links button.icon svg { width: 22px; height: 22px; fill: currentColor; }

input[type=range] { accent-color: var(--sky); }
select { padding: 6px 8px; border: 0; border-radius: 10px; background: var(--field); }
.progress { font-size: 13px; color: var(--muted); }
progress { width: 100%; accent-color: var(--sky); }
p { margin: 0; min-height: 1.4em; font-size: 14px; text-align: center; overflow-wrap: anywhere; }
`;
