"""Fetch official release notes and split them into one block per version.
Writes data/libs/<library>.json = [{"v": "5.0", "text": "..."}] sorted by version."""
import re, html, json, time, sys, os, requests
from packaging.version import Version, InvalidVersion
OUT = os.path.join(os.path.dirname(__file__), '..', 'data', 'libs')
UA = {'User-Agent': 'bump-release-notes-research'}
def get(u):
    for _ in range(3):
        try:
            r = requests.get(u, headers=UA, timeout=40)
            if r.status_code == 200: r.encoding = 'utf-8'; return r.text
        except Exception: pass
        time.sleep(2)
    return ''
def text(h, start=None, end=None):
    if start:
        m = re.search(start, h, re.S); h = h[m.start():] if m else h
    if end:
        m = re.search(end, h, re.S); h = h[:m.start()] if m else h
    h = re.sub(r'(?s)<(script|style|nav|footer|header|aside)\b.*?</\1>', '', h)
    h = re.sub(r'<(h[1-4])[^>]*>', '\n\n## ', h); h = re.sub(r'<li[^>]*>', '\n- ', h)
    h = re.sub(r'<(p|br|div|dt|dd|pre|tr)[^>]*>', '\n', h); h = re.sub(r'<[^>]+>', '', h)
    h = html.unescape(h).replace('¶', '').replace('\u00b6', '')
    return re.sub(r'\n\s*\n+', '\n\n', h).strip()
def V(s):
    try: return Version(s)
    except InvalidVersion: return None
def save(lib, blocks, lo=None):
    seen = {}
    for v, t in blocks:
        pv = V(v)
        t = re.sub(r'(?m)^[-\s]*$\n?', '', t).strip()
        t = re.sub(r'(?m)^- \n(?=\S)', '- ', t)
        if pv and (lo is None or pv >= Version(lo)) and len(t) > 40: seen[str(v)] = (pv, t)
    rows = [{'v': k, 'text': t} for k, (pv, t) in sorted(seen.items(), key=lambda x: x[1][0])]
    json.dump(rows, open(os.path.join(OUT, lib + '.json'), 'w'), ensure_ascii=False)
    print(lib, len(rows), 'versions', sum(len(r['text']) for r in rows) // 4, 'tokens', rows[0]['v'] if rows else '', '->', rows[-1]['v'] if rows else '')
def split_md(md, pat):
    parts = re.split(pat, md); out = []
    for i in range(1, len(parts) - 1, 2): out.append((parts[i], parts[i + 1].strip()))
    return out

def python():
    b = []
    for v in ['3.8', '3.9', '3.10', '3.11', '3.12', '3.13', '3.14']:
        b.append((v, text(get(f'https://docs.python.org/3/whatsnew/{v}.html'), r'<div class="body" role="main">', r'<div class="sphinxsidebar"')))
    save('python', b)
def django():
    idx = get('https://docs.djangoproject.com/en/5.2/releases/')
    vs = sorted(set(re.findall(r'href="((?:3\.2|4\.\d|5\.\d)(?:\.\d+)?)/"', idx)), key=Version); b = []
    for v in vs:
        b.append((v, text(get(f'https://docs.djangoproject.com/en/5.2/releases/{v}/'), r'<article', r'</article>'))); time.sleep(.15)
    save('django', b)
def pandas():
    idx = get('https://pandas.pydata.org/docs/whatsnew/index.html')
    fs = sorted(set(re.findall(r'href="(v(\d+\.\d+\.\d+)\.html)"', idx)), key=lambda x: Version(x[1])); b = []
    for f, v in fs:
        if Version(v) >= Version('1.3.0'):
            b.append((v, text(get('https://pandas.pydata.org/docs/whatsnew/' + f), r'<article', r'</article>'))); time.sleep(.15)
    save('pandas', b)
def numpy():
    idx = get('https://numpy.org/doc/stable/release.html')
    fs = sorted(set(re.findall(r'href="(release/(\d+\.\d+\.\d+)-notes\.html)"', idx)), key=lambda x: Version(x[1])); b = []
    for f, v in fs:
        if Version(v) >= Version('1.22.0'):
            b.append((v, text(get('https://numpy.org/doc/stable/' + f), r'<article', r'</article>'))); time.sleep(.15)
    save('numpy', b)
def react():
    md = get('https://raw.githubusercontent.com/facebook/react/main/CHANGELOG.md')
    save('react', split_md(md, r'(?m)^## (\d+\.\d+\.\d+)[^\n]*\n'), '16.8.0')
def pydantic():
    t = text(get('https://docs.pydantic.dev/latest/changelog/'), r'<article', r'</article>')
    b = split_md(t, r'(?m)^## v(\d+\.\d+(?:\.\d+)?(?:b\d+|a\d+)?)[^\n]*\n')
    mig = text(get('https://docs.pydantic.dev/latest/migration/'), r'<article', r'</article>')
    b = [(v, x + ('\n\n## Official V1 to V2 migration guide\n\n' + mig if v == '2.0' else '')) for v, x in b]
    save('pydantic', b, '1.9.0')
def flask():
    t = text(get('https://flask.palletsprojects.com/en/stable/changes/'), r'<div class="body"', r'<div class="sphinxsidebar"')
    save('flask', split_md(t, r'(?m)^## Version (\d+\.\d+\.\d+)[^\n]*\n'), '1.1.0')
def fastapi():
    t = text(get('https://fastapi.tiangolo.com/release-notes/'), r'<article', r'</article>')
    save('fastapi', split_md(t, r'(?m)^## (\d+\.\d+\.\d+)[^\n]*\n'), '0.95.0')
def sqlalchemy():
    b = []
    for maj, url in [('1.4', 'https://docs.sqlalchemy.org/en/20/changelog/changelog_14.html'), ('2.0', 'https://docs.sqlalchemy.org/en/20/changelog/changelog_20.html')]:
        t = text(get(url), r'<div id="docs-body"|<div class="body"', r'<div id="docs-bottom-navigation"|<footer')
        b += split_md(t, r'(?m)^## (\d+\.\d+\.\d+)[^\n]*\n')
    save('sqlalchemy', b)
if __name__ == '__main__':
    for f in (sys.argv[1:] or ['python', 'django', 'pandas', 'numpy', 'react', 'pydantic', 'flask', 'fastapi', 'sqlalchemy']):
        globals()[f]()
