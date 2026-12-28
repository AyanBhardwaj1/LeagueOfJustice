"""Rebuilds every animated diagram in docs/readme/fx/. Owner: readme-fx.
    python3 tools/readme/fx/build.py            use tools/readme/fx/measured.json as it is (re-measures the sim part first)
    python3 tools/readme/fx/build.py --perf     also re-run tests/perf/modules.test.mjs and the AI tests (about a minute)
Then look at the frames: flock /tmp/loj-readme.lock node tools/readme/fx/shoot.cjs docs/readme/fx/<name>.svg 0,1,2 /tmp/x"""
import os, subprocess, sys
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, '..', '..', '..'))
args = ['nice', 'node', os.path.join(HERE, 'measure.mjs')] + (['--perf', '--ai'] if '--perf' in sys.argv else [])
subprocess.check_call(args, cwd=ROOT)
for s in ('frame_timeline', 'hitboxes', 'input_buffer', 'determinism', 'meter', 'budgets', 'traits', 'ai_levels', 'pipeline'):
    subprocess.check_call([sys.executable, os.path.join(HERE, s + '.py')], cwd=HERE)
