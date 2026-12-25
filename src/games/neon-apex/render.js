// WebGL2 renderer: wet-road reflections, bloom, glow sprites, rain and particles.
import { M4, hex, clamp } from './core.js';
import { SETTINGS } from './data.js';
import { STRIDE } from './mesh.js';

const VS = `#version 300 es
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor; layout(location=2) in vec3 aCol;
layout(location=3) in vec4 aExt; // material, mirror height, u, v
uniform mat4 uVP, uModel; uniform float uMirror, uMirrorY;
out vec3 vPos, vNor, vCol; out vec2 vUv; flat out int vMat; out float vAbove;
void main(){
  vec4 w = uModel * vec4(aPos,1.0);
  vec3 n = mat3(uModel) * aNor;
  float base = uMirrorY > -100.0 ? uMirrorY : aExt.y;
  vAbove = 1.0;
  if(uMirror > 0.5){ vAbove = w.y - base + 0.02; w.y = 2.0*base - w.y - 0.05; }
  vPos = w.xyz; vNor = n; vCol = aCol; vUv = aExt.zw; vMat = int(aExt.x + 0.5);
  gl_Position = uVP * w;
}`;

const FS = `#version 300 es
precision highp float;
in vec3 vPos, vNor, vCol; in vec2 vUv; flat in int vMat; in float vAbove;
uniform vec3 uCam, uFog, uPaint, uAccent; uniform float uDensity, uReflect, uBrake, uHalf, uSimple, uDim, uTime, uDay, uGhost;
uniform vec3 uSun, uAmb, uSunDir, uSky;
out vec4 o;
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y); }
void main(){
  if(uGhost > 0.5 && mod(floor(gl_FragCoord.x) + floor(gl_FragCoord.y), 2.0) < 0.5) discard;
  if(vAbove < 0.0) discard;      // only what stands above the road has a reflection
  vec3 n = normalize(vNor); vec3 toEye = uCam - vPos; float dist = length(toEye); vec3 v = toEye/dist;
  vec3 col = vCol; float alpha = 1.0; float fogK = 1.0;
  float ndl = max(dot(n, uSunDir),0.0);
  vec3 light = uAmb + uSun*ndl + 0.12*n.y;
  float night = 1.0 - uDay;
  if(vMat == 0){
    col = vCol*light + uAccent*0.035*night*max(0.0,1.0-vPos.y*0.05);
  } else if(vMat == 1){
    float fade = clamp(1.0-(dist-90.0)/220.0, 0.0, 1.0);   // far detail averages out to stop shimmer
    float seed = floor(vPos.x*0.07)+floor(vPos.z*0.07)*7.0;
    bool sunny = uDay > 0.5;
    vec3 wall = sunny ? vCol*light*(0.92+0.12*noise(vUv*vec2(0.9,0.5))) : vec3(0.028,0.032,0.058)*(0.6+light) + uAccent*0.05*max(0.0,1.0-vUv.y*0.07);
    if(!sunny) wall *= 0.85 + 0.3*noise(vUv*vec2(0.9,0.5));
    wall += (0.016*step(fract(vUv.y/3.4),0.06) + 0.01*step(fract(vUv.x/2.6),0.04))*fade;
    vec3 sky = mix(vec3(0.16,0.28,0.42), uFog, 0.35);
    if(vUv.y < 3.6){                                        // shopfronts at street level
      float shop = floor(vUv.x/4.5) + seed*3.0;
      vec2 f = vec2(fract(vUv.x/4.5), vUv.y/3.6);
      float pane = step(0.08,f.x)*step(f.x,0.92)*step(0.08,f.y)*step(f.y,0.7);
      float sign = step(0.1,f.x)*step(f.x,0.9)*step(0.76,f.y)*step(f.y,0.93);
      vec3 tint = 0.5 + 0.5*cos(6.2831*(hash(vec2(shop,1.0)) + vec3(0.0,0.33,0.67)));
      float open = step(0.35, hash(vec2(shop,5.0)));
      float shelves = 0.7 + 0.3*step(0.4,fract(f.y*7.0)) - 0.35*step(0.6,noise(vec2(vUv.x*2.5,1.0)))*step(f.y,0.42);
      float mull = 1.0 - step(abs(fract(f.x*3.0)-0.5),0.03);
      if(sunny){
        col = mix(wall, sky*0.7*shelves*mull, pane);
        col = mix(col, mix(tint,vec3(1.0),0.25)*light*(0.8+0.2*step(0.5,fract(vUv.x*1.6))), sign*open);   // awnings
      } else {
        col = wall + pane*open*mix(vec3(1.0,0.82,0.55),tint,0.35)*0.62*shelves*mull;
        col += sign*tint*open*(0.55+0.45*step(0.45,noise(vec2(vUv.x*5.0,shop))));
        col = mix(wall + 0.08*tint*open, col, fade);
      }
    } else {
      vec2 cell = vUv / vec2(2.6, 3.4); vec2 id = floor(cell); vec2 f = fract(cell);
      float win = step(0.16,f.x)*step(f.x,0.84)*step(0.27,f.y)*step(f.y,0.82);
      float lit = step(0.62, hash(id+seed));
      float blind = step(0.82 - 0.5*hash(id*3.1+seed), f.y);
      float frame = 1.0 - step(abs(f.x-0.5),0.018)*0.6;
      vec3 room = vCol*(0.55+0.6*hash(id*1.7+seed))*(1.12-0.45*f.y)*(1.0-0.45*blind)*frame;
      room *= 1.0 - 0.3*step(0.55,noise(vec2(vUv.x*2.0+seed,id.y*7.0)))*step(f.y,0.5);
      vec3 dim = vec3(0.025,0.045,0.085) + uFog*0.35*smoothstep(0.3,0.9,f.x+f.y*0.4);
      vec3 glass = sunny ? sky*(0.75+0.5*smoothstep(0.5,1.1,f.x*0.6+f.y))*(1.0-0.25*blind)*frame : mix(dim, room, lit);
      col = sunny ? mix(mix(wall, sky, 0.25), mix(wall, glass, win), fade) : mix(mix(wall, vCol, 0.2), mix(wall, glass, win), fade);
    }
    fogK = 0.85;
  } else if(vMat == 2){
    col = vCol*mix(1.15, 1.0, uDay); fogK = 0.55;
  } else if(vMat == 3){
    float u = vUv.x, s = vUv.y;
    // Asphalt: long wear streaks in the direction of travel, and close to the camera a fine aggregate that
    // fades out with distance so it never shimmers.
    float close = clamp(1.0 - dist/38.0, 0.0, 1.0);
    float speck = hash(floor(vec2(u, s)*11.0));
    float grain = 0.5 + (noise(vec2(u*1.3, s*0.22)) - 0.5)*0.55 + (noise(vec2(u*6.0, s*5.0)) - 0.5)*0.3*close + (speck - 0.5)*0.22*close*close;
    float wet = smoothstep(0.45, 0.75, noise(vec2(u*0.22, s*0.06)))*step(0.01,uReflect);
    col = vCol*(0.84+0.3*grain) * (1.0 - wet*0.35) * mix(vec3(1.0), light*0.95, uDay);
    col *= 1.0 - 0.1*smoothstep(0.2, 0.0, abs(fract(s/17.0 + 0.3*noise(vec2(u*0.4, floor(s/17.0)))) - 0.5))*step(abs(u), uHalf-1.0);   // tar joints
    float side = mod(floor(s/32.0),2.0)*2.0-1.0;
    float pool = max(0.0, 1.0 - length(vec2((u - side*(uHalf-4.0))*0.11, (mod(s,32.0)-16.0)*0.09)));
    col *= 1.0 - 0.22*smoothstep(1.4,0.3,abs(abs(u)-uHalf*0.34-1.9));     // worn tyre tracks
    float hole = length(vec2(u - (hash(vec2(floor(s/47.0),2.0))-0.5)*uHalf, mod(s,47.0)-20.0));
    col = mix(col, col*0.6 + 0.012*step(0.5,fract(hole*7.0)), step(hole,0.6));
    col += uAccent*(0.05 + 0.18*pool*pool)*night;
    pool *= night;
    float cross = step(abs(s-9.0),1.8)*step(fract(u*0.7),0.5)*step(abs(u),uHalf-1.2);
    float lane = step(abs(abs(u)-uHalf*0.34), 0.09)*step(mod(s,12.0), 5.0);
    float edge = step(abs(abs(u)-(uHalf-0.7)), 0.11);
    vec2 ar = vec2(abs(abs(u)-uHalf*0.66), mod(s,156.0)-60.0);             // lane arrows
    float arrow = step(ar.x,0.14)*step(abs(ar.y),1.5) + step(1.5,ar.y)*step(ar.y,2.9)*step(ar.x,(2.9-ar.y)*0.42);
    col = mix(col, mix(vec3(0.5,0.55,0.66)*(0.7+pool), vec3(0.88,0.88,0.84), uDay), clamp(max(max(lane,edge),max(cross,arrow)),0.0,1.0)*0.85);
    // The start line is chequered, and a painted kerb runs along the foot of each wall.
    float chq = step(abs(s-1.5), 1.2)*step(abs(u), uHalf-0.9);
    col = mix(col, mix(vec3(0.06), mix(vec3(0.62,0.66,0.78), vec3(0.9), uDay), mod(floor(u/1.2)+floor((s-0.3)/1.2), 2.0)), chq);
    float kerb = smoothstep(uHalf-0.62, uHalf-0.5, abs(u));
    vec3 kc = mod(floor(s/2.4), 2.0) < 0.5 ? mix(uAccent*0.55, vec3(0.78,0.1,0.08)*light, uDay) : mix(vec3(0.12,0.13,0.18), vec3(0.86)*light, uDay);
    col = mix(col, kc, kerb*0.9);
    // sun glancing off dry tarmac
    col += uSun*pow(max(dot(reflect(-v, vec3(0.0,1.0,0.0)), uSunDir), 0.0), 18.0)*0.22*uDay*(1.0-kerb);
    // streaks of skylight on the wet surface, strongest at grazing angles
    float gr = pow(1.0 - clamp(v.y,0.0,1.0), 4.0);
    col += uFog*gr*(0.5+wet)*night;
    alpha = 1.0 - uReflect*clamp(0.09 + 0.3*wet + 0.2*gr, 0.0, 0.42)*(0.7 + 0.6*noise(vec2(u*9.0, s*0.7)));
  } else if(vMat == 4 || vMat == 5){
    vec3 base = vMat == 4 ? uPaint*vCol : vCol;
    vec3 r = reflect(-v, n);
    float sky = clamp(r.y*0.5+0.5, 0.0, 1.0);
    float strip = smoothstep(0.9, 1.0, sin((r.x*2.0 + vPos.x*0.11 + vPos.z*0.13)*3.0))*step(0.0, r.y)*(1.0-r.y);
    float fres = pow(1.0 - clamp(dot(n,v),0.0,1.0), 3.0);
    float gloss = vMat == 4 ? 1.0 : 0.45;                        // glass stays darker than paint
    // The clearcoat mirrors a simple world: sky above the horizon, road below it.
    vec3 env = r.y > 0.0 ? mix(uFog*1.05, uSky, smoothstep(0.0, 0.55, r.y)) : mix(uFog*0.7, vec3(0.07,0.07,0.09), smoothstep(0.0, -0.35, r.y));
    env = mix(mix(uFog, uAccent, sky), env, 0.35 + 0.65*uDay);
    col = base*light*(vMat==4?mix(0.8,0.92,uDay):0.6) + env*(0.03 + 0.1*uDay + 0.45*fres)*gloss + uAccent*strip*0.25*gloss*night;
    col += base*uSun*pow(max(n.y, 0.0), 2.0)*0.1*uDay;                                    // sunlit upper surfaces
    float band = smoothstep(0.05,0.0,abs(r.y-0.16)) + 0.6*smoothstep(0.025,0.0,abs(r.y-0.42));     // neon horizon in the clearcoat
    col += mix(uAccent, vec3(1.0,0.45,0.75), 0.5+0.5*sin(r.x*4.0+vPos.x*0.05))*band*0.2*gloss*night;
    col += vec3(1.0)*pow(max(dot(r, uSunDir),0.0), 60.0)*0.45;
  } else if(vMat == 6){
    vec2 g = fract(vPos.xz/6.0);
    float seam = (step(g.x,0.015)+step(g.y,0.015))*night;
    float grain = mix(noise(vPos.xz*0.5), noise(vPos.xz*0.09), 0.45);
    col = vCol*(0.82+0.34*grain)*mix(vec3(1.0), light*0.95, uDay) + seam*0.008 + uAccent*0.018*noise(vPos.xz*0.06)*night;
  } else if(vMat == 8){
    vec2 q = vUv;
    if(q.x >= 1.5){                                          // boost pad: chevrons running forward
      vec2 g = vec2(q.x-2.5, q.y);
      float c = step(0.5, fract(g.y*3.0 + abs(g.x)*1.6 - uTime*2.5));
      col = vCol*(0.18 + 1.05*c)*step(abs(g.x),0.47);
      col += vCol*step(0.45,abs(g.x));
      fogK = 0.5;
    } else {                                                  // advertising screen
      float k = floor(uTime*0.25 + vCol.r*7.0 + floor(vPos.x*0.05));
      vec3 alt = 0.5 + 0.5*cos(6.2831*(hash(vec2(k,2.0)) + vec3(0.0,0.33,0.67)));
      float ring = smoothstep(0.03,0.0,abs(fract(length((q-vec2(0.3,0.55))*vec2(1.7,1.0))*3.0 - uTime*0.6)-0.5)-0.18);
      float bars = step(0.55,q.x)*step(q.x,0.93)*step(0.5,fract(q.y*5.0))*step(q.x, 0.6+0.33*hash(vec2(floor(q.y*5.0),k)))*step(0.15,q.y)*step(q.y,0.85);
      vec3 bg = mix(vCol*0.12, alt*0.28, q.y + 0.15*sin(q.x*6.0+uTime));
      col = bg + ring*step(q.x,0.52)*mix(vCol,alt,q.y) + bars*vec3(0.95);
      col *= 0.85 + 0.15*step(0.5,fract(q.y*60.0));
      fogK = 0.6;
    }
  } else {
    col = vCol*(0.55 + uBrake*0.9); fogK = 0.5;
  }
  float fog = 1.0 - exp(-pow(dist*uDensity*fogK, 2.0));
  o = vec4(mix(col, uFog, fog)*uDim, alpha);
}`;

