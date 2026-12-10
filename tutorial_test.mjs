// 新手引导专项测试：真的走一遍六步，验证每步都要玩家做动作才推进
// 用法：node tutorial_test.mjs
import fs from "node:fs";
import vm from "node:vm";

const SRC = new URL("../index.html", import.meta.url);
const js = fs.readFileSync(SRC, "utf8").match(/<script>([\s\S]*?)<\/script>/)[1];

/* ---------- Canvas 桩 ---------- */
const ctxStub = new Proxy({}, {
  get(t, k) {
    if (k === "canvas") return { width: 1180, height: 737 };
    if (k === "createRadialGradient" || k === "createLinearGradient") return () => ({ addColorStop() {} });
    if (k === "measureText") return () => ({ width: 10 });
    return typeof k === "string" && ["fillStyle","strokeStyle","font","lineWidth","globalAlpha","textAlign",
      "textBaseline","shadowBlur","shadowColor","lineCap","lineJoin"].includes(k) ? (t[k] ?? "") : () => {};
  },
  set(t, k, v) { t[k] = v; return true; },
});

/* ---------- 会记住 class / textContent 的元素桩 ---------- */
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
  // 不用真定时器：否则测试跑完进程还要等几秒才退出
  setTimeout: () => 0, clearTimeout: () => {},
  setInterval: () => 0, clearInterval: () => {},
  localStorage: {
    getItem: k => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: k => store.delete(k),
  },
  Math, Date, JSON, Object, Array, Number, String, Boolean, Error, Map, Set,
  Float64Array, Float32Array, isFinite, isNaN, parseFloat, parseInt,
  document: {
    getElementById(id) { if (!els.has(id)) els.set(id, mkEl(id)); return els.get(id); },
    querySelector() { return mkEl(); },
    querySelectorAll() { return []; },
    createElement() { return mkEl(); },
    addEventListener() {},
    body: mkEl(),
  },
};
sandbox.window = sandbox;
sandbox.globalThis = sandbox;

const ctx = vm.createContext(sandbox);
vm.runInContext(js, ctx, { filename: "arena.js", timeout: 10000 });

const ev = expr => vm.runInContext(expr, ctx);
const step = (n = 1) => vm.runInContext(`for (let i = 0; i < ${n}; i++) update(1/60);`, ctx);
/* 一直跑到 expr 为真（最多 max 帧），返回用了几帧 */
function until(expr, max = 600) {
  for (let i = 0; i < max; i++) {
    if (ev(expr)) return i;
    step(1);
  }
  return ev(expr) ? max : -1;
}

let fails = 0, guard = 0;
function ok(cond, label, extra) {
  if (cond) { console.log("  ✅ " + label); }
  else { console.log("  ❌ " + label + (extra !== undefined ? " → " + JSON.stringify(extra) : "")); fails++; }
}

/* ================= 1. 第一次进第 1 关：引导自动开始 ================= */
console.log("\n① 首次进入第 1 关");
ev("startStage(1)");
ok(ev("tutOn") === true, "引导自动开始");
ok(ev("tutI") === 0, "停在第一步（移动）");
ok(ev("enemies.length") === 3, "放了三只慢速假人", ev("enemies.map(e=>e.elem)"));
ok(ev("enemies.every(e => e.tut)") === true, "假人带 tut 标记");
ok(ev("waveT") > 1000, "波次停摆（waveT 很大）", ev("waveT"));
ok(ev("running") === true, "游戏在跑");
ok(ev('document.getElementById("tutBar").classList.contains("show")') === true, "引导条已显示");
ok((ev('document.getElementById("tutBody").textContent') || "").length > 6, "引导正文已写入");

/* ================= 2. 移动 ================= */
console.log("\n② 移动 step");
step(10);
ok(ev("tutI") === 0, "不走就不推进（只站 10 帧）");
ev("keys.w = true");
step(40);
ok(ev("tutMove") > 60, "累计移动距离在涨", Math.round(ev("tutMove")));
ok(ev("tutI") === 0, "走得还不够时不会硬推", ev("tutMove"));
const moveFrames = until("tutI >= 1");
ev("keys.w = false");
ok(moveFrames >= 0, "走够了自动进下一步", ev("tutI"));

/* ================= 3. 命中 ================= */
console.log("\n③ 命中 step");
ok(ev("tutI") === 1, "当前在命中这一步", ev("tutI"));
const hitFrames = until("tutI >= 2", 900);
ok(hitFrames >= 0, "打中之后进下一步", ev("tutI"));

