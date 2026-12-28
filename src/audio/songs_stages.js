// League of Justice: stage themes, part two (the slate quarry, the forest of glass, the
// neon freight yard, the opera house, the glacier station). Same format as src/audio/songs.js, plus a grid per song:
//   spb = steps per bar, stepsPerBeat (6/8 felt in two: spb 12, 6 a beat; 5/4: spb 20),
//   partB = { bpm, spb, stepsPerBeat, bars, chords } for a second area at its own tempo.
// Every theme carries the oath motif (root, up a fifth, a half step higher, down to the
// fourth; long, short, short, long) in its own instrument.

// ---- small pattern helpers (run once when the module loads) ----------------------------
const PC = ['c', 'c#', 'd', 'eb', 'e', 'f', 'f#', 'g', 'ab', 'a', 'bb', 'b'];
const nn = (m) => PC[m % 12] + (Math.floor(m / 12) - 1);
// One bar per item, each made by fn(item) as an array of tokens; checks every bar's length.
function bars(items, spb, fn) {
  return items.map((it, i) => {
    const t = fn(it, i);
    if (t.length !== spb) throw new Error(`bar ${i}: ${t.length} steps, want ${spb}`);
    return t.join(' ');
  }).join(' | ');
}
const hold = (note, n) => [note, ...Array(n - 1).fill('-')];
const rest = (n) => Array(n).fill('.');

// ---------------------------------------------------------------------------------------
// "Weight of the Terrace": the slate quarry in a storm, Gravel Saint's home. A slow stomping
// 6/8 felt as a heavy two. Bowed fiddle drone, a low hummed choir, a hammer on an anvil on
// each downbeat, thunder tuned to C. Growing: a second drum layer, the fiddle in double stops,
// the choir opens to "ah", low horns with the oath motif (C, G, A flat, F).
// Part b, inside the rock: dry close drums, the stomp doubles, the drone an octave down, a
// short hard room, and Gravel Saint's line on low horn: slow and immovable.
const QC = [
  [48, 55, 60, 63], // Cm
  [44, 51, 60, 63], // Ab
  [41, 53, 56, 60], // Fm
  [43, 50, 59, 62], // G
  [48, 55, 60, 63], // Cm
  [39, 51, 55, 58], // Eb
  [44, 53, 56, 60], // Fm/Ab
  [43, 50, 55, 59], // G
];
const Q_DRONE = [60, 60, 60, 59, 60, 58, 60, 59];           // c4 c4 c4 b3 c4 bb3 c4 b3
const Q_DOUBLE = [63, 63, 65, 62, 67, 67, 65, 62];          // the upper note of the double stop
const Q_BASS = [[36, 31], [32, 39], [29, 36], [31, 38], [36, 31], [39, 34], [32, 36], [31, 35]];

