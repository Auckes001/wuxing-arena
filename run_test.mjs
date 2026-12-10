// 远征（肉鸽）专项测试：
// 1) 一局能开起来，路线种子可复现
// 2) 破一层 → 选路线 → 构筑（PEN/等级/属性）真的被带过去
// 3) 死亡：只清 RUN，魂火进 PROFILE，永久强化买得到、存得住
// 4) 通关：四层全破后走 runWin，魂火同样结算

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

/* ---------- Canvas 桩 ---------- */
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

/* ---------- DOM 桩：classList 要真的能查，不然测不出「弹窗有没有弹」 ---------- */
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
  querySelector() { return mkEl(); },
  querySelectorAll() { return []; },
  createElement() { return mkEl(); },
  addEventListener() {},
  body: mkEl(),
};

/* ---------- localStorage 桩：要能存能读，才能验「存档真的写进去了」 ---------- */
const store = new Map();
const localStorage = {
  getItem: k => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: k => store.delete(k),
};

const sandbox = {
  console, document, window: null, devicePixelRatio: 1,
  performance: { now: () => Date.now() },
  requestAnimationFrame: () => 0, cancelAnimationFrame: () => {},
  addEventListener: () => {},
  setTimeout, clearTimeout, setInterval, clearInterval,
  localStorage, Math, Date, JSON, Object, Array, Number, String, Boolean, Error,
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
const shown = id => document.getElementById(id).classList.contains("show");

/* ================= 1. 开局 ================= */
console.log("\n【1】开一局远征");
run("startRun();");
ok("RUN 建立", run("!!RUN"));
ok("从第 1 层开始", run("RUN.depth") === 0 && run("stage") === 1, "depth=" + run("RUN.depth") + " stage=" + run("stage"));
ok("开局就在跑，选关页收掉", run("running") === true && !shown("ovStart"));
ok("路线种子非 0", run("RUN.seed") > 0, String(run("RUN.seed")));

/* ================= 2. 破一层 → 选路线 ================= */
console.log("\n【2】破一层，看路线选择");
run("PEN.multDmg = 1.5; level = 7; wave = 10; finishWave();");
ok("弹的是路线页，不是关卡通过页", shown("ovRoute") && !shown("ovClear"));
ok("深度 +1", run("RUN.depth") === 1, "depth=" + run("RUN.depth"));
ok("给了 2 扇门", run("RUN.offers.length") === 2, JSON.stringify(run("RUN.offers")));
ok("魂火到账", run("RUN.cells") > 0, String(run("RUN.cells")));
ok("清怪后世界停住", run("running") === false);

/* ================= 3. 选门 → 构筑要带过去 ================= */
console.log("\n【3】选一扇门，构筑继承");
const offer = run("RUN.offers[0]");
run(`chooseRoute(${offer});`);
ok("进了选的那一层", run("stage") === offer, "stage=" + run("stage"));
ok("等级带过去了", run("level") === 7, "level=" + run("level"));
ok("升级倍率带过去了（不是被 reset 冲掉）", Math.abs(run("PEN.multDmg") - 1.5) < 1e-9, "multDmg=" + run("PEN.multDmg"));
ok("层间回血 30%", run("players[0].hp") > run("players[0].maxHp") * 0.29);
ok("路线页收掉、重新开始跑", !shown("ovRoute") && run("running") === true);

/* ================= 4. 种子可复现 ================= */
console.log("\n【4】同种子 → 同路线");
const twice = run("(()=>{ const s=123456789; const save=RUN; RUN={seed:s,path:[1],depth:1,cells:0,carry:null,over:false,banked:false,offers:[],tier:0}; const a=rollOffers(1).join(','); const b=rollOffers(1).join(','); RUN=save; return a+ '|' + b; })()");
const [a, b] = twice.split("|");
ok("同 seed 同 depth 出同一组门", a === b, twice);

/* ================= 5. 死亡：RUN 清空，魂火保留 ================= */
console.log("\n【5】死亡结算");
const cellsBefore = run("RUN.cells");
run("players.forEach(p => { p.hp = 0; p.dead = true; }); killPlayer(players[0]);");
ok("弹的是远征结束页", shown("ovEnd") && document.getElementById("endTitle").textContent === "远 征 结 束");
ok("魂火进了 PROFILE", run("PROFILE.cells") === cellsBefore, "profile=" + run("PROFILE.cells") + " run=" + cellsBefore);
ok("重复结算不会刷魂火（banked 幂等）", run("bankRun(); PROFILE.cells") === cellsBefore);
const saved = JSON.parse(store.get("arena_meta_v1") || "{}");
ok("存档真的写进 localStorage", saved.cells === cellsBefore, JSON.stringify(saved));

/* ================= 6. 永久强化 ================= */
console.log("\n【6】营地买永久强化");
run("PROFILE.cells = 100; buyMeta('hp');");
ok("体魄 +1 级", run("PROFILE.lv.hp") === 1);
ok("扣了 20 魂火", run("PROFILE.cells") === 80, String(run("PROFILE.cells")));
ok("重复买同一项会累加", (run("buyMeta('hp')"), run("PROFILE.lv.hp") === 2));
ok("买不起就不扣钱", (run("PROFILE.cells = 0; buyMeta('card');"), run("PROFILE.lv.card") === 0 && run("PROFILE.cells") === 0));
ok("写回存档", JSON.parse(store.get("arena_meta_v1")).lv.hp === 2);

/* ================= 7. 永久强化真的作用到开局 ================= */
console.log("\n【7】永久强化作用到开局");
run("startRun();");
const hpNow = run("players[0].maxHp");
ok("起始生命被强化抬高", hpNow > run("CFG.P_HP"), "maxHp=" + hpNow + " base=" + run("CFG.P_HP"));

/* ================= 8. 通关 ================= */
console.log("\n【8】四层全破");
run("RUN.depth = 3; wave = 10; finishWave();");
ok("走的是远征完成页", document.getElementById("endTitle").textContent === "远 征 完 成");
ok("深度记满 4 层", run("RUN.depth") === 4, String(run("RUN.depth")));
ok("通关也把魂火存了", JSON.parse(store.get("arena_meta_v1")).runs >= 2);

/* ================= 9. 回营地 ================= */
console.log("\n【9】回营地");
run("toHub();");
ok("回到主菜单", shown("ovMenu"));
ok("RUN 清空（下一局重开）", run("RUN") === null);

/* ================= 10. 完整一局：四层连打 ================= */
console.log("\n【10】完整一局（不打架，只走流程）");
run("startRun();");
let guard = 0;
while (run("RUN.depth") < 4 && guard++ < 8) {
  run("wave = 10; finishWave();");
  if (run("RUN.depth") < 4){
    const pick = run("RUN.offers[0]");
    run(`chooseRoute(${pick});`);
  }
}
const C = run("CELLS_CLEAR"), CL = run("CELLS_CLEAN"), F = run("CELLS_FINAL");
const D = run("CFG.TIME_DOOR_CELLS");
const tierNow = run("RUN.tier | 0");
const expect = 4 * C + 4 * CL + F + 4 * D + 4 * tierNow;
ok("四层走完不卡住", run("RUN.depth") === 4, "depth=" + run("RUN.depth"));
ok("一次远征 4 层，路线不重复群系", new Set(run("RUN.path")).size === 4, JSON.stringify(run("RUN.path")));
ok("无伤全程魂火 = 公式值", run("RUN.cells") === expect, run("RUN.cells") + " vs " + expect);
ok("结算页是完成不是失败", document.getElementById("endTitle").textContent === "远 征 完 成");

console.log(fails === 0 ? "\n✅ 远征测试全过" : `\n❌ ${fails} 项没过`);
process.exit(fails === 0 ? 0 : 1);
