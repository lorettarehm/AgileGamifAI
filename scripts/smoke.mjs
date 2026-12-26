/**
 * Post-deploy smoke test (#148).
 * Usage: npm run smoke [baseUrl]
 *        SMOKE_BASE_URL=https://deploy-preview-123--agile-gamifai.netlify.app npm run smoke
 * Asserts the SPA shell serves at / and the Neon games function answers
 * with a JSON games array. Would have caught the production root 404 (#142).
 */
const base = (process.argv[2] || process.env.SMOKE_BASE_URL || 'https://agile-gamifai.netlify.app').replace(/\/$/, '');

let failures = 0;
const check = (name, ok, detail = '') => {
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
  if (!ok) failures += 1;
};

const root = await fetch(`${base}/`);
const rootBody = await root.text();
check('GET / returns 200', root.status === 200, `status ${root.status}`);
check('GET / serves SPA shell', rootBody.includes('<div id="root">') || rootBody.includes('Agile'));

const games = await fetch(`${base}/.netlify/functions/games`);
check('GET /.netlify/functions/games returns 200', games.status === 200, `status ${games.status}`);
let parsed = null;
try {
  parsed = await games.json();
} catch {
  parsed = null;
}
check('games function returns { games: [] } shape', Array.isArray(parsed?.games));

if (failures > 0) {
  console.error(`Smoke test failed: ${failures} check(s) against ${base}`);
  process.exit(1);
}
console.log(`Smoke test passed against ${base}`);
