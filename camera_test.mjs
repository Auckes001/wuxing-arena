// 镜头与大地图 专项测试：
// 1) 世界比一屏大，镜头被夹在地图内
// 2) 跟随有滞后：人往左跑，镜头落在人右边
// 3) 停下会过冲再拉回（欠阻尼弹簧）
// 4) 双人不会被扯成两半
// 5) 怪刷在镜头外，不会当着你的面凭空出现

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

/* ================= 1. 世界与视口 ================= */
console.log("\n【1】大世界");
ok("世界比一屏大得多",
   run("CFG.WORLD_W >= CFG.VIEW_W * 2 && CFG.WORLD_H >= CFG.VIEW_H * 1.5") === true,
   run("`${CFG.WORLD_W}x${CFG.WORLD_H} / ${CFG.VIEW_W}x${CFG.VIEW_H}`"));
ok("开局镜头在场地中央", run("Math.abs(cam.cx - CFG.WORLD_W/2) < 1 && Math.abs(cam.cy - CFG.WORLD_H/2) < 1"));
ok("玩家在镜头视野内", run("Math.abs(players[0].x - cam.cx) < CFG.VIEW_W/2 && Math.abs(players[0].y - cam.cy) < CFG.VIEW_H/2"));

/* ================= 2. 跟随滞后 ================= */
console.log("\n【2】跟随有滞后");
run(`
  MODE = 1; reset();
  players[0].x = CFG.WORLD_W/2; players[0].y = CFG.WORLD_H/2;
  cam.cx = CFG.WORLD_W/2; cam.cy = CFG.WORLD_H/2; cam.vx = 0; cam.vy = 0;
`);
run(`
  for (let i = 0; i < 60; i++){     // 人匀速往左走 1 秒
    players[0].x -= 200 * (1/60);
    updateCamera(1/60);
  }
`);
const p1 = run("players[0].x"), c1 = run("cam.cx");
ok("镜头跟着往左走了", c1 < run("CFG.WORLD_W/2") - 20, "cam=" + c1.toFixed(1));
ok("但落在人的右边（滞后）", c1 > p1 + 5, "player=" + p1.toFixed(1) + " cam=" + c1.toFixed(1));

/* ================= 3. 停下过冲再拉回 ================= */
console.log("\n【3】停下：冲过头再拉回");
const stopX = run("players[0].x");
const camAtStop = run("cam.cx");
const trace = [];
for (let i = 0; i < 90; i++){
  run("updateCamera(1/60);");
  trace.push(run("cam.cx"));
}
const minAfter = Math.min(...trace);
const final = trace[trace.length - 1];
ok("停下后镜头还在往左滑（过冲）", minAfter < camAtStop - 3,
   "stop=" + camAtStop.toFixed(1) + " min=" + minAfter.toFixed(1));
ok("过冲之后往回走（拉回）", final > minAfter + 2, "min=" + minAfter.toFixed(1) + " final=" + final.toFixed(1));
ok("最终收敛到人身上", Math.abs(final - stopX) < 12, "player=" + stopX.toFixed(1) + " cam=" + final.toFixed(1));
ok("收敛过程不是抖动的（单调回升）",
   trace.slice(trace.indexOf(minAfter)).every((v, i, arr) => i === 0 || v >= arr[i-1] - 0.01));

/* ================= 4. 镜头不出场 ================= */
console.log("\n【4】镜头夹在地图内");
run(`
  players[0].x = 10; players[0].y = 10;
  cam.cx = 3000; cam.cy = 2000; cam.vx = 0; cam.vy = 0;
  for (let i = 0; i < 120; i++) updateCamera(1/60);
`);
ok("左上角时镜头不越界",
   run("cam.cx >= CFG.VIEW_W/2 - 0.01 && cam.cy >= CFG.VIEW_H/2 - 0.01"),
   run("`${cam.cx.toFixed(0)},${cam.cy.toFixed(0)}`"));
run(`
  players[0].x = CFG.WORLD_W - 10; players[0].y = CFG.WORLD_H - 10;
  for (let i = 0; i < 180; i++) updateCamera(1/60);
`);
ok("右下角时镜头不越界",
   run("cam.cx <= CFG.WORLD_W - CFG.VIEW_W/2 + 0.01 && cam.cy <= CFG.WORLD_H - CFG.VIEW_H/2 + 0.01"),
   run("`${cam.cx.toFixed(0)},${cam.cy.toFixed(0)}`"));

/* ================= 5. 镜头跟着唯一角色 ================= */
console.log("\n【5】镜头以角色为目标");
run(`
  reset();
  players[0].x = 900; players[0].y = 700;
  cam.cx = 2000; cam.cy = 1200;
  for (let i = 0; i < 240; i++) updateCamera(1/60);
`);
ok("镜头收敛到角色身上",
   run("Math.abs(cam.cx - players[0].x) < 14 && Math.abs(cam.cy - players[0].y) < 14"),
   run("`cam=${cam.cx.toFixed(0)},${cam.cy.toFixed(0)} p=${players[0].x.toFixed(0)},${players[0].y.toFixed(0)}`"));
ok("只有一名角色", run("players.length") === 1, String(run("players.length")));

/* ================= 6. 刷怪在镜头外 ================= */
console.log("\n【6】怪从镜头外刷");
run("reset(); MODE = 1; reset(); cam.cx = CFG.WORLD_W/2; cam.cy = CFG.WORLD_H/2;");
const spawns = run(`(()=>{
  let minD = 1e9, outside = 0;
  for (let i = 0; i < 60; i++){
    enemies.length = 0;
    spawnEnemy();
    const e = enemies[enemies.length - 1];
    const dx = Math.abs(e.x - cam.cx), dy = Math.abs(e.y - cam.cy);
    const onScreen = dx < CFG.VIEW_W/2 && dy < CFG.VIEW_H/2;
    if (!onScreen) outside++;
    minD = Math.min(minD, Math.hypot(e.x - players[0].x, e.y - players[0].y));
  }
  return { outside, minD };
})()`);
ok("60 次刷怪全在镜头外", spawns.outside === 60, JSON.stringify(spawns));
ok("但离玩家不会太远（<1200）", spawns.minD < 1200, spawns.minD.toFixed(0));

console.log(fails === 0 ? "\n✅ 镜头与大地图测试全过" : `\n❌ ${fails} 项没过`);
process.exit(fails === 0 ? 0 : 1);
