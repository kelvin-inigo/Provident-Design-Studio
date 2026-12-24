"""ADD PEOPLE TO A PHOTO: the one prompt, used by CASV (tools/video-dev/serve.py, Add people to this photo)
and by CAS (tools/genfill/serve.py, Add people). Written for CASV on 2026-12-01; shared since 2026-12-24.
Change the wording here and both studios follow (CASV after its server restarts, CAS after install.sh)."""
import re

PPL_MODEL = 'nano_banana_2_1'
PPL_PROMPT = ('Add {who} to this photograph, already in the middle of what they are doing: {what}. They look like real '
              'residents who suit the place: relaxed, happy, natural and unposed, each in their own pose and doing something '
              'different, never lined up or mirroring each other. Real proportions and perspective scale for where each one '
              'stands; feet on the ground with contact shadows; matching light direction, colour, grain and focus. Keep them in '
              'the midground or background so they blend in, never covering the view or the architecture. Everyone added is an '
              'ordinary, anonymous person: never a celebrity, a public figure or anyone recognisable. Anyone already in the '
              'photograph stays exactly as they are: same face, hair, body, clothing, pose and place. Keep everything else '
              'exactly as it is: framing, architecture, furniture, materials, sky. No text, logos or watermarks.')


def ppl_args(note, photo, res='2k', aspect='auto', here=0):
    """The Higgsfield command's arguments. `note` is the designer's own who and what (empty: two to four people);
    `here`, how many people are known to be in the photo already."""
    note = re.sub(r'\s+', ' ', str(note or '')).strip()[:300]
    who, what = ('people as described: "%s"' % note, 'as described') if note else \
        ('two to four people', 'chatting, sitting, leaning on a rail, enjoying the view')
    text = PPL_PROMPT.format(who=who, what=what)
    if here:
        text += (' There are already people in this photograph. Do not move, replace, restyle or remove any of them: put the new '
                 'people only in empty spots, well clear of everyone already there.')
    return [PPL_MODEL, '--prompt', text, '--aspect_ratio', aspect,
            '--resolution', '1k' if res == '1k' else '2k', '--image', photo]
