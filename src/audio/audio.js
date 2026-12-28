// League of Justice: sound and music. Owner: audio.
//
//   const audio = createAudio({ onSubtitle(text, speaker, ms, id) {} });
//   audio.resume()            on the first user gesture (nothing plays before it)
//   audio.events(m.events)    after every sim step: plays sounds for the sim's events (no allocation)
//   audio.update(view)        optional, once per rendered frame: footsteps, stereo pan, auto intensity
//   audio.music(stageId)      'training', 'tidal_lock', … ; null stops the music
//   audio.intensity(0..1)     how hot the match is (or use audio.intensityFromView(view))
//   audio.setVolume('master'|'music'|'sfx'|'voice', 0..1)
//   audio.say(lineId[, player]) announcer line (subtitle always, voice where the browser has one)
//   audio.setFighters([idA, idB], [nameA, nameB])  per-fighter effort voices (call outside a round)
//
// Every sound is synthesised by us at load time into buffers (src/audio/sfx.js, voice.js,
// instruments.js), in small slices so the page never stalls. Playing a sound takes a pre-made
// source node from a pool and a pooled voice chain (gain -> pan -> bus); the pool is refilled
// in a separate task, never inside events().

import * as EV from '../sim/events.js';
import { SR, impulseResponse, hashStr } from './dsp.js';
import { SFX_NAMES, VARIANTS, SURFACES, buildOne } from './sfx.js';
import { renderEffort, voiceParams, EFFORTS, EFFORT_INDEX, EFFORT_VARIANTS } from './voice.js';
import { compileSong, renderStem, createMusic } from './music.js';
import { SONGS, STAGE_SONG } from './songs.js';
import { ambienceBuilder, STAGE_AMBIENCE } from './ambience.js';
import { createAnnouncer, DEFAULT_LINES } from './announcer.js';
import { intensityFromView, intensityQ } from './intensity.js';

// Tag team events (docs/CONTRACT.md section 11, src/sim/events.js). player = side; a = which
// member of the side (0 first pick, 1 partner). TAG_OUT c / TAG_IN d: 1 if forced by the
// point's KO. TAG_IN b: entry move. ASSIST_IN b: assist move. PARTNER_KO b: 1 if it was on point.
const T_TAG_OUT = EV.TAG_OUT ?? -101, T_TAG_IN = EV.TAG_IN ?? -102, T_ASSIST_IN = EV.ASSIST_IN ?? -103;
const T_ASSIST_OUT = EV.ASSIST_OUT ?? -104, T_PARTNER_KO = EV.PARTNER_KO ?? -105;
// Move cues for the re-cast fighters (from the combat desk): by move id, a sound layered on
// the shared ones: [move id pattern, at the move's start, on its hit, at a super's end].
// For each move the first pattern with a sound in that column wins.
const NOT_THROW = /^(?!X$|4X$)/;
const MOVE_CUES = {
  // (the trait buttons' own effects, a cordon, stance, anchor or decoy, sound from TRAIT events: TRAIT_FX)
  the_curfew: [[/^236[LMH]+$/, 'flare_pop'], [/^22[LMH]+$/, 'caltrop_scatter'], [/^41236/, 'canister_roll'], [/^63214/, 'gadget_grapple'],
    [/^2T$/, '', 'leather_slap'], [/^236236/, 'lights_out']],
  staccato: [[/^(623|63214)/, 'cloth_flip'], [/^236236/, '', '', 'curtain_crash'], [NOT_THROW, '', 'stick_clack']],
  kiln: [[/^236[LMH]+$/, 'sun_orb'], [/^214/, 'prism_chime'], [/^41236/, 'tether_snap'], [/^63214/, 'void_bubble'], [/^22[LMH]/, 'void_pull']],
  breaker_nine: [[/^236[LMH]+$/, 'magnet_hum'], [/^(\[4\]6|22)/, 'field_pulse'], [/^(\[2\]8|214)/, 'magnet_hum'], [/^236236/, 'scrap_storm'],
    [NOT_THROW, '', 'metal_clang']],
  understory: [[/^2T$/, 'soil_churn'], [/^236[LMH]+$/, 'charm_chime'], [/^(214|41236|623)/, 'vine_creak'], [/^63214/, 'spore_puff'], [/^236236/, 'vine_creak']],
  paper_tiger: [[/^236T$/, 'party_popper', 'dud_pfft'], [/^236[LMH]+$/, 'party_popper'], [/^214/, 'rubber_squeak'], [/^623/, 'rubber_squeak', 'mallet_bonk'],
    [/^41236/, 'kazoo'], [/^22[LMH]/, 'gas_hiss'], [/^63214/, 'gag_pop'], [/^[cf]?5H|^2H$/, '', 'mallet_bonk'], [/^236236/, '', '', 'cake_boom']],
  // slots 9 to 16 (combat2's kits)
  ninefold: [[/^(214[LMH]|41236|X$|4X$)/, 'tk_lift'], [/^236[LMH]+$/, 'tk_throw'], [/^421/, 'echo_ghost'], [/^236236/, 'ninth_beat'], [/^214214/, 'echo_ghost']],
  drydock: [[/^\[4\]6|^214214/, 'bike_rev'], [/^(236[LMH]|63214|T$)/, 'chain_rattle', 'chain_rattle'], [/^(22|623)[LMH]/, 'green_fire'], [/^214[LMH]/, '', 'anchor_thunk'],
    [/^2T$/, 'green_fire'], [/^236236/, 'green_fire', '', 'chain_rattle']],
  sable_choir: [[/^(236|214|22|41236|j\.214)[LMH]/, 'spear_whoosh'], [/^623/, 'spear_whoosh'], [/^T$/, 'bracer_clang'], [/^2T$/, 'war_horn'], [/^236236/, 'war_horn']],
  ledger: [[/^(j\.)?236[LMH]+$/, 'door_whoosh', 'door_ring'], [/^214[LMH]/, 'door_whoosh', 'door_ring'], [/^(41236|22)[LMH]/, 'vault_clunk', 'door_ring'], [/^623/, '', 'door_ring'],
    [/^T$/, 'dial_click'], [/^236236|^214214/, 'vault_clunk', 'door_ring']],
  tangent: [[/^(j\.)?236[LMH]+$/, 'chalk_scratch', 'pane_break'], [/^214[LMH]/, 'chalk_scratch', 'ruler_snap'], [/^41236/, 'chalk_scratch', 'ruler_snap'],
    [/^(623|22)[LMH]/, 'chalk_scratch'], [/^T$/, 'chalk_scratch'], [/^2T$/, 'door_slam'], [/^236236/, 'door_slam', 'pane_break'], [/^214214/, 'chalk_scratch']],
  caber: [[/^236[LMH]+$/, '', 'log_thump'], [/^214[LMH]/, '', 'stone_thud'], [/^22[LMH]/, 'floor_crack'], [/^(63214|623)/, '', 'stone_thud'], [/^41236/, '', 'log_thump'],
    [/^236236/, 'floor_crack', 'stone_thud']],
  glasswing: [[/^236236/, 'rope_whirr'], [/^(T$|j\.T$|41236|2T$|22[LMH])/, 'rope_whirr'], [/^(236|214|623|j\.236)[LMH]|^22[LMH]|^41236|^T$|^j\.T$|^2T$/, '', 'hand_bell'], [/^214214/, 'rope_whirr', 'hand_bell']],
  velvet_hammer: [[/^(214|22)[LMH]/, 'claret_thunder'], [/^(236|623|j\.214|41236)[LMH]/, 'steam_vent'], [/^T\.c$/, 'live_zap'], [/^2T$/, 'claret_thunder'],
    [/^236236/, 'boxing_bell', '', 'claret_thunder'], [/^214214/, 'steam_vent', '', 'boxing_bell']],
  // slots 17 to 24 (combat's kits)
  ossuary: [[/^(214|236|623|22)[LMH]/, '', 'claw_rake'], [/^41236|^X$/, '', 'splash'], [/^236236/, 'water_rush', 'claw_rake', 'splash']],
  redline: [[/^236[LMH]+$/, 'tyre_screech'], [/^214/, 'tyre_screech'], [/^22[LMH]/, 'cloth_flip'], [/^63214/, 'rubber_burn'], [/^T$/, 'engine_rev'],
    [/^X$/, 'tyre_screech'], [/^236236/, 'engine_rev', '', 'time_whoomp']],
  tremolo: [[/^(j\.)?236[LMH]/, 'heat_beam'], [/^214/, 'frost_crackle'], [/^22[LMH]/, 'fork_hum'], [/^623/, 'fork_ring'], [/^41236/, 'tk_throw', 'stone_thud'],
    [/^63214/, '', 'stone_thud'], [/^2T$/, 'fork_ring'], [/^236236/, 'stone_note']],
  tin_prophet: [[/^236[LMH]+\.l$/, 'lamp_whoosh'], [/^236[LMH]+\.m$/, '', 'metal_clang'], [/^236[LMH]+$/, '', 'clapper_bong'], [/^214/, '', 'clapper_bong'],
    [/^(623|41236)/, 'bellows_roar'], [/^22[LMH]/, 'toll_bell'], [/^63214/, 'clockwork'], [/^2T$/, 'bellows_roar']],
  svalla: [[/^236[LMH]+$/, 'ice_burst'], [/^214/, 'ice_skid'], [/^623/, 'ice_calve'], [/^22[LMH]/, 'frost_breath'], [/^41236/, 'ice_crack'],
    [/^63214/, '', 'axe_chop'], [/^236236/, 'wind_rise', '', 'ice_shatter']],
  mirrorjack: [[/^(236|623|63214)[LMH]+$/, 'stretch_snap'], [/^214/, 'scale_shimmer'], [/^22[LMH]+\.c$/, 'scale_shimmer'], [/^41236/, '', 'coin_jingle'],
    [/^236236/, 'glass_rise', '', 'mirror_chime']],
  bramble_and_burr: [[/^236[LMH]+$/, 'bow_twang', 'bike_bell'], [/^214[LMH]/, 'bow_twang', 'wet_pop'], [/^623/, 'bow_twang'], [/^22[LMH]/, 'bow_twang', 'gas_hiss'],
    [/^41236/, 'bow_twang', 'nut_ping'], [/^63214/, 'chain_rattle'], [/^T$/, 'spoke_whirr'], [/^6T$/, 'chain_rattle'], [/^2T$/, 'wrench_ratchet'], // (4T: the recall's whistle is TRAIT 4)
    [/^236236/, 'bow_twang', '', 'bike_bell']],
  the_regent: [[/^236[LMH]+$/, 'moon_hum'], [/^214/, 'orbit_whirl'], [/^623/, 'eclipse_swell'], [/^22[LMH]/, 'gold_fire'], [/^41236/, 'moon_hum', 'stone_thud'],
    [/^63214/, 'orbit_whirl', 'stone_thud'], [/^T$/, 'orbit_whirl']],
};
// TRAIT events of the re-cast fighters, by code a (the comment at the top of each
// src/sim/traits/<id>.js): [sound, gain, where (0 at the fighter, 1 at x = c cm, 2 at x = b cm)]. A code not
// listed plays nothing. Codes whose sound depends on b or c are in traitEffect.
const TRAIT_FX = {
  the_curfew: { 1: ['anchor_thunk', 0.9, 1], 2: ['cable_thrum', 0.4, 1], 4: ['cable_thrum', 0.85, 1], 5: ['cable_thrum', 0.9, 0], 6: ['metal_clang', 0.7, 0] },
  staccato: { 2: ['stick_clack', 1, 0], 4: ['tempo_tick', 0.8, 0], 5: ['stick_clack', 0.85, 0], 6: ['sticks_twirl', 0.9, 0], 8: ['cloth_flip', 0.8, 0] },
  kiln: { 2: ['dash_f', 0.8, 0], 4: ['radiant_rise', 0.6, 0], 6: ['void_bubble', 0.7, 0] },
  breaker_nine: { 1: ['anchor_thunk', 0.9, 1], 3: ['live_zap', 0.4, 0], 4: ['live_zap', 1, 0], 5: ['field_pulse', 0.8, 0], 6: ['live_zap', 0.9, 0], 7: ['mag_whine', 0.9, 0], 8: ['field_pulse', 0.6, 0] },
  understory: { 1: ['spore_puff', 0.85, 1], 2: ['vine_creak', 0.5, 0], 4: ['wet_pop', 1, 0], 5: ['soil_churn', 0.85, 0], 6: ['soil_churn', 0.7, 1], 7: ['charm_chime', 0.5, 0] },
  paper_tiger: { 1: ['balloon_inflate', 0.85, 2], 2: ['balloon_deflate', 0.85, 0], 3: ['decoy_pop', 0.6, 0], 5: ['decoy_pop', 0.85, 2] },
  ninefold: { 1: ['echo_ghost', 0.7, 2], 2: ['echo_ghost', 0.4, 0], 5: ['tk_throw', 0.8, 2] }, // 4 (copy plays) in traitEffect
  drydock: { 1: ['green_fire', 0.6, 0], 2: ['green_fire', 0.7, 1], 4: ['green_fire', 1, 0], 5: ['chain_rattle', 0.9, 0], 6: ['chain_rattle', 0.5, 0] },
  sable_choir: { 2: ['war_horn', 0.9, 0], 4: ['bracer_clang', 1, 0], 5: ['bracer_clang', 0.7, 0] },  // 1 (valor) in traitEffect
  caber: { 2: ['floor_crack', 0.9, 0], 3: ['stone_thud', 0.6, 0], 4: ['log_thump', 0.5, 0] }, // 1 (tier up): the view's tier
  tangent: { 1: ['door_slam', 0.55, 1], 2: ['chalk_scratch', 0.4, 2], 3: ['door_whoosh', 0.6, 0], 4: ['door_whoosh', 0.7, 1] }, // 5 in traitEffect
  velvet_hammer: { 1: ['steam_vent', 0.7, 0], 2: ['steam_vent', 0.45, 1], 3: ['metal_clang', 0.7, 0], 4: ['metal_clang', 1, 0], 5: ['live_zap', 0.5, 0],
    6: ['claret_thunder', 0.8, 0], 7: ['claret_thunder', 1, 1], 8: ['metal_clang', 0.5, 0] },
  glasswing: { 3: ['hand_bell', 0.5, 0], 5: ['cloth_flip', 0.5, 0], 7: ['cloth_flip', 0.7, 0], 8: ['hand_bell', 0.25, 0] }, // (zip and pitch: the move's own whirr)
  ossuary: { 1: ['water_rush', 0.9, 0], 2: ['splash', 0.5, 0], 3: ['heal_hum', 0.6, 0], 5: ['stone_thud', 0.5, 0] },
  redline: { 1: ['steam_vent', 0.9, 0], 2: ['steam_vent', 0.8, 0], 3: ['engine_rev', 0.5, 0], 5: ['steam_vent', 0.3, 0] },
  tremolo: { 1: ['fork_ring', 0.6, 0], 2: ['fork_hum', 0.7, 0], 3: ['stone_thud', 0.5, 0], 5: ['fork_hum', 0.35, 0] },
  tin_prophet: { 4: ['metal_clang', 0.6, 0] }, // 1 to 3 (the arms changing) in traitEffect
  svalla: { 1: ['ice_spread', 0.7, 0], 2: ['ice_shatter', 0.9, 0], 3: ['frost_crackle', 0.8, 0], 4: ['frost_breath', 0.3, 0], 5: ['frost_crackle', 0.35, 0],
    6: ['ice_skid', 0.8, 0] },
  mirrorjack: { 1: ['mirror_chime', 0.8, 0], 3: ['scale_shimmer', 0.6, 0], 4: ['mirror_chime', 0.5, 0], 5: ['coin_jingle', 0.7, 0] }, // 2 (Encore) in traitEffect
  bramble_and_burr: { 1: ['metal_clang', 0.6, 0], 2: ['metal_clang', 0.9, 0], 3: ['wrench_ratchet', 0.6, 0], 4: ['whistle', 0.7, 0],
    5: ['bike_bell', 0.3, 0] }, // 5: Burr perches (the bell on his leg)
  the_regent: { 9: ['moon_hum', 0.5, 0] }, // 1 to 8 (decrees) in traitEffect
  ledger: { 1: ['vault_clunk', 0.7, 0], 2: ['door_whoosh', 0.6, 0], 3: ['dial_click', 1, 0], 5: ['dial_click', 0.4, 0], 8: ['dial_click', 0.6, 0] }, // 4 and 7 in traitEffect
};
const MAX_MOVES = 256;
// Menu and select-screen cues: audio.ui(name). [sound, gain, pitch spread]
const UI_CUE = { // [sound, gain, rate wobble in thousandths]
  move: ['ui_move', 0.8, 20], hover: ['ui_hover', 0.7, 20], tick: ['ui_tick', 0.8, 30], ok: ['ui_ok', 0.9, 0],
  back: ['ui_back', 0.85, 0], deny: ['ui_error', 0.8, 0], lock: ['ui_lock', 1, 0], ready: ['ui_ready', 0.9, 0],
  start: ['ui_start', 1, 0], random: ['ui_tab', 0.8, 60], tab: ['ui_tab', 0.8, 20], toggle: ['ui_toggle', 0.8, 0],
  vs: ['ui_vs', 1, 0], slam: ['ui_vs', 0.6, 0], stage: ['ui_stage', 0.9, 0], pause: ['ui_pause', 0.9, 0], resume: ['ui_resume', 0.9, 0],
};

