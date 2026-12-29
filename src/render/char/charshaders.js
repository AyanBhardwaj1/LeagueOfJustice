// League of Justice: shaders for skinned fighters. Owner: chartech.
// One vertex shader (32-byte vertex, 4 bones, Bones UBO at binding 1) and one fragment shader per look:
// skin (wrap diffuse with a red terminator, light through thin parts, two specular lobes), eye (wet cornea over a
// refracted iris), mouth, hair cap, strands (brows, lashes, fuzz; blended), gear (cloth, leather, metal, nacre, rope, rubber).
// The shared lighting inputs and the final fog/tonemap come from render's shaders.js (Frame UBO at binding 0).

import { HEADER, FRAME_UBO, SHADOW_FN, FINISH_FN } from '../shaders.js';

export const MAX_BONES = 128;

const BONES_UBO = `
layout(std140) uniform Bones { vec4 uBones[${MAX_BONES * 3}]; };   // per bone: 3 rows of a 3x4 matrix (model -> world, skinned)
`;

const VS_BODY = `
layout(location=0) in vec3 aPos;      // u16 normalized in the model box
layout(location=1) in uint aMat;
layout(location=2) in vec2 aNrm;      // octahedral
layout(location=3) in vec2 aTan;      // octahedral
layout(location=4) in vec2 aUV;
layout(location=5) in uvec4 aBone;
layout(location=6) in vec4 aWgt;
layout(location=7) in vec4 aX;
layout(location=8) in float aTs;      // tangent handedness
uniform vec3 uBoxLo; uniform vec3 uBoxSize;
vec3 octDec(vec2 e) {
  vec3 n = vec3(e, 1.0 - abs(e.x) - abs(e.y));
  if (n.z < 0.0) n.xy = (1.0 - abs(n.yx)) * vec2(n.x >= 0.0 ? 1.0 : -1.0, n.y >= 0.0 ? 1.0 : -1.0);
  return normalize(n);
}
mat3x4 boneM(uint i) { int k = int(i) * 3; return mat3x4(uBones[k], uBones[k + 1], uBones[k + 2]); }
`;

export const CHAR_VS = (shadow) => HEADER + (shadow ? '#define SHADOW_PASS\n' : '') + FRAME_UBO + BONES_UBO + VS_BODY + `
#ifdef SHADOW_PASS
uniform mat4 uLightVP;
#else
out vec3 vP; out vec3 vN; out vec3 vT; out float vTs; out vec2 vUV; out vec4 vX; flat out uint vMat; out vec3 vEyeV; out vec3 vB;
#endif
void main() {
  vec3 p = uBoxLo + aPos * uBoxSize;
  mat3x4 M = boneM(aBone.x) * aWgt.x + boneM(aBone.y) * aWgt.y + boneM(aBone.z) * aWgt.z + boneM(aBone.w) * aWgt.w;
  vec3 P = vec4(p, 1.0) * M;
#ifdef SHADOW_PASS
  gl_Position = uLightVP * vec4(P, 1.0);
#else
  mat3 R = mat3(M);   // rows; v * R applies the rotation part
  vec3 n = octDec(aNrm), t = octDec(aTan);
  vP = P; vN = normalize(n * R); vT = normalize(t * R); vTs = aTs; vUV = aUV; vX = aX; vMat = aMat; vB = p;
  // view direction in the bind space of the part (eyes: the iris parallax works there)
  vEyeV = normalize(R * (uCamPos.xyz - P));
  gl_Position = uViewProj * vec4(P, 1.0);
#endif
}
`;