const slate_quarry = {
  title: 'Weight of the Terrace',
  bpm: 72, spb: 12, stepsPerBeat: 6,
  bars: 8,
  hot: 0.78,
  room: 0.24, roomB: 0.05,
  chords: QC,
  layers: [
    { id: 'hum', stem: 'bed', kind: 'pad', inst: 'choir', vowel: 'm', on: 0.0, gain: 0.34, attack: 0.5 },
    { id: 'thunder', stem: 'bed', kind: 'drum', on: 0.0, gain: 0.34,
      rows: { 30: 'x...........|............|............|............|............|......x.....|............|............' } },
    { id: 'drone', stem: 'drone', kind: 'mono', inst: 'fiddle', on: 0.1, gain: 0.3, when: 'a',
      notes: bars(Q_DRONE, 12, (m) => hold(nn(m), 12)) },
    { id: 'stomp', stem: 'stomp', kind: 'drum', on: 0.2, gain: 0.62, when: 'a',
      rows: { 31: 'x.....x.....', 56: 'x...........' },
      hot: { 31: 'x.....x..x..', 56: 'x.....x.....' } },
    { id: 'bass', stem: 'bass', kind: 'mono', inst: 'bowed', on: 0.3, gain: 0.46,
      notes: bars(Q_BASS, 12, ([a, b]) => [...hold(nn(a), 6), ...hold(nn(b), 6)]) },
    { id: 'drums2', stem: 'drums2', kind: 'drum', on: 0.45, gain: 0.42, when: 'a',
      rows: { 35: '......x.....', 41: '...o.....o.o' } },
    { id: 'double', stem: 'double', kind: 'mono', inst: 'fiddle', on: 0.5, gain: 0.22, pan: 0.2,
      notes: bars(Q_DOUBLE, 12, (m) => [...hold(nn(m), 6), ...hold(nn(m), 6)]) },
    { id: 'ah', stem: 'ah', kind: 'pad', inst: 'choir', vowel: 'a', on: 0.62, gain: 0.45, attack: 0.4 },
    { id: 'horn', stem: 'horn', kind: 'mono', inst: 'low_horn', on: 0.7, gain: 0.34, pan: -0.1, when: 'a',
      // The oath motif on low horns: C, G, A flat, F (long, short, short, long; the F is tied over).
      notes: 'c3 - - - - - g3 - ab3 - f3 - | - - - - - - eb3 - - d3 - - | c3 - - - - - - - - . . . | d3 - - - - - b2 - - - - - |' +
             'c3 - - - - - g3 - ab3 - f3 - | - - - - - - g3 - - bb3 - - | ab3 - - - - - c4 - - - - - | b3 - - - - - - - - - . .' },
    { id: 'stabs', stem: 'power', kind: 'stab', on: 0.86, gain: 0.22, rhythm: 'x.....x.....' },
    { id: 'quake', stem: 'power', kind: 'drum', on: 0.86, gain: 0.46,
      rows: { 33: 'x...........|............|............|......x.....|x...........|............|............|x.....x..x..',
              49: 'x...........|............|............|............|............|............|............|............' } },
    { id: 'clock', kind: 'mono', inst: 'bell', on: 0, clock: true, gain: 0.2,
      notes: 'c5 . . . . . g4 . . . . .' },
    // part b: inside the rock
    { id: 'rock', stem: 'rock', kind: 'drum', on: 0.0, gain: 0.5, when: 'b',
      rows: { 32: 'x..x..x..x..', 57: '......x.....', 37: '..o.....o...' } },
    { id: 'drone_low', stem: 'drone_low', kind: 'mono', inst: 'fiddle', on: 0.0, gain: 0.22, when: 'b', transpose: -12,
      notes: bars(Q_DRONE, 12, (m) => hold(nn(m), 12)) },
    { id: 'saint', stem: 'saint', kind: 'mono', inst: 'low_horn', on: 0.4, gain: 0.34, when: 'b',
      // The motif stretched out: C, G, A flat, F, each three times as long.
      notes: 'c3 - - - - - - - - - - - | - - - - - - g3 - - - - - | ab3 - - - - - f3 - - - - - | - - - - - - - - - - . . |' +
             'c3 - - - - - - - - - - - | - - - - - - eb3 - - - - - | f3 - - - - - ab3 - - - - - | g3 - - - - - - - - - . .' },
  ],
};

