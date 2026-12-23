export const CSS = `
.ew-top{position:absolute;top:calc(var(--st) + 6px);left:calc(var(--sl) + 8px);right:calc(var(--sr) + 66px);display:flex;gap:6px;align-items:center;pointer-events:none;font-variant-numeric:tabular-nums;white-space:nowrap}
.ew-chip{background:rgba(9,14,28,.72);border:1px solid rgba(170,200,255,.18);border-radius:99px;padding:6px 11px;font-size:14px;font-weight:700}
.ew-chip.warm{color:#ff9f6b}.ew-chip.gold{color:#ffd27a}.ew-gap{flex:1}
.ew-top button{min-height:40px;border-radius:99px;padding:0 14px;font-size:14px;font-weight:700;background:rgba(9,14,28,.8);border:1px solid rgba(170,200,255,.3);color:#fff}
.ew-top button.on{background:#ff9a3d;color:#1a0e05;border-color:#ffd9a0}
.ew-top button:disabled{opacity:.45}
.ew-top .ew-next{background:linear-gradient(#ffb45c,#ef7b2d);color:#1c0d02;border:0}
.ew-tip{position:absolute;left:50%;translate:-50%;top:calc(var(--st) + 56px);width:max-content;max-width:min(560px,80%);background:rgba(8,12,26,.82);border:1px solid rgba(255,205,140,.3);border-radius:99px;padding:5px 14px;font-size:13px;text-align:center;color:#ffe8c4;pointer-events:none}
.ew-tip[hidden]{display:none}
.ew-catch{position:absolute;inset:0;touch-action:none}
.ew-panel{position:absolute;left:50%;translate:-50%;bottom:calc(var(--sb) + 6px);width:max-content;max-width:calc(100% - var(--sl) - var(--sr) - 12px);background:rgba(8,12,26,.94);border:1px solid rgba(255,205,140,.35);border-radius:14px;padding:8px;display:grid;gap:6px;box-shadow:0 8px 30px rgba(0,0,0,.5)}
.ew-panel.top{bottom:auto;top:calc(var(--st) + 52px)}
.ew-row{display:flex;gap:6px;justify-content:center;align-items:stretch}
.ew-panel button{background:#1a2442;border:1px solid #33416b;border-radius:10px;color:#fff;min-height:44px;padding:4px 10px;font-size:13px;font-weight:700;display:grid;justify-items:center;align-content:center;gap:1px}
.ew-panel button small{font-weight:500;color:#ffd27a;font-size:12px}
.ew-panel button.on{border-color:#ffd27a;background:#35305a}
.ew-panel button.poor{opacity:.45}
.ew-panel button.go{background:linear-gradient(#ffb45c,#ef7b2d);color:#1c0d02;border:0}.ew-panel button.go small{color:#3a1b00}
.ew-card{width:min(92px,14vw)}.ew-card img{width:40px;height:40px}.ew-card span{font-size:11px;white-space:nowrap}
.ew-text{font-size:12.5px;line-height:1.35;color:#c6d3f0;text-align:center;max-width:540px;margin:0 auto;padding:0 4px}
.ew-text b{color:#fff}
.ew-screen{position:absolute;inset:0;overflow:auto;padding:calc(var(--st) + 10px) calc(var(--sr) + 66px) calc(var(--sb) + 24px) calc(var(--sl) + 16px);background:linear-gradient(rgba(6,10,24,.55),rgba(6,10,24,.88));text-align:center}
.ew-screen h1{margin:2px 0;font-size:clamp(24px,7vh,40px);letter-spacing:.14em;color:#ffd9a0;text-shadow:0 0 24px rgba(255,140,50,.8)}
.ew-screen p{margin:4px auto 8px;color:#bccbec;font-size:13px;max-width:560px}
.ew-maps{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;max-width:860px;margin:8px auto}
.ew-screen button{background:rgba(26,36,66,.94);border:1px solid #3a4a78;border-radius:12px;color:#fff;padding:9px 12px;min-height:44px;font-size:14px;font-weight:700}
.ew-screen button small{display:block;font-weight:500;font-size:11.5px;color:#aebde0;margin-top:3px}
.ew-screen button b{display:block;color:#ffd27a;margin-top:4px;letter-spacing:.1em}
.ew-screen button.go{background:linear-gradient(#ffb45c,#ef7b2d);border:0;color:#1c0d02}.ew-screen button.go small{color:#4a2400}
.ew-screen button:disabled{opacity:.45}
.ew-screen .row{display:flex;gap:8px;justify-content:center;flex-wrap:wrap;margin:8px 0}
@media (max-width:700px){.ew-maps{grid-template-columns:repeat(2,minmax(0,1fr))}}
`
