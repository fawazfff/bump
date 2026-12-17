"""Build site/index.html from site/template.html, embedding the version list and size of every library's release notes."""
import json, os, glob
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
NAMES = {'python': 'Python', 'django': 'Django', 'pandas': 'pandas', 'numpy': 'NumPy', 'react': 'React', 'pydantic': 'Pydantic', 'flask': 'Flask', 'fastapi': 'FastAPI', 'sqlalchemy': 'SQLAlchemy'}
SRC = {'python': 'https://docs.python.org/3/whatsnew/', 'django': 'https://docs.djangoproject.com/en/stable/releases/', 'pandas': 'https://pandas.pydata.org/docs/whatsnew/', 'numpy': 'https://numpy.org/doc/stable/release.html', 'react': 'https://github.com/facebook/react/blob/main/CHANGELOG.md', 'pydantic': 'https://docs.pydantic.dev/latest/changelog/', 'flask': 'https://flask.palletsprojects.com/en/stable/changes/', 'fastapi': 'https://fastapi.tiangolo.com/release-notes/', 'sqlalchemy': 'https://docs.sqlalchemy.org/en/20/changelog/'}
libs = {}
for f in sorted(glob.glob(os.path.join(R, 'data', 'libs', '*.json'))):
    k = os.path.basename(f)[:-5]; rows = json.load(open(f))
    libs[k] = {'name': NAMES[k], 'src': SRC[k], 'versions': [[r['v'], max(1, len(r['text']) // 4)] for r in rows]}
stats = {'libs': len(libs), 'versions': sum(len(l['versions']) for l in libs.values()), 'tokens': sum(t for l in libs.values() for _, t in l['versions'])}
t = open(os.path.join(R, 'site', 'template.html')).read().replace('__LIBS__', json.dumps(libs)).replace('__STATS__', json.dumps(stats))
open(os.path.join(R, 'site', 'index.html'), 'w').write(t); print('built', stats)
