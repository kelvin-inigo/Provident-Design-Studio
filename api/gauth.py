"""Google sign-in that renews itself: the authorisation-code flow, with the refresh token held
by the browser in an HttpOnly cookie that only this function can read.

Why a server: the browser-only token model gives an access token for about an hour and no way
to renew it without a click (Google's popup). A REFRESH token can renew it silently, but it
needs the OAuth client SECRET, which cannot live in a page. So:

  GET  /api/gauth?op=status    -> {on, client}      on = this deployment has the secret
  POST /api/gauth?op=exchange  {code}               the code from Google's popup (redirect
                                                    'postmessage') -> an access token; the
                                                    refresh token goes into the cookie
  POST /api/gauth?op=refresh                        the cookie -> a new access token, no popup
  POST /api/gauth?op=signout                        revoke and clear the cookie
  POST /api/gauth?op=begin     {origin, back, hint}  the REDIRECT flow (iPhone home-screen app,
                                                    where Google's popup cannot report back):
                                                    -> {url} to send the whole page to Google
  GET  /api/gauth?code=…&state=…                    Google's redirect back (redirect_uri is
                                                    <origin>/api/gauth): checks the state,
                                                    exchanges, sets the cookie and sends the
                                                    page back to `back` with ?gauth=ok|cancel|fail
  POST /api/gauth?op=pair                          a signed-in browser (the cookie) -> {code, sec}:
                                                    a one-time code that signs in a phone
  POST /api/gauth?op=claim     {code}               the phone's half: the code -> the cookie and an
                                                    access token. Google's own pages are not used:
                                                    on an iPhone another app can take over Google's
                                                    sign-in half way and reopen its consent page
                                                    without its session ("400 ... malformed")

The cookie (`pgr`) is HttpOnly, Secure, SameSite=Strict and scoped to /api/gauth, and its
value is SEALED (encrypt-then-MAC, keyed from the client secret), so neither page scripts nor
anyone reading the cookie jar can use the refresh token outside this function. POSTs must carry
`X-Provident: 1`, which a cross-site form cannot send; there are no CORS headers, so only the
site itself can read an answer.

The redirect flow's state lives in cookie `pgs` (sealed: state, redirect_uri, back; ten minutes;
SameSite=Lax, because Google's redirect is a cross-site top-level navigation and a Strict cookie
would not come with it). `<origin>/api/gauth` must be listed under Authorized redirect URIs on the
OAuth client, or Google refuses with redirect_uri_mismatch.

A code is 8 characters from 31 (about 40 bits), lives five minutes, works once, and only the
newest one of a sign-in works. It is kept in this process's memory, by its hash, with the cookie's
SEALED value, never a bare token; a restart forgets it. Wrong codes are counted for the whole site:
after CLAIM_MAX in five minutes every claim waits. This needs one long-lived process (the office
server), not serverless functions.

Environment (the server's, never the repo): GOOGLE_CLIENT_SECRET (required to switch it on),
GOOGLE_CLIENT_ID (defaults to the studios' public client id). GAUTH_TOKEN_URL, GAUTH_REVOKE_URL
and GAUTH_AUTH_URL exist only so tools/share-dev can stand in for Google. Admin steps:
docs/google-drive-setup.md.
"""
import base64
import hashlib
import hmac
import json
import os
import re
import secrets
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
from http.server import BaseHTTPRequestHandler

CLIENT_DEFAULT = '210522580023-ajcrfmscqohgbdq36t6ph4mrhnk9u5s3.apps.googleusercontent.com'
COOKIE = 'pgr'
MAX_AGE = 180 * 24 * 3600   # Google keeps an unused refresh token for six months
STATE = 'pgs'               # the redirect flow's state, for ten minutes
STATE_AGE = 600
SCOPE = 'https://www.googleapis.com/auth/drive'


def client_id():
    return os.environ.get('GOOGLE_CLIENT_ID') or CLIENT_DEFAULT


def secret():
    return os.environ.get('GOOGLE_CLIENT_SECRET') or ''


def token_url():
    return os.environ.get('GAUTH_TOKEN_URL') or 'https://oauth2.googleapis.com/token'


def revoke_url():
    return os.environ.get('GAUTH_REVOKE_URL') or 'https://oauth2.googleapis.com/revoke'