const SKY_FS = `#version 300 es
precision highp float;
in vec2 vUv; uniform vec3 uTop, uFog, uAccent, uFwd, uRight, uUp, uSunDir; uniform vec2 uTan; uniform float uDay, uScape, uTime; out vec4 o;
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y); }
void main(){
  vec2 ndc = vUv*2.0-1.0;
  vec3 d = normalize(uFwd + uRight*ndc.x*uTan.x + uUp*ndc.y*uTan.y);
  float h = clamp(d.y, 0.0, 1.0);
  bool sunny = uDay > 0.5;
  vec3 col = mix(uFog, uTop, smoothstep(0.0, sunny ? 0.55 : 0.4, h));
  col += uAccent*0.22*exp(-h*14.0)*(1.0-uDay);
  float az = atan(d.x, d.z);
  if(sunny){
    float sd = max(dot(d, uSunDir), 0.0);
    col += vec3(1.0,0.82,0.55)*(pow(sd, 1200.0)*1.2 + pow(sd, 14.0)*0.22);
    vec2 cp = d.xz/(d.y+0.18)*1.6 + vec2(uTime*0.004, 0.0);
    float cl = noise(cp)*0.55 + noise(cp*2.3)*0.3 + noise(cp*5.1)*0.15;
    col = mix(col, mix(vec3(1.0,0.97,0.94), uFog, 0.25), smoothstep(0.52,0.78,cl)*smoothstep(0.02,0.14,d.y)*0.85);
  } else {
    vec2 sp = vec2(az*140.0, d.y*140.0);
    if(d.y > 0.14) col += step(0.996, hash(floor(sp)))*0.5*smoothstep(0.5,0.1,length(fract(sp)-0.5));
    float m = distance(d, normalize(vec3(0.45,0.34,0.82)));
    col = mix(col, vec3(0.93,0.9,1.0), smoothstep(0.052,0.048,m)) + vec3(0.25,0.18,0.4)*exp(-m*11.0);
  }
  for(int k=0;k<2;k++){
    float fk = float(k);
    if(uScape < 0.5){                                   // city skyline
      float x = az*(38.0+fk*25.0); float id = floor(x);
      float top = 0.025 + 0.1*hash(vec2(id, 3.0+fk))*(1.0-fk*0.35);
      if(d.y < top){
        vec2 w = vec2(fract(x)*5.0, d.y*260.0);
        float lit = step(0.86, hash(floor(w)+id+fk*9.0))*step(0.25,fract(w.x))*step(0.3,fract(w.y));
        col = sunny ? mix(uFog, uTop, 0.35-0.2*fk)*(0.9+0.05*lit) : mix(uFog*(0.55+0.25*fk), uAccent*0.7+0.2, lit*0.5);
      }
    } else {                                            // ridges: mountains, hills or mesas
      float x = az*(7.0+fk*6.0) + fk*13.0;
      float n = noise(vec2(x, fk*5.0))*0.7 + noise(vec2(x*3.1, 2.0))*0.3;
      float top = (uScape < 1.5 ? 0.05 + 0.2*n*n + 0.05*abs(fract(x*1.7)-0.5) : uScape < 2.5 ? 0.02 + 0.09*n : 0.025 + 0.11*smoothstep(0.45,0.56,n) + 0.012*noise(vec2(x*9.0,1.0))) * (1.0-0.35*fk);
      if(d.y < top){
        vec3 rock = uScape < 1.5 ? vec3(0.34,0.4,0.55) : uScape < 2.5 ? vec3(0.2,0.42,0.3) : vec3(0.66,0.33,0.22);
        if(uScape < 1.5 && d.y > top - 0.03*(1.0-fk*0.4) - 0.008*noise(vec2(x*11.0,0.0))) rock = vec3(0.93,0.95,1.0);
        if(uScape > 2.5) rock *= 0.9 + 0.2*step(0.5, fract(d.y*55.0));
        col = mix(rock, uFog, sunny ? 0.55-0.25*fk : 0.6);
      }
    }
  }
  o = vec4(col,1.0);
}`;

