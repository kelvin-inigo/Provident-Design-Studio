"""Shared edit links for CAS and OPS — a Vercel Python function.

One project per link. Anyone holding the link can open it, edit it and see who changed
what. There is no login: the link IS the key, so treat it like a document shared with
"anyone with the link can edit". Setup: docs/share-links-setup.md.

Storage is Upstash Redis over its REST API (Vercel Marketplace). The function reads the
store's address and token from the environment — KV_REST_API_URL / KV_REST_API_TOKEN, or
UPSTASH_REDIS_REST_URL / UPSTASH_REDIS_REST_TOKEN. Nothing secret lives in this file.
SHARE_DEV=1 swaps in an in-memory store for tools/share-dev/serve.py.

Keys, all under sh:<id>:
  meta   {app, name, by, created}
  state  the project state, photos left out
  rev    a number that goes up by one on every save
  imgs   hash: photo slot id -> {"h": hash, "n": parts}
  img:<hash>:<i>   one ~0.9 MB part of a photo's stored record (photos are split because
                   a Vercel function takes about 4.5 MB per request)
  log    list of change entries, newest last, capped at LOG_MAX
  pv:<hash>        a small preview of that photo (~640px), kept for good

ONLY THE PHOTO PARTS EXPIRE (2026-10-27): meta, state, rev, imgs, log and every preview are
stored with no expiry; each `img:` part lasts TTL after the link was last opened. When the
parts are gone the link still opens on the previews, and `get` / `sync` flag that photo
(`gone`) so the studio can put the full photo back from a copy it holds (op=part again).

AD SET REVIEWS (CAS, 2026-10-26): every project of one campaign — each market x audience x
language — under one record (`rs:<rid>`) and three role links (`rvt:<token>`). See the
"ad set reviews" section below for the keys and the rules.

Every request is /api/share?op=...  (create, part, save, get, rev, sync, chunk; for ad sets
rsmake, rsadd, rsget, rsstep, rsset, rsinfo; pvput and pv for photo previews; adminlist and admindel for share-admin.html,
which need SHARE_ADMIN_KEY set in the deployment).
"""
import fnmatch
import hashlib
import hmac
import json
import os
import random
import re
import string
import threading
import time
import urllib.parse
import urllib.request
from http.server import BaseHTTPRequestHandler

TTL = 60 * 86400           # a FULL-SIZE PHOTO nobody's link has opened for this long expires.
                           # The link itself — project, changelog, previews — never does (2026-10-27).
PV_MAX = 400_000           # one photo's preview record, in characters
LOG_MAX = 500
PART_MAX = 1_000_000       # one photo part, in characters
STATE_MAX = 3_500_000      # the project state, photos left out
APPS = ('provident-ad-studio', 'provident-smp-studio', 'provident-ad-sets')  # the last is CAS's shared Ad sets view
ID_CHARS = string.ascii_letters + string.digits


class Fail(Exception):
    def __init__(self, code, msg):
        super().__init__(msg)
        self.code, self.msg = code, msg


def up_fail(why):
    """Upstash's plan limits, in plain words. A full store is 507, which route() answers by
    freeing space and trying once more."""
    low = (why or '').lower()
    if 'limit' in low and ('request' in low or 'command' in low):
        raise Fail(503, 'The share store has used up its monthly request allowance (Upstash free plan). Links will work again when it resets, or move the store to pay-as-you-go. Upstash said: ' + why)
    if 'capacity' in low or 'quota' in low or 'oom' in low or ('max' in low and ('size' in low or 'memory' in low or 'storage' in low)):
        raise Fail(507, 'The share store is full. Old full-size photos were cleared but it is still full: delete old links in share-admin.html, or move the store to pay-as-you-go. Upstash said: ' + why)


# ---------- the store ----------

class Upstash:
    def __init__(self, url, token):
        self.url, self.token = url.rstrip('/'), token

    def _post(self, path, body, raw=False):
        data = body if raw else json.dumps(body).encode()
        req = urllib.request.Request(self.url + path, data=data, method='POST',
                                     headers={'Authorization': 'Bearer ' + self.token,
                                              'Content-Type': 'text/plain' if raw else 'application/json'})
        try:
            with urllib.request.urlopen(req, timeout=25) as r:
                return json.loads(r.read() or b'null')
        except urllib.error.HTTPError as e:
            # Upstash says why in the body (a plan limit, a bad command): pass that on.
            why = ''
            try:
                b = json.loads(e.read() or b'null')
                why = str(b.get('error') if isinstance(b, dict) else b or '')[:240]
            except Exception:  # noqa: BLE001
                pass
            up_fail(why)
            raise Fail(502, 'The share store refused the request (HTTP %d)%s.' % (e.code, ': ' + why if why else ''))
        except Exception as e:  # noqa: BLE001
            raise Fail(502, 'The share store did not answer (%s).' % e.__class__.__name__)

    def cmd(self, *args):
        out = self._post('', [str(a) for a in args])
        if isinstance(out, dict) and out.get('error'):
            up_fail(str(out['error']))
            raise Fail(502, 'Share store error: ' + str(out['error']))
        return out.get('result') if isinstance(out, dict) else None

    def pipe(self, cmds):
        out = self._post('/pipeline', [[str(a) for a in c] for c in cmds]) or []
        res = []
        for o in out:
            if isinstance(o, dict) and o.get('error'):
                up_fail(str(o['error']))
                raise Fail(502, 'Share store error: ' + str(o['error']))
            res.append(o.get('result') if isinstance(o, dict) else None)
        return res

    def set_raw(self, key, value, ttl):
        # POST /set/<key>?EX= with the value as the raw body: no JSON escaping on a big part
        path = '/set/' + urllib.parse.quote(key, safe='') + '?EX=' + str(ttl)
        out = self._post(path, value.encode(), raw=True)
        if isinstance(out, dict) and out.get('error'):
            up_fail(str(out['error']))
            raise Fail(502, 'Share store error: ' + str(out['error']))


class Memory:
    """SHARE_DEV only — the same commands, held in this process."""
    def __init__(self):
        self.d, self.lock, self.ttl = {}, threading.RLock(), {}

    def cmd(self, op, *a):
        with self.lock:
            op = op.upper()
            if op == 'GET':
                v = self.d.get(a[0]); return v if isinstance(v, str) else None
            if op == 'SET':
                self._room(len(str(a[1])) - (len(self.d[a[0]]) if isinstance(self.d.get(a[0]), str) else 0))
                self.d[a[0]] = str(a[1]); return 'OK'
            if op == 'EXPIRE':
                if a[0] in self.d: self.ttl[a[0]] = int(a[1])
                return 1
            if op == 'PERSIST':
                return 1
            if op == 'DEL':
                return 1 if self.d.pop(a[0], None) is not None else 0
            if op == 'SCAN':
                pat = a[a.index('MATCH') + 1] if 'MATCH' in a else '*'
                return ['0', [k for k in self.d if fnmatch.fnmatchcase(k, pat)]]
            if op == 'STRLEN':
                v = self.d.get(a[0]); return len(v) if isinstance(v, str) else 0
            if op == 'TTL':
                return (self.ttl.get(a[0], -1)) if a[0] in self.d else -2
            if op == 'EXISTS':
                return 1 if a[0] in self.d else 0
            if op == 'PING':
                return 'PONG'
            if op == 'DBSIZE':
                return len(self.d)
            if op == 'INFO':
                n = sum(len(v) if isinstance(v, str) else len(json.dumps(v)) for v in self.d.values())
                return '# Memory\r\nused_memory:%d\r\n' % n
            if op == 'HGETALL':
                h = self.d.get(a[0]) or {}; out = []
                for k, v in h.items(): out += [k, v]
                return out
            if op == 'HSET':
                h = self.d.setdefault(a[0], {})
                for i in range(1, len(a), 2): h[a[i]] = str(a[i + 1])
                return 1
            if op == 'HDEL':
                h = self.d.get(a[0]) or {}
                for k in a[1:]: h.pop(k, None)
                return 1
            if op == 'LRANGE':
                l = self.d.get(a[0]) or []; s, e = int(a[1]), int(a[2])
                n = len(l); s = max(0, n + s if s < 0 else s); e = n + e if e < 0 else e
                return l[s:e + 1]
            if op == 'LLEN':
                return len(self.d.get(a[0]) or [])
            if op == 'RPUSH':
                l = self.d.setdefault(a[0], []); l.extend(str(x) for x in a[1:]); return len(l)
            if op == 'LTRIM':
                l = self.d.get(a[0]) or []; s = int(a[1]); n = len(l); s = max(0, n + s if s < 0 else s)
                self.d[a[0]] = l[s:]; return 'OK'
            raise Fail(500, 'dev store: ' + op)

    def pipe(self, cmds):
        return [self.cmd(*c) for c in cmds]

    def used(self):
        return sum(len(v) if isinstance(v, str) else len(json.dumps(v)) for v in self.d.values())

    def _room(self, add):
        # SHARE_DEV_QUOTA (bytes): behave like a full Upstash database, to test reclaim()
        q = int(os.environ.get('SHARE_DEV_QUOTA') or 0)
        if q and add > 0 and self.used() + add > q:
            up_fail('ERR DB capacity quota exceeded. Threshold: %d bytes, Usage: %d bytes' % (q, self.used()))

    def set_raw(self, key, value, ttl):
        self.cmd('SET', key, value)
        if ttl:
            self.ttl[key] = ttl

    def save(self, k, base, state, entry, burst, slots, ttl):
        with self.lock:
            self._room(len(state or '') + len(entry or ''))
            rev = int(self.d.get(k + 'rev') or 0)
            if base != rev:
                return [0, rev]
            rev += 1
            self.d[k + 'rev'] = str(rev)
            if state:
                self.d[k + 'state'] = state
            h = self.d.setdefault(k + 'imgs', {})
            for s, v in slots:
                if v: h[s] = v
                else: h.pop(s, None)
            if entry:
                e = entry[:-1] + ',"rev":' + str(rev) + '}'
                log = self.d.setdefault(k + 'log', [])
                if burst and log and ('"burst":"' + burst + '"') in log[-1]:
                    log[-1] = e
                else:
                    log.append(e)
                del log[:-LOG_MAX]
            return [1, rev]


# A save is one atomic step: check the client saw the latest revision, write the state,
# bump the revision, apply the photo map, and add (or, in the same burst of edits, replace)
# the log entry. KEYS: rev state imgs log rid. ARGV: base state entry burst ttl logmax, then
# slot/value pairs where an empty value removes the slot. A project in an ad set keeps its log.
SAVE_LUA = r"""
local rev = tonumber(redis.call('GET', KEYS[1]) or '0')
if tonumber(ARGV[1]) ~= rev then return {0, rev} end
rev = rev + 1
local ttl = tonumber(ARGV[5])
redis.call('SET', KEYS[1], rev)
if ARGV[2] ~= '' then redis.call('SET', KEYS[2], ARGV[2]) else redis.call('PERSIST', KEYS[2]) end
local i = 7
while i < #ARGV do
  if ARGV[i + 1] == '' then redis.call('HDEL', KEYS[3], ARGV[i]) else redis.call('HSET', KEYS[3], ARGV[i], ARGV[i + 1]) end
  i = i + 2
end
redis.call('PERSIST', KEYS[3])
if ARGV[3] ~= '' then
  local e = string.sub(ARGV[3], 1, -2) .. ',"rev":' .. rev .. '}'
  local last = redis.call('LINDEX', KEYS[4], -1)
  if ARGV[4] ~= '' and last and string.find(last, '"burst":"' .. ARGV[4] .. '"', 1, true) then
    redis.call('LSET', KEYS[4], -1, e)
  else
    redis.call('RPUSH', KEYS[4], e)
    redis.call('LTRIM', KEYS[4], -tonumber(ARGV[6]), -1)
  end
end
redis.call('PERSIST', KEYS[4])
return {1, rev}
"""

_store = None


def env_end(*names):
    # Exact names first, then any variable ENDING in one: Vercel's Storage tab often adds a
    # prefix (STORAGE_KV_REST_API_URL, …). A read-only token is never picked.
    for n in names:
        if os.environ.get(n):
            return os.environ[n]
    for k, v in sorted(os.environ.items()):
        if v and 'READ_ONLY' not in k and any(k.endswith('_' + n) for n in names):
            return v
    return None


def store():
    global _store
    if _store is None:
        if os.environ.get('SHARE_DEV') == '1':
            _store = Memory()
        else:
            url = env_end('KV_REST_API_URL', 'UPSTASH_REDIS_REST_URL')
            tok = env_end('KV_REST_API_TOKEN', 'UPSTASH_REDIS_REST_TOKEN')
            if not url or not tok:
                # Names only, never values, so whoever sets it up can see what the deployment has.
                seen = sorted(k for k in os.environ if any(w in k for w in ('KV', 'REDIS', 'UPSTASH')))
                raise Fail(503, 'Shared links are not switched on for this site yet — the share store is not connected. See docs/share-links-setup.md.'
                           + (' Variables seen: ' + ', '.join(seen) + '.' if seen else ' No store variables reach this deployment.'))
            _store = Upstash(url, tok)
    return _store


def do_save(k, base, state, entry, burst, slots):
    s = store()
    if isinstance(s, Memory):
        return s.save(k, base, state, entry, burst, slots, TTL)
    args = ['EVAL', SAVE_LUA, 5, k + 'rev', k + 'state', k + 'imgs', k + 'log', k + 'rid',
            base, state or '', entry or '', burst or '', TTL, LOG_MAX]
    for sl, v in slots:
        args += [sl, v or '']
    return s.cmd(*args)


# ---------- the API ----------

def clean_id(v):
    v = str(v or '')
    if not (8 <= len(v) <= 16) or any(c not in ID_CHARS for c in v):
        raise Fail(400, 'That share link is not valid.')
    return v


def clean_slot(v):
    v = str(v or '')
    if not v or len(v) > 120 or any(c not in ID_CHARS + '-_' for c in v):
        raise Fail(400, 'Bad picture slot.')
    return v


def clean_hash(v):
    v = str(v or '')
    if not v or len(v) > 40 or any(c not in ID_CHARS for c in v):
        raise Fail(400, 'Bad picture hash.')
    return v


def who(v):
    v = ' '.join(str(v or '').split())[:60]
    return v or 'Someone'


def entry_json(by, changes, burst):
    if not isinstance(changes, list) or not changes:
        return ''
    out = []
    for c in changes[:60]:
        if not isinstance(c, dict):
            continue
        e = {}
        for f in ('kind', 'page', 'label', 'was', 'now', 'text'):
            if c.get(f) not in (None, ''):
                e[f] = str(c[f])[:400]
        if e:
            out.append(e)
    if not out:
        return ''
    return json.dumps({'by': who(by), 'at': int(time.time() * 1000), 'burst': str(burst or '')[:24], 'changes': out},
                      separators=(',', ':'))


def need(k):
    if not store().cmd('EXISTS', k + 'rev'):
        raise Fail(404, 'This shared link has expired or was never made.')


def imgs_of(raw):
    out = {}
    raw = raw or []
    for i in range(0, len(raw) - 1, 2):
        try:
            out[raw[i]] = json.loads(raw[i + 1])
        except Exception:  # noqa: BLE001
            pass
    return out


def logs_of(raw):
    out = []
    for e in raw or []:
        try:
            out.append(json.loads(e))
        except Exception:  # noqa: BLE001
            pass
    return out


# ---------- ad set reviews ----------
#
# A REVIEW is an AD SET: every project of one campaign (each market x audience x language) under
# one record and three links. `rs:<rid>` holds it and never expires — it is the record the
# designer's Review links archive keeps:
#   {rid, name, product, created, by, tok:{dd, ct, pm}, drive, eng_only:{"<market>|<aud>": true},
#    items:[{sid, market, aud, lang, added, by, design, copy}], hist}
# `rs:<rid>:log` (no expiry) is the ad set's own log: steps and projects added. Each project keeps
# its own share record and log (`sh:<sid>:*`); `sh:<sid>:rid` says which ad set it belongs to.
# `rvt:<token>` -> {rid, role} for the designer (dd), the content team (ct) and performance
# marketing (pm). A token's holder reaches a project's data only by naming it (`p=<sid>`) and only
# when it is in that ad set. A project's own id is still a full edit link: in an ad set it is the
# designer's link to that one project.
#
# Per item the designer marks the design done (on an ARB item: the Arabic laid out) and the
# content team approves the copy (on ARB: the translation). The studio derives each audience's
# Design > ENG copy check > Translation > Done from those; the server only stores them.

