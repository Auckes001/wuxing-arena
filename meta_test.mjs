// 元系统与战斗词条专项测试：
// 1) 难度阶：怪物数值随阶上升，通关解锁下一阶，档位可循环
// 2) 限时门：90 秒内清层多给魂火，超时不给
// 3) 精英词条：三种词条都会刷出来，厚甲更肉更硬，爆裂死亡伤玩家，荆棘反伤
// 4) 暂停页构筑面板：能读出当前层数、成型、卡牌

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
  const el = {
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
  return el;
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

/* ================= 1. 难度阶 ================= */
console.log("\n【1】难度阶");
run("localStorage.removeItem('arena_meta_v1'); startRun();");
ok("开局是 0 阶", run("RUN.tier") === 0, String(run("RUN.tier")));
const hp0 = run("(RUN.tier = 0, enemyBaseHp())");
const hp2 = run("(RUN.tier = 2, enemyBaseHp())");
ok("每阶怪更肉（+18%/阶）", Math.abs(hp2 / hp0 - 1.36) < 1e-9, hp0.toFixed(1) + " → " + hp2.toFixed(1));
const at2 = run("(RUN.tier = 2, enemyBaseAtk())");
ok("每阶怪更疼（+12%/阶）", Math.abs(at2 / run("(RUN.tier = 0, enemyBaseAtk())") - 1.24) < 1e-9);

run("RUN.tier = 0; runWin();");
ok("通关解锁下一阶", run("PROFILE.maxTier") === 1, String(run("PROFILE.maxTier")));
ok("并自动切到新难度", run("PROFILE.tier") === 1);
ok("难度写进存档", JSON.parse(store.get("arena_meta_v1")).maxTier === 1);
run("cycleTier();");
ok("档位可以往回切", run("PROFILE.tier") === 0);
run("cycleTier();");
ok("切到顶再绕回来", run("PROFILE.tier") === 1);
run("PROFILE.maxTier = 0; cycleTier();");
ok("没解锁时切不动", run("PROFILE.tier") === 1);
run("PROFILE.maxTier = 1;");

/* ================= 2. 限时门 ================= */
console.log("\n【2】限时门");
run("localStorage.removeItem('arena_meta_v1'); PROFILE = loadProfile(); startRun();");
run("RUN.roomStart = performance.now() - 999999; wave = 10; finishWave();");
ok("超时只给保底 + 无伤", run("RUN.cells") === run("CELLS_CLEAR + CELLS_CLEAN"),
   run("RUN.cells") + " vs " + run("CELLS_CLEAR + CELLS_CLEAN"));
ok("超时不会标记限时门", run("RUN.lastRoom.fast") === false);

run("localStorage.removeItem('arena_meta_v1'); PROFILE = loadProfile(); startRun();");
run("wave = 10; finishWave();");
const fastExpect = run("CELLS_CLEAR + CELLS_CLEAN + CFG.TIME_DOOR_CELLS");
ok("90 秒内清层多给 3 魂火", run("RUN.cells") === fastExpect, run("RUN.cells") + " vs " + fastExpect);
ok("标记为限时门", run("RUN.lastRoom.fast") === true);

/* ================= 3. 精英词条 ================= */
console.log("\n【3】精英词条");
const dist = run(`(()=>{
  const cnt = {};
  wave = 8;
  for (let i = 0; i < 600; i++){
    spawnEnemy();
    const e = enemies[enemies.length - 1];
    if (e && e.elite) cnt[e.affix] = (cnt[e.affix] || 0) + 1;
    enemies.length = 0;
  }
  return cnt;
})()`);
const affixes = Object.keys(dist);
ok("三种词条都会出现", affixes.length === 3, JSON.stringify(dist));
ok("词条都来自 AFFIXES", affixes.every(k => run("Object.keys(AFFIXES)").includes(k)));
console.log("     分布:", JSON.stringify(dist));

run("wave = 8; enemies.length = 0; spawnEnemy(); enemies.length = 0;");
const armored = run(`(()=>{
  wave = 8;
  for (let i = 0; i < 400; i++){
    spawnEnemy();
    const e = enemies[enemies.length - 1];
    enemies.length = 0;
    if (e.affix === "armored") return e;
  }
  return null;
})()`);
ok("厚甲精英确实存在", !!armored);
if (armored){
  ok("厚甲血量是普通精英的 1.4 倍", Math.abs(armored.maxHp / run("enemyBaseHp() * 5") - 1.4) < 1e-9,
     String(armored.maxHp));
}
run("enemies.length = 0;");

/* 爆裂：死亡时伤到附近玩家 */
const boom = run(`(()=>{
  startRun();
  enemies.length = 0;
  const p = players[0];
  p.hp = p.maxHp; p.invul = 0; p.curse = 0;
  spawnEnemy();
  const e = enemies[enemies.length - 1];
  e.x = p.x + 60; e.y = p.y; e.hp = -1; e.affix = "volatile"; e.elite = true;
  const before = p.hp;
  update(1/60);
  return { before, after: p.hp };
})()`);
ok("爆裂精英死亡会伤到附近玩家", boom.after < boom.before, boom.before.toFixed(0) + " → " + boom.after.toFixed(0));

/* 荆棘：近战砍它会被反伤 */
const thorn = run(`(()=>{
  startRun();
  enemies.length = 0;
  const p = players[0];
  p.hp = p.maxHp; p.invul = 0;
  spawnEnemy();
  const e = enemies[enemies.length - 1];
  e.x = p.x + 50; e.y = p.y; e.affix = "thorn"; e.elite = true; e.hp = 99999;
  p.dir = 0;
  const before = p.hp;
  meleeSwing(p);
  return { before, after: p.hp };
})()`);
ok("荆棘精英近战反伤", thorn.after < thorn.before, thorn.before.toFixed(0) + " → " + thorn.after.toFixed(0));

/* 双词条精英：二阶起两条，且不重复 */
console.log("\n【3.5】双词条精英");
run("PROFILE.tier = 2; PROFILE.maxTier = 3; startRun(); RUN.tier = 2; wave = 8; enemies.length = 0;");
const dual = run(`(()=>{
  let one = 0, two = 0, dup = 0;
  for (let i = 0; i < 400; i++){
    spawnEnemy();
    const e = enemies[enemies.length - 1];
    enemies.length = 0;
    if (!e.elite) continue;
    if (e.affixes.length === 2) two++; else one++;
    if (new Set(e.affixes).size !== e.affixes.length) dup++;
  }
  return { one, two, dup };
})()`);
ok("二阶精英都带两条词条", dual.two > 0 && dual.one === 0, JSON.stringify(dual));
ok("两条词条不重复", dual.dup === 0);

run("localStorage.removeItem('arena_meta_v1'); PROFILE = loadProfile(); startRun(); wave = 8; enemies.length = 0;");
const single = run(`(()=>{
  let n = 0, one = 0;
  for (let i = 0; i < 400; i++){
    spawnEnemy();
    const e = enemies[enemies.length - 1];
    enemies.length = 0;
    if (!e.elite) continue;
    n++;
    if (e.affixes.length === 1) one++;
  }
  return { n, one };
})()`);
ok("零阶精英只有一条", single.n > 0 && single.one === single.n, JSON.stringify(single));
ok("hasAffix 兼容手写的 e.affix", run("hasAffix({affix:'thorn'}, 'thorn')") === true &&
                                 run("hasAffix({affixes:['armored','thorn']}, 'thorn')") === true &&
                                 run("hasAffix({affixes:['armored']}, 'thorn')") === false);

/* ================= 4. 暂停页构筑面板 ================= */
console.log("\n【4】构筑面板");
run("localStorage.removeItem('arena_meta_v1'); PROFILE = loadProfile(); startRun();");
run("takeCard(CARDS.find(c=>c.id==='metal')); takeCard(CARDS.find(c=>c.id==='wind')); takeCard(CARDS.find(c=>c.id==='iron'));");
const panel = run("buildSummaryHTML()");
ok("显示层数", panel.includes("1/4"), panel.slice(0, 80));
ok("显示成型", panel.includes("五行贯通"));
ok("显示难度与魂火", panel.includes("难度") && panel.includes("魂火"));
ok("选关模式不显示远征信息", (run("RUN = null; buildSummaryHTML()")).includes("选关模式"));

console.log(fails === 0 ? "\n✅ 元系统与词条测试全过" : `\n❌ ${fails} 项没过`);
process.exit(fails === 0 ? 0 : 1);
