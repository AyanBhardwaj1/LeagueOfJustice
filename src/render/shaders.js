// League of Justice: GLSL sources. Owner: render.
// Shared chunks (FRAME_UBO, SHADOW_FN, LIGHT_FN, FINISH_FN) are also used by chartech's skinned fighters:
// paste them into a shader by string concatenation. The Frame block is bound to uniform binding point 0.

export const HEADER = `#version 300 es
precision highp float;
precision highp int;
`;

// std140, 416 bytes. Byte offsets in comments; renderer.js fills it in this exact order.
export const FRAME_UBO = `
layout(std140) uniform Frame {
  mat4 uViewProj;     // 0
  mat4 uView;         // 64
  mat4 uShadowMat;    // 128  world -> shadow uv (xy) and depth (z), 0..1
  vec4 uCamPos;       // 192  xyz camera, w time seconds
  vec4 uKeyDir;       // 208  xyz toward key light, w shadow strength
  vec4 uKeyColor;     // 224  rgb linear, w exposure
  vec4 uSkyColor;     // 240  hemisphere up, w fog density
  vec4 uGroundColor;  // 256  hemisphere down, w fog start (m)
  vec4 uFogColor;     // 272  rgb, w height fog falloff
  vec4 uRimDir[2];    // 288  per fighter slot: xyz toward rim light, w intensity
  vec4 uRimColor[2];  // 320  rgb, w unused
  vec4 uFlash;        // 352  rgb tint, w amount
  vec4 uShadowParams; // 368  x 1/size, y bias, z key pool radius (shadow uv units), w pool softness
  vec4 uFillDir;      // 384  xyz toward the stage fill light (baked, no shadow), w unused
  vec4 uFillColor;    // 400  rgb, w unused
};
`;

export const SHADOW_FN = `
uniform highp sampler2DShadow uShadowMap;
// Key light visibility at a world position: PCF shadow times the moving light pool (spot cookie).
float lojShadow(vec3 P, vec3 N) {
  vec3 Pb = P + N * 0.02;
  vec4 s = uShadowMat * vec4(Pb, 1.0);
  vec3 c = s.xyz / s.w;
  float d = c.z - uShadowParams.y;
  float t = uShadowParams.x * 1.5;
  float v = texture(uShadowMap, vec3(c.xy, d)) * 0.36;
  v += texture(uShadowMap, vec3(c.xy + vec2( t,  t * 0.4), d)) * 0.16;
  v += texture(uShadowMap, vec3(c.xy + vec2(-t, -t * 0.4), d)) * 0.16;
  v += texture(uShadowMap, vec3(c.xy + vec2(-t * 0.4,  t), d)) * 0.16;
  v += texture(uShadowMap, vec3(c.xy + vec2( t * 0.4, -t), d)) * 0.16;
  vec2 o = c.xy - 0.5;
  float pool = 1.0 - smoothstep(uShadowParams.z - uShadowParams.w, uShadowParams.z, length(o * vec2(1.0, 1.6)));
  float inside = step(0.0, c.x) * step(c.x, 1.0) * step(0.0, c.y) * step(c.y, 1.0);
  v = mix(1.0, v, inside);
  return mix(1.0, v, uKeyDir.w) * mix(0.18, 1.0, pool);
}
`;

