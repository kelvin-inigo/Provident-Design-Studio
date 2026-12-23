"""Local server for the Video Studio prototype: the repo's static files, never cached.

    python3 tools/video-dev/serve.py [port]        # default 8794
    python3 tools/video-dev/serve.py --claude-login  # once: lets the studio write prompts from photos

Then open http://localhost:8794/Provident%20Video%20Studio.html
"""
import base64
import glob
import json
import os
import re
import shutil
import subprocess
import sys
import threading
import time
import urllib.error
import urllib.request
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
PORT = int(sys.argv[1]) if len(sys.argv) > 1 and sys.argv[1].isdigit() else 8794
QUEUE = os.path.join(ROOT, '_animate')
# Finished videos waiting for CAS. CASV records the Reel and the Square, parks both here, and the
# CAS website (which holds the Google sign-in) fetches them from this computer and uploads them to
# the ad set's Drive folder. `_outbox/` is git-ignored: <id>.json the record, <id>_9x16.mp4,
# <id>_1x1.mp4, <id>.jpg the poster, <id>.notes.json the comments CAS sends back.
OUTBOX = os.path.join(ROOT, '_outbox')
# Only these pages may read the outbox from a browser. Add more with CASV_ORIGINS="https://a,https://b".
# The second is PDS served from the office server (tools/office-server on main, 2026-11-24).
SITES = ['https://provident-design-studio.vercel.app', 'https://design-studio.ngrok-free.dev'] + [o.strip() for o in os.environ.get('CASV_ORIGINS', '').split(',') if o.strip()]
PARTS = {'9x16': ('_9x16.mp4', 'video/mp4'), '1x1': ('_1x1.mp4', 'video/mp4'), 'poster': ('.jpg', 'image/jpeg'),
         'project': ('.casv', 'application/octet-stream'),
         # CAS's Edit in CASV: the video CASV's "Send back to CAS" records, which CAS places as the
         # design's video background (2026-11-17). Not a video of its own: no <id>.json is written.
         'bg': ('_bg.mp4', 'video/mp4')}
# THE PROJECT GOES WITH THE VIDEO (2026-11-16). Send to CAS also parks <id>.casv: the project and
# the media it uses, one file. CAS saves it in the ad set's Drive folder beside the two videos, and
# its "Open in Video Studio" hands it back here: PUT /api/outbox/back writes `_inbox/<id>.casv`
# (git-ignored), which the studio page offers to open (/api/inbox/list, /file, /done).
INBOX = os.path.join(ROOT, '_inbox')
# THE WORKING FOLDER (2026-11-26, by request: "avoid saving in the browser, all files need to be on
# Google Drive"). The page keeps nothing in the browser any more: the project and every media file
# it is working with live here, `_work/<port>/` (git-ignored), until Save sends them to the ad
# set's Drive folder. state.json holds the small things (the project, the last video, the library's
# folders); each media file is <id>.bin with its facts in <id>.json. The save window on the
# Design Studio site reads the same routes (/api/work/…).
WORK = os.path.join(ROOT, '_work', str(PORT))
WORK_KEYS = ('project', 'prev', 'logos', 'lib', 'drive', 'sync')   # sync: the Drive link's heartbeat (2026-11-27)
WORK_LOCK = threading.Lock()


def work_state():
    try:
        return json.load(open(os.path.join(WORK, 'state.json')))
    except Exception:
        return {}


def work_write(name, obj):
    os.makedirs(WORK, exist_ok=True)
    fp = os.path.join(WORK, name)
    with open(fp + '.part', 'w') as f:
        json.dump(obj, f)
    os.replace(fp + '.part', fp)


def site_ok(origin):
    return bool(origin) and (origin in SITES or re.match(r'^http://(localhost|127\.0\.0\.1)(:\d+)?$', origin) is not None)


# ── Generate now: Higgsfield's own command-line tool (`npm i -g @higgsfield/cli`, then
# `higgsfield auth login` once). It spends the signed-in account's plan credits, the same as the
# website, and needs no Claude and no API key. Nothing here runs without the studio's explicit
# /api/animate/run, which the page only sends after showing the cost.
HF = shutil.which('higgsfield') or os.path.expanduser('~/.local/node/bin/higgsfield')
SIGN_IN = "Higgsfield's tool is not signed in on this computer. Run `higgsfield auth login` in Terminal, or use Send to the animate queue."


# ── Have Claude write it from the photo (2026-11-19). The prompt-to-write job no longer waits for
# someone to run /animate-photos: this server runs Claude Code headless on it at once (about a
# minute, no Higgsfield credits). It reads the start frame and writes all 14 sections with the
# photo-to-video-prompt skill plus the CASV rules below. Claude Code must be signed in on this
# computer once (`claude auth login`); the desktop app's own copy is found when `claude` is not on
# PATH. Without it the job fails with the fix, and /animate-photos still answers it the old way.
SKILLS = os.path.join(ROOT, '.claude', 'skills')
CLAUDE_LOGIN = ('Claude is not signed in on this computer, so it cannot read the photo. Run '
                '`python3 tools/video-dev/serve.py --claude-login` in Terminal once and sign in, then press the button again.')
CASV_RULES = """These CASV rules override the framework:
- The camera move is the user's. CAMERA starts with this move phrase as written: "{move_phrase}". Add only the shadow-side placement and the colour words. Do not pick another move.
- The clip is {duration} seconds at {aspect}: ACTION's three beats add up to {duration} seconds.
- Extra direction from the user (empty means none): "{note}". When it is given, write it as one extra section, DIRECTION, right after SCENE CONTEXT (the only heading added to the 14), using its words, and make every other section agree with it: it overrides the People setting and the POSITIVE LOCKS where they disagree (if it asks for people, write people in).
- {people}
- {frame}
- AUDIO is always: "Natural sound of the environment in each scene, every interaction with the environment, accurate sound details." followed by the ambience you would pick.
- POSITIVE LOCKS always ends: "{locks_end}"
- 2,500 characters is Higgsfield's hard cap and the studio refuses a longer prompt: the whole prompt, DIRECTION included, is 2,500 characters or fewer. Aim for about 2,200, all 14 headings in order, each section one or two tight sentences."""
# People: Yes ADDS people (2026-11-30, by request: "if i turn on yes, it still didnt add people in the video")
# Enjoying the place (2026-11-30, by request: "people enjoying and interacting with the environment, make it natural, no weird
# movement, correct physics and perspective scale, make them blend in the background").
PEOPLE_YES = ('The user wants people in this clip (People: Yes). Keep everyone you see exactly as they are. If the photo shows no one, '
              'add one or two residents who suit the place (age, dress and mood that fit it): they walk in from the frame edge in '
              'the first second, never popping into view, then enjoy and use what is actually in the photo (sit, lean on a rail, touch '
              'the water, take in the view). Natural and unposed, unaware of the camera; calm everyday movement, nothing sudden, fast, '
              'repeated or robotic. PHYSICS: feet planted with weight and contact shadows, real gait, hands truly touching what they hold; '
              'sized to the perspective and scale of where they stand, matching the light, shadows, colour, focus and grain, kept in the '
              'midground or background so they blend in and the place stays the hero. Write them into SCENE CONTEXT, FIRST FRAME, ACTION, '
              'PERFORMANCE and PHYSICS, and add to POSITIVE LOCKS that people never float, slide, stretch, morph or pass through objects.')
PEOPLE_SCENE = ('The user wants people IN THE SCENE (People: In the scene, 2026-12-01): the video starts on this exact photo, '
                'so the people are the ones you see in it. They are already in the middle of what they are doing and simply carry '
                'on: talking to each other, a gesture, a laugh, using the space, relaxed and happy. Each person moves on their own '
                'timing, never in unison. No one enters, leaves or appears; never add a person who is not in the photo. '
                'Write them into SCENE CONTEXT, FIRST FRAME, ACTION and PERFORMANCE.')
PEOPLE_NO = ('The user\'s People setting says: no. The photo wins: describe every person you actually see (ACTIVE REFERENCES, PERFORMANCE, '
             'POSITIVE LOCKS). Only if you see no one does PERFORMANCE read "No people in frame; none appear."')
EXT_RULE = ('The flat grey bands above and below the photo are not part of the shot: before the video is made, Nano Banana fills them '
            'with more of the same scene (more sky above, more ground, water or foreground below). Write LOCATION MAP and FIRST FRAME '
            'for that taller frame, with the photo in the middle, and never mention grey bands, borders or letterboxing.')
# EXTEND FIRST (2026-11-20): a photo wider than the video comes centred between flat grey bands
# (job['ext'] = its {y, h} at the video's size). Nano Banana 2.1 paints the bands; the original photo
# is then pasted back over the middle, feathered at the seams, so its pixels cannot drift. Needs
# Pillow for the paste; without it the painted frame is used as it comes.
EXT_MODEL = 'nano_banana_2_1'
EXT_PROMPT = ('Outpaint this image to a full vertical {aspect} frame. The middle band is a real photograph: keep it exactly as it is, '
              'in the same place and at the same size, with every detail, colour and line unchanged. Only replace the flat grey bands '
              'above and below it: continue the scene naturally upward (more of the same sky) and downward (more of the same ground, '
              'water or foreground), matching perspective, light, colour, grain and focus so the seams cannot be seen. No new people, '
              'objects, text or logos; no borders, no frames.')


def ext_args(job, photo):
    return [EXT_MODEL, '--prompt', EXT_PROMPT.format(aspect=job.get('aspect') or '9:16'), '--aspect_ratio', job.get('aspect') or '9:16',
            '--resolution', '2k', '--image', photo]


def ext_merge(padded, painted, y, h, out, feather=32):
    """Paste the photo band of `padded` back over `painted` (resized to the padded size), feathered."""
    try:
        from PIL import Image, ImageDraw, ImageFilter
    except ImportError:
        shutil.copyfile(painted, out)
        return False
    base = Image.open(padded).convert('RGB')
    top = Image.open(painted).convert('RGB').resize(base.size, Image.LANCZOS)
    if h <= 2 * feather:                   # no band given: use the painted frame as it comes
        top.save(out, quality=94)
        return False
    m = Image.new('L', base.size, 0)
    ImageDraw.Draw(m).rectangle([0, y + feather, base.size[0], y + h - feather], fill=255)
    m = m.filter(ImageFilter.GaussianBlur(feather / 2))
    top.paste(base, (0, 0), m)
    top.save(out, quality=94)
    return True


def ext_run(job):
    """Extend the job's photo. Returns (start-frame file name, None) or (None, reason)."""
    photo = os.path.join(QUEUE, job['photo'])
    rc, out = hf('generate', 'create', *ext_args(job, photo), timeout=180)
    m = re.search(r'[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}', out)
    if rc or not m:
        return None, 'Nano Banana could not extend the photo: ' + (out or 'no job id came back')[-240:]
    hf('generate', 'wait', m.group(0), '--timeout', '6m', '--interval', '3s', '--quiet', timeout=400)
    rc, out = hf('generate', 'get', m.group(0))
    u, ext = hf_result(out, 'png|jpg|jpeg|webp')
    if rc or not u:
        return None, 'Nano Banana did not return the extended photo: ' + (out or '')[-240:]
    raw = os.path.join(QUEUE, job['id'] + '.ext-raw.' + ext)
    with urllib.request.urlopen(u, timeout=120) as r, open(raw, 'wb') as f:
        shutil.copyfileobj(r, f)
    name = job['id'] + '.ext.jpg'
    box = job.get('ext') or {}
    ext_merge(photo, raw, int(box.get('y') or 0), int(box.get('h') or 0), os.path.join(QUEUE, name))
    return name, None


