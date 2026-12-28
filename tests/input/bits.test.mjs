// Unit tests: src/core/input-bits.js, src/input/bindings.js, src/input/gamepad.js, src/input/notation.js (owner: input).
import * as B from '../../src/core/input-bits.js';
import { dirOf } from '../../src/core/input-bits.js';
import {
  defaultBindings, normalizeBindings, assignBinding, findBinding, PRESETS, isBindable,
} from '../../src/input/bindings.js';
import { stickBits, stickMenuBits, hatBits, buttonDown, padStyleOf, padNameOf } from '../../src/input/gamepad.js';
import { toNumpad, toArrows, dirDigit, buttonBits, buttonsText, describeBinding, labelOf, describeCodes } from '../../src/input/notation.js';
import { execFileSync } from 'node:child_process';
import { createReport } from './fake.mjs';

const R = createReport();
const { L, M, H, T, X, G, I, UP, DOWN, LEFT, RIGHT, START, TAG, ASSIST } = B;

R.run('bits', () => {
  const want = { L: 1, M: 2, H: 4, T: 8, X: 16, G: 32, I: 64, UP: 128, DOWN: 256, LEFT: 512, RIGHT: 1024, START: 2048, TAG: 4096, ASSIST: 8192 };
  let good = true;
  for (const k in want) if (B[k] !== want[k]) good = false;
  R.check(good, 'bit values match contract sections 3 and 11');
  R.check((B.SIM_MASK & (TAG | ASSIST)) === (TAG | ASSIST) && (B.BUTTONS & (TAG | ASSIST)) === 0, 'SIM_MASK carries TAG and ASSIST; BUTTONS stays the seven fight buttons');
  R.check(B.ALL < 65536, 'every bit fits in 16 bits');
  R.eq(B.BUTTONS, 127, 'BUTTONS mask is L..I');
  R.eq(B.SIM_MASK & START, 0, 'SIM_MASK strips START');
  R.eq(B.ACTIONS.length, 14, 'fourteen actions (tag and assist added)');
  R.check(B.ACTION_BIT.tag === TAG && B.ACTION_BIT.assist === ASSIST && B.ACTION_LABEL.tag === 'Tag' && B.ACTION_LABEL.assist === 'Assist', 'tag and assist actions, bits, labels');
  R.check(B.ACTIONS.indexOf('tag') < B.ACTIONS.indexOf('start'), 'settings order: tag and assist before start');
  R.check(B.ACTIONS.every((a) => B.ACTION_BIT[a] > 0 && typeof B.ACTION_LABEL[a] === 'string'), 'every action has a bit and a label');
});

R.run('socd', () => {
  R.eq(B.cleanSOCD(LEFT | RIGHT | L), L, 'left+right = neither');
  R.eq(B.cleanSOCD(UP | DOWN), UP, 'up+down = up');
  R.eq(B.cleanSOCD(UP | DOWN | LEFT | RIGHT | M), UP | M, 'all four = up');
  R.eq(B.cleanSOCD(B.cleanSOCD(DOWN | LEFT | RIGHT)), DOWN, 'idempotent');
  R.eq(B.dirOf(LEFT | RIGHT | DOWN), 2, 'dirOf applies socd');
});

R.run('numpad', () => {
  let good = true;
  for (let d = 1; d <= 9; d++) for (const f of [1, -1]) if (B.dirOf(B.bitsOfDir(d, f), f) !== d) good = false;
  R.check(good, 'bitsOfDir / dirOf round trip, both facings');
  R.eq(B.dirOf(DOWN | RIGHT, 1), 3, 'down-right facing right = 3');
  R.eq(B.dirOf(DOWN | RIGHT, -1), 1, 'down-right facing left = 1 (down-back)');
  R.eq(B.bitsOfDir(6, -1), LEFT, 'forward facing left = LEFT');
  R.eq(B.bitsOfDir(5), 0, 'neutral = 0');
  R.eq(B.holdsBack(LEFT, 1), 1, 'left is back when facing right');
  R.eq(B.holdsForward(LEFT, -1), 1, 'left is forward when facing left');
  R.eq(B.holdsForward(LEFT | RIGHT, 1), 0, 'left+right holds neither');
  R.eq(B.pressedBits(L | M, M), L, 'pressedBits');
  R.eq(B.popcount(L | M | H | UP), 4, 'popcount');
});