export const LIGHT_FN = `
// Shared lit model for fighters and props: wrap diffuse, hemisphere + fill ambient, key with shadow, gloss, rim per slot.
vec3 lojLight(vec3 alb, vec3 N, vec3 P, float gloss, int slot, float ao) {
  vec3 V = normalize(uCamPos.xyz - P);
  float hemi = N.y * 0.5 + 0.5;
  vec3 amb = mix(uGroundColor.rgb, uSkyColor.rgb, hemi);
  float fill = max(dot(N, uFillDir.xyz) * 0.6 + 0.4, 0.0);
  amb += uFillColor.rgb * fill;
  float sh = lojShadow(P, N);
  float ndl = dot(N, uKeyDir.xyz);
  float diff = clamp((ndl + 0.3) / 1.3, 0.0, 1.0);
  diff *= diff;
  vec3 H = normalize(uKeyDir.xyz + V);
  float ndh = max(dot(N, H), 0.0);
  float shin = mix(10.0, 90.0, gloss);
  float spec = pow(ndh, shin) * (0.04 + gloss * 0.5) * (shin + 8.0) / 40.0;
  float fres = pow(1.0 - max(dot(N, V), 0.0), 4.0);
  vec3 col = alb * (amb * ao + uKeyColor.rgb * diff * sh);
  col += uKeyColor.rgb * spec * sh * step(0.0, ndl);
  col += amb * fres * (0.15 + gloss * 0.35);
  if (slot >= 0 && slot < 2) {
    vec4 rd = uRimDir[slot];
    float rim = pow(1.0 - max(dot(N, V), 0.0), 2.5) * clamp(dot(N, rd.xyz) * 0.7 + 0.45, 0.0, 1.0);
    col += uRimColor[slot].rgb * rim * rd.w;
  }
  return col;
}
`;

export const FINISH_FN = `
// Fog, exposure, filmic tonemap (ACES fit) and output gamma. Every scene shader ends with this.
vec3 lojTone(vec3 c) {
  c *= uKeyColor.w;
  c = (c * (2.51 * c + 0.03)) / (c * (2.43 * c + 0.59) + 0.14);
  return pow(clamp(c, 0.0, 1.0), vec3(1.0 / 2.2));
}
vec3 lojFinish(vec3 c, vec3 P) {
  float dist = length(P - uCamPos.xyz);
  float f = 1.0 - exp(-uSkyColor.w * max(dist - uGroundColor.w, 0.0));
  f *= exp(-max(P.y, 0.0) * uFogColor.w);
  c = mix(c, uFogColor.rgb, clamp(f, 0.0, 1.0));
  c = mix(c, uFlash.rgb, uFlash.w);
  return lojTone(c);
}
`;

// ---------------------------------------------------------------- blob (ellipsoids and rounded boxes)
export const BLOB_VS = (shadow) => HEADER + (shadow ? '#define SHADOW_PASS\n' : '') + FRAME_UBO + `
layout(location=0) in vec3 aN;
layout(location=1) in vec3 aIn;
layout(location=2) in vec4 iC;   // centre xyz, bevel radius (0 = ellipsoid)
layout(location=3) in vec4 iX;   // axis x * half size, w material
layout(location=4) in vec4 iY;   // axis y * half size, w slot (0,1 fighters, -1 none)
layout(location=5) in vec4 iZ;   // axis z * half size, w emissive
layout(location=6) in vec4 iCol; // rgb linear, w gloss
#ifdef SHADOW_PASS
uniform mat4 uLightVP;
#else
out vec3 vP; out vec3 vN; out vec3 vCol; out vec4 vM; out vec3 vL;
#endif
void main() {
  float sx = max(length(iX.xyz), 1e-5), sy = max(length(iY.xyz), 1e-5), sz = max(length(iZ.xyz), 1e-5);
  mat3 R = mat3(iX.xyz / sx, iY.xyz / sy, iZ.xyz / sz);
  vec3 s = vec3(sx, sy, sz);
  vec3 local; vec3 nl;
  if (iC.w > 0.0) {
    float b = min(iC.w, min(sx, min(sy, sz)));
    local = aIn * (s - b) + aN * b; nl = aN;
  } else { local = aN * s; nl = aN / s; }
  vec3 P = iC.xyz + R * local;
#ifdef SHADOW_PASS
  gl_Position = uLightVP * vec4(P, 1.0);
#else
  vP = P; vN = normalize(R * nl); vCol = iCol.rgb; vM = vec4(iCol.w, iY.w, iZ.w, iX.w);
  vL = aN;
  gl_Position = uViewProj * vec4(P, 1.0);
#endif
}
`;

