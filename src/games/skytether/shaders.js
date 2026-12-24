// All materials draw display-space colour directly, so one post pass can grade the whole picture.
import * as THREE from 'three'
import { SUN, SHADOW_SPAN, HALF, PITCH, STREET, SHORE } from './city.js'

const f = v => v.toFixed(4)

export const COMMON = `
uniform float uTime, uPower, uDetail, uFar, uNight, uRain, uBolt;
uniform sampler2D uShadow;
const vec3 SUNDIR = vec3(${SUN.map(f).join(',')});
// three skies blended by uniforms: golden evening, moonlit night and a storm
#define WEATHER(evening, night, storm) mix(mix(evening, night, uNight), storm, uRain)
#define SUNCOL (WEATHER(vec3(1.18,0.82,0.56), vec3(0.30,0.38,0.62), vec3(0.30,0.33,0.40)) + uBolt*vec3(1.1,1.15,1.35))
#define ZENITH WEATHER(vec3(0.16,0.24,0.47), vec3(0.015,0.025,0.085), vec3(0.11,0.13,0.19))
#define MIDSKY WEATHER(vec3(0.50,0.45,0.68), vec3(0.06,0.08,0.21), vec3(0.22,0.24,0.31))
#define HORIZON WEATHER(vec3(1.0,0.68,0.50), vec3(0.22,0.17,0.36), vec3(0.34,0.34,0.41))
float hash(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y); }
vec3 skyColor(vec3 d){
  float h = clamp(d.y, 0.0, 1.0);
  vec3 c = mix(HORIZON, MIDSKY, smoothstep(0.0, 0.22, h));
  c = mix(c, ZENITH, smoothstep(0.18, 0.75, h));
  float s = max(dot(d, SUNDIR), 0.0);
  c += WEATHER(vec3(1.0,0.55,0.3), vec3(0.25,0.3,0.55), vec3(0.05))*(pow(s, 6.0)*0.28 + pow(s, 64.0)*0.35);
  return c * mix(0.55, 1.0, uPower) + uBolt*vec3(0.35,0.36,0.5);
}
float sunlit(vec3 p){
  vec2 uv = (p.xz + ${f(SHADOW_SPAN / 2)}) / ${f(SHADOW_SPAN)};
  if(uv.x<0.0||uv.y<0.0||uv.x>1.0||uv.y>1.0) return 1.0;
  float h = texture2D(uShadow, uv).r * 255.0;
  return smoothstep(h - 1.4, h + 1.4, p.y);
}
vec3 haze(vec3 c, vec3 world){
  vec3 d = world - cameraPosition; float dist = length(d); d /= max(dist, 0.001);
  float low = mix(1.0, 0.45, clamp(world.y/130.0, 0.0, 1.0));
  float k = 1.0 - exp(-pow(max(dist-40.0, 0.0)/(uFar*(1.0-0.4*uRain)), 1.5)*low*1.3);
  vec3 fog = skyColor(normalize(vec3(d.x, max(d.y, 0.0)*0.35+0.025, d.z)))*0.93;
  return mix(c, fog, clamp(k, 0.0, 1.0));
}
`

export const uniforms = () => ({
  uTime: { value: 0 }, uNight: { value: 0 }, uRain: { value: 0 }, uBolt: { value: 0 }, uPower: { value: 1 }, uDetail: { value: 2 }, uFar: { value: 520 }, uShadow: { value: null },
})

const CITY_VS = `
attribute vec3 col; attribute vec4 info;
varying vec3 vW, vN, vCol; varying vec4 vInfo;
void main(){
  vec4 w = modelMatrix*vec4(position,1.0);
  vW = w.xyz; vN = normal; vCol = col; vInfo = info;
  gl_Position = projectionMatrix*viewMatrix*w;
}`

