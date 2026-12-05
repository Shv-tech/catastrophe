export const STAGE_CSS = `
:host { all: initial; }
* { box-sizing: border-box; }
.layer { position: fixed; inset: 0; pointer-events: none; }
.fx { overflow: hidden; }

.cat {
  position: absolute; left: 0; top: 0;
  pointer-events: auto; cursor: grab; touch-action: none;
  user-select: none; -webkit-user-select: none;
  filter: drop-shadow(0 4px 3px rgba(60, 30, 10, 0.22));
}
.cat svg { display: block; pointer-events: none; }
.cat.held { cursor: grabbing; filter: drop-shadow(0 18px 14px rgba(60, 30, 10, 0.28)); }
.yarn { position: absolute; left: 0; top: 0; pointer-events: auto; cursor: pointer; touch-action: none; }
.yarn svg { display: block; pointer-events: none; }

.heart { color: #ff4d6d; font: 700 22px/1 system-ui, sans-serif; text-shadow: 0 2px 0 rgba(0,0,0,0.12); }
.zzz { font: 800 24px/1 "Comic Sans MS", "Chalkboard SE", system-ui, sans-serif; color: #6c5ce7; text-shadow: 0 2px 0 #fff; }
.bang { font: 900 38px/1 system-ui, sans-serif; color: #ff3b30; -webkit-text-stroke: 2px #fff; paint-order: stroke; }
.puff { width: 14px; height: 14px; border-radius: 50%; background: rgba(150, 130, 110, 0.35); }
.catcher { position: absolute; inset: 0; pointer-events: auto; touch-action: none; }
.bh-canvas { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; }
.crack { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; }
.sparkle { font: 700 16px/1 system-ui, sans-serif; color: #fff; text-shadow: 0 0 6px #ff0, 0 0 12px #f0f; }

/* ------------------------------------------------------------------ dock */
.dock-wrap {
  position: fixed; left: 50%; top: 14px; transform: translateX(-50%);
  display: flex; flex-direction: column-reverse; align-items: center; gap: 10px;
  pointer-events: none;
  font-family: ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", sans-serif;
  animation: dock-in 0.5s cubic-bezier(0.2, 1.4, 0.4, 1) both;
}
.dock-wrap.hidden { display: none; }
@keyframes dock-in { from { opacity: 0; transform: translateX(-50%) translateY(-30px) scale(0.9); } }
.hint {
  pointer-events: none;
  background: #fff7ee; color: #2a1a10;
  font-size: 13px; font-weight: 600; line-height: 1.3;
  padding: 8px 14px; border-radius: 12px;
  box-shadow: 0 8px 24px rgba(40, 20, 5, 0.25);
  border: 1px solid rgba(240, 106, 29, 0.25);
  opacity: 0; transform: translateY(-6px);
  transition: opacity 0.25s, transform 0.25s;
  max-width: min(520px, 90vw); text-align: center;
}
.hint.on { opacity: 1; transform: none; }
.dock {
  pointer-events: auto;
  display: flex; align-items: center; gap: 2px;
  padding: 6px;
  background: rgba(26, 19, 14, 0.88);
  backdrop-filter: blur(16px) saturate(1.5); -webkit-backdrop-filter: blur(16px) saturate(1.5);
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 999px;
  box-shadow: 0 12px 34px rgba(0, 0, 0, 0.35), inset 0 1px 0 rgba(255, 255, 255, 0.08);
}
.brand {
  display: flex; align-items: center; gap: 7px;
  padding: 0 10px 0 6px;
  color: #ffd2a3; font-weight: 800; font-size: 13px; letter-spacing: -0.01em;
  white-space: nowrap;
}
.brand svg { width: 26px; height: 26px; }
.btn {
  all: unset; box-sizing: border-box; position: relative;
  min-width: 42px; height: 42px; padding: 0 8px; border-radius: 999px;
  display: inline-flex; align-items: center; justify-content: center;
  font-size: 21px; line-height: 1; cursor: pointer; color: #fff;
  font-family: "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", system-ui, sans-serif;
  transition: transform 0.15s, background 0.15s;
}
.btn:hover { background: rgba(255, 255, 255, 0.1); transform: translateY(-2px); }
.btn:active { transform: translateY(0) scale(0.94); }
.btn:focus-visible { outline: 2px solid #ff9b3d; outline-offset: 2px; }
.btn.active {
  background: linear-gradient(180deg, #ffa24a, #f0661b);
  box-shadow: 0 0 0 3px rgba(255, 140, 50, 0.25), 0 6px 18px rgba(240, 102, 27, 0.55);
}
.btn.small { min-width: 36px; height: 36px; font-size: 15px; }
.btn.extra { font-size: 16px; padding: 0 10px; background: rgba(255, 162, 74, 0.14); }
.btn.extra:hover { background: rgba(255, 162, 74, 0.28); }
.tip {
  position: absolute; top: calc(100% + 12px); left: 50%;
  transform: translateX(-50%) translateY(-4px);
  background: #fff7ee; color: #2a1a10;
  font: 700 12px/1 ui-sans-serif, system-ui, sans-serif;
  padding: 6px 9px; border-radius: 8px; white-space: nowrap;
  opacity: 0; pointer-events: none; transition: opacity 0.15s, transform 0.15s;
  box-shadow: 0 6px 16px rgba(0, 0, 0, 0.2);
}
.btn:hover .tip { opacity: 1; transform: translateX(-50%); }
.sep { width: 1px; height: 24px; background: rgba(255, 255, 255, 0.14); margin: 0 5px; }
.extras { display: flex; gap: 2px; }
.extras:empty, .extras:empty + .sep { display: none; }
@media (max-width: 560px) {
  .brand span { display: none; }
  .btn { min-width: 36px; height: 36px; font-size: 18px; padding: 0 5px; }
}
`;