// ---------------------------------------------------------------------------------------
// "The Ringing Grove": the forest of glass at twilight, home of Kiln and Understory. A slow
// 5/4, airy and strange: bowed wine glasses as the chord, plucked glass tines, the oath motif
// on the glass harmonica (F sharp, C sharp, D, B). Growing: glass percussion, a low cello.
// Part b, the roots sing: a hummed chord under everything and a heartbeat, faster (96).
const GC = [
  [42, 54, 61, 64, 68], // F#m add9
  [38, 54, 57, 61, 68], // D maj7 #11
  [47, 50, 57, 61, 66], // Bm9
  [40, 52, 57, 59, 66], // E sus
];
const forest_of_glass = {
  title: 'The Ringing Grove',
  bpm: 76, spb: 20, stepsPerBeat: 4,
  bars: 4,
  hot: 0.8,
  room: 0.32, roomB: 0.22,
  chords: GC,
  partB: { bpm: 96, spb: 16, stepsPerBeat: 4, bars: 4, chords: GC },
  layers: [
    { id: 'leaves', stem: 'bed', kind: 'pad', inst: 'glass', on: 0.0, gain: 0.34, when: 'a' },
    { id: 'tines', stem: 'tines', bright: true, pan: 0.2, kind: 'arp', inst: 'tine', on: 0.18, gain: 0.2, when: 'a',
      order: [0, 2, 4, 1, 3, 2, 4, 1, 3, 4], every: 2, octave: 12 },
    { id: 'cello', stem: 'cello', kind: 'mono', inst: 'cello', on: 0.32, gain: 0.4, when: 'a',
      notes: bars([[42, 49], [38, 45], [35, 42], [40, 47]], 20, ([a, b]) => [...hold(nn(a), 10), ...hold(nn(b), 10)]) },
    { id: 'beads', stem: 'beads', bright: true, pan: -0.2, kind: 'drum', on: 0.42, gain: 0.45, when: 'a',
      rows: { 71: 'x.o.o.x.o.x.o.o.x.o.' } },
    { id: 'harmonica', stem: 'harmonica', kind: 'mono', inst: 'glass', on: 0.56, gain: 0.3, when: 'a',
      // The oath motif on the glass harmonica: F sharp, C sharp, D, B (6, 2, 2, 10 sixteenths).
      notes: 'f#4 - - - - - c#5 - d5 - b4 - - - - - - - - - | a4 - - - - - - - g#4 - - - - - f#4 - - - - - |' +
             'f#4 - - - - - c#5 - d5 - e5 - - - - - d5 - c#5 - | b4 - - - - - - - - - - - - - - - . . . .' },
    { id: 'shatter', stem: 'power', kind: 'drum', on: 0.86, gain: 0.4, when: 'a',
      rows: { 33: 'x...................|....................|x...................|..........x.....x.x.', 49: 'x...................|....................|....................|....................' } },
    { id: 'ring', stem: 'power', kind: 'mono', inst: 'tine', on: 0.86, gain: 0.18, when: 'a', transpose: 12,
      notes: 'f#5 . . . c#6 . . . d6 . . . b5 . . . c#6 . . .' },
    { id: 'clock', kind: 'mono', inst: 'tine', on: 0, clock: true, gain: 0.24, when: 'a',
      notes: 'f#6 . . . c#6 . . . f#6 . . . c#6 . . . f#6 . . .' },
    // part b: the roots sing (96 bpm, 4/4)
    { id: 'roots', stem: 'roots', kind: 'pad', inst: 'choir', vowel: 'u', on: 0.0, gain: 0.34, when: 'b', attack: 0.8 },
    { id: 'heart', stem: 'roots', kind: 'drum', on: 0.0, gain: 0.55, when: 'b',
      rows: { 29: 'x...x...x...x...' } },
    { id: 'tines_b', stem: 'tines_b', bright: true, pan: 0.2, kind: 'arp', inst: 'tine', on: 0.25, gain: 0.2, when: 'b',
      order: [0, 1, 2, 3, 4, 3, 2, 1], every: 2, octave: 12 },
    { id: 'harmonica_b', stem: 'harmonica_b', kind: 'mono', inst: 'glass', on: 0.45, gain: 0.3, when: 'b',
      notes: 'f#4 - - - - - c#5 - d5 - b4 - - - - - | a4 - - - - - g#4 - - - f#4 - - - - - | f#4 - - - - - c#5 - d5 - e5 - - - d5 - | c#5 - - - - - - - b4 - - - - - - -' },
    { id: 'pulse_b', stem: 'pulse_b', kind: 'mono', inst: 'cello', on: 0.6, gain: 0.36, when: 'b',
      notes: bars([42, 38, 47, 40], 16, (m) => [nn(m), '-', '-', '.', nn(m), '-', '-', '.', nn(m), '-', '-', '.', nn(m + 7), '-', '-', '.']) },
    { id: 'clock_b', kind: 'mono', inst: 'tine', on: 0, clock: true, gain: 0.24, when: 'b',
      notes: 'f#6 . . . c#6 . . . f#6 . . . c#6 . . .' },
  ],
};

