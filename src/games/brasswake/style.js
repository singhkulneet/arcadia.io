export const CSS = `
.bw-root{position:absolute;inset:0;color:#f2f5fa;pointer-events:none;font-variant-numeric:tabular-nums;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;overflow:hidden}
.bw-root [hidden]{display:none!important}
.bw-hud{position:absolute;inset:0;font-weight:700;text-shadow:0 1px 3px rgba(0,0,0,.85)}
.bw-cross{position:absolute;left:50%;top:50%;--g:8px;transition:opacity .12s}
.bw-cross.off{opacity:0}
.bw-cross i{position:absolute;background:#fff;box-shadow:0 0 2px #000}
.bw-cross i:nth-child(1){width:2px;height:9px;left:-1px;top:calc(-9px - var(--g))}
.bw-cross i:nth-child(2){width:2px;height:9px;left:-1px;top:var(--g)}
.bw-cross i:nth-child(3){height:2px;width:9px;top:-1px;left:calc(-9px - var(--g))}
.bw-cross i:nth-child(4){height:2px;width:9px;top:-1px;left:var(--g)}
.bw-cross b{position:absolute;width:2px;height:2px;left:-1px;top:-1px;background:#fff;box-shadow:0 0 2px #000}
.bw-marker{position:absolute;left:50%;top:50%;width:26px;height:26px;margin:-13px;opacity:0;background:linear-gradient(45deg,transparent 46%,#fff 46%,#fff 54%,transparent 54%),linear-gradient(-45deg,transparent 46%,#fff 46%,#fff 54%,transparent 54%);-webkit-mask:radial-gradient(circle,transparent 5px,#000 6px);mask:radial-gradient(circle,transparent 5px,#000 6px)}
.bw-marker.on{opacity:1}
.bw-marker.head{background:linear-gradient(45deg,transparent 46%,#ffd24a 46%,#ffd24a 54%,transparent 54%),linear-gradient(-45deg,transparent 46%,#ffd24a 46%,#ffd24a 54%,transparent 54%)}
.bw-marker.kill{background:linear-gradient(45deg,transparent 44%,#ff4a3c 44%,#ff4a3c 56%,transparent 56%),linear-gradient(-45deg,transparent 44%,#ff4a3c 44%,#ff4a3c 56%,transparent 56%);transform:scale(1.35)}
.bw-scope{position:absolute;inset:0;opacity:0;background:radial-gradient(circle at 50% 50%,transparent 0,transparent min(38vh,38vw),rgba(0,0,0,.55) calc(min(38vh,38vw) + 2px),#000 calc(min(38vh,38vw) + 6px))}
.bw-scope.on{opacity:1}
.bw-scope i{position:absolute;background:rgba(0,0,0,.85)}
.bw-scope i:nth-child(1){left:50%;top:calc(50% - min(38vh,38vw));height:calc(min(38vh,38vw) * 2);width:1.5px;margin-left:-.75px}
.bw-scope i:nth-child(2){top:50%;left:calc(50% - min(38vh,38vw));width:calc(min(38vh,38vw) * 2);height:1.5px;margin-top:-.75px}
.bw-vign{position:absolute;inset:0;opacity:0;background:radial-gradient(ellipse at 50% 50%,transparent 42%,rgba(190,10,0,.62) 100%);transition:opacity .25s}
.bw-arcs i{position:absolute;left:50%;top:50%;width:0;height:0}
.bw-arcs i::after{content:'';position:absolute;left:-46px;top:calc(-1 * min(34vh,180px));width:92px;height:22px;border-radius:50% 50% 0 0/100% 100% 0 0;background:radial-gradient(ellipse at 50% 100%,transparent 55%,rgba(255,40,20,.9) 60%,transparent 100%)}
.bw-top{position:absolute;left:50%;top:calc(6px + var(--st,0px));transform:translateX(-50%);display:flex;gap:10px;align-items:center;white-space:nowrap;background:rgba(8,12,18,.66);border:1px solid rgba(255,255,255,.14);border-radius:10px;padding:3px 12px;font-size:clamp(12px,3.6vh,15px)}
.bw-top b{font-size:1.15em;min-width:2.6em;text-align:center}
.bw-top .us{color:#6ac6ff}.bw-top .them{color:#ff7a62}
.bw-top small{position:absolute;left:0;right:0;top:100%;margin-top:2px;text-align:center;font-size:10px;letter-spacing:.1em;text-transform:uppercase;opacity:.8}
.bw-flagnote,.bw-wave{position:absolute;left:0;right:0;top:calc(50px + var(--st,0px));text-align:center;font-size:13px;color:#ffe08a}
.bw-feed{position:absolute;right:calc(66px + var(--sr,0px));top:calc(8px + var(--st,0px));display:flex;flex-direction:column;align-items:flex-end;gap:2px;font-size:11.5px;max-width:34vw}
.bw-feed div{background:rgba(8,12,18,.55);border-radius:6px;padding:1px 7px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%}
.bw-feed i{font-style:normal;font-weight:400;opacity:.85;margin:0 5px}
.bw-feed .us,.bw-mark.us{color:#6ac6ff}.bw-feed .them,.bw-mark.them{color:#ff7a62}.bw-feed .me{color:#ffe08a}
.bw-pop{position:absolute;left:0;right:0;top:36%;text-align:center;font-size:clamp(15px,4.6vh,22px);opacity:0}
.bw-pop.on{animation:bw-pop 1.3s ease-out forwards}
.bw-pop .gold{color:#ffd24a}.bw-pop .red{color:#ff6a5a}
.bw-banner{position:absolute;left:0;right:0;top:17%;text-align:center;opacity:0;transition:opacity .3s;line-height:1.05}
.bw-banner.on{opacity:1}
.bw-banner b{display:block;font-size:clamp(28px,11vh,64px);font-style:italic;font-weight:900;letter-spacing:.03em;text-shadow:0 0 22px rgba(255,170,60,.7),2px 3px 0 #0a0c12}
.bw-banner.red b{text-shadow:0 0 22px rgba(255,40,20,.8),2px 3px 0 #0a0c12;color:#ffd0c8}
.bw-banner.blue b{text-shadow:0 0 22px rgba(60,170,255,.8),2px 3px 0 #0a0c12}
.bw-banner small{display:block;margin-top:6px;font-size:clamp(12px,3.6vh,16px)}
.bw-hp,.bw-ammo,.bw-pay,.bw-perks{position:absolute;bottom:calc(8px + var(--sb,0px))}
.bw-hp{right:calc(50% + 10px);display:flex;align-items:center;gap:8px}
.bw-hp span{width:min(150px,22vw);height:10px;border-radius:5px;background:rgba(8,12,18,.7);border:1px solid rgba(255,255,255,.3);overflow:hidden}
.bw-hp i{display:block;height:100%;background:linear-gradient(90deg,#7dffa0,#d8ffc8);transform-origin:0 50%;transition:transform .12s}
.bw-hp.low i{background:linear-gradient(90deg,#ff4a3c,#ff9a6a)}
.bw-hp b{font-size:18px;min-width:2em}
.bw-ammo{left:calc(50% + 10px);display:grid;grid-template-columns:auto auto;column-gap:10px;align-items:baseline}
.bw-ammo b{font-size:24px}.bw-ammo span{font-size:13px;opacity:.85}
.bw-ammo.low b{color:#ff7a62}
.bw-ammo small{grid-column:1/3;font-size:10.5px;letter-spacing:.06em;text-transform:uppercase;opacity:.9}
.bw-ammo em{position:absolute;left:100%;margin-left:10px;bottom:14px;font-style:normal;font-size:11px;color:#c8ffb0;white-space:nowrap}
.bw-hud.keys .bw-hp{right:auto;left:calc(18px + var(--sl,0px));bottom:calc(16px + var(--sb,0px))}
.bw-hud.keys .bw-hp span{width:200px;height:12px}
.bw-hud.keys .bw-ammo{left:auto;right:calc(70px + var(--sr,0px));bottom:calc(14px + var(--sb,0px))}
.bw-hud.keys .bw-ammo b{font-size:34px}
.bw-pay{right:calc(50% + 10px);bottom:calc(36px + var(--sb,0px));font-size:19px;color:#ffe08a}
.bw-hud.keys .bw-pay{right:auto;left:calc(18px + var(--sl,0px));bottom:calc(44px + var(--sb,0px));font-size:24px}
.bw-perks{left:calc(50% + 10px);bottom:calc(58px + var(--sb,0px));display:flex;gap:4px;flex-wrap:wrap;max-width:40vw}
.bw-perks span{font-size:10px;color:#10151c;text-shadow:none;border-radius:5px;padding:1px 6px}.bw-perks .pw{background:#fff}
.bw-mini{position:absolute;left:calc(8px + var(--sl,0px));top:calc(8px + var(--st,0px));width:min(112px,27vh);height:min(112px,27vh)}
.bw-hint{position:absolute;left:50%;top:24%;transform:translateX(-50%);max-width:min(520px,70%);text-align:center;font-size:13px;font-weight:600;background:rgba(8,12,18,.78);border-radius:10px;padding:6px 12px;opacity:0;transition:opacity .4s}
.bw-hint.on{opacity:1}
.bw-radio{position:absolute;left:calc(8px + var(--sl,0px));top:calc(126px + var(--st,0px));max-width:min(330px,38%);font-size:12.5px;line-height:1.3;font-weight:500;background:rgba(8,12,18,.72);border-left:3px solid #7ad0ff;border-radius:0 10px 10px 0;padding:5px 10px 6px;opacity:0;transform:translateX(-8px);transition:opacity .3s,transform .3s}
.bw-radio.on{opacity:1;transform:none}
.bw-radio b{display:block;font-size:10.5px;letter-spacing:.07em;text-transform:uppercase}
.bw-story{display:grid;gap:6px;max-width:760px}
.bw-story button{text-align:left;display:grid;grid-template-columns:auto 1fr auto;column-gap:10px;align-items:center}
.bw-story button i{font-style:normal;font-weight:800;opacity:.7;min-width:1.4em}
.bw-story button em{font-style:normal;color:#ffd24a;font-size:12px}
.bw-story button small{grid-column:2/4}
.bw-story button:disabled{opacity:.45}
.bw-lines{display:grid;gap:6px;max-width:680px}
.bw-lines div{background:rgba(18,24,34,.82);border-left:3px solid #7ad0ff;border-radius:0 10px 10px 0;padding:6px 11px;font-size:13px;line-height:1.38}
.bw-lines b{display:block;font-size:10.5px;letter-spacing:.07em;text-transform:uppercase}
.bw-dead{position:absolute;left:0;right:0;top:62%;text-align:center;font-size:clamp(15px,4.6vh,22px)}
.bw-mark{position:absolute;left:0;top:0;font-size:10.5px;letter-spacing:.05em;text-transform:uppercase;white-space:nowrap}
.bw-mark i{position:absolute;left:-7px;top:-7px;width:14px;height:14px;transform:rotate(45deg);border:2px solid currentColor;background:rgba(8,12,18,.5)}
.bw-mark span{position:absolute;left:0;top:11px;transform:translateX(-50%)}
.bw-use{position:absolute;left:50%;bottom:calc(52px + var(--sb,0px));transform:translateX(-50%);pointer-events:auto;font:inherit;font-size:14px;color:#10151c;background:#ffe08a;border:0;border-radius:12px;min-height:46px;padding:6px 18px;max-width:72vw}
.bw-use.no{background:#8a8f98;color:#1a1f28}
.bw-pad{display:none}
.bw-hud.touch .bw-pad{display:block}
.bw-tb{position:absolute;--d:min(58px,15vh);width:var(--d);height:var(--d);border-radius:50%;border:2px solid rgba(255,255,255,.75);background:rgba(10,14,22,.32);display:grid;place-items:center;font-size:min(11px,3vh);letter-spacing:.04em;text-shadow:none;opacity:.8}
.bw-tb.on{background:rgba(255,255,255,.85);color:#10151e}
.bw-tb-fire{--d:min(88px,23vh);--x:84px;bottom:calc(min(54px,14vh) + var(--sb,0px));border-color:#ffb89a;font-size:min(14px,3.6vh)}
.bw-tb-aim{--d:min(64px,17vh);--x:12px;bottom:calc(min(128px,33vh) + var(--sb,0px))}
.bw-tb-aim.held{background:rgba(120,200,255,.8);color:#10151e}
.bw-tb-jump{--d:min(62px,16vh);--x:12px;bottom:calc(min(50px,13vh) + var(--sb,0px))}
.bw-tb-swap{--x:192px;bottom:calc(min(40px,10vh) + var(--sb,0px))}
.bw-tb-nade{--x:96px;bottom:calc(min(160px,41vh) + var(--sb,0px))}
.bw-hud.auto .bw-tb-fire{display:none}
.bw-hud.auto .bw-tb-swap{--x:96px;bottom:calc(min(50px,13vh) + var(--sb,0px))}
.bw-hud.auto .bw-tb-nade{--x:96px;bottom:calc(min(128px,33vh) + var(--sb,0px))}
.bw-hud.touch .bw-ammo.on b{color:#9fe0ff}
.bw-hud.touch .bw-ammo small::after{content:' · tap to reload';opacity:.7}
.bw-tb{right:calc(var(--x) + var(--sr,0px))}
.bw-hud.swapped .bw-tb{right:auto;left:calc(var(--x) + var(--sl,0px))}
@keyframes bw-pop{0%{opacity:0;transform:translateY(8px) scale(.9)}12%{opacity:1;transform:none}70%{opacity:1}100%{opacity:0;transform:translateY(-14px)}}

.bw-screen{position:absolute;inset:0;display:grid;grid-template-rows:auto minmax(0,1fr);gap:8px;box-sizing:border-box;pointer-events:auto;padding:calc(10px + var(--st,0px)) calc(66px + var(--sr,0px)) calc(8px + var(--sb,0px)) calc(14px + var(--sl,0px));background:linear-gradient(90deg,rgba(7,10,16,.94),rgba(7,10,16,.82) 55%,rgba(7,10,16,.45))}
.bw-screen.clear{background:linear-gradient(90deg,rgba(7,10,16,.9),rgba(7,10,16,.6) 46%,rgba(7,10,16,0) 78%)}
.bw-head{display:flex;align-items:center;gap:10px;min-width:0}
.bw-head h2{margin:0;font-size:clamp(17px,5.4vh,28px);font-style:italic;font-weight:900;letter-spacing:.04em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0;flex:0 1 auto}
.bw-head .grow{flex:1 1 0;min-width:0}
.bw-logo{font-size:clamp(26px,10vh,56px)!important;line-height:1;background:linear-gradient(180deg,#fff1c8,#ffb84a 55%,#c9572a);-webkit-background-clip:text;background-clip:text;color:transparent;filter:drop-shadow(0 2px 0 #0a0c12);padding-right:.15em}
.bw-body{min-height:0;overflow-y:auto;overflow-x:hidden;touch-action:pan-y;-webkit-overflow-scrolling:touch;display:flex;flex-direction:column;gap:8px;padding-bottom:4px}
.bw-screen button{font:inherit;color:#f2f5fa;background:rgba(30,40,54,.92);border:1px solid rgba(255,255,255,.2);border-radius:11px;min-height:44px;padding:5px 14px;font-weight:700;font-size:14px;text-align:left;cursor:pointer;min-width:0}
.bw-screen button small{display:block;font-weight:400;font-size:11px;opacity:.8;margin-top:1px;white-space:normal}
.bw-screen button:focus-visible{outline:2px solid #ffd24a;outline-offset:1px}
.bw-screen button.go{background:linear-gradient(180deg,#ffb84a,#e0752a);color:#191208;border-color:#ffe0a0;text-align:center;white-space:nowrap;flex:0 0 auto;font-size:15px;padding:5px 18px}
.bw-screen button.back{flex:0 0 auto;text-align:center;padding:5px 12px}
.bw-screen button[aria-pressed=true]{background:rgba(255,184,74,.22);border-color:#ffb84a}
.bw-screen button:disabled{opacity:.45}
.bw-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,170px),1fr));gap:7px;max-width:760px}
.bw-row{display:flex;flex-wrap:wrap;gap:7px;align-items:center}
.bw-row>span{font-size:12px;opacity:.85;margin-right:2px}
.bw-row button{min-width:46px;text-align:center}
.bw-note{font-size:12.5px;line-height:1.35;max-width:640px;background:rgba(18,24,34,.8);border-radius:10px;padding:7px 11px}
.bw-rank{display:flex;align-items:center;gap:8px;font-size:12px;max-width:420px}
.bw-rank span{flex:1;height:7px;border-radius:4px;background:rgba(255,255,255,.16);overflow:hidden;min-width:60px}
.bw-rank i{display:block;height:100%;background:#ffb84a}
.bw-maps{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,150px),1fr));gap:7px;max-width:760px}
.bw-maps button{padding:6px;display:grid;gap:3px}
.bw-maps canvas{width:100%;height:auto;border-radius:6px;display:block}
.bw-maps em{font-style:normal;color:#ffd24a;font-size:11px;font-weight:400}
.bw-cols{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:10px;max-width:820px;min-height:0}
@media (max-width:560px){.bw-cols{grid-template-columns:minmax(0,1fr)}}
.bw-list{display:grid;gap:5px;align-content:start}
.bw-list h3{margin:6px 0 0;font-size:11px;letter-spacing:.12em;text-transform:uppercase;opacity:.75}
.bw-stats{display:grid;grid-template-columns:auto minmax(0,1fr);gap:3px 8px;align-items:center;font-size:11px}
.bw-stats span{height:6px;border-radius:3px;background:rgba(255,255,255,.16);overflow:hidden}
.bw-stats i{display:block;height:100%;background:#7dd0ff}
.bw-table{display:grid;grid-template-columns:minmax(0,1fr) auto auto auto;gap:2px 14px;font-size:13px;max-width:520px;background:rgba(18,24,34,.8);border-radius:10px;padding:8px 12px}
.bw-table .h{font-size:10px;letter-spacing:.1em;text-transform:uppercase;opacity:.7}
.bw-table .us{color:#6ac6ff}.bw-table .them{color:#ff7a62}.bw-table .me{color:#ffe08a;font-weight:800}
.bw-table span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.bw-code{font:inherit;font-size:14px;min-height:44px;min-width:0;flex:1 1 180px;border-radius:10px;border:1px solid rgba(255,255,255,.3);background:rgba(8,12,18,.8);color:#fff;padding:4px 10px;-webkit-user-select:text;user-select:text}
.bw-err{color:#ffb0a0}
.bw-wait{position:absolute;left:50%;top:44%;transform:translate(-50%,-50%);background:rgba(8,12,18,.85);border-radius:12px;padding:10px 18px;font-size:15px}
`
