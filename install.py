"""Stronghold Protocol 0.2.4 AI v1 side-by-side installer. Python 3.10+, standard library only."""
import argparse
import shutil
import hashlib
import json
import os
from pathlib import Path
import re
import sys
import tempfile
from uuid import uuid4
import zipfile

GAME_DIR = Path("Stronghold-Protocol-v0.2.4/Stronghold-Protocol")
MANIFEST_SHA256 = "f83fd1391cb86002af6fbfde5397905710deb1b8715e41b578cb413801cc4962"
BUNDLE_SHA256 = "@BUNDLE_SHA256@"
TOOLS_SHA256 = "@TOOLS_SHA256@"
START_CMD = b'@echo off\r\nsetlocal\r\nset "NODE_OPTIONS="\r\nset "NODE_PATH="\r\nif exist "%~dp0bin\\node.exe" (\r\n  "%~dp0bin\\node.exe" "%~dp0launcher.mjs" %*\r\n) else (\r\n  node "%~dp0launcher.mjs" %*\r\n)\r\nif errorlevel 1 pause\r\n'
START_LAN_CMD = b'@echo off\r\n"%~dp0start.cmd" --lan %*\r\n'
RUNTIME_TREES = ("server/", "data/", "public/", "shared/")
LINK_TREES = ("public/assets", "public/fonts")
LOCAL_DATA = ("data/assets.json", "data/local-assets.json")


def digest(data):
    return hashlib.sha256(data).hexdigest()


def file_hash(path):
    h = hashlib.sha256()
    with path.open("rb") as file:
        for chunk in iter(lambda: file.read(1024 * 1024), b""):
            h.update(chunk)
    return h.hexdigest()


def apply_delta(raw, patch):
    lines = raw.decode("utf-8").splitlines(True)
    for start, stop, text in reversed(patch["edits"]):
        lines[start:stop] = [text]
    result = "".join(lines).encode("utf-8")
    if digest(result) != patch["sha256"]:
        raise ValueError("重建后的文件校验失败")
    return result


def atomic_write(path, data):
    temp = path.with_name(f".{uuid4().hex}.tmp")
    try:
        with temp.open("xb") as file:
            file.write(data)
        temp.replace(path)
    finally:
        temp.unlink(missing_ok=True)


def write_json(path, value):
    atomic_write(path, (json.dumps(value, ensure_ascii=False, indent=2) + "\n").encode())


def plain(path):
    # Do not follow a symlink or directory junction into another installation.
    if path.resolve() != path or path.is_symlink():
        raise ValueError(f"不支持链接路径 {path}")
    return path


def long_path(path):
    # A few nested art files can exceed the legacy Windows 260-character limit.
    if os.name != "nt" or str(path).startswith("\\\\?\\"):
        return path
    if str(path).startswith("\\\\"):
        return Path("\\\\?\\UNC\\" + str(path)[2:])
    return Path("\\\\?\\" + str(path))


def check_game(target, patches, features):
    manifest = plain(target / "MANIFEST.json").read_bytes()
    if digest(manifest) != MANIFEST_SHA256:
        raise ValueError("仅支持带有原始 MANIFEST.json 的 0.2.4 游戏目录")
    files = json.loads(manifest)["files"]
    paths = {rel for rel in files if rel == "package.json" or rel.startswith(RUNTIME_TREES)}
    # Verify the nested server dependency as well as the original source files.
    for rel, entry in files.items():
        if rel.startswith("node_modules/ws/") and file_hash(plain(target / rel)) != entry["sha256"]:
            raise ValueError(f"WS 安装不完整或版本不同 {rel}")
    paths.update(patches)
    output = {}
    # Validate the entire copied executable and data set before touching ai-v1.
    for rel in sorted(paths):
        path = plain(target / rel)
        raw = path.read_bytes() if rel in files or path.exists() else b""
        if rel in patches:
            spec = patches[rel]
            variants = spec["sources"].get(digest(raw))
            if not variants or (path.exists() and not raw):
                raise ValueError(f"未知的游戏文件版本 {rel}")
            patch = variants["on" if features.get(spec["flag"], True) else "off"]
            if patch is None:
                continue
            raw = apply_delta(raw, patch)
        elif digest(raw) != files[rel]["sha256"]:
            raise ValueError(f"未知的游戏文件版本 {rel}")
        output[rel] = raw
    for rel in LOCAL_DATA:
        if plain(target / rel).is_file():
            output[rel] = (target / rel).read_bytes()
    return output


def link_assets(target, game):
    count = 0
    for rel in LINK_TREES:
        source = plain(target / rel)
        dest = game / rel
        dest.mkdir(parents=True, exist_ok=True)
        if not source.exists():
            continue
        if not source.is_dir():
            raise ValueError(f"素材目录无效 {source}")
        for folder, dirs, files in os.walk(source, onerror=raise_error):
            root = Path(folder)
            for name in dirs:
                plain(root / name)
            out = dest / root.relative_to(source)
            out.mkdir(parents=True, exist_ok=True)
            for name in files:
                path = root / name
                if path.is_symlink() or not path.is_file():
                    raise ValueError(f"素材不是普通文件 {path}")
                os.link(path, out / name)
                count += 1
    return count


