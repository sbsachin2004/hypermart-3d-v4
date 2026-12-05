import 'dotenv/config';
import { validatePresence, trolleyAllowed } from './public/zones.js';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { randomUUID, randomBytes, createHmac, scryptSync, timingSafeEqual } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import { products, sections, mallProducts, mallSections } from './catalog.mjs';
import { razorpayConfigured, createRazorpayOrder, verifyRazorpaySignature } from './lib/payments.mjs';

const root = path.dirname(fileURLToPath(import.meta.url));
const dataPath = process.env.DATA_FILE || path.join(root, 'data', 'store.json');

const initial = () => ({
  products: structuredClone(products),
  mallProducts: structuredClone(mallProducts),
  users: [],
  sessions: {},
  orders: [],
  coupons: [],
  wishlists: {},
  preferences: {},
  advertisements: [
    { id: 'ad-1', slot: 'facade_left', title: 'Fresh Groceries Everyday', subtitle: 'Farm to Shelf Produce', active: true },
    { id: 'ad-2', slot: 'facade_right', title: 'Big Savings Everyday', subtitle: 'Selected Grocery Lines', highlight: '50% OFF', active: true },
  ],
});

const db = fs.existsSync(dataPath) ? JSON.parse(fs.readFileSync(dataPath, 'utf8')) : initial();
db.mallProducts ??= structuredClone(mallProducts);
db.preferences ??= {};
db.advertisements ??= initial().advertisements;
const catalogPool = () => [...db.products, ...(db.mallProducts || [])];

const save = () => {
  fs.mkdirSync(path.dirname(dataPath), { recursive: true });
  fs.writeFileSync(dataPath + '.tmp', JSON.stringify(db, null, 2), { mode: 0o600 });
  fs.renameSync(dataPath + '.tmp', dataPath);
};

const supabaseEnabled = Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY);
const supabase = supabaseEnabled
  ? createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })
  : null;

const BUILD_VERSION = '6.0.0';
const API_VERSION = '6.0';
const adminKey = process.env.ADMIN_KEY || randomBytes(15).toString('hex');
const permitSecret = process.env.SESSION_SECRET || adminKey;
const port = Number(process.env.PORT || 3000);
const host = process.env.HOST || '127.0.0.1';

const signPermit = (id) => createHmac('sha256', permitSecret).update(id).digest('hex');
const verifyPermit = (id, sig) => {
  if (typeof sig !== 'string' || !sig) return false;
  const expected = signPermit(id);
  if (sig.length !== expected.length) return false;
  return timingSafeEqual(Buffer.from(sig), Buffer.from(expected));
};

const json = (res, status, body) => {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'X-HyperMart-Version': BUILD_VERSION,
  });
  res.end(JSON.stringify(body));
};
const fail = (status, msg, extra = null) => { throw Object.assign(new Error(msg), { status, extra }); };

async function body(req) {
  let raw = '';
  for await (const chunk of req) {
    raw += chunk;
    if (raw.length > 100000) fail(413, 'Request too large');
  }
  try {
    return JSON.parse(raw || '{}');
  } catch {
    fail(400, 'Invalid JSON');
  }
}

const token = (req) => req.headers.authorization?.replace(/^Bearer /, '') || '';
function user(req) {
  const session = db.sessions[token(req)];
  return session && session.expires > Date.now() ? db.users.find((u) => u.id === session.id) : null;
}
function requireUser(req) {
  const u = user(req);
  if (!u) fail(401, 'Sign in to continue');
  return u;
}
function requireAdmin(req) {
  const t = token(req);
  if (t.length !== adminKey.length || !timingSafeEqual(Buffer.from(t), Buffer.from(adminKey))) {
    fail(403, 'Invalid admin access key');
  }
}
const safeUser = (u) => ({ id: u.id, email: u.email, name: u.name });
function session(u) {
  const t = randomBytes(32).toString('hex');
  db.sessions[t] = { id: u.id, expires: Date.now() + 7 * 86400000 };
  save();
  return { token: t, user: safeUser(u) };
}
function authenticatePassword(password, salt, hash) {
  const calculated = scryptSync(password, salt, 64);
  return timingSafeEqual(calculated, Buffer.from(hash, 'hex'));
}