DESC_SCHEMA = {'type': 'object', 'required': ['prompt', 'sheet', 'words'], 'additionalProperties': False,
               'properties': {'prompt': {'type': 'string'}, 'sheet': {'type': 'string'}, 'words': {'type': 'string'}}}


def claude_bin():
    found = [shutil.which('claude'), os.path.expanduser('~/.local/bin/claude'), os.path.expanduser('~/.claude/local/claude')]
    found += sorted(glob.glob(os.path.expanduser('~/Library/Application Support/Claude/claude-code/*/*/claude.app/Contents/MacOS/claude')),
                    key=os.path.getmtime, reverse=True)
    return next((p for p in found if p and os.access(p, os.X_OK)), None)


def claude_env():
    # started from inside a Claude Code session, the parent's variables would make this one refuse to run
    return {k: v for k, v in os.environ.items() if not k.startswith(('CLAUDECODE', 'CLAUDE_CODE_'))}


# THE ASSISTANT (2026-11-27, by request: "give option for grok or claude cowork to take over, let me
# prompt instruction then they take over"; the user chose the edits happening live in the open video).
# The page sends the instruction and the video's summary (VideoStudio.bot.summary() plus its
# library); Claude (Claude Code on this Mac, the same sign-in as "Have Claude write it") or Grok
# (the xAI API, a key kept on this Mac) answers with the bot's own edit steps, which the page applies
# one by one through VideoStudio.bot.edit. A second round carries the steps that failed.
ASSIST_SCHEMA = {'type': 'object', 'additionalProperties': False, 'required': ['said', 'ops'],
                 'properties': {'said': {'type': 'string'}, 'ops': {'type': 'array', 'items': {'type': 'object'}}}}
ASSIST_RULES = """You edit a short real estate video in CASV, Provident's video studio, for the person using it.
You do not touch the studio yourself: you answer with a list of edit steps, and the studio applies them in order.
Steps (the studio checks every value):
{op:'add_clip', media, from?, to?, seconds?, index?, fit?:'fill'|'fit', mute?} - clips play one after another in list order; media is a library id; from/to trim a video (seconds into the file); seconds is how long a photo shows (default 3); index puts it at that place (0 = first).
{op:'add_text', preset?:'headline'|'full'|'caption'|'centre'|'number', text, eyebrow?, sub?, at, seconds, size?:'Small'|'Medium'|'Large'|'Jumbo', pos?:'top'|'centre'|'bottom', align?:'left'|'centre', anim?} - at is when it appears (seconds from the start); anim is one of the names in lists.anims.
{op:'add_audio', media, track?:'music'|'sound', at?, volume? (0-1), speed? (percent)} - music starts at 0 and is cut to the video's length.
{op:'set', id, ...the same fields} changes a clip, text or audio by its id (index moves a clip; speed is a percent, 25-400 for a clip). {op:'remove', id}.
{op:'mograph', from, to, brief} - a motion graphic for the voiceover between from and to (seconds from the start, inside a voice's lines): CASV cuts that stretch of voice and hands the person a ready prompt for Claude Motion; the film's export lands on the Mograph track at from. brief names the one to three things the voice mentions there, each as a simple line icon in the order spoken (e.g. 'a park (trees), green spaces (a leaf), the beach (waves)'); the house style is added by CASV (white line art, no text), so never ask for words, numbers or colours. Use it only when asked for a mograph / motion graphic / animation for the voice; one per stretch asked for; if no stretch is named, the whole voice.
{op:'wordmark', on?, align?:'left'|'centre', vpos?:'top'|'bottom', ink?:'white'|'navy'}. {op:'size', size:'9:16'|'1:1'}. {op:'name', name}.
VOICE: a voiceover on the sound track carries "voice": "lines" are its phrases as spoken, each with "at" (when it starts) and "to" (when it ends), "words" each word's start, "pauses" where it stops; all in seconds from the start of the video. "source" says whether the words were heard from the audio ("heard", the wording may be slightly off: numbers as digits, names misspelled) or come from the script it was made from ("script", times estimated from loudness).
To line up texts on the voice: match each text to the line (or word) where the voice says it or what it is about, set its at to that line's at, and its seconds so it lasts until the next text starts (or its line's to plus 0.5 s for the last one). Keep the texts' wording. If a voice has no lines, use its pauses and say the words were not available.
SELECTED: "selected" (when present) is what the person highlighted on the timeline: its kind, ids and a description. "this", "these", "them", "the selected", or an instruction with no other target means exactly those items: change only them unless the instruction clearly says otherwise, and keep everything else where it is.
A selection can span tracks: then "kind" is "mixed" and "parts" lists the ids per track (clips, texts, audio, mographs). Read it as one request about those items together: e.g. clips plus a voice means work those clips against that voice (its lines and pauses), and change only the clips unless asked to change the voice; texts plus a voice means time those texts to that voice. A voice or music that is selected is the one to use, even when the video has others.
Clips play end to end in list order, so a clip starts where the clips before it end. To line clips up on the voice: give each clip a length (seconds for a photo; from/to for a video, or speed) so each one starts when its line starts (the first selected one may keep its start if lengthening the clip before it is not asked for); the last lasts to its line's end or the next line.
Only use ids that are in the video below (clips, texts, audio, library). Text is plain; **double asterisks** is the only markup.
Brand rules: sentence-case headlines, but names (projects, buildings, communities, developers, people) keep their capitals exactly as the person wrote them, e.g. "Welcome to Palm Central"; short texts; texts on screen together lay themselves out (stacked, clear of the logo and QR), so do not move times or places to avoid an overlap; keep it to about three at once, because one with no room is not shown (notShown says so); never invent prices, payment plans, permits, listing numbers or dates; if the instruction needs a fact that is not given, leave it out and say so.
If the instruction cannot be done with these steps (for example it needs footage that is not in the library), do what you can and say what is missing.
Answer with JSON only: "said" one or two plain sentences for the person (what you did, what you could not do), "ops" the steps."""


# CASV's user guide (CASV-GUIDE.md at the root), read fresh on every request so an edit to the guide
# reaches the Assistant without a restart. 2026-11-30, by request: "feed the user guide of CASV to the
# assistant so it knows more how to execute all CASV's features".
GUIDE_PATH = os.path.join(ROOT, 'CASV-GUIDE.md')
GUIDE_USE = """HOW TO USE THE GUIDE BELOW: it is CASV's user guide, with the words on its buttons. Use it to understand what the person means (track names, panels, features) and to pick the right steps.
When the person asks how to do something, or asks for something your steps cannot do (animating a photo, Extend photo, generating a voiceover or music, transitions, washes, components, logos, the QR code, Export, Save, Send to CAS, Drive), do the part your steps can do, then say exactly where to press, using the guide's words in bold, e.g. "Select the photo, then **Selected › Animate this photo** and press **Generate**". Never say you did what only the person can press, never press for credits, and do not answer from features the guide does not describe.
For a how-to answer "said" may run to four short sentences, and "ops" may be empty."""


def guide_text():
    try:
        with open(GUIDE_PATH, encoding='utf-8') as f:
            return f.read()[:24000]
    except OSError:
        return ''


def assist_prompt(b):
    q = ASSIST_RULES
    g = guide_text()
    if g:
        q += '\n\n' + GUIDE_USE + '\n\nTHE GUIDE:\n' + g
    q += '\n\nTHE VIDEO NOW:\n' + json.dumps(b.get('project') or {}, ensure_ascii=False)
    q += '\n\nTHE INSTRUCTION:\n' + str(b.get('instruction') or '')[:4000]
    if b.get('errors'):
        q += ('\n\nYOUR LAST STEPS WERE APPLIED, BUT THESE FAILED (the video above already has the others). '
              'Answer with steps that fix only these, or none:\n' + json.dumps(b['errors'], ensure_ascii=False)[:6000])
    return q


def grok_key():
    k = os.environ.get('XAI_API_KEY') or ''
    try:
        k = k or open(GROK_KEY).read().strip()
    except OSError:
        pass
    return k


GROK_KEY = os.path.expanduser('~/Library/Application Support/Provident/casv-xai-key')


def assist_claude(q):
    cb = claude_bin()
    if not cb:
        raise LookupError('Claude Code is not on this computer.')
    r = subprocess.run([cb, '-p', q, '--model', 'opus', '--output-format', 'json', '--json-schema', json.dumps(ASSIST_SCHEMA),
                        '--allowedTools', ''], capture_output=True, text=True, timeout=300, cwd=os.path.expanduser('~'), env=claude_env())
    out = (r.stdout or '') + (r.stderr or '')
    if 'Not logged in' in out or 'Please run /login' in out:
        raise LookupError('Claude is not signed in on this computer. In Terminal run: python3 "%s" --claude-login' % os.path.abspath(__file__))
    try:
        res = json.loads(r.stdout)
        return res.get('structured_output') or json.loads(re.search(r'\{.*\}', res.get('result') or '', re.S).group(0))
    except Exception:
        raise LookupError('Claude gave no steps back. ' + out.strip()[-240:])


# A MOGRAPH FOR THE VOICE (2026-11-30, by request: "if prompt to ask for mograph for voice over, it can
# listen to voice over, crop a version of it then imports to Claude motion and it asks for animation").
# Claude Motion films can only be made by a Claude inside the Claude desktop app (its Artifact tools
# are not there for Claude Code started by this helper: tried, 2026-11-30). So the user picked "one
# paste in Claude": the page cuts the voice stretch, this saves it in ~/Downloads/CASV voice/ and
# writes the prompt (its words with their times, the brand, the size); the person pastes the prompt
# into Claude with the file attached, presses Export on the film, and /api/cm/wait catches it.
MOTION_TYPE = 'https://claude.ai/artifact/S4skLPbN9WeoFmuiTfaEFy'
VOICE_DIR = os.path.expanduser('~/Downloads/CASV voice')


# THE HOUSE STYLE (2026-11-30, by request: "change the mograph prompt to be in this style, so any future
# work will be consistently like this", on "Lunaya by Zaya - Voice 17.4–20.7 s.mov", the film the user
# made from this prompt: 608x1080, 60 fps, 3.3 s, white line art on transparent, no text). Every
# mograph is described in that style; only the voice, the icons and the size change.
MOGRAPH_STYLE = (
    'STYLE (keep it exactly; every Provident mograph looks like this): minimal white line art on a fully transparent background, no text, no numbers, no fills, no colour. '
    'Hairline strokes about 3 px at 1080 wide, pure white, round caps and joins; secondary strokes at about 40% white. '
    'One anchor node: a small filled white dot inside a thin white ring, with a fainter inner ring (about 100 px across), sitting centred about 37% down the frame. '
    'It draws on first (the ring traces round from the top like a pen, the dot pops in), then gives a soft slow pulse (a faint halo ring that grows and fades) that repeats gently while the film runs. '
    'From the node, thin straight connector lines draw out one at a time, fanning downwards like a tree, and each ends at a small outline icon (about 70 px, the same hairline stroke) about 60% down the frame. '
    'Icons are simple, open line drawings, never filled or detailed: for example trees with a ground line for a park, a leaf for green or nature, three wavy lines for water or the beach, a building outline, a road, a car, a school, a shopping bag. '
    'Spread the icons evenly across the width inside 80 px side margins, one, two or three of them at most, left to right in the order the voice says them. '
    'Each connector and its icon draw on stroke by stroke (like a pen, 0.3 to 0.4 s, ease out) at the moment the voice says its word, so the drawing is complete just after the word is spoken. '
    'Nothing slides, bounces, scales up or flashes; the only movements are strokes drawing on and the node\'s pulse. When everything is drawn, it holds still to the end of the film.')