R.run('defaults', () => {
  const b = defaultBindings();
  const k0 = b.players[0].keys, k1 = b.players[1].keys;
  R.check(k0.up[0] === 'KeyW' && k0.left[0] === 'KeyA' && k0.down[0] === 'KeyS' && k0.right[0] === 'KeyD', 'P1 moves with WASD');
  R.check(k0.L[0] === 'KeyU' && k0.M[0] === 'KeyI' && k0.H[0] === 'KeyO', 'P1 U I O = L M H');
  R.check(k0.T[0] === 'KeyJ' && k0.X[0] === 'KeyK' && k0.G[0] === 'KeyL' && k0.I[0] === 'Semicolon', 'P1 J K L ; = Trait Throw Guard Interact');
  R.check(k1.up[0] === 'ArrowUp' && k1.left[0] === 'ArrowLeft', 'P2 moves with arrows');
  R.check(k1.L[0] === 'Numpad4' && k1.M[0] === 'Numpad5' && k1.H[0] === 'Numpad6', 'P2 numpad 4 5 6 = L M H');
  R.check(k1.T[0] === 'Numpad1' && k1.X[0] === 'Numpad2' && k1.G[0] === 'Numpad3' && k1.I[0] === 'Numpad0', 'P2 numpad 1 2 3 0 = Trait Throw Guard Interact');
  R.check(k0.tag[0] === 'KeyM' && k0.assist[0] === 'Comma' && k1.tag[0] === 'Numpad7' && k1.assist[0] === 'Numpad8', 'tag / assist: P1 M and comma, P2 numpad 7 and 8');
  const pd = b.players[0].pad;
  R.check(pd.tag[0] === 'Pad6' && pd.assist[0] === 'Pad7' && pd.G[0] === 'Pad4' && pd.I[0] === 'Pad11', 'pad: triggers = tag / assist, left bumper = guard, right stick press = interact');
  for (const name of Object.keys(PRESETS)) {
    const d = defaultBindings(name), seen = new Map();
    let dup = '';
    for (let p = 0; p < 2; p++) for (const a of B.ACTIONS) for (const c of d.players[p].keys[a]) {
      if (seen.has(c)) dup = c + ' ' + seen.get(c) + ' / P' + p + ' ' + a;
      seen.set(c, 'P' + p + ' ' + a);
    }
    R.check(!dup, `preset ${name}: no key bound twice`, dup);
    R.check(B.ACTIONS.every((a) => d.players[0].keys[a].length && d.players[1].keys[a].length && d.players[0].pad[a].length), `preset ${name}: every action bound`);
  }
  R.check(!defaultBindings('laptop').players.some((pl) => B.ACTIONS.some((a) => pl.keys[a].some((c) => /^Numpad/.test(c)))), 'laptop preset uses no number pad');
});

