export const CSS = `
.na-root{position:absolute;inset:0;font-family:inherit;color:#eef4ff;pointer-events:none}
.na-hud{position:absolute;inset:0;text-shadow:0 2px 6px #000,0 0 2px #000;font-weight:700;font-variant-numeric:tabular-nums}
.na-tl{position:absolute;left:calc(14px + var(--sl,0px));top:calc(10px + var(--st,0px))}
.na-tr{position:absolute;right:calc(64px + var(--sr,0px));top:calc(10px + var(--st,0px));text-align:right}
.na-tr canvas{position:static;display:inline-block;width:clamp(90px,16vw,200px);height:auto;margin-top:4px}
.na-br{position:absolute;right:calc(16px + var(--sr,0px));bottom:calc(12px + var(--sb,0px));text-align:right;width:clamp(130px,20vw,230px)}
.na-touch .na-br{right:auto;left:50%;transform:translateX(-50%);text-align:center}
.na-big{font-size:clamp(20px,3.6vw,38px);color:#fff}
.na-mid{font-size:clamp(17px,2.6vw,28px)}
.na-speed span{font-size:clamp(34px,6vw,66px);font-style:italic}.na-speed small{font-size:13px;opacity:.7;margin-left:4px}
.na-bar{height:9px;background:rgba(10,14,35,.7);border:1px solid rgba(120,220,255,.5);border-radius:6px;overflow:hidden}
.na-bar i{display:block;height:100%;background:linear-gradient(90deg,#00e5ff,#ff2a6d);transform-origin:left}
.na-integ{width:180px;margin-top:6px}.na-integ i{background:linear-gradient(90deg,#ff3b3b,#8cff3a)}
.na-drift{position:absolute;left:0;right:0;top:20%;text-align:center;font-size:clamp(16px,3vw,32px);color:#ffd319;font-style:italic}
.na-item{position:absolute;left:50%;top:max(8px,env(safe-area-inset-top));transform:translateX(-50%);display:none;padding:4px 14px;border:2px solid #ffb319;border-radius:10px;background:rgba(10,12,24,.65);color:#ffd36b;text-align:center;white-space:nowrap;font-size:clamp(12px,2vw,18px)}
.na-item.on{display:block}
.na-item small{display:block;color:#cfe;opacity:.85;font-size:.75em}
.na-msg{position:absolute;left:5%;right:5%;top:29%;text-align:center;font-size:clamp(26px,6vw,64px);font-style:italic;color:#fff;text-shadow:0 0 18px #ff2a6d,0 3px 8px #000}
.na-screen{position:absolute;inset:0;display:flex;flex-direction:column;gap:10px;box-sizing:border-box;overflow-y:auto;pointer-events:auto;-webkit-overflow-scrolling:touch;touch-action:pan-y;
  padding:calc(14px + var(--st,0px)) calc(20px + var(--sr,0px)) calc(14px + var(--sb,0px)) calc(20px + var(--sl,0px));
  background:linear-gradient(90deg,rgba(6,8,24,.93),rgba(6,8,24,.65) 40%,rgba(6,8,24,0) 70%)}
.na-screen>*{max-width:520px;flex-shrink:0}
.na-screen h1{margin:0;font-size:clamp(26px,5vw,48px);font-style:italic;letter-spacing:2px;text-shadow:0 0 16px #00e5ff,3px 3px 0 #ff2a6d}
.na-screen h2{margin:6px 0 0;font-size:18px;color:var(--c,#7fe9ff)}
.na-screen p{margin:0;opacity:.82;font-size:14px;line-height:1.4}
.na-row{display:flex;gap:8px;flex-wrap:wrap;align-items:center}
.na-screen button{font:inherit;font-weight:700;color:#eef4ff;background:rgba(30,40,90,.85);border:2px solid rgba(120,220,255,.35);border-radius:10px;padding:10px 16px;min-height:44px;cursor:pointer;text-align:left}
.na-screen button small{display:block;font-weight:400;opacity:.75;font-size:12px}
.na-screen button:hover,.na-screen button:focus{border-color:#00e5ff;background:rgba(0,150,200,.45);outline:none;box-shadow:0 0 14px rgba(0,229,255,.5)}
.na-screen button.on{border-color:#ffd319}
.na-screen button:disabled{opacity:.4;cursor:default;box-shadow:none}
.na-screen button.go{background:linear-gradient(90deg,#c0185a,#6a22c8);border-color:#ff8ab5}
.na-screen button.swatch{width:44px;padding:0}
.na-cash{color:#ffd319;font-weight:700}
.na-scene{display:flex;gap:14px;align-items:flex-start;background:rgba(10,14,32,.75);border-radius:12px;padding:12px}
.na-scene svg{flex:none}
.na-screen .na-scene h2{margin:0 0 4px}
.na-screen .na-say{margin:0;font-size:clamp(14px,2.4vw,19px);line-height:1.4}
.na-table{border-collapse:collapse;background:rgba(10,14,32,.75);font-size:14px;width:100%}
.na-table td{padding:2px 10px}
.na-table td:last-child{text-align:right}
.na-table tr.me{color:#ffd319;font-weight:700}
.na-radio{position:absolute;left:calc(10px + var(--sl,0px));top:34%;max-width:min(300px,40%);padding:5px 10px;border-left:3px solid var(--c,#0ff);background:rgba(8,10,22,.66);font-size:13px;display:none}
.na-radio.on{display:block}
.na-radio b{display:block;color:var(--c,#0ff);font-size:11px}
.na-lamps{position:absolute;left:50%;top:24%;transform:translateX(-50%);display:none;gap:10px;padding:8px 12px;background:rgba(8,10,22,.8);border-radius:10px}
.na-lamps.on{display:flex}
.na-lamps i{width:18px;height:18px;border-radius:50%;background:#2a2f45}
.na-lamps i.red{background:#ff3048;box-shadow:0 0 12px #ff3048}
.na-lamps i.green{background:#3dff8a;box-shadow:0 0 12px #3dff8a}
.na-grid{display:grid;gap:10px;grid-template-columns:1fr}
@media (max-height:520px){
  .na-screen{gap:6px;padding-bottom:calc(6px + var(--sb,0px))}
  .na-screen>*{max-width:min(600px,100% - 56px)}
  .na-screen p{font-size:13px;line-height:1.3}
  .na-screen h2{margin:0;font-size:16px}
  .na-screen h1{font-size:24px}
  .na-screen button{padding:5px 12px;min-height:40px}
  .na-grid{grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:6px}
  .na-grid>:last-child:nth-child(odd){grid-column:1/-1}
}
.na-order{font-size:12px!important;font-variant-numeric:tabular-nums}.na-order span{display:inline-block;margin-right:10px;white-space:nowrap}.na-order .me{color:#ffd319;font-weight:700}
.na-screen h2 small{font-size:12px;font-weight:400;opacity:.7;color:#eef4ff}
.na-rival{display:flex;gap:10px;align-items:center;background:rgba(10,14,32,.75);border-radius:10px;padding:6px 10px;font-size:14px;border-left:3px solid transparent}
.na-rival.grudge{border-left-color:#ffd319}
.na-rival i{flex:none;width:14px;height:28px;border-radius:4px}
.na-rival div{flex:1;min-width:0}
.na-rival small{display:block;opacity:.75;font-size:12px;font-weight:400}
.na-rival span{flex:none;font-variant-numeric:tabular-nums;font-weight:700;color:#7fe9ff}
.na-stat{display:grid;grid-template-columns:90px 1fr;gap:3px 10px;font-size:13px;align-items:center}
`;