def mograph_prompt(b, fname):
    w, h = ('1080', '1080') if b.get('size') == '1:1' else ('1080', '1920')
    return ('Make a Claude Motion film: a motion graphic for one line of a real estate video\'s voiceover, for Provident Real Estate. '
            'Follow the style below exactly; don\'t ask me questions. '
            'The voice is the attached file ' + fname + ' (' + str(b.get('seconds')) + ' s). Put it in the film as its voiceover so the film plays in step with it. '
            'Its words, each with its start in seconds from the start of the file: ' + json.dumps(b.get('words') or [], ensure_ascii=False) + '. '
            'The film is exactly as long as the voice, ' + w + 'x' + h + ' (' + (b.get('size') or '9:16') + '). It sits as an overlay on property footage: no background at all (I will export it as MOV overlay with transparency). '
            'What it shows, as icons: ' + (str(b.get('brief') or '').strip().rstrip('.')[:1500] or 'the places and features the voice names, one icon each') + '. '
            + MOGRAPH_STYLE + ' '
            'No words, logos or gold; only things the voice says. Title it "' + str(b.get('name') or 'Voice mograph')[:60] + '".')


def assist_grok(q):
    key = grok_key()
    if not key:
        raise LookupError('Grok needs an xAI API key on this computer. In Terminal run: python3 "%s" --grok-key' % os.path.abspath(__file__))
    body = {'model': os.environ.get('CASV_GROK_MODEL') or 'grok-4', 'response_format': {'type': 'json_object'},
            'messages': [{'role': 'system', 'content': 'You answer with one JSON object only.'}, {'role': 'user', 'content': q}]}
    req = urllib.request.Request('https://api.x.ai/v1/chat/completions', data=json.dumps(body).encode(), method='POST',
                                 headers={'Authorization': 'Bearer ' + key, 'Content-Type': 'application/json'})
    try:
        with urllib.request.urlopen(req, timeout=300) as r:
            res = json.loads(r.read())
    except urllib.error.HTTPError as e:
        msg = e.read().decode('utf-8', 'replace')[:300]
        raise LookupError('Grok answered %d: %s' % (e.code, msg))
    except OSError as e:
        raise LookupError('Grok did not answer: %s' % e)
    try:
        return json.loads(res['choices'][0]['message']['content'])
    except Exception:
        raise LookupError('Grok gave no steps back.')


def with_note(text, note):
    """The DIRECTION section, as the studio's withNote() adds it: right after SCENE CONTEXT, when the prompt does not
    already carry the user's words. Done here so the length Claude is held to is the length that is sent."""
    n = str(note or '').strip()
    if not n or not text or n.lower() in text.lower():
        return text
    sec = 'DIRECTION\n' + n[0].upper() + re.sub(r'\.?\Z', '.', n[1:], count=1) + " (The user's direction: it overrides the rest.)"
    i = text.find('\n\n')
    return text[:i] + '\n\n' + sec + text[i:] if i > 0 else sec + '\n\n' + text


def desc_run(jp):
    """Write one prompt from its photo. Runs in its own thread; the job file carries the state."""
    def save(**k):
        job = json.load(open(jp)); job.update(k); json.dump(job, open(jp, 'w'), indent=1); return job
    try:
        job = save(step='writing', started=int(time.time()))
        cb = claude_bin()
        if not cb:
            return save(status='failed', error='Claude Code is not on this computer. Run /animate-photos in Claude instead.')
        skill = open(os.path.join(SKILLS, 'photo-to-video-prompt', 'SKILL.md')).read()
        ask = ('Read the photo at %s (the first frame of the video, exactly as the studio frames it). Then follow the '
               'skill below: Pass 1 analysis sheet, Pass 2 word bank, Pass 3 the prompt with all 14 headings, and its checks.\n\n'
               % os.path.join(QUEUE, job['photo'])
               + CASV_RULES.format(move_phrase=job.get('move_phrase') or job.get('move') or '', duration=job.get('duration') or 5,
                                   aspect=job.get('aspect') or '9:16', note=job.get('note') or '', people=(PEOPLE_YES + ' Each person moves on their own timing, never in unison.' if job.get('pmode') == 'walk' else PEOPLE_SCENE) if job.get('people') else PEOPLE_NO, locks_end='No new objects, text or logos appear.' if job.get('people') else 'No new people, objects, text or logos appear.',
                                   frame=EXT_RULE if job.get('extend') else 'The photo fills the frame exactly as you see it.')
               + '\n\nAnswer with the JSON only: "prompt" the finished prompt, "sheet" Pass 1 in short, "words" Pass 2.'
               + '\n\n--- THE SKILL ---\n' + skill)
        def run(q, tools):
            r = subprocess.run([cb, '-p', q, '--model', 'sonnet', '--output-format', 'json', '--json-schema', json.dumps(DESC_SCHEMA)] + tools,
                               capture_output=True, text=True, timeout=420, cwd=os.path.expanduser('~'), env=claude_env())
            out = (r.stdout or '') + (r.stderr or '')
            if 'Not logged in' in out or 'Please run /login' in out:
                raise LookupError(CLAUDE_LOGIN)
            try:
                res = json.loads(r.stdout)
                return res.get('structured_output') or json.loads(re.search(r'\{.*\}', res.get('result') or '', re.S).group(0))
            except Exception:
                raise LookupError('Claude gave no prompt back. ' + out.strip()[-240:])
        try:
            w = run(ask, ['--allowedTools', 'Read', '--add-dir', QUEUE])
            text = with_note(str(w.get('prompt') or '').strip(), job.get('note'))
            # CLAUDE'S PROMPT IS 2,500 AT MOST (2026-12-01, by request: "limit claude prompt to only 2500 characters").
            # The length is measured AFTER the DIRECTION section is in (the studio adds it when Claude paraphrased the
            # note, which used to push a 2,4xx prompt over the cap at send time). Over the cap: up to two passes that
            # only tighten the words (no photo, so they are quick), each keeping the shortest result.
            for _ in range(2):
                if len(text) <= 2500:
                    break
                save(step='shortening')
                w2 = run('This Higgsfield prompt is %d characters; the cap is 2,500, a hard limit. Rewrite it to about 2,200 characters: keep all 14 headings '
                         '(and DIRECTION if it is there) in the same order, every fact, the DIRECTION words, the CAMERA line\'s first sentence word for word, the AUDIO sentence and the last POSITIVE LOCKS '
                         'sentence word for word; cut repetition and filler. Answer with the JSON only: "prompt" the shortened prompt, "sheet" and "words" '
                         'copied from below.\n\nsheet: %s\nwords: %s\n\n--- THE PROMPT ---\n%s' % (len(text), w.get('sheet') or '', w.get('words') or '', text),
                         [])
                t2 = with_note(str(w2.get('prompt') or '').strip(), job.get('note'))
                if 'SCENE CONTEXT' in t2 and 'POSITIVE LOCKS' in t2 and len(t2) < len(text):
                    w, text = w2, t2
        except LookupError as e:
            return save(status='failed', error=str(e))
        if len(text) > 2500:
            return save(status='failed', error='Claude wrote %d characters even after shortening it twice; Higgsfield takes 2,500. Press the button again, or shorten the Extra direction.' % len(text))
        if 'SCENE CONTEXT' not in text or 'POSITIVE LOCKS' not in text:
            return save(status='failed', error='Claude left out some of the 14 sections. Press the button again.')
        save(status='described', prompt=text, prompt_by='claude', read=False, sheet=w.get('sheet') or '', words=w.get('words') or '', step=None)
    except subprocess.TimeoutExpired:
        save(status='failed', error='Claude took more than seven minutes. Press the button again.')
    except Exception as e:                   # never leave a clip reading "Claude is writing it" forever
        try:
            save(status='failed', error='%s: %s' % (type(e).__name__, e))
        except Exception:
            pass


# PREVIZ (2026-12-17, by request: "i need a Previz workflow on the image to video generation … control the
# movement of the camera, action of the subject"). Claude looks at the shot's photo, with a numbered grid over
# a second copy so it can name places on it, and answers with where things meet the floor and how high they
# reach, in percent of the photo; previz.js turns that into metres. Free: the same sign-in as the prompts.
PV_PT = {'type': 'array', 'items': {'type': 'number'}, 'minItems': 2, 'maxItems': 2}
PV_SCHEMA = {'type': 'object', 'required': ['camera', 'things', 'people', 'moves', 'floor_color', 'above_color', 'said'], 'additionalProperties': False, 'properties': {
    'camera': {'type': 'object', 'required': ['height_m', 'horizon_y', 'vanishing_x', 'view_width_deg'], 'additionalProperties': False,
               'properties': {k: {'type': 'number'} for k in ('height_m', 'horizon_y', 'vanishing_x', 'view_width_deg')}},
    'things': {'type': 'array', 'items': {'type': 'object', 'required': ['name', 'a', 'b', 'top_y', 'top_at', 'depth_m', 'color'], 'additionalProperties': False,
               'properties': {'name': {'type': 'string'}, 'a': PV_PT, 'b': PV_PT, 'top_y': {'type': 'number'}, 'top_at': {'type': 'string', 'enum': ['a', 'b']},
                              'bottom_y': {'type': ['number', 'null']}, 'depth_m': {'type': 'number'}, 'color': {'type': 'string'}}}},
    'people': {'type': 'array', 'items': {'type': 'object', 'required': ['name', 'body', 'facing', 'path'], 'additionalProperties': False,
               'properties': {'name': {'type': 'string'}, 'body': {'type': 'string', 'enum': ['man', 'woman', 'child']}, 'top_color': {'type': 'string'}, 'bottom_color': {'type': 'string'},
                              'facing': {'type': 'string', 'enum': ['camera', 'away', 'left', 'right']},
                              'path': {'type': 'array', 'items': {'type': 'object', 'required': ['t', 'x', 'y', 'pose'], 'additionalProperties': False,
                                       'properties': {'t': {'type': 'number'}, 'x': {'type': 'number'}, 'y': {'type': 'number'},
                                                      'pose': {'type': 'string', 'enum': ['stand', 'walk', 'run', 'sit', 'wave', 'point', 'talk', 'phone', 'look']}}}}}}},
    'moves': {'type': 'array', 'items': {'type': 'object', 'required': ['t', 'forward_m', 'right_m', 'up_m', 'turn_deg', 'tilt_deg'], 'additionalProperties': False,
              'properties': {k: {'type': 'number'} for k in ('t', 'forward_m', 'right_m', 'up_m', 'turn_deg', 'tilt_deg')}}},
    'floor_color': {'type': 'string'}, 'above_color': {'type': 'string'}, 'said': {'type': 'string'}}}
