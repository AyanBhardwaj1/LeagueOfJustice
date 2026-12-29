"""Keeps the parts of README.md that follow the data in step with it: the roster table, and the fighter
and stage counts. Rewrites only the text between <!-- name:start --> and <!-- name:end --> markers.
Sources: data/roster.json (owner: story), data/fighters/*.json, data/stages/*.json, src/main.js (which
stages the game offers). Hero types are the play fantasies of docs/RECAST.md in our own words.
Run: python3 tools/readme/sync.py   (then python3 tools/readme/roster.py for the picture)   Owner: readme."""
import json, os, re

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
roster = json.load(open(os.path.join(ROOT, 'data', 'roster.json')))
fighters = roster['fighters']
files = {f[:-5] for f in os.listdir(os.path.join(ROOT, 'data', 'fighters')) if f.endswith('.json')}
main_js = open(os.path.join(ROOT, 'src', 'main.js')).read()
m = re.search(r"stages:\s*new Set\(\[([^\]]*)\]\)", main_js)
offered = re.findall(r"'([^']+)'", m.group(1)) if m else []
stage_names = {s['id']: s['name'] for s in roster.get('stages', [])}

HERO = {
    'meridian': 'Ocean champion', 'gravel_saint': 'Stone-skinned strongman', 'the_curfew': 'Night detective, no powers',
    'staccato': "Stick acrobat, the detective's former partner", 'kiln': 'Golden hero with a dark half',
    'breaker_nine': 'Magnetism master', 'understory': 'Plant controller', 'paper_tiger': 'Chaos trickster',
    'ninefold': 'Psychic', 'drydock': 'Hellfire rider', 'sable_choir': 'Warrior princess',
    'ledger': 'Super-soldier with a thrown shield', 'tangent': 'Sorcerer', 'caber': 'Rage giant',
    'glasswing': 'Line-swinging wall-crawler', 'velvet_hammer': 'Storm fighter with a war hammer',
    'tremolo': 'Flying powerhouse', 'svalla': 'Frost elemental', 'mirrorjack': 'Shape-shifter',
    'tin_prophet': 'Armoured genius', 'ossuary': 'Clawed berserker who heals', 'redline': 'Speedster',
    'bramble_and_burr': 'Trick archer and a hunting hawk', 'the_regent': 'Cosmic tyrant, final boss',
}


def state(f):
    if f['status'] == 'playable':
        return 'playable'
    if f['status'] == 'greybox':
        return 'greybox'
    return 'data' if f['id'] in files else 'planned'


LABEL = {'playable': '✅ playable', 'greybox': '✅ grey box, playable', 'data': '🟡 move list in data', 'planned': '⚪ planned'}
has_body = lambda f: os.path.exists(os.path.join(ROOT, 'assets', 'fighters', f['id'], 'model.json'))
rows = ['| # | Fighter | Hero type | How they fight | State |', '|:-:|:--|:--|:--|:--|']
for i, f in enumerate(fighters, 1):
    style = f.get('style', '').replace('|', '/')
    label = LABEL[state(f)] + (', full body' if has_body(f) and state(f) in ('playable', 'greybox') else '')
    rows.append('| %d | **%s** | %s | %s | %s |' % (i, f['name'], HERO.get(f['id'], ''), style, label))
n_play = sum(1 for f in fighters if state(f) in ('playable', 'greybox'))
n_data = sum(1 for f in fighters if state(f) == 'data')
real_stages = [s for s in offered if s != 'greybox']
# break and second area, from docs/stages/README.md (owner: stages)
STAGE = {
    'tidal_lock': ('floor', 'lock chamber'), 'slate_quarry': ('floor', 'old gallery'), 'opera_house': ('floor', 'trap room'),
    'forest_of_glass': ('floor', 'the roots'), 'orbital_elevator': ('wall', 'Halfway platform'),
    'drowned_crypt': ('wall', 'drowned street'), 'neon_freight_yard': ('wall', 'moving freight train'),
    'glacier_station': ('floor', 'blue crevasse'), 'paper_city': ('wall', 'the vault'),
    'bronze_cathedral': ('floor', 'ringing chamber'), 'highland_bridge': ('floor', 'gorge ledge'),
    'regents_court': ('wall', 'crown room'),
}
srows = ['| Stage | Breaks | Second area | |', '|:--|:--|:--|:-:|']
for st in roster.get('stages', []):
    b, area = STAGE.get(st['id'], ('', ''))
    name = st['name'] + (', ' + st['mood'] if st.get('mood') else '')
    srows.append('| %s | %s | %s | %s |' % (name, b, area, '✅' if st['id'] in offered else ''))

