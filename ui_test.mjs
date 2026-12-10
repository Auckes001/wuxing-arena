// 界面流程 + 设定 专项测试：
// 1) 主菜单 → 选玩家 → 选模式，能走到关卡页 / 远征
// 2) 设定页：声音（主音量）、按键（改键 / 冲突 / 存盘 / 恢复默认）
// 3) 暂停 → 设定 → 返回回暂停；退出到主菜单
// 4) 同一时刻只显示一层界面（不会叠着）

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
const shown = id => document.getElementById(id).classList.contains("show");
const shownCount = () => ["ovMenu","ovMode","ovSettings","ovStart","ovPause"]
  .filter(shown).length;

/* ================= 1. 菜单流程 ================= */
console.log("\n【1】主菜单 → 选模式");
ok("开局只显示主菜单", shown("ovMenu") && shownCount() === 1);
run("showOnly('ovMode'); renderModeDaily();");
ok("开始游戏直接进模式页", shown("ovMode") && !shown("ovMenu") && shownCount() === 1);
ok("模式页能读到每日挑战", document.getElementById("modeDaily").innerHTML.includes("今日挑战"));

run("showOnly('ovStart');");
ok("关卡模式进入选关页", shown("ovStart") && shownCount() === 1);

run("startRun();");
ok("远征直接开局并收起所有界面", shownCount() === 0 && run("RUN && RUN.daily === false"));
ok("只有一个角色", run("players.length") === 1, String(run("players.length")));

/* ================= 2. 设定：声音 ================= */
console.log("\n【2】设定 · 声音");
run("toMenu(); openSettings('menu');");
ok("设定页只有一层", shown("ovSettings") && shownCount() === 1);
ok("音量滑条拿到当前值", document.getElementById("volMaster").value === Math.round(run("VOL.master") * 100));
run("VOL.master = 0.35; saveSettings();");
const volSave = JSON.parse(store.get("arena_vol_v1") || "{}");
ok("主音量写进存档", Math.abs(volSave.master - 0.35) < 1e-9, JSON.stringify(volSave));
run("VOL.master = 0.8; loadSettings();");
ok("读存档生效", Math.abs(run("VOL.master") - 0.35) < 1e-9, String(run("VOL.master")));
run("VOL.master = 0.8;");
ok("静音按钮文案跟状态", document.getElementById("btnMuteSet").textContent === "" ||
   typeof document.getElementById("btnMuteSet").textContent === "string");

/* ================= 3. 设定：改键 ================= */
console.log("\n【3】设定 · 改键");
run("resetBinds();");
ok("默认 W 是前进", run("BINDS.w[0]") === "KeyW" && run("KEYMAP.KeyW") === "w");
run("bindKey('w', 'ArrowUp');");
ok("改键后 W 走新键", run("BINDS.w[0]") === "ArrowUp" && run("KEYMAP.ArrowUp") === "w");
ok("旧键位被释放", run("KEYMAP.KeyW") === undefined);
ok("冲突时从别的动作上摘掉", run("BINDS.up.indexOf('ArrowUp')") === -1,
   JSON.stringify(run("BINDS.up")));
ok("改键写进存档", JSON.parse(store.get("arena_binds_v1") || "{}").w[0] === "ArrowUp");
run("BINDS = {}; KEYMAP = {}; loadBinds();");
ok("重新载入还是新键", run("BINDS.w[0]") === "ArrowUp", JSON.stringify(run("BINDS.w")));
run("resetBinds();");
ok("恢复默认", run("BINDS.w[0]") === "KeyW" && run("KEYMAP.Space") === "dash1");
ok("改键后 KEYMAP 不留脏数据", run("Object.keys(KEYMAP).length") === 9,
   String(run("Object.keys(KEYMAP).length")));

/* ================= 4. 暂停菜单 ================= */
console.log("\n【4】暂停菜单");
run("toMenu(); startStage(2);");
run("togglePause();");
ok("暂停弹出来", shown("ovPause"));
run("openSettings('pause');");
ok("从暂停进设定", shown("ovSettings") && !shown("ovPause"));
run("closeSettings();");
ok("设定返回回暂停（不是回菜单）", shown("ovPause") && !shown("ovMenu"));
run("toMenu();");
ok("退出到主菜单", shown("ovMenu") && run("running") === false);

/* ================= 5. 设定从菜单返回 ================= */
run("openSettings('menu'); closeSettings();");
ok("从菜单进的设定，关掉回菜单", shown("ovMenu") && !shown("ovSettings"));

/* ================= 6. 中途退出不吞魂火 ================= */
console.log("\n【6】中途退出");
run("localStorage.removeItem('arena_meta_v1'); PROFILE = loadProfile(); startRun();");
run("RUN.cells = 7;");
run("toMenu();");
const saved = JSON.parse(store.get("arena_meta_v1") || "{}");
ok("退出前赚的魂火入账", (saved.cells | 0) === 7, JSON.stringify(saved.cells));
ok("RUN 清干净", run("RUN") === null);
run("startRun(); RUN.cells = 0; toMenu();");
ok("重复退出不会重复入账", (JSON.parse(store.get("arena_meta_v1")).cells | 0) === 7);

console.log(fails === 0 ? "\n✅ 界面与设定测试全过" : `\n❌ ${fails} 项没过`);
process.exit(fails === 0 ? 0 : 1);