const CITY_FS = `
varying vec3 vW, vN, vCol; varying vec4 vInfo;
${COMMON}
// Coverage of a window rectangle, softened by distance so far walls don't shimmer.
float pane(vec2 f, vec2 lo, vec2 hi, vec2 w){
  vec2 a = smoothstep(lo-w, lo+w, f) - smoothstep(hi-w, hi+w, f);
  return a.x*a.y;
}
void main(){
  vec3 N = normalize(vN);
  int mat = int(vInfo.x + 0.5);
  float seed = mod(floor(vInfo.y + 0.5), 97.0); vec2 uv = vInfo.zw;   // exact, or the hashes crawl
  vec3 toEye = cameraPosition - vW; float dist = length(toEye); vec3 V = toEye/dist;
  float lit = sunlit(vW + N*1.1);
  float diff = max(dot(N, SUNDIR), 0.0)*lit;
  float ao = N.y > 0.5 ? 1.0 : mix(0.52, 1.0, smoothstep(0.0, 22.0, vW.y));
  vec3 amb = mix(WEATHER(vec3(0.34,0.25,0.27), vec3(0.25,0.20,0.35), vec3(0.24,0.24,0.29)), WEATHER(vec3(0.34,0.40,0.62), vec3(0.27,0.33,0.60), vec3(0.40,0.44,0.56)), N.y*0.5+0.5) * mix(0.6, 1.0, uPower);
  amb += vec3(0.07,0.04,0.02)*max(dot(N.xz, -SUNDIR.xz), 0.0)*(1.0-uNight);
  amb += uBolt*vec3(0.25,0.27,0.34);
  vec3 base = vCol, emit = vec3(0.0);
  float gloss = 0.0;
  vec3 R = reflect(-V, N);
  float fres = pow(1.0 - clamp(dot(N,V), 0.0, 1.0), 4.0);
  float aa = clamp(dist/420.0, 0.0, 0.5);     // beyond this the window grid averages out

  if(mat == 1){                                            // curtain-wall glass
    vec2 c = uv/vec2(2.4, 3.6), id = floor(c), g = fract(c);
    float w = pane(g, vec2(0.05,0.1), vec2(0.95,0.93), vec2(0.015+aa*0.3));
    w = mix(w, 0.8, smoothstep(0.2, 0.5, aa));
    float h = hash(id + seed);
    float on = step(0.83 - 0.3*uNight - 0.12*uRain, h) * uPower;
    vec3 refl = skyColor(normalize(vec3(R.x, abs(R.y)*0.8+0.04, R.z)));
    // the reflected city below the horizon line
    float blocks = step(R.y, 0.05 + 0.22*hash(vec2(floor(atan(R.z,R.x)*9.0), 3.0)));
    refl = mix(refl, vec3(0.13,0.12,0.2), blocks*0.75);
    vec3 glass = mix(base*0.42, refl, 0.30 + 0.62*fres + 0.08*hash(id*1.7+seed));
    glass += vec3(1.0,0.82,0.55)*pow(max(dot(R,SUNDIR),0.0), 90.0)*lit*1.3;
    vec3 frame = base*(amb*1.1 + SUNCOL*diff);
    vec3 warm = mix(vec3(1.0,0.76,0.42), vec3(0.62,0.85,1.0), step(0.93, h))*(0.62+0.3*hash(id+3.0));
    vec3 col = mix(frame, mix(glass, warm, on*0.8), w);
    col *= mix(0.72, 1.0, ao);
    gl_FragColor = vec4(haze(col, vW), 1.0); return;
  }
  if(mat == 2 || mat == 0){                                // brick and stone with punched windows
    bool brick = mat == 2;
    if(dist < 70.0 && uDetail > 1.0){
      vec2 b = (N.y > 0.5 ? vW.xz : uv) * vec2(brick ? 2.2 : 0.55, brick ? 4.5 : 0.9);
      b.x += step(1.0, mod(b.y, 2.0))*0.5;
      vec2 g = fract(b);
      float line = 1.0 - pane(g, vec2(0.04,0.1), vec2(0.96,0.9), vec2(0.04));
      float fade = 1.0 - smoothstep(35.0, 70.0, dist);
      base *= 1.0 + ((hash(floor(b))-0.5)*(brick?0.28:0.1) - line*(brick?0.16:0.12))*fade;
    }
    base *= 0.9 + 0.18*noise((N.y > 0.5 ? vW.xz : uv)*0.23 + seed);
    if(abs(N.y) < 0.5 && seed > 0.5){
      vec2 size = brick ? vec2(3.1, 3.4) : vec2(4.2, 3.5);
      vec2 c = uv/size, id = floor(c), g = fract(c);
      vec2 lo = brick ? vec2(0.26,0.24) : vec2(0.1,0.3), hi = brick ? vec2(0.74,0.8) : vec2(0.9,0.8);
      float ground = step(uv.y, size.y*1.05);
      if(ground > 0.5){ lo = vec2(0.06, 0.05); hi = vec2(0.94, 0.86); }
      float soft = 0.012 + aa*0.35;
      float win = pane(g, lo, hi, vec2(soft));
      float frame = pane(g, lo-0.045, hi+0.045, vec2(soft)) - win;
      float sill = pane(g, vec2(lo.x-0.07, lo.y-0.09), vec2(hi.x+0.07, lo.y-0.03), vec2(soft));
      float h = hash(id + seed);
      float on = step((ground > 0.5 ? 0.45 : 0.8) - 0.24*uNight - 0.1*uRain, h) * uPower;
      vec3 refl = skyColor(normalize(vec3(R.x, abs(R.y)+0.05, R.z)));
      vec3 glass = mix(vec3(0.07,0.09,0.15), refl, 0.22 + 0.55*fres + 0.2*hash(id*2.3));
      glass += vec3(1.0,0.8,0.5)*pow(max(dot(R,SUNDIR),0.0), 60.0)*lit;
      vec3 warm = vec3(1.0,0.74,0.4)*(0.72+0.34*hash(id+9.0));
      warm *= 1.0 - 0.3*step(0.5, fract(g.x*3.0))*step(0.6, hash(id+2.0));   // curtains
      vec3 wall = base*(amb + SUNCOL*diff)*ao;
      wall = mix(wall, wall*1.4+0.04, frame);
      wall = mix(wall, wall*0.55, pane(g, vec2(lo.x-0.07, lo.y-0.17), vec2(hi.x+0.07, lo.y-0.09), vec2(soft))*0.8);
      wall = mix(wall, vec3(0.75,0.7,0.62)*(amb+SUNCOL*diff)*ao, sill);
      vec3 col = mix(wall, mix(glass, warm, on), win);
      col = mix(col, base*(amb+SUNCOL*diff*0.8)*ao*0.9 + warm*on*0.1, smoothstep(0.28, 0.5, aa));
      gl_FragColor = vec4(haze(col, vW), 1.0); return;
    }
  }
  else if(mat == 3){                                       // neon and lamps
    float flick = 1.0 - 0.1*step(0.985, hash(vec2(floor(uTime*9.0), floor(vW.y*0.3+vW.x*0.1))));
    vec3 col = base*(1.18 + 0.2*uNight)*flick + 0.08;
    col = mix(base*(amb+SUNCOL*diff)*0.45, col, uPower);
    gl_FragColor = vec4(haze(col, vW), 1.0); return;
  }
  else if(mat == 4){                                       // roof gravel and seams
    vec2 p = vW.xz;
    if(uDetail > 0.0) base *= 0.82 + 0.36*noise(p*3.1)*(1.0-smoothstep(30.0,90.0,dist)) + 0.18*noise(p*0.19);
    vec2 g = abs(fract(p/4.0)-0.5);
    base *= 1.0 - 0.18*smoothstep(0.485, 0.497, max(g.x,g.y))*(1.0-smoothstep(40.0,120.0,dist));
  }
  else if(mat == 5){                                       // streets
    vec2 p = vW.xz;
    vec2 d = (fract((p + ${f(HALF)})/${f(PITCH)} + 0.5) - 0.5)*${f(PITCH)};
    bool inCity = max(abs(p.x), abs(p.y)) < ${f(HALF + STREET / 2)};
    base *= 0.85 + 0.3*noise(p*0.8);
    if(inCity){
      float half_ = ${f(STREET / 2)};
      vec2 ad = abs(d);
      for(int k=0;k<2;k++){
        float across = k==0 ? ad.x : ad.y, along = k==0 ? p.y : p.x, other = k==0 ? ad.y : ad.x;
        if(across < half_){
          if(other > half_+4.0){
            float mid = 1.0 - smoothstep(0.1,0.16, abs(across-0.3));
            base = mix(base, vec3(0.92,0.68,0.2), mid);
            float lane = (1.0 - smoothstep(0.08,0.14, abs(across-4.4)))*step(fract(along/7.0), 0.55);
            base = mix(base, vec3(0.75), lane);
          } else if(other > half_+0.6){
            float z = step(0.5, fract(across*0.75))*step(other, half_+3.6);
            base = mix(base, vec3(0.78,0.76,0.72), z*0.85);
          }
        }
      }
    } else base = vec3(0.34,0.27,0.22)*(0.8+0.3*step(0.08, fract(p.x*0.7)))*(0.8+0.3*noise(p*0.3));
    float wet = max(smoothstep(0.56, 0.72, noise(p*0.07))*step(1.0, uDetail), uRain*(0.45 + 0.55*smoothstep(0.35, 0.6, noise(p*0.11))));
    gloss = wet*(0.25 + fres*0.7);
    if(uRain > 0.0 && dist < 60.0 && uDetail > 1.0){          // rings where drops land
      vec2 cell = floor(p*2.3), f = fract(p*2.3) - 0.5; float h = hash(cell);
      float age = fract(uTime*1.3 + h*7.0);
      float ring = 1.0 - smoothstep(0.0, 0.09, abs(length(f - (vec2(hash(cell+3.0), hash(cell+5.0))-0.5)*0.4) - age*0.4));
      emit += vec3(0.3,0.36,0.5)*ring*(1.0-age)*step(0.45, hash(cell+9.0))*uRain*max(0.0, 1.0-dist/34.0)*0.4;
    }
    // coloured light from shop signs streaks across wet asphalt
    float hue = hash(floor(p/11.0));
    emit += mix(vec3(1.0,0.35,0.45), vec3(0.2,0.85,0.9), step(0.5, hue))*noise(vec2(p.x*1.7, p.y*0.12))*noise(p*0.09)*wet*max(uNight,uRain)*uPower*0.3;
  }
  else if(mat == 6){                                       // pavement
    vec2 g = fract(vW.xz/2.0);
    base *= (0.86 + 0.22*noise(vW.xz*0.6)) * (1.0 - 0.2*(step(g.x,0.03)+step(g.y,0.03))*(1.0-smoothstep(30.0,70.0,dist)));
  }
  else if(mat == 7){                                       // animated billboards
    vec2 p = uv; float t = uTime*0.5 + seed;
    vec3 a = vCol, b = vCol.gbr;
    float kind = mod(seed, 4.0);
    vec3 col = mix(a*0.25, b*0.55, p.y);
    if(kind < 1.0){ float r = length((p-vec2(0.3,0.5))*vec2(1.8,1.0)); col = mix(col, a*1.2, step(fract(r*4.0 - t), 0.5)*step(r,0.55)); }
    else if(kind < 2.0){ col = mix(col, a*1.25, step(0.5, fract((p.x*2.0+p.y)*3.0 - t))*step(abs(p.y-0.5),0.22)); }
    else if(kind < 3.0){ float wave = 0.5 + 0.2*sin(p.x*9.0 + t*4.0); col = mix(col, vec3(1.0,0.95,0.85), 1.0-smoothstep(0.03,0.06,abs(p.y-wave))); }
    else { vec2 c = floor(p*vec2(12.0,6.0)); col = mix(col, a*1.2, step(0.62, hash(c + floor(t*1.5)))*step(0.2,p.y)*step(p.y,0.8)); }
    float bars = step(0.12,p.y)*step(p.y,0.24)*step(0.35, hash(floor(vec2(p.x*22.0, seed))))*step(0.08,p.x)*step(p.x,0.92);
    col = mix(col, vec3(1.0), bars);
    col *= 0.92 + 0.08*sin(p.y*220.0);
    gl_FragColor = vec4(haze(mix(col*0.2, col, uPower), vW), 1.0); return;
  }
  else if(mat == 8){ gloss = 0.18 + 0.3*fres; }
  else if(mat == 9){ base *= 0.7 + 0.6*noise(vW.xz*1.7 + vW.y); diff = diff*0.8 + 0.2*lit; }

  vec3 col = base*(amb + SUNCOL*diff)*ao;
  if(uRain > 0.0 && (mat == 4 || mat == 6)) gloss = max(gloss, uRain*(0.15 + fres*0.6));
  if(gloss > 0.0){
    col = mix(col, skyColor(normalize(vec3(R.x, abs(R.y), R.z))), gloss*0.6);
    col += SUNCOL*pow(max(dot(R,SUNDIR),0.0), 40.0)*lit*gloss;
  }
  // street lamps pool warm light on the ground
  if(N.y > 0.5 && vW.y < 1.0 && uPower > 0.0){
    vec2 q = (fract((vW.xz + ${f(HALF)})/${f(PITCH)} + 0.5) - 0.5)*${f(PITCH)};
    vec2 c = abs(q) - ${f(STREET / 2)};
    col += vec3(1.0,0.62,0.28)*0.16*uPower*(1.0 - smoothstep(0.0, 9.0, length(c+vec2(-0.5))))*(1.0-lit*0.6);
  }
  gl_FragColor = vec4(haze(col + emit, vW), 1.0);
}`

