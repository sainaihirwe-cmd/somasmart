// Generates docs/API.md from server/src/routes/index.js so the documentation cannot drift from the code.
import fs from 'fs';

const src = fs.readFileSync('server/src/routes/index.js', 'utf8');
const mounts = {};
for (const m of src.matchAll(/router\.use\('([^']+)',\s*(\w+)\)/g)) mounts[m[2]] = m[1];
mounts.router = '';

const ROLE = { STUDENT: 'student', TEACHER: 'teacher', SCHOOL: 'school', ADMIN: 'admin', CM: 'content_manager' };
const rows = [];
// router-level guards like `p.use(protect, authorize(R.STUDENT))` and `ad.use(...)`
const useGuards = {};
for (const m of src.matchAll(/^(\w+)\.use\(([^\n]*)\);/gm)) useGuards[m[1]] = m[2];

const lines = src.split('\n');
for (const line of lines) {
  const m = line.match(/^(\w+)\.(get|post|put|patch|delete)\('([^']*)',\s*(.*)\);\s*$/);
  if (!m) continue;
  const [, rv, method, path, rest] = m;
  const guard = `${useGuards[rv] || ''} ${rest}`;
  const roles = [...guard.matchAll(/authorize\(([^)]*)\)/g)].flatMap((x) => x[1].split(',').map((s) => s.trim()))
    .map((s) => (s.startsWith('...') ? 'teacher/content_manager/admin' : ROLE[s.replace('R.', '')] || s)).filter(Boolean);
  const auth = /protect/.test(guard) ? (roles.length ? roles.join(', ') : 'any logged-in user') : /optionalAuth/.test(guard) ? 'public (optional login)' : 'public';
  const handler = rest.split(',').pop().trim();
  const validated = /validate\(/.test(rest) ? '✔' : '';
  const base = mounts[rv] ?? '';
  rows.push({ section: base.split('/')[1] || 'general', method: method.toUpperCase(), url: `/api${base}${path === '/' ? '' : path}`, auth, validated, handler });
}

const sections = [...new Set(rows.map((r) => r.section))];
let out = `# SomaSmart API reference\n\n> Auto-generated from \`server/src/routes/index.js\` by \`npm run docs:api\` — do not edit by hand.\n\n- Base URL (local): \`http://localhost:5000/api\`\n- Responses: \`{ "success": true, "data": …, "meta": { page, limit, total, pages } }\` or \`{ "success": false, "message": "…", "details": [{ "field", "message" }] }\`\n- Auth: httpOnly cookie \`somasmart_token\` (browser) **or** \`Authorization: Bearer <token>\` (the login response also returns the token for API clients/tests).\n- ✔ = request body is validated with a Zod schema (\`server/src/validators/index.js\`).\n- List endpoints accept \`page\`, \`limit\`, \`sort\` (field name, prefix \`-\` for descending) and endpoint-specific filters.\n\n`;
for (const s of sections) {
  out += `## ${s}\n\n| Method | Path | Access | Validated |\n|---|---|---|---|\n`;
  for (const r of rows.filter((x) => x.section === s)) out += `| ${r.method} | \`${r.url}\` | ${r.auth} | ${r.validated} |\n`;
  out += '\n';
}
fs.writeFileSync('docs/API.md', out);
console.log(`Wrote docs/API.md (${rows.length} endpoints)`);
