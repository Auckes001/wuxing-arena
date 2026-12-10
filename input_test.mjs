// 鼠标输入专项测试：
// 1) 屏幕坐标 → 世界坐标（含缩放/边距/镜头）
// 2) 准星决定朝向
// 3) 左键按住才开火；不按就不打
// 4) 右键触发近战（带冷却，不会连发）
// 5) 没用过鼠标时退回自动开火（纯键盘也能玩）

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

/* ================= 1. 坐标换算 ================= */
console.log("\n【1】屏幕 → 世界");
run("VIEW = { fit: 0.5, offX: 20, offY: 10, vx0: 300, vy0: 200 }; MOUSE.seen = false;");
const w = run("screenToWorld(60, 40)");
ok("缩放与边距都算对", Math.abs(w.x - 380) < 1e-9 && Math.abs(w.y - 260) < 1e-9,
   `(${w.x}, ${w.y})`);

/* ================= 2. 准星决定朝向 ================= */
console.log("\n【2】准星决定朝向");
run(`
  reset();
  wavePhase = "rest"; waveT = 9999; toSpawn = 0; bossWarn = 0;
  MOUSE.seen = true;
  MOUSE.x = players[0].x + 200; MOUSE.y = players[0].y;
`);
run("update(1/60);");
ok("朝右", Math.abs(run("players[0].dir")) < 1e-6, String(run("players[0].dir")));
run("MOUSE.x = players[0].x; MOUSE.y = players[0].y + 200;");
run("update(1/60);");
ok("朝下", Math.abs(run("players[0].dir") - Math.PI/2) < 1e-6, String(run("players[0].dir")));

/* ================= 3. 左键按住才开火 ================= */
console.log("\n【3】左键按住才开火");
run("MOUSE.held = false; pBullets.length = 0; players[0].atkT = 0;");
run("update(1/60);");
ok("松开左键不打子弹", run("pBullets.length") === 0, String(run("pBullets.length")));
run("MOUSE.held = true; players[0].atkT = 0; update(1/60);");
ok("按住左键打出去", run("pBullets.length") > 0, String(run("pBullets.length")));

/* ================= 4. 右键近战 ================= */
console.log("\n【4】右键近战");
run("running = true; paused = false; MOUSE.seen = true; players[0].meleeT = 0; tryMelee();");
ok("右键触发挥砍", run("players[0].meleeT") > 0, String(run("players[0].meleeT")));
ok("挥砍同时进架势窗口", run("players[0].parryT") > 0);
const cd = run("players[0].meleeT");
run("tryMelee();");
ok("冷却里再点不会连挥", run("players[0].meleeT") <= cd);

/* ================= 5. 纯键盘兜底 ================= */
console.log("\n【5】没用过鼠标时自动开火");
run("MOUSE.seen = false; MOUSE.held = false; pBullets.length = 0; players[0].atkT = 0;");
run("update(1/60);");
ok("没有鼠标也照常射击", run("pBullets.length") > 0, String(run("pBullets.length")));

/* ================= 6. 射速 ================= */
console.log("\n【6】射速");
const interval = run("CFG.P_ATK_INTERVAL");
ok("射击间隔比原来快（< 0.42）", interval < 0.42, String(interval));
ok("差不多 0.3 秒一发", Math.abs(interval - 0.30) < 1e-9, String(interval));

console.log(fails === 0 ? "\n✅ 鼠标输入测试全过" : `\n❌ ${fails} 项没过`);
process.exit(fails === 0 ? 0 : 1);
