"""Create the public source archive and install-only ZIP from this checkout."""
from pathlib import Path
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED
from hashlib import sha256

root=Path(__file__).resolve().parents[1]
web=root/'public_html'
dist=root/'dist'
dist.mkdir(exist_ok=True)
corresponding=web/'corresponding-source.zip'
install=dist/'Seismic-Geomancy-v1.0.0-cPanel-Install.zip'

def archived(path, name):
    entry=ZipInfo(name, (2026,11,28,0,0,0))
    entry.create_system=3
    entry.external_attr=0o100644 << 16
    entry.compress_type=ZIP_DEFLATED
    return entry,path.read_bytes()

def is_safe(p):
    return p.is_file() and not p.is_symlink() and not set(p.parts)&{'.git','__pycache__','runtime','dist','.openai'} and p.name not in {
        'php.ini','.user.ini','package.json','corresponding-source.zip','error_log'
    } and not p.name.startswith('.env') and p.suffix not in {'.log','.pem','.key'}

candidates=[p for d in ('public_html','tools','docs') for p in (root/d).rglob('*')]
candidates += [root/n for n in ('README.md','LICENSE','CHANGELOG.md','SECURITY.md','CONTRIBUTING.md','RELEASE-v1.0.0.md','.gitignore')]
with ZipFile(corresponding,'w',compression=ZIP_DEFLATED,compresslevel=7) as archive:
    for p in sorted(candidates):
        if is_safe(p):
            archive.writestr(*archived(p,p.relative_to(root).as_posix()),compresslevel=7)
with ZipFile(install,'w',compression=ZIP_DEFLATED,compresslevel=7) as archive:
    for p in sorted(web.rglob('*')):
        if is_safe(p) or p==corresponding:
            archive.writestr(*archived(p,p.relative_to(web).as_posix()),compresslevel=7)
for z in (corresponding,install):
    with ZipFile(z) as file:
        assert file.testzip() is None
fingerprint=sha256(install.read_bytes()).hexdigest()
(install.parent/(install.name+'.sha256')).write_text(f'{fingerprint}  {install.name}\n')
print(fingerprint)