PV_ASK = """Look at two pictures: %(photo)s is a real estate photograph, and %(grid)s is the same photograph with a grid over it whose lines are numbered in percent (x from the left edge, y from the top edge, 0 to 100). Work out a simple 3D block model of the place so a camera can move through it. Every position you give is in those percents, read off the grid as exactly as you can. Points may lie outside 0 to 100 when a wall or floor carries on past the edge of the picture. If flat grey bands fill the top and bottom, they are empty: ignore what they hide and measure the photograph between them.

CAMERA. height_m: how high the camera was above the floor (judge from known heights: a door is about 2.1 m, a counter 0.9 m, a seat 0.45 m, a ceiling 2.7 to 3.3 m). horizon_y: the height of the eye level line, where level lines going away from you meet. vanishing_x: where the lines that run straight away from you meet, left to right (50 when there is no clear one). view_width_deg: the angle the picture covers from its left to its right edge (a wide interior in an upright 9:16 frame is usually 45 to 75, a normal lens 25 to 40). It must fit the room: with it, the far wall should come out at a believable distance.

THINGS. The walls first (left, right, far), then big windows and doors, columns, screens, stairs, then furniture: 6 to 24 things, biggest first. Each is one upright block. a and b are the two ends of its front edge WHERE IT MEETS THE FLOOR (for a side wall: its near end and its far end). When something hides that line, continue it to where it would be. When it does not touch the floor (a window with a sill, a wall cabinet, a hanging lamp) give the floor points straight below it, and bottom_y, the height of its underside in the picture at the same end; otherwise bottom_y is null. top_y is the height of its top in the picture, measured straight above the end named by top_at. Take the end you see best. depth_m is how far it goes back from that edge in metres (walls and windows 0.1). color is its main colour as #rrggbb. Put a window 5 cm in front of its wall by giving it points a touch nearer. Do not make a block for the floor, the ceiling, the sky, rugs or anything flat.

PEOPLE. Only people who are in the photograph, or whom THE SHOT below asks for. path is where their feet are on the floor at each time (seconds), in percents of the photograph's FIRST view even if the camera moves later; a walk is two or more points at about 1.1 metres a second, slower if they look around, and the pose of the last point is what they do there. Start someone who walks in behind something that hides them, or outside the frame, never in plain view out of nowhere. facing is where they look when they stand.

MOVES. The camera's path through THE SHOT: where it is at time t compared with its starting place: metres forward, right and up, and degrees it has turned (right is plus) and tilted (up is plus). One smooth move is one entry at the end time. Keep it inside the room, never through a wall, a thing or a person, and keep it modest: 1 to 5 metres. If THE SHOT names no camera move, push slowly forward 1 to 2 metres. The shot lasts %(dur)s seconds and nothing may be later than that.

floor_color and above_color (the ceiling, or the sky outdoors) are #rrggbb. said: one short plain sentence for the person about the shot you blocked.

THE SHOT: %(shot)s"""


PV_MODELS = ('magi_2', 'seedance_2_5')


def pv_room(b, jid):
    """The photo in, a block model of its room out. The two pictures are deleted again."""
    cb = claude_bin()
    if not cb:
        raise LookupError('Claude Code is not on this computer. Start with an empty stage instead.')
    files = []
    try:
        for k in ('photo', 'grid'):
            m = re.match(r'^data:image/jpeg;base64,(.+)$', b.get(k) or '', re.S)
            if not m:
                raise LookupError('The photo did not come through. Try again.')
            fp = os.path.join(QUEUE, '%s.pv-%s.jpg' % (jid, k))
            with open(fp, 'wb') as f:
                f.write(base64.b64decode(m.group(1)))
            files.append(fp)
        shot = str(b.get('shot') or '').strip()[:1200] or 'No direction was given. No people unless they are in the photograph.'
        q = PV_ASK % {'photo': files[0], 'grid': files[1], 'dur': int(b.get('duration') or 6), 'shot': shot}
        r = subprocess.run([cb, '-p', q, '--model', 'opus', '--output-format', 'json', '--json-schema', json.dumps(PV_SCHEMA), '--allowedTools', 'Read', '--add-dir', QUEUE],
                           capture_output=True, text=True, timeout=280, cwd=os.path.expanduser('~'), env=claude_env())
        out = (r.stdout or '') + (r.stderr or '')
        if 'Not logged in' in out or 'Please run /login' in out:
            raise LookupError(CLAUDE_LOGIN)
        try:
            res = json.loads(r.stdout)
            room = res.get('structured_output') or json.loads(re.search(r'\{.*\}', res.get('result') or '', re.S).group(0))
        except Exception:
            raise LookupError('Claude gave no room back. Try again, or start with an empty stage.')
        if not room.get('things'):
            raise LookupError('Claude could not make out the room in this photo. Start with an empty stage instead.')
        return room
    finally:
        for fp in files:
            try:
                os.remove(fp)
            except OSError:
                pass


HF_DUR = {'seedance_2_5': (4, 30), 'magi_2': (4, 30), 'kling3_0': (3, 15), 'cinematic_studio_video_v2': (3, 12), 'muse_video_2_0': (4, 30)}


def hf_args(job, photo):
    """The tool's params for one job. Same settings table as the animate-photos skill."""
    pro = job.get('mode') == 'pro'
    model = job.get('model') or 'seedance_2_5'
    lo, hi = HF_DUR.get(model, (3, 12))    # Higgsfield's own limits (2026-11-25); it refuses anything outside them
    a = [model, '--prompt', job.get('prompt') or '', '--duration', str(max(lo, min(hi, int(job.get('duration') or 5)))),
         '--aspect_ratio', job.get('aspect') or '9:16']
    pv = os.path.join(QUEUE, job['previz']) if job.get('previz') else None
    # A PREVIZ CLIP (2026-12-17) goes along as the video reference. MAGI-2 refuses a start image beside any
    # reference ("start_image and end_image cannot be combined with reference media"), so there the photo is an
    # image reference; Seedance's omni_reference takes the start image and the clip together.
    # MUSE Video 2.0 (Meta, 2026-12-21) has no start image at all: the photo is an image reference.
    if pv and model == 'magi_2':
        a += ['--image-references', photo, '--video-references', pv]
    elif model == 'muse_video_2_0':
        a += ['--image-references', photo]
    else:
        a += ['--start-image', photo] + (['--video-references', pv] if pv else [])
    if a[0] == 'seedance_2_5':
        res = job.get('resolution') if job.get('resolution') in ('480p', '720p', '1080p', '4k') else ('1080p' if pro else '720p')
        bit = job.get('bitrate') if job.get('bitrate') in ('standard', 'high') else ('high' if pro else 'standard')
        a += ['--mode', 'omni_reference', '--resolution', res, '--bitrate_mode', bit, '--generate_audio', 'true']
    elif a[0] == 'magi_2':                  # one quality: 1080p with its own sound (2.5 credits a second, 2026-11-27)
        a += ['--resolution', '1080p', '--generate_audio', 'true']
    elif a[0] == 'muse_video_2_0':          # one quality: 720p with its own sound, no settings (1 credit a second)
        a += ['--mode', 'generate']
    else:                                   # kling3_0, cinematic_studio_video_v2
        a += ['--mode', 'pro' if pro else 'std', '--sound', 'on']
    return a


def hf(*args, timeout=120):
    if not os.path.exists(HF):
        return 1, "Higgsfield's tool is not installed on this computer (npm i -g @higgsfield/cli)."
    try:
        r = subprocess.run([HF, *args, '--json', '--no-color'], capture_output=True, text=True, timeout=timeout)
    except subprocess.TimeoutExpired:
        return 1, 'Higgsfield did not answer in time.'
    out = (r.stdout or '') + (r.stderr or '')
    if r.returncode and re.search(r'auth login|No workspace|not logged|unauthor', out, re.I):
        return 1, SIGN_IN
    return r.returncode, out.strip()


HF_SEEN = {}                               # id -> result_url, from the last listing; the page only ever names an id


def hf_library(size):
    """The account's finished videos, newest first (`generate list --video`): free, read-only."""
    rc, out = hf('generate', 'list', '--video', '--size', str(size), timeout=60)
    if rc:
        return {'error': 'signin' if out == SIGN_IN else (out[-300:] or 'Higgsfield gave no list.')}
    try:
        rows = json.loads(out)
    except Exception:
        return {'error': 'Higgsfield gave no list.'}
    if isinstance(rows, dict):
        rows = rows.get('items') or rows.get('jobs') or []
    items = []
    for r in rows:
        u = r.get('result_url') or ''
        if r.get('status') != 'completed' or not re.match(r'^https://[^ ]+\.(mp4|mov|webm)(\?|$)', u) or not r.get('id'):
            continue
        p = r.get('params') or {}
        HF_SEEN[r['id']] = u
        items.append({'id': r['id'], 'model': r.get('display_name') or r.get('job_type') or 'Video', 'at': r.get('created_at'),
                      'seconds': p.get('duration'), 'w': p.get('width'), 'h': p.get('height'), 'aspect': p.get('aspect_ratio') or '',
                      'thumb': r.get('thumbnail_url') or '', 'url': u, 'prompt': (p.get('prompt') or '')[:400]})
    return {'items': items, 'more': len(rows) >= size}


def hf_result(out, exts):
    """The finished file's URL from `generate get --json`: result_url, never a URL buried in the
    params (a voice's preview sample is an .mp3 too, and was once downloaded by mistake)."""
    try:
        u = json.loads(out).get('result_url') or ''
    except Exception:
        u = ''
    m = re.search(r'\.(%s)(?:\?|$)' % exts, u)
    return (u, m.group(1)) if m else ('', '')


def hf_run(jp):
    """Create, wait, download. Runs in its own thread; the job file carries the state."""
    def save(**k):
        job = json.load(open(jp)); job.update(k); json.dump(job, open(jp, 'w'), indent=1); return job
    try:
        job = save(started=int(time.time()), port=PORT)
        if job.get('extend') and not job.get('start'):
            job = save(step='extending')
            name, err = ext_run(job)
            if err:
                return save(status='failed', error=err)
            job = save(start=name)
        job = save(step='sending')
        rc, out = hf('generate', 'create', *hf_args(job, os.path.join(QUEUE, job.get('start') or job['photo'])), timeout=300)
        m = re.search(r'[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}', out)
        if rc or not m:
            return save(status='failed', error=(out or 'no job id came back')[-300:])
        save(job_id=m.group(0), step='rendering')
        hf_finish(jp, m.group(0))
    except Exception as e:                   # never leave a clip reading "Generating…" forever
        try:
            save(status='failed', error='%s: %s' % (type(e).__name__, e))
        except Exception:
            pass


def hf_finish(jp, job_id):
    """Wait for Higgsfield's job, then download the clip. Also what a restarted helper runs for a
    clip it left rendering (hf_resume)."""
    def save(**k):
        job = json.load(open(jp)); job.update(k); json.dump(job, open(jp, 'w'), indent=1); return job
    try:
        job = json.load(open(jp))
        hf('generate', 'wait', job_id, '--timeout', '25m', '--interval', '5s', '--quiet', timeout=1600)
        rc, out = hf('generate', 'get', job_id)
        u, _ = hf_result(out, 'mp4|mov|webm')
        if rc or not u:
            return save(status='failed', error=(out or 'no video came back')[-300:])
        save(step='downloading')
        mp4 = os.path.join(QUEUE, job['id'] + '.mp4')
        with urllib.request.urlopen(u, timeout=300) as r, open(mp4, 'wb') as f:
            shutil.copyfileobj(r, f)
        save(status='done', video=job['id'] + '.mp4', done_at=int(time.time()))
    except Exception as e:
        try:
            save(status='failed', error='%s: %s' % (type(e).__name__, e))
        except Exception:
            pass


def hf_resume():
    """A clip left 'working' when this helper stopped (a restart, the Mac sleeping it off) is picked
    up again (2026-11-30, bug: "higgs is already done with the video generation but its not placed
    back in CASV timeline, progress bar is stuck"). One Higgsfield already has (job_id) is waited for
    and downloaded; one stopped before Higgsfield answered is marked failed with a check-first note, so it is not paid twice.
    Only this port's jobs: _animate/ is shared with test helpers."""
    for f in sorted(os.listdir(QUEUE)) if os.path.isdir(QUEUE) else []:
        if not f.endswith('.json'):
            continue
        jp = os.path.join(QUEUE, f)
        try:
            job = json.load(open(jp))
        except Exception:
            continue
        if job.get('status') != 'working' or (job.get('port') or 8794) != PORT:
            continue
        if job.get('job_id'):
            job.update(step='rendering'); json.dump(job, open(jp, 'w'), indent=1)
            threading.Thread(target=hf_finish, args=(jp, job['job_id']), daemon=True).start()
        else:
            job.update(status='failed', error='The Video Studio restarted while this clip was being sent. Check Import from Higgsfield first: if it is there, bring it in from there; if not, press Generate again.')
            json.dump(job, open(jp, 'w'), indent=1)


