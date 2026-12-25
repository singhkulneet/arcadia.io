export const CSS = `
.cy-screen { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; padding: calc(var(--st) + 8px) calc(var(--sr) + 10px) calc(var(--sb) + 18px) calc(var(--sl) + 10px); }
.cy-card { pointer-events: auto; background: rgba(9,16,30,.9); border: 1px solid rgba(160,200,255,.22); border-radius: 18px; width: min(640px, 100%); max-height: 100%; overflow-y: auto; padding: 14px 18px; display: grid; gap: 10px; box-shadow: 0 20px 60px rgba(0,0,0,.55); touch-action: pan-y; overscroll-behavior: contain; }
.cy-card h2 { font-size: 22px; color: #ffd45c; }
.cy-card p { font-size: 13px; color: #c4d2ea; line-height: 1.35; }
.cy-card .cy-dim { color: #8b9ab5; font-size: 12px; }
.cy-big { display: flex; gap: 10px; flex-wrap: wrap; }
.cy-big button { flex: 1 1 170px; display: grid; gap: 2px; text-align: left; }
.cy-big small { font-size: 12px; opacity: .8; }
.cy-actions { display: flex; gap: 10px; justify-content: flex-end; flex-wrap: wrap; position: sticky; bottom: -14px; background: rgb(10,17,31); margin: 0 -18px -14px; padding: 8px 18px 12px; }
.cy-teams { display: flex; gap: 14px; flex-wrap: wrap; }
.cy-team { flex: 1 1 220px; display: grid; gap: 4px; }
.cy-team > small, .cy-field small { color: #8b9ab5; font-size: 12px; }
.cy-pick { display: grid; grid-template-columns: 46px 1fr 46px; gap: 6px; align-items: stretch; }
.cy-pick button { padding: 0; font-size: 24px; }
.cy-club { border: 2px solid; border-radius: 12px; padding: 4px 8px; display: grid; justify-items: center; line-height: 1.2; }
.cy-club small { color: #9fb0cc; font-size: 11px; }
.cy-bars { display: flex; gap: 10px; font-size: 11px; color: #9fb0cc; }
.cy-bars span { flex: 1; display: grid; gap: 2px; }
.cy-bars i { height: 5px; border-radius: 3px; background: linear-gradient(90deg, #ffd45c calc(var(--v) * 100%), #ffffff22 0); }
.cy-dot { display: inline-block; width: 11px; height: 11px; border-radius: 50%; border: 2px solid; vertical-align: -1px; }
.cy-table { width: 100%; border-collapse: collapse; font-size: 13px; font-variant-numeric: tabular-nums; }
.cy-table td, .cy-table th { padding: 3px 6px; text-align: left; border-bottom: 1px solid #ffffff18; }
.cy-table tr.me { background: #ffd45c22; }
.cy-bug { position: absolute; top: calc(var(--st) + 6px); left: calc(var(--sl) + 10px); display: flex; gap: 2px; background: rgba(8,13,26,.82); border-radius: 10px; overflow: hidden; font-size: 13px; font-variant-numeric: tabular-nums; }
.cy-bug[hidden] { display: none; }
.cy-bug > div { display: flex; align-items: center; gap: 6px; padding: 4px 10px; }
.cy-bug i { width: 9px; height: 9px; border-radius: 50%; border: 1px solid #fff8; }
.cy-bug strong { font-size: 17px; }
.cy-bug u { text-decoration: none; color: #ffd45c; font-size: 11px; letter-spacing: 1px; margin-left: -2px; }
.cy-replay { position: absolute; top: calc(var(--st) + 52px); left: calc(var(--sl) + 12px); background: #c8102e; color: #fff; font: 700 12px/1 B612, sans-serif; letter-spacing: .14em; text-transform: uppercase; padding: 6px 10px; border-radius: 6px; box-shadow: 0 2px 10px #0008; }
.cy-replay[hidden] { display: none; }
.cy-bug .has { background: #ffffff1f; box-shadow: inset 0 -2px #ffd45c; }
.cy-bug .cy-time { flex-direction: column; gap: 0; line-height: 1.15; background: #ffd45c; color: #16130a; font-weight: 700; justify-content: center; }
.cy-time em { font-style: normal; font-size: 11px; }
.cy-banner { position: absolute; top: 24%; left: 0; right: 0; text-align: center; font-size: clamp(22px, 5vw, 40px); font-weight: 700; color: #fff; text-shadow: 0 3px 14px #000, 0 0 3px #000; transition: opacity .25s; }
.cy-banner small { display: block; font-size: 14px; color: #dbe6ff; }
.cy-banner.off { opacity: 0; }
.cy-hint { position: absolute; bottom: calc(var(--sb) + 8px); left: 25%; right: 25%; text-align: center; font-size: 12px; color: #e8eefc; text-shadow: 0 1px 4px #000, 0 0 3px #000; }
.cy-book { position: absolute; left: calc(var(--sl) + 8px); right: calc(var(--sr) + 8px); bottom: calc(var(--sb) + 18px); max-height: calc(100% - var(--st) - 70px); overflow-y: auto; pointer-events: auto; background: rgba(9,16,30,.86); border: 1px solid #a0c8ff38; border-radius: 16px; padding: 8px; display: grid; gap: 6px; max-width: 900px; margin: 0 auto; touch-action: pan-y; }
.cy-bookhead { display: flex; justify-content: space-between; align-items: center; gap: 8px; flex-wrap: wrap; font-size: 14px; padding: 0 4px; }
.cy-bookhead span { display: flex; gap: 6px; flex-wrap: wrap; }
.cy-bookhead button { min-height: 36px; padding: 4px 12px; font-size: 13px; }
.cy-tabs button { min-height: 34px; padding: 3px 10px; font-size: 13px; }
.cy-plays { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 6px; }
.cy-screen > .cy-card, .cy-book { pointer-events: auto; }
.cy-play { padding: 4px; display: grid; gap: 1px; align-content: start; text-align: center; background: #14305a; min-width: 0; }
.cy-play.def { background: #4a1f2a; }
.cy-play svg { width: 100%; height: auto; max-height: 84px; }
.cy-play b { font-size: 12px; line-height: 1.15; }
.cy-play small { font-size: 10px; color: #a9bbd8; line-height: 1.15; }
.cy-tag { position: absolute; left: 0; top: 0; width: 26px; height: 26px; margin: -13px 0 0 -13px; border-radius: 50%; background: #10203ccc; border: 2px solid #ffd45c; color: #fff; font: 700 13px/22px B612, sans-serif; text-align: center; will-change: transform; }
#stage.cy-pass .tzone.left { width: 30%; height: 42%; }
.cy-tag.hot { background: #ffd45c; color: #16130a; }
.cy-tag.open { border-color: #5be38a; box-shadow: 0 0 0 3px #5be38a55; }
.cy-tag.tight { border-color: #ff6a5a; opacity: .8; }
.cy-play { position: relative; }
.cy-play.tip { box-shadow: inset 0 0 0 2px #ffd45c; }
.cy-play em { position: absolute; top: 3px; left: 3px; font: 700 9px/1.2 B612, sans-serif; font-style: normal; background: #ffd45c; color: #16130a; border-radius: 6px; padding: 1px 5px; }
.cy-star { color: #ffd45c !important; font-weight: 700; }
.cy-tagline { color: #ffd45c; font-size: 11px; letter-spacing: .12em; text-transform: uppercase; }
.cy-card h2.cy-head { color: #fff; font-size: 19px; line-height: 1.2; border-left: 3px solid #ffd45c; padding-left: 10px; }
.cy-talk { display: grid; gap: 6px; }
.cy-talk p { display: grid; grid-template-columns: auto 1fr; column-gap: 6px; align-items: baseline; }
.cy-talk b { color: #fff; font-size: 12px; }
.cy-talk small { color: #8b9ab5; font-size: 11px; }
.cy-talk span { grid-column: 1 / -1; color: #dbe6ff; }
.cy-plan { flex: 1 1 300px; }
.cy-plan button { padding: 4px 6px; font-size: 13px; }
.cy-trust { display: inline-block; width: 70px; height: 6px; border-radius: 3px; background: #ffffff22; vertical-align: 1px; overflow: hidden; }
.cy-trust i { display: block; height: 100%; width: calc(var(--v) * 100%); background: linear-gradient(90deg, #ff6a45, #ffd45c 50%, #4bd07a); }
.cy-news li::before { content: '“'; color: #ffd45c; } .cy-news li::after { content: '”'; color: #ffd45c; }
.cy-big button:disabled { opacity: .45; }
.cy-lines { list-style: none; margin: 0; padding: 0; display: grid; gap: 2px; font-size: 12px; color: #c4d2ea; }
.cy-meter { position: absolute; left: 50%; bottom: calc(var(--sb) + 14px); transform: translateX(-50%); width: min(360px, 56%); display: grid; gap: 5px; text-align: center; font-size: 13px; text-shadow: 0 1px 4px #000; }
.cy-meter > div { height: 16px; border-radius: 9px; background: #0a1020cc; border: 1px solid #ffffff55; position: relative; overflow: hidden; }
.cy-meter i { position: absolute; top: 0; bottom: 0; width: 6px; margin-left: -3px; background: #ffd45c; left: 50%; }
.cy-meter .power i { left: 0; width: 0; margin: 0; background: linear-gradient(90deg, #4bd07a, #ffd45c, #ff6a45); }
.cy-meter .zone { position: absolute; top: 0; bottom: 0; left: 42%; right: 42%; background: #4bd07a66; }
@media (max-height: 460px) { .cy-card { gap: 6px; padding: 10px 14px; } .cy-card h2 { font-size: 18px; } .cy-card button { min-height: 36px; padding-block: 3px; } .cy-actions { bottom: -10px; margin: 0 -14px -10px; padding: 6px 14px 8px; } .cy-play small { display: none; } .cy-play svg { max-height: 62px; } .cy-table { font-size: 11px; } .cy-table td, .cy-table th { padding: 1px 6px; } .cy-book { bottom: calc(var(--sb) + 6px); } }
@media (max-width: 620px) { .cy-plays { grid-template-columns: repeat(3, 1fr); } }
`