R.run('normalize', () => {
  const d = normalizeBindings(null);
  R.eq(JSON.stringify(d), JSON.stringify(defaultBindings()), 'null -> defaults');
  const g = normalizeBindings({ preset: 'nope', players: [{ keys: { L: ['KeyZ', 'Escape', 42, 'KeyZ', '../x'], M: 'oops' }, pad: { H: ['Pad40', 'Pad3'] } }, 7] });
  R.eq(JSON.stringify(g.players[0].keys.L), '["KeyZ"]', 'keeps valid, drops reserved, junk and duplicates');
  R.eq(g.players[0].keys.M[0], 'KeyI', 'broken list falls back to default');
  R.eq(JSON.stringify(g.players[0].pad.H), '["Pad3"]', 'pad codes validated');
  R.eq(g.players[1].keys.L[0], 'Numpad4', 'broken player falls back to default');
  R.eq(g.preset, 'standard', 'unknown preset -> standard');
  const e = normalizeBindings({ players: [{ keys: { I: [] } }] });
  R.eq(e.players[0].keys.I.length, 0, 'empty list stays unbound');
  // A save from before tag existed: new actions get defaults, minus codes the player already uses.
  const old = defaultBindings();
  for (const pl of old.players) { delete pl.keys.tag; delete pl.keys.assist; delete pl.pad.tag; delete pl.pad.assist; }
  old.players[0].keys.L = ['KeyM'];          // player 1 had moved Light onto M
  old.players[1].keys.H = ['Comma'];         // player 2 had taken comma
  old.players[0].pad.G = ['Pad4', 'Pad6'];   // and the old pad layout's Guard on the left trigger
  const mg = normalizeBindings(JSON.parse(JSON.stringify(old)));
  R.check(mg.players[0].keys.tag.length === 0 && mg.players[0].keys.assist.length === 0, 'old save: tag defaults that clash are left unbound', mg.players[0].keys);
  R.check(mg.players[1].keys.tag[0] === 'Numpad7' && mg.players[1].keys.assist[0] === 'Numpad8', 'old save: free tag defaults are added');
  R.check(mg.players[0].pad.tag.length === 0 && mg.players[0].pad.assist[0] === 'Pad7' && mg.players[1].pad.tag[0] === 'Pad6', 'old save: pad tag default dropped only where that player uses it');
});

R.run('assign', () => {
  const b = defaultBindings();
  let r = assignBinding(b, 0, 'L', 'KeyI');
  R.check(r.ok && b.players[0].keys.L[0] === 'KeyI' && b.players[0].keys.M[0] === 'KeyU', 'same-player conflict swaps', r);
  r = assignBinding(b, 0, 'H', 'Numpad4');
  R.check(r.ok && b.players[0].keys.H[0] === 'Numpad4' && b.players[1].keys.L[0] === 'KeyO', 'cross-player key conflict swaps', r);
  R.check(findBinding(b, 'Numpad4').player === 0, 'findBinding');
  r = assignBinding(b, 1, 'L', 'Pad5');
  R.check(r.ok && b.players[1].pad.L[0] === 'Pad5' && b.players[1].pad.H[0] === 'Pad2' && b.players[0].pad.H[0] === 'Pad5', 'pad conflict swaps within one player only');
  R.check(!assignBinding(b, 0, 'L', 'Escape').ok, 'Escape refused');
  R.check(!assignBinding(b, 0, 'L', 'MetaLeft').ok, 'Meta refused (sticks on macOS)');
  R.check(!assignBinding(b, 2, 'L', 'KeyZ').ok && !assignBinding(b, 0, 'Z', 'KeyZ').ok && !assignBinding(b, 0, 'L', '').ok, 'bad player, action, code refused');
  b.players[0].pad.G = ['Pad4', 'Pad10'];
  r = assignBinding(b, 0, 'G', 'Pad7');
  R.check(r.ok && b.players[0].pad.G.length === 1 && b.players[0].pad.G[0] === 'Pad7' && b.players[0].pad.assist[0] === 'Pad4', 'multi-code action replaced by one; emptied action gets the old code', b.players[0].pad);
  r = assignBinding(b, 1, 'tag', 'KeyQ');
  R.check(r.ok && b.players[1].keys.tag[0] === 'KeyQ', 'tag is rebindable');
  R.check(isBindable('Pad31') && !isBindable('Pad32') && isBindable('Numpad4'), 'isBindable');
});

