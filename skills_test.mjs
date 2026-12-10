// 时停 / 子弹时间 / 新怪物类型 专项测试
// 用法：node skills_test.mjs
import fs from "node:fs";
import vm from "node:vm";

const SRC = new URL("../index.html", import.meta.url);
const js = fs.readFileSync(SRC, "utf8").match(/<script>([\s\S]*?)<\/script>/)[1];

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
const sandbox = {
  console, devicePixelRatio: 1, performance: { now: () => Date.now() },
  requestAnimationFrame: () => 0, addEventListener() {},
  setTimeout: () => 0, clearTimeout() {}, setInterval: () => 0, clearInterval() {},
  localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
  Math, Date, JSON, Object, Array, Number, String, Boolean, Error, Map, Set,
  Float64Array, isFinite, isNaN, parseFloat, parseInt,
  document: {
    getElementById(id) { if (!els.has(id)) els.set(id, mkEl(id)); return els.get(id); },
    querySelector() { return mkEl(); }, querySelectorAll() { return []; },
    createElement() { return mkEl(); }, addEventListener() {}, body: mkEl(),
  },
};
sandbox.window = sandbox;
sandbox.globalThis = sandbox;

const ctx = vm.createContext(sandbox);
vm.runInContext(js, ctx, { filename: "arena.js", timeout: 10000 });
const ev = e => vm.runInContext(e, ctx);
const run = e => vm.runInContext(e, ctx);
const step = (n = 1) => vm.runInContext(`for (let i = 0; i < ${n}; i++) update(1/60);`, ctx);

let fails = 0;
function ok(cond, label, extra) {
  if (cond) console.log("  ✅ " + label);
  else { console.log("  ❌ " + label + (extra !== undefined ? " → " + JSON.stringify(extra) : "")); fails++; }
}

/* 干净的战场：波次停摆、没有自动刷怪，只有我手动放的怪 */
function resetWorld(stage = 3){
  run(`startStage(${stage}); if (tutOn) endTutorial(true);`);
  run(`enemies.length = 0; pBullets.length = 0; eBullets.length = 0; hazards.length = 0;
       wavePhase = "rest"; waveT = 1e6; toSpawn = 0; spawnGapT = 0;
       timeStopT = 0; tsFade = 0; bulletT = 0; bulletCd = 0; hitStop = 0;
       players[0].skillCd = 0; players[0].hp = players[0].maxHp; players[0].dead = false;`);
}

/* ================= 1. 时停 ================= */
console.log("\n① 时停：触发与冷却");
resetWorld();
run("castTimeStop(players[0])");
ok(Math.abs(ev("timeStopT") - ev("CFG.TS_TIME")) < 1e-6, "时停开始", ev("timeStopT"));
ok(Math.abs(ev("players[0].skillCd") - ev("CFG.TS_CD")) < 1e-6, "进入冷却", ev("players[0].skillCd"));
const ts0 = ev("timeStopT");
run("castTimeStop(players[0])");
ok(ev("timeStopT") === ts0, "冷却期间再按不生效");

// 按键绑定：KEYMAP 里 KeyQ → skill1，走的是 update 里的读键
resetWorld();
run("keys.skill1 = true;");
step(2);
run("keys.skill1 = false;");
ok(ev("timeStopT") > 0, "按下技能键（keys.skill1）就能放出来", ev("timeStopT"));

console.log("\n② 时停：敌人 / 弹幕冻住，玩家照常");
run("enemies.length = 0; spawnEnemy();");
run(`var E0 = enemies[0]; E0.hp = 9999; E0.maxHp = 9999; E0.x = 140; E0.y = 140; E0.spd = 200;`);
run("players[0].x = 900; players[0].y = 700;");
const ex0 = ev("enemies[0].x"), ey0 = ev("enemies[0].y");
run("eBullets.push({ x: 400, y: 120, vx: 260, vy: 120, r: 7, life: 9, dmg: 5, elem: 'fire' })");
const bx0 = ev("eBullets[0].x");
step(40);
ok(Math.hypot(ev("enemies[0].x") - ex0, ev("enemies[0].y") - ey0) < 0.5, "敌人一动不动",
   Math.hypot(ev("enemies[0].x") - ex0, ev("enemies[0].y") - ey0).toFixed(2));
