// 专项验证：弹反（原地反向版）
//  A. 敌人在背后 + 子弹从前方来 → 子弹转 180°
//  B. 反向子弹飞回去打 BOSS → BOSS 掉血
//  C. BOSS 近战劈砍时架招 → BOSS 掉血 + 硬直
import fs from "node:fs";
import vm from "node:vm";

const SRC = new URL("../index.html", import.meta.url);
const js = fs.readFileSync(SRC, "utf8").match(/<script>([\s\S]*?)<\/script>/)[1];

const ctxStub = new Proxy({}, {
  get(t, k) {
    if (k === "canvas") return { width: 1180, height: 737 };
    if (k === "createRadialGradient" || k === "createLinearGradient") return () => ({ addColorStop() {} });
    if (k === "measureText") return () => ({ width: 10 });
    return typeof k === "string" && ["fillStyle","strokeStyle","font","lineWidth","globalAlpha","textAlign","shadowBlur","shadowColor"].includes(k) ? (t[k] ?? "") : () => {};
  },
  set(t, k, v) { t[k] = v; return true; },
});
function mkEl(id = "") {
  return { id, style:{}, dataset:{}, classList:{add(){},remove(){},toggle(){},contains(){return false}},
    children:[], textContent:"", innerHTML:"", value:"", width:1180, height:737, disabled:false,
    appendChild(c){ this.children.push(c); return c; }, addEventListener(){}, querySelector(){ return mkEl(); },
    querySelectorAll(){ return []; }, getBoundingClientRect(){ return {width:1180,height:737,left:0,top:0}; },
    getContext(){ return ctxStub; }, focus(){}, click(){}, setAttribute(){} };
}
const els = new Map();
const sandbox = {
  console, devicePixelRatio: 1, performance:{ now: () => Date.now() },
  requestAnimationFrame: () => 0, addEventListener: () => {},
  setTimeout, clearTimeout, setInterval, clearInterval,
  localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
  Math, Date, JSON, Object, Array, Number, String, Boolean, Error, Map, Set,
  Float64Array, isFinite, isNaN, parseFloat, parseInt,
  document: {
    getElementById(id){ if(!els.has(id)) els.set(id, mkEl(id)); return els.get(id); },
    querySelector(){ return mkEl(); }, querySelectorAll(){ return []; },
    createElement(){ return mkEl(); }, addEventListener(){}, body: mkEl(),
  },
};
sandbox.window = sandbox; sandbox.globalThis = sandbox;
const ctx = vm.createContext(sandbox);
vm.runInContext(js, ctx, { filename: "arena.js", timeout: 10000 });

const run = c => vm.runInContext(c, ctx);
const step = n => { for (let i = 0; i < n; i++) run("update(1/60);"); };
run("startStage(1);");

let pass = 0, fail = 0;
const check = (name, ok, detail) => {
  console.log((ok ? "  ✅ " : "  ❌ ") + name + (detail ? "  " + detail : ""));
  ok ? pass++ : fail++;
};

/* 公共初始化：把两个玩家都弄成无敌，避免弹被另一个人吃掉 */
const prep = `
  enemies.length = 0; eBullets.length = 0; pBullets.length = 0;
  wavePhase = "fight"; toSpawn = 0; spawnGapT = 9e9; bossWarn = 0;
  players.forEach(q => { q.dead = false; q.hp = q.maxHp; q.invul = 9999; q.meleeT = 0; q.parryT = 0; });
  const p = players[0];
`;

/* ---------- A：方向反转 ---------- */
run(prep + `
  // 敌人放在背后，逼自动瞄准朝向反方向
  enemies.push({ x: p.x - 340, y: p.y, r: 12, hp: 9999, maxHp: 9999, atk: 1, def: 0,
    crit: 0, critDmg: 1, spd: 0, elem: "metal", elite: false, boss: false,
    touchT: 0, flash: 0, wob: 0, mark: null, markT: 0, burn: null, slow: null });
  // 子弹从正前方 160 像素处飞来（离 P2 也足够远）
  eBullets.push({ x: p.x + 110, y: p.y - 55, vx: -240, vy: 0, r: 6, life: 2, dmg: 30, elem: "fire" });
  window.__p = p;
`);
step(2);
const before = run("({dir: +__p.dir.toFixed(2), vx: eBullets[0].vx, n: eBullets.length, dist: Math.round(Math.hypot(eBullets[0].x-__p.x, eBullets[0].y-__p.y))})");
run("__p.parryT = 0; meleeSwing(__p);");
step(1);
const after = run("({vx: eBullets[0].vx, reflected: !!eBullets[0].reflected, n: eBullets.length})");
console.log(`A. 朝向=${before.dir}（π 表示背对）  弹距=${before.dist}`);
check("子弹原地反向", after.vx > 0 && before.vx < 0, `vx ${before.vx} → ${after.vx}`);
check("被标记 reflected", after.reflected === true);
check("仍是同一颗（没被替换）", after.n === 1);

