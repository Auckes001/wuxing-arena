// 流程测试：关卡解锁、通关、复活、失败
// 这个 DOM 桩会真的记录 class 和 localStorage，所以能断言界面状态
import fs from "node:fs";
import vm from "node:vm";

const SRC = new URL("../index.html", import.meta.url);
const js = fs.readFileSync(SRC, "utf8").match(/<script>([\s\S]*?)<\/script>/)[1];

/* ---- Canvas 桩 ---- */
const ctxStub = new Proxy({}, {
  get(t, k) {
    if (k === "canvas") return { width: 1180, height: 737 };
    if (k === "createRadialGradient" || k === "createLinearGradient") return () => ({ addColorStop() {} });
    if (k === "measureText") return () => ({ width: 10 });
    return typeof k === "string" && ["fillStyle","strokeStyle","font","lineWidth","globalAlpha","textAlign","shadowBlur","shadowColor","lineCap"].includes(k) ? (t[k] ?? "") : () => {};
  },
  set(t, k, v) { t[k] = v; return true; },
});

/* ---- 会记住状态的元素桩 ---- */
function mkEl(id = "") {
  const cls = new Set();
  return {
    id, style: {}, dataset: {}, children: [], textContent: "", innerHTML: "", value: "",
    width: 1180, height: 737, disabled: false,
    classList: {
      add: c => cls.add(c),
      remove: c => cls.delete(c),
      toggle: (c, on) => { on === undefined ? (cls.has(c) ? cls.delete(c) : cls.add(c)) : (on ? cls.add(c) : cls.delete(c)); },
      contains: c => cls.has(c),
      _set: cls,
    },
    appendChild(c) { this.children.push(c); return c; },
    addEventListener(ev, fn) { (this._ev ||= {})[ev] = fn; },
    querySelector() { return mkEl(); },
    querySelectorAll() { return []; },
    getBoundingClientRect() { return { width: 1180, height: 737, left: 0, top: 0 }; },
    getContext() { return ctxStub; },
    focus() {}, click() {}, setAttribute() {},
  };
}

const els = new Map();
const store = new Map();
const sandbox = {
  console, devicePixelRatio: 1, performance: { now: () => Date.now() },
  requestAnimationFrame: () => 0, addEventListener: () => {},
  setTimeout, clearTimeout, setInterval, clearInterval,
  localStorage: {
    getItem: k => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: k => store.delete(k),
  },
  Math, Date, JSON, Object, Array, Number, String, Boolean, Error, Map, Set,
  Float64Array, isFinite, isNaN, parseFloat, parseInt,
  document: {
    getElementById(id) { if (!els.has(id)) els.set(id, mkEl(id)); return els.get(id); },
    querySelector() { return mkEl(); }, querySelectorAll() { return []; },
    createElement() { return mkEl(); }, addEventListener() {}, body: mkEl(),
  },
};
sandbox.window = sandbox; sandbox.globalThis = sandbox;
const ctx = vm.createContext(sandbox);
vm.runInContext(js, ctx, { filename: "arena.js", timeout: 10000 });

const run = c => vm.runInContext(c, ctx);
const step = n => { for (let i = 0; i < n; i++) run("update(1/60);"); };
const shown = id => els.get(id)?.classList.contains("show") === true;

let pass = 0, fail = 0;
const check = (name, ok, detail = "") => {
  console.log((ok ? "  ✅ " : "  ❌ ") + name + (detail ? "  " + detail : ""));
  ok ? pass++ : fail++;
};

console.log("【1】初始状态：只有第 1 关可选");
check("开局 locked 数为 0", run("cleared") === 0, `cleared=${run("cleared")}`);
check("stage 默认 1", run("stage") === 1);

console.log("\n【2】开始第 1 关");
run("startStage(1);");
check("进入游戏", run("running") === true);
check("关卡 = 1，波次 = 1", run("stage") === 1 && run("wave") === 1);

console.log("\n【3】强制打到第 10 波并刷关底 BOSS");
run(`
  wave = 10; wavePhase = "fight"; toSpawn = 0; spawnGapT = 9e9; bossWarn = 0;
  enemies.length = 0;
  spawnStageBoss();
`);
const bossInfo = run("({n: enemies.length, isStage: !!(boss && boss.stageBoss), hp: Math.round(boss.hp)})");
check("关底 BOSS 已生成", bossInfo.isStage, `HP=${bossInfo.hp}`);

console.log("\n【4】秒掉 BOSS → 应触发通关");
run("boss.hp = 0;");
step(6);   // 让死亡结算 + finishWave 跑完
check("levelClear 触发（over=true）", run("over") === true);
check("祝贺弹窗出现", shown("ovClear"));
check("进度已记录 cleared=1", run("cleared") === 1, `localStorage=${store.get("arena_cleared")}`);

console.log("\n【5】下一关按钮 → 第 2 关");
els.get("btnNext")._ev.click();
check("进入第 2 关", run("stage") === 2 && run("running") === true);
check("波次重置为 1", run("wave") === 1);

console.log("\n【6】返回选关");
run("toSelect();");
check("回到选关界面", shown("ovStart"));
check("第 2 关已选中", run("stage") === 2);

console.log("\n【7】单人：倒下即结束");
run(`
  startStage(2);
  enemies.length = 0; eBullets.length = 0; hazards.length = 0;
  wavePhase = "rest"; waveT = 9999; toSpawn = 0; spawnGapT = 9e9; bossWarn = 0;
  players[0].dead = false; players[0].hp = 1; players[0].invul = 0;
  killPlayer(players[0]);
`);
check("只有一个角色", run("players.length") === 1, String(run("players.length")));
check("倒下 → 直接结束", run("over") === true && run("players[0].dead") === true);
check("失败弹窗出现", shown("ovEnd"));
check("不会进入复活倒计时", run("players[0].respawnT") === 0);

console.log(`\n结果：${pass} 通过 / ${fail} 失败`);
process.exit(fail ? 1 : 0);