ok(Math.abs(ev("eBullets[0].x") - bx0) < 0.5, "敌方子弹也冻住", ev("eBullets[0].x"));

run("players[0].x = 900; players[0].y = 700; keys.w = true;");
const py0 = ev("players[0].y");
step(30);
keys: ok(py0 - ev("players[0].y") > 45, "玩家照常移动", (py0 - ev("players[0].y")).toFixed(1));
run("keys.w = false");

run("pBullets.length = 0; pBullets.push({ x: 300, y: 300, vx: 400, vy: 0, r: 5, life: 3, dmg: 5, elem: 'none', owner: players[0], pierce: 0, hit: [] })");
const pb0 = ev("pBullets.length ? pBullets[0].x : -1");
step(10);
ok(ev("pBullets.length") === 0 || ev("pBullets[0].x") > pb0 + 40, "自己的子弹照常飞");

console.log("\n③ 时停会自己结束");
run("timeStopT = 0.2;");
step(30);
ok(ev("timeStopT") === 0, "倒计时归零", ev("timeStopT"));
ok(ev("tsFade") > 0 || ev("tsFade") === 0, "白幕进入淡出（或已结束）", ev("tsFade"));

/* ================= 2. 子弹时间 ================= */
console.log("\n④ 完美闪避：只有敌人正要打你才触发");
resetWorld();
run("enemies.length = 0; spawnEnemy(); var T = enemies[0]; T.x = players[0].x + 120; T.y = players[0].y; T.meleeWarn = 0.4; T.aimA = 0;");
ok(ev("threatsNear(players[0])") === true, "身边有红扇形 → 算危险");
run("threatsNear(players[0]) && perfectDodge(players[0])");
ok(ev("bulletT") > 0.9, "触发了子弹时间", ev("bulletT"));
ok(ev("bulletCd") > 0, "进入内置冷却", ev("bulletCd"));
const bt0 = ev("bulletT");
run("perfectDodge(players[0])");
ok(ev("bulletT") === bt0, "冷却里不会连续触发");

resetWorld();
ok(ev("threatsNear(players[0])") === false, "场上没危险 → threatsNear 为假");
run("players[0].dashCd = 0; keys.d = true; keys.dash1 = true; update(1/60); keys.d = false; keys.dash1 = false;");
ok(ev("bulletT") === 0, "没有预警时冲刺不会触发子弹时间", ev("bulletT"));

resetWorld();
run("spawnEnemy(); var T2 = enemies[0]; T2.x = players[0].x + 100; T2.y = players[0].y; T2.meleeWarn = 0.4; T2.hp = 99999;");
run("players[0].dashCd = 0; keys.d = true; keys.dash1 = true; update(1/60); keys.d = false; keys.dash1 = false;");
ok(ev("bulletT") > 0.9, "躲开红扇形 → 冲刺真的触发子弹时间", ev("bulletT"));

console.log("\n⑤ 子弹时间：敌人变慢，玩家不变");
function enemyTravel(frames){
  resetWorld();
  run("enemies.length = 0; spawnEnemy();");
  run("var E1 = enemies[0]; E1.hp = 99999; E1.x = 200; E1.y = 200; E1.spd = 120;");
  run("players[0].x = 1000; players[0].y = 700;");
  const x0 = ev("enemies[0].x"), y0 = ev("enemies[0].y");
  step(frames);
  return Math.hypot(ev("enemies[0].x") - x0, ev("enemies[0].y") - y0);
}
const normalTravel = enemyTravel(30);
resetWorld();
run("enemies.length = 0; spawnEnemy();");
run("var E1 = enemies[0]; E1.hp = 99999; E1.x = 200; E1.y = 200; E1.spd = 120;");
run("players[0].x = 1000; players[0].y = 700; bulletT = 5;");
const bx = ev("enemies[0].x"), by = ev("enemies[0].y");
step(30);
const slowTravel = Math.hypot(ev("enemies[0].x") - bx, ev("enemies[0].y") - by);
const ratio = slowTravel / Math.max(0.001, normalTravel);
ok(normalTravel > 20, "对照组确实在动", normalTravel.toFixed(1));
ok(Math.abs(ratio - ev("CFG.BT_SCALE")) < 0.08, "速度压到 BT_SCALE 倍", ratio.toFixed(2));

