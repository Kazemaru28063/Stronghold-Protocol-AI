from pathlib import Path
import sys, shutil, subprocess, json, hashlib, base64, importlib.metadata as md,os
import argparse
parser=argparse.ArgumentParser(description="Stage dependencies from the documented Windows x64 environment.")
parser.add_argument('node_license',type=Path)
parser.add_argument('--output',type=Path,default=Path('dist'))
args=parser.parse_args()
R=args.output.resolve()
if (R/'tools').exists():raise SystemExit("请用新的输出目录")
tools=R/'tools'
py=tools/'python'
src=Path(sys.base_prefix)
assert sys.version_info[:3]==(3,10,11)
def put(source,target):
    if not target.exists():
        target.parent.mkdir(parents=True,exist_ok=True)
        shutil.copyfile(source,target)
assert subprocess.check_output(['node','-v']).strip()==b'v24.19.0'
put(shutil.which('node'),tools/'node.exe')
put(args.node_license,tools/'NODE-LICENSE.txt')
for name in ('python.exe','python3.dll','python310.dll','vcruntime140.dll','vcruntime140_1.dll','LICENSE.txt'):
    put(src/name,py/name)
for folder in ('DLLs','Lib'):
    for source in (src/folder).rglob('*'):
        rel=source.relative_to(src)
        if set(rel.parts)&{'__pycache__','site-packages','dist-packages','test','tests','turtledemo','idlelib','ensurepip','tkinter','venv','lib2to3'}:continue
        if not source.is_file() or source.suffix not in ('.py','.dll','.pyd','.txt','.cat','.pem','.cfg'):continue
        if source.name.startswith(('tcl','tk8','_tkinter','_test')): continue
        put(source,py/rel)
(py/'python310._pth').write_bytes(b'.\r\nDLLs\r\nLib\r\nLib\\site-packages\r\n')
versions={}
for package in 'torch numpy scipy sympy filelock typing_extensions networkx mpmath jinja2 fsspec markupsafe packaging'.split():
    dist=md.distribution(package)
    expected=json.loads(Path(__file__).with_name('versions.json').read_bytes())['packages'][package]
    if dist.version != expected:raise SystemExit(f'{package} 需要 {expected}')
    versions[package]=dist.version
    base=Path(dist.locate_file('')).resolve()
    for part in dist.files:
        if set(part.parts)&{'..','__pycache__','include','tests','test','testing_tests','benchmarks','bin','cmake'}:continue
        if part.name in ('RECORD','direct_url.json','INSTALLER','REQUESTED') or part.suffix in ('.pyc','.lib','.pdb','.pyo','.exe','.bat','.pyd.orig','.pth','.ipynb'):continue
        source=Path(part.locate()).resolve()
        if not source.is_relative_to(base) or not part.hash:continue
        h=hashlib.new(part.hash.mode)
        with open(source,'rb') as f:
            for b in iter(lambda:f.read(2**20),b''):h.update(b)
        if base64.urlsafe_b64encode(h.digest()).decode().rstrip('=')!=part.hash.value:raise RuntimeError(str(part))
        put(source,py/'Lib/site-packages'/part)
    print(package,dist.version,flush=True)
(tools/'versions.json').write_text(json.dumps(dict(node='24.19.0',python='3.10.11',packages=versions),indent=2))
print(len(list(tools.rglob('*'))),sum(x.stat().st_size for x in tools.rglob('*') if x.is_file())//1000000)