/* ---------- B：弹回去打 BOSS ---------- */
run(`
  enemies.length = 0; eBullets.length = 0;
  stage = 1; wave = 10;
  spawnStageBoss();
  wavePhase = "fight"; toSpawn = 0; bossWarn = 0;
  players.forEach(q => { q.dead = false; q.hp = q.maxHp; q.invul = 9999; q.meleeT = 0; q.parryT = 0; });
  const bb = boss, pl = players[0];
  bb.x = pl.x + 260; bb.y = pl.y; bb.stagger = 0;
  bb.meleeWarn = 0; bb.rgCd = 999; bb.abCd = 999; bb.shootT = 999; bb.chargeWarn = 0;
  eBullets.length = 0;
  eBullets.push({ x: pl.x + 100, y: pl.y, vx: -260, vy: 0, r: 6, life: 4, dmg: 40, elem: "fire" });
  window.__b = bb; window.__p = pl; window.__hp0 = bb.hp;
`);
run("meleeSwing(__p);");
step(150);
const bres = run("({hp0: Math.round(__hp0), hp: Math.round(__b.hp), remain: eBullets.length})");
console.log("B. BOSS 血量:", bres.hp0, "→", bres.hp);
check("弹回去打中 BOSS 掉血", bres.hp < bres.hp0, `掉 ${bres.hp0 - bres.hp} 血`);
check("命中后子弹消失", bres.remain === 0);

/* ---------- C：BOSS 近战弹反 ---------- */
run(`
  enemies.length = 0; eBullets.length = 0;
  stage = 1; wave = 10;
  spawnStageBoss();
  wavePhase = "fight"; toSpawn = 0; bossWarn = 0;
  players.forEach(q => { q.dead = false; q.hp = q.maxHp; q.invul = 0; q.meleeT = 0; q.parryT = 0; });
  const bc = boss, pc = players[0];
  bc.x = pc.x + 120; bc.y = pc.y;
  bc.meleeWarn = 0.05; bc.meleeAim = Math.PI; bc.stagger = 0;
  bc.rgCd = 999; bc.abCd = 999; bc.shootT = 999; bc.chargeWarn = 0;
  window.__b = bc; window.__p = pc; window.__hp0 = bc.hp;
`);
run("meleeSwing(__p);");
step(8);
const cres = run("({hp0: Math.round(__hp0), hp: Math.round(__b.hp), stagger: +(__b.stagger||0).toFixed(2), php: Math.round(__p.hp)})");
check("近战弹反让 BOSS 掉血", cres.hp < cres.hp0, `掉 ${cres.hp0 - cres.hp} 血`);
check("近战弹反让 BOSS 硬直", cres.stagger > 0, `硬直 ${cres.stagger}s`);
check("玩家没挨这一刀", cres.php === 140, `HP=${cres.php}`);


/* ---------- D：斩击动画每次都要从头播 ---------- */
run(`
  enemies.length = 0; eBullets.length = 0;
  wavePhase = "fight"; toSpawn = 0; bossWarn = 0;
  players.forEach(q => { q.dead = false; q.hp = q.maxHp; q.invul = 9999; q.meleeT = 0; });
  window.__p = players[0];
`);
run("meleeSwing(__p);");
step(20);                                     // 让它播完
const done = run("({prog: +__p.meleeProg.toFixed(2), anim: +__p.meleeAnim.toFixed(2)})");
run("__p.meleeT = 0; meleeSwing(__p);");
const fresh = run("({prog: +__p.meleeProg.toFixed(2), anim: +__p.meleeAnim.toFixed(2)})");
console.log("D. 第一次播完 prog =", done.prog, "→ 再挥一次 prog =", fresh.prog);
check("第二次挥击从头播放", fresh.prog < 0.2 && fresh.anim > 0.9,
  `prog=${fresh.prog}, anim=${fresh.anim}`);
console.log(`\n结果：${pass} 通过 / ${fail} 失败`);
process.exit(fail ? 1 : 0);



