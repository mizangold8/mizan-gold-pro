"use strict";
const { describe, it, before, after } = require("node:test");
const assert = require("node:assert/strict");
const { spawn } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");

const SERVER = path.join(__dirname, "..", "bridge", "server.js");
const PORT = 47899 + Math.floor(Math.random() * 300);

function startBridge() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "gsbridge-"));
  global.__gsImagesDir = path.join(dir, "images");
  return spawn(process.execPath, [SERVER], {
    env: Object.assign({}, process.env, { GS_BRIDGE_PORT: String(PORT), GS_BRIDGE_DATA: dir }),
    stdio: ["ignore", "pipe", "pipe"]
  });
}

function waitReady(ms) {
  const until = Date.now() + ms;
  return (async function loop() {
    while (Date.now() < until) {
      try {
        const r = await fetch("http://127.0.0.1:" + PORT + "/ping");
        if (r.ok) return true;
      } catch (e) {}
      await new Promise((r) => setTimeout(r, 150));
    }
    return false;
  })();
}

describe("جسر ميزان جولد: يخدم البرنامج على الشبكة ويستقبل الصور", () => {
  let proc;
  before(async () => {
    proc = startBridge();
    const ok = await waitReady(8000);
    assert.ok(ok, "الجسر لازم يرد على /ping");
  });
  after(() => {
    try { proc.kill(); } catch (e) {}
  });

  it("/ping بيرجّع مفتاح جهاز ثابت واسم ثابت", async () => {
    const r = await fetch("http://127.0.0.1:" + PORT + "/ping");
    const j = await r.json();
    assert.equal(j.ok, true);
    assert.match(j.device_key, /^[0-9a-f-]{36}$/);
    assert.ok(j.host && j.host.length > 0, "اسم الجهاز لازم يكون موجود");
    assert.equal(j.port, PORT);
  });

  it("بيقدّم البرنامج نفسه من غير سيرفر تاني", async () => {
    const a = await fetch("http://127.0.0.1:" + PORT + "/");
    assert.equal(a.status, 200);
    const html = await a.text();
    assert.ok(html.indexOf("ميزان جولد") > -1, "لازم يرجّع صفحة البرنامج");
    const v = await fetch("http://127.0.0.1:" + PORT + "/version.json");
    assert.equal(v.status, 200);
    const ver = await v.json();
    assert.ok(ver.version, "version.json لازم يتحمّل من الجسر");
  });

  it("بيمنع الخروج بره مجلد البرنامج", async () => {
    const r = await fetch("http://127.0.0.1:" + PORT + "/../../etc/passwd");
    assert.ok(r.status === 403 || r.status === 404, "ممنوع قراءة ملفات بره المجلد");
  });

  it("بيستقبل صورة ويكتبها في فولدر على الكمبيوتر مع بياناتها", async () => {
    const body = Buffer.from("JPEGDATA-TEST");
    const r = await fetch("http://127.0.0.1:" + PORT + "/img?name=item-77.jpg&shop=shop1&item=77&kind=jewelry", { method: "POST", body });
    const j = await r.json();
    assert.equal(j.ok, true);
    const dir = global.__gsImagesDir;
    const day = new Date().toISOString().slice(0, 10);
    const file = path.join(dir, day, j.file);
    assert.ok(fs.existsSync(file), "الصورة لازم تكون اتكتبت في الفولدر");
    const meta = JSON.parse(fs.readFileSync(file + ".json", "utf8"));
    assert.equal(meta.item_id, "77");
    assert.equal(meta.kind, "jewelry");
    assert.ok(meta.device_key, "لازم مفتاح الجهاز في البيانات");
    fs.unlinkSync(file);
    try { fs.unlinkSync(file + ".json"); } catch (e) {}
  });
});