def auth_url():
    return os.environ.get('GAUTH_AUTH_URL') or 'https://accounts.google.com/o/oauth2/v2/auth'


# ---- sealing: SHA-256 counter-mode keystream, then HMAC-SHA256 over nonce + ciphertext ----
def _keys():
    root = hashlib.sha256(b'provident-gauth|' + secret().encode()).digest()
    return hmac.new(root, b'enc', hashlib.sha256).digest(), hmac.new(root, b'mac', hashlib.sha256).digest()


def _stream(k, nonce, n):
    out, i = b'', 0
    while len(out) < n:
        out += hashlib.sha256(k + nonce + i.to_bytes(4, 'big')).digest()
        i += 1
    return out[:n]


def seal(text):
    ke, km = _keys()
    nonce = secrets.token_bytes(16)
    pt = text.encode()
    ct = bytes(a ^ b for a, b in zip(pt, _stream(ke, nonce, len(pt))))
    tag = hmac.new(km, nonce + ct, hashlib.sha256).digest()[:16]
    return base64.urlsafe_b64encode(nonce + ct + tag).decode().rstrip('=')


def unseal(v):
    try:
        raw = base64.urlsafe_b64decode(v + '=' * (-len(v) % 4))
    except Exception:
        return None
    if len(raw) < 33:
        return None
    ke, km = _keys()
    nonce, ct, tag = raw[:16], raw[16:-16], raw[-16:]
    if not hmac.compare_digest(tag, hmac.new(km, nonce + ct, hashlib.sha256).digest()[:16]):
        return None
    return bytes(a ^ b for a, b in zip(ct, _stream(ke, nonce, len(ct)))).decode('utf-8', 'replace')


# ---- Google ----
def google(url, form):
    req = urllib.request.Request(url, data=urllib.parse.urlencode(form).encode(),
                                 headers={'Content-Type': 'application/x-www-form-urlencoded'})
    try:
        with urllib.request.urlopen(req, timeout=15) as r:
            return r.status, json.loads(r.read() or b'{}')
    except urllib.error.HTTPError as e:
        try:
            return e.code, json.loads(e.read() or b'{}')
        except Exception:
            return e.code, {}
    except Exception as e:
        return 502, {'error': 'unreachable', 'error_description': str(e)}


def cookie_of(headers, name=COOKIE):
    for part in (headers.get('Cookie') or '').split(';'):
        k, _, v = part.strip().partition('=')
        if k == name:
            return v
    return ''


def set_cookie(value, age):
    return ('Set-Cookie', '%s=%s; Path=/api/gauth; Max-Age=%d; HttpOnly; Secure; SameSite=Strict' % (COOKIE, value, age))


def set_state(value, age):
    return ('Set-Cookie', '%s=%s; Path=/api/gauth; Max-Age=%d; HttpOnly; Secure; SameSite=Lax' % (STATE, value, age))


# ---- a phone signs in with a code from a signed-in browser ----
ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'   # no I, L, O, 0 or 1
PAIR_AGE = 300
CLAIM_MAX = 40
PAIRS, MISSES, PAIR_LOCK = {}, [], threading.Lock()


def pair_new(sealed, rt):
    code = ''.join(secrets.choice(ABC) for _ in range(8))
    who, now = hashlib.sha256(rt.encode()).digest(), time.time()
    with PAIR_LOCK:
        for k in [k for k, p in PAIRS.items() if p['t'] < now - PAIR_AGE or p['who'] == who]:
            del PAIRS[k]
        PAIRS[hashlib.sha256(code.encode()).digest()] = {'v': sealed, 'who': who, 't': now}
    return code


def pair_take(code):
    # (sealed cookie value or None, True when too many wrong codes were tried)
    code, now = re.sub(r'[^A-Z0-9]', '', code.upper()), time.time()
    with PAIR_LOCK:
        MISSES[:] = [t for t in MISSES if t > now - PAIR_AGE]
        if len(MISSES) >= CLAIM_MAX:
            return None, True
        p = PAIRS.pop(hashlib.sha256(code.encode()).digest(), None)
        if not p or p['t'] < now - PAIR_AGE:
            MISSES.append(now)
            return None, False
        return p['v'], False


