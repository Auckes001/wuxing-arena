[index.html](https://github.com/user-attachments/files/36088622/index.html)
<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>五行竞技场 · 双人俯视动作</title>
<style>
  :root{
    --bg:#0e1015; --panel:#171b22; --line:#262c36; --ink:#e8eaee;
    --sub:#8a93a3; --hp:#c8452d; --xp:#4a9ec8; --gold:#e0b04a; --up:#3f9e78;
    --p1:#5cb8e0; --p2:#7fd68f;
  }
  *{box-sizing:border-box}
  html,body{height:100%}
  body{margin:0;background:var(--bg);color:var(--ink);overflow:hidden;
       font:14px/1.6 "Microsoft YaHei","PingFang SC",sans-serif;
       display:flex;align-items:center;justify-content:center}
  #wrap{position:relative;width:min(100vw,1180px);aspect-ratio:16/10;max-height:100vh}
  canvas{display:block;width:100%;height:100%;background:#12151c;border-radius:10px}

  .hud{position:absolute;left:14px;right:14px;top:12px;pointer-events:none}
  .prow{display:flex;gap:14px;margin-bottom:7px}
  .pcard{flex:1;max-width:330px}
  .pname{font-size:11px;color:var(--sub);display:flex;justify-content:space-between;margin-bottom:3px}
  .pname b{color:var(--ink)}
  .bar{height:12px;background:#0b0d12;border:1px solid var(--line);border-radius:6px;overflow:hidden}
  .bar > i{display:block;height:100%;width:100%;transition:width .1s linear}
  .p1 .bar > i{background:linear-gradient(90deg,#2f6f8c,#7fd0f0)}
  .p2 .bar > i{background:linear-gradient(90deg,#2f8c4a,#8ff0a8)}
  .xpbar{height:6px;background:#0b0d12;border:1px solid var(--line);border-radius:4px;
         overflow:hidden;margin-top:5px;max-width:330px}
  .xpbar > i{display:block;height:100%;width:0;background:linear-gradient(90deg,#2f6f8c,#5cb8e0);
             transition:width .12s linear}

  .topright{position:absolute;right:0;top:0;text-align:right;font-size:12px;color:var(--sub)}
  .topright .big{font-size:22px;color:var(--ink);font-weight:700;display:block;line-height:1.15}

  .elemchip{display:inline-flex;align-items:center;gap:5px;font-size:11.5px;
            padding:1px 8px;border-radius:999px;border:1px solid;margin-left:6px}
  .dot{width:8px;height:8px;border-radius:50%;display:inline-block}

  .overlay{position:absolute;inset:0;display:none;align-items:center;justify-content:center;
           background:rgba(8,10,14,.84);backdrop-filter:blur(3px);border-radius:10px;z-index:5}
  .overlay.show{display:flex}
  .card{background:var(--panel);border:1px solid var(--line);border-radius:14px;
        padding:24px 28px;max-width:660px;text-align:center}
  .card h2{margin:0 0 6px;font-size:20px;letter-spacing:2px}
  .card p{margin:0 0 16px;color:var(--sub);font-size:13px}
  .picks{display:grid;grid-template-columns:repeat(3,1fr);gap:11px;margin-top:6px}
  @media(max-width:640px){.picks{grid-template-columns:1fr}}
  .pick{background:#1d222b;border:1px solid var(--line);border-radius:10px;
        padding:13px;cursor:pointer;text-align:left;transition:.12s}
  .pick:hover{border-color:var(--up);transform:translateY(-2px)}
  .pick .t{font-size:13.5px;font-weight:700;margin-bottom:4px}
  .pick .d{font-size:11.5px;color:var(--sub);line-height:1.6}
  .pick .k{font-size:11px;color:var(--up);margin-top:6px}
  .btn{font:inherit;padding:9px 26px;border-radius:9px;border:1px solid var(--ink);
       background:var(--ink);color:#0e1015;font-weight:700;cursor:pointer;letter-spacing:1px}
  .btn:hover{opacity:.88}
  .btn.ghost{background:transparent;color:var(--ink)}
  .btn.ghost:hover{background:#232a34}
  .keys{margin-top:14px;font-size:12px;color:var(--sub);line-height:2;text-align:left}
  kbd{background:#222833;border:1px solid #333b48;border-bottom-width:2px;border-radius:4px;
      padding:1px 6px;font-size:11px;color:var(--ink)}
  .gmbtn{font:inherit;font-size:11.5px;padding:6px 4px;border-radius:6px;cursor:pointer;
         background:#232a34;border:1px solid #333b48;color:#d7dbe2}
  .gmbtn:hover{border-color:#5cb8e0;color:#fff}
  .pkill{font-size:10.5px;color:#8a93a3;margin-top:3px;font-variant-numeric:tabular-nums}
  .elempick{display:flex;gap:6px;justify-content:center;margin:4px 0 10px;flex-wrap:wrap}
  .echip{padding:3px 11px;border-radius:999px;border:1px solid #333b48;background:#1d222b;
         font-size:12px;cursor:pointer;color:#8a93a3;transition:.12s;user-select:none}
  .echip:hover{border-color:#5cb8e0}
  .echip.on{color:#0e1015;font-weight:700}
  .lvgrid{display:grid;grid-template-columns:repeat(5,1fr);gap:8px;margin:4px 0 14px}
  .lvcard{background:#151920;border:1px solid #262c36;border-radius:9px;padding:9px 8px;
          cursor:pointer;transition:.12s;text-align:center;position:relative;overflow:hidden}
  .lvcard:hover{border-color:#5cb8e0}
  .lvcard.sel{border-color:#e0b04a;background:#221d12;box-shadow:0 0 0 1px #e0b04a inset}
  .lvcard.locked{opacity:.38;cursor:not-allowed}
  .lvcard.cleared::after{content:"✓";position:absolute;right:5px;top:3px;color:#3f9e78;font-size:11px;font-weight:700}
  .lvcard .n{font-size:10.5px;color:#8a93a3}
  .lvcard .b{font-size:11.5px;font-weight:700;margin-top:2px;white-space:nowrap}
  .lvcard .h{font-size:9.5px;color:#5d6572;margin-top:2px;line-height:1.3}
  .legend{display:flex;gap:10px;justify-content:center;margin-top:12px;font-size:11.5px;flex-wrap:wrap}
  .legend span{display:flex;align-items:center;gap:4px;color:var(--sub)}
</style>
</head>
<body>
<div id="wrap">
  <canvas id="cv"></canvas>

  <div class="hud">
    <div class="prow">
      <div class="pcard p1">
        <div class="pname">
          <span>P1 <b id="p1hp">140/140</b></span>
          <span id="p1elem"></span>
        </div>
        <div class="bar"><i id="p1bar"></i></div>
        <div class="pkill" id="p1kill">击杀 0</div>
      </div>
      <div class="pcard p2">
        <div class="pname">
          <span>P2 <b id="p2hp">140/140</b></span>
          <span id="p2elem"></span>
        </div>
        <div class="bar"><i id="p2bar"></i></div>
        <div class="pkill" id="p2kill">击杀 0</div>
      </div>
    </div>
    <div class="xpbar"><i id="xpbar"></i></div>
    <div style="font-size:11.5px;color:#8a93a3;margin-top:4px">
      Lv <b id="lvTxt" style="color:#e8eaee">1</b>　·　击杀 <b id="killTxt" style="color:#e8eaee">0</b>　·　弹丸 <b id="projTxt" style="color:#e8eaee">1</b>
    </div>
    <div class="topright">
      <span class="big" id="timeTxt">00:00</span>
      关卡 <span id="waveTxt">1-1</span> · 剩余 <span id="msTxt">0</span>
    </div>
  </div>

  <div id="bossWarn" style="position:absolute;left:50%;top:132px;transform:translateX(-50%);
       display:none;color:#ff6b4a;font-size:19px;letter-spacing:7px;font-weight:700;
       text-shadow:0 0 22px #e05a3c,0 0 6px #e05a3c;pointer-events:none;white-space:nowrap"></div>

  <div id="bossBar" style="position:absolute;left:50%;top:112px;transform:translateX(-50%);
       width:min(56%,480px);display:none;pointer-events:none;text-align:center">
    <div style="font-size:11px;color:#e0b04a;letter-spacing:3px;margin-bottom:3px" id="bossName">BOSS</div>
    <div class="bar" style="height:15px"><i id="bossHp" style="background:linear-gradient(90deg,#7a1f12,#e05a3c);width:100%"></i></div>
  </div>

  <div id="gmPanel" style="position:absolute;right:14px;top:96px;width:214px;display:none;
       background:rgba(20,24,31,.96);border:1px solid #2f6f6b;border-radius:10px;padding:12px;
       font-size:12px;z-index:6">
    <div style="color:#5cb8e0;letter-spacing:2px;margin-bottom:8px">GM 模式</div>
    <div id="gmInfo" style="color:#8a93a3;margin-bottom:8px;line-height:1.7"></div>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px">
      <button class="gmbtn" data-a="xp">+1 级</button>
      <button class="gmbtn" data-a="hp">回满</button>
      <button class="gmbtn" data-a="god">无敌</button>
      <button class="gmbtn" data-a="swarm">刷 20 只</button>
      <button class="gmbtn" data-a="boss">立刻 BOSS</button>
      <button class="gmbtn" data-a="clear">清屏</button>
    </div>
    <div style="color:#8a93a3;margin-top:8px;font-size:11px">G 关闭 · M 静音</div>
  </div>

  <!-- 开始 -->
  <div class="overlay show" id="ovStart">
    <div class="card">
      <h2>五 行 竞 技 场</h2>
      <p style="margin-bottom:12px">双人俯视动作原型 · 五行克制</p>
      <div style="text-align:left;font-size:12.5px;line-height:1.95;color:#b9c0cc;
                  background:#151920;border:1px solid #232a34;border-radius:10px;
                  padding:13px 15px;margin-bottom:12px">
        很久以前，这片大陆上住着五种元素精灵——金、木、水、火、土。<br>
        它们各行其道，互不侵犯。<br>
        直到魔王从地底爬上来。他把精灵们一个个攥进手里，捏成了自己的爪牙。<br>
        现在，两个还愿意站出来的人，要一路打上终焉王座。
      </div>
      <div style="font-size:12px;color:var(--sub);text-align:left;margin-top:2px">选择关卡</div>
      <div class="lvgrid" id="levelList"></div>
      <div class="keys">
        <b style="color:var(--p1)">P1</b>　<kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> 移动　<kbd>空格</kbd> 冲刺(无敌)　<kbd>F</kbd> 近战/弹反<br>
        <b style="color:var(--p2)">P2</b>　<kbd>↑</kbd><kbd>←</kbd><kbd>↓</kbd><kbd>→</kbd> 移动　<kbd>Enter</kbd> 冲刺(无敌)　<kbd>右Ctrl</kbd> 近战/弹反<br>
        <span style="color:#e0b04a">属性不能切换，要去地上捡球。捡到的属性只有 12 发，打完变灰弹。</span><br>
        <span style="color:#ff9a7a">近战可以弹反：BOSS 亮红扇形时按近战，子弹也能打回去。</span><br>
        <kbd>ESC</kbd> 暂停　<kbd>G</kbd> GM　<kbd>M</kbd> 静音
      </div>
      <div style="margin-top:14px;font-size:12px;color:var(--sub);text-align:left">模式</div>
      <div class="elempick" id="pickMode">
        <div class="echip on" data-m="2">双人</div>
        <div class="echip" data-m="1">单人</div>
      </div>
      <div style="margin-top:6px;font-size:12px;color:var(--sub);text-align:left">P1 起手属性（12 发，之后靠捡）</div>
      <div class="elempick" id="pick1"></div>
      <div style="font-size:12px;color:var(--sub);text-align:left">P2 起手属性（12 发，之后靠捡）</div>
      <div class="elempick" id="pick2"></div>
      <div class="legend" id="legend"></div>
      <div style="margin-top:16px"><button class="btn" id="btnStart">开 始</button></div>
    </div>
  </div>

  <div class="overlay" id="ovPause">
    <div class="card">
      <h2>暂 停</h2>
      <p>ESC / P 继续　·　R 重开</p>
      <div style="display:flex;gap:10px;justify-content:center">
        <button class="btn" id="btnResume">继 续</button>
        <button class="btn ghost" id="btnRestart">重新开始</button>
      </div>
    </div>
  </div>

  <div class="overlay" id="ovLevel">
    <div class="card">
      <h2 id="lvTitle">里 程 碑</h2>
      <p id="lvDesc">选一个强化</p>
      <div class="picks" id="picks"></div>
    </div>
  </div>

  <div class="overlay" id="ovClear">
    <div class="card">
      <h2 id="clearTitle" style="color:#e0b04a">关 卡 通 过</h2>
      <p id="clearSub"></p>
      <div id="clearStat" style="font-size:13px;line-height:2;color:#b9c0cc"></div>
      <div style="margin-top:16px;display:flex;gap:10px;justify-content:center">
        <button class="btn" id="btnNext">下一关</button>
        <button class="btn ghost" id="btnBack">返回选关</button>
      </div>
    </div>
  </div>

  <div class="overlay" id="ovEnd">
    <div class="card">
      <h2 id="endTitle">全 员 倒 下</h2>
      <p id="endStat"></p>
      <button class="btn" id="btnAgain">返回选关</button>
    </div>
  </div>
</div>

<script>
"use strict";

/* =====================================================================
   ① 五行配置
   克制链（按需求）：金 → 木 → 水 → 火 → 土 → 金
   顺链方向 = 克制（×2），逆链方向 = 被克（×0.8）
   ===================================================================== */
const ELEMENTS = {
  metal: { key:"metal", name:"金", color:"#e8c14a", next:"wood",  fx:"弹速 ×1.5" },
  wood:  { key:"wood",  name:"木", color:"#4caf50", next:"water", fx:"暴击率 +20%" },
  water: { key:"water", name:"水", color:"#4a9ec8", next:"fire",  fx:"减速 25%" },
  fire:  { key:"fire",  name:"火", color:"#e05a3c", next:"earth", fx:"灼烧 3 秒" },
  earth: { key:"earth", name:"土", color:"#b08a5a", next:"metal", fx:"减速 45%" },
};
const ELEM_KEYS = ["metal", "wood", "water", "fire", "earth"];

/* 五关：每关 10 波，第 5 波小 BOSS，第 10 波大 BOSS */
const LEVELS = [
  { name:"锋刃之厅", boss:"锋刃魔王", elem:"metal", ability:"charge",
    desc:"它只会一件事：直线冲过来。但这一件事做到极致。", hint:"侧向躲开红色轨道" },
  { name:"荆棘深林", boss:"荆棘魔王", elem:"wood",  ability:"thorns",
    desc:"它不追你。它在整片地上种满会炸的荆棘。", hint:"别踩冒头的荆棘" },
  { name:"潮汐回廊", boss:"潮汐魔王", elem:"water", ability:"ring",
    desc:"弹幕从它身上向四周扩散，一圈一圈，不给你空隙。", hint:"冲刺穿环" },
  { name:"燎原熔炉", boss:"燎原魔王", elem:"fire",  ability:"trail",
    desc:"它走过的地方全在燃烧。你追它，就是追一团火。", hint:"别站在火痕上" },
  { name:"终焉王座", boss:"终焉魔王", elem:"earth", ability:"all",
    desc:"前四关的招式，它全都会。而且它有三个阶段。", hint:"什么都得会一点" },
];
ELEMENTS.none = { key:"none", name:"无", color:"#c9cdd3", next:null, fx:"中性 1.0 倍" };

const CFG = {
  // ---- 玩家基础属性 ----
  P_HP:            140,
  P_ATK:           24,
  P_DEF:           80,
  P_CRIT:          0.12,
  P_CRITDMG:       1.60,
  P_SPEED:         200,
  P_ACCEL:         1500,   // 加速度（越小越"滑"）
  P_DECEL:         1100,   // 松手/反向减速（越小越"刹不住"）
  P_RADIUS:        13,
  P_ATK_INTERVAL:  0.42,   // 射击间隔
  P_FIRE_RANGE:    430,     // 场地变小，射程要跟着收，否则全场自动锁敌
  P_PROJ_SPEED:    600,
  P_PROJ_LIFE:     1.15,
  P_PROJ_COUNT:    1,
  P_PIERCE:        0,
  P_DASH_INV:      0.10,   // 冲刺结束后的额外无敌余量
  P_DASH_CD:       2.4,
  P_DASH_TIME:     0.16,
  P_DASH_SPEED:    720,

  // ---- 防御公式常数 ----
  DEF_K:           500,    // 减伤 = 防御 /(防御+K)。防御=500 时减伤 50%

  // ---- 敌人 ----
  E_HP:            58,   // 必须 > 单发伤害×2，否则克制关系玩家感受不到
  E_ATK:           14,
  E_DEF:           40,
  E_CRIT:          0.05,
  E_CRITDMG:       1.50,
  E_SPEED:         62,
  E_RADIUS:        12,
  E_TOUCH_CD:      1.0,
  E_HP_GROW:       1.07,   // 只有 50 波，指数必须压平，否则后期打不动
  E_ATK_GROW:      1.06,
  E_DEF_GROW:      1.10,

  // ---- 波次（离散，不再是时间驱动）----
  WAVE_BASE:       7,      // 第 1 波几只
  WAVE_GROW:       1.16,   // 每波数量 ×1.16
  WAVE_GAP:        0.34,   // 同一波里两只怪之间的间隔
  WAVE_REST:       2.6,    // 清完一波后休息几秒
  BOSS_EVERY:      5,      // 每 5 波一个 BOSS
  BOSS_MINIONS:    4,      // BOSS 波配几只小怪
  MAX_ENEMIES:     60,      // 一屏场地，怪太多会糊成一片

  // ---- 经济 ----
  XP_BASE:         2,
  XP_GROW:         1.25,
  XP_ORB:          1,

  // ---- 升级节奏 ----
  LVL_DMG_GROW:    1.05,
  LVL_HP_GROW:     1.04,
  MILESTONE_EVERY: 5,

  // ---- BOSS ----
  BOSS_HP_MULT:    46,     // 关底 BOSS 基础血量倍率
  BOSS_STAGE_SCALE:1.35,   // 每关再 ×1.35：玩家 DPS 涨得比血量快，必须让血按关卡指数长
  MINI_HP_MUL:     0.42,   // 第 5 波的小 BOSS 只给关底的四成血
  BOSS_DMG_MULT:   2.0,
  BOSS_SPD_MULT:   0.62,
  BOSS_R_MULT:     2.6,
  DIFF_SPAWN_MUL:  0.86,
  DIFF_HP_MUL:     1.22,

  // ---- 元素反应 ----
  // ---- 属性弹药（B 方案：属性来自掉落，不由玩家切换）----
  // ---- 近战劈砍 ----
  MELEE_RANGE:     88,     // 扇形半径
  MELEE_ARC:       1.75,   // 扇形弧度（约 100°）
  MELEE_CD:        0.85,   // 冷却
  MELEE_MUL:       2.1,    // 手动触发，所以给得比自动高一些（不吃弹药，也无属性）
  MELEE_KNOCK:     26,     // 击退距离

  // ---- 弹反 ----
  PARRY_WINDOW:    0.30,   // 挥砍后多久内算"架好架势"
  PARRY_DMG_MUL:   3.2,    // 弹反成功对 BOSS 造成的伤害 = 攻击力 × 这个倍率
  PARRY_STAGGER:   1.6,    // 弹反后 BOSS 硬直秒数
  PARRY_KNOCK:     380,    // 弹反把 BOSS 推开的速度（px/s）
  PARRY_KNOCK_T:   0.30,   // 击退衰减时间
  PARRY_BULLET_MUL:1.8,    // 反弹子弹的伤害倍率

  // ---- BOSS 近战 ----
  BOSS_MELEE_RANGE: 178,   // 起手判定距离
  BOSS_MELEE_ARC:   1.9,   // 扇形弧度（约 109°）
  BOSS_MELEE_DMG:   1.8,   // 伤害 = BOSS 攻击 × 这个倍率
  BOSS_MELEE_CD:    4.2,   // 冷却
  BOSS_MELEE_WARN:  0.85,  // 红色预警持续多久（这段时间给你准备弹反）

  // ---- 单人模式补偿 ----
  SOLO_HP:         1.45,   // 单人时生命 ×1.45
  SOLO_DMG:        1.15,   // 单人时伤害 ×1.15

  BOSS_BUILDUP:    2.8,    // BOSS 出场前的音乐渐强时长
  RESPAWN_TIME:    15,     // 队友倒下后多久复活（秒）
  RESPAWN_HP:      0.5,    // 复活时恢复多少比例的血
  AMMO_PER_PICKUP: 12,     // 一颗属性球给多少发
  AMMO_START:      12,     // 开局选的属性给几发起手
  ORB_INTERVAL:    3.4,    // 每隔几秒刷一颗属性球
  ORB_MAX:         7,      // 场上最多同时存在几颗

  REACTION_MUL:    1.60,   // 不同属性打在有印记的怪上，额外加成
  REACTION_RADIUS: 96,
  REACTION_SPLASH: 0.45,   // 爆炸溅射占主伤害比例
  BURN_DPS:        0.28,   // 灼烧每秒伤害 = 子弹伤害 × 0.28
  BURN_TIME:       3.0,
  SLOW_WATER:      0.25,
  SLOW_EARTH:      0.45,
  SLOW_TIME:       2.0,
  MARK_TIME:       4.0,

  // ---- 相机：固定缩放（不再随距离变化）----
  // 数值越大 = 画面越近 = 角色看起来越大，但能看到的范围越小
  // ---- 地图：整张图铺满屏幕，没有镜头滚动 ----
  // 比例固定 16:10，和画布一致，这样刚好铺满不留边
  WORLD_W:         1280,
  WORLD_H:         800,
};

/* =====================================================================
   ② 音效（全部现场合成）
   ===================================================================== */
let AC = null, muted = false;
function initAudio() {
  if (!AC) { try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { AC = null; } }
  if (AC && AC.state === "suspended") AC.resume();
}
function tone({ freq = 440, type = "square", dur = 0.08, vol = 0.10, slideTo = null, delay = 0, when = null, attack = 0.006 }) {
  if (!AC || muted) return;
  const t0 = when !== null ? when : AC.currentTime + delay;
  const o = AC.createOscillator(), g = AC.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t0);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + Math.max(0.004, attack));
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g); g.connect(AC.destination);
  o.start(t0); o.stop(t0 + dur + 0.05);
}

/* 定音鼓：低频下滑 + 一点噪声，做"命运敲门"的质感 */
function timpani(when, vol = 0.16) {
  if (!AC || muted) return;
  tone({ freq: 110, type: "sine", dur: 0.55, vol, slideTo: 55, when, attack: 0.004 });
  tone({ freq: 165, type: "triangle", dur: 0.35, vol: vol * 0.35, slideTo: 82, when, attack: 0.004 });
  noise({ dur: 0.12, vol: vol * 0.5, cutoff: 320, when });
}
function noise({ dur = 0.15, vol = 0.12, delay = 0, cutoff = 1400, when = null }) {
  if (!AC || muted) return;
  const len = Math.max(1, Math.floor(AC.sampleRate * dur));
  const buf = AC.createBuffer(1, len, AC.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = AC.createBufferSource(); src.buffer = buf;
  const f = AC.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = cutoff;
  const g = AC.createGain(); g.gain.value = vol;
  src.connect(f); f.connect(g); g.connect(AC.destination);
  src.start(when !== null ? when : AC.currentTime + delay);
}

const SFX = {
  shot(el) {
    const base = { metal: 1200, wood: 860, water: 720, fire: 560, earth: 420 }[el] || 800;
    tone({ freq: base, type: "square", dur: 0.055, vol: 0.045, slideTo: base * 0.45 });
  },
  hit()     { tone({ freq: 260, type: "square", dur: 0.055, vol: 0.06, slideTo: 150 }); },
  swing()   { noise({ dur: 0.11, vol: 0.075, cutoff: 3200 }); tone({ freq: 380, type: "sawtooth", dur: 0.08, vol: 0.04, slideTo: 170 }); },
  parry()   { noise({ dur: 0.09, vol: 0.10, cutoff: 5200 }); tone({ freq: 1800, type: "square", dur: 0.09, vol: 0.06, slideTo: 1200 }); tone({ freq: 2400, type: "sine", dur: 0.16, vol: 0.05 }); },
  bossSwing(){ noise({ dur: 0.3, vol: 0.14, cutoff: 700 }); tone({ freq: 120, type: "sawtooth", dur: 0.3, vol: 0.10, slideTo: 50 }); },
  kill()    { noise({ dur: 0.15, vol: 0.09, cutoff: 900 }); },
  hurt()    { tone({ freq: 150, type: "sawtooth", dur: 0.2, vol: 0.12, slideTo: 70 }); },
  dash()    { noise({ dur: 0.13, vol: 0.07, cutoff: 3400 }); },
  pickup()  { tone({ freq: 880, type: "sine", dur: 0.07, vol: 0.06 }); },
  levelup() { tone({ freq: 520, dur: 0.09, vol: 0.09 }); tone({ freq: 780, dur: 0.13, vol: 0.09, delay: 0.08 }); },
  bossIn()  { tone({ freq: 70, type: "sawtooth", dur: 0.7, vol: 0.16, slideTo: 46 }); noise({ dur: 0.5, vol: 0.1, cutoff: 500 }); },
  bossDie() { noise({ dur: 0.6, vol: 0.2, cutoff: 700 }); tone({ freq: 110, type: "sawtooth", dur: 0.5, vol: 0.13, slideTo: 40 }); },
  shoot2()  { tone({ freq: 620, type: "sawtooth", dur: 0.1, vol: 0.07, slideTo: 300 }); },
  react()   { noise({ dur: 0.3, vol: 0.16, cutoff: 1200 }); tone({ freq: 320, type: "sawtooth", dur: 0.26, vol: 0.1, slideTo: 90 }); },
  explode() { noise({ dur: 0.4, vol: 0.18, cutoff: 800 }); tone({ freq: 95, type: "sawtooth", dur: 0.34, vol: 0.12, slideTo: 42 }); },
  ui()      { tone({ freq: 660, type: "square", dur: 0.05, vol: 0.05 }); },
  gm()      { tone({ freq: 990, type: "sine", dur: 0.06, vol: 0.06 }); },
};

/* ---- BGM ---- */
const BGM = {
  playing:false, step:0, nextT:0, timer:null, STEP:0.115, base:55,
  BASS:[0,0,3,3,10,10,8,8], ARP:[12,19,24,19],
  boss:false,
  // ---- 交响 BOSS 主题 ----
  // 慢速 0.25s/步，四小节循环：Am - F - C - G（小调，宏大而宿命）
  BOSS_STEP: 0.25,
  BOSS_ROOTS: [0, -4, 3, -2],
  BOSS_TONES: [0, 3, 7, 12, 15, 19],     // 小调和弦音级
  /* 出场预告：定音鼓由疏到密、由轻到重，加一条上行的低频 */
  buildUp(dur){
    if (!AC || muted) return;
    const t0 = AC.currentTime;
    const n = 16;
    for (let i = 0; i < n; i++){
      const p = i / (n - 1);
      const when = t0 + Math.pow(p, 1.6) * dur;   // 越到后面越密
      timpani(when, 0.02 + p * 0.15);
    }
    tone({ freq: 55,  type: "sawtooth", dur: dur, vol: 0.055, slideTo: 110, when: t0, attack: dur*0.8 });
    tone({ freq: 82.4,type: "triangle", dur: dur, vol: 0.032, slideTo: 165, when: t0, attack: dur*0.85 });
  },

  setBoss(on){
    if (this.boss === on) return;
    this.boss = on;
    this.STEP = on ? this.BOSS_STEP : 0.115;
    this.base = 55;
    this.step = 0;
    if (AC) this.nextT = AC.currentTime + 0.08;
  },
  f(s){ return this.base * Math.pow(2, s/12); },
  start(){ if(!AC||muted||this.playing) return; this.playing=true; this.step=0;
    this.nextT=AC.currentTime+0.12;
    if(this.timer) clearInterval(this.timer);
    this.timer=setInterval(()=>this.sched(),60); },
  stop(){ this.playing=false; if(this.timer){clearInterval(this.timer); this.timer=null;} },
  sched(){ if(!this.playing||!AC) return;
    while(this.nextT < AC.currentTime+0.35){ this.play(this.step,this.nextT);
      this.step=(this.step+1)%32; this.nextT+=this.STEP; } },
  play(s,t){
    if (this.boss){ this.playBoss(s,t); return; }
    const root=this.BASS[Math.floor(s/4)%8];
    if(s%4===0){ tone({freq:this.f(root),type:"sawtooth",dur:0.20,vol:0.046,when:t});
                 tone({freq:this.f(root)*2,type:"square",dur:0.10,vol:0.020,when:t}); }
    if(s%2===0){ tone({freq:this.f(root+this.ARP[(s/2)%4|0]),type:"square",dur:0.075,vol:0.018,when:t}); }
    if(s%2===1){ noise({dur:0.03,vol:0.014,cutoff:6000,when:t}); }
  },

  /* 交响 BOSS 主题：每 8 步一个和弦，和弦铺底 + 低音 + 定音鼓 */
  playBoss(s,t){
    const bar = Math.floor(s/8) % 4;
    const root = this.BOSS_ROOTS[bar];
    const chordLen = 8 * this.BOSS_STEP;    // 2 秒一个和弦

    if (s % 8 === 0){
      // 定音鼓：每小节第一拍
      timpani(t, 0.17);
      // 低音弦乐：持续两个八度
      tone({ freq:this.f(root-12), type:"sawtooth", dur:chordLen*0.95, vol:0.075,
             when:t, attack:0.05 });
      tone({ freq:this.f(root),    type:"sawtooth", dur:chordLen*0.95, vol:0.055,
             when:t, attack:0.07 });
      // 和弦铺底：三度、五度、八度，慢起音
      [3, 7, 12, 15, 19].forEach((iv, i) => {
        tone({ freq:this.f(root+iv+12), type:"triangle",
               dur:chordLen*0.9, vol:0.026 - i*0.003, when:t, attack:0.09 });
      });
      // 高音铜管点缀：第 1、3 小节
      if (bar % 2 === 0){
        tone({ freq:this.f(root+24), type:"sawtooth", dur:0.5, vol:0.030, when:t, attack:0.02 });
      }
    }
    // 中段加一点低音脉冲，保持推进感但不抢戏
    if (s % 8 === 4){
      timpani(t, 0.09);
      tone({ freq:this.f(root-12), type:"sawtooth", dur:0.28, vol:0.045, when:t, attack:0.01 });
    }
  },
};

/* =====================================================================
   ③ 状态
   ===================================================================== */
const cv = document.getElementById("cv");
const ctx = cv.getContext("2d");

let players = [], enemies = [], pBullets = [], eBullets = [];
let orbs = [], parts = [], texts = [], rings = [], items = [];
let elemOrbs = [], orbT = 0;
let boss = null, milestone = 0, kills = 0, killsBy = { normal:0, elite:0, boss:0 };
let hazards = [];   // 地面危险区（荆棘、火痕）
let level = 1, xp = 0, xpNext = CFG.XP_BASE;
let tNow = 0, wave = 1;
let wavePhase = "rest", waveT = 1.6, toSpawn = 0, spawnGapT = 0;
let running = false, paused = false, over = false, godMode = false;
let MODE = 2;   // 1 = 单人，2 = 双人
let stage = 1;                              // 当前/已选关卡（1-5）
let cleared = 0;   // 已通关数
try { cleared = Number(localStorage.getItem("arena_cleared") || 0) || 0; } catch(e) { cleared = 0; }
let bossWarn = 0;   // BOSS 出场倒计时（音乐渐强）
let pendingBoss = "mini";   // 这次预告出来的是小 BOSS 还是关底 BOSS
let cam = { shake: 0, flash: 0 };

const SEL = { 1: "water", 2: "fire" };   // 开局选的起始属性

function mkPlayer(id, x, y, color, keys) {
  return {
    id, x, y, r: CFG.P_RADIUS, color,
    vx: 0, vy: 0,
    hp: CFG.P_HP * PEN.multHp, maxHp: CFG.P_HP * PEN.multHp,
    atk: CFG.P_ATK, def: CFG.P_DEF,
    crit: CFG.P_CRIT, critDmg: CFG.P_CRITDMG,
    speed: CFG.P_SPEED,
    elem: SEL[id] || "water",   // 当前属性
    ammo: CFG.AMMO_START,       // 这个属性还剩几发，打完变"无"
    kills: { normal:0, elite:0, boss:0 }, totalKills: 0,
    atkT: 0, dashCd: 0, dashT: 0, muzzle: 0,
    dir: 0, hitFlash: 0, invul: 0, dead: false, respawnT: 0,
    meleeT: 0, meleeAnim: 0, meleeProg: 0, parryT: 0, parryFx: 0,
    keys,
  };
}

/* 队伍共用加成（升级用） */
const PEN = {
  multDmg: 1, multHp: 1, multSpd: 1, multRange: 1, multAspd: 1,
  projCount: CFG.P_PROJ_COUNT, pierce: CFG.P_PIERCE,
  projSpeed: CFG.P_PROJ_SPEED, projLife: CFG.P_PROJ_LIFE,
};

function reset() {
  PEN.multDmg = 1; PEN.multHp = 1; PEN.multSpd = 1; PEN.multRange = 1; PEN.multAspd = 1;
  PEN.projCount = CFG.P_PROJ_COUNT; PEN.pierce = CFG.P_PIERCE;
  PEN.projSpeed = CFG.P_PROJ_SPEED; PEN.projLife = CFG.P_PROJ_LIFE;

  // 单人模式给点补偿：一个人要顶两个人的活
  if (MODE === 1){ PEN.multHp *= CFG.SOLO_HP; PEN.multDmg *= CFG.SOLO_DMG; }

  players = [
    mkPlayer(1, CFG.WORLD_W/2 - (MODE === 1 ? 0 : 40), CFG.WORLD_H/2, "#7fd0f0",
      { up:"w", down:"s", left:"a", right:"d", dash:"dash1", melee:"melee1" }),
  ];
  if (MODE === 2){
    players.push(mkPlayer(2, CFG.WORLD_W/2 + 40, CFG.WORLD_H/2, "#8ff0a8",
      { up:"up", down:"down", left:"left", right:"right", dash:"dash2", melee:"melee2" }));
  }
  enemies = []; pBullets = []; eBullets = []; elemOrbs = []; orbT = 0; hazards = [];
  orbs = []; parts = []; texts = []; rings = []; items = [];
  boss = null; milestone = 0; kills = 0; killsBy = { normal:0, elite:0, boss:0 };
  level = 1; xp = 0; xpNext = CFG.XP_BASE;
  tNow = 0; wave = 1;
  wavePhase = "rest"; waveT = 1.6; toSpawn = 0; spawnGapT = 0;
  running = false; paused = false; over = false; godMode = false;
  cam = { shake: 0, flash: 0 };
}

/* =====================================================================
   ④ 输入
   ===================================================================== */
const keys = {};
const KEYMAP = {
  KeyW:"w", KeyA:"a", KeyS:"s", KeyD:"d",
  ArrowUp:"up", ArrowDown:"down", ArrowLeft:"left", ArrowRight:"right",
  Space:"dash1", Enter:"dash2",
  KeyF:"melee1", ControlRight:"melee2",

  Escape:"pause", KeyP:"pause",
};

addEventListener("keydown", e => {
  if (e.code === "KeyG") { toggleGM(); e.preventDefault(); return; }
  if (e.code === "KeyM") { toggleMute(); e.preventDefault(); return; }
  if (e.code === "KeyR") {
    // 只有暂停或结束时才允许重开，防止打着打着误触
    if (paused || over) startStage(stage);
    e.preventDefault();
    return;
  }

  const k = KEYMAP[e.code];
  if (!k) return;
  e.preventDefault();
  const was = keys[k];
  keys[k] = true;
  if (was) return;

  // 切属性（P1 用 Q/E，P2 用 右Shift）

  if (k === "pause") togglePause();
}, { passive:false });

addEventListener("keyup", e => {
  const k = KEYMAP[e.code];
  if (!k) return;
  keys[k] = false;
  e.preventDefault();
}, { passive:false });

addEventListener("blur", () => { for (const k in keys) keys[k] = false; });

/* 场上刷一颗属性球 */
function spawnElemOrb(){
  if (elemOrbs.length >= CFG.ORB_MAX) return;
  const M = 70;
  for (let i = 0; i < 30; i++){
    const x = rand(M, CFG.WORLD_W - M);
    const y = rand(M, CFG.WORLD_H - M);
    let ok = true;
    for (const p of players){
      if (!p.dead && Math.hypot(p.x-x, p.y-y) < 70){ ok = false; break; }
    }
    if (ok){
      elemOrbs.push({ x, y, elem: ELEM_KEYS[Math.floor(Math.random()*5)],
                      bob: Math.random()*6.28, life: 22 });
      return;
    }
  }
}

/* 近战劈砍：扇形范围，无属性、不吃弹药——它是"没弹时的保底手段" */
function meleeSwing(p){
  p.meleeT = CFG.MELEE_CD;
  p.meleeAnim = 1;
  p.meleeProg = 0;               // 必须归零，否则第二次起只会画最后一帧
  p.parryT = CFG.PARRY_WINDOW;   // 这一挥之后 0.3 秒内算"架好架势"
  SFX.swing();
  const range = CFG.MELEE_RANGE;
  let hit = 0;

  // 子弹弹反交给"架势窗口"逐帧处理（见 parryWindow）
  for (const e of enemies){
    const d = Math.hypot(e.x-p.x, e.y-p.y);
    if (d > range + e.r) continue;
    const a = angTo(p, e);
    if (Math.abs(angDiff(a, p.dir)) > CFG.MELEE_ARC/2) continue;
    hitEnemy(e, p, { elem:"none", dmg: p.atk * PEN.multDmg * CFG.MELEE_MUL,
                     bonusCrit: 0.10, x: e.x, y: e.y });
    e.x += Math.cos(a) * CFG.MELEE_KNOCK * 0.35;
    e.y += Math.sin(a) * CFG.MELEE_KNOCK * 0.35;
    hit++;
  }
  if (hit){ cam.shake = Math.max(cam.shake, 5); }
}

/* 架势窗口内逐帧判定：任何飞进扇形的敌方子弹都会被打回去
   —— 放在逐帧里，而不是只在按键那一刻判定，远端飞来的弹也能反 */
function parryWindow(p, dt){
  if (p.parryT <= 0) return;
  const radius = CFG.MELEE_RANGE * 1.9;   // 架势护住全身，不区分方向

  for (const b of eBullets){
    if (b.reflected) continue;                       // 已经打回去的不再处理
    const d = Math.hypot(b.x - p.x, b.y - p.y);
    if (d > radius + b.r) continue;

    // ===== 就是"把弹打回去"：方向反转 180° =====
    b.vx = -b.vx * 1.18;
    b.vy = -b.vy * 1.18;
    b.reflected = true;
    b.r *= 1.15;
    b.life = Math.max(b.life, 1.6);
    b.by = p;                                        // 记谁弹的，用于分人头

    p.parryFx = 1;
    p.parryT = Math.max(p.parryT, 0.10);             // 连弹时窗口不立刻消失
    popText(b.x, b.y - 12, "弹反", "#fff2b0", true);
    burst(b.x, b.y, "#fff2b0", 12, 240);
    rings.push({ x:b.x, y:b.y, r:6, max:58, life:.28, t:.28, color:"#fff2b0" });
    SFX.parry();
    cam.shake = Math.max(cam.shake, 7);
  }
}

/* 拾取属性球：换成该属性并补满发数 */
function giveAmmo(p, elem) {
  if (!p || p.dead) return;
  p.elem = elem;
  p.ammo = CFG.AMMO_PER_PICKUP;
  SFX.pickup();
  popText(p.x, p.y - 34, ELEMENTS[elem].name + " ×" + CFG.AMMO_PER_PICKUP, ELEMENTS[elem].color, true);
  burst(p.x, p.y, ELEMENTS[elem].color, 10, 150);
}

function toggleMute() {
  muted = !muted;
  if (muted) BGM.stop(); else { SFX.ui(); if (running && !paused) BGM.start(); }
}
function toggleGM() {
  const p = document.getElementById("gmPanel");
  p.style.display = p.style.display === "block" ? "none" : "block";
  SFX.ui();
}
function togglePause() {
  if (!running || over) return;
  if (document.getElementById("ovLevel").classList.contains("show")) return;
  paused = !paused;
  document.getElementById("ovPause").classList.toggle("show", paused);
  if (paused) BGM.stop(); else { BGM.start(); last = performance.now(); }
}

/* =====================================================================
   ⑤ 工具
   ===================================================================== */
const rand = (a,b) => a + Math.random()*(b-a);
const clamp = (v,a,b) => Math.max(a, Math.min(b, v));
const angTo = (a,b) => Math.atan2(b.y-a.y, b.x-a.x);
function angDiff(a,b){ let d=a-b; while(d>Math.PI) d-=6.2832; while(d<-Math.PI) d+=6.2832; return d; }
const dist = (a,b) => Math.hypot(a.x-b.x, a.y-b.y);

function burst(x,y,color,n=8,spd=160){
  for(let i=0;i<n;i++){
    const a=Math.random()*6.2832, s=rand(spd*0.4,spd);
    parts.push({x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s,life:rand(.25,.55),max:.55,color,r:rand(1.5,3.5)});
  }
}
function popText(x,y,str,color,big=false){
  texts.push({x,y,str,color,life:.85,max:.85,big,vy:-46});
}

/* =====================================================================
   ⑥ 伤害与元素
   ===================================================================== */
function mitigate(def){ return 1 - def/(def + CFG.DEF_K); }

/* 克制：顺链 ×2，逆链 ×0.8 */
function elemMultiplier(atkElem, defElem){
  if (atkElem === "none" || defElem === "none") return 1;   // 无属性不参与克制
  if (atkElem === defElem) return 1;
  if (ELEMENTS[atkElem].next === defElem) return 2.0;      // 我克它
  if (ELEMENTS[defElem].next === atkElem) return 0.8;      // 它克我
  return 1;
}

/* 命中一只怪：返回最终伤害。负责暴击、减伤、克制、反应、状态 */
function hitEnemy(e, p, bullet){
  const E = bullet.elem;
  const mit = mitigate(e.def);

  // 暴击（木弹自带 +20% 暴击率）
  let critRate = p.crit + bullet.bonusCrit;
  const isCrit = Math.random() < critRate;
  const critMul = isCrit ? p.critDmg : 1;

  // 属性克制
  const em = elemMultiplier(E, e.elem);

  // 元素反应：怪身上已有不同印记 → 额外加成
  const reacted = (E !== "none") && e.mark && e.mark !== E && e.markT > 0;

  let dmg = bullet.dmg * mit * critMul * em;
  if (reacted) dmg *= CFG.REACTION_MUL;

  e.hp -= dmg;
  e.flash = 1;
  e.owner = p;          // 记下最后一击的来源，用于分人头

  // 状态（无属性只是普通伤害，不挂任何效果）
  if (E !== "none"){
    if (E === "fire") { e.burn = { dps: bullet.dmg * CFG.BURN_DPS, t: CFG.BURN_TIME }; }
    if (E === "water") { e.slow = { amt: CFG.SLOW_WATER, t: CFG.SLOW_TIME }; }
    if (E === "earth") { e.slow = { amt: CFG.SLOW_EARTH, t: CFG.SLOW_TIME }; }
    if (!e.mark || e.mark !== E || !reacted) { e.mark = E; e.markT = CFG.MARK_TIME; }
  }

  // 表现
  const col = ELEMENTS[E].color;
  burst(bullet.x, bullet.y, col, 5, 130);
  if (em > 1) {
    popText(e.x, e.y - e.r - 6, Math.round(dmg) + " 克制", "#ffd27a", true);
    cam.shake = Math.max(cam.shake, 4);
  } else if (em < 1) {
    popText(e.x, e.y - e.r - 6, Math.round(dmg) + " 被克", "#8a93a3");
  } else {
    popText(e.x, e.y - e.r - 6, Math.round(dmg).toString(), isCrit ? "#fff2b0" : "#e8eaee", isCrit);
  }
  SFX.hit();

  // 反应爆炸
  if (reacted) {
    explode(e.x, e.y, CFG.REACTION_RADIUS, dmg * CFG.REACTION_SPLASH, ELEMENTS[E].color, false, p);
    popText(e.x, e.y - e.r - 26, "元素反应", ELEMENTS[E].color, true);
    SFX.react();
    cam.shake = Math.max(cam.shake, 9);
    e.mark = null; e.markT = 0;
  }
  return dmg;
}

function explode(x, y, radius, dmg, color, loud, owner){
  rings.push({ x, y, r: 8, max: radius, life: .42, t: .42, color });
  burst(x, y, color, 24, 300);
  if (loud) SFX.explode();
  for (const e of enemies){
    if (Math.hypot(e.x-x, e.y-y) > radius + e.r) continue;
    e.hp -= dmg; e.flash = 1;
    if (owner) e.owner = owner;
  }
}

/* =====================================================================
   ⑦ 刷怪
   ===================================================================== */
function enemyBaseHp(){ return CFG.E_HP * Math.pow(CFG.E_HP_GROW, globalWave()-1); }
function enemyBaseAtk(){ return CFG.E_ATK * Math.pow(CFG.E_ATK_GROW, globalWave()-1); }
function enemyBaseDef(){ return CFG.E_DEF * Math.pow(CFG.E_DEF_GROW, globalWave()-1); }

/* 一屏场地，怪从四条边刷出来，且不贴着玩家出生 */
function edgePoint(){
  const M = 42;
  for (let i = 0; i < 40; i++){
    const side = Math.floor(Math.random()*4);
    let x, y;
    if (side === 0){ x = rand(M, CFG.WORLD_W-M); y = M; }
    else if (side === 1){ x = rand(M, CFG.WORLD_W-M); y = CFG.WORLD_H-M; }
    else if (side === 2){ x = M; y = rand(M, CFG.WORLD_H-M); }
    else { x = CFG.WORLD_W-M; y = rand(M, CFG.WORLD_H-M); }
    let ok = true;
    for (const p of players){
      if (!p.dead && Math.hypot(p.x-x, p.y-y) < 230) { ok = false; break; }
    }
    if (ok) return { x, y };
  }
  return { x: M, y: M };
}

function pickSpawnPos(){ return edgePoint(); }

let spawnIdx = 0;
function spawnEnemy(){
  if (enemies.length >= CFG.MAX_ENEMIES) return;
  const { x, y } = pickSpawnPos();
  const elite = wave >= 3 && Math.random() < 0.10;
  const elem = ELEM_KEYS[spawnIdx++ % 5];
  const hp = enemyBaseHp() * (elite ? 5 : 1);
  enemies.push({
    x, y, r: CFG.E_RADIUS * (elite ? 1.7 : 1),
    hp, maxHp: hp,
    atk: enemyBaseAtk() * (elite ? 1.5 : 1),
    def: enemyBaseDef() * (elite ? 1.4 : 1),
    crit: CFG.E_CRIT, critDmg: CFG.E_CRITDMG,
    spd: CFG.E_SPEED * Math.pow(1.015, wave-1) * (elite ? 0.72 : 1),
    elem, elite, boss: false,
    touchT: 0, flash: 0, wob: Math.random()*6.28,
    mark: null, markT: 0, burn: null, slow: null,
  });
}

function spawnBoss(){
  const base = pickSpawnPos();
  const hp = enemyBaseHp() * CFG.BOSS_HP_MULT * CFG.MINI_HP_MUL;
  const b = {
    x: base.x, y: base.y, r: CFG.E_RADIUS * CFG.BOSS_R_MULT,
    hp, maxHp: hp,
    atk: enemyBaseAtk() * CFG.BOSS_DMG_MULT,
    def: enemyBaseDef() * 1.6,
    crit: 0.10, critDmg: 1.6,
    spd: CFG.E_SPEED * CFG.BOSS_SPD_MULT,
    elem: ELEM_KEYS[milestone % 5],
    elite: true, boss: true, bossElem: ELEM_KEYS[milestone % 5],
    touchT: 0, shootT: 1.6, flash: 0, wob: 0,
    meleeCd: 2.6, meleeWarn: 0, meleeAim: 0, meleeFx: 0, stagger: 0,
    kx: 0, ky: 0, kT: 0,
    mark: null, markT: 0, burn: null, slow: null,
  };
  enemies.push(b);
  boss = b;
  cam.shake = 10;
  SFX.bossIn();
  BGM.setBoss(true);          // 音乐切激战版
  popText(players[0].x, players[0].y - 70, "BOSS 来了", "#e0b04a", true);
  document.getElementById("bossName").textContent =
    `BOSS · ${ELEMENTS[b.elem].name}属性 · 第 ${milestone} 只`;
  document.getElementById("bossBar").style.display = "block";
}

/* 进入 BOSS 预告：2.8 秒渐强，结束后才真正刷出来 */
function startBossWarning(){
  bossWarn = CFG.BOSS_BUILDUP;
  BGM.buildUp(CFG.BOSS_BUILDUP);
  const el = document.getElementById("bossWarn");
  el.style.display = "block";
  el.textContent = `BOSS 接近　${CFG.BOSS_BUILDUP.toFixed(1)}`;
}

/* 每关 10 波；全局波次只用于成长曲线 */
const globalWave = () => (stage - 1) * 10 + wave;

/* 开始一波：第 5 波小 BOSS，第 10 波关底 BOSS，其余普通波 */
function startWave(){
  wavePhase = "fight";
  milestone = (stage - 1) * 2 + (wave >= 10 ? 2 : wave >= 5 ? 1 : 0);

  const isMini  = (wave === 5);
  const isStage = (wave === 10);
  const isBoss  = isMini || isStage;

  toSpawn = isBoss ? CFG.BOSS_MINIONS
                   : Math.round(CFG.WAVE_BASE * Math.pow(CFG.WAVE_GROW, globalWave() - 1));
  spawnGapT = 0;

  const p0 = players[0];
  const lv = LEVELS[stage - 1];
  let label = `${lv.name} · ${wave}/10`;
  if (isMini)  label = `小 BOSS · ${wave}/10`;
  if (isStage) label = `${lv.boss}`;
  popText(p0.x, p0.y - 54, label, isBoss ? "#ff6b4a" : "#e0b04a", true);
  SFX.ui();

  if (isBoss){
    pendingBoss = isStage ? "stage" : "mini";
    startBossWarning();
  }
}

/* 一波清空 → 休息，再进下一波；第 5 关打完就通关 */
function finishWave(){
  if (wave >= 10){ levelClear(); return; }
  wave++;
  wavePhase = "rest";
  waveT = CFG.WAVE_REST;
  for (const p of players){
    if (p.dead) continue;
    p.hp = Math.min(p.maxHp, p.hp + p.maxHp * 0.10);
  }
}

/* =============================================================
   关底大 BOSS：每关一套特有招式
   ============================================================= */
function spawnStageBoss(){
  const st = Math.min(stage, LEVELS.length);
  const lv = LEVELS[st - 1];
  const base = enemyBaseHp() * CFG.BOSS_HP_MULT * Math.pow(CFG.BOSS_STAGE_SCALE, st - 1);
  const ang = Math.random() * 6.2832;
  const b = {
    x: clamp(players[0].x + Math.cos(ang)*420, 90, CFG.WORLD_W-90),
    y: clamp(players[0].y + Math.sin(ang)*420, 90, CFG.WORLD_H-90),
    r: CFG.E_RADIUS * CFG.BOSS_R_MULT * 1.18,
    hp: base, maxHp: base,
    atk: enemyBaseAtk() * CFG.BOSS_DMG_MULT * 1.25,
    def: enemyBaseDef() * 1.9,
    crit: 0.12, critDmg: 1.7,
    spd: CFG.E_SPEED * CFG.BOSS_SPD_MULT * 0.9,
    elem: lv.elem,
    elite: true, boss: true, stageBoss: true, lvl: st,
    ability: lv.ability,
    touchT: 0, shootT: 2.0, flash: 0, wob: 0,
    meleeCd: 3.0, meleeWarn: 0, meleeAim: 0, meleeFx: 0, stagger: 0,
    kx: 0, ky: 0, kT: 0,
    abCd: 2.2, chargeWarn: 0, chargeT: 0, chargeAim: 0, cvx: 0, cvy: 0, trailT: 0,
    mark: null, markT: 0, burn: null, slow: null,
  };
  enemies.push(b);
  boss = b;
  cam.shake = 14;
  SFX.bossIn();
  BGM.setBoss(true);
  popText(players[0].x, players[0].y - 80, lv.boss, "#ff6b4a", true);
  document.getElementById("bossName").textContent = `${lv.name} · ${lv.boss}`;
  document.getElementById("bossBar").style.display = "block";
}

/* 每帧推进关底 BOSS 的招式 */
function updateStageAbility(e, dt){
  const tgt = nearestPlayer(e);
  if (!tgt) return;
  const lowHp = e.hp / e.maxHp < 0.5;

  // ---- 冲锋（第 1 关；第 5 关也用，且残血更频繁）----
  const canCharge = (e.ability === "charge") || (e.ability === "all" && (e.lvl >= 5));
  if (canCharge){
    if (e.chargeWarn > 0){
      e.chargeWarn -= dt;
      e.chargeAim = angTo(e, tgt);      // 预警期间持续跟踪
      if (e.chargeWarn <= 0){
        e.chargeT = 0.40;
        e.cvx = Math.cos(e.chargeAim) * 920;
        e.cvy = Math.sin(e.chargeAim) * 920;
        e.meleeAim = e.chargeAim;
        e.meleeFx = 1;
        SFX.bossSwing(); cam.shake = 10;
      }
    } else if (e.chargeT > 0){
      e.chargeT -= dt;
      e.x = clamp(e.x + e.cvx*dt, e.r, CFG.WORLD_W - e.r);
      e.y = clamp(e.y + e.cvy*dt, e.r, CFG.WORLD_H - e.r);
      if (Math.random() < dt*40) burst(e.x, e.y, "#ffd27a", 2, 150);
      // 冲撞伤害
      for (const p of players){
        if (p.dead || p.invul > 0) continue;
        if (Math.hypot(p.x-e.x, p.y-e.y) > e.r + p.r + 6) continue;
        if (p.parryT > 0){
          e.hp -= p.atk * PEN.multDmg * CFG.PARRY_DMG_MUL;
          e.stagger = CFG.PARRY_STAGGER; e.flash = 1;
          e.chargeT = 0;
          popText(e.x, e.y-e.r-24, "弹反！", "#fff2b0", true);
          SFX.parry(); cam.shake = 26; cam.flash = 0.5;
        } else if (!godMode){
          const dmg = e.atk * 1.7 * mitigate(p.def);
          p.hp -= dmg; p.invul = 0.6; p.hitFlash = 1;
          popText(p.x, p.y-24, "-"+Math.round(dmg), "#ff6b6b", true);
          SFX.hurt(); cam.shake = 12;
          if (p.hp <= 0) killPlayer(p);
        }
      }
    } else if (e.stagger <= 0){
      e.abCd -= dt;
      if (e.abCd <= 0){
        e.abCd = lowHp ? 3.4 : 4.8;
        e.chargeWarn = 0.75;
        e.chargeAim = angTo(e, tgt);
      }
    }
  }

  // ---- 荆棘领域（第 2 关；第 5 关残血才用）----
  const canThorns = (e.ability === "thorns") || (e.ability === "all" && lowHp);
  if (canThorns){
    e.thCd = (e.thCd === undefined ? 2.4 : e.thCd) - dt;
    if (e.thCd <= 0){
      e.thCd = 3.6;
      for (let k = 0; k < 2; k++){
        const target = players[k % players.length];
        hazards.push({
          x: clamp(target.x + rand(-40,40), 40, CFG.WORLD_W-40),
          y: clamp(target.y + rand(-40,40), 40, CFG.WORLD_H-40),
          r: 58, delay: 0.9, life: 2.6, dmg: e.atk * 0.55,
          color: "#4caf50", tick: 0,
        });
      }
    }
  }

  // ---- 环形弹幕（第 3 关；第 5 关也有）----
  const canRing = (e.ability === "ring") || (e.ability === "all");
  if (canRing){
    e.rgCd = (e.rgCd === undefined ? 2.0 : e.rgCd) - dt;
    if (e.rgCd <= 0){
      e.rgCd = lowHp ? 2.2 : 3.0;
      SFX.shoot2();
      const n = 18, off = Math.random()*6.2832;
      for (let i = 0; i < n; i++){
        const a = off + i/n*6.2832;
        eBullets.push({ x:e.x+Math.cos(a)*e.r*0.9, y:e.y+Math.sin(a)*e.r*0.9,
          vx:Math.cos(a)*230, vy:Math.sin(a)*230, r:6, life:3.0,
          dmg: e.atk*0.8 });
      }
      rings.push({ x:e.x, y:e.y, r:8, max:120, life:.35, t:.35, color:"#4a9ec8" });
    }
  }

  // ---- 火焰路径（第 4 关；第 5 关也有）----
  const canTrail = (e.ability === "trail") || (e.ability === "all");
  if (canTrail){
    e.trailT -= dt;
    if (e.trailT <= 0 && hazards.length < 26){
      e.trailT = 0.22;
      hazards.push({ x:e.x, y:e.y + e.r*0.4, r:26, delay:0, life:1.7,
                     dmg: e.atk*0.30, color:"#e05a3c", tick:0 });
    }
  }
}
function fireBossShot(b){
  SFX.shoot2();
  const tgt = nearestPlayer(b);
  if (!tgt) return;
  const base = angTo(b, tgt);
  const n = 5, spread = 0.62;
  for (let i=0;i<n;i++){
    const a = base + (i-(n-1)/2)*(spread/(n-1));
    const sp = 240 + milestone*12;
    eBullets.push({ x:b.x+Math.cos(a)*b.r*.85, y:b.y+Math.sin(a)*b.r*.85,
      vx:Math.cos(a)*sp, vy:Math.sin(a)*sp, r:7, life:2.6,
      dmg: b.atk * 0.9, elem: b.elem });
  }
}
function nearestPlayer(from){
  let best = null, bd = Infinity;
  for (const p of players){
    if (p.dead) continue;
    const d = dist(p, from);
    if (d < bd) { bd = d; best = p; }
  }
  return best;
}

/* =====================================================================
   ⑧ 更新
   ===================================================================== */
function update(dt){
  tNow += dt;


  // ---------- 玩家 ----------
  for (const p of players){
    if (p.dead){
      p.respawnT -= dt;
      if (p.respawnT <= 0 && !over) respawnPlayer(p);
      continue;
    }

    // 移动（带惯性）
    let mx=0, my=0;
    if (keys[p.keys.left]) mx -= 1;
    if (keys[p.keys.right]) mx += 1;
    if (keys[p.keys.up]) my -= 1;
    if (keys[p.keys.down]) my += 1;
    const L = Math.hypot(mx,my) || 1;
    mx /= L; my /= L;

    const maxSpd = p.speed * PEN.multSpd;
    const tvx = mx*maxSpd, tvy = my*maxSpd;
    const acc = (mx||my) ? CFG.P_ACCEL : CFG.P_DECEL;
    const dvx = tvx - p.vx, dvy = tvy - p.vy;
    const dl = Math.hypot(dvx,dvy), mdv = acc*dt;
    if (dl > mdv && dl > 1e-6){ p.vx += dvx/dl*mdv; p.vy += dvy/dl*mdv; }
    else { p.vx = tvx; p.vy = tvy; }

    // 冲刺
    p.dashCd = Math.max(0, p.dashCd - dt);
    if (keys[p.keys.dash] && p.dashCd <= 0 && (mx||my)){
      p.dashT = CFG.P_DASH_TIME; p.dashCd = CFG.P_DASH_CD;
      p.dashX = mx; p.dashY = my;
      // 冲刺全程无敌，结束时再留一点点余量
      p.invul = Math.max(p.invul, CFG.P_DASH_TIME + CFG.P_DASH_INV);
      burst(p.x,p.y,"#6fb8e0",10,200); SFX.dash();
    }
    if (p.dashT > 0){
      p.dashT -= dt;
      p.x += p.dashX*CFG.P_DASH_SPEED*dt;
      p.y += p.dashY*CFG.P_DASH_SPEED*dt;
    } else {
      p.x += p.vx*dt; p.y += p.vy*dt;
    }
    p.x = clamp(p.x, p.r, CFG.WORLD_W-p.r);
    p.y = clamp(p.y, p.r, CFG.WORLD_H-p.r);

    // 自动索敌
    p.atkT -= dt;
    if (p.muzzle > 0) p.muzzle = Math.max(0, p.muzzle - dt*8);
    const range = CFG.P_FIRE_RANGE * PEN.multRange;
    let target = null, bd = Infinity;
    for (const e of enemies){
      const d = (e.x-p.x)**2 + (e.y-p.y)**2;
      if (d < bd && d < range*range){ bd = d; target = e; }
    }
    if (target) p.dir = angTo(p, target);

    // 近战：手动按键触发（P1 用 F，P2 用 右Ctrl）
    p.meleeT = Math.max(0, p.meleeT - dt);
    p.parryT = Math.max(0, p.parryT - dt);
    if (p.parryFx > 0) p.parryFx = Math.max(0, p.parryFx - dt*3);
    if (p.meleeAnim > 0){
      p.meleeAnim = Math.max(0, p.meleeAnim - dt*5);
      p.meleeProg = Math.min(1, p.meleeProg + dt*6);
    }
    if (p.keys.melee && keys[p.keys.melee] && p.meleeT <= 0){
      meleeSwing(p);
    }
    parryWindow(p, dt);   // 架势窗口内逐帧接子弹（必须在这里调，否则弹反不生效）


    if (p.atkT <= 0){
      p.atkT = CFG.P_ATK_INTERVAL / PEN.multAspd;
      p.muzzle = 1;

      // 弹药结算：先定这一发用什么属性，再扣
      const fireElem = (p.ammo > 0 && p.elem !== "none") ? p.elem : "none";
      if (fireElem !== "none"){
        p.ammo--;
        if (p.ammo <= 0){ p.elem = "none"; p.ammo = 0; }
      }
      SFX.shot(fireElem);

      const n = Math.max(1, Math.round(PEN.projCount));
      const spread = 0.13;
      // 金弹更快；木弹暴击 +20%
      const spdMul = fireElem === "metal" ? 1.5 : 1;
      const bonusCrit = fireElem === "wood" ? 0.20 : 0;
      for (let i=0;i<n;i++){
        const a = p.dir + (i-(n-1)/2)*spread;
        pBullets.push({
          x: p.x + Math.cos(a)*(p.r+4),
          y: p.y + Math.sin(a)*(p.r+4),
          vx: Math.cos(a)*PEN.projSpeed*spdMul,
          vy: Math.sin(a)*PEN.projSpeed*spdMul,
          r: 5, life: PEN.projLife,
          dmg: p.atk * PEN.multDmg,
          elem: fireElem, bonusCrit, owner: p,
          pierce: PEN.pierce, hit: [],
        });
      }
    }
  }

  // ---------- 玩家子弹 ----------
  for (let i = pBullets.length-1; i >= 0; i--){
    const b = pBullets[i];
    b.x += b.vx*dt; b.y += b.vy*dt; b.life -= dt;
    let dead = b.life <= 0 || b.x < -40 || b.y < -40 || b.x > CFG.WORLD_W+40 || b.y > CFG.WORLD_H+40;
    if (!dead){
      for (const e of enemies){
        if (b.hit.indexOf(e) >= 0) continue;
        if (dist(e, b) > e.r + b.r) continue;
        hitEnemy(e, b.owner || players[0], b);
        b.hit.push(e);
        if (b.pierce <= 0){ dead = true; break; }
        b.pierce--;
        break;
      }
    }
    if (dead) pBullets.splice(i,1);
  }

  // ---------- 地面危险区（荆棘 / 火痕）----------
  for (let i = hazards.length - 1; i >= 0; i--){
    const h = hazards[i];
    if (h.delay > 0){
      h.delay -= dt;
      if (h.delay <= 0) SFX.explode && burst(h.x, h.y, h.color, 8, 150);
      continue;
    }
    h.life -= dt;
    h.tick = (h.tick || 0) - dt;
    if (h.tick <= 0){
      h.tick = 0.5;
      for (const p of players){
        if (p.dead || p.invul > 0 || godMode) continue;
        if (Math.hypot(p.x-h.x, p.y-h.y) > h.r + p.r*0.6) continue;
        const dmg = h.dmg * mitigate(p.def);
        p.hp -= dmg;
        p.hitFlash = 1;
        popText(p.x, p.y-20, "-"+Math.round(dmg), "#ff9a7a");
        if (p.hp <= 0) killPlayer(p);
      }
    }
    if (Math.random() < dt*10) burst(h.x + rand(-h.r*.6, h.r*.6), h.y + rand(-h.r*.6, h.r*.6),
                                    h.color, 1, 30);
    if (h.life <= 0) hazards.splice(i,1);
  }

  // ---------- 属性球 ----------
  orbT -= dt;
  if (orbT <= 0){ orbT = CFG.ORB_INTERVAL; spawnElemOrb(); }
  for (let i = elemOrbs.length-1; i >= 0; i--){
    const o = elemOrbs[i];
    o.life -= dt;
    o.bob += dt * 3;
    let taken = false;
    for (const p of players){
      if (p.dead) continue;
      if (Math.hypot(p.x-o.x, p.y-o.y) < p.r + 15){ giveAmmo(p, o.elem); taken = true; break; }
    }
    if (taken || o.life <= 0) elemOrbs.splice(i,1);
  }

  // ---------- 敌人 ----------
  for (let i = enemies.length-1; i >= 0; i--){
    const e = enemies[i];
    e.flash = Math.max(0, e.flash - dt*5);
    e.touchT = Math.max(0, e.touchT - dt);
    e.wob += dt*6;
    if (e.markT > 0) e.markT -= dt;

    // 灼烧
    if (e.burn && e.burn.t > 0){
      e.burn.t -= dt;
      e.hp -= e.burn.dps * dt;
      if (Math.random() < dt*8) burst(e.x, e.y, "#e05a3c", 1, 60);
      if (e.burn.t <= 0) e.burn = null;
    }
    // 减速
    let spd = e.spd;
    if (e.slow && e.slow.t > 0){
      e.slow.t -= dt;
      spd *= (1 - e.slow.amt);
      if (e.slow.t <= 0) e.slow = null;
    }

    // 关底大 BOSS：先推进专属招式（冲锋 / 荆棘 / 环弹 / 火痕）
    if (e.boss && e.stageBoss && e.stagger <= 0){
      updateStageAbility(e, dt);
    }

    // BOSS：硬直 / 弹幕 / 近战
    if (e.boss){
      if (e.stagger > 0){
        e.stagger -= dt;   // 被弹反后硬直，啥也不干
      } else {
        // 弹幕
        e.shootT = (e.shootT === undefined ? 1.6 : e.shootT) - dt;
        if (e.shootT <= 0 && e.meleeWarn <= 0){
          e.shootT = Math.max(1.15, 2.4 - milestone*0.15);
          fireBossShot(e);
        }

        // 近战：先亮红圈，再砍
        e.meleeCd = (e.meleeCd === undefined ? 2.6 : e.meleeCd) - dt;
        if (e.meleeFx > 0) e.meleeFx = Math.max(0, e.meleeFx - dt*3);

        if (e.meleeWarn > 0){
          e.meleeWarn -= dt;
          if (e.meleeWarn <= 0){
            // —— 结算这一刀 ——
            e.meleeFx = 1;
            e.meleeCd = CFG.BOSS_MELEE_CD;
            SFX.bossSwing();
            cam.shake = Math.max(cam.shake, 9);
            const a0 = e.meleeAim - CFG.BOSS_MELEE_ARC/2;
            const a1 = e.meleeAim + CFG.BOSS_MELEE_ARC/2;
            rings.push({ x:e.x, y:e.y, r:20, max:CFG.BOSS_MELEE_RANGE, life:.3, t:.3, color:"#ff6b4a" });

            for (const p of players){
              if (p.dead) continue;
              const d = Math.hypot(p.x-e.x, p.y-e.y);
              if (d > CFG.BOSS_MELEE_RANGE + p.r) continue;
              if (Math.abs(angDiff(angTo(e,p), e.meleeAim)) > CFG.BOSS_MELEE_ARC/2) continue;

              if (p.parryT > 0){
                // —— 弹反成功 ——
                const pd = p.atk * PEN.multDmg * CFG.PARRY_DMG_MUL;
                e.hp -= pd;
                e.flash = 1;
                e.stagger = CFG.PARRY_STAGGER;
                p.parryFx = 1;
                p.invul = 0.5;

                // BOSS 被推开（沿"玩家 → BOSS"方向）
                const ka = angTo(p, e);
                e.kx = Math.cos(ka) * CFG.PARRY_KNOCK;
                e.ky = Math.sin(ka) * CFG.PARRY_KNOCK;
                e.kT = CFG.PARRY_KNOCK_T;

                popText(e.x, e.y - e.r - 24, "弹反！", "#fff2b0", true);
                burst(e.x, e.y, "#fff2b0", 22, 300);
                rings.push({ x:e.x, y:e.y, r:10, max:150, life:.4, t:.4, color:"#fff2b0" });
                cam.shake = 26;
                cam.flash = 0.55;
                SFX.parry();
              } else if (p.invul > 0){
                // —— 冲刺闪避：无敌帧内免疫 ——
                popText(p.x, p.y - 30, "闪避", "#9ae0ff", true);
                burst(p.x, p.y, "#9ae0ff", 12, 200);
                SFX.dash();
              } else if (!godMode){
                const dmg = e.atk * CFG.BOSS_MELEE_DMG * mitigate(p.def);
                p.hp -= dmg;
                p.invul = 0.5; p.hitFlash = 1;
                popText(p.x, p.y-24, "-"+Math.round(dmg), "#ff6b6b", true);
                burst(p.x, p.y, "#c8452d", 14, 200);
                SFX.hurt();
                cam.shake = Math.max(cam.shake, 10);
                if (p.hp <= 0) killPlayer(p);
              }
            }
          }
        } else if (e.meleeCd <= 0){
          const t2 = nearestPlayer(e);
          if (t2 && Math.hypot(t2.x-e.x, t2.y-e.y) < CFG.BOSS_MELEE_RANGE * 0.95){
            e.meleeWarn = CFG.BOSS_MELEE_WARN;
            e.meleeAim = angTo(e, t2);
          }
        }
      }
    }

    // 被弹反推开：短暂的高速位移，逐渐衰减
    if (e.kT > 0){
      e.kT -= dt;
      e.x = clamp(e.x + e.kx * dt, e.r, CFG.WORLD_W - e.r);
      e.y = clamp(e.y + e.ky * dt, e.r, CFG.WORLD_H - e.r);
      e.kx *= 0.86;
      e.ky *= 0.86;
      if (Math.random() < dt*18) burst(e.x, e.y, "#fff2b0", 1, 70);
    }

    // 硬直中不追人
    if (e.stagger > 0) spd = 0;

    // 追踪最近的活着的玩家
    const tgt = nearestPlayer(e);
    if (tgt){
      const a = angTo(e, tgt);
      e.x += Math.cos(a)*spd*dt;
      e.y += Math.sin(a)*spd*dt;

      // 接触伤害
      const dP = dist(e, tgt);
      if (dP < e.r + tgt.r && e.touchT <= 0 && tgt.invul <= 0){
        e.touchT = CFG.E_TOUCH_CD;
        if (!godMode){
          const isCrit = Math.random() < e.crit;
          const dmg = e.atk * mitigate(tgt.def) * (isCrit ? e.critDmg : 1);
          tgt.hp -= dmg;
          popText(tgt.x, tgt.y-22, "-"+Math.round(dmg), "#ff6b6b");
        }
        tgt.hitFlash = 1; tgt.invul = 0.45;
        cam.shake = Math.max(cam.shake, 6);
        burst(tgt.x, tgt.y, "#c8452d", 8, 150);
        SFX.hurt();
        if (tgt.hp <= 0) killPlayer(tgt);
      }
    }

    // 分离
    for (let j=i-1;j>=0;j--){
      const o = enemies[j];
      const dx=o.x-e.x, dy=o.y-e.y, dd=dx*dx+dy*dy;
      const min=(e.r+o.r)*0.9;
      if (dd>0.01 && dd<min*min){
        const d=Math.sqrt(dd), push=(min-d)/d*0.5;
        e.x-=dx*push; e.y-=dy*push; o.x+=dx*push; o.y+=dy*push;
      }
    }

    // 死亡
    if (e.hp <= 0){
      const col = ELEMENTS[e.elem].color;
      burst(e.x, e.y, col, e.boss?40:12, e.boss?320:180);
      if (e.boss){
        SFX.bossDie(); cam.shake = 14;
        rings.push({x:e.x,y:e.y,r:8,max:240,life:.5,t:.5,color:"#e0b04a"});
        for (const p of players) if (!p.dead) p.hp = Math.min(p.maxHp, p.hp + p.maxHp*0.3);
        for (let k=0;k<18;k++) orbs.push({x:e.x+rand(-30,30),y:e.y+rand(-30,30),r:4,
          vx:rand(-60,60),vy:rand(-60,60),life:18});
        boss = null;
        BGM.setBoss(false);
        document.getElementById("bossBar").style.display = "none";
        killsBy.boss++;
      } else {
        SFX.kill();
        if (e.elite) killsBy.elite++; else killsBy.normal++;
        for (let k=0;k<(e.elite?5:1);k++)
          orbs.push({x:e.x+rand(-10,10),y:e.y+rand(-10,10),r:4,
            vx:rand(-40,40),vy:rand(-40,40),life:14});
      }
      const credit = e.owner || players[0];
      if (credit){
        credit.totalKills++;
        if (e.boss) credit.kills.boss++;
        else if (e.elite) credit.kills.elite++;
        else credit.kills.normal++;
      }
      kills++;
      enemies.splice(i,1);
    }
  }

  // ---------- 敌方子弹（含被打回去的）----------
  for (let i = eBullets.length-1; i >= 0; i--){
    const b = eBullets[i];
    b.x += b.vx*dt; b.y += b.vy*dt; b.life -= dt;
    let dead = b.life <= 0;

    if (b.reflected){
      // 打回去的弹：只打敌人，绝不打玩家
      if (!dead){
        for (const e of enemies){
          if (Math.hypot(e.x-b.x, e.y-b.y) > e.r + b.r) continue;
          const dmg = b.dmg * CFG.PARRY_BULLET_MUL;
          e.hp -= dmg;
          e.flash = 1;
          if (b.by) e.owner = b.by;
          if (e.boss) e.stagger = Math.max(e.stagger || 0, 0.5);   // 弹回去会打断 BOSS
          popText(e.x, e.y - e.r - 8, Math.round(dmg).toString(), "#fff2b0", true);
          burst(b.x, b.y, "#fff2b0", 12, 220);
          rings.push({ x:b.x, y:b.y, r:4, max:40, life:.22, t:.22, color:"#fff2b0" });
          SFX.hit();
          dead = true; break;
        }
      }
    } else if (!dead){
      // 原始弹：打玩家
      for (const p of players){
        if (p.dead || p.invul > 0) continue;
        if (dist(p,b) > p.r + b.r) continue;
        if (!godMode){
          const dmg = b.dmg * mitigate(p.def);
          p.hp -= dmg; p.invul = 0.45; p.hitFlash = 1;
          popText(p.x, p.y-22, "-"+Math.round(dmg), "#ff6b6b");
          SFX.hurt();
          if (p.hp <= 0) killPlayer(p);
        }
        dead = true; break;
      }
    }
    if (dead) eBullets.splice(i,1);
  }

  // ---------- 经验 ----------
  for (let i = orbs.length-1; i >= 0; i--){
    const o = orbs[i];
    o.life -= dt;
    let nearest = null, nd = Infinity;
    for (const p of players){ if (p.dead) continue; const d = dist(p,o); if (d<nd){nd=d;nearest=p;} }
    if (nearest){
      if (nd < 150){ const a = angTo(o, nearest); const pull = 380*(1-nd/150)+120;
        o.vx += Math.cos(a)*pull*dt*4; o.vy += Math.sin(a)*pull*dt*4; }
      o.x += o.vx*dt; o.y += o.vy*dt; o.vx *= .94; o.vy *= .94;
      if (nd < nearest.r + 8){
        xp += CFG.XP_ORB; orbs.splice(i,1);
        while (xp >= xpNext){
          xp -= xpNext; level++;
          xpNext = Math.round(CFG.XP_BASE * Math.pow(CFG.XP_GROW, level-1));
          PEN.multDmg *= CFG.LVL_DMG_GROW;
          PEN.multHp  *= CFG.LVL_HP_GROW;
          for (const p of players){ const before = p.maxHp; p.maxHp = CFG.P_HP*PEN.multHp; p.hp += (p.maxHp-before); }
          SFX.levelup();
          if (level % CFG.MILESTONE_EVERY === 0){ openLevelUp(); return; }
        }
        continue;
      }
    }
    if (o.life <= 0) orbs.splice(i,1);
  }

  // ---------- 粒子/飘字/冲击波 ----------
  for (let i=parts.length-1;i>=0;i--){ const p=parts[i]; p.life-=dt; p.x+=p.vx*dt; p.y+=p.vy*dt;
    p.vx*=.92; p.vy*=.92; if(p.life<=0) parts.splice(i,1); }
  for (let i=texts.length-1;i>=0;i--){ const t=texts[i]; t.life-=dt; t.y+=t.vy*dt; t.vy*=.92;
    if(t.life<=0) texts.splice(i,1); }
  for (let i=rings.length-1;i>=0;i--){ const r=rings[i]; r.life-=dt;
    r.r = r.max*(1-r.life/r.t); if(r.life<=0) rings.splice(i,1); }

  // ---------- 波次状态机 ----------
  if (wavePhase === "rest"){
    waveT -= dt;
    if (waveT <= 0) startWave();
  } else {
    if (toSpawn > 0){
      spawnGapT -= dt;
      if (spawnGapT <= 0){
        spawnGapT = CFG.WAVE_GAP;
        spawnEnemy();
        toSpawn--;
      }
    } else if (enemies.length === 0){
      finishWave();
    }
  }

  // ---------- BOSS 出场预告 ----------
  if (bossWarn > 0){
    bossWarn -= dt;
    const el = document.getElementById("bossWarn");
    el.style.display = "block";
    el.textContent = bossWarn > 0 ? `BOSS 接近　${bossWarn.toFixed(1)}` : "BOSS";
    if (bossWarn <= 0){
      el.style.display = "none";
      // 第 5 波出小 BOSS，第 10 波出本关的关底 BOSS（五套不同招式）
      if (pendingBoss === "stage") spawnStageBoss();
      else spawnBoss();
    }
  }

  // ---------- 收尾 ----------
  // 一屏场地没有镜头，只保留受击震动
  cam.shake = Math.max(0, cam.shake - dt*26);
  cam.flash = Math.max(0, cam.flash - dt*2.6);

  for (const p of players){
    p.hitFlash = Math.max(0, p.hitFlash - dt*4);
    p.invul = Math.max(0, p.invul - dt);
  }
}

function killPlayer(p){
  p.hp = 0; p.dead = true;
  p.respawnT = CFG.RESPAWN_TIME;
  burst(p.x, p.y, p.color, 26, 260);
  cam.shake = 12;
  // 两人同时倒下才算失败；只要还有一个活着，倒下的那个 15 秒后回来
  if (players.every(x => x.dead)) { endGame(); return; }
  const mate = players.find(x => x !== p && !x.dead);
  if (mate) popText(mate.x, mate.y - 40, `P${p.id} 倒下 · ${CFG.RESPAWN_TIME}s 后复活`, "#ff9a7a", true);
}

/* 找一个远离敌人的安全点复活 */
function respawnPlayer(p){
  let best = null, bestScore = -1;
  for (let i = 0; i < 40; i++){
    const x = rand(60, CFG.WORLD_W - 60);
    const y = rand(60, CFG.WORLD_H - 60);
    let nearest = Infinity;
    for (const e of enemies){
      const d = Math.hypot(e.x - x, e.y - y);
      if (d < nearest) nearest = d;
    }
    if (nearest > bestScore){ bestScore = nearest; best = { x, y }; }
    if (bestScore > 260) break;
  }
  p.x = best.x; p.y = best.y;
  p.vx = 0; p.vy = 0;
  p.dead = false;
  p.hp = p.maxHp * CFG.RESPAWN_HP;
  p.invul = 2.0;              // 复活后 2 秒无敌，避免一落地就再死
  p.respawnT = 0;
  burst(p.x, p.y, p.color, 24, 220);
  rings.push({ x:p.x, y:p.y, r:8, max:130, life:.45, t:.45, color:p.color });
  popText(p.x, p.y - 34, "复活", p.color, true);
  SFX.levelup();
}

/* =====================================================================
   ⑨ 渲染
   ===================================================================== */
function render(){
  const W = cv.width, H = cv.height;
  ctx.setTransform(1,0,0,1,0,0);
  ctx.clearRect(0,0,W,H);

  // 整张地图缩放到画布内（等比铺满，四周留一点边）
  const PAD = 14;
  const fit = Math.min((W - PAD*2) / CFG.WORLD_W, (H - PAD*2) / CFG.WORLD_H);
  const offX = (W - CFG.WORLD_W*fit) / 2;
  const offY = (H - CFG.WORLD_H*fit) / 2;

  const sx = (Math.random()-.5)*cam.shake, sy = (Math.random()-.5)*cam.shake;
  ctx.save();
  ctx.translate(offX + sx, offY + sy);
  ctx.scale(fit, fit);

  // 地面
  ctx.fillStyle = "#12151c";
  ctx.fillRect(0, 0, CFG.WORLD_W, CFG.WORLD_H);

  // 网格
  const g = 68;
  ctx.strokeStyle = "#181c24"; ctx.lineWidth = 1/fit;
  for (let x=g; x<CFG.WORLD_W; x+=g){ ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, CFG.WORLD_H); ctx.stroke(); }
  for (let y=g; y<CFG.WORLD_H; y+=g){ ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(CFG.WORLD_W, y); ctx.stroke(); }

  // 场地边框
  ctx.strokeStyle = "#2b3340"; ctx.lineWidth = 4/fit;
  ctx.strokeRect(0, 0, CFG.WORLD_W, CFG.WORLD_H);

  // 经验球
  for (const o of orbs){
    ctx.beginPath(); ctx.arc(o.x,o.y,o.r,0,6.2832);
    ctx.fillStyle = "#5cb8e0"; ctx.shadowBlur = 10; ctx.shadowColor = "#5cb8e0";
    ctx.fill(); ctx.shadowBlur = 0;
  }

  // 地面危险区
  for (const h of hazards){
    if (h.delay > 0){
      const k = 1 - h.delay / 0.9;
      ctx.beginPath(); ctx.arc(h.x,h.y,h.r,0,6.2832);
      ctx.strokeStyle = h.color + "cc"; ctx.lineWidth = 2.5; ctx.stroke();
      ctx.beginPath(); ctx.arc(h.x,h.y,Math.max(2,h.r*k),0,6.2832);
      ctx.fillStyle = h.color + "33"; ctx.fill();
    } else {
      const a = Math.min(1, h.life/0.6);
      ctx.beginPath(); ctx.arc(h.x,h.y,h.r,0,6.2832);
      ctx.fillStyle = h.color + (a>0.5?"55":"33"); ctx.fill();
      ctx.strokeStyle = h.color + "99"; ctx.lineWidth = 2; ctx.stroke();
      ctx.beginPath(); ctx.arc(h.x,h.y,h.r*0.55,0,6.2832);
      ctx.fillStyle = h.color + "44"; ctx.fill();
    }
  }

  // 属性球
  for (const o of elemOrbs){
    const E = ELEMENTS[o.elem];
    const bob = Math.sin(o.bob) * 3;
    const pulse = 0.5 + 0.5*Math.sin(o.bob*1.8);
    const fade = o.life < 3 ? 0.4 + 0.6*Math.abs(Math.sin(o.bob*4)) : 1;

    ctx.globalAlpha = fade;
    ctx.beginPath();
    ctx.arc(o.x, o.y + bob, 12 + pulse*4, 0, 6.2832);
    ctx.strokeStyle = E.color + "99"; ctx.lineWidth = 2; ctx.stroke();
    ctx.beginPath();
    ctx.arc(o.x, o.y + bob, 7, 0, 6.2832);
    ctx.fillStyle = E.color; ctx.shadowBlur = 16; ctx.shadowColor = E.color;
    ctx.fill(); ctx.shadowBlur = 0;
    ctx.beginPath();
    ctx.arc(o.x, o.y + bob, 2.6, 0, 6.2832);
    ctx.fillStyle = "#ffffffcc"; ctx.fill();
    ctx.font = "bold 9px Microsoft YaHei, PingFang SC, Noto Sans CJK SC, sans-serif";
    ctx.fillStyle = E.color; ctx.textAlign = "center";
    ctx.fillText(E.name, o.x, o.y + bob - 16);
    ctx.textAlign = "left";
    ctx.globalAlpha = 1;
  }

  // 敌人
  for (const e of enemies){
    const E = ELEMENTS[e.elem];
    const wob = Math.sin(e.wob) * (e.boss?3:1.6);

    ctx.beginPath();
    ctx.ellipse(e.x, e.y + e.r*0.8, e.r*0.9, e.r*0.4, 0,0,6.2832);
    ctx.fillStyle = "rgba(0,0,0,.35)"; ctx.fill();

    // 元素光环
    ctx.beginPath();
    ctx.arc(e.x, e.y+wob, e.r + 4, 0, 6.2832);
    ctx.strokeStyle = E.color + "aa";
    ctx.lineWidth = e.boss ? 4 : 2;
    ctx.stroke();

    // 减速标记
    if (e.slow && e.slow.t > 0){
      ctx.beginPath(); ctx.arc(e.x, e.y+wob, e.r+9, 0, 6.2832);
      ctx.strokeStyle = "rgba(74,158,200,.55)"; ctx.lineWidth = 2; ctx.stroke();
    }

    // 本体（受击瞬间整只变白 + 一圈扩散白环）
    const fl = e.flash;
    ctx.beginPath();
    ctx.arc(e.x, e.y+wob, e.r, 0, 6.2832);
    if (fl > 0.05){
      ctx.fillStyle = `rgba(255,255,255,${0.55 + 0.45*fl})`;
    } else {
      ctx.fillStyle = e.boss ? "#3a1510" : "#2a1b18";
    }
    ctx.fill();
    ctx.strokeStyle = fl > 0.05 ? "#ffffff" : E.color;
    ctx.lineWidth = fl > 0.05 ? 3 : 2;
    ctx.stroke();

    // 受击白环：从体型向外扩散一圈
    if (fl > 0.05){
      const rr = e.r * (1.05 + (1 - fl) * 0.85);
      ctx.beginPath();
      ctx.arc(e.x, e.y+wob, rr, 0, 6.2832);
      ctx.strokeStyle = `rgba(255,255,255,${fl * 0.9})`;
      ctx.lineWidth = 3 * fl + 1;
      ctx.stroke();
    }

    // 冲锋轨道预警（关底 BOSS 的 charge / all）
    if (e.boss && e.chargeWarn > 0){
      const k = 1 - e.chargeWarn / 0.75;
      const L = 700;
      ctx.save();
      ctx.translate(e.x, e.y);
      ctx.rotate(e.chargeAim);
      ctx.fillStyle = `rgba(255,60,40,${0.08 + 0.22*k})`;
      ctx.fillRect(0, -e.r*1.05, L, e.r*2.1);
      ctx.strokeStyle = `rgba(255,90,60,${0.5 + 0.5*k})`;
      ctx.lineWidth = 2;
      ctx.strokeRect(0, -e.r*1.05, L, e.r*2.1);
      ctx.restore();
    }

    // BOSS 近战预警：红色扇形，越接近出手越亮
    if (e.boss && e.meleeWarn > 0){
      const k = 1 - e.meleeWarn / CFG.BOSS_MELEE_WARN;
      const a0 = e.meleeAim - CFG.BOSS_MELEE_ARC/2;
      const a1 = e.meleeAim + CFG.BOSS_MELEE_ARC/2;
      ctx.beginPath();
      ctx.moveTo(e.x, e.y);
      ctx.arc(e.x, e.y, CFG.BOSS_MELEE_RANGE, a0, a1);
      ctx.closePath();
      ctx.fillStyle = `rgba(224,70,45,${0.10 + 0.26*k})`;
      ctx.fill();
      ctx.beginPath();
      ctx.arc(e.x, e.y, CFG.BOSS_MELEE_RANGE, a0, a1);
      ctx.strokeStyle = `rgba(255,100,70,${0.55 + 0.45*k})`;
      ctx.lineWidth = 3 + 3*k;
      ctx.stroke();
      // 出手倒计时环
      ctx.beginPath();
      ctx.arc(e.x, e.y, e.r + 12, -Math.PI/2, -Math.PI/2 + 6.2832*k);
      ctx.strokeStyle = "rgba(255,90,60,.9)";
      ctx.lineWidth = 3; ctx.stroke();
    }

    // 挥砍残影
    if (e.boss && e.meleeFx > 0){
      const a0 = e.meleeAim - CFG.BOSS_MELEE_ARC/2;
      const a1 = e.meleeAim + CFG.BOSS_MELEE_ARC/2;
      ctx.beginPath();
      ctx.moveTo(e.x, e.y);
      ctx.arc(e.x, e.y, CFG.BOSS_MELEE_RANGE, a0, a1);
      ctx.closePath();
      ctx.fillStyle = `rgba(255,140,90,${0.42*e.meleeFx})`;
      ctx.fill();
    }

    // 硬直标记
    if (e.boss && e.stagger > 0){
      ctx.beginPath();
      ctx.arc(e.x, e.y, e.r + 8, 0, 6.2832);
      ctx.strokeStyle = "rgba(255,242,176,.9)";
      ctx.lineWidth = 3; ctx.stroke();
    }

    // 被附着的元素（内圈小点）
    if (e.mark && e.markT > 0){
      const mc = ELEMENTS[e.mark].color;
      ctx.beginPath(); ctx.arc(e.x, e.y+wob, e.r*0.42, 0, 6.2832);
      ctx.fillStyle = mc; ctx.shadowBlur = 12; ctx.shadowColor = mc;
      ctx.fill(); ctx.shadowBlur = 0;
    }

    // 灼烧跳字
    if (e.burn && e.burn.t > 0 && Math.random() < 0.15){
      burst(e.x + rand(-6,6), e.y - e.r*0.5, "#ff8c5a", 1, 40);
    }

    if (!e.boss && e.hp < e.maxHp){
      const w = e.r*2.2, hh = 3.5, bx = e.x-w/2, by = e.y-e.r-10;
      ctx.fillStyle = "rgba(0,0,0,.55)"; ctx.fillRect(bx,by,w,hh);
      ctx.fillStyle = E.color; ctx.fillRect(bx,by,w*clamp(e.hp/e.maxHp,0,1),hh);
    }
  }

  // 玩家子弹
  for (const b of pBullets){
    const col = ELEMENTS[b.elem].color;
    ctx.beginPath();
    ctx.moveTo(b.x - b.vx*0.018, b.y - b.vy*0.018);
    ctx.lineTo(b.x, b.y);
    ctx.strokeStyle = col + "88"; ctx.lineWidth = 4; ctx.stroke();
    ctx.beginPath(); ctx.arc(b.x,b.y,b.r,0,6.2832);
    ctx.fillStyle = col; ctx.shadowBlur = 12; ctx.shadowColor = col;
    ctx.fill(); ctx.shadowBlur = 0;
  }

  // 敌方子弹（被打回去的会变成白金配色 + 拖尾）
  for (const b of eBullets){
    const col = b.reflected ? "#fff2b0" : ELEMENTS[b.elem].color;
    if (b.reflected){
      ctx.beginPath();
      ctx.moveTo(b.x - b.vx*0.03, b.y - b.vy*0.03);
      ctx.lineTo(b.x, b.y);
      ctx.strokeStyle = "rgba(255,242,176,.6)";
      ctx.lineWidth = 5; ctx.stroke();
    }
    ctx.beginPath(); ctx.arc(b.x,b.y,b.r+3,0,6.2832);
    ctx.fillStyle = col + "33"; ctx.fill();
    ctx.beginPath(); ctx.arc(b.x,b.y,b.r,0,6.2832);
    ctx.fillStyle = col; ctx.shadowBlur = 12; ctx.shadowColor = col;
    ctx.fill(); ctx.shadowBlur = 0;
  }

  // 冲击波
  for (const r of rings){
    ctx.beginPath(); ctx.arc(r.x,r.y,r.r,0,6.2832);
    ctx.strokeStyle = r.color ? r.color + "cc" : "rgba(255,210,122,.9)";
    ctx.lineWidth = 5*(r.life/r.t)+1; ctx.stroke();
  }

  // 玩家
  for (const p of players){
    if (p.dead) continue;
    const E = ELEMENTS[p.elem];
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + p.r*0.85, p.r*0.95, p.r*0.42, 0,0,6.2832);
    ctx.fillStyle = "rgba(0,0,0,.4)"; ctx.fill();

    // 属性光环
    ctx.beginPath(); ctx.arc(p.x,p.y,p.r+6,0,6.2832);
    ctx.strokeStyle = E.color + "cc"; ctx.lineWidth = 3; ctx.stroke();

    ctx.beginPath(); ctx.arc(p.x,p.y,p.r,0,6.2832);
    ctx.fillStyle = p.hitFlash > 0 ? "#ff8f7a" : p.color;
    ctx.fill();
    ctx.strokeStyle = "#ffffff55"; ctx.lineWidth = 2; ctx.stroke();

    // 枪口
    ctx.beginPath();
    ctx.moveTo(p.x + Math.cos(p.dir)*p.r, p.y + Math.sin(p.dir)*p.r);
    ctx.lineTo(p.x + Math.cos(p.dir)*(p.r+10), p.y + Math.sin(p.dir)*(p.r+10));
    ctx.strokeStyle = E.color; ctx.lineWidth = 3; ctx.stroke();

    if (p.muzzle > 0){
      const mz = p.r + 12 + p.muzzle*6;
      ctx.beginPath();
      ctx.arc(p.x + Math.cos(p.dir)*mz, p.y + Math.sin(p.dir)*mz, 6*p.muzzle+2, 0, 6.2832);
      ctx.fillStyle = `rgba(255,240,200,${0.8*p.muzzle})`; ctx.fill();
    }

    // 近战：像钟表指针一样顺时针扫过一条刃线，带拖影
    if (p.meleeAnim > 0){
      const R = CFG.MELEE_RANGE;
      const prog = p.meleeProg;                       // 0 → 1
      const a0 = p.dir - CFG.MELEE_ARC/2;
      const head = a0 + prog * CFG.MELEE_ARC;
      const fade = p.meleeAnim;

      ctx.lineCap = "round";

      // ① 拖影：把前几个瞬间的刃线按时间递减画出来
      for (let k = 7; k >= 1; k--){
        const ang = head - k * 0.10;
        if (ang < a0) continue;
        const t = 1 - k / 8;                          // 越老越淡
        ctx.beginPath();
        ctx.moveTo(p.x + Math.cos(ang) * R * 0.28, p.y + Math.sin(ang) * R * 0.28);
        ctx.lineTo(p.x + Math.cos(ang) * R, p.y + Math.sin(ang) * R);
        ctx.strokeStyle = `rgba(255,235,190,${0.30 * t * fade})`;
        ctx.lineWidth = 1 + 5 * t;
        ctx.stroke();
      }

      // ② 主刃：一条锐利白线，从近处一直劈到边缘
      ctx.beginPath();
      ctx.moveTo(p.x + Math.cos(head) * R * 0.22, p.y + Math.sin(head) * R * 0.22);
      ctx.lineTo(p.x + Math.cos(head) * R * 1.02, p.y + Math.sin(head) * R * 1.02);
      ctx.strokeStyle = `rgba(255,255,255,${0.95 * fade})`;
      ctx.lineWidth = 3.2;
      ctx.shadowBlur = 18; ctx.shadowColor = "#fff2b0";
      ctx.stroke();
      ctx.shadowBlur = 0;

      // ③ 刃尖亮点
      ctx.beginPath();
      ctx.arc(p.x + Math.cos(head) * R, p.y + Math.sin(head) * R, 4.5, 0, 6.2832);
      ctx.fillStyle = `rgba(255,252,230,${fade})`;
      ctx.shadowBlur = 20; ctx.shadowColor = "#fff2b0";
      ctx.fill(); ctx.shadowBlur = 0;

      // ④ 还没扫到的剩余角度，用极淡的弧提示范围
      if (prog < 1){
        ctx.beginPath();
        ctx.arc(p.x, p.y, R * 0.98, head, a0 + CFG.MELEE_ARC);
        ctx.strokeStyle = `rgba(255,255,255,${0.10 * fade})`;
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
    }

    // 弹反架势（挥砍后 0.3 秒）
    if (p.parryT > 0){
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r + 11, 0, 6.2832);
      ctx.strokeStyle = `rgba(255,242,176,${0.35 + 0.45*(p.parryT/CFG.PARRY_WINDOW)})`;
      ctx.lineWidth = 2.5; ctx.stroke();
    }
    // 弹反成功闪光
    if (p.parryFx > 0){
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r + 30*(1-p.parryFx), 0, 6.2832);
      ctx.strokeStyle = `rgba(255,242,176,${p.parryFx})`;
      ctx.lineWidth = 5; ctx.stroke();
    }

    // 无敌闪烁
    if (p.invul > 0){
      ctx.beginPath(); ctx.arc(p.x,p.y,p.r+3,0,6.2832);
      ctx.strokeStyle = `rgba(255,255,255,${p.invul})`; ctx.lineWidth = 2; ctx.stroke();
    }

    // P1/P2 标签
    ctx.font = "bold 10px Microsoft YaHei, PingFang SC, Noto Sans CJK SC, sans-serif";
    ctx.fillStyle = p.color;
    ctx.textAlign = "center";
    ctx.fillText("P" + p.id, p.x, p.y - p.r - 8);
    ctx.textAlign = "left";
  }

  // 粒子
  for (const pt of parts){
    ctx.globalAlpha = Math.max(0, pt.life/pt.max);
    ctx.beginPath(); ctx.arc(pt.x,pt.y,pt.r,0,6.2832);
    ctx.fillStyle = pt.color; ctx.fill();
  }
  ctx.globalAlpha = 1;

  // 飘字
  ctx.textAlign = "center";
  for (const t of texts){
    ctx.globalAlpha = Math.max(0, t.life/t.max);
    ctx.font = (t.big ? "bold 17px " : "bold 13px ") + "Microsoft YaHei, PingFang SC, Noto Sans CJK SC, sans-serif";
    ctx.fillStyle = t.color;
    ctx.fillText(t.str, t.x, t.y);
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = "left";

  ctx.restore();

  // 全屏闪光：弹反命中时的冲击感（画在屏幕空间，不受缩放影响）
  if (cam.flash > 0){
    ctx.fillStyle = `rgba(255,255,255,${cam.flash * 0.45})`;
    ctx.fillRect(0, 0, W, H);
  }
}

/* =====================================================================
   ⑩ HUD
   ===================================================================== */
const $ = id => document.getElementById(id);
function elemChip(p){
  const E = ELEMENTS[p.elem];
  if (p.elem === "none"){
    return `<span class="elemchip" style="border-color:#3a4150;color:#6b7280">
      <i class="dot" style="background:#6b7280"></i>无属性 · 去捡球</span>`;
  }
  return `<span class="elemchip" style="border-color:${E.color};color:${E.color}">
    <i class="dot" style="background:${E.color}"></i>${E.name} ×${p.ammo}</span>`;
}
function renderHUD(){
  const a = players[0], b = players[1];
  document.querySelector(".p2").style.display = b ? "" : "none";
  const hpText = (p) => p.dead
    ? `复活 ${Math.max(0, Math.ceil(p.respawnT))}s`
    : `${Math.max(0,Math.ceil(p.hp))}/${Math.round(p.maxHp)}`;
  $("p1hp").textContent = hpText(a);
  $("p1bar").style.width = (a.dead ? 0 : clamp(a.hp/a.maxHp,0,1)*100) + "%";
  $("p1elem").innerHTML = a.dead ? "" : elemChip(a);
  $("p1kill").textContent = `击杀 ${a.totalKills}　普 ${a.kills.normal} · 精 ${a.kills.elite} · BOSS ${a.kills.boss}`;
  if (b){
    $("p2hp").textContent = hpText(b);
    $("p2bar").style.width = (b.dead ? 0 : clamp(b.hp/b.maxHp,0,1)*100) + "%";
    $("p2elem").innerHTML = b.dead ? "" : elemChip(b);
    $("p2kill").textContent = `击杀 ${b.totalKills}　普 ${b.kills.normal} · 精 ${b.kills.elite} · BOSS ${b.kills.boss}`;
  }

  $("xpbar").style.width = clamp(xp/xpNext,0,1)*100 + "%";
  $("lvTxt").textContent = level;
  $("killTxt").textContent = kills;
  $("projTxt").textContent = Math.max(1, Math.round(PEN.projCount));
  $("waveTxt").textContent = `第${stage}关 ${wave}/10`;
  $("msTxt").textContent = (wavePhase === "rest" ? "备战" : toSpawn + enemies.length);
  const s = Math.floor(tNow);
  $("timeTxt").textContent = String(Math.floor(s/60)).padStart(2,"0") + ":" + String(s%60).padStart(2,"0");

  if (boss && boss.hp > 0) $("bossHp").style.width = clamp(boss.hp/boss.maxHp,0,1)*100 + "%";

  const gm = $("gmPanel");
  if (gm.style.display === "block"){
    $("gmInfo").innerHTML = `敌人 ${enemies.length} · 弹 ${pBullets.length}/${eBullets.length}<br>
      等级 ${level} · 波次 ${wave} · 里程碑 ${milestone}`;
  }
}

/* =====================================================================
   ⑪ 升级（作用于全队）
   ===================================================================== */
/* 属性卡 = 成长卡。选属性就是选流派 */
const CARDS = [
  { id:"metal", t:"金 · 锋锐", d:"金弹 ×20　子弹速度 +15%",
    fn:()=>{ PEN.projSpeed *= 1.15; giveAmmoAll("metal", 20); } },
  { id:"wood",  t:"木 · 生机", d:"木弹 ×20　暴击率 +8%",
    fn:()=>{ for(const p of players) p.crit += 0.08; giveAmmoAll("wood", 20); } },
  { id:"water", t:"水 · 潮汐", d:"水弹 ×20　生命 +15%",
    fn:()=>{ PEN.multHp *= 1.15;
             for(const p of players){ const b=p.maxHp; p.maxHp=CFG.P_HP*PEN.multHp; p.hp += (p.maxHp-b); }
             giveAmmoAll("water", 20); } },
  { id:"fire",  t:"火 · 燎原", d:"火弹 ×20　射速 +10%",
    fn:()=>{ PEN.multAspd *= 1.10; giveAmmoAll("fire", 20); } },
  { id:"earth", t:"土 · 磐石", d:"土弹 ×20　防御 +40",
    fn:()=>{ for(const p of players) p.def += 40; giveAmmoAll("earth", 20); } },
  { id:"multi", t:"散射 · 多元", d:"每次多打 1 发　当前属性 +8 发",
    fn:()=>{ PEN.projCount += 1;
             for(const p of players){ if(p.elem !== "none") p.ammo += 8; } } },
];

/* 给全队发同一种属性的弹药 */
function giveAmmoAll(elem, n){
  for (const p of players){
    if (p.dead) continue;
    p.elem = elem;
    p.ammo = n;
    popText(p.x, p.y - 34, ELEMENTS[elem].name + " ×" + n, ELEMENTS[elem].color, true);
  }
}

function openLevelUp(){
  running = false;
  const pool = CARDS.slice(), picks = [];
  for (let i=0;i<3 && pool.length;i++){
    picks.push(pool.splice(Math.floor(Math.random()*pool.length),1)[0]);
  }
  document.getElementById("lvTitle").textContent = `属 性 选 择`;
  document.getElementById("lvDesc").textContent = `等级 ${level} · 选一张属性卡 · 决定接下来的打法`;
  const box = $("picks");
  box.innerHTML = picks.map(u =>
    `<div class="pick" data-id="${u.id}"><div class="t">${u.t}</div>
     <div class="d">${u.d}</div><div class="k">点击选择</div></div>`).join("");
  box.querySelectorAll(".pick").forEach(el => {
    el.addEventListener("click", () => {
      picks.find(x=>x.id===el.dataset.id).fn();
      $("ovLevel").classList.remove("show");
      running = true; paused = false;
      last = performance.now();
      BGM.start();
    });
  });
  $("ovLevel").classList.add("show");
}

/* =====================================================================
   ⑫ 流程
   ===================================================================== */
function startStage(n){
  stage = Math.max(1, Math.min(LEVELS.length, n));
  initAudio();
  reset();
  ["ovStart","ovLevel","ovEnd","ovPause"].forEach(id => document.getElementById(id).classList.remove("show"));
  document.getElementById("bossBar").style.display = "none";
  running = true; paused = false;
  bossWarn = 0;
  document.getElementById("bossWarn").style.display = "none";
  last = performance.now();
  BGM.setBoss(false);
  BGM.start();
  wavePhase = "rest"; waveT = 1.6; toSpawn = 0; spawnGapT = 0;
  popText(players[0].x, players[0].y - 60, "第 1 波 准备", "#e0b04a", true);
}

/* 单关通过：记进度、解锁下一关、弹祝贺 */
function levelClear(){
  running = false; over = true; paused = false;
  document.getElementById("bossBar").style.display = "none";
  BGM.setBoss(false); BGM.stop();

  if (cleared < stage){
    cleared = stage;
    try { localStorage.setItem("arena_cleared", String(cleared)); } catch(e) {}
  }

  const all = stage >= LEVELS.length;
  $("clearTitle").textContent = all ? "全 部 通 关" : "关 卡 通 过";
  $("clearSub").textContent = all
    ? "五关全破。元素精灵重新回到了这片大陆。"
    : `第 ${stage} 关 · ${LEVELS[stage-1].name} 通过，下一关已解锁`;
  $("clearStat").innerHTML =
    `用时 <b>${$("timeTxt").textContent}</b>　·　等级 <b>${level}</b>　·　击杀 <b>${kills}</b>`;
  $("btnNext").style.display = (stage < LEVELS.length) ? "" : "none";
  $("ovClear").classList.add("show");

  SFX.levelup();
  [523.25, 659.25, 783.99, 1046.5].forEach((f, i) =>
    tone({ freq: f, type: "triangle", dur: 0.55, vol: 0.085, delay: i * 0.14 }));
}

function endGame(){
  running = false; over = true; paused = false;
  document.getElementById("bossBar").style.display = "none";
  BGM.setBoss(false);
  BGM.stop();
  const rows = [["普通怪",killsBy.normal],["精英怪",killsBy.elite],["BOSS",killsBy.boss]];
  document.getElementById("endTitle").textContent = "全 员 倒 下";
  $("endStat").innerHTML =
    `<div style="display:flex;gap:16px;justify-content:center;margin-bottom:10px;font-size:13px">
       <span>存活 <b>${$("timeTxt").textContent}</b></span>
       <span>等级 <b>${level}</b></span>
       <span>波次 <b>${wave}</b></span>
       <span>里程碑 <b>${milestone}</b></span>
     </div>
     <div style="text-align:left;font-size:12.5px;margin-bottom:6px;color:#8a93a3">
       击杀明细 · 合计 <b style="color:#e8eaee">${kills}</b></div>
     ${rows.map(([k,v]) => `<div style="display:flex;justify-content:space-between;padding:5px 2px;
        border-bottom:1px solid #262c36"><span style="color:#8a93a3">${k}</span>
        <b style="font-variant-numeric:tabular-nums">${v}</b></div>`).join("")}`;
  $("ovEnd").classList.add("show");
}

/* =====================================================================
   ⑬ 主循环
   ===================================================================== */
let last = 0, acc = 0;
const STEP = 1/60;

function loop(now){
  requestAnimationFrame(loop);   // 只在这里排下一帧
  if (!last) last = now;
  let dt = (now - last)/1000;
  last = now;
  if (dt > 0.2) dt = 0.2;

  if (running && !paused){
    acc += dt;
    let guard = 0;
    while (acc >= STEP && guard++ < 8){
      update(STEP);
      acc -= STEP;
      if (!running || paused) break;
    }
  } else acc = 0;

  render();
  renderHUD();
}

/* =====================================================================
   ⑭ 适配 / 启动
   ===================================================================== */
function resize(){
  const r = cv.getBoundingClientRect();
  const dpr = Math.min(2, devicePixelRatio || 1);
  const w = r.width > 10 ? r.width : 1180;
  const h = r.height > 10 ? r.height : 738;
  cv.width = Math.round(w*dpr);
  cv.height = Math.round(h*dpr);
  ctx.setTransform(1,0,0,1,0,0);
}
addEventListener("resize", resize);
document.getElementById("wrap").addEventListener("pointerdown", () => { try{ window.focus(); }catch(e){} });

/* GM 按钮 */
document.querySelectorAll(".gmbtn").forEach(btn => {
  btn.addEventListener("click", () => {
    SFX.gm();
    const a = btn.dataset.a;
    if (a === "xp") xp += xpNext;
    else if (a === "hp") players.forEach(p => { p.hp = p.maxHp; p.dead = false; });
    else if (a === "god"){ godMode = !godMode; btn.textContent = godMode ? "无敌 ✓" : "无敌"; }
    else if (a === "swarm") for (let i=0;i<20;i++) spawnEnemy();
    else if (a === "boss"){ spawnBoss(); }
    else if (a === "clear"){ enemies.length = 0; eBullets.length = 0; boss = null;
      BGM.setBoss(false);
      document.getElementById("bossBar").style.display = "none"; }
  });
});

/* 图例 */
$("legend").innerHTML = ELEM_KEYS.map(k => {
  const E = ELEMENTS[k];
  return `<span><i class="dot" style="background:${E.color}"></i>${E.name} · ${E.fx}</span>`;
}).join("") + `<span style="color:#e0b04a">克制 ×2 ｜ 被克 ×0.8 ｜ 异属性附着 → 反应爆炸</span>`;

/* 开局起始属性选择 */
function buildPicker(elId, pid){
  const el = document.getElementById(elId);
  el.innerHTML = ELEM_KEYS.map(k => {
    const E = ELEMENTS[k];
    const on = SEL[pid] === k;
    return `<div class="echip ${on ? "on" : ""}" data-k="${k}"
      style="${on ? `background:${E.color};border-color:${E.color}` : `border-color:${E.color}55`}">${E.name}</div>`;
  }).join("");
  el.querySelectorAll(".echip").forEach(c => {
    c.addEventListener("click", () => {
      SEL[pid] = c.dataset.k;
      SFX.ui();
      buildPicker(elId, pid);
    });
  });
}
buildPicker("pick1", 1);
buildPicker("pick2", 2);

/* ---------- 关卡选择 ---------- */
function renderLevels(){
  const box = $("levelList");
  box.innerHTML = LEVELS.map((lv, i) => {
    const n = i + 1;
    const E = ELEMENTS[lv.elem];
    const unlocked = n <= cleared + 1;
    const cls = "lvcard" + (n === stage ? " sel" : "") +
                (unlocked ? "" : " locked") + (n <= cleared ? " cleared" : "");
    return `<div class="${cls}" data-n="${n}">
      <div class="n">第 ${n} 关</div>
      <div class="b" style="color:${unlocked ? E.color : "#5d6572"}">
        ${unlocked ? lv.boss : "🔒 未解锁"}</div>
      <div class="h">${unlocked ? lv.hint : "先通过前一关"}</div>
    </div>`;
  }).join("");
  box.querySelectorAll(".lvcard").forEach(c => {
    c.addEventListener("click", () => {
      const n = Number(c.dataset.n);
      if (n > cleared + 1) { SFX.hurt(); return; }   // 锁着，响一声就行
      stage = n;
      SFX.ui();
      renderLevels();
    });
  });
}

/* 回到选关界面 */
function toSelect(){
  ["ovEnd","ovClear","ovPause","ovLevel"].forEach(id => document.getElementById(id).classList.remove("show"));
  stage = Math.min(stage, cleared + 1);
  renderLevels();
  $("ovStart").classList.add("show");
  running = false; paused = false; over = false;
  BGM.setBoss(false); BGM.stop();
}

/* 模式选择：单人 / 双人 */
(function(){
  const box = document.getElementById("pickMode");
  function paint(){
    box.querySelectorAll(".echip").forEach(c => {
      const on = Number(c.dataset.m) === MODE;
      c.classList.toggle("on", on);
      c.style.background = on ? "#5cb8e0" : "";
      c.style.borderColor = on ? "#5cb8e0" : "#333b48";
    });
    document.getElementById("pick2").style.opacity = MODE === 1 ? ".35" : "1";
    document.getElementById("pick2").style.pointerEvents = MODE === 1 ? "none" : "auto";
  }
  box.querySelectorAll(".echip").forEach(c => {
    c.addEventListener("click", () => { MODE = Number(c.dataset.m); SFX.ui(); paint(); });
  });
  paint();
})();

reset();
resize();
$("btnStart").addEventListener("click", () => startStage(stage));
$("btnAgain").addEventListener("click", toSelect);
$("btnResume").addEventListener("click", togglePause);
$("btnRestart").addEventListener("click", () => { SFX.ui(); startStage(stage); });
$("btnNext").addEventListener("click", () => { SFX.ui(); startStage(stage + 1); });
$("btnBack").addEventListener("click", () => { SFX.ui(); toSelect(); });
renderLevels();
requestAnimationFrame(loop);
</script>
</body>
</html>









































