bodies = [f['name'] for f in fighters if os.path.exists(os.path.join(ROOT, 'assets', 'fighters', f['id'], 'model.json'))]
names_and = lambda xs: xs[0] if len(xs) == 1 else ', '.join(xs[:-1]) + ' and ' + xs[-1]
ALL = len(bodies) == len(fighters)

# ---- the built models (assets/fighters/<id>/model.json, written by tools/charbuild/build.py)
mrow_ = ['| Fighter | Height | Near triangles | Far triangles | Vertices (near) | Bones | Materials | Textures on the GPU | Mesh buffers |',
         '|:--|:-:|--:|--:|--:|:-:|:-:|--:|--:|']
model_stats = []
for f in fighters:
    mp = os.path.join(ROOT, 'assets', 'fighters', f['id'], 'model.json')
    if not os.path.exists(mp):
        continue
    J = json.load(open(mp))
    L = J['lods']
    model_stats.append((L[0]['triangles'], L[-1]['triangles'], J['memory']['textures_bytes'] + J['memory']['buffers_bytes']))
    mrow_.append('| **%s** | %.2f m | %s | %s | %s | %d | %d | %.1f MB | %.1f MB |' % (
        f['name'], J['height'], format(L[0]['triangles'], ','), format(L[-1]['triangles'], ',') if len(L) > 1 else '',
        format(L[0]['vertexCount'], ','), len(J['bones']), len(J['materials']), J['memory']['textures_bytes'] / 1048576,
        J['memory']['buffers_bytes'] / 1048576))
if model_stats:
    near = [a for a, _, _ in model_stats]; far = [b for _, b, _ in model_stats]
    mrow_.append('| *all %d* | | *%s–%s* | *%s–%s* | | | | | |' % (len(model_stats), format(min(near), ','), format(max(near), ','),
                                                         format(min(far), ','), format(max(far), ',')))
RULES = json.load(open(os.path.join(ROOT, 'data', 'rules.json')))
fmt = lambda n: format(n, ',')
pc = lambda x: '%d%%' % round(x * 100)

# ---- traits: one row per fighter, the first sentence or two of data/fighters/<id>.json trait.desc
def short(desc, limit=150):
    parts = re.split(r'(?<=[.!?])\s+', desc.strip())
    out = parts[0]
    for nxt in parts[1:]:
        if len(out) + 1 + len(nxt) > limit:
            break
        out += ' ' + nxt
    return out.replace('|', '/')
trows = ['| Fighter | Trait | What the button does |', '|:--|:--|:--|']
for f in fighters:
    fp = os.path.join(ROOT, 'data', 'fighters', f['id'] + '.json')
    if not os.path.exists(fp):
        continue
    t = json.load(open(fp)).get('trait') or {}
    if isinstance(t, dict) and t.get('name'):
        trows.append('| **%s** | %s | %s |' % (f['name'], t['name'], short(t.get('desc', ''))))

# ---- computer levels: src/ai/levels.js (numbers) and src/ui/catalog.js (menu names)
lv_js = open(os.path.join(ROOT, 'src', 'ai', 'levels.js')).read()
lv_js = lv_js[lv_js.index('export const LEVELS'):lv_js.index('];', lv_js.index('export const LEVELS'))]
levels = [dict((k, float(v)) for k, v in re.findall(r'(\w+):\s*(-?[0-9.]+)', blk)) for blk in re.findall(r'\{([^{}]*)\}', lv_js)]
cat = open(os.path.join(ROOT, 'src', 'ui', 'catalog.js')).read()
names = re.findall(r"\{ n: (\d), name: '([^']+)'", cat)
nm = {int(a): b for a, b in names}
crows = ['| Level | In the menu | Reacts after | Blocks what it sees | Punishes | Anti-airs | Drops a combo | Escapes throws | Perfect guards | Longest route |',
         '|:-:|:--|:-:|:-:|:-:|:-:|:-:|:-:|:-:|:-:|']