// ---------------------------------------------------------------------------------------
// "Live Rail": the neon freight yard in the rain, Breaker Nine's home. Dark electronic and
// industrial at 120: a pulsing bass, percussion built from rail clanks, an electrical hum
// tuned to F, the oath motif on a filtered synth lead (F, C, D flat, B flat). Growing:
// distortion opens up, a second bass line, the hats double.
// Part b, on the moving train (132): the wheels' clack-clack on the beat, a train horn at the
// end of each phrase.
const FC = [
  [41, 53, 56, 60], // Fm
  [41, 53, 56, 60], // Fm
  [37, 53, 56, 60], // Db maj7
  [39, 51, 55, 58], // Eb
  [41, 53, 56, 60], // Fm
  [41, 53, 56, 60], // Fm
  [34, 53, 58, 61], // Bbm
  [36, 52, 55, 58], // C7
];
const F_ROOT = [29, 29, 25, 27, 29, 29, 34, 36]; // f1 f1 db1 eb1 f1 f1 bb1 c2
const pulseBar = (r) => [nn(r), '.', nn(r), '.', nn(r + 12), '.', nn(r), '.', nn(r), '.', nn(r), '.', nn(r + 3), '.', nn(r + 7), '.'];
const pulseHot = (r) => [nn(r), nn(r), '.', nn(r), nn(r + 12), '.', nn(r), nn(r), '.', nn(r), nn(r + 12), '.', nn(r + 3), '.', nn(r + 7), nn(r + 10)];
const neon_freight_yard = {
  title: 'Live Rail',
  bpm: 120,
  bars: 8,
  hot: 0.76,
  room: 0.12, roomB: 0.16,
  chords: FC,
  partB: { bpm: 132, bars: 8, chords: FC },
  layers: [
    { id: 'hum', stem: 'bed', kind: 'mono', inst: 'hum', on: 0.0, gain: 0.2, when: 'a',
      notes: hold('f2', 32).join(' ') },
    { id: 'dark', stem: 'bed', kind: 'pad', on: 0.0, gain: 0.24, cutoff: 700, when: 'a' },
    { id: 'bass', stem: 'bass', kind: 'mono', inst: 'synbass', on: 0.15, gain: 0.46, when: 'a',
      notes: bars(F_ROOT, 16, pulseBar), hot: bars(F_ROOT, 16, pulseHot) },
    { id: 'kit', stem: 'kit', kind: 'drum', on: 0.3, gain: 0.46, when: 'a',
      rows: { 28: 'x...x...x...x...', 58: '....x.......x...', 57: '..x.......x..x..' },
      hot: { 28: 'x...x...x...x.x.', 58: '....x..o....x..o' } },
    { id: 'hats', stem: 'hats', bright: true, pan: 0.15, kind: 'drum', on: 0.45, gain: 0.4, when: 'a',
      rows: { 42: 'x.o.x.o.x.o.x.o.' },
      hot: { 42: 'xoxoxoxoxoxoxoxo', 46: '..x...x...x...x.' } },
    { id: 'bass2', stem: 'bass2', kind: 'mono', inst: 'synbass', on: 0.55, gain: 0.28, pan: -0.15, when: 'a',
      notes: bars(F_ROOT, 16, (r) => ['.', '.', nn(r + 24), '.', '.', nn(r + 24), '.', '.', '.', '.', nn(r + 24), '.', nn(r + 27), '.', nn(r + 31), '.']) },
    { id: 'lead', stem: 'lead', bright: true, kind: 'mono', inst: 'filt_lead', on: 0.64, gain: 0.26, pan: -0.1, when: 'a',
      // The oath motif on the filtered lead: F, C, D flat, B flat.
      notes: 'f4 - - - - - c5 - db5 - bb4 - - - - - | ab4 - - - g4 - f4 - - - - - c4 - - - | f4 - - - - - ab4 - c5 - - - db5 - c5 - | bb4 - - - - - - - g4 - - - eb4 - - - |' +
             'f4 - - - - - c5 - db5 - bb4 - - - - - | c5 - - - eb5 - db5 - c5 - - - ab4 - - - | bb4 - - - - - db5 - f5 - - - db5 - bb4 - | c5 - - - - - - - e4 - - - g4 - bb4 -' },
    { id: 'grit', stem: 'grit', kind: 'mono', inst: 'synbass_hot', on: 0.72, gain: 0.26, when: 'a',
      notes: bars(F_ROOT, 16, pulseHot) },
    { id: 'stabs', stem: 'power', kind: 'stab', on: 0.86, gain: 0.24, rhythm: 'x.....x.....x...', when: 'a' },
    { id: 'sparks', stem: 'power', kind: 'drum', on: 0.86, gain: 0.34, when: 'a',
      rows: { 72: '..x...x...x...x.', 49: 'x...............|................|................|................|x...............|................|................|................' } },
    { id: 'clock', kind: 'mono', inst: 'bell', on: 0, clock: true, gain: 0.18, when: 'a',
      notes: 'c6 . . . c6 . . . c6 . . . c6 . . .' },
    // part b: on the train (132 bpm)
    { id: 'wheels', stem: 'yard_b', kind: 'drum', on: 0.0, gain: 0.42, when: 'b',
      rows: { 59: 'x...x...x...x...', 28: 'x.......x.......' } },
    { id: 'hum_b', stem: 'yard_b', kind: 'mono', inst: 'hum', on: 0.0, gain: 0.18, when: 'b',
      notes: hold('f2', 32).join(' ') },
    { id: 'bass_b', stem: 'yard_b', kind: 'mono', inst: 'synbass', on: 0.0, gain: 0.34, when: 'b',
      notes: bars(F_ROOT, 16, pulseHot) },
    { id: 'kit_b', stem: 'kit_b', kind: 'drum', on: 0.35, gain: 0.5, when: 'b',
      rows: { 58: '....x.......x..o', 57: '..x...x...x..x..', 42: 'xoxoxoxoxoxoxoxo' } },
    { id: 'horn_b', stem: 'horn_b', kind: 'mono', inst: 'train_horn', on: 0.25, gain: 0.3, when: 'b',
      // the train horn at the end of each four-bar phrase
      notes: bars([0, 0, 0, 1, 0, 0, 0, 2], 16, (k) => k === 0 ? rest(16) : k === 1 ? [...rest(8), ...hold('f3', 8)] : [...rest(4), ...hold('f3', 5), '.', ...hold('f3', 6)]) },
    { id: 'lead_b', stem: 'lead_b', bright: true, kind: 'mono', inst: 'filt_lead', on: 0.5, gain: 0.26, when: 'b',
      notes: 'f4 - - - - - c5 - db5 - bb4 - - - - - | ab4 - - - - - - - f4 - - - - - - - | f4 - - - - - c5 - db5 - f5 - - - eb5 - | db5 - - - c5 - - - bb4 - - - c5 - - - |' +
             'f4 - - - - - c5 - db5 - bb4 - - - - - | c5 - - - - - - - ab4 - - - - - - - | bb4 - - - db5 - - - f5 - - - db5 - - - | c5 - - - - - - - - - - - . . . .' },
    { id: 'clock_b', kind: 'mono', inst: 'bell', on: 0, clock: true, gain: 0.18, when: 'b',
      notes: 'c6 . . . c6 . . . c6 . . . c6 . . .' },
  ],
};