const FULL_VS = `#version 300 es
out vec2 vUv; void main(){ vec2 p = vec2((gl_VertexID<<1)&2, gl_VertexID&2); vUv = p; gl_Position = vec4(p*2.0-1.0, 0.0, 1.0); }`;

const SPRITE_VS = `#version 300 es
layout(location=0) in vec3 aPos; layout(location=1) in vec4 aCol; layout(location=2) in vec2 aSize; // radius, flat
uniform mat4 uVP; uniform vec3 uRight, uUp, uCam; uniform float uMirror;
out vec4 vCol; out vec2 vQ;
void main(){
  vec2 q = vec2(float(gl_VertexID&1), float(gl_VertexID>>1))*2.0-1.0;
  vec3 p = aPos; float fade = 1.0;
  if(aSize.y > 0.5) p += vec3(q.x, 0.0, q.y)*aSize.x;
  else { p += (uRight*q.x + uUp*q.y)*aSize.x; fade = clamp(length(uCam-aPos)/6.0, 0.0, 1.0); }
  vCol = vec4(aCol.rgb, aCol.a*fade); vQ = q; gl_Position = uVP*vec4(p,1.0);
}`;
const SPRITE_FS = `#version 300 es
precision mediump float; in vec4 vCol; in vec2 vQ; out vec4 o;
void main(){ float a = clamp(1.0 - dot(vQ,vQ), 0.0, 1.0); o = vec4(vCol.rgb, vCol.a*a*a); }`;

