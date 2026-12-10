# 远征（肉鸽）系统规格

## 一、两层状态

```js
// 一局：死了就没了（但 PROFILE 不动）
RUN = {
  seed:   0x9f3c1a2b,   // uint32，路线和所有随机都由它派生
  depth:  0,            // 当前在第几层（0 起）；破一层 +1
  path:   [1, 3],       // 已经走过的关号，用来避免同一次远征重复进同一群系
  cells:  0,            // 这一局赚到的魂火（还没入账）
  carry:  null,         // 上一层留下的构筑快照，进下一层时用掉
  start:  0,            // performance.now()
  over:   false,        // 这一局是否已结束
  banked: false,        // 魂火是否已入账（幂等守卫，别删）
  offers: [],           // 当前这层的两扇门
}

// 永久：localStorage["arena_meta_v1"]
PROFILE = {
  cells: 0,                     // 魂火余额
  lv:    { hp: 0, ammo: 0, card: 0 },
  runs:  0,                     // 打过几局
  best:  0,                     // 最深破到第几层
}
```

**铁律**：`RUN` 里的东西不许写进 `PROFILE`。死亡只清 `RUN`，`PROFILE` 只由 `bankRun()` 改。
`loadProfile()` 对缺字段做 `|0` 兜底，所以**加字段安全，改旧字段含义不安全**。

## 二、路线生成

```js
RUN_DEPTH = 4
RUN_POOLS = [[1], [2, 3], [3, 4], [5]]   // 第 depth 层能进哪几关
```

`rollOffers(depth)`：

1. 取本层池子
2. 过滤掉 `RUN.path` 里已经去过的（避免四层里重复同一群系）
3. 全去过了就退回完整池子（保证永远有路）
4. 用 `runRand(RUN.seed, depth + 11)` 做 Fisher-Yates
5. 取前 2 个；只剩 1 个时就是「唯一出路」

**为什么用 mulberry32 而不是 `Math.random()`**：同一 seed 必须复现同一条路线。
以后做每日挑战、分享种子、录像复盘，全靠这个性质。`run_test.mjs`【4】盯着它。

**为什么池子这样切**：第 1 层固定从锋刃之厅起（引导 + 难度基线），第 4 层固定终焉王座（收束）。
中间两层才给选择权——第一次选择发生在第 1 次破层后，约 4 分钟，符合「每几分钟给一次选择」的节奏。

## 三、层与层之间传什么

破层时 `runRoomClear()` 存快照：

```js
RUN.carry = {
  pen:   { ...PEN },     // multDmg / multHp / projCount / pierce / projSpeed ...
  level, xp, xpNext,     // 升级进度
  players: [{ id, elem, ammo, maxHp, hpPct }],
}
```

进下一层 `enterRoom(n, carry)` 的顺序**不能反**：

```js
reset();        // 清场，同时把 PEN 打回 1（这就是为什么必须后恢复）
applyMeta();    // 营地的永久强化（起始血 / 起始弹药）
applyCarry(carry);  // 盖回上一层的构筑 + 回 30% 血
```

层间回血：`hpPct + 0.3`，上限 100%。不要再加。

## 四、魂火经济

| 来源 | 数量 |
|---|---|
| 破一层（保底） | `CELLS_CLEAR` = 2 |
| 这一层没人倒下 | `CELLS_CLEAN` = 2 |
| 终焉王座额外 | `CELLS_FINAL` = 5 |
| 死亡 | 0（但已赚的魂火照样带走） |

一局满打满算：2+2 / 2+2 / 2+2 / 2+2+5 = **21**；打崩在第 2 层约 **8**。

商店（`META_DEFS`）：

| 项 | 效果 | 单价 | 上限 | 总价 |
|---|---|---|---|---|
| 体魄 | 起始生命 +15 | 20 | 5 | 100 |
| 补给 | 起始弹药 +4 | 15 | 5 | 75 |
| 卡槽 | 升级四选一 | 60 | 1 | 60 |

总价 235，约 11–15 局买满。首次解锁在第 1–2 局。

**设计意图**：`体魄` 和 `补给` 是「变强但没意思」的项，故意便宜、让人先尝到甜头；
`卡槽` 是真正改变体验的项，故意贵，作为中期目标。这符合「解锁新选项优先于纯数值」的原则。

## 五、流程与边界情况

| 情况 | 行为 |
|---|---|
| 选关模式 | `RUN === null`，`levelClear()` 走原逻辑，解锁进度、`cleared` 正常写 |
| 远征破层 | `levelClear()` 检测到 `RUN` → `runRoomClear()`，**不写** `cleared`（远征不解锁关卡） |
| 死亡（单人） | 倒下即 `endGame()`，没有复活倒计时；远征同样结束并结算魂火 |
| 死亡结算 | `endGame()` → `runOver()` → `bankRun()`，弹窗标题「远 征 结 束」 |
| 通关 | 第 4 层破完 → `runWin()`，标题「远 征 完 成」，魂火同样入账 |
| 重复结算 | `bankRun()` 看 `RUN.banked`，第二次直接 return |
| 暂停里「重新开始」 | 远征中等于**放弃本局**（`toHub()`），不允许原地重开刷构筑 |
| `R` 键 | 同上，远征里是回营地，不是重开本层 |
| 回营地 | `toHub()`：清 `RUN`、重读 `PROFILE`、刷 `hubRow`、弹回选关页 |
| 新手引导 | 远征里**不触发**（只在选关模式的第 1 关跑），远征默认你已经会玩 |
| 浏览器存档被清 | `loadProfile()` 返回全 0 的 base，不会崩 |

## 六、UI 挂点

| id | 作用 |
|---|---|
| `btnRun` | 开始远征（选关页主按钮） |
| `btnStart` | 选关模式（原流程） |
| `ovRoute` / `routeTitle` / `routeSub` / `routeList` / `routeMeta` | 破层后的两扇门 |
| `hubRow` | 营地：魂火余额 + 三项强化按钮（`.echip` 复用现有样式） |
| `btnAgain` | 文案随模式切换：「返 回 营 地」/「返 回 选 关」 |

## 七、下一步扩展（按这个顺序改）

1. **卡池**：`CARDS` 加 `tag` / `rarity`，`openLevelUp` 按 tag 加权抽
2. **诅咒**：`P.curse` 计数 + `hitPlayer` 里的拦截 + HUD 提示
3. **限时门**：`RUN.roomStart` 记时间，破层时判 90 秒
4. **难度阶**：`PROFILE.tier`，进层时按阶乘怪物数值
5. **每日挑战**：`seed = hash(UTC 日期)`，`RUN.daily = true`，禁重开
