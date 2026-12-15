"use client";
// Snow Globe by Louis Studios.
// 402 more hand-made React components at https://studios.lou15.com/?ref=21st-code
import * as React from "react";

/* Snow Globe by Louis Studios. A glass snow globe on a stone base, ray traced in WebGL2.
   Drag to turn it, flick or press Space to shake it: the snow lifts in a vortex and settles. */

export interface SnowGlobeProps {
  /** Text printed in gold on the black band of the base, for example a date, a name or a short greeting. */
  label?: string;
  /** Number of flakes that rest on the snow and lift when the globe is shaken. */
  flakes?: number;
  /** Number of flakes that keep drifting down while the globe is at rest. */
  drift?: number;
  /** How hard a tap, Space, Enter or `trigger` shakes the globe, from 0.2 to 1.5. */
  strength?: number;
  /** Change this number to shake the globe from code, for example when a reward is unlocked. */
  trigger?: number;
  /** Plays a looping demo: the globe is turned left and right, then shaken, every 12 seconds. It pauses while someone interacts. Defaults to false. */
  demo?: boolean;
  /** Lets a phone shake the globe with device motion where the browser allows it (iOS asks for permission on the first tap). Defaults to false. */
  deviceMotion?: boolean;
  /** Aura: teto da resolução da tela (telas muito finas pesam no celular). */
  maxDpr?: number;
  /** Aura: balanço leve em repouso. Desligado, a cena só é recalculada quando alguém mexe no globo. */
  sway?: boolean;
  /** Called when a shake starts, with its strength. */
  onShake?: (strength: number) => void;
  /** Called once the snow has settled after a shake. */
  onSettle?: () => void;
  /** Wall colour of the backdrop behind the globe. */
  background?: string;
  /** Floor colour the globe stands on. */
  floor?: string;
  /** Colour of the snow mound and the flakes. */
  snowColor?: string;
  /** Wall colour of the little cabin inside the globe. */
  cabinColor?: string;
  /** Colour of the cabin door. */
  doorColor?: string;
  /** Warm light in the cabin windows. */
  glowColor?: string;
  /** Colour of the pine trees. */
  pineColor?: string;
  /** Colour of the band around the base. */
  bandColor?: string;
  /** Colour of the printed text on the band. */
  accent?: string;
  /** Main colour of the stone base. */
  baseColor?: string;
  /** Colour of the veins in the stone base. */
  veinColor?: string;
  /** Font stack of the band text. */
  font?: string;
  /** Accessible name of the globe for screen readers. */
  ariaLabel?: string;
  /** Extra class name on the root element. */
  className?: string;
  /** Inline style on the root element. */
  style?: React.CSSProperties;
}

/* ---------------------------------------------------------------- scene constants (R = sphere radius = 1) */
const BAND_TOP = -0.777;
const MARBLE_BOT = -1.364;
const R_IN = 0.945;
const ELEV = (7 * Math.PI) / 180;
const DIST = 14;
const OBJ_TOP = -1.02; // screen units below the sphere centre (s grows downward)
const OBJ_BOT = 1.58;
const OBJ_W = 2.06;
const FILL = 0.8;
const LOOP = 12;
const TRIM = "#f2ece2";
const TRUNK = "#6b4532";
const FONT = '"SF Pro Text", -apple-system, BlinkMacSystemFont, "Helvetica Neue", Helvetica, Arial, sans-serif';

type V3 = [number, number, number];

function snowH(x: number, z: number) {
  const r2 = x * x + z * z;
  return -0.537 - 0.25 * r2 + 0.014 * Math.sin(x * 7 + 1.3) * Math.sin(z * 6 + 0.4) + 0.007 * Math.sin(x * 13 + 2) * Math.sin(z * 11 - 1);
}

