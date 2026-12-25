export const CSS = `
.hn-root{position:absolute;inset:0;color:#f5f7ff;pointer-events:none;font-variant-numeric:tabular-nums;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}
.hn-root [hidden]{display:none!important}
.hn-hud{position:absolute;inset:0;font-weight:800;text-shadow:0 1px 3px #000}
.hn-bug{position:absolute;left:calc(10px + var(--sl,0px));top:calc(8px + var(--st,0px));display:flex;align-items:stretch;background:rgba(9,11,22,.86);border:1px solid rgba(255,255,255,.18);border-radius:10px;overflow:hidden}
.hn-team{display:grid;grid-template-columns:auto auto;column-gap:10px;align-items:center;padding:3px 10px 3px 12px;border-bottom:4px solid var(--c)}
.hn-team b{font-size:14px}.hn-team strong{font-size:clamp(20px,5.6vh,30px);min-width:1.6em;text-align:right;line-height:1.1}
.hn-team small{grid-column:1/3;font-size:9px;opacity:.7;text-transform:uppercase}
.hn-clock{display:grid;grid-template-columns:auto auto;column-gap:8px;align-content:center;align-items:baseline;padding:2px 12px;border-inline:1px solid rgba(255,255,255,.14)}
.hn-clock em{font-style:normal;font-size:11px;color:#ffd23f;grid-column:1/3;text-align:center}
.hn-clock b{font-size:clamp(16px,4.4vh,22px);min-width:2.6em;text-align:right}.hn-clock i{font-style:normal;font-size:14px;color:#9fe6a0;min-width:1.4em}
.hn-clock i.low{color:#ff6a5a}
.hn-tick{position:absolute;left:50%;transform:translateX(-50%);bottom:calc(8px + var(--sb,0px));max-width:44%;padding:4px 12px;background:rgba(9,11,22,.8);border-radius:8px;font-size:14px;text-align:center;opacity:0;transition:opacity .2s}
.hn-tick.on{opacity:1}
.hn-call{position:absolute;left:0;right:0;top:21%;text-align:center;font-size:clamp(30px,11vh,76px);font-style:italic;font-weight:900;opacity:0;text-shadow:0 0 24px var(--c),3px 4px 0 #0a0c1a;transition:opacity .25s}
.hn-call.on{opacity:1;animation:hn-slam .3s cubic-bezier(.2,1.5,.4,1)}
.hn-call small{display:block;font-size:.32em;text-shadow:0 2px 5px #000}
.hn-hint{position:absolute;left:calc(12px + var(--sl,0px));top:calc(66px + var(--st,0px));font-size:12px;opacity:.85;max-width:56%}
.hn-hint{padding:3px 8px;background:rgba(9,11,22,.72);border-radius:7px}
.hn-hint:empty{display:none}
.hn-tag{position:absolute;left:0;top:0;text-align:center;font-size:11px;white-space:nowrap}
.hn-tag span{display:block;width:44px;height:4px;margin:2px auto 0;background:rgba(0,0,0,.6);border-radius:2px;overflow:hidden}
.hn-tag span i{display:block;height:100%;background:#5ee07a;transform-origin:left}
.hn-tag span i.low{background:#ff7a3a}
.hn-meter{position:absolute;left:0;top:0;width:12px;height:clamp(70px,22vh,120px);background:rgba(8,10,20,.82);border:2px solid #fff;border-radius:7px;overflow:hidden}
.hn-meter i{position:absolute;inset:0;background:#fff;transform-origin:bottom;opacity:.92}
.hn-meter i.green{background:#3dff72}
.hn-meter u{position:absolute;left:0;right:0;background:rgba(61,255,114,.75);z-index:1;mix-blend-mode:multiply}
.hn-verdict{position:absolute;left:0;top:0;font-size:16px;line-height:1.15;font-style:italic;white-space:pre;text-shadow:0 1px 3px #000}
.hn-tag em{display:inline-block;margin-left:5px;padding:0 4px;border-radius:3px;background:linear-gradient(#ffd23f,#ff5a1f);color:#2a0d00;font-style:normal;font-weight:800;font-size:9px;vertical-align:1px}
.hn-tag em[hidden]{display:none}
.hn-verdict.green{color:#3dff72}.hn-verdict.early,.hn-verdict.late{color:#ffb14a}
.hn-screen{position:absolute;inset:0;display:flex;flex-direction:column;gap:9px;box-sizing:border-box;overflow-y:auto;pointer-events:auto;touch-action:pan-y;-webkit-overflow-scrolling:touch;
  padding:calc(12px + var(--st,0px)) calc(70px + var(--sr,0px)) calc(24px + var(--sb,0px)) calc(18px + var(--sl,0px));background:rgba(8,10,22,.9)}
.hn-screen.side{background:linear-gradient(90deg,rgba(8,10,22,.96),rgba(8,10,22,.82) 42%,rgba(8,10,22,0) 66%)}
.hn-screen.side>*{max-width:min(440px,56%)}
.hn-screen>*{flex-shrink:0}
.hn-screen h1{margin:0;font-size:clamp(26px,9vh,58px);font-style:italic;font-weight:900;line-height:1;text-shadow:0 0 20px #ff7a1f,3px 4px 0 #3a1a06}
.hn-screen h2{margin:0;font-size:clamp(18px,5vh,28px);font-style:italic;color:#ffd23f}
.hn-screen h3{margin:6px 0 0;font-size:14px;color:#9fb4ff}
.hn-screen p{margin:0;font-size:14px;line-height:1.4;opacity:.92}
.hn-screen button{font:inherit;font-weight:700;color:#f5f7ff;background:rgba(36,44,84,.92);border:2px solid rgba(140,165,255,.35);border-radius:10px;padding:8px 14px;min-height:44px;cursor:pointer;text-align:left}
.hn-screen button small{display:block;font-weight:400;opacity:.76;font-size:12px}
.hn-screen button:hover,.hn-screen button:focus-visible{border-color:#ffd23f;outline:none;box-shadow:0 0 12px rgba(255,210,63,.4)}
.hn-screen button.go{background:linear-gradient(90deg,#e2641a,#b3261e);border-color:#ffb27a;font-size:18px}
.hn-screen button.on{border-color:#ffd23f;background:rgba(92,76,30,.95)}
.hn-screen button:disabled{opacity:.42;cursor:default}
.hn-row{display:flex;gap:8px;flex-wrap:wrap;align-items:center}
.hn-col{display:flex;flex-direction:column;gap:7px;align-items:stretch}
.hn-two{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:14px;align-items:start}
.hn-teams{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px}
.hn-screen .hn-teams button{display:grid;grid-template-columns:auto 1fr;gap:8px;align-items:center;padding:6px 8px;border-bottom:4px solid var(--c);font-size:13px}
.hn-teams canvas{width:34px;height:34px}
.hn-screen table{border-collapse:collapse;font-size:13px;width:100%;max-width:640px}
.hn-screen td,.hn-screen th{padding:2px 6px;text-align:right;border-bottom:1px solid rgba(255,255,255,.1);white-space:nowrap}
.hn-screen td:first-child,.hn-screen th:first-child{text-align:left}
.hn-screen tr.me td{color:#ffd23f;font-weight:700}
.hn-bar{display:inline-block;width:46px;height:6px;background:rgba(255,255,255,.18);border-radius:3px;overflow:hidden;vertical-align:middle}
.hn-bar i{display:block;height:100%;background:#5ee07a;transform-origin:left}
.hn-score{font-size:clamp(28px,10vh,60px);font-weight:900;font-style:italic;line-height:1.1}
.hn-replay{position:absolute;left:calc(14px + var(--sl,0px));top:calc(12px + var(--st,0px));padding:3px 12px;background:#c4201c;border-radius:6px;font-weight:900;font-style:italic;font-size:18px;letter-spacing:.06em;text-shadow:0 1px 2px #000}
.hn-replay small{display:block;font-size:10px;font-style:normal;font-weight:600;letter-spacing:0;opacity:.85}
.hn-screen.fixed{overflow:hidden}
.hn-talk{flex:1 1 0;min-height:0;overflow-y:auto;touch-action:pan-y;-webkit-overflow-scrolling:touch;display:flex;flex-direction:column;gap:8px;max-width:820px;padding-right:6px}
.hn-screen>.hn-talk{flex-shrink:1}
.hn-talk>*{flex-shrink:0}
.hn-screen p.hn-say{padding:6px 10px;border-left:3px solid #ffd23f;background:rgba(36,44,84,.55);border-radius:0 8px 8px 0}
.hn-screen p.hn-say.press{border-left-color:#9fb4ff;font-style:italic}
.hn-say b{display:block;font-size:11px;font-style:normal;color:#ffd23f;text-transform:uppercase;letter-spacing:.04em}
.hn-say.press b{color:#9fb4ff}
.hn-card{display:flex;flex-direction:column;gap:4px;padding:8px 10px;background:rgba(36,44,84,.45);border:1px solid rgba(140,165,255,.22);border-radius:10px}
.hn-card h3{margin:0}
.hn-screen p.hn-goal{padding-left:20px;position:relative}
.hn-goal::before{content:'';position:absolute;left:2px;top:.3em;width:10px;height:10px;border:2px solid #9fb4ff;border-radius:3px;box-sizing:border-box}
.hn-goal.done{color:#7df0a0}.hn-goal.done::before{background:#3dff72;border-color:#3dff72}
@keyframes hn-slam{from{transform:scale(2);opacity:0}}
@media (max-height:430px){.hn-screen{gap:6px;padding-top:calc(8px + var(--st,0px));padding-bottom:calc(6px + var(--sb,0px))}.hn-screen p{font-size:13px;line-height:1.3}.hn-screen button{min-height:38px;padding-block:4px}.hn-col{gap:5px}.hn-teams~.hn-col{flex-flow:row wrap;gap:5px 16px;align-items:center}.hn-screen .hn-teams button{padding:3px 8px;font-size:12px}}
@media (max-width:700px) and (min-height:431px){.hn-teams{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media (max-width:700px){.hn-screen.side>*{max-width:70%}}
`