/* ================= 4. 属性球 ================= */
console.log("\n④ 属性球 step");
ok(ev("tutI") === 2, "当前在属性球这一步", ev("tutI"));
ok(ev("tutOrb") !== null, "教学球已生成");
const orbElem = ev("tutOrb && tutOrb.elem");
ok(orbElem === "wood", "教学球是木属性", orbElem);
ok(ev('document.getElementById("tutBody").textContent').includes("属性球"), "文案提到了属性球");
ev("players[0].x = tutOrb.x; players[0].y = tutOrb.y;");
step(2);
ok(ev("players[0].elem") === "wood", "捡到后属性变成木", ev("players[0].elem"));
ok(ev("players[0].ammo") >= 10, "补满 12 发", ev("players[0].ammo"));
guard = 0;
while (ev("tutI") === 2 && guard++ < 120) step(1);
ok(ev("tutI") === 3, "进入克制 step", ev("tutI"));

/* ================= 5. 克制 ================= */
console.log("\n⑤ 克制 step");
ok(ev("tutTarget") !== null, "生成了克制靶子");
const tElem = ev("tutTarget && tutTarget.elem");
ok(tElem === "water", "木克水：靶子是水属性", tElem);
ok(ev("enemies.filter(e => e.tut).length") === 1, "场上只剩这一个靶子", ev("enemies.length"));
const body5 = ev('document.getElementById("tutBody").textContent');
ok(body5.includes("木") && body5.includes("水"), "文案说清了「木克水」", body5.slice(0, 40));
// 用两发木弹打死它（木打水 ×2）
ev("tutTarget.hp = 0");
step(1);
ok(ev("tutFlags.counter") === true, "靶子死了 → 计入完成");
guard = 0;
while (ev("tutI") === 3 && guard++ < 120) step(1);
ok(ev("tutI") === 4, "进入近战 step", ev("tutI"));

/* ================= 6. 近战 / 冲刺 ================= */
console.log("\n⑥ 近战 step");
step(30);
ok(ev("tutI") === 4, "不按键就不推进", ev("tutI"));
ev("keys.melee1 = true");
step(2);
ev("keys.melee1 = false");
ok(ev("tutFlags.melee") === true, "按 F → 近战标记");
guard = 0;
while (ev("tutI") === 4 && guard++ < 120) step(1);
ok(ev("tutI") === 5, "进入冲刺 step", ev("tutI"));

console.log("\n⑦ 冲刺 step");
step(30);
ok(ev("tutI") === 5, "不按键就不推进", ev("tutI"));
ev("keys.a = true; keys.dash1 = true;");
step(3);
ev("keys.a = false; keys.dash1 = false;");
ok(ev("tutFlags.dash") === true, "按空格+方向 → 冲刺标记");

/* ================= 7. 收尾 ================= */
console.log("\n⑧ 引导结束");
guard = 0;
while (ev("tutOn") && guard++ < 200) step(1);
ok(ev("tutOn") === false, "引导结束");
ok(ev("tutSeen") === true, "记为已看过");
ok(store.get("arena_tut") === "1", "写进 localStorage");
ok(ev("enemies.every(e => !e.tut)") === true, "教学假人被清掉", ev("enemies.length"));
ok(ev('document.getElementById("tutBar").classList.contains("show")') === false, "引导条收起");
ok(ev("wavePhase") === "rest" && ev("waveT") < 3, "波次恢复倒计时", [ev("wavePhase"), ev("waveT")]);

console.log("\n⑨ 引导之后正常开波");
guard = 0;
while (ev("wavePhase") !== "fight" && guard++ < 400) step(1);
ok(ev("wavePhase") === "fight", "第 1 波开打");
ok(ev("wave") === 1, "从第 1 波开始", ev("wave"));
step(120);
ok(ev("over") === false, "跑两秒没崩");

/* ================= 8. 第二次进关不再弹引导 ================= */
console.log("\n⑩ 再见 / 跳过 / 其它关卡");
ev('document.getElementById("ovStart").classList.add("show")');
ev("startStage(1)");
ok(ev("tutOn") === false, "第二次进第 1 关不再引导");
ok(ev("waveT") < 3, "直接按正常波次倒计时", ev("waveT"));

ev("tutSeen = false");
ev("startStage(1)");
ok(ev("tutOn") === true, "GM「重看引导」能重新开始");
ev("endTutorial(true)");
ok(ev("tutOn") === false && ev("tutSeen") === true, "跳过也会记标记");

ev("startStage(2)");
ok(ev("tutOn") === false, "第 2 关不会触发引导");

/* ================= 9. 情境提示 ================= */
console.log("\n⑪ 情境提示");
ev("startStage(1); tutSeen = true;");
ev("hint('weak', '被克测试');");
ok(ev('document.getElementById("hintBar").classList.contains("show")') === true, "提示条能弹出");
ok(ev('document.getElementById("hintBar").textContent') === "被克测试", "文案写进去了");
ev("hint('weak', '第二条');");
ok(ev('document.getElementById("hintBar").textContent') === "被克测试", "同一句在冷却期内不重复刷");

console.log("\n" + "=".repeat(46));
console.log(fails === 0 ? "全部通过 ✅" : `失败 ${fails} 项 ❌`);
process.exit(fails ? 1 : 0);
