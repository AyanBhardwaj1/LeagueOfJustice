// Parametric base normals for a fighter profile. Every fighter passes its own names, numbers and overrides,
// so no two fighters share frame data. Command normals, specials, trait, super and vow are written per fighter.
import { h, m } from './lib.mjs';

const S = 'stand', C = 'crouch', A = 'air', D = 'dash';
const CS = ['chain', 'special', 'super'];
const SP = ['special', 'super'];
const r10 = (v) => Math.round(v / 10) * 10;

// template: f = [startup, active, recovery]; b = [x, yFrac, w, hcm] (y as a fraction of height, x/w scale with reach)
export const BASE = {
  c5L: { kind: 'normal', input: '5L', from: S, f: [3, 2, 8], b: [16, 0.7, 48, 18], dmg: 300, g: 'high', hs: 13, bs: 10, s: 0, close: 75, cancel: CS, chain: ['5LL', 'c5M', 'f5M', '2M'], anim: 'jab', tags: ['combo', 'fast'], light: true },
  f5L: { kind: 'normal', input: '5L', from: S, f: [4, 3, 9], b: [18, 0.69, 62, 18], dmg: 300, g: 'high', hs: 13, bs: 10, s: 0, cancel: CS, chain: ['5LL', 'f5M', '2M'], anim: 'jabLong', tags: ['poke'], light: true },
  '5LL': { kind: 'normal', input: '5L', from: S, f: [4, 2, 10], b: [16, 0.66, 54, 20], dmg: 300, g: 'high', hs: 14, bs: 10, s: 0, chainOnly: true, cancel: CS, chain: ['5LLL'], anim: 'cross', tags: ['combo'], light: true },
  '5LLL': { kind: 'normal', input: '5L', from: S, f: [6, 3, 18], b: [14, 0.55, 60, 40], dmg: 450, g: 'mid', hs: 20, bs: 14, s: 1, knock: 'down', launch: [3, 5], push: [20, 22], chainOnly: true, cancel: SP, anim: 'hookHeavy', tags: ['combo', 'ender'] },
  c5M: { kind: 'normal', input: '5M', from: S, f: [5, 3, 13], b: [12, 0.38, 44, 50], dmg: 550, g: 'mid', hs: 18, bs: 14, s: 1, close: 75, cancel: CS, chain: ['5MM', 'c5H', 'f5H', '2H', '3H'], anim: 'knee', tags: ['combo'] },
  f5M: { kind: 'normal', input: '5M', from: S, f: [7, 3, 15], b: [20, 0.6, 86, 22], dmg: 600, g: 'mid', hs: 18, bs: 13, s: 1, cancel: CS, chain: ['5MM', 'f5H', '2H'], anim: 'straightLong', tags: ['poke'] },
  '5MM': { kind: 'normal', input: '5M', from: S, f: [7, 3, 16], b: [18, 0.55, 70, 26], dmg: 500, g: 'mid', hs: 20, bs: 14, s: 1, chainOnly: true, cancel: CS, chain: ['5MMH'], anim: 'hook', tags: ['combo'] },
  '5MMH': { kind: 'normal', input: '5H', from: S, f: [10, 3, 22], b: [10, 0.5, 56, 80], dmg: 800, g: 'mid', hs: 30, bs: 16, s: 2, knock: 'launch', launch: [1, 10], chainOnly: true, cancel: SP, anim: 'uppercut', tags: ['launcher', 'combo'] },
  c5H: { kind: 'normal', input: '5H', from: S, f: [7, 3, 20], b: [12, 0.44, 52, 70], dmg: 850, g: 'mid', hs: 23, bs: 17, s: 2, close: 80, cancel: CS, chain: ['5HH'], anim: 'hammerFist', tags: ['combo'] },
  f5H: { kind: 'normal', input: '5H', from: S, f: [11, 4, 20], b: [24, 0.53, 100, 40], dmg: 950, g: 'mid', hs: 24, bs: 17, s: 2, push: [22, 28], cancel: SP, anim: 'swingWide', tags: ['poke'] },
  '5HH': { kind: 'normal', input: '5H', from: S, f: [9, 3, 24], b: [14, 0.5, 66, 50], dmg: 750, g: 'mid', hs: 24, bs: 16, s: 2, knock: 'down', launch: [6, 6], chainOnly: true, cancel: SP, anim: 'backhand', tags: ['combo', 'ender'] },
  '2L': { kind: 'normal', input: '2L', from: C, f: [3, 2, 8], b: [16, 0, 50, 24], dmg: 250, g: 'low', hs: 12, bs: 9, s: 0, cancel: CS, chain: ['2LL', 'c5L', 'f5L', '2M'], anim: 'lowJab', tags: ['low', 'fast', 'combo'], light: true },
  '2LL': { kind: 'normal', input: '2L', from: C, f: [4, 2, 9], b: [16, 0, 54, 24], dmg: 250, g: 'low', hs: 13, bs: 9, s: 0, chainOnly: true, cancel: CS, chain: ['2M'], anim: 'lowJab', tags: ['low', 'combo'], light: true },
  '2M': { kind: 'normal', input: '2M', from: C, f: [6, 3, 15], b: [20, 0, 80, 26], dmg: 500, g: 'low', hs: 17, bs: 13, s: 1, cancel: CS, chain: ['2MM', '2H'], anim: 'lowKick', tags: ['low', 'poke', 'combo'] },
  '2MM': { kind: 'normal', input: '2M', from: C, f: [8, 3, 16], b: [14, 0.33, 60, 50], dmg: 450, g: 'mid', hs: 19, bs: 14, s: 1, chainOnly: true, cancel: CS, chain: ['2MH'], anim: 'risingKnee', tags: ['combo'] },
  '2MH': { kind: 'normal', input: '2H', from: C, f: [11, 3, 24], b: [10, 0.44, 54, 90], dmg: 750, g: 'mid', hs: 30, bs: 15, s: 2, knock: 'launch', launch: [0, 11], chainOnly: true, cancel: SP, anim: 'uppercut', tags: ['launcher', 'combo'] },
  '2H': { kind: 'normal', input: '2H', from: C, f: [9, 3, 24], b: [20, 0, 100, 22], dmg: 850, g: 'low', hs: 20, bs: 14, s: 2, knock: 'down', launch: [0, 3], cancel: SP, anim: 'sweep', tags: ['low', 'knockdown'] },
  dL: { kind: 'command', input: '5L', from: D, f: [6, 3, 12], b: [16, 0.6, 56, 30], dmg: 400, g: 'mid', hs: 16, bs: 12, s: 0, motion: [[1, 8, 4, 0]], cancel: CS, chain: ['c5M', 'f5M', '2M'], anim: 'stepJab', tags: ['combo'] },
  dM: { kind: 'command', input: '5M', from: D, f: [8, 3, 15], b: [12, 0.33, 54, 60], dmg: 600, g: 'mid', hs: 19, bs: 14, s: 1, motion: [[1, 9, 5, 0]], cancel: CS, chain: ['c5H', '3H'], anim: 'knee', tags: ['combo'] },
  dH: { kind: 'command', input: '5H', from: D, f: [10, 4, 20], b: [10, 0.44, 60, 80], dmg: 900, g: 'mid', hs: 24, bs: 16, s: 2, knock: 'wallsplat', launch: [7, 3], motion: [[1, 12, 6, 0]], cancel: SP, anim: 'shoulderCharge', tags: ['wallsplat'] },
  'j.L': { kind: 'air', input: 'j.L', from: A, f: [4, 8, 8], b: [4, -20, 44, 50], abs: true, dmg: 350, g: 'overhead', hs: 14, bs: 10, s: 0, cancel: ['chain'], chain: ['j.LL', 'j.M', 'j.H'], landing: 4, anim: 'airKnee', tags: ['jumpin', 'fast'] },
  'j.LL': { kind: 'air', input: 'j.L', from: A, f: [4, 5, 10], b: [4, -20, 46, 50], abs: true, dmg: 300, g: 'overhead', hs: 14, bs: 10, s: 0, chainOnly: true, cancel: ['chain'], chain: ['j.M', 'j.H'], landing: 4, anim: 'airKnee', tags: ['air'] },
  'j.M': { kind: 'air', input: 'j.M', from: A, f: [6, 5, 12], b: [6, -10, 50, 50], abs: true, dmg: 550, g: 'overhead', hs: 17, bs: 13, s: 1, cancel: ['chain', 'special'], chain: ['j.MM', 'j.H'], landing: 4, anim: 'airElbow', tags: ['jumpin', 'airtoair'] },
  'j.MM': { kind: 'air', input: 'j.M', from: A, f: [6, 4, 12], b: [6, -10, 52, 50], abs: true, dmg: 450, g: 'overhead', hs: 17, bs: 13, s: 1, knock: 'down', launch: [3, -4], chainOnly: true, landing: 6, anim: 'airPunch', tags: ['air'] },
  'j.H': { kind: 'air', input: 'j.H', from: A, f: [8, 6, 14], b: [-6, -40, 60, 60], abs: true, dmg: 850, g: 'overhead', hs: 20, bs: 15, s: 2, cancel: ['chain', 'special'], chain: ['j.HH'], landing: 4, anim: 'airHammer', tags: ['jumpin', 'crossup'] },
  'j.HH': { kind: 'air', input: 'j.H', from: A, f: [8, 4, 14], b: [0, -30, 56, 60], abs: true, dmg: 600, g: 'overhead', hs: 20, bs: 14, s: 2, knock: 'bounce', launch: [1, -8], chainOnly: true, landing: 8, anim: 'airHammer', tags: ['air', 'bounce'] },
  'j.2M': { kind: 'air', input: 'j.2M', from: A, f: [6, 10, 10], b: [0, -40, 40, 50], abs: true, dmg: 500, g: 'overhead', hs: 16, bs: 12, s: 1, motion: [[1, 16, 1, -3]], cancel: ['chain'], chain: ['j.H'], landing: 6, anim: 'airKneeDown', tags: ['jumpin'] },
  'j.4H': { kind: 'air', input: 'j.4H', from: A, f: [9, 5, 14], b: [-60, -20, 60, 50], abs: true, dmg: 800, g: 'overhead', hs: 19, bs: 14, s: 2, landing: 4, anim: 'airBackKick', tags: ['crossup'] },
  'j.6M': { kind: 'air', input: 'j.6M', from: A, f: [7, 8, 12], multi: [[1, 3, 0.45], [6, 3, 0.55]], b: [10, 0, 54, 40], abs: true, dmg: 650, g: 'overhead', hs: 16, bs: 12, s: 1, cancel: ['special'], landing: 4, anim: 'airSpin', tags: ['airtoair'] },
};