def token_in(sealed):
    raw = unseal(sealed) if sealed else None
    try:
        return json.loads(raw)['rt'] if raw else ''
    except (ValueError, KeyError, TypeError):
        return ''


# ---- the redirect flow ----
def good_origin(o):
    return bool(re.match(r'^https://[A-Za-z0-9.-]+(:\d{1,5})?$', o) or
                re.match(r'^http://(localhost|127\.0\.0\.1)(:\d{1,5})?$', o))


def good_back(b):
    # a path on this site only: never another host, never a scheme
    return bool(b) and len(b) < 2000 and b.startswith('/') and not b.startswith('//') and '\\' not in b \
        and not any(ord(c) < 33 for c in b)


def back_to(back, mark):
    path, hsh, frag = back.partition('#')
    path += ('&' if '?' in path else '?') + 'gauth=' + mark
    return path + hsh + frag


def go(location, extra):
    body = b'Signing in...'
    return 302, 'text/plain; charset=utf-8', body, [('Location', location)] + extra


def callback(q, headers):
    raw = unseal(cookie_of(headers, STATE)) if cookie_of(headers, STATE) else None
    try:
        st = json.loads(raw) if raw else None
    except ValueError:
        st = None
    clear = [set_state('', 0)]
    if not st or not isinstance(st, dict) or not good_back(str(st.get('b') or '')):
        # no state of ours (expired, another browser, or not started here): home, signed out
        return go('/?gauth=fail&why=state', clear)
    back = st['b']
    if time.time() - int(st.get('t') or 0) > STATE_AGE or \
            not hmac.compare_digest(str(q.get('state') or ''), str(st.get('s') or '')):
        return go(back_to(back, 'fail&why=state'), clear)
    if q.get('error') or not q.get('code'):
        return go(back_to(back, 'cancel' if q.get('error') == 'access_denied' else 'fail&why=google'), clear)
    code, d = google(token_url(), {'code': q['code'], 'client_id': client_id(), 'client_secret': secret(),
                                   'redirect_uri': st.get('r') or '', 'grant_type': 'authorization_code'})
    if code != 200 or not d.get('refresh_token'):
        return go(back_to(back, 'fail&why=exchange'), clear)
    return go(back_to(back, 'ok'),
              clear + [set_cookie(seal(json.dumps({'rt': d['refresh_token'], 'at': int(time.time())})), MAX_AGE)])


def out(code, d, extra=None):
    return code, 'application/json', json.dumps(d, separators=(',', ':')).encode(), extra or []


