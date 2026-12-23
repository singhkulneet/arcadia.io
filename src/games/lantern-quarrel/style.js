export const CSS = `
.lq-screen { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; padding: calc(var(--st) + 8px) calc(var(--sr) + 10px) calc(var(--sb) + 20px) calc(var(--sl) + 10px); }
.lq-card { pointer-events: auto; background: rgba(16,11,30,.88); border: 1px solid rgba(255,214,150,.28); border-radius: 18px; width: min(720px, 100%); max-height: 100%; overflow-y: auto; padding: 14px 18px 18px; display: grid; gap: 10px; box-shadow: 0 20px 60px rgba(0,0,0,.55); overscroll-behavior: contain; touch-action: pan-y; }
.lq-card h2 { font-size: 24px; color: #ffd596; letter-spacing: .01em; }
.lq-card p { font-size: 13px; line-height: 1.35; color: #cfc4e0; }
.lq-row { display: flex; gap: 12px; flex-wrap: wrap; align-items: end; }
.lq-field[hidden] { display: none; }
.lq-field { display: grid; gap: 3px; flex: 1 1 140px; } .lq-field > span { font-size: 12px; color: #b9aed0; }
.lq-arenas { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; }
.lq-arenas button { padding: 4px; min-height: 0; display: grid; gap: 3px; font-size: 12px; }
.lq-arenas canvas { width: 100%; height: auto; border-radius: 6px; display: block; }
.lq-arenas button[aria-pressed=true] { border-color: #ffc873; box-shadow: 0 0 0 2px #ffc873; }
.lq-actions { display: flex; gap: 10px; justify-content: flex-end; flex-wrap: wrap; position: sticky; bottom: -18px; background: rgb(16,11,30); margin: 0 -18px -18px; padding: 10px 18px 14px; }
.lq-actions .primary { flex: 1; }
.lq-score { display: flex; gap: 6px; justify-content: center; position: absolute; top: calc(var(--st) + 6px); left: 0; right: 0; font-variant-numeric: tabular-nums; }
.lq-chip { background: rgba(14,10,28,.66); border-radius: 99px; padding: 2px 10px; font-size: 13px; font-weight: 700; display: flex; gap: 6px; align-items: center; }
.lq-chip i { width: 8px; height: 8px; border-radius: 50%; }
.lq-banner { position: absolute; top: 36%; left: 0; right: 0; text-align: center; font-size: clamp(22px, 5vw, 40px); font-weight: 700; color: #ffe6bd; text-shadow: 0 3px 14px #000, 0 0 2px #000; transition: opacity .25s; }
.lq-banner small { display: block; font-size: 14px; color: #e6dcf5; }
.lq-banner.off { opacity: 0; }
.lq-table { width: 100%; border-collapse: collapse; font-size: 14px; } .lq-table td, .lq-table th { padding: 4px 8px; text-align: left; border-bottom: 1px solid rgba(255,255,255,.1); }
@media (max-height: 430px) { .lq-card { gap: 6px; padding: 10px 14px 14px; } .lq-card h2 { font-size: 18px; } .lq-card .lq-intro { display: none; } .lq-card .seg button, .lq-card button { min-height: 36px; padding-block: 4px; } .lq-arenas canvas { max-height: 52px; object-fit: cover; } .lq-actions { bottom: -14px; margin: 0 -14px -14px; padding: 8px 14px 10px; } }
`
