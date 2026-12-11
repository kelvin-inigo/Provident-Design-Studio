#!/usr/bin/env python3
"""Prove the design system is whole. Exit 1 on any finding.

    python3 design-system/check.py [page.html ...]

With no arguments it checks the system itself and every page under design-system/.
Pass an app's files to check a consumer (Home, CAS, OPS, CASV) once it is bound.

  1. the token block in pds.css matches a fresh build of tokens.json, and every
     promised text pair clears WCAG AA (build.py does both);
  2. below the token block, pds.css holds no colour literal and no pixel value
     above 2px: every value is a token;
  3. every var(--pds-x) anyone reads is a token;
  4. no page declares or overrides a --pds-* token;
  5. every .pds-* class a page uses is defined in pds.css;
  6. a media query uses one of the system's breakpoints;
  7. braces and comments balance, and the font face survived.
"""
import glob
import json
import os
import re
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
END = '/* @pds-tokens:end */'
STRICT = {'home.css'}        # consumer sheets held to rule 2 as well


def strip_comments(s):
    return re.sub(r'/\*.*?\*/', '', s, flags=re.S)


def main():
    out = []
    with open(os.path.join(HERE, 'tokens.json'), encoding='utf-8') as fh:
        doc = json.load(fh)
    tokens = {t['name'] for g in doc['groups'] for t in g['tokens']}
    bps = {v for k, v in doc['breakpoints'].items() if isinstance(v, int)}
    bps |= {v + 1 for v in bps}                     # the min-width twin of each

    # 1
    r = subprocess.run([sys.executable, os.path.join(HERE, 'build.py'), '--check'], capture_output=True, text=True)
    if r.returncode:
        out.append('build: ' + r.stdout.strip())

    with open(os.path.join(HERE, 'pds.css'), encoding='utf-8') as fh:
        raw = fh.read()
    css = strip_comments(raw)
    comp = strip_comments(raw[raw.find(END):])

    # 2
    for m in re.finditer(r'#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\(', comp):
        out.append('pds.css: colour literal outside the token block: %s' % comp[m.start():m.start() + 24].split(';')[0])
    body = re.sub(r'@media[^{]*', '', comp)
    for m in re.finditer(r'(?<![\w.-])(\d+(?:\.\d+)?)px', body):
        if float(m.group(1)) > 2:
            line = body[body.rfind('\n', 0, m.start()) + 1:body.find('\n', m.start())].strip()
            out.append('pds.css: %spx is not a token: %s' % (m.group(1), line[:90]))

    # 7
    if css.count('{') != css.count('}'):
        out.append('pds.css: braces do not balance (%d open, %d close)' % (css.count('{'), css.count('}')))
    if '/*' in css or '*/' in css:
        out.append('pds.css: a comment is not closed')
    if css.count('@font-face') != 1:
        out.append('pds.css: expected one @font-face')

    defined = set(re.findall(r'\.(pds-[a-z0-9-]+)', css))
    files = sys.argv[1:] or sorted(glob.glob(os.path.join(HERE, '**', '*.html'), recursive=True)
                                   + glob.glob(os.path.join(HERE, '*.js'))
                                   + glob.glob(os.path.join(HERE, 'demo', '*.css')) + glob.glob(os.path.join(HERE, 'skins', '*.css'))
                                   + glob.glob(os.path.join(HERE, 'demo', '*.js')) + glob.glob(os.path.join(HERE, 'skins', '*.js')))
    sources = [('pds.css', raw)]
    for f in files:
        with open(f, encoding='utf-8', errors='replace') as fh:
            sources.append((os.path.relpath(f, os.path.dirname(HERE)), fh.read()))

    for name, s in sources:
        # 3
        for ref in sorted(set(re.findall(r'var\(\s*(--pds-[\w-]+)', s))):
            if ref not in tokens:
                out.append('%s: reads %s, which is not a token' % (name, ref))
        # 6
        for w in re.findall(r'@media[^{]*?\((?:max|min)-width:\s*(\d+)px\)', s):
            if int(w) not in bps:
                out.append('%s: %spx is not a system breakpoint' % (name, w))
        if name == 'pds.css':
            continue
        # 2, for a sheet built on the system (not a skin over an old app): tokens only
        if os.path.basename(name) in STRICT:
            body = strip_comments(s)
            for m in re.finditer(r'#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\(', body):
                out.append('%s: colour literal: %s' % (name, body[m.start():m.start() + 24].split(';')[0]))
            for m in re.finditer(r'(?<![\w.-])(\d+(?:\.\d+)?)px', re.sub(r'@media[^{]*', '', body)):
                if float(m.group(1)) > 2:
                    out.append('%s: %spx is not a token' % (name, m.group(1)))
        # 4
        for d in sorted(set(re.findall(r'(--pds-[\w-]+)\s*:', strip_comments(s)))):
            out.append('%s: declares %s; a page never declares a system token' % (name, d))
        # 5
        used = set()
        for cls in re.findall(r'class(?:Name)?\s*=\s*["\']([^"\']+)["\']', s):
            used |= {c for c in cls.split() if c.startswith('pds-')}
        used |= set(re.findall(r'classList\.\w+\(\s*["\'](pds-[a-z0-9-]+)', s))
        for c in sorted(used - defined):
            out.append('%s: uses .%s, which pds.css does not define' % (name, c))

    if out:
        print('\n'.join(out))
        print('\n%d finding(s)' % len(out))
        return 1
    print('design system is whole: %d tokens, %d classes, %d file(s) checked' % (len(tokens), len(defined), len(sources)))
    return 0


if __name__ == '__main__':
    sys.exit(main())
