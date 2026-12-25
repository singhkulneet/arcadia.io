export const CSS = `
.ca-root{position:absolute;inset:0;color:#f2f6fb;pointer-events:none;font-variant-numeric:tabular-nums;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}
.ca-root [hidden]{display:none!important}
.ca-white{position:absolute;inset:0;background:#e9eef4;opacity:0;transition:opacity .25s linear}
.ca-hud{position:absolute;inset:0;font-weight:700;text-shadow:0 1px 3px rgba(0,0,0,.85)}
.ca-tape{position:absolute;top:50%;transform:translateY(-50%);min-width:74px;padding:6px 10px;background:rgba(8,14,24,.55);border:1px solid rgba(190,220,255,.28);border-radius:10px;text-align:center;backdrop-filter:blur(4px);-webkit-backdrop-filter:blur(4px)}
.ca-tape b{display:block;font-size:clamp(20px,6.4vh,32px);line-height:1.05}
.ca-tape small{display:block;font-size:10px;letter-spacing:.12em;opacity:.8;font-weight:600}
.ca-tape i{display:block;font-style:normal;font-size:12px;opacity:.9;margin-top:2px}
.ca-spd{left:calc(12px + var(--sl,0px))}
.ca-alt{right:calc(12px + var(--sr,0px))}
.ca-spd,.ca-alt{top:calc(100px + var(--st,0px));transform:none}.ca-alt{top:calc(62px + var(--st,0px))}
.ca-tape.warn b{color:#ff7a5c}
.ca-head{position:absolute;left:50%;top:calc(6px + var(--st,0px));transform:translateX(-50%);display:flex;flex-direction:column;align-items:center;gap:2px}
.ca-head canvas{width:min(46vw,300px);height:30px;border-radius:8px;background:rgba(8,14,24,.5);border:1px solid rgba(190,220,255,.25)}
.ca-goal{max-width:min(70vw,460px);padding:3px 10px;border-radius:9px;background:rgba(8,14,24,.55);font-size:13px;font-weight:600;text-align:center}
.ca-goal:empty{display:none}
.ca-goal b{color:#ffd75a}
.ca-att{position:absolute;left:50%;bottom:calc(8px + var(--sb,0px));transform:translateX(-50%);width:76px;height:76px;border-radius:50%;overflow:hidden;border:2px solid rgba(220,235,255,.6);background:#3a7bd0}
.ca-att i{position:absolute;left:-60%;right:-60%;top:50%;height:160%;background:#7a5a33;border-top:2px solid #fff;transform-origin:50% 0}
.ca-att u{position:absolute;left:18%;right:18%;top:50%;height:2px;margin-top:-1px;background:#ffd75a;box-shadow:0 0 3px #000}
.ca-att u:after{content:"";position:absolute;left:50%;top:-3px;width:8px;height:8px;margin-left:-4px;border-radius:50%;background:#ffd75a}
.ca-ils{position:absolute;left:50%;bottom:calc(92px + var(--sb,0px));margin-left:-29px;width:58px;height:58px;border-radius:9px;background:rgba(8,14,24,.5);border:1px solid rgba(190,220,255,.35)}
.ca-ils:before{content:"";position:absolute;left:50%;top:50%;width:8px;height:8px;margin:-5px;border:1px solid rgba(255,255,255,.8);border-radius:50%}
.ca-ils i,.ca-ils u{position:absolute;background:#ff5ad1;border-radius:2px}.ca-ils i{left:50%;top:6px;bottom:6px;width:3px;margin-left:-1.5px}.ca-ils u{top:50%;left:6px;right:6px;height:3px;margin-top:-1.5px}
.ca-ils.ok i,.ca-ils.ok u{background:#9dffb0}
.ca-sys{position:absolute;left:calc(50% + 50px);bottom:calc(10px + var(--sb,0px));display:flex;flex-direction:column;gap:2px;font-size:11px;letter-spacing:.06em;text-align:left}
.ca-sys span{padding:1px 7px;border-radius:6px;background:rgba(8,14,24,.55);white-space:nowrap}
.ca-sys span.on{color:#9dffb0}.ca-sys span.move{color:#ffd75a}
.ca-thr{position:absolute;right:calc(50% + 50px);bottom:calc(10px + var(--sb,0px));width:14px;height:70px;border-radius:7px;background:rgba(8,14,24,.6);border:1px solid rgba(190,220,255,.3)}
.ca-thr i{position:absolute;left:0;right:0;bottom:0;border-radius:6px;background:linear-gradient(#ffd75a,#ff9a3c)}
.ca-thr small{position:absolute;right:20px;bottom:0;font-size:10px;letter-spacing:.08em;white-space:nowrap;opacity:.85}
/* top left, because on a phone the right of the screen is the look-around area and the lower left is the stick */
.ca-keys{position:absolute;left:calc(8px + var(--sl,0px));top:calc(6px + var(--st,0px));display:grid;grid-template-columns:repeat(3,50px);gap:5px;pointer-events:auto}
.ca-keys button{font:inherit;font-size:12px;font-weight:700;color:#f2f6fb;min-width:50px;min-height:40px;padding:2px 8px;border-radius:10px;background:rgba(10,18,32,.6);border:1px solid rgba(190,220,255,.35);cursor:pointer;text-shadow:none}
.ca-keys button.on{background:rgba(40,110,70,.8);border-color:#9dffb0}
.ca-keys button small{display:block;font-size:9px;opacity:.7;font-weight:400}
.ca-warn{position:absolute;left:50%;top:26%;transform:translateX(-50%);padding:4px 16px;border-radius:9px;background:rgba(160,24,16,.85);font-size:clamp(15px,4.6vh,22px);letter-spacing:.08em;animation:ca-blink .5s steps(2) infinite}
.ca-note{position:absolute;left:50%;top:36%;transform:translateX(-50%);max-width:min(84vw,560px);padding:7px 14px;border-radius:11px;background:rgba(8,14,24,.72);font-size:clamp(13px,3.9vh,17px);font-weight:600;text-align:center;transition:opacity .4s}
.ca-mark{position:absolute;left:0;top:0;font-size:12px;color:#ffd75a;white-space:nowrap;will-change:transform}
.ca-mark i{display:block;width:0;height:0;margin:0 auto 2px;border:8px solid transparent;border-bottom-color:#ffd75a;border-top-width:0;transform-origin:50% 60%}
.ca-cruise{position:absolute;left:50%;bottom:calc(14px + var(--sb,0px));transform:translateX(-50%);width:min(86vw,400px);padding:8px 10px;border-radius:14px;background:rgba(8,14,24,.78);border:1px solid rgba(190,220,255,.3);pointer-events:auto;display:flex;flex-direction:column;gap:6px;align-items:stretch;text-shadow:none}
.ca-cruise canvas{width:100%;height:auto;border-radius:9px;background:#0b1624}
.ca-cruise p{margin:0;font-size:13px;font-weight:600;text-align:center}
.ca-cruise div{display:flex;gap:6px;justify-content:center;flex-wrap:wrap}
.ca-cruise button,.ca-screen button{font:inherit;font-weight:700;color:#f2f6fb;background:rgba(24,40,66,.94);border:2px solid rgba(150,190,255,.32);border-radius:11px;padding:8px 14px;min-height:44px;cursor:pointer;text-align:left}
.ca-cruise button.on,.ca-screen button.on{border-color:#ffd75a;background:rgba(92,76,26,.95)}
.ca-screen{position:absolute;inset:0;display:flex;flex-direction:column;gap:9px;box-sizing:border-box;overflow-y:auto;pointer-events:auto;touch-action:pan-y;-webkit-overflow-scrolling:touch;
  padding:calc(12px + var(--st,0px)) calc(70px + var(--sr,0px)) calc(26px + var(--sb,0px)) calc(18px + var(--sl,0px));background:linear-gradient(90deg,rgba(6,12,24,.94),rgba(6,12,24,.74) 46%,rgba(6,12,24,.04) 74%)}
.ca-screen.full{background:rgba(6,12,24,.9)}
.ca-screen>*{flex-shrink:0;max-width:min(480px,58%);min-width:0}
.ca-screen.full>*{max-width:min(880px,100%)}
.ca-screen h1{margin:0;font-size:clamp(30px,10.5vh,62px);font-weight:300;line-height:.95;letter-spacing:.01em;text-shadow:0 0 26px rgba(120,190,255,.7)}
.ca-screen h1 b{font-weight:800;color:#ffd75a}
.ca-screen h2{margin:0;font-size:clamp(19px,5.4vh,30px);font-weight:800;color:#ffd75a}
.ca-screen h3{margin:6px 0 0;font-size:13px;color:#9cc4ff;letter-spacing:.08em;text-transform:uppercase}
.ca-screen p{margin:0;font-size:14px;line-height:1.4;opacity:.93}
.ca-screen button small{display:block;font-weight:400;opacity:.78;font-size:12px;white-space:normal}
.ca-screen button:hover,.ca-screen button:focus-visible,.ca-cruise button:hover{border-color:#ffd75a;outline:none;box-shadow:0 0 12px rgba(255,215,90,.4)}
.ca-screen button.go{background:linear-gradient(90deg,#1f7ad1,#1648a8);border-color:#9cc4ff;font-size:18px}
.ca-screen button:disabled{opacity:.45;cursor:default}
.ca-row{display:flex;gap:8px;flex-wrap:wrap;align-items:center}
.ca-screen.split{overflow:hidden}
.ca-body{flex:1 1 0;min-height:0;overflow-y:auto;display:flex;flex-direction:column;gap:9px;touch-action:pan-y;-webkit-overflow-scrolling:touch;padding-right:4px}
.ca-body>*{flex-shrink:0;min-width:0}
.ca-acts{flex-wrap:nowrap}
.ca-acts .go{flex:1}
.ca-screen p.ca-fine{font-size:11px;opacity:.65}
.ca-screen p.ca-say{padding:6px 10px;border-left:3px solid #ffd75a;background:rgba(255,215,90,.08);border-radius:0 8px 8px 0}
.ca-say b{display:block;font-size:11px;letter-spacing:.06em;text-transform:uppercase;color:#ffd75a}
.ca-col{display:flex;flex-direction:column;gap:7px;align-items:stretch}
.ca-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,210px),1fr));gap:8px}
.ca-item{display:grid!important;grid-template-columns:minmax(0,1fr) auto;gap:8px;align-items:center}
.ca-item em{font-style:normal;color:#ffd75a;letter-spacing:.08em;white-space:nowrap}
.ca-bars{display:grid;grid-template-columns:auto minmax(0,1fr);gap:3px 10px;font-size:12px;align-items:center;max-width:320px}
.ca-bars i{display:block;height:7px;border-radius:4px;background:rgba(255,255,255,.16);overflow:hidden}
.ca-bars i u{display:block;height:100%;background:#7fc4ff}
.ca-stars{font-size:28px;color:#ffd75a;letter-spacing:.12em}
.ca-big{font-size:clamp(28px,10vh,60px);font-weight:800;line-height:1}
.ca-screen table{border-collapse:collapse;font-size:13px;width:100%}
.ca-screen td{padding:4px 8px;border-bottom:1px solid rgba(255,255,255,.1);vertical-align:top}
.ca-screen td:first-child{white-space:nowrap;color:#9cc4ff;font-weight:700}
.ca-gift{padding:6px 12px;border-radius:10px;background:rgba(255,215,90,.14);border:1px solid rgba(255,215,90,.5);font-size:14px}
.ca-map{width:100%;height:auto;border-radius:10px;background:#0b1624;border:1px solid rgba(150,190,255,.25)}
@keyframes ca-blink{50%{opacity:.35}}
@media (max-width:720px){.ca-screen>*{max-width:78%}}
@media (orientation:portrait){.ca-screen{background:rgba(6,12,24,.86)}.ca-screen>*{max-width:100%}.ca-att{bottom:calc(214px + var(--sb,0px))}.ca-ils{bottom:calc(298px + var(--sb,0px))}.ca-sys,.ca-thr{bottom:calc(216px + var(--sb,0px))}.ca-tape{min-width:64px}.ca-keys{top:calc(62px + var(--st,0px))}.ca-spd{top:calc(156px + var(--st,0px))}}
@media (prefers-reduced-motion:reduce){.ca-warn{animation:none}}
`