def raise_error(error):
    raise error


def active_state(addon):
    releases = plain(addon / "releases")
    path = plain(addon / "current.json")
    if not path.is_file():
        # An earlier failed first attempt may have created an empty releases directory.
        if addon.exists() and any(p != releases or not p.is_dir() or any(p.iterdir()) for p in addon.iterdir()):
            raise ValueError("ai-v1 目录已有内容且无有效安装记录，未覆盖")
        return {}
    state = json.loads(path.read_bytes())
    verify_release(addon, state["release"])
    return state


def verify_release(addon, release):
    if not isinstance(release, str) or not re.fullmatch("[0-9a-f]{12}", release):
        raise ValueError("版本标识不合法")
    root = plain(addon / "releases" / release)
    info = json.loads(plain(root / "manifest.json").read_bytes())
    if info["release"] != release or not plain(root / "plugin/bootstrap.mjs").is_file():
        raise ValueError("版本清单无效")


def switch(addon, action):
    state = active_state(addon)
    if not state:
        raise ValueError("该目录未安装 AI v1")
    if action == "rollback":
        previous = state.get("previous")
        if previous:
            verify_release(addon, previous)
            state.update(release=previous, previous=state["release"], disabled=False)
        else:
            print("没有更早的插件版本，将停用 AI v1。")
            state["disabled"] = True
    else:
        state["disabled"] = action == "disable"
    write_json(addon / "current.json", state)
    print(f"AI v1 {state['release']} 已{'停用' if state['disabled'] else '启用'}，下次启动生效。")


def create_release(target, root, archive, release, features, output):
    hashes = {}

    def put(rel, data):
        dest = root / rel
        dest.parent.mkdir(parents=True, exist_ok=True)
        with dest.open("xb") as file:
            file.write(data)
        hashes[rel.as_posix()] = digest(data)

    for name in archive.namelist():
        if name in ("launcher.mjs", "patches.json"):
            continue
        rel = Path(name)
        if (name != "runtime.json" and not name.startswith(("plugin/", "training/", "research/"))) or (
                rel.is_absolute() or ".." in rel.parts or ":" in name or "\\" in name):
            raise ValueError(f"包内路径无效 {name}")
        put(rel, archive.read(name))
    for name, data in output.items():
        put(GAME_DIR / name, data)
    count = link_assets(target, root / GAME_DIR)
    write_json(root / "manifest.json", {
        "release": release, "game": "0.2.4", "features": features, "bundle": BUNDLE_SHA256,
        "linkedAssets": count, "sha256": hashes,
    })
    return count


def install(target, addon, archive, features, python, check):
    patches = json.loads(archive.read("patches.json"))
    game = check_game(target, patches, features)
    state = active_state(addon)
    launcher = archive.read("launcher.mjs")
    scripts = {"launcher.mjs": launcher, "start.cmd": START_CMD, "start-lan.cmd": START_LAN_CMD}
    for name, data in scripts.items():
        file = plain(addon / name)
        if file.exists() and file_hash(file) not in {digest(data), state.get("scripts", {}).get(name)}:
            raise ValueError(f"本地启动文件已被修改，未覆盖 {file}")
    config_path = plain(addon / "config.json")
    config = json.loads(config_path.read_bytes()) if config_path.exists() else {"python": "python"}
    if not isinstance(config, dict):
        raise ValueError("config.json 格式无效")
    portable = TOOLS_SHA256 != "none"
    if portable:
        python = python or "bin/python/python.exe"
    if python:
        config["python"] = python
    if check:
        if portable:
            install_tools(addon / "bin")
        print(f"游戏文件已通过校验，共 {len(game)} 个运行文件。未写入目标目录。")
        return
    releases = long_path(addon / "releases")
    releases.mkdir(parents=True, exist_ok=True)
    release = uuid4().hex[:12]
    # Create all files in a new private folder. Switch the pointer only at the end.
    with tempfile.TemporaryDirectory(prefix=".", dir=releases) as temp:
        workspace = Path(temp).resolve()
        if workspace.parent != releases:
            raise ValueError("临时位置不在目标目录内")
        root = workspace / "r"
        count = create_release(long_path(target), root, archive, release, features, game)
        if portable:
            install_tools(addon / "bin", workspace / "bin")
        root.rename(releases / release)
    for name, data in scripts.items():
        atomic_write(addon / name, data)
    if python or not config_path.exists():
        write_json(config_path, config)
    write_json(addon / "current.json", {
        "release": release, "previous": state.get("release"), "disabled": False,
        "scripts": {name: digest(data) for name, data in scripts.items()},
    })
    print(f"AI v1 {release} 安装完成，硬链接 {count} 个素材文件。")
    print(f"功能 {json.dumps(features)}")
    print(f"启动 {addon / 'start.cmd'}")