const FS_HEAD = `
in vec3 vP; in vec3 vN; in vec3 vT; in float vTs; in vec2 vUV; in vec4 vX; flat in uint vMat; in vec3 vEyeV; in vec3 vB;
uniform int uSlot;
uniform sampler2D uMapA; uniform sampler2D uMapB;
out vec4 fragColor;
const float PI = 3.14159265;
float D_GGX(float ndh, float a) { float a2 = a * a; float d = ndh * ndh * (a2 - 1.0) + 1.0; return a2 / (PI * d * d); }
float V_SmithJ(float ndv, float ndl, float a) { float k = a * 0.5; return 0.25 / ((ndv * (1.0 - k) + k) * (ndl * (1.0 - k) + k)); }
vec3 F_Schlick(vec3 f0, float vh) { return f0 + (1.0 - f0) * pow(1.0 - vh, 5.0); }
vec3 ambient(vec3 N) {
  vec3 a = mix(uGroundColor.rgb, uSkyColor.rgb, N.y * 0.5 + 0.5);
  return a + uFillColor.rgb * max(dot(N, uFillDir.xyz) * 0.6 + 0.4, 0.0);
}
vec3 envSpec(vec3 R, float rough) {   // the stage as a blurred sky over a dark floor
  vec3 a = mix(uGroundColor.rgb, uSkyColor.rgb * 1.3, smoothstep(-0.3, 0.6, R.y));
  return a + uFillColor.rgb * pow(max(dot(R, uFillDir.xyz), 0.0), mix(16.0, 2.0, rough)) * 0.8;
}
vec3 rim(vec3 N, vec3 V, float k) {
  if (uSlot < 0 || uSlot > 1) return vec3(0.0);
  vec4 rd = uRimDir[uSlot];
  float r = pow(1.0 - max(dot(N, V), 0.0), 2.5) * clamp(dot(N, rd.xyz) * 0.7 + 0.45, 0.0, 1.0);
  return uRimColor[uSlot].rgb * r * rd.w * k;
}
vec3 tbn(vec3 nts) {
  vec3 N = normalize(vN); vec3 T = normalize(vT - N * dot(N, vT)); vec3 B = cross(N, T) * (vTs < 0.0 ? -1.0 : 1.0);
  if (!gl_FrontFacing) N = -N;
  return normalize(T * nts.x + B * nts.y + N * nts.z);
}
vec3 sampleN(vec4 b) { vec2 xy = b.xy * 2.0 - 1.0; return vec3(xy, sqrt(max(1.0 - dot(xy, xy), 0.0))); }
// detail finer than the atlas can hold (pores, weave, grain), from a height h through screen derivatives; it fades out
// before it would alias, so far fighters stay calm
vec3 bumpN(vec3 N, float h) {
  vec3 dpx = dFdx(vP), dpy = dFdy(vP); vec3 r1 = cross(dpy, N), r2 = cross(N, dpx); float det = dot(dpx, r1);
  vec3 g = (det < 0.0 ? -1.0 : 1.0) * (dFdx(h) * r1 + dFdy(h) * r2);
  return normalize(abs(det) * N - g);
}
float dh3(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float dn3(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(dh3(i), dh3(i + vec3(1, 0, 0)), f.x), mix(dh3(i + vec3(0, 1, 0)), dh3(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(dh3(i + vec3(0, 0, 1)), dh3(i + vec3(1, 0, 1)), f.x), mix(dh3(i + vec3(0, 1, 1)), dh3(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
float detailFade(float cellsPerMetre) { return 1.0 - smoothstep(0.3, 0.8, length(fwidth(vB)) * cellsPerMetre); }
`;

