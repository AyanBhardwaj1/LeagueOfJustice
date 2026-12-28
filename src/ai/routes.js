// League of Justice: combo routes found in a fighter's data (owner: ai).
// buildRoutes(K, rules) walks chains, special/super cancels and links once at load time and keeps the
// best few routes per starter. Ground combos only for now (no juggles): what a solid player knows by heart.

import {
  MAX_HITS, CC_CHAIN, CC_SPECIAL, CC_SUPER, K_NORMAL, K_COMMAND, K_SPECIAL, K_OATH, K_SUPER,
  FR_STAND, FR_CROUCH, MO_NONE, MO_SEQ, KN_NONE, KN_SPIN, GD_THROW,
} from './know.js';

export const MAXLEN = 6;
export const MAXR = 400;
export const LK_START = 0, LK_CHAIN = 1, LK_CANCEL = 2, LK_LINK = 3;

export function buildRoutes(K, rules) {
  const R = rules || {};
  const scale = (R.damage && R.damage.comboScaling) || [100, 100, 80, 70, 60, 50, 45, 40, 35, 30];
  const starterPct = (R.damage && R.damage.starterPercent) || [85, 95, 100, 100, 100];
  const minPct = (R.damage && R.damage.minimumPercent) || {};
  const kindMin = [minPct.normal || 10, minPct.command || 10, minPct.special || 15, minPct.oath || 20, minPct.super || 40, 100, 10, 100, 10, 10];

  const meterMax = (R.meter && R.meter.max) || 4000;
  const n = K.n;
  const grounded = (i) => (K.from[i] & (FR_STAND | FR_CROUCH)) && !K.airborneMove[i];
  const strike = (i) => K.nHits[i] > 0 && !(K.guardMask[i] & (1 << GD_THROW)) && K.kind[i] !== 7;
  const lastHit = (i) => i * MAX_HITS + K.nHits[i] - 1;
  const firstActive = (i) => (K.proj[i] ? K.projSpawn[i] + 1 : K.firstHit[i]);

  const out = [];
  const path = new Array(MAXLEN), lk = new Array(MAXLEN);

  function evaluate(len) {
    let dmg = 0, hits = 0, cost = 0, links = 0, push = 0, gap = 1e9;
    const str0 = K.hitStr[path[0] * MAX_HITS];
    for (let s = 0; s < len; s++) {
      const m = path[s];
      cost += K.cost[m];
      if (lk[s] === LK_LINK) links++;
      gap = Math.min(gap, K.reach[m] - push);
      for (let h = 0; h < K.nHits[m]; h++) {
        const o = m * MAX_HITS + h;
        const sc = scale[Math.min(hits, scale.length - 1)];
        const pct = Math.max(sc, kindMin[K.kind[m]] || 10);
        dmg += K.hitDmg[o] * pct / 100;
        push += K.hitPushH[o] * (hits >= 3 ? 1.1 : 1);
        hits++;
      }
    }
    dmg = dmg * (starterPct[Math.min(4, Math.max(0, str0))] || 100) / 100;
    const last = path[len - 1];
    let confirm = -1;
    for (let s = 1; s < len; s++) if (K.onBlock[path[s]] < -5 || K.kind[path[s]] === K_SUPER) { confirm = s; break; }
    return { moves: path.slice(0, len), links: lk.slice(0, len), dmg: dmg | 0, hits, cost, nLinks: links,
      gap, endBlock: K.onBlock[last], endKnock: K.knock[last], confirm };
  }

  function dfs(len, used) {
    if (len >= 1) {
      const r = evaluate(len);
      if (r.gap > 15 && r.cost <= meterMax) out.push(r);
    }
    if (len >= MAXLEN) return;
    const a = path[len - 1];
    const ka = K.kind[a];
    if (ka === K_SUPER) return;
    const h = lastHit(a);
    const stun = K.hitStun[h];
    const knocked = K.knock[a] !== KN_NONE && K.knock[a] !== KN_SPIN;
    for (let b = 0; b < n; b++) {
      if (used & (1 << (b & 31)) && b < 32) continue;
      if (!strike(b) && !K.proj[b]) continue;
      if (!grounded(b) || K.dashOnly[b]) continue;
      const kb = K.kind[b];
      let link = -1;
      if (ka === K_SPECIAL || ka === K_OATH) {
        if ((K.cancel[a] & CC_SUPER) && kb === K_SUPER && firstActive(b) <= stun + 2) link = LK_CANCEL;
      } else {
        // chain
        if (K.cancel[a] & CC_CHAIN) {
          for (let c = 0; c < K.chainCount[a]; c++) if (K.chainList[K.chainStart[a] + c] === b && firstActive(b) <= stun) { link = LK_CHAIN; break; }
        }
        if (link < 0 && (K.cancel[a] & CC_SPECIAL) && (kb === K_SPECIAL || kb === K_OATH) && !K.chainOnly[b] && firstActive(b) <= stun + 1 && K.motion[b] !== 2 && K.motion[b] !== 3) link = LK_CANCEL;
        if (link < 0 && (K.cancel[a] & CC_SUPER) && kb === K_SUPER && firstActive(b) <= stun + 2 && K.motion[b] !== 2 && K.motion[b] !== 3) link = LK_CANCEL;
        if (link < 0 && !knocked && (kb === K_NORMAL || kb === K_COMMAND) && K.cost[b] === 0 && K.motion[b] === MO_NONE && !K.chainOnly[b] &&
            K.firstHit[b] <= K.onHit[a] && (ka === K_NORMAL || ka === K_COMMAND)) link = LK_LINK;
      }
      if (link < 0) continue;
      path[len] = b; lk[len] = link;
      dfs(len + 1, b < 32 ? (used | (1 << b)) : used);
    }
  }

  for (let s = 0; s < n; s++) {
    if (!strike(s) || !grounded(s) || K.chainOnly[s] || K.dashOnly[s]) continue;
    const k = K.kind[s];
    if (k !== K_NORMAL && k !== K_COMMAND && k !== K_SPECIAL && k !== K_OATH && k !== K_SUPER) continue;
    if (K.motion[s] !== MO_NONE && K.motion[s] !== MO_SEQ) continue; // charge starters handled by single moves
    path[0] = s; lk[0] = LK_START;
    dfs(1, s < 32 ? (1 << s) : 0);
  }

  // keep the best few per starter: meterless, 1 bar, 2 bars, super, safest blockstring
  const keep = [];
  const byStarter = new Map();
  for (const r of out) { const s = r.moves[0]; if (!byStarter.has(s)) byStarter.set(s, []); byStarter.get(s).push(r); }
  for (const [, list] of byStarter) {
    const pick = (filter, score) => {
      let best = null, bs = -1e9;
      for (const r of list) { if (!filter(r)) continue; const v = score(r); if (v > bs) { bs = v; best = r; } }
      if (best && !keep.includes(best)) keep.push(best);
    };
    const val = (r) => r.dmg - r.nLinks * 40 - r.moves.length * 5;
    pick((r) => r.cost === 0 && r.nLinks === 0, val);       // easy: cancels and chains only
    pick((r) => r.cost === 0, val);                        // best meterless
    pick((r) => r.cost === 0 && r.moves.length <= 2, val); // short (low levels)
    pick((r) => r.cost > 0 && r.cost <= 1000, val);
    pick((r) => r.cost > 1000 && r.cost <= 2000, val);
    pick((r) => r.cost > 2000, val);
    pick((r) => r.cost === 0 && r.endBlock >= -3, (r) => r.endBlock * 50 + r.dmg * 0.1); // safe on block
    pick((r) => r.moves.length === 1, (r) => r.dmg);
  }
  keep.sort((a, b) => b.dmg - a.dmg);
  const nr = Math.min(MAXR, keep.length);
  const RT = {
    n: nr, len: new Int8Array(nr), mv: new Int16Array(nr * MAXLEN), link: new Int8Array(nr * MAXLEN),
    dmg: new Int32Array(nr), cost: new Int16Array(nr), endBlock: new Int16Array(nr), endKnock: new Int8Array(nr),
    gap: new Int16Array(nr), nLinks: new Int8Array(nr), confirm: new Int8Array(nr), starter: new Int16Array(nr),
    // the highest bottom edge of any hit in the route, cm: a target whose hurt boxes end below it is passed over
    yLo: new Int16Array(nr),
  };
  for (let r = 0; r < nr; r++) {
    const x = keep[r];
    RT.len[r] = x.moves.length;
    for (let s = 0; s < x.moves.length; s++) { RT.mv[r * MAXLEN + s] = x.moves[s]; RT.link[r * MAXLEN + s] = x.links[s]; }
    RT.dmg[r] = x.dmg; RT.cost[r] = x.cost; RT.endBlock[r] = x.endBlock; RT.endKnock[r] = x.endKnock;
    RT.gap[r] = x.gap; RT.nLinks[r] = x.nLinks; RT.confirm[r] = x.confirm; RT.starter[r] = x.moves[0];
    let y = 0;
    for (const m of x.moves) if (K.nHits[m] > 0 && K.yLo[m] > y) y = K.yLo[m];
    RT.yLo[r] = y;
  }
  return RT;
}

/** Human-readable route, for tools and tests (allocates: never call in think). */
export function routeText(K, RT, r) {
  const parts = [];
  for (let s = 0; s < RT.len[r]; s++) {
    const l = RT.link[r * MAXLEN + s];
    parts.push((s ? (l === LK_CHAIN ? ' > ' : l === LK_CANCEL ? ' xx ' : ' , ') : '') + K.ids[RT.mv[r * MAXLEN + s]]);
  }
  return parts.join('') + `  (${RT.dmg[r]} dmg, cost ${RT.cost[r]}, ${RT.endBlock[r]} on block, reach ${RT.gap[r] | 0} cm)`;
}