const SKY_VS = `
varying vec3 vDir;
void main(){ vDir = position; vec4 p = projectionMatrix*viewMatrix*vec4(position + cameraPosition, 1.0); gl_Position = p.xyww; }`

const SKY_FS = `
varying vec3 vDir;
${COMMON}
float fbm(vec2 p){ return noise(p)*0.55 + noise(p*2.1+7.0)*0.3 + noise(p*4.3+3.0)*0.15; }
void main(){
  vec3 d = normalize(vDir);
  vec3 col = skyColor(d);
  float s = max(dot(d, SUNDIR), 0.0);
  col = mix(col, WEATHER(vec3(1.15,0.92,0.7), vec3(0.93,0.95,1.1), col), smoothstep(0.9994, 0.9997, s));
  if(uNight > 0.0 && d.y > 0.05){
    vec2 sp = vec2(atan(d.z,d.x)*130.0, d.y*190.0); vec2 id = floor(sp);
    float star = step(0.985, hash(id))*smoothstep(0.35, 0.05, length(fract(sp)-0.5));
    col += star*uNight*(1.0-uRain)*(0.6+0.4*sin(uTime*2.0+hash(id+1.0)*30.0))*smoothstep(0.05,0.25,d.y);
  }
  if(d.y > 0.02){
    vec2 p = d.xz/(d.y+0.18);
    float c = fbm(p*1.3 + vec2(uTime*0.006, 0.0));
    if(uDetail > 1.0) c = c*0.75 + fbm(p*4.0 - uTime*0.008)*0.25;
    float cover = smoothstep(0.5 - 0.3*uRain, 0.74 - 0.15*uRain, c)*smoothstep(0.02, 0.12, d.y);
    vec3 cloud = mix(vec3(0.55,0.36,0.55), vec3(1.0,0.72,0.55), clamp(1.4*pow(s,2.0) + (0.62-c), 0.0, 1.0));
    cloud = WEATHER(cloud, cloud*vec3(0.18,0.2,0.38), vec3(0.14,0.16,0.22) + c*0.22) + uBolt*vec3(0.6)*c;
    col = mix(col, cloud*mix(0.55,1.0,uPower), cover*0.85);
  }
  // far shore: hills and towers across the water
  float az = atan(d.z, d.x);
  float hill = 0.018 + 0.022*noise(vec2(az*7.0, 1.0));
  for(int k=0;k<2;k++){
    float fk = float(k), x = az*(46.0+fk*31.0), id = floor(x);
    float top = hill*(1.0-fk*0.4) + step(0.55, hash(vec2(id, 9.0+fk)))*0.045*hash(vec2(id, 2.0+fk))*(1.0-fk*0.5);
    if(d.y < top){
      vec3 land = mix(HORIZON, vec3(0.24,0.2,0.38), 0.45+0.3*fk)*mix(0.55,1.0,uPower);
      vec2 w = vec2(fract(x)*4.0, d.y*330.0);
      float on = step(0.83 - 0.25*uNight, hash(floor(w)+id+fk*31.0))*step(0.3, fract(w.x))*step(0.4, fract(w.y))*uPower;
      col = mix(land, vec3(1.0,0.8,0.5), on*0.55);
    }
  }
  gl_FragColor = vec4(col, 1.0);
}`