R.run('stick', () => {
  R.eq(stickBits(0.2, 0.1), 0, 'inside deadzone = neutral');
  R.eq(stickBits(0.9, 0), RIGHT, 'right');
  R.eq(stickBits(-0.9, 0.3), LEFT, 'left, slightly down = left (within 22.5 degrees)');
  R.eq(stickBits(0.7, 0.7), DOWN | RIGHT, 'diagonal down-right (y grows down)');
  R.eq(stickBits(-0.5, -0.8), UP | LEFT, 'up-left diagonal');
  R.eq(stickBits(0.1, -0.95), UP, 'up');
  R.eq(stickBits(NaN, 0), 0, 'NaN is neutral');
  let all8 = new Set();
  for (let a = 0; a < 360; a += 5) all8.add(stickBits(Math.cos(a * Math.PI / 180), Math.sin(a * Math.PI / 180)));
  R.eq(all8.size, 8, 'full circle gives exactly 8 directions');
  R.eq(stickMenuBits(0.7, 0.6), RIGHT, 'menu stick is 4-way, dominant axis');
  R.eq(stickMenuBits(0.3, 0.3), 0, 'menu stick needs a firm push');
  R.eq(hatBits(-1), UP, 'hat up');
  R.eq(hatBits(0.714), LEFT, 'hat left');
  R.eq(hatBits(-0.428), RIGHT, 'hat right');
  R.eq(hatBits(3.2857), 0, 'hat neutral');
  R.check(!buttonDown({ pressed: true, value: 0.2 }, 6, true) && buttonDown({ pressed: true, value: 0.8 }, 7, true), 'analog trigger threshold');
  R.check(buttonDown({ pressed: true, value: 1 }, 2, true) && !buttonDown({ pressed: false, value: 0 }, 2, true) && buttonDown(1, 0, false), 'digital buttons');
  R.eq(padStyleOf('Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e)'), 'xbox', 'xbox style');
  R.eq(padStyleOf('DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)'), 'playstation', 'playstation style');
  R.eq(padStyleOf('Pro Controller (STANDARD GAMEPAD Vendor: 057e)'), 'nintendo', 'nintendo style');
  R.eq(padStyleOf('8BitDo Arcade Stick'), 'generic', 'generic style');
  R.eq(padNameOf('Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 0b13)'), 'Xbox Wireless Controller', 'pad name cleaned');
  R.eq(padNameOf('045e-0b13-Xbox Wireless Controller'), 'Xbox Wireless Controller', 'firefox-style pad name cleaned');
});

