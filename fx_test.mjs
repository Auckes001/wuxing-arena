// 特效层专项测试：
// 1) 冲刺残影会出现，也会自己消失（不能泄漏）
// 2) 元素压边会淡出
// 3) 粒子有上限，长跑不会越积越多
// 4) 各种状态下 render() 都不抛错（BOSS / 时停 / 激光 / 残影 / 小地图）

import fs from "node:fs";
import vm from "node:vm";

const SRC = new URL("../index.html", import.meta.url);
const html = fs.readFileSync(SRC, "utf8");
const js = html.match(/<script>([\s\S]*?)<\/script>/)[1];

let fails = 0;
function ok(name, cond, detail){
  if (cond) console.log("  ✅ " + name);
  else { fails++; console.log("  ❌ " + name + (detail ? "  → " + detail : "")); }
}

const ctxStub = new Proxy({}, {
  get(t, k) {
    if (k === "canvas") return { width: 1280, height: 800 };
    if (k === "createRadialGradient" || k === "createLinearGradient")
      return () => ({ addColorStop() {} });
    if (k === "measureText") return () => ({ width: 10 });
    if (["fillStyle","strokeStyle","font","lineWidth","globalAlpha","textAlign",
         "shadowBlur","shadowColor","lineCap","lineJoin","globalCompositeOperation"].includes(k))
      return t[k] ?? "";
    return () => {};
  },
  set(t, k, v) { t[k] = v; return true; },
});

const els = new Map();
function mkEl(id = "") {
  const cls = new Set();
  return {
    id, style: {}, dataset: {}, children: [],
    textContent: "", innerHTML: "", value: "",
    width: 1280, height: 800, disabled: false,
    classList: {
      add(...c) { c.forEach(x => cls.add(x)); },
      remove(...c) { c.forEach(x => cls.delete(x)); },
      toggle(c, on) { (on === undefined ? !cls.has(c) : on) ? cls.add(c) : cls.delete(c); },
      contains(c) { return cls.has(c); },
    },
    appendChild(c) { this.children.push(c); return c; },
    addEventListener() {}, removeEventListener() {},
    querySelector() { return mkEl(); }, querySelectorAll() { return []; },
    getBoundingClientRect() { return { width: 1280, height: 800, left: 0, top: 0 }; },
    getContext() { return ctxStub; },
    focus() {}, click() {}, setAttribute() {},
  };
}
const document = {
  getElementById(id) { if (!els.has(id)) els.set(id, mkEl(id)); return els.get(id); },
  querySelector() { return mkEl(); }, querySelectorAll() { return []; },
  createElement() { return mkEl(); }, addEventListener() {}, body: mkEl(),
};

const store = new Map();
const sandbox = {
  console, document, window: null, devicePixelRatio: 1,
  performance: { now: () => Date.now() },
  requestAnimationFrame: () => 0, cancelAnimationFrame: () => {},
  addEventListener: () => {},
  setTimeout, clearTimeout, setInterval, clearInterval,
  localStorage: {
    getItem: k => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: k => store.delete(k),
  },
  Math, Date, JSON, Object, Array, Number, String, Boolean, Error,
  Float64Array, Float32Array, Map, Set, isFinite, isNaN, parseFloat, parseInt,
};
sandbox.window = sandbox;
sandbox.globalThis = sandbox;

const ctx = vm.createContext(sandbox);
try {
  vm.runInContext(js, ctx, { filename: "arena.js", timeout: 10000 });
} catch (e) {
  console.error("❌ 加载失败:", e.message);
  process.exit(1);
}
const run = code => vm.runInContext(code, ctx);
const step = n => { for (let i = 0; i < n; i++) run("update(1/60);"); };

/* ================= 1. 冲刺残影 ================= */
console.log("\n【1】冲刺残影");
run("MODE = 1; reset(); wavePhase = 'rest'; waveT = 99;");
run("players[0].dashT = 0.16;");
step(3);
ok("冲刺时留下残影", run("trails.length") > 0, String(run("trails.length")));
run("players[0].dashT = 0;");
step(120);
ok("残影会自己消失（不泄漏）", run("trails.length") === 0, String(run("trails.length")));

/* ================= 2. 元素压边 ================= */
console.log("\n【2】元素压边");
run("cam.tint = 0; tintScreen('#ff8844', 0.5);");
ok("压边被点着", Math.abs(run("cam.tint") - 0.5) < 1e-9, String(run("cam.tint")));
step(60);
ok("一秒内淡干净", run("cam.tint") === 0, String(run("cam.tint")));

/* ================= 3. 粒子不泄漏 ================= */
console.log("\n【3】粒子不会越积越多");
run("parts.length = 0; for (let i = 0; i < 200; i++) burst(players[0].x, players[0].y, '#fff', 6, 160);");
const peak = run("parts.length");
ok("主动炸了 1200 颗", peak >= 1000, String(peak));
step(180);
ok("三秒后基本清空", run("parts.length") < 60, String(run("parts.length")));

/* ================= 4. 各种状态渲染不炸 ================= */
console.log("\n【4】渲染压力测试");
const cases = [
  ["普通一帧", "reset(); render();"],
  ["BOSS 在场", "reset(); wave = 10; spawnStageBoss(); render();"],
  ["时停中", "reset(); timeStopT = 2; render();"],
  ["激光 + 回旋刃 + 光球", "reset(); PEN.laser = 1; PEN.boom = 1; PEN.orbit = 3; fireLaser(players[0]); booms.push({x:players[0].x,y:players[0].y,vx:500,vy:0,r:11,t:0,owner:players[0],hits:new Set()}); render();"],
  ["残影 + 小地图 + 宝箱", "reset(); trails.push({x:100,y:100,r:13,color:'#fff',life:.2,max:.26}); chests.push({x:300,y:300,r:17,t:0,opened:false,bob:0}); render();"],
];
for (const [name, code] of cases){
  let err = null;
  try { run(code); } catch (e) { err = e.message; }
  ok(name + " 不抛错", !err, err);
}

/* ================= 5. 小地图 ================= */
console.log("\n【5】小地图");
let miniErr = null;
try { run("reset(); boss = null; drawMinimap();"); } catch (e) { miniErr = e.message; }
ok("空场也能画", !miniErr, miniErr);

console.log(fails === 0 ? "\n✅ 特效层测试全过" : `\n❌ ${fails} 项没过`);
process.exit(fails === 0 ? 0 : 1);
