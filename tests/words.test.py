"""Every sentence that the engine says to somebody has its French, or the window would show it in English in the middle of a French page.

python tests/words.test.py
"""

import ast
import glob
import json
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
WORDS = [
    os.path.join(HERE, "..", "app", "langues", "fr.json"),
    os.path.join(HERE, "..", "..", "atelier", "app", "langues", "fr.json"),
]
SAYS = re.compile(r"(said\.append|Stop|\.stop|Missing|ValueError)$")
OURS = {"Our kit cannot live inside the real one", "This is not an LZ4 frame"}  # said to us, never to a player


def text(node):
    if isinstance(node, ast.Constant) and isinstance(node.value, str):
        return node.value
    if isinstance(node, ast.JoinedStr):
        return "".join(v.value if isinstance(v, ast.Constant) else "{}" for v in node.values)
    if isinstance(node, ast.BinOp):
        return text(node.left) + text(node.right)
    return ""


with open(next(p for p in WORDS if os.path.exists(p)), encoding="utf-8") as file:
    known = {k.rstrip(".") for k in json.load(file)["phrases"]}
missing, seen = [], 0
for path in glob.glob(os.path.join(HERE, "..", "engine", "*.py")):
    with open(path, encoding="utf-8") as file:
        tree = ast.parse(file.read())
    for call in ast.walk(tree):
        if isinstance(call, ast.Call) and call.args and SAYS.search(ast.unparse(call.func)):
            for part in [call.args[0].body, call.args[0].orelse] if isinstance(call.args[0], ast.IfExp) else [call.args[0]]:
                said = re.sub(r"hex\{\}", "hexes", text(part)).rstrip(".")
                if said:
                    seen += 1
                    if said not in known and said.replace("{} hexes", "{}") not in known and said not in OURS:
                        missing.append(f"{os.path.basename(path)}: {said}")
print("\n".join(missing) or f"{seen} sentences of the engine, all in French")
sys.exit(1 if missing else 0)