const SKIN_FS = `
uniform vec3 uTint; uniform float uVein;     // per fighter: a tint on the skin albedo, and raised veins (extra.x masks where)
float h3(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float n3(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(h3(i), h3(i + vec3(1, 0, 0)), f.x), mix(h3(i + vec3(0, 1, 0)), h3(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(h3(i + vec3(0, 0, 1)), h3(i + vec3(1, 0, 1)), f.x), mix(h3(i + vec3(0, 1, 1)), h3(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
void main() {
  vec4 a = texture(uMapA, vUV), b = texture(uMapB, vUV);
  vec3 alb = a.rgb * uTint; float thin = a.a; float rough = clamp(b.z * 0.9 + 0.14, 0.42, 0.92); float ao = b.w;   // skin is satin, never wet: the painted 0.35-0.6 maps to 0.45-0.68
  if (uVein > 0.001 && vX.x > 0.001) {             // ridged noise in the bind pose: lines about 2 cm apart that stay on the skin
    float r = 1.0 - abs(n3(vB * vec3(55.0, 24.0, 55.0)) * 2.0 - 1.0), r2 = 1.0 - abs(n3(vB * vec3(110.0, 50.0, 110.0) + 7.0) * 2.0 - 1.0);
    float vein = max(smoothstep(0.90, 0.975, r), smoothstep(0.93, 0.985, r2) * 0.6) * uVein * vX.x;
    alb = mix(alb, alb * vec3(0.60, 0.40, 0.52), vein); rough = mix(rough, 0.35, vein * 0.5);
  }
  vec3 aoc = ao * mix(vec3(1.0, 0.55, 0.42), vec3(1.0), ao);          // occlusion goes red-brown, never grey
  vec3 N = tbn(sampleN(b)); vec3 Ng = normalize(vN);
  float pf = detailFade(900.0);                    // pores and fine creases, about 1 mm, in the bind pose so they stay on the skin
  if (pf > 0.01) {
    float po = dn3(vB * 900.0) * 0.65 + dn3(vB * 2100.0 + 3.1) * 0.35;
    N = bumpN(N, -po * 0.00007 * pf);
    rough = clamp(rough + (po - 0.5) * 0.10 * pf, 0.28, 0.92);
  }
  vec3 V = normalize(uCamPos.xyz - vP); vec3 L = uKeyDir.xyz; vec3 H = normalize(L + V);
  float sh = lojShadow(vP, Ng);
  float ndl = dot(N, L), ndv = max(dot(N, V), 1e-3);
  // light scatters under the skin: red wraps furthest round the terminator, blue least
  vec3 w = vec3(0.42, 0.20, 0.13);
  vec3 diff = clamp((vec3(ndl) + w) / (1.0 + w), 0.0, 1.0); diff *= diff;
  vec3 shc = vec3(pow(sh, 0.8), pow(sh, 1.1), pow(sh, 1.25));   // the shadow edge stays a little red
  vec3 col = alb * (ambient(N) * aoc + uKeyColor.rgb * diff * shc * mix(vec3(1.0), aoc, 0.5));
  // light through thin parts (ears, nostrils, fingers, lids) when lit from behind
  float back = pow(clamp(dot(V, -L), 0.0, 1.0), 3.0) * thin;
  col += alb * vec3(1.0, 0.32, 0.20) * uKeyColor.rgb * back * 1.6 * sh;
  // two specular lobes: a broad sheen and a tight wet highlight
  float ndl1 = max(ndl, 0.0), ndh = max(dot(N, H), 0.0), vh = max(dot(V, H), 0.0);
  vec3 F = F_Schlick(vec3(0.028), vh);
  // skin's two lobes (oil film and skin surface): a broad one and a tighter one, never a mirror
  float r1 = rough * rough, r2 = max(rough * 0.62, 0.20); r2 *= r2;
  float spec = D_GGX(ndh, r1) * V_SmithJ(ndv, ndl1, r1) * 0.85 + D_GGX(ndh, r2) * V_SmithJ(ndv, ndl1, r2) * 0.15;
  col += uKeyColor.rgb * F * spec * ndl1 * sh * ao * 0.7;
  vec3 R = reflect(-V, N); vec3 Fe = vec3(0.028) + (1.0 - 0.028) * pow(1.0 - ndv, 5.0) * (1.0 - rough) * 0.22;
  col += envSpec(R, max(rough, 0.55)) * Fe * ao * ao;   // skin is not a mirror: the stage reflects only faintly, never in creases
  // light that has travelled under the skin comes back out tinted by it: a soft warm fill in the shadowed side
  col += alb * alb * vec3(1.0, 0.45, 0.30) * uKeyColor.rgb * clamp(0.35 - ndl * 0.5, 0.0, 0.35) * (1.0 - thin * 0.5) * ao * 0.35;
  col += rim(N, V, 0.40) * mix(vec3(1.0), alb * 4.0 + 0.2, 0.65) * (0.6 + 0.4 * (1.0 - rough)) * ao;
  fragColor = vec4(lojFinish(col, vP), 1.0);
}
`;

