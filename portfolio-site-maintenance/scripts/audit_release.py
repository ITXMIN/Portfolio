"""Read-only audit of an ITXMIN release and optional Git checkout."""
import argparse, hashlib, json, re, sys
from pathlib import Path
from urllib.parse import unquote

def files(root):
    return {p.relative_to(root).as_posix():p for p in root.rglob('*')
            if '.git' not in p.relative_to(root).parts and p.is_file()}

def digest(p):
    if p.suffix.lower() in {'.js','.css','.html','.txt','.svg',''}:
        return hashlib.sha256(p.read_bytes().replace(b'\r\n', b'\n')).digest()
    with p.open('rb') as f:
        h=hashlib.sha256()
        for chunk in iter(lambda:f.read(1048576), b''): h.update(chunk)
        return h.digest()

def audit(root,repo=None):
    tree=files(root)
    issues=[]
    def data(name):
        return json.loads(tree['assets/'+name+'.js'].read_text('utf-8-sig').split('=',1)[1].strip().rstrip(';'))
    html=tree['index.html'].read_text('utf8')
    items,tracks,games=map(data,['catalog','music-list','games-list'])
    refs={'Portfolio/主屏视频/hero.mp4','assets/palette.svg'}
    if 'studio-umbrella.hdr' in tree['assets/studio.js'].read_text('utf8'):
        refs.update(['assets/studio-umbrella.hdr','assets/studio-umbrella.hdr.js'])
    refs.update(re.findall(r'''(?:src|href)=["']((?:assets/|Portfolio/|/)[^"']+)''',html))
    if data('about-image'): refs.add(data('about-image'))
    refs.update(re.findall(r'assets/[\w./-]+\.(?:webp|jpg|glb|mp4|png)',tree['assets/defaults.js'].read_text('utf8')))
    refs.update(src+'.js' for src in list(refs) if src.endswith('.glb'))
    for item in items:
        refs.update(item.get(k) for k in ['cover','model','localVideo','smallCover'])
        for k in ['images','thumbs','previews']: refs.update(item.get(k,[]))
        if item.get('model'): refs.add(item['model']+'.js')
    for game in games: refs.update([game['src'],game.get('cover')])
    refs.update('Portfolio/音乐/'+s for s in tracks)
    for src in sorted(filter(None,refs)):
        path=unquote(src.split('?')[0].split('#')[0])
        if path not in tree: issues.append('缺失或大小写错误 '+path)
    for name,p in tree.items():
        if name.startswith('Portfolio/音乐/') and name not in refs: issues.append('未列入播放列表 '+name)
        if p.stat().st_size>100*1024**2: issues.append('单文件超过 100 MiB '+name)
        if p.suffix.lower() in {'.py','.cmd','.zip','.bak','.env','.pem'} or name.endswith(('.index.json','defaults.previous.js')) or name.startswith(('tmp/','归档/','维护/')): issues.append('检查非公开文件 '+name)
    if len({i['id'] for i in items})!=len(items): issues.append('重复作品编号')
    print(root, len(items),'作品',sum(len(i['images']) for i in items),'详情图',len(tracks),'音乐',len(games),'游戏')
    print('文件',len(tree),'总字节',sum(p.stat().st_size for p in tree.values()),'引用',len(set(filter(None,refs))))
    for name in sorted(tree,key=lambda n:tree[n].stat().st_size,reverse=True)[:5]:
        print(round(tree[name].stat().st_size/1048576,2),'MiB',name)
    if repo:
        other=files(repo)
        if '.nojekyll' not in other: issues.append('仓库未保留 .nojekyll')
        for name in sorted((tree.keys()|other.keys())-{'.nojekyll'}):
            if name not in tree: issues.append('仅仓库有 '+name)
            elif name not in other: issues.append('仅检查版有 '+name)
            elif digest(tree[name])!=digest(other[name]): issues.append('内容差异 '+name)
    for issue in issues: print(issue)
    print('待核对',len(issues))
    return bool(issues)

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('release',type=Path)
    parser.add_argument('--repo',type=Path)
    args=parser.parse_args()
    if not (args.release/'index.html').is_file() or (args.repo and not (args.repo/'.git').exists()):
        parser.error('请指定实际版本目录和有效 Git 仓库')
    sys.exit(audit(args.release,args.repo))