for i, L in enumerate(levels, 1):
    lo, hi = int(L['delay'] + L['jitterLo']), int(L['delay'] + L['jitterHi'])
    crows.append('| %d | %s | %d–%d frames | %s | %s | %s | %s | %s | %s | %d moves |' % (
        i, nm.get(i, ''), lo, hi, pc(L['blockReact']), pc(L['punish']), pc(L['antiAir']), pc(L['comboDrop']), pc(L['tech']), pc(L['pg']), int(L['maxRoute'])))

# ---- meter, Oath, Unbind, Vow (data/rules.json)
M, BK, V = RULES['meter'], RULES['breakaway'], RULES['vow']
bars = lambda n: '%s (%g bar%s)' % (fmt(n), n / M['bar'], '' if n == M['bar'] else 's')
mrows = ['| | |', '|:--|:--|',
         '| Meter | 0 to %s, in bars of %s; %s between rounds |' % (fmt(M['max']), fmt(M['bar']), 'carried over' if M.get('roundStartCarry') else 'reset'),
         "| Filling it | each hit's meter value × %d%% on hit, × %d%% on block; whoever is hit or blocks gets %d%% of that. Walking forward: +%d every %d frames. Perfect Guard +%d, throw escape +%d |" % (
             M['hitGainPercent'], M['blockGainPercent'], M['defenderPercent'], M['walkForwardGain'], M['walkForwardEvery'], M['perfectGuardGain'], M['throwEscapeGain']),
         '| Oath move | %s: the stronger version of a special |' % bars(M['oathCost']),
         '| Super | %s; meter does not grow during your own super |' % bars(M['superCost']),
         '| %s (G+X) | %s: breaks out of a combo of %d+ hits, %d frames invulnerable, pushes the attacker %d cm away; %d a round, then %d frames of cooldown |' % (
             BK['name'], bars(BK['cost']), BK['minComboHits'], BK['invulnFrames'], BK['attackerPushCm'], BK['maxPerRound'], BK['cooldownFrames']),
         '| Vow (I+X) | once a match, after %s frames, opened by a strike that hits. Both players stake 0 to 3 bars in secret (none, L, M or H) over %d frames; the bigger stake wins (a tie goes to whoever opened it) and picks Mend (L, heal) or Strike (H, damage): %s + %s a bar staked, at most %s. A Strike cannot KO |' % (
             fmt(V['availableAfterFrames']), V['stakeFrames'], fmt(V['rewardBase']), fmt(V['rewardPerBarStaked']), fmt(V['rewardMax'])),
         ]