export function quote(items, fulfillment, allProducts = catalogPool()) {
  if (!Array.isArray(items) || !items.length || items.length > 100) fail(400, 'Your trolley is empty or invalid');
  if (!['delivery', 'pickup'].includes(fulfillment)) fail(400, 'Invalid fulfillment');
  const seen = new Set();
  const lines = items.map((item) => {
    if (!item || typeof item.id !== 'string' || !Number.isSafeInteger(item.quantity) || item.quantity < 1 || item.quantity > 100 || seen.has(item.id)) {
      fail(400, 'Invalid trolley quantities');
    }
    seen.add(item.id);
    const p = allProducts.find((pr) => pr.id === item.id && pr.active !== false);
    if (!p || p.stock < item.quantity) fail(409, `${p?.name || 'Product'} has insufficient stock`);
    return { id: p.id, name: p.name, unit: p.unit, price: p.price, mrp: p.mrp, quantity: item.quantity, total: p.price * item.quantity };
  });
  const subtotal = lines.reduce((sum, l) => sum + l.total, 0);
  const discount = lines.reduce((sum, l) => sum + (l.mrp - l.price) * l.quantity, 0);
  const delivery = fulfillment === 'delivery' && subtotal < 499 ? 39 : 0;
  return { lines, subtotal, discount, delivery, total: subtotal + delivery, fulfillment };
}

const presence = new Map();
const statuses = ['Placed', 'Confirmed', 'Preparing', 'Ready for pickup', 'Out for delivery', 'Delivered', 'Cancelled'];
const mime = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.glb': 'model/gltf-binary',
  '.gltf': 'model/gltf+json',
  '.hdr': 'application/octet-stream',
  '.bin': 'application/octet-stream',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.wav': 'audio/wav',
  '.ogg': 'audio/ogg',
  '.mp3': 'audio/mpeg',
  '.wasm': 'application/wasm',
};

const vendorMounts = [
  ['/vendor/three/', path.join(root, 'node_modules', 'three')],
  ['/vendor/meshopt/', path.join(root, 'node_modules', 'meshoptimizer')],
  ['/vendor/rapier/', path.join(root, 'node_modules', '@dimforge', 'rapier3d-compat')],
];

function resolveStaticFile(pathname) {
  const decoded = decodeURIComponent(pathname);
  for (const [prefix, dir] of vendorMounts) {
    if (decoded.startsWith(prefix)) {
      const rel = decoded.slice(prefix.length);
      const target = path.resolve(dir, '.' + (rel.startsWith('/') ? rel : '/' + rel));
      if (target.startsWith(dir + path.sep) && fs.existsSync(target) && fs.statSync(target).isFile()) {
        return target;
      }
      return null;
    }
  }
  const pubDir = path.join(root, 'public');
  const file = path.resolve(pubDir, '.' + (decoded === '/' ? '/index.html' : decoded));
  if (file.startsWith(pubDir + path.sep) && fs.existsSync(file) && fs.statSync(file).isFile()) {
    return file;
  }
  return null;
}

