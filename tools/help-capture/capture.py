"""Capture the Help page's walkthrough frames (help/frames/*.webp + help/frames.json).

The frames are the real studios, driven in a private headless Chrome over the LOCAL test server
and its demo data, so they show demo names and never touch anyone's real work. Run it again
whenever the chrome changes enough that a guide's screens look stale.

  1. python3 tools/share-dev/serve.py 8796        (a fresh server: it starts empty)
  2. python3 tools/video-dev/serve.py 8798        (CASV, optional; its _test-media/ holds the demo script and
                                                   brochure. A port with no _work/<port>/ folder: the import
                                                   replaces whatever video that port has open, and 8794 is
                                                   the one people work in)
  3. python3 tools/help-capture/capture.py --seed [--photo still.jpg] [frame,frame…]

--seed fills the server with /dev-seed's demo data once, in the capture browser's own profile
(the saved projects live in that browser). Run it once per server start; a second run doubles
the demo data. --photo is a picture dropped into the CAS and OPS editors so their canvases are
not black (any landscape photo; the 2026-11-18 frames used a still of CASV's Palm Springs test
clip). Frames named on the command line are the only ones captured; the rest are kept. --out DIR
writes the pictures and a frames.json there instead, to look at before they replace the live ones
(and to run two parts at once, each with its own --profile).

Each frame records, beside the picture, the box of every part a guide's step rings ("spots", in
% of the 1440 × 900 viewport). help-content.js names a frame and a spot per step; a renamed
class in the chrome shows here as "missing", and the step then plays without its ring.
Standard library only, like tools/studio-mcp (whose chrome.py it drives Chrome with).
"""
import argparse, base64, json, os, sys, tempfile, time

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
sys.path.insert(0, os.path.join(ROOT, 'tools', 'studio-mcp'))
import chrome as _ch  # noqa: E402

ap = argparse.ArgumentParser()
ap.add_argument('only', nargs='?', default='')
ap.add_argument('--base', default='http://localhost:8796')
ap.add_argument('--casv', default='http://localhost:8798')
ap.add_argument('--seed', action='store_true')
ap.add_argument('--photo', default='')
ap.add_argument('--out', default=os.path.join(ROOT, 'help'))
ap.add_argument('--profile', default=os.path.join(tempfile.gettempdir(), 'provident-help-capture'))
ARGS = ap.parse_args()
ONLY = set(x for x in ARGS.only.split(',') if x)
OUT = os.path.join(ARGS.out, 'frames')
FJ = os.path.join(ARGS.out, 'frames.json')
W, H, DPR = 1440, 900, 2   # 2x: the player zooms up to 1.8x on a desktop stage and must stay sharp
B = ARGS.base
TEAM = {'designer': 'exec4.graphics@providentestate.com', 'smm': 'exec10.media@providentestate.com', 'cten': 'exec1.content@providentestate.com',
        'pm': 'digitalmarketing.lead1@providentestate.com', 'admin': 'kelvin.inigo@providentestate.com'}

# one profile kept between runs: the demo's saved projects live in this browser's storage
os.makedirs(ARGS.profile, exist_ok=True)
_ch.tempfile.mkdtemp = lambda prefix='': ARGS.profile
_ch.shutil.rmtree = lambda *a, **k: None
try: os.remove(os.path.join(ARGS.profile, 'DevToolsActivePort'))
except OSError: pass
c = _ch.Chrome(W, H)
c.call('Emulation.setDeviceMetricsOverride', {'width': W, 'height': H, 'deviceScaleFactor': DPR, 'mobile': False})
# the studio-mcp page helpers (__ps.eng() and friends), and a hold on the studios' "nothing open,
# go to the home's Projects" move while a project is put on screen; light theme throughout
c.call('Page.addScriptToEvaluateOnNewDocument', {'source': open(os.path.join(ROOT, 'tools', 'studio-mcp', 'page.js')).read()})
c.call('Page.addScriptToEvaluateOnNewDocument', {'source': "try{localStorage.setItem('provident-theme','light')}catch(e){};"
    "document.addEventListener('DOMContentLoaded',()=>{ if(/dc\\.html/.test(location.pathname) && !/share=/.test(location.hash)) {"
    " document.documentElement.classList.add('rs-on'); window.__guard=setInterval(()=>{ if(window.__keep!==false) document.documentElement.classList.add('rs-on'); },200);} });"})


