// 属性卡专项测试：
// 1) 卡池结构完整（id 唯一、稀有度合法、每张都有上限）
// 2) 抽卡：同一轮不重复；稀有度按权重出；抽满上限就退出池子
// 3) 卡真的改动数值（近战/破甲/契约/处决/残血增伤）
// 4) 卡加在玩家身上的属性，换层不会丢（这条以前是 bug）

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

/* ================= 1. 卡池结构 ================= */
console.log("\n【1】卡池结构");
const cards = run("CARDS.map(c => ({ id:c.id, tag:c.tag, rarity:c.rarity, max:c.max, hasFn: typeof c.fn === 'function', hasText: !!(c.t && c.d) }))");
ok("31 张卡", cards.length === 31, "实际 " + cards.length);
ok("id 不重复", new Set(cards.map(c => c.id)).size === cards.length);
ok("稀有度合法", cards.every(c => ["common", "rare", "legend"].includes(c.rarity)));
ok("每张都有上限", cards.every(c => c.max >= 1));
ok("每张都有文案和效果", cards.every(c => c.hasFn && c.hasText));
const byRarity = {};
for (const c of cards) byRarity[c.rarity] = (byRarity[c.rarity] || 0) + 1;
ok("三档都有牌", Object.keys(byRarity).length === 3, JSON.stringify(byRarity));
console.log("     分布:", JSON.stringify(byRarity));

/* ================= 2. 抽卡 ================= */
console.log("\n【2】抽卡规则");
run("resetCards();");
const draw3 = run("drawCards(3).map(c => c.id)");
ok("三选一抽 3 张", draw3.length === 3);
ok("同一轮不重复", new Set(draw3).size === 3, JSON.stringify(draw3));
const draw4 = run("drawCards(4).map(c => c.id)");
ok("四选一（卡槽强化）抽 4 张", draw4.length === 4 && new Set(draw4).size === 4);

/* ================= 3. 稀有度权重 ================= */
console.log("\n【3】稀有度分布");
const dist = run(`(()=>{
  const cnt = { common:0, rare:0, legend:0 };
  for (let i = 0; i < 3000; i++){
    resetCards();
    for (const c of drawCards(3)) cnt[c.rarity]++;
  }
  return cnt;
})()`);
const total = dist.common + dist.rare + dist.legend;
const legendPct = dist.legend / total * 100;
ok("普通最多", dist.common > dist.rare, JSON.stringify(dist));
ok("传说最少（3%–15%）", legendPct > 3 && legendPct < 15, legendPct.toFixed(1) + "%");

/* ================= 4. 抽满上限就退出池子 ================= */
console.log("\n【4】上限");
const overstack = run(`(()=>{
  resetCards();
  const times = {};
  for (let round = 0; round < 40; round++){
    const picks = drawCards(3);
    if (!picks.length) break;
    for (const c of picks){ c.fn(); cardStacks[c.id] = (cardStacks[c.id]|0) + 1; times[c.id] = (times[c.id]|0) + 1; }
  }
  return { times, pool: cardPool().length };
})()`);
const caps = run("Object.fromEntries(CARDS.map(c => [c.id, c.max]))");
const over = Object.entries(overstack.times).filter(([id, n]) => n > caps[id]);
ok("没有卡被抽超上限", over.length === 0, JSON.stringify(over));
ok("抽到后面池子会空", overstack.pool === 0, "剩余 " + overstack.pool);
console.log("     抽卡次数:", JSON.stringify(overstack.times));

/* ================= 5. 卡的效果 ================= */
console.log("\n【5】效果真的生效");
run("reset(); resetCards();");
const meleeCd0 = run("PEN.meleeCd");
run("CARDS.find(c=>c.id==='edge').fn();");
ok("连斩：近战冷却 −20%",
   Math.abs(run("PEN.meleeCd") - meleeCd0 * 0.8) < 1e-9, String(run("PEN.meleeCd")));

run("PEN.armorPen = 0;");
run("CARDS.find(c=>c.id==='sunder').fn();");
ok("破甲：无视 15% 防御", Math.abs(run("PEN.armorPen") - 0.15) < 1e-9);

const hpBefore = run("players[0].maxHp");
run("PEN.multHp = 1; PEN.multDmg = 1; CARDS.find(c=>c.id==='pact').fn();");
ok("契约：血上限 −15%", run("players[0].maxHp") < hpBefore, hpBefore + " → " + run("players[0].maxHp"));
ok("契约：伤害 +20%", Math.abs(run("PEN.multDmg") - 1.2) < 1e-9);