# ── voiceovers: a script spoken by a chosen voice. Mac voices are free and offline (`say`);
# Higgsfield voices go through the same tool as Generate now (text2speech_v2, ElevenLabs engine)
# and spend credits, so the page prices them first and asks.
MAC_VOICES = ['Samantha', 'Daniel', 'Karen', 'Moira', 'Tessa', 'Rishi']
_voices = {}


def voice_list():
    if not _voices:
        try:
            have = subprocess.run(['say', '-v', '?'], capture_output=True, text=True, timeout=10).stdout
        except Exception:
            have = ''
        _voices['mac'] = [v for v in MAC_VOICES if re.search(r'^%s\s' % v, have, re.M)]
        rc, out = hf('voices', 'list', '--size', '100')
        try:
            items = json.loads(out)
            items = items if isinstance(items, list) else (items.get('items') or items.get('voices') or items.get('data') or [])
            # preview clips are not in the tool's listing; `_animate/voice-previews.json` (id -> gender, url)
            # was saved once from Higgsfield's own voice list. A voice missing from it has no sample.
            try:
                pv = json.load(open(os.path.join(QUEUE, 'voice-previews.json')))
            except Exception:
                pv = {}
            _voices['hf'] = [{'id': v['id'], 'name': v.get('name'), 'type': v.get('voice_type'),
                              'gender': (pv.get(v['id']) or {}).get('gender', ''), 'preview': (pv.get(v['id']) or {}).get('url', '')}
                             for v in items if v.get('status') == 'completed']
        except Exception:
            _voices['hf'] = []
            _voices['note'] = out[-200:] if rc else ''
    return _voices


# VOICEOVER CONTROLS (2026-12-01, by request: "on CASV is there more controls on creating voice over?").
# Higgsfield's ElevenLabs v4 (and v4 Turbo) take stability and similarity, and keep the script's
# [tags] ([warm], [pause] …) for the voice to act on. text2speech_v2 takes only text and voice, so
# its tags are dropped and a pause becomes an ellipsis. The page sends the script already spoken
# as written (its Say it as list applied); captions keep the real spelling.
TTS_V4 = {'v4': 'elevenlabs_v4', 'v4t': 'elevenlabs_v4_turbo'}


def tts_text(text, engine):
    text = str(text or '')[:5000]
    if engine in TTS_V4:
        return text
    text = re.sub(r'\[(long )?pause\]', lambda m: ' … … ' if m.group(1) else ' … ', text, flags=re.I)
    return re.sub(r'\s{2,}', ' ', re.sub(r'\[[a-z][a-z \-]{0,24}\]', '', text, flags=re.I)).strip()


def tts_args(body):
    eng, vid, vt = str(body.get('engine') or 'v2'), str(body.get('voice_id') or ''), str(body.get('voice_type') or 'preset')
    if eng in TTS_V4:
        a = [TTS_V4[eng], '--dialogue', json.dumps([{'text': tts_text(body.get('text'), eng), 'voice_id': vid, 'voice_type': vt}])]
        for k, f in (('stability', 'stability'), ('similarity', 'similarity_boost')):
            try:
                v = float(body.get(k))
            except (TypeError, ValueError):
                continue
            a += ['--' + f, '%.2f' % max(0.0, min(1.0, v))]
        return a
    return ['text2speech_v2', '--prompt', tts_text(body.get('text'), eng), '--variant', 'elevenlabs',
            '--voice_id', vid, '--voice_type', vt]


# ADD PEOPLE TO THIS PHOTO (2026-12-01, by request: people "in the middle of what their doing … dont have all of a
# sudden people appearing from nowhere" and "randomize, not like moving in unison"). A video starts on the exact photo,
# so People: In the scene needs them in the start frame: Nano Banana 2.1 paints them into the photo first, the page shows
# the result as a new photo on the clip, and only then is a video paid for. The user's Extra direction says who and what.
PPL_MODEL = 'nano_banana_2_1'
PPL_PROMPT = ('Add {who} to this photograph, already in the middle of what they are doing: {what}. They look like real '
              'residents who suit the place: relaxed, happy, natural and unposed, each in their own pose and doing something '
              'different, never lined up or mirroring each other. Real proportions and perspective scale for where each one '
              'stands; feet on the ground with contact shadows; matching light direction, colour, grain and focus. Keep them in '
              'the midground or background so they blend in, never covering the view or the architecture. Keep everything else '
              'exactly as it is: framing, architecture, furniture, materials, sky. No text, logos or watermarks.')


def ppl_args(body, photo):
    note = re.sub(r'\s+', ' ', str(body.get('note') or '')).strip()[:300]
    who, what = ('people as described: "%s"' % note, 'as described') if note else \
        ('two to four people', 'chatting, sitting, leaning on a rail, enjoying the view')
    return [PPL_MODEL, '--prompt', PPL_PROMPT.format(who=who, what=what), '--aspect_ratio', 'auto',
            '--resolution', '2k' if body.get('res') != '1k' else '1k', '--image', photo]


def mac_text(text):
    """A Mac voice: [pause] / [long pause] become silences `say` understands; other tags are dropped."""
    text = re.sub(r'\[long pause\]', ' [[slnc 1200]] ', str(text or ''), flags=re.I)
    text = re.sub(r'\[pause\]', ' [[slnc 600]] ', text, flags=re.I)
    return re.sub(r'\s{2,}', ' ', re.sub(r'\[[a-z][a-z \-]{0,24}\]', '', text, flags=re.I)).strip()


def music_args(body):
    """Instrumental music from a description. Sonilo is the cheap one; ElevenLabs Music v2.5 is the
    other. Always instrumental: a voiceover sits on top."""
    model = 'elevenlabs_music_v2_5' if body.get('model') == 'elevenlabs' else 'sonilo_music'
    a = [model, '--prompt', str(body.get('text') or '')[:2000], '--duration', str(int(max(5, min(180, float(body.get('duration') or 30)))))]
    return a + (['--force_instrumental', 'true'] if model.startswith('eleven') else [])


# THE DRIVE PASS (2026-12-01): CASV runs the Drive link itself now. The site's brief sign-in window
# (casv-save.html#auth) hands over a one-hour Google access token; it lives here in memory only, so a
# reload of CASV keeps it, and it is gone when this helper stops. Never written to disk or logged.
DRIVE_PASS = None