/**
 * P: { h: height cm, reach: x, spd: startup delta for M/H, lspd: light startup, rec: recovery delta, dmg: x,
 *      names: {id: name}, anims: {id: anim}, over: {id: {...template fields}}, skip: [ids], extra: {id: template} }
 */
export function baseKit(P) {
  const out = [];
  const T = { ...BASE, ...(P.extra || {}) };
  for (const [id, t0] of Object.entries(T)) {
    if ((P.skip || []).includes(id)) continue;
    const t = { ...t0, ...((P.over || {})[id] || {}) };
    const name = (P.names || {})[id];
    if (!name) throw new Error(`no name for ${id}`);
    const reach = P.reach ?? 1, dm = P.dmg ?? 1;
    let [st, ac, re] = t.f;
    if (!t.fixed) {
      if (t.light) st = Math.max(2, st + ((P.lspd ?? 3) - 3));
      else st = Math.max(3, st + (P.spd ?? 0));
      re = Math.max(4, re + (t.light ? (P.lrec ?? 0) : (P.rec ?? 0)));
    }
    const y = t.abs ? t.b[1] : Math.round(t.b[1] * P.h);
    const box = [Math.round(t.b[0] * reach), y, Math.round(t.b[2] * reach), t.b[3]];
    const dmg = t.fixed ? t.dmg : r10(t.dmg * dm);
    const hs = t.hs + (t.light ? (P.lhs ?? 0) : (P.hs ?? 0)), bs = t.bs + (t.light ? (P.lbs ?? 0) : (P.bs ?? 0));
    const hitOpts = (o) => ({ s: t.s, knock: t.knock, launch: t.launch, push: t.push, ...o });
    let hits;
    if (t.multi) {
      hits = t.multi.map(([off, len, frac], i) => h(st + off, len, box, r10(dmg * frac), t.g, hs - (i ? 0 : 1), bs - (i ? 0 : 1), hitOpts({ s: Math.max(0, t.s - (i ? 0 : 1)) })));
    } else hits = [h(st + 1, ac, box, dmg, t.g, hs, bs, hitOpts({}))];
    const mv = m(id, name, t.kind, t.input, t.from, st, ac, re, hits, {
      closeWithin: t.close ? Math.round(t.close * reach) : undefined, chainOnly: t.chainOnly, cancel: t.cancel, chain: t.chain,
      motion: t.motion, landing: t.landing, anim: (P.anims || {})[id] || t.anim, tags: t.tags, armor: t.armor, invuln: t.invuln, requires: t.requires, until: t.until,
    });
    out.push(mv);
  }
  return out;
}