run("PEN.execute = 0; CARDS.find(c=>c.id==='execute').fn();");
ok("处决：处决线 25%", run("PEN.execute") === 0.25);
run("CARDS.find(c=>c.id==='desperate').fn();");
ok("险中求胜：残血增伤 50%", run("PEN.dmgLowHp") === 0.5);

/* ================= 6. 伤害乘区 ================= */
console.log("\n【6】伤害乘区");
const dmgBase = run(`(()=>{
  const e = { x:600, y:400, r:12, hp:9999, maxHp:9999, def:40, elem:"metal", mark:null, markT:0, boss:true };
  const p = players[0]; p.crit = 0; p.critDmg = 1.6;
  PEN.armorPen = 0; PEN.dmgLowHp = 0; PEN.dmgTimeStop = 0;
  p.hp = p.maxHp;
  return hitEnemy(e, p, { elem:"none", dmg:100, bonusCrit:0, x:600, y:400 });
})()`);
const dmgPen = run(`(()=>{
  const e = { x:600, y:400, r:12, hp:9999, maxHp:9999, def:40, elem:"metal", mark:null, markT:0, boss:true };
  const p = players[0]; p.crit = 0;
  PEN.armorPen = 0.5;
  return hitEnemy(e, p, { elem:"none", dmg:100, bonusCrit:0, x:600, y:400 });
})()`);
ok("破甲让伤害变高", dmgPen > dmgBase, dmgBase.toFixed(1) + " → " + dmgPen.toFixed(1));

const dmgLow = run(`(()=>{
  const e = { x:600, y:400, r:12, hp:9999, maxHp:9999, def:40, elem:"metal", mark:null, markT:0, boss:true };
  const p = players[0];
  PEN.armorPen = 0; PEN.dmgLowHp = 0.5;
  p.hp = p.maxHp * 0.2;
  return hitEnemy(e, p, { elem:"none", dmg:100, bonusCrit:0, x:600, y:400 });
})()`);
ok("残血 +50%", Math.abs(dmgLow / dmgBase - 1.5) < 0.02, (dmgLow / dmgBase).toFixed(3));

const execHit = run(`(()=>{
  const mkE = () => ({ x:600, y:400, r:12, hp:26, maxHp:100, def:40, elem:"metal", mark:null, markT:0, boss:true });
  const p = players[0];
  PEN.dmgLowHp = 0; p.hp = p.maxHp;
  const e1 = mkE(); PEN.execute = 0;
  hitEnemy(e1, p, { elem:"none", dmg:5, bonusCrit:0, melee:true, x:600, y:400 });
  const e2 = mkE(); PEN.execute = 0.25;
  hitEnemy(e2, p, { elem:"none", dmg:5, bonusCrit:0, melee:true, x:600, y:400 });
  return { noExec: e1.hp, exec: e2.hp };
})()`);
ok("没处决时只是掉血", execHit.noExec > 0, String(execHit.noExec.toFixed(1)));
ok("处决把残血直接抹掉", execHit.exec === 0, String(execHit.exec));

/* ================= 7. 换层不丢玩家属性（回归） ================= */
console.log("\n【7】换层继承玩家属性（曾经的 bug）");
run("localStorage.removeItem('arena_meta_v1'); startRun();");
run("CARDS.find(c=>c.id==='iron').fn();");     // 先叠一张卡，再记下要验证的数值
run("players[0].crit = 0.55; players[0].def = 999; players[0].speed = 321;");
run("wave = 10; finishWave();");
const offer = run("RUN.offers[0]");
run(`chooseRoute(${offer});`);
ok("暴击率跨层保留", Math.abs(run("players[0].crit") - 0.55) < 1e-9, String(run("players[0].crit")));
ok("防御跨层保留", run("players[0].def") === 999, String(run("players[0].def")));
ok("移速跨层保留", Math.abs(run("players[0].speed") - 321) < 1e-9);

/* ================= 8. 联动牌：只在特定状态下生效 ================= */
console.log("\n【8】联动牌");
run("resetCards(); reset(); PEN.emptyDmg = 0; players[0].elem = 'none';");
const mEmpty0 = run("dmgGlobal(players[0])");
run("CARDS.find(c=>c.id==='voidcall').fn();");
const mEmpty1 = run("dmgGlobal(players[0])");
ok("空弦：灰弹时增伤 30%", mEmpty0 === 1 && Math.abs(mEmpty1 - 1.3) < 1e-9, mEmpty0 + " → " + mEmpty1);
run("players[0].elem = 'fire';");
ok("空弦：有弹时不生效", run("dmgGlobal(players[0])") === 1);