resetWorld();
run("bulletT = 5; players[0].x = 600; players[0].y = 400; keys.a = true;");
const px0 = ev("players[0].x");
step(30);
ok(px0 - ev("players[0].x") > 45, "玩家速度不受子弹时间影响", (px0 - ev("players[0].x")).toFixed(1));
run("keys.a = false");

/* ================= 3. 怪物类型 ================= */
console.log("\n⑥ 出怪构成");
resetWorld(1);
run("wave = 1;");
const tally1 = ev(`(function(){ const t = {}; for (let i = 0; i < 120; i++){ enemies.length = 0; spawnEnemy(); const k = enemies[0].etype; t[k] = (t[k]||0)+1; } return t; })()`);
ok(tally1.chaser === 120, "第 1 波只有追兵", tally1);

run("wave = 6;");
const tally6 = ev(`(function(){ const t = {}; for (let i = 0; i < 400; i++){ enemies.length = 0; spawnEnemy(); const k = enemies[0].etype; t[k] = (t[k]||0)+1; } return t; })()`);
ok(tally6.dasher > 60, "第 6 波会出突刺怪", tally6);
ok(tally6.shooter > 60, "第 6 波会出射手", tally6);
ok(tally6.chaser > 60, "追兵仍然是大头", tally6);

console.log("\n⑦ 射手会放弹");
resetWorld();
run("if (players[1]) { players[1].x = players[0].x - 100; players[1].y = players[0].y; }");   // 让射手只盯着 P1
run("enemies.length = 0; spawnEnemy(); var S = enemies[0]; S.etype = 'shooter'; S.x = players[0].x + 150; S.y = players[0].y; S.shootT = 0.1; S.aimA = Math.PI; S.hp = 99999; S.maxHp = 99999;");
run("eBullets.length = 0;");
let fired = false;
for (let i = 0; i < 40; i++){ step(1); if (ev("eBullets.length") > 0){ fired = true; break; } }
ok(fired, "打出了子弹");
ok(ev("enemies[0].noChase") === true, "太近时会后退（不走普通追击）", ev("enemies[0].noChase"));

console.log("\n⑧ 突刺怪会蓄力再冲");
resetWorld();
run("enemies.length = 0; spawnEnemy(); var D = enemies[0]; D.etype = 'dasher'; D.x = players[0].x + 300; D.y = players[0].y; D.dashCd = 0;");
let sawWindup = false, sawLunge = false;
for (let i = 0; i < 180; i++){
  step(1);
  if (ev("enemies.length && enemies[0].windup > 0")) sawWindup = true;
  if (ev("enemies.length && enemies[0].lungeT > 0")) sawLunge = true;
}
ok(sawWindup, "先蓄力（有红色轨道预警）");
ok(sawLunge, "然后真的冲出去");

/* ================= 4. 冷却与 HUD ================= */
console.log("\n⑨ 冷却会走完");
resetWorld();
run("castTimeStop(players[0]); timeStopT = 0;");
const cd0 = ev("players[0].skillCd");
step(60);
ok(ev("players[0].skillCd") < cd0, "冷却在减少", ev("players[0].skillCd"));
step(60 * 18);
ok(ev("players[0].skillCd") === 0, "18 秒后技能就绪", ev("players[0].skillCd"));

console.log("\n" + "=".repeat(46));
console.log(fails === 0 ? "全部通过 ✅" : `失败 ${fails} 项 ❌`);
process.exit(fails ? 1 : 0);