def pick_game():
    if os.name != "nt":
        raise ValueError("请传入含 MANIFEST.json 的游戏目录")
    import ctypes as ct
    from ctypes import wintypes as wt
    class BrowseInfo(ct.Structure):
        _fields_ = [
            ("window", wt.HWND), ("root", ct.c_void_p), ("name", wt.LPWSTR),
            ("title", wt.LPCWSTR), ("flags", wt.UINT), ("callback", ct.c_void_p),
            ("parameter", wt.LPARAM), ("image", ct.c_int)
        ]
    sh, ole = ct.windll.shell32, ct.windll.ole32
    sh.SHBrowseForFolderW.argtypes = [ct.POINTER(BrowseInfo)]
    sh.SHBrowseForFolderW.restype = ct.c_void_p
    sh.SHGetPathFromIDListW.argtypes = [ct.c_void_p, wt.LPWSTR]
    ole.CoTaskMemFree.argtypes = [ct.c_void_p]
    buff = ct.create_unicode_buffer(32768)
    bi = BrowseInfo()
    bi.name = ct.cast(buff, wt.LPWSTR)
    bi.title = "选择卫戍协议 0.2.4 目录（包含 MANIFEST.json 和 package.json）"
    bi.flags = 0x51
    status = ole.OleInitialize(None)
    if status < 0:
        raise ValueError("无法打开文件夹选择器。可以把游戏目录拖到 Install.cmd 上。")
    item = None
    try:
        item = sh.SHBrowseForFolderW(ct.byref(bi))
        if not item:
            raise SystemExit(0)
        if not sh.SHGetPathFromIDListW(item, buff):
            raise ValueError("请选择本地游戏目录")
        return Path(buff.value)
    finally:
        if item:
            ole.CoTaskMemFree(item)
        ole.OleUninitialize()


def bundled_tools():
    return Path(__file__).resolve().parent / 'tools'


def install_tools(dest, stage=None):
    """Accept only the exact runtime recorded by this installer."""
    tools = bundled_tools()
    inventory = tools.with_name("tools.json").read_bytes()
    if digest(inventory) != TOOLS_SHA256:
        raise ValueError("推理环境清单不匹配，请重新解压安装包")
    reuse = dest.exists()
    if reuse:
        plain(dest)
    for key, expected in json.loads(inventory).items():
        rel = Path(key)
        if rel.is_absolute() or '..' in rel.parts or ':' in key or '\\' in key:
            raise ValueError("推理环境路径不合法")
        source = plain((dest if reuse else tools) / rel)
        if file_hash(source) != expected:
            raise ValueError(f"推理环境校验失败 {key}。请先备份并移走旧的 ai-v1/bin 再试。")
        if stage is not None and not reuse:
            file = stage / rel
            file.parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(source, file)
    if stage is not None and not reuse:
        stage.rename(dest)



def main():
    parser = argparse.ArgumentParser(description="卫戍协议 0.2.4 独立 AI v1 安装与回退。默认启用两项机制修正，真人记录默认关闭。")
    parser.add_argument("target", type=Path, nargs="?", help="含 package.json 和 MANIFEST.json 的游戏根目录")
    action = parser.add_mutually_exclusive_group()
    for name, help_text in (("disable", "停用插件入口"), ("enable", "恢复插件入口"),
                            ("rollback", "切换到上一个版本，首次安装则停用"), ("check", "仅验证兼容性")):
        action.add_argument("--" + name, dest="action", action="store_const", const=name, help=help_text)
    parser.add_argument("--python", help="运行模型的 Python 可执行文件，首次安装默认 python")
    parser.add_argument("--recorder", action=argparse.BooleanOptionalAction, default=None,
                        help="显式安装并启用真人开战记录器，默认关闭")
    parser.add_argument("--no-pool", dest="pool", action="store_false", help="不安装缪尔赛思产物库存修正")
    parser.add_argument("--no-reflect", dest="reflect", action="store_false", help="不安装碎铳之簧反伤修正")
    args = parser.parse_args()
    target = (args.target or pick_game()).expanduser().resolve(strict=True)
    addon = plain(target / "ai-v1")
    features = {"recorder": args.recorder is True, "pool": args.pool, "reflect": args.reflect}
    if args.action in ("rollback", "enable", "disable"):
        if args.python or args.recorder is not None or not args.pool or not args.reflect:
            parser.error("切换版本时不能修改安装选项")
        return switch(addon, args.action)
    bundle = Path(__file__).resolve().with_name("solo-v1.zip")
    if file_hash(bundle) != BUNDLE_SHA256:
        raise ValueError("插件包校验不通过，请确认 install.py 和 solo-v1.zip 来自同一份完整分发包")
    with zipfile.ZipFile(bundle) as archive:
        install(target, addon, archive, features, args.python, args.action == "check")


if __name__ == "__main__":
    try:
        main()
    except (OSError, ValueError, KeyError, TypeError, zipfile.BadZipFile) as exc:
        sys.exit(f"操作失败，未启用新版本。{exc}")