// Body boxes from height and half width (cm). lean: 0..1 how low the crouch is.
export function body(H, half, { crouch = 0.54, headW = 0.6 } = {}) {
  const torso = Math.round(H * 0.83), head = H - torso;
  const ch = Math.round(H * crouch), chead = Math.round(H * 0.13);
  return {
    hurt: {
      stand: [[-half, 0, half * 2, torso], [-Math.round(half * headW), torso, Math.round(half * headW * 2), head]],
      crouch: [[-half - 4, 0, (half + 4) * 2, ch], [-Math.round(half * headW) - 2, ch, Math.round(half * headW * 2) + 4, chead]],
      air: [[-half, 10, half * 2, Math.round(H * 0.66)], [-Math.round(half * headW), 10 + Math.round(H * 0.66), Math.round(half * headW * 2), Math.round(H * 0.16)]],
    },
    push: { stand: [-(half - 2), 0, (half - 2) * 2, Math.round(H * 0.93)], crouch: [-half, 0, half * 2, Math.round(H * 0.6)], air: [-(half - 4), 20, (half - 4) * 2, Math.round(H * 0.71)] },
  };
}

export const S_ = S, C_ = C, A_ = A, D_ = D, CS_ = CS, SP_ = SP;

// Generic trio of throws: forward X and back 4X.
export function throws(names, anims = ['throwForward', 'throwBack'], o = {}) {
  const dmg = o.damage ?? 1200, fw = o.forward ?? [9, 6], bk = o.back ?? [-8, 6];
  return [
    m('X', names[0], 'throw', 'X', S, 4, 2, 22,
      [h(5, 2, [14, 40, 46, 120], dmg, 'throw', 0, 0, { s: 2, knock: o.knockF ?? 'down', launch: fw, juggle: 0, meter: [100, 0], stop: 6 })],
      { throw: { frames: o.framesF ?? 44, release: fw, escape: 7, damageAt: (o.framesF ?? 44) - 4, ...(o.extraF || {}) }, anim: anims[0], tags: ['throw'] }),
    m('4X', names[1], 'throw', '4X', S, 4, 2, 22,
      [h(5, 2, [14, 40, 46, 120], o.damageB ?? dmg, 'throw', 0, 0, { s: 2, knock: o.knockB ?? 'down', launch: bk, juggle: 0, meter: [100, 0], stop: 6 })],
      { throw: { frames: o.framesB ?? 48, release: bk, escape: 7, damageAt: (o.framesB ?? 48) - 6, swapSides: true, ...(o.extraB || {}) }, anim: anims[1], tags: ['throw'] }),
  ];
}

