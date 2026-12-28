// League of Justice: our own adaptive music, written for this game.
// A song is a set of layers. Each layer comes in when the match intensity passes `on`
// and fades out when it falls back. Patterns are written one 16th note per token:
//   note name (e4, f#3, bb2) starts a note, '-' holds it, '.' is a rest, a trailing '!' accents.
// Drum rows use 'x' (hit), 'o' (soft hit), '.' (rest), one 16-step bar per '|'-separated part
// (a single bar repeats). `hot` replaces a layer's pattern above the song's hot intensity,
// and in part b (the second area after a stage break).

import { STAGE_SONGS } from './songs_stages.js';

export const SONGS = {
  // "Proving Ground": the grey-box stage. Driving, minor, made to be heard a hundred times.
  greybox: {
    title: 'Proving Ground',
    bpm: 128,
    bars: 8,
    hot: 0.78,
    chords: [
      [52, 59, 64, 67], // Em
      [48, 55, 64, 67], // C
      [45, 57, 60, 64], // Am
      [47, 54, 63, 66], // B
      [52, 59, 64, 67], // Em
      [48, 55, 64, 67], // C
      [50, 57, 62, 66], // D
      [47, 54, 63, 66], // B
    ],
    layers: [
      { id: 'pad', stem: 'bed', kind: 'pad', on: 0.0, gain: 0.42, cutoff: 1300 },
      { id: 'bass', stem: 'bass', kind: 'mono', inst: 'bass', on: 0.14, gain: 0.5,
        notes: 'e2 . e2 . e3 . e2 . e2 . e2 . g2 . a2 . | c2 . c2 . c3 . c2 . c2 . c2 . e2 . g2 . | a1 . a1 . a2 . a1 . a1 . a1 . c2 . e2 . | b1 . b1 . b2 . b1 . b1 . b1 . a2 . f#2 . |' +
               'e2 . e2 . e3 . e2 . e2 . e2 . g2 . a2 . | c2 . c2 . c3 . c2 . c2 . c2 . e2 . g2 . | d2 . d2 . d3 . d2 . d2 . d2 . f#2 . a2 . | b1 . b1 . b2 . b1 . b1 . b1 . d#2 . f#2 .',
        hot: 'e2 e2 . e2 e3 . e2 e2 . e2 e3 . g2 . a2 b2 | c2 c2 . c2 c3 . c2 c2 . c2 c3 . e2 . g2 a2 | a1 a1 . a1 a2 . a1 a1 . a1 a2 . c2 . e2 g2 | b1 b1 . b1 b2 . b1 b1 . b1 b2 . a2 . f#2 d#2 |' +
             'e2 e2 . e2 e3 . e2 e2 . e2 e3 . g2 . a2 b2 | c2 c2 . c2 c3 . c2 c2 . c2 c3 . e2 . g2 a2 | d2 d2 . d2 d3 . d2 d2 . d2 d3 . f#2 . a2 c3 | b1 b1 . b1 b2 . b1 b1 . b2 b2 . a2 . f#2 d#2' },
      { id: 'kit', stem: 'drums', kind: 'drum', on: 0.3, gain: 0.62,
        rows: { 36: 'x.......x.x.....', 38: '....x.......x...' },
        hot: { 36: 'x..x..x.x.x..x..', 38: '....x..o....x..o', 39: '............x...' } },
      { id: 'hats', stem: 'motion', bright: true, pan: 0.15, kind: 'drum', on: 0.45, gain: 0.3,
        rows: { 42: 'x.o.x.o.x.o.x.o.' },
        hot: { 42: 'xoxoxoxoxoxoxoxo', 46: '..x...x...x...x.' } },
      { id: 'arp', stem: 'motion', bright: true, kind: 'arp', on: 0.45, gain: 0.2, inst: 'pluck', order: [0, 1, 2, 1, 3, 1, 2, 1], every: 2, octave: 12 },
      { id: 'lead', stem: 'lead', bright: true, pan: -0.1, kind: 'mono', inst: 'lead', on: 0.64, gain: 0.28,
        // Opens with the oath motif (root, up a fifth, a half step higher, down to the fourth).
        notes: 'e4 - - - - - b4 - c5 - a4 - - - - - | g4 - - - - - - - e4 - g4 - c5 - b4 - | a4 - - - c5 - e5 - - - d5 - c5 - b4 - | b4 - - - - - - - f#4 - a4 - d#5 - - - |' +
               'e4 - - - - - b4 - c5 - a4 - - - b4 - | c5 - - - b4 - g4 - - - e4 - g4 - c5 - | d5 - - - f#5 - e5 - d5 - a4 - - - f#4 - | b4 - - - - - - - - - - - . . . .' },
      { id: 'clock', kind: 'mono', inst: 'bell', on: 0, clock: true, gain: 0.2,
        notes: 'b4 . . . b4 . . . b4 . . . b4 . . .' },
      { id: 'stabs', stem: 'power', kind: 'stab', on: 0.86, gain: 0.28, rhythm: 'x.....x.....x...' },
      { id: 'drive', stem: 'power', kind: 'drum', on: 0.86, gain: 0.42,
        rows: { 41: 'x.......x.......|x.......x.......|x.......x.......|x.......x...x.x.|x.......x.......|x.......x.......|x.......x.......|x...x...x.x.xxxx',
                49: 'x...............|................|................|................|x...............|................|................|................' } },
    ],
  },

  // "Slack Water": Tidal Lock at night, Meridian's stage. Patient and enormous, like the tide:
  // a slow pulse felt in two, bowed bass and low brass, a ship's-horn pad that swells and
  // recedes, a halyard ping on the off-beat. Part b (the chamber below) doubles the pulse,
  // opens a long reverb, adds tuned drips and wet chain, and the low brass takes the melody.
  tidal_lock: {
    title: 'Slack Water',
    bpm: 84,
    bars: 8,
    hot: 0.78,
    room: 0.16,
    roomB: 0.34,
    chords: [
      [50, 57, 60, 64, 65], // Dm9
      [46, 53, 57, 62],     // Bbmaj7
      [43, 50, 57, 58, 62], // Gm9
      [45, 52, 57, 62, 64], // Asus
      [50, 57, 60, 64, 65], // Dm9
      [46, 53, 57, 62],     // Bbmaj7
      [41, 48, 57, 60, 64], // Fmaj7
      [45, 52, 55, 61, 64], // A7
    ],
    layers: [
      { id: 'shiphorn', stem: 'bed', kind: 'pad', on: 0.0, gain: 0.4, cutoff: 800, attack: 1.2 },
      { id: 'sonar', stem: 'bed', kind: 'mono', inst: 'ping', on: 0.0, gain: 0.13,
        notes: 'd5 . . . . . . . . . . . a5 . . . | . . . . . . f5 . . . . . . . . . | . . . . d5 . . . . . . . . . c5 . | . . . . . . . . e5 . . . . . . . |' +
               'd5 . . . . . . . . . . . a5 . . . | . . . . . . f5 . . . . . . . . . | . . . . c5 . . . . . a4 . . . . . | . . . . . . . . e5 . . . c#5 . . .' },
      { id: 'halyard', stem: 'bed', kind: 'drum', on: 0.0, gain: 0.22,
        rows: { 81: '....o.......o...' } },
      { id: 'bass', stem: 'pulse', kind: 'mono', inst: 'bowed', on: 0.15, gain: 0.55,
        notes: 'd2 - - - - - - - a1 - - - - - - - | bb1 - - - - - - - f1 - - - - - - - | g1 - - - - - - - d2 - - - - - - - | a1 - - - - - - - e2 - - - - - - - |' +
               'd2 - - - - - - - a1 - - - - - - - | bb1 - - - - - - - f1 - - - - - - - | f1 - - - - - - - c2 - - - - - - - | a1 - - - - - - - c#2 - - - e2 - - -',
        hot: 'd2 - - d2 - - a1 - d2 - - d2 - - f2 - | bb1 - - bb1 - - f1 - bb1 - - bb1 - - d2 - | g1 - - g1 - - d2 - g1 - - g1 - - bb1 - | a1 - - a1 - - e2 - a1 - - a1 - - g1 - |' +
             'd2 - - d2 - - a1 - d2 - - d2 - - f2 - | bb1 - - bb1 - - f1 - bb1 - - bb1 - - d2 - | f1 - - f1 - - c2 - f1 - - f1 - - a1 - | a1 - - a1 - - e2 - a1 - - c#2 - - e2 -' },
      { id: 'hull', stem: 'hull', kind: 'drum', on: 0.28, gain: 0.62, when: 'a',
        rows: { 34: 'x.......x.......' },
        hot: { 34: 'x.....x.x..x....', 37: '....o.......o...' } },
      { id: 'hull_double', stem: 'chamber', kind: 'drum', on: 0.0, gain: 0.6, when: 'b',
        rows: { 34: 'x...x...x...x...', 82: '......x.......x.' } },
      { id: 'rigging', stem: 'motion', pan: 0.2, kind: 'drum', on: 0.5, gain: 0.22,
        rows: { 70: '..o...o...o...o.' },
        hot: { 70: 'oxoxoxoxoxoxoxox' } },
      { id: 'drips', stem: 'chamber', kind: 'mono', inst: 'drip', on: 0.0, gain: 0.2, when: 'b',
        notes: 'd6 . . . . . a5 . . . f6 . . . . . | . . c6 . . . . . . . . . a5 . . . | g5 . . . . . . . d6 . . . . . . . | . . . . e6 . . . . . . . a5 . . . |' +
               'f6 . . . . . d6 . . . . . a5 . . . | . . . . c6 . . . . . f5 . . . . . | . . g5 . . . . . . . c6 . . . . . | e6 . . . . . . . c#6 . . . . . . .' },
      { id: 'strings', stem: 'motion', kind: 'mono', inst: 'bowed', on: 0.5, gain: 0.24,
        notes: 'd4 - - - - - - - - - - - - - - - | f4 - - - - - - - - - - - - - - - | g4 - - - - - - - - - - - - - - - | a4 - - - - - - - - - - - - - - - |' +
               'c5 - - - - - - - - - - - - - - - | d5 - - - - - - - - - - - - - - - | e5 - - - - - - - - - - - - - - - | c#5 - - - - - - - e5 - - - - - - -' },
      { id: 'horn', stem: 'horn', pan: -0.1, kind: 'mono', inst: 'horn', on: 0.66, gain: 0.32, when: 'a',
        // The oath motif on the horn: D, A, B flat, G.
        notes: 'd4 - - - - - a4 - bb4 - g4 - - - - - | f4 - - - - - - - - - - - d4 - f4 - | g4 - - - - - d5 - c5 - bb4 - - - a4 - | a4 - - - - - - - - - - - . . . . |' +
               'd4 - - - - - a4 - bb4 - g4 - - - - - | d5 - - - - - - - c5 - - - bb4 - a4 - | c5 - - - - - a4 - g4 - - - f4 - e4 - | e4 - - - - - - - - - - - - - . .' },
      { id: 'low_brass', stem: 'chamber', kind: 'mono', inst: 'horn', on: 0.0, gain: 0.36, when: 'b', transpose: -12,
        notes: 'd4 - - - - - a4 - bb4 - g4 - - - - - | f4 - - - - - - - - - - - d4 - f4 - | g4 - - - - - d5 - c5 - bb4 - - - a4 - | a4 - - - - - - - - - - - . . . . |' +
               'd4 - - - - - a4 - bb4 - g4 - - - - - | d5 - - - - - - - c5 - - - bb4 - a4 - | c5 - - - - - a4 - g4 - - - f4 - e4 - | e4 - - - - - - - - - - - - - . .' },
      { id: 'swell', stem: 'power', kind: 'stab', on: 0.86, gain: 0.24, rhythm: 'x.......x.......' },
      { id: 'deep', stem: 'power', kind: 'drum', on: 0.86, gain: 0.5,
        rows: { 33: 'x...............|................|x...............|................|x...............|................|x...............|........x.......',
                41: '................|................|................|............x.x.|................|................|................|x.x.x.x.x.xxxxxx' } },
      { id: 'tide_clock', kind: 'mono', inst: 'bell', on: 0, clock: true, gain: 0.22,
        notes: 'a4 . . . . . . . a4 . . . . . . .' },
    ],
  },
};

Object.assign(SONGS, STAGE_SONGS); // the slate quarry, the forest of glass, the neon freight yard, the opera house

// Track ids (stage "music" field) to songs. Anything unknown plays the grey-box theme.
export const STAGE_SONG = {
  slate_quarry: 'slate_quarry', forest_of_glass: 'forest_of_glass', neon_freight_yard: 'neon_freight_yard',
  greybox: 'greybox', grey_box: 'greybox', training: 'greybox', menu: 'greybox',
  tidal_lock: 'tidal_lock', tidallock: 'tidal_lock', 'tidal-lock': 'tidal_lock',
};

// The oath motif: the four-note figure every stage theme carries in its own instrument.
// Root, up a fifth, a half step higher, down to the fourth; long-short-short-long (in 16ths).
// The Regent's court plays it inverted until its second area.
export const OATH_MOTIF = { intervals: [0, 7, 8, 5], inverted: [0, -7, -8, -5], rhythm: [6, 2, 2, 6] };
