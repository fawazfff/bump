"""Run the live engine (api/plan.js served locally) on a few common upgrades and save the results as instant examples."""
import json, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
URL = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:8797/api/plan'
EX = [
    ("Django 3.2 → 5.2 on Python 3.9 → 3.13", [{"lib": "python", "from": "3.9", "to": "3.13"}, {"lib": "django", "from": "3.2", "to": "5.2"}]),
    ("pandas 1.5 → 2.2 with NumPy 1.24 → 2.1", [{"lib": "pandas", "from": "1.5.0", "to": "2.2.0"}, {"lib": "numpy", "from": "1.24.0", "to": "2.1.0"}]),
    ("Pydantic v1 → v2 with FastAPI 0.95 → 0.115", [{"lib": "pydantic", "from": "1.10.0", "to": "2.10.0"}, {"lib": "fastapi", "from": "0.95.0", "to": "0.115.0"}]),
    ("React 17 → 19", [{"lib": "react", "from": "17.0.2", "to": "19.0.0"}]),
    ("SQLAlchemy 1.4 → 2.0 with Flask 2.2 → 3.1", [{"lib": "sqlalchemy", "from": "1.4.0", "to": "2.0.36"}, {"lib": "flask", "from": "2.2.0", "to": "3.1.0"}]),
]
def run(e):
    o = subprocess.run(['curl', '-sN', '-m', '300', '-X', 'POST', URL, '-H', 'content-type: application/json', '-d', json.dumps({"stack": e[1]})], capture_output=True, text=True).stdout.strip().splitlines()
    r = json.loads(o[-1]); r['label'] = e[0]; return r
with ThreadPoolExecutor(2) as ex: res = list(ex.map(run, EX))
for r in res: print(r['label'], r.get('seconds'), len(r.get('steps', [])), 'dropped', len(r.get('dropped', [])), r.get('error'))
json.dump([r for r in res if r.get('done')], open('site/examples.json', 'w'), ensure_ascii=False)
