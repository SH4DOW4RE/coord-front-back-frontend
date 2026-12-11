// Serve the already-built frontend only. Not an API, reverse proxy, or TLS terminator.
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';
import { securityHeaders } from '../deployment/security-headers.mjs';

const local = process.argv.includes('--local');
const root = resolve('dist/marketplace/browser');
const port = Number(process.env.PORT ?? 4200);
const mime = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8',
    '.mjs': 'text/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.svg': 'image/svg+xml',
    '.png': 'image/png',
    '.ico': 'image/x-icon',
    '.woff2': 'font/woff2',
    '.json': 'application/json',
};
await stat(resolve(root, 'index.html'));
createServer(async (req, res) => {
    for (const [name, value] of Object.entries(securityHeaders({ local })))
        res.setHeader(name, value);
    res.setHeader('Cache-Control', 'no-store');
    if (!['GET', 'HEAD'].includes(req.method)) {
        res.writeHead(405, { Allow: 'GET, HEAD' }).end();
        return;
    }
    try {
        const path = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
        const file = resolve(root, '.' + (path === '/' ? '/index.html' : path));
        const type = mime[extname(file)];
        if (!file.startsWith(root + sep) || !type || !(await stat(file)).isFile()) {
            res.writeHead(404).end();
            return;
        }
        const data = await readFile(file);
        res.writeHead(200, { 'Content-Type': type, 'Content-Length': data.length });
        res.end(req.method === 'HEAD' ? undefined : data);
    } catch {
        res.writeHead(404).end();
    }
}).listen(port, '127.0.0.1', () =>
    console.log(
        `CSP-enabled frontend on http://127.0.0.1:${port} (${local ? 'local preview' : 'production policy'})`,
    ),
);