// ---------------------------------------------------------------- capsule (tapered limbs)
export const CAPS_VS = (shadow) => HEADER + (shadow ? '#define SHADOW_PASS\n' : '') + FRAME_UBO + `
layout(location=0) in vec3 aN;
layout(location=1) in float aEnd;
layout(location=2) in vec4 iA;   // end A xyz, radius A
layout(location=3) in vec4 iB;   // end B xyz, radius B
layout(location=4) in vec4 iRef; // reference direction for the local x axis, w slot
layout(location=5) in vec4 iCol; // rgb, gloss
layout(location=6) in vec4 iExt; // x emissive, y material
#ifdef SHADOW_PASS
uniform mat4 uLightVP;
#else
out vec3 vP; out vec3 vN; out vec3 vCol; out vec4 vM; out vec3 vL;
#endif
void main() {
  vec3 axis = iB.xyz - iA.xyz; float L = length(axis);
  vec3 Y = L > 1e-5 ? axis / L : vec3(0.0, 1.0, 0.0);
  vec3 X = iRef.xyz - Y * dot(iRef.xyz, Y); float lx = length(X);
  if (lx < 1e-4) { X = abs(Y.x) < 0.9 ? cross(Y, vec3(1.0, 0.0, 0.0)) : cross(Y, vec3(0.0, 0.0, 1.0)); lx = length(X); }
  X /= lx;
  vec3 Z = cross(X, Y);
  vec3 n = X * aN.x + Y * aN.y + Z * aN.z;
  float r = mix(iA.w, iB.w, aEnd);
  vec3 P = mix(iA.xyz, iB.xyz, aEnd) + n * r;
#ifdef SHADOW_PASS
  gl_Position = uLightVP * vec4(P, 1.0);
#else
  float taper = L > 1e-4 ? (iA.w - iB.w) / L : 0.0;
  vP = P; vN = normalize(n + Y * taper * (1.0 - abs(aN.y)));
  vCol = iCol.rgb; vM = vec4(iCol.w, iRef.w, iExt.x, iExt.y);
  vL = vec3(aN.x, aEnd * 2.0 - 1.0 + aN.y * 0.3, aN.z);
  gl_Position = uViewProj * vec4(P, 1.0);
#endif
}
`;

// Shared fragment for blobs and capsules. vM = (gloss, slot, emissive, material).
// material: 0 suit/matte, 1 skin, 2 metal/armour, 3 stone (debris), 4 energy (projectile core), 5 visor
export const BODY_FS = HEADER + FRAME_UBO + SHADOW_FN + LIGHT_FN + FINISH_FN + `
in vec3 vP; in vec3 vN; in vec3 vCol; in vec4 vM; in vec3 vL;
out vec4 fragColor;
float h3(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
void main() {
  vec3 N = normalize(vN);
  if (!gl_FrontFacing) N = -N;
  int slot = int(floor(vM.y + 0.5));
  float mat = vM.w;
  vec3 alb = vCol;
  float gloss = vM.x;
  if (mat > 2.5 && mat < 3.5) {
    float sp = h3(floor(vL * 9.0 + vP * 3.0));
    alb *= 0.82 + 0.3 * sp;
  } else if (mat > 0.5 && mat < 1.5) {
    float t = 1.0 - abs(dot(N, uKeyDir.xyz));
    alb = mix(alb, alb * vec3(1.15, 0.85, 0.8), t * 0.35);
  } else if (mat < 0.5) {
    float seam = smoothstep(0.035, 0.0, abs(vL.x)) * 0.25;
    alb *= 1.0 - seam;
  }
  float ao = mix(0.72, 1.0, clamp(vP.y * 1.4 + 0.3, 0.0, 1.0));
  vec3 col = lojLight(alb, N, vP, gloss, slot, ao);
  if (mat > 3.5 && mat < 4.5) {
    float fres = pow(1.0 - abs(dot(N, normalize(uCamPos.xyz - vP))), 2.0);
    col = vCol * (2.5 + 4.0 * fres);
  } else if (mat > 4.5) {
    float V = max(dot(N, normalize(uCamPos.xyz - vP)), 0.0);
    col = mix(col, vCol * 3.0, 0.65) + vec3(1.0) * pow(V, 24.0) * 0.6;
  }
  col += vCol * vM.z;
  fragColor = vec4(lojFinish(col, vP), 1.0);
}
`;

export const DEPTH_FS = HEADER + `
out vec4 fragColor;
void main() { fragColor = vec4(1.0); }
`;

