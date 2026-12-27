export const css = `
:root {
  color-scheme: dark;
  font-family: -apple-system, "Segoe UI", sans-serif;
  color: #e8f4f3;
  background: #08141c;
}
* { box-sizing: border-box; }
body { margin: 0; min-height: 100vh; display: grid; place-items: center; overflow: hidden; }
#root { width: 100%; display: grid; justify-items: center; }
::selection { background: #5fe0cf; color: #06201d; }
button, input, select { font: inherit; color: inherit; }
button { -webkit-appearance: none; appearance: none; cursor: pointer; box-shadow: none; }
:focus-visible { outline: 2px solid #5fe0cf; outline-offset: 2px; }

/* Background: slow drift, pauses when the window is hidden, off in settings */
.bg {
  position: fixed;
  inset: -20%;
  z-index: -2;
  pointer-events: none;
  background:
    radial-gradient(40% 35% at 30% 30%, #1d5a5c66, transparent 70%),
    radial-gradient(35% 30% at 70% 65%, #15606059, transparent 70%),
    radial-gradient(50% 40% at 50% 90%, #0b3a4a80, transparent 75%),
    #08141c;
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
  background: radial-gradient(circle at 50% 55%, #5fe0cf26, transparent 60%);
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
@media (prefers-reduced-motion: reduce) {
  .bg, .pulse.on { animation: none; }
}

.card {
  width: 340px;
  display: grid;
  gap: 10px;
  padding: 28px;
  border: 1px solid #ffffff17;
  border-radius: 24px;
  background: #0f222b;
}
h1 { margin: 0 0 10px; text-align: center; font-size: 28px; }
h2 { margin: 0; font-size: 18px; }

.head { display: flex; align-items: center; gap: 10px; margin-bottom: 4px; }
.back { width: 36px; height: 36px; border: 0; border-radius: 12px; background: #19313b; font-size: 18px; }
.back:hover { background: #25414c; }
.sub { margin: -6px 0 4px; font-size: 13px; color: #8fadb0; text-align: left; overflow-wrap: anywhere; }

.field {
  display: grid;
  gap: 2px;
  width: 100%;
  padding: 10px 16px;
  text-align: left;
  border: 2px solid transparent;
  border-radius: 14px;
  background: #19313b;
}
.field:focus-within { border-color: #5fe0cf; }
.field span { font-size: 13px; color: #8fadb0; }
.field input { border: 0; outline: 0; padding: 0; background: none; font-weight: 600; width: 100%; }
.field select { padding: 4px 0; border: 0; background: none; font-weight: 600; }

.row { display: flex; gap: 8px; align-items: stretch; }
.row .picker { flex: 1; min-width: 0; }
.more { width: 52px; border: 0; border-radius: 14px; background: #19313b; font-size: 22px; line-height: 1; }
.more:hover { background: #25414c; }

.picker { position: relative; }
.picker ul {
  position: absolute;
  z-index: 1;
  top: calc(100% + 4px);
  left: 0;
  right: 0;
  max-height: 180px;
  overflow-y: auto;
  margin: 0;
  padding: 6px;
  list-style: none;
  border-radius: 14px;
  background: #19313b;
  box-shadow: 0 12px 30px #0009;
}
.picker li button {
  width: 100%;
  padding: 8px 10px;
  text-align: left;
  border: 0;
  border-radius: 8px;
  background: none;
}
.picker li button:hover { background: #ffffff12; }
.picker li button.selected { color: #5fe0cf; font-weight: 600; }

.check { display: flex; gap: 8px; align-items: center; font-size: 14px; }
.check input { accent-color: #5fe0cf; }

.play {
  margin-top: 8px;
  padding: 18px;
  border: 0;
  border-radius: 16px;
  background: #5fe0cf;
  color: #06201d;
  font-size: 18px;
  font-weight: 700;
}
.play:disabled { opacity: 0.55; cursor: default; }
.cancel { padding: 10px; border: 1px solid #ffffff2e; border-radius: 12px; background: none; }

input[type=range] { accent-color: #5fe0cf; }
select { padding: 6px 8px; border: 0; border-radius: 10px; background: #19313b; }
.progress { font-size: 13px; color: #8fadb0; }
progress { width: 100%; accent-color: #5fe0cf; }
p { margin: 0; min-height: 1.4em; font-size: 14px; text-align: center; overflow-wrap: anywhere; }
`;