const EYE_FS = `
uniform vec3 uIris; uniform vec3 uRing;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vnoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
void main() {
  vec2 d = vUV * 2.0 - 1.0; float r0 = length(d);
  vec3 Ev = normalize(vEyeV);                       // view direction in the eye's rest space (eye looks along +z)
  float cornea = smoothstep(0.56, 0.44, r0);
  vec2 q = d - Ev.xy / max(Ev.z, 0.35) * 0.075 * cornea;   // the iris sits behind the cornea: it shifts against the view
  float r = length(q); float ang = atan(q.y, q.x);
  float side = vX.x > 0.5 ? 1.0 : -1.0;
  float IR = 0.484, PR = 0.143;          // iris 11.8 mm, pupil 3.5 mm on a 12.2 mm ball
  // iris: fibres running out from the pupil, an amber ring round it, a dark limbal edge
  float fib = vnoise(vec2(ang * 22.0, r * 9.0)) * 0.6 + vnoise(vec2(ang * 61.0, r * 25.0)) * 0.4;
  vec3 iris = uIris * (0.45 + 0.55 * fib);
  iris = mix(iris, uRing * (0.75 + 0.5 * fib), smoothstep(0.215, 0.180, r) * smoothstep(PR - 0.005, PR + 0.02, r) * 0.7);   // a thin amber ring round the pupil
  iris = mix(iris, vec3(0.010, 0.0048, 0.0031), smoothstep(IR - 0.07, IR - 0.005, r));   // dark outer ring
  vec3 pupil = vec3(0.003);
  vec3 sclera = vec3(0.70, 0.60, 0.50);                                   // #e6d9c9 less a little: warm off-white, never white
  float ax = abs(d.x);
  sclera = mix(sclera, vec3(0.50, 0.38, 0.28), smoothstep(0.55, 0.95, ax));   // browner toward the corners
  sclera = mix(sclera, vec3(0.36, 0.22, 0.13), smoothstep(0.20, 0.0, abs(d.y)) * smoothstep(0.62, 0.50, r0) * smoothstep(IR, IR + 0.06, r0) * 0.45);  // pigment at 3 and 9
  float nasal = smoothstep(0.62, 0.95, -d.x * side);                    // the caruncle side: pink and wet
  sclera = mix(sclera, vec3(0.48, 0.15, 0.12), nasal * 0.6);
  float vein = smoothstep(0.62, 0.95, r0) * smoothstep(0.55, 0.75, vnoise(vec2(ang * 9.0, r0 * 4.0))) * smoothstep(0.3, 0.9, d.x * side);
  sclera = mix(sclera, vec3(0.50, 0.16, 0.13), vein * 0.3);
  float limb = smoothstep(IR + 0.035, IR - 0.01, r);
  vec3 alb = mix(sclera, iris, limb); alb = mix(alb, pupil, smoothstep(PR + 0.012, PR - 0.008, r));
  // the lids shade the top of the ball; the ball is wet and round
  vec3 N = normalize(vN); vec3 V = normalize(uCamPos.xyz - vP); vec3 L = uKeyDir.xyz;
  float lid = mix(1.0, 0.30, smoothstep(0.08, 0.40, d.y)) * mix(1.0, 0.75, smoothstep(-0.30, -0.60, d.y));   // thick upper lid shades the top third
  float sh = lojShadow(vP, N);
  float ndl = dot(N, L);
  vec3 col = alb * (ambient(N) * lid + uKeyColor.rgb * clamp((ndl + 0.3) / 1.3, 0.0, 1.0) * sh * lid * 0.85);
  // cornea: sharp highlight and a reflection of the stage
  vec3 Hh = normalize(L + V); float ndh = max(dot(N, Hh), 0.0); float ndv = max(dot(N, V), 0.0);
  // the lids hide the grazing edge of the ball, so no Fresnel ring there: reflections only on the open middle
  float F = (0.03 + 0.25 * pow(1.0 - ndv, 5.0)) * smoothstep(0.85, 0.45, r0);
  float open_ = smoothstep(0.8, 0.4, r0) * mix(1.0, 0.4, smoothstep(0.1, 0.5, d.y));
  col += (uKeyColor.rgb * pow(ndh, 900.0) * 4.0 + uKeyColor.rgb * pow(ndh, 90.0) * 0.08) * sh * open_;
  // the catchlight: a soft box up and to the left of the camera, so it reads at 10 o'clock from any stage light
  vec3 cup = vec3(0.0, 1.0, 0.0); vec3 cr = normalize(cross(-V, cup)); vec3 cu = cross(cr, -V);
  vec3 Lc = normalize(V + 0.55 * (-0.5 * cr + 0.866 * cu)); float ndc = max(dot(N, normalize(Lc + V)), 0.0);
  col += vec3(1.0, 0.98, 0.95) * smoothstep(0.9945, 0.9970, ndc) * 1.4 * open_;   // about 0.5 mm across
  col += envSpec(reflect(-V, N), 0.05) * F * lid * 1.2;
  col += rim(N, V, 0.4);
  fragColor = vec4(lojFinish(col, vP), 1.0);
}
`;