function mulberry32(a: number) {
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

let colorCtx: CanvasRenderingContext2D | null = null;
function parseColor(c: string, fallback: string): V3 {
  if (typeof document === "undefined") return [1, 1, 1];
  if (!colorCtx) colorCtx = document.createElement("canvas").getContext("2d");
  const ctx = colorCtx;
  let s = fallback;
  if (ctx) {
    ctx.fillStyle = fallback;
    ctx.fillStyle = c || fallback;
    s = String(ctx.fillStyle);
  }
  let r = 255, g = 255, b = 255;
  if (s[0] === "#") {
    r = parseInt(s.slice(1, 3), 16);
    g = parseInt(s.slice(3, 5), 16);
    b = parseInt(s.slice(5, 7), 16);
  } else {
    const m = s.match(/[\d.]+/g);
    if (m) {
      r = +m[0];
      g = +m[1];
      b = +m[2];
    }
  }
  const lin = (v: number) => Math.pow(v / 255, 2.2);
  return [lin(r), lin(g), lin(b)];
}

/* ---------------------------------------------------------------- shaders */
const COMMON = `#version 300 es
precision highp float;
uniform vec2 uRes; uniform vec2 uC; uniform float uK; uniform float uD;
uniform vec3 uCam; uniform vec3 uFw; uniform vec3 uRt; uniform vec3 uUp;
uniform mat3 uToL; uniform mat3 uToW; uniform vec3 uPiv;
uniform vec3 uWall; uniform vec3 uFloor;
#define BT -0.777
#define BB -0.978
#define BR 0.69
#define MB -1.364
#define MR 0.898
#define RI 0.945
vec3 camRay(vec2 fc){ vec2 q=(fc-uC)/uK; return normalize(uFw*uD+uRt*q.x+uUp*q.y); }
vec2 iSph(vec3 ro, vec3 rd, float r){ float b=dot(ro,rd); float c=dot(ro,ro)-r*r; float h=b*b-c; if(h<0.0) return vec2(1e9,-1e9); h=sqrt(h); return vec2(-b-h,-b+h); }
vec3 env(vec3 d){
  vec3 c = mix(uFloor*0.72, uWall*1.04, smoothstep(-0.32, 0.4, d.y));
  vec3 W = normalize(vec3(-0.753, 0.617, -0.229));
  vec3 wx = normalize(cross(W, vec3(0.0,1.0,0.0)));
  vec3 wy = cross(wx, W);
  float cw = dot(d, W);
  if (cw > 0.2) {
    vec2 uv = vec2(dot(d, wx), dot(d, wy))/cw;
    float box = smoothstep(0.25, 0.18, abs(uv.x)) * smoothstep(0.20, 0.13, abs(uv.y - 0.02));
    float mull = mix(1.0, smoothstep(0.004, 0.02, abs(uv.x + 0.02)) * smoothstep(0.004, 0.02, abs(uv.y + 0.01)), 0.8);
    c += vec3(1.0, 0.985, 0.96) * box * mull * 3.6;
  }
  return c;
}
float unpack16(vec2 v){ return (floor(v.x*255.0+0.5)*256.0 + floor(v.y*255.0+0.5))/65535.0; }
vec3 toLin(vec3 c){ return pow(max(c,0.0), vec3(2.2)); }
vec3 toSrgb(vec3 c){ return pow(max(c,0.0), vec3(1.0/2.2)); }
`;

const VERT_FULL = `#version 300 es
in vec2 aPos; void main(){ gl_Position = vec4(aPos, 0.0, 1.0); }`;

const FRAG_SCENE = COMMON + `
uniform vec3 uL;
uniform vec3 uSnow; uniform vec3 uCabin; uniform vec3 uDoor; uniform vec3 uGlow; uniform vec3 uPine;
uniform vec3 uBand; uniform vec3 uGold; uniform vec3 uMarble; uniform vec3 uVein; uniform vec3 uTrim; uniform vec3 uTrunk;
uniform sampler2D uText;
layout(location=0) out vec4 oCol;
layout(location=1) out vec4 oDep;

float hash31(vec3 p){ p=fract(p*0.3183099+0.1); p*=17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float noise3(vec3 x){ vec3 i=floor(x); vec3 f=fract(x); f=f*f*(3.0-2.0*f);
  return mix(mix(mix(hash31(i),hash31(i+vec3(1,0,0)),f.x),mix(hash31(i+vec3(0,1,0)),hash31(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(hash31(i+vec3(0,0,1)),hash31(i+vec3(1,0,1)),f.x),mix(hash31(i+vec3(0,1,1)),hash31(i+vec3(1,1,1)),f.x),f.y),f.z); }
float fbm(vec3 p){ float a=0.5, s=0.0; for(int i=0;i<4;i++){ s+=a*noise3(p); p=p*2.03+1.7; a*=0.5; } return s; }

/* ---------------- background (screen space, R units from the sphere centre) */
vec3 bgCol(vec2 q){
  float s = -q.y;
  vec3 wall = uWall * mix(0.885, 1.0, smoothstep(-2.3, -1.0, s));
  vec3 flo = uFloor * mix(1.035, 0.975, smoothstep(0.2, 1.15, s));
  float hz = smoothstep(0.04, 0.34, s);
  vec3 c = mix(wall, flo, hz);
  c *= 1.0 - 0.05*hz*clamp(q.x*0.45 + 0.35, 0.0, 1.0);
  vec2 e = vec2(q.x/0.93, (s - 1.318)/0.232);
  float de = length(e) - 1.0;
  float contact = 1.0 - 0.5*exp(-max(de,0.0)*9.0);
  vec2 cs = vec2((q.x - 0.55)/1.15, (s - 1.24)/0.36);
  float castS = 1.0 - 0.36*smoothstep(1.3, 0.1, length(cs));
  c *= mix(1.0, contact*castS, hz);
  return c;
}

/* ---------------- base: black band + stone */
float sdRCyl(vec3 p, float r, float y0, float y1, float rr){
  vec2 d = vec2(length(p.xz) - r + rr, abs(p.y - 0.5*(y0+y1)) - 0.5*(y1-y0) + rr);
  return min(max(d.x,d.y),0.0) + length(max(d,0.0)) - rr;
}
vec2 mapBase(vec3 p){
  float m = sdRCyl(p, MR, MB, BB, 0.135);
  float b = sdRCyl(p, BR, BB - 0.03, BT, 0.008);
  return b < m ? vec2(b, 1.0) : vec2(m, 2.0);
}
vec3 nBase(vec3 p){ vec2 e=vec2(0.0007,-0.0007);
  return normalize(e.xyy*mapBase(p+e.xyy).x + e.yyx*mapBase(p+e.yyx).x + e.yxy*mapBase(p+e.yxy).x + e.xxx*mapBase(p+e.xxx).x); }
vec2 iCyl(vec3 ro, vec3 rd, float r, float y0, float y1){
  float a = dot(rd.xz, rd.xz); float b = dot(ro.xz, rd.xz); float c = dot(ro.xz, ro.xz) - r*r;
  float h = b*b - a*c; if (h < 0.0) return vec2(1e9,-1e9); h = sqrt(h);
  float tn = (-b-h)/a, tf = (-b+h)/a;
  float t0 = (y0-ro.y)/rd.y, t1 = (y1-ro.y)/rd.y; if (t0 > t1){ float s=t0; t0=t1; t1=s; }
  return vec2(max(tn,t0), min(tf,t1));
}
float veins(vec3 p){
  float w = fbm(p*1.5 + 3.1);
  float band = sin((p.x*0.9 + p.y*2.0 + p.z*0.6)*3.0 + w*5.0);
  float soft = smoothstep(0.35, 1.0, band)*0.68;
  float w2 = fbm(p*3.3 + 7.0);
  float line = 1.0 - smoothstep(0.0, 0.07, abs(sin((p.x*-0.7 + p.y*2.4 + p.z*0.9)*2.6 + w2*4.0)));
  line *= smoothstep(0.46, 0.68, fbm(p*1.1 + 2.0))*0.95;
  return clamp(soft + line, 0.0, 1.0);
}
vec3 shadeBase(vec3 p, vec3 rd, float mat){
  vec3 n = nBase(p);
  vec3 r = reflect(rd, n);
  float cosv = clamp(-dot(rd, n), 0.0, 1.0);
  float fr = 0.04 + 0.96*pow(1.0 - cosv, 5.0);
  float ndl = dot(n, uL);
  vec3 envr = env(uToW*r);
  if (mat < 1.5) {
    float dif = clamp((ndl + 0.3)/1.3, 0.0, 1.0);
    vec3 c = uBand*(0.35 + 0.9*dif) + envr*fr*0.85;
    float ang = atan(p.x, p.z);
    float u = 0.5 + ang/3.14159265;
    float v = (BT - p.y)/(BT - BB);
    float lod = max(0.0, log2(972.0/uK));
    float tx = (abs(n.y) < 0.6 && v > 0.0 && v < 1.0 && abs(ang) < 1.55) ? textureLod(uText, vec2(u, v), lod).a : 0.0;
    vec3 gold = uGold*(0.5 + 0.75*clamp((ndl+0.5)/1.5,0.0,1.0)) + uGold*envr*0.22;
    return mix(c, gold, tx);
  }
  float vn = veins(p);
  vec3 alb = mix(uMarble, uVein, vn);
  float dif = clamp((ndl + 0.6)/1.6, 0.0, 1.0);
  float rr = length(p.xz);
  float ao = 1.0 - 0.45*smoothstep(0.06, 0.0, rr - BR)*smoothstep(BB - 0.05, BB + 0.005, p.y);
  ao *= 1.0 - 0.25*smoothstep(MB + 0.08, MB, p.y);
  vec3 c = alb*(0.36 + 0.72*dif)*ao;
  c += envr*fr*0.35;
  return c;
}

/* ---------------- interior: snow, cabin, pines */
float sdBox(vec3 p, vec3 b, float r){ vec3 q = abs(p) - b + r; return length(max(q,0.0)) + min(max(q.x,max(q.y,q.z)),0.0) - r; }
float sdCone(vec3 p, float h, float r1, float r2){
  vec2 q = vec2(length(p.xz), p.y);
  vec2 k1 = vec2(r2, h); vec2 k2 = vec2(r2 - r1, 2.0*h);
  vec2 ca = vec2(q.x - min(q.x, (q.y < 0.0) ? r1 : r2), abs(q.y) - h);
  vec2 cb = q - k1 + k2*clamp(dot(k1 - q, k2)/dot(k2,k2), 0.0, 1.0);
  float s = (cb.x < 0.0 && ca.y < 0.0) ? -1.0 : 1.0;
  return s*sqrt(min(dot(ca,ca), dot(cb,cb)));
}
float snowH(vec2 xz){
  float r2 = dot(xz, xz);
  return -0.537 - 0.25*r2 + 0.014*sin(xz.x*7.0 + 1.3)*sin(xz.y*6.0 + 0.4) + 0.007*sin(xz.x*13.0 + 2.0)*sin(xz.y*11.0 - 1.0);
}
// pines: base position, height, width factor
const vec3 P0 = vec3(-0.07, -0.63, -0.26); const float H0 = 1.05; const float W0 = 0.74;
const vec3 P1 = vec3(-0.43, -0.67, 0.13); const float H1 = 0.62; const float W1 = 0.80;
const vec3 P2 = vec3(0.41, -0.66, 0.03); const float H2 = 0.70; const float W2 = 0.80;
const vec3 CAB = vec3(0.03, 0.0, 0.09);
float pineD(vec3 p, float H, float w, out float trunkD){
  vec2 dd = vec2(length(p.xz) - 0.055*H, abs(p.y - 0.08*H) - 0.08*H);
  trunkD = min(max(dd.x,dd.y),0.0) + length(max(dd,0.0)) - 0.006;
  float t1 = sdCone(p - vec3(0.0, 0.30*H, 0.0), 0.19*H, 0.36*H*w, 0.03*H) - 0.012;
  float t2 = sdCone(p - vec3(0.0, 0.55*H, 0.0), 0.19*H, 0.28*H*w, 0.025*H) - 0.012;
  float t3 = sdCone(p - vec3(0.0, 0.80*H, 0.0), 0.20*H, 0.19*H*w, 0.012*H) - 0.01;
  return min(trunkD, min(t1, min(t2, t3)));
}
float roofSlab(vec2 xy, float z, float s, out float nloc){
  vec2 A = vec2(0.0, -0.095); vec2 E = vec2(s*0.222, -0.405);
  vec2 t = normalize(E - A); vec2 n = vec2(-t.y, t.x)*s; if (n.y < 0.0) n = -n;
  vec2 C = 0.5*(A + E) + n*0.022;
  vec2 d = xy - C;
  vec3 lp = vec3(dot(d, t), dot(d, n), z);
  nloc = lp.y;
  return sdBox(lp, vec3(0.205, 0.03, 0.178), 0.024);
}
// cabin, returns distance and material
vec2 cabin(vec3 p){
  vec3 c = p - CAB;
  float bound = sdBox(c - vec3(0.0, -0.33, 0.0), vec3(0.25, 0.30, 0.22), 0.0);
  if (bound > 0.05) return vec2(bound, 0.0);
  vec2 res = vec2(sdBox(c - vec3(0.0, -0.50, 0.0), vec3(0.165, 0.135, 0.14), 0.016), 2.0);
  vec3 g = c - vec3(0.0, -0.37, 0.0);
  float gable = max(max(abs(g.z) - 0.136, -g.y), abs(g.x)*0.81 + g.y*0.586 - 0.134);
  if (gable < res.x) res = vec2(gable, 2.0);
  float nl;
  float r1 = roofSlab(c.xy, c.z, 1.0, nl);
  if (r1 < res.x) res = vec2(r1, nl < -0.012 ? 10.0 : 3.0);
  float r2 = roofSlab(c.xy, c.z, -1.0, nl);
  if (r2 < res.x) res = vec2(r2, nl < -0.012 ? 10.0 : 3.0);
  float ch = sdBox(c - vec3(0.095, -0.17, -0.05), vec3(0.03, 0.075, 0.03), 0.008);
  if (ch < res.x) res = vec2(ch, 9.0);
  float cap = sdBox(c - vec3(0.095, -0.092, -0.05), vec3(0.038, 0.014, 0.038), 0.012);
  if (cap < res.x) res = vec2(cap, 3.0);
  float door = sdBox(c - vec3(0.0, -0.555, 0.142), vec3(0.046, 0.078, 0.012), 0.01);
  if (door < res.x) res = vec2(door, 4.0);
  vec3 wq = vec3(abs(c.x) - 0.108, c.y + 0.47, c.z - 0.142);
  float wf = sdBox(wq, vec3(0.042, 0.044, 0.008), 0.006);
  if (wf < res.x) res = vec2(wf, 6.0);
  float wg = sdBox(wq - vec3(0.0, 0.0, 0.006), vec3(0.031, 0.033, 0.006), 0.004);
  if (wg < res.x) res = vec2(wg, 5.0);
  vec3 rq = vec3(c.x, c.y + 0.262, c.z - 0.137);
  float rw = max(length(rq.xy) - 0.042, abs(rq.z) - 0.008);
  if (rw < res.x) res = vec2(rw, 6.0);
  float rg = max(length(rq.xy) - 0.03, abs(rq.z - 0.006) - 0.006);
  if (rg < res.x) res = vec2(rg, 5.0);
  return res;
}
vec2 mapIn(vec3 p){
  vec2 res = vec2(max(length(p) - RI, (p.y - snowH(p.xz))*0.8), 1.0);
  vec2 cb = cabin(p);
  if (cb.x < res.x) res = cb;
  float td;
  vec3 q0 = p - P0;
  float b0 = max(length(q0.xz) - 0.33, max(q0.y - H0 - 0.03, -q0.y - 0.1));
  if (b0 < 0.03) { float d = pineD(q0, H0, W0, td); if (d < res.x) res = vec2(d, td <= d + 1e-4 ? 8.0 : 7.0); } else res.x = min(res.x, b0);
  vec3 q1 = p - P1;
  float b1 = max(length(q1.xz) - 0.23, max(q1.y - H1 - 0.03, -q1.y - 0.1));
  if (b1 < 0.03) { float d = pineD(q1, H1, W1, td); if (d < res.x) res = vec2(d, td <= d + 1e-4 ? 8.0 : 7.0); } else res.x = min(res.x, b1);
  vec3 q2 = p - P2;
  float b2 = max(length(q2.xz) - 0.25, max(q2.y - H2 - 0.03, -q2.y - 0.1));
  if (b2 < 0.03) { float d = pineD(q2, H2, W2, td); if (d < res.x) res = vec2(d, td <= d + 1e-4 ? 8.0 : 7.0); } else res.x = min(res.x, b2);
  return res;
}
vec3 nIn(vec3 p){ vec2 e=vec2(0.0009,-0.0009);
  return normalize(e.xyy*mapIn(p+e.xyy).x + e.yyx*mapIn(p+e.yyx).x + e.yxy*mapIn(p+e.yxy).x + e.xxx*mapIn(p+e.xxx).x); }
float shadowIn(vec3 ro, vec3 rd){
  float res = 1.0; float t = 0.015;
  for (int i = 0; i < 36; i++) {
    vec3 p = ro + rd*t;
    if (dot(p,p) > RI*RI) break;
    float h = mapIn(p).x;
    res = min(res, 7.0*h/t);
    t += clamp(h, 0.008, 0.07);
    if (res < 0.02) break;
  }
  return clamp(res, 0.0, 1.0);
}
float aoIn(vec3 p, vec3 n){
  float o = 0.0, s = 1.0;
  for (int i = 1; i <= 4; i++) { float h = 0.025*float(i); o += (h - mapIn(p + n*h).x)*s; s *= 0.7; }
  return clamp(1.0 - 2.6*o, 0.0, 1.0);
}
float tierMask(vec3 q, float H){
  // snow caps on the upper part of each tier of a pine
  float ang = atan(q.z, q.x);
  float m = 0.0;
  for (int i = 0; i < 3; i++) {
    float yb = H*(0.11 + 0.25*float(i)); float yt = H*(0.49 + 0.255*float(i));
    float rel = (q.y - yb)/(yt - yb);
    float edge = 0.66 + 0.06*sin(ang*7.0 + float(i)*1.9) + 0.03*sin(ang*13.0 + float(i)*0.7);
    m = max(m, smoothstep(edge - 0.02, edge + 0.02, rel)*step(rel, 1.05));
  }
  return m;
}
vec3 inBg(vec3 pe){
  float y = pe.y;
  vec3 top = uWall*0.77; vec3 mid = uFloor*0.50; vec3 bot = uFloor*0.48;
  vec3 c = mix(bot, mid, smoothstep(-0.55, 0.05, y));
  c = mix(c, top, smoothstep(0.05, 0.95, y));
  return c;
}
vec3 shadeIn(vec3 p, vec3 rd, float mat){
  vec3 n = nIn(p);
  float sh = shadowIn(p + n*0.006, uL);
  float ao = aoIn(p, n);
  float ndl = dot(n, uL);
  vec3 sky = uWall*1.0; vec3 gnd = uSnow*0.62;
  vec3 amb = mix(gnd, sky, 0.5 + 0.5*n.y)*ao;
  vec3 key = vec3(1.0, 0.97, 0.92);
  vec3 alb; float wrap = 0.45; float em = 0.0; float spec = 0.0;
  if (mat < 1.5) {
    alb = uSnow; wrap = 0.9;
  } else if (mat < 2.5) {
    vec3 c = p - CAB;
    float plank = smoothstep(0.0, 0.18, abs(fract((c.y + 0.6)*30.0) - 0.5));
    alb = uCabin*(0.86 + 0.14*plank);
  } else if (mat < 3.5) {
    alb = uSnow; wrap = 0.6;
  } else if (mat < 4.5) {
    alb = uDoor; spec = 0.15;
  } else if (mat < 5.5) {
    vec3 c = p - CAB;
    alb = uGlow; em = 1.0;
    vec2 wq = vec2(abs(c.x) - 0.108, c.y + 0.47);
    float mull = (abs(c.y + 0.262) < 0.05) ? 1.0 : smoothstep(0.003, 0.007, abs(wq.x))*smoothstep(0.003, 0.007, abs(wq.y));
    em *= mull; alb = mix(uTrim, uGlow, mull);
  } else if (mat < 6.5) {
    alb = uTrim;
  } else if (mat < 7.5) {
    vec3 q; float H;
    float d0 = length((p - P0).xz) - 0.3*W0*H0; float d1 = length((p - P1).xz) - 0.3*W1*H1; float d2 = length((p - P2).xz) - 0.3*W2*H2;
    if (d0 < d1 && d0 < d2) { q = p - P0; H = H0; } else if (d1 < d2) { q = p - P1; H = H1; } else { q = p - P2; H = H2; }
    float sm = tierMask(q, H);
    alb = mix(uPine*(0.9 + 0.2*noise3(p*40.0)), uSnow, sm);
    wrap = mix(0.45, 0.6, sm);
  } else if (mat < 8.5) {
    alb = uTrunk;
  } else if (mat < 9.5) {
    alb = uCabin*0.72;
  } else {
    alb = uTrunk*0.8;
  }
  float dif = clamp((ndl + wrap)/(1.0 + wrap), 0.0, 1.0)*mix(0.25, 1.0, sh);
  vec3 col = alb*(key*dif*0.92 + amb*(mat < 1.5 ? 0.55 : 0.42));
  if (mat < 1.5 || (mat > 2.5 && mat < 3.5)) {
    col *= mix(vec3(0.80, 0.85, 0.95), vec3(1.0), smoothstep(0.0, 0.7, dif));
    float g = hash31(floor(p*260.0));
    col += vec3(0.9)*step(0.985, g)*smoothstep(0.2, 0.8, dif)*0.6;
  }
  vec3 h = normalize(uL - rd);
  col += key*pow(clamp(dot(n, h), 0.0, 1.0), 40.0)*(0.06 + spec)*sh;
  col += uGlow*em*1.6;
  return col;
}

void main(){
  vec2 q = (gl_FragCoord.xy - uC)/uK;
  vec3 rd = camRay(gl_FragCoord.xy);
  vec3 ro = uCam;
  vec3 rol = uToL*(ro - uPiv) + uPiv;
  vec3 rdl = uToL*rd;
  vec3 col = bgCol(q);
  float depth = 1.0; float mask = 0.0;
  float tb = 1e9; float bm = 0.0;
  vec2 cy = iCyl(rol, rdl, MR + 0.005, MB - 0.005, BT + 0.005);
  if (cy.x < cy.y) {
    float t = max(cy.x, 0.0);
    for (int i = 0; i < 64; i++) {
      vec2 h = mapBase(rol + rdl*t);
      if (h.x < 0.0004) { tb = t; bm = h.y; break; }
      t += h.x;
      if (t > cy.y) break;
    }
  }
  vec2 so = iSph(rol, rdl, 1.0);
  bool front = so.x < so.y && so.x > 0.0 && (rol + rdl*so.x).y > BT;
  if (tb < 1e8 && (!front || tb < so.x)) {
    col = shadeBase(rol + rdl*tb, rdl, bm);
    depth = (tb - (uD - 1.6))/3.2;
  } else if (front) {
    vec2 si = iSph(rol, rdl, RI);
    if (si.x < si.y) {
      mask = 1.0;
      float t = si.x; float hitm = -1.0;
      for (int i = 0; i < 110; i++) {
        vec2 h = mapIn(rol + rdl*t);
        if (h.x < 0.0006) { hitm = h.y; break; }
        t += h.x*0.9;
        if (t > si.y) break;
      }
      vec3 hz = inBg(rol + rdl*si.y);
      if (hitm > 0.0) {
        vec3 c = shadeIn(rol + rdl*t, rdl, hitm);
        col = mix(c, hz, hitm < 1.5 ? 0.05 : 0.12);
        depth = (t - (uD - 1.6))/3.2;
      } else {
        col = hz;
        depth = (si.y - (uD - 1.6))/3.2;
      }
    } else {
      if (tb < 1e8) col = shadeBase(rol + rdl*tb, rdl, bm);
      vec3 ph = rol + rdl*so.x;
      vec3 rr = refract(rdl, ph, 0.72);
      vec2 sr = iSph(ph, rr, RI);
      if (sr.x < sr.y && sr.y > 0.0) {
        float t = max(sr.x, 0.0); float hitm = -1.0;
        for (int i = 0; i < 60; i++) {
          vec2 h = mapIn(ph + rr*t);
          if (h.x < 0.001) { hitm = h.y; break; }
          t += h.x*0.9;
          if (t > sr.y) break;
        }
        vec3 ic = hitm > 0.0 ? mix(shadeIn(ph + rr*t, rr, hitm), inBg(ph + rr*sr.y), 0.12) : inBg(ph + rr*sr.y);
        col = mix(col, ic, 0.55);
      }
      depth = (so.x - (uD - 1.6))/3.2;
    }
  }
  oCol = vec4(toSrgb(col), 1.0);
  float dv = clamp(depth, 0.0, 1.0)*65535.0;
  oDep = vec4(floor(dv/256.0)/255.0, mod(floor(dv), 256.0)/255.0, mask, 1.0);
}
`;

const FRAG_COMP = COMMON + `
uniform sampler2D uScene; uniform sampler2D uDep; uniform float uBlur;
out vec4 oCol;
const vec2 PO[12] = vec2[12](vec2(-0.326,-0.406), vec2(-0.840,-0.074), vec2(-0.696,0.457), vec2(-0.203,0.621), vec2(0.962,-0.195), vec2(0.473,-0.480),
  vec2(0.519,0.767), vec2(0.185,-0.893), vec2(0.507,0.064), vec2(0.896,0.412), vec2(-0.322,-0.933), vec2(-0.792,-0.598));
void main(){
  vec2 uv = gl_FragCoord.xy/uRes;
  vec4 dp = texture(uDep, uv);
  vec3 col = toLin(texture(uScene, uv).rgb);
  if (uBlur > 0.3 && dp.b > 0.5) {
    vec3 acc = col; float ws = 1.0;
    for (int i = 0; i < 12; i++) {
      vec2 o = uv + PO[i]*uBlur/uRes;
      float w = step(0.5, texture(uDep, o).b);
      acc += toLin(texture(uScene, o).rgb)*w; ws += w;
    }
    col = acc/ws;
  }
  vec3 rd = camRay(gl_FragCoord.xy);
  vec3 rol = uToL*(uCam - uPiv) + uPiv;
  vec3 rdl = uToL*rd;
  vec2 so = iSph(rol, rdl, 1.0);
  if (so.x < so.y && so.x > 0.0) {
    vec3 ph = rol + rdl*so.x;
    if (ph.y > BT) {
      float b = length(cross(rol, rdl));
      vec3 n = ph;
      float cosi = clamp(-dot(rdl, n), 0.0, 1.0);
      float F = 0.04 + 0.96*pow(1.0 - cosi, 5.0);
      vec3 refl = env(uToW*reflect(rdl, n));
      float fadeBand = smoothstep(BT, BT + 0.03, ph.y);
      if (b < RI) {
        vec2 si = iSph(rol, rdl, RI);
        vec3 pb = rol + rdl*si.y;
        vec3 nb = -pb/RI;
        float cb = clamp(-dot(rdl, nb), 0.0, 1.0);
        float Fb = 0.03 + 0.5*pow(1.0 - cb, 5.0);
        vec3 rb = env(uToW*reflect(rdl, nb));
        float edge = smoothstep(RI - 0.10, RI, b);
        float Fi = F*mix(1.0, 0.25, smoothstep(0.6, 0.94, b));
        vec3 g = col*(1.0 - Fi)*mix(1.0, 0.97, edge) + refl*Fi + rb*Fb*0.35;
        col = mix(col, g, fadeBand);
      } else {
        float tr = (b - RI)/(1.0 - RI);
        vec3 ring = col*mix(0.975, 0.835, pow(tr, 0.9)) + refl*0.02;
        ring = mix(ring, col*1.02, smoothstep(0.22, 0.0, tr)*0.6);
        col = mix(col, ring, fadeBand);
      }
    }
  }
  oCol = vec4(toSrgb(col), 1.0);
}
`;

const VERT_FLAKE = `#version 300 es
precision highp float;
in vec3 aP; in vec4 aI; in vec2 aV;
uniform vec2 uRes; uniform vec2 uC; uniform float uK; uniform float uD;
uniform vec3 uCam; uniform vec3 uFw; uniform vec3 uRt; uniform vec3 uUp;
uniform mat3 uToW; uniform vec3 uPiv;
out float vA; out float vSeed; out vec2 vDir; out float vEl; out float vR; out float vEdge; out float vDepth;
void main(){
  vec3 w = uToW*(aP - uPiv) + uPiv;
  vec3 rel = w - uCam;
  float z = dot(rel, uFw);
  vec2 q = uD*vec2(dot(rel, uRt), dot(rel, uUp))/z;
  vec2 px = uC + q*uK;
  gl_Position = vec4(px/uRes*2.0 - 1.0, 0.0, 1.0);
  float sz = aI.y*uK*uD/z;
  float soft = aI.w;
  float sp = length(aV);
  vEl = 1.0 + min(sp*0.22, 1.4);
  vDir = sp > 0.01 ? aV/sp : vec2(1.0, 0.0);
  float rpx = 0.5*sz*(1.0 + 0.45*soft) + 0.3;
  float epx = 0.8 + soft*rpx*0.7;
  float ps = 2.0*(rpx*vEl*1.3 + epx + 1.0);
  gl_PointSize = ps;
  vR = rpx/(0.5*ps);
  vEdge = epx/(0.5*ps);
  vA = aI.x*(1.0 - 0.3*soft)*clamp(rpx/0.9, 0.35, 1.0);
  vSeed = aI.z;
  vDepth = (length(rel) - (uD - 1.6))/3.2;
}`;

const FRAG_FLAKE = `#version 300 es
precision highp float;
uniform sampler2D uDep; uniform vec2 uRes; uniform vec3 uSnowS;
in float vA; in float vSeed; in vec2 vDir; in float vEl; in float vR; in float vEdge; in float vDepth;
out vec4 oCol;
float unpack16(vec2 v){ return (floor(v.x*255.0+0.5)*256.0 + floor(v.y*255.0+0.5))/65535.0; }
void main(){
  float sd = unpack16(texture(uDep, gl_FragCoord.xy/uRes).rg);
  if (vDepth > sd + 0.0004) discard;
  vec2 pc = gl_PointCoord*2.0 - 1.0; pc.y = -pc.y;
  vec2 lp = vec2(dot(pc, vDir), dot(pc, vec2(-vDir.y, vDir.x)));
  lp.x /= vEl;
  float ang = atan(lp.y, lp.x);
  float irr = smoothstep(0.30, 0.55, vR*vEl)*clamp(vEl - 0.9, 0.3, 1.0);
  float rr = vR*(1.0 + irr*(0.15*sin(3.0*ang + vSeed*6.283) + 0.08*sin(5.0*ang + vSeed*17.0)));
  float a = (1.0 - smoothstep(rr - 0.5*vEdge, rr + 0.5*vEdge, length(lp)))*vA;
  if (a < 0.003) discard;
  oCol = vec4(uSnowS*a, a);
}`;

/* ---------------------------------------------------------------- GL helpers */
function compile(gl: WebGL2RenderingContext, vs: string, fs: string) {
  const mk = (type: number, src: string) => {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(String(gl.getShaderInfoLog(s)));
    return s;
  };
  const p = gl.createProgram()!;
  gl.attachShader(p, mk(gl.VERTEX_SHADER, vs));
  gl.attachShader(p, mk(gl.FRAGMENT_SHADER, fs));
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(String(gl.getProgramInfoLog(p)));
  const u: Record<string, WebGLUniformLocation | null> = {};
  const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < n; i++) {
    const info = gl.getActiveUniform(p, i)!;
    u[info.name.replace(/\[0\]$/, "")] = gl.getUniformLocation(p, info.name);
  }
  return { p, u };
}

