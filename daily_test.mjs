// 每日挑战 + 房间因子 专项测试：
// 1) 每日种子：同一天同一串，换一天换一串；档位固定 0
// 2) 一天一次：打完记进存档，当天再点会被拒；第二天恢复
// 3) 房间因子：可复现、五种都会出现、蜂拥/空场改数量、箭雨改构成、精英把守翻倍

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

/* ================= 1. 每日种子 ================= */
console.log("\n【1】每日种子");
const key = run("dayKey()");
ok("日期键是 YYYY-MM-DD", /^\d{4}-\d{2}-\d{2}$/.test(key), key);
ok("同一天同一串", run(`hashSeed("wuxing-${key}")`) === run(`hashSeed("wuxing-${key}")`));
ok("换一天换一串", run(`hashSeed("wuxing-${key}")`) !== run(`hashSeed("wuxing-2099-01-01")`));
ok("种子是 uint32", run(`hashSeed("wuxing-${key}") >= 0 && hashSeed("wuxing-${key}") <= 4294967295`));

run("localStorage.removeItem('arena_meta_v1'); PROFILE = loadProfile(); PROFILE.tier = 3; PROFILE.maxTier = 3;");
run("startDaily();");
ok("每日挑战真的开起来了", run("RUN && RUN.daily === true"));
ok("种子来自日期", run("RUN.seed") === run(`hashSeed("wuxing-${key}")`), String(run("RUN.seed")));
ok("每日固定 0 阶（不吃存档档位）", run("RUN.tier") === 0, String(run("RUN.tier")));

/* ================= 2. 一天一次 ================= */
console.log("\n【2】一天一次");
run("players.forEach(p => { p.hp = 0; p.dead = true; }); killPlayer(players[0]);");
const savedDaily = JSON.parse(store.get("arena_meta_v1")).daily;
ok("打完记进存档", savedDaily && savedDaily.date === key, JSON.stringify(savedDaily));
ok("当天算已挑战", run("dailyDone()") === true);

run("toHub(); startDaily();");
ok("当天再点开不了新局", run("RUN") === null);
ok("也不会偷偷扣东西", JSON.parse(store.get("arena_meta_v1")).daily.date === key);

run("PROFILE.daily = { date: '2000-01-01', depth: 0 };");
ok("第二天恢复可挑战", run("dailyDone()") === false);
run("startDaily();");
ok("新的一天能开", run("RUN && RUN.daily === true"));

/* ================= 3. 房间因子 ================= */
console.log("\n【3】房间因子");
ok("选关模式没有因子", run("(RUN = null, roomMod(1, 0))") === null);
run(`RUN = { seed: 987654321, depth: 1, path: [1], cells: 0, tier: 0, daily: false, over: false, banked: false };`);
ok("同 seed 同位置 → 同因子", run("roomMod(2, 1)") === run("roomMod(2, 1)"));
const mods = run(`(()=>{
  const seen = {};
  for (let s = 1; s <= 5; s++) for (let d = 0; d < 12; d++) seen[roomMod(s, d)] = 1;
  return Object.keys(seen);
})()`);
ok("五种因子都会出现（60 个位置采样）", mods.length === 5, JSON.stringify(mods));

const spawns = run(`(()=>{
  wave = 1; stage = 1;
  RUN.mod = null; startWave(); const base = toSpawn;
  RUN.mod = "horde"; startWave(); const horde = toSpawn;
  RUN.mod = "calm"; startWave(); const calm = toSpawn;
  return { base, horde, calm };
})()`);
ok("蜂拥比基础多 40%", spawns.horde === Math.round(spawns.base * 1.4), JSON.stringify(spawns));
ok("空场比基础少 25%", spawns.calm === Math.round(spawns.base * 0.75), JSON.stringify(spawns));

const comp = run(`(()=>{
  const count = (mod) => {
    RUN.mod = mod; wave = 6; stage = 1;
    let shooter = 0;
    for (let i = 0; i < 600; i++) if (pickEnemyType() === "shooter") shooter++;
    return shooter / 600;
  };
  return { base: count(null), volley: count("volley") };
})()`);
ok("箭雨把射手比例拉高", comp.volley > comp.base + 0.15,
   (comp.base * 100).toFixed(0) + "% → " + (comp.volley * 100).toFixed(0) + "%");

const elites = run(`(()=>{
  const rate = (mod) => {
    RUN.mod = mod; wave = 8; stage = 1;
    let n = 0;
    for (let i = 0; i < 900; i++){
      spawnEnemy();
      const e = enemies[enemies.length - 1];
      if (e && e.elite) n++;
      enemies.length = 0;
    }
    return n / 900;
  };
  return { base: rate(null), guard: rate("guard") };
})()`);
ok("精英把守大致翻倍", elites.guard > elites.base * 1.4,
   (elites.base * 100).toFixed(1) + "% → " + (elites.guard * 100).toFixed(1) + "%");

console.log(fails === 0 ? "\n✅ 每日挑战与房间因子测试全过" : `\n❌ ${fails} 项没过`);
process.exit(fails === 0 ? 0 : 1);
