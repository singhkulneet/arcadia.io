export const CSS = `
.ri { position: absolute; inset: 0; font-variant-numeric: tabular-nums; color: #fff; user-select: none; -webkit-user-select: none; }
.ri button { font: inherit; color: inherit; cursor: pointer; border: 2px solid rgba(255,255,255,.28); background: rgba(22,18,52,.82); border-radius: 14px; padding: 9px 16px; min-height: 44px; }
.ri button:hover, .ri button:focus-visible { border-color: #ffd45a; outline: none; background: rgba(48,38,100,.94); }
.ri button.go { background: linear-gradient(#ffe27a, #ffab2e); color: #3a1d00; border-color: #fff2b8; font-weight: 700; box-shadow: 0 4px 0 #a8601a; }
.ri button[aria-pressed=true] { border-color: #ffd45a; background: rgba(96,70,160,.95); }
.ri button:disabled { opacity: .45; cursor: default; }
.ri-screen { position: absolute; inset: 0; overflow: auto; display: flex; flex-direction: column; gap: 10px; padding: calc(var(--st) + 12px) calc(var(--sr) + 16px) calc(var(--sb) + 22px) calc(var(--sl) + 16px); }
.ri-screen.title { justify-content: flex-end; align-items: flex-start; background: linear-gradient(105deg, rgba(14,10,40,.78), rgba(14,10,40,.25) 48%, transparent 66%); }
.ri-screen.dim { background: rgba(14,10,40,.55); }
.ri-logo { margin: 0 0 auto; font-size: clamp(34px, 9vmin, 84px); line-height: .9; font-weight: 700; font-style: italic; letter-spacing: -.01em; text-shadow: 0 3px 0 #6a3fbf, 0 7px 0 #2a1760, 0 12px 26px rgba(0,0,0,.5); transform: rotate(-3deg); }
.ri-logo span { display: block; color: #ffd45a; font-size: 1.28em; }
.ri-menu { display: grid; gap: 8px; width: min(340px, 100%); }
.ri-menu button { text-align: left; display: grid; }
.ri-menu button small, .ri-card small { font-size: 12px; opacity: .78; font-weight: 400; }
.ri h2 { margin: 0; font-size: clamp(20px, 4.4vmin, 32px); font-style: italic; text-shadow: 0 3px 0 #2a1760; }
.ri-bar { display: flex; gap: 10px; align-items: center; flex-wrap: wrap; padding-right: 56px; }
.ri-bar .grow { flex: 1; }
.ri-roster { display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); gap: 6px; width: min(62%, 560px); }
.ri-roster button { padding: 4px; display: grid; justify-items: center; font-size: 13px; }
.ri-roster img, .ri-q { width: min(100%, 11vh, 84px); aspect-ratio: 1; }
.ri-q { display: grid; place-items: center; font-size: min(8vh, 46px); font-weight: 700; color: #ffd45a; }
.ri-bar { position: sticky; top: 0; z-index: 2; }
.ri-screen > * { flex-shrink: 0; }
.ri-screen.pick { background: rgba(14,10,40,0); }
.ri-lineup { display: flex; gap: 6px; align-items: center; flex-wrap: wrap; width: min(62%, 560px); }
.ri-lineup > i { font-style: italic; font-weight: 700; color: #ffd45a; }
.ri .ri-slot { display: flex; gap: 6px; align-items: center; padding: 3px 10px 3px 4px; text-align: left; }
.ri-slot span { display: grid; line-height: 1.15; } .ri-slot small { font-size: 11px; opacity: .8; }
.ri-face { width: 36px; height: 36px; } span.ri-face { display: grid; place-items: center; font-size: 24px; font-weight: 700; color: #ffd45a; }
.ri .ri-step { width: 40px; padding: 0; font-size: 22px; }
.ri-roster button.dimmed { opacity: .55; }
.ri-isle { display: flex; gap: 10px; align-items: center; width: min(62%, 560px); background: rgba(22,18,52,.78); border-radius: 12px; padding: 6px; }
.ri-isle img { width: 120px; aspect-ratio: 16 / 9; border-radius: 8px; } .ri-isle span { display: grid; } .ri-isle small { font-size: 12px; opacity: .8; }
.ri-picker { display: flex; gap: 10px; align-items: stretch; flex: 1 0 auto; }
.ri-left { display: flex; flex-direction: column; gap: 8px; width: min(60%, 560px); }
.ri-left > * { width: 100% !important; }
.ri-preview { flex: 1; position: relative; min-width: 0; min-height: 200px; max-height: 70vh; align-self: flex-start; height: 70vh; border: 2px solid rgba(255,255,255,.28); border-radius: 14px; }
.ri-names { position: absolute; left: 0; right: 0; bottom: 0; display: flex; pointer-events: none; }
.ri-names span { flex: 1; min-width: 0; display: grid; justify-items: center; text-align: center; line-height: 1.15; padding: 3px 1px; font-size: 12px; background: rgba(14,10,40,.72); }
.ri-names span.on b { color: #ffd45a; } .ri-names small { font-size: 11px; opacity: .85; }
.ri-names i { position: absolute; bottom: 45%; font-style: normal; font-weight: 700; font-size: 34px; color: #ffd45a; }
.ri-stages { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 8px; }
.ri .ri-stages button { display: grid; gap: 2px; align-content: start; text-align: left; padding: 5px; }
.ri .ri-stages button[aria-pressed=true] { box-shadow: 0 0 0 3px #ffd45a; }
.ri-thumb { width: 100%; aspect-ratio: 16 / 9; border-radius: 9px; } span.ri-thumb { display: grid; place-items: center; font-size: 34px; font-weight: 700; color: #ffd45a; background: rgba(255,255,255,.08); }
.ri-stages small { font-size: 11px; opacity: .78; } .ri-stages small.ri-best { color: #ffd45a; opacity: 1; }
.ri-picked { font-size: 13px; opacity: .85; }
.ri-info { width: min(62%, 560px); font-size: 13px; line-height: 1.35; background: rgba(22,18,52,.78); border-radius: 12px; padding: 7px 11px; }
.ri-info b { font-size: 17px; }
.ri-class { color: #ffd45a; margin-top: 2px; }
.ri-moves { opacity: .85; margin-top: 3px; }
.ri-cards { display: grid; grid-template-columns: repeat(auto-fill, minmax(190px, 1fr)); gap: 10px; }
.ri-cards button { text-align: left; display: grid; gap: 2px; align-content: start; }
.ri-acts { display: grid; gap: 8px; } .ri-acts h3 { margin: 6px 0 0; font-size: 17px; font-style: italic; color: #ffd45a; text-shadow: 0 2px 0 #2a1760; } .ri-acts h3 span { color: #fff; font-weight: 400; margin-left: 8px; font-size: 14px; }
.ri-screen.scene { background: linear-gradient(transparent 30%, rgba(14,10,40,.72)); justify-content: flex-end; }
.ri-screen.scene .grow { flex: 1; }
.ri-chapter { align-self: flex-start; display: grid; background: rgba(22,18,52,.82); border-radius: 12px; padding: 6px 14px; border-left: 4px solid #ffd45a; margin-right: 56px; }
.ri-chapter small { font-size: 12px; opacity: .8; } .ri-chapter b { font-size: clamp(16px, 3.6vmin, 24px); font-style: italic; }
.ri-talk { align-self: center; width: min(760px, 100%); display: grid; gap: 8px; background: rgba(22,18,52,.93); border: 2px solid rgba(255,255,255,.28); border-radius: 18px; padding: 10px 12px; box-sizing: border-box; }
.ri-line { display: flex; gap: 12px; align-items: center; text-align: left; min-height: 76px; }
.ri-line img, .ri-bell { width: 72px; height: 72px; flex: none; border-radius: 50%; background: rgba(255,255,255,.1); }
.ri-bell { display: grid; place-items: center; font-size: 36px; }
.ri-line p { margin: 0; font-size: clamp(14px, 2.5vmin, 18px); line-height: 1.38; min-width: 0; } .ri-line b { display: block; color: #ffd45a; font-size: .9em; }
.ri-line.ri-quote { min-height: 0; background: rgba(255,255,255,.07); border-radius: 12px; padding: 6px 10px; } .ri-quote img, .ri-quote .ri-bell { width: 48px; height: 48px; font-size: 24px; } .ri-quote p { font-size: 14px; }
.ri-dots { display: flex; gap: 5px; } .ri-dots u { width: 8px; height: 8px; border-radius: 50%; background: rgba(255,255,255,.25); } .ri-dots u.on { background: #ffd45a; }
.ri-opts { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; }
.ri-code { font: inherit; flex: 1 1 180px; min-width: 0; min-height: 44px; box-sizing: border-box; padding: 6px 10px; border-radius: 10px; border: 2px solid rgba(255,255,255,.35); background: rgba(8,6,26,.85); color: #fff; }
.ri-info.ri-err { color: #ffb3a6; }
.ri-seat { display: flex; align-items: center; gap: 8px; background: rgba(22,18,52,.78); border-radius: 12px; padding: 5px 12px 5px 6px; } .ri-seat span { display: grid; text-align: left; } .ri-seat small { font-size: 12px; opacity: .8; }
.ri-note { font-size: 13px; opacity: .85; }
.ri-how { background: rgba(22,18,52,.92); border-radius: 16px; padding: 10px 16px; font-size: 14px; line-height: 1.5; max-width: 720px; }
.ri-how dt { font-weight: 700; color: #ffd45a; float: left; min-width: 92px; } .ri-how dd { margin: 0 0 2px 100px; }
.ri-hud { position: absolute; left: 0; right: 0; bottom: calc(var(--sb) + 10px); display: flex; justify-content: center; gap: clamp(8px, 3vw, 34px); pointer-events: none; }
.ri-hud.top { bottom: auto; top: calc(var(--st) + 6px); gap: 8px; }
.ri-card { display: flex; align-items: center; gap: 6px; padding: 4px 14px 4px 4px; border-radius: 16px; background: linear-gradient(rgba(22,18,52,.82), rgba(22,18,52,.62)); border-bottom: 4px solid var(--c); }
.ri-card img { width: 56px; height: 56px; }
.ri-card .pct { font-size: 34px; font-weight: 700; font-style: italic; line-height: 1; text-shadow: 0 2px 0 rgba(0,0,0,.55); color: var(--h); }
.ri-card .pct i { font-size: .55em; font-style: italic; }
.ri-card .pips { display: flex; gap: 4px; margin-top: 4px; } .ri-card .pips u { width: 9px; height: 9px; border-radius: 50%; background: var(--c); box-shadow: 0 0 0 1.5px #fff; }
.ri-card.out { opacity: .4; }
.ri-card.cool img { filter: saturate(.35) brightness(.75); }
.ri-card.bump .pct { animation: ri-bump .22s; }
.top .ri-card img { width: 36px; height: 36px; } .top .ri-card .pct { font-size: 23px; } .top .ri-card small { display: none; }
.ri-count { position: absolute; left: 50%; translate: -50% 0; bottom: calc(var(--sb) + 92px); font-size: clamp(15px, 3vmin, 20px); font-weight: 700; font-style: italic; background: rgba(22,18,52,.82); border-radius: 12px; padding: 3px 14px; white-space: nowrap; color: #ffd45a; }
.ri-hud.top ~ .ri-count { bottom: auto; top: calc(var(--st) + 10px); left: calc(var(--sl) + 12px); translate: none; }
.ri-veil { position: absolute; inset: 0; pointer-events: none; opacity: 0; transition: opacity .18s; background: radial-gradient(circle at var(--x, 50%) var(--y, 50%), transparent 12vmin, rgba(8,4,28,.62) 48vmin); }
.ri-veil.on { opacity: 1; }
@keyframes ri-bump { 40% { transform: scale(1.35) rotate(-6deg); } }
.ri-combo { position: absolute; left: 0; top: 0; margin: -20px 0 0 -40px; width: 80px; text-align: center; font-size: 24px; font-weight: 700; font-style: italic; color: #ffd45a; text-shadow: 0 2px 0 #b8481c, 0 4px 0 #3a1760; }
.ri-combo.pop { animation: ri-bump .2s; }
.ri-tag { position: absolute; left: 0; top: 0; translate: -50% -100%; font-size: 12px; font-weight: 700; padding: 0 7px; border-radius: 8px; background: var(--c); color: #16122f; white-space: nowrap; }
.ri-off { position: absolute; left: 0; top: 0; width: 46px; height: 46px; margin: -23px; border-radius: 50%; border: 3px solid var(--c); background: rgba(22,18,52,.85) center / 92% no-repeat; }
.ri-say { position: absolute; left: 0; right: 0; top: 34%; text-align: center; font-size: clamp(38px, 13vmin, 120px); font-weight: 700; font-style: italic; color: #ffd45a; text-shadow: 0 4px 0 #b8481c, 0 9px 0 #3a1760, 0 14px 30px rgba(0,0,0,.45); animation: ri-say .42s cubic-bezier(.2,1.7,.4,1) both; pointer-events: none; }
.ri-say small { display: block; font-size: .3em; color: #fff; text-shadow: 0 3px 0 #3a1760; }
@keyframes ri-say { from { transform: scale(2.2); opacity: 0; } }
.ri-result { margin: auto; display: grid; justify-items: center; gap: 10px; text-align: center; background: rgba(22,18,52,.9); border-radius: 22px; padding: 16px 26px; max-width: 560px; }
.ri-result table { border-collapse: collapse; font-size: 14px; } .ri-result td, .ri-result th { padding: 2px 10px; }
.ri-help { position: absolute; left: 50%; translate: -50% 0; top: calc(var(--st) + 64px); font-size: 13px; background: rgba(22,18,52,.8); padding: 6px 14px; border-radius: 12px; white-space: nowrap; max-width: 94%; overflow: hidden; }
@media (max-height: 460px) {
  .ri-screen { gap: 6px; } .ri button { min-height: 38px; padding: 6px 12px; } .ri-menu { grid-template-columns: 1fr 1fr; width: min(460px, 100%); }
  .ri-roster { grid-template-columns: repeat(6, minmax(0, 1fr)); } .ri-roster img, .ri-roster .ri-q { width: min(100%, 11vh); } .ri-face { width: 30px; height: 30px; } .ri .ri-slot { min-height: 36px; } .ri-isle img { width: 84px; }
  .ri-preview { height: calc(100vh - 100px); max-height: none; }
  .ri-stages { grid-template-columns: repeat(5, minmax(0, 1fr)); } .ri-stages small { display: none; } .ri-stages small.ri-best { display: block; }
  .ri-line { min-height: 56px; } .ri-line img, .ri-bell { width: 54px; height: 54px; font-size: 28px; } .ri-talk { padding: 6px 10px; gap: 4px; }
  .ri-moves { display: none; } .ri-isle small { display: none; } .ri-info b { font-size: 14px; } .ri-roster button { font-size: 11px; min-height: 0; } .ri-info { font-size: 12px; } .ri-logo { font-size: 38px; }
}
@media (orientation: portrait) {
  .ri-lineup, .ri-roster, .ri-info, .ri-isle { width: min(100%, 560px); }
  .ri-roster { grid-template-columns: repeat(5, minmax(0, 1fr)); }
  .ri-roster img, .ri-roster .ri-q { width: min(100%, 9vh, 80px); }
  .ri-picked { display: none; }
  .ri-picker { flex-direction: column; } .ri-left { width: 100%; } .ri-preview { align-self: stretch; flex: none; height: 30vh; order: -1; }
}
@media (prefers-reduced-motion: reduce) { .ri-say, .ri-card.bump .pct, .ri-combo.pop { animation: none; } }
`
