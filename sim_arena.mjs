// 无头数值模拟：不画图，只跑战斗数值，用来看生存曲线有没有跑偏。
// 注意：这是**粗模型**——不模拟鼠标瞄准、属性克制、元素反应、卡牌构筑；
// 只用来发现「一局长度突然翻倍 / 腰斩」这种量级问题，不能替代手玩。

import fs from "node:fs";

const SRC = new URL("../index.html", import.meta.url);
const html = fs.readFileSync(SRC, "utf8");
const cfgSrc = html.match(/const CFG = \{([\s\S]*?)\n\};/)[1];
const CFG = new Function("return {" + cfgSrc + "\n};")();

const STEP = 1 / 60;

function mulberry(seed){
  let t = seed >>> 0;
  return () => {
    t = (t + 0x6D2B79F5) >>> 0;
    let x = Math.imul(t ^ (t >>> 15), 1 | t);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

function simulate(seed, dodge){
  const R = mulberry(seed);
  const rand = (a, b) => a + R() * (b - a);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  const P = {
    x: CFG.WORLD_W / 2, y: CFG.WORLD_H / 2, r: CFG.P_RADIUS,
    hp: CFG.P_HP * CFG.SOLO_HP, maxHp: CFG.P_HP * CFG.SOLO_HP,
    atk: CFG.P_ATK, def: CFG.P_DEF,
    atkT: 0, dir: 0, invul: 0,
    dmgMul: CFG.SOLO_DMG,
  };

  let enemies = [], t = 0, wave = 1, toSpawn = 0, gapT = 0, restT = 0, phase = "rest";
  let kills = 0;

  const gw = () => wave;   // 单关内：全局波次 = 当前波
  const spawn = () => {
    if (enemies.length >= CFG.MAX_ENEMIES) return;
    const a = R() * 6.2832, d = rand(560, 780);
    const hp = CFG.E_HP * Math.pow(CFG.E_HP_GROW, gw() - 1);
    enemies.push({
      x: clamp(P.x + Math.cos(a) * d, 40, CFG.WORLD_W - 40),
      y: clamp(P.y + Math.sin(a) * d, 40, CFG.WORLD_H - 40),
      r: CFG.E_RADIUS,
      hp, def: CFG.E_DEF,
      atk: CFG.E_ATK * Math.pow(CFG.E_ATK_GROW, gw() - 1),
      spd: CFG.E_SPEED * Math.pow(1.015, gw() - 1),
      touchT: 0,
    });
  };

  while (t < 600 && P.hp > 0){
    // 波次机
    if (phase === "rest"){
      restT -= STEP;
      if (restT <= 0){
        phase = "fight";
        toSpawn = Math.round(CFG.WAVE_BASE * Math.pow(CFG.WAVE_GROW, gw() - 1));
        gapT = 0;
      }
    } else {
      if (toSpawn > 0){
        gapT -= STEP;
        if (gapT <= 0){ gapT = CFG.WAVE_GAP; spawn(); toSpawn--; }
      } else if (enemies.length === 0){
        phase = "rest"; restT = CFG.WAVE_REST; wave++;
        P.hp = Math.min(P.maxHp, P.hp + P.maxHp * 0.10);
        if (wave > 10) break;
      }
    }

    // 玩家：朝最近的怪开火（模型里不玩鼠标，按 80% 命中率折算）
    P.atkT -= STEP;
    let near = null, best = Infinity;
    for (const e of enemies){
      const d = Math.hypot(e.x - P.x, e.y - P.y);
      if (d < best){ best = d; near = e; }
    }
    if (near) P.dir = Math.atan2(near.y - P.y, near.x - P.x);
    if (P.atkT <= 0 && near && best < CFG.P_FIRE_RANGE){
      P.atkT = CFG.P_ATK_INTERVAL;
      const mit = 1 - near.def / (near.def + CFG.DEF_K);
      near.hp -= P.atk * P.dmgMul * mit * 0.8;
      if (near.hp <= 0) kills++;
    }

    // 敌人：贴脸 + 撞击伤害
    for (let i = enemies.length - 1; i >= 0; i--){
      const e = enemies[i];
      if (e.hp <= 0){ enemies.splice(i, 1); continue; }
      const a = Math.atan2(P.y - e.y, P.x - e.x);
      e.x += Math.cos(a) * e.spd * STEP;
      e.y += Math.sin(a) * e.spd * STEP;
      e.touchT -= STEP;
      if (e.touchT <= 0 && Math.hypot(e.x - P.x, e.y - P.y) < e.r + P.r){
        e.touchT = CFG.E_TOUCH_CD;
        if (P.invul <= 0){
          if (R() < dodge){ P.invul = 0.35; }        // 会玩的人：闪开 / 冲刺 / 时停
          else {
            P.hp -= e.atk * (1 - P.def / (P.def + CFG.DEF_K));
            P.invul = 0.35;
          }
        }
      }
    }
    if (P.invul > 0) P.invul -= STEP;
    t += STEP;
  }

  return { t: Math.round(t), wave, kills, hp: Math.max(0, Math.round(P.hp)) };
}

const seeds = [7, 21, 42, 99, 123, 777, 2024];

function report(dodge, label){
  const rows = seeds.map(s => ({ seed: s, ...simulate(s, dodge) }));
  rows.sort((a, b) => a.t - b.t);
  const med = rows[Math.floor(rows.length / 2)].t;
  console.log(`\n【${label}】中位存活：${med} 秒 ≈ ${(med / 60).toFixed(1)} 分钟`);
  console.log("  存活(秒):", rows.map(r => r.t).join(" / "));
  console.log("  打到波次:", rows.map(r => r.wave).join(" / "));
  return med;
}

const hard = report(0.0, "站桩下限（完全不闪）");
const soft = report(0.55, "会闪避（约一半攻击躲掉）");

console.log(`\n结论：站桩 ${hard}s 到底，会闪避约 ${soft}s。`);
console.log("提醒：这个模型不含卡牌、暴击、五行克制、时停与属性球，");
console.log("      它给的是**下限**，不是真实强度——真实一局靠这些拉开差距。");