const MOUTH_FS = `
void main() {
  float shade = vX.x, kind = vX.y, gum = vX.z;
  vec3 alb = kind < 0.35 ? mix(vec3(0.80, 0.74, 0.64), vec3(0.42, 0.11, 0.11), gum) : kind < 0.65 ? vec3(0.40, 0.11, 0.11) : kind < 0.85 ? vec3(0.05, 0.010, 0.010) : vec3(0.30, 0.07, 0.07);
  vec3 N = normalize(vN); if (!gl_FrontFacing) N = -N; vec3 V = normalize(uCamPos.xyz - vP); vec3 L = uKeyDir.xyz;
  float sh = lojShadow(vP, N) * shade;
  vec3 col = alb * (ambient(N) * shade * 0.8 + uKeyColor.rgb * max(dot(N, L), 0.0) * sh);
  vec3 H = normalize(L + V); col += uKeyColor.rgb * pow(max(dot(N, H), 0.0), 60.0) * 0.35 * sh;
  fragColor = vec4(lojFinish(col, vP), 1.0);
}
`;

const HAIRCAP_FS = `
uniform vec3 uHair;
void main() {
  vec4 a = texture(uMapA, vUV), b = texture(uMapB, vUV);
  vec3 alb = a.rgb; float rough = clamp(b.z, 0.2, 0.95); float ao = b.w;
  vec3 N = tbn(sampleN(b)); vec3 V = normalize(uCamPos.xyz - vP); vec3 L = uKeyDir.xyz; vec3 H = normalize(L + V);
  float sh = lojShadow(vP, normalize(vN));
  float ndl = dot(N, L);
  vec3 col = alb * (ambient(N) * ao + uKeyColor.rgb * clamp((ndl + 0.25) / 1.25, 0.0, 1.0) * sh * (0.5 + 0.5 * ao));
  float ndh = max(dot(N, H), 0.0), ndv = max(dot(N, V), 1e-3);
  float r1 = rough * rough;
  col += uKeyColor.rgb * D_GGX(ndh, r1) * V_SmithJ(ndv, max(ndl, 0.0), r1) * 0.05 * max(ndl, 0.0) * sh * ao;
  col += uKeyColor.rgb * pow(ndh, 400.0) * 1.5 * sh * smoothstep(0.45, 0.25, rough) * ao;   // water caught in the coils
  // hair lies combed down and back: a Kajiya-Kay band along that direction (a white one and a coloured, shifted one)
  // reads as hair instead of felt; coils (rough caps) get little of it
  vec3 Td = vec3(0.0, -1.0, -0.35); vec3 Th = normalize(Td - N * dot(N, Td) + 1e-4);
  float th1 = dot(Th, H), th2 = dot(normalize(Th + N * 0.12), H);
  float kk1 = pow(sqrt(max(1.0 - th1 * th1, 0.0)), 90.0), kk2 = pow(sqrt(max(1.0 - th2 * th2, 0.0)), 22.0);
  float straight = smoothstep(0.9, 0.55, rough);
  col += uKeyColor.rgb * (kk1 * 0.08 + alb * kk2 * 0.6) * max(ndl, 0.0) * sh * ao * straight;
  col += rim(N, V, 0.22) * ao * mix(vec3(1.0), alb * 2.5 + 0.05, 0.6);
  fragColor = vec4(lojFinish(col, vP), 1.0);
}
`;

