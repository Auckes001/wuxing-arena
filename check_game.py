# -*- coding: utf-8 -*-
"""
静态自检（改完游戏就跑一次）：

  ① DOM 引用   ：JS 里每个 $("id") / getElementById("id") 是否在 HTML 中存在
  ② 未定义调用 ：调用了一个全文件没有定义的函数（删函数忘了删调用点）
  ③ 死函数     ：定义了但没有任何调用点（功能写了却没接上）
  ④ 语法检查

用法：python check_game.py
"""
import re
import subprocess
import os
import sys
import tempfile

BASE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.normpath(os.path.join(BASE, "..", "index.html"))
JS_OUT = os.path.join(tempfile.gettempdir(), "_arena_check_out.js")

html = open(SRC, encoding="utf-8").read()
m = re.search(r"<script>(.*?)</script>", html, re.S)
if not m:
    print("找不到 <script>")
    sys.exit(1)
js = m.group(1)
open(JS_OUT, "w", encoding="utf-8").write(js)

# 去掉字符串与注释，避免误判
clean = re.sub(r"`[^`]*`", "``", js, flags=re.S)
clean = re.sub(r'"(?:\\.|[^"\\])*"', '""', clean)
clean = re.sub(r"'(?:\\.|[^'\\])*'", "''", clean)
clean = re.sub(r"/\*[\s\S]*?\*/", "", clean)
clean = re.sub(r"//[^\n]*", "", clean)
clean = re.sub(r"rgba?\([^)]*\)", "COLOR", clean)

problems = 0

# ---------------- ① DOM 引用 ----------------
ids = set(re.findall(r'id="([A-Za-z0-9_\-]+)"', html))
refs = set(re.findall(r'\$\("([A-Za-z0-9_\-]+)"\)', js))
refs |= set(re.findall(r'getElementById\("([A-Za-z0-9_\-]+)"\)', js))
missing = sorted(refs - ids)
print("① DOM 引用")
if missing:
    print("   ❌ 这些 id 不存在，页面会直接崩：")
    for x in missing:
        print("      -", x)
    problems += len(missing)
else:
    print(f"   ✅ {len(refs)} 个引用全部有对应元素")

# ---------------- ② 未定义调用 ----------------
defined = set(re.findall(r"^\s*function\s+([A-Za-z_$][\w$]*)", clean, re.M))
defined |= set(re.findall(r"(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=", clean))

# 只找"裸调用"：前面不是点号（排除 obj.method()），也不是 function 关键字定义
calls = set(re.findall(r"(?<![\w$.])" + r"([A-Za-z_$][\w$]*)\s*\(", clean))
calls |= set(re.findall(r"(?<![\w$.])" + r"([A-Za-z_$][\w$]*)\s*\(", js))

# 对象字面量里的方法简写 `name() {` 不是"调用"，排除掉
method_defs = set(re.findall(r"^\s*([A-Za-z_$][\w$]*)\s*\([^)]*\)\s*\{", clean, re.M))
method_defs |= set(re.findall(r"[{,]\s*([A-Za-z_$][\w$]*)\s*\([^)]*\)\s*\{", clean))

# 语言内建 / 宿主全局，不算未定义
BUILTIN = {
    "if", "for", "while", "switch", "catch", "function", "return", "typeof",
    "new", "do", "else", "in", "of", "delete", "void", "throw", "await",
    "Math", "JSON", "Object", "Array", "Number", "String", "Boolean", "Error",
    "Map", "Set", "Date", "RegExp", "Float64Array", "Float32Array", "Int32Array",
    "console", "document", "window", "localStorage", "performance",
    "parseInt", "parseFloat", "isFinite", "isNaN", "setTimeout", "clearTimeout",
    "setInterval", "clearInterval", "requestAnimationFrame", "cancelAnimationFrame",
    "addEventListener", "removeEventListener", "alert", "encodeURIComponent",
    "decodeURIComponent", "Promise", "Proxy", "Symbol", "WeakMap", "BigInt",
    "rgba", "rgb", "hsl", "hsla",
}
undefined_calls = sorted(calls - defined - BUILTIN - method_defs)
print("\n② 未定义调用")
if undefined_calls:
    print("   ❌ 这些函数被调用但全文件没有定义（运行到这里就崩）：")
    for x in undefined_calls:
        print("      -", x)
    problems += len(undefined_calls)
else:
    print("   ✅ 所有函数调用都有定义")

# ---------------- ③ 死函数 ----------------
defs = re.findall(r"^\s*function\s+([A-Za-z_$][\w$]*)\s*\(", js, re.M)
dead = []
for fn in set(defs):
    total = len(re.findall(r"\b" + re.escape(fn) + r"\b", js))
    if total <= 1:
        dead.append(fn)
ALLOW_UNUSED = {"render", "renderHUD", "update", "loop", "resize"}
dead = [d for d in dead if d not in ALLOW_UNUSED]
print("\n③ 死函数（定义了但从没被调用）")
if dead:
    print("   ⚠️  以下函数没有调用点，功能实际不生效：")
    for d in dead:
        print("      -", d)
    problems += len(dead)
else:
    print(f"   ✅ {len(set(defs))} 个函数都有调用点")

# ---------------- ④ 语法 ----------------
node = (r"C:\Users\Auckesy\.dsh\dsh-runtimes\dsh-primary-runtime"
        r"\dependencies\node\bin\node.exe")
print("\n④ 语法检查")
try:
    r = subprocess.run([node, "--check", JS_OUT], capture_output=True, text=True)
    if r.returncode == 0:
        print("   ✅ 通过")
    else:
        print("   ❌ 失败")
        print(r.stderr[:1200])
        problems += 1
except FileNotFoundError:
    print("   （找不到 node，跳过）")


# ---------------- ⑤ 主循环纯净度 ----------------
print("\n⑤ 主循环纯净度")
try:
    i = js.index("function loop(")
    j = js.index("\n}", i)
    loop_body = js[i:j]
    BAD = ["addEventListener", "renderLevels", "innerHTML", "querySelectorAll"]
    dirty = [b for b in BAD if b in loop_body]
    if dirty:
        print("   ❌ loop() 里出现了不该有的东西（每帧都会执行）：")
        for d in dirty:
            print("      -", d)
        problems += len(dirty)
    else:
        print("   ✅ loop() 只做「更新 + 渲染」")
except ValueError:
    print("   （找不到 loop 函数，跳过）")
print("\n" + "=" * 46)
print("全部通过 ✅" if problems == 0 else f"发现 {problems} 个问题 ❌")
sys.exit(1 if problems else 0)




