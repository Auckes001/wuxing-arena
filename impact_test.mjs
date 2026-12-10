// 打击感 + 地图专项测试
// 用法：node impact_test.mjs
import fs from "node:fs";
import vm from "node:vm";

const SRC = new URL("../index.html", import.meta.url);
const js = fs.readFileSync(SRC, "utf8").match(/<script>([\s\S]*?)<\/script>/)[1];

/* ---------- Canvas 桩 ---------- */
const ctxStub = new Proxy({}, {
  get(t, k) {
    if (k === "canvas") return { width: 1180, height: 737 };
    if (k === "createRadialGradient" || k === "createLinearGradient")
      return () => ({ addColorStop() {} });
    if (k === "measureText") return () => ({ width: 10 });
    return typeof k === "string" &&
      ["fillStyle","strokeStyle","font","lineWidth","globalAlpha","textAlign","textBaseline",
       "shadowBlur","shadowColor","lineCap","lineJoin"].includes(k) ? (t[k] ?? "") : () => {};
  },
  set(t, k, v) { t[k] = v; return true; },
});

function mkEl(id = "") {
  const cls = new Set();
  return {
    id, style: {}, dataset: {}, children: [], textContent: "", innerHTML: "", value: "",
    width: 1180, height: 737, disabled: false,
    classList: {
      add(...c) { c.forEach(x => cls.add(x)); },
      remove(...c) { c.forEach(x => cls.delete(x)); },
      toggle(c, on) { on === undefined ? (cls.has(c) ? cls.delete(c) : cls.add(c)) : (on ? cls.add(c) : cls.delete(c)); },
      contains(c) { return cls.has(c); },
    },
    appendChild(c) { this.children.push(c); return c; },
    addEventListener() {},
    querySelector() { return mkEl(); },
    querySelectorAll() { return []; },
    getBoundingClientRect() { return { width: 1180, height: 737, left: 0, top: 0 }; },
    getContext() { return ctxStub; },
    focus() {}, click() {}, setAttribute() {},
  };
}

const els = new Map();
const changed = new Set();          // 记录被 createElement 出来的离屏 canvas
const sandbox = {
  console, devicePixelRatio: 1, performance: { now: () => Date.now() },
  requestAnimationFrame: () => 0, addEventListener() {},
  setTimeout: () => 0, clearTimeout() {}, setInterval: () => 0, clearInterval() {},
  localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
  Math, Date, JSON, Object, Array, Number, String, Boolean, Error, Map, Set,
  Float64Array, isFinite, isNaN, parseFloat, parseInt,
  document: {
    getElementById(id) { if (!els.has(id)) els.set(id, mkEl(id)); return els.get(id); },
    querySelector() { return mkEl(); },
    querySelectorAll() { return []; },
    createElement(tag) { const e = mkEl(tag); changed.add(e); return e; },
    addEventListener() {}, body: mkEl(),
  },
};
sandbox.window = sandbox;
sandbox.globalThis = sandbox;

const ctx = vm.createContext(sandbox);
vm.runInContext(js, ctx, { filename: "arena.js", timeout: 10000 });
const ev = e => vm.runInContext(e, ctx);
const run = e => vm.runInContext(e, ctx);

let fails = 0;
function ok(cond, label, extra) {
  if (cond) console.log("  ✅ " + label);
  else { console.log("  ❌ " + label + (extra !== undefined ? " → " + JSON.stringify(extra) : "")); fails++; }
}

/* ================= 1. 辅助函数 ================= */
console.log("\n① 震屏 / 顿帧 / 轻推");
run("cam = { shake:0, shakeA:0, flash:0, punch:0, hurt:0 }; hitStop = 0;");
run("shake(10, 1.2)");
ok(ev("cam.shake") === 10, "shake 设了振幅", ev("cam.shake"));
ok(Math.abs(ev("cam.shakeA") - 1.2) < 1e-6, "记下了冲击方向", ev("cam.shakeA"));
run("shake(4, 3.0)");
ok(ev("cam.shake") === 10, "弱的震屏不覆盖强震屏");
ok(Math.abs(ev("cam.shakeA") - 1.2) < 1e-6, "方向也没被覆盖");
run("shake(14, 0.5)");
ok(ev("cam.shake") === 14 && Math.abs(ev("cam.shakeA") - 0.5) < 1e-6, "更强的震屏会接管方向");

run("addStop(0.05)");
ok(Math.abs(ev("hitStop") - 0.05) < 1e-9, "addStop 写入顿帧", ev("hitStop"));
run("addStop(0.02)");
ok(Math.abs(ev("hitStop") - 0.05) < 1e-9, "更短的顿帧不覆盖（取最大值，不累加）");
run("addStop(0.13)");
ok(Math.abs(ev("hitStop") - 0.13) < 1e-9, "更长的顿帧接管");

run("cam.punch = 0; addPunch(0.4); addPunch(1.0); addPunch(0.2);");
ok(Math.abs(ev("cam.punch") - 1.0) < 1e-9, "镜头轻推取最大值", ev("cam.punch"));
run("addPunch(9)");
ok(ev("cam.punch") <= ev("CFG.PUNCH_MAX"), "轻推有上限", [ev("cam.punch"), ev("CFG.PUNCH_MAX")]);