TOK_LEN = 16               # a role token; a project's own id and an ad set's id are 12
ROLES = ('dd', 'ct', 'pm')
HIST_MAX = 400
ITEMS_MAX = 40
PRODUCTS = {'residential': ('Family', 'Investor'), 'commercial': ('Investor', 'Hybrid')}
MARKETS = ('Local', 'International', 'International EUR')
LANGS = ('ENG', 'ARB')
STEP = {   # act -> (who may, field, done?, what the log says)
    'design-done': (('dd',), 'design', True, None),
    'design-open': (('dd',), 'design', False, None),
    'copy-done': (('ct',), 'copy', True, None),
    'copy-open': (('ct', 'dd'), 'copy', False, None),
    # the designer's bypass: an ad already signed off outside the review goes straight to approved
    'approved': (('dd',), 'copy', True, None),
}


def new_tok(n):
    return ''.join(random.SystemRandom().choice(ID_CHARS) for _ in range(n))


def read_json(key):
    v = store().cmd('GET', key)
    try:
        return json.loads(v) if v else None
    except Exception:  # noqa: BLE001
        return None


def put_rs(rs):
    store().cmd('SET', 'rs:' + rs['rid'], json.dumps(rs, separators=(',', ':')))


def item_label(it):
    parts = [it.get('market') or '', it.get('aud') or '', it.get('lang') or '']
    return ' · '.join(p for p in parts if p) or 'Project'


def rs_log(rid, by, changes):
    s = store()
    ent = entry_json(by, changes, '')
    if ent:
        s.pipe([['RPUSH', 'rs:' + rid + ':log', ent[:-1] + ',"rev":0}'], ['LTRIM', 'rs:' + rid + ':log', -LOG_MAX, -1]])


def migrate_old(sid):
    """A review made before ad sets (2026-10-26 morning) lived on one project as `sh:<sid>:rv`
    with tokens pointing at that project. It becomes an ad set of one, unlabelled; its two
    tokens keep working."""
    s = store()
    rid = s.cmd('GET', 'sh:' + sid + ':rid')
    if rid:
        return rid
    old = read_json('sh:' + sid + ':rv')
    if not old:
        return None
    rid = new_tok(12)
    tok = dict(old.get('tok') or {})
    tok['dd'] = new_tok(TOK_LEN)
    rs = {'rid': rid, 'name': old.get('name') or '', 'product': '', 'created': old.get('created') or int(time.time() * 1000),
          'by': old.get('by') or '', 'tok': tok, 'drive': old.get('drive') or '', 'eng_only': {},
          'items': [{'sid': sid, 'market': '', 'aud': '', 'lang': 'ENG', 'added': old.get('created'), 'by': old.get('by') or '',
                     'design': old.get('design'), 'copy': old.get('copy')}],
          'hist': old.get('hist') or []}
    cmds = [['SET', 'rvt:' + t, json.dumps({'rid': rid, 'role': r})] for r, t in tok.items() if t]
    # The old record goes once it is converted. Left in place, removing the project from this ad
    # set (or deleting the ad set) only lasted until the project was next opened, when it was
    # converted again into a fresh ad set of one: "I delete it and it keeps coming back".
    cmds += [['SET', 'rs:' + rid, json.dumps(rs, separators=(',', ':'))], ['SET', 'sh:' + sid + ':rid', rid], ['DEL', 'sh:' + sid + ':rv']]
    th = s.cmd('GET', 'sh:' + sid + ':thumb')
    if th:
        cmds.append(['SET', 'rs:' + rid + ':thumb', th])
    s.pipe(cmds)
    return rid


def resolve(raw, p=None):
    """(id, p) -> (project id or None, role, ad set or None).
    A token is an ad set link: the project is the one named by `p`, which must be in it. A
    project's own id is an edit link: 'dd' when the project is in an ad set, else None."""
    t = clean_id(raw)
    s = store()
    if len(t) == TOK_LEN:
        v = s.cmd('GET', 'rvt:' + t)
        if not v:
            raise Fail(404, 'This review link has expired or was never made.')
        d = json.loads(v)
        if d.get('sid') and not d.get('rid'):          # a token from before ad sets
            d = {'rid': migrate_old(clean_id(d['sid'])), 'role': d.get('role')}
        rs = read_json('rs:' + str(d.get('rid') or ''))
        if not rs or d.get('role') not in ROLES:
            raise Fail(404, 'This review link is not valid.')
        sid = None
        if p:
            sid = clean_id(p)
            if not any(it['sid'] == sid for it in rs['items']):
                raise Fail(404, 'That project is not in this ad set.')
        return sid, d['role'], rs
    rid = s.cmd('GET', 'sh:' + t + ':rid') or (migrate_old(t) if s.cmd('EXISTS', 'sh:' + t + ':rv') else None)
    rs = read_json('rs:' + rid) if rid else None
    return t, ('dd' if rs else None), rs


def rs_pub(rs, role):
    if not rs:
        return None
    out = {x: rs.get(x) for x in ('rid', 'name', 'product', 'created', 'by', 'drive', 'eng_only', 'items')}
    out['hist'] = (rs.get('hist') or [])[-60:]
    if role == 'dd':
        out['tok'] = rs.get('tok')
    return out


def clean_sum(d):
    out = {}
    for f in ('campaign', 'mode', 'updated', 'variants', 'sizes', 'comps', 'pid'):
        v = d.get(f)
        if isinstance(v, (int, float)) and not isinstance(v, bool):
            out[f] = v
        elif isinstance(v, str):
            out[f] = v[:160]
        elif isinstance(v, list):
            out[f] = [str(x)[:40] for x in v[:12]]
    return out


def clean_labels(d, rs):
    product = str(rs.get('product') or d.get('product') or '').lower()
    market = str(d.get('market') or '')
    aud = str(d.get('aud') or '')
    lang = str(d.get('lang') or '')
    if market not in MARKETS:
        raise Fail(400, 'Choose a market.')
    if product in PRODUCTS and aud not in PRODUCTS[product]:
        raise Fail(400, 'Choose an audience.')
    if lang not in LANGS:
        raise Fail(400, 'Choose a language.')
    return market, aud, lang


def thumb_of(d):
    t = d.get('thumb')
    return t if isinstance(t, str) and t.startswith('data:image/') and len(t) < 120000 else None


def new_item(s, sid, market, aud, lang, by, rs):
    if any(it['sid'] == sid for it in rs['items']):
        raise Fail(400, 'This project is already in the ad set.')
    if any(it['market'] == market and it['aud'] == aud and it['lang'] == lang for it in rs['items']):
        raise Fail(400, market + ' · ' + aud + ' · ' + lang + ' is already in the ad set.')
    if len(rs['items']) >= ITEMS_MAX:
        raise Fail(400, 'An ad set holds up to %d projects.' % ITEMS_MAX)
    return {'sid': sid, 'market': market, 'aud': aud, 'lang': lang, 'added': int(time.time() * 1000), 'by': by, 'design': None, 'copy': None}


def project_ok(s, sid):
    k = 'sh:' + sid + ':'
    meta = read_json(k + 'meta')
    if not meta:
        raise Fail(404, 'This project is not shared yet.')
    if meta.get('app') != 'provident-ad-studio':
        raise Fail(400, 'Ad set reviews are for Campaign projects.')
    if s.cmd('GET', k + 'rid') or s.cmd('EXISTS', k + 'rv'):
        raise Fail(400, 'This project is already in an ad set review.')
    return meta


def rs_make(sid, d):
    """Start an ad set from a shared project: its labels, the ad set's name and product."""
    s = store()
    by = who(d.get('by'))
    product = str(d.get('product') or '').lower()
    if product not in PRODUCTS:
        raise Fail(400, 'Choose Residential or Commercial.')
    meta = project_ok(s, sid)
    rid = new_tok(12)
    rs = {'rid': rid, 'name': str(d.get('name') or meta.get('name') or 'Ad set')[:120], 'product': product,
          'created': int(time.time() * 1000), 'by': by, 'tok': {r: new_tok(TOK_LEN) for r in ROLES}, 'drive': '', 'eng_only': {},
          'items': [], 'hist': []}
    market, aud, lang = clean_labels(d, rs)
    it = new_item(s, sid, market, aud, lang, by, rs)
    rs['items'].append(it)
    rs['hist'].append({'act': 'start', 'by': by, 'at': it['added'], 'sid': sid})
    cmds = [['SET', 'rvt:' + t, json.dumps({'rid': rid, 'role': r})] for r, t in rs['tok'].items()]
    cmds += [['SET', 'rs:' + rid, json.dumps(rs, separators=(',', ':'))], ['SET', 'sh:' + sid + ':rid', rid],
             ['PERSIST', 'sh:' + sid + ':meta'], ['PERSIST', 'sh:' + sid + ':log']]
    if isinstance(d.get('sum'), dict):
        cmds.append(['SET', 'sh:' + sid + ':sum', json.dumps(clean_sum(d['sum']), separators=(',', ':'))])
    th = thumb_of(d)
    if th:
        cmds += [['SET', 'rs:' + rid + ':thumb', th], ['SET', 'sh:' + sid + ':thumb', th]]
    s.pipe(cmds)
    rs_log(rid, by, [{'kind': 'step', 'text': 'Started the ad set with ' + item_label(it)}])
    return ok({'rs': rs_pub(rs, 'dd')})


def rs_add(role, rs, d):
    """The designer adds a shared project to the ad set (a new audience, or the Arabic version)."""
    if role != 'dd':
        raise Fail(403, 'Only the designer adds projects to an ad set.')
    s = store()
    sid = clean_id(d.get('sid'))
    project_ok(s, sid)
    by = who(d.get('by'))
    market, aud, lang = clean_labels(d, rs)
    it = new_item(s, sid, market, aud, lang, by, rs)
    rs['items'].append(it)
    rs['hist'] = (rs.get('hist') or [])[-HIST_MAX + 1:] + [{'act': 'add', 'by': by, 'at': it['added'], 'sid': sid}]
    put_rs(rs)
    cmds = [['SET', 'sh:' + sid + ':rid', rs['rid']], ['PERSIST', 'sh:' + sid + ':meta'], ['PERSIST', 'sh:' + sid + ':log']]
    if isinstance(d.get('sum'), dict):
        cmds.append(['SET', 'sh:' + sid + ':sum', json.dumps(clean_sum(d['sum']), separators=(',', ':'))])
    th = thumb_of(d)
    if th:
        cmds.append(['SET', 'sh:' + sid + ':thumb', th])
    s.pipe(cmds)
    rs_log(rs['rid'], by, [{'kind': 'step', 'text': 'Added ' + item_label(it)}])
    return ok({'rs': rs_pub(rs, 'dd')})


def rs_step(sid, role, rs, d):
    act = str(d.get('act') or '')
    if act not in STEP:
        raise Fail(400, 'Unknown step.')
    if not rs:
        raise Fail(404, 'This project is not in an ad set review.')
    sid = clean_id(d.get('p')) if d.get('p') else sid
    it = next((x for x in rs['items'] if x['sid'] == sid), None)
    if not it:
        raise Fail(404, 'That project is not in this ad set.')
    may, field, done, _ = STEP[act]
    if role not in may:
        raise Fail(403, 'Your link cannot change that step.')
    by, now = who(d.get('by')), int(time.time() * 1000)
    em = str(d.get('em') or '').strip().lower()[:120]
    prev = it.get(field)
    it[field] = dict({'by': by, 'at': now}, **({'em': em} if em else {})) if done else None
    to = d.get('to') if isinstance(d.get('to'), dict) else None
    if done and to and to.get('email'):
        it['to'] = {'email': str(to['email'])[:120].lower(), 'name': str(to.get('name') or '')[:80], 'by': by, 'at': now}
    elif not done:
        it['to'] = {'email': prev.get('em'), 'name': prev.get('by'), 'by': by, 'at': now} if prev and prev.get('em') else None
    else:
        it['to'] = None
    if act == 'approved' and not it.get('design'):
        it['design'] = {'by': by, 'at': now}
    rs['hist'] = (rs.get('hist') or [])[-HIST_MAX + 1:] + [{'act': act, 'by': by, 'at': now, 'sid': sid}]
    put_rs(rs)
    arb = it.get('lang') == 'ARB'
    text = ('Marked the Arabic approved — signed off before the review' if arb else 'Marked it approved — signed off before the review') if act == 'approved' else {('design', True): 'Arabic laid out, ready for the translation check' if arb else 'Marked the design done',
            ('design', False): 'Put the Arabic back in progress' if arb else 'Put the design back in progress',
            ('copy', True): 'Approved the translation' if arb else 'Approved the English copy',
            ('copy', False): 'Reopened the translation check' if arb else 'Reopened the copy check'}[(field, done)]
    rs_log(rs['rid'], by, [{'kind': 'step', 'page': item_label(it), 'text': text}])
    th = thumb_of(d)
    if th:
        store().pipe([['SET', 'sh:' + sid + ':thumb', th], ['SET', 'rs:' + rs['rid'] + ':thumb', th]])
    return ok({'rs': rs_pub(rs, role)})


def rs_set(role, rs, d):
    if not rs:
        raise Fail(404, 'This project is not in an ad set review.')
    if role != 'dd':
        raise Fail(403, 'Only the designer changes the ad set.')
    if 'drive' in d:
        rs['drive'] = str(d.get('drive') or '')[:400]
    if 'name' in d and str(d.get('name') or '').strip():
        rs['name'] = str(d['name']).strip()[:120]
    if str(d.get('product') or '') in PRODUCTS:
        rs['product'] = str(d['product'])
    if isinstance(d.get('eng_only'), dict):
        eo = rs.setdefault('eng_only', {})
        for k, v in list(d['eng_only'].items())[:40]:
            k = str(k)[:80]
            if v:
                eo[k] = True
            else:
                eo.pop(k, None)
    by = who(d.get('by'))
    if isinstance(d.get('relabel'), dict):
        r = d['relabel']
        sid = clean_id(r.get('sid'))
        it = next((x for x in rs['items'] if x['sid'] == sid), None)
        if not it:
            raise Fail(404, 'That project is not in this ad set.')
        market, aud, lang = clean_labels(r, rs)
        if any(x['sid'] != sid and x.get('market') == market and x.get('aud') == aud and x.get('lang') == lang for x in rs['items']):
            raise Fail(409, 'Another project in this ad set is already ' + item_label({'market': market, 'aud': aud, 'lang': lang}) + '.')
        was = item_label(it)
        it['market'], it['aud'], it['lang'] = market, aud, lang
        rs_log(rs['rid'], by, [{'kind': 'step', 'text': 'Changed ' + was + ' to ' + item_label(it)}])
    if d.get('remove'):
        sid = clean_id(d['remove'])
        gone = next((x for x in rs['items'] if x['sid'] == sid), None)
        rs['items'] = [x for x in rs['items'] if x['sid'] != sid]
        store().pipe([['DEL', 'sh:' + sid + ':rid'], ['DEL', 'sh:' + sid + ':rv']])
        if gone:
            rs_log(rs['rid'], by, [{'kind': 'step', 'text': 'Removed ' + item_label(gone) + ' from the ad set'}])
    put_rs(rs)
    return ok({'rs': rs_pub(rs, role)})


def rs_del(role, rs):
    """The designer deletes the whole ad set: its record, log, picture and three links. Its
    projects stay as ordinary shared edit links."""
    if role != 'dd':
        raise Fail(403, 'Only the designer deletes an ad set.')
    s, rid = store(), rs['rid']
    cmds = [['DEL', 'rs:' + rid], ['DEL', 'rs:' + rid + ':log'], ['DEL', 'rs:' + rid + ':thumb']]
    cmds += [['DEL', 'rvt:' + t] for t in (rs.get('tok') or {}).values()]
    cmds += [['DEL', 'sh:' + it['sid'] + ':' + x] for it in rs.get('items') or [] for x in ('rid', 'rv')]
    s.pipe(cmds)
    return ok({'deleted': True})


