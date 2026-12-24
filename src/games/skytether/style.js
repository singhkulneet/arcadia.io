export const CSS = `
.sk-hud { position: absolute; inset: 0; pointer-events: none; font-variant-numeric: tabular-nums; text-shadow: 0 1px 3px rgba(12,8,30,.85); }
.sk-bars { position: absolute; top: calc(var(--st) + 12px); left: calc(var(--sl) + 16px); width: min(210px, 30vw); }
.sk-bar { height: 9px; border-radius: 3px; background: rgba(14,10,34,.6); transform: skewX(-18deg); overflow: hidden; margin-bottom: 5px; box-shadow: 0 0 0 1px rgba(255,255,255,.28); }
.sk-bar i { display: block; height: 100%; width: 100%; transform-origin: left; }
.sk-bar.hp i { background: linear-gradient(90deg, #ff5d73, #ffb23f); }
.sk-bar.flow { width: 72%; height: 6px; } .sk-bar.flow i { background: #37e2d5; }
.sk-bar.flow.full { box-shadow: 0 0 10px 2px #37e2d5; }
.sk-flowtext { font-size: 11px; color: #9ff5ee; font-weight: 700; height: 14px; }
.sk-obj { position: absolute; top: calc(var(--st) + 10px); left: 50%; translate: -50%; text-align: center; max-width: 46vw; }
.sk-obj b { display: block; font-size: 14px; } .sk-obj span { font-size: 12px; color: #ffd9a0; }
.sk-map { position: absolute; top: calc(var(--st) + 62px); right: calc(var(--sr) + 12px); width: 108px; height: 108px; border-radius: 50%; border: 2px solid rgba(255,255,255,.55); background: rgba(20,14,44,.6); }
.sk-mark { position: absolute; width: 0; height: 0; }
.sk-mark i { position: absolute; width: 14px; height: 14px; margin: -7px; background: #ffc05c; transform: rotate(45deg); box-shadow: 0 0 0 2px #2a1a00, 0 0 12px #ffc05c; }
.sk-mark span { position: absolute; top: 12px; translate: -50%; font-size: 11px; font-weight: 700; white-space: nowrap; }
.sk-talk { position: absolute; left: 50%; translate: -50%; bottom: calc(var(--sb) + 14px); width: min(520px, 52vw); background: rgba(18,12,40,.86); border-left: 4px solid #37e2d5; border-radius: 4px 12px 12px 4px; padding: 8px 14px 10px; text-shadow: none; }
.sk-talk b { font-size: 11px; color: #37e2d5; } .sk-talk p { font-size: 14px; line-height: 1.35; }
.sk-talk.bad { border-color: #ff5d73; } .sk-talk.bad b { color: #ff8fa0; }
[data-input=touch] .sk-talk { bottom: auto; top: calc(var(--st) + 52px); width: min(430px, 46vw); }
.sk-hint { position: absolute; left: 50%; translate: -50%; top: 24%; font-size: 14px; font-weight: 700; text-align: center; max-width: 60vw; background: rgba(18,12,40,.6); border-radius: 99px; padding: 6px 16px; }
[data-input=touch] .sk-hint { top: 40%; }
.sk-boss { position: absolute; left: 50%; translate: -50%; top: calc(var(--st) + 46px); width: min(380px, 42vw); text-align: center; font-size: 12px; font-weight: 700; }
.sk-boss .sk-bar { height: 8px; margin-top: 3px; } .sk-boss .sk-bar i { background: linear-gradient(90deg, #ff5d73, #9d7bff); }
[data-input=touch] .sk-boss ~ .sk-talk { top: calc(var(--st) + 84px); }
.sk-banner { position: absolute; left: 0; right: 0; top: 30%; text-align: center; font-size: clamp(26px, 5vw, 46px); font-weight: 700; letter-spacing: .01em; animation: sk-in .35s ease-out; }
.sk-banner small { display: block; font-size: 15px; color: #ffd9a0; margin-top: 4px; }
@keyframes sk-in { from { opacity: 0; transform: translateX(-30px) skewX(-8deg); } }

.sk-screen { position: absolute; inset: 0; overflow: auto; pointer-events: auto; padding: calc(var(--st) + 16px) calc(var(--sr) + 22px) calc(var(--sb) + 16px) calc(var(--sl) + 22px); background: linear-gradient(100deg, rgba(20,12,44,.93) 0%, rgba(24,16,52,.78) 46%, rgba(24,16,52,.15) 100%); display: flex; flex-direction: column; gap: 9px; align-items: flex-start; }
.sk-screen > * { flex: none; }
.sk-screen h1 { font-size: clamp(30px, 7vh, 56px); letter-spacing: -.02em; color: #fff; }
.sk-screen h1 em { color: #37e2d5; font-style: normal; }
.sk-screen h2 { font-size: 22px; }
.sk-screen p { max-width: 46ch; font-size: 13px; color: #cfc6ea; }
.sk-screen button { pointer-events: auto; text-align: left; width: min(360px, 100%); background: rgba(255,255,255,.08); border-color: rgba(255,255,255,.18); }
.sk-screen button small { display: block; font-size: 11px; color: #bdb3da; font-weight: 400; }
.sk-screen button.primary { background: #ffc05c; color: #2a1a00; border-color: #ffc05c; } .sk-screen button.primary small { color: #5a4010; }
.sk-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(210px, 1fr)); gap: 8px; width: 100%; max-width: 760px; flex: none; }
.sk-grid button { width: 100%; }
@media (max-height: 500px) {
  .sk-screen { gap: 6px; padding-top: calc(var(--st) + 10px); }
  .sk-screen h1 { font-size: 30px; line-height: 1; } .sk-screen h2 { font-size: 18px; } .sk-screen p { font-size: 12px; max-width: 60ch; }
  .sk-screen button { min-height: 38px; padding: 5px 14px; }
  .sk-screen button small { font-size: 10px; }
  .sk-map { width: 88px; height: 88px; top: calc(var(--st) + 60px); }
  .sk-talk, [data-input=touch] .sk-talk { top: calc(var(--st) + 46px); bottom: auto; width: min(400px, 48vw); padding: 5px 10px 6px; }
  .sk-talk p { font-size: 12px; } .sk-talk b { font-size: 10px; }
  [data-input=touch] .sk-boss ~ .sk-talk { top: calc(var(--st) + 74px); }
  .sk-boss { top: calc(var(--st) + 36px); }
  .sk-hint, [data-input=touch] .sk-hint { top: auto; bottom: calc(var(--sb) + 8px); width: 33vw; font-size: 11px; border-radius: 10px; padding: 5px 10px; }
  .sk-banner { top: 44%; font-size: 26px; }
}

.sk-cine { position: absolute; inset: 0; pointer-events: auto; animation: sk-fade .35s ease-out; }
.sk-bar-top, .sk-bar-bottom { position: absolute; left: 0; right: 0; background: #07050f; }
.sk-bar-top { top: 0; height: calc(var(--st) + 7vh); }
.sk-bar-bottom { bottom: 0; min-height: calc(var(--sb) + 19vh); display: flex; gap: 14px; align-items: center; justify-content: space-between; padding: 10px calc(var(--sr) + 18px) calc(var(--sb) + 10px) calc(var(--sl) + 18px); }
.sk-line { flex: 1 1 0; min-width: 0; max-width: 64ch; }
.sk-line b { color: #37e2d5; font-size: 12px; } .sk-cine.bad .sk-line b { color: #ff8fa0; }
.sk-line p { font-size: 15px; line-height: 1.35; }
.sk-cinebtns { display: flex; gap: 8px; flex: none; }
.sk-cinebtns button { pointer-events: auto; min-width: 72px; }
@keyframes sk-fade { from { opacity: 0; } }
@media (orientation: portrait) { .sk-bar-bottom { flex-direction: column; align-items: stretch; } .sk-cinebtns { justify-content: flex-end; } }
.sk-combo { position: absolute; right: calc(var(--sr) + 14px); top: 46%; text-align: right; font-weight: 700; transform: skewX(-8deg); }
.sk-combo b { display: block; font-size: 34px; line-height: 1; color: #ffc05c; } .sk-combo span { font-size: 12px; color: #9ff5ee; }
[data-input=touch] .sk-combo { top: auto; right: auto; left: calc(var(--sl) + 16px); top: calc(var(--st) + 50px); text-align: left; }
`
