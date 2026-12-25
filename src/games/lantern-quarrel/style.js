export const CSS = `
.lq-screen { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; padding: calc(var(--st) + 8px) calc(var(--sr) + 10px) calc(var(--sb) + 20px) calc(var(--sl) + 10px); }
.lq-card { pointer-events: auto; background: rgba(16,11,30,.88); border: 1px solid rgba(255,214,150,.28); border-radius: 18px; width: min(720px, 100%); max-height: 100%; overflow: hidden; padding: 14px 18px; display: flex; flex-direction: column; gap: 10px; box-shadow: 0 20px 60px rgba(0,0,0,.55); }
.lq-body { display: grid; grid-template-columns: minmax(0, 1fr); gap: 10px; min-height: 0; padding: 2px; overflow-y: auto; overscroll-behavior: contain; touch-action: pan-y; }
.lq-card h2 { font-size: 24px; color: #ffd596; letter-spacing: .01em; }
.lq-card p { font-size: 13px; line-height: 1.35; color: #cfc4e0; }
.lq-row { display: flex; gap: 12px; flex-wrap: wrap; align-items: end; }
.lq-field[hidden] { display: none; }
.lq-field { display: grid; gap: 3px; flex: 1 1 140px; } .lq-field > span { font-size: 12px; color: #b9aed0; }
.lq-arenas { display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); gap: 6px; }
@media (max-width: 560px) { .lq-arenas { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
.lq-arenas button { padding: 4px; min-height: 0; display: grid; gap: 3px; font-size: 12px; }
.lq-arenas canvas { width: 100%; height: auto; border-radius: 6px; display: block; }
.lq-arenas button[aria-pressed=true] { border-color: #ffc873; box-shadow: 0 0 0 2px #ffc873; }
.lq-actions { display: flex; gap: 10px; justify-content: flex-end; flex-wrap: wrap; flex: none; }
.lq-actions .primary { flex: 1; }
.lq-score { display: flex; gap: 6px; justify-content: center; position: absolute; top: calc(var(--st) + 6px); left: 0; right: 0; font-variant-numeric: tabular-nums; }
.lq-chip { background: rgba(14,10,28,.66); border-radius: 99px; padding: 2px 10px; font-size: 13px; font-weight: 700; display: flex; gap: 6px; align-items: center; }
.lq-chip i { width: 8px; height: 8px; border-radius: 50%; }
.lq-banner { position: absolute; top: 36%; left: 0; right: 0; text-align: center; font-size: clamp(22px, 5vw, 40px); font-weight: 700; color: #ffe6bd; text-shadow: 0 3px 14px #000, 0 0 2px #000; transition: opacity .25s; }
.lq-banner small { display: block; font-size: 14px; color: #e6dcf5; }
.lq-banner.off { opacity: 0; }
.lq-table { width: 100%; border-collapse: collapse; font-size: 14px; } .lq-table td, .lq-table th { padding: 4px 8px; text-align: left; border-bottom: 1px solid rgba(255,255,255,.1); }
.lq-story { display: grid; grid-template-columns: minmax(0, 1fr); gap: 5px; } .lq-story[hidden], .lq-arenas[hidden], .lq-row[hidden] { display: none; }
.lq-chapter { display: grid; grid-template-columns: minmax(0, .8fr) repeat(3, minmax(0, 1fr)); gap: 6px; align-items: center; } .lq-chapter > span { font-size: 12px; color: #b9aed0; }
.lq-chapter button { padding: 4px 6px; min-height: 40px; display: grid; gap: 0; line-height: 1.2; } .lq-chapter b { font-size: 12px; } .lq-chapter small { color: #ffc873; font-size: 11px; }
.lq-chapter button[aria-pressed=true] { border-color: #ffc873; box-shadow: 0 0 0 2px #ffc873; }
.lq-stars { font-size: 34px; color: #ffc873; letter-spacing: 6px; } .lq-marks { list-style: none; padding: 0; margin: 0; font-size: 13px; color: #a89fc0; display: grid; gap: 3px; } .lq-marks .got { color: #ffe3ad; }
.lq-boss { position: absolute; top: calc(var(--st) + 32px); left: 50%; translate: -50%; width: min(320px, 46vw); text-align: center; font-size: 12px; font-weight: 700; color: #ffd0d8; text-shadow: 0 1px 3px #000; }
.lq-boss i { display: block; height: 7px; border-radius: 4px; background: rgba(14,10,28,.7); overflow: hidden; margin-top: 2px; } .lq-boss b { display: block; height: 100%; background: linear-gradient(90deg, #ff5a6e, #ffb648); transform-origin: left; }
.lq-boss[hidden] { display: none; }
.lq-scene { position: absolute; inset: 0; display: flex; align-items: flex-end; justify-content: center; padding: calc(var(--st) + 8px) calc(var(--sr) + 10px) calc(var(--sb) + 14px) calc(var(--sl) + 10px); background: linear-gradient(rgba(6,4,14,0) 30%, rgba(6,4,14,.6)); }
.lq-scene .lq-card { width: min(680px, 100%); }
.lq-talk { display: grid; grid-template-columns: 64px minmax(0, 1fr); gap: 12px; align-items: center; min-height: 72px; }
.lq-talk canvas { width: 64px; height: 64px; border-radius: 50%; background: rgba(255,255,255,.06); }
.lq-talk b { display: block; font-size: 14px; margin-bottom: 2px; } .lq-talk b[hidden] { display: none; }
.lq-talk p { font-size: 15px; line-height: 1.4; color: #efe8fa; } .lq-talk p.lq-told { font-style: italic; color: #cfc4e0; }
.lq-talk.in > div { animation: lq-in .25s ease-out; }
@keyframes lq-in { from { opacity: 0; transform: translateY(4px); } }
@media (prefers-reduced-motion: reduce) { .lq-talk.in > div { animation: none; } }
.lq-scene .lq-actions { align-items: center; } .lq-scene .lq-actions small { margin-right: auto; font-size: 12px; color: #a89fc0; } .lq-scene .lq-actions .primary { flex: 0 1 180px; }
@media (max-height: 430px) and (max-width: 940px) { .lq-screen { padding-right: calc(var(--sr) + 66px); } }
@media (max-height: 430px) { .lq-story { gap: 3px; } .lq-chapter button { min-height: 36px; padding-block: 1px; } .lq-talk p { font-size: 14px; } .lq-body > .lq-row:first-of-type .lq-field > span { display: none; } .lq-card, .lq-body { gap: 6px; } .lq-card { padding: 8px 14px 10px; } .lq-card h2 { font-size: 18px; } .lq-card h2.lq-name { display: none; } .lq-card .lq-intro { display: none; } .lq-card .seg button, .lq-card button { min-height: 36px; padding-block: 4px; } .lq-arenas canvas { max-height: 40px; object-fit: cover; } }
`