const STRAND_FS = `
uniform vec3 uHair; uniform vec3 uHair2; uniform vec3 uHair3;
void main() {
  float u = vUV.x, t = vUV.y; float shade = vX.x; float kind = vX.y;
  float across = 1.0 - abs(u * 2.0 - 1.0);
  float alpha = smoothstep(0.0, 0.55, across) * (1.0 - smoothstep(0.55, 1.0, t)) * mix(0.9, 1.0, shade);
  if (alpha < 0.02) discard;
  vec3 T = normalize(vT); vec3 N = normalize(vN); vec3 V = normalize(uCamPos.xyz - vP); vec3 L = uKeyDir.xyz;
  float sh = lojShadow(vP, N);
  float tl = dot(T, L), tv = dot(T, V); float sl = sqrt(max(1.0 - tl * tl, 0.0)), sv = sqrt(max(1.0 - tv * tv, 0.0));
  float kk = pow(max(sl * sv - tl * tv, 0.0), 60.0);
  vec3 hc = vX.z < 0.5 ? uHair : (vX.z < 1.5 ? uHair2 : uHair3);  // extra.z: 0 head hair, 1 moustache and beard, 2 brows and lashes
  if (kind > 0.2 && kind < 0.4) hc = hc * 0.35 + vec3(0.004, 0.003, 0.003);   // lashes darker than the brows
  bool facial = kind > 0.4 && kind < 0.5;          // moustache and beard: matte, darker at the root where they sit in shadow
  vec3 alb = hc * mix(0.6, 1.25, shade) * mix(facial ? 0.45 : 0.75, 1.0, smoothstep(0.0, 0.7, t));
  float spk = facial ? 0.05 : 0.18;
  vec3 col = alb * (ambient(N) * 0.8 + uKeyColor.rgb * (0.35 + 0.65 * max(dot(N, L), 0.0)) * sh) + uKeyColor.rgb * hc * kk * spk * sh + rim(N, V, 0.5) * (facial ? 0.2 : 0.5) * (0.4 + 0.6 * hc);
  fragColor = vec4(lojFinish(col, vP) * alpha, alpha);
}
`;

