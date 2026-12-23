// 로컬 실행: node test/serve.mjs → http://localhost:5173
// three를 npm에서 받아 둔 것으로 대신 응답하므로 인터넷이 없어도 돈다.
import http from 'http'; import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const T = { '.html': 'text/html', '.js': 'application/javascript', '.mjs': 'application/javascript', '.png': 'image/png', '.css': 'text/css' };
export const serve = (port = 5173) => new Promise(ok => { const s = http.createServer((q, r) => { let u = decodeURIComponent(q.url.split('?')[0]); if (u === '/') u = '/index.html'; const f = path.join(root, u); if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); } let b = fs.readFileSync(f); if (u.endsWith('.html')) b = String(b).replace(/https:\/\/cdn\.jsdelivr\.net\/npm\/three@[\d.]+\//g, '/node_modules/three/'); r.writeHead(200, { 'content-type': T[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' }); r.end(b); }); s.listen(port, () => ok(s)); });
if (import.meta.url === `file://${process.argv[1]}`) { await serve(); console.log('http://localhost:5173'); }
