// Colours are authored directly in display (sRGB) space; no colorspace chunk on purpose. The canvas is transparent: the warm backdrop is CSS.
// Coordinates: v = screen height 0..1 (y up). "q" units are screen heights (x is scaled by aspect).

export const PART_SLOTS = 6;

export const backdropVertex = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.9999, 1.0);
}`;

// shared by the full-screen sky pass and the lip quad: noise, cursor/puff field, and the plump seat cloud
const cloudCommon = /* glsl */ `
uniform float uTime;
uniform float uAspect;
uniform float uCx;
uniform float uSeat;   // seat line, v (bobbing)
uniform float uShift;  // seat line minus its default: cloud banks follow it
uniform float uScale;
uniform float uSink;   // seat cloud top: + rises (sleep), - dents (landing)
uniform float uSwell;
uniform float uWisp;   // 1 on mobile: the cloud thins to a soft wisp at the crop line
uniform float uQ;      // 1 full, 0 cheaper (mobile / slow GPU)
uniform float uAct;    // 1 while any part/puff is alive
uniform vec4 uPart[${PART_SLOTS}]; // qx, qy, t0, strength (negative = puff)

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}
float fbm(vec2 p, int oct) {
  float a = 0.5, s = 0.0;
  for (int i = 0; i < 4; i++) {
    if (i >= oct) break;
    s += a * vnoise(p);
    p = p * 2.03 + vec2(17.3, 9.1);
    a *= 0.5;
  }
  return s / (1.0 - pow(0.5, float(oct)));
}

// xy: how far content slid aside (q units), z: hole (+) or swell (-), w: backlit rim around a hole
vec4 partField(vec2 q) {
  vec4 r = vec4(0.0);
  if (uAct < 0.5) return r;
  for (int i = 0; i < ${PART_SLOTS}; i++) {
    vec4 pt = uPart[i];
    float a = uTime - pt.z;
    if (pt.w == 0.0 || a < 0.0 || a > 6.0) continue;
    float se = pt.w * exp(-a / 2.6);
    vec2 d = q - pt.xy;
    float R = 0.16 + 0.015 * a;
    float w = exp(-dot(d, d) / (R * R));
    r.xy += d / (length(d) + 0.02) * 0.10 * abs(se) * w;
    r.z += (se > 0.0 ? 0.35 : 0.25) * se * w;
    r.w += max(se, 0.0) * 4.0 * w * (1.0 - w);
  }
  return r;
}

// the plump cloud he sits on. pc: relative to the seat line, bear-centred. returns rgb + alpha
vec4 seatCloud(vec2 pc, vec4 F, float zoom, float drift) {
  float s = uScale;
  float hw = 0.62 * s, hv = 0.2 * s;
  float yc = 0.05 * s - hv + uSink;
  vec2 pc0 = pc;
  pc -= F.xy * 0.35 * smoothstep(0.3 * s, 0.45 * s, abs(pc.x)); // the seat itself never moves
  vec2 p = pc / (0.18 * s) * zoom;
  p.x -= uTime * drift * uAspect / (0.18 * s) * zoom;
  p += 0.012 * sin(uTime * 0.35 + p.x * 3.0);
  int oct = uQ > 0.5 ? 4 : 3;
  float n = fbm(p, oct);
  float d0 = 1.0 - length(vec2(pc.x / hw, (pc.y - yc) / hv));
  float amp = 0.95 * uSwell;
  float d = 0.5 + d0 * 1.15 + (n - 0.5) * amp;
  // second tap, nudged toward the moon: where it is thinner than here, the edge faces the light
  vec2 toM = normalize(vec2(0.65, 0.76));
  float nL = fbm(p + toM * 0.1 * zoom, 3);
  float d0L = 1.0 - length(vec2((pc.x + toM.x * 0.02) / hw, (pc.y + toM.y * 0.02 - yc) / hv));
  float dL = 0.5 + d0L * 1.15 + (nL - 0.5) * amp;
  float lobe = smoothstep(0.3 * s, 0.45 * s, abs(pc0.x));
  float hz = F.z > 0.0 ? F.z * 0.35 * lobe : F.z;
  d -= hz;
  dL -= hz;
  float e = (yc - pc.y) / hv; // > 0 below the middle
  float shade = clamp((d - dL) * 7.0 + 0.32 - e * 0.18, 0.0, 1.0);
  vec3 col = mix(vec3(0.93, 0.78, 0.69), vec3(0.99, 0.91, 0.84), smoothstep(0.0, 0.5, shade));
  col = mix(col, vec3(1.0, 0.985, 0.96), smoothstep(0.5, 1.0, shade));
  col = mix(col, vec3(1.0, 0.84, 0.66), (1.0 - smoothstep(0.55, 0.85, d)) * smoothstep(-0.1, 0.5, e) * 0.5); // warm underside
  vec2 pq = vec2(pc0.x / (0.22 * s), pc0.y / (0.08 * s));
  col += vec3(1.0, 0.75, 0.5) * exp(-dot(pq, pq)) * 0.08; // light pool from the bear
  col = mix(col, vec3(1.0, 0.97, 0.93), clamp(-F.z * 2.5, 0.0, 0.6)); // puff
  col += vec3(1.0, 0.8, 0.6) * F.w * 0.08;
  float bot = smoothstep(0.35, 0.95, e); // the bottom melts away
  col = mix(col, vec3(0.95, 0.78, 0.66), bot);
  float wisp = mix(1.0, smoothstep(-0.1 * s, 0.01 * s, pc0.y) * 0.8, uWisp);
  return vec4(col, smoothstep(uWisp > 0.5 ? 0.5 : 0.42, 0.7, d) * (1.0 - bot) * 0.96 * wisp);
}`;

// transparent canvas over the CSS gradient: the only thing this pass draws is the soft cloud bank the bear sits on
export const backdropFragment = /* glsl */ `
varying vec2 vUv;
${cloudCommon}