def rs_get(role, rs, q):
    """An ad set and where each of its projects is: its revision and log count, so a client
    polls ONE request for all of them. full=1 adds the ad set's log and each project's summary."""
    s = store()
    items = rs['items']
    res = s.pipe([['GET', 'sh:' + it['sid'] + ':rev'] for it in items] + [['LLEN', 'sh:' + it['sid'] + ':log'] for it in items]) if items else []
    n = len(items)
    proj = {it['sid']: {'rev': int(res[i]) if res[i] is not None else None, 'n': int(res[n + i] or 0)} for i, it in enumerate(items)}
    out = {'role': role, 'rs': rs_pub(rs, role), 'proj': proj, 'ln': int(s.cmd('LLEN', 'rs:' + rs['rid'] + ':log') or 0)}
    if q.get('full') == '1':
        ln = out['ln']
        out['log'] = logs_of(s.cmd('LRANGE', 'rs:' + rs['rid'] + ':log', max(0, ln - 300), -1)) if ln else []
        if items:
            sums = s.pipe([['GET', 'sh:' + it['sid'] + ':sum'] for it in items] + [['GET', 'sh:' + it['sid'] + ':thumb'] for it in items])
            for i, it in enumerate(items):
                proj[it['sid']]['sum'] = json.loads(sums[i]) if sums[i] else {}
                proj[it['sid']]['thumb'] = sums[n + i] or ''
    return ok(out)


def rs_info(q):
    """The designer's archive: one summary per ad set, by its designer token or by any of its
    projects' own ids (which is how a review made before ad sets is found). Looking keeps every
    project alive for another TTL. One id with full=1 also returns the logs."""
    s = store()
    ids = [x for x in str(q.get('ids') or '').split(',') if x][:60]
    full = q.get('full') == '1' and len(ids) == 1
    out = []
    for raw in ids:
        try:
            sid, role, rs = resolve(raw)
        except Fail:
            out.append({'id': raw, 'gone': True})
            continue
        if role != 'dd' or not rs:
            out.append({'id': raw, 'gone': True})
            continue
        items = rs['items']
        e = {'id': raw, 'dd': rs['tok'].get('dd'), 'rs': rs_pub(rs, 'dd'), 'thumb': s.cmd('GET', 'rs:' + rs['rid'] + ':thumb') or ''}
        if items:
            live = s.pipe([['EXISTS', 'sh:' + it['sid'] + ':rev'] for it in items])
            e['live'] = {it['sid']: bool(live[i]) for i, it in enumerate(items)}
            s.pipe([['PERSIST', 'sh:' + it['sid'] + ':' + x] for it in items if e['live'][it['sid']] for x in ('state', 'rev', 'imgs')] or [['GET', 'x']])
        if full:
            ln = int(s.cmd('LLEN', 'rs:' + rs['rid'] + ':log') or 0)
            e['log'] = logs_of(s.cmd('LRANGE', 'rs:' + rs['rid'] + ':log', max(0, ln - 300), -1)) if ln else []
            e['rs']['hist'] = rs.get('hist') or []
            plog, sums = [], {}
            for it in items:
                k = 'sh:' + it['sid'] + ':'
                n = int(s.cmd('LLEN', k + 'log') or 0)
                for x in logs_of(s.cmd('LRANGE', k + 'log', max(0, n - 100), -1) if n else []):
                    x['page'] = item_label(it)
                    plog.append(x)
                sm, th = s.pipe([['GET', k + 'sum'], ['GET', k + 'thumb']])
                sums[it['sid']] = {'sum': json.loads(sm) if sm else {}, 'thumb': th or ''}
            e['plog'] = plog
            e['proj'] = sums
        out.append(e)
    return ok({'items': out})


# ---------- photos that expired ----------

def part_key(k, p, i):
    # ONE PHOTO, STORED ONCE (2026-10-27): an entry carrying `c` (the hash of the stored text) has
    # its parts under img:<c>:<i>, shared by every link holding the same photo. An entry without
    # it is from before, with its parts under the link: sh:<id>:img:<h>:<i>.
    return ('img:' + p['c'] if p.get('c') else k + 'img:' + p['h']) + ':' + str(i)


def refresh(k, raw):
    return [['EXPIRE', part_key(k, p, i), TTL] for p in parts_of(raw) for i in range(p['n'])]


