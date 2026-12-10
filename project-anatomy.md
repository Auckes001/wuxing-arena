# 代码地图与不变量

> 目标：你要加东西时，不用重新读 3800 行，直接知道**改哪个函数、动哪个变量、会碰到谁的线**。

## 一、文件结构

```
<style>                ① 外观（.overlay / .card / .picks / .lvcard / .btn）
<div id="...">         ② 界面：血条、GM 面板、各种 overlay
<script>               ③ 逻辑，按 ①~⑬ 固定顺序排
```

`<script>` 里的区块顺序（搜索注释里的 ①②③ 区块名即可跳转）：

| 区块 | 内容 | 主要符号 |
|---|---|---|
| ① | 五行配置 + 全部数值 | `ELEMENTS` `ELEM_KEYS` `LEVELS` `CFG` |
| ② | 音效（全合成） | `tone` `noise` `timpani` `SFX` `BGM` |
| ③ | 全局状态 | 见下节 |
| ④ | 输入 | `keys` `KEYMAP` |
| ④.5 | 鼠标 | `MOUSE`（世界坐标 + 是否用过）`VIEW`（render 里存下的变换）`screenToWorld` `tryMelee` |
| ⑤ | 工具 | `rand` `clamp` `angTo` `angDiff` `burst` `popText` `shake` `addStop` `addPunch` `hitSpark` |
| ⑤.4 | 打击感工具 | 同上 |
| ⑤.5 | 新手引导 | `TUT_STEPS` `tutEvent` `nextTutStep` `tutTick` |
| ⑥ | 刷怪 | `pickEnemyType` `spawnEnemy` `AFFIXES` `updateEnemyType` `spawnBoss` `spawnStageBoss` `startWave` `finishWave` `tierHp/Atk/Def` |
| ⑥.6 | 武器类构筑 | `updateWeapons` `fireLaser` `updateProjectilesExtra`（`booms` / `beams`） |
| ⑦ | 战斗结算 | `mitigate` `elemMultiplier` `dmgGlobal` `hitEnemy` `explode` `hurtArea` |
| ⑧ | 每帧逻辑 | `update` |
| ⑧.5 | 地图 | `MAPS` `srand/srnd` `mapCanvas` `paintMap` `paintDetail` `paintBlade/Forest/Water/Lava/Void` `hexA` |
| ⑨ | 绘制 | `drawPlayerBody` `drawEnemyBody` `drawBossBody` `drawTimeStopVeil` `drawMinimap` `render` |
| ⑩ | HUD | `wheelGeom` `drawWheelHUD` `elemChip` `skillChip` `renderHUD` |
| ⑪ | 升级 | `RARITY` `CARDS` `cardStacks` `drawCards` `cardPool` `recalcMaxHp` `giveAmmoAll` `openLevelUp` |
| ⑪.5 | 宝箱与成型 | `TAG_BOON` `tagBoons` `takeCard` `checkTagBoons` `spawnChest` `openChest` `tickChests` `drawChests` `grantRandomCard` |
| ⑫ | 流程 | `startStage` `levelClear` `endGame` |
| ⑫.5 | **远征（肉鸽）** | `RUN` `PROFILE` `startRun` `enterRoom` `runRoomClear` `openRoute` `chooseRoute` `bankRun` `runWin` `runOver` `toHub` `renderHub` `buyMeta` `cycleTier` `buildSummaryHTML` `dayKey` `hashSeed` `dailyDone` `startDaily` `ROOM_MODS` `roomMod` `modSpawnMul` |
| ⑫.6 | 菜单 / 设定 | `showOnly` `OVERLAYS` `toMenu` `openSettings` `closeSettings` `setTab` `renderBinds` `keyLabel` `renderModeDaily` `paintPlayers` `BINDS` `KEYMAP` `rebuildKeymap` `bindKey` `resetBinds` `VOL` `MASTER` |
| ⑬ | 主循环 | `loop` `STEP` `acc` `hitStop` |
| ⑭ | 适配/启动 | `resize` GM 按钮、按钮绑定 |

## 二、全局状态（都在 ③ 和 ⑫.5 里，改之前先认清归属）

**世界实体**：`players` `enemies` `pBullets` `eBullets` `elemOrbs` `hazards` `chests` `booms` `beams` `trails` `orbs` `parts` `texts` `rings` `items` `boss`

**进度**：`stage` `wave` `wavePhase`（`rest`/`fight`）`waveT` `toSpawn` `spawnGapT` `milestone` `level` `xp` `xpNext` `kills` `killsBy`

