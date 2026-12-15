// Fetches openapi.json from a running backend and regenerates the types.
// Usage: BACKEND_URL=http://127.0.0.1:8088 npm run gen:api
// Spec: §2.4 API types
import { writeFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';

const backend = (process.env.BACKEND_URL ?? 'http://127.0.0.1:8088').replace(/\/$/, '');
const res = await fetch(`${backend}/api/v1/openapi.json`, { headers: { accept: 'application/json' } });
if (!res.ok) {
  console.error(`GET ${backend}/api/v1/openapi.json: ${res.status} ${res.statusText}`);
  process.exit(1);
}
const doc = await res.json();
await writeFile('openapi.json', JSON.stringify(doc, null, 2) + '\n');
console.log(`openapi.json: backend ${doc.info?.version}, ${Object.keys(doc.paths ?? {}).length} paths`);
execFileSync('npm', ['run', '--silent', 'gen:api:types'], { stdio: 'inherit' });
