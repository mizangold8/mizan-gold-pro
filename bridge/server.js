#!/usr/bin/env node
/* جسر ميزان جولد — بيقدّم البرنامج على شبكة المحل ويستقبل صور القطع ويكتبها في فولدر على الكمبيوتر.
   مفيش أي إعدادات ولا رسائل للمستخدم: بيشتغل لوحده، والاسم ثابت (مفتاح جهاز محفوظ) مش عنوان الشبكة. */
'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');

const PORT = Number(process.env.GS_BRIDGE_PORT || 47821);
const IS_PKG = typeof process.pkg !== 'undefined';
/* لو اتحوّل لبرنامج ويندوز: البرنامج وملفاته في فولدر app جنب الملف التنفيذي */
const ROOT = IS_PKG ? path.join(path.dirname(process.execPath), 'app') : path.resolve(__dirname, '..');
const DATA = process.env.GS_BRIDGE_DATA || path.join(__dirname, 'data');
const IMAGES = path.join(DATA, 'images');
const KEYFILE = path.join(DATA, 'bridge.key');
const STATEFILE = path.join(DATA, 'bridge.json');

fs.mkdirSync(IMAGES, { recursive: true });

/* مفتاح ثابت للجهاز: بيتولد مرة واحدة ويفضل زي ما هو مهما اتغير عنوان الشبكة */
function deviceKey() {
  try {
    const k = fs.readFileSync(KEYFILE, 'utf8').trim();
    if (k) return k;
  } catch (e) {}
  const k = crypto.randomUUID();
  fs.writeFileSync(KEYFILE, k, 'utf8');
  return k;
}
const DEVICE_KEY = deviceKey();
const ALLOWFILE = path.join(DATA, 'allowed.json');
const SCANS = [];
let SCAN_SEQ = 1;

/* اسم ثابت للجهاز على الشبكة: اسم الكمبيوتر نفسه، من غير أي مسافات أو رموز */
function hostName() {
  const h = String(os.hostname() || 'goldshop').toLowerCase().replace(/[^a-z0-9-]/g, '-');
  return h || 'goldshop';
}
const HOST = hostName();

function lanAddresses() {
  const out = [];
  const nets = os.networkInterfaces();
  Object.keys(nets).forEach((name) => {
    (nets[name] || []).forEach((ni) => {
      if (ni.family === 'IPv4' && !ni.internal) out.push(ni.address);
    });
  });
  return out;
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.css': 'text/css; charset=utf-8'
};

function send(res, code, body, type) {
  res.writeHead(code, {
    'Content-Type': type || 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': '*',
    'Access-Control-Allow-Methods': 'GET,POST,OPTIONS'
  });
  res.end(body);
}

/* الأجهزة المسموح لها تبعت صور/باركود — الكمبيوتر بيبعت القايمة للجسر، والرفض من السيرفر نفسه */
function allowedKeys() {
  try { return JSON.parse(fs.readFileSync(ALLOWFILE, 'utf8')) || []; } catch (e) { return null; }
}
function isAllowed(key) {
  const list = allowedKeys();
  if (list === null) return true; /* لسه محدش بعت قايمة: مفيش رفض */
  if (!key) return false;
  return list.indexOf(String(key)) > -1;
}