const RAIN_VS = `#version 300 es
uniform mat4 uVP; uniform vec3 uCam; uniform float uTime, uSnow; out float vA;
float h(float n){ return fract(sin(n)*43758.5453); }
void main(){
  float id = float(gl_VertexID/2), tail = float(gl_VertexID%2);
  if(uSnow > 0.5){ id = float(gl_VertexID); tail = 0.0; }
  vec3 box = vec3(60.0, 26.0, 60.0);
  vec3 seed = vec3(h(id+1.0), h(id+2.0), h(id+3.0))*box;
  vec3 fall = uSnow > 0.5 ? vec3(uTime*1.5 + sin(uTime*1.3+id)*0.8, -uTime*3.2, sin(uTime+id*2.0)*0.6) : vec3(uTime*3.0, -uTime*34.0, 0.0);
  vec3 p = mod(seed + fall - uCam, box) - box*0.5 + uCam;
  if(uSnow > 0.5){ vA = 1.4; gl_Position = uVP*vec4(p,1.0); gl_PointSize = clamp(60.0/gl_Position.w, 1.0, 5.0); return; }
  p += vec3(-0.08, 0.9, 0.0)*tail; vA = (1.0-tail)*0.5; gl_Position = uVP*vec4(p,1.0);
}`;
const RAIN_FS = `#version 300 es
precision mediump float; in float vA; out vec4 o; void main(){ o = vec4(0.6,0.72,0.95, vA*0.6); }`;

