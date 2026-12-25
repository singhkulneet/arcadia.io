export const CSS = `
.ic-root{position:absolute;inset:0;color:#f6f2ff;pointer-events:none;font-variant-numeric:tabular-nums}
.ic-vignette{position:absolute;inset:0;background:radial-gradient(ellipse at 50% 45%,transparent 60%,rgba(8,4,16,.55))}
.ic-hud{position:absolute;inset:0;font-weight:800;text-shadow:0 2px 4px #000}
.ic-top{position:absolute;left:calc(10px + var(--sl,0px));right:calc(66px + var(--sr,0px));top:calc(8px + var(--st,0px));display:grid;grid-template-columns:1fr auto 1fr;gap:10px;align-items:start}
.ic-side{min-width:0}
.ic-side.r{text-align:right}
.ic-hp{position:relative;height:clamp(14px,3.6vh,24px);background:rgba(10,6,20,.75);border:2px solid #efe6ff;transform:skewX(-18deg);overflow:hidden}
.ic-side.r .ic-hp{transform:skewX(18deg)}
.ic-hp i,.ic-hp b{position:absolute;top:0;bottom:0;right:0;width:100%;transform-origin:right;display:block}
.ic-side.r .ic-hp i,.ic-side.r .ic-hp b{transform-origin:left}
.ic-hp b{background:#ff3d57;transition:transform .5s .35s}
.ic-hp i{background:linear-gradient(180deg,#fff6b0,#ffc02e 55%,#ff8a1f)}
.ic-hp.low i{background:linear-gradient(180deg,#ffb0a0,#ff4a3a)}
.ic-name{display:flex;gap:8px;align-items:center;margin-top:3px;font-size:clamp(12px,2.4vh,16px);font-style:italic;white-space:nowrap}
.ic-side.r .ic-name{flex-direction:row-reverse}
.ic-pips{display:flex;gap:4px}
.ic-pips u{width:10px;height:10px;border-radius:50%;border:2px solid #fff;text-decoration:none}
.ic-pips u.on{background:#ffd23f;border-color:#ffd23f;box-shadow:0 0 8px #ffd23f}
.ic-meter{height:7px;width:62%;margin-top:3px;background:rgba(10,6,20,.75);border:1px solid rgba(255,255,255,.5);transform:skewX(-18deg);overflow:hidden}
.ic-side.r .ic-meter{margin-left:auto;transform:skewX(18deg)}
.ic-meter{position:relative}.ic-meter u{position:absolute;left:50%;top:0;bottom:0;width:2px;background:rgba(255,255,255,.65)}
.ic-meter.half{box-shadow:0 0 8px #3fd6ff}
.ic-guard{height:4px;width:44%;margin-top:3px;background:rgba(10,6,20,.6);transform:skewX(-18deg);opacity:0;transition:opacity .25s}
.ic-side.r .ic-guard{margin-left:auto;transform:skewX(18deg)}
.ic-guard i{display:block;height:100%;background:#8fd8ff;transform-origin:left}
.ic-side.r .ic-guard i{transform-origin:right}
.ic-guard.on{opacity:1}.ic-guard.low i{background:#ff5a4a}
.ic-daze{height:4px;width:44%;margin-top:3px;background:rgba(10,6,20,.6);transform:skewX(-18deg);opacity:0;transition:opacity .25s}
.ic-side.r .ic-daze{margin-left:auto;transform:skewX(18deg)}
.ic-daze i{display:block;height:100%;background:#ffe14a;transform-origin:left}
.ic-side.r .ic-daze i{transform-origin:right}
.ic-daze.on{opacity:1}.ic-daze.full i{background:#ff7a2a;animation:ic-pulse .25s infinite alternate}
.ic-note{position:absolute;top:36%;left:calc(18px + var(--sl,0px));font-style:italic;font-size:clamp(14px,3.6vh,22px);color:#aef4ff;opacity:0}
.ic-note.r{left:auto;right:calc(18px + var(--sr,0px));text-align:right}
.ic-note.on{animation:ic-note .9s ease-out}
.ic-score{position:absolute;left:0;right:0;top:calc(10px + var(--st,0px) + clamp(22px,5.4vh,40px));text-align:center;font-size:clamp(10px,2.2vh,14px);letter-spacing:2px;opacity:.85}
@keyframes ic-note{0%{opacity:0;transform:translateY(8px) scale(1.3)}15%{opacity:1;transform:none}75%{opacity:1}100%{opacity:0}}
.ic-meter i{display:block;height:100%;background:linear-gradient(90deg,#3fd6ff,#a66bff);transform-origin:left}
.ic-side.r .ic-meter i{transform-origin:right}
.ic-meter.full i{background:linear-gradient(90deg,#fff,#ffd23f,#fff);animation:ic-pulse .5s infinite alternate}
.ic-time{font-size:clamp(22px,5.4vh,40px);font-style:italic;min-width:2ch;text-align:center;line-height:1}
.ic-combo{position:absolute;top:24%;left:calc(18px + var(--sl,0px));font-style:italic;font-size:clamp(20px,5vh,34px);color:#ffd23f;line-height:1;opacity:0;transition:opacity .2s}
.ic-combo.r{left:auto;right:calc(18px + var(--sr,0px));text-align:right}
.ic-combo.on{opacity:1}
.ic-combo small{display:block;font-size:.5em;color:#fff}
.ic-call{position:absolute;left:0;right:0;top:30%;text-align:center;font-size:clamp(34px,11vh,88px);font-style:italic;font-weight:900;letter-spacing:2px;color:#fff;text-shadow:0 0 22px #ff3fa0,4px 4px 0 #2a1040}
.ic-call.go{animation:ic-slam .28s cubic-bezier(.2,1.6,.4,1)}
.ic-call small{display:block;font-size:.34em;letter-spacing:1px;text-shadow:0 2px 6px #000}
.ic-super{position:absolute;left:0;right:0;bottom:30%;padding:8px calc(24px + var(--sl,0px));font-size:clamp(24px,7vh,54px);font-style:italic;font-weight:900;background:linear-gradient(90deg,var(--c),rgba(0,0,0,0) 80%);animation:ic-wipe .25s ease-out;text-shadow:0 3px 8px #000}
.ic-super.r{text-align:right;background:linear-gradient(270deg,var(--c),rgba(0,0,0,0) 80%)}
.ic-hint{position:absolute;left:30%;right:30%;bottom:calc(8px + var(--sb,0px));text-align:center;font-size:13px;font-weight:600;opacity:.85}
@keyframes ic-pulse{to{filter:brightness(1.6)}}
@keyframes ic-slam{from{transform:scale(2.2);opacity:0}}
@keyframes ic-wipe{from{transform:translateX(-30%);opacity:0}}
.ic-screen{position:absolute;inset:0;display:flex;flex-direction:column;gap:9px;box-sizing:border-box;overflow-y:auto;pointer-events:auto;touch-action:pan-y;-webkit-overflow-scrolling:touch;
  padding:calc(12px + var(--st,0px)) calc(18px + var(--sr,0px)) calc(12px + var(--sb,0px)) calc(18px + var(--sl,0px));
  background:linear-gradient(90deg,rgba(12,6,28,.94),rgba(12,6,28,.78) 46%,rgba(12,6,28,0) 68%)}
.ic-screen>*{max-width:min(520px,62%);flex-shrink:0}
.ic-screen h1{margin:0;font-size:clamp(28px,9vh,62px);font-style:italic;font-weight:900;letter-spacing:2px;text-shadow:0 0 18px #ff3fa0,4px 4px 0 #3a1466}
.ic-screen h2{margin:0;font-size:clamp(18px,4.6vh,28px);font-style:italic;color:var(--c,#ffd23f)}
.ic-screen p{margin:0;font-size:14px;line-height:1.4;opacity:.9}
.ic-screen button{font:inherit;font-weight:700;color:#f6f2ff;background:rgba(52,30,92,.88);border:2px solid rgba(190,150,255,.4);border-radius:10px;padding:8px 14px;min-height:44px;cursor:pointer;text-align:left}
.ic-screen button small{display:block;font-weight:400;opacity:.75;font-size:12px}
.ic-screen button:hover,.ic-screen button:focus{border-color:#ffd23f;background:rgba(120,60,170,.92);outline:none;box-shadow:0 0 14px rgba(255,210,63,.45)}
.ic-screen button.go{background:linear-gradient(90deg,#d6246e,#7b2cc9);border-color:#ff9ac4;font-size:18px}
.ic-screen button.on{border-color:#ffd23f;background:rgba(120,60,170,.95)}
.ic-screen button:disabled{opacity:.4;cursor:default}
.ic-row{display:flex;gap:8px;flex-wrap:wrap;align-items:center}
.ic-col{display:flex;flex-direction:column;gap:7px;align-items:stretch;width:min(340px,62%)}
.ic-cards{display:grid;grid-template-columns:repeat(var(--n,6),minmax(0,1fr));gap:6px}
.ic-screen .ic-card{padding:0 0 2px;overflow:hidden;text-align:center;font-size:12px;border-bottom:4px solid var(--c)}
.ic-card img{display:block;width:100%;height:auto;aspect-ratio:1;object-fit:cover}
.ic-stats{display:grid;grid-template-columns:auto 1fr;gap:2px 10px;font-size:12px;align-items:center;max-width:220px}
.ic-stats i{height:7px;background:rgba(255,255,255,.18);border-radius:4px;overflow:hidden}
.ic-stats i b{display:block;height:100%;background:var(--c)}
.ic-screen .ic-swatch{min-height:38px;padding:4px 12px;font-size:12px}
.ic-table{border-collapse:collapse;font-size:13px;flex:1 1 300px;width:0;align-self:flex-start}
.ic-table td{padding:3px 14px 3px 0;border-bottom:1px solid rgba(255,255,255,.14);vertical-align:top}
.ic-screen.wide>*{max-width:760px}
.ic-screen.wide{background:rgba(12,6,28,.93)}
.ic-talk{position:absolute;left:calc(14px + var(--sl,0px));right:calc(14px + var(--sr,0px));bottom:calc(12px + var(--sb,0px));pointer-events:auto;max-width:760px;margin:0 auto;padding:10px 14px 12px;border-radius:14px;background:rgba(14,7,30,.93);border:2px solid var(--c,#b794ff);box-shadow:0 8px 30px rgba(0,0,0,.5)}
.ic-talk h3{margin:0 0 4px;font-size:clamp(14px,4vh,19px);font-style:italic;color:var(--c,#ffd23f)}
.ic-talk p{margin:0 0 8px;font-size:clamp(14px,4vh,18px);line-height:1.35;min-height:2.7em}
.ic-talk p.ic-fade{animation:ic-fade .5s ease-out;font-style:italic}
@keyframes ic-fade{from{opacity:0}}
.ic-talk button{font:inherit;font-weight:700;color:#f6f2ff;background:rgba(52,30,92,.88);border:2px solid rgba(190,150,255,.4);border-radius:10px;padding:6px 16px;min-height:40px;cursor:pointer}
.ic-talk button:hover,.ic-talk button:focus{border-color:#ffd23f;outline:none;box-shadow:0 0 14px rgba(255,210,63,.45)}
.ic-talk button.go{background:linear-gradient(90deg,#d6246e,#7b2cc9);border-color:#ff9ac4;min-width:120px}
.ic-talk .ic-row{justify-content:flex-end}
.ic-vs{position:absolute;inset:0;display:grid;grid-template-columns:1fr auto 1fr;align-items:start;gap:8px;box-sizing:border-box;pointer-events:auto;
  padding:calc(12px + var(--st,0px)) calc(70px + var(--sr,0px)) calc(12px + var(--sb,0px)) calc(70px + var(--sl,0px));
  background:linear-gradient(180deg,rgba(12,6,28,.82),rgba(12,6,28,0) 46%,rgba(12,6,28,0) 70%,rgba(12,6,28,.7))}
.ic-vs-card{min-width:0;animation:ic-vsl .35s cubic-bezier(.2,1.2,.4,1)}
.ic-vs-card.r{text-align:right;animation-name:ic-vsr}
.ic-vs-card img{display:block;width:clamp(64px,24vh,150px);aspect-ratio:1;object-fit:cover;border:3px solid var(--c);border-radius:10px;background:linear-gradient(160deg,var(--c),#1a0d33 70%);box-shadow:0 0 22px var(--c)}
.ic-vs-card.r img{margin-left:auto;transform:scaleX(-1)}
.ic-vs-card.echo img{filter:grayscale(.85) brightness(.6) contrast(1.3)}
.ic-vs-card h2{margin:6px 0 0;font-size:clamp(16px,5vh,30px);font-style:italic;font-weight:900;color:#fff;text-shadow:0 0 14px var(--c),2px 2px 0 #1a0d33;overflow-wrap:anywhere}
.ic-vs-card p{margin:0;font-size:clamp(11px,2.8vh,15px);color:var(--c);font-weight:700;text-shadow:0 2px 4px #000}
.ic-vs-mid{display:flex;flex-direction:column;align-items:center;gap:4px;height:100%;animation:ic-slam .3s cubic-bezier(.2,1.6,.4,1)}
.ic-vs-mid b{font-size:clamp(40px,16vh,110px);font-style:italic;font-weight:900;line-height:1;color:#fff;text-shadow:0 0 22px #ff3fa0,4px 4px 0 #3a1466}
.ic-vs-mid small{font-size:clamp(11px,2.6vh,14px);letter-spacing:2px;text-transform:uppercase;opacity:.85;text-shadow:0 2px 4px #000}
.ic-vs-mid button{margin-top:auto;font:inherit;font-weight:700;font-size:18px;color:#f6f2ff;background:linear-gradient(90deg,#d6246e,#7b2cc9);border:2px solid #ff9ac4;border-radius:10px;padding:8px 26px;min-height:44px;cursor:pointer}
.ic-vs-mid button:hover,.ic-vs-mid button:focus{border-color:#ffd23f;outline:none;box-shadow:0 0 14px rgba(255,210,63,.45)}
@keyframes ic-vsl{from{transform:translateX(-40%);opacity:0}}
@keyframes ic-vsr{from{transform:translateX(40%);opacity:0}}
@media (max-height:430px){.ic-screen{gap:5px;padding-top:calc(8px + var(--st,0px));padding-bottom:calc(6px + var(--sb,0px))}.ic-row{gap:6px}.ic-stats{font-size:11px;gap:0 8px;grid-template-columns:repeat(3,auto 1fr);max-width:none}.ic-screen p{font-size:12.5px}.ic-screen button{min-height:38px;padding:5px 12px}.ic-screen .ic-swatch{min-height:36px;padding:3px 8px;font-size:11px}.ic-screen:not(.wide)>.ic-row{max-width:min(560px,80%)}}
`
