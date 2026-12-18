// Bump: read every release note between your versions, for your whole stack, in ONE SubQ Savant request.
// Every quote in the plan is re-checked word for word against that library's release notes before it is shown.
const fs = require('fs'), path = require('path');
const API = 'https://api.subq.ai/v1/responses', MODEL = 'subq-savant-1.4';
const DIR = path.join(__dirname, '..', 'data', 'libs');
const LIBS = Object.fromEntries(fs.readdirSync(DIR).filter(f => f.endsWith('.json')).map(f => [f.slice(0, -5), JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8'))]));
const NAMES = { python: 'Python', django: 'Django', pandas: 'pandas', numpy: 'NumPy', react: 'React', pydantic: 'Pydantic', flask: 'Flask', fastapi: 'FastAPI', sqlalchemy: 'SQLAlchemy' };
const MAX_TOKENS = 1200000, PER_HOUR = 6, MAX_ACTIVE = 3;
const hits = new Map(); let active = 0;

function pv(v) {
  const m = String(v).trim().match(/^v?(0|[1-9]\d*)(?:\.(0|[1-9]\d*))?(?:\.(0|[1-9]\d*))?(?:(a|b|rc)(0|[1-9]\d*))?$/i);
  if (!m) return null;
  const prerelease = m[4] ? ({ a: 0, b: 1, rc: 2 }[m[4].toLowerCase()]) : 3;
  return [+m[1], +(m[2] || 0), +(m[3] || 0), prerelease, +(m[5] || 0)];
}
function cmp(a, b) {
  a = pv(a); b = pv(b);
  if (!a || !b) return NaN;
  for (let i = 0; i < 5; i++) if (a[i] !== b[i]) return a[i] - b[i];
  return 0;
}
function validRange(s) {
  if (!LIBS[s.lib] || !pv(s.from) || !pv(s.to) || cmp(s.from, s.to) >= 0) return false;
  const versions = LIBS[s.lib].map(r => r.v);
  return versions.some(v => cmp(v, s.from) === 0) && versions.some(v => cmp(v, s.to) === 0);
}
const norm = s => String(s).replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/[*_#>|`]/g, '').replace(/\s+/g, ' ').toLowerCase().trim();

function select(stack) {
  const parts = [], blocks = {};
  for (const s of stack) {
    const rows = LIBS[s.lib].filter(r => cmp(r.v, s.from) > 0 && cmp(r.v, s.to) <= 0);
    blocks[s.lib] = rows;
    for (const r of rows) parts.push(`=== ${NAMES[s.lib]} ${r.v} release notes ===\n${r.text}\n`);
  }
  return { text: parts.join('\n'), blocks };
}

function prompt(stack, text) {
  const goal = stack.map(s => `${NAMES[s.lib]} ${s.from} -> ${s.to}`).join(', ');
  return text + `\n\nAbove are the official release notes, for every version in range, of the libraries a team is upgrading: ${goal}. Each block starts with '=== <library> <version> release notes ==='.
Using ONLY the text above, write the upgrade plan this team needs.
RULES: (1) Only include changes that can break code, change behaviour, remove or rename something, or require an action. Skip new features unless they replace something removed. (2) Order the steps in the order the team should do them. ${stack.length > 1 ? 'Where one library constrains another (for example a version that requires or drops support for another library\'s version), say so in "why" and order the steps to respect it. ' : ''}(3) Every step needs ONE exact quote, copied word for word (under 40 words), from the block of the library and version it names. (4) Do not invent versions or changes; if the notes do not say it, leave it out. (5) Give at most 15 steps, ordered by when to do them; give fewer if the notes contain fewer breaking or action-required changes.
Return ONLY JSON: {"summary": "2 plain sentences on the size of this upgrade and the riskiest part", "steps": [{"library": "Django", "version": "5.0", "risk": "high|medium|low", "action": "what to do, imperative, one sentence", "why": "one sentence", "quote": "exact words"}]}`;
}

async function savant(input, key) {
  const headers = { 'Content-Type': 'application/json' };
  if (key) headers.Authorization = 'Bearer ' + key;
  let out = '';
  for (let attempt = 0; attempt < 3 && !out.trim(); attempt++) {
    const r = await fetch(API, { method: 'POST', headers, body: JSON.stringify({ model: MODEL, input, reasoning: { effort: 'low' }, max_output_tokens: 16000 * (attempt + 1), stream: true }) });
    if (!r.ok) { const e = await r.text(); if (r.status === 429 && attempt < 2) { await new Promise(s => setTimeout(s, 15000)); continue; } throw new Error(r.status === 401 ? 'Savant did not accept the server key.' : 'Savant said ' + r.status + ': ' + e.slice(0, 160)); }
    const dec = new TextDecoder(); let buf = '';
    for await (const chunk of r.body) {
      buf += dec.decode(chunk, { stream: true }); let i;
      while ((i = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
        if (!line.startsWith('data:')) continue;
        try { const ev = JSON.parse(line.slice(5)); if (ev.type === 'response.output_text.delta') out += ev.delta; } catch (_) {}
      }
    }
  }
  return out;
}

function verify(j, stack, blocks) {
  const libOf = n => { n = String(n || '').toLowerCase().replace(/[^a-z]/g, ''); return stack.map(s => s.lib).find(l => l === n || NAMES[l].toLowerCase() === n); };
  const steps = [], dropped = [];
  for (const s of (j.steps || [])) {
    const lib = libOf(s.library), q = norm(s.quote);
    const rows = lib ? blocks[lib] : [];
    const versionMatches = v => {
      const claimed = pv(s.version), actual = pv(v);
      return !!claimed && !!actual && cmp(v, s.version) === 0;
    };
    const hit = q.length > 12 ? rows.find(r => versionMatches(r.v) && norm(r.text).includes(q)) : null;
    if (hit) steps.push({ ...s, library: NAMES[lib], lib, found_in: hit.v, version_ok: true });
    else {
      const quoteExistsInRange = q.length > 12 && rows.some(r => norm(r.text).includes(q));
      dropped.push({
        library: s.library,
        version: s.version,
        action: s.action,
        reason: quoteExistsInRange ? 'quote_found_under_different_version' : 'quote_not_found_in_claimed_version'
      });
    }
  }
  return { steps, dropped };
}

module.exports = async (req, res) => {
  if (req.method !== 'POST') { res.statusCode = 405; return res.end('POST only'); }
  res.setHeader('Content-Type', 'application/x-ndjson; charset=utf-8'); res.setHeader('Cache-Control', 'no-store');
  let b;
  try {
    b = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
  } catch (_) {
    res.statusCode = 400;
    return res.end(JSON.stringify({ error: 'Request body must be valid JSON.' }) + '\n');
  }
  const fail = (msg, code = 400) => { res.statusCode = code; res.end(JSON.stringify({ error: msg }) + '\n'); };
  const stack = (Array.isArray(b.stack) ? b.stack : []).slice(0, 5).map(s => ({ lib: String(s.lib || ''), from: String(s.from || ''), to: String(s.to || '') }));
  if (!stack.length) return fail('Add at least one library.');
  for (const s of stack) {
    if (!LIBS[s.lib]) return fail('Unknown library: ' + s.lib);
    if (!pv(s.from) || !pv(s.to) || cmp(s.from, s.to) >= 0) return fail(`Pick a valid, newer "to" version than "from" for ${NAMES[s.lib]}.`);
    if (!validRange(s)) return fail(`Official release notes are not available for both selected endpoint versions of ${NAMES[s.lib]}. Choose versions listed by Bump so the plan does not skip an undocumented range.`);
  }
  if (new Set(stack.map(s => s.lib)).size !== stack.length) return fail('Each library can appear once.');
  const { text, blocks } = select(stack);
  const tokens = Math.round(text.length / 4);
  if (tokens < 200) return fail('No release notes found in that range.');
  if (tokens > MAX_TOKENS) return fail(`That range is ${Math.round(tokens / 1000)}K tokens; narrow it to under ${MAX_TOKENS / 1000}K.`);
  const ip = String(req.headers['x-forwarded-for'] || 'x').split(',')[0].trim();
  const now = Date.now(), list = (hits.get(ip) || []).filter(t => now - t < 3600e3);
  if (list.length >= PER_HOUR) return fail('You have used your live runs for this hour. The saved plans above are still open, or try again later.', 429);
  if (active >= MAX_ACTIVE) return fail('Savant is busy with other visitors. Try again in a minute, or open one of the saved plans.', 429);
  list.push(now); hits.set(ip, list); active++;
  const t0 = Date.now();
  res.write(JSON.stringify({ start: true, tokens, versions: Object.values(blocks).reduce((a, r) => a + r.length, 0) }) + '\n');
  const hb = setInterval(() => res.write(JSON.stringify({ wait: Math.round((Date.now() - t0) / 1000) }) + '\n'), 4000);
  try {
    const out = await savant(prompt(stack, text), process.env.SUBQ_API_KEY);
    clearInterval(hb);
    const m = out.match(/\{[\s\S]*\}/);
    if (!m) throw new Error('Savant did not return a plan in time. Try a smaller range.');
    const j = JSON.parse(m[0]);
    const { steps, dropped } = verify(j, stack, blocks);
    res.write(JSON.stringify({ done: true, seconds: Math.round((Date.now() - t0) / 1000), tokens, stack: stack.map(s => ({ ...s, name: NAMES[s.lib] })), versions: Object.fromEntries(Object.entries(blocks).map(([k, r]) => [k, r.length])), summary: j.summary, steps, dropped }) + '\n');
  } catch (e) { clearInterval(hb); res.write(JSON.stringify({ error: String(e.message || e) }) + '\n'); }
  finally { active--; res.end(); }
};
module.exports.LIBS = LIBS; module.exports.select = select; module.exports.prompt = prompt; module.exports.savant = savant; module.exports.verify = verify; module.exports.NAMES = NAMES; module.exports.pv = pv; module.exports.cmp = cmp; module.exports.validRange = validRange;