// ---------------------------------------------------------------- stage (static, baked vertex light)
export const STAGE_VS = (shadow) => HEADER + (shadow ? '#define SHADOW_PASS\n' : '') + FRAME_UBO + `
layout(location=0) in vec3 aP;
layout(location=1) in vec3 aN;
layout(location=2) in vec3 aAlb;
layout(location=3) in vec4 aBake;  // procedural: linear rgb (w 1); scene files: RGBM bytes
layout(location=4) in vec3 aM;     // material, seed, sway weight (0..255)
uniform vec4 uStageP;              // x 1 = packed scene-file vertex, yzw origin offset (m)
#ifdef SHADOW_PASS
uniform mat4 uLightVP;
#else
out vec3 vP; out vec3 vN; out vec3 vAlb; out vec3 vBake; out vec2 vM;
#endif
void main() {
  vec3 P = aP + uStageP.yzw;
  float sway = aM.z / 255.0;
  if (sway > 0.0) {
    float t = uCamPos.w;
    P.x += sin(t * 1.7 + aM.y * 0.37 + P.y * 0.8) * 0.12 * sway;
    P.z += sin(t * 2.3 + aM.y * 0.21) * 0.08 * sway;
  }
#ifdef SHADOW_PASS
  gl_Position = uLightVP * vec4(P, 1.0);
#else
  vP = P; vN = normalize(aN + vec3(1e-6)); vM = aM.xy;
  if (uStageP.x > 0.5) { vAlb = pow(aAlb, vec3(2.2)); vBake = aBake.rgb * aBake.a * 8.0; }
  else { vAlb = aAlb; vBake = aBake.rgb; }
  gl_Position = uViewProj * vec4(P, 1.0);
#endif
}
`;

