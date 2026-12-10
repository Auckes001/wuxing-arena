// 冒烟测试：用最小 DOM/Canvas 桩在 Node 里执行整段脚本，
// 捕捉"加载即崩"的运行时错误（语法检查抓不到这类问题）

import fs from "node:fs";
import vm from "node:vm";

const SRC = new URL("../index.html", import.meta.url);
const html = fs.readFileSync(SRC, "utf8");
const js = html.match(/<script>([\s\S]*?)<\/script>/)[1];

/* ---------- Canvas 2D 上下文桩：任何方法都能调 ---------- */
const ctxStub = new Proxy({}, {
  get(t, k) {
    if (k === "canvas") return { width: 1180, height: 737 };
    if (k === "createRadialGradient" || k === "createLinearGradient")
      return () => ({ addColorStop() {} });
    if (k === "measureText") return () => ({ width: 10 });
    if (typeof k === "string") {
      // 属性（fillStyle 等）返回可写值；方法返回空函数
      if (["fillStyle", "strokeStyle", "font", "lineWidth", "globalAlpha",
           "textAlign", "shadowBlur", "shadowColor", "lineCap", "lineJoin"].includes(k))
        return t[k] ?? "";
      return () => {};
    }
    return () => {};
  },
  set(t, k, v) { t[k] = v; return true; },
});

/* ---------- 元素桩 ---------- */
function mkEl(id = "") {
  const el = {
    id,
    style: {},
    dataset: {},
    classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } },
    children: [],
    textContent: "",
    innerHTML: "",
    value: "",
    width: 1180, height: 737,
    disabled: false,
    appendChild(c) { this.children.push(c); return c; },
    addEventListener() {},
    removeEventListener() {},
    querySelector() { return mkEl(); },
    querySelectorAll() { return []; },
    getBoundingClientRect() { return { width: 1180, height: 737, left: 0, top: 0 }; },
    getContext() { return ctxStub; },
    focus() {},
    click() {},
    setAttribute() {},
  };
  return el;
}

const els = new Map();
const document = {
  getElementById(id) {
    if (!els.has(id)) els.set(id, mkEl(id));
    return els.get(id);
  },
  querySelector() { return mkEl(); },
  querySelectorAll() { return []; },
  createElement() { return mkEl(); },
  addEventListener() {},
  body: mkEl(),
};

/* ---------- 全局环境 ---------- */
const sandbox = {
  console,
  document,
  window: null,
  devicePixelRatio: 1,
  performance: { now: () => Date.now() },
  requestAnimationFrame: () => 0,
  cancelAnimationFrame: () => {},
  addEventListener: () => {},
  setTimeout, clearTimeout, setInterval, clearInterval,
  localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
  Math, Date, JSON, Object, Array, Number, String, Boolean, Error,
  Float64Array, Float32Array, Map, Set, isFinite, isNaN, parseFloat, parseInt,
};

sandbox.window = sandbox;
sandbox.globalThis = sandbox;

/* ---------- 执行 ---------- */
const ctx = vm.createContext(sandbox);
try {
  vm.runInContext(js, ctx, { filename: "arena.js", timeout: 10000 });
  console.log("✅ 脚本加载执行成功，没有抛出异常");
} catch (e) {
  console.error("❌ 加载阶段抛错:");
  console.error("   " + e.message);
  const line = (e.stack || "").split("\n").find(l => l.includes("arena.js"));
  if (line) console.error("   " + line.trim());
  process.exit(1);
}

/* ---------- 长跑：覆盖 BOSS、关卡切换 ---------- */
function step(n){
  for (let i = 0; i < n; i++) vm.runInContext("update(1/60);", ctx, { timeout: 5000 });
}
function snap(){
  return vm.runInContext(
    "({wave, wavePhase, stage: stage, enemies: enemies.length, " +
    "hazards: hazards.length, boss: boss ? (boss.stageBoss?'大BOSS':'小BOSS') : null, " +
    "lvl: level, hp: players.map(p=>Math.round(p.hp)), over})", ctx);
}

try {
  // 跑 120 秒游戏时间
  for (let chunk = 0; chunk < 24; chunk++){
    step(300);
    const s = snap();
    if (chunk % 4 === 3) console.log("  t=" + ((chunk+1)*5) + "s", JSON.stringify(s));
    if (s.over) break;
  }
  console.log("✅ 长跑无异常");

  // 直接调用每个关底 BOSS，各跑 3 秒，验证五套招式
  for (let st = 1; st <= 5; st++){
    vm.runInContext(`wave = ${(st-1)*10 + 10}; spawnStageBoss();`, ctx);
    step(180);
    const s = snap();
    console.log(`  ${st} 关 BOSS 跑了 3 秒 →`, s.boss, "hazards=" + s.hazards);
  }
  console.log("✅ 五个关底 BOSS 的招式都没崩");

  // 通关
  vm.runInContext("wave = 10; finishWave();", ctx);
  const v = vm.runInContext("over", ctx);
  console.log("✅ 通关流程:", v ? "触发成功" : "未触发");
} catch (e) {
  console.error("❌ 运行时抛错:");
  console.error("   " + e.message);
  const line = (e.stack || "").split("\n").find(l => l.includes("arena.js"));
  if (line) console.error("   " + line.trim());
  process.exit(1);
}