run("resetCards(); reset(); PEN.meleeCdCut = 0.35; players[0].skillCd = 10; players[0].dir = 0;");
run("enemies.length = 0; spawnEnemy();");
run("enemies[0].x = players[0].x + 50; enemies[0].y = players[0].y; enemies[0].hp = 99999; enemies[0].def = 0;");
run("meleeSwing(players[0]);");
ok("刃回响：近战命中砍时停 CD", run("players[0].skillCd") <= 10 - 0.3, String(run("players[0].skillCd")));

run("resetCards(); reset(); PEN.burnSpread = 1; enemies.length = 0; spawnEnemy(); spawnEnemy();");
run("enemies[0].x = players[0].x; enemies[0].y = players[0].y; enemies[0].burn = { dps:5, t:3 }; enemies[0].hp = -1;");
run("enemies[1].x = enemies[0].x + 40; enemies[1].y = enemies[0].y; enemies[1].burn = null;");
run("update(1/60);");
ok("蔓延：火焰传到旁边的怪", run("enemies.some(e => e.burn)") === true);

run("resetCards(); reset(); PEN.tsHeal = 0.18; players[0].hp = 10; timeStopT = 0.001;");
run("update(1/60);");
ok("时之馈赠：时停结束回 18% 血", run("players[0].hp") > 10,
   run("players[0].hp").toFixed(1) + " / " + run("players[0].maxHp").toFixed(0));

/* ================= 9. 武器类构筑 ================= */
console.log("\n【9】武器类构筑");
run("resetCards(); reset(); PEN.boom = 1; players[0].boomCd = 0; players[0].dir = 0; enemies.length = 0; spawnEnemy();");
run("enemies[0].x = players[0].x + 200; enemies[0].y = players[0].y; enemies[0].hp = 9999; enemies[0].maxHp = 9999; enemies[0].def = 0;");
const boomStart = run("players[0].x");
run("updateWeapons(players[0], 1/60);");
ok("回旋刃投得出来", run("booms.length") === 1);
const hpBeforeBoom = run("enemies[0].hp");
run("for (let i = 0; i < 90; i++) updateProjectilesExtra(1/60);");
ok("回旋刃去程命中掉血", run("enemies[0].hp") < hpBeforeBoom,
   hpBeforeBoom - run("enemies[0].hp") > 0 ? "掉 " + (hpBeforeBoom - run("enemies[0].hp")).toFixed(0) : "");
ok("回旋刃飞回来了（有回程）", run("booms.length") === 0 || run("booms[0].t") > 0.5);
ok("玩家没被回旋刃带走", Math.abs(run("players[0].x") - boomStart) < 1);

run("reset(); PEN.laser = 1; players[0].laserCd = 0; players[0].dir = 0; enemies.length = 0; spawnEnemy();");
run("enemies[0].x = players[0].x + 300; enemies[0].y = players[0].y + 5; enemies[0].hp = 9999; enemies[0].maxHp = 9999; enemies[0].def = 0;");
const hpBeforeLaser = run("enemies[0].hp");
run("updateWeapons(players[0], 1/60);");
ok("激光开火并留下光束", run("beams.length") === 1);
ok("激光线上敌人掉血", run("enemies[0].hp") < hpBeforeLaser,
   String((hpBeforeLaser - run("enemies[0].hp")).toFixed(0)));
run("enemies.length = 0; spawnEnemy(); enemies[0].x = players[0].x + 900; enemies[0].hp = 9999; enemies[0].maxHp = 9999;");
const farHp = run("enemies[0].hp");
run("players[0].laserCd = 0; updateWeapons(players[0], 1/60);");
ok("激光打不到射程外的敌人", run("enemies[0].hp") === farHp);

run("reset(); PEN.orbit = 1; players[0].orbCd = 0; players[0].orbitA = 0; enemies.length = 0; spawnEnemy();");
run("enemies[0].x = players[0].x + 66; enemies[0].y = players[0].y; enemies[0].hp = 9999; enemies[0].maxHp = 9999; enemies[0].def = 0;");
const hpBeforeOrb = run("enemies[0].hp");
run("updateWeapons(players[0], 1/60);");
ok("环绕光球蹭到就掉血", run("enemies[0].hp") < hpBeforeOrb);

console.log(fails === 0 ? "\n✅ 属性卡测试全过" : `\n❌ ${fails} 项没过`);
process.exit(fails === 0 ? 0 : 1);