// materials: 0 lit, 1 water, 2 window (twinkle), 3 sky, 4 metal, 5 lamp (steady emissive), 6 wet floor
export const STAGE_FS = HEADER + FRAME_UBO + SHADOW_FN + FINISH_FN + `
in vec3 vP; in vec3 vN; in vec3 vAlb; in vec3 vBake; in vec2 vM;
out vec4 fragColor;
uniform vec4 uPulse; // x heavy-hit pulse 0..1, y time-low beacon 0..1
uniform vec4 uMoon;  // xyz toward the moon, w disc size (0 = default)
float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
vec3 skyCol(vec3 d) {
  float h = clamp(d.y, -0.2, 1.0);
  vec3 c = mix(vec3(0.05, 0.07, 0.12), vec3(0.008, 0.012, 0.03), pow(clamp(h, 0.0, 1.0), 0.5));
  c += vec3(0.10, 0.06, 0.09) * exp(-max(h, 0.0) * 9.0);
  vec3 md = uMoon.w > 0.0 ? normalize(uMoon.xyz) : normalize(vec3(-0.35, 0.42, -1.0));
  float ms = uMoon.w > 0.0 ? uMoon.w : 1.0;
  float m = max(dot(d, md), 0.0);
  c += vec3(0.9, 0.92, 1.0) * smoothstep(1.0 - 0.0006 * ms * ms, 1.0 - 0.0003 * ms * ms, m) * 3.0;
  c += vec3(0.25, 0.3, 0.45) * pow(m, 60.0) * 0.6;
  return c;
}
void main() {
  float mat = vM.x;
  vec3 P = vP;
  vec3 N = normalize(vN);
  float t = uCamPos.w;
  vec3 V = normalize(uCamPos.xyz - P);
  vec3 col;
  if (mat > 2.5 && mat < 3.5) {
    vec3 d = normalize(P - uCamPos.xyz);
    col = skyCol(d);
    vec2 sp = floor(d.xy / max(-d.z, 0.2) * 260.0);
    float st = step(0.9965, h2(sp)) * smoothstep(0.02, 0.3, d.y);
    col += vec3(0.8, 0.85, 1.0) * st * (0.5 + 0.5 * sin(t * 2.0 + h2(sp + 3.0) * 30.0));
    float cl = n2(vec2(d.x * 3.0 + t * 0.01, d.y * 9.0)) * n2(vec2(d.x * 7.0 - t * 0.006, d.y * 21.0));
    col = mix(col, vec3(0.06, 0.06, 0.09), smoothstep(0.25, 0.6, cl) * 0.6 * smoothstep(0.0, 0.25, d.y));
    fragColor = vec4(lojTone(col), 1.0);
    return;
  }
  if (mat > 0.5 && mat < 1.5) {
    vec2 q = P.xz;
    float w1 = n2(q * vec2(1.2, 3.0) + vec2(t * 0.3, t * 0.12));
    float w2 = n2(q * vec2(3.1, 7.0) - vec2(t * 0.25, -t * 0.2));
    vec3 Nw = normalize(vec3((w1 - 0.5) * 0.35 + (w2 - 0.5) * 0.2, 1.0, (w2 - 0.5) * 0.5));
    vec3 R = reflect(-V, Nw);
    float fres = 0.04 + 0.96 * pow(1.0 - max(dot(Nw, V), 0.0), 5.0);
    vec3 refl = skyCol(R);
    float streak = 0.0;
    for (int i = 0; i < 4; i++) {
      float lx = -9.0 + float(i) * 6.0;
      streak += exp(-pow((P.x - lx + (w1 - 0.5) * 0.8) * 2.2, 2.0)) * (0.5 + 0.5 * w2);
    }
    refl += vec3(1.0, 0.62, 0.28) * streak * 0.5;
    vec3 deep = vAlb * (vBake * 0.6 + 0.02);
    col = mix(deep, refl, fres);
    float sh = lojShadow(P, Nw);
    vec3 H = normalize(uKeyDir.xyz + V);
    col += uKeyColor.rgb * pow(max(dot(Nw, H), 0.0), 200.0) * 2.0 * sh;
    fragColor = vec4(lojFinish(col, P), 1.0);
    return;
  }
  if (mat > 1.5 && mat < 2.5) {
    float seed = vM.y;
    float on = step(0.35, h2(vec2(seed, floor(t * 0.05 + seed))));
    float fl = 0.85 + 0.15 * sin(t * (1.0 + seed * 3.0) + seed * 40.0);
    col = vAlb * (0.06 + on * 2.2 * fl);
    fragColor = vec4(lojFinish(col, P), 1.0);
    return;
  }
  if (mat > 6.5 && mat < 7.5) {
    // glass: sky/fresnel reflection over a soft inner glow of its own colour (no screen read)
    float fres = 0.06 + 0.94 * pow(1.0 - max(dot(N, V), 0.0), 4.0);
    vec3 R = reflect(-V, N);
    vec3 refl = skyCol(R) * 1.5 + uKeyColor.rgb * pow(max(dot(R, uKeyDir.xyz), 0.0), 60.0) * lojShadow(P, N);
    vec3 inner = vAlb * (vBake * 1.4 + 0.08) * (0.7 + 0.3 * sin(t * 0.9 + vM.y));
    col = mix(inner, refl, fres);
    fragColor = vec4(lojFinish(col, P), 1.0);
    return;
  }
  if (mat > 7.5 && mat < 8.5) {
    // pulse strips: calm glow, flare on heavy hits, red throb when time is low
    float wave = 0.5 + 0.5 * sin(P.x * 1.7 - t * 2.0 + vM.y);
    vec3 base = vAlb * (0.55 + 0.25 * wave);
    base += vAlb * uPulse.x * 4.0 * (0.6 + 0.4 * wave);
    base = mix(base, vec3(2.2, 0.15, 0.08) * (0.5 + 0.5 * sin(t * 9.0)), uPulse.y * 0.7);
    fragColor = vec4(lojFinish(base * 1.6, P), 1.0);
    return;
  }
  if (mat > 4.5 && mat < 5.5) {
    float fl = 0.92 + 0.08 * sin(t * 13.0 + vM.y * 20.0) * sin(t * 3.7 + vM.y);
    col = vAlb * 4.0 * fl;
    fragColor = vec4(lojFinish(col, P), 1.0);
    return;
  }
  float sh = lojShadow(P, N);
  float ndl = max(dot(N, uKeyDir.xyz), 0.0);
  vec3 alb = vAlb;
  float g = n2(P.xz * 6.0 + P.y * 3.0) * 0.5 + n2(P.xy * 13.0 + P.z * 5.0) * 0.5;
  alb *= 0.86 + 0.24 * g;
  float gloss = mat > 3.5 && mat < 4.5 ? 0.7 : (mat > 5.5 ? 0.85 : 0.15);
  vec3 H = normalize(uKeyDir.xyz + V);
  float spec = pow(max(dot(N, H), 0.0), mix(12.0, 120.0, gloss)) * gloss * 1.2;
  col = alb * (vBake + uKeyColor.rgb * ndl * sh) + uKeyColor.rgb * spec * sh;
  if (mat > 5.5) {
    float streak = 0.0;
    for (int i = 0; i < 4; i++) {
      float lx = -9.0 + float(i) * 6.0;
      streak += exp(-pow((P.x - lx) * 1.6, 2.0));
    }
    float wet = smoothstep(0.35, 0.75, n2(P.xz * 0.9));
    col += vec3(1.0, 0.6, 0.3) * streak * wet * 0.08 * pow(1.0 - max(dot(N, V), 0.0), 2.0);
  }
  fragColor = vec4(lojFinish(col, P), 1.0);
}
`;