void main() {
  vec2 qw = vec2((vUv.x - 0.5) * uAspect, vUv.y);
  vec2 pc = vec2((vUv.x - uCx) * uAspect, vUv.y - uSeat);
  if (abs(pc.x) >= 0.84 * uScale || pc.y <= -0.5 * uScale || pc.y >= 0.2 * uScale) discard;
  vec4 c = seatCloud(pc, partField(qw), 1.0, 0.0);
  gl_FragColor = vec4(c.rgb, c.a);
}`;

// thin band across the seat line, in front of the bear: the cloud fluffs over his cut line
export const lipVertex = /* glsl */ `
uniform float uSeat;
uniform float uScale;
uniform float uSink;
varying vec2 vUv;
void main() {
  float v = mix(uSeat - 0.02, uSeat + 0.075 * uScale + max(uSink, 0.0), uv.y);
  vUv = vec2(uv.x, v);
  gl_Position = vec4(position.x, v * 2.0 - 1.0, 0.0, 1.0);
}`;

export const lipFragment = /* glsl */ `
varying vec2 vUv;
${cloudCommon}
void main() {
  vec2 qw = vec2((vUv.x - 0.5) * uAspect, vUv.y);
  vec2 pc = vec2((vUv.x - uCx) * uAspect, vUv.y - uSeat);
  vec4 F = partField(qw);
  F *= vec4(0.5 / 0.35, 0.5 / 0.35, 0.5 / 0.35, 1.0); // seatCloud applies 0.35 to the slide and holes; the lip wants 0.5
  vec4 c = seatCloud(pc, F, 1.15, 0.012);
  float top = 0.075 * uScale + max(uSink, 0.0);
  float a = c.a * smoothstep(top, top - 0.03 * uScale, pc.y) * smoothstep(-0.02, -0.005, pc.y);
  gl_FragColor = vec4(c.rgb, a);
}`;

export const figureVertex = /* glsl */ `
attribute vec4 aCol;
varying vec4 vCol;
varying vec3 vN;
varying vec3 vWorld;
void main() {
  vCol = aCol;
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorld = wp.xyz;
  vN = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;

// soft two-tone clay: dusky cool shadows, warm rim from the amber glow, bounce light off the cloud
export const figureFragment = /* glsl */ `
uniform float uScale;
uniform float uCut; // world y of the seat line
varying vec4 vCol;
varying vec3 vN;
varying vec3 vWorld;
void main() {
  float yy = vWorld.y - uCut;
  if (yy < -0.02) discard; // the lip hides the soft cut
  vec3 n = normalize(vN);
  vec3 v = normalize(cameraPosition - vWorld);
  vec3 L = normalize(vec3(-0.65, 0.6, 0.42));
  float t = smoothstep(0.2, 0.85, dot(n, L) * 0.5 + 0.5);
  vec3 col = mix(vCol.rgb * vec3(0.58, 0.4, 0.38), vCol.rgb * 0.97, t);
  col *= mix(0.78, 1.0, smoothstep(-0.7, 0.3, n.y)); // soft occlusion on undersides
  col += vec3(1.0, 0.62, 0.32) * pow(1.0 - max(dot(n, v), 0.0), 2.6) * 0.3;
  col += vec3(1.0, 0.55, 0.25) * max(-n.y, 0.0) * 0.2;
  col += vec3(1.0, 0.96, 0.9) * pow(max(dot(n, normalize(L + v)), 0.0), 70.0) * vCol.a * 1.1;
  float y = yy / uScale;
  col *= 1.0 - 0.3 * exp(-y * 10.0);
  col += vec3(1.0, 0.6, 0.3) * exp(-y * 60.0) * 0.4;
  gl_FragColor = vec4(col, smoothstep(-0.02, 0.08, yy));
}`;

export const fluffVertex = /* glsl */ `
attribute float aSize;
attribute vec4 aCol;
uniform float uK;
varying vec4 vC;
void main() {
  vC = aCol;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = aSize * uK / -mv.z;
}`;

export const fluffFragment = /* glsl */ `
uniform sampler2D uMap;
varying vec4 vC;
void main() { gl_FragColor = vec4(vC.rgb, texture2D(uMap, gl_PointCoord).a * vC.a); }`;