/* ================= 2. 命中触发 ================= */
console.log("\n② 命中时的打击感触发");
run("startStage(2)");            // 第 2 关，不触发引导
run("enemies.length = 0; pBullets.length = 0; parts.length = 0; texts.length = 0;");
run("hitStop = 0; cam.shake = 0; cam.punch = 0; cam.hurt = 0;");
run("spawnEnemy()");
run("enemies[0].elem = 'wood'; enemies[0].def = 0;");
// 木? 不，克制要选对方被克的：金克木。用金弹打木怪 → ×2
run("players[0].elem = 'metal'; players[0].ammo = 12; players[0].crit = 0;");
run("hitEnemy(enemies[0], players[0], { elem:'metal', dmg: 20, bonusCrit: 0, x: enemies[0].x, y: enemies[0].y, vx: 300, vy: 0 })");
ok(ev("hitStop") > 0.05, "克制命中触发顿帧", ev("hitStop"));
ok(ev("cam.punch") > 0, "克制命中推近镜头", ev("cam.punch"));
ok(Math.abs(ev("cam.shakeA")) < 1e-9, "震屏方向 = 子弹方向（沿 +x，角度 0）", ev("cam.shakeA"));
ok(ev("parts.some(p => p.spark)"), "打出了火花粒子");
ok(ev("parts.filter(p => p.spark).length") >= 5, "火花不止一颗", ev("parts.length"));

console.log("\n③ 小怪被击退，BOSS 不动");
run("enemies[0].kx = 0; enemies[0].ky = 0; enemies[0].kT = 0;");
run("hitEnemy(enemies[0], players[0], { elem:'none', dmg: 20, bonusCrit: 0, x: enemies[0].x, y: enemies[0].y, vx: 300, vy: 0 })");
ok(ev("enemies[0].kx") > 0, "小怪吃到向后的速度", ev("enemies[0].kx"));
ok(ev("enemies[0].kT") > 0, "击退计时开起来了");
run("spawnStageBoss(); const B = enemies[enemies.length-1]; hitEnemy(B, players[0], { elem:'none', dmg: 20, bonusCrit: 0, x: B.x, y: B.y, vx: 300, vy: 0 });");
ok(ev("enemies[enemies.length-1].kx") === 0, "BOSS 不会被推走");

/* ================= 3. 顿帧真的停住了世界 ================= */
console.log("\n④ 顿帧对主循环生效");
run("startStage(2); hitStop = 0;");
let t = ev("last");
const stepReal = (ms, n) => { for (let i = 0; i < n; i++) { t += ms; run("loop(" + t + ")"); } };

const before1 = ev("tNow");
stepReal(16.7, 60);                      // 无顿帧跑 1 秒
const normalAdvance = ev("tNow") - before1;
ok(Math.abs(normalAdvance - 1) < 0.12, "正常跑 60 帧 ≈ 前进 1 秒", normalAdvance.toFixed(3));

run("hitStop = 1.0;");
const before2 = ev("tNow");
stepReal(16.7, 30);                      // 顿帧期间跑 0.5 秒真实时间
const frozenAdvance = ev("tNow") - before2;
ok(frozenAdvance < normalAdvance * 0.5 * 0.25,
   "顿帧期间世界几乎不动（0.5 秒真实时间只前进 " + frozenAdvance.toFixed(3) + " 秒）",
   { normal_half: (normalAdvance * 0.5).toFixed(3), frozen: frozenAdvance.toFixed(3) });
ok(ev("hitStop") > 0.4, "顿帧还在计时中", ev("hitStop"));

run("hitStop = 0;");
const before3 = ev("tNow");
stepReal(16.7, 30);
ok(Math.abs((ev("tNow") - before3) - 0.5) < 0.08, "顿帧结束后恢复正常速度",
   (ev("tNow") - before3).toFixed(3));

/* ================= 4. 地图 ================= */
console.log("\n⑤ 五关地图");
const maps = [];
for (let st = 1; st <= 5; st++) maps.push(ev(`mapCanvas(${st})`));
ok(maps.every(m => m && typeof m === "object"), "五关都能烘焙出地图");
ok(new Set(maps).size === 5, "五关是五张不同的图", new Set(maps).size);
ok(ev("mapCanvas(3)") === ev("mapCanvas(3)"), "同一关第二次直接拿缓存，不重画");
ok(ev("Object.keys(mapCache).length <= 2"), "缓存最多留两张（一张 16MB，不能全留）",
   String(ev("Object.keys(mapCache).length")));
ev("mapCanvas(5)");
ok(ev("!!mapCache[5]"), "刚取过的图在缓存里");
ok(ev("MAPS.length") === 5, "MAPS 配了五套主题");
const kinds = ev("MAPS.map(m => m.kind)");
ok(new Set(kinds).size === 5, "五种不同的画法", kinds);

console.log("\n⑥ 每关渲染一帧");
for (let st = 1; st <= 5; st++) {
  let threw = null;
  try { run(`stage = ${st}; render(); renderHUD();`); }
  catch (e) { threw = e.message; }
  ok(threw === null, `第 ${st} 关渲染不抛错`, threw || undefined);
}

/* ================= 5. 重置 ================= */
console.log("\n⑦ 重开清干净");
run("hitStop = 0.2; cam.hurt = 1; cam.punch = 1.2; shake(20, 1);");
run("reset()");
ok(ev("hitStop") === 0, "顿帧清零");
ok(ev("cam.shake") === 0 && ev("cam.punch") === 0 && ev("cam.hurt") === 0, "镜头状态清零",
   ev("JSON.stringify(cam)"));

console.log("\n" + "=".repeat(46));
console.log(fails === 0 ? "全部通过 ✅" : `失败 ${fails} 项 ❌`);
process.exit(fails ? 1 : 0);