export function vow(name, o = {}) {
  const st = o.startup ?? 14;
  return m('IX', name, 'vow', 'IX', S, st, 3, o.recovery ?? 22,
    [h(st + 1, 3, o.box ?? [12, 90, 60, 60], 200, 'mid', 30, 14, { s: 3, juggle: 0, meter: [0, 0] })],
    { vow: true, cancel: [], anim: o.anim ?? 'vowPalm', tags: ['vow'] });
}

// ---------------------------------------------------------------- command normals
// Template for the 17 command normals (6L 6LL 4L 4LL 3L 3LL 6M 6MM 4M 3M 6H 6HH 4H 4HH 3H 1H j.2H), from The Curfew's
// tested numbers. Per fighter: startup += spd (M/H) or lspd-3 (L), recovery += rec, damage * dmg, box x/w * reach,
// box y/h * height/176 (not air). P.cmd = { names, anims, over: {id: {f, d, b, o, x, anim}}, skip, extra }.
// f = [startup, active, recovery]; d = [damage, guard, hitstun, blockstun]; b = [x, y, w, h]; o = hit options; x = move options.
const SS = 'stand', CC = 'crouch', AA = 'air';
export const CMD = {
  '6L': { in: '6L', from: SS, f: [9, 2, 11], d: [380, 'high', 15, 12], b: [22, 120, 88, 18], o: { s: 0 }, x: { cancel: ['chain', 'super'], chain: ['6LL'], tags: ['poke'] }, anim: 'jabLong', light: true },
  '6LL': { in: '6L', from: SS, f: [7, 2, 14], d: [360, 'mid', 17, 12], b: [18, 100, 70, 30], o: { s: 0 }, x: { chainOnly: true, cancel: SP, tags: ['combo'] }, anim: 'cross', light: true },
  '4L': { in: '4L', from: SS, f: [5, 4, 12], d: [320, 'high', 15, 11], b: [4, 140, 50, 50], o: { s: 0 }, x: { cancel: CS, chain: ['4LL'], tags: ['antiair', 'fast'] }, anim: 'palmHigh', light: true },
  '4LL': { in: '4L', from: SS, f: [6, 3, 14], d: [300, 'high', 18, 11], b: [6, 140, 54, 50], o: { s: 0 }, x: { chainOnly: true, cancel: SP, tags: ['combo'] }, anim: 'risingPalm', light: true },
  '3L': { in: '3L', from: CC, f: [6, 2, 11], d: [280, 'low', 13, 10], b: [20, 0, 64, 20], o: { s: 0 }, x: { cancel: CS, chain: ['3LL'], tags: ['low'] }, anim: 'lowKick', light: true },
  '3LL': { in: '3L', from: CC, f: [7, 3, 13], d: [320, 'mid', 16, 11], b: [16, 60, 56, 40], o: { s: 0 }, x: { chainOnly: true, cancel: SP, tags: ['combo'] }, anim: 'risingKnee', light: true },
  '6M': { in: '6M', from: SS, f: [20, 3, 14], d: [650, 'overhead', 18, 14], b: [14, 100, 64, 80], o: { s: 1 }, x: { motion: [[4, 20, 1.5, 0]], cancel: ['chain', 'super'], chain: ['6MM'], tags: ['overhead'] }, anim: 'overheadChop' },
  '6MM': { in: '6M', from: SS, f: [10, 3, 18], d: [550, 'mid', 22, 14], b: [14, 80, 60, 60], o: { s: 1, knock: 'down', launch: [4, 5] }, x: { chainOnly: true, cancel: SP, tags: ['combo', 'ender'] }, anim: 'hammerFist' },
  '4M': { in: '4M', from: SS, f: [10, 3, 18], d: [600, 'mid', 20, 14], b: [14, 60, 60, 90], o: { s: 1 }, x: { armor: [[3, 10, 1]], cancel: CS, chain: ['6H'], tags: ['armor'] }, anim: 'palmPush' },
  '3M': { in: '3M', from: CC, f: [9, 3, 17], d: [500, 'low', 20, 14], b: [24, 0, 116, 20], o: { s: 1 }, x: { cancel: SP, tags: ['low', 'poke'] }, anim: 'slide' },
  '6H': { in: '6H', from: SS, f: [16, 3, 20], d: [1000, 'mid', 26, 16], b: [16, 80, 74, 70], o: { s: 2, knock: 'wallsplat', launch: [8, 3] }, x: { motion: [[6, 16, 3, 0]], cancel: ['chain', 'special', 'super'], chain: ['6HH'], tags: ['wallsplat'] }, anim: 'shoulderCharge' },
  '6HH': { in: '6H', from: SS, f: [12, 4, 22], d: [700, 'mid', 26, 14], b: [12, 60, 84, 60], o: { s: 2, knock: 'down', launch: [5, 5] }, x: { chainOnly: true, cancel: ['super'], tags: ['ender'] }, anim: 'swingWide' },
  '4H': { in: '4H', from: SS, f: [9, 5, 21], d: [850, 'high', 22, 16], b: [0, 130, 72, 90], o: { s: 2, launch: [1, 6] }, x: { cancel: CS, chain: ['4HH'], tags: ['antiair'] }, anim: 'risingElbow' },
  '4HH': { in: '4H', from: SS, f: [10, 3, 24], d: [650, 'high', 26, 14], b: [4, 140, 56, 80], o: { s: 2, knock: 'launch', launch: [1, 9] }, x: { chainOnly: true, cancel: SP, tags: ['antiair', 'launcher'] }, anim: 'uppercut' },
  '3H': { in: '3H', from: SS, f: [10, 3, 25], d: [800, 'mid', 30, 15], b: [8, 70, 60, 100], o: { s: 2, knock: 'launch', launch: [1, 11] }, x: { cancel: SP, tags: ['launcher'] }, anim: 'risingUppercut' },
  '1H': { in: '1H', from: CC, f: [15, 4, 27], d: [900, 'low', 20, 14], b: [12, 0, 124, 20], o: { s: 2, knock: 'hard', launch: [2, 2] }, x: { cancel: ['super'], tags: ['low', 'knockdown'] }, anim: 'sweepSpin' },
  'j.2H': { in: 'j.2H', from: AA, f: [11, 20, 4], d: [800, 'overhead', 20, 14], b: [-4, -50, 54, 50], o: { s: 2, knock: 'bounce', launch: [0, -6] }, x: { motion: [[6, 30, 0, -10]], until: 'land', landing: 14, tags: ['overhead', 'bounce'] }, anim: 'airStomp', abs: true, fixedFrames: true },
};

