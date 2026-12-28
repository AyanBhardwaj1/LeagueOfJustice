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
rows = ['| # | Fighter | Hero type | How they fight | State |', '|:-:|:--|:--|:--|:--|']
for i, f in enumerate(fighters, 1):
    style = f.get('style', '').replace('|', '/')
    rows.append('| %d | **%s** | %s | %s | %s |' % (i, f['name'], HERO.get(f['id'], ''), style, LABEL[state(f)]))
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
blocks = {
    'roster': '\n'.join(rows),
    'fighters-today': ('%d of %d playable in grey box' % (n_play, len(fighters))) + (', %d more move lists in data' % n_data if n_data else '') + ('; %s in full bodies' % names_and(bodies) if bodies else ''),
    'bodies-today': ('%s in full bodies, the others as grey-box figures' % names_and(bodies)) if bodies else 'every fighter as a grey-box figure',
    'versus-today': 'Playable in grey box: %d fighters, %d stages and the training room' % (n_play, len(real_stages)),
    'stages-today': '%d in the game (%s), all %d designed, plus a grey-box training room' % (len(real_stages), ', '.join(stage_names.get(s, s) for s in real_stages) or 'none', len(roster.get('stages', []))),
    'stages': '\n'.join(srows),
}

p = os.path.join(ROOT, 'README.md')
s = open(p).read()
for k, v in blocks.items():
    pat = re.compile(r'(<!-- %s:start -->)(.*?)(<!-- %s:end -->)' % (k, k), re.S)
    if not pat.search(s):
        print('no marker for', k)
        continue
    nl = '\n\n' if k in ('roster', 'stages') else ''
    s = pat.sub(lambda mm: mm.group(1) + nl + v + nl + mm.group(3), s)
open(p, 'w').write(s)
print('synced: %d playable, %d in data, stages offered: %s' % (n_play, n_data, ', '.join(offered)))
