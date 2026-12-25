export const CSS = `
.ls{position:absolute;inset:0;display:flex;flex-direction:column;color:#fdf3df;font-size:clamp(13px,3.6vh,17px);padding:calc(var(--st) + 10px) calc(var(--sr) + 16px) calc(var(--sb) + 22px) calc(var(--sl) + 16px)}
.ls h2{font-size:clamp(22px,7.5vh,44px);line-height:1.05}
.ls h3{font-size:clamp(17px,5vh,26px)}
.ls p{margin:0}
.ls .soft{color:#d8c3b4}
.ls .tagline{color:#ffc65c;font-weight:700}
.ls button{pointer-events:auto;background:#3b2440;border:2px solid #7d5578;color:#fdf3df;border-radius:14px;touch-action:none}
.ls button.go{background:#ffc65c;border-color:#ffe2a3;color:#3a1d00;font-weight:700;box-shadow:0 5px 0 #a4662a}
.ls button.go:active{transform:translateY(3px);box-shadow:0 2px 0 #a4662a}
.ls button[aria-pressed=true]{background:#8c4b6e;border-color:#ffc65c}
.ls .play{flex:1;min-height:0;display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.3fr) minmax(0,1fr);gap:12px}
.ls .side{display:flex;flex-direction:column;justify-content:center;gap:2vh;min-width:0;min-height:0}
.ls .side.right{align-items:stretch}
.ls .mid{position:relative;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2vh;min-width:0;min-height:0;text-align:center}
.ls .big{font-size:clamp(20px,6vh,32px);min-height:clamp(64px,38vh,190px);text-align:center;justify-content:center;align-content:center}
.ls .card{margin:auto;width:min(760px,100%);max-height:100%;overflow:auto;pointer-events:auto;touch-action:pan-y;background:rgba(38,20,42,.93);border:2px solid #7d5578;border-radius:22px;padding:clamp(12px,3.5vh,26px);display:flex;flex-direction:column;gap:clamp(8px,2.2vh,16px);text-align:center;box-shadow:0 18px 50px rgba(0,0,0,.45)}
.ls .card button{touch-action:manipulation}
.ls .card.setup{overflow:hidden;width:min(940px,100%)}
.ls .setup .scroll{flex:0 1 auto;min-height:0;overflow-y:auto;overscroll-behavior:contain;display:grid;grid-template-columns:minmax(0,1fr);gap:clamp(8px,2.2vh,16px);align-content:start;
  background:linear-gradient(#26142a 30%,rgba(38,20,42,0)) top/100% 36px no-repeat local,linear-gradient(rgba(38,20,42,0),#26142a 70%) bottom/100% 36px no-repeat local,linear-gradient(rgba(255,198,92,.45),rgba(255,198,92,0)) top/100% 10px no-repeat scroll,linear-gradient(rgba(255,198,92,0),rgba(255,198,92,.45)) bottom/100% 14px no-repeat scroll}
.ls .setup .col{display:flex;flex-direction:column;gap:clamp(8px,2vh,14px);min-width:0}
.ls .setup .names{grid-template-columns:repeat(2,minmax(0,1fr))}
.ls .setup input[type=text]{width:100%}
.ls .setup .startbar{flex:none;display:flex;flex-direction:column;gap:10px}
.ls .card button.start{min-height:48px}
@media (max-height:480px){.ls .setup .title p{display:none}.ls .setup .title h2{font-size:22px}.ls .card.setup{padding:10px 14px;gap:8px}.ls .setup .scroll{gap:6px}.ls .setup .col{gap:6px}.ls .setup .stepper button{min-height:36px}.ls .setup input[type=text]{padding:5px 8px}.ls .setup .picks button{min-height:36px;padding:4px 10px}}
@media (min-width:680px){.ls .setup .scroll{grid-template-columns:repeat(2,minmax(0,1fr));column-gap:28px}.ls .setup .title{grid-column:1/-1}}
.ls .row{justify-content:center}
.ls .names{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px}
.ls input[type=text]{max-width:none;background:#1d0f22;border-color:#7d5578;color:#fdf3df;text-align:center}
.ls label.house{display:grid;gap:4px;text-align:left}
.ls .picks{display:flex;flex-wrap:wrap;gap:6px;justify-content:center}
.ls .picks button{padding:6px 12px;font-size:.85em;min-width:40px;min-height:40px}
.ls .stepper{display:flex;gap:10px;align-items:center;justify-content:center}
.ls .stepper button{min-width:52px;font-size:22px}
.ls table{margin:0 auto;width:min(420px,100%);font-size:1em}
.ls td{padding:2px 8px}
.ls td:last-child{text-align:right;white-space:nowrap}
.ls tr.lost{color:#ff9d8a;font-weight:700}
.ls .pads{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:2.4vh;width:100%;max-width:440px}
.ls .pads button{height:clamp(60px,27vh,130px);font-size:clamp(20px,6vh,34px);border-width:3px;opacity:.55}
.ls .pads button.lit{opacity:1;filter:brightness(1.35);box-shadow:0 0 34px currentColor,inset 0 0 26px rgba(255,255,255,.7);transform:scale(1.05)}
.ls .straws{display:flex;justify-content:center;align-items:flex-end;gap:clamp(6px,1.6vw,16px);width:100%;height:clamp(130px,58vh,300px)}
.ls .straws button{flex:0 1 40px;min-width:28px;height:74%;padding:0;border-radius:8px 8px 3px 3px;border:2px solid #fff6;background:repeating-linear-gradient(135deg,#ff6f61 0 9px,#fdf3df 9px 18px)}
.ls .straws button:nth-child(3n+2){background:repeating-linear-gradient(135deg,#3fc1b0 0 9px,#fdf3df 9px 18px)}
.ls .straws button:nth-child(3n){background:repeating-linear-gradient(135deg,#8f7bff 0 9px,#fdf3df 9px 18px)}
.ls .straws button:nth-child(even){height:82%}
.ls .straws button.gone{opacity:.14;pointer-events:none}
.ls .straws button.short{height:26%;opacity:1;box-shadow:0 0 26px #ff6f61}
.ls .secret{font-size:clamp(46px,20vh,110px);font-weight:700;line-height:1;color:#ffc65c}
.ls .grid{display:grid;gap:clamp(4px,1.4vh,10px);width:100%;max-width:460px}
.ls .grid button{height:clamp(38px,12.5vh,76px);min-width:0;padding:0;font-size:clamp(17px,5.6vh,28px);font-weight:700}
.ls .grid button.done{opacity:.18}
.ls>.tagline{padding-right:52px}
@media (orientation:portrait){
.ls{font-size:16px}
.ls{padding-top:calc(var(--st) + 56px)}
.ls h2{font-size:34px}
.ls h3{font-size:22px}
.ls .play{grid-template-columns:minmax(0,1fr)!important;grid-template-rows:minmax(0,1fr) minmax(0,2.2fr) minmax(0,1fr);text-align:center}
.ls .big{min-height:96px;font-size:26px}
.ls .names{grid-template-columns:repeat(2,minmax(0,1fr))}
.ls .pads button{height:96px;font-size:30px}
.ls .grid button{height:clamp(44px,7.4vh,64px);font-size:24px}
.ls .straws{height:240px;gap:5px}
.ls .straws button{min-width:28px}
.ls .secret{font-size:96px}
}
`