const WATER_FS = `
varying vec3 vW;
${COMMON}
void main(){
  if(max(abs(vW.x), abs(vW.z)) < ${f(SHORE - 0.5)}) discard;
  vec3 V = normalize(cameraPosition - vW);
  vec2 p = vW.xz*0.11;
  vec2 g = vec2(noise(p + uTime*0.35) - noise(p*1.7 - uTime*0.28), noise(p.yx*1.3 + uTime*0.31) - noise(p*2.3 + 5.0 - uTime*0.4));
  vec3 n = normalize(vec3(g.x*0.35, 1.0, g.y*0.35));
  vec3 R = reflect(-V, n); R.y = abs(R.y);
  float fres = 0.12 + 0.88*pow(1.0 - clamp(dot(n,V),0.0,1.0), 4.0);
  vec3 col = mix(vec3(0.05,0.13,0.2)*(1.0-0.6*uNight), skyColor(R), fres);
  col += WEATHER(vec3(1.0,0.68,0.4), vec3(0.5,0.6,0.9), vec3(0.0))*pow(max(dot(R,SUNDIR),0.0), 130.0)*1.8;
  gl_FragColor = vec4(haze(col, vW), 1.0);
}`
const WATER_VS = `varying vec3 vW; void main(){ vec4 w = modelMatrix*vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`