async function handle(req, res) {
  const url = new URL(req.url, 'http://localhost');
  const p = url.pathname;
  const m = req.method;
  try {
    if (p === '/api/version' && m === 'GET') {
      return json(res, 200, { buildVersion: BUILD_VERSION, apiVersion: API_VERSION, minClientVersion: '6.0.0' });
    }
    if (p === '/api/presence' && m === 'POST') {
      const b = await body(req);
      const now = Date.now();
      for (const [id, v] of presence) if (now - v.seen > 30 * 60 * 1000) presence.delete(id);
      if (typeof b.id !== 'string' || !/^[-0-9a-f]{36}$/.test(b.id)) {
        fail(400, 'Invalid presence');
      }
      if (b.leave === true) {
        presence.delete(b.id);
        return json(res, 200, { ok: true });
      }
      if (![b.x, b.z, b.yaw].every(Number.isFinite) || Math.abs(b.x) > 165 || b.z < -130 || b.z > 205 || Math.abs(b.yaw) > 1e6) {
        fail(400, 'Invalid presence');
      }
      const prev = presence.get(b.id);
      if ([...presence.values()].filter((v) => now - v.seen <= 4500).length >= 100 && !prev) fail(429, 'Local store is full');
      const floor = [1, 2, 3].includes(b.floor) ? b.floor : 1;
      const seq = Number.isFinite(b.seq) ? b.seq : 0;
      if (prev && seq > 0 && (prev.seq || 0) > seq) {
        return json(res, 200, {
          peers: [...presence.values()].filter((v) => v.id !== b.id && now - v.seen <= 4500).map(({ seen, seq: _s, ...v }) => v),
          trolleyPermit: prev.trolley ? signPermit(b.id) : null,
        });
      }
      const next = { id: b.id, x: b.x, z: b.z, yaw: b.yaw, floor, walking: b.walking === true, trolley: b.trolley === true, seen: now, seq };
      // Stale/restart recovery: if prev was evicted/restarted while client holds a valid HMAC trolleyPermit inside legal bounds
      let violation = null;
      if (!prev && next.trolley && trolleyAllowed(next.x, next.z, floor) && verifyPermit(b.id, b.trolleyPermit)) {
        violation = null;
      } else {
        violation = validatePresence(prev, next);
      }
      if (violation) {
        return json(res, 409, {
          error: violation,
          code: 'PRESENCE_CONFLICT',
          authoritative: prev
            ? { x: prev.x, z: prev.z, floor: prev.floor, trolley: prev.trolley }
            : { x: 0, z: 18.2, floor: 1, trolley: false },
        });
      }
      presence.set(b.id, next);
      return json(res, 200, {
        peers: [...presence.values()].filter((v) => v.id !== b.id && now - v.seen <= 4500).map(({ seen, seq: _s, ...v }) => v),
        trolleyPermit: next.trolley ? signPermit(b.id) : null,
        buildVersion: BUILD_VERSION,
      });
    }
    if (p === '/api/catalog' && m === 'GET') {
      return json(res, 200, {
        products: db.products.filter((pr) => pr.active !== false),
        sections,
        mallProducts: (db.mallProducts || []).filter((pr) => pr.active !== false),
        mallSections,
        onlinePayment: razorpayConfigured(),
        mode: supabaseEnabled ? 'supabase' : 'demo',
        version: BUILD_VERSION,
        apiVersion: API_VERSION,
      });
    }
    if (p === '/api/ads' && m === 'GET') {
      return json(res, 200, { advertisements: db.advertisements.filter((a) => a.active !== false) });
    }
    if (p === '/api/register' && m === 'POST') {
      let { email, password, name } = await body(req);
      email = typeof email === 'string' ? email.trim().toLowerCase() : '';
      if (!/^\S+@\S+\.\S+$/.test(email) || email.length > 200 || typeof password !== 'string' || password.length < 8 || password.length > 128 || typeof name !== 'string' || !name.trim() || name.length > 100) {
        fail(400, 'Enter a valid name, email and password (8–128 characters)');
      }
      if (db.users.some((u) => u.email === email)) fail(409, 'Email already registered');
      const salt = randomBytes(16).toString('hex');
      const u = { id: randomUUID(), email, name: name.trim(), salt, hash: scryptSync(password, salt, 64).toString('hex') };
      db.users.push(u);
      return json(res, 201, session(u));
    }
    if (p === '/api/login' && m === 'POST') {
      const { email, password } = await body(req);
      if (typeof email !== 'string' || typeof password !== 'string' || password.length > 128) fail(400, 'Invalid login');
      const u = db.users.find((usr) => usr.email === email.trim().toLowerCase());
      if (!u || !authenticatePassword(password, u.salt, u.hash)) fail(401, 'Incorrect email or password');
      return json(res, 200, session(u));
    }
    if (p === '/api/logout' && m === 'POST') {
      delete db.sessions[token(req)];
      save();
      return json(res, 200, { ok: true });
    }
    if (p === '/api/me' && m === 'GET') return json(res, 200, safeUser(requireUser(req)));
    if (p === '/api/preferences' && m === 'GET') {
      const u = requireUser(req);
      return json(res, 200, db.preferences[u.id] || {});
    }
    if (p === '/api/preferences' && m === 'POST') {
      const u = requireUser(req);
      const b = await body(req);
      db.preferences[u.id] = { ...(db.preferences[u.id] || {}), ...b };
      save();
      return json(res, 200, db.preferences[u.id]);
    }
    if (p === '/api/quote' && m === 'POST') {
      const b = await body(req);
      return json(res, 200, quote(b.items, b.fulfillment));
    }
    if (p === '/api/payments/razorpay/order' && m === 'POST') {
      const u = requireUser(req);
      const b = await body(req);
      const q = quote(b.items, b.fulfillment || 'pickup');
      const rzpOrder = await createRazorpayOrder({
        amountPaise: q.total * 100,
        receipt: 'HM-' + randomBytes(4).toString('hex').toUpperCase(),
        notes: { userId: u.id },
      });
      return json(res, 201, { order: rzpOrder, keyId: process.env.RAZORPAY_KEY_ID, quote: q });
    }
    if (p === '/api/payments/razorpay/verify' && m === 'POST') {
      requireUser(req);
      if (!razorpayConfigured()) fail(503, 'Razorpay sandbox is not configured');
      const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = await body(req);
      const valid = verifyRazorpaySignature({
        orderId: razorpay_order_id,
        paymentId: razorpay_payment_id,
        signature: razorpay_signature,
      });
      if (!valid) fail(400, 'Invalid Razorpay payment signature');
      return json(res, 200, { verified: true, paymentId: razorpay_payment_id });
    }
    if (p === '/api/orders' && m === 'POST') {
      const u = requireUser(req);
      const b = await body(req);
      if (typeof b.key !== 'string' || b.key.length < 8 || b.key.length > 100) fail(400, 'Missing checkout key');
      const prior = db.orders.find((o) => o.userId === u.id && o.key === b.key);
      if (prior) return json(res, 200, prior);
      let paymentStatus = 'unpaid';
      if (b.payment === 'razorpay') {
        if (!razorpayConfigured()) fail(503, 'Online payment is not configured');
        const ok = verifyRazorpaySignature({
          orderId: b.razorpay_order_id,
          paymentId: b.razorpay_payment_id,
          signature: b.razorpay_signature,
        });
        if (!ok) fail(400, 'Payment verification failed');
        paymentStatus = 'paid';
      } else if (b.payment !== 'cod') {
        fail(503, 'Online payment is not configured');
      }
      if (b.fulfillment === 'delivery' && (typeof b.address !== 'string' || b.address.trim().length < 10 || b.address.length > 500)) {
        fail(400, 'Enter a complete delivery address');
      }
      if (!['09:00–12:00', '12:00–15:00', '15:00–18:00', '18:00–21:00'].includes(b.slot)) fail(400, 'Choose a delivery or pickup slot');
      const q = quote(b.items, b.fulfillment);
      const o = {
        id: 'MW-' + randomBytes(5).toString('hex').toUpperCase(),
        userId: u.id,
        key: b.key,
        createdAt: new Date().toISOString(),
        status: 'Placed',
        payment: b.payment,
        paymentStatus,
        address: b.fulfillment === 'delivery' ? b.address : 'Store pickup',
        slot: b.slot,
        instructions: typeof b.instructions === 'string' ? b.instructions.slice(0, 500) : '',
        ...q,
      };
      for (const l of q.lines) catalogPool().find((pr) => pr.id === l.id).stock -= l.quantity;
      db.orders.push(o);
      save();
      if (supabase) {
        Promise.resolve(supabase.rpc('place_order_atomic', {
          p_user_id: u.id,
          p_checkout_key: b.key,
          p_fulfillment: b.fulfillment,
          p_address: o.address,
          p_items: q.lines.map((l) => ({ sku: catalogPool().find((pr) => pr.id === l.id)?.sku, quantity: l.quantity })),
          p_delivery_fee: q.delivery,
        })).catch(() => {});
      }
      return json(res, 201, o);
    }
    if (p === '/api/orders' && m === 'GET') {
      const u = requireUser(req);
      return json(res, 200, db.orders.filter((o) => o.userId === u.id).reverse());
    }
    if (p === '/api/wishlist' && m === 'GET') {
      const u = requireUser(req);
      return json(res, 200, db.wishlists[u.id] || []);
    }
    if (p === '/api/wishlist' && m === 'POST') {
      const u = requireUser(req);
      const b = await body(req);
      if (!catalogPool().some((pr) => pr.id === b.id)) fail(404, 'Product not found');
      const ids = new Set(db.wishlists[u.id] || []);
      if (ids.has(b.id)) ids.delete(b.id);
      else ids.add(b.id);
      db.wishlists[u.id] = [...ids];
      save();
      return json(res, 200, [...ids]);
    }
    if (p.startsWith('/api/admin/')) {
      requireAdmin(req);
      if (p === '/api/admin/overview' && m === 'GET') {
        return json(res, 200, { products: db.products, orders: db.orders, customers: db.users.map(safeUser), sections, advertisements: db.advertisements });
      }
      if (p === '/api/admin/product' && m === 'PATCH') {
        const b = await body(req);
        const product = db.products.find((pr) => pr.id === b.id);
        if (!product) fail(404, 'Product not found');
        for (const k of ['price', 'mrp', 'stock']) {
          if (!Number.isSafeInteger(b[k]) || b[k] < 0 || b[k] > 1000000) fail(400, 'Invalid price or stock');
        }
        if (b.price > b.mrp) fail(400, 'Price cannot exceed MRP');
        Object.assign(product, { price: b.price, mrp: b.mrp, stock: b.stock, active: b.active !== false });
        save();
        return json(res, 200, product);
      }
      if (p === '/api/admin/order' && m === 'PATCH') {
        const b = await body(req);
        const o = db.orders.find((ord) => ord.id === b.id);
        if (!o || !statuses.includes(b.status)) fail(400, 'Invalid order or status');
        if (['Cancelled', 'Delivered'].includes(o.status) && b.status !== o.status) fail(409, 'Final order status cannot be changed');
        if (b.status === 'Cancelled' && o.status !== 'Cancelled') {
          for (const l of o.lines) { const target = catalogPool().find((pr) => pr.id === l.id); if (target) target.stock += l.quantity; }
        }
        o.status = b.status;
        save();
        return json(res, 200, o);
      }
      if (p === '/api/admin/ad' && m === 'PATCH') {
        const b = await body(req);
        const ad = db.advertisements.find((a) => a.slot === b.slot || a.id === b.id);
        if (!ad) fail(404, 'Advertisement slot not found');
        Object.assign(ad, {
          title: typeof b.title === 'string' ? b.title.slice(0, 100) : ad.title,
          subtitle: typeof b.subtitle === 'string' ? b.subtitle.slice(0, 120) : ad.subtitle,
          active: b.active !== false,
        });
        save();
        return json(res, 200, ad);
      }
    }
    if (p.startsWith('/api/')) return json(res, 404, { error: 'API endpoint not found' });
    if (m !== 'GET' && m !== 'HEAD') return json(res, 405, { error: 'Method not allowed' });
    const file = resolveStaticFile(p);
    if (!file) return json(res, 404, { error: 'Not found' });
    const ext = path.extname(file);
    const compressible = new Set(['.html', '.css', '.js', '.mjs', '.json', '.glb', '.gltf', '.hdr', '.wav', '.svg', '.wasm']);
    const useGzip = m === 'GET' && compressible.has(ext) && /\bgzip\b/i.test(req.headers['accept-encoding'] || '');
    res.writeHead(200, {
      'Content-Type': mime[ext] || 'application/octet-stream',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'no-referrer',
      'Cache-Control': file.includes('assets') || file.includes('vendor') ? 'public, max-age=3600' : 'no-cache',
      ...(useGzip ? { 'Content-Encoding': 'gzip', Vary: 'Accept-Encoding' } : {}),
    });
    if (m === 'HEAD') res.end();
    else if (useGzip) fs.createReadStream(file).pipe(zlib.createGzip({ level: 6 })).pipe(res);
    else fs.createReadStream(file).pipe(res);
  } catch (e) {
    if (!e.status) console.error(e);
    json(res, e.status || 500, { error: e.status ? e.message : 'Internal server error' });
  }
}

export function start() {
  const server = http.createServer(handle);
  server.listen(port, host, () => {
    console.log(`HyperMart 3D v5.0: http://${host}:${port} (${supabaseEnabled ? 'Supabase' : 'Local JSON'} mode)`);
    console.log(`Admin access key: ${adminKey}`);
  });
  return server;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) start();