R.run('notation', () => {
  R.eq(toNumpad(DOWN | RIGHT | M, 1), '3M', '3M facing right');
  R.eq(toNumpad(DOWN | RIGHT | M, -1), '1M', 'mirrors when facing left');
  R.eq(toNumpad(0), '5', 'neutral');
  R.eq(toNumpad(UP | L | M | START), '8LM', 'START not shown');
  R.check(toNumpad(DOWN | H) === toNumpad(DOWN | H), 'cached string (same value each call)');
  R.eq(toArrows(RIGHT | X), '→X', 'arrows');
  R.eq(toArrows(0), '·', 'neutral arrow dot');
  R.eq(toArrows(L), 'L', 'neutral with button');
  R.eq(dirDigit(LEFT, -1), 6, 'dirDigit is facing-relative');
  R.eq(buttonBits(L | UP | START), L, 'buttonBits');
  R.eq(buttonsText(L | H | I), 'LHI', 'buttonsText in contract order');
  R.eq(toNumpad(DOWN | TAG), '2Tg', 'tag shown as Tg');
  R.eq(buttonsText(L | ASSIST), 'LAs', 'assist shown as As');
  R.eq(toArrows(RIGHT | TAG | ASSIST), '→TgAs', 'arrows with tag and assist');
  R.eq(buttonBits(TAG | UP | START), TAG, 'buttonBits keeps TAG');
  R.eq(describeBinding('KeyU'), 'Key U', 'Key U');
  R.eq(describeBinding('Pad2'), 'Pad button 2', 'Pad button 2');
  R.eq(describeBinding('Pad2', { padNames: true }), 'Pad button 2 (left face)', 'pad position words');
  R.eq(describeBinding('Numpad4'), 'Number pad 4', 'number pad');
  R.eq(describeBinding('ArrowLeft'), 'Left arrow', 'arrow');
  R.eq(describeBinding('Semicolon'), 'Key ;', 'punctuation');
  R.eq(describeBinding('Digit7'), 'Key 7', 'digit');
  R.eq(describeBinding('ShiftLeft'), 'Left shift', 'modifier');
  R.eq(describeBinding('F5'), 'F5', 'function key');
  R.eq(describeBinding('KeyQ', { layout: new Map([['KeyQ', 'a']]) }), 'Key A', 'keyboard layout map (AZERTY)');
  R.eq(describeBinding(''), 'Not set', 'empty');
  R.eq(labelOf('KeyU'), 'U', 'short key label');
  R.eq(labelOf('ArrowLeft'), '←', 'short arrow label');
  R.eq(labelOf('Numpad4'), 'Num 4', 'short numpad label');
  R.eq(labelOf('Pad0', 'xbox'), 'A', 'xbox A');
  R.eq(labelOf('Pad0', 'playstation'), 'Cross', 'playstation Cross');
  R.eq(labelOf('Pad3', 'generic'), 'Pad 3', 'generic pad');
  R.eq(describeCodes(['KeyU', 'Pad2']), 'Key U or Pad button 2', 'describeCodes');
});

// Facing-left helpers must not allocate in any JIT tier: -0 (negating a neutral 0) or a fraction from a
// division boxes as a HeapNumber in the interpreter. Run in a child with the optimizers off so it shows.
{
  const src = `
    import { Session } from 'node:inspector/promises';
    import { dirOf, bitsOfDir, UP, DOWN, L } from ${JSON.stringify(new URL('../../src/core/input-bits.js', import.meta.url).href)};
    import { toNumpad, toArrows, dirDigit } from ${JSON.stringify(new URL('../../src/input/notation.js', import.meta.url).href)};
    let acc = 0;
    const loop = (n) => { for (let i = 0; i < n; i++) { const b = (i & 1) ? UP : ((i & 2) ? DOWN | L : 0);
      acc += dirOf(b, -1) + bitsOfDir(8, -1) + bitsOfDir(2, -1) + bitsOfDir(i % 10, -1) + toNumpad(b, -1).length + toArrows(b, -1).length + dirDigit(b, -1); } };
    loop(2000);
    const s = new Session(); s.connect();
    await s.post('HeapProfiler.enable');
    await s.post('HeapProfiler.startSampling', { samplingInterval: 128, includeObjectsCollectedByMajorGC: true, includeObjectsCollectedByMinorGC: true });
    loop(100000);
    const { profile } = await s.post('HeapProfiler.stopSampling');
    let bytes = 0;
    (function w(n) { if (n.selfSize > 0 && /\\/src\\//.test(n.callFrame.url)) bytes += n.selfSize; for (const c of n.children) w(c); })(profile.head);
    console.log(JSON.stringify({ bytes, acc }));`;
  try {
    const outText = execFileSync(process.execPath, ['--no-opt', '--no-maglev', '--input-type=module', '-e', src], { encoding: 'utf8', timeout: 60000 });
    const r = JSON.parse(outText.trim().split('\n').pop());
    R.check(r.acc > 0 && r.bytes < 16 * 1024, `dirOf / bitsOfDir / toNumpad facing left x 100000, optimizers off: ${(r.bytes / 1024).toFixed(1)} KB from src (-0 boxing was ~6 MB)`, r);
  } catch (e) {
    console.log('skip facing-left allocation: child run failed (' + String(e.message).split('\n')[0] + ')');
  }
}

R.done();
