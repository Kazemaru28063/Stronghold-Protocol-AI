"""Build a redistributable patch from this source tree."""
import argparse
import json
from pathlib import Path
import sys
import re
import zipfile

sys.dont_write_bytecode = True
from install import digest, file_hash

HERE = Path(__file__).resolve().parent

def build(output, tools=None):
    patches = json.loads((HERE/"patches-024.json").read_bytes())
    spec = json.loads((HERE/"runtime/runtime.json").read_bytes())
    for rel, sha in spec["files"].items():
        if digest((HERE/"runtime"/rel).read_bytes()) != sha:
            raise ValueError(f"校验清单已变化，请核对源码 {rel}")
    payload = {"launcher.mjs": HERE / "launcher.mjs"}
    for folder, prefix in [(HERE / "plugin", "plugin/"), (HERE / "runtime", "")]:
        for path in sorted(folder.rglob("*")):
            rel = path.relative_to(folder)
            if not path.is_file() or "__pycache__" in rel.parts or path.suffix in {".pyc", ".pyo"}:
                continue
            if path.resolve() != path or any(part.startswith(".") for part in rel.parts):
                raise ValueError(f"不支持的打包路径 {rel}")
            key = prefix + rel.as_posix()
            if key != "runtime.json" and not key.startswith(("plugin/", "training/", "research/")):
                raise ValueError(f"运行文件超出许可范围 {key}")
            if prefix == "" and key != "runtime.json" and key not in spec["files"]:
                raise ValueError(f"清单外文件 {key}")
            payload[key] = path
    for required in ("plugin/bootstrap.mjs", "runtime.json"):
        if required not in payload:
            raise ValueError(f"缺少 {required}")
    for name in ("research/", "training/"):
        if not any(key.startswith(name) for key in payload):
            raise ValueError(f"运行目录为空 {name}")
    output.mkdir(parents=True, exist_ok=True)
    bundle = output / "solo-v1.zip"
    temp = output / "solo-v1.tmp"
    with zipfile.ZipFile(temp, "w") as archive:
        def add(name, data):
            if name.endswith((".json",".js",".mjs",".py")):
                flattened = data.replace(bytes([92]),b"/")
                if re.search(rb"(?i)(?:[a-z]:/+Users/+|/Users/+|/home/|[a-z]:/+Program Files/|Stronghold-Protocol-AI/|process\.cwd\(\))",flattened):
                    raise ValueError(f"不可迁移的文件路径 {name}")
            archive.writestr(zipfile.ZipInfo(name), data, compress_type=zipfile.ZIP_DEFLATED)
        add("patches.json", json.dumps(patches, ensure_ascii=False, sort_keys=True, separators=(",", ":")).encode())
        for name, path in sorted(payload.items()):
            add(name, path.read_bytes())
    sha = digest(temp.read_bytes())
    installer = (HERE / "install.py").read_bytes().replace(b"@BUNDLE_SHA256@", sha.encode())
    key = b"none"
    if tools:
        tools = tools.resolve(strict=True)
        inventory = {x.relative_to(tools).as_posix(): file_hash(x)
                     for x in sorted(tools.rglob("*"))
                     if x.is_file() and "__pycache__" not in x.parts and x.suffix != ".pyc"}
        for name in ("node.exe", "NODE-LICENSE.txt", "python/python.exe", "python/LICENSE.txt", "versions.json"):
            if name not in inventory:
                raise ValueError(f"运行环境缺少 {name}")
        raw = json.dumps(inventory, sort_keys=True).encode()
        (output / "tools.json").write_bytes(raw)
        key = digest(raw).encode()
    installer = installer.replace(b"@TOOLS_SHA256@", key)
    temp.replace(bundle)
    (output / "install.py").write_bytes(installer)
    sums = f"{sha}  solo-v1.zip\n{digest(installer)}  install.py\n"
    if tools:
        sums += f"{key.decode()}  tools.json\n"
    (output / "SHA256SUMS.txt").write_bytes(sums.encode())
    print(f"{len(patches)} 个增量文件，{len(payload)} 个插件文件，{bundle.stat().st_size:,} 字节")
    print(sums, end="")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--output", type=Path, default=HERE / "dist")
    parser.add_argument("--tools", type=Path, help="可选的本地 Windows 运行环境目录")
    args = parser.parse_args()
    build(args.output.resolve(), args.tools)