const BLUR_FS = `#version 300 es
precision mediump float; in vec2 vUv; uniform sampler2D uTex; uniform vec2 uStep; uniform float uCut; out vec4 o;
vec3 get(vec2 uv){ vec3 c = texture(uTex, uv).rgb; float l = max(c.r,max(c.g,c.b)); return uCut > 0.0 ? c*smoothstep(uCut, 1.0, l) : c; }
void main(){
  vec3 c = get(vUv)*0.227;
  c += (get(vUv+uStep*1.385)+get(vUv-uStep*1.385))*0.316;
  c += (get(vUv+uStep*3.231)+get(vUv-uStep*3.231))*0.0705;
  o = vec4(c,1.0);
}`;
const COMP_FS = `#version 300 es
precision mediump float; in vec2 vUv; uniform sampler2D uTex, uBloom; uniform float uRush, uFlash, uTime, uGlow, uNight; out vec4 o;
void main(){
  vec2 d = vUv - vec2(0.5,0.55);
  vec3 c = texture(uTex, vUv).rgb;
  if(uRush > 0.01){
    float k = uRush*0.05*smoothstep(0.1, 0.6, length(d));
    for(int i=1;i<5;i++) c += texture(uTex, vUv - d*k*float(i)*0.5).rgb;
    c /= 5.0;
    c.r = mix(c.r, texture(uTex, vUv - d*0.008*uRush).r, 0.6);
    float a = atan(d.y, d.x)*40.0;                        // speed lines at the edges
    float streak = step(0.93, fract(sin(floor(a)*91.7 + floor(uTime*18.0)*13.1)*4375.5));
    c += vec3(0.35,0.55,0.8)*streak*smoothstep(0.34,0.62,length(d))*uRush*0.45;
  }
  c += texture(uBloom, vUv).rgb*uGlow;
  c = mix(c, c*c*(3.0-2.0*c), 0.28);                       // a little more contrast
  c = mix(vec3(dot(c,vec3(0.3,0.55,0.15))), c, 1.12);
  c *= 1.0 - (0.25 + 0.3*uNight)*dot(d,d);
  c += (fract(sin(dot(gl_FragCoord.xy, vec2(12.99,78.23)))*43758.5) - 0.5)/255.0;    // hide banding
  c = mix(c, vec3(1.0,0.2,0.25), uFlash*dot(d,d));
  o = vec4(c,1.0);
}`;

function program(gl, vs, fs) {
  const p = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    gl.attachShader(p, s); gl.deleteShader(s);
  }
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
  const u = {};
  const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < n; i++) { const name = gl.getActiveUniform(p, i).name; u[name] = gl.getUniformLocation(p, name); }
  return { p, u };
}

const IDENT = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
const SPRITE_FLOATS = 9, MAX_SPRITES = 1600;

