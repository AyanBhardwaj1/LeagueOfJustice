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

// Event type ids; filled from src/sim/events.js when it loads (setEventTypes).
const EV = { HIT: -1, PERFECT_GUARD: -1, BREAKAWAY: -1, THROW_ESCAPE: -1, KO: -1, TAG_IN: -1, ASSIST_IN: -1, PARTNER_KO: -1 };
const F_COUNTER = 1, F_PUNISH = 2;
setEventTypes(SIM_EVENTS);

// Constant strings (the announcer uses the same words: data/audio/announcer.json).
const ROUND_TEXT = ['Round 1', 'Round 1', 'Round 2', 'Round 3', 'Round 4', 'Round 5', 'Round 6', 'Round 7', 'Round 8', 'Round 9'];
const S = {
  final: 'Final round', go: 'Make your stand', ko: 'Oath broken', dko: 'Both oaths broken',
  time: "Time's up", even: 'Even', vow: 'A vow is sworn', vowSub: 'Stake your meter',
  firstTo: 'First to two', empty: '', inf: '\u221e',
  pg: 'Perfect guard', ba: 'Unbind', te: 'Throw escaped', perfect: 'Not a scratch',
  tagIn: 'Tag in', assist: 'Assist', partnerKo: 'Partner down',
  mateOn: 'hud-mate show', mateIn: 'hud-mate show in', mateOut: 'hud-mate show out', mateOff: 'hud-mate',
  bannerA: 'hud-banner show pop-a', bannerB: 'hud-banner show pop-b', bannerOff: 'hud-banner',
};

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
      c = { name, win: name + ' keeps the oath', vow: name + ' keeps the vow' };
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

  for (let i = 0; i < 2; i++) el.append(sides[i].combo, sides[i].callout, sides[i].meterRoot);

  // ---- banner
  const bMain = txt(''), bSub = txt('');
  const banner = h('div.hud-banner', h('div.banner-main', bMain), h('div.banner-rule'), h('div.banner-sub', bSub));
  el.appendChild(banner);

  parent.appendChild(el);

  // ---- state (numbers only; nothing is created in update)
  const st = { perfect: false, phase: '', timer: -99, frame: -1, bannerFlip: false, bannerOn: false, bannerLeft: 0, vowWinner: -2, lowTime: false, tag: false };
  const winText = ['', ''];
  const vowText = ['', ''];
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
      id: null, hp: -1, redP: -1, trailP: -1, trailVal: 1000, trailHold: 0, low: false,
      wins: -1, cellP: [-1, -1, -1, -1], cellFull: [false, false, false, false], bars: -1,
      m1: false, m2: false, m4: false,
      comboPrev: 0, comboDmg: -1, comboShown: false, comboLinger: 0, comboFlip: false, comboDisplayed: -1,
      counterPrev: 0, punishPrev: 0, tagFlipC: false, tagFlipP: false, tagLeftC: 0, tagLeftP: 0,
      calloutFlip: false, calloutLeft: 0,
    };
  }

  // Class strings per side, built once.
  const CLS = [0, 1].map((i) => {
    const s = i === 0 ? 'p1' : 'p2';
    return {
      comboA: `hud-combo ${s} show pop-a`, comboB: `hud-combo ${s} show pop-b`,
      comboFade: `hud-combo ${s} show fade`, comboOff: `hud-combo ${s}`,
      calloutA: `hud-callout ${s} show pop-a`, calloutB: `hud-callout ${s} show pop-b`, calloutOff: `hud-callout ${s}`,
      tagCA: 'tag t-counter show pop-a', tagCB: 'tag t-counter show pop-b', tagCOff: 'tag t-counter',
      tagPA: 'tag t-punish show pop-a', tagPB: 'tag t-punish show pop-b', tagPOff: 'tag t-punish',
    };
  });

  function showBanner(main, sub, frames) {
    bMain.nodeValue = main;
    bSub.nodeValue = sub;
    st.bannerFlip = !st.bannerFlip;
    banner.className = st.bannerFlip ? S.bannerA : S.bannerB;
    st.bannerOn = true;
    st.bannerLeft = frames;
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
      p.combo.className = p.comboFlip ? c.comboA : c.comboB;
    }
  }

  function updateSide(p, v, dt, beingComboed) {
    if (v.id !== p.id) {           // a new fighter: the start of a match, or a tag
      p.id = v.id;
      const c = stringsOf(v.id, v.name);
      p.nameText.nodeValue = c.name;
      if (!p.teamWin) { winText[p.i] = c.win; vowText[p.i] = c.vow; }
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
        p.combo.className = p.comboFlip ? c.comboA : c.comboB;
        p.comboShown = true;
      }
      p.comboPrev = combo;
    }
    if (p.comboShown) {
      if (combo > 0 && v.comboDamage !== p.comboDmg) { p.comboDmg = v.comboDamage; p.dmgText.nodeValue = groupedStr(v.comboDamage); }
      if (combo > 0) p.comboLinger = COMBO_LINGER;
      else {
        if (p.comboLinger === COMBO_LINGER) p.combo.className = c.comboFade;
        p.comboLinger -= dt;
        if (p.comboLinger <= 0) {
          p.comboShown = false; p.comboDisplayed = -1; p.comboDmg = -1;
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
        p.teamWin = a + ' & ' + b + ' keep the oath';
        p.teamVow = a + ' & ' + b + ' keep the vow';
        winText[p.i] = p.teamWin; vowText[p.i] = p.teamVow;
      }
    }
    const max = m.healthMax > 0 ? m.healthMax : pointMax;
    const hp = permille(m.health > 0 ? m.health : 0, max);
    if (hp !== p.mateHp) { p.mateHp = hp; p.mateFill.style.transform = SCALE_X[hp]; }
    const rp = permille((m.health > 0 ? m.health : 0) + (m.red > 0 ? m.red : 0), max);
    if (rp !== p.mateRedP) { p.mateRedP = rp; p.mateRed.style.transform = SCALE_X[rp]; }
    // 1 waiting, 2 on screen (assist or entering), 3 out
    const state = m.health <= 0 ? 3 : m.present ? 2 : 1;
    if (state !== p.mateState) { p.mateState = state; p.mate.className = state === 3 ? S.mateOut : state === 2 ? S.mateIn : S.mateOn; }
    // assist cooldown: the bar fills back up; the longest wait seen this cycle is the full bar
    const cd = m.assistCooldown > 0 ? m.assistCooldown | 0 : 0;
    if (cd !== p.cd) {
      if (cd > p.cd && p.cd <= 0) p.cdMax = cd > 0 ? cd : 1;
      if (cd > p.cdMax) p.cdMax = cd;
      p.cd = cd;
      const fp = 1000 - permille(cd, p.cdMax);
      if (fp !== p.cdP) { p.cdP = fp; p.assistFill.style.transform = SCALE_X[fp]; }
      const ready = cd === 0 && state !== 3;
      if (ready !== p.ready) { p.ready = ready; p.assist.classList.toggle('ready', ready); }
    }
  }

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
      else if (type === EV.TAG_IN) callout(sides[pl], S.tagIn);
      else if (type === EV.PARTNER_KO) callout(sides[pl], S.partnerKo);
    }
  }

  function update(view, events) {
    if (!view) return;
    let dt = st.frame < 0 ? 1 : view.frame - st.frame;
    if (dt < 0 || dt > 8) dt = 1;
    st.frame = view.frame;

    readEvents(events);
    const p0 = view.p[0], p1 = view.p[1];
    updateSide(sides[0], p0, dt, (p1.combo | 0) > 0);
    updateSide(sides[1], p1, dt, (p0.combo | 0) > 0);
    const team = view.team;
    const isTag = !!team;
    if (isTag !== st.tag) { st.tag = isTag; el.classList.toggle('is-tag', isTag); }
    if (isTag) {
      updateMate(sides[0], team[0], p0.healthMax > 0 ? p0.healthMax : 10000);
      updateMate(sides[1], team[1], p1.healthMax > 0 ? p1.healthMax : 10000);
    } else if (sides[0].mateId !== null || sides[1].mateId !== null) { updateMate(sides[0], null, 1); updateMate(sides[1], null, 1); }

    // round marks
    for (let i = 0; i < 2; i++) {
      const p = sides[i], w = view.wins[i] | 0;
      if (w !== p.wins) {
        p.wins = w;
        for (let k = 0; k < MAX_SEALS; k++) p.seals[k].classList.toggle('won', k < w);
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
      if (ph === 'intro') {
        const final = (view.wins[0] | 0) === MAX_SEALS - 1 && (view.wins[1] | 0) === MAX_SEALS - 1;
        const r = view.round | 0;
        showBanner(final ? S.final : ROUND_TEXT[r > 0 && r < ROUND_TEXT.length ? r : 1], S.firstTo, 100000);
      } else if (ph === 'fight') {
        if (prev === 'intro' || prev === '') showBanner(S.go, S.empty, 50);
        else if (st.bannerOn) st.bannerLeft = 1;
      } else if (ph === 'ko') {
        const dead0 = p0.health <= 0, dead1 = p1.health <= 0;
        showBanner(dead0 && dead1 ? S.dko : (!dead0 && !dead1 ? S.time : S.ko), st.perfect ? S.perfect : S.empty, 100000);
        st.perfect = false;
      } else if (ph === 'matchEnd') {
        const w0 = view.wins[0] | 0, w1 = view.wins[1] | 0;
        showBanner(w0 > w1 ? winText[0] : w1 > w0 ? winText[1] : S.even, S.empty, 100000);
      } else if (ph === 'vow') {
        st.vowWinner = -1;
        showBanner(S.vow, S.vowSub, 100000);
      } else if (ph === 'super' || ph === 'transition') {
        if (st.bannerOn) st.bannerLeft = 1;
      }
    }
    if (ph === 'vow' && view.vow) {
      const w = view.vow.winner;
      if ((w === 0 || w === 1) && w !== st.vowWinner) { st.vowWinner = w; showBanner(vowText[w], S.empty, 100000); }
    }
    if (st.bannerOn) {
      st.bannerLeft -= dt;
      if (st.bannerLeft <= 0) { st.bannerOn = false; banner.className = S.bannerOff; }
    }
  }

  function reset() {
    st.phase = ''; st.timer = -99; st.frame = -1; st.bannerOn = false; st.vowWinner = -2;
    banner.className = S.bannerOff;
    eventsSeen = false;
    for (const p of sides) {
      p.id = null; p.hp = -1; p.redP = -1; p.trailP = -1; p.trailVal = 1000; p.wins = -1; p.bars = -1;
      p.mateId = null; p.mateState = 0; p.mate.className = S.mateOff; p.teamA = p.teamB = null; p.teamWin = ''; p.cd = -1; p.cdP = -1;
      p.comboPrev = 0; p.comboShown = false; p.comboDisplayed = -1; p.comboDmg = -1;
      p.cellP.fill(-1); p.calloutLeft = 0; p.tagLeftC = 0; p.tagLeftP = 0;
      p.combo.className = CLS[p.i].comboOff; p.callout.className = CLS[p.i].calloutOff;
      p.tagCounter.className = CLS[p.i].tagCOff; p.tagPunish.className = CLS[p.i].tagPOff;
    }
  }

  return { el, update, reset };
}

/** Give the HUD the event type ids (from src/sim/events.js). */
export function setEventTypes(map) {
  if (!map) return;
  for (const k in EV) if (typeof map[k] === 'number') EV[k] = map[k];
}
