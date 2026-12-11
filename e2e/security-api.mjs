// Test-only HTTP fixture: real browser CORS, preflight and cookie behavior.
// This is NOT a production backend, and intentionally uses an HTTP dev cookie.
import { createServer } from 'node:http';
import { randomUUID } from 'node:crypto';
const FRONT = 'http://127.0.0.1:4200';
const USER = { uuid: '27463fb9-feaf-4a30-a942-35b37ea541d4', username: 'bob_123' };
const PRODUCT = {
    uuid: '4b95dd13-708d-4419-b2e2-c7520a11d1a1',
    seller: USER,
    name: 'Hoodie',
    images: [],
    stock: 10,
    price: 39.95,
    sizes: ['M'],
    colors: ['black'],
};
const events = [];
const sessions = new Set();
function json(res, status, data) {
    res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    res.end(data === undefined ? undefined : JSON.stringify(data));
}
createServer(async (req, res) => {
    const path = new URL(req.url, 'http://127.0.0.1').pathname;
    if (path === '/__events') return json(res, 200, events);
    const origin = req.headers.origin ?? '';
    const session = req.headers.cookie?.match(/(?:^|;\s*)marketplace_dev_session=([^;]+)/)?.[1];
    const csrf = req.headers['x-csrf-protection'] ?? '';
    events.push({
        method: req.method,
        path,
        origin,
        csrf,
        hasCookie: !!session,
        requestedMethod: req.headers['access-control-request-method'] ?? '',
        requestedHeaders: req.headers['access-control-request-headers'] ?? '',
    });
    res.setHeader('Vary', 'Origin');
    if (origin === FRONT) {
        res.setHeader('Access-Control-Allow-Origin', FRONT);
        res.setHeader('Access-Control-Allow-Credentials', 'true');
    }
    if (req.method === 'OPTIONS') {
        if (origin !== FRONT) return json(res, 403, { message: 'Origin denied' });
        res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, DELETE, OPTIONS');
        res.setHeader(
            'Access-Control-Allow-Headers',
            'Content-Type, X-CSRF-Protection, X-XSRF-TOKEN',
        );
        res.setHeader('Access-Control-Max-Age', '0');
        return json(res, 204);
    }
    const mutation = !['GET', 'HEAD'].includes(req.method) || path === '/user/logout';
    if (mutation && (origin !== FRONT || csrf !== '1'))
        return json(res, 403, { message: 'CSRF rejected' });
    if (path === '/health' && req.method === 'GET')
        return json(res, 200, { status: 'All systems operational.' });
    if (path === '/products' && req.method === 'GET') return json(res, 200, [PRODUCT]);
    if (path === '/cart' && req.method === 'GET')
        return sessions.has(session)
            ? json(res, 200, { owner: USER, items: [] })
            : json(res, 404, { message: 'Cart is empty.' });
    if (path === '/user/login' && req.method === 'POST') {
        let body = '';
        for await (const chunk of req) body += chunk;
        try {
            const login = JSON.parse(body);
            if (login.username !== USER.username || login.password !== 'abcdAB123!@')
                return json(res, 401, { message: 'Bad login' });
        } catch {
            return json(res, 400, { message: 'Invalid JSON' });
        }
        if (session) sessions.delete(session);
        const id = randomUUID();
        sessions.add(id);
        res.setHeader(
            'Set-Cookie',
            `marketplace_dev_session=${id}; HttpOnly; SameSite=Lax; Path=/`,
        );
        return json(res, 200, USER);
    }
    if (path === '/user/logout' && req.method === 'GET') {
        if (session) sessions.delete(session);
        res.setHeader(
            'Set-Cookie',
            'marketplace_dev_session=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0',
        );
        return json(res, 200);
    }
    return json(res, 404, { message: 'Not found' });
}).listen(4011, '127.0.0.1');
// Separate origin, but same site: SameSite alone must not be relied on here.
createServer((_req, res) => {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end('<!doctype html><title>Untrusted origin fixture</title>');
}).listen(4012, '127.0.0.1');
