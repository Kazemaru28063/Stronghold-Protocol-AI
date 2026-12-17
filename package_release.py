"""Create a source-free game patch package. The source release is a separate git archive."""
from pathlib import Path
import argparse, hashlib, json, zipfile, stat
from build import HERE, build
from install import file_hash

def package(target, tools):
    target = target.resolve()
    target.parent.mkdir(exist_ok=True,parents=True)
    stage = HERE / 'dist' / ('win64' if tools else 'thin')
    build(stage, tools)
    files = {name:stage/name for name in ('solo-v1.zip','install.py','SHA256SUMS.txt')}
    for name in ('Install.cmd','README.md','LICENSE','NOTICE.md','THIRD-PARTY-NOTICES.md','RELEASE.md','versions.json'):
        files[name]=HERE/name
    if tools:
        files['tools.json']=stage/'tools.json'
        for name in json.loads(files['tools.json'].read_bytes()):
            files['tools/'+name]=tools/name
    with zipfile.ZipFile(target.with_suffix('.tmp'),'w') as z:
        for name, src in sorted(files.items()):
            entry=zipfile.ZipInfo('SP-AI/'+name)
            entry.create_system=3
            entry.external_attr=(stat.S_IFREG|0o644)<<16
            z.writestr(entry,src.read_bytes(),compress_type=zipfile.ZIP_STORED if name.endswith('.zip') else zipfile.ZIP_DEFLATED,compresslevel=3)
    target.with_suffix('.tmp').replace(target)
    print(file_hash(target),target.name)

if __name__=='__main__':
    cli=argparse.ArgumentParser()
    cli.add_argument('target',type=Path)
    cli.add_argument('--tools',type=Path)
    opts=cli.parse_args()
    if opts.target.suffix.lower()!='.zip':
        cli.error('输出文件名必须以 .zip 结尾')
    package(opts.target,opts.tools)