export function createView(canvas) {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, stencil: true, powerPreference: 'default' });
  if (!gl) throw new Error('This game needs WebGL 2.');
  const main = program(gl, VS, FS), sky = program(gl, FULL_VS, SKY_FS), sprite = program(gl, SPRITE_VS, SPRITE_FS),
    rain = program(gl, RAIN_VS, RAIN_FS), blur = program(gl, FULL_VS, BLUR_FS), comp = program(gl, FULL_VS, COMP_FS);
  const empty = gl.createVertexArray();
  const buffers = [], vaos = [empty];

  function upload(mesh) {
    const vao = gl.createVertexArray(), buf = gl.createBuffer();
    gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, mesh.array(), gl.STATIC_DRAW);
    const s = STRIDE * 4;
    [[0, 3, 0], [1, 3, 12], [2, 3, 24], [3, 4, 36]].forEach(([loc, size, off]) => {
      gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, size, gl.FLOAT, false, s, off);
    });
    gl.bindVertexArray(null);
    buffers.push(buf); vaos.push(vao);
    return { vao, buf, count: mesh.count };
  }
  function free(h) {
    if (!h) return;
    gl.deleteVertexArray(h.vao); gl.deleteBuffer(h.buf);
  }

  const spriteData = new Float32Array(MAX_SPRITES * SPRITE_FLOATS);
  const spriteBuf = gl.createBuffer(), spriteVao = gl.createVertexArray();
  gl.bindVertexArray(spriteVao); gl.bindBuffer(gl.ARRAY_BUFFER, spriteBuf);
  gl.bufferData(gl.ARRAY_BUFFER, spriteData.byteLength, gl.DYNAMIC_DRAW);
  [[0, 3, 0], [1, 4, 12], [2, 2, 28]].forEach(([loc, size, off]) => {
    gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, size, gl.FLOAT, false, SPRITE_FLOATS * 4, off); gl.vertexAttribDivisor(loc, 1);
  });
  gl.bindVertexArray(null);
  buffers.push(spriteBuf); vaos.push(spriteVao);

  let cssW = 1, cssH = 1, dpr = 1, quality = { level: 2, bloom: true, reflections: true, particles: 1, drawDistance: 1 };
  let targets = null;

  function target(w, h, samples, depth) {
    const fb = gl.createFramebuffer(), tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    for (const [k, val] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, val);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    const rbs = [];
    let msaa = null;
    if (depth) {
      const rb = gl.createRenderbuffer(); rbs.push(rb);
      gl.bindRenderbuffer(gl.RENDERBUFFER, rb);
      if (samples) {
        msaa = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, msaa);
        gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, gl.DEPTH24_STENCIL8, w, h);
        const c = gl.createRenderbuffer(); rbs.push(c);
        gl.bindRenderbuffer(gl.RENDERBUFFER, c);
        gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, gl.RGBA8, w, h);
        gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, c);
        gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_STENCIL_ATTACHMENT, gl.RENDERBUFFER, rb);
      } else {
        gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH24_STENCIL8, w, h);
        gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_STENCIL_ATTACHMENT, gl.RENDERBUFFER, rb);
      }
    }
    return { fb, tex, msaa, rbs, w, h };
  }
  function dropTargets() {
    if (!targets) return;
    for (const t of targets) { gl.deleteFramebuffer(t.fb); if (t.msaa) gl.deleteFramebuffer(t.msaa); gl.deleteTexture(t.tex); t.rbs.forEach(r => gl.deleteRenderbuffer(r)); }
    targets = null;
  }

  function resize(view, q) {
    quality = q || quality; cssW = view.w; cssH = view.h; dpr = view.dpr;
    const w = Math.max(2, Math.round(cssW * dpr)), h = Math.max(2, Math.round(cssH * dpr));
    canvas.width = w; canvas.height = h;
    canvas.style.width = cssW + 'px'; canvas.style.height = cssH + 'px';
    dropTargets();
    if (quality.bloom) {
      const bw = Math.max(2, w >> 2), bh = Math.max(2, h >> 2);
      const samples = Math.min(gl.getParameter(gl.MAX_SAMPLES), quality.level >= 3 ? 4 : quality.level >= 2 ? 2 : 0);
      targets = [target(w, h, samples, true), target(bw, bh), target(bw, bh)];
    }
  }

  const proj = new Float32Array(16), viewM = new Float32Array(16), vp = new Float32Array(16), model = new Float32Array(16);
  const basis = { r: [1, 0, 0], u: [0, 1, 0], f: [0, 0, 1] };

  function full(t, prog) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, t ? t.fb : null);
    gl.viewport(0, 0, t ? t.w : canvas.width, t ? t.h : canvas.height);
    gl.useProgram(prog.p);
    gl.bindVertexArray(empty);
  }

  // scene: {city, theme, cars:[{handle,x,y,z,h,pitch,roll,paint,brake}], sprites(push), cam:{eye,look,fov,roll}, time, rush, flash, dim}
  function draw(scene) {
    const { city, theme, cam } = scene;
    const w = canvas.width, h = canvas.height, aspect = w / h;
    // Keep a wide horizontal view on tall screens.
    const fov = aspect < 1.2 ? clamp(2 * Math.atan(Math.tan(cam.fov / 2) * (1.2 / aspect)), cam.fov, 1.9) : cam.fov;
    const far = 900 * (quality.drawDistance || 1);
    M4.perspective(proj, fov, aspect, 0.3, 2400);
    M4.lookAt(viewM, cam.eye, cam.look, cam.roll);
    M4.mul(vp, proj, viewM);
    basis.r = [viewM[0], viewM[4], viewM[8]]; basis.u = [viewM[1], viewM[5], viewM[9]]; basis.f = [-viewM[2], -viewM[6], -viewM[10]];

    const post = targets;
    gl.bindFramebuffer(gl.FRAMEBUFFER, post ? (post[0].msaa || post[0].fb) : null);
    gl.viewport(0, 0, w, h);
    gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.depthMask(true);
    gl.clear(gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);
    gl.useProgram(sky.p); gl.bindVertexArray(empty);
    const t = Math.tan(fov / 2);
    gl.uniform3fv(sky.u.uTop, theme.top); gl.uniform3fv(sky.u.uFog, theme.fog); gl.uniform3fv(sky.u.uAccent, theme.accent);
    gl.uniform3fv(sky.u.uFwd, basis.f); gl.uniform3fv(sky.u.uRight, basis.r); gl.uniform3fv(sky.u.uUp, basis.u);
    gl.uniform2f(sky.u.uTan, t * aspect, t);
    gl.uniform3fv(sky.u.uSunDir, theme.sunDir); gl.uniform1f(sky.u.uDay, theme.day); gl.uniform1f(sky.u.uScape, theme.scape); gl.uniform1f(sky.u.uTime, (scene.time || 0) % 600);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    const visible = city.chunks.filter(c => {
      const dx = c.x - cam.eye[0], dz = c.z - cam.eye[2], d = Math.hypot(dx, dz);
      return d < far + c.r && dx * basis.f[0] + dz * basis.f[2] > -c.r;
    });
    const reflect = quality.reflections ? theme.wet : 0;

    gl.enable(gl.DEPTH_TEST);
    gl.useProgram(main.p);
    gl.uniformMatrix4fv(main.u.uVP, false, vp);
    gl.uniform3fv(main.u.uCam, cam.eye); gl.uniform3fv(main.u.uFog, theme.fog); gl.uniform3fv(main.u.uAccent, theme.accent);
    gl.uniform1f(main.u.uDensity, theme.fogK / far); gl.uniform1f(main.u.uDay, theme.day);
    gl.uniform3fv(main.u.uSky, theme.top); gl.uniform3fv(main.u.uSun, theme.sun); gl.uniform3fv(main.u.uAmb, theme.amb); gl.uniform3fv(main.u.uSunDir, theme.sunDir); gl.uniform1f(main.u.uHalf, theme.half);
    gl.uniform1f(main.u.uReflect, reflect); gl.uniform1f(main.u.uDim, scene.dim || 1);
    gl.uniform1f(main.u.uTime, (scene.time || 0) % 600);

    const statics = (handle, first, n) => {
      gl.bindVertexArray(handle.vao);
      for (const c of visible) if (c[n]) gl.drawArrays(gl.TRIANGLES, c[first], c[n]);
    };
    const cars = mirror => {
      for (const c of scene.cars) {
        if (mirror && c.part) continue;            // reflections use the whole-car mesh
        const dx = c.x - cam.eye[0], dz = c.z - cam.eye[2];
        if (dx * dx + dz * dz > 250 * 250 || dx * basis.f[0] + dz * basis.f[2] < -6) continue;
        if (!c.model) M4.model(model, c.x, c.y, c.z, c.h, c.pitch, c.roll);
        gl.uniformMatrix4fv(main.u.uModel, false, c.model || model);
        gl.uniform1f(main.u.uMirrorY, mirror ? c.ground : -1000);
        gl.uniform3fv(main.u.uPaint, c.paint); gl.uniform1f(main.u.uBrake, c.brake);
        gl.uniform1f(main.u.uGhost, c.ghost ? 1 : 0);
        const handle = !mirror && c.near ? c.near : c.handle;
        gl.bindVertexArray(handle.vao);
        gl.drawArrays(gl.TRIANGLES, 0, handle.count);
      }
      gl.uniform1f(main.u.uMirrorY, -1000);
    };

    gl.uniformMatrix4fv(main.u.uModel, false, IDENT);
    gl.uniform1f(main.u.uMirrorY, -1000); gl.uniform1f(main.u.uBrake, 0);
    if (reflect) {
      // Mark where the road is on screen, so reflections never spill off its surface.
      gl.enable(gl.STENCIL_TEST);
      gl.stencilFunc(gl.ALWAYS, 1, 1); gl.stencilOp(gl.KEEP, gl.KEEP, gl.REPLACE);
      gl.colorMask(false, false, false, false); gl.depthMask(false);
      gl.uniform1f(main.u.uMirror, 0);
      statics(city.roadH, 'road0', 'roadN');
      gl.colorMask(true, true, true, true); gl.depthMask(true);
      gl.stencilFunc(gl.EQUAL, 1, 1); gl.stencilOp(gl.KEEP, gl.KEEP, gl.KEEP);
      gl.uniform1f(main.u.uMirror, 1);
      statics(city.solidH, 'solid0', 'solidN');
      cars(true);
      gl.disable(gl.STENCIL_TEST);
      gl.uniformMatrix4fv(main.u.uModel, false, IDENT);
      gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    }
    gl.uniform1f(main.u.uMirror, 0);
    statics(city.roadH, 'road0', 'roadN');
    gl.disable(gl.BLEND);
    statics(city.groundH, 'ground0', 'groundN');
    statics(city.solidH, 'solid0', 'solidN');
    cars(false);

    // Sprites: flat ones first as soft alpha (shadows, smoke), then additive light.
    let n = 0, split = 0;
    const push = (x, y, z, r, g, b, a, size, flat) => {
      if (n >= MAX_SPRITES) return;
      const o = n * SPRITE_FLOATS;
      spriteData[o] = x; spriteData[o + 1] = y; spriteData[o + 2] = z; spriteData[o + 3] = r; spriteData[o + 4] = g;
      spriteData[o + 5] = b; spriteData[o + 6] = a; spriteData[o + 7] = size; spriteData[o + 8] = flat ? 1 : 0;
      n++;
    };
    scene.softSprites(push);
    split = n;
    for (const p of city.pools) if (Math.abs(p.x - cam.eye[0]) + Math.abs(p.z - cam.eye[2]) < 220) push(p.x, p.y, p.z, p.c[0], p.c[1], p.c[2], 1, 7, true);
    for (const l of city.lamps) if (Math.abs(l.x - cam.eye[0]) + Math.abs(l.z - cam.eye[2]) < far * 0.8) push(l.x, l.y, l.z, l.c[0], l.c[1], l.c[2], 0.55 - 0.42 * theme.day, 2.4, false);
    scene.lightSprites(push);

    gl.useProgram(sprite.p);
    gl.uniformMatrix4fv(sprite.u.uVP, false, vp);
    gl.uniform3fv(sprite.u.uRight, basis.r); gl.uniform3fv(sprite.u.uUp, basis.u); gl.uniform3fv(sprite.u.uCam, cam.eye);
    gl.bindVertexArray(spriteVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, spriteBuf);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, spriteData, 0, n * SPRITE_FLOATS);
    gl.enable(gl.BLEND); gl.depthMask(false);
    gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(-2, -4);
    const drawRange = (from, count) => {
      if (!count) return;
      const s = SPRITE_FLOATS * 4;
      gl.vertexAttribPointer(0, 3, gl.FLOAT, false, s, from * s);
      gl.vertexAttribPointer(1, 4, gl.FLOAT, false, s, from * s + 12);
      gl.vertexAttribPointer(2, 2, gl.FLOAT, false, s, from * s + 28);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count);
    };
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    drawRange(0, split);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
    drawRange(split, n - split);
    gl.disable(gl.POLYGON_OFFSET_FILL);

    const drops = quality.level >= 1 && !scene.dry ? Math.floor((theme.snow ? 900 : 700 * theme.rain) * (quality.particles || 1)) : 0;
    if (drops) {
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.useProgram(rain.p); gl.bindVertexArray(empty);
      gl.uniformMatrix4fv(rain.u.uVP, false, vp); gl.uniform3fv(rain.u.uCam, cam.eye); gl.uniform1f(rain.u.uTime, scene.time % 600);
      gl.uniform1f(rain.u.uSnow, theme.snow);
      if (theme.snow) gl.drawArrays(gl.POINTS, 0, drops); else gl.drawArrays(gl.LINES, 0, drops * 2);
    }
    gl.disable(gl.BLEND); gl.depthMask(true); gl.disable(gl.DEPTH_TEST);

    if (post) {
      const [s, a, b] = post;
      if (s.msaa) {
        gl.bindFramebuffer(gl.READ_FRAMEBUFFER, s.msaa); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, s.fb);
        gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
      }
      gl.activeTexture(gl.TEXTURE0);
      full(a, blur); gl.bindTexture(gl.TEXTURE_2D, s.tex);
      gl.uniform1i(blur.u.uTex, 0); gl.uniform2f(blur.u.uStep, 1.5 / a.w, 0); gl.uniform1f(blur.u.uCut, theme.cut);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      full(b, blur); gl.bindTexture(gl.TEXTURE_2D, a.tex);
      gl.uniform2f(blur.u.uStep, 0, 1.5 / b.h); gl.uniform1f(blur.u.uCut, 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      full(null, comp);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, b.tex);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, s.tex);
      gl.uniform1i(comp.u.uTex, 0); gl.uniform1i(comp.u.uBloom, 1); gl.uniform1f(comp.u.uGlow, theme.bloom); gl.uniform1f(comp.u.uNight, 1 - theme.day);
      gl.uniform1f(comp.u.uTime, (scene.time || 0) % 100); gl.uniform1f(comp.u.uRush, scene.rush || 0); gl.uniform1f(comp.u.uFlash, scene.flash || 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    gl.bindVertexArray(null);
  }

  function destroy() {
    dropTargets();
    buffers.forEach(b => gl.deleteBuffer(b));
    vaos.forEach(v => gl.deleteVertexArray(v));
    for (const p of [main, sky, sprite, rain, blur, comp]) gl.deleteProgram(p.p);
    gl.getExtension('WEBGL_lose_context')?.loseContext();
  }

  return { gl, upload, free, resize, draw, destroy, setQuality(q) { quality = q; } };
}

export function themeOf(def) {
  const s = SETTINGS[def.setting] || SETTINGS.rain;
  const len = Math.hypot(...s.sunDir);
  return { top: hex(s.sky[0]), fog: hex(s.fog), accent: hex(s.accent), sun: hex(s.sunCol), amb: hex(s.amb), sunDir: s.sunDir.map(v => v / len),
    day: s.day, scape: s.scape, wet: s.wet, rain: s.rain, snow: s.snow, fogK: s.fogK, cut: s.cut, bloom: s.bloom, half: def.width };
}
