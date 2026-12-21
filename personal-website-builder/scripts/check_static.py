"""Read-only local HTML reference checks for static sites."""
import argparse
from html.parser import HTMLParser
from pathlib import Path
import posixpath
from urllib.parse import unquote, urlsplit

class Page(HTMLParser):
    def __init__(self):
        super().__init__()
        self.refs = []
        self.base = None
        self.titled = False

    def handle_starttag(self, tag, attrs):
        if tag == 'title':
            self.titled = True
        for key, value in attrs:
            if not value:
                continue
            if tag == 'base' and key == 'href':
                self.base = value
            elif key in ('src', 'href', 'poster') or (tag == 'object' and key == 'data'):
                self.refs.append((self.getpos()[0], value.strip()))

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('root', type=Path)
    parser.add_argument('--subpath', action='store_true')
    args = parser.parse_args()
    files = {p.relative_to(args.root).as_posix():p for p in args.root.rglob('*')
             if '.git' not in p.relative_to(args.root).parts and p.is_file() and not p.is_symlink()}
    if 'index.html' not in files:
        parser.error('Missing index.html')
    issues = []
    count = 0
    for name, path in files.items():
        if not name.lower().endswith(('.htm','.html')):
            continue
        page = Page()
        try:
            page.feed(path.read_text('utf-8-sig'))
            page.close()
        except UnicodeError:
            issues.append(f'{name}: expected UTF-8')
            continue
        if not page.titled:
            issues.append(f'{name}: missing title')
        if page.base is not None:
            issues.append(f'{name}: base href requires browser verification')
            continue
        for line, ref in page.refs:
            try:
                url = urlsplit(ref)
            except ValueError:
                issues.append(f'{name}:{line} malformed URL')
                continue
            if url.scheme or url.netloc or not url.path:
                continue
            count += 1
            raw = unquote(url.path)
            if args.subpath and raw.startswith('/'):
                issues.append(f'{name}:{line} root-relative {raw}')
                continue
            target = posixpath.normpath(posixpath.join(posixpath.dirname(name),raw.lstrip('/')) if not raw.startswith('/') else raw.lstrip('/'))
            if target == '.':
                target = ''
            index = posixpath.join(target,'index.html')
            if (target not in files or raw.endswith('/')) and index not in files:
                issues.append(f'{name}:{line} missing or case mismatch {raw}')
    for issue in issues:
        print(issue)
    print(f'{len(files)} files, {count} local references, {len(issues)} findings')
    return int(bool(issues))

if __name__ == '__main__':
    raise SystemExit(main())