// People, vehicles, drones: vertex colour times instance tint, lit like the city, with a rim light.
const BODY_VS = `
attribute vec3 col; attribute float glow;
varying vec3 vW, vN, vCol; varying float vGlow, vFlash;
void main(){
  vec4 p = vec4(position,1.0); vec3 n = normal; vec3 tint = vec3(1.0); vFlash = 0.0;
  #ifdef USE_INSTANCING
    p = instanceMatrix*p; n = mat3(instanceMatrix)*n;
  #endif
  #ifdef USE_INSTANCING_COLOR
    tint = instanceColor;
    if(tint.r > 3.0){ vFlash = 1.0; tint -= 4.0; }
  #endif
  vec4 w = modelMatrix*p;
  vW = w.xyz; vN = normalize(mat3(modelMatrix)*n); vCol = col*mix(tint, vec3(1.0), step(0.5, glow)); vGlow = glow;
  gl_Position = projectionMatrix*viewMatrix*w;
}`
const BODY_FS = `
uniform float uFlash;
varying vec3 vW, vN, vCol; varying float vGlow, vFlash;
${COMMON}
void main(){
  vec3 N = normalize(vN), V = normalize(cameraPosition - vW);
  float lit = sunlit(vW);
  float wrap_ = clamp((dot(N,SUNDIR)+0.25)/1.25, 0.0, 1.0);
  vec3 amb = mix(WEATHER(vec3(0.45,0.34,0.36), vec3(0.34,0.27,0.45), vec3(0.36,0.36,0.42)), WEATHER(vec3(0.50,0.55,0.80), vec3(0.42,0.5,0.82), vec3(0.52,0.57,0.7)), N.y*0.5+0.5) + uBolt*0.3;
  vec3 col = vCol*(amb + SUNCOL*wrap_*lit);
  float rim = pow(1.0 - clamp(dot(N,V),0.0,1.0), 2.6);
  col += mix(vec3(0.35,0.45,0.85), vec3(1.0,0.66,0.4), clamp(dot(N,SUNDIR)*lit+0.3,0.0,1.0))*rim*0.55;
  col += SUNCOL*pow(max(dot(reflect(-V,N),SUNDIR),0.0), 18.0)*lit*0.25;
  if(vGlow > 0.5) col = vCol*1.25;
  col = mix(col, vec3(1.6,1.5,1.4), max(vFlash, uFlash)*0.8);
  gl_FragColor = vec4(haze(col, vW), 1.0);
}`

export function makeMaterials(shared) {
  const make = (vs, fs, extra = {}, opts = {}) => new THREE.ShaderMaterial({ vertexShader: vs, fragmentShader: fs, uniforms: { ...shared, ...extra }, ...opts })
  return {
    city: make(CITY_VS, CITY_FS),
    sky: make(SKY_VS, SKY_FS, {}, { side: THREE.BackSide, depthWrite: false }),
    water: make(WATER_VS, WATER_FS),
    body: () => make(BODY_VS, BODY_FS, { uFlash: { value: 0 } }),
  }
}