def go(u, w=6): c.call('Page.navigate', {'url': u}); time.sleep(w)


def ev(js, t=90):
    try: return c.evaluate('(async()=>{' + js + '})()', t)
    except Exception as e: return 'ERR ' + str(e)


def sleep(ms): return 'await new Promise(r=>setTimeout(r,%d));' % ms


FIND = """function F(q){ if(q.startsWith('parent:')) { const e=F(q.slice(7)); return e&&e.parentElement; }
  if(q.startsWith('text:')){ const t=q.slice(5); return [...document.querySelectorAll('button,a,[role=tab],label,summary')].find(e=>e.offsetParent&&e.innerText.trim()===t)||[...document.querySelectorAll('button,a')].find(e=>e.offsetParent&&e.innerText.trim().indexOf(t)===0)||null; }
  return document.querySelector(q); }"""


def click(q, wait=1.2):
    r = ev(FIND + "const e=F(%s); if(!e) return 'no '+%s; e.click(); return 'ok';" % (json.dumps(q), json.dumps(q)))
    time.sleep(wait); return r


def tap(q, wait=1.2):
    """a real mouse click at the middle of q (pointer handlers ignore synthetic clicks)"""
    r = ev(FIND + "const e=F(%s); if(!e) return null; const b=e.getBoundingClientRect(); return [b.x+b.width/2,b.y+b.height/2];" % json.dumps(q))
    if not isinstance(r, list): return 'no ' + q
    for t in ('mouseMoved', 'mousePressed', 'mouseReleased'):
        c.call('Input.dispatchMouseEvent', {'type': t, 'x': r[0], 'y': r[1], 'button': 'left', 'clickCount': 1})
    time.sleep(wait); return 'ok'


def scroll(q):
    ev(FIND + "const e=F(%s); if(e) e.scrollIntoView({block:'center'});" % json.dumps(q)); time.sleep(0.8)


def signin(who, route='#/'):
    go(B + '/dev-signin?as=' + TEAM.get(who, who) + '&go=' + route.replace('#', '%23'), 4)
    ev("if(location.hash!==%s) location.hash=%s; %s" % (json.dumps(route), json.dumps(route), sleep(2500)))


def hash_to(route, ms=3000): ev("location.hash=%s; %s window.scrollTo(0,0);" % (json.dumps(route), sleep(ms)))


def card(name):
    """a campaign's or post's page, found by its name on All work"""
    hash_to('#/tracker?v=kanban', 3000)
    return ev("const a=[...document.querySelectorAll('a[href*=\"#/item/\"]')].find(a=>a.innerText.indexOf(%s)>=0); return a?a.getAttribute('href'):null;" % json.dumps(name))


def drop(sel):
    if not ARGS.photo: return 'no photo'
    data = base64.b64encode(open(ARGS.photo, 'rb').read()).decode()
    return ev("""const b=atob('%s'); const u=new Uint8Array(b.length); for(let i=0;i<b.length;i++) u[i]=b.charCodeAt(i);
      const f=new File([u],'photo.jpg',{type:'image/jpeg'}); const el=document.querySelector(%s); if(!el) return 'no target';
      const dt=new DataTransfer(); dt.items.add(f);
      for (const t of ['dragenter','dragover','drop']) el.dispatchEvent(new DragEvent(t,{bubbles:true,cancelable:true,dataTransfer:dt}));
      %s return 'dropped';""" % (data, json.dumps(sel), sleep(2500)), 60)


def openproj(text):
    """from the home's Projects, open the saved project whose card names it, into its editor"""
    go(B + '/index.html#/projects', 4)
    href = ev("for(let n=0;n<20&&!document.querySelector('a.hm-pj');n++) " + sleep(300) + " const a=[...document.querySelectorAll('a.hm-pj')].find(a=>a.innerText.indexOf(%s)>=0); return a?a.href:null;" % json.dumps(text))
    if not href: return 'no card for ' + text
    c.call('Page.navigate', {'url': href}); time.sleep(2)
    r = ''
    for _ in range(6):   # opening a saved project reloads the page once
        r = ev("""for(let n=0;n<80;n++){ const E=window.__ps&&__ps.eng(); if(E&&E.state&&(E.state.slides||E.state.variants)&&!/recent=/.test(location.hash)&&n>8) break; """ + sleep(250) + """ }
          const E=__ps.eng(); if(!E) return 'no engine';
          if(E.state.screen==='splash'){ E.upd(x=>{x.screen=E.constructor.workScreen?E.constructor.workScreen():'editor';return x}); """ + sleep(1500) + """ }
          window.__keep=false; clearInterval(window.__guard); document.documentElement.classList.remove('rs-on'); """ + sleep(1000) + """
          return 'screen '+__ps.eng().state.screen;""", 90)
        if not str(r).startswith('ERR'): return r
        time.sleep(2)
    return r