function drawLabel(cv: HTMLCanvasElement, text: string, font: string) {
  const W = 2048, H = 208;
  cv.width = W;
  cv.height = H;
  const ctx = cv.getContext("2d")!;
  ctx.clearRect(0, 0, W, H);
  const fs = 116;
  ctx.font = `400 ${fs}px ${font}`;
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = "#ffffff"; // ls:keep (alpha mask)
  const sx = 2048 / (Math.PI * 0.687) / (208 / 0.214);
  const track = fs * 0.045;
  const chars = Array.from(text);
  const widths = chars.map((ch) => ctx.measureText(ch).width);
  const total = widths.reduce((a, b) => a + b, 0) + track * Math.max(0, chars.length - 1);
  const m = ctx.measureText("H");
  const cap = m.actualBoundingBoxAscent || fs * 0.7;
  ctx.save();
  ctx.translate(W / 2, 0);
  ctx.scale(sx, 1);
  let x = -total / 2;
  const y = H / 2 + cap / 2;
  chars.forEach((ch, i) => {
    ctx.fillText(ch, x, y);
    x += widths[i] + track;
  });
  ctx.restore();
}

/* ---------------------------------------------------------------- component */
export function SnowGlobe({
  label = "LOUIS STUDIOS",
  flakes = 520,
  drift = 44,
  strength = 1,
  trigger,
  demo = false,
  deviceMotion = false,
  maxDpr = 2,
  sway = true,
  onShake,
  onSettle,
  background = "#d4d0c8",
  floor = "#d7cdbd",
  snowColor = "#fbfbfc",
  cabinColor = "#ad3a2f",
  doorColor = "#82b5be",
  glowColor = "#ffc76a",
  pineColor = "#3c7550",
  bandColor = "#1b1817",
  accent = "#d0ad68",
  baseColor = "#f4f3f1",
  veinColor = "#8d9098",
  font = FONT,
  ariaLabel = "Snow globe. Drag to turn it, press Space or Enter to shake it.",
  className,
  style,
}: SnowGlobeProps) {
  const rootRef = React.useRef(null as HTMLDivElement | null);
  const canvasRef = React.useRef(null as HTMLCanvasElement | null);
  const fallbackRef = React.useRef(null as HTMLCanvasElement | null);
  const ringRef = React.useRef(null as HTMLDivElement | null);
  const [focusVisible, setFocusVisible] = React.useState(false);
  const live = React.useRef(({}) as any);
  live.current.props = { onShake, onSettle, strength, demo, deviceMotion, maxDpr, sway };

  const colors = React.useMemo(
    () => ({
      wall: parseColor(background, "#d4d0c8"),
      floor: parseColor(floor, "#d7cdbd"),
      snow: parseColor(snowColor, "#fbfbfc"),
      cabin: parseColor(cabinColor, "#ad3a2f"),
      door: parseColor(doorColor, "#82b5be"),
      glow: parseColor(glowColor, "#ffc76a"),
      pine: parseColor(pineColor, "#3c7550"),
      band: parseColor(bandColor, "#1b1817"),
      gold: parseColor(accent, "#d0ad68"),
      marble: parseColor(baseColor, "#f4f3f1"),
      vein: parseColor(veinColor, "#8d9098"),
      trim: parseColor(TRIM, "#f2ece2"),
      trunk: parseColor(TRUNK, "#6b4532"),
    }),
    [background, floor, snowColor, cabinColor, doorColor, glowColor, pineColor, bandColor, accent, baseColor, veinColor]
  );
  live.current.colors = colors;
  live.current.label = label;
  live.current.font = font;
  live.current.dirty = true;
  live.current.labelDirty = true;

  React.useEffect(() => {
    const root = rootRef.current;
    const canvas = canvasRef.current;
    if (!root || !canvas) return;
    const L = live.current;
    const reduce = typeof window !== "undefined" && window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;
    let reduced = !!reduce?.matches;
    const onReduce = () => {
      reduced = !!reduce?.matches;
      L.dirty = true;
    };
    reduce?.addEventListener?.("change", onReduce);

    /* ------------ simulation state */
    let rng = mulberry32(1365);
    const NS = Math.max(0, Math.min(2000, Math.round(flakes)));
    const NA = Math.max(0, Math.min(200, Math.round(drift)));
    const F = {
      x: new Float32Array(NS), y: new Float32Array(NS), z: new Float32Array(NS),
      vx: new Float32Array(NS), vy: new Float32Array(NS), vz: new Float32Array(NS),
      a: new Float32Array(NS), on: new Uint8Array(NS), size: new Float32Array(NS),
      seed: new Float32Array(NS), vt: new Float32Array(NS), tau: new Float32Array(NS), kt: new Float32Array(NS),
    };
    for (let i = 0; i < NS; i++) {
      F.size[i] = 0.013 + Math.pow(rng(), 2.2) * 0.022;
      F.seed[i] = rng();
      F.vt[i] = 0.48 + rng() * 0.32 + F.size[i] * 3;
      F.tau[i] = 0.12 + rng() * 0.12;
      const r = 0.55 * Math.sqrt(rng()), th = rng() * Math.PI * 2;
      F.x[i] = r * Math.cos(th);
      F.z[i] = r * Math.sin(th);
      F.y[i] = snowH(F.x[i], F.z[i]);
    }
    const A = { r: new Float32Array(NA), th: new Float32Array(NA), ph: new Float32Array(NA), k: new Float32Array(NA), size: new Float32Array(NA), seed: new Float32Array(NA), w: new Float32Array(NA) };
    for (let i = 0; i < NA; i++) {
      A.r[i] = 0.86 * Math.sqrt(rng());
      A.th[i] = rng() * Math.PI * 2;
      A.ph[i] = rng();
      A.k[i] = rng() < 0.75 ? 1 : 2;
      A.size[i] = 0.015 + rng() * 0.014;
      A.seed[i] = rng();
      A.w[i] = rng() * Math.PI * 2;
    }
    const S = {
      yaw: 0, yawV: 0, roll: 0, rollV: 0, drag: false, target: 0,
      wf: 0, off: 0, E: 0, swirl: 0, kickAcc: 0, t: 0, acc: 0,
      lastInteract: -1e9, demoT0: 0, demoLast: -1, demoOn: false, forceSettle: false,
      settlePending: false, blur: 0, rmSeed: 0, rmFade: 1,
    };

    const kickOne = (s: number) => {
      // lift a resting flake from the snow and throw it toward a point in the water
      for (let tries = 0; tries < 8; tries++) {
        const i = (rng() * NS) | 0;
        if (F.on[i]) continue;
        let x = 0, z = 0;
        for (let k = 0; k < 6; k++) {
          const r = 0.58 * Math.sqrt(rng()), th = rng() * Math.PI * 2;
          x = r * Math.cos(th);
          z = r * Math.sin(th);
          if (!(Math.abs(x - 0.03) < 0.2 && Math.abs(z - 0.09) < 0.17)) break;
        }
        const y = snowH(x, z) + 0.012;
        let tx = 0, ty = 0, tz = 0;
        for (let k = 0; k < 8; k++) {
          const u = rng() * 2 - 1, th = rng() * Math.PI * 2, rr = 0.86 * Math.cbrt(rng());
          const q = Math.sqrt(1 - u * u);
          tx = rr * q * Math.cos(th); ty = rr * u; tz = rr * q * Math.sin(th);
          if (ty > snowH(tx, tz) + 0.06) break;
        }
        const reach = Math.min(1, 0.3 + 0.7 * s) * (0.82 + 0.18 * rng());
        const tau = 0.05;
        F.kt[i] = 0.2;
        F.x[i] = x; F.z[i] = z; F.y[i] = y;
        F.vx[i] = ((tx - x) * reach) / tau;
        F.vy[i] = ((ty - y) * reach) / tau + F.vt[i];
        F.vz[i] = ((tz - z) * reach) / tau;
        F.on[i] = 1;
        F.a[i] = Math.max(F.a[i], 0.01);
        return;
      }
    };

    const shake = (s0: number, fromUser: boolean) => {
      const s = Math.max(0.2, Math.min(1.5, s0));
      if (fromUser) S.lastInteract = S.t;
      L.props.onShake?.(s);
      S.settlePending = true;
      if (reduced) {
        S.rmSeed++;
        S.rmFade = 0;
        return;
      }
      S.E = Math.max(S.E, s);
      S.swirl += (rng() < 0.5 ? -1 : 1) * (2.0 + rng() * 1.4) * s;
      S.rollV += (rng() < 0.5 ? -1 : 1) * 0.42 * s;
      const n = Math.round(NS * Math.min(1, 0.92 * s));
      for (let k = 0; k < n; k++) kickOne(s);
    };
    L.shake = shake;

    /* ------------ physics */
    const step = (dt: number) => {
      const t = S.t;
      // demo script
      if (L.props.demo && !reduced && t - S.lastInteract > 6) {
        if (!S.demoOn) {
          S.demoOn = true;
          S.demoT0 = t;
          S.demoLast = -1;
        }
        const tc = (t - S.demoT0) % LOOP;
        const last = S.demoLast;
        if (last < 0 || last > tc) {
          // every demo cycle starts from the same settled state, so the loop repeats exactly
          rng = mulberry32(2026);
          F.on.fill(0);
          F.a.fill(0);
          S.kickAcc = 0;
          S.swirl = 0;
        }
        const cross = (at: number) => (last < at && tc >= at) || (last > tc && tc >= at);
        if (last > tc) S.forceSettle = false;
        if (cross(1.53)) { S.drag = true; S.target = 0.565; }
        if (cross(2.13)) S.target = -0.4;
        if (cross(3.07)) S.target = 0.055;
        if (cross(3.75)) S.drag = false;
        if (cross(4.0)) shake(1, false);
        if (cross(11.0)) S.forceSettle = true;
        S.demoLast = tc;
      } else if (S.demoOn) {
        S.demoOn = false;
        S.forceSettle = false;
        if (!L.pointerDown) S.drag = false;
      }
      // globe yaw: follow the hand, or swing back on a spring
      const rest = reduced || !L.props.sway ? 0 : 0.03 * Math.sin((2 * Math.PI * t) / LOOP + 0.4);
      if (S.drag) {
        const w = reduced ? 30 : 21;
        const a = w * w * (S.target - S.yaw) - 2 * w * S.yawV;
        S.yawV += a * dt;
      } else {
        const w = 6.2, z = reduced ? 1 : 0.3;
        const a = w * w * (rest - S.yaw) - 2 * z * w * S.yawV;
        S.yawV += a * dt;
      }
      S.yaw += S.yawV * dt;
      {
        const w = 13, z = 0.2;
        S.rollV += (-w * w * S.roll - 2 * z * w * S.rollV) * dt;
        S.roll += S.rollV * dt;
      }
      // the water lags behind the glass
      S.wf += (S.yawV - S.wf) * Math.min(1, dt / 0.55);
      const rel = S.wf - S.yawV;
      S.off += rel * dt;
      S.E *= Math.exp(-dt / 0.65);
      S.swirl *= Math.exp(-dt / 1.3);
      if (!reduced) {
        S.E = Math.min(1.6, S.E + Math.abs(rel) * dt * 0.12);
        S.kickAcc += Math.abs(rel) * dt * 130;
        while (S.kickAcc >= 1) {
          S.kickAcc -= 1;
          kickOne(0.85);
        }
      }
      if (L.stir) {
        S.E = Math.min(1.6, S.E + L.stir * 0.5);
        S.kickAcc += L.stir * 160;
        L.stir = 0;
      }
      const E = S.E, Om = rel + S.swirl * Math.min(1, E * 1.6 + 0.15);
      const U = E * 0.3, T = E * 0.7, susp = 1 - 0.86 * Math.min(1, E * 1.15);
      const rl = R_IN - 0.022, rl2 = rl * rl;
      let flying = 0;
      for (let i = 0; i < NS; i++) {
        if (!F.on[i]) {
          if (F.a[i] > 0) F.a[i] = Math.max(0, F.a[i] - dt / 0.45);
          continue;
        }
        flying++;
        let px = F.x[i], py = F.y[i], pz = F.z[i];
        let ux = Om * pz, uy = 0, uz = -Om * px;
        if (E > 0.002) {
          const yy = py + 0.12, r2 = px * px + pz * pz;
          const f = Math.max(-1.6, 1 - (2 * r2 + yy * yy) / 0.72);
          uy += 1.5 * U * f;
          const fr = (1.5 * U * yy) / 0.72;
          ux += fr * px;
          uz += fr * pz;
          const sd = F.seed[i] * 6.28;
          ux += T * (Math.sin(2.1 * py + 2.3 * t + sd) * Math.cos(1.7 * pz - 1.1 * t) + 0.5 * Math.sin(4.3 * pz - 3.1 * t + 0.4));
          uy += T * (Math.sin(2.3 * pz + 1.7 * t + 1.0) * Math.cos(1.9 * px + 0.7 * t + sd) + 0.5 * Math.sin(4.1 * px + 2.7 * t + 1.9));
          uz += T * (Math.sin(1.9 * px - 2.1 * t + 2.0) * Math.cos(2.2 * py + 1.3 * t) + 0.5 * Math.sin(3.9 * py - 2.9 * t + 2.6));
        }
        let tau = F.tau[i];
        if (F.kt[i] > 0) {
          F.kt[i] -= dt;
          tau = 0.05;
        }
        F.vx[i] += ((ux - F.vx[i]) / tau) * dt;
        F.vy[i] += ((uy - F.vy[i]) / tau - (F.vt[i] * susp) / tau) * dt;
        F.vz[i] += ((uz - F.vz[i]) / tau) * dt;
        px += F.vx[i] * dt;
        py += F.vy[i] * dt;
        pz += F.vz[i] * dt;
        const d2 = px * px + py * py + pz * pz;
        if (d2 > rl2) {
          const d = Math.sqrt(d2), nx = px / d, ny = py / d, nz = pz / d;
          px = nx * rl; py = ny * rl; pz = nz * rl;
          const vn = F.vx[i] * nx + F.vy[i] * ny + F.vz[i] * nz;
          if (vn > 0) {
            F.vx[i] -= 1.5 * vn * nx;
            F.vy[i] -= 1.5 * vn * ny;
            F.vz[i] -= 1.5 * vn * nz;
          }
        }
        const h = snowH(px, pz) + 0.008;
        if (py < h) {
          if (F.vy[i] < 0 || E < 0.25) {
            py = h;
            F.on[i] = 0;
          } else {
            py = h;
            F.vy[i] = Math.abs(F.vy[i]);
          }
        }
        F.x[i] = px; F.y[i] = py; F.z[i] = pz;
        if (S.forceSettle) {
          F.a[i] = Math.max(0, F.a[i] - dt / 0.7);
          if (F.a[i] <= 0) F.on[i] = 0;
        } else if (F.on[i]) F.a[i] = Math.min(1, F.a[i] + dt / 0.1);
      }
      if (S.settlePending && S.E < 0.03 && flying === 0) {
        S.settlePending = false;
        L.props.onSettle?.();
      }
      if (S.rmFade < 1) S.rmFade = Math.min(1, S.rmFade + dt / 0.4);
      S.blur = Math.min(1, Math.max(0, (S.E - 0.2) * 1.3));
      S.t += dt;
    };

    /* ------------ device motion */
    let lastMotion = 0;
    const onMotion = (e: DeviceMotionEvent) => {
      if (!L.props.deviceMotion) return;
      const a = e.acceleration;
      if (!a || a.x == null) return;
      const m = Math.hypot(a.x || 0, a.y || 0, a.z || 0);
      if (m > 13 && S.t - lastMotion > 0.5) {
        lastMotion = S.t;
        shake(Math.min(1.4, (m - 9) / 12), true);
      }
    };
    window.addEventListener("devicemotion", onMotion);

    /* ------------ layout */
    let W = 0, H = 0, dpr = 1, k = 1, cxp = 0, cyp = 0, cssK = 1, cssCx = 0, cssCy = 0;
    const layout = () => {
      const r = root.getBoundingClientRect();
      const cw = Math.max(1, r.width), ch = Math.max(1, r.height);
      dpr = Math.min(L.props.maxDpr, window.devicePixelRatio || 1);
      W = Math.round(cw * dpr);
      H = Math.round(ch * dpr);
      const cv = ok ? canvas : fallbackRef.current || canvas;
      if (cv.width !== W || cv.height !== H) {
        cv.width = W;
        cv.height = H;
      }
      cssK = Math.min((cw * FILL) / OBJ_W, (ch * FILL) / (OBJ_BOT - OBJ_TOP));
      cssCx = cw / 2;
      cssCy = ch / 2 - ((OBJ_TOP + OBJ_BOT) / 2) * cssK;
      k = cssK * dpr;
      cxp = cssCx * dpr;
      cyp = H - cssCy * dpr;
      const ring = ringRef.current;
      if (ring) {
        const rr = cssK * 1.01 + 7;
        ring.style.left = `${cssCx - rr}px`;
        ring.style.top = `${cssCy - rr}px`;
        ring.style.width = ring.style.height = `${rr * 2}px`;
      }
      L.dirty = true;
      L.resized = true;
    };

    /* ------------ GL setup */
    const gl = canvas.getContext("webgl2", { antialias: false, alpha: false, premultipliedAlpha: false, preserveDrawingBuffer: false }) as WebGL2RenderingContext | null;
    let ok = !!gl;
    let progS: any, progC: any, progF: any, quad: WebGLBuffer | null = null, vao: WebGLVertexArrayObject | null = null, fvao: WebGLVertexArrayObject | null = null;
    let fbo: WebGLFramebuffer | null = null, texC: WebGLTexture | null = null, texD: WebGLTexture | null = null, texT: WebGLTexture | null = null;
    let fbuf: WebGLBuffer | null = null;
    const NF = NS + NA;
    const fdata = new Float32Array(Math.max(1, NF) * 9);
    const labelCanvas = document.createElement("canvas");
    if (gl) {
      try {
        progS = compile(gl, VERT_FULL, FRAG_SCENE);
        progC = compile(gl, VERT_FULL, FRAG_COMP);
        progF = compile(gl, VERT_FLAKE, FRAG_FLAKE);
        quad = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, quad);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
        vao = gl.createVertexArray();
        gl.bindVertexArray(vao);
        gl.enableVertexAttribArray(0);
        gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
        gl.bindAttribLocation(progS.p, 0, "aPos");
        fbuf = gl.createBuffer();
        fvao = gl.createVertexArray();
        gl.bindVertexArray(fvao);
        gl.bindBuffer(gl.ARRAY_BUFFER, fbuf);
        gl.bufferData(gl.ARRAY_BUFFER, fdata.byteLength, gl.DYNAMIC_DRAW);
        const lp = gl.getAttribLocation(progF.p, "aP"), li = gl.getAttribLocation(progF.p, "aI"), lv = gl.getAttribLocation(progF.p, "aV");
        gl.enableVertexAttribArray(lp);
        gl.vertexAttribPointer(lp, 3, gl.FLOAT, false, 36, 0);
        gl.enableVertexAttribArray(li);
        gl.vertexAttribPointer(li, 4, gl.FLOAT, false, 36, 12);
        gl.enableVertexAttribArray(lv);
        gl.vertexAttribPointer(lv, 2, gl.FLOAT, false, 36, 28);
        gl.bindVertexArray(null);
        texT = gl.createTexture();
      } catch (err) {
        ok = false;
        if (typeof console !== "undefined") console.warn("SnowGlobe: WebGL2 setup failed, using the 2D fallback.", err);
      }
    }
    const makeTargets = () => {
      if (!gl) return;
      if (fbo) gl.deleteFramebuffer(fbo);
      if (texC) gl.deleteTexture(texC);
      if (texD) gl.deleteTexture(texD);
      const mk = () => {
        const t = gl.createTexture()!;
        gl.bindTexture(gl.TEXTURE_2D, t);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, W, H, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        return t;
      };
      texC = mk();
      texD = mk();
      fbo = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texC, 0);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, texD, 0);
      gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    };
    const uploadLabel = () => {
      if (!gl || !texT) return;
      drawLabel(labelCanvas, L.label, L.font);
      gl.bindTexture(gl.TEXTURE_2D, texT);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, labelCanvas);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      L.labelDirty = false;
    };

    /* ------------ camera + model matrices */
    const sphi = Math.sin(ELEV), cphi = Math.cos(ELEV);
    const cam: V3 = [0, DIST * sphi, DIST * cphi];
    const fw: V3 = [0, -sphi, -cphi], rt: V3 = [1, 0, 0], up: V3 = [0, cphi, -sphi];
    const piv: V3 = [0, MARBLE_BOT, 0];
    const lw = (() => { const v = [-0.45, 0.6, 0.66]; const l = Math.hypot(v[0], v[1], v[2]); return [v[0] / l, v[1] / l, v[2] / l] as V3; })();
    const model = () => {
      const cy = Math.cos(S.yaw), sy = Math.sin(S.yaw), cr = Math.cos(S.roll), sr = Math.sin(S.roll);
      // M = Rz(roll) * Ry(yaw), row major
      const ry = [cy, 0, sy, 0, 1, 0, -sy, 0, cy];
      const rz = [cr, -sr, 0, sr, cr, 0, 0, 0, 1];
      const m = new Array(9).fill(0);
      for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) for (let q = 0; q < 3; q++) m[i * 3 + j] += rz[i * 3 + q] * ry[q * 3 + j];
      return m;
    };
    // column major upload of a row major 3x3: transpose
    const colMajor = (m: number[]) => new Float32Array([m[0], m[3], m[6], m[1], m[4], m[7], m[2], m[5], m[8]]);
    const transpose = (m: number[]) => [m[0], m[3], m[6], m[1], m[4], m[7], m[2], m[5], m[8]];
    const mulv = (m: number[], v: V3): V3 => [m[0] * v[0] + m[1] * v[1] + m[2] * v[2], m[3] * v[0] + m[4] * v[1] + m[5] * v[2], m[6] * v[0] + m[7] * v[1] + m[8] * v[2]];

    const setCommon = (prog: any, M: number[], Mt: number[]) => {
      if (!gl) return;
      const u = prog.u;
      gl.uniform2f(u.uRes, W, H);
      gl.uniform2f(u.uC, cxp, cyp);
      gl.uniform1f(u.uK, k);
      gl.uniform1f(u.uD, DIST);
      gl.uniform3fv(u.uCam, cam);
      gl.uniform3fv(u.uFw, fw);
      gl.uniform3fv(u.uRt, rt);
      gl.uniform3fv(u.uUp, up);
      if (u.uToL) gl.uniformMatrix3fv(u.uToL, false, colMajor(Mt));
      if (u.uToW) gl.uniformMatrix3fv(u.uToW, false, colMajor(M));
      gl.uniform3fv(u.uPiv, piv);
      if (u.uWall) gl.uniform3fv(u.uWall, L.colors.wall);
      if (u.uFloor) gl.uniform3fv(u.uFloor, L.colors.floor);
    };

    let lastYaw = NaN, lastRoll = NaN;
    const render = () => {
      if (!gl || !ok) return;
      if (L.resized) {
        makeTargets();
        L.resized = false;
        L.dirty = true;
      }
      if (L.labelDirty) {
        uploadLabel();
        L.dirty = true;
      }
      const M = model();
      const Mt = transpose(M);
      if (Math.abs(S.yaw - lastYaw) > 1e-5 || Math.abs(S.roll - lastRoll) > 1e-5) L.dirty = true;
      gl.disable(gl.DEPTH_TEST);
      gl.bindVertexArray(vao);
      if (L.dirty) {
        lastYaw = S.yaw;
        lastRoll = S.roll;
        L.dirty = false;
        gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
        gl.viewport(0, 0, W, H);
        gl.disable(gl.BLEND);
        gl.useProgram(progS.p);
        setCommon(progS, M, Mt);
        const u = progS.u, c = L.colors;
        gl.uniform3fv(u.uL, mulv(Mt, lw));
        gl.uniform3fv(u.uSnow, c.snow);
        gl.uniform3fv(u.uCabin, c.cabin);
        gl.uniform3fv(u.uDoor, c.door);
        gl.uniform3fv(u.uGlow, c.glow);
        gl.uniform3fv(u.uPine, c.pine);
        gl.uniform3fv(u.uBand, c.band);
        gl.uniform3fv(u.uGold, c.gold);
        gl.uniform3fv(u.uMarble, c.marble);
        gl.uniform3fv(u.uVein, c.vein);
        gl.uniform3fv(u.uTrim, c.trim);
        gl.uniform3fv(u.uTrunk, c.trunk);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, texT);
        gl.uniform1i(u.uText, 0);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      }
      gl.viewport(0, 0, W, H);
      gl.useProgram(progC.p);
      setCommon(progC, M, Mt);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, texC);
      gl.uniform1i(progC.u.uScene, 0);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, texD);
      gl.uniform1i(progC.u.uDep, 1);
      gl.uniform1f(progC.u.uBlur, (0.55 + S.blur * 4.6) * (k / 174));
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      // flakes
      let n = 0;
      const calm = 1 - smooth(0.12, 0.5, S.E);
      const ca = Math.cos(S.off), sa = Math.sin(S.off);
      const tA = reduced ? 3.7 + S.rmSeed * 2.3 : S.t;
      const pushF = (x: number, y: number, z: number, a: number, size: number, seed: number, vx: number, vy: number, vz: number) => {
        const w = mulv(M, [x, y - piv[1], z]);
        const zw = w[2];
        const soft = Math.max(0, Math.min(0.7, (zw - 0.3) * 0.75));
        // screen velocity in px per frame (approx)
        const sv = mulv(M, [vx, vy, vz]);
        const o = n * 9;
        fdata[o] = x; fdata[o + 1] = y; fdata[o + 2] = z;
        fdata[o + 3] = a; fdata[o + 4] = size; fdata[o + 5] = seed; fdata[o + 6] = soft;
        fdata[o + 7] = (sv[0] * k) / 60;
        fdata[o + 8] = ((sv[1] * cphi - sv[2] * sphi) * k) / 60;
        n++;
      };
      for (let i = 0; i < NA; i++) {
        const P = LOOP / A.k[i];
        const u0 = (((tA % P) + P) % P) / P;
        const uu = (u0 + A.ph[i]) % 1;
        let x = A.r[i] * Math.cos(A.th[i]), z = A.r[i] * Math.sin(A.th[i]);
        const top = Math.sqrt(Math.max(0, R_IN * R_IN - A.r[i] * A.r[i])) * 0.9;
        const bot = snowH(x, z) + 0.01;
        if (top <= bot + 0.1) continue;
        const y = top - (top - bot) * uu;
        x += 0.035 * Math.sin(2 * Math.PI * (uu * 2) + A.w[i]);
        z += 0.035 * Math.cos(2 * Math.PI * (uu * 2) + A.w[i] * 1.3);
        const xr = x * ca + z * sa, zr = -x * sa + z * ca;
        let a = smooth(0, 0.06, uu) * (1 - smooth(0.92, 1, uu)) * calm;
        if (reduced) a *= S.rmFade;
        if (a < 0.01) continue;
        pushF(xr, y, zr, a, A.size[i], A.seed[i], 0, -0.12, 0);
      }
      for (let i = 0; i < NS; i++) {
        if (F.a[i] <= 0.005) continue;
        pushF(F.x[i], F.y[i], F.z[i], F.a[i], F.size[i], F.seed[i], F.vx[i], F.vy[i], F.vz[i]);
      }
      if (n > 0) {
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        gl.useProgram(progF.p);
        setCommon(progF, M, Mt);
        gl.uniform3fv(progF.u.uSnowS, L.colors.snow.map((v: number) => Math.pow(v, 1 / 2.2)));
        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D, texD);
        gl.uniform1i(progF.u.uDep, 1);
        gl.bindVertexArray(fvao);
        gl.bindBuffer(gl.ARRAY_BUFFER, fbuf);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, fdata, 0, n * 9);
        gl.drawArrays(gl.POINTS, 0, n);
        gl.disable(gl.BLEND);
      }
      gl.bindVertexArray(null);
    };

    /* ------------ 2D fallback */
    const c2 = fallbackRef.current;
    if (!ok && c2) {
      canvas.style.display = "none";
      c2.style.display = "block";
    }
    const ctx2 = !ok && c2 ? c2.getContext("2d") : null;
    const render2d = () => {
      if (!ctx2) return;
      const hex = (v: V3, m = 1) => `rgb(${v.map((c) => Math.round(255 * Math.pow(Math.min(1, c * m), 1 / 2.2))).join(",")})`;
      const c = L.colors;
      ctx2.setTransform(1, 0, 0, 1, 0, 0);
      const sy = H - cyp;
      const g = ctx2.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, hex(c.wall, 0.9));
      g.addColorStop(Math.min(0.99, Math.max(0.01, (sy + 0.2 * k) / H)), hex(c.wall));
      g.addColorStop(Math.min(1, Math.max(0.02, (sy + 0.3 * k) / H)), hex(c.floor, 1.03));
      g.addColorStop(1, hex(c.floor, 0.97));
      ctx2.fillStyle = g;
      ctx2.fillRect(0, 0, W, H);
      ctx2.translate(cxp, sy);
      ctx2.fillStyle = "rgba(60,45,30,0.18)";
      ctx2.beginPath();
      ctx2.ellipse(0.25 * k, 1.33 * k, 1.05 * k, 0.26 * k, 0, 0, Math.PI * 2);
      ctx2.fill();
      ctx2.fillStyle = hex(c.marble);
      ctx2.beginPath();
      ctx2.ellipse(0, 1.32 * k, 0.9 * k, 0.24 * k, 0, 0, Math.PI * 2);
      ctx2.fill();
      ctx2.fillRect(-0.9 * k, 1.1 * k, 1.8 * k, 0.22 * k);
      ctx2.beginPath();
      ctx2.ellipse(0, 1.1 * k, 0.9 * k, 0.22 * k, 0, 0, Math.PI * 2);
      ctx2.fill();
      const rg = ctx2.createRadialGradient(-0.3 * k, -0.35 * k, 0.1 * k, 0, 0, k);
      rg.addColorStop(0, hex(c.wall, 0.75));
      rg.addColorStop(0.9, hex(c.wall, 0.55));
      rg.addColorStop(1, hex(c.wall, 0.85));
      ctx2.fillStyle = rg;
      ctx2.beginPath();
      ctx2.arc(0, 0, k, Math.PI * 0.3, Math.PI * 2.7);
      ctx2.fill();
      ctx2.fillStyle = hex(c.snow);
      ctx2.beginPath();
      ctx2.ellipse(0, 0.8 * k, 0.62 * k, 0.2 * k, 0, Math.PI, Math.PI * 2);
      ctx2.fill();
      ctx2.fillStyle = hex(c.band);
      ctx2.beginPath();
      ctx2.ellipse(0, 1.08 * k, 0.69 * k, 0.07 * k, 0, 0, Math.PI);
      ctx2.lineTo(-0.69 * k, 0.88 * k);
      ctx2.ellipse(0, 0.88 * k, 0.69 * k, 0.07 * k, 0, Math.PI, 0, true);
      ctx2.closePath();
      ctx2.fill();
      ctx2.fillStyle = hex(c.gold);
      ctx2.font = `400 ${Math.round(0.11 * k)}px ${L.font}`;
      ctx2.textAlign = "center";
      ctx2.textBaseline = "middle";
      ctx2.fillText(L.label, 0, 0.985 * k);
      ctx2.fillStyle = "rgba(255,255,255,0.9)";
      for (let i = 0; i < NA; i++) {
        const P = LOOP / A.k[i];
        const uu = ((S.t % P) / P + A.ph[i]) % 1;
        const x = A.r[i] * Math.cos(A.th[i]);
        const y = 0.8 - 1.4 * uu;
        if (x * x + y * y > 0.85) continue;
        ctx2.beginPath();
        ctx2.arc(x * k, y * k, A.size[i] * k * 0.6, 0, Math.PI * 2);
        ctx2.fill();
      }
      ctx2.setTransform(1, 0, 0, 1, 0, 0);
    };

    /* ------------ loop */
    let raf = 0, last = -1, visible = true, onscreen = true;
    const frame = (now: number) => {
      raf = 0;
      const ts = now / 1000;
      if (last < 0) last = ts;
      const dt = Math.min(0.1, Math.max(0, ts - last));
      last = ts;
      S.acc += dt;
      const h = 1 / 120;
      let guard = 0;
      while (S.acc >= h && guard++ < 24) {
        step(h);
        S.acc -= h;
      }
      if (ok) render();
      else render2d();
      schedule();
    };
    const schedule = () => {
      if (!raf && visible && onscreen) raf = requestAnimationFrame(frame);
    };
    const onVis = () => {
      visible = document.visibilityState !== "hidden";
      last = -1;
      schedule();
    };
    document.addEventListener("visibilitychange", onVis);
    let io: IntersectionObserver | null = null;
    if (typeof IntersectionObserver !== "undefined") {
      io = new IntersectionObserver((es) => {
        onscreen = es.some((e) => e.isIntersecting);
        last = -1;
        schedule();
      });
      io.observe(root);
    }
    const ro = new ResizeObserver(() => layout());
    ro.observe(root);
    layout();
    if (ok) render();
    else render2d();
    L.wake = schedule;

    /* ------------ pointer + keyboard */
    let px0 = 0, py0 = 0, yaw0 = 0, tDown = 0, lastX = 0, lastT = 0, vX = 0, moved = 0, pid = -1;
    const onDown = (e: PointerEvent) => {
      if (e.button !== 0 && e.pointerType === "mouse") return;
      const DM: any = typeof window !== "undefined" ? (window as any).DeviceMotionEvent : null;
      if (L.props.deviceMotion && DM && typeof DM.requestPermission === "function" && !L.askedMotion) {
        L.askedMotion = true;
        DM.requestPermission().catch(() => {});
      }
      pid = e.pointerId;
      try { root.setPointerCapture(e.pointerId); } catch (_) { /* ignore */ }
      L.pointerDown = true;
      S.lastInteract = S.t;
      S.demoOn = false;
      S.forceSettle = false;
      px0 = lastX = e.clientX;
      py0 = e.clientY;
      yaw0 = S.yaw;
      S.target = S.yaw;
      S.drag = true;
      tDown = lastT = performance.now();
      vX = 0;
      moved = 0;
    };
    const onMove = (e: PointerEvent) => {
      if (!L.pointerDown || e.pointerId !== pid) return;
      const now = performance.now();
      const dx = (e.clientX - px0) / cssK;
      moved = Math.max(moved, Math.hypot(e.clientX - px0, e.clientY - py0));
      const raw = yaw0 + dx * 1.05;
      const lim = 1.0;
      S.target = Math.abs(raw) > lim ? Math.sign(raw) * (lim + Math.tanh((Math.abs(raw) - lim) * 1.5) * 0.25) : raw;
      const ddt = Math.max(1, now - lastT) / 1000;
      const inst = (e.clientX - lastX) / cssK / ddt;
      vX = vX * 0.6 + inst * 0.4;
      L.stir = (L.stir || 0) + Math.min(0.08, Math.abs(e.clientY - (L.lastY ?? e.clientY)) / cssK * 0.05);
      L.lastY = e.clientY;
      lastX = e.clientX;
      lastT = now;
      S.lastInteract = S.t;
    };
    const onUp = (e: PointerEvent) => {
      if (!L.pointerDown || e.pointerId !== pid) return;
      L.pointerDown = false;
      L.lastY = undefined;
      try { root.releasePointerCapture(e.pointerId); } catch (_) { /* ignore */ }
      S.drag = false;
      S.lastInteract = S.t;
      const dtp = performance.now() - tDown;
      const st = L.props.strength;
      if (moved < 6 && dtp < 400) shake(0.75 * st, true);
      else if (Math.abs(vX) > 2.4 && performance.now() - lastT < 120) shake(Math.min(1.2, (Math.abs(vX) - 1.6) / 7) * st, true);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === " " || e.key === "Enter") {
        e.preventDefault();
        if (!e.repeat) shake(L.props.strength, true);
      } else if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
        e.preventDefault();
        S.drag = false;
        S.demoOn = false;
        S.lastInteract = S.t;
        S.yawV += (e.key === "ArrowLeft" ? -1 : 1) * 2.6;
      }
    };
    root.addEventListener("pointerdown", onDown);
    root.addEventListener("pointermove", onMove);
    root.addEventListener("pointerup", onUp);
    root.addEventListener("pointercancel", onUp);
    root.addEventListener("keydown", onKey);
    schedule();

    return () => {
      if (raf) cancelAnimationFrame(raf);
      ro.disconnect();
      io?.disconnect();
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("devicemotion", onMotion);
      reduce?.removeEventListener?.("change", onReduce);
      root.removeEventListener("pointerdown", onDown);
      root.removeEventListener("pointermove", onMove);
      root.removeEventListener("pointerup", onUp);
      root.removeEventListener("pointercancel", onUp);
      root.removeEventListener("keydown", onKey);
      L.shake = null;
      L.wake = null;
      if (gl) {
        const ext = gl.getExtension("WEBGL_lose_context");
        [texC, texD, texT].forEach((t) => t && gl.deleteTexture(t));
        if (fbo) gl.deleteFramebuffer(fbo);
        [quad, fbuf].forEach((b) => b && gl.deleteBuffer(b));
        // Aura: no modo de desenvolvimento o React monta duas vezes o mesmo canvas; só solta o contexto se ele saiu da página.
        if (!canvas.isConnected) ext?.loseContext();
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [flakes, drift]);

  // shake from code
  const firstTrigger = React.useRef(trigger);
  React.useEffect(() => {
    if (trigger === firstTrigger.current) return;
    firstTrigger.current = trigger;
    live.current.shake?.(strength, true);
  }, [trigger, strength]);

  React.useEffect(() => {
    live.current.wake?.();
  });

  return (
    <div
      ref={rootRef}
      className={className}
      role="button"
      tabIndex={0}
      aria-label={ariaLabel}
      aria-roledescription="snow globe"
      onFocus={(e) => {
        let fv = true;
        try { fv = (e.currentTarget as HTMLElement).matches(":focus-visible"); } catch (_) { /* ignore */ }
        setFocusVisible(fv);
      }}
      onBlur={() => setFocusVisible(false)}
      style={{
        position: "relative",
        width: "100%",
        height: "100%",
        minHeight: 360,
        overflow: "hidden",
        background: background,
        touchAction: "pan-y",
        userSelect: "none",
        WebkitUserSelect: "none",
        WebkitTapHighlightColor: "transparent",
        cursor: "grab",
        outline: "none",
        isolation: "isolate",
        ...style,
      }}
    >
      <canvas ref={canvasRef} aria-hidden="true" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", display: "block" }} />
      <canvas ref={fallbackRef} aria-hidden="true" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", display: "none" }} />
      <div
        ref={ringRef}
        aria-hidden="true"
        style={{
          position: "absolute",
          borderRadius: "50%",
          pointerEvents: "none",
          boxShadow: `0 0 0 2px ${accent}, 0 0 0 6px rgba(208,173,104,0.28)`,
          opacity: focusVisible ? 1 : 0,
          transform: focusVisible ? "scale(1)" : "scale(0.97)",
          transition: "opacity 180ms ease, transform 320ms cubic-bezier(.2,1.4,.4,1)",
        }}
      />
    </div>
  );
}

function smooth(a: number, b: number, x: number) {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

export default SnowGlobe;