**运行态**：`running` `paused` `over` `godMode` `hitStop` `cam`（`cx/cy/vx/vy` 是镜头，`shake/shakeA/flash/punch/hurt` 是表现）`tNow` `cleared`

**构筑**：`PEN`（全队倍率，**升级卡直接改它**）`SEL`（开局属性）`MODE`（1/2 人）

**远征**：`RUN`（一局，死了清空）、`PROFILE`（永久，`localStorage` 键 `arena_meta_v1`）

**顺序要点**：`reset()` 会把 `PEN` 打回 1。所以远征跨层继承必须在 `reset()` **之后**用
`applyCarry()` 把快照盖回去——这是这套代码里最容易写错的一处。

## 三、三条关键调用链

**1. 主循环**
```
loop(now)
 ├ dt 上限 0.2s（切标签回来不会瞬移）
 ├ hitStop > 0 → dt *= CFG.HITSTOP_SCALE（世界慢，渲染照跑）
 ├ acc += dt → while(acc >= 1/60 && guard < 8) update(1/60)
 └ render() → renderHUD()
```

**2. 一波**
```
startWave() → wavePhase="fight"，算 toSpawn，第 5/10 波发 startBossWarning()
update() 清空敌人 → finishWave()
 ├ wave < 10 → wave++，rest，回 10% 血
 └ wave >= 10 → levelClear()
```

**3. 远征一层（新增）**
```
levelClear()            ← 第 10 波 BOSS 死
 ├ RUN 存在 → runRoomClear()
 │   ├ 存 RUN.carry（PEN/等级/属性/弹药/血量%）
 │   ├ 结算魂火（保底 2 + 无人倒下 2 + 终层 5）
 │   ├ depth++ → 满 4 层 → runWin()
 │   └ 否则 openRoute(gain)
 ├ 玩家在 ovRoute 里点门 → chooseRoute(n)
 └ enterRoom(n, carry) → reset() → applyMeta() → applyCarry() → 开打
死亡：killPlayer() 全员倒下 → endGame() → runOver() → bankRun() → PROFILE 落盘
```

## 四、改动入口表

| 你想改 | 改哪 |
|---|---|
| 某个反馈有多顿 | `CFG.HITSTOP_*`；调用点 `addStop()` |
| 顿帧有多彻底 | `CFG.HITSTOP_SCALE`（0 = 完全定格） |
| 震屏幅度/方向 | `shake(amp, dir)` 的第一个数字 / 第二参数 |
| 镜头推近 | `addPunch(v)`，上限 `CFG.PUNCH_MAX` |
| 怪的血/攻/成长 | `CFG.E_HP` `E_ATK` `E_HP_GROW` `E_ATK_GROW` |
| 波次数量/节奏 | `CFG.WAVE_BASE` `WAVE_GROW` `WAVE_REST` |
| 升级卡 | `CARDS`（`tag`/`rarity`/`max`），`fn()` 里改 `PEN` 或 `players`；**新 PEN 字段必须进 `resetPen()`** |
| 全局增伤条件 | `dmgGlobal()`（残血 / 时停集中在这里） |
| 血上限重算 | `recalcMaxHp()`（会把营地 +15 也算进去） |
| 新属性球行为 | `giveAmmo` / `pickupItem` |
| 新小怪 | `pickEnemyType` → `spawnEnemy` → `updateEnemyType` → `drawEnemyBody` |
| BOSS 招式 | `updateStageAbility`，按 `e.hp / e.maxHp` 分阶段 |
| 新地图 | `MAPS` + `paintXxx` + `paintMap` 里加一行 |
| 路线层数/分支 | `RUN_POOLS`（`RUN_DEPTH` 跟着改） |
| 魂火经济 | `CELLS_CLEAR` `CELLS_CLEAN` `CELLS_FINAL`、`META_DEFS` 的 `cost` |
| 宝箱 / 诅咒时长 | `spawnChest()`、`CFG.CURSE_KILLS` |
| 精英词条 | `AFFIXES`（颜色/文案）+ `eliteAffixes(tier)` + `hasAffix(e,id)`（判断统一走它） |
| 难度阶 | `PROFILE.tier/maxTier`、`tierHp/tierAtk/tierDef()`（**只在这里乘**）、`cycleTier()` |
| 限时门 | `CFG.TIME_DOOR` / `CFG.TIME_DOOR_CELLS`、`runRoomClear()` 里的 `secs` |
| 每日挑战 | `dayKey()` / `hashSeed()` / `startDaily()` / `PROFILE.daily`（**日期必须用 UTC**，否则跨时区不一致） |
| 镜头手感 | `updateCamera()` 的 `K` / `DAMP`；镜头边界由 `CFG.VIEW_W/H` 与 `CFG.WORLD_*` 决定 |
| 世界尺寸 | `CFG.WORLD_W/H`（世界）与 `CFG.VIEW_W/H`（一屏看到多少）**分开改**，改错一个画面就错位 |
| 刷怪位置 | `edgePoint()`：现在按镜头外一圈算，别改回世界边缘 |
| 武器卡 | `updateWeapons()` + 渲染里 `beams` / `booms` / 光球三段 |
| 菜单 / 界面切换 | `showOnly(id)` + `OVERLAYS` 名单；新加弹窗记得把 id 加进名单 |
| 按键 / 改键 | `DEFAULT_BINDS` → `BINDS` → `rebuildKeymap()` → `KEYMAP`；`bindKey()` 会自动摘掉冲突键 |
| 音量 | `VOL.master` + `applyVolume()`（总线 `MASTER`），存档键 `arena_vol_v1` |
| 房间因子 | `ROOM_MODS` + `roomMod(stage, depth)`；数量改 `modSpawnMul()`，构成改 `pickEnemyType()`，精英改 `spawnEnemy()` |
| 暂停页面板 | `buildSummaryHTML()` |
| 成型阈值 / 效果 | `TAG_BOON`（`n` 是张数门槛，`apply()` 里改 `PEN` 或 `tagBoons`） |
| 永久强化效果 | `applyMeta()` |
| 存档字段 | `loadProfile` / `saveProfile`（**只能加字段，不能改旧字段含义**） |