export { intensityFromView };

// ---- sound indexes (resolved once) -----------------------------------------------------
const IDX = {};
SFX_NAMES.forEach((n, i) => { IDX[n] = i; });
const NV_IMP = VARIANTS.impact, NV_BLK = VARIANTS.block, NV_STEP = VARIANTS.step, NV_WHF = VARIANTS.whiff;
const IMPACT = new Int16Array(5 * NV_IMP), BLOCK = new Int16Array(5 * NV_BLK), WHIFF = new Int16Array(5 * NV_WHF);
// Footsteps by surface family: 0 hard, 1 timber, 2 water, 3 metal, 4 soft.
const NFAM = 1 + SURFACES.length, STEP = new Int16Array(NFAM * NV_STEP);
for (let s = 0; s < 5; s++) {
  for (let v = 0; v < NV_IMP; v++) IMPACT[s * NV_IMP + v] = IDX[`impact_${s}_${v}`];
  for (let v = 0; v < NV_BLK; v++) BLOCK[s * NV_BLK + v] = IDX[`block_${s}_${v}`];
  for (let v = 0; v < NV_WHF; v++) WHIFF[s * NV_WHF + v] = IDX[`whiff_${s}_${v}`];
}
for (let v = 0; v < NV_STEP; v++) { STEP[v] = IDX[`step_${v}`]; for (let f = 0; f < SURFACES.length; f++) STEP[(f + 1) * NV_STEP + v] = IDX[`step_${SURFACES[f]}_${v}`]; }
const FAMILY = { stone: 0, slate: 0, marble: 0, glass: 0, ice: 0, concrete: 0, timber: 1, paper: 1, water_shallow: 2, slate_wet: 2, wet_concrete: 2, steel_grate: 3, steel: 3, bronze: 3, snow: 4, gravel: 4, carpet: 4, rubber_deck: 4, soil: 4, moss: 4 };
// Known stages before their file arrives through setStage(): surface per area, ambience bed.
const STAGE_INFO = {
  training: { surfaces: ['rubber_deck', 'stone'] }, tidal_lock: { surfaces: ['timber', 'water_shallow'] },
  slate_quarry: { surfaces: ['slate_wet', 'stone'] }, forest_of_glass: { surfaces: ['glass', 'soil'] },
  neon_freight_yard: { surfaces: ['wet_concrete', 'steel_grate'] },
};
const S = {};
for (const n of SFX_NAMES) S[n] = IDX[n];

// Supers that ring a run of sounds at their start: [sound, rate (thousandths), delay (ms), pan offset (hundredths), gain]
const SUPER_SEQ = {
  glasswing: [5, 4, 3, 2, 3, 4, 5].map((n, k) => ['hand_bell', [1000, 1122, 1260, 1498, 1682, 2000][n], 150 + k * 170, k & 1 ? 20 : -20, 0.75]), // Full peal
  tin_prophet: [[1498, 0], [1260, 1], [1122, 2], [1000, 3]].map(([rt, k]) => ['clapper_bong', rt, 200 + k * 380, k & 1 ? 25 : -25, 0.7])
    .concat([['toll_bell', 1000, 1800, 0, 1]]),                                                        // Grandsire: four bells, then the hour
  the_regent: [0, 1, 2, 3, 4, 5, 6, 7, 8].map(k => ['moon_hum', 880 + k * 40, 400 + k * 260, ((k * 37) % 120) - 60, 0.45])
    .concat([['gold_fire', 1000, 2900, 0, 1]]),                                                        // Nine moons: nine passing hums, a gold flare
};
// A fighter's own dash sound, layered on the dash
const DASH_FX = { redline: 'tyre_screech' };
// Build order: what a fight needs first.
// A fighter's own sounds (trait and move cues), built only once it is in a match (or when
// there is nothing else to do), so the shared bank is ready sooner.
const TRAIT_SFX = {
  meridian: ['tide_draw', 'tide_loop', 'tide_ebb'], gravel_saint: ['slate_gain', 'slate_crack', 'slate_quake'],
  the_curfew: ['anchor_thunk', 'cable_thrum', 'gadget_snap'], staccato: ['sticks_twirl', 'tempo_tick'], kiln: ['void_pull', 'radiant_rise'],
  breaker_nine: ['magnet_hum', 'field_pulse', 'metal_clang', 'line_buzz'], understory: ['vine_creak', 'wet_pop'], paper_tiger: ['gag_pop', 'balloon_deflate'],
};
const FIGHTER_SFX = {};
for (const id of new Set([...Object.keys(TRAIT_SFX), ...Object.keys(MOVE_CUES), ...Object.keys(TRAIT_FX)])) {
  const set = new Set(TRAIT_SFX[id] || []);
  for (const row of MOVE_CUES[id] || []) for (let k = 1; k < row.length; k++) if (row[k]) set.add(row[k]);
  for (const e of Object.values(TRAIT_FX[id] || {})) set.add(e[0]);
  for (const e of SUPER_SEQ[id] || []) set.add(e[0]);
  if (DASH_FX[id]) set.add(DASH_FX[id]);
  if (id === 'the_regent') set.add('decree_hush');
  FIGHTER_SFX[id] = [...set].filter(n => SFX_NAMES.includes(n));
}
const TAG_SFX = ['tag_in', 'tag_out', 'assist_in', 'assist_out', 'partner_ko'];
const MATCH_SFX = ['round_sting', 'match_sting'];
const LATE = new Set([...Object.values(FIGHTER_SFX).flat(), ...TAG_SFX, ...MATCH_SFX, 'tidal_lock_break', 'gadget_grapple', 'gadget_snap',
  'sticks_twirl', 'tempo_tick', 'radiant_rise', 'void_pull', 'magnet_hum', 'field_pulse', 'vine_creak', 'spore_puff', 'gag_pop', 'decoy_pop']);
const ORDER = (() => {
  const first = SFX_NAMES.filter(n => /^(ui_|impact_|block_|whiff_|step_)/.test(n)); // menus come first, then the fight
  const next = ['counter_crack', 'perfect_guard', 'land', 'dash_f', 'dash_b', 'jump', 'knockdown', 'throw_grab', 'throw_escape', 'round_bell', 'fight_gong', 'ko_boom', 'super_flash'];
  const rest = SFX_NAMES.filter(n => !first.includes(n) && !next.includes(n) && !LATE.has(n));
  return [...first, ...next, ...rest];
})();
const LATE_ORDER = SFX_NAMES.filter(n => LATE.has(n));

const E = {
  light: EFFORT_INDEX.light, medium: EFFORT_INDEX.medium, heavy: EFFORT_INDEX.heavy, special: EFFORT_INDEX.special,
  super: EFFORT_INDEX.super, hurtL: EFFORT_INDEX.hurt_light, hurtH: EFFORT_INDEX.hurt_heavy, ko: EFFORT_INDEX.ko,
  throw: EFFORT_INDEX.throw, jump: EFFORT_INDEX.jump, unbind: EFFORT_INDEX.unbind, guard: EFFORT_INDEX.guard,
  armor: EFFORT_INDEX.armor, taunt: EFFORT_INDEX.taunt,
};
// Fighters whose traits have their own sounds (TRAIT codes: src/sim/traits/<id>.js).
const FC_MERIDIAN = 1, FC_GRAVEL = 2, FC_CURFEW = 3, FC_STACCATO = 4, FC_KILN = 5, FC_BREAKER = 6, FC_UNDERSTORY = 7, FC_PAPER = 8;
const FC_NINEFOLD = 9, FC_DRYDOCK = 10, FC_SABLE = 11, FC_LEDGER = 12, FC_TANGENT = 13, FC_CABER = 14, FC_CARILLON = 15, FC_VELVET = 16;
const FC_OSSUARY = 17, FC_REDLINE = 18, FC_TREMOLO = 19, FC_TIN = 20, FC_SVALLA = 21, FC_MIRROR = 22, FC_BRAMBLE = 23, FC_REGENT = 24;
const FIGHTER_CODE = {
  meridian: FC_MERIDIAN, gravel_saint: FC_GRAVEL, the_curfew: FC_CURFEW, staccato: FC_STACCATO,
  kiln: FC_KILN, breaker_nine: FC_BREAKER, understory: FC_UNDERSTORY, paper_tiger: FC_PAPER,
  ninefold: FC_NINEFOLD, drydock: FC_DRYDOCK, sable_choir: FC_SABLE, ledger: FC_LEDGER,
  tangent: FC_TANGENT, caber: FC_CABER, glasswing: FC_CARILLON, velvet_hammer: FC_VELVET,
  ossuary: FC_OSSUARY, redline: FC_REDLINE, tremolo: FC_TREMOLO, tin_prophet: FC_TIN,
  svalla: FC_SVALLA, mirrorjack: FC_MIRROR, bramble_and_burr: FC_BRAMBLE, the_regent: FC_REGENT,
};
// Carillon's hand bells: each line hit rings the next note (a major pentatonic run, in thousandths)
const BELL_RATE = new Int16Array([1000, 1122, 1260, 1498, 1682, 2000, 1682, 1498, 1260, 1122]);
const PLATE_RATE = new Int16Array([1000, 920, 1000, 1100, 1180]); // thousandths
const MOVE_EFFORT = [E.light, E.medium, E.heavy, E.special, E.super];
const MOVE_EFFORT_CHANCE = new Int16Array([300, 500, 800, 920, 1000]); // per mille