function safeName(name) {
  const base = String(name || '').replace(/[\\/:*?"<>|\r\n]/g, '_').trim();
  return base || ('image-' + Date.now() + '.jpg');
}

function saveImage(body, name, meta) {
  const day = new Date().toISOString().slice(0, 10);
  const dir = path.join(IMAGES, day);
  fs.mkdirSync(dir, { recursive: true });
  let file = safeName(name);
  let full = path.join(dir, file);
  let i = 1;
  while (fs.existsSync(full)) {
    const ext = path.extname(file);
    full = path.join(dir, path.basename(file, ext) + '-' + i + ext);
    i++;
  }
  fs.writeFileSync(full, body);
  try {
    fs.writeFileSync(full + '.json', JSON.stringify(Object.assign({ saved_at: new Date().toISOString(), device_key: DEVICE_KEY }, meta || {}), null, 1), 'utf8');
  } catch (e) {}
  return full;
}

function readBody(req, limitBytes) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (c) => {
      size += c.length;
      if (size > (limitBytes || 25 * 1024 * 1024)) { reject(new Error('too_large')); req.destroy(); return; }
      chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

/* تسجيل حالة الجسر لآخر مرة شغّل فيها — عشان البرنامج يعرف إن الكمبيوتر موجود من غير ما يسأل حد */
function writeState() {
  const state = { device_key: DEVICE_KEY, host: HOST, port: PORT, addresses: lanAddresses(), updated_at: new Date().toISOString() };
  try { fs.writeFileSync(STATEFILE, JSON.stringify(state, null, 1), 'utf8'); } catch (e) {}
  return state;
}
setInterval(writeState, 60 * 1000);

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://' + (req.headers.host || 'localhost'));
  const p = url.pathname;

  if (req.method === 'OPTIONS') return send(res, 204, '');

  /* نبض الجسر: البرنامج بيسأل عليه لوحده */
  if (p === '/ping') {
    return send(res, 200, JSON.stringify({ ok: true, host: HOST, port: PORT, device_key: DEVICE_KEY, images: IMAGES }));
  }

  /* استقبال صورة من الموبايل */
  if (p === '/img' && req.method === 'POST') {
    if (!isAllowed(url.searchParams.get('key'))) return send(res, 403, JSON.stringify({ ok: false, error: 'not_allowed' }));
    try {
      const body = await readBody(req);
      const name = url.searchParams.get('name') || ('img-' + Date.now() + '.jpg');
      const meta = {
        shop_id: url.searchParams.get('shop') || '',
        item_id: url.searchParams.get('item') || '',
        kind: url.searchParams.get('kind') || 'jewelry',
        from: url.searchParams.get('from') || ''
      };
      const full = saveImage(body, name, meta);
      return send(res, 200, JSON.stringify({ ok: true, file: path.basename(full) }));
    } catch (e) {
      return send(res, 400, JSON.stringify({ ok: false, error: String(e && e.message || e) }));
    }
  }

  /* فهرس الصور: البرنامج بيعرض منه شاشة الصور */
  if (p === '/images' && req.method === 'GET') {
    const shop = url.searchParams.get('shop') || '';
    const kind = url.searchParams.get('kind') || '';
    /* المستندات الورقية مش بتظهر غير لما صاحب المحل يطلبها */
    const allowDocs = url.searchParams.get('docs') === '1';
    const out = [];
    try {
      const days = fs.readdirSync(IMAGES).sort().reverse().slice(0, 60);
      days.forEach((day) => {
        const dir = path.join(IMAGES, day);
        if (!fs.statSync(dir).isDirectory()) return;
        fs.readdirSync(dir).forEach((f) => {
          if (/[.]json$/i.test(f)) return;
          let meta = {};
          try { meta = JSON.parse(fs.readFileSync(path.join(dir, f + '.json'), 'utf8')); } catch (e) {}
          if (shop && meta.shop_id && meta.shop_id !== shop) return;
          const mk = meta.kind || 'jewelry';
          if (!allowDocs && mk === 'document') return;
          if (kind && mk !== kind) return;
          out.push({ file: f, day: day, url: '/files/' + day + '/' + encodeURIComponent(f), item_id: meta.item_id || '', kind: meta.kind || '', at: meta.saved_at || '' });
        });
      });
    } catch (e) {}
    out.sort(function (a, b) { return String(b.at).localeCompare(String(a.at)); });
    return send(res, 200, JSON.stringify({ ok: true, count: out.length, images: out.slice(0, 500) }));
  }

  /* الصورة نفسها */
  if (p.indexOf('/files/') === 0 && req.method === 'GET') {
    const rel = decodeURIComponent(p.slice('/files/'.length));
    const file = path.join(IMAGES, path.normalize(rel));
    if (!file.startsWith(IMAGES)) return send(res, 403, JSON.stringify({ ok: false }));
    return fs.readFile(file, (err, data) => {
      if (err) return send(res, 404, JSON.stringify({ ok: false }));
      send(res, 200, data, 'image/jpeg');
    });
  }

  /* الكمبيوتر بيبعت قايمة الأجهزة اللي معاها صلاحية «سكانر بس» */
  if (p === '/allow' && req.method === 'POST') {
    try {
      const body = await readBody(req, 64 * 1024);
      let keys = [];
      try { keys = (JSON.parse(body.toString('utf8')) || {}).keys || []; } catch (e) { keys = []; }
      keys = (Array.isArray(keys) ? keys : []).map(function (k) { return String(k); }).slice(0, 200);
      fs.writeFileSync(ALLOWFILE, JSON.stringify(keys), 'utf8');
      return send(res, 200, JSON.stringify({ ok: true, count: keys.length }));
    } catch (e) { return send(res, 400, JSON.stringify({ ok: false })); }
  }

  /* سكانر الموبايل: الموبايل بيبعت الباركود، والكمبيوتر بيسحب آخر كود */
  if (p === '/scan' && req.method === 'POST') {
    if (!isAllowed(url.searchParams.get('key'))) return send(res, 403, JSON.stringify({ ok: false, error: 'not_allowed' }));
    try {
      const body = await readBody(req, 4096);
      let code = '';
      try { code = (JSON.parse(body.toString('utf8')) || {}).code || ''; } catch (e) { code = url.searchParams.get('code') || ''; }
      code = String(code || '').trim().slice(0, 64);
      if (!code) return send(res, 400, JSON.stringify({ ok: false, error: 'no_code' }));
      SCANS.push({ code: code, shop: url.searchParams.get('shop') || '', at: Date.now(), id: SCAN_SEQ++ });
      if (SCANS.length > 50) SCANS.shift();
      return send(res, 200, JSON.stringify({ ok: true, id: SCAN_SEQ - 1 }));
    } catch (e) { return send(res, 400, JSON.stringify({ ok: false })); }
  }
  if (p === '/scan' && req.method === 'GET') {
    const since = Number(url.searchParams.get('since') || 0);
    const shop = url.searchParams.get('shop') || '';
    const fresh = SCANS.filter(function (x) { return x.id > since && (!shop || !x.shop || x.shop === shop); });
    const last = fresh.length ? fresh[fresh.length - 1] : null;
    return send(res, 200, JSON.stringify({ ok: true, scan: last, last_id: SCAN_SEQ - 1 }));
  }

  /* تقديم البرنامج نفسه على الشبكة المحلية */
  let rel = p === '/' ? '/index.html' : p;
  const file = path.join(ROOT, path.normalize(rel).replace(/^([/\\])+/, ''));
  if (!file.startsWith(ROOT)) return send(res, 403, JSON.stringify({ ok: false }));
  fs.readFile(file, (err, data) => {
    if (err) return send(res, 404, JSON.stringify({ ok: false, error: 'not_found' }), 'application/json; charset=utf-8');
    send(res, 200, data, MIME[path.extname(file).toLowerCase()] || 'application/octet-stream');
  });
});

server.listen(PORT, '0.0.0.0', () => {
  const st = writeState();
  /* سطر واحد في اللوج للتشخيص بس — مفيش أي واجهة للمستخدم */
  console.log('goldshop-bridge ' + st.device_key + ' http://' + HOST + '.local:' + PORT + ' ips=' + st.addresses.join(','));
});