## 五、七个已经踩过的坑

1. **`e.stagger <= 0` 永远为 false**：小怪没有 `stagger` 字段，`undefined <= 0` 是 `false`，
   整个类型分支一次都不执行。写 `!(e.stagger > 0)`。
2. **顿帧挂错位置**：自动射击 0.42s 一发，每发都顿就变成「掉帧感」。只给暴击/克制/反应/弹反/BOSS 死。
3. **震屏用随机方向**：双轴随机像手机振动。要沿冲击方向来回（`shake(amp, dir)`）。
4. **地图里用 `Math.random()`**：每帧地板都在变。地图一律 `srnd()`；路线一律 `runRand()`。
5. **中文输入法**：`e.key` 会变成 `"Process"`，必须用 `e.code`（且已做 `KEYMAP` 映射）。
6. **在 `render()` 里画地板/建对象**：地板必须烘焙进离屏 canvas，运行时只 `drawImage` 一次。
7. **结算不幂等**：`bankRun()` 有 `RUN.banked` 守卫。死亡和通关都会调它，重复调用不能刷魂火——
   `run_test.mjs` 里专门有一条断言盯这个。
8. **卡加成换层后消失**：卡改的是 `p.crit` / `p.def` / `p.speed`，而 `runRoomClear()` 的 `carry`
   最初只存了 `elem/ammo/maxHp`。换层后加成静默丢失，玩家只会觉得「这张卡好像没用」。
   以后给玩家加新属性，`runRoomClear()` 和 `applyCarry()` 必须同时改。`card_test.mjs`【7】盯这个。
9. **诅咒不要写在伤害路径里**：受击有六处分叉（近战/BOSS 近战/弹幕/危险区/冲刺碰撞/自爆），
   逐个加「诅咒即死」必然漏一处。改用「每帧把血压到 1」（`tickChests`），任何伤害自然致死，
   一处代码覆盖全部来源。`chest_test.mjs`【3】盯这个。
10. **世界空间 / 屏幕空间混用**：渲染里 `ctx.restore()` 之后才是屏幕空间（暗角、闪白、五行环、小地图）。
    在世界空间里画 `fillRect(0,0,W,H)` 只会盖住世界左上角一块。加新 HUD 一律先 `setTransform(DPR,0,0,DPR,0,0)`。
11. **镜头相关的东西要用 `cam.cx/cy` 算**：刷怪（`edgePoint`）、复活点（`respawnPlayer`）都相对镜头；
    写成相对世界中心，玩家跑到地图另一头就会「刷不出来 / 复活在千里之外」。

## 六、加新东西的最小套路

> 一个游戏对象永远是「数据 → 更新 → 渲染」三段。

1. 在 ③ 声明数组/状态
2. 在 `update()` 里遍历它改数值
3. 在 `render()` 里遍历它画出来
4. 在 `reset()` 里清空它（**漏这步会导致重开后残留**）
5. 加一条断言到对应 `*_test.mjs`