frames = json.load(open(FJ)) if os.path.exists(FJ) else {}
os.makedirs(OUT, exist_ok=True)


def want(*ids): return not ONLY or any(i in ONLY for i in ids)


# THE PICTURES ARE PUBLIC, so the team's real addresses and names never appear in one: they are
# swapped for demo ones on screen, in the page and in any frame of ours inside it, right before the shot
DEMO = """const R=[[/[a-z0-9.]+@(providentestate\\.com)/gi,'name.surname@$1'],[/Kelvin Inigo/g,'Daniel Reyes'],[/\\bKelvin\\b/g,'Daniel'],[/Dennis Bugos/g,'Nora Haines'],[/\\bDennis\\b/g,'Nora']];
const swap=d=>{ if(!d||!d.body) return; const w=d.createTreeWalker(d.body,4); let n; while((n=w.nextNode())){ let t=n.data; R.forEach(r=>t=t.replace(r[0],r[1])); if(t!==n.data) n.data=t; }
  d.querySelectorAll('iframe').forEach(f=>{ try{ swap(f.contentDocument) }catch(e){} }) }; swap(document); return 1;"""


def cap(fid, spots):
    if ONLY and fid not in ONLY: return
    ev(DEMO)
    ev("document.getAnimations && document.getAnimations().forEach(a=>{try{a.finish()}catch(e){}});"); time.sleep(0.5)
    sp = {}
    for k, q in spots.items():
        # only what shows of it: a part wider than the panel that scrolls it is ringed to the panel's edge.
        # 'js:…' measures for itself: a part inside a frame
        r = ev(q[3:]) if q.startswith('js:') else ev(FIND + "const e=F(%s); if(!e) return null; const b=e.getBoundingClientRect(); let l=b.left,t=b.top,r=b.right,z=b.bottom; for(let n=e.parentElement;n&&n!==document.body;n=n.parentElement){ if(/visible/.test(getComputedStyle(n).overflowX)) continue; const q=n.getBoundingClientRect(); l=Math.max(l,q.left); t=Math.max(t,q.top); r=Math.min(r,q.right); z=Math.min(z,q.bottom); } return [l,t,r-l,z-t];" % json.dumps(q))
        if isinstance(r, list) and r[2] > 2 and r[3] > 2:
            x, y = max(0, r[0]), max(0, r[1]); w, h = min(r[2], W - x), min(r[3], H - y)
            if h > 2: sp[k] = [round(x / W * 1000) / 10, round(y / H * 1000) / 10, round(w / W * 1000) / 10, round(h / H * 1000) / 10]
        else: print('   missing', fid, k, q)
    img = c.call('Page.captureScreenshot', {'format': 'webp', 'quality': 70})
    open(os.path.join(OUT, fid + '.webp'), 'wb').write(base64.b64decode(img['data']))
    frames[fid] = {'w': W, 'h': H, 'spots': sp}
    print(fid, sorted(sp))


