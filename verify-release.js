#!/usr/bin/env node
/*
 * فحص بصمات النسخة: كل ملف الموقع بيحمّله بيتقارن sha256 بين المحلي واللايف.
 * بيطلع exit code 1 لو فيه أي فرق — عشان يتشغّل جوه خطوات النشر ومايعديش رفع ناقص.
 *
 * الاستخدام:
 *   node scripts/verify-release.js
 *   node scripts/verify-release.js --base https://mizangold8.github.io/mizan-gold-pro/
 *
 * المصدر بتاع القايمة: ملف sw.js (قايمة SHELL) + الملفات الأساسية دايماً.
 *
 * العنوان الأساسي هو https://mizangold8.github.io/mizan-gold-pro/ — العنوان القديم
 * gold-shop-app بقى صفحة تحويل بس، وممنوع أي فحص عليه (السكربت بيرفضه).
 */
"use strict";
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const ROOT = path.join(__dirname, "..");
const BASE = (function () {
  const i = process.argv.indexOf("--base");
  const v = i > -1 ? process.argv[i + 1] : "https://mizangold8.github.io/mizan-gold-pro/";
  const base = v.endsWith("/") ? v : v + "/";
  if (/^https?:\/\/mizangold8\.github\.io\/gold-shop-app\//.test(base)) {
    console.error("STOP: " + base + " عنوان قديم (صفحة تحويل بس). الفحص على https://mizangold8.github.io/mizan-gold-pro/");
    process.exit(2);
  }
  return base;
})();

const ALWAYS = ["index.html", "sw.js", "version.json", "gold-math.js"];

function shellList() {
  try {
    const sw = fs.readFileSync(path.join(ROOT, "sw.js"), "utf8");
    const m = sw.match(/const SHELL\s*=\s*\[([\s\S]*?)\]/);
    if (!m) return [];
    return (m[1].match(/'([^']+)'|"([^"]+)"/g) || [])
      .map(function (s) { return s.slice(1, -1); })
      .filter(function (s) { return s && s !== "./" && !/^https?:/.test(s); })
      .map(function (s) { return s.replace(/^\.\//, ""); });
  } catch (e) {
    return [];
  }
}

function sha256(buf) {
  return crypto.createHash("sha256").update(buf).digest("hex");
}

async function main() {
  const files = Array.from(new Set(ALWAYS.concat(shellList())));
  let bad = 0, missing = 0;
  console.log("base: " + BASE);
  console.log("file".padEnd(26) + "local".padEnd(14) + "live".padEnd(14) + "result");
  for (const f of files) {
    const localPath = path.join(ROOT, f);
    let localHash = "-";
    if (fs.existsSync(localPath)) localHash = sha256(fs.readFileSync(localPath));
    else { console.log(f.padEnd(26) + "MISSING-LOCAL"); missing++; continue; }
    let liveHash = "-";
    try {
      const res = await fetch(BASE + f + "?cb=" + Date.now(), { cache: "no-store" });
      if (res.ok) liveHash = sha256(Buffer.from(await res.arrayBuffer()));
      else liveHash = "HTTP-" + res.status;
    } catch (e) {
      liveHash = "ERR";
    }
    const ok = localHash === liveHash;
    if (!ok) bad++;
    console.log(
      f.padEnd(26) +
      localHash.slice(0, 12).padEnd(14) +
      String(liveHash).slice(0, 12).padEnd(14) +
      (ok ? "OK" : "MISMATCH")
    );
  }
  console.log("");
  console.log(bad || missing
    ? "FAILED: " + bad + " mismatch, " + missing + " missing local"
    : "ALL MATCH (" + files.length + " files)");
  process.exit(bad || missing ? 1 : 0);
}

main();