# ---- combo system and timing (data/rules.json)
J, D, HS, CH, PU, KD, TH, PG, IN = RULES['juggle'], RULES['damage'], RULES['hitstop'], RULES['counterHit'], RULES['punish'], RULES['knockdown'], RULES['throw'], RULES['perfectGuard'], RULES['input']
krows = ['| | |', '|:--|:--|',
         '| Damage scaling | %s%% by hit number, then the last value; a combo that starts with a light, medium or heavy keeps %s%% of the rest |' % (', '.join(str(x) for x in D['comboScaling']), ' / '.join(str(x) for x in D['starterPercent'][:3])),
         '| Damage floors | supers never below %d%%, specials %d%%, normals %d%%, throws %d%% |' % (D['minimumPercent']['super'], D['minimumPercent']['special'], D['minimumPercent']['normal'], D['minimumPercent']['throw']),
         '| Juggles | %d points; each hit adds %d%% gravity (up to %d%%) and launches %d%% lower (not below %d%%); one ground bounce and one wall splat a combo |' % (
             J['limit'], J['gravityPerHitPercent'], J['maxGravityPercent'], J['launchDecayPerHitPercent'], J['minLaunchPercent']),
         '| Long combos | after %d frames, hitstun shrinks by %d every %d frames; a combo ends at %d frames |' % (
             J['comboTimeDecay']['afterFrames'], J['comboTimeDecay']['hitstunMinus'], J['comboTimeDecay']['everyFrames'], J['comboTimeLimit']),
         '| Counter hit | %d%% damage, extra hitstun, +%d%% meter; a heavy counter hit spins them |' % (CH['damagePercent'], CH['meterBonusPercent']),
         '| Punish | %d%% damage, +%d frames of hitstun, +%d%% meter; a punish throw cannot be escaped |' % (PU['damagePercent'], PU['hitstunBonus'], PU['meterBonusPercent']),
         '| Hit stop | %s frames on hit and %s on block, light to super |' % (', '.join(str(x) for x in HS['hitByStrength']), ', '.join(str(x) for x in HS['blockByStrength'])),
         '| Knockdowns | soft: %d frames down + %d to stand; hard: %d + %d; fully invulnerable while getting up |' % (
             KD['down']['groundFrames'], KD['down']['wakeFrames'], KD['hard']['groundFrames'], KD['hard']['wakeFrames']),
         '| Throws | escape with X within %d frames; two throws at once both escape |' % TH['escapeWindow'],
         '| Perfect Guard | press G within %d frames of the hit (%d against projectiles): no chip, the attacker is pushed %d cm and locked out for %d frames |' % (
             PG['window'], PG['projectileWindow'], PG['rewards']['attackerPushCm'], PG['rewards']['attackerLockMin']),
         ]
irows = ['| Input rule | Frames |', '|:--|:-:|',
         '| A press is buffered for | %d |' % IN['buffer'],
         '| Link window (next normal after recovery) | %d |' % IN['linkWindow'],
         '| Two buttons count as a pair within | %d |' % IN['pairWindow'],
         '| A motion (236, 214, 623 …) must finish within | %d |' % IN['motionWindow'],
         '| A double motion (236236 …) within | %d |' % IN['doubleMotionWindow'],
         '| Charge moves hold back or down for | %d |' % IN['chargeFrames'],
         '| Reversal window on wake-up and block | %d |' % IN['reversalWindow'],
         '| Releasing a button triggers moves (negative edge) | %s |' % ('yes' if IN.get('negativeEdge') else 'no'),
         ]

