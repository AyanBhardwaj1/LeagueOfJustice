// League of Justice UI: the fight HUD.
//
//   const hud = createHud(parentEl, { nameOf(id) -> display name });
//   hud.update(view, events)   // every rendered frame. Allocates nothing; writes to the DOM only
//                              // when a value changed (transforms from tables, text via nodeValue,
//                              // class swaps with constant strings). Never reads layout.
//
// Reads only the view (contract section 5) and, if given, the event ring (section 6).
// Owner: ui.

import { buildTables, SCALE_X, numStr, groupedStr, permille } from './tables.js';
import { h, txt, frag } from './dom.js';
import { oathRing, sealMarkup } from './emblem.js';
import { silhouette } from './silhouette.js';
import * as SIM_EVENTS from '../sim/events.js';

const BAR = 1000;            // meter per Oath bar (contract: 1 bar = 1000)
const BARS = 4;
const TRAIL_HOLD = 34;       // frames the pale damage trail waits before draining
const TRAIL_RATE = 9;        // permille per frame it drains
const COMBO_LINGER = 70;     // frames the last combo stays on screen after it ends
const TAG_FRAMES = 60;
const CALLOUT_FRAMES = 80;
const LOW_HEALTH = 250;      // permille: bar turns ember below 25 %
const MAX_SEALS = 2;         // best of three
const SUPER_CARD = 70;       // frames the super name card stays (the sim's super flash is 40)
const COMBO_TIER = [5, 10];  // hits where the counter grows a size and heats up

// Event type ids; filled from src/sim/events.js when it loads (setEventTypes).
const EV = { HIT: -1, PERFECT_GUARD: -1, BREAKAWAY: -1, THROW_ESCAPE: -1, KO: -1, TAG_IN: -1, ASSIST_IN: -1, PARTNER_KO: -1,
  MOVE_START: -1, KIND_SUPER: -1 };
const F_COUNTER = 1, F_PUNISH = 2;
setEventTypes(SIM_EVENTS);

// Constant strings (the announcer uses the same words: data/audio/announcer.json).
const ROUND_TEXT = ['Round 1', 'Round 1', 'Round 2', 'Round 3', 'Round 4', 'Round 5', 'Round 6', 'Round 7', 'Round 8', 'Round 9'];
const S = {
  final: 'Final round', go: 'Make your stand', ko: 'Oath broken', dko: 'Both oaths broken',
  time: "Time's up", even: 'Even', vow: 'A vow is sworn', vowSub: 'Stake your meter',
  firstTo: 'First to two', empty: '', inf: '\u221e',
  pg: 'Perfect guard', ba: 'Unbind', te: 'Throw escaped', perfect: 'Not a scratch',
  tagIn: 'Tag in', assist: 'Assist', partnerKo: 'One left standing', drawn: 'Drawn round', superK: 'Super',
  cineOn: 'hud-cine show', cineOff: 'hud-cine',
  decreeA: 'hud-decree show pop-a', decreeB: 'hud-decree show pop-b', decreePin: 'hud-decree show pin', decreeOff: 'hud-decree', flashA: 'hud-flash on-a', flashB: 'hud-flash on-b', flashOff: 'hud-flash',
  mateOn: 'hud-mate show', mateIn: 'hud-mate show in', mateOut: 'hud-mate show out', mateOff: 'hud-mate',
  bannerOff: 'hud-banner',
};
// banner looks: round call, the Fight call, KO (and time up), match end, vow
const K_ROUND = 0, K_GO = 1, K_KO = 2, K_END = 3, K_VOW = 4;
const BANNER_CLS = ['round', 'go', 'ko', 'end', 'vow'].map((k) => ['hud-banner show k-' + k + ' pop-a', 'hud-banner show k-' + k + ' pop-b']);
// the score under later round calls: SCORE[w0 * 3 + w1] = '1 \u2013 0'
const SCORE = [];
for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) SCORE.push(a + ' \u2013 ' + b);