// ---------------------------------------------------------------------------------------
// "The Last Act": opening night at the Grand Vesperine, the house on fire. A grand D minor
// overture coming apart: strings, timpani, pizzicato, and a wordless soprano whose first
// phrase is the oath motif (D, A, B flat, G; long, short, short, long). Growing: horns, a
// snare roll, brass stabs. Last ten seconds: the soprano holds her top note.
// Part b, under the stage: the machinery's rhythm, a low cello ostinato in 7/8 (2 + 2 + 3),
// winches, chains and clanks, and the overture heard muffled through the boards.
const OC = [
  [38, 57, 62, 65], // Dm
  [34, 58, 62, 65], // Bb
  [31, 58, 62, 67], // Gm
  [33, 57, 61, 64], // A
  [38, 57, 62, 65], // Dm
  [41, 57, 60, 65], // F
  [34, 55, 62, 67], // Gm/Bb
  [33, 55, 61, 64], // A7
];
const OB = [OC[0], OC[0], OC[1], OC[3], OC[0], OC[0], OC[2], OC[3]];
const O_ROOT = [38, 34, 31, 33, 38, 41, 34, 33];
const OB_ROOT = [26, 26, 22, 21, 26, 26, 31, 21]; // d1 d1 bb0 a0 d1 d1 g1 a0: the ostinato, low
// 7/8 as 2 + 2 + 3 in eighths (two steps each)
const ostBar = (r) => [nn(r), '.', nn(r + 12), '.', nn(r), '.', nn(r + 3), '.', nn(r), '.', nn(r + 7), '.', nn(r + 5), '.'];
const opera_house = {
  title: 'The Last Act',
  bpm: 96,
  bars: 8,
  hot: 0.78,
  room: 0.3, roomB: 0.08,
  chords: OC,
  partB: { bpm: 112, spb: 14, stepsPerBeat: 4, bars: 8, chords: OB },
  layers: [
    { id: 'strings', stem: 'bed', kind: 'pad', on: 0.0, gain: 0.55, cutoff: 1800, attack: 0.3, when: 'a' },
    { id: 'cello', stem: 'bass', kind: 'mono', inst: 'cello', on: 0.12, gain: 0.4, when: 'a',
      notes: bars(O_ROOT, 16, (r) => hold(nn(r), 16)) },
    { id: 'timp', stem: 'timp', kind: 'drum', on: 0.25, gain: 0.36, when: 'a',
      rows: { 47: 'x.......x.......', 43: '................|................|................|x.......x.......' },
      hot: { 47: 'x.......x...x.x.', 43: '..............x.|................|................|x.......x...x.x.' } },
    { id: 'pizz', stem: 'pizz', kind: 'arp', inst: 'pluck', on: 0.35, gain: 0.4, pan: 0.15, every: 2, order: [1, 2, 3, 2, 1, 2, 3, 5], when: 'a' },
    { id: 'soprano', stem: 'soprano', kind: 'mono', inst: 'soprano', on: 0.45, gain: 0.3, pan: -0.05, when: 'a',
      // The oath motif in her first phrase: D, A, B flat, G (long, short, short, long).
      notes: 'd5 - - - - - a5 - bb5 - g5 - - - - - | - - - - - - f5 - - e5 - - d5 - - - | g5 - - - - - - - bb5 - - - a5 - g5 - | a5 - - - - - - - - - - - . . . . |' +
             'd5 - - - - - a5 - bb5 - g5 - - - - - | - - - - a5 - - - c6 - - - a5 - - - | bb5 - - - - - d6 - - - c6 - bb5 - a5 - | a5 - - - - - - - - - - - - - . .' },
    { id: 'horns', stem: 'horns', kind: 'mono', inst: 'horn', on: 0.62, gain: 0.26, pan: 0.1, when: 'a',
      notes: 'f3 - - - - - - - e3 - - - d3 - - - | d3 - - - - - - - f3 - - - - - - - | d3 - - - - - - - g3 - - - bb3 - - - | a3 - - - - - - - c#3 - - - e3 - - - |' +
             'f3 - - - - - - - e3 - - - d3 - - - | c3 - - - - - - - f3 - - - a3 - - - | bb3 - - - - - - - g3 - - - - - - - | e3 - - - - - - - c#3 - - - - - - -' },
    { id: 'perc', stem: 'perc', kind: 'drum', on: 0.55, gain: 0.34, when: 'a',
      rows: { 49: 'x...............|................|................|................|x...............|................|................|................' },
      hot: { 38: '............xxxx', 49: 'x...............|................|................|........x.......|x...............|................|................|........x.......' } },
    { id: 'stabs', stem: 'power', kind: 'stab', on: 0.86, gain: 0.24, rhythm: 'x.......x..x....', when: 'a' },
    { id: 'boom', stem: 'power', kind: 'drum', on: 0.86, gain: 0.4, when: 'a',
      rows: { 33: 'x...............|................|................|........x.......' } },
    { id: 'clock', kind: 'mono', inst: 'soprano_top', on: 0, clock: true, gain: 0.26, when: 'a',
      notes: 'd6 - - - - - - - - - - - - - - -' },
    // part b: under the stage (7/8)
    { id: 'ost', stem: 'machine', kind: 'mono', inst: 'cello_low', on: 0.0, gain: 0.46, when: 'b',
      notes: bars(OB_ROOT, 14, ostBar) },
    { id: 'winches', stem: 'machine', kind: 'drum', on: 0.0, gain: 0.36, when: 'b',
      rows: { 57: 'x...x...x.....', 83: '..........x...', 82: '......x.......|..............|......x.....x.|..............' } },
    { id: 'muffled', stem: 'muffled', kind: 'pad', on: 0.0, gain: 0.32, cutoff: 420, attack: 0.5, when: 'b' },
    { id: 'timp_b', stem: 'timp_b', kind: 'drum', on: 0.3, gain: 0.3, when: 'b',
      rows: { 47: 'x...x...x.....', 43: '..............|..............|..............|x...x...x.x.x.' } },
    { id: 'above', stem: 'above', kind: 'mono', inst: 'horn', on: 0.45, gain: 0.2, when: 'b',
      // the overture's motif, far off through the boards
      notes: 'd4 - - - - - - - a4 - - - - - | bb4 - - - g4 - - - - - - - - - | . . . . . . . . . . . . . . | . . . . . . . . . . . . . . |' +
             'd4 - - - - - - - a4 - - - - - | bb4 - - - g4 - - - - - - - - - | bb4 - - - - - - - a4 - - - - - | a4 - - - - - - - - - . . . .' },
    { id: 'clank_b', stem: 'clank_b', kind: 'drum', on: 0.6, gain: 0.26, when: 'b',
      rows: { 41: 'x.x...x.x...x.', 58: '....x.......x.' } },
    { id: 'clock_b', kind: 'mono', inst: 'soprano_top', on: 0, clock: true, gain: 0.22, when: 'b',
      notes: 'd6 - - - - - - - - - - - - -' },
  ],
};