export function commandKit(P) {
  const C = P.cmd || {}, out = [];
  const T = { ...CMD, ...(C.extra || {}) };
  const hf = (P.h || 176) / 176, reach = P.reach ?? 1, dm = P.dmg ?? 1;
  for (const [id, t0] of Object.entries(T)) {
    if ((C.skip || []).includes(id)) continue;
    const ov = (C.over || {})[id] || {};
    const t = { ...t0, ...ov, o: { ...t0.o, ...(ov.o || {}) }, x: { ...t0.x, ...(ov.x || {}) } };
    const name = (C.names || {})[id];
    if (!name) throw new Error(`no command name for ${id}`);
    let [st, ac, re] = t.f;
    if (!t.fixedFrames && !ov.f) {
      st = t.light ? Math.max(3, st + ((P.lspd ?? 3) - 3)) : Math.max(4, st + (P.spd ?? 0));
      re = Math.max(6, re + (t.light ? (P.lrec ?? 0) : (P.rec ?? 0)));
    }
    // y scales with height, but never above 150 cm (or the template's own y): a tall fighter's anti-air must still touch a normal head
    const ys = Math.min(Math.round(t.b[1] * hf), Math.max(t.b[1], 150));
    let box = t.abs || ov.b ? t.b.slice() : [Math.round(t.b[0] * reach), ys, Math.round(t.b[2] * reach), Math.round(t.b[3] * hf)];
    // a ground overhead must reach the shortest crouch (Bramble's, 99 cm): its box starts no higher than 90 cm, same top
    if (t.d[1] === 'overhead' && !t.in.startsWith('j.') && box[1] > 90) box = [box[0], 90, box[2], box[3] + box[1] - 90];
    const dmg = ov.d ? t.d[0] : r10(t.d[0] * dm);
    const hits = [h(st + 1, ac, box, dmg, t.d[1], t.d[2], t.d[3], t.o)];
    out.push(m(id, name, t.in.startsWith('j.') ? 'air' : 'command', t.in, t.from, st, ac, re, hits, { ...t.x, anim: (C.anims || {})[id] || t.anim }));
  }
  return out;
}