describe("شاشة الصور: فهرس الصور والملف نفسه", () => {
  let proc2;
  before(async () => {
    proc2 = startBridge();
    assert.ok(await waitReady(8000), "الجسر لازم يرد");
  });
  after(() => { try { proc2.kill(); } catch (e) {} });
  it("بيرجّع الصور اللي اتحفظت مع بياناتها", async () => {
    const body = Buffer.from("JPEGDATA-2");
    const up = await fetch("http://127.0.0.1:" + PORT + "/img?name=idx-1.jpg&shop=shopA&item=9&kind=jewelry", { method: "POST", body });
    assert.equal((await up.json()).ok, true);
    const j = await (await fetch("http://127.0.0.1:" + PORT + "/images?shop=shopA&kind=jewelry")).json();
    assert.equal(j.ok, true);
    assert.ok(j.count >= 1, "لازم الصورة تظهر في الفهرس");
    const img = j.images[0];
    assert.ok(img.url.indexOf("/files/") === 0);
    const file = await fetch("http://127.0.0.1:" + PORT + img.url);
    assert.equal(file.status, 200);
    const other = await (await fetch("http://127.0.0.1:" + PORT + "/images?shop=othershop")).json();
    assert.equal(other.count, 0, "فلترة المحل لازم تشتغل");
  });
});

describe("فصل المستندات عن صور المصوغات", () => {
  let proc3;
  before(async () => { proc3 = startBridge(); assert.ok(await waitReady(8000)); });
  after(() => { try { proc3.kill(); } catch (e) {} });
  it("المستندات مش بتظهر في الفهرس العادي، وبتظهر لصاحب المحل بس", async () => {
    const shop = "docshop-" + Date.now();
    await fetch("http://127.0.0.1:" + PORT + "/img?name=j1.jpg&shop=" + shop + "&kind=jewelry", { method: "POST", body: Buffer.from("A") });
    await fetch("http://127.0.0.1:" + PORT + "/img?name=d1.jpg&shop=" + shop + "&kind=document", { method: "POST", body: Buffer.from("B") });
    const plain = await (await fetch("http://127.0.0.1:" + PORT + "/images?shop=" + shop)).json();
    assert.equal(plain.count, 1, "الموظف يشوف صور المصوغات بس");
    const owner = await (await fetch("http://127.0.0.1:" + PORT + "/images?shop=" + shop + "&docs=1")).json();
    assert.equal(owner.count, 2, "صاحب المحل يشوف المستندات كمان");
  });
});

describe("سكانر الموبايل: الكود يوصل للكمبيوتر", () => {
  let proc4;
  before(async () => { proc4 = startBridge(); assert.ok(await waitReady(8000)); });
  after(() => { try { proc4.kill(); } catch (e) {} });
  it("الموبايل يبعت باركود والكمبيوتر يسحبه مرة واحدة", async () => {
    const post = await fetch("http://127.0.0.1:" + PORT + "/scan?shop=s1", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code: "1234567890" }) });
    const pj = await post.json();
    assert.equal(pj.ok, true);
    const first = await (await fetch("http://127.0.0.1:" + PORT + "/scan?since=0&shop=s1")).json();
    assert.equal(first.scan.code, "1234567890");
    const again = await (await fetch("http://127.0.0.1:" + PORT + "/scan?since=" + first.last_id + "&shop=s1")).json();
    assert.equal(again.scan, null, "الكود مايتكررش تاني");
  });
});

describe("صلاحية «سكانر بس»: الرفض من السيرفر", () => {
  let proc5;
  before(async () => { proc5 = startBridge(); assert.ok(await waitReady(8000)); });
  after(() => { try { proc5.kill(); } catch (e) {} });
  it("جهاز من غير الصلاحية مايقدرش يبعت صورة ولا باركود", async () => {
    const allowR = await fetch("http://127.0.0.1:" + PORT + "/allow", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ keys: ["dev-ok"] }) });
    assert.equal(allowR.status, 200, "قايمة السماح لازم تتسجل");
    const denied = await fetch("http://127.0.0.1:" + PORT + "/img?name=x.jpg&key=dev-bad", { method: "POST", body: Buffer.from("Z") });
    assert.equal(denied.status, 403);
    const deniedScan = await fetch("http://127.0.0.1:" + PORT + "/scan?key=dev-bad", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code: "1" }) });
    assert.equal(deniedScan.status, 403);
    const ok = await fetch("http://127.0.0.1:" + PORT + "/img?name=ok.jpg&key=dev-ok", { method: "POST", body: Buffer.from("Z") });
    assert.equal(ok.status, 200);
    const okScan = await fetch("http://127.0.0.1:" + PORT + "/scan?key=dev-ok", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code: "2" }) });
    assert.equal(okScan.status, 200);
  });
});
