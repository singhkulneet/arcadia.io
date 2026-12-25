export const CSS = `
.lf-root{position:absolute;inset:0;color:#f6f4ea;pointer-events:none;font-variant-numeric:tabular-nums;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}
.lf-root [hidden]{display:none!important}
.lf-hud{position:absolute;inset:0;font-weight:800;text-shadow:0 1px 3px #000}
.lf-bug{position:absolute;left:calc(10px + var(--sl,0px));top:calc(8px + var(--st,0px));display:flex;align-items:stretch;background:rgba(9,11,22,.86);border:1px solid rgba(255,255,255,.18);border-radius:10px;overflow:hidden}
.lf-team{display:flex;gap:9px;align-items:center;padding:3px 11px;border-bottom:4px solid var(--c)}
.lf-team b{font-size:14px}.lf-team strong{font-size:clamp(20px,5.6vh,30px);min-width:1em;text-align:center;line-height:1.1}
.lf-clock{display:grid;align-content:center;justify-items:center;padding:2px 12px;border-inline:1px solid rgba(255,255,255,.14)}
.lf-clock em{font-style:normal;font-size:10px;color:#ffc94d;text-transform:uppercase}
.lf-clock b{font-size:clamp(15px,4.2vh,21px);min-width:2.6em;text-align:center}.lf-clock b.low{color:#ff7a5a}
.lf-tick{position:absolute;left:50%;transform:translateX(-50%);bottom:calc(8px + var(--sb,0px));max-width:44%;padding:4px 12px;background:rgba(9,11,22,.8);border-radius:8px;font-size:14px;text-align:center;opacity:0;transition:opacity .2s}
.lf-tick.on{opacity:1}
.lf-call{position:absolute;left:0;right:0;top:20%;text-align:center;font-size:clamp(30px,11vh,78px);font-style:italic;font-weight:900;opacity:0;text-shadow:0 0 24px var(--c),3px 4px 0 #0a0c1a;transition:opacity .25s}
.lf-call.on{opacity:1;animation:lf-pop .3s cubic-bezier(.2,1.5,.4,1)}
.lf-call small{display:block;font-size:.3em;text-shadow:0 2px 5px #000}
@keyframes lf-pop{from{transform:scale(1.5)}to{transform:scale(1)}}
.lf-hint{position:absolute;left:calc(12px + var(--sl,0px));top:calc(64px + var(--st,0px));font-size:12px;opacity:.9;max-width:56%;padding:3px 8px;background:rgba(9,11,22,.72);border-radius:7px}
.lf-hint:empty{display:none}
.lf-replay{position:absolute;right:calc(64px + var(--sr,0px));top:calc(12px + var(--st,0px));display:flex;gap:8px;align-items:center;padding:5px 10px;background:rgba(9,11,22,.8);border-radius:8px;font-size:12px}
.lf-replay b{color:#ff5a4d;text-transform:uppercase;letter-spacing:.08em;animation:lf-blink 1s steps(2) infinite}
@keyframes lf-blink{50%{opacity:.35}}
.lf-tag{position:absolute;left:0;top:0;text-align:center;font-size:11px;white-space:nowrap;will-change:transform}
.lf-tag span{display:block;width:44px;height:4px;margin:2px auto 0;background:rgba(0,0,0,.6);border-radius:2px;overflow:hidden}
.lf-tag span i{display:block;height:100%;background:#5ee07a;transform-origin:left}
.lf-tag span i.low{background:#ff7a3a}
.lf-meter{position:absolute;left:0;top:0;width:64px;height:9px;background:rgba(8,10,20,.82);border:2px solid #fff;border-radius:6px;overflow:hidden;will-change:transform}
.lf-meter i{position:absolute;inset:0;background:linear-gradient(90deg,#ffe38a,#ff9a2e 70%,#ff4a2e);transform-origin:left}
.lf-screen{position:absolute;inset:0;display:flex;flex-direction:column;gap:9px;box-sizing:border-box;overflow-y:auto;pointer-events:auto;touch-action:pan-y;-webkit-overflow-scrolling:touch;
  padding:calc(12px + var(--st,0px)) calc(70px + var(--sr,0px)) calc(26px + var(--sb,0px)) calc(18px + var(--sl,0px));background:rgba(8,10,22,.9)}
.lf-screen.side{background:linear-gradient(90deg,rgba(8,10,22,.96),rgba(8,10,22,.84) 44%,rgba(8,10,22,0) 68%)}
.lf-screen.side>*{max-width:min(460px,58%)}
.lf-screen>*{flex-shrink:0}
.lf-screen h1{margin:0;font-size:clamp(26px,9vh,58px);font-style:italic;font-weight:900;line-height:1;color:#ffe9b8;text-shadow:0 0 22px #f2a81d,3px 4px 0 #3a2606}
.lf-screen h2{margin:0;font-size:clamp(18px,5vh,28px);font-style:italic;color:#ffc94d}
.lf-screen h3{margin:6px 0 0;font-size:14px;color:#a9bcff}
.lf-screen p{margin:0;font-size:14px;line-height:1.4;opacity:.92}
.lf-screen button{font:inherit;font-weight:700;color:#f6f4ea;background:rgba(40,44,78,.92);border:2px solid rgba(255,201,77,.3);border-radius:10px;padding:8px 14px;min-height:44px;cursor:pointer;text-align:left}
.lf-screen button:focus-visible,.lf-screen button:hover{border-color:#ffc94d;background:rgba(66,62,96,.96);outline:none}
.lf-screen button.go{background:#f2a81d;color:#1a1305;border-color:#ffe9b8}
.lf-screen button.go:focus-visible,.lf-screen button.go:hover{background:#ffc145}
.lf-screen button:disabled{opacity:.4}
.lf-screen button small{display:block;font-weight:500;font-size:12px;opacity:.8}
.lf-col{display:flex;flex-direction:column;gap:7px}
.lf-row{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
.lf-row.tight button{min-width:44px;text-align:center;padding:8px 10px}
.lf-row.len button{min-width:52px;padding:8px 6px;font-size:13px}
.lf-squad{display:grid;grid-template-columns:minmax(120px,1.4fr) repeat(4,minmax(0,1fr));gap:6px 8px;align-items:center;max-width:760px}
.lf-squad p b{display:block;font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.lf-squad p small{font-size:11px;opacity:.75}
.lf-squad button{min-height:42px;padding:3px 8px;font-size:13px}
.lf-squad .lf-bar{display:block;width:100%;margin:3px 0 0}
.lf-pick{display:flex;align-items:center;gap:10px}
.lf-pick canvas{width:64px;height:64px;flex:none}
.lf-pick div{min-width:0}.lf-pick b{display:block;font-size:17px}.lf-pick small{display:block;font-size:12px;opacity:.8}
.lf-bar{display:inline-block;width:70px;height:7px;background:rgba(255,255,255,.14);border-radius:4px;overflow:hidden;vertical-align:middle;margin-left:6px}
.lf-bar i{display:block;height:100%;background:#ffc94d}
.lf-ledger{font-size:13px;line-height:1.3;margin:2px 0;padding:6px 9px;background:rgba(255,201,77,.1);border-left:3px solid #ffc94d;border-radius:0 8px 8px 0}
.lf-ledger b{display:block;font-size:11px;color:#ffc94d;text-transform:uppercase;letter-spacing:.05em}
.lf-goal{font-size:13px;margin:2px 0;color:#c7f03a}
.lf-small{font-size:12px;opacity:.8}
.lf-form i{display:inline-block;width:20px;height:20px;line-height:20px;margin-right:3px;border-radius:5px;text-align:center;font-style:normal;font-size:12px;font-weight:800;background:#56607a}
.lf-form i[data-r=W]{background:#2f9c56}.lf-form i[data-r=L]{background:#b5483f}
.lf-table{border-collapse:collapse;font-size:13px;width:100%;max-width:560px}
.lf-table th,.lf-table td{padding:3px 7px;text-align:right;white-space:nowrap}
.lf-table th{font-size:11px;color:#a9bcff;font-weight:700}
.lf-table td:nth-child(2),.lf-table th:nth-child(2){text-align:left}
.lf-table tr.me td{color:#ffd76a;font-weight:800}
.lf-table tr.line td{border-top:1px dashed rgba(255,255,255,.3)}
.lf-table i{display:inline-block;width:9px;height:9px;border-radius:50%;margin-right:6px}
.lf-final{display:flex;align-items:center;gap:16px;font-size:clamp(28px,9vh,60px);font-weight:900}
.lf-final canvas{width:clamp(40px,11vh,76px);height:clamp(40px,11vh,76px);display:block;margin:auto}
.lf-final small{font-size:13px;font-weight:700;display:block;text-align:center;opacity:.85}
.lf-stats{display:grid;grid-template-columns:auto auto auto;gap:2px 16px;font-size:13px;justify-content:start}
.lf-stats span:nth-child(3n+2){text-align:center;opacity:.75}.lf-stats span:nth-child(3n){text-align:left}.lf-stats span:nth-child(3n+1){text-align:right}
.lf-note{color:#9fe6a0;font-weight:700}
.lf-keys{display:grid;grid-template-columns:auto 1fr;gap:3px 12px;font-size:13px}
.lf-keys b{color:#ffc94d}
`