// ---------------------------------------------------------------------------------------
// "Open Door": the glacier station in polar night, home of the Curfew and Svalla. E minor,
// slow (70): a bowed saw, a low hummed drone, the glacier itself as percussion (creaks, ice
// cracking), a sparse piano. The oath motif on the piano: E, B, C, A.
// Grows: a frame drum, a second drone a fifth up, the piano doubled an octave up.
// Part b, the blue crevasse inside the ice (92): crystalline bells, a sub-bass, glass, a long
// echo, the saw far off with the motif.
const IC = [
  [40, 52, 55, 59], // Em
  [36, 52, 55, 60], // C
  [33, 52, 57, 60], // Am
  [35, 51, 54, 59], // B
  [40, 52, 55, 59], // Em
  [36, 52, 55, 60], // C
  [38, 50, 54, 57], // D
  [35, 51, 54, 57], // B7
];
const IB = [IC[0], IC[0], IC[1], IC[3], IC[0], IC[2], IC[6], IC[3]];
const IB_ROOT = [28, 28, 24, 23, 28, 21, 26, 23]; // e1 e1 c1 b0 e1 a0 d1 b0
const subBar = (r) => [nn(r), '-', '-', '-', '-', '-', '-', '-', nn(r), '-', '-', '-', nn(r + 7), '-', '-', '-'];
const I_PIANO =
  'e4 - - - - - b4 - c5 - a4 - - - - - | . . . . e5 - - - . . . . g4 - - - | a4 - - - - - - - c5 - - - e5 - - - | d#5 - - - - - - - . . . . b4 - - - |' +
  'e4 - - - - - b4 - c5 - a4 - - - - - | . . . . g5 - - - . . . . e5 - - - | f#5 - - - - - - - d5 - - - a4 - - - | b4 - - - - - - - - - - - . . . .';
