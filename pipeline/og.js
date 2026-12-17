// Link preview card: node pipeline/og.js -> site/og/home.png (1200x630). Needs Playwright.
const fs = require('fs'), path = require('path'), { chromium } = require('playwright');
const R = path.join(__dirname, '..');
const ex = JSON.parse(fs.readFileSync(path.join(R, 'site/examples.json'), 'utf8')).find(e => e.label.startsWith('Pydantic'));
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const steps = ex.steps.slice(0, 3);
const html = `<!doctype html><html><head><meta charset="utf-8"><link href="https://fonts.googleapis.com/css2?family=Instrument+Serif:ital@0;1&family=Geist:wght@400;500;600&family=Geist+Mono:wght@500&display=swap" rel="stylesheet"><style>
*{box-sizing:border-box}body{margin:0;width:1200px;height:630px;overflow:hidden;background:#f6f4fb;font-family:Geist,sans-serif;color:#14121a;position:relative}
i.f{position:absolute;border-radius:50%;filter:blur(80px);opacity:.8}
.grid{position:absolute;inset:0;background-image:linear-gradient(#e7e3f0 1px,transparent 1px),linear-gradient(90deg,#e7e3f0 1px,transparent 1px);background-size:60px 60px;opacity:.5}
.brand{position:absolute;left:64px;top:54px;font-weight:600;font-size:26px;display:flex;gap:10px;align-items:center}.brand b{width:14px;height:14px;border-radius:4px;background:#1f2a44;display:block}
.left{position:absolute;left:64px;top:104px;width:560px}h1{margin:0;font:400 84px/0.98 "Instrument Serif",serif;letter-spacing:-.01em}h1 em{color:#4b3fa0}
p.s{margin:22px 0 0;font-size:24px;line-height:1.38;color:#3d3a48}
.card{position:absolute;right:56px;top:70px;width:500px;background:#fff;border-radius:24px;padding:26px 28px;box-shadow:0 1px 0 #e9e5f2,0 40px 70px -40px rgba(40,30,90,.45);transform:rotate(-1.5deg)}
.card h3{margin:0 0 14px;font:400 30px "Instrument Serif"}.st{display:flex;gap:12px;padding:12px 0;border-top:1px solid #eeeaf5}
.st span{flex:none;width:28px;height:28px;border-radius:50%;background:#1f2a44;color:#fff;font:500 14px "Geist Mono";display:grid;place-items:center}
.st div{font-size:17px;line-height:1.35}.st small{display:block;color:#6a6577;font:500 13px "Geist Mono";margin-top:3px}
.nums{position:absolute;left:64px;bottom:48px;display:flex;gap:48px}.nums b{display:block;font:400 54px/1 "Instrument Serif"}.nums span{font-size:17px;color:#4a4656;font-weight:500}
</style></head><body><div class="grid"></div><i class="f" style="width:520px;height:420px;left:-160px;top:-140px;background:#f2d7ee"></i><i class="f" style="width:560px;height:460px;right:-140px;top:120px;background:#d4e4fb"></i><i class="f" style="width:420px;height:300px;left:380px;top:420px;background:#e4dcfb"></i>
<div class="brand"><b></b>Bump</div><div class="left"><h1>Upgrade everything.<br><em>Read nothing twice.</em></h1></div>
<div class="card"><h3>Pydantic v1 → v2 + FastAPI</h3>${steps.map((s, i) => `<div class="st"><span>${i + 1}</span><div>${esc(s.action)}<small>${esc(s.library)} ${esc(s.version)} · quote checked</small></div></div>`).join('')}</div>
<div class="nums"><div><b>767</b><span>versions of notes</span></div><div><b>806K</b><span>tokens on file</span></div><div><b>1</b><span>request per plan</span></div></div></body></html>`;
(async () => { const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1200, height: 630 } });
  await p.setContent(html, { waitUntil: 'load' }); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(300);
  await p.screenshot({ path: path.join(R, 'site/og/home.png') }); await b.close(); console.log('ok'); })();