try:
    if ARGS.seed:
        go(B + '/dev-seed', 3)
        print('seed:', str(ev("document.querySelector('button').click(); for(let i=0;i<120;i++){ " + sleep(500) + " if(/Post ·/.test(document.body.innerText)) break; } " + sleep(3000) + " return 'done';", 120)))
    if want('gate'):
        signin('designer'); tap('#meav', .8); click('#mn-x', 3); go(B + '/index.html#/', 5)
        cap('gate', {'signin': 'text:Sign in with Google'})
    if want('home', 'home-list', 'status', 'status-filter', 'item-cas', 'item-cas-aud', 'item-cas-start', 'item-cas-vid', 'item-ticket', 'item-post', 'new', 'new-cas', 'projects', 'menu'):
        signin('designer'); time.sleep(2)
        cap('home', {'first': 'ol.pds-bento > li', 'queue': 'ol.pds-bento', 'stats': 'dl.pds-stats', 'steps': '.pds-timeline', 'new': '#newbtn', 'nav': 'nav[aria-label=Main]'})
        scroll('section[aria-labelledby=h-oth]'); cap('home-list', {'others': 'section[aria-labelledby=h-oth]'})
        hash_to('#/tracker'); cap('status', {'list': '.hm-pjg', 'kinds': '#pg .pds-segment', 'find': 'label.pds-search', 'filter': '[data-mn=filter]', 'sort': '[data-mn=awsort]'})
        click('[data-mn=filter]'); cap('status-filter', {'menu': '[data-pp] > .pds-menu'})
        h = card('Palm Springs by Nakheel')
        if h:
            hash_to(h, 5000); cap('item-cas', {'head': '.adp-open', 'acts': '.adp-acts', 'phases': '.adp-now'})
            # the designs, a place to start and the video sit below the fold: a frame each, clear of the bar
            under = "const e=F(%s); if(e) window.scrollTo({top:e.getBoundingClientRect().top+scrollY-96,behavior:'instant'});"
            ev(FIND + under % json.dumps('.adp-cols')); time.sleep(.8); cap('item-cas-aud', {'aud': '.adp-main > .adp-aud', 'send': '.adp-tn', 'brief': '.adp-rail'})
            scroll('[data-a=extadd]'); cap('item-cas-start', {'up': '[data-a=extadd]', 'start': '.adp-t.is-new'})
            scroll('.adp-vid'); cap('item-cas-vid', {'vid': '.adp-vid'})
        h = card('Emaar Beachfront')
        if h: hash_to(h, 4500); cap('item-ticket', {'pick': 'text:Pick up'})
        # a post's page; its pages are drawn from the design, so a post saved from OPS shows more than a seeded one
        h = card('Top Agents')
        if h: hash_to(h, 6000); cap('item-post', {'head': '.po-open', 'now': '.po-now', 'pages': '.po-art'})
        hash_to('#/new', 2500); cap('new', {'ops': 'a.hm-door:last-child'})
        hash_to('#/new/cas'); cap('new-cas', {'form': '.nc-wide'})
        # who it is for sits below the fold: a frame of its own, on the per-audience choice
        click('text:Audience-based', .8); scroll('.nc-who'); cap('new-cas-who', {'aud': '.nc-who'})
        hash_to('#/projects'); cap('projects', {'grid': '.hm-pjg'})
        # Sign in a phone shows only where the server keeps the sign-in, which the test sign-in does not: say so,
        # and change page without a reload
        ev("localStorage.setItem('provident-drive-srv','1');"); hash_to('#/tracker', 1500); hash_to('#/', 2500); tap('#meav', 1); cap('menu', {'menu': '#me-menu', 'theme': '#themebtn'})
    if want('access', 'access-roles', 'engine'):
        signin('admin', '#/access'); time.sleep(1.5)
        cap('access', {'req': 'ul.ac-reqs > li', 'pv': '.ac-pv'})
        click('[data-ac=tab][data-v=roles]', 1.5); cap('access-roles', {'table': '.ac-rl-wrap'})
        hash_to('#/engine', 6000); cap('engine', {'prod': '#eg-now'})
    if want('item-post-check'):
        signin('cten'); h = card('Weekly new listings')   # the demo post that holds a design
        if h: hash_to(h, 14000); fr = "const D=document.querySelector('.po-cc iframe'),o=D&&D.getBoundingClientRect(),e=D&&D.contentDocument.querySelector('%s'),b=e&&e.getBoundingClientRect(); return b?[b.x+o.x,b.y+o.y,b.width,b.height]:null;"; cap('item-post-check', {'words': 'js:' + fr % '.gd-askwrap', 'acts': 'js:' + fr % '.gd-ccban'})
    # the content team's and performance marketing's own pages, opened as they open them: from the campaign
    for who, own, link, spots in (('cten', 'home-ct', 'ct-link', {'go': '.as-nav', 'approve': '.rvp', 'words': '.as-pane .cw-page'}), ('pm', '', 'pm-link', {'rows': '.as-nav', 'bar': "js:const b=[...document.querySelectorAll('.rvh-dl')].find(e=>e.offsetParent).getBoundingClientRect(); return [b.x,b.y,b.width,b.height];", 'files': '.as-run'})):
        if not want(link) and not (own and want(own)): continue
        signin(who); time.sleep(1.5)
        if own: cap(own, {'first': 'ol.pds-bento > li', 'queue': 'ol.pds-bento'})
        if not want(link): continue
        h = card('Palm Springs by Nakheel'); hash_to(h[h.index('#'):], 4500)
        u = ev("const a=[...document.querySelectorAll('#cas-host a[href*=\"share=\"]')].find(e=>e.offsetParent); return a?a.href:null;")
        if u: go(u, 10); cap(link, spots)
    if want('home-smm'):
        signin('smm'); time.sleep(1.5); cap('home-smm', {'first': 'ol.pds-bento > li'})
    if want('cas-design', 'cas-allvar', 'cas-share', 'cas-free', 'cas-assist'):
        signin('designer'); print(openproj('Samana Collecta')); print(drop('.p-droprow image-slot'))
        ev("const r=[...document.querySelectorAll('button.ol-b')]; if(r[1]) r[1].click();"); time.sleep(1.2)
        cap('cas-design', {'rail': 'section.ol', 'add': 'section.lt', 'comp': '.p-sec', 'layout': 'div.lw', 'pct': '.p-meta', 'plates': '.p-plate', 'step': '.p-flow', 'brand': 'parent:text:Unbranded', 'mode': '.p-top > .p-seg-mode', 'addv': '.p-dock-add', 'opt': '.p-dock-opt'})
        click('text:All variants', 1.5); cap('cas-allvar', {'panel': 'parent:text:Single'})
        ev("document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));"); time.sleep(.6)
        click('.p-share button', 1.5); cap('cas-share', {'panel': 'parent:text:JPEG'})
        if want('cas-assist', 'cas-free'):
            ev("document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));"); time.sleep(.6)
            # Assisted, before a run: opened with the ad's own words as the brief. Nothing is sent
            click('.p-top > .p-seg-mode > button:nth-child(3)', 2); click('[data-k=words]', 1)
            cap('cas-assist', {'photo': '.asm-ph', 'brief': '#asm-b', 'keep': '.asm-ck', 'go': '.asm-go', 'designs': '.asm-st'})
            click('.asm-x', 1); click('.fr-seg button:last-child', 2)
            ev("const r=[...document.querySelectorAll('button.ol-b')]; if(r[1]) r[1].click();"); time.sleep(1.2)
            cap('cas-free', {'arr': '.fr-seg', 'focal': '.fr-row', 'rec': '.fr-rec', 'canvas': '.p-plate'})
    if want('ops-start'):
        signin('designer'); go(B + '/Provident%20Organic%20Studio.dc.html#view=new', 7)
        ev("window.__keep=false; clearInterval(window.__guard); document.documentElement.classList.remove('rs-on');"); time.sleep(.8)
        cap('ops-start', {'name': '.pp3-namew', 'who': '.pp3-who', 'tpl': '.pp3-th'})
    if want('ops-guided', 'ops-all', 'ops-share'):
        # a post made here, not a demo one: it opens on its first page, unsaved
        signin('designer'); go(B + '/Provident%20Organic%20Studio.dc.html#view=new', 7)
        for _ in range(20):
            if ev("return !!(window.__ps&&__ps.eng()&&__ps.eng().pickTpl);") is True: break
            time.sleep(.4)
        ev("setTimeout(()=>__ps.eng().pickTpl('weekly',{}),50);")   # it may reload the page once
        for _ in range(20):
            time.sleep(.5)
            if ev("return !!document.querySelector('image-slot[id^=\"smp-bg\"]');") is True: break
        time.sleep(1.5)
        print(drop('image-slot[id^="smp-bg"]'))
        click('text:Guided', 2); cap('ops-guided', {'form': '.gd-askwrap', 'next': 'text:Next', 'step': '.p-flow', 'pages': 'parent:.gd-ptile'})
        click('text:All controls', 2); cap('ops-all', {'switch': '.p-seg', 'pages': '.sn-list', 'form': '.gd-askwrap'})
        click('.p-share button', 1.5); cap('ops-share', {'panel': 'parent:text:JPEG'})
    if want('casv', 'casv-script', 'casv-media', 'casv-gen', 'casv-take'):
        # CASV, on a port of its own that holds no project: a first cut from a demo script, served from
        # its git-ignored _test-media/. The import REPLACES the open video, so it stops at any other one
        # the finished-clip list is shared by every CASV on this Mac, so it is answered empty here: those
        # are people's own clips, and these pictures are public
        c.call('Page.addScriptToEvaluateOnNewDocument', {'source': "(()=>{const f=window.fetch;window.fetch=function(u){return /api.animate.jobs/.test(String(u&&u.url||u))?Promise.resolve(new Response('{\"ok\":true,\"jobs\":[]}',{headers:{'Content-Type':'application/json'}})):f.apply(this,arguments)}})()"})
        go(ARGS.casv + '/Provident%20Video%20Studio.html', 7)
        have = ev("return VideoStudio.project.clips.length+'|'+(VideoStudio.project.name||'');")
        if not str(have).startswith('0|') and 'Palm Springs' not in str(have): sys.exit('that CASV has a video open (%s): use an empty port' % have)
        if str(have).startswith('0|'):
            print('script:', ev("""const get=async(u,t)=>new File([await (await fetch('/_test-media/'+u)).blob()],u,{type:t});
              const run=VideoStudio.importScript([await get('palm-springs-demo-script.md','text/markdown'), await get('palm-springs-brochure.pdf','application/pdf')]);
              for(let i=0;i<40;i++){ """ + sleep(250) + """ const y=document.querySelector('.pds-ask[open] .pds-btn:last-child'); if(y){ y.click(); break; } }
              await run; """ + sleep(2000) + """ return VideoStudio.project.clips.length+' clips';""", 240)); time.sleep(6)
        step = lambda n: ev("const b=[...document.querySelectorAll('.p-top button')].find(e=>e.offsetParent&&new RegExp('"+n+"$').test(e.innerText.trim())); if(b) b.click(); " + sleep(1600))
        ev("[...document.querySelectorAll('.p-top button')].find(e=>e.offsetParent&&/Edit$/.test(e.innerText.trim())).id='hpS4';")
        STEPS = 'parent:#hpS4'
        step('Script'); cap('casv-script', {'steps': STEPS, 'head': '.vs-sp-hd', 'scene': '.vs-spc', 'need': '.vs-sp-need', 'list': '#spg', 'next': '.vs-pgnx', 'voice': '.vs-rail.r'})
        step('Media'); cap('casv-media', {'in': '.vs-mp-l', 'grid': '#mpG'})
        step('Generate'); ev("const x=document.querySelector('[data-gx]'); if(x) (x.closest('.vs-row')||x.parentElement).id='hpExt';")
        cap('casv-gen', {'shots': '#gpL', 'moves': '.vs-gpm', 'take': '.vs-gpm + .vs-sec', 'ext': '#hpExt', 'all': '.vs-gp-ft'})
        ev("const l=[...document.querySelectorAll('.vs-rail.r .vs-sec')], s=l.find(x=>/^animate this photo/i.test(x.innerText)); s.id='hpAn'; const d=s.querySelector('details.vs-pr'); if(d) d.open=true; const sc=[...document.querySelectorAll('.vs-rail.r, .vs-rail.r *')].find(x=>x.scrollHeight>x.clientHeight+80&&/auto|scroll/.test(getComputedStyle(x).overflowY)); sc.scrollTop=1e5; " + sleep(500) + " const g=document.querySelector('[data-gp]'); if(g) (g.closest('.vs-row')||g.parentElement).id='hpPeople';")
        cap('casv-take', {'people': '#hpPeople', 'prompt': 'details.vs-pr', 'write': '#descBtn', 'one': '[data-gpone]', 'queue': '#animBtn'})
        step('Edit'); cap('casv', {'top': 'header.p-top', 'steps': STEPS, 'lib': '.vs-rail.l', 'tl': '#tl', 'insp': '.vs-rail.r', 'send': '#sendBtn', 'out': '#outBtn'})
finally:
    json.dump(frames, open(FJ, 'w'), indent=1, sort_keys=True)
    c.close()