class H(SimpleHTTPRequestHandler):
    def __init__(self, *a, **k):
        super().__init__(*a, directory=ROOT, **k)

    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        o = self.headers.get('Origin')
        # CAS (the website or a local copy) reads the outbox, and since 2026-11-17 also generates its
        # video backgrounds through the animate queue and hands CASV a photo (/api/inbox/photo)
        if (self.path.startswith(('/api/outbox/', '/api/animate/', '/api/inbox/photo', '/api/work/'))
                or (self.command in ('POST', 'OPTIONS') and self.path.startswith('/api/drive/token'))) and site_ok(o):   # the site hands the pass over; only CASV reads it back
            self.send_header('Access-Control-Allow-Origin', o)
            self.send_header('Vary', 'Origin')
        super().end_headers()

    def do_OPTIONS(self):                     # the website asking before it reads this computer
        self.send_response(204 if site_ok(self.headers.get('Origin')) else 403)
        self.send_header('Access-Control-Allow-Methods', 'GET, POST, PUT, OPTIONS')
        self.send_header('Access-Control-Allow-Headers', 'Content-Type')
        self.send_header('Access-Control-Allow-Private-Network', 'true')
        self.send_header('Access-Control-Max-Age', '600')
        self.end_headers()

    def _q(self):
        from urllib.parse import urlparse, parse_qs
        return {k: v[0] for k, v in parse_qs(urlparse(self.path).query).items()}

    def _out(self):
        os.makedirs(OUTBOX, exist_ok=True)
        rows = []
        for f in os.listdir(OUTBOX):
            if f.endswith('.json') and not f.endswith('.notes.json'):
                try:
                    rows.append(json.load(open(os.path.join(OUTBOX, f))))
                except Exception:
                    pass
        return sorted(rows, key=lambda r: -r.get('at', 0))

    def do_PUT(self):                         # CASV parks one recorded file: raw bytes, no JSON
        q, n = self._q(), int(self.headers.get('Content-Length') or 0)
        path, back = self.path.split('?')[0], False
        if not re.match(r'^[a-z0-9]{4,16}$', q.get('id', '')):
            return self._json(400, {'error': 'bad request'})
        if path == '/api/convert':                # a video Chrome cannot play (ProRes, often with alpha)
            # CONVERT ON IMPORT (2026-11-26, by request: "i wanted to upload an alpha bg … this browser
            # cannot play 10.mov"). macOS's own avconvert re-encodes it as HEVC with alpha, which Chrome
            # on a Mac plays and draws with its transparency. No ffmpeg needed. Returns the new file.
            if n <= 0 or n > 4096 * 1024 * 1024:
                return self._json(400, {'error': 'bad size'})
            tmp = os.path.join(WORK, 'convert'); os.makedirs(tmp, exist_ok=True)
            src, out = os.path.join(tmp, q['id'] + '.in.mov'), os.path.join(tmp, q['id'] + '.out.mov')
            with open(src, 'wb') as f:
                left = n
                while left > 0:
                    chunk = self.rfile.read(min(left, 1 << 20))
                    if not chunk:
                        break
                    f.write(chunk); left -= len(chunk)
            try:
                if left:
                    return self._json(400, {'error': 'incomplete'})
                # our own converter (casv-convert.swift, AVFoundation only), compiled once into _work/bin.
                # avconvert's alpha preset refuses any file without transparency, so it is not used.
                tool, code = os.path.join(ROOT, '_work', 'bin', 'casv-convert'), os.path.join(ROOT, 'tools', 'video-dev', 'casv-convert.swift')
                if not os.path.exists(tool) or os.path.getmtime(tool) < os.path.getmtime(code):
                    os.makedirs(os.path.dirname(tool), exist_ok=True)
                    c = subprocess.run(['/usr/bin/swiftc', '-O', code, '-o', tool], capture_output=True, text=True, timeout=600)
                    if c.returncode != 0:
                        return self._json(500, {'error': 'The converter could not be built on this Mac (Xcode command line tools needed).'})
                r = subprocess.run([tool, src, out, '2160'], capture_output=True, text=True, timeout=1800)
                if r.returncode != 0 or not os.path.exists(out) or os.path.getsize(out) == 0:
                    return self._json(422, {'error': 'macOS could not convert this file: ' + ((r.stderr or '').strip().splitlines() or ['no reason given'])[-1][:200]})
                alpha = 'alpha' if r.stdout.strip().endswith('alpha') else 'opaque'
                self.send_response(200)
                self.send_header('Content-Type', 'video/quicktime')
                self.send_header('X-CASV-Alpha', alpha)
                self.send_header('Content-Length', str(os.path.getsize(out)))
                self.end_headers()
                with open(out, 'rb') as f:
                    shutil.copyfileobj(f, self.wfile)
                return
            except subprocess.TimeoutExpired:
                return self._json(504, {'error': 'The conversion took longer than 30 minutes.'})
            finally:
                for fp in (src, out):
                    try:
                        os.remove(fp)
                    except OSError:
                        pass
        if path == '/api/listen':                 # hear a voiceover: each word with its time (the Assistant lines texts up on it)
            # LINE UP ON THE VOICE (2026-11-30, by request: "line up the overlay text on the voice over").
            # macOS's own speech recognition on this Mac (casv-listen.swift, SpeechAnalyzer): free, on
            # device, nothing sent anywhere. Compiled once into _work/bin like the converter.
            if n <= 0 or n > 512 * 1024 * 1024:
                return self._json(400, {'error': 'bad size'})
            ext = q.get('ext', 'mp3') if re.match(r'^[a-z0-9]{2,4}$', q.get('ext', '')) else 'mp3'
            tmp = os.path.join(WORK, 'listen'); os.makedirs(tmp, exist_ok=True)
            src = os.path.join(tmp, q['id'] + '.' + ext)
            with open(src, 'wb') as f:
                left = n
                while left > 0:
                    chunk = self.rfile.read(min(left, 1 << 20))
                    if not chunk:
                        break
                    f.write(chunk); left -= len(chunk)
            try:
                if left:
                    return self._json(400, {'error': 'incomplete'})
                tool, code = os.path.join(ROOT, '_work', 'bin', 'casv-listen'), os.path.join(ROOT, 'tools', 'video-dev', 'casv-listen.swift')
                if not os.path.exists(tool) or os.path.getmtime(tool) < os.path.getmtime(code):
                    os.makedirs(os.path.dirname(tool), exist_ok=True)
                    c = subprocess.run(['/usr/bin/swiftc', '-O', '-parse-as-library', code, '-o', tool], capture_output=True, text=True, timeout=600)
                    if c.returncode != 0:
                        return self._json(200, {'error': 'Listening needs macOS 26 or later and Apple\'s command line tools.'})
                loc = q.get('lang') if re.match(r'^[a-z]{2}(-[A-Z]{2})?$', q.get('lang', '')) else 'en-US'
                r = subprocess.run([tool, src, loc], capture_output=True, text=True, timeout=600)
                try:
                    j = json.loads((r.stdout or '').strip().splitlines()[-1])
                except (ValueError, IndexError):
                    j = {'error': 'macOS could not hear this file.'}
                return self._json(200, j)
            except subprocess.TimeoutExpired:
                return self._json(200, {'error': 'Listening took longer than ten minutes.'})
            finally:
                try:
                    os.remove(src)
                except OSError:
                    pass
        if path == '/api/work/media':             # one media file into the working folder
            if n <= 0 or n > 2048 * 1024 * 1024:
                return self._json(400, {'error': 'bad size'})
            os.makedirs(WORK, exist_ok=True)
            dest = os.path.join(WORK, q['id'] + '.bin')
            with open(dest + '.part', 'wb') as f:
                left = n
                while left > 0:
                    chunk = self.rfile.read(min(left, 1 << 20))
                    if not chunk:
                        break
                    f.write(chunk)
                    left -= len(chunk)
            if left:
                os.remove(dest + '.part')
                return self._json(400, {'error': 'incomplete'})
            os.replace(dest + '.part', dest)
            return self._json(200, {'ok': True, 'bytes': n})
        if path == '/api/outbox/back':            # CAS hands a saved project back to this computer
            back = True
        elif path != '/api/outbox/file' or q.get('part') not in PARTS:
            return self._json(400, {'error': 'bad request'})
        if n <= 0 or n > (2048 if back or q.get('part') == 'project' else 600) * 1024 * 1024:
            return self._json(400, {'error': 'bad size'})
        os.makedirs(INBOX if back else OUTBOX, exist_ok=True)
        if back:
            json.dump({'id': q['id'], 'title': (q.get('title') or 'Video')[:80], 'at': int(time.time()), 'bytes': n, 'from': (q.get('from') or '')[:40]},
                      open(os.path.join(INBOX, q['id'] + '.json'), 'w'), indent=1)
        # written beside, then renamed: a reader polling for the file never gets half of it
        dest = os.path.join(INBOX, q['id'] + '.casv') if back else os.path.join(OUTBOX, q['id'] + PARTS[q['part']][0])
        with open(dest + '.part', 'wb') as f:
            left = n
            while left > 0:
                chunk = self.rfile.read(min(left, 1 << 20))
                if not chunk:
                    break
                f.write(chunk)
                left -= len(chunk)
        if left:
            os.remove(dest + '.part')
            return self._json(400, {'error': 'incomplete'})
        os.replace(dest + '.part', dest)
        return self._json(200, {'ok': True, 'bytes': n})

    # ── the animate queue: photos waiting to be turned into video by the animate-photos skill ──
    # One folder, `_animate/` (git-ignored): <id>.json is the job, <id>.jpg the start frame the
    # studio rendered, <id>.mp4 the finished clip the skill downloads. Status lives in the json:
    # queued -> working -> done (or failed) -> placed.
    def _json(self, code, obj):
        out = json.dumps(obj).encode()
        self.send_response(code)
        self.send_header('Content-Type', 'application/json')
        self.send_header('Content-Length', str(len(out)))
        self.end_headers()
        self.wfile.write(out)

    def _jobs(self):
        os.makedirs(QUEUE, exist_ok=True)
        jobs = []
        for f in sorted(os.listdir(QUEUE)):
            if f.endswith('.json'):
                try:
                    jobs.append(json.load(open(os.path.join(QUEUE, f))))
                except Exception:
                    pass
        return jobs

    def do_POST(self):
        path = self.path.split('?')[0]
        n = int(self.headers.get('Content-Length') or 0)
        try:
            body = json.loads(self.rfile.read(n) or b'{}')
        except Exception:
            return self._json(400, {'error': 'bad json'})
        if path == '/api/drive/token':            # the brief sign-in window's one-hour Google pass (memory only)
            global DRIVE_PASS
            at, exp = str(body.get('at') or ''), body.get('exp')
            if not at or not isinstance(exp, (int, float)):
                return self._json(400, {'error': 'bad request'})
            DRIVE_PASS = {'at': at, 'exp': exp, 'base': str(body.get('base') or 'https://www.googleapis.com')}
            return self._json(200, {'ok': True})
        if path == '/api/track':                  # follow a wall or a point through a clip (text motion: tracking)
            # TRACKING (2026-12-08): casv-track.py, run with the OpenCV venv in
            # ~/Library/Application Support/Provident/casv-track (casv-track-install.sh). The page keeps
            # the answer with the text, so a clip is tracked once per place and start.
            wid = str(body.get('id') or '')
            fp = os.path.join(WORK, wid + '.bin')
            box = body.get('box')
            if not re.match(r'^[a-z0-9]{4,16}$', wid) or not os.path.exists(fp) or not (isinstance(box, list) and len(box) == 4):
                return self._json(400, {'error': 'bad request'})
            py = os.path.expanduser('~/Library/Application Support/Provident/casv-track/venv/bin/python')
            if not os.path.exists(py):
                return self._json(503, {'error': 'Tracking needs OpenCV on this Mac: run tools/video-dev/casv-track-install.sh once.'})
            job = {'file': fp, 't0': float(body.get('t0') or 0), 't1': float(body.get('t1') or 0), 'box': [float(v) for v in box], 'stand': bool(body.get('stand'))}
            try:
                r = subprocess.run([py, os.path.join(ROOT, 'tools', 'video-dev', 'casv-track.py')], input=json.dumps(job),
                                   capture_output=True, text=True, timeout=600)
            except subprocess.TimeoutExpired:
                return self._json(504, {'error': 'Tracking took too long.'})
            if r.returncode:
                msg = 'Tracking failed.'
                try:
                    msg = json.loads(r.stderr.strip().splitlines()[-1]).get('error') or msg
                except Exception:
                    pass
                return self._json(422, {'error': msg})
            return self._json(200, json.loads(r.stdout))
        if path == '/api/mograph':                # the voice cut into Downloads and the prompt for Claude
            name = re.sub(r'[^\w .,()–-]+', '', str(body.get('name') or 'Voice'))[:80].strip() or 'Voice'
            if not body.get('wav'):
                return self._json(400, {'error': 'bad request'})
            try:
                os.makedirs(VOICE_DIR, exist_ok=True)
                fname = name + '.wav'
                with open(os.path.join(VOICE_DIR, fname), 'wb') as f:
                    f.write(base64.b64decode(body['wav']))
            except OSError:
                return self._json(200, {'error': 'CASV could not write to Downloads. Allow it in System Settings › Privacy & Security › Files and Folders.'})
            return self._json(200, {'file': fname, 'prompt': mograph_prompt(body, fname)})
        if path == '/api/mograph/copy':           # the prompt onto this Mac's clipboard, when the browser refuses
            subprocess.run(['pbcopy'], input=str(body.get('text') or '')[:20000].encode('utf-8'), env=dict(os.environ, LANG='en_US.UTF-8'))
            return self._json(200, {'ok': True})
        if path == '/api/mograph/show':           # show the voice cut in Finder, to drag into Claude
            fp = os.path.join(VOICE_DIR, os.path.basename(str(body.get('file') or '')))
            if not os.path.isfile(fp):
                return self._json(200, {'error': 'The voice file is not in Downloads › CASV voice any more.'})
            subprocess.run(['open', '-R', fp])
            return self._json(200, {'ok': True})
        if path == '/api/assist':                 # the Assistant: an instruction in, the bot's edit steps out
            try:
                q = assist_prompt(body)
                w = assist_grok(q) if body.get('engine') == 'grok' else assist_claude(q)
                ops = [o for o in (w.get('ops') or []) if isinstance(o, dict) and o.get('op')][:80]
                return self._json(200, {'said': str(w.get('said') or '')[:600], 'ops': ops})
            except LookupError as e:
                return self._json(200, {'error': str(e)})
            except subprocess.TimeoutExpired:
                return self._json(200, {'error': 'The assistant took longer than five minutes. Try a smaller instruction.'})
        if path == '/api/previz/room':            # Previz: the photo in, its block model out
            if not re.match(r'^[a-z0-9]{6,40}$', str(body.get('id') or '')):
                return self._json(400, {'error': 'bad request'})
            os.makedirs(QUEUE, exist_ok=True)
            try:
                return self._json(200, {'room': pv_room(body, body['id'])})
            except LookupError as e:
                return self._json(200, {'error': str(e)})
            except subprocess.TimeoutExpired:
                return self._json(200, {'error': 'Claude took longer than four and a half minutes. Try again, or start with an empty stage.'})
        if path == '/api/work/state':             # one small thing the page used to keep in the browser
            key = body.get('key')
            if key not in WORK_KEYS or not isinstance(body.get('value'), (str, type(None))):
                return self._json(400, {'error': 'bad request'})
            with WORK_LOCK:
                st = work_state()
                if body.get('value') is None:
                    st.pop(key, None)
                else:
                    st[key] = body['value']
                work_write('state.json', st)
            return self._json(200, {'ok': True})
        if path == '/api/work/aside':             # out of the library, kept: moved to _work/<port>-removed (2026-12-01)
            wid = str(body.get('id') or '')
            if not re.match(r'^[a-z0-9]{4,16}$', wid):
                return self._json(400, {'error': 'bad id'})
            gone = WORK + '-removed'
            os.makedirs(gone, exist_ok=True)
            for ext in ('.bin', '.json', '.fg.png'):
                try:
                    os.replace(os.path.join(WORK, wid + ext), os.path.join(gone, wid + ext))
                except OSError:
                    pass
            return self._json(200, {'ok': True})
        if path in ('/api/work/meta', '/api/work/del'):
            wid = str(body.get('id') or '')
            if not re.match(r'^[a-z0-9]{4,16}$', wid):
                return self._json(400, {'error': 'bad id'})
            if path.endswith('del'):
                for ext in ('.bin', '.json', '.fg.png'):
                    try:
                        os.remove(os.path.join(WORK, wid + ext))
                    except OSError:
                        pass
                return self._json(200, {'ok': True})
            if not isinstance(body.get('meta'), dict):
                return self._json(400, {'error': 'bad request'})
            meta = dict(body['meta'], id=wid)
            # the Drive link writes a file's Drive id and name; the Video Studio rewrites the record
            # without them, so they are kept (2026-11-27)
            try:
                old = json.load(open(os.path.join(WORK, wid + '.json')))
                for k in ('gid', 'gname'):
                    if k not in meta and old.get(k):
                        meta[k] = old[k]
            except Exception:
                pass
            work_write(wid + '.json', meta)
            return self._json(200, {'ok': True})
        jid = str(body.get('id') or '')
        if not re.match(r'^[a-z0-9]{4,16}$', jid):
            return self._json(400, {'error': 'bad id'})
        if path == '/api/inbox/done':             # the studio opened (or declined) a project handed back
            for ext in ('.json', '.casv'):
                try:
                    os.remove(os.path.join(INBOX, jid + ext))
                except OSError:
                    pass
            return self._json(200, {'ok': True})
        if path == '/api/inbox/photo':            # CAS's Edit in CASV: the photo a new video starts with
            m = re.match(r'^data:image/jpeg;base64,(.+)$', body.get('photo') or '', re.S)
            if not m:
                return self._json(400, {'error': 'photo must be a JPEG data URL'})
            os.makedirs(INBOX, exist_ok=True)
            open(os.path.join(INBOX, jid + '.jpg'), 'wb').write(base64.b64decode(m.group(1)))
            return self._json(200, {'ok': True})
        if path == '/api/outbox/meta':            # the record for a parked video, written last
            os.makedirs(OUTBOX, exist_ok=True)
            rec = {k: body.get(k) for k in ('id', 'title', 'dur', 'sizes', 'project')}
            rec['at'] = int(time.time())
            json.dump(rec, open(os.path.join(OUTBOX, jid + '.json'), 'w'), indent=1)
            return self._json(200, {'ok': True})
        if path == '/api/outbox/notes':           # CAS hands the reviewers' timeline comments back
            os.makedirs(OUTBOX, exist_ok=True)
            json.dump({'id': jid, 'notes': body.get('notes') or [], 'at': int(time.time())}, open(os.path.join(OUTBOX, jid + '.notes.json'), 'w'), indent=1)
            return self._json(200, {'ok': True})
        os.makedirs(QUEUE, exist_ok=True)
        jp = os.path.join(QUEUE, jid + '.json')
        if path == '/api/animate/job':
            m = re.match(r'^data:image/jpeg;base64,(.+)$', body.get('photo') or '', re.S)
            if not m:
                return self._json(400, {'error': 'photo must be a JPEG data URL'})
            pv = None
            if body.get('previz'):
                v = re.match(r'^data:video/mp4(?:;[^,]*)?;base64,(.+)$', body.get('previz'), re.S)
                if not v:
                    return self._json(400, {'error': 'The previz clip must be an MP4.'})
                if body.get('model') not in PV_MODELS:
                    return self._json(200, {'error': 'Only MAGI-2 and Seedance 2.5 can follow a previz. Choose one of them.'})
                pv = jid + '.previz.mp4'
                with open(os.path.join(QUEUE, pv), 'wb') as f:
                    f.write(base64.b64decode(v.group(1)))
            open(os.path.join(QUEUE, jid + '.jpg'), 'wb').write(base64.b64decode(m.group(1)))
            # kind 'describe' (CASV, 2026-11-19): no video, only a prompt Claude writes from the photo
            # (status describe -> described); `read` on a video job asks Claude to write it first
            job = {k: body.get(k) for k in ('id', 'name', 'move', 'move_phrase', 'prompt', 'duration', 'resolution', 'bitrate', 'aspect', 'mode', 'model', 'note', 'people', 'pmode', 'sig', 'read', 'kind', 'extend', 'ext', 'clip')}
            if job.get('extend'):                    # the same words /animate-photos sends to Nano Banana
                job['extend_prompt'] = EXT_PROMPT.format(aspect=job.get('aspect') or '9:16')
            if pv:
                job['previz'] = pv
            job = {k: v for k, v in job.items() if v is not None}
            job.update(status='describe' if job.get('kind') == 'describe' else 'queued', photo=jid + '.jpg', at=int(time.time()))
            json.dump(job, open(jp, 'w'), indent=1)
            if job['status'] == 'describe':          # written now, not when /animate-photos next runs
                threading.Thread(target=desc_run, args=(jp,), daemon=True).start()
            return self._json(200, job)
        if path == '/api/music/cost':
            rc, out = hf('generate', 'cost', *music_args(body))
            m = re.search(r'"credits(?:_exact)?"\s*:\s*([0-9.]+)', out)
            if rc or not m:
                return self._json(200, {'error': out[-300:] or 'Higgsfield gave no price.'})
            return self._json(200, {'credits': float(m.group(1))})
        if path == '/api/music/make':
            if not str(body.get('text') or '').strip():
                return self._json(200, {'error': 'Describe the music first.'})
            rc, out = hf('generate', 'create', *music_args(body), timeout=180)
            m = re.search(r'[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}', out)
            if rc or not m:
                return self._json(200, {'error': (out or 'no job id came back')[-300:]})
            hf('generate', 'wait', m.group(0), '--timeout', '8m', '--interval', '4s', '--quiet', timeout=520)
            rc, out = hf('generate', 'get', m.group(0))
            u, ext = hf_result(out, 'mp3|wav|m4a|ogg')
            if rc or not u:
                return self._json(200, {'error': (out or 'no audio came back')[-300:]})
            name = jid + '.' + ext
            with urllib.request.urlopen(u, timeout=180) as r, open(os.path.join(QUEUE, name), 'wb') as f:
                shutil.copyfileobj(r, f)
            return self._json(200, {'file': name})
        if path == '/api/voice/cost':
            rc, out = hf('generate', 'cost', *tts_args(body))
            m = re.search(r'"credits(?:_exact)?"\s*:\s*([0-9.]+)', out)
            if rc or not m:
                return self._json(200, {'error': out[-300:] or 'Higgsfield gave no price.'})
            return self._json(200, {'credits': float(m.group(1))})
        if path in ('/api/people/cost', '/api/people/make'):
            data = str(body.get('image') or '')
            if not re.match(r'^[a-z0-9]{6,40}$', jid) or ',' not in data:
                return self._json(400, {'error': 'bad request'})
            photo = os.path.join(QUEUE, jid + '-src.jpg')
            with open(photo, 'wb') as f:
                f.write(base64.b64decode(data.split(',', 1)[1]))
            if path.endswith('cost'):
                rc, out = hf('generate', 'cost', *ppl_args(body, photo))
                m = re.search(r'"credits(?:_exact)?"\s*:\s*([0-9.]+)', out)
                return self._json(200, {'credits': float(m.group(1))} if not rc and m else {'error': out[-300:] or 'Higgsfield gave no price.'})
            rc, out = hf('generate', 'create', *ppl_args(body, photo), timeout=300)
            m = re.search(r'[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}', out)
            if rc or not m:
                return self._json(200, {'error': (out or 'no job id came back')[-300:]})
            hf('generate', 'wait', m.group(0), '--timeout', '8m', '--interval', '3s', '--quiet', timeout=520)
            rc, out = hf('generate', 'get', m.group(0))
            u, ext = hf_result(out, 'png|jpg|jpeg|webp')
            if rc or not u:
                return self._json(200, {'error': (out or 'no picture came back')[-300:]})
            name = jid + '-people.' + ext
            with urllib.request.urlopen(u, timeout=120) as r, open(os.path.join(QUEUE, name), 'wb') as f:
                shutil.copyfileobj(r, f)
            return self._json(200, {'file': name})
        if path == '/api/voice/make':
            text = str(body.get('text') or '').strip()[:5000]
            if not text:
                return self._json(200, {'error': 'There is no script to speak.'})
            if body.get('mac'):
                if body['mac'] not in MAC_VOICES:
                    return self._json(200, {'error': 'That Mac voice is not available.'})
                out = os.path.join(QUEUE, jid + '.wav')
                wpm = int(body.get('wpm') or 0)
                r = subprocess.run(['say', '-v', body['mac']] + (['-r', str(max(90, min(320, wpm)))] if wpm else []) + ['--data-format=LEI16@44100', '-o', out, mac_text(text)], capture_output=True, text=True, timeout=120)
                if r.returncode or not os.path.exists(out):
                    return self._json(200, {'error': (r.stderr or 'The Mac voice failed.')[-200:]})
                return self._json(200, {'file': jid + '.wav'})
            rc, out = hf('generate', 'create', *tts_args(body), timeout=180)
            m = re.search(r'[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}', out)
            if rc or not m:
                return self._json(200, {'error': (out or 'no job id came back')[-300:]})
            hf('generate', 'wait', m.group(0), '--timeout', '5m', '--interval', '3s', '--quiet', timeout=330)
            rc, out = hf('generate', 'get', m.group(0))
            u, ext = hf_result(out, 'mp3|wav|m4a|ogg')
            if rc or not u:
                return self._json(200, {'error': (out or 'no audio came back')[-300:]})
            name = jid + '.' + ext
            with urllib.request.urlopen(u, timeout=120) as r, open(os.path.join(QUEUE, name), 'wb') as f:
                shutil.copyfileobj(r, f)
            return self._json(200, {'file': name})
        if path in ('/api/animate/cost', '/api/animate/run') and os.path.exists(jp):
            job = json.load(open(jp))
            if job.get('status') != 'queued':
                return self._json(200, {'error': 'That job is already %s.' % job.get('status')})
            if path.endswith('cost'):
                rc, out = hf('generate', 'cost', *hf_args(job, os.path.join(QUEUE, job['photo'])))
                m = re.search(r'"credits(?:_exact)?"\s*:\s*([0-9.]+)', out) or re.search(r'([0-9]+(?:\.[0-9]+)?)\s*credits', out, re.I)
                if rc or not m:
                    return self._json(200, {'error': out[-300:] or 'Higgsfield gave no price.'})
                credits = float(m.group(1))
                if job.get('extend'):                # the extension is priced and shown in the same total
                    rc, out = hf('generate', 'cost', *ext_args(job, os.path.join(QUEUE, job['photo'])))
                    m = re.search(r'"credits(?:_exact)?"\s*:\s*([0-9.]+)', out)
                    if rc or not m:
                        return self._json(200, {'error': out[-300:] or 'Higgsfield gave no price for the extension.'})
                    credits += float(m.group(1))
                return self._json(200, {'id': jid, 'credits': round(credits, 2)})
            job['status'] = 'working'
            json.dump(job, open(jp, 'w'), indent=1)
            threading.Thread(target=hf_run, args=(jp,), daemon=True).start()
            return self._json(200, job)
        if path in ('/api/animate/placed', '/api/animate/cancel') and os.path.exists(jp):
            if path.endswith('cancel'):
                for f in glob.glob(os.path.join(QUEUE, jid + '.*')):     # .json .jpg .mp4 and the extension's files
                    try:
                        os.remove(f)
                    except OSError:
                        pass
                return self._json(200, {'id': jid, 'status': 'cancelled'})
            job = json.load(open(jp))
            job['status'] = 'placed'
            json.dump(job, open(jp, 'w'), indent=1)
            return self._json(200, job)
        return self._json(404, {'error': 'not found'})

    def do_GET(self):
        # CLAUDE MOTION (2026-11-26, by request): a CM film's link holds no file; its Export saves one
        # into Downloads. The page asks for video files that landed there since it opened the film
        # (/api/cm/wait?since=<epoch s>) and then fetches the one it picked (/api/cm/file?name=).
        # Only video files directly in ~/Downloads, by plain name. macOS asks once to allow Downloads.
        if self.path.split('?')[0] == '/api/drive/token':      # CASV after a reload, within the hour (same origin only)
            ok = DRIVE_PASS and DRIVE_PASS['exp'] > time.time() * 1000 + 60000
            return self._json(200, DRIVE_PASS if ok else {})
        if self.path.split('?')[0] == '/api/assist/status':    # which assistants this Mac can run
            return self._json(200, {'claude': bool(claude_bin()), 'grok': bool(grok_key())})
        if self.path.split('?')[0] in ('/api/cm/wait', '/api/cm/file'):
            dl = os.path.expanduser('~/Downloads'); q = self._q()
            try:
                names = os.listdir(dl)
            except PermissionError:
                return self._json(403, {'error': 'CASV may not look in Downloads yet. Allow it in System Settings › Privacy & Security › Files and Folders (Python › Downloads Folder), or drop the exported file here.'})
            vid = lambda n: re.search(r'\.(mov|mp4|m4v|webm)$', n, re.I) and not n.startswith('.')
            if self.path.split('?')[0] == '/api/cm/wait':
                try:
                    since = float(q.get('since') or 0)
                except ValueError:
                    since = 0
                busy = any(re.search(r'\.(crdownload|download|part)$', n) for n in names)
                rows = []
                for n in names:
                    fp = os.path.join(dl, n)
                    if vid(n) and os.path.isfile(fp) and os.path.getmtime(fp) >= since - 2:
                        rows.append({'name': n, 'size': os.path.getsize(fp), 'mtime': os.path.getmtime(fp)})
                rows.sort(key=lambda r: -r['mtime'])
                return self._json(200, {'files': rows, 'busy': busy})
            n = q.get('name', '')
            fp = os.path.join(dl, n)
            if not n or os.path.basename(n) != n or not vid(n) or not os.path.isfile(fp):
                return self._json(404, {'error': 'not found'})
            self.send_response(200)
            self.send_header('Content-Type', 'video/webm' if n.lower().endswith('.webm') else 'video/mp4' if re.search(r'\.(mp4|m4v)$', n, re.I) else 'video/quicktime')
            self.send_header('Content-Length', str(os.path.getsize(fp)))
            self.end_headers()
            with open(fp, 'rb') as f:
                shutil.copyfileobj(f, self.wfile)
            return
        if self.path.split('?')[0] == '/api/voice/list':
            return self._json(200, voice_list())
        if self.path.split('?')[0] == '/api/hf/list':            # the Higgsfield library pop-up
            try:
                size = max(1, min(120, int(self._q().get('size') or 24)))
            except ValueError:
                size = 24
            return self._json(200, hf_library(size))
        if self.path.split('?')[0] == '/api/hf/file':            # one listed video, fetched here so the page gets it same-origin
            hid = self._q().get('id', '')
            u = HF_SEEN.get(hid) if re.match(r'^[0-9a-f-]{36}$', hid) else None
            if not u:
                return self._json(404, {'error': 'not found'})
            ext = re.search(r'\.(mp4|mov|webm)(\?|$)', u).group(1)
            try:
                with urllib.request.urlopen(u, timeout=300) as r:
                    data = r.read()
            except Exception as e:
                return self._json(502, {'error': '%s: %s' % (type(e).__name__, e)})
            self.send_response(200)
            self.send_header('Content-Type', {'mp4': 'video/mp4', 'mov': 'video/quicktime', 'webm': 'video/webm'}[ext])
            self.send_header('Content-Length', str(len(data)))
            self.end_headers()
            self.wfile.write(data)
            return
        if self.path.split('?')[0] == '/api/animate/jobs':
            return self._json(200, {'jobs': self._jobs()})
        path = self.path.split('?')[0]
        if path in ('/api/animate/file', '/api/inbox/photo'):   # a finished clip for CAS; CAS's photo for the page
            q = self._q()
            fp = os.path.join(QUEUE, q.get('id', '') + '.mp4') if path.endswith('file') else os.path.join(INBOX, q.get('id', '') + '.jpg')
            if not re.match(r'^[a-z0-9]{4,16}$', q.get('id', '')) or not os.path.exists(fp):
                return self._json(404, {'error': 'not found'})
            self.send_response(200)
            self.send_header('Content-Type', 'video/mp4' if path.endswith('file') else 'image/jpeg')
            self.send_header('Content-Length', str(os.path.getsize(fp)))
            self.end_headers()
            with open(fp, 'rb') as f:
                shutil.copyfileobj(f, self.wfile)
            return
        if path == '/api/work/state':
            return self._json(200, {'state': work_state()})
        if path == '/api/work/matte':             # a photo's foreground, cut out once and kept beside it
            # PARALLAX (2026-12-08, text motion): the text goes between a photo's background and its
            # foreground. The foreground is the rembg cut-out service's PNG (login item on 7311, see
            # docs/notes/architecture.md), asked for once per photo and kept as <id>.fg.png in the
            # working folder. The service is a capability: off, the page draws the text on top.
            q = self._q()
            wid = q.get('id', '')
            fp = os.path.join(WORK, wid + '.bin')
            if not re.match(r'^[a-z0-9]{4,16}$', wid) or not os.path.exists(fp):
                return self._json(404, {'error': 'not found'})
            fg = os.path.join(WORK, wid + '.fg.png')
            if not os.path.exists(fg):
                # no local 'import urllib' here: it makes urllib local to all of do_GET and breaks /api/hf/file
                try:
                    with open(fp, 'rb') as f:
                        req = urllib.request.Request('http://127.0.0.1:7311/cutout', data=f.read(), method='POST',
                                                     headers={'Content-Type': 'application/octet-stream'})
                    with urllib.request.urlopen(req, timeout=180) as r:
                        png = r.read()
                except urllib.error.HTTPError as e:
                    try:
                        msg = json.loads(e.read()).get('error') or str(e)
                    except Exception:
                        msg = str(e)
                    return self._json(422 if e.code == 422 else 503, {'error': msg})
                except Exception:
                    return self._json(503, {'error': 'The cut-out service is not running on this Mac (tools/rembg/install.sh).'})
                with open(fg + '.part', 'wb') as f:
                    f.write(png)
                os.replace(fg + '.part', fg)
            self.send_response(200)
            self.send_header('Content-Type', 'image/png')
            self.send_header('Content-Length', str(os.path.getsize(fg)))
            self.end_headers()
            with open(fg, 'rb') as f:
                shutil.copyfileobj(f, self.wfile)
            return
        if path == '/api/work/list':              # every media file in the working folder, with its facts
            rows = []
            for f in sorted(os.listdir(WORK)) if os.path.isdir(WORK) else []:
                if f.endswith('.json') and f != 'state.json' and os.path.exists(os.path.join(WORK, f[:-5] + '.bin')):
                    try:
                        m = json.load(open(os.path.join(WORK, f)))
                        m['size'] = os.path.getsize(os.path.join(WORK, f[:-5] + '.bin'))
                        m['mtime'] = os.path.getmtime(os.path.join(WORK, f[:-5] + '.bin'))
                        rows.append(m)
                    except Exception:
                        pass
            return self._json(200, {'media': rows})
        if path == '/api/work/media':
            q = self._q()
            fp = os.path.join(WORK, q.get('id', '') + '.bin')
            if not re.match(r'^[a-z0-9]{4,16}$', q.get('id', '')) or not os.path.exists(fp):
                return self._json(404, {'error': 'not found'})
            ctype = 'application/octet-stream'
            try:
                ctype = json.load(open(fp[:-4] + '.json')).get('type') or ctype
            except Exception:
                pass
            self.send_response(200)
            self.send_header('Content-Type', ctype if re.match(r'^[\w.+-]+/[\w.+-]+$', ctype) else 'application/octet-stream')
            self.send_header('Content-Length', str(os.path.getsize(fp)))
            self.end_headers()
            with open(fp, 'rb') as f:
                shutil.copyfileobj(f, self.wfile)
            return
        if path == '/api/outbox/list':
            return self._json(200, {'videos': self._out()})
        if path == '/api/inbox/list':
            rows = []
            if os.path.isdir(INBOX):
                for f in os.listdir(INBOX):
                    if f.endswith('.json') and os.path.exists(os.path.join(INBOX, f[:-5] + '.casv')):
                        try:
                            rows.append(json.load(open(os.path.join(INBOX, f))))
                        except Exception:
                            pass
            return self._json(200, {'projects': sorted(rows, key=lambda r: -r.get('at', 0))})
        if path == '/api/inbox/file':
            q = self._q()
            fp = os.path.join(INBOX, q.get('id', '') + '.casv')
            if not re.match(r'^[a-z0-9]{4,16}$', q.get('id', '')) or not os.path.exists(fp):
                return self._json(404, {'error': 'not found'})
            self.send_response(200)
            self.send_header('Content-Type', 'application/octet-stream')
            self.send_header('Content-Length', str(os.path.getsize(fp)))
            self.end_headers()
            with open(fp, 'rb') as f:
                while True:
                    chunk = f.read(1 << 20)
                    if not chunk:
                        break
                    self.wfile.write(chunk)
            return
        if path == '/api/outbox/notes':
            q = self._q()
            fp = os.path.join(OUTBOX, q.get('id', '') + '.notes.json')
            if not re.match(r'^[a-z0-9]{4,16}$', q.get('id', '')) or not os.path.exists(fp):
                return self._json(200, {'notes': []})
            return self._json(200, json.load(open(fp)))
        if path == '/api/outbox/file':
            q = self._q()
            if not re.match(r'^[a-z0-9]{4,16}$', q.get('id', '')) or q.get('part') not in PARTS:
                return self._json(400, {'error': 'bad request'})
            fp = os.path.join(OUTBOX, q['id'] + PARTS[q['part']][0])
            if not os.path.exists(fp):
                return self._json(404, {'error': 'not found'})
            self.send_response(200)
            self.send_header('Content-Type', PARTS[q['part']][1])
            self.send_header('Content-Length', str(os.path.getsize(fp)))
            self.end_headers()
            with open(fp, 'rb') as f:
                while True:
                    chunk = f.read(1 << 20)
                    if not chunk:
                        break
                    self.wfile.write(chunk)
            return
        if self.path in ('/', '/index.html'):
            self.send_response(302)
            self.send_header('Location', '/Provident%20Video%20Studio.html')
            self.end_headers()
            return
        super().do_GET()