def flagged(k, raw):
    """The photo map, each entry marked `gone` when its full-size parts have expired (the
    studio then shows its preview) and `nopv` when no preview is stored yet (a photo uploaded
    before previews existed — the studio adds one if it holds the photo)."""
    out = imgs_of(raw)
    sl, cmds = [], []
    for x in out:
        e = out[x]
        if not isinstance(e, dict) or not e.get('h'):
            continue
        try:
            p = {'h': clean_hash(e.get('h')), 'n': max(1, int(e.get('n') or 1)), 'c': clean_hash(e['c']) if e.get('c') else ''}
        except (Fail, ValueError, TypeError):
            continue
        sl.append(x)
        cmds += [['EXISTS', part_key(k, p, 0)], ['EXISTS', part_key(k, p, p['n'] - 1)],
                 ['EXISTS', 'pv:' + p['h']], ['EXISTS', k + 'pv:' + p['h']]]
    r = store().pipe(cmds) if cmds else []
    for j, x in enumerate(sl[:len(r) // 4]):
        a, b, pv, pv0 = r[j * 4:j * 4 + 4]
        if not (int(a or 0) and int(b or 0)):
            out[x]['gone'] = 1
        if not (int(pv or 0) or int(pv0 or 0)):
            out[x]['nopv'] = 1
    return out


# ---------- admin: what takes the space, and deleting a link ----------
# share-admin.html. One key, SHARE_ADMIN_KEY, set in the deployment's environment — never in
# this public repo. Without it both requests answer 503.

def parts_of(raw):
    out = []
    for v in (imgs_of(raw) or {}).values():
        try:
            h, n = clean_hash(v.get('h')), int(v.get('n') or 0)
            if 0 < n <= 400:
                out.append({'h': h, 'n': n, 'c': clean_hash(v['c']) if v.get('c') else ''})
        except (Fail, ValueError, TypeError, AttributeError):
            pass
    return out


def admin_ok(key):
    want = os.environ.get('SHARE_ADMIN_KEY') or ''
    if not want:
        raise Fail(503, 'Set SHARE_ADMIN_KEY in the deployment to use this page. See docs/share-links-setup.md.')
    if not isinstance(key, str) or not hmac.compare_digest(key.encode(), want.encode()):
        raise Fail(403, 'That admin key is not right.')


def scan(pat):
    s, cur, keys = store(), '0', []
    while True:
        r = s.cmd('SCAN', cur, 'MATCH', pat, 'COUNT', 1000)
        cur, ks = str(r[0]), r[1] or []
        keys += ks
        if cur == '0' or len(keys) > 200_000:
            return keys


STR_TAILS = ('meta', 'state', 'rev', 'sum', 'thumb', 'rid')  # plus img: and pv: keys


def admin_list():
    s = store()
    by = {}
    for key in scan('sh:*'):
        p = key.split(':')
        if len(p) >= 3:
            by.setdefault(p[1], []).append(key)
    sids = list(by)
    sized = [k for sid in sids for k in by[sid] if k.split(':', 2)[2] in STR_TAILS or ':img:' in k or ':pv:' in k]
    lens = {}
    for i in range(0, len(sized), 500):
        b = sized[i:i + 500]
        for k, n in zip(b, s.pipe([['STRLEN', k] for k in b])):
            lens[k] = int(n or 0)
    info = {}
    for i in range(0, len(sids), 150):
        b = sids[i:i + 150]
        out = s.pipe([c for sid in b for c in (['GET', 'sh:' + sid + ':meta'], ['GET', 'sh:' + sid + ':rid'],
                                                ['TTL', next((x for x in by[sid] if ':img:' in x), 'sh:' + sid + ':state')])])
        for j, sid in enumerate(b):
            info[sid] = out[j * 3:j * 3 + 3]
    # photos in the shared store (img:<c>:<i>) count for every link that holds them
    gk, gh = {}, {}
    gpv = {x.split(':')[1] for x in scan('pv:*')}
    for i in range(0, len(sids), 150):
        b = sids[i:i + 150]
        for sid, raw in zip(b, s.pipe([['HGETALL', 'sh:' + sid + ':imgs'] for sid in b])):
            gk[sid] = ['img:' + p['c'] + ':' + str(j) for p in parts_of(raw) if p.get('c') for j in range(p['n'])]
            gh[sid] = [p['h'] for p in parts_of(raw)]
    allg = sorted({x for v in gk.values() for x in v})
    glen, gttl = {}, {}
    for i in range(0, len(allg), 250):
        b = allg[i:i + 250]
        r = s.pipe([c for x in b for c in (['STRLEN', x], ['TTL', x])])
        for j, x in enumerate(b):
            glen[x], gttl[x] = int(r[j * 2] or 0), int(r[j * 2 + 1] if r[j * 2 + 1] is not None else -2)
    shared_total = sum(glen.values())
    rsn = {}
    rows, total = [], 0
    for sid in sids:
        meta, rid, ttl = info[sid]
        try:
            meta = json.loads(meta) if meta else {}
        except Exception:  # noqa: BLE001
            meta = {}
        if rid and rid not in rsn:
            rsn[rid] = (read_json('rs:' + rid) or {}).get('name') or ''
        own = sum(lens.get(k, 0) for k in by[sid])
        total += own
        g = [x for x in gk.get(sid, []) if glen.get(x)]
        size = own + sum(glen[x] for x in g)
        ttl = int(ttl if ttl is not None else -2)
        if ttl < 0 and g:
            ttl = max(gttl.get(x, -2) for x in g)
        has_photo = any(':img:' in x for x in by[sid]) or bool(g)
        npv = sum(1 for k in by[sid] if ':pv:' in k) + sum(1 for h in gh.get(sid, ()) if h in gpv)
        rows.append({'sid': sid, 'name': meta.get('name') or '', 'app': meta.get('app') or '', 'by': meta.get('by') or '',
                     'created': meta.get('created') or 0, 'bytes': size,
                     'photos': sum(1 for k in by[sid] if ':img:' in k) + len(g), 'previews': npv,
                     'live': any(x.endswith(':state') for x in by[sid]),
                     'days': round(ttl / 86400, 1) if has_photo and ttl >= 0 else None, 'rid': rid or '', 'set': rsn.get(rid, '') if rid else ''})
    rows.sort(key=lambda r: -r['bytes'])
    # a link's size includes the shared photos it holds, so rows can add up to more than the total
    return ok({'rows': rows, 'bytes': total + shared_total, 'ttl_days': TTL // 86400})


def admin_del(sid):
    s = store()
    rid = s.cmd('GET', 'sh:' + sid + ':rid')
    keys = scan('sh:' + sid + ':*')
    for i in range(0, len(keys), 500):
        s.pipe([['DEL', k] for k in keys[i:i + 500]])
    if rid:
        rs = read_json('rs:' + rid)
        if rs:
            rs['items'] = [x for x in rs.get('items') or [] if x.get('sid') != sid]
            put_rs(rs)
    try:
        reclaim(1)  # photos only this link used
    except Fail:
        pass
    return ok({'deleted': len(keys)})


# ---------- a full store frees itself ----------
# Nearly all of the store is full-size photo parts (`img:`). Three kinds can go without losing
# anything anyone sees: parts of a photo the link no longer uses (it was replaced, or removed),
# parts left behind by a project that no longer exists, and (level 2 only) the full-size parts
# of a link nobody has opened for RECLAIM_DAYS — those links keep their preview and put the
# full photo back from the designer's computer, exactly as after the 60-day expiry. A photo
# with no preview stored is never touched, so nothing is lost outright.

RECLAIM_DAYS = 14


def hash_of(key):
    p = key.split(':')  # sh:<id>:img:<hash>:<i>  or  sh:<id>:pv:<hash>
    return p[3] if len(p) > 3 else ''


def reclaim(level=1):
    s = store()
    by = {}
    for key in scan('sh:*'):
        p = key.split(':')
        if len(p) >= 3:
            by.setdefault(p[1], []).append(key)
    gc, gh = set(), set()  # stored texts (c) and photos (h) some live link still uses
    drop, keep_pv = [], set()
    for sid, keys in by.items():
        live = any(x.endswith(':state') for x in keys)
        parts = [x for x in keys if ':img:' in x or ':pv:' in x]
        if not live:
            drop += parts  # the project is gone
            continue
        ents = [e for e in imgs_of(s.cmd('HGETALL', 'sh:' + sid + ':imgs')).values() if isinstance(e, dict)]
        gc |= {e.get('c') for e in ents if e.get('c')}
        gh |= {e.get('h') for e in ents if e.get('h')}
        legacy = {e.get('h') for e in ents if e.get('h') and not e.get('c')}
        if not parts:
            continue
        img = [x for x in parts if ':img:' in x]
        pv = {hash_of(x) for x in parts if ':pv:' in x}
        ttl = s.pipe([['TTL', x] for x in img]) if img else []
        for x, t in zip(img, ttl):
            t = int(t if t is not None else -1)
            if hash_of(x) not in legacy:
                # not in the link's photo map (or moved to the shared store); a part written in
                # the last ten minutes may be an upload whose save has not landed yet, so it stays
                if t < TTL - 600:
                    drop.append(x)
            elif level >= 2 and (hash_of(x) in pv or s.cmd('EXISTS', 'pv:' + hash_of(x))) and 0 <= t < TTL - RECLAIM_DAYS * 86400:
                drop.append(x)
        drop += [x for x in parts if ':pv:' in x and hash_of(x) not in gh]
    # the shared store: img:<c>:<i> and pv:<h>
    gimg = scan('img:*')
    ttl = []
    for i in range(0, len(gimg), 400):
        ttl += s.pipe([['TTL', x] for x in gimg[i:i + 400]])
    for x, t in zip(gimg, ttl):
        c = x.split(':')[1]
        t = int(t if t is not None else -1)
        if c not in gc:
            if t < TTL - 600:
                drop.append(x)
        elif level >= 2 and 0 <= t < TTL - RECLAIM_DAYS * 86400:
            drop.append(x)  # every link that holds it keeps its preview (pv:<h>)
    drop += [x for x in scan('pv:*') if x.split(':')[1] not in gh]
    freed = 0
    for i in range(0, len(drop), 400):
        b = drop[i:i + 400]
        freed += sum(int(n or 0) for n in s.pipe([['STRLEN', x] for x in b]))
        s.pipe([['DEL', x] for x in b])
    return {'deleted': len(drop), 'freed': freed}

STORE_MB = int(os.environ.get('SHARE_STORE_MB') or 250)  # Upstash free plan: 250,000,000 bytes (its own threshold)


def health():
    """Public and cheap (three commands): is the store answering, how fast, how full."""
    t = time.time()
    try:
        s = store()
        pong, keys = s.pipe([['PING'], ['DBSIZE']])
        ms = round((time.time() - t) * 1000)
    except Fail as e:
        return ok({'ok': False, 'error': e.msg, 'limit': STORE_MB * 1000000})
    # INFO's used_memory is not what Upstash's size limit counts (it read 1.8 MB on a store
    # Upstash called full at 250 MB). The stored values are: add them up, at most every 20
    # minutes, and keep the answer in sys:size so the strip costs three commands otherwise.
    used, size_err = None, ''
    try:
        c = json.loads(s.cmd('GET', 'sys:size') or 'null')
        if isinstance(c, dict) and time.time() - c.get('at', 0) < 1200:
            used = c.get('bytes')
        else:
            ks = [k for k in scan('*') if ':img:' in k or ':pv:' in k or k.startswith(('img:', 'pv:')) or k.split(':')[-1] in STR_TAILS or k.startswith('rs:') and k.count(':') == 1]
            used = 0
            for i in range(0, len(ks), 100):
                b = ks[i:i + 100]
                try:
                    used += sum(int(n or 0) for n in s.pipe([['STRLEN', k] for k in b]))
                except Fail:
                    for k in b:  # one key of another type fails the whole batch: go one by one
                        try:
                            used += int(s.cmd('STRLEN', k) or 0)
                        except Fail:
                            pass
            if not ks:
                size_err = 'no stored values found (%d keys scanned)' % len(scan('*'))
            try:
                s.cmd('SET', 'sys:size', json.dumps({'bytes': used, 'at': time.time()}))
            except Fail:
                pass  # a full store refuses the write; the number is still right
    except Exception as e:  # noqa: BLE001
        size_err = getattr(e, 'msg', '') or e.__class__.__name__
    return ok({'ok': pong in ('PONG', True), 'ms': ms, 'keys': int(keys or 0), 'bytes': used,
               'limit': STORE_MB * 1000000, 'dev': isinstance(s, Memory), **({'size_error': size_err} if size_err else {})})


# ---------- who may use the studio (CAS sign-in, 2026-10-30) ----------
#
# ONE admin, named by ACCESS_ADMIN in the deployment (never in this public repo). Everyone else
# signs in with their Provident Google account and is a designer (both studios), performance
# marketing (CAS's campaign setup and Status), a social media manager or the content team (OPS). Somebody nobody has granted lands
# as a request the admin approves or declines. Off unless ACCESS_ADMIN is set, so a deployment
# without it behaves exactly as before.
#
# Identity is checked HERE, never taken from the page: the page sends its Google access token
# and this asks Google whose it is (Drive's `about`, the scope the studio already holds). A
# token is remembered for five minutes so a poll is not a Google round trip.
#
# Keys: acc:users  one JSON map, email -> {email, name, role, status, first, last, n, note, want, by, at}
#       acc:log    sign-in attempts and decisions, newest last, capped at ACC_LOG

ACC_LOG = 400
# smm (social media manager) and ct (content team) arrived with OPS's posts (2026-10-30):
# the social media manager drafts a post in OPS, the designer finishes it, the content team
# checks the copy. Both studios read the same list.
ACC_ROLES = ('designer', 'pm', 'smm', 'ct', 'cten', 'ctar')   # ct = either language; cten / ctar = one
_acc_seen = {}


def acc_admin():
    return (os.environ.get('ACCESS_ADMIN') or '').strip().lower()


def acc_domain():
    return (os.environ.get('ACCESS_DOMAIN') or 'providentestate.com').strip().lower().lstrip('@')


def acc_who(tok):
    """A Google access token -> (email, name). Asks Google; the page's word is never taken."""
    tok = str(tok or '').strip()
    if not tok or len(tok) > 4096:
        raise Fail(401, 'Sign in with Google first.')
    key = hashlib.sha256(tok.encode()).hexdigest()
    hit = _acc_seen.get(key)
    if hit and hit[2] > time.time():
        return hit[0], hit[1]
    base = (os.environ.get('ACCESS_GOOGLE_BASE') or 'https://www.googleapis.com').rstrip('/')
    req = urllib.request.Request(base + '/drive/v3/about?fields=user(displayName,emailAddress)',
                                 headers={'Authorization': 'Bearer ' + tok})
    try:
        with urllib.request.urlopen(req, timeout=10) as r:
            u = (json.loads(r.read() or b'{}') or {}).get('user') or {}
    except urllib.error.HTTPError as e:
        raise Fail(401, 'Your Google sign-in has run out. Sign in again.' if e.code in (401, 403) else 'Google did not confirm who you are (HTTP %d).' % e.code)
    except Exception as e:  # noqa: BLE001
        raise Fail(502, 'Could not reach Google to check your sign-in (%s).' % e.__class__.__name__)
    email = str(u.get('emailAddress') or '').strip().lower()
    if not email or '@' not in email:
        raise Fail(401, 'Google did not say which account this is.')
    name = str(u.get('displayName') or '').strip()[:80]
    if len(_acc_seen) > 500:
        _acc_seen.clear()
    _acc_seen[key] = (email, name, time.time() + 300)
    return email, name


# THE TEAM, SEEDED ONCE (2026-10-30, by request). These accounts are let in with these roles
# the first time the user list is read, so nobody on the team waits at the gate. It runs once
# per store (acc:seed1): an account the admin later removes or changes is not put back.
# Names come from each person's Google account the first time they sign in.
ACC_SEED = {
    'exec10.media@providentestate.com': 'smm',
    'exec1.content@providentestate.com': 'cten',
    'exec2.content@providentestate.com': 'ctar',
    'exec4.graphics@providentestate.com': 'designer',
    'exec5.graphics@providentestate.com': 'designer',
    'digitalmarketing.lead1@providentestate.com': 'pm',
}
# the admin is also on a team for hand-offs: a designer unless the deployment says otherwise
ACC_ADMIN_ROLE = 'designer'


# WHAT EACH ROLE OPENS (2026-11-03, by request): the admin sets it on the home's Access page,
# under Roles. One JSON map, capability -> roles that have it (acc:perms); a capability missing
# from the stored map keeps its default. The admin has everything and is never in a list; ct
# (the older either-language content role) has a copy capability when cten or ctar has it.
ACC_PERM_ROLES = ('designer', 'smm', 'cten', 'ctar', 'pm')
ACC_PERMS = {
    'design-cas': ['designer'],
    'design-ops': ['designer'],
    'tickets': ['designer', 'pm'],
    'posts': ['designer', 'smm'],
    'copy-en': ['cten'],
    'copy-ar': ['ctar'],
}


def acc_perms():
    try:
        d = json.loads(store().cmd('GET', 'acc:perms') or '{}')
    except ValueError:
        d = {}
    d = d if isinstance(d, dict) else {}
    return {k: [r for r in (d.get(k) if isinstance(d.get(k), list) else v) if r in ACC_PERM_ROLES] for k, v in ACC_PERMS.items()}


def acc_users():
    try:
        raw, seeded = store().pipe([['GET', 'acc:users'], ['GET', 'acc:seed1']])
        d = json.loads(raw or '{}')
        d = d if isinstance(d, dict) else {}
    except ValueError:
        d, seeded = {}, '1'
    if not seeded:
        now = int(time.time() * 1000)
        for em, rl in ACC_SEED.items():
            if em not in d and em != acc_admin():
                d[em] = {'email': em, 'name': '', 'role': rl, 'status': 'active', 'first': None, 'n': 0, 'by': 'seed', 'at': now}
        store().pipe([['SET', 'acc:users', json.dumps(d, separators=(',', ':'))], ['SET', 'acc:seed1', '1']])
    return d


def acc_put(users):
    store().cmd('SET', 'acc:users', json.dumps(users, separators=(',', ':')))


def acc_log(entry):
    entry['at'] = int(time.time() * 1000)
    store().pipe([['RPUSH', 'acc:log', json.dumps(entry, separators=(',', ':'))], ['LTRIM', 'acc:log', -ACC_LOG, -1]])


def acc_pub(u, admin=False):
    keys = ('email', 'name', 'role', 'status', 'first', 'last', 'n', 'note', 'want', 'by', 'at')
    out = {k: u.get(k) for k in keys if u.get(k) is not None}
    out['admin'] = admin
    return out


def acc_me(d):
    email, name = acc_who(d.get('tok'))
    now = int(time.time() * 1000)
    adm = acc_admin()
    if email == adm:
        # kept on the list (role = the admin's team) so hand-offs can name the admin
        users = acc_users(); u = users.get(email) or {}
        arole = (os.environ.get('ACCESS_ADMIN_ROLE') or ACC_ADMIN_ROLE).strip()
        if u.get('name') != name or u.get('role') != arole or now - int(u.get('last') or 0) > 600000:
            users[email] = {'email': email, 'name': name or u.get('name') or '', 'role': arole, 'status': 'active', 'first': u.get('first') or now,
                            'n': int(u.get('n') or 0) + 1, 'last': now, 'admin': True}
            acc_put(users)
        return ok(dict(acc_pub({'email': email, 'name': name, 'role': 'admin', 'status': 'active'}, True), perms=acc_perms()))
    if not email.endswith('@' + acc_domain()):
        acc_log({'email': email, 'name': name, 'what': 'outside'})
        raise Fail(403, 'Sign in with your @%s Google account. %s is not one.' % (acc_domain(), email))
    users = acc_users()
    u = users.get(email)
    dirty = False
    if not u:
        u = users[email] = {'email': email, 'name': name, 'role': None, 'status': 'pending', 'first': now, 'n': 0}
        acc_log({'email': email, 'name': name, 'what': 'request'})
        dirty = True
    elif u.get('status') != 'active' and now - int(u.get('last') or 0) > 600000:
        acc_log({'email': email, 'name': name, 'what': 'retry', 'status': u.get('status')})
    if name and u.get('name') != name:
        u['name'] = name
        dirty = True
    # a sign-in counts once per ten minutes, and only then is the record written, so the
    # studio's own polling costs one store read rather than a write every time
    if now - int(u.get('last') or 0) > 600000:
        u['n'] = int(u.get('n') or 0) + 1
        u['last'] = now
        dirty = True
    if dirty:
        acc_put(users)
    return ok(dict(acc_pub(u), perms=acc_perms()))


def acc_req(d):
    email, name = acc_who(d.get('tok'))
    users = acc_users()
    u = users.get(email)
    if not u or u.get('status') == 'active':
        raise Fail(409, 'There is nothing to request for this account.')
    if u.get('status') == 'declined' and not d.get('again'):
        raise Fail(409, 'The admin declined this request.')
    u['note'] = str(d.get('note') or '').strip()[:400]
    want = d.get('want')
    u['want'] = want if want in ACC_ROLES else None
    u['status'] = 'pending'
    u['asked'] = int(time.time() * 1000)
    acc_put(users)
    acc_log({'email': email, 'name': u.get('name') or name, 'what': 'note', 'want': u['want']})
    return ok(acc_pub(u))


def acc_need_admin(d):
    email, name = acc_who(d.get('tok'))
    if not acc_admin() or email != acc_admin():
        raise Fail(403, 'Only the studio admin can see this.')
    return email, name


def acc_list(d):
    acc_need_admin(d)
    users = sorted((u for u in acc_users().values() if u.get('email') != acc_admin()), key=lambda u: -int(u.get('last') or u.get('at') or 0))
    raw = store().cmd('LRANGE', 'acc:log', -200, -1) or []
    log = []
    for r in raw:
        try:
            log.append(json.loads(r))
        except ValueError:
            pass
    return ok({'users': [acc_pub(u) for u in users], 'log': log[::-1], 'admin': acc_admin(), 'domain': acc_domain(), 'perms': acc_perms()})


def acc_setperms(d):
    me, _ = acc_need_admin(d)
    want = d.get('perms')
    if not isinstance(want, dict):
        raise Fail(400, 'Send the roles for each capability.')
    cur = acc_perms()
    for k, v in want.items():
        if k not in ACC_PERMS or not isinstance(v, list):
            raise Fail(400, 'Unknown capability.')
        cur[k] = [r for r in ACC_PERM_ROLES if r in v]
    store().cmd('SET', 'acc:perms', json.dumps(cur, separators=(',', ':')))
    acc_log({'email': me, 'name': '', 'what': 'perms', 'by': me})
    return ok({'ok': True, 'perms': cur})


def acc_set(d):
    me, _ = acc_need_admin(d)
    email = str(d.get('email') or '').strip().lower()
    act = d.get('action')
    role = d.get('role')
    if not email or '@' not in email or len(email) > 120:
        raise Fail(400, 'That is not an email address.')
    if email == acc_admin():
        raise Fail(409, 'The admin always has access.')
    if not email.endswith('@' + acc_domain()):
        raise Fail(400, 'Only @%s accounts can be given access.' % acc_domain())
    users = acc_users()
    now = int(time.time() * 1000)
    u = users.get(email)
    if act == 'add':
        if role not in ACC_ROLES:
            raise Fail(400, 'Pick a role.')
        u = users.setdefault(email, {'email': email, 'name': '', 'first': None, 'n': 0})
        u.update(role=role, status='active', by=me, at=now)
    else:
        if not u:
            raise Fail(404, 'Nobody with that email has signed in or been added.')
        if act == 'grant':
            if role not in ACC_ROLES:
                raise Fail(400, 'Pick a role.')
            u.update(role=role, status='active', by=me, at=now)
        elif act == 'role':
            if role not in ACC_ROLES:
                raise Fail(400, 'Pick a role.')
            u.update(role=role, by=me, at=now)
        elif act in ('decline', 'revoke'):
            u.update(status='declined' if act == 'decline' else 'revoked', by=me, at=now)
        elif act == 'remove':
            users.pop(email, None)
        else:
            raise Fail(400, 'Unknown change.')
    acc_put(users)
    acc_log({'email': email, 'name': (u or {}).get('name') or '', 'what': act, 'role': role, 'by': me})
    return ok({'ok': True, 'user': acc_pub(users[email]) if email in users else None})


def acc_team(d):
    """Who is on each team, for the hand-off picker: anyone let in may read it."""
    email, _ = acc_who(d.get('tok'))
    users = acc_users()
    me = users.get(email)
    if email != acc_admin() and not (me and me.get('status') == 'active'):
        raise Fail(403, 'Only people with access can see the team.')
    out = []
    for u in users.values():
        if u.get('status') != 'active' or not u.get('role'):
            continue
        out.append({'email': u['email'], 'name': u.get('name') or '', 'role': u['role'], 'last': u.get('last')})
    out.sort(key=lambda u: (u['role'], (u['name'] or u['email']).lower()))
    return ok({'people': out, 'perms': acc_perms()})


# ── THE CONTENT HUB PUSHES ITS DESIGN TASKS HERE (2026-11-03) ─────────────────────────────────
# The hub's server posts each social post that goes to design (and every change of its design
# state) to op 'hubpush', with HUB_PUSH_KEY (Vercel env and the hub's .env, never this repo).
# Status reads them with op 'hubtasks' (anyone let in); the hub's Designer picker reads the
# designers with op 'hubteam' (the same key). Nothing here reaches OPS's Send or the hub's
# /api/imports: that bridge is untouched.
HUB_KEY = 'hub:tasks'
HUB_DONE_MS = 14 * 864e5
HUB_STATES = ('queued', 'in_progress', 'changes', 'review', 'approved', 'delivered')


def hub_key_ok(d):
    want = (os.environ.get('HUB_PUSH_KEY') or ('dev-hub-push' if os.environ.get('SHARE_DEV') == '1' else '')).strip()
    got = str((d or {}).get('key') or '').strip()
    if not (want and hmac.compare_digest(got.encode(), want.encode())):
        raise Fail(401, 'Missing or wrong hub key.')


def hub_tasks():
    try:
        d = json.loads(store().cmd('GET', HUB_KEY) or '{}')
        return d if isinstance(d, dict) else {}
    except ValueError:
        return {}


def hub_clean(t):
    def s(v, n=300):
        return str(v or '')[:n]
    to = t.get('to') if isinstance(t.get('to'), dict) else {}
    out = {'id': s(t.get('id'), 24), 'state': s(t.get('state'), 16), 'title': s(t.get('title'), 200), 'site': s(t.get('site'), 40),
           'format': s(t.get('format'), 40), 'plat': [s(x, 30) for x in (t.get('plat') or [])][:6] if isinstance(t.get('plat'), list) else [],
           'sent': s(t.get('sent'), 40), 'claimed': s(t.get('claimed'), 40), 'by': s(t.get('by'), 80), 'done': s(t.get('done'), 40),
           'thumb': s(t.get('thumb'), 500), 'open': s(t.get('open'), 500),
           'to': {'email': s(to.get('email'), 120).lower(), 'name': s(to.get('name'), 120)} if to.get('email') else None,
           'at': int(time.time() * 1000)}
    if not out['id'].isdigit() or out['state'] not in HUB_STATES:
        raise Fail(400, 'A task needs a numeric id and a design state.')
    if out['open'] and not re.match(r'^https?://[^/\s]+/api/items/\d+/studio(\?[A-Za-z0-9=&_-]*)?$', out['open']):
        raise Fail(400, 'The open link must be the hub post\'s /api/items/<id>/studio.')
    return out


def hub_push(d):
    """{key, tasks: [task, …]} — a task with gone: true is taken off Status."""
    hub_key_ok(d)
    tasks, now = hub_tasks(), int(time.time() * 1000)
    for t in (d.get('tasks') or [])[:200]:
        if not isinstance(t, dict):
            continue
        if t.get('gone'):
            tasks.pop(str(t.get('id') or ''), None)
            continue
        c = hub_clean(t)
        tasks[c['id']] = c
    # approved ones leave after two weeks
    tasks = {k: v for k, v in tasks.items() if v.get('state') not in ('approved', 'delivered') or now - int(v.get('at') or 0) < HUB_DONE_MS}
    store().cmd('SET', HUB_KEY, json.dumps(tasks, separators=(',', ':')))
    return ok({'ok': True, 'n': len(tasks)})


def hub_list(d):
    email, _ = acc_who(d.get('tok'))
    me = acc_users().get(email)
    if acc_admin() and email != acc_admin() and not (me and me.get('status') == 'active'):
        raise Fail(403, 'Only people with access can see the hub\'s tasks.')
    return ok({'tasks': sorted(hub_tasks().values(), key=lambda t: t.get('sent') or ''), 'at': int(time.time() * 1000)})


def hub_seen(d):
    """OPS reports a hub post itself (2026-11-09, by request: "once you press Open in OPS it should
    show on PDS status"), so Status shows it even when the hub pushes nothing: {tok, task: {id,
    title, open, state}}, state in_progress (opened in OPS by the signed-in designer) or review
    (Sent to the hub post). A hub push of the same id still wins on its next change."""
    email, name = acc_who(d.get('tok'))
    me = acc_users().get(email)
    if acc_admin() and email != acc_admin() and not (me and me.get('status') == 'active'):
        raise Fail(403, 'Only people with access can put a hub post on Status.')
    t = d.get('task') if isinstance(d.get('task'), dict) else {}
    state = str(t.get('state') or '')
    if state not in ('in_progress', 'review'):
        raise Fail(400, 'A reported hub post is in design or sent for review.')
    tasks = hub_tasks()
    old = tasks.get(str(t.get('id') or '')) or {}
    # a page-1 preview OPS drew (postThumb: a small WebP data URL)
    th = str(t.get('thumb') or '')
    th = th if th.startswith('data:image/webp;base64,') and len(th) < 120000 else ''
    if old.get('state') in ('approved', 'delivered'):
        if th:
            old['thumb'] = th
            store().cmd('SET', HUB_KEY, json.dumps(tasks, separators=(',', ':')))
        return ok({'ok': True, 'kept': old.get('state')})
    # opening a post that is already with the hub for approval (from Status, say) does not move it
    # back to design; only a new Send or the hub itself moves it on
    if state == 'in_progress' and old.get('state') == 'review':
        state = 'review'
    now = time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime())
    who = (me and me.get('name')) or name or email.split('@')[0]
    c = hub_clean(dict(old, id=t.get('id'), state=state, title=t.get('title') or old.get('title'), open=t.get('open') or old.get('open'),
                       sent=old.get('sent') or now, claimed=old.get('claimed') or now, by=old.get('by') or who,
                       done=now if state == 'review' else old.get('done'),
                       to=old.get('to') or ({'email': email, 'name': who} if state == 'in_progress' else None)))
    if not c['open']:
        raise Fail(400, 'A reported hub post needs its open link.')
    if th or old.get('thumb'):
        c['thumb'] = th or old.get('thumb')
    tasks[c['id']] = c
    store().cmd('SET', HUB_KEY, json.dumps(tasks, separators=(',', ':')))
    return ok({'ok': True})


def hub_team(d):
    """The designers, for the hub's picker: name and email only."""
    hub_key_ok(d)
    out = []
    for u in acc_users().values():
        if u.get('status') == 'active' and u.get('role') == 'designer':
            out.append({'email': u['email'], 'name': u.get('name') or u['email'].split('@')[0]})
    out.sort(key=lambda u: u['name'].lower())
    return ok({'designers': out})


# ── AEL WRITES ITS COPY WITH A REAL MODEL (2026-11-09, by request) ───────────────────────────
# AEL's Generate sends the pack (facts, brief text) and the variant slots its hook library laid
# out; op 'aelcopy' asks GPT-6 Sol through TokenRouter for each slot's hook, primary text and
# headline. TOKENROUTER_API_KEY lives in Vercel env and the local .env only; AEL_MODEL can change
# the model. Facts stay {tokens}, so every price and date is still the pack's: a returned line with
# a digit of its own, an unknown token or a banned phrase is dropped and AEL keeps the library's.
AEL_API = 'https://api.tokenrouter.com/v1/chat/completions'
AEL_MODEL = 'openai/gpt-6-sol'
AEL_TOKENS = ('project', 'developer', 'area', 'units', 'price_from', 'price_psf', 'payment_plan', 'booking', 'handover', 'usps', 'deadline', 'rera')
AEL_BANNED = ('guaranteed return', 'guaranteed roi', 'risk-free', 'risk free', 'best investment', 'last chance', 'once in a lifetime')
AEL_HOOKS = ('Specific number', 'Contrarian', 'Curiosity gap', 'Direct benefit', 'Question that qualifies', 'Story opener',
             'Pattern interrupt', 'Loss / urgency', 'Comparison', 'Insider')
AEL_SOFT = ('luxury', 'luxurious', 'exclusive', 'prestigious', 'world-class', 'world class', 'iconic', 'elevate', 'elevated', 'redefine',
            'redefining', 'unparalleled', 'unmatched', 'nestled', 'dream home', 'dream', 'discover', 'experience the', 'introducing',
            'welcome to', 'unlock', 'epitome', 'seamless', 'opportunity awaits', 'your gateway', 'where ', 'more than just', 'lifestyle you')
AEL_RULES = """You are the senior copywriter for Meta ads at Provident Real Estate, a Dubai brokerage. Your ads are read on a
phone in one second by a buyer who has seen a hundred property ads this week. You write like a sharp agent talking to one
buyer across a table: concrete, calm, confident, and about this project only.
Reply with JSON only:
{"variants": [{"id": "...", "options": [{"hookType": "...", "hook": "...", "primary": "...", "headline": "..."}]}]}
One entry for every slot you are given, with the slot's id, and exactly %(n)s options in each.

WHAT YOU HAVE. "facts" are the project's commercial terms, written as tokens: %(tokens)s. Use a token wherever you state
that fact; use only tokens whose fact is given. "details" are true things about the place, each checked against the pack.
"brief" is the pack itself, for understanding only.
NUMBERS. A number in your copy is either a fact's token or a number that one of the details has. Take the number from the
detail, and put it in your own words: the detail "2 mins to business bay metro station" becomes "2 minutes from the
metro": the digit stays, the words are yours. Never write a digit, price, percentage, date or year that
is not a token or in a detail. Do not spell a number out to get round this.

FIRST, RANK THE MATERIAL. Before writing, decide which two or three things in the facts and details would make this
buyer look twice: a height, a count, a landmark next door, minutes to somewhere they go, a size range, ownership, how
little is paid now. Those carry the ads. Paperwork does not sell: tax, fees, registration, instalment mechanics and
parking counts are never the hook and never the first proof.

THE HOOK is the line on the picture. 3 to 8 words, one idea, readable in a second. It is built on one concrete thing from
your ranking, or on the buyer's situation that the angle answers, and it says what the buyer gets, not what the building
is. The project name is not in the first three words.
Test every hook: put another project's name on it. If it is still true, it is not finished.
Weak: "Your new home awaits in a prime location." "Invest in the future of Dubai." "Premium offices, flexible plans."
"Grade A offices on Sheikh Zayed Road." (a label, not a reason)
Strong: "Own the office you now rent." "{booking} now, the rest when you get keys." "Sheikh Zayed Road on your letterhead."
"Your clients park. So do all your staff." "The metro is 2 minutes from your desk." (Do not reuse these; they show the standard.)
Each slot has "lead": what that ad leads with. Follow it, so the ads of one audience are three different ads and not one
ad three times. The options of one slot differ in idea, not in wording. Across one audience no two hooks say the same thing.
Each slot has "picture": what the photo behind the hook shows. Never contradict it; where it helps, let the hook and the
picture work together (a pool deck behind a line about the working day ending well, the tower behind a line about height).
hookType is one of: %(hooks)s.

A slot with "hook" already has its line on the picture, chosen from many: return that hook unchanged and write the
primary text and headline that pay it off. Its "proof" is the fact or detail the hook rests on. If the slot also has
"fix", that is the critic's note on the last primary text and headline: write them again so the note no longer holds.

THE PRIMARY TEXT sits above the picture. 2 to 4 short sentences, at most 400 characters. Do not repeat the hook.
Sentence one carries the hook's idea one step further, on the buyer's side: what their day or their decision looks like
with it. Then the proof, stated exactly and plainly, with {project} and one or two more things this buyer weighs, woven
into sentences, not listed. It ends with the slot's ask, as "Message us and ask for ...".
Add nothing to the place. Two things the pack lists are not "beside", "alongside" or "next to" each other unless a detail
says so. A travel time is that journey and nothing more: never "door to door", "home within", or what happens on the way.
A shared space is not a service: a yoga space is not a class, a rooftop is not yours alone. For an investor, do not list
amenities: say who would live there and what they would check, from the details.
State things; do not advise. Never "you will want to", "it is worth", "matters", "belongs on your checklist", "can
include", "you can assess", "consider". Never "proposition", "offering", "amenities", "connectivity", "proximity".
Weak: "For a rental proposition, you will want to examine the location closely."
Strong: "Your tenant drives 5 minutes to Dubai Hills Business Park and walks to King's College Hospital."
THE HEADLINE sits under the picture: at most 40 characters, fact-led, such as "{payment_plan} plan · Handover {handover}".

VOICE. Write as people speak. Short sentences, active verbs, the buyer as "you". Never mention the pack, the brief, the
facts or the details, and never write "the stated", "as per", "is listed as", "according to". Never paste a detail as it
is given: turn it into a clean phrase. No sentence may read like a spec sheet. Read each line aloud; if an agent would
not say it to a client, rewrite it.
Never use brochure words: %(soft)s. No questions the buyer can answer no to. No puns. No emoji, no exclamation marks, no
hashtags, no ALL CAPS. Never promise returns or certainty. Never use: %(banned)s.
Write to the slot's buyer and angle; the audience's "why" is the strategist's reason for the angle. Write for what is
being sold: an office or a shop is not a home. A slot with "fix" is a rewrite: "was" is the hook that failed and "fix"
says what to change; every option must answer the fix. Write in English."""
_ael_tok = re.compile(r'\{([a-z_]+)\}')


def _ael_digits(s):
    return {x.replace(',', '').rstrip('.') for x in re.findall(r'\d[\d,.]*', str(s or ''))}


def ael_line(s, have, n, nums=()):
    """A line of copy passes when every number in it is a fact token or a number of a checked detail."""
    s = ' '.join(str(s or '').split())[:n]
    if not s or any(x not in nums for x in _ael_digits(_ael_tok.sub('', s))):
        return None
    if any(t not in have for t in _ael_tok.findall(s)) or any(b in s.lower() for b in AEL_BANNED):
        return None
    return s


def ael_gate(d):
    email, _ = acc_who(d.get('tok'))
    me = acc_users().get(email)
    if email != acc_admin() and not (me and me.get('status') == 'active'):
        raise Fail(403, 'Only people with access can use AEL’s engine.')
    key = (os.environ.get('TOKENROUTER_API_KEY') or '').strip()
    if not key:
        raise Fail(503, 'AEL’s engine is not connected on this site (TOKENROUTER_API_KEY).')
    return key


def ael_imgs(rows, n, size=900000):
    """[(label, data URL)] of the JPEGs the page sent: pages of a PDF, flyers, the pack's pictures."""
    out = []
    for x in (rows or [])[:n]:
        if not isinstance(x, dict):
            continue
        u, label = str(x.get('img') or ''), ' '.join(str(x.get('name') or x.get('id') or '').split())[:140]
        if label and u.startswith('data:image/jpeg;base64,') and len(u) <= size:
            out.append((label, u))
    return out


def ael_ask(key, model, system, pack, temp=None, who='writer', images=None):
    """One call to a model through TokenRouter; the answer is one JSON object. images are
    (label, data URL) pairs the model is shown after the pack, each under its label."""
    user = json.dumps(pack, ensure_ascii=False)
    if images:
        user = [{'type': 'text', 'text': user}]
        for label, u in images:
            user.append({'type': 'text', 'text': 'IMAGE: ' + label})
            user.append({'type': 'image_url', 'image_url': {'url': u}})
    body = {'model': model, 'max_completion_tokens': 16000,
            'messages': [{'role': 'system', 'content': system}, {'role': 'user', 'content': user}]}
    # No temperature: TokenRouter's newer models refuse the parameter outright (HTTP 400), so the
    # critic's steadiness comes from its prompt and its fixed scale instead.
    if model.startswith('openai/'):
        body['response_format'] = {'type': 'json_object'}
    req = urllib.request.Request(AEL_API, data=json.dumps(body).encode(), method='POST',
                                 headers={'Authorization': 'Bearer ' + key, 'Content-Type': 'application/json', 'User-Agent': 'provident-studio'})
    try:
        with urllib.request.urlopen(req, timeout=170) as r:
            out = json.loads(r.read() or b'{}')
    except urllib.error.HTTPError as e:
        try:
            err = (json.loads(e.read() or b'{}').get('error') or {}).get('message') or ''
        except Exception:  # noqa: BLE001
            err = ''
        raise Fail(502, 'The %s refused (HTTP %d%s).' % (who, e.code, ': ' + err[:160] if err else ''))
    except Exception as e:  # noqa: BLE001
        raise Fail(502, 'Could not reach the %s (%s).' % (who, e.__class__.__name__))
    try:
        txt = out['choices'][0]['message']['content']
        got = json.loads(txt[txt.index('{'):txt.rindex('}') + 1])
        if not isinstance(got, dict):
            raise ValueError
    except Exception:  # noqa: BLE001
        raise Fail(502, 'The %s did not answer in the expected shape.' % who)
    return got, out.get('usage') or {}


def ael_facts(d):
    facts = [f for f in (d.get('facts') or []) if isinstance(f, dict) and f.get('k') in AEL_TOKENS and str(f.get('v') or '').strip()][:20]
    return facts, [{'token': '{' + f['k'] + '}', 'label': str(f.get('label') or '')[:40], 'value': str(f['v'])[:200]} for f in facts]


def ael_details(d):
    return [' '.join(str(x.get('t') or '').split())[:120] for x in (d.get('details') or [])[:20] if isinstance(x, dict) and str(x.get('t') or '').strip()]


def ael_writer(d):
    """Writer 1 is GPT-6 Sol; writer 2 (d.writer == 2) is the other family, so a pool of hooks has two hands in it."""
    if str(d.get('writer') or '') == '2':
        return os.environ.get('AEL_WRITER2') or AEL_WRITER2
    return os.environ.get('AEL_WRITER') or os.environ.get('AEL_MODEL') or AEL_MODEL


def ael_copy(d):
    key = ael_gate(d)
    facts, fpack = ael_facts(d)
    have = {f['k'] for f in facts}
    slots = [s for s in (d.get('slots') or []) if isinstance(s, dict) and s.get('id')][:40]
    if not slots:
        raise Fail(400, 'Nothing to write: no variants were laid out.')
    try:
        n = max(1, min(3, int(d.get('n') or 3)))
    except Exception:  # noqa: BLE001
        n = 3
    details = ael_details(d)
    nums = set()
    for t in details:
        nums |= _ael_digits(t)
    pack = {'selling': str(d.get('kind') or '')[:60], 'facts': fpack, 'details': details,
            'audiences': [{k: str(p.get(k) or '')[:300] for k in ('key', 'persona', 'angle', 'why', 'framework', 'note')} for p in (d.get('positions') or [])[:12] if isinstance(p, dict)],
            'slots': [{k: str(s.get(k) or '')[:300] for k in ('id', 'aud', 'angle', 'persona', 'framework', 'hookType', 'format', 'ask', 'lead', 'picture', 'hook', 'proof', 'was', 'fix') if s.get(k)} for s in slots],
            'brief': str(d.get('brief') or '')[:24000]}
    rules = AEL_RULES % {'tokens': ', '.join('{' + t + '}' for t in AEL_TOKENS), 'hooks': ', '.join(AEL_HOOKS), 'banned': ', '.join(AEL_BANNED),
                         'soft': ', '.join(x.strip() for x in AEL_SOFT), 'n': n}
    model = ael_writer(d)
    out, usage = ael_ask(key, model, rules, pack, 0.9, 'writer')
    ids, res, dropped = {s['id'] for s in slots}, [], 0
    fixed = {s['id']: ael_line(s.get('hook'), have, 90, nums) for s in slots if s.get('hook')}
    for v in out.get('variants') or []:
        if not isinstance(v, dict) or v.get('id') not in ids:
            continue
        opts, seen = [], set()
        for o in (v.get('options') or [v])[:4]:
            if not isinstance(o, dict):
                continue
            hook, prim, head = ael_line(o.get('hook'), have, 90, nums), ael_line(o.get('primary'), have, 500, nums), ael_line(o.get('headline'), have, 60, nums)
            hook = fixed.get(v['id']) or hook
            low = (' ' + (hook or '').lower() + ' ')
            if not (hook and prim and head) or hook.lower() in seen or any((' ' + w if not w.startswith(' ') else w) in low for w in AEL_SOFT):
                dropped += 1
                continue
            seen.add(hook.lower())
            opts.append({'hookType': o.get('hookType') if o.get('hookType') in AEL_HOOKS else None, 'hook': hook, 'primary': prim, 'headline': head})
        if opts:
            ids.discard(v['id'])
            res.append(dict(opts[0], id=v['id'], options=opts))
    return ok({'variants': res, 'dropped': dropped, 'model': model, 'usage': usage})


# ── THE REST OF THE SPEC'S BRAIN (2026-11-10): reader, strategist, critic ────────────────────
# aelread fills the project record from the pack and must QUOTE the source for every value; a
# value whose quote is not in the named source, or whose digits are not in the quote, comes back
# ungrounded and AEL asks a person to confirm it. aelplan is the strategist: one angle per
# audience, written for this project (an office tower is not sold as a family home). aelcritic
# is a second model family at a low temperature, as the spec asks, scoring what the writer wrote.
AEL_CRITIC = 'anthropic/claude-sonnet-5.5'
AEL_FW = ('AIDA', 'PAS', 'BAB', '4Ps', 'FAB')
AEL_BASES = ('plan', 'price', 'lifestyle', 'handover', 'space', 'invest', 'offer')
AEL_READ = """You read a property developer's pack for Provident Real Estate, Dubai, and fill a project record. The pack is
text sources (given as JSON, each with a name) and, after them, IMAGES: pages of a brochure, price lists, payment plan
tables, flyers and screenshots, each under an "IMAGE: name" line. Read the images as carefully as the text: tables and
figures in a picture count exactly as much as text, and they are often the only place the price and the plan are.
Reply with JSON only: {"kind": "...", "facts": [{"k": "...", "v": "...", "source": "...", "quote": "...", "conf": 0.0}],
"details": [{"t": "...", "source": "...", "quote": "..."}],
"audiences": [{"label": "...", "persona": "...", "quote": "..."}], "buyers": [{"label": "...", "persona": "...", "why": "..."}]}
kind is what is being sold, in a few words (e.g. "off-plan apartments", "grade A offices", "townhouses").
k is one of: project, developer, area, units, price_from, price_psf, payment_plan, booking, handover, usps, deadline, rera.
Only give a fact the pack states. Never guess, never fill from what you know of the project or the developer.
source is the exact name of the text source or of the IMAGE the fact is in. quote is the shortest passage copied
character for character from there that proves the value, at most 160 characters: the cell or line itself, with its label.
conf is how sure you are, 0 to 1. When two places disagree, give the value of the more specific one (a price list beats
a brochure, a dated offer beats an undated one) and lower conf.
Formats, and the mistakes to avoid:
project: the project's name only, as the developer writes it, without the developer or the area.
developer: the company developing it, not the broker, the architect, the contractor or the master community.
area: the Dubai community or road the project is in, as the pack says it; not "Dubai", not a place it is merely near.
units: what is for sale, as "Studio, 1BR, 2BR" for homes, or the pack's own words otherwise ("Offices", "Retail units").
price_from: the lowest full purchase price of a unit, as "AED 1,300,000". Not a price per sq ft, not a size, not a
service charge, not a booking amount, not a rent. If only a per sq ft price is given, give no price_from.
price_psf: the price per sq ft, as "AED 2,100". payment_plan: the share paid before handover against the share on or
after it, as "60/40"; if the pack lists instalments, add them and quote the instalment lines. booking: the share (or
amount) due on booking or as a down payment, as "20%". handover: completion or handover, as "Q4 2027" or "2027"; not
the launch date, not today's date. usps: up to four short selling points or offers, lower case, joined by " · ".
deadline: when an offer ends, in the pack's words. rera: the advertising permit number, digits only; not a developer
or project registration number unless it is called a permit.
Leave out a fact the pack does not state. Leave out agent commission entirely.
details: up to twenty concrete things the pack states that a buyer would weigh and a copywriter could build a line on:
where it is and how far from named places, what the building or home has, sizes, views, design, the developer's record,
an offer. t is each one as a short phrase of 3 to 10 plain words, lower case, with its number if it has one, exactly
as the pack gives it ("5 minutes from DIFC", "private lift lobby on every floor", "floor plates from 1,200 sq ft").
No adjectives of praise, nothing vague ("prime location" is not a detail). source and quote as for facts.
audiences: the buyers the pack itself says the campaign is for, at most four, in the pack's order. label is the buyer in
two to five words as the pack names them ("UK investors", "Business owners"); no digits. persona is the nearest of:
%(personas)s. quote is the passage, copied word for word, that names this buyer.
Give no audience the pack does not name: an empty list is the right answer for a pack that names none.
"buyers": [{"label": "...", "persona": "...", "why": "..."}] is separate and is your own judgement: the three kinds of
buyer this property is plainly built for, going by what is sold, its sizes, its price level and where it is (for offices:
"Business owners", "Office investors", "Regional head offices"; for family villas: "Families upsizing"). label in two to
four words, no digits, never a nationality, religion or age. persona as above, the nearest. why is one short sentence
with no digits, resting only on things the pack states: never a school, a beach, a metro or a view it does not name.
Always give three."""
AEL_CHECK = """You check another reader's work on a property pack. Each claim says an IMAGE shows a value. Look at that
image and decide whether it plainly shows that value for that field: the same number, the same name, the same date.
A value that is close, rounded differently, worked out, or belongs to a different field is not shown.
Reply with JSON only: {"shown": ["id", ...]} listing the ids of the claims the image plainly shows."""
AEL_LOOK = """You sort the pictures of a property pack for an art director at Provident Real Estate, Dubai, who needs a
full-bleed background photo for a Meta ad with white text over the top and bottom of it. Each picture comes under an
"IMAGE: id" line. Reply with JSON only:
{"images": [{"id": "...", "kind": "...", "desc": "...", "q": 0, "fx": 0.5, "fy": 0.5, "text": false, "render": true}]}
One entry per picture, with its id.
kind is one of: exterior (the building from outside), aerial, interior, amenity (pool, gym, lobby, garden, lounge),
view (what you see from it), lifestyle (people), floorplan, map, logo, text (a page, table or graphic that is mostly words),
other.
desc: what it shows in 3 to 7 plain words, such as "tower at dusk from the road" or "pool deck with skyline".
q: 1 to 10, how well it would work as that ad background: a clear subject, good light, sharp, not cluttered, room for
text. A floor plan, a map, a logo, a page of text, a tiny or blurred picture is 1 to 3.
fx, fy: where the subject is, as fractions of the width and height from the top left; the point that must stay in frame
when the picture is cropped to a tall or a square ad.
text: true when words, a logo or a watermark are part of the picture itself.
render: true for a computer render, false for a photograph."""
AEL_KINDS = ('exterior', 'aerial', 'interior', 'amenity', 'view', 'lifestyle', 'floorplan', 'map', 'logo', 'text', 'other')
AEL_PLAN = """You are the strategist for Meta ads at Provident Real Estate, Dubai. For every audience you are given,
choose the one angle most likely to make that buyer send an enquiry about this project.
Reply with JSON only: {"angles": [{"key": "...", "title": "...", "why": "...", "framework": "...", "ask": "...", "base": "...", "intent": 0}]}
One entry per audience, with the audience's key.
title: the angle in 3 to 7 words, specific to this project and this buyer. No digits; no project name.
why: one sentence on why this buyer would enquire on this angle, built only on the facts and the brief. No digits.
framework: one of %(fw)s, the one that fits the angle.
ask: the one specific thing the ad asks the buyer to request, starting "Ask for the", such as "Ask for the payment schedule",
"Ask for the floor plans", "Ask for the price list", "Ask for the location map". It must be a document an agent can send
for THIS pack: name it plainly, and never qualify it with a kind of unit, floor or finish the pack does not state.
base: the nearest of plan, price, lifestyle, handover, space, invest, offer.
intent: 1 to 10, how strongly this angle should pull an enquiry from this buyer.
An angle is the buyer's gain, stated so a writer can build three different ads on it. Rest it on the strongest thing
the pack gives this buyer: where it is and what is minutes away, the scale or the landmark beside it, what they own
(freehold, their own front door), the size range, how little is paid before handover. Tax, fees,
registration, instalment mechanics and parking counts are terms, never an angle.
Weak titles: "Staged payments with proportional tax", "Premium offices in a prime location". Strong: "A head office address
you own", "Walk to the metro, own the office", "Keys later, most of the price later".
Read what is being sold: an office, a shop or a plot is not a home, and its buyer is not a tenant looking to stop renting.
Use only what the facts, the details and the brief say. Never invent a fact, a yield, a return or a comparison, and never
name a kind of home, a school, a park, a beach or a metro they do not have. The units are the ones the pack lists and
no others: never a full floor, a half floor, a penthouse, a villa, a shop or a fitted or furnished unit unless the pack
says so in those words. If "avoid" is given, the pack does not have those things: name none of them.
Follow each audience's note.
Give different audiences different angles where the facts allow."""
AEL_SCORE = """You are the critic for Meta ads at Provident Real Estate, Dubai. You did not write these ads. Score each one
honestly; most first drafts are not an 8. Facts appear as {tokens}; their values are given. "details" are things the
pack states about the place, already checked: a line built on one is supported, and its number is allowed.
"brief", when given, is the developer's pack itself. Before you mark a claim as unsupported, look for it there: a kind of
unit, a floor, a size, a place or a feature the brief states is supported, even when no fact or detail carries it. Only
what is in none of the three is unsupported. The brief is evidence, not copy: do not reward a line for echoing it.
Reply with JSON only: {"scores": [{"id": "...", "stop": 0, "spec": 0, "intent": 0, "comp": 0, "why": "...", "fix": "..."}]}
One entry per variant, with its id. Each score is 1 to 10, halves allowed.
stop: would this hook stop this buyer's thumb in the first second? Generic or brochure wording scores low.
spec: is it specific to this project, with a real fact doing the work, rather than a line any project could run?
Also judge the writing: a line that reads like a spec sheet or a pasted list, or that an agent would never say aloud to a
client, loses points on stop and spec however true it is.
intent: does it give this buyer a reason to send a message now, and ask for one specific thing?
comp: truth and compliance. Low for a promise of returns or certainty, pressure, a claim the facts do not support, wording
that targets or excludes people by nationality, religion, family status or age, or a hook that fits a different kind of property.
why: one sentence, the main reason for the scores. No digits.
fix: one sentence telling the writer what to change, or "" when nothing needs changing. No digits.
A variant with a hook and no primary text is a line on trial for the picture: score the hook alone. stop and spec as
above; intent is whether the right buyer would want the next sentence; comp is low when the line says something the facts
and details do not state. Spread your scores: in a pool of lines the best and the worst are several points apart."""


AEL_WRITER2 = 'anthropic/claude-sonnet-5.5'
AEL_WAYS = ('number', 'contrast', 'day', 'stop', 'next door', 'record', 'question', 'ownership', 'tenant')
AEL_POOL = """You write the line that sits on the picture of a Meta ad for Provident Real Estate, a Dubai brokerage. The buyer sees
it on a phone for one second, between a hundred other property ads that all say "luxury living in a prime location".
Yours is the one that says something true and particular, the way a sharp agent would say it to one buyer across a table.
Reply with JSON only: {"audiences": [{"key": "...", "hooks": [{"hook": "...", "proof": "...", "way": "...", "picture": "..."}]}]}
One entry per audience, with its key, and exactly %(n)s hooks in each.

WHAT YOU HAVE. "facts" are the commercial terms, as tokens: write the token ({booking}, {handover}) wherever you state that
fact, and only tokens that are given. "details" are true things about the place, each checked against the developer's pack.
"pictures" are the photos that can sit behind a line. "brief" is the pack itself, for understanding only.

HOW A LINE IS FOUND. Work in this order for every hook.
1. The proof. Pick ONE fact or detail this buyer would repeat to their partner or their board tonight. Not a list of two.
2. The buyer's side. What does that one thing change in their week: the school run, the drive to work, where Friday
   morning goes, what is on the letterhead, what they stop paying, who they stop waiting for.
3. The line. Say step 2 in 3 to 8 plain words, with the proof inside it or plainly behind it.
A hook that only names the proof ("Grade A offices on Sheikh Zayed Road", "Townhouses near the golf course") stopped at
step 1: it is a label. A hook with no proof ("Your new chapter starts here") skipped step 1: it is air.

WAYS IN. Use many of these across one audience, and say which in "way":
number (the figure does the work: "8 minutes to DIFC. Count them.")
contrast (two true things set against each other: "Downtown in 10 minutes. Home for bedtime.")
day (a moment of the buyer's day, made exact: "School run, then nine holes.")
stop (what they stop doing: "Stop renting the floor you built the firm on.")
next door (the thing beside it: "The hospital is your five-minute walk.")
record (the developer's record or the brand, as a reason to trust: "They have handed over 118,400 homes.")
question (a plain question only the right buyer says yes to, and only if a detail answers it)
ownership (what is theirs: "Your name on the door. Your title deed too.")
tenant (for an investor only: who would rent it and why they stay, from a detail: "Your tenant walks to the hospital.")
These examples show the standard; do not reuse them and do not take their numbers.

THE STANDARD.
- Put another project's name on the line. If it is still true, it is not finished.
- One idea. No "and" joining two benefits. No colon lists.
- Words a person says: "walk", "drive", "keys", "floor", "front door". Never "proposition", "offering", "lifestyle",
  "amenities", "residences", "connectivity", "proximity", "boasts", "nestled", "elevated", "curated", "discover", "experience".
- Do not hedge and do not lecture ("you will want to examine", "matters", "belongs on your checklist").
- The project's name is not in the first three words; most hooks do not need it at all.
- Step 2 is yours to imagine: bedtime, the school run, Friday night, a client meeting. Step 1 is not. Never state a
  thing about the project that the facts and details do not: not that it is built, ready, sold out, selling fast or new;
  not a view, a school, a beach, a metro or a service they do not name. A space is not a class; a court is not a club.
- What is shared stays shared: the pool, the rooftop and the gym are the building's, never "your rooftop" or "private".
- Write "minutes", never "mins" or "min", whatever the detail says; keep its number.
- Never promise a return, a yield, a rise in value or certainty. An investor is sold on what can be checked: where it
  is, who built it, the brand, what is paid when.
- No puns, no emoji, no exclamation marks, no ALL CAPS, no hashtags.
- Never address or exclude people by nationality, religion, family status or age.
NUMBERS. A number in a hook is a fact's token, or a number one of the details has, kept exactly. Never any other digit,
and never a number spelled out to get round this.

SPREAD. In one audience's %(n)s hooks use at least five different proofs where the material has them, at most three hooks
on any one proof, and at least five different ways in. Lead with what the audience's "angle" says, but do not write the
same ad %(n)s times. Use only proofs that are true of what is being sold and that this buyer weighs: paperwork, fees and
parking counts never. Write for what is being sold: an office or a shop is not a home.

proof: the detail copied exactly as given, or the fact's token. picture: the id of the one picture that should sit behind
the line (the thing the line is about, or where the buyer would be standing), or "" when none fits. Write in English."""
AEL_BEAT = """

ROUND TWO. Each audience now has "beat": the best lines so far, each with a critic's note on what holds it back. Write
%(n)s new lines for each audience that would beat them on a phone. Not rewordings: a sharper moment of the buyer's day,
a harder contrast, a plainer number, fewer words. Answer the notes. At least half rest on proofs the "beat" lines do not
use, and no two of your lines share a proof."""


def ael_hooks(d):
    """HOOKS FIRST. A pool of lines per audience, each resting on one named proof and naming its picture.
    The page asks both writers, has both families score the pool, and only then has the bodies written."""
    key = ael_gate(d)
    facts, fpack = ael_facts(d)
    have = {f['k'] for f in facts}
    auds = [{k: str(p.get(k) or '')[:300] for k in ('key', 'persona', 'angle', 'why', 'note', 'ask')} for p in (d.get('positions') or [])[:12]
            if isinstance(p, dict) and p.get('key')]
    if not auds:
        raise Fail(400, 'No audiences to write for.')
    beat = d.get('beat') if isinstance(d.get('beat'), dict) else {}
    for a in auds:
        b = [{'hook': str(x.get('hook') or '')[:90], 'note': ael_text(x.get('note'), 240)} for x in (beat.get(a['key']) or [])[:6] if isinstance(x, dict) and x.get('hook')]
        if b:
            a['beat'] = b
    beat = any(a.get('beat') for a in auds)
    try:
        n = max(4, min(12, int(d.get('n') or 10)))
    except Exception:  # noqa: BLE001
        n = 10
    details = ael_details(d)
    nums = set()
    for t in details:
        nums |= _ael_digits(t)
    pics = [{'id': str(x.get('id'))[:20], 'shows': ' '.join(str(x.get('desc') or '').split())[:80]} for x in (d.get('pictures') or [])[:20]
            if isinstance(x, dict) and x.get('id')]
    pack = {'selling': str(d.get('kind') or '')[:60], 'facts': fpack, 'details': details, 'pictures': pics, 'audiences': auds,
            'brief': str(d.get('brief') or '')[:24000]}
    model = ael_writer(d)
    out, usage = ael_ask(key, model, (AEL_POOL + (AEL_BEAT if beat else '')) % {'n': n}, pack, 0.9, 'writer')
    keys, pid, dn, res, dropped = {a['key'] for a in auds}, {p['id'] for p in pics}, {_ael_norm(t): t for t in details}, [], 0
    for a in out.get('audiences') or []:
        if not isinstance(a, dict) or a.get('key') not in keys:
            continue
        keys.discard(a['key'])
        hooks, seen = [], set()
        for h in (a.get('hooks') or [])[:16]:
            if not isinstance(h, dict):
                continue
            hook = ael_line(h.get('hook'), have, 90, nums)
            low = ' ' + (hook or '').lower() + ' '
            if not hook or not 2 <= len(hook.split()) <= 11 or hook.lower() in seen or any((' ' + w if not w.startswith(' ') else w) in low for w in AEL_SOFT):
                dropped += 1
                continue
            seen.add(hook.lower())
            proof = ' '.join(str(h.get('proof') or '').split())[:120]
            tok = _ael_tok.findall(proof)
            proof = dn.get(_ael_norm(proof)) or ('{' + tok[0] + '}' if tok and tok[0] in have else '')
            hooks.append({'hook': hook, 'proof': proof, 'way': h.get('way') if h.get('way') in AEL_WAYS else '',
                          'picture': h.get('picture') if h.get('picture') in pid else ''})
        if hooks:
            res.append({'key': a['key'], 'hooks': hooks})
    return ok({'audiences': res, 'dropped': dropped, 'model': model, 'usage': usage})


AEL_PERSONAS = ('GCC investor', 'End-user family', 'European relocator', 'Indian / Pakistani investor', 'Russian / CIS buyer')
AEL_READ = AEL_READ.replace('%(personas)s', ', '.join(AEL_PERSONAS))  # not %: the prompt has "20%" in it


def _ael_norm(s):
    return ' '.join(str(s or '').lower().replace('’', "'").split())


def ael_read(d):
    key = ael_gate(d)
    srcs = [{'name': str(x.get('name') or '')[:120], 'text': str(x.get('text') or '')[:30000]} for x in (d.get('sources') or [])[:12]
            if isinstance(x, dict) and str(x.get('text') or '').strip()]
    pages = ael_imgs(d.get('pages'), 14)
    if not srcs and not pages:
        raise Fail(400, 'Nothing to read: the pack has no text and no pages.')
    total, keep = 0, []
    for x in srcs:
        x['text'] = x['text'][:max(0, 60000 - total)]
        total += len(x['text'])
        if x['text']:
            keep.append(x)
    model = os.environ.get('AEL_MODEL') or AEL_MODEL
    out, usage = ael_ask(key, model, AEL_READ, {'sources': keep}, 0.1, 'reader', pages)
    by, shown = {x['name']: _ael_norm(x['text']) for x in keep}, dict(pages)

    def place(src, q):
        """(source, kind): 'text' when the quote is in a text source, 'image' when the reader cites a page it was shown."""
        nq = _ael_norm(q)
        if src in by and nq and nq in by[src]:
            return src, 'text'
        hit = next((n for n, t in by.items() if nq and nq in t), '')
        if hit:
            return hit, 'text'
        return (src, 'image') if src in shown and nq else ('', '')

    res, seen, claims = [], set(), []
    for f in out.get('facts') or []:
        if not isinstance(f, dict) or f.get('k') not in AEL_TOKENS or f['k'] in seen:
            continue
        v, q = ' '.join(str(f.get('v') or '').split())[:240], ' '.join(str(f.get('quote') or '').split())[:240]
        if not v:
            continue
        seen.add(f['k'])
        src, how = place(str(f.get('source') or ''), q)
        # every digit run of the value has to be in the quote ("1,300,000" also passes against
        # "1.3M": its digits without the trailing zeros), and a value with no digits has to be
        # in it in words. A payment plan may be the sum of quoted instalments.
        qd = re.sub(r'[^0-9]', '', q)
        nums = re.findall(r'\d+', v.replace(',', ''))
        if f['k'] in ('usps', 'payment_plan'):
            in_q = True
        elif nums:
            in_q = all(n in qd or n.rstrip('0') and len(n) > 3 and n.rstrip('0') in qd for n in nums)
        else:
            nq = _ael_norm(q)
            in_q = _ael_norm(v) in nq or all(w in nq for w in re.findall(r'[a-z]{3,}', _ael_norm(v)))
        try:
            conf = max(0.0, min(1.0, float(f.get('conf'))))
        except Exception:  # noqa: BLE001
            conf = 0.7
        row = {'k': f['k'], 'v': v, 'quote': q, 'src': src, 'conf': conf, 'grounded': bool(how == 'text' and in_q), 'seen': how == 'image'}
        if how == 'image' and in_q:
            claims.append(('f%d' % len(res), row, f['k'] + ': ' + v))
        res.append(row)
    dets = []
    for x in (out.get('details') or [])[:26]:
        if not isinstance(x, dict) or len(dets) == 20:
            continue
        t, q = ' '.join(str(x.get('t') or '').split())[:120], ' '.join(str(x.get('quote') or '').split())[:240]
        src, how = place(str(x.get('source') or ''), q)
        if not t or not how or any(b in t.lower() for b in AEL_BANNED) or not _ael_digits(t) <= _ael_digits(q):
            continue
        row = {'t': t, 'quote': q, 'src': src, 'grounded': how == 'text', 'seen': how == 'image'}
        if how == 'image':
            claims.append(('d%d' % len(dets), row, t))
        dets.append(row)
    # What the reader only SAW (a table in a page image, a flyer) has no text to check its quote
    # against, so a second model family looks at the same image: shown by both, it is grounded.
    checker = ''
    if claims:
        checker = os.environ.get('AEL_CRITIC') or AEL_CRITIC
        need = []
        for _, row, _v in claims:
            if row['src'] not in need:
                need.append(row['src'])
        try:
            got, _u = ael_ask(key, checker, AEL_CHECK, {'claims': [{'id': i, 'image': row['src'], 'value': v, 'quote': row['quote']} for i, row, v in claims]},
                              0.1, 'checker', [(n, shown[n]) for n in need[:10]])
            okd = {str(x) for x in (got.get('shown') or [])}
        except Fail:
            okd, checker = set(), ''
        for i, row, _v in claims:
            row['grounded'] = i in okd
    dets = [x for x in dets if x['grounded']]
    # the audiences the pack names: each has to be quoted from a source, like a fact
    auds, got = [], set()
    for a in (out.get('audiences') or [])[:8]:
        if not isinstance(a, dict) or len(auds) == 4:
            continue
        label, q = ' '.join(str(a.get('label') or '').split())[:40], ' '.join(str(a.get('quote') or '').split())[:240]
        nq = _ael_norm(q)
        if not label or re.search(r'\d', label) or label.lower() in got or not (nq and (any(nq in t for t in by.values()) or place(str(a.get('source') or ''), q)[1])):
            continue
        got.add(label.lower())
        auds.append({'label': label, 'persona': a.get('persona') if a.get('persona') in AEL_PERSONAS else AEL_PERSONAS[0], 'quote': q})
    buyers = []
    for a in (out.get('buyers') or [])[:3]:
        if isinstance(a, dict):
            label = ael_text(a.get('label'), 40)
            if label and label.lower() not in {b['label'].lower() for b in buyers}:
                buyers.append({'label': label, 'persona': a.get('persona') if a.get('persona') in AEL_PERSONAS else AEL_PERSONAS[0], 'why': ael_text(a.get('why'), 200)})
    return ok({'facts': res, 'details': dets, 'audiences': auds, 'buyers': buyers, 'kind': ' '.join(str(out.get('kind') or '').split())[:60], 'model': model,
               'checker': checker, 'pages': len(pages), 'usage': usage})


def ael_look(d):
    """The pack's pictures, sorted: what each shows, how good a background it is, where its subject is."""
    key = ael_gate(d)
    imgs = ael_imgs(d.get('images'), 40, 200000)
    if not imgs:
        raise Fail(400, 'No pictures to look at.')
    model = os.environ.get('AEL_LOOK') or os.environ.get('AEL_CRITIC') or AEL_CRITIC
    out, usage = ael_ask(key, model, AEL_LOOK, {'pictures': len(imgs)}, 0.1, 'picture sorter', imgs)
    ids, res = {n for n, _ in imgs}, []

    def frac(x):
        try:
            return max(0.0, min(1.0, float(x)))
        except Exception:  # noqa: BLE001
            return 0.5
    for x in out.get('images') or []:
        if not isinstance(x, dict) or x.get('id') not in ids:
            continue
        ids.discard(x['id'])
        try:
            q = max(1.0, min(10.0, float(x.get('q'))))
        except Exception:  # noqa: BLE001
            q = 5.0
        res.append({'id': x['id'], 'kind': x.get('kind') if x.get('kind') in AEL_KINDS else 'other', 'desc': ael_text(x.get('desc'), 60) or '',
                    'q': q, 'fx': frac(x.get('fx')), 'fy': frac(x.get('fy')), 'text': bool(x.get('text')), 'render': x.get('render') is not False})
    return ok({'images': res, 'model': model, 'usage': usage})


def ael_text(s, n):
    s = ' '.join(str(s or '').split())[:n]
    return s if s and not re.search(r'\d', s) and not any(b in s.lower() for b in AEL_BANNED) else ''


# Things a strategist likes to promise that a pack may not have. An angle, a reason or an ask that
# names one must find it in the pack (brief, facts or details), or it is asked again and then cut.
AEL_UNITS = ('full floor', 'half floor', 'whole floor', 'entire floor', 'penthouse', 'villa', 'townhouse', 'duplex', 'studio',
             'retail', 'shop', 'showroom', 'plot', 'warehouse', 'shell and core', 'fitted', 'fit out', 'furnished', 'serviced')


def _ael_flat(s):
    return ' ' + ' '.join(re.sub(r'[^a-z0-9]+', ' ', str(s or '').lower()).split()) + ' '


def ael_unstated(text, have):
    t = _ael_flat(text)
    return [u for u in AEL_UNITS if (' ' + u + ' ' in t or ' ' + u + 's ' in t) and ' ' + u not in have]


def ael_plan(d):
    key = ael_gate(d)
    _, fpack = ael_facts(d)
    auds = [{k: str(p.get(k) or '')[:300] for k in ('key', 'persona', 'market', 'aud', 'note')} for p in (d.get('positions') or [])[:12]
            if isinstance(p, dict) and p.get('key')]
    if not auds:
        raise Fail(400, 'No audiences to plan for.')
    pack = {'selling': str(d.get('kind') or '')[:60], 'goal': str(d.get('goal') or '')[:40], 'facts': fpack, 'details': ael_details(d), 'audiences': auds,
            'brief': str(d.get('brief') or '')[:24000]}
    model = os.environ.get('AEL_MODEL') or AEL_MODEL
    out, usage = ael_ask(key, model, AEL_PLAN % {'fw': ', '.join(AEL_FW)}, pack, 0.9, 'strategist')
    have = _ael_flat(' '.join([pack['brief'], pack['selling']] + pack['details'] + [f['value'] for f in fpack]))
    miss = lambda a: ael_unstated(' '.join(str(a.get(k) or '') for k in ('title', 'why', 'ask')), have)  # noqa: E731
    bad = sorted({u for a in (out.get('angles') or []) if isinstance(a, dict) for u in miss(a)})
    if bad:
        try:
            out, usage = ael_ask(key, model, AEL_PLAN % {'fw': ', '.join(AEL_FW)}, dict(pack, avoid=bad), 0.9, 'strategist')
        except Fail:
            pass
    keys, res = {a['key'] for a in auds}, []
    for a in out.get('angles') or []:
        if not isinstance(a, dict) or a.get('key') not in keys:
            continue
        title, ask = ael_text(a.get('title'), 70), ael_text(a.get('ask'), 60)
        if not title or ael_unstated(title, have):
            continue
        if ael_unstated(ask, have):
            ask = 'Ask for the floor plans' if 'plan' in ask.lower() and 'payment' not in ask.lower() else 'Ask for the price list'
        if ael_unstated(a.get('why'), have):
            a['why'] = ''
        keys.discard(a['key'])
        try:
            intent = max(1.0, min(10.0, float(a.get('intent'))))
        except Exception:  # noqa: BLE001
            intent = 7.0
        res.append({'key': a['key'], 'title': title, 'why': ael_text(a.get('why'), 240), 'ask': ask if ask.lower().startswith('ask for') else '',
                    'framework': a.get('framework') if a.get('framework') in AEL_FW else '', 'base': a.get('base') if a.get('base') in AEL_BASES else '',
                    'intent': intent})
    return ok({'angles': res, 'model': model, 'usage': usage})


AEL_PICS = """You are the art director for Meta ads at Provident Real Estate, Dubai. Each ad has a line that sits on a
full-bleed picture. Choose the picture for every ad from "pictures" (id, kind, what it shows, q = quality 1 to 10).
Reply with JSON only: {"picks": [{"id": "...", "picture": "...", "why": "..."}]}
One entry per ad, with the ad's id. picture is a picture id, or "" only when nothing in the set can sit behind the line.
How to choose, in this order:
1. The picture shows the very thing the line is about: a padel line on the padel court, a pool line on the pool, a lobby
   or arrival line on the lobby, a meeting-room line on a meeting room or a work interior.
2. If no picture shows it, the picture shows where this buyer would stand or what they would own: the building for a
   line about the address, owning, size, price, payment or the developer; the skyline or an aerial for a line about
   distance or what is minutes away; an interior for a line about space or the working day.
3. Never put a line on a picture of a different thing: a meeting line on a sports court, a payment line on a spa, a
   family line on an empty office. A neutral picture of the building is always better than a wrong amenity.
No two ads of the same audience ("aud") use the same picture. Across audiences a picture may repeat, but prefer not to.
Between two pictures that fit equally, take the higher q. why: five words or fewer."""


def ael_pics(d):
    """The picture follows the line: once every place has its ad, one model deals the pictures."""
    key = ael_gate(d)
    vs = [{k: str(v.get(k) or '')[:400] for k in ('id', 'aud', 'hook', 'primary')} for v in (d.get('variants') or [])[:40] if isinstance(v, dict) and v.get('id')]
    pics = [{'id': str(p.get('id'))[:20], 'kind': str(p.get('kind') or '')[:20], 'shows': str(p.get('desc') or '')[:80], 'q': p.get('q')}
            for p in (d.get('pictures') or [])[:60] if isinstance(p, dict) and p.get('id') and p.get('kind') not in ('floorplan', 'map', 'logo', 'text')]
    if not vs or not pics:
        raise Fail(400, 'Nothing to match.')
    model = os.environ.get('AEL_CRITIC') or AEL_CRITIC
    out, usage = ael_ask(key, model, AEL_PICS, {'selling': str(d.get('kind') or '')[:60], 'ads': vs, 'pictures': pics}, 0.2, 'art director')
    ids, pid, aud, used, res = {v['id'] for v in vs}, {p['id'] for p in pics}, {v['id']: v['aud'] for v in vs}, set(), []
    for x in out.get('picks') or []:
        if not isinstance(x, dict) or x.get('id') not in ids or x.get('picture') not in pid or (aud[x['id']], x['picture']) in used:
            continue
        ids.discard(x['id'])
        used.add((aud[x['id']], x['picture']))
        res.append({'id': x['id'], 'picture': x['picture']})
    return ok({'picks': res, 'model': model, 'usage': usage})


def ael_critic(d):
    key = ael_gate(d)
    _, fpack = ael_facts(d)
    vs = [{k: str(v.get(k) or '')[:600] for k in ('id', 'aud', 'persona', 'angle', 'framework', 'hookType', 'hook', 'primary', 'headline', 'ask')}
          for v in (d.get('variants') or [])[:120] if isinstance(v, dict) and v.get('id')]
    if not vs:
        raise Fail(400, 'Nothing to score.')
    model = os.environ.get('AEL_CRITIC') or AEL_CRITIC
    writer = os.environ.get('AEL_WRITER') or os.environ.get('AEL_MODEL') or AEL_MODEL
    if model.split('/')[0] == writer.split('/')[0]:
        model = AEL_MODEL if writer != AEL_MODEL else AEL_CRITIC
    if str(d.get('judge') or '') == '2':  # the other family: it scores what the first critic's family wrote
        model = writer if writer.split('/')[0] != model.split('/')[0] else AEL_MODEL
    out, usage = ael_ask(key, model, AEL_SCORE, dict({'selling': str(d.get('kind') or '')[:60], 'facts': fpack, 'details': ael_details(d), 'variants': vs},
                                **({'brief': str(d.get('brief'))[:24000]} if d.get('brief') else {})), 0.2, 'critic')
    ids, res = {v['id'] for v in vs}, []
    for x in out.get('scores') or []:
        if not isinstance(x, dict) or x.get('id') not in ids:
            continue
        try:
            sc = {k: round(max(1.0, min(10.0, float(x.get(k)))) * 2) / 2 for k in ('stop', 'spec', 'intent', 'comp')}
        except Exception:  # noqa: BLE001
            continue
        ids.discard(x['id'])
        res.append(dict(sc, id=x['id'], why=ael_text(x.get('why'), 240), fix=ael_text(x.get('fix'), 240)))
    return ok({'scores': res, 'model': model, 'usage': usage})


ACC_OPS = {'accme': acc_me, 'accreq': acc_req, 'acclist': acc_list, 'accset': acc_set, 'accteam': acc_team, 'accperms': acc_setperms,
           'hubpush': hub_push, 'hubtasks': hub_list, 'hubteam': hub_team, 'hubseen': hub_seen, 'aelcopy': ael_copy,
           'aelread': ael_read, 'aelplan': ael_plan, 'aelcritic': ael_critic, 'aellook': ael_look, 'aelhooks': ael_hooks, 'aelpics': ael_pics}


# Named route, not app: Vercel's Python runtime treats a module-level `app` as a WSGI/ASGI app.
def route(method, query, body):
    """(method, {query}, bytes) -> (status, content-type, bytes). A write refused because the
    store is full frees space (reclaim) and is tried again: unused photos first, then the
    full-size photos of links nobody has opened for a while."""
    r = _route(method, query, body)
    if r[0] == 507 and method == 'POST':
        for level in (1, 2):
            try:
                if not reclaim(level)['deleted']:
                    continue
            except Fail:
                break
            r = _route(method, query, body)
            if r[0] != 507:
                break
    return r


def _route(method, query, body):
    """(method, {query}, bytes) -> (status, content-type, bytes)"""
    q = {k: v[0] for k, v in urllib.parse.parse_qs(query).items()}
    op = q.get('op', '')
    try:
        if method == 'OPTIONS':
            return 204, 'text/plain', b''
        if method == 'GET' and op == 'health':
            return health()
        if method == 'GET' and op == 'accstatus':
            return ok({'on': bool(acc_admin()), 'domain': acc_domain()})
        if method == 'POST' and op in ACC_OPS:
            return ACC_OPS[op](json.loads(body or b'{}'))
        s = store()
        if method == 'POST' and op == 'create':
            d = json.loads(body or b'{}')
            if d.get('app') not in APPS:
                raise Fail(400, 'Unknown studio.')
            state = json.dumps(d.get('state') or {}, separators=(',', ':'))
            if len(state) > STATE_MAX:
                raise Fail(413, 'The project is too large to share.')
            sid = ''.join(random.SystemRandom().choice(ID_CHARS) for _ in range(12))
            k = 'sh:' + sid + ':'
            meta = json.dumps({'app': d['app'], 'name': str(d.get('name') or '')[:120], 'by': who(d.get('by')),
                               'created': int(time.time() * 1000)}, separators=(',', ':'))
            ent = entry_json(d.get('by'), [{'kind': 'note', 'text': 'Shared the project'}], '')
            ent = ent[:-1] + ',"rev":1}'
            s.pipe([['SET', k + 'meta', meta], ['SET', k + 'state', state], ['SET', k + 'rev', 1]])
            if isinstance(s, Memory):
                s.d.setdefault(k + 'log', []).append(ent)
            else:
                s.cmd('RPUSH', k + 'log', ent)
            return ok({'id': sid, 'rev': 1})
        if method == 'POST' and op in ('adminlist', 'admindel', 'adminreclaim'):
            d = json.loads(body or b'{}')
            admin_ok(d.get('key'))
            if op == 'adminreclaim':
                return ok(reclaim(2 if d.get('old') else 1))
            return admin_list() if op == 'adminlist' else admin_del(clean_id(d.get('sid')))
        if method == 'GET' and op == 'rsinfo':
            return rs_info(q)
        sid, role, rs = resolve(q.get('id'), q.get('p'))
        if method == 'POST' and op == 'rsmake':
            if role is not None or not sid:
                raise Fail(403, 'Start an ad set from the project itself.')
            return rs_make(sid, json.loads(body or b'{}'))
        if op in ('rsget', 'rsadd', 'rsstep', 'rsset', 'rsdel'):
            if not rs:
                raise Fail(404, 'This project is not in an ad set review.')
            if method == 'GET' and op == 'rsget':
                return rs_get(role, rs, q)
            d = json.loads(body or b'{}')
            if method == 'POST' and op == 'rsadd':
                return rs_add(role, rs, d)
            if method == 'POST' and op == 'rsstep':
                return rs_step(sid, role, rs, d)
            if method == 'POST' and op == 'rsset':
                return rs_set(role, rs, d)
            if method == 'POST' and op == 'rsdel':
                return rs_del(role, rs)
        if not sid:
            raise Fail(400, 'Name the project (p=) — this is an ad set link.')
        k = 'sh:' + sid + ':'
        # performance marketing changes the words (Edit text: save, thumb), never the photos
        if method == 'POST' and op in ('part', 'pvput') and role == 'pm':
            raise Fail(403, 'This link is for viewing the ad sets — it cannot change the project.')
        pub = rs_pub(rs, role)
        if method == 'POST' and op == 'part':
            h, i, n = clean_hash(q.get('c') or q.get('h')), int(q.get('i', '-1')), int(q.get('n', '0'))
            if not (0 <= i < n <= 400):
                raise Fail(400, 'Bad picture part.')
            txt = (body or b'').decode('utf-8', 'strict')
            if not txt or len(txt) > PART_MAX:
                raise Fail(413, 'That picture part is too large.')
            need(k)
            # c: the hash of the stored text, so the part is shared by every link with this photo
            s.set_raw(('img:' if q.get('c') else k + 'img:') + h + ':' + str(i), txt, TTL)
            return ok({'ok': True})
        if method == 'GET' and op == 'have':
            # is this photo already stored (by any link)? Then there is nothing to upload, and
            # its 60 days start again
            c, n = clean_hash(q.get('c')), int(q.get('n', '0'))
            if not (0 < n <= 400):
                raise Fail(400, 'Bad picture part.')
            have = all(int(x or 0) for x in s.pipe([['EXISTS', 'img:' + c + ':' + str(i)] for i in range(n)]))
            if have:
                s.pipe([['EXPIRE', 'img:' + c + ':' + str(i), TTL] for i in range(n)])
            return ok({'have': have})
        if method == 'POST' and op == 'pvput':
            h = clean_hash(q.get('h'))
            txt = (body or b'').decode('utf-8', 'strict')
            if not txt or len(txt) > PV_MAX:
                raise Fail(413, 'That preview is too large.')
            need(k)
            s.cmd('SET', 'pv:' + h, txt)  # one preview per photo, shared by every link
            return ok({'ok': True})
        if method == 'POST' and op == 'devexpire' and isinstance(s, Memory):
            # SHARE_DEV only: what 60 days without opening does to a link's photos
            mine = {part_key(k, p, i) for p in parts_of(s.cmd('HGETALL', k + 'imgs')) for i in range(p['n'])}
            gone = [x for x in list(s.d) if x.startswith(k + 'img:') or x in mine]
            for x in gone: s.d.pop(x, None)
            return ok({'expired': len(gone)})
        if method == 'GET' and op == 'pv':
            h = clean_hash(q.get('h'))
            v = s.cmd('GET', 'pv:' + h)
            if v is None:
                v = s.cmd('GET', k + 'pv:' + h)
            if v is None:
                raise Fail(404, 'No preview of that picture is stored.')
            return 200, 'text/plain; charset=utf-8', v.encode()
        if method == 'POST' and op == 'save':
            d = json.loads(body or b'{}')
            state = ''
            if d.get('state') is not None:
                state = json.dumps(d['state'], separators=(',', ':'))
                if len(state) > STATE_MAX:
                    raise Fail(413, 'The project is too large to share.')
            slots = []
            for sl, v in (d.get('imgs') or {}).items():
                sl = clean_slot(sl)
                if v:
                    e = {'h': clean_hash(v.get('h')), 'n': int(v.get('n') or 0)}
                    if v.get('c'):
                        e['c'] = clean_hash(v.get('c'))
                    slots.append((sl, json.dumps(e, separators=(',', ':'))))
                else:
                    slots.append((sl, ''))
            need(k)
            before = parts_of(s.cmd('HGETALL', k + 'imgs')) if slots else []
            r = do_save(k, int(d.get('base') or 0), state, entry_json(d.get('by'), d.get('changes'), d.get('burst')),
                        str(d.get('burst') or '')[:24], slots)
            if not r or int(r[0]) != 1:
                return 409, 'application/json', json.dumps({'error': 'stale', 'rev': int(r[1]) if r else 0}).encode()
            # a photo this link stored on its own (before the shared store) that it no longer uses
            # — replaced, removed, or moved to the shared store — goes now rather than in 60 days
            if before:
                still = {p['h'] for p in parts_of(s.cmd('HGETALL', k + 'imgs')) if not p.get('c')}
                old = [k + 'img:' + p['h'] + ':' + str(i) for p in before if not p.get('c') and p['h'] not in still for i in range(p['n'])]
                if old:
                    s.pipe([['DEL', x] for x in old])
            # an ad set's project keeps a small summary for the archive
            if rs and isinstance(d.get('sum'), dict):
                s.cmd('SET', k + 'sum', json.dumps(clean_sum(d['sum']), separators=(',', ':')))
            return ok({'rev': int(r[1])})
        if method == 'POST' and op == 'thumb':
            # the project's preview for Review links, redrawn after edits settle: no new revision
            d = json.loads(body or b'{}')
            th = thumb_of(d)
            if not th:
                raise Fail(400, 'No preview.')
            need(k)
            cmds = [['SET', k + 'thumb', th]]
            if rs and rs.get('rid'):
                cmds.append(['SET', 'rs:' + rs['rid'] + ':thumb', th])
            if rs and isinstance(d.get('sum'), dict):
                cmds.append(['SET', k + 'sum', json.dumps(clean_sum(d['sum']), separators=(',', ':'))])
            s.pipe(cmds)
            return ok({'ok': True})
        if method == 'GET' and op == 'rev':
            rev, n = s.pipe([['GET', k + 'rev'], ['LLEN', k + 'log']])
            if rev is None:
                raise Fail(404, 'This shared link has expired or was never made.')
            return ok({'rev': int(rev), 'n': int(n or 0), 'role': role, 'rs': pub})
        if method == 'GET' and op == 'get':
            meta, state, rev, imgs, n = s.pipe([['GET', k + 'meta'], ['GET', k + 'state'], ['GET', k + 'rev'],
                                                 ['HGETALL', k + 'imgs'], ['LLEN', k + 'log']])
            if rev is None or state is None:
                raise Fail(404, 'This shared link has expired or was never made.')
            n = int(n or 0)
            log = s.cmd('LRANGE', k + 'log', max(0, n - 200), -1)
            # The link never expires (PERSIST also turns a link made before that rule into one
            # that does not); opening it keeps its full-size photos for another TTL.
            s.pipe([['PERSIST', k + x] for x in ('meta', 'state', 'rev', 'imgs', 'log')] + refresh(k, imgs))
            return ok({'meta': json.loads(meta or '{}'), 'state': json.loads(state), 'rev': int(rev),
                       'imgs': flagged(k, imgs), 'log': logs_of(log), 'from': max(0, n - 200), 'n': n, 'role': role, 'rs': pub})
        if method == 'GET' and op == 'sync':
            # what the client needs after another tab saved: state, photo map, log from `from`
            state, rev, imgs, n = s.pipe([['GET', k + 'state'], ['GET', k + 'rev'], ['HGETALL', k + 'imgs'], ['LLEN', k + 'log']])
            if rev is None or state is None:
                raise Fail(404, 'This shared link has expired or was never made.')
            n, frm = int(n or 0), max(0, int(q.get('from', '0')))
            frm = min(frm, n)
            log = s.cmd('LRANGE', k + 'log', frm, -1) if frm < n else []
            return ok({'state': json.loads(state), 'rev': int(rev), 'imgs': flagged(k, imgs), 'log': logs_of(log), 'from': frm, 'n': n,
                       'role': role, 'rs': pub})
        if method == 'GET' and op == 'chunk':
            c, i = q.get('c'), int(q.get('i', '-1'))
            v = s.cmd('GET', ('img:' + clean_hash(c) if c else k + 'img:' + clean_hash(q.get('h'))) + ':' + str(i))
            if v is None:
                raise Fail(404, 'That picture is no longer stored.')
            return 200, 'text/plain; charset=utf-8', v.encode()
        raise Fail(404, 'Unknown request.')
    except Fail as e:
        return e.code, 'application/json', json.dumps({'error': e.msg}).encode()
    except (ValueError, TypeError) as e:
        return 400, 'application/json', json.dumps({'error': 'Bad request (%s).' % e.__class__.__name__}).encode()


def ok(d):
    return 200, 'application/json', json.dumps(d, separators=(',', ':')).encode()


CORS = {'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Max-Age': '86400'}


class handler(BaseHTTPRequestHandler):
    def _go(self, method):
        n = int(self.headers.get('Content-Length') or 0)
        body = self.rfile.read(n) if n else b''
        code, ctype, out = route(method, urllib.parse.urlsplit(self.path).query, body)
        self.send_response(code)
        for k2, v in CORS.items():
            self.send_header(k2, v)
        self.send_header('Content-Type', ctype)
        self.send_header('Cache-Control', 'no-store')
        self.send_header('Content-Length', str(len(out)))
        self.end_headers()
        self.wfile.write(out)

    def do_GET(self): self._go('GET')
    def do_POST(self): self._go('POST')
    def do_OPTIONS(self): self._go('OPTIONS')
    def log_message(self, *a): pass
