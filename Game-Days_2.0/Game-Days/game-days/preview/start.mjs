// Launch the complete local preview with Node 24, without frontend dependencies.
import './server.mjs';
import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const dir = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(dir, '../frontend/dist');
const port = Number(process.env.GD_FRONT_PORT) || 5173;
const apiPort = Number(process.env.GD_PORT) || 8787;
const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.glb': 'model/gltf-binary',
};
http
  .createServer(async (req, res) => {
    if (req.url.startsWith('/api/')) {
      const proxy = http.request(
        { host: '127.0.0.1', port: apiPort, path: req.url, method: req.method, headers: req.headers },
        (upstream) => {
          res.writeHead(upstream.statusCode, upstream.headers);
          upstream.pipe(res);
        },
      );
      proxy.on('error', () => {
        res.writeHead(503, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'API indisponible.' }));
      });
      req.pipe(proxy);
      return;
    }
    try {
      let pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
      if (pathname === '/') pathname = '/index.html';
      const file = path.resolve(root, '.' + pathname);
      if (!file.startsWith(root + path.sep) || !(await stat(file)).isFile()) throw Error('not found');
      const body = await readFile(file);
      res.writeHead(200, {
        'Content-Type': types[path.extname(file)] || 'application/octet-stream',
        'X-Content-Type-Options': 'nosniff',
        'Cache-Control': path.extname(file) === '.html' ? 'no-store' : 'no-cache',
      });
      res.end(body);
    } catch {
      res.writeHead(404);
      res.end('Page introuvable');
    }
  })
  .listen(port, '127.0.0.1', () => console.log('Game Day : http://127.0.0.1:' + port));