def route(method, query, headers, body):
    q = {k: v[0] for k, v in urllib.parse.parse_qs(query).items()}
    op = q.get('op', '')
    if method == 'GET' and op == 'status':
        return out(200, {'on': bool(secret()), 'client': client_id()})
    if method == 'GET' and not op and 'state' in q and secret():
        return callback(q, headers)
    if method != 'POST':
        return out(404, {'error': 'Unknown request.'})
    if headers.get('X-Provident') != '1':
        return out(403, {'error': 'Missing X-Provident header.'})
    if not secret():
        return out(503, {'error': 'Silent Google sign-in is not set up on this site (GOOGLE_CLIENT_SECRET).'})
    try:
        b = json.loads(body or b'{}')
    except ValueError:
        b = {}

    if op == 'exchange':
        code = str(b.get('code') or '')
        if not code:
            return out(400, {'error': 'No code.'})
        # the popup's code is exchanged with 'postmessage' (the home-screen app's code comes back
        # through the redirect flow below, never here; gback.html was retired 2026-12-08)
        st, d = google(token_url(), {'code': code, 'client_id': client_id(), 'client_secret': secret(),
                                    'redirect_uri': 'postmessage', 'grant_type': 'authorization_code'})
        if st != 200 or not d.get('access_token'):
            return out(400, {'error': 'Google refused the sign-in (%s).' % (d.get('error_description') or d.get('error') or st)})
        extra = []
        if d.get('refresh_token'):
            extra.append(set_cookie(seal(json.dumps({'rt': d['refresh_token'], 'at': int(time.time())})), MAX_AGE))
        return out(200, {'access_token': d['access_token'], 'expires_in': d.get('expires_in', 3600),
                         'kept': bool(d.get('refresh_token'))}, extra)

    if op == 'begin':
        origin, back, hint = str(b.get('origin') or ''), str(b.get('back') or '/'), str(b.get('hint') or '')
        if not good_origin(origin) or not good_back(back):
            return out(400, {'error': 'That sign-in cannot start from here.'})
        state = secrets.token_urlsafe(24)
        redirect = origin + '/api/gauth'
        form = {'client_id': client_id(), 'redirect_uri': redirect, 'response_type': 'code', 'scope': SCOPE,
                'access_type': 'offline', 'include_granted_scopes': 'true', 'state': state,
                'prompt': 'consent' if hint else 'consent select_account'}
        if hint and '@' in hint and len(hint) < 320:
            form['login_hint'] = hint
        sealed = seal(json.dumps({'s': state, 'r': redirect, 'b': back, 't': int(time.time())}))
        return out(200, {'url': auth_url() + '?' + urllib.parse.urlencode(form)}, [set_state(sealed, STATE_AGE)])

    if op == 'refresh':
        raw = unseal(cookie_of(headers)) if cookie_of(headers) else None
        try:
            rt = json.loads(raw)['rt'] if raw else ''
        except (ValueError, KeyError, TypeError):
            rt = ''
        if not rt:
            return out(401, {'error': 'Not signed in on this computer.'})
        st, d = google(token_url(), {'refresh_token': rt, 'client_id': client_id(), 'client_secret': secret(),
                                    'grant_type': 'refresh_token'})
        if st == 200 and d.get('access_token'):
            # sliding: the cookie lives another six months from each use
            return out(200, {'access_token': d['access_token'], 'expires_in': d.get('expires_in', 3600)},
                       [set_cookie(cookie_of(headers), MAX_AGE)])
        if d.get('error') in ('invalid_grant', 'unauthorized_client'):
            # revoked, expired or the password changed: forget it, the next click signs in again
            return out(401, {'error': 'Google ended this sign-in — sign in again.'}, [set_cookie('', 0)])
        return out(502, {'error': 'Google did not answer (%s).' % (d.get('error') or st)})

    if op == 'pair':
        rt = token_in(cookie_of(headers))
        if not rt:
            return out(401, {'error': 'This browser’s Google sign-in has ended. Sign out, sign in again, then make a code.'})
        return out(200, {'code': pair_new(cookie_of(headers), rt), 'sec': PAIR_AGE})

    if op == 'claim':
        sealed, wait = pair_take(str(b.get('code') or '')[:40])
        if wait:
            return out(429, {'error': 'Too many wrong codes were tried. Wait five minutes, then make a new code.'})
        if not sealed:
            return out(400, {'error': 'That code is wrong, used or older than five minutes. Make a new one.'})
        st, d = google(token_url(), {'refresh_token': token_in(sealed), 'client_id': client_id(),
                                    'client_secret': secret(), 'grant_type': 'refresh_token'})
        if st != 200 or not d.get('access_token'):
            return out(502, {'error': 'Google did not accept that sign-in. Sign in again on the computer, then make a new code.'})
        return out(200, {'access_token': d['access_token'], 'expires_in': d.get('expires_in', 3600), 'kept': True},
                   [set_cookie(sealed, MAX_AGE)])

    if op == 'signout':
        raw = unseal(cookie_of(headers)) if cookie_of(headers) else None
        try:
            rt = json.loads(raw)['rt'] if raw else ''
        except (ValueError, KeyError, TypeError):
            rt = ''
        if rt:
            google(revoke_url(), {'token': rt})
        return out(200, {'ok': True}, [set_cookie('', 0)])

    return out(404, {'error': 'Unknown request.'})


class handler(BaseHTTPRequestHandler):
    def _go(self, method):
        n = int(self.headers.get('Content-Length') or 0)
        body = self.rfile.read(n) if n else b''
        code, ctype, data, extra = route(method, urllib.parse.urlsplit(self.path).query, self.headers, body)
        self.send_response(code)
        self.send_header('Content-Type', ctype)
        self.send_header('Cache-Control', 'no-store')
        for k, v in extra:
            self.send_header(k, v)
        self.send_header('Content-Length', str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self): self._go('GET')
    def do_POST(self): self._go('POST')
    def log_message(self, *a): pass