// ---------------------------------------------------------------- particles (billboards, streaks, rings)
export const FX_VS = HEADER + FRAME_UBO + `
layout(location=0) in vec4 iP;   // xyz, size (m)
layout(location=1) in vec4 iCol; // rgb linear intensity, alpha
layout(location=2) in vec4 iV;   // velocity xyz (m/s) for streaks, w shape
layout(location=3) in vec4 iE;   // x rotation, y stretch, z age 0..1, w aspect
out vec2 vUv; out vec4 vCol; out vec3 vE; flat out int vShape;
void main() {
  int id = gl_VertexID;
  vec2 c = vec2(float(id & 1) * 2.0 - 1.0, float((id >> 1) & 1) * 2.0 - 1.0);
  vec3 camR = vec3(uView[0][0], uView[1][0], uView[2][0]);
  vec3 camU = vec3(uView[0][1], uView[1][1], uView[2][1]);
  vec3 camF = vec3(uView[0][2], uView[1][2], uView[2][2]);
  int shape = int(iV.w + 0.5);
  vec3 ax = camR, ay = camU;
  float sx = iP.w, sy = iP.w * iE.w;
  if (iE.y > 0.0) {
    vec3 v = iV.xyz - camF * dot(iV.xyz, camF);
    float lv = length(v);
    if (lv > 1e-4) { ax = v / lv; ay = normalize(cross(camF, ax)); sx = iP.w + iE.y * lv; }
  } else if (shape != 3 && shape != 7) {
    float cr = cos(iE.x), sr = sin(iE.x);
    ax = camR * cr + camU * sr; ay = -camR * sr + camU * cr;
  }
  vec3 P = iP.xyz + ax * c.x * sx + ay * c.y * sy;
  vUv = c; vCol = iCol; vE = iE.xyz; vShape = shape;
  gl_Position = uViewProj * vec4(P, 1.0);
}
`;