const BUS_SFX = 0, BUS_VOICE = 1, BUS_MUSIC = 2;
const VOL_KEYS = ['master', 'music', 'sfx', 'voice'];

export function createAudio(opts = {}) {
  const POOL = opts.poolSize || 96;
  const VOICES = opts.voices || 32;
  const slice = opts.sliceMs ?? 8;
  const hasTimers = typeof setTimeout === 'function';

  // ---- state -----------------------------------------------------------------------
  let ctx = null, graph = false;
  let master = null, limiter = null, musicBus = null, musicDuck = null, sfxBus = null, voiceBus = null, roomSend = null;
  let muffleM = null, muffleA = null, muffled = 0;
  const buses = [null, null, null];
  const raw = new Array(SFX_NAMES.length).fill(null);   // Float32Array per sound until it is an AudioBuffer
  const abuf = new Array(SFX_NAMES.length).fill(null);  // AudioBuffer per sound
  let built = 0, building = false;
  const vol = { master: 0.85, music: 0.7, sfx: 0.9, voice: 0.9 };
  if (opts.volumes) for (const k of VOL_KEYS) if (typeof opts.volumes[k] === 'number') vol[k] = opts.volumes[k];

  // voices
  const vGain = new Array(VOICES).fill(null), vPan = new Array(VOICES).fill(null), vSrc = new Array(VOICES).fill(null);
  const vEnd = new Int32Array(VOICES), vPri = new Int8Array(VOICES), vBus = new Int8Array(VOICES).fill(-1);
  // source pool
  const spool = new Array(POOL).fill(null);
  let spoolN = 0, refillPending = false;
  const stats = { played: 0, dropped: 0, emergency: 0, events: 0, refills: 0 };

  // per-fighter efforts
  const fighters = ['', ''];
  const effortBuf = [null, null];
  const effortUntil = new Float64Array(2), hurtUntil = new Float64Array(2);
  let voiceTable = null, linesData = opts.lines || null;
  const fcode = new Int8Array(2);
  // Tag team: both fighters of each side; pointIx[side] is the one on point.
  const team = [['', ''], ['', '']], teamSeed = [[1, 1], [1, 1]], teamNames = [['', ''], ['', '']];
  const pointIx = new Uint8Array(2);
  let isTag = false;
  // Move cues per fighter slot (side + 2 * which of the pair): sound index per move, -1 none.
  const cueS = [0, 1, 2, 3].map(() => new Int16Array(MAX_MOVES).fill(-1));
  const cueH = [0, 1, 2, 3].map(() => new Int16Array(MAX_MOVES).fill(-1));
  const cueE = [0, 1, 2, 3].map(() => new Int16Array(MAX_MOVES).fill(-1));
  const hasCues = new Uint8Array(4), lastMove = new Int16Array(2).fill(-1), bellNote = new Uint8Array(2);
  const projMove = new Int16Array(64).fill(-1), projSlot = new Int8Array(64);
  const fighterJson = new Map(), fighterFetch = new Set();
  // Best of 3: round wins this match (from ROUND_END), to tell a round win from the match win.
  const wins = new Uint8Array(2), RS = new Int32Array(1); // RS[0] = round ends seen this match
  let winsNeeded = opts.winsNeeded || 2;
  // Meridian's pull: a looping tide sound per player, held while her tide drains.
  const pullSrc = [null, null], pullGain = [null, null], pullPan = [null, null];
  const temper = new Int8Array(2), roar = new Uint8Array(2); // Caber's temper step (trait var 1); 1 at the top: roars, no words
  const lineSrc = [null, null], lineGain = [null, null], linePan = [null, null], lineOn = new Uint8Array(2); // Breaker's floor line
  const pullOn = new Uint8Array(2), tidePrev = new Int32Array(2);
  const stance = new Uint8Array(2); // Kiln: 0 radiant, 1 void (each trait press switches)

  // world / camera
  let havePx = false;
  // Changing numbers live in typed arrays: a number kept in a closure is boxed on every write.
  const F = new Float64Array(4); // 0 camera x (m), 1 last intensity sent, 2 scratch
  const U = new Uint32Array(2);  // 0 rng state, 1 update counter
  const px = new Float64Array(2), lastX = new Float64Array(2), stepAcc = new Float64Array(2);
  const IQ = new Int32Array(1).fill(-100); // the intensity last sent to the music, in thousandths
  const pcm = new Int32Array(3); // the fighters' x and the camera centre in cm (integers, for panning)
  const stepVar = new Int8Array(2);
  let autoIntensity = true, lastPhase = '';
  U[0] = (opts.seed >>> 0) || 0x2545f491;
  const RNG = new Int32Array([((U[0] & 0x7fff) | 1), ((U[0] >>> 15) & 0x7fff) | 2]); // rng state: two 15-bit halves

  // music
  let music = null, wantSong = '', pendingSong = '';
  const songData = {}; // id -> songEntry(): a song being built stem by stem, its first slice first
  // In a round (fight, super, vow, an area change) nothing but the match's own sounds is built,
  // so the round allocates nothing; the rest waits for the round to end (deferred).
  const inRound = new Uint8Array(1);
  let deferred = false;
  // stage: surfaces per area, ambience bed
  const areaFam = new Int8Array(4); let curArea = 0, stageKey = '', stageFile = '';
  let ambId = '', ambWant = '', ambBuild = null, ambBuildId = '', ambSrc = null, ambGain = null;
  let prepSong = '', prepAmb = ''; // prepare(): build a stage's song and bed ahead, without playing
  const ambBufs = {};

  // announcer
  let subtitle = typeof opts.onSubtitle === 'function' ? opts.onSubtitle : null;
  const announcer = createAnnouncer({
    data: opts.announcer || DEFAULT_LINES,
    onSubtitle: (text, who, ms, id) => { if (subtitle !== null) subtitle(text, who, ms, id); },
    getVolume: () => vol.master * vol.voice,
    now: () => (ctx ? ctx.currentTime : nowSec()),
  });
  function nowSec() { return typeof performance !== 'undefined' ? performance.now() / 1000 : Date.now() / 1000; }

  // ---- random (no allocation) ------------------------------------------------------
  // Small integers only (V8 Smis, under 2^30): a double, or an integer past 2^30, that is returned,
  // passed or worked out in code V8 has not optimized is boxed (allocated), and the rarely-run
  // event code is seldom optimized. Two multiply-with-carry halves (15 bits each, every product
  // under 2^30). rndi: 0 .. 2^30 - 1.
  function rndi() {
    const z = 18000 * (RNG[0] & 32767) + (RNG[0] >> 15), w = 30903 * (RNG[1] & 32767) + (RNG[1] >> 15);
    RNG[0] = z; RNG[1] = w;
    return ((z & 32767) << 15) | (w & 32767);
  }
  function chance(pm) { return rndi() % 1000 < pm; } // true pm times in a thousand
  function rndn(n) { return rndi() % n; }            // 0 .. n - 1

  // ---- graph -----------------------------------------------------------------------
  function initGraph() {
    if (graph || !ctx) return;
    master = ctx.createGain();
    limiter = ctx.createDynamicsCompressor ? ctx.createDynamicsCompressor() : null;
    if (limiter) {
      // Gentle: only the loudest moments (KO, wall break over music) touch it.
      limiter.threshold.value = -6; limiter.knee.value = 6; limiter.ratio.value = 12;
      limiter.attack.value = 0.002; limiter.release.value = 0.16;
      master.connect(limiter); limiter.connect(ctx.destination);
    } else master.connect(ctx.destination);
    musicBus = ctx.createGain(); musicDuck = ctx.createGain();
    sfxBus = ctx.createGain(); sfxBus.connect(master);
    ambGain = ctx.createGain(); ambGain.gain.value = 0;
    // "time stops" (Redline's Pit lane): the music and the ambience go muffled, as if far away
    if (ctx.createBiquadFilter) {
      muffleM = ctx.createBiquadFilter(); muffleM.type = 'lowpass'; muffleM.frequency.value = 20000; muffleM.Q.value = 0.5;
      muffleA = ctx.createBiquadFilter(); muffleA.type = 'lowpass'; muffleA.frequency.value = 20000; muffleA.Q.value = 0.5;
      musicBus.connect(musicDuck); musicDuck.connect(muffleM); muffleM.connect(master);
      ambGain.connect(muffleA); muffleA.connect(sfxBus);
    } else { musicBus.connect(musicDuck); musicDuck.connect(master); ambGain.connect(sfxBus); }
    voiceBus = ctx.createGain(); voiceBus.connect(master);
    buses[BUS_SFX] = sfxBus; buses[BUS_VOICE] = voiceBus; buses[BUS_MUSIC] = musicBus;
    // A shared hall on the music bus only (sound effects carry their own baked rooms).
    if (ctx.createConvolver) {
      try {
        const conv = ctx.createConvolver();
        const [L, R] = impulseResponse(1.6, 3.2, 9, SR);
        const ir = ctx.createBuffer(2, L.length, SR);
        ir.getChannelData(0).set(L); ir.getChannelData(1).set(R); ir.lms = 0;
        conv.buffer = ir;
        roomSend = ctx.createGain(); roomSend.gain.value = 0.16;
        musicBus.connect(roomSend); roomSend.connect(conv); conv.connect(musicDuck);
      } catch (e) { roomSend = null; }
    }
    for (let i = 0; i < VOICES; i++) {
      vGain[i] = ctx.createGain();
      vPan[i] = ctx.createStereoPanner ? ctx.createStereoPanner() : ctx.createGain();
      vGain[i].connect(vPan[i]);
      vPan[i].connect(sfxBus); vBus[i] = BUS_SFX;
    }
    applyVolumes();
    refill();
    graph = true;
    for (let i = 0; i < raw.length; i++) if (raw[i] !== null && abuf[i] === null) { abuf[i] = toBuffer1(raw[i]); raw[i] = null; }
    assignVoices();
    music = createMusic({ ctx, bus: musicBus, toBuffer, setRoom });
    for (const id of Object.keys(songData)) if (songData[id].firstReady) attachSong(id);
    if (pendingSong) startSong(pendingSong);
    if (ambWant) startAmbience();
  }
  function setRoom(v) { if (roomSend !== null) roomSend.gain.setTargetAtTime(v, ctx.currentTime, 0.8); }
  function toBuffer1(data, sr = SR) {
    const b = ctx.createBuffer(1, data.length, sr);
    b.getChannelData(0).set(data);
    b.lms = Math.ceil(data.length * 1000 / sr); // its length in ms (an integer: playBuf keeps voice times in ms)
    return b;
  }
  function toBuffer(s) {
    const b = ctx.createBuffer(s.ch.length, s.ch[0].length, s.sr);
    for (let c = 0; c < s.ch.length; c++) b.getChannelData(c).set(s.ch[c]);
    b.lms = Math.ceil(s.ch[0].length * 1000 / s.sr); // (every buffer gets it: one shape)
    return b;
  }
  function refill() {
    refillPending = false;
    if (!ctx) return;
    stats.refills++;
    while (spoolN < POOL) spool[spoolN++] = ctx.createBufferSource();
  }
  function takeSource() {
    if (spoolN > 0) {
      const s = spool[--spoolN];
      spool[spoolN] = null;
      if (spoolN < (POOL >> 1) && !refillPending && hasTimers) { refillPending = true; setTimeout(refill, 0); }
      return s;
    }
    stats.emergency++;
    return ctx.createBufferSource();
  }
  function applyVolumes() {
    if (!master) return;
    const t = ctx.currentTime;
    const c = (v) => v * v; // perceptual-ish curve
    master.gain.setTargetAtTime(c(vol.master), t, 0.02);
    musicBus.gain.setTargetAtTime(c(vol.music) * 0.55, t, 0.02); // music sits under the hits
    sfxBus.gain.setTargetAtTime(c(vol.sfx), t, 0.02);
    voiceBus.gain.setTargetAtTime(c(vol.voice), t, 0.02);
  }

  // ---- building (sliced) ----------------------------------------------------------
  const wantLate = [];
  let lateNext = 0;
  function isBuilt(i) { return graph ? abuf[i] !== null && abuf[i] !== undefined : raw[i] !== null && raw[i] !== undefined; }
  function buildIdx(i) { const data = buildOne(SFX_NAMES[i], 1); if (graph) abuf[i] = toBuffer1(data); else raw[i] = data; }
  function wantSfx(names) {
    for (const n of names) { const i = IDX[n]; if (i !== undefined && !isBuilt(i) && !wantLate.includes(i)) wantLate.push(i); }
    if (wantLate.length === 0) return;
    if (opts.sync || !hasTimers) { while (wantLate.length) { const i = wantLate.pop(); if (!isBuilt(i)) buildIdx(i); } return; }
    if (!building) { building = true; setTimeout(buildSlice, 0); }
  }
  // Build late sounds for one slice: the wanted ones, then (wantedOnly false) all the rest.
  function lateSlice(wantedOnly, t0) {
    let did = false;
    while (wantLate.length) { const i = wantLate.shift(); if (!isBuilt(i)) { buildIdx(i); did = true; } if ((nowSec() - t0) * 1000 > slice) break; }
    if (!wantedOnly && wantLate.length === 0) while (lateNext < LATE_ORDER.length && (nowSec() - t0) * 1000 <= slice) { const i = IDX[LATE_ORDER[lateNext++]]; if (!isBuilt(i)) { buildIdx(i); did = true; } }
    const more = wantLate.length > 0 || (!wantedOnly && lateNext < LATE_ORDER.length);
    if (did || more) { setTimeout(buildSlice, 0); return true; }
    return false;
  }
  function buildSlice() {
    const t0 = nowSec();
    while (built < ORDER.length) {
      const name = ORDER[built++];
      const i = IDX[name];
      const data = buildOne(name, 1);
      if (graph) abuf[i] = toBuffer1(data); else raw[i] = data;
      if ((nowSec() - t0) * 1000 > slice) break;
    }
    if (built < ORDER.length) { setTimeout(buildSlice, 0); return; }
    // Then the match's own sounds (its fighters', the stage's, the round stings), then the
    // song asked for (a stage's theme), its ambience, a prepared song, every other sound and
    // the default song (menus, training). In a round only the first two (and a song's first
    // slice) are built; the rest waits until the round is over.
    if (lateSlice(true, t0)) return;
    if (inRound[0] === 1) {
      if (wantSong && buildSongSlice(wantSong, t0, true)) return;
      building = false; deferred = true;
      return;
    }
    if (wantSong && buildSongSlice(wantSong, t0)) return;
    if (ambBuild === null && prepAmb && ambBufs[prepAmb] === undefined) { ambBuild = ambienceBuilder(prepAmb); ambBuildId = prepAmb; if (ambBuild === null) ambBufs[prepAmb] = null; }
    prepAmb = '';
    if (ambBuild !== null) {
      let bed = null;
      while (bed === null) { bed = ambBuild.step(); if ((nowSec() - t0) * 1000 > slice) break; }
      if (bed !== null) { ambBufs[ambBuildId] = bed; ambBuild = null; if (ambBuildId === ambWant) startAmbience(); }
      setTimeout(buildSlice, 0);
      return;
    }
    if (prepSong && buildSongSlice(prepSong, t0)) return;
    prepSong = '';
    if (lateSlice(false, t0)) return;
    if (opts.songs !== false && buildSongSlice('greybox', t0)) return;
    building = false;
  }
  // A song builds in units: each instrument sample, then each stem (a looped mix of layers),
  // stem by stem in the order they come in: first the stems that play from the first bar (the
  // first slice: the song can start on those alone), then by when they join (intensity), the
  // hot versions, part b, the clock. Each stem joins the playing song as it is finished.
  function isFirstStem(st) { return !st.clock && st.when !== 2 && !(st.on > 0) && !st.hot; }
  function stemRank(st) { return (st.clock ? 3000 : 0) + (st.when === 2 ? 1500 : 0) + Math.round((st.on || 0) * 1000) + (st.hot ? 400 : 0); }
  function songEntry(id) {
    let d = songData[id];
    if (d) return d;
    const c = compileSong(SONGS[id]);
    const need = c.stems.map((st) => {
      const set = new Set();
      for (const li of st.layers) {
        const L = c.layers[li], p = L.pats[st.hot && L.hasHot ? 1 : 0];
        for (let e = 0; e < p.count; e++) set.add(p.flat[e * 4 + 1]);
      }
      return [...set];
    });
    const order = c.stems.map((_, k) => k).sort((a, b) => stemRank(c.stems[a]) - stemRank(c.stems[b]) || a - b);
    let first = 0;
    while (first < order.length && isFirstStem(c.stems[order[first]])) first++;
    if (first === 0 && order.length > 0) first = 1;
    d = songData[id] = { compiled: c, need, order, first, pos: 0, sub: 0, smp: [], data: c.stems.map(() => null), attached: false, firstReady: false, done: false };
    return d;
  }
  function songUnit(id, d) {
    const c = d.compiled, k = d.order[d.pos], need = d.need[k];
    while (d.sub < need.length && d.smp[need[d.sub]] !== undefined) d.sub++;
    if (d.sub < need.length) { const i = need[d.sub++]; d.smp[i] = c.samples[i].make(); return; }
    const data = renderStem(c, k, d.smp);
    d.pos++; d.sub = 0;
    if (d.attached && music !== null && music.has(id)) music.setStem(id, k, toBuffer(data));
    else d.data[k] = data;
    if (d.pos >= d.order.length) { d.done = true; d.smp = null; }
    if (!d.firstReady && d.pos >= d.first) { d.firstReady = true; if (graph) attachSong(id); }
  }
  // firstOnly: stop once the song can start (used in a round, when only that may be built).
  function buildSongSlice(id, t0, firstOnly = false) {
    const d = songEntry(id);
    if (d.done || (firstOnly && d.firstReady)) return false;
    while (!d.done && !(firstOnly && d.firstReady)) { songUnit(id, d); if ((nowSec() - t0) * 1000 > slice) break; }
    if (hasTimers) setTimeout(buildSlice, 0); else buildSlice();
    return true;
  }
  function buildSongNow(id, firstOnly = false) {
    const d = songEntry(id);
    while (!d.done && !(firstOnly && d.firstReady)) songUnit(id, d);
    if (graph) attachSong(id);
  }
  function attachSong(id) {
    const d = songData[id];
    if (!music || !d || !d.firstReady || d.attached) return;
    if (!music.has(id)) {
      const bufs = new Array(d.data.length);
      for (let k = 0; k < bufs.length; k++) { bufs[k] = d.data[k] !== null ? toBuffer(d.data[k]) : null; d.data[k] = null; }
      music.addSong(id, d.compiled, bufs);
    }
    d.attached = true;
    if (pendingSong === id) startSong(id);
  }
  // What round 1 needs, built now (the end of loading: music(stage) is called just before the
  // fight shows). On a slow or busy machine the sliced build may not have got this far, and in
  // a round it would wait: the core sounds, the match's own sounds, the fighters' voices, and
  // the song's first slice. Everything else keeps building in slices outside the rounds.
  function buildRoundOne(id) {
    while (built < ORDER.length) { const name = ORDER[built++]; const data = buildOne(name, 1); if (graph) abuf[IDX[name]] = toBuffer1(data); else raw[IDX[name]] = data; }
    while (wantLate.length) { const i = wantLate.shift(); if (!isBuilt(i)) buildIdx(i); }
    if (tableReady && voiceJobs.length) voiceSlice(true);
    if (id) buildSongNow(id, true);
  }
  function kickBuild() {
    if (building) return;
    deferred = false;
    building = true;
    if (hasTimers) setTimeout(buildSlice, 0); else buildSlice();
  }
  function wantAmbience(id) {
    ambWant = id || '';
    if (!ambWant) { stopAmbience(); return; }
    if (ambBufs[ambWant] || ambBufs[ambWant] === null) { startAmbience(); return; }
    if (ambBuild !== null && ambBuildId === ambWant) return; // already on its way (prepare)
    ambBuild = ambienceBuilder(ambWant); ambBuildId = ambWant;
    if (ambBuild === null) { ambBufs[ambWant] = null; return; }
    if (opts.sync || !hasTimers) { let bed = null; while (bed === null) bed = ambBuild.step(); ambBufs[ambWant] = bed; ambBuild = null; startAmbience(); return; }
    if (!building) { building = true; setTimeout(buildSlice, 0); }
  }
  function startAmbience() {
    if (!graph || ambId === ambWant) return;
    stopAmbience();
    const bed = ambBufs[ambWant];
    if (!bed) return;
    if (!bed.buffer) bed.buffer = toBuffer(bed);
    const src = ctx.createBufferSource();
    src.buffer = bed.buffer; src.loop = true;
    src.connect(ambGain);
    const t = ctx.currentTime;
    ambGain.gain.cancelScheduledValues(t); ambGain.gain.setValueAtTime(0, t); ambGain.gain.setTargetAtTime(0.32, t, 0.8);
    src.start(t);
    ambSrc = src; ambId = ambWant;
  }
  function stopAmbience() {
    if (ambSrc !== null) {
      const t = ctx.currentTime;
      ambGain.gain.cancelScheduledValues(t); ambGain.gain.setTargetAtTime(0, t, 0.3);
      try { ambSrc.stop(t + 1.5); } catch (e) { /* ignore */ }
      ambSrc = null;
    }
    ambId = '';
  }
  function setStage(stage) {
    stageFile = '';
    if (!stage) { stageKey = ''; return; }
    stageKey = String(stage.music || stage.id || '');
    stageFile = String(stage.id || '');
    const areas = stage.areas || [];
    for (let i = 0; i < areaFam.length; i++) { const sf = areas[i] && areas[i].surface; areaFam[i] = sf && FAMILY[sf] !== undefined ? FAMILY[sf] : 0; }
    if (stage.ambience) wantAmbience(stage.ambience);
    if (stageKey === 'tidal_lock' || stageFile === 'tidal_lock') wantSfx(['tidal_lock_break']);
  }
  function stageFromTrack(id) {
    stageKey = id;
    if (id === 'tidal_lock') wantSfx(['tidal_lock_break']);
    const info = STAGE_INFO[id];
    for (let i = 0; i < areaFam.length; i++) areaFam[i] = info && info.surfaces[i] ? FAMILY[info.surfaces[i]] : 0;
  }
  function startSong(id) {
    if (music && music.has(id)) { music.play(id); pendingSong = ''; evictSongs(id); }
    else pendingSong = id;
  }
  // Keep at most the playing song and the grey-box theme (menus, training) in memory.
  function evictSongs(keep) {
    for (const k of music.songIds()) if (k !== keep && k !== 'greybox') { music.removeSong(k); delete songData[k]; }
    for (const k of Object.keys(songData)) if (k !== keep && k !== 'greybox' && songData[k].done) delete songData[k];
  }
  function startBuilding() {
    if (building) return;
    building = true;
    if (opts.sync || !hasTimers) {
      // Tests and tools: build everything now.
      while (built < ORDER.length) { const name = ORDER[built++]; const data = buildOne(name, 1); if (graph) abuf[IDX[name]] = toBuffer1(data); else raw[IDX[name]] = data; }
      for (const n of LATE_ORDER) { const i = IDX[n]; if (!isBuilt(i)) buildIdx(i); }
      lateNext = LATE_ORDER.length;
      if (opts.songs !== false) for (const id of (opts.songs || ['greybox'])) buildSongNow(id);
      building = false;
      return;
    }
    setTimeout(buildSlice, 0);
  }

  // ---- play ------------------------------------------------------------------------
  // Voice end times are whole ms since the context started (small integers: this code runs too
  // seldom for V8 to optimize it, and unoptimized code boxes every double it reads or makes).
  function pickVoice(pri, now) {
    let best = -1, bestEnd = 0x3fffffff, bestPri = 127;
    for (let i = 0; i < VOICES; i++) {
      if (vEnd[i] <= now) return i;
      // steal the lowest priority, then the one that ends soonest
      if (vPri[i] < bestPri || (vPri[i] === bestPri && vEnd[i] < bestEnd)) { best = i; bestPri = vPri[i]; bestEnd = vEnd[i]; }
    }
    return bestPri <= pri ? best : -1;
  }
  // pan in hundredths (-100 left .. 100 right), rate in thousandths (1000 = as recorded): integers.
  function playBuf(b, gain, pan, rate, pri, bus, delay) {
    if (b === null || !graph) return -1;
    const now = ctx.currentTime;
    const nowMs = (now * 1000) | 0;
    const v = pickVoice(pri, nowMs);
    if (v < 0) { stats.dropped++; return -1; }
    const src = takeSource();
    const old = vSrc[v];
    if (old !== null && vEnd[v] > nowMs) { try { old.stop(); } catch (e) { /* ended */ } }
    const pn = vPan[v];
    if (vBus[v] !== bus) { pn.disconnect(); pn.connect(buses[bus]); vBus[v] = bus; }
    src.buffer = b;
    if (rate !== 1000) src.playbackRate.value = rate * 0.001;
    src.connect(vGain[v]);
    vGain[v].gain.value = gain;
    if (pn.pan !== undefined) pn.pan.value = (pan < -100 ? -100 : pan > 100 ? 100 : pan) * 0.01;
    src.start(delay > 0 ? now + delay : now);
    const lms = b.lms !== undefined ? b.lms : 3000;
    vSrc[v] = src; vEnd[v] = nowMs + (delay > 0 ? (delay * 1000) | 0 : 0) + (rate === 1000 ? lms : ((lms * 1000 / rate) | 0) + 1); vPri[v] = pri;
    stats.played++;
    return v;
  }
  // jit: the rate wobble in thousandths (30 = up to 3% either way)
  function sfx(i, gain, pan, pri, delay = 0, jit = 30) {
    return playBuf(abuf[i], gain, pan, jit > 0 ? 1000 - jit + rndn(2 * jit + 1) : 1000, pri, BUS_SFX, delay);
  }
  function effort(p, kind, gain = 1, delay = 0) {
    if (p < 0 || p > 1) return;
    const set = effortBuf[p];
    if (set === null || !graph) return;
    const now = ctx.currentTime;
    if (now < effortUntil[p] && kind !== E.ko && kind !== E.super) return;
    const b = set[kind * EFFORT_VARIANTS + rndn(EFFORT_VARIANTS)];
    effortUntil[p] = now + delay + b.duration * 0.8;
    playBuf(b, gain, panP(p), (roar[p] === 1 ? 860 : 980) + rndn(41), 3, BUS_VOICE, delay); // a roar: lower
  }
  // Pan in hundredths from x in cm, all in integers: 3.4 m off centre is full (0.294 per cm).
  function panX(xcm) { const v = ((xcm - pcm[2]) * 301) >> 10; return v < -75 ? -75 : v > 75 ? 75 : v; }
  function panP(p) { return havePx ? panX(pcm[p]) : (p === 0 ? -25 : 25); }
  function muffle(on) {
    if (!graph || muffleM === null || (on ? 1 : 0) === muffled) return;
    muffled = on ? 1 : 0;
    const t = ctx.currentTime;
    for (const f of [muffleM, muffleA]) {
      f.frequency.cancelScheduledValues(t);
      if (on) { f.frequency.setValueAtTime(f.frequency.value, t); f.frequency.exponentialRampToValueAtTime(420, t + 0.12); }
      else { f.frequency.setValueAtTime(f.frequency.value, t); f.frequency.exponentialRampToValueAtTime(20000, t + 0.25); }
    }
  }
  function duck(depth, hold) {
    if (!graph) return;
    const g = musicDuck.gain, t = ctx.currentTime;
    g.cancelScheduledValues(t);
    g.setTargetAtTime(1 - depth, t, 0.015);
    g.setTargetAtTime(1, t + hold, 0.35);
  }

  // ---- events ---------------------------------------------------------------------
  function handle(type, p, a, b, c, d, e) {
    switch (type) {
      case EV.HIT: {
        const s = b < 0 ? 0 : b > 4 ? 4 : b;
        const pan = panX(d);
        const ko = (c & EV.FLAG_KO) !== 0;
        if ((c & EV.FLAG_PROJECTILE) !== 0) sfx(S.proj_hit, 0.8, pan, 4);
        else if (p === 0 || p === 1) {
          const sl = p + 2 * pointIx[p], m = lastMove[p];
          if (m >= 0 && cueH[sl][m] >= 0) hitCue(p, cueH[sl][m], s, pan);
        }
        sfx(IMPACT[s * NV_IMP + rndn(NV_IMP)], (c & EV.FLAG_ARMOR) !== 0 ? 0.7 : 1, pan, 4 + (s > 2 ? 1 : 0));
        if ((c & EV.FLAG_COUNTER) !== 0) { sfx(S.counter_crack, 0.85, pan, 4); if (chance(600)) announcer.sayLine(p, 'counter'); }
        const def = 1 - p;
        if (s >= 3 && !ko && (c & EV.FLAG_ARMOR) === 0 && chance(150)) announcer.sayLine(def, 'hurt_heavy');
        if ((c & EV.FLAG_ARMOR) === 0 && !ko) {
          const now = graph ? ctx.currentTime : 0;
          if (s >= 2 || now >= hurtUntil[def]) {
            if (chance(s >= 2 ? 850 : 450)) { effort(def, s >= 2 ? E.hurtH : E.hurtL, 0.9, 0.03); hurtUntil[def] = now + 0.45; }
          }
        }
        if (s >= 3) duck(0.3, 0.25);
        if (s >= 2 && music) music.bump(0.02 * s);
        return;
      }
      case EV.BLOCK: {
        const s = b < 0 ? 0 : b > 4 ? 4 : b;
        const pan = panX(d);
        sfx(BLOCK[s * NV_BLK + rndn(NV_BLK)], 0.95, pan, 3);
        if (a > 0 && s >= 3) sfx(S.chip, 0.6, pan, 2);
        return;
      }
      case EV.PERFECT_GUARD:
        sfx(S.perfect_guard, 1, panX(d), 5, 0, 10);
        effort(p, E.guard, 0.8, 0.06);
        if (!announcer.sayLine(p, 'perfect_guard')) announcer.say('perfect_guard');
        return;
      case EV.WHIFF: {
        const s = b < 0 ? 0 : b > 4 ? 4 : b;
        sfx(WHIFF[s * NV_WHF + rndn(NV_WHF)], 0.8, panP(p), 2, 0, 60);
        return;
      }
      case EV.MOVE_START: {
        const s = b < 0 ? 0 : b > 4 ? 4 : b;
        if (p === 0 || p === 1) lastMove[p] = a >= 0 && a < MAX_MOVES ? a : -1;
        if (c === EV.KIND_THROW) return; // THROW plays its own
        let k = MOVE_EFFORT[s];
        if (c === EV.KIND_SUPER) k = E.super;
        else if (c === EV.KIND_SPECIAL || c === EV.KIND_OATH) k = s >= 2 ? E.special : E.medium;
        const cued = moveCue(p, a);
        if (c === EV.KIND_TRAIT) {
          if (!cued && hasCues[p + 2 * pointIx[p]] === 0) traitPress(p); // no move list: the type's signature
          if (chance(500)) announcer.sayLine(p, 'trait');
          return;
        }
        if (s >= 3 && c !== EV.KIND_SUPER && chance(300) && announcer.sayLine(p, 'heavy')) return;
        const pr = c === EV.KIND_SUPER ? 1000 : MOVE_EFFORT_CHANCE[s];
        if (chance(pr)) effort(p, k, 0.9, 0.02);
        return;
      }
      case EV.THROW:
        sfx(S.throw_grab, 1, panP(p), 4);
        if (chance(500) && announcer.sayLine(p, 'throw')) return;
        effort(p, E.throw, 1, 0.05);
        return;
      case EV.THROW_ESCAPE:
        sfx(S.throw_escape, 1, panP(p), 4);
        return;
      case EV.BREAKAWAY:
        sfx(S.unbind, 1, panP(p), 6, 0, 10);
        effort(p, E.unbind, 1, 0.03);
        duck(0.45, 0.5);
        announcer.say('unbind');
        if (music) music.bump(0.15);
        return;
      case EV.KO:
        muffle(false);
        sfx(S.ko_boom, 1, panP(p), 7, 0, 0);
        effort(p, E.ko, 1, 0.08);
        announcer.sayLine(p, 'ko', 1.5); // after the announcer's call
        duck(0.7, 1.6);
        if (music) music.ko();
        return;
      case EV.ROUND_START:
        if (a <= 1) { wins[0] = 0; wins[1] = 0; RS[0] = 0; }
        muffle(false);
        sfx(S.round_bell, 0.9, 0, 6, 0, 0);
        if (music) music.roundStart();
        return;
      case EV.ROUND_END: {
        RS[0]++;
        if (a === 0 || a === 1) {
          if (wins[a] < 255) wins[a]++;
          // the round's sting: the match win (the oath motif rung out) or a round win
          if (wins[a] >= winsNeeded) { sfx(S.match_sting, 0.95, 0, 7, 0.5, 0); duck(0.6, 3.2); }
          else { sfx(S.round_sting, 0.85, 0, 6, 0.35, 0); duck(0.4, 1.4); }
        }
        return;
      }
      case EV.MATCH_END:
        return; // the announcer lines arrive as ANNOUNCE events
      case EV.TIMEOUT:
        sfx(S.timeout, 1, 0, 6, 0, 0);
        if (music) music.ko();
        return;
      case EV.WALL_SPLAT:
        sfx(S.wall_splat, 1, a < 0 ? -70 : 70, 5);
        duck(0.3, 0.3);
        return;
      case EV.WALL_BREAK:
        sfx(S.wall_break, 1, c < 0 ? -60 : c > 0 ? 60 : panX(d), 7, 0, 10);
        duck(0.6, 0.9);
        if (music) music.bump(0.2);
        return;
      case EV.FLOOR_BREAK:
        // Tidal Lock has its own cue timed to its 168-frame break cinematic.
        sfx(stageKey === 'tidal_lock' ? S.tidal_lock_break : S.floor_break, 1, panX(d), 7, 0, 10);
        duck(0.6, 1.0);
        if (music) music.bump(0.2);
        return;
      case EV.GROUND_BOUNCE:
        sfx(S.ground_bounce, a > 25 ? 1 : 0.85, panP(p), 4);
        return;
      case EV.KNOCKDOWN:
        sfx(S.knockdown, a === 1 ? 1 : 0.8, panP(p), 4);
        if (chance(400)) announcer.sayLine(p, 'knockdown');
        if (areaFam[curArea] === 2) sfx(S.splash, 0.8, panP(p), 3, 0.03, 50);
        return;
      case EV.WAKEUP:
        sfx(S.wakeup, 0.7, panP(p), 1);
        return;
      case EV.SUPER_FLASH:
        sfx(S.super_flash, 1, panP(p), 7, 0, 0);
        // the fighter's own super line, or the announcer's call if the fighter has none
        if (announcer.sayLine(p, 'super')) { if (!announcer.hasVoice) effort(p, E.super, 1, 0.12); }
        else { effort(p, E.super, 1, 0.12); announcer.say('super'); }
        duck(0.55, 1.2);
        if (music) music.bump(0.3);
        return;
      case EV.SUPER_END:
        if (muffled && (p === 0 || p === 1) && fcode[p] === FC_REDLINE) muffle(false); // time starts again
        if ((p === 0 || p === 1) && a >= 0 && a < MAX_MOVES) { const e2 = cueE[p + 2 * pointIx[p]][a]; if (e2 >= 0) { sfx(e2, 1, panP(p), 6, 0, 0); duck(0.4, 0.8); } }
        return;
      case EV.VOW_START:
        sfx(S.vow_start, 1, 0, 7, 0, 0);
        duck(0.5, 2.5);
        announcer.say('vow');
        if (music) music.bump(0.25);
        return;
      case EV.VOW_RESULT:
        sfx(S.vow_result, 1, 0, 7, 0, 0);
        if (a === 0 || a === 1) announcer.say('vow_won', a); else announcer.say('vow_none');
        return;
      case EV.JUMP:
        sfx(S.jump, 0.7, panP(p), 1, 0, 60);
        if (chance(300)) effort(p, E.jump, 0.7);
        return;
      case EV.LAND:
        sfx(S.land, a > 12 ? 0.9 : 0.6, panP(p), 1, 0, 60);
        if (areaFam[curArea] === 2) sfx(S.splash, a > 12 ? 0.55 : 0.35, panP(p), 1, 0, 80);
        else sfx(STEP[areaFam[curArea] * NV_STEP + rndn(NV_STEP)], 0.6, panP(p), 1, 0, 50);
        return;
      case EV.DASH:
        sfx(a < 0 ? S.dash_b : S.dash_f, 0.8, panP(p), 2, 0, 50);
        if ((p === 0 || p === 1) && dashFx[fcode[p]] >= 0) sfx(dashFx[fcode[p]], 0.5, panP(p), 2, 0, 60);
        return;
      case EV.TRAIT: {
        const fc = p === 0 || p === 1 ? fcode[p] : 0;
        if (fc === FC_MERIDIAN && a === 3) { sfx(S.tide_ebb, 0.9, panP(p), 3, 0, 20); return; } // Ebb: her next shot flies fast
        if (fc === FC_GRAVEL) {
          if (a === 1) { // a plate of slate settles on him (b = plates now)
            playBuf(abuf[S.slate_gain], 0.85, panP(p), PLATE_RATE[b < 0 ? 0 : b > 4 ? 4 : b], 3, BUS_SFX, 0);
            if (chance(700)) effort(p, E.armor, 0.8, 0.04);
          } else if (a === 2) sfx(S.slate_crack, 0.9, panP(p), 4, 0.01, 40); // armour soaked a hit: a plate breaks off
          else if (a === 3) { // a throw spends every plate (c = how many)
            sfx(S.slate_quake, c >= 3 ? 1 : 0.55 + 0.15 * c, panP(p), 5, 0.05, 20);
            if (c >= 2) announcer.sayLine(p, 'trait_spend');
            if (music) music.bump(0.05 * c);
          }
          if (a >= 1 && a <= 3) return;
        }
        if (traitEffect(p, fc, a, b, c)) return;
        sfx(S.trait, 0.75, panP(p), 3, 0, 20);
        return;
      }
      case EV.INTERACT:
        sfx(S.interact, 0.9, panP(p), 3);
        return;
      case EV.PROJECTILE_SPAWN:
        if (a >= 0 && a < 64) { projMove[a] = b >= 0 && b < MAX_MOVES ? b : -1; projSlot[a] = p === 0 || p === 1 ? p + 2 * pointIx[p] : -1; }
        sfx(S.proj_spawn, 0.85, panX(d), 3, 0, 40);
        return;
      case EV.PROJECTILE_HIT:
        if (b === 1 && a >= 0 && a < 64 && projMove[a] >= 0 && projSlot[a] >= 0) { const h = cueH[projSlot[a]][projMove[a]]; if (h >= 0) hitCue(p, h, 2, panX(d)); }
        if (b === 1) return; // a HIT event with the projectile flag plays the impact
        if (b === 2) sfx(BLOCK[2 * NV_BLK], 0.8, panX(d), 3);
        else sfx(S.proj_hit, b === 5 ? 0.6 : 0.8, panX(d), 3);
        return;
      case EV.STAGE_TRANSITION:
        curArea = a >= 0 && a < 4 ? a : 0;
        if (stageKey !== 'tidal_lock') { // Tidal Lock's landing splashes are in its break cue
          sfx(S.ground_bounce, 1, 0, 6, 0, 0);
          sfx(IMPACT[4 * NV_IMP], 0.8, 0, 6, 0, 0);
        }
        if (music) { music.setPart(1); music.bump(0.2); }
        return;
      case EV.ANNOUNCE:
        announce(p, a, b);
        return;
      default:
        if (type < 0 || p < 0 || p > 1) return;
        if (type === T_TAG_IN || type === T_TAG_OUT || type === T_ASSIST_IN || type === T_ASSIST_OUT || type === T_PARTNER_KO) tagEvent(type, p, a, b, c, d);
    }
  }
  // ---- tag team ----------------------------------------------------------------------
  function tagEvent(type, p, a, b = 0, c = 0, d = 0) {
    if (type === T_TAG_OUT) {
      if (c === 1) { sfx(S.assist_out, 0.7, panP(p), 3); return; } // carried off after a KO: no slap
      sfx(S.tag_out, 1, panP(p), 5);
      effort(p, E.medium, 0.75, 0);
    } else if (type === T_TAG_IN) {
      // the partner comes in: its voice and sounds take over this side
      const j = a === 0 || a === 1 ? a : pointIx[p] ^ 1;
      if (isTag) setPoint(p, j);
      if (b >= 0 && b < MAX_MOVES) lastMove[p] = b; // its entry attack
      sfx(S.tag_in, d === 1 ? 0.85 : 1, panP(p), 6, 0, 20);
      effort(p, E.heavy, 0.85, 0.22);
      if (d !== 1) duck(0.25, 0.35);
      if (music) music.bump(d === 1 ? 0.15 : 0.08);
    } else if (type === T_ASSIST_IN) {
      sfx(S.assist_in, 0.9, panP(p), 5);
      const sl = p + 2 * (a === 0 || a === 1 ? a : pointIx[p] ^ 1);
      if (b >= 0 && b < MAX_MOVES && hasCues[sl] === 1 && cueS[sl][b] >= 0) sfx(cueS[sl][b], 0.7, panP(p), 3, 0.12, 30);
    } else if (type === T_ASSIST_OUT) {
      sfx(b === 1 ? S.tag_out : S.assist_out, 0.6, panP(p), 2);
    } else if (type === T_PARTNER_KO) {
      // one of a side's two fighters is out: the round goes on
      sfx(S.partner_ko, b === 1 ? 1 : 0.8, panP(p), 7, 0, 0);
      if (b === 1) { effort(p, E.ko, 1, 0.05); announcer.sayLine(p, 'ko', 1.6); } // the point fell (its own voice)
      announcer.say('partner_ko', p);
      duck(0.55, 1.4);
      if (music) music.bump(0.12);
    }
  }
  function ui(name, gain = 1) {
    const c = UI_CUE[name];
    const i = c !== undefined ? IDX[c[0]] : IDX[name];
    if (i === undefined) return false;
    sfx(i, (c !== undefined ? c[1] : 1) * gain, 0, 3, 0, c !== undefined ? c[2] : 0);
    return true;
  }
  function announce(p, code, val) {
    switch (code) {
      case EV.ANN_ROUND: announcer.sayRound(val); sfx(S.announce_riser, 0.7, 0, 5, 0, 0); return;
      case EV.ANN_FINAL_ROUND: announcer.say('final_round'); sfx(S.announce_riser, 0.8, 0, 5, 0, 0); return;
      case EV.ANN_FIGHT: announcer.say('fight'); sfx(S.fight_gong, 1, 0, 6, 0, 0); return;
      case EV.ANN_KO: announcer.say('ko'); return;
      case EV.ANN_DOUBLE_KO: announcer.say('double_ko'); return;
      case EV.ANN_TIME: announcer.say('time'); return;
      case EV.ANN_PERFECT: announcer.say('perfect_round'); return;
      case EV.ANN_DRAW: announcer.say('draw'); return;
      case EV.ANN_WINS: { // best of 3: a round win, or (the deciding round, or no round end seen) the match
        const w = val === 1 ? 1 : 0, match = RS[0] === 0 || wins[w] >= winsNeeded;
        announcer.say(isTag ? (match ? 'win_team' : 'round_win_team') : (match ? 'win' : 'round_win'), w);
        return;
      }
      case EV.ANN_COUNTER: announcer.say('counter'); return;
      case EV.ANN_PUNISH: announcer.say('punish'); return;
      case EV.ANN_FIRST_ATTACK: announcer.say('first_attack'); return;
      case EV.ANN_REVERSAL: announcer.say('reversal'); return;
      case EV.ANN_BREAK: announcer.say('break'); return;
      case EV.ANN_VOW: announcer.say('vow'); return;
      default:
    }
  }

  function events(ring) {
    if (!graph || ring === null || ring === undefined) return;
    const n = ring.count | 0, d = ring.data;
    for (let i = 0; i < n; i++) {
      const o = i * 8;
      handle(d[o], d[o + 2], d[o + 3], d[o + 4], d[o + 5], d[o + 6], d[o + 7]);
    }
    stats.events += n;
  }

  // ---- per-frame view (optional) ---------------------------------------------------
  function update(view) {
    if (view === null || view === undefined || view.p === undefined) return;
    const a = view.p[0], b = view.p[1];
    if (view.tag === true && !isTag && !tagAdopted) adoptTeams(view);
    if (isTag && view.team !== undefined && view.team !== null) {
      for (let s2 = 0; s2 < 2; s2++) {
        const t = view.team[s2];
        if (t && typeof t.point === 'number' && (t.point === 0 || t.point === 1) && t.point !== pointIx[s2]) setPoint(s2, t.point);
      }
    }
    px[0] = a.x; px[1] = b.x; F[0] = (a.x + b.x) * 0.5;
    pcm[0] = a.x * 100; pcm[1] = b.x * 100; pcm[2] = F[0] * 100;
    if (!havePx) { lastX[0] = a.x; lastX[1] = b.x; havePx = true; }
    U[1]++;
    if (music !== null && (U[1] & 7) === 0) {
      if (autoIntensity) {
        const q = intensityQ(view); // thousandths (an integer: no boxing)
        if (q - IQ[0] > 4 || IQ[0] - q > 4) { IQ[0] = q; music.setIntensity(q * 0.001); }
      }
      // the stage's second area plays part b; the last ten seconds bring in the clock
      if (view.stage !== undefined && view.stage !== null) { curArea = view.stage.area > 0 && view.stage.area < 4 ? view.stage.area : 0; music.setPart(curArea > 0 ? 1 : 0); }
      music.setClock(view.phase === 'fight' && view.timer > 0 && view.timer <= 10);
    }
    if (view.phase !== lastPhase) {
      const ph = view.phase;
      inRound[0] = ph === 'fight' || ph === 'super' || ph === 'vow' || ph === 'transition' ? 1 : 0;
      if (inRound[0] === 0 && deferred) kickBuild(); // the round is over: carry on building
    }
    lastPhase = view.phase;
    announcer.tick();
    if (!graph) return;
    for (let i = 0; i < 2; i++) {
      const q = view.p[i];
      if (fcode[i] === FC_CABER && q.trait !== undefined) { // the Muir temper: a line per step, then roars only
        const t = q.trait[1] | 0;
        if (t !== temper[i]) {
          if (t > temper[i] && view.phase === 'fight') {
            if (t === 1) announcer.sayLine(i, 'temper1'); else if (t === 2) announcer.sayLine(i, 'temper2');
            else if (t >= 3) { roar[i] = 1; effort(i, E.unbind, 1.1, 0); }
          }
          temper[i] = t; roar[i] = t >= 3 ? 1 : 0;
          announcer.setQuiet(i, roar[i] === 1);
        }
      }
      if (fcode[i] === FC_BREAKER && q.trait !== undefined) { // the line (trait var 2: 1 while live)
        const live = (q.trait[2] | 0) === 1 && (view.phase === 'fight' || view.phase === 'super' || view.phase === 'vow') ? 1 : 0;
        if (live !== lineOn[i]) setLine(i, live);
        if (lineOn[i] && linePan[i] !== null && linePan[i].pan !== undefined) linePan[i].pan.value = panX(pcm[i]) * 0.01;
      }
      if (fcode[i] === FC_MERIDIAN && q.trait !== undefined) {
        // Undertow: while her tide drains, the pull loop plays (tide is trait var 0)
        const tide = q.trait[0] | 0;
        const on = tide < tidePrev[i] ? 1 : 0;
        tidePrev[i] = tide;
        if (on !== pullOn[i]) setPull(i, on);
        if (pullOn[i] && pullPan[i] !== null && pullPan[i].pan !== undefined) pullPan[i].pan.value = panX(pcm[i]) * 0.01;
      }
      const dx = Math.abs(q.x - lastX[i]);
      lastX[i] = q.x;
      const walking = !q.airborne && q.hitstun === 0 && q.blockstun === 0 && q.knockdown === 0 && q.move === '' && dx > 0.004 && dx < 0.2;
      if (walking) {
        stepAcc[i] += dx;
        if (stepAcc[i] >= 0.58) {
          stepAcc[i] = 0;
          stepVar[i] = (stepVar[i] + 1 + rndn(2)) % NV_STEP;
          sfx(STEP[areaFam[curArea] * NV_STEP + stepVar[i]], 0.55, panX(pcm[i]), 0, 0, 50);
        }
      } else stepAcc[i] = 0.3; // first step comes quickly after starting to walk
    }
  }

  // A move's hit sound; Carillon's hand bell rings the next note of her run on every hit.
  function hitCue(p, h, s, pan) {
    if (h === S.hand_bell && (p === 0 || p === 1)) { playBuf(abuf[h], 0.8, pan, BELL_RATE[bellNote[p]], 3, BUS_SFX, 0); bellNote[p] = (bellNote[p] + 1) % BELL_RATE.length; }
    else sfx(h, 0.55 + 0.08 * s, pan, 3, 0, 50);
  }
  const superMove = [0, 1, 2, 3].map(() => new Uint8Array(MAX_MOVES)); // 1 where a slot's move is its super
  // SUPER_SEQ resolved, by fighter code (typed arrays: nothing is made while a super plays)
  const SEQ_MAX = 12, NFC = 32;
  const seqN = new Uint8Array(NFC), seqSnd = new Int16Array(NFC * SEQ_MAX), seqRate = new Int16Array(NFC * SEQ_MAX);
  const seqMs = new Int16Array(NFC * SEQ_MAX), seqPan = new Int16Array(NFC * SEQ_MAX), seqGain = new Int16Array(NFC * SEQ_MAX);
  for (const id of Object.keys(SUPER_SEQ)) {
    const fc = FIGHTER_CODE[id], list = SUPER_SEQ[id].filter(e => IDX[e[0]] !== undefined).slice(0, SEQ_MAX);
    list.forEach(([n, rt, ms, pn, g], k) => { const o = fc * SEQ_MAX + k; seqSnd[o] = IDX[n]; seqRate[o] = rt; seqMs[o] = ms; seqPan[o] = pn; seqGain[o] = Math.round(g * 100); });
    seqN[fc] = list.length;
  }
  const dashFx = new Int16Array(NFC).fill(-1);
  for (const id of Object.keys(DASH_FX)) if (IDX[DASH_FX[id]] !== undefined) dashFx[FIGHTER_CODE[id]] = IDX[DASH_FX[id]];
  function hasSuper(sl, m) { return superMove[sl][m] === 1; }
  // A move's own start sound (MOVE_CUES), with the extras some carry. Returns true if one played.
  function moveCue(p, m) {
    if ((p !== 0 && p !== 1) || m < 0 || m >= MAX_MOVES) return false;
    const sl = p + 2 * pointIx[p];
    if (hasCues[sl] === 0) return false;
    const c = cueS[sl][m];
    const fc = fcode[p];
    let seq = false;
    if (hasSuper(sl, m) && seqN[fc] > 0) { // a super that rings a run (Full peal, Grandsire, Nine moons)
      const o = fc * SEQ_MAX, pn = panP(p);
      for (let k = 0; k < seqN[fc]; k++) playBuf(abuf[seqSnd[o + k]], seqGain[o + k] * 0.01, pn + seqPan[o + k], seqRate[o + k], 2, BUS_SFX, seqMs[o + k] * 0.001);
      seq = true;
    }
    if (fc === FC_REDLINE && hasSuper(sl, m)) muffle(true); // Pit lane: time stops
    if (c < 0) return seq;
    sfx(c, 0.85, panP(p), 3, 0, 30);
    if (c === S.gas_hiss && chance(700)) effort(p, E.taunt, 0.8, 0.25); // Paper Tiger's giggle gas: a giggle
    return true;
  }
  // Slots 3 to 8 (docs/RECAST.md): the trait button plays the type's signature sound; a TRAIT
  // event (the effect landing: a trap, a stance, a field) plays its second sound.
  function traitPress(p) {
    if (p !== 0 && p !== 1) return;
    const pan = panP(p);
    switch (fcode[p]) {
      case FC_CURFEW: sfx(S.anchor_thunk, 0.85, pan, 3, 0, 30); return;
      case FC_STACCATO: sfx(S.sticks_twirl, 0.85, pan, 3, 0, 30); return;
      case FC_KILN: stance[p] ^= 1; sfx(stance[p] ? S.void_pull : S.radiant_rise, 0.85, pan, 3, 0, 20); return;
      case FC_BREAKER: sfx(S.magnet_hum, 0.85, pan, 3, 0, 20); return;
      case FC_UNDERSTORY: sfx(S.vine_creak, 0.85, pan, 3, 0, 40); return;
      case FC_PAPER: sfx(S.gag_pop, 0.85, pan, 3, 0, 30); if (chance(600)) effort(p, E.taunt, 0.85, 0.12); return; // and a laugh
      default:
    }
  }
  const TRAIT_IX = []; // by fighter code: code -> [sound index, gain, where]
  for (const id of Object.keys(TRAIT_FX)) {
    const t = [];
    for (const k of Object.keys(TRAIT_FX[id])) { const [n, g, w] = TRAIT_FX[id][k]; if (IDX[n] !== undefined) t[+k] = [IDX[n], g, w]; }
    TRAIT_IX[FIGHTER_CODE[id]] = t;
  }
  function traitEffect(p, fc, a, b = 0, c = 0) {
    const tab = TRAIT_IX[fc];
    if (tab === undefined) return false;
    const pan = panP(p);
    switch (fc) { // codes whose sound depends on b or c
      case FC_CURFEW: if (a === 3) { if (c === 1) sfx(S.gadget_snap, 0.8, pan, 3, 0, 40); return true; } break; // a cordon broken
      case FC_KILN: if (a === 1) { stance[p] = b === 1 ? 1 : 0; sfx(b === 1 ? S.void_pull : S.radiant_rise, c === 1 ? 1 : 0.85, pan, 3, 0, 20); return true; } break;
      case FC_BREAKER: if (a === 3) { sfx(S.live_zap, b === 1 ? 0.4 : 0.25, pan, 2, 0, 50); setLine(p, b === 1 ? 1 : 0); return true; }
        if (a === 2) { if (c === 1) sfx(S.metal_clang, 0.8, pan, 3, 0, 50); else sfx(S.magnet_hum, 0.35, pan, 2, 0, 30); return true; } break;
      case FC_STACCATO: if (a === 1) { sfx(S.tempo_tick, 0.26, pan, 1, 0, 0); return true; } break; // the beat: soft, lowest priority
      case FC_NINEFOLD: if (a === 4) { // the echo plays a copy: the move's own sound, a little flat and late, and a ghost
        sfx(S.echo_ghost, 0.5, pan, 2, 0, 20);
        const sl = p + 2 * pointIx[p];
        if (b >= 0 && b < MAX_MOVES && cueS[sl][b] >= 0) playBuf(abuf[cueS[sl][b]], 0.6, pan, 940, 2, BUS_SFX, 0.06);
        return true;
      } break;
      case FC_SABLE: if (a === 1) { if (c === 1) sfx(S.bracer_clang, 0.9, pan, 3, 0, 50); else if (c === 0) sfx(S.war_horn, 0.25, pan, 2, 0, 0); return true; } break; // a deflect, or valor rising
      case FC_MIRROR: if (a === 2) { // Encore: the copied move's own sound (b = its index in the opponent's moves), silvered
        sfx(S.scale_shimmer, 0.9, pan, 3, 0, 30);
        const os = (p ^ 1) + 2 * (c === 1 ? 1 : 0); // c: the enemy member it was copied from
        if (b >= 0 && b < MAX_MOVES && hasCues[os] === 1 && cueS[os][b] >= 0) playBuf(abuf[cueS[os][b]], 0.8, pan, 1030, 3, BUS_SFX, 0.02);
        return true;
      } break;
      case FC_TIN: if (a >= 1 && a <= 3) { // the arms change: clank, turn, lock, then the new arm (bell, lamp, stone)
        sfx(S.clockwork, 0.75, pan, 3, 0, 20);
        sfx(a === 1 ? S.clapper_bong : a === 2 ? S.lamp_whoosh : S.stone_thud, a === 1 ? 0.45 : 0.6, pan, 3, 0.7, 30);
        return true;
      } break;
      case FC_TANGENT: if (a === 5) { sfx(S.pane_break, 1, pan, 6, 0, 0); sfx(S.door_slam, 1, pan, 6, 0.1, 0); duck(0.35, 0.9); return true; } break; // every door at once, shut
      case FC_CABER: if (a === 2) { sfx(S.floor_crack, 0.9, pan, 4, 0, 30); effort(p, E.unbind, 1, 0); return true; } break; // Boil over: a roar
      case FC_REGENT: if (a >= 1 && a <= 8) { // a decree: everything stops for a beat, then his voice
        // (decrees laid at round start sit under the announcer: softer, no duck, no line)
        if (lastPhase !== 'fight') { sfx(S.decree_hush, 0.45, pan, 3, 0, 0); return true; }
        sfx(S.decree_hush, 0.9, pan, 5, 0, 0); duck(0.6, 0.7); announcer.sayLine(p, 'trait', 0.45); return true;
      } break;
      case FC_LEDGER: if (a === 4) { sfx(S.door_ring, b === 2 ? 0.6 : 1, pan, 4, 0, 30); return true; }
        if (a === 7) { sfx(S.vault_clunk, 1, pan, 6, 0, 0); sfx(S.door_ring, 1, pan, 6, 0.08, 0); duck(0.35, 0.9); return true; } break; // Paid in full: the last hit
      default:
    }
    const e = tab[a];
    if (e !== undefined) sfx(e[0], e[1], e[2] === 1 && c !== 0 ? panX(c) : e[2] === 2 && b !== 0 ? panX(b) : pan, 3, 0, 30);
    return true; // a re-cast fighter's TRAIT never falls back to the generic sound
  }
  function setPull(i, on) {
    pullOn[i] = on;
    if (on) sfx(S.tide_draw, 0.8, panP(i), 3, 0, 20); // the tide gathers as she starts to pull
    if (on && pullSrc[i] === null) {
      const b = abuf[S.tide_loop];
      if (b === null || b === undefined) return;
      pullGain[i] = ctx.createGain(); pullGain[i].gain.value = 0;
      pullPan[i] = ctx.createStereoPanner ? ctx.createStereoPanner() : ctx.createGain();
      pullGain[i].connect(pullPan[i]); pullPan[i].connect(sfxBus);
      const src = ctx.createBufferSource();
      src.buffer = b; src.loop = true; src.connect(pullGain[i]); src.start();
      pullSrc[i] = src;
    }
    if (pullGain[i] === null) return;
    const g = pullGain[i].gain, t = ctx.currentTime;
    g.cancelScheduledValues(t);
    g.setTargetAtTime(on ? 0.55 : 0, t, on ? 0.06 : 0.18);
  }
  // Breaker Nine's floor line: a buzz loop while it is live (TRAIT 3, and trait var 2 in the view)
  function setLine(i, on) {
    if (on === lineOn[i]) return;
    lineOn[i] = on;
    if (on && lineSrc[i] === null) {
      const b = abuf[S.line_buzz];
      if (b === null || b === undefined) return;
      lineGain[i] = ctx.createGain(); lineGain[i].gain.value = 0;
      linePan[i] = ctx.createStereoPanner ? ctx.createStereoPanner() : ctx.createGain();
      lineGain[i].connect(linePan[i]); linePan[i].connect(sfxBus);
      const src = ctx.createBufferSource();
      src.buffer = b; src.loop = true; src.connect(lineGain[i]); src.start();
      lineSrc[i] = src;
    }
    if (lineGain[i] === null) return;
    const g = lineGain[i].gain, t = ctx.currentTime;
    g.cancelScheduledValues(t);
    g.setTargetAtTime(on ? 0.3 : 0, t, on ? 0.04 : 0.12);
  }
  function stopLine(i) {
    if (lineSrc[i] !== null) { try { lineSrc[i].stop(); } catch (e) { /* ignore */ } lineSrc[i].disconnect(); lineGain[i].disconnect(); linePan[i].disconnect(); }
    lineSrc[i] = null; lineGain[i] = null; linePan[i] = null; lineOn[i] = 0;
  }
  function stopPull(i) {
    if (pullSrc[i] !== null) { try { pullSrc[i].stop(); } catch (e) { /* ignore */ } pullSrc[i].disconnect(); pullGain[i].disconnect(); pullPan[i].disconnect(); }
    pullSrc[i] = null; pullGain[i] = null; pullPan[i] = null; pullOn[i] = 0; tidePrev[i] = 0;
  }

  // ---- fighters -----------------------------------------------------------------------
  // Effort voices are rendered in small slices (a fighter's efforts may arrive a moment after
  // the call) and cached per fighter, so a rematch costs nothing.
  const voiceCache = new Map(); // key -> { id, seed, raw: [], next, done, bufs }
  const voiceJobs = [];
  let voiceBusy = false, tableReady = !!opts.voicesTable || !!opts.noFetch || typeof fetch !== 'function';
  let names = null;
  const seeds = [1, 1];
  function voiceKey(id, seed) { return id + '#' + seed; }
  function assignVoices() {
    for (let p = 0; p < 2; p++) {
      const ent = fighters[p] ? voiceCache.get(voiceKey(fighters[p], seeds[p])) : null;
      if (ent && ent.done) {
        if (graph && ent.bufs === null) { ent.bufs = ent.raw.map(d => toBuffer1(d)); ent.raw = null; }
        effortBuf[p] = graph ? ent.bufs : null;
      } else effortBuf[p] = null;
    }
  }
  function voiceSlice(all) { // all: finish every job now (else one slice; a timer passes no argument)
    const whole = all === true || !!opts.sync;
    voiceBusy = false;
    if (!tableReady) { voiceBusy = true; setTimeout(voiceSlice, 50); return; }
    const t0 = nowSec();
    while (voiceJobs.length) {
      const ent = voiceJobs[0];
      if (!ent.started) { ent.started = true; ent.params = voiceParams(ent.id, voiceTable); ent.hseed = (hashStr(ent.id) ^ ent.seed) >>> 0; }
      while (ent.next < ent.total) {
        const k = Math.floor(ent.next / EFFORT_VARIANTS), v = ent.next % EFFORT_VARIANTS;
        ent.raw[ent.next] = renderEffort(EFFORTS[k], ent.params, v, ent.hseed);
        ent.next++;
        if (!whole && (nowSec() - t0) * 1000 > slice) break;
      }
      if (ent.next >= ent.total) { ent.done = true; voiceJobs.shift(); assignVoices(); }
      if (!whole && (nowSec() - t0) * 1000 > slice) break;
    }
    if (voiceJobs.length) { voiceBusy = true; setTimeout(voiceSlice, 0); }
  }
  // setFighters([a, b], names?) for 1v1; setFighters([[a1, a2], [b1, b2]], names?) for tag
  // (names [[..], [..]]). The first of each pair starts on point.
  function setFighters(ids, nm) {
    isTag = !!(ids && Array.isArray(ids[0]) && Array.isArray(ids[1]));
    tagAdopted = false;
    const seen = [];
    for (let j = 0; j < 2; j++) for (let p = 0; p < 2; p++) {
      const ent0 = isTag ? ids[p][j] : j === 0 && ids ? ids[p] : null;
      const obj = ent0 !== null && typeof ent0 === 'object' ? ent0 : null; // a fighter's json: id, name, moves
      const id = obj !== null ? String(obj.id || '') : ent0 ? String(ent0) : '';
      team[p][j] = id;
      if (obj !== null && Array.isArray(obj.moves)) fighterJson.set(id, obj);
      resolveCues(p + 2 * j, id);
      // The same fighter twice in a match: each copy gets a slightly different voice.
      let sd = 1;
      for (const x of seen) if (x === id) sd += 6;
      seen.push(id);
      teamSeed[p][j] = sd;
      const nmx = (isTag ? (nm && nm[p] && nm[p][j]) : (nm && j === 0 ? nm[p] : '')) || (obj !== null ? obj.name : '');
      teamNames[p][j] = nmx || prettyName(id);
      if (!id) continue;
      const key = voiceKey(id, sd);
      if (!voiceCache.has(key)) {
        const ent = { id, seed: sd, raw: [], next: 0, total: EFFORTS.length * EFFORT_VARIANTS, done: false, bufs: null, started: false, params: null, hseed: 0 };
        voiceCache.set(key, ent);
        voiceJobs.push(ent);
      }
    }
    wins[0] = 0; wins[1] = 0; RS[0] = 0;
    for (let p = 0; p < 2; p++) { pointIx[p] = 1; setPoint(p, 0); }
    const need = [...MATCH_SFX];
    if (isTag) need.push(...TAG_SFX);
    for (let p = 0; p < 2; p++) for (let j = 0; j < 2; j++) if (FIGHTER_SFX[team[p][j]]) need.push(...FIGHTER_SFX[team[p][j]]);
    wantSfx(need);
    // Keep the cache small: forget finished fighters not in this match beyond eight.
    if (voiceCache.size > 8) for (const [k, ent] of voiceCache) { if (voiceCache.size <= 8) break; if (ent.done && !team[0].includes(ent.id) && !team[1].includes(ent.id)) voiceCache.delete(k); }
    if (voiceJobs.length) {
      if (opts.sync || !hasTimers) { const ts = tableReady; tableReady = true; voiceSlice(); tableReady = ts; }
      else if (!voiceBusy) { voiceBusy = true; setTimeout(voiceSlice, 0); }
    }
    assignVoices();
    names = isTag ? [teamNames[0].filter(Boolean).join(' and '), teamNames[1].filter(Boolean).join(' and ')] : [teamNames[0][0], teamNames[1][0]];
    announcer.setNames(names);
    applyLines();
  }
  function resolveCues(slot, id) {
    cueS[slot].fill(-1); cueH[slot].fill(-1); cueE[slot].fill(-1); hasCues[slot] = 0;
    const table = MOVE_CUES[id];
    if (!id || table === undefined) return;
    const fj = fighterJson.get(id);
    if (fj === undefined) { fetchFighter(id); return; }
    const moves = fj.moves;
    superMove[slot].fill(0);
    for (let k = 0; k < moves.length && k < MAX_MOVES; k++) {
      const mid = String(moves[k].id || '');
      if (/^236236/.test(mid)) superMove[slot][k] = 1;
      for (const [re, st, hit, end] of table) {
        if (!re.test(mid)) continue;
        if (st && cueS[slot][k] < 0 && IDX[st] !== undefined) cueS[slot][k] = IDX[st];
        if (hit && cueH[slot][k] < 0 && IDX[hit] !== undefined) cueH[slot][k] = IDX[hit];
        if (end && cueE[slot][k] < 0 && IDX[end] !== undefined) cueE[slot][k] = IDX[end];
      }
    }
    hasCues[slot] = 1;
  }
  function fetchFighter(id) {
    if (typeof fetch !== 'function' || opts.noFetch || fighterFetch.has(id)) return;
    fighterFetch.add(id);
    const base = opts.fighterBase || new URL('../../data/fighters/', import.meta.url).href;
    fetch(base + id + '.json').then(r => r.ok ? r.json() : null).then(d => {
      if (!d || !Array.isArray(d.moves)) return;
      fighterJson.set(id, d);
      for (let p = 0; p < 2; p++) for (let j = 0; j < 2; j++) if (team[p][j] === id) resolveCues(p + 2 * j, id);
    }).catch(() => {});
  }
  // A tag match whose fighters were given as a 1v1 pair: learn the partners from the view.
  let tagAdopted = false;
  function adoptTeams(view) {
    tagAdopted = true;
    const ids = [['', ''], ['', '']], nm = [['', ''], ['', '']];
    for (let s2 = 0; s2 < 2; s2++) {
      const t = view.team && view.team[s2], q = view.p[s2];
      if (!t || !t.partner || !t.partner.id) return;
      const pm = t.point === 1 ? 1 : 0;
      ids[s2][pm] = (q && q.id) || fighters[s2]; nm[s2][pm] = (q && q.name) || teamNames[s2][0];
      ids[s2][pm ^ 1] = t.partner.id; nm[s2][pm ^ 1] = t.partner.name || prettyName(t.partner.id);
    }
    setFighters(ids.map((x, s2) => x.map(id => fighterJson.get(id) || id)), nm);
    for (let s2 = 0; s2 < 2; s2++) setPoint(s2, view.team[s2].point === 1 ? 1 : 0);
    tagAdopted = true;
  }
  // Put a side's fighter j (0 or 1) on point: its voice, trait sounds and lines take over.
  function setPoint(p, j) {
    if (pointIx[p] === j) return;
    const id = team[p][j];
    if (graph && fighters[p] !== id) { stopPull(p); stopLine(p); }
    pointIx[p] = j;
    fighters[p] = id;
    seeds[p] = teamSeed[p][j];
    fcode[p] = FIGHTER_CODE[id] || 0;
    stance[p] = 0; temper[p] = 0; roar[p] = 0; bellNote[p] = 0; announcer.setQuiet(p, false);
    tidePrev[p] = 0x7fffffff;
    effortUntil[p] = 0;
    lastMove[p] = -1;
    assignVoices();
    announcer.setPoint(p, p + 2 * j);
  }
  function applyLines() {
    const F2 = linesData && linesData.fighters;
    for (let j = 0; j < 2; j++) for (let p = 0; p < 2; p++) {
      const id = team[p][j];
      announcer.setFighterLines(p + 2 * j, F2 && id ? F2[id] : null, teamNames[p][j]);
    }
  }
  function prettyName(id) {
    if (!id) return '';
    return String(id).split('_').map(w => w === 'and' ? '&' : w ? w[0].toUpperCase() + w.slice(1) : w).join(' ');
  }

  // ---- data loading (announcer words, voice table) ----------------------------------
  function loadData() {
    if (typeof fetch !== 'function' || opts.noFetch) return;
    const base = opts.dataBase || new URL('../../data/audio/', import.meta.url).href;
    fetch(base + 'announcer.json').then(r => r.ok ? r.json() : null).then(d => { if (d && d.lines) { announcer.setData(d); if (names) announcer.setNames(names); } }).catch(() => {});
    if (!linesData) fetch(base + 'lines.json').then(r => r.ok ? r.json() : null).then(d => { if (d && d.fighters) { linesData = d; if (names) applyLines(); } }).catch(() => {});
    fetch(base + 'voices.json').then(r => r.ok ? r.json() : null).then(d => {
      if (d && d.voices && !voiceTable) voiceTable = d.voices;
    }).catch(() => {}).then(() => { tableReady = true; });
  }
  if (opts.voicesTable) voiceTable = opts.voicesTable;

  // ---- start ----------------------------------------------------------------------
  if (opts.context) { ctx = opts.context; initGraph(); }
  startBuilding();
  loadData();

  const api = {
    resume() {
      if (!ctx) {
        const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
        if (!AC) return Promise.resolve(false);
        try { ctx = new AC({ latencyHint: 'interactive' }); } catch (e) { ctx = new AC(); }
        initGraph();
        // Safari unlock: play one silent sample inside the gesture.
        try { const s = ctx.createBufferSource(); s.buffer = ctx.createBuffer(1, 1, 22050); s.connect(ctx.destination); s.start(0); } catch (e) { /* ignore */ }
      }
      if (ctx.state === 'suspended' && ctx.resume) return ctx.resume().then(() => true, () => false);
      return Promise.resolve(true);
    },
    events,
    update,
    music(stageId) {
      if (stageId === null || stageId === undefined || stageId === '') {
        wantSong = ''; pendingSong = '';
        inRound[0] = 0; if (deferred) kickBuild(); // back to the menus
        if (music) music.stop();
        if (graph) stopAmbience(); ambWant = '';
        return;
      }
      if (stageKey !== stageId && stageFile !== stageId) stageFromTrack(String(stageId)); // else setStage() already set the surfaces
      curArea = 0;
      if (!ambWant || ambWant !== (STAGE_AMBIENCE[stageId] || ambWant)) wantAmbience(STAGE_AMBIENCE[stageId] || '');
      const id = STAGE_SONG[stageId] || (SONGS[stageId] ? stageId : 'greybox');
      wantSong = id;
      if (opts.sync || !hasTimers) { pendingSong = id; buildSongNow(id); if (graph) startSong(id); return; }
      buildRoundOne(id);
      const d = songData[id];
      if (graph) { attachSong(id); startSong(id); } else pendingSong = id;
      if (!d.done || ambBuild !== null || wantLate.length) kickBuild();
    },
    // Build a stage's song and ambience ahead (stage select, VS screen), so its music starts
    // at once when music(stageId) is called. Plays nothing.
    prepare(stageId) {
      if (!stageId) return;
      const id = STAGE_SONG[stageId] || (SONGS[stageId] ? stageId : '');
      const am = STAGE_AMBIENCE[stageId] || '';
      if (opts.sync || !hasTimers) {
        if (id) buildSongNow(id);
        if (am && ambBufs[am] === undefined) { const g = ambienceBuilder(am); let bed = null; if (g !== null) while (bed === null) bed = g.step(); ambBufs[am] = bed; }
        return;
      }
      if (id && !(songData[id] && songData[id].done)) prepSong = id;
      if (am && ambBufs[am] === undefined) prepAmb = am;
      if (inRound[0] === 0) kickBuild();
    },
    intensity(v) { autoIntensity = false; if (music) music.setIntensity(v); },
    intensityFromView,
    setVolume(bus, v) {
      if (!(bus in vol)) return;
      vol[bus] = v < 0 ? 0 : v > 1 ? 1 : +v || 0;
      if (graph) applyVolumes();
    },
    getVolume(bus) { return vol[bus]; },
    say(lineId, player = -1) { return announcer.say(lineId, player); },
    setFighters,
    setStage, // optional: the stage file (data/stages/<id>.json) for surfaces per area and its ambience bed
    ambience(id) { wantAmbience(id); },
    onSubtitle(fn) { subtitle = typeof fn === 'function' ? fn : null; },
    play(name, gain = 1) { const i = IDX[name]; if (i !== undefined) sfx(i, gain, 0, 3, 0, 0); }, // any sound by name
    ui, // menu cues by name: move hover tick ok back deny lock ready start random tab toggle vs slam stage pause resume
    uiCues: () => Object.keys(UI_CUE),
    setRules(r) { if (r && r.winsNeeded > 0) winsNeeded = r.winsNeeded | 0; else if (r && r.round && r.round.winsNeeded > 0) winsNeeded = r.round.winsNeeded | 0; },
    get team() { return { tag: isTag, point: [pointIx[0], pointIx[1]], fighters: [fighters[0], fighters[1]], wins: [wins[0], wins[1]] }; },
    _tagEvent: tagEvent, _T: { TAG_OUT: T_TAG_OUT, TAG_IN: T_TAG_IN, ASSIST_IN: T_ASSIST_IN, ASSIST_OUT: T_ASSIST_OUT, PARTNER_KO: T_PARTNER_KO },
    get ready() { return graph && built >= ORDER.length; },
    get context() { return ctx; },
    get stats() { return stats; },
    get announcer() { return announcer; },
    get musicState() { return music ? { playing: music.playing, title: music.current, level: music.level, stemsOn: music.stemsOn, stems: music.stemCount, part: music.part } : { playing: false, title: '', level: 0, stemsOn: 0, stems: 0, part: 0 }; },
    // test hooks
    _sfxIndex: IDX,
    get _muffled() { return muffled; },
    get _build() {
      const d = wantSong ? songData[wantSong] : null;
      return { built, total: ORDER.length, building, deferred, inRound: inRound[0], late: wantLate.length, voices: voiceJobs.length,
        song: d ? { id: wantSong, pos: d.pos, stems: d.order.length, first: d.first, firstReady: d.firstReady, done: d.done } : null };
    },
    _playIndex(i, gain = 1, pan = 0, delay = 0) { return playBuf(abuf[i], gain, Math.round(pan * 100), 1000, 7, BUS_SFX, delay); },
    _playEffort(p, kind, delay = 0) { const set = effortBuf[p]; if (set) playBuf(set[EFFORT_INDEX[kind] * EFFORT_VARIANTS], 1, 0, 1000, 7, BUS_VOICE, delay); },
    _buffers: abuf,
    _refill: refill,
    _musicTick() { if (music) music.tick(); },
    sayLine(p, situation) { return announcer.sayLine(p, situation); }, // e.g. 'taunt' from the UI or a mode
    dispose() { stopPull(0); stopPull(1); stopLine(0); stopLine(1); if (music) music.dispose(); if (ctx && ctx.close && !opts.context) ctx.close(); },
  };
  return api;
}

export { EFFORTS, SFX_NAMES };