# ---- tag rules (data/rules.json tag)
TG = RULES['tag']
grows = ['| | |', '|:--|:--|',
         '| Rounds | %d seconds; at time out the team with the higher health %% wins |' % TG['roundSeconds'],
         '| Red health | %d%% of the damage taken; the resting fighter wins it back after %d frames, %d health a frame |' % (TG['redPercent'], TG['recoverDelayFrames'], TG['recoverPerFrame']),
         '| Tag | the outgoing fighter leaves over %d frames and can be hit; the incoming one enters at speed %d and cannot be hit until on screen; %d frames before the next tag |' % (TG['leaveFrames'], TG['enterSpeed'], TG['tagCooldown']),
         '| Tag cancel | %s meter, out of a hit or a block; the partner comes in with their entry attack |' % fmt(TG['tagCancelCost']),
         '| Assist | jumps in over %d frames, does one move at %d%% damage and %d%% meter, leaves over %d frames; %d frames of cooldown, %d if it was hit |' % (
             TG['assistJumpInFrames'], TG['assistDamagePercent'], TG['assistMeterPercent'], TG['assistLeaveFrames'], TG['assistCooldown'], TG['assistCooldown'] * TG['assistHitCooldownPercent'] // 100),
         '| Duo super | during your super, once it has hit: Tag hands over into the partner\'s super (%s) |' % ('no extra cost' if not TG['duoSuperCost'] else bars(TG['duoSuperCost'])),
         '| Knockout | the partner comes in %d frames later, invulnerable for %d; lose both and the round is lost |' % (TG['koEnterFrames'], TG['koEnterInvuln']),
         ]

# ---- stages as built: data/stages/*.json (areas, widths, breaks) and assets/stages/*/<area>.json (triangles)
brows = ['| Stage | Fight starts on | Width | Triangles | Breaks after | Drops into | Width | Triangles |', '|:--|:--|:-:|--:|:-:|:--|:-:|--:|']
for st in roster.get('stages', []):
    dp = os.path.join(ROOT, 'data', 'stages', st['id'] + '.json')
    if st['id'] not in offered or not os.path.exists(dp):
        continue
    d = json.load(open(dp))
    areas = {a['id']: a for a in d['areas']}
    first = areas[d['startArea']]
    second = next((a for a in d['areas'] if a['id'] != d['startArea']), None)
    def tri(a):
        ap = os.path.join(ROOT, 'assets', 'stages', st['id'], a['id'] + '.json')
        return fmt(json.load(open(ap))['triangles']) if os.path.exists(ap) else '–'
    brk = first.get('break') or {}
    brows.append('| %s | %s | %.1f m | %s | %s | %s | %.1f m | %s |' % (
        st['name'], first.get('name', first['id']), first['halfWidth'] * 2 / 100, tri(first),
        ('%d breaking hits' % brk['hp']) if brk.get('hp') else '–', second.get('name', second['id']) if second else '–',
        second['halfWidth'] * 2 / 100 if second else 0, tri(second) if second else '–'))

# ---- size of the whole fight state (runs the sim in Node)
import subprocess
try:
    words = int(subprocess.run(['node', os.path.join(ROOT, 'tools', 'readme', 'statesize.mjs')], capture_output=True, text=True, timeout=60).stdout.split()[0])
except Exception:
    words = 0

blocks = {
    'roster': '\n'.join(rows),
    'fighters-today': ('%d of %d playable in grey box' % (n_play, len(fighters))) + (', %d more move lists in data' % n_data if n_data else '') + (('; all %d in full skinned bodies' % len(bodies)) if ALL else ('; %s in full bodies' % names_and(bodies)) if bodies else ''),
    'bodies-today': ('all %d fighters in full skinned bodies' % len(bodies)) if ALL else ('%s in full bodies, the others as grey-box figures' % names_and(bodies)) if bodies else 'every fighter as a grey-box figure',
    'models': '\n'.join(mrow_),
    'versus-today': 'Playable in grey box: %d fighters, %d stages and the training room' % (n_play, len(real_stages)),
    'stages-today': '%d in the game (%s), all %d designed, plus a grey-box training room' % (len(real_stages), ', '.join(stage_names.get(s, s) for s in real_stages) or 'none', len(roster.get('stages', []))),
    'stages': '\n'.join(srows),
    'traits': '\n'.join(trows),
    'cpu': '\n'.join(crows),
    'meter': '\n'.join(mrows),
    'combo': '\n'.join(krows),
    'input': '\n'.join(irows),
    'tagrules': '\n'.join(grows),
    'stagebuild': '\n'.join(brows),
    'bodies-list': ('All %d fighters' % len(bodies)) if ALL else names_and(bodies),
}

if words:
    blocks['state-ints'] = fmt(words)
    blocks['state-bytes'] = fmt(words * 4)

p = os.path.join(ROOT, 'README.md')
s = open(p).read()
for k, v in blocks.items():
    pat = re.compile(r'(<!-- %s:start -->)(.*?)(<!-- %s:end -->)' % (k, k), re.S)
    if not pat.search(s):
        print('no marker for', k)
        continue
    nl = '\n\n' if k in ('roster', 'stages', 'traits', 'cpu', 'meter', 'combo', 'input', 'tagrules', 'stagebuild', 'models') else ''
    s = pat.sub(lambda mm: mm.group(1) + nl + v + nl + mm.group(3), s)
open(p, 'w').write(s)
print('synced: %d playable, %d in data, stages offered: %s' % (n_play, n_data, ', '.join(offered)))