const GEAR_FS = `
void main() {
  vec4 a = texture(uMapA, vUV), b = texture(uMapB, vUV);
  vec3 alb = a.rgb; float rough = clamp(b.z, 0.05, 1.0); float ao = b.w;
  uint m = vMat;
  bool metal = m == 8u; bool nacre = m == 9u; bool cloth = m == 6u || m == 11u; bool woven = m == 13u; bool glow = m == 14u; bool hairv = m == 15u;
  bool leather = m == 7u; bool rope = m == 10u; bool rubber = m == 11u; bool stone = m == 12u;
  // cloth never reads as plastic: woven and stretch cloth, rope and hair have a floor on roughness whatever was painted
  rough = max(rough, woven ? 0.62 : cloth ? 0.42 : rope ? 0.70 : hairv ? 0.42 : leather ? 0.30 : rubber ? 0.34 : stone ? 0.38 : 0.05);
  vec3 N = tbn(sampleN(b));
  // detail finer than the 1024 atlas: weave (about 1 mm), knit, leather grain, stone pitting
  float dfa = detailFade(woven ? 1300.0 : 900.0);
  if (dfa > 0.01 && !metal && !glow && !nacre) {
    float h = 0.0;
    if (woven) { vec3 q = vB * 2600.0; float wv = sin(q.x + q.z) * sin(q.y * 1.02 - q.z * 0.3); h = wv * 0.00005 + (dn3(vB * 700.0) - 0.5) * 0.00004; }
    else if (cloth) h = (dn3(vB * 1500.0) - 0.5) * 0.00003;
    else if (leather) { float g = dn3(vB * 1100.0); h = -abs(g - 0.5) * 0.00008; rough += (g - 0.5) * 0.08 * dfa; }
    else if (stone || rubber) h = (dn3(vB * 800.0) - 0.5) * 0.00006;
    else if (hairv) h = (dn3(vB * vec3(2400.0, 300.0, 2400.0)) - 0.5) * 0.00006;
    N = bumpN(N, h * dfa);
  }
  vec3 V = normalize(uCamPos.xyz - vP); vec3 L = uKeyDir.xyz; vec3 H = normalize(L + V);
  float sh = lojShadow(vP, normalize(vN));
  float ndl = dot(N, L), ndv = max(dot(N, V), 1e-3), ndh = max(dot(N, H), 0.0), vh = max(dot(V, H), 0.0);
  vec3 f0 = metal ? alb : vec3(0.04);
  vec3 dif = metal ? vec3(0.0) : alb;
  if (nacre) {                                     // thin-film colours that move with the view
    vec3 film = 0.5 + 0.5 * cos(6.2832 * (ndv * 2.2 + vec3(0.0, 0.33, 0.67)));
    dif = alb * mix(vec3(1.0), film, 0.35); f0 = mix(vec3(0.05), film * 0.5, 0.6);
  }
  vec3 col = dif * (ambient(N) * ao + uKeyColor.rgb * clamp((ndl + 0.1) / 1.1, 0.0, 1.0) * sh);
  float r1 = rough * rough; float ndl1 = max(ndl, 0.0);
  float sk = woven ? 0.45 : (cloth || hairv) ? 0.7 : 1.0;
  col += uKeyColor.rgb * F_Schlick(f0, vh) * D_GGX(ndh, r1) * V_SmithJ(ndv, ndl1, r1) * ndl1 * sh * sk;
  vec3 Fe = f0 + (max(vec3(1.0 - rough), f0) - f0) * pow(1.0 - ndv, 5.0);
  col += envSpec(reflect(-V, N), rough) * Fe * ao * (metal ? 1.4 : sk);
  if (cloth) col += alb * ambient(N) * pow(1.0 - ndv, 3.0) * 0.6 * ao;   // soft sheen of stretched neoprene
  if (woven) col += alb * (ambient(N) + uKeyColor.rgb * max(ndl, 0.0) * sh) * pow(1.0 - ndv, 4.0) * 0.35 * ao;   // fibres catch the light at grazing angles
  if (glow) col = alb * 2.2 + col * 0.25;                                 // self-lit: lamps, runes, screens
  if (hairv) col += alb * (ambient(N) * 0.5 + uKeyColor.rgb * sh * 0.35) * pow(1.0 - ndv, 2.0) * ao;   // light through the outer hairs
  col += rim(N, V, metal ? 1.2 : 0.8) * (metal ? alb * 1.5 + 0.1 : mix(vec3(0.5 + 0.5 * (1.0 - rough)), alb * 2.0 + 0.04, 0.7)) * ao;   // dark cloth stays dark edge-on
  fragColor = vec4(lojFinish(col, vP), 1.0);
}
`;

const SHADOW_FS = HEADER + `
out vec4 fragColor;
void main() { fragColor = vec4(1.0); }
`;

const FS = (body) => HEADER + FRAME_UBO + SHADOW_FN + FINISH_FN + FS_HEAD + body;
export const CHAR_FS = { skin: FS(SKIN_FS), eye: FS(EYE_FS), mouth: FS(MOUTH_FS), haircap: FS(HAIRCAP_FS), strand: FS(STRAND_FS), gear: FS(GEAR_FS), shadow: SHADOW_FS };
