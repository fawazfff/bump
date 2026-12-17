// The "pieces vs at once" test. For a saved stack, ask Savant about each library on its own
// (its own release notes only, but told about the rest of the stack), then compare with the
// saved one-request plan. Writes data/experiments/pieces.json.
const fs = require('fs'), path = require('path');
const P = require('../api/plan.js');
const ex = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'site', 'examples.json'), 'utf8'));
const want = process.argv.slice(2);
(async () => {
  const outFile = path.join(__dirname, '..', 'data', 'experiments', 'pieces.json');
  const saved = fs.existsSync(outFile) ? JSON.parse(fs.readFileSync(outFile, 'utf8')) : {};
  for (const idx of want) {
    const e = ex[+idx]; const stack = e.stack.map(({ lib, from, to }) => ({ lib, from, to }));
    const pieces = await Promise.all(stack.map(async s => {
      const { text, blocks } = P.select([s]);
      const others = stack.filter(o => o !== s).map(o => `${P.NAMES[o.lib]} ${o.from} -> ${o.to}`).join(', ');
      const input = P.prompt([s], text) + `\nThe team is ALSO upgrading ${others} at the same time, but you only have the notes above. If anything above affects that, say so in "why".`;
      const t0 = Date.now(); const out = await P.savant(input, process.env.SUBQ_API_KEY);
      const j = JSON.parse(out.match(/\{[\s\S]*\}/)[0]); const v = P.verify(j, [s], blocks);
      console.log(e.label, s.lib, Math.round((Date.now() - t0) / 1000) + 's', v.steps.length, 'steps', v.dropped.length, 'dropped');
      return { lib: s.lib, name: P.NAMES[s.lib], seconds: Math.round((Date.now() - t0) / 1000), tokens: Math.round(text.length / 4), summary: j.summary, steps: v.steps, dropped: v.dropped };
    }));
    saved[e.label] = { label: e.label, stack: e.stack, pieces };
    fs.writeFileSync(outFile, JSON.stringify(saved, null, 1));
  }
})();