export function createHud(parent, opts = {}) {
  buildTables();
  const nameOf = opts.nameOf || ((id) => id);
  const fighterOf = opts.fighterOf || (() => null);
  // per-fighter strings and portraits, made the first time a fighter is seen (match start), then reused
  const strCache = new Map();
  function stringsOf(id, given) {
    let c = strCache.get(id);
    if (!c) {
      const name = given || nameOf(id) || '';
      c = { name, win: name + ' keeps the oath', vow: name + ' keeps the vow', round: name + ' takes the round' };
      strCache.set(id, c);
    }
    return c;
  }
  // each side keeps one portrait per fighter it has shown; a tag only swaps which one is lit
  function faceOf(p, id) {
    let n = p.faces.get(id);
    if (!n) {
      const f = fighterOf(id);
      n = h('div.mate-sil');
      if (f && f.look) n.innerHTML = silhouette(f, { portrait: true });
      p.faces.set(id, n);
      p.mateFace.appendChild(n);
    }
    return n;
  }

  const el = h('div.hud');
  el.setAttribute('aria-hidden', 'true');

  // ---- top band
  const top = h('div.hud-top');
  const sides = [makeSide(0), makeSide(1)];
  const clock = h('div.hud-clock');
  clock.appendChild(frag(oathRing({ glow: true, cls: 'clock-ring' })));
  const timeText = txt('99');
  clock.appendChild(h('div.hud-time', timeText));
  top.append(sides[0].root, clock, sides[1].root);
  el.appendChild(top);

  // KO and match end: letterbox bars and one white flash (none with Less flashing)
  const cine = h('div.hud-cine', h('i.cine-top'), h('i.cine-bot'));
  const flash = h('div.hud-flash');
  el.insertBefore(cine, top);
  el.appendChild(flash);
  for (let i = 0; i < 2; i++) el.append(sides[i].combo, sides[i].callout, sides[i].meterRoot, sides[i].superCard);

  // ---- banner
  const bMain = txt(''), bSub = txt('');
  const banner = h('div.hud-banner', h('div.banner-main', bMain), h('div.banner-rule'), h('div.banner-sub', bSub));
  el.appendChild(banner);

  parent.appendChild(el);

  // ---- state (numbers only; nothing is created in update)
  const st = { perfect: false, phase: '', timer: -99, frame: -1, bannerFlip: false, bannerOn: false, bannerLeft: 0, vowWinner: -2, lowTime: false, tag: false,
    cine: false, flashFlip: false, flashLeft: 0 };
  const winText = ['', ''];
  const vowText = ['', ''];
  const roundText = ['', ''];

  // the Regent's decree (story and versus): view.decree is the rule's id ('' for none); the name and line
  // come from view.decreeName/decreeLine (cached per id), or from setDecrees() with his fighter file's list
  const dcName = txt(''), dcLine = txt('');
  const decreeEl = h('div.hud-decree', h('div.dc-k', 'Decree'), h('div.dc-name', dcName), h('div.dc-line', dcLine));
  el.appendChild(decreeEl);
  const decrees = new Map();
  const dc = { id: '', left: 0, flip: false };
  function setDecrees(list) {
    decrees.clear();
    for (const d of list || []) if (d && d.id) decrees.set(d.id, { name: d.name || d.id, line: d.line ? '\u201c' + d.line + '\u201d' : '' });
  }
  let eventsSeen = false;

  function makeSide(i) {
    const side = i === 0 ? 'p1' : 'p2';
    const fill = h('div.bar-fill'), red = h('div.bar-red'), trail = h('div.bar-trail');
    const bar = h('div.hud-bar', h('div.bar-track'), red, trail, fill, h('div.bar-ticks'), h('div.bar-glint'));
    const nameText = txt('');
    const seals = [];
    const sealWrap = h('div.hud-seals');
    for (let k = 0; k < MAX_SEALS; k++) { const s = frag(`<i class="seal">${sealMarkup()}</i>`); seals.push(s); sealWrap.appendChild(s); }
    const under = h('div.hud-under', h('div.hud-name', nameText), sealWrap);
    // tag: the partner waiting off screen (portrait, health with its red part, assist cooldown)
    const mateFace = h('div.mate-face');
    const mateName = txt('');
    const mateFill = h('div.mate-fill'), mateRed = h('div.mate-red');
    const mateBar = h('div.mate-bar', h('div.mate-track'), mateRed, mateFill);
    const assistFill = h('div.assist-fill');
    const assist = h('div.mate-assist', h('div.assist-track', assistFill), h('span.assist-k', 'Assist'), h('span.assist-ready', 'Ready'));
    const mate = h('div.hud-mate', mateFace, h('div.mate-body', h('div.mate-name', mateName), mateBar, assist), h('div.mate-outtag', 'Out'));
    const root = h('div.hud-side.' + side, h('div.hud-plate'), bar, under, mate);

    const hitsText = txt('0'), dmgText = txt('0');
    const tagCounter = h('span.tag.t-counter', 'Counter');
    const tagPunish = h('span.tag.t-punish', 'Punish');
    const combo = h('div.hud-combo.' + side,
      h('div.combo-tags', tagCounter, tagPunish),
      h('div.combo-hits', h('b', hitsText), h('span', 'hits')),
      h('div.combo-dmg', h('span.combo-dmg-n', dmgText), h('span', ' damage')));

    const calloutText = txt('');
    const callout = h('div.hud-callout.' + side, calloutText);

    // super name card: portrait, 'Super', the move's name, the fighter's name
    const superName = txt(''), superWho = txt('');
    const superFace = h('div.super-face');
    const superCard = h('div.hud-super.' + side, h('i.super-band'), h('i.super-streak'), superFace,
      h('div.super-text', h('div.super-k', S.superK), h('div.super-name', superName), h('div.super-who', superWho)));

    const cells = [], cellFill = [];
    const cellWrap = h('div.meter-cells');
    for (let k = 0; k < BARS; k++) {
      const f = h('div.cell-fill');
      const c = h('div.cell.c' + (k + 1), f);
      cells.push(c); cellFill.push(f); cellWrap.appendChild(c);
    }
    const mk1 = h('span.mk.mk1', 'Oath move'), mk2 = h('span.mk.mk2', 'Unbind'), mk4 = h('span.mk.mk4', 'Super');
    const marks = h('div.meter-marks', mk1, mk2, h('span.mk.mk3'), mk4);
    const meterNum = txt('0');
    const meterRoot = h('div.hud-meter.' + side,
      h('div.meter-num', h('b', meterNum), h('span', 'Oath')),
      h('div.meter-body', cellWrap, marks));

    return {
      i, root, fill, red, trail, nameText, seals, combo, hitsText, dmgText, tagCounter, tagPunish,
      mate, mateFace, mateName, mateFill, mateRed, assist, assistFill,
      mateId: null, mateHp: -1, mateRedP: -1, mateState: 0, cd: -1, cdMax: 1, cdP: -1, ready: false,
      teamA: null, teamB: null, teamWin: '', teamVow: '', faceNode: null, faces: new Map(),
      callout, calloutText, cells, cellFill, mk1, mk2, mk4, meterNum, meterRoot,
      superCard, superName, superWho, superFace, superFaces: new Map(), superNode: null, superFlip: false, superLeft: 0, teamRound: '',
      id: null, hp: -1, redP: -1, trailP: -1, trailVal: 1000, trailHold: 0, low: false,
      wins: -1, cellP: [-1, -1, -1, -1], cellFull: [false, false, false, false], bars: -1,
      m1: false, m2: false, m4: false,
      comboPrev: 0, comboDmg: -1, comboShown: false, comboLinger: 0, comboFlip: false, comboDisplayed: -1, tier: 0, dmgShown: 0,
      counterPrev: 0, punishPrev: 0, tagFlipC: false, tagFlipP: false, tagLeftC: 0, tagLeftP: 0,
      calloutFlip: false, calloutLeft: 0,
    };
  }

  // Class strings per side, built once.
  const CLS = [0, 1].map((i) => {
    const s = i === 0 ? 'p1' : 'p2';
    return {
      comboA: ['', ' t1', ' t2'].map((t) => `hud-combo ${s}${t} show pop-a`), comboB: ['', ' t1', ' t2'].map((t) => `hud-combo ${s}${t} show pop-b`),
      comboFade: ['', ' t1', ' t2'].map((t) => `hud-combo ${s}${t} show fade`), comboOff: `hud-combo ${s}`,
      superA: `hud-super ${s} show pop-a`, superB: `hud-super ${s} show pop-b`, superOff: `hud-super ${s}`,
      calloutA: `hud-callout ${s} show pop-a`, calloutB: `hud-callout ${s} show pop-b`, calloutOff: `hud-callout ${s}`,
      tagCA: 'tag t-counter show pop-a', tagCB: 'tag t-counter show pop-b', tagCOff: 'tag t-counter',
      tagPA: 'tag t-punish show pop-a', tagPB: 'tag t-punish show pop-b', tagPOff: 'tag t-punish',
    };
  });

  function showBanner(main, sub, frames, kind) {
    bMain.nodeValue = main;
    bSub.nodeValue = sub;
    st.bannerFlip = !st.bannerFlip;
    banner.className = BANNER_CLS[kind][st.bannerFlip ? 0 : 1];
    st.bannerOn = true;
    st.bannerLeft = frames;
  }

  function cineOn(on) {
    if (on !== st.cine) { st.cine = on; cine.className = on ? S.cineOn : S.cineOff; }
  }
  function flashOnce() {
    st.flashFlip = !st.flashFlip;
    flash.className = st.flashFlip ? S.flashA : S.flashB;
    st.flashLeft = 14;
  }

  function callout(p, text) {
    p.calloutText.nodeValue = text;
    p.calloutFlip = !p.calloutFlip;
    p.callout.className = p.calloutFlip ? CLS[p.i].calloutA : CLS[p.i].calloutB;
    p.calloutLeft = CALLOUT_FRAMES;
  }

  function tag(p, which) {
    const c = CLS[p.i];
    if (which === 0) {
      p.tagFlipC = !p.tagFlipC;
      p.tagCounter.className = p.tagFlipC ? c.tagCA : c.tagCB;
      p.tagLeftC = TAG_FRAMES;
    } else {
      p.tagFlipP = !p.tagFlipP;
      p.tagPunish.className = p.tagFlipP ? c.tagPA : c.tagPB;
      p.tagLeftP = TAG_FRAMES;
    }
    if (!p.comboShown) {           // a counter or punish can open a combo: show the box now
      p.comboShown = true;
      p.comboLinger = COMBO_LINGER;
      p.comboFlip = !p.comboFlip;
      p.tier = 0;
      p.combo.className = p.comboFlip ? c.comboA[0] : c.comboB[0];
    }
  }

  function updateSide(p, v, dt, beingComboed) {
    if (v.id !== p.id) {           // a new fighter: the start of a match, or a tag
      p.id = v.id;
      const c = stringsOf(v.id, v.name);
      p.nameText.nodeValue = c.name;
      if (!p.teamWin) { winText[p.i] = c.win; vowText[p.i] = c.vow; roundText[p.i] = c.round; }
      p.trailVal = 1000; p.trailP = -1; p.hp = -1; p.redP = -1;
    }

    // health
    const max = v.healthMax > 0 ? v.healthMax : 10000;
    const hp = permille(v.health, max);
    if (hp !== p.hp) {
      if (p.hp < 0 || hp > p.hp) p.trailVal = hp;            // first frame or healed: trail follows
      else { p.trailHold = TRAIL_HOLD; if (p.trailVal < p.hp) p.trailVal = p.hp; }
      p.hp = hp;
      p.fill.style.transform = SCALE_X[hp];
      const low = hp < LOW_HEALTH;
      if (low !== p.low) { p.low = low; p.root.classList.toggle('low', low); }
    }
    if (p.trailVal > hp) {         // pale trail: holds while the combo runs, then drains
      if (beingComboed) p.trailHold = TRAIL_HOLD;
      else if (p.trailHold > 0) p.trailHold -= dt;
      else { p.trailVal -= TRAIL_RATE * dt; if (p.trailVal < hp) p.trailVal = hp; }
    }
    if (p.trailVal !== p.trailP) { p.trailP = p.trailVal; p.trail.style.transform = SCALE_X[p.trailVal]; }
    // red health: from the end of health to health + recover
    const redP = permille(v.health + (v.recover > 0 ? v.recover : 0), max);
    if (redP !== p.redP) { p.redP = redP; p.red.style.transform = SCALE_X[redP]; }

    // Oath meter
    const meter = v.meter > 0 ? v.meter : 0;
    let full = 0;
    for (let k = 0; k < BARS; k++) {
      let c = meter - k * BAR;
      if (c < 0) c = 0; else if (c > BAR) c = BAR;
      const cp = (c * 1000 / BAR) | 0;
      if (cp !== p.cellP[k]) { p.cellP[k] = cp; p.cellFill[k].style.transform = SCALE_X[cp]; }
      const isFull = c >= BAR;
      if (isFull) full++;
      if (isFull !== p.cellFull[k]) { p.cellFull[k] = isFull; p.cells[k].classList.toggle('full', isFull); }
    }
    if (full !== p.bars) {
      p.bars = full;
      p.meterNum.nodeValue = numStr(full);
      const m1 = full >= 1, m2 = full >= 2, m4 = full >= 4;
      if (m1 !== p.m1) { p.m1 = m1; p.mk1.classList.toggle('on', m1); }
      if (m2 !== p.m2) { p.m2 = m2; p.mk2.classList.toggle('on', m2); }
      if (m4 !== p.m4) { p.m4 = m4; p.mk4.classList.toggle('on', m4); p.meterRoot.classList.toggle('super', m4); }
    }

    // combo counter (attacker's side)
    const c = CLS[p.i];
    const combo = v.combo | 0;
    if (combo !== p.comboPrev) {
      if (combo >= 2 && combo !== p.comboDisplayed) {
        p.hitsText.nodeValue = numStr(combo);
        p.comboDisplayed = combo;
        p.comboFlip = !p.comboFlip;
        // 5 and 10 hits: the counter grows and heats up
        p.tier = combo >= COMBO_TIER[1] ? 2 : combo >= COMBO_TIER[0] ? 1 : 0;
        p.combo.className = p.comboFlip ? c.comboA[p.tier] : c.comboB[p.tier];
        p.comboShown = true;
      }
      p.comboPrev = combo;
    }
    if (p.comboShown) {
      if (combo > 0 && v.comboDamage !== p.comboDmg) p.comboDmg = v.comboDamage;
      // the damage counts up to the total over a few frames
      if (p.comboDmg >= 0 && p.dmgShown !== p.comboDmg) {
        const gap = p.comboDmg - p.dmgShown;
        if (gap < 0) p.dmgShown = p.comboDmg;
        else { const stp = (gap * 0.4) | 0; p.dmgShown += stp > 9 ? stp : (gap > 9 ? 9 : gap); }
        p.dmgText.nodeValue = groupedStr(p.dmgShown);
      }
      if (combo > 0) p.comboLinger = COMBO_LINGER;
      else {
        if (p.comboLinger === COMBO_LINGER) p.combo.className = c.comboFade[p.tier];
        p.comboLinger -= dt;
        if (p.comboLinger <= 0) {
          p.comboShown = false; p.comboDisplayed = -1; p.comboDmg = -1; p.dmgShown = 0;
          p.combo.className = c.comboOff;
        }
      }
    }

    // counter / punish from the view when no event ring is given
    // (sim: counter/punish = frames left to show the label, on the attacker; a rise = a new one)
    const counter = v.counter | 0, punish = v.punish | 0;
    if (!eventsSeen) {
      if (counter > p.counterPrev) tag(p, 0);
      if (punish > p.punishPrev) tag(p, 1);
    }
    p.counterPrev = counter; p.punishPrev = punish;
    if (p.tagLeftC > 0) { p.tagLeftC -= dt; if (p.tagLeftC <= 0) p.tagCounter.className = c.tagCOff; }
    if (p.tagLeftP > 0) { p.tagLeftP -= dt; if (p.tagLeftP <= 0) p.tagPunish.className = c.tagPOff; }
    if (p.calloutLeft > 0) { p.calloutLeft -= dt; if (p.calloutLeft <= 0) p.callout.className = c.calloutOff; }
  }

  function updateMate(p, t, pointMax) {
    const m = t ? t.partner : null;
    if (!m || !m.id) {
      if (p.mateId !== null) { p.mateId = null; p.mateState = 0; p.mate.className = S.mateOff; }
      return;
    }
    if (m.id !== p.mateId) {
      p.mateId = m.id;
      p.mateName.nodeValue = stringsOf(m.id, null).name;
      if (p.faceNode) p.faceNode.classList.toggle('on', false);
      p.faceNode = faceOf(p, m.id);
      p.faceNode.classList.toggle('on', true);
      p.mateHp = -1; p.mateRedP = -1; p.cd = -1; p.cdP = -1;
      // the team's banner lines, once per new pair (a tag swaps point and partner: same pair)
      if (!((p.teamA === p.id && p.teamB === m.id) || (p.teamA === m.id && p.teamB === p.id))) {
        p.teamA = p.id; p.teamB = m.id;
        const a = stringsOf(p.id, null).name, b = stringsOf(m.id, null).name;
        // the announcer's tag words (data/audio/announcer.json win_team, round_win_team)
        p.teamWin = a + ' and ' + b + ' keep the oath';
        p.teamVow = a + ' and ' + b + ' keep the vow';
        p.teamRound = a + ' and ' + b + ' take the round';
        winText[p.i] = p.teamWin; vowText[p.i] = p.teamVow; roundText[p.i] = p.teamRound;
      }
    }
    const max = m.healthMax > 0 ? m.healthMax : pointMax;
    const hp = permille(m.health > 0 ? m.health : 0, max);
    if (hp !== p.mateHp) { p.mateHp = hp; p.mateFill.style.transform = SCALE_X[hp]; }
    const rp = permille((m.health > 0 ? m.health : 0) + (m.red > 0 ? m.red : 0), max);
    if (rp !== p.mateRedP) { p.mateRedP = rp; p.mateRed.style.transform = SCALE_X[rp]; }
    // 1 waiting, 2 on screen (assist or entering), 3 out
    const state = m.out || m.health <= 0 ? 3 : m.present ? 2 : 1;
    if (state !== p.mateState) { p.mateState = state; p.mate.className = state === 3 ? S.mateOut : state === 2 ? S.mateIn : S.mateOn; }
    // assist cooldown: the bar fills back up; the longest wait seen this cycle is the full bar
    const cd = m.assistCooldown > 0 ? m.assistCooldown | 0 : 0;
    if (cd !== p.cd) {
      if (cd > p.cd && p.cd <= 0) p.cdMax = cd > 0 ? cd : 1;
      if (cd > p.cdMax) p.cdMax = cd;
      p.cd = cd;
      const fp = 1000 - permille(cd, p.cdMax);
      if (fp !== p.cdP) { p.cdP = fp; p.assistFill.style.transform = SCALE_X[fp]; }
    }
    const ready = cd === 0 && state !== 3;
    if (ready !== p.ready) { p.ready = ready; p.assist.classList.toggle('ready', ready); }
  }

  // the super name card: slides in on the attacker's side while the super flash holds the fight
  function superCard(p, v) {
    const c = stringsOf(v.id, v.name);
    p.superName.nodeValue = v.moveName || S.superK;
    p.superWho.nodeValue = c.name;
    let n = p.superFaces.get(v.id);
    if (!n) {
      const f = fighterOf(v.id);
      n = h('div.super-sil');
      if (f && f.look) n.innerHTML = silhouette(f, { portrait: true });
      p.superFaces.set(v.id, n);
      p.superFace.appendChild(n);
    }
    if (n !== p.superNode) {
      if (p.superNode) p.superNode.classList.toggle('on', false);
      p.superNode = n;
      n.classList.toggle('on', true);
    }
    p.superFlip = !p.superFlip;
    p.superCard.className = p.superFlip ? CLS[p.i].superA : CLS[p.i].superB;
    p.superLeft = SUPER_CARD;
  }

  let curView = null;
  function readEvents(events) {
    if (!events || EV.HIT < 0) return;
    eventsSeen = true;
    const n = events.count | 0, d = events.data;
    for (let r = 0; r < n; r++) {
      const b = r * 8;
      const type = d[b], pl = d[b + 2];
      if (pl !== 0 && pl !== 1) continue;
      if (type === EV.HIT) {
        const flags = d[b + 5];
        if (flags & F_COUNTER) tag(sides[pl], 0);
        if (flags & F_PUNISH) tag(sides[pl], 1);
      } else if (type === EV.PERFECT_GUARD) callout(sides[pl], S.pg);
      else if (type === EV.BREAKAWAY) callout(sides[pl], S.ba);
      else if (type === EV.THROW_ESCAPE) callout(sides[pl], S.te);
      else if (type === EV.KO) st.perfect = d[b + 4] === 1;
      else if (type === EV.MOVE_START && d[b + 5] === EV.KIND_SUPER && curView) superCard(sides[pl], curView.p[pl]);
      else if (type === EV.TAG_IN) callout(sides[pl], S.tagIn);
      else if (type === EV.PARTNER_KO) callout(sides[pl], S.partnerKo);
    }
  }

  function update(view, events) {
    if (!view) return;
    let dt = st.frame < 0 ? 1 : view.frame - st.frame;
    if (dt < 0 || dt > 8) dt = 1;
    st.frame = view.frame;

    curView = view;
    readEvents(events);
    const p0 = view.p[0], p1 = view.p[1];
    for (let i = 0; i < 2; i++) {
      const p = sides[i];
      if (p.superLeft > 0) { p.superLeft -= dt; if (p.superLeft <= 0) p.superCard.className = CLS[i].superOff; }
    }
    updateSide(sides[0], p0, dt, (p1.combo | 0) > 0);
    updateSide(sides[1], p1, dt, (p0.combo | 0) > 0);
    // the sim always has view.team; view.tag says whether this is a tag match
    const team = view.team;
    const isTag = !!team && view.tag !== false;
    if (isTag !== st.tag) { st.tag = isTag; el.classList.toggle('is-tag', isTag); }
    if (isTag) {
      updateMate(sides[0], team[0], p0.healthMax > 0 ? p0.healthMax : 10000);
      updateMate(sides[1], team[1], p1.healthMax > 0 ? p1.healthMax : 10000);
    } else if (sides[0].mateId !== null || sides[1].mateId !== null) { updateMate(sides[0], null, 1); updateMate(sides[1], null, 1); }

    // the decree: shown when it changes (round start, or the Regent's 2T)
    const did = view.decree || '';
    if (did !== dc.id) {
      dc.id = did;
      let d = did ? decrees.get(did) : null;
      // the sim gives the name and line too (view.decreeName/decreeLine): cached once per id
      if (did && !d && view.decreeName) {
        d = { name: view.decreeName, line: view.decreeLine ? '\u201c' + view.decreeLine + '\u201d' : '' };
        decrees.set(did, d);
      }
      if (did) {
        dcName.nodeValue = d ? d.name : did;
        dcLine.nodeValue = d ? d.line : S.empty;
        dc.flip = !dc.flip;
        decreeEl.className = dc.flip ? S.decreeA : S.decreeB;
        dc.left = 210;
      } else { dc.left = 0; decreeEl.className = S.decreeOff; }
    }
    if (dc.left > 0) {
      dc.left -= dt;
      if (dc.left <= 0) decreeEl.className = S.decreePin;   // folds to a small tag under the clock while it holds
    }

    // round marks
    for (let i = 0; i < 2; i++) {
      const p = sides[i], w = view.wins[i] | 0;
      if (w !== p.wins) {
        const gained = p.wins >= 0 && w > p.wins;
        p.wins = w;
        for (let k = 0; k < MAX_SEALS; k++) {
          p.seals[k].classList.toggle('won', k < w);
          p.seals[k].classList.toggle('stamp', gained && k === w - 1);
        }
      }
    }

    // timer
    const t = view.timer | 0;
    if (t !== st.timer) {
      st.timer = t;
      timeText.nodeValue = t < 0 ? S.inf : numStr(t > 99 ? 99 : t);
      const low = t >= 0 && t <= 10;
      if (low !== st.lowTime) { st.lowTime = low; clock.classList.toggle('low', low); }
    }

    // phase banners
    const ph = view.phase;
    if (ph !== st.phase) {
      const prev = st.phase;
      st.phase = ph;
      // round call (the intro is 90 frames; CSS takes it off before the Fight call), Fight call, KO, round, match
      const w0 = view.wins[0] | 0, w1 = view.wins[1] | 0;
      if (ph === 'intro') {
        const final = w0 === MAX_SEALS - 1 && w1 === MAX_SEALS - 1;
        const r = view.round | 0;
        const score = w0 < 3 && w1 < 3 ? SCORE[w0 * 3 + w1] : S.empty;
        showBanner(final ? S.final : ROUND_TEXT[r > 0 && r < ROUND_TEXT.length ? r : 1], r <= 1 ? S.firstTo : score, 100000, K_ROUND);
        cineOn(false);
      } else if (ph === 'fight') {
        if (prev === 'intro' || prev === '') showBanner(S.go, S.empty, 50, K_GO);
        else if (st.bannerOn && prev !== 'super') st.bannerLeft = 1;
      } else if (ph === 'ko') {
        const dead0 = p0.health <= 0, dead1 = p1.health <= 0;
        showBanner(dead0 && dead1 ? S.dko : (!dead0 && !dead1 ? S.time : S.ko), st.perfect ? S.perfect : S.empty, 100000, K_KO);
        st.perfect = false;
        cineOn(true);
        flashOnce();
      } else if (ph === 'roundEnd') {
        // who took it, under the KO call; a time-out comes straight here from the fight
        // (the deciding round says nothing here: the match banner follows)
        const rw = view.roundWinner;
        const deciding = (rw === 0 || rw === 1) && (view.wins[rw] | 0) >= MAX_SEALS;
        const who = deciding ? S.empty : rw === 0 || rw === 1 ? roundText[rw] : S.drawn;
        if (prev === 'ko' && st.bannerOn) { if (bSub.nodeValue === S.empty) bSub.nodeValue = who; }
        else { showBanner(S.time, who, 100000, K_KO); cineOn(true); }
      } else if (ph === 'matchEnd') {
        showBanner(w0 > w1 ? winText[0] : w1 > w0 ? winText[1] : S.even, S.empty, 100000, K_END);
        cineOn(true);
      } else if (ph === 'vow') {
        st.vowWinner = -1;
        showBanner(S.vow, S.vowSub, 100000, K_VOW);
      } else if (ph === 'super' || ph === 'transition') {
        if (st.bannerOn && st.bannerLeft < 100000) st.bannerLeft = 1;
      }
    }
    if (ph === 'vow' && view.vow) {
      const w = view.vow.winner;
      if ((w === 0 || w === 1) && w !== st.vowWinner) { st.vowWinner = w; showBanner(vowText[w], S.empty, 100000, K_END); }
    }
    if (st.flashLeft > 0) { st.flashLeft -= dt; if (st.flashLeft <= 0) flash.className = S.flashOff; }
    if (st.bannerOn) {
      st.bannerLeft -= dt;
      if (st.bannerLeft <= 0) { st.bannerOn = false; banner.className = S.bannerOff; }
    }
  }

  function reset() {
    st.phase = ''; st.timer = -99; st.frame = -1; st.bannerOn = false; st.vowWinner = -2;
    banner.className = S.bannerOff;
    st.cine = false; cine.className = S.cineOff; st.flashLeft = 0; flash.className = S.flashOff;
    dc.id = ''; dc.left = 0; decreeEl.className = S.decreeOff;
    eventsSeen = false;
    for (const p of sides) {
      p.id = null; p.hp = -1; p.redP = -1; p.trailP = -1; p.trailVal = 1000; p.wins = -1; p.bars = -1;
      p.mateId = null; p.mateState = 0; p.mate.className = S.mateOff; p.teamA = p.teamB = null; p.teamWin = ''; p.cd = -1; p.cdP = -1;
      p.comboPrev = 0; p.comboShown = false; p.comboDisplayed = -1; p.comboDmg = -1; p.dmgShown = 0; p.tier = 0;
      p.superLeft = 0; p.superCard.className = CLS[p.i].superOff; p.teamRound = '';
      for (let k = 0; k < MAX_SEALS; k++) p.seals[k].classList.toggle('stamp', false);
      p.cellP.fill(-1); p.calloutLeft = 0; p.tagLeftC = 0; p.tagLeftP = 0;
      p.combo.className = CLS[p.i].comboOff; p.callout.className = CLS[p.i].calloutOff;
      p.tagCounter.className = CLS[p.i].tagCOff; p.tagPunish.className = CLS[p.i].tagPOff;
    }
  }

  return { el, update, reset, setDecrees };
}

/** Give the HUD the event type ids (from src/sim/events.js). */
export function setEventTypes(map) {
  if (!map) return;
  for (const k in EV) if (typeof map[k] === 'number') EV[k] = map[k];
}