export const FX_FS = HEADER + FRAME_UBO + `
in vec2 vUv; in vec4 vCol; in vec3 vE; flat in int vShape;
out vec4 fragColor;
void main() {
  float r = length(vUv);
  float a = 0.0;
  vec3 c = vCol.rgb;
  if (vShape == 0) {
    a = exp(-r * r * 4.0);
  } else if (vShape == 1) {
    float ay = abs(vUv.y), ax = abs(vUv.x);
    a = (1.0 - smoothstep(0.0, 1.0, ax)) * exp(-ay * ay * 9.0);
    c += vec3(1.0) * exp(-ay * ay * 40.0) * (1.0 - ax);
  } else if (vShape == 2) {
    float n = sin(vUv.x * 5.0 + vE.x * 3.0) * sin(vUv.y * 4.0 - vE.x * 2.0) * 0.15;
    a = smoothstep(1.0, 0.25, r + n) * 0.9;
  } else if (vShape == 3) {
    float w = 0.12 + 0.1 * (1.0 - vE.z);
    a = smoothstep(w, 0.0, abs(r - 0.82));
    c += vec3(0.6) * smoothstep(w * 0.4, 0.0, abs(r - 0.82));
  } else if (vShape == 4) {
    float ax = abs(vUv.x), ay = abs(vUv.y);
    a = max(exp(-ay * 30.0) * (1.0 - ax), exp(-ax * 30.0) * (1.0 - ay)) + exp(-r * r * 12.0);
    c += vec3(0.8) * exp(-r * r * 30.0);
  } else if (vShape == 5) {
    vec2 q = vUv; q.y += 0.25 * (1.0 - q.y * q.y);
    a = smoothstep(1.0, 0.6, length(q * vec2(1.3, 1.0)));
    c *= 0.7 + 0.6 * smoothstep(0.2, -0.6, vUv.x + vUv.y);
  } else if (vShape == 6) {
    a = step(max(abs(vUv.x), abs(vUv.y)), 0.85);
  } else {
    a = smoothstep(1.0, 0.7, r) * (0.35 + 0.65 * smoothstep(0.2, 0.95, r));
  }
  a *= vCol.a;
  if (a < 0.003) discard;
  c *= uKeyColor.w;
  c = c / (1.0 + c * 0.25);
  fragColor = vec4(pow(clamp(c, 0.0, 8.0), vec3(1.0 / 2.2)), clamp(a, 0.0, 1.0));
}
`;

// ---------------------------------------------------------------- hit/hurt box overlay
export const BOX_VS = HEADER + FRAME_UBO + `
layout(location=0) in vec4 iR;   // x0, y0, x1, y1 (world m)
layout(location=1) in vec4 iCol; // rgba
out vec2 vUv; out vec4 vCol;
void main() {
  int id = gl_VertexID;
  vec2 c = vec2(float(id & 1), float((id >> 1) & 1));
  vec3 P = vec3(mix(iR.x, iR.z, c.x), mix(iR.y, iR.w, c.y), 0.6);
  vUv = c; vCol = iCol;
  gl_Position = uViewProj * vec4(P, 1.0);
}
`;
export const BOX_FS = HEADER + `
in vec2 vUv; in vec4 vCol;
out vec4 fragColor;
void main() {
  vec2 px = fwidth(vUv);
  vec2 e = min(vUv, 1.0 - vUv) / max(px, vec2(1e-5));
  float edge = 1.0 - smoothstep(1.0, 2.2, min(e.x, e.y));
  fragColor = vec4(vCol.rgb, clamp(vCol.a * 0.3 + edge * 0.95, 0.0, 1.0));
}
`;

// ---------------------------------------------------------------- post: grade, vignette, flash, dither
export const POST_VS = HEADER + `
out vec2 vUv;
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  vUv = p;
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}
`;
export const POST_FS = HEADER + `
in vec2 vUv;
out vec4 fragColor;
uniform sampler2D uScene;
uniform vec4 uScale;   // xy uv scale of the used viewport, zw texel size
uniform vec4 uVig;     // x strength, y aspect, z time, w grain
uniform vec4 uFlashP;  // rgb, amount (screen flash over everything)
uniform vec4 uGrade;   // x saturation, y contrast, z warm/cool shift, w desaturate (KO / super backdrop)
void main() {
  vec2 uv = vUv * uScale.xy;
  vec3 c = texture(uScene, uv).rgb;
  float l = dot(c, vec3(0.299, 0.587, 0.114));
  c = mix(vec3(l), c, uGrade.x * (1.0 - uGrade.w));
  c = (c - 0.5) * uGrade.y + 0.5;
  c *= vec3(1.0 + uGrade.z * 0.06, 1.0, 1.0 - uGrade.z * 0.06);
  vec2 q = vUv - 0.5; q.x *= uVig.y;
  float v = 1.0 - uVig.x * smoothstep(0.35, 1.05, length(q) * 1.25);
  c *= v;
  c = mix(c, uFlashP.rgb, uFlashP.a);
  float n = fract(sin(dot(gl_FragCoord.xy + uVig.z * 61.0, vec2(12.9898, 78.233))) * 43758.5453);
  c += (n - 0.5) * uVig.w;
  fragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
}
`;