if __name__ == '__main__':
    if '--grok-key' in sys.argv:              # keep an xAI API key on this Mac for the Assistant's Grok (never in the repo)
        import getpass
        k = getpass.getpass('Paste the xAI API key (it is not shown), then Return: ').strip()
        if not k:
            sys.exit('Nothing saved.')
        os.makedirs(os.path.dirname(GROK_KEY), exist_ok=True)
        with open(GROK_KEY, 'w') as fh:
            fh.write(k)
        os.chmod(GROK_KEY, 0o600)
        sys.exit('Saved for this Mac. The Assistant can use Grok now.')
    if '--claude-login' in sys.argv:          # sign Claude Code in once, so the studio can write prompts from photos
        cb = claude_bin()
        sys.exit(subprocess.call([cb, 'auth', 'login'], env=claude_env()) if cb else 'Claude Code is not on this computer.')
    if '--merge-ext' in sys.argv:             # /animate-photos: paste the photo back over Nano Banana's frame
        i = sys.argv.index('--merge-ext')
        padded, painted, y, h, out = sys.argv[i + 1:i + 6]
        print('merged' if ext_merge(padded, painted, int(y), int(h), out) else 'used as it came (no Pillow, or no band)')
        sys.exit(0)
    print('Video Studio on http://localhost:%d/' % PORT, flush=True)
    hf_resume()
    # a page opens more connections at once than the default queue of 5 holds: the rest were
    # reset, and about one load in ten came up without its scripts
    ThreadingHTTPServer.request_queue_size = 128
    ThreadingHTTPServer(('127.0.0.1', PORT), H).serve_forever()
