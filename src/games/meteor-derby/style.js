export const CSS = `
.md-root{position:absolute;inset:0;color:#f4f6ff;pointer-events:none;font-variant-numeric:tabular-nums;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}
.md-root [hidden]{display:none!important}
.md-hud{position:absolute;inset:0;font-weight:800;text-shadow:0 1px 3px rgba(0,0,0,.8)}
.md-bug{position:absolute;left:50%;top:calc(6px + var(--st,0px));transform:translateX(-50%);display:flex;align-items:stretch;background:rgba(8,10,20,.78);border:1px solid rgba(255,255,255,.16);border-radius:12px;overflow:hidden;backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px)}
.md-side{display:flex;align-items:center;gap:8px;padding:3px 12px;border-bottom:4px solid var(--c)}
.md-side b{font-size:12px;letter-spacing:.06em;opacity:.9}
.md-side strong{font-size:clamp(20px,6vh,30px);min-width:1.1em;text-align:center;line-height:1.1}
.md-side.pop strong{animation:md-pop .5s cubic-bezier(.2,1.6,.4,1)}
.md-clock{display:flex;flex-direction:column;justify-content:center;align-items:center;padding:0 12px;min-width:3.4em;border-inline:1px solid rgba(255,255,255,.14)}
.md-clock b{font-size:clamp(15px,4.4vh,21px)}
.md-clock b.low{color:#ff7a5c}
.md-clock em{font-style:normal;font-size:9px;letter-spacing:.1em;color:#ffd76a;text-transform:uppercase}
.md-clock em:empty{display:none}
.md-boost{position:absolute;right:calc(232px + var(--sr,0px));bottom:calc(22px + var(--sb,0px));width:64px;height:64px}
.md-root.keys .md-boost{right:calc(22px + var(--sr,0px));bottom:calc(34px + var(--sb,0px));width:96px;height:96px}
.md-boost svg{width:100%;height:100%;transform:rotate(-90deg)}
.md-boost circle{fill:none;stroke-width:9}
.md-boost .bg{stroke:rgba(8,10,20,.7)}
.md-boost .fg{stroke:var(--c,#ffb42e);stroke-linecap:round;transition:stroke-dashoffset .08s linear}
.md-boost b{position:absolute;inset:0;display:grid;place-items:center;font-size:20px}
.md-boost small{position:absolute;left:0;right:0;top:-12px;text-align:center;font-size:9px;letter-spacing:.12em;opacity:.8}
.md-boost.full b{color:#ffd76a}
.md-boost.dry b{color:#ff7a5c}
.md-boost.pulse{animation:md-pop .35s cubic-bezier(.2,1.6,.4,1)}
.md-speed{position:absolute;left:50%;bottom:calc(2px + var(--sb,0px));transform:translateX(-50%);font-size:12px;opacity:.85;background:rgba(8,10,20,.55);padding:2px 10px;border-radius:9px}
.md-speed.fast{color:#ffd76a}
.md-call{position:absolute;left:0;right:0;top:20%;text-align:center;font-size:clamp(34px,13vh,92px);font-style:italic;font-weight:900;opacity:0;text-shadow:0 0 26px var(--c,#ffb42e),3px 4px 0 #0a0c1a;transition:opacity .3s;line-height:1}
.md-call.on{opacity:1;animation:md-slam .32s cubic-bezier(.2,1.5,.4,1)}
.md-call small{display:block;margin-top:8px;font-size:.26em;font-style:normal;text-shadow:0 2px 5px #000}
.md-count{position:absolute;left:0;right:0;top:30%;text-align:center;font-size:clamp(60px,26vh,170px);font-weight:900;font-style:italic;text-shadow:0 0 30px #ffb42e,4px 5px 0 #0a0c1a;opacity:0}
.md-count.on{opacity:1;animation:md-slam .3s cubic-bezier(.2,1.5,.4,1)}
.md-note{position:absolute;left:50%;top:calc(64px + var(--st,0px));transform:translateX(-50%);font-size:15px;padding:3px 12px;background:rgba(8,10,20,.7);border-radius:9px;opacity:0;transition:opacity .25s;white-space:nowrap}
.md-note.on{opacity:1}
.md-hint{position:absolute;left:50%;top:calc(96px + var(--st,0px));transform:translateX(-50%);max-width:min(560px,60%);font-size:13px;font-weight:600;padding:6px 12px;background:rgba(8,10,20,.78);border-radius:10px;text-align:center;opacity:0;transition:opacity .4s}
.md-hint.on{opacity:1}
.md-arrow{position:absolute;left:0;top:0;width:0;height:0;border-left:11px solid transparent;border-right:11px solid transparent;border-bottom:20px solid #fff;filter:drop-shadow(0 0 5px #9fdcff);margin:-10px 0 0 -11px}
.md-cam{position:absolute;left:calc(10px + var(--sl,0px));top:calc(8px + var(--st,0px));pointer-events:auto;font:inherit;font-size:11px;font-weight:800;color:#f4f6ff;background:rgba(8,10,20,.7);border:1px solid rgba(255,255,255,.25);border-radius:10px;min-width:64px;min-height:44px;padding:4px 10px;letter-spacing:.04em}
.md-film{position:absolute;left:50%;top:calc(64px + var(--st,0px));transform:translateX(-50%);display:flex;align-items:center;gap:10px;padding:4px 14px;border-radius:10px;background:rgba(190,30,30,.85);border:1px solid rgba(255,255,255,.4);white-space:nowrap}
.md-film b{font-size:15px;letter-spacing:.16em;animation:md-blink 1s steps(2,start) infinite}
.md-film small{font-size:11px;font-weight:600;opacity:.9}
.md-root.film .md-call,.md-root.film .md-boost,.md-root.film .md-speed,.md-root.film .md-note,.md-root.film .md-hint{display:none}
.md-intro{position:absolute;left:0;right:0;top:calc(52px + var(--st,0px));display:flex;flex-wrap:wrap;justify-content:center;align-items:baseline;gap:4px 14px;padding:0 12px;opacity:0;transition:opacity .4s;font-style:italic}
.md-intro.on{opacity:1}
.md-intro b{font-size:clamp(18px,6vh,38px);font-weight:900;border-bottom:5px solid var(--c);text-shadow:2px 3px 0 #0a0c1a;white-space:nowrap}
.md-intro i{font-size:clamp(13px,4vh,20px);opacity:.8}
.md-intro small{flex-basis:100%;text-align:center;font-style:normal;font-size:12px;font-weight:600;letter-spacing:.06em;opacity:.9}
.md-screen td small{margin-left:7px;padding:1px 6px;border-radius:6px;background:#ffd76a;color:#1a1200;font-size:10px;font-weight:800;letter-spacing:.08em}
.md-quote{font-style:italic;border-left:4px solid #ffd76a;padding-left:10px}
.md-quote small{display:block;font-style:normal;opacity:.75;font-size:12px}
.md-drill{display:grid!important;grid-template-columns:1fr auto;gap:10px;align-items:center}
.md-drill em{font-style:normal;color:#ffd76a;letter-spacing:.1em;white-space:nowrap;text-align:right}
.md-drill em small{color:#f4f6ff}
.md-screen{position:absolute;inset:0;display:flex;flex-direction:column;gap:9px;box-sizing:border-box;overflow-y:auto;pointer-events:auto;touch-action:pan-y;-webkit-overflow-scrolling:touch;
  padding:calc(12px + var(--st,0px)) calc(70px + var(--sr,0px)) calc(26px + var(--sb,0px)) calc(18px + var(--sl,0px));background:linear-gradient(90deg,rgba(6,8,18,.95),rgba(6,8,18,.78) 44%,rgba(6,8,18,.05) 72%)}
.md-screen.full{background:rgba(6,8,18,.9)}
.md-screen>*{flex-shrink:0;max-width:min(470px,58%)}
.md-screen.full>*{max-width:min(860px,100%)}
.md-screen h1{margin:0;font-size:clamp(30px,11vh,66px);font-style:italic;font-weight:900;line-height:.95;letter-spacing:-.01em;text-shadow:0 0 22px #ff7a2a,3px 4px 0 #2a0e00}
.md-screen h1 i{color:#ffb42e}
.md-screen h2{margin:0;font-size:clamp(19px,5.4vh,30px);font-style:italic;color:#ffd76a}
.md-screen h3{margin:6px 0 0;font-size:13px;color:#9fb4ff;letter-spacing:.06em;text-transform:uppercase}
.md-screen p{margin:0;font-size:14px;line-height:1.4;opacity:.92}
.md-screen button{font:inherit;font-weight:700;color:#f4f6ff;background:rgba(30,36,70,.92);border:2px solid rgba(140,165,255,.32);border-radius:11px;padding:8px 14px;min-height:46px;cursor:pointer;text-align:left}
.md-screen button small{display:block;font-weight:400;opacity:.78;font-size:12px}
.md-screen button:hover,.md-screen button:focus-visible{border-color:#ffd76a;outline:none;box-shadow:0 0 12px rgba(255,215,106,.4)}
.md-screen button.go{background:linear-gradient(90deg,#e8611a,#b3261e);border-color:#ffb27a;font-size:18px}
.md-screen button.on{border-color:#ffd76a;background:rgba(96,78,28,.95)}
.md-screen button:disabled{opacity:.45;cursor:default}
.md-row{display:flex;gap:8px;flex-wrap:wrap;align-items:center}
.md-col{display:flex;flex-direction:column;gap:7px;align-items:stretch}
.md-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(190px,1fr));gap:8px}
.md-club{display:grid!important;grid-template-columns:auto 1fr auto;gap:10px;align-items:center;border-left:8px solid var(--c)!important}
.md-club em{font-style:normal;color:#ffd76a;letter-spacing:.1em;white-space:nowrap}
.md-club span{font-size:11px;opacity:.75;white-space:nowrap}
.md-sw{min-width:46px!important;width:46px;height:46px;padding:0!important;border-radius:50%!important;background:var(--c)!important}
.md-sw:disabled{background:repeating-linear-gradient(45deg,#2a2f45,#2a2f45 5px,#1a1e30 5px,#1a1e30 10px)!important}
.md-bars{display:grid;grid-template-columns:auto 1fr;gap:3px 10px;font-size:12px;align-items:center;max-width:300px}
.md-bars i{display:block;height:7px;border-radius:4px;background:rgba(255,255,255,.16);overflow:hidden}
.md-bars i u{display:block;height:100%;background:#ffb42e}
.md-score{font-size:clamp(30px,11vh,66px);font-weight:900;font-style:italic;line-height:1}
.md-stars{font-size:26px;color:#ffd76a;letter-spacing:.12em}
.md-screen table{border-collapse:collapse;font-size:13px;width:100%}
.md-screen td,.md-screen th{padding:3px 7px;text-align:right;border-bottom:1px solid rgba(255,255,255,.1);white-space:nowrap}
.md-screen td:first-child,.md-screen th:first-child{text-align:left}
.md-screen tr.me td{color:#ffd76a;font-weight:700}
.md-screen td i{display:inline-block;width:9px;height:9px;border-radius:50%;background:var(--c);margin-right:6px}
.md-gift{padding:6px 12px;border-radius:10px;background:rgba(255,180,46,.16);border:1px solid rgba(255,215,106,.5);font-size:14px}
@keyframes md-slam{from{transform:scale(2.1);opacity:0}}
@keyframes md-pop{40%{transform:scale(1.35)}}
@keyframes md-blink{50%{opacity:.35}}
@media (max-width:720px){.md-screen>*{max-width:76%}}
@media (prefers-reduced-motion:reduce){.md-film b,.md-call.on,.md-count.on,.md-side.pop strong,.md-boost.pulse{animation:none}}
`