const glacier_station = {
  title: 'Open Door',
  bpm: 70,
  bars: 8,
  hot: 0.78,
  room: 0.34, roomB: 0.3,
  chords: IC,
  partB: { bpm: 92, spb: 16, stepsPerBeat: 4, bars: 8, chords: IB },
  layers: [
    { id: 'drone', stem: 'bed', kind: 'pad', inst: 'choir', vowel: 'm', on: 0.0, gain: 0.5, cutoff: 900, attack: 0.8, when: 'a' },
    { id: 'saw', stem: 'saw', kind: 'mono', inst: 'musical_saw', on: 0.12, gain: 0.23, pan: -0.1, when: 'a',
      notes: 'b4 - - - - - - - - - - - - - - - | c5 - - - - - - - g4 - - - - - - - | a4 - - - - - - - - - - - e4 - - - | f#4 - - - - - - - - - - - - - - - |' +
             'g4 - - - - - - - b4 - - - - - - - | e5 - - - - - - - - - - - c5 - - - | d5 - - - - - - - a4 - - - - - - - | b4 - - - - - - - - - - - . . . .' },
    { id: 'ice', stem: 'ice', kind: 'drum', on: 0.2, gain: 0.5, when: 'a',
      rows: { 84: 'x...............|................|........x.......|................', 85: '................|..........x.....|................|...x............' },
      hot: { 85: '......x.........|..........x.....|..x.............|...x........x...' } },
    { id: 'piano', stem: 'piano', kind: 'mono', inst: 'piano', on: 0.3, gain: 0.32, pan: 0.12, when: 'a', notes: I_PIANO },
    { id: 'frame', stem: 'frame', kind: 'drum', on: 0.42, gain: 0.32, when: 'a',
      rows: { 86: 'x.......x.....x.|x.......x.......' },
      hot: { 86: 'x.....x.x.....x.|x.....x.x...x.x.' } },
    { id: 'drone5', stem: 'drone5', kind: 'pad', inst: 'choir', vowel: 'a', transpose: 7, on: 0.5, gain: 0.34, cutoff: 1400, attack: 0.9, when: 'a' },
    { id: 'piano8', stem: 'piano8', kind: 'mono', inst: 'piano', transpose: 12, on: 0.62, gain: 0.16, pan: 0.2, when: 'a', notes: I_PIANO },
    { id: 'boom', stem: 'power', kind: 'drum', on: 0.86, gain: 0.4, when: 'a',
      rows: { 33: 'x...............|................|................|........x.......', 85: '........x.......|................' } },
    { id: 'clock', kind: 'mono', inst: 'bell', on: 0, clock: true, gain: 0.2, when: 'a',
      notes: 'e6 - - - . . . . b5 - - - . . . .' },
    // part b: inside the ice
    { id: 'bells', stem: 'bells', kind: 'arp', inst: 'bell', on: 0.0, gain: 0.26, every: 2, order: [3, 2, 1, 2, 3, 5, 4, 2], octave: 24, pan: 0.15, when: 'b' },
    { id: 'sub', stem: 'sub', kind: 'mono', inst: 'bass', on: 0.0, gain: 0.38, when: 'b', notes: bars(IB_ROOT, 16, subBar) },
    { id: 'glass', stem: 'bed_b', kind: 'pad', inst: 'glass', on: 0.0, gain: 0.3, cutoff: 2400, attack: 0.6, when: 'b' },
    { id: 'ice_b', stem: 'ice_b', kind: 'drum', on: 0.3, gain: 0.3, when: 'b',
      rows: { 86: 'x.......x.x.....', 85: '....x.......x...|................' },
      hot: { 86: 'x.....x.x.x...x.', 85: '....x.......x...|..x.........x...' } },
    { id: 'saw_b', stem: 'saw_b', kind: 'mono', inst: 'musical_saw', on: 0.5, gain: 0.2, pan: -0.15, when: 'b',
      notes: 'e5 - - - - - b5 - c6 - a5 - - - - - | - - - - - - - - - - - - - - - - | . . . . . . . . . . . . . . . . | . . . . . . . . . . . . . . . .' },
    { id: 'creak_b', stem: 'power_b', kind: 'drum', on: 0.86, gain: 0.36, when: 'b',
      rows: { 84: 'x...............|................', 33: 'x...............|........x.......' } },
    { id: 'clock_b', kind: 'mono', inst: 'bell', on: 0, clock: true, gain: 0.18, when: 'b',
      notes: 'e6 - - - . . . . b5 - - - . . . .' },
  ],
};

export const STAGE_SONGS = { slate_quarry, forest_of_glass, neon_freight_yard, opera_house, glacier_station };

// The grove is played softly (glass, tines, cello): lift it to sit level with the other themes.
const FOREST_LIFT = 1.45;
for (const L of STAGE_SONGS.forest_of_glass.layers) L.gain *= FOREST_LIFT;
