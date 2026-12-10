# 验证：16 个脚本，别只靠手玩

## 怎么跑

`node` 不在 PATH 上，用打包进来的那个：

```powershell
$node = "C:\Users\Auckesy\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe"
cd 作品_竞技场
& $node run_test.mjs
```

## 各脚本覆盖什么

| 脚本 | 覆盖 | 断言数 |
|---|---|---|
| `check_game.py` | 静态检查：DOM 引用是否存在、未定义调用、写了没用的函数、主循环里混 DOM 操作 | — |
| `smoke_test.mjs` | 加载即崩、120 秒长跑、五套 BOSS 招式、通关流程 | 5 |
| `flow_test.mjs` | 选关解锁、通关存档、P1 倒下不结束、15 秒复活、全员倒下才失败 | 16 |
| `tutorial_test.mjs` | 六步引导每步都要动作才推进、跳过、重看、引导后正常开波 | — |
| `impact_test.mjs` | 震屏方向、顿帧真的停住世界、击退、五关地图烘焙与渲染、重开清干净 | — |
| `skills_test.mjs` | 时停冻敌人不冻玩家、完美闪避判定、子弹时间倍率、三种小怪行为与出怪比例 | — |
| `parry_test.mjs` | 弹反窗口、子弹方向反转、打中 BOSS 掉血 + 硬直、连挥重置动画 | 9 |
| `run_test.mjs` | **远征**：开局、破层、路线、构筑继承、种子复现、死亡结算、永久强化、买不起、通关、回营地 | 34 |
| `card_test.mjs` | **属性卡**：卡池结构、同轮不重复、稀有度分布、抽满上限退出池子、处决/破甲/残血增伤、四张联动牌、三张武器卡、玩家属性跨层不丢 | 39 |
| `chest_test.mjs` | **宝箱与成型**：刷箱位置、开箱只给稀有/传说、血锁 1 一击致死、杀满解咒、六种 tag 成型各触发一次、魂火加成进结算 | 27 |
| `meta_test.mjs` | **难度阶 / 限时门 / 精英词条**：每阶数值、解锁与循环、90 秒分界、三种词条分布与行为（爆裂伤玩家、荆棘反伤）、二阶双词条、构筑面板文案 | 27 |
| `daily_test.mjs` | **每日挑战 / 房间因子**：日期种子、固定 0 阶、一天一次与次日恢复、因子可复现、蜂拥/空场数量、箭雨构成、精英把守翻倍 | 20 |
| `camera_test.mjs` | **镜头与大地图**：跟随滞后、停下过冲再拉回、镜头不越界、收敛到角色、怪刷在镜头外 | 15 |
| `input_test.mjs` | **鼠标输入**：屏幕→世界换算、准星定朝向、左键按住才开火、右键近战冷却、纯键盘兜底、射速 | 10 |
| `fx_test.mjs` | **特效层**：残影出现并淡出、元素压边淡出、粒子不泄漏、五种状态渲染不抛错、小地图空场 | 12 |
| `ui_test.mjs` | **界面与设定**：菜单单层显示、人数/起手属性、改键与冲突/存档/恢复默认、音量存档、暂停→设定→返回、中途退出结算 | 30 |

改动对应的必跑集：

| 你改了什么 | 至少跑 |
|---|---|
| 远征 / 存档 / 路线 | `run_test.mjs` + `smoke_test.mjs` |
| 每日挑战 / 房间因子 | `daily_test.mjs` + `run_test.mjs` |
| 镜头 / 世界尺寸 / 刷怪位置 | `camera_test.mjs` + `impact_test.mjs` |
| 鼠标 / 射击 / 近战 | `input_test.mjs` + `parry_test.mjs` |
| 特效 / 粒子 / 渲染健壮性 | `fx_test.mjs` + `impact_test.mjs` |
| 界面 / 菜单 / 设定 / 改键 | `ui_test.mjs` |
| 属性卡 / 稀有度 / 伤害乘区 | `card_test.mjs` + `run_test.mjs` |
| 打击感数值 | `impact_test.mjs` + `parry_test.mjs` |
| 技能 / 小怪 / BOSS | `skills_test.mjs` + `smoke_test.mjs` |
| 流程 / 引导 | `flow_test.mjs` + `tutorial_test.mjs` |
| 任何 `CFG` 数值 | `sim_arena.mjs`（看中位存活）+ 上面相关的 |

## 写法：抄 `run_test.mjs` 的骨架

三个桩缺一不可：

1. **Canvas 桩**：`Proxy`，任何方法都返回空函数，属性可写
2. **DOM 桩**：`getElementById` 返回带 `classList` 的假元素
3. **localStorage 桩**：`Map` 实现，否则测不出「存档真的写进去了」

⚠️ **关键区别**：`smoke_test.mjs` 的 `classList` 是空实现（`add/remove` 什么都不做，`contains` 永远 `false`），
所以它**测不出弹窗有没有弹**。要断言 UI 状态，用 `run_test.mjs` 里那种带 `Set` 的 classList 桩：

```js
const cls = new Set();
classList = {
  add(...c) { c.forEach(x => cls.add(x)); },
  remove(...c) { c.forEach(x => cls.delete(x)); },
  contains(c) { return cls.has(c); },
}
```

## 断言写什么

**不要断言实现细节，断言玩家能感知的结果**：

- 好：`RUN.depth === 4`、`PROFILE.cells === 21`、`PEN.multDmg === 1.5`、`shown("ovRoute")`
- 坏：`runRoomClear 被调用 1 次`、`内部数组长度 === 37`

**每个断言要能失败**。写之前先想：如果我把它写错，这条会红吗？
「魂火大于 0」比「魂火等于 42」弱，但当经济还在调时，前者更耐用；等数值定稿再收紧。

## 常见假阳性

| 现象 | 原因 |
|---|---|
| 弹窗断言永远通过 | classList 是空桩 |
| 存档断言永远通过 | localStorage 桩没存（`setItem` 空实现） |
| 长跑「无异常」但其实没跑 | `update()` 内部提前 return，状态没动——顺手断言一个状态（wave 有涨） |
| 通关断言通过但没结算 | `bankRun()` 幂等守卫把第二次吞了，检查 `RUN.banked` |

## 改测试文件的两个坑

1. **不要用 PowerShell 批量替换 UTF-8 文件**。`Get-Content | Set-Content` 会按系统 ANSI（GBK）解码，
   中文注释全变乱码、换行被 `-NoNewline` 吃掉，文件直接语法错误。用编辑工具，一次一处。
2. **桩里的 `Math.random()` 是真的随机**。涉及稀有度/词条分布的断言，用「循环 N 次统计」而不是
   「跑一次断言一定出现」，否则测试会偶发失败。

另外：`check_game.py` 用正则剥模板字符串。**字符串里出现裸反引号**（哪怕写在双引号里）会让它的
剥离错位，把后面半个文件当成字符串，一次性误报十几个「未定义函数」。遇到这种批量误报，先数反引号。

## 新增功能的标准动作

1. 先写一条会红的断言（描述期望行为）
2. 实现
3. 跑到全绿
4. 把这条断言的名字写进本文的表格

**没有断言的功能不算做完**——这个项目最值钱的部分就是「它不是靠手玩调出来的」。
