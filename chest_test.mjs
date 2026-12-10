// 诅咒宝箱 + 流派成型 专项测试：
// 1) 远征每层刷一个宝箱，选关模式不刷
// 2) 开箱：给一张稀有/传说卡，同时上诅咒（血锁 1）
// 3) 诅咒期间一下就没；杀满 CURSE_KILLS 只解除并回 30% 血
// 4) 同 tag 攒够张数触发成型，且只触发一次
// 5) "亡命徒"的每层多 1 魂火真的算进结算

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

/* ================= 1. 什么时候刷宝箱 ================= */
console.log("\n【1】宝箱生成");
run("localStorage.removeItem('arena_meta_v1'); startRun();");
ok("远征开局就有 1 个宝箱", run("chests.length") === 1, String(run("chests.length")));
ok("宝箱离玩家至少 220", run("Math.hypot(chests[0].x - players[0].x, chests[0].y - players[0].y) >= 220"));
ok("宝箱在地图范围内", run("chests[0].x > 90 && chests[0].x < CFG.WORLD_W - 90 && chests[0].y > 90"));
run("toHub(); startStage(1);");
ok("选关模式不刷宝箱", run("chests.length") === 0, String(run("chests.length")));

/* ================= 2. 开箱 ================= */
console.log("\n【2】开箱的代价与收益");
run("startRun();");
const before = run("Object.values(cardStacks).reduce((a,b)=>a+b,0)");
run("openChest(chests[0], players[0]);");
ok("箱子标记为已开", run("chests[0].opened") === true);
ok("拿到了一张卡", run("Object.values(cardStacks).reduce((a,b)=>a+b,0)") === before + 1);
ok("给的是稀有或传说", run("(()=>{ const id = Object.keys(cardStacks)[0]; return CARDS.find(c=>c.id===id).rarity !== 'common'; })()"));
ok("上诅咒 8 杀", run("players[0].curse") === 8, String(run("players[0].curse")));
ok("血被压到 1", run("players[0].hp") <= 1, String(run("players[0].hp")));

/* ================= 3. 诅咒期间一下就没 ================= */
console.log("\n【3】诅咒期间会被一击带走");
run("players[0].hp = 140;");
run("tickChests(1/60, false);");
ok("每帧把血压回 1", run("players[0].hp") === 1, String(run("players[0].hp")));
run("players[0].hp -= 7; if (players[0].hp <= 0) killPlayer(players[0]);");
ok("挨一刀就倒", run("players[0].dead") === true);
// 复原，后面继续测解除
run("players[0].dead = false; players[0].hp = 1; players[0].curse = 2;");

/* ================= 4. 杀满解除 ================= */
console.log("\n【4】杀满解咒");
run(`
  enemies.length = 0;
  for (let i = 0; i < 3; i++) spawnEnemy();
  for (const e of enemies) e.hp = -1;   // 全部打死
  update(1/60);
`);
ok("诅咒计数被击杀消耗", run("players[0].curse") === 0, String(run("players[0].curse")));
ok("解咒后回 30% 血", run("players[0].hp") > run("players[0].maxHp") * 0.25 &&
                       run("players[0].hp") <= run("players[0].maxHp") * 0.31,
   String(run("players[0].hp")));
ok("解咒后不再被锁血", (run("players[0].hp = 50; tickChests(1/60, false); players[0].hp")) === 50);

/* ================= 5. 成型 ================= */
console.log("\n【5】流派成型");
run("resetCards(); reset();");
run("takeCard(CARDS.find(c=>c.id==='metal')); takeCard(CARDS.find(c=>c.id==='wind'));");
ok("两张 core 还没成型", run("!tagBoons.core"));
run("takeCard(CARDS.find(c=>c.id==='iron'));");
ok("三张 core → 成型", run("!!tagBoons.core"));
ok("五行贯通：全伤害 +8%", Math.abs(run("PEN.multDmg") - 1.08) < 1e-9, String(run("PEN.multDmg")));
run("takeCard(CARDS.find(c=>c.id==='pierce'));");
ok("成型只触发一次", Math.abs(run("PEN.multDmg") - 1.08) < 1e-9, String(run("PEN.multDmg")));

run("resetCards(); reset();");
run("takeCard(CARDS.find(c=>c.id==='fire')); takeCard(CARDS.find(c=>c.id==='fire'));");
ok("火 ×2 还没成型", run("!tagBoons.fire"));
run("takeCard(CARDS.find(c=>c.id==='ember'));");
ok("火 ×3 → 燎原（灼烧 ×2）", run("!!tagBoons.fire") && Math.abs(run("PEN.burnMul") - 3) < 1e-9,
   "burnMul=" + run("PEN.burnMul"));

run("resetCards(); reset();");
run("takeCard(CARDS.find(c=>c.id==='edge')); takeCard(CARDS.find(c=>c.id==='edge'));");
run("takeCard(CARDS.find(c=>c.id==='execute'));");
ok("近战 ×3 → 嗜血", run("!!tagBoons.leech"));

run("resetCards(); reset();");
run("takeCard(CARDS.find(c=>c.id==='hasten')); takeCard(CARDS.find(c=>c.id==='hasten'));");
run("takeCard(CARDS.find(c=>c.id==='chrono'));");
ok("时停 ×3 → 时停冷却 −15%（叠加在两张时之疾上）",
   run("!!tagBoons.time") && Math.abs(run("PEN.tsCdr") - 0.82 * 0.82 * 0.85) < 1e-9,
   "tsCdr=" + run("PEN.tsCdr"));

run("resetCards(); reset();");
run("takeCard(CARDS.find(c=>c.id==='pact')); takeCard(CARDS.find(c=>c.id==='desperate'));");
ok("风险 ×2 → 亡命徒（每层多 1 魂火）", run("!!tagBoons.risk") && run("PEN.cellBonus") === 1,
   "cellBonus=" + run("PEN.cellBonus"));

/* ================= 6. 魂火加成进结算 ================= */
console.log("\n【6】亡命徒的魂火真的进账");
run("localStorage.removeItem('arena_meta_v1'); startRun();");
run("PEN.cellBonus = 1; wave = 10; finishWave();");
const expect = run("CELLS_CLEAR + CELLS_CLEAN + CFG.TIME_DOOR_CELLS + 1");
ok("破层魂火 = 保底 + 无伤 + 限时门 + 1", run("RUN.cells") === expect, run("RUN.cells") + " vs " + expect);

/* ================= 7. 宝箱只给稀有/传说 ================= */
console.log("\n【7】宝箱奖励池");
const rarities = run(`(()=>{
  const out = [];
  for (let i = 0; i < 200; i++){
    resetCards();
    const c = grantRandomCard();
    out.push(c ? c.rarity : "none");
  }
  return out;
})()`);
ok("从不给普通卡", !rarities.includes("common"), JSON.stringify([...new Set(rarities)]));
ok("传说确实会出", rarities.includes("legend"));
ok("不会返回空", !rarities.includes("none"));

console.log(fails === 0 ? "\n✅ 宝箱与成型测试全过" : `\n❌ ${fails} 项没过`);
process.exit(fails === 0 ? 0 : 1);
