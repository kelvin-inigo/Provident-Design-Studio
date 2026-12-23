/* Provident Video Studio — PROTOTYPE (branch video-studio, local only).
   A small timeline editor: a magnetic Video track that is cut and trimmed, free Music and
   Sound tracks, a Text track whose overlays follow OPS's Reel thumbnail type (headline scale on
   the minor third, tracked-caps eyebrow, a wash under the copy only), a Logos track, and the
   CAS co-brand lockup: provident. | partner, laid out with StudioBase.CO's ratios from the
   partner mark's INK box.

   Canvas and chrome are separate systems here too: everything painted on the canvas reads ART;
   the chrome reads the kit's --ps-* tokens. */
(function () {
  'use strict';
  const $ = (s, r) => (r || document).querySelector(s);
  const IC = window.providentVideoIcons || {};
  const ico = n => '<i class="vs-i"><svg viewBox="0 -960 960 960" aria-hidden="true"><path d="' + (IC[n] || '') + '"/></svg></i>';
  // the few icons the Material file does not carry, drawn on a 24 grid at the same weight
  const ICS = {
    keyboard: '<rect x="3" y="6" width="18" height="12" rx="2.5"/><path d="M7 10h.01M10.3 10h.01M13.7 10h.01M17 10h.01M7 14h.01M17 14h.01M10 14h4"/>',
    add_box: '<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M12 8.5v7M8.5 12h7"/>',
    folder: '<path d="M3.5 8V6.5a2 2 0 0 1 2-2h3.6l2 2.2h7.4a2 2 0 0 1 2 2V17.5a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z"/><path d="M3.5 10h17"/>',
    up: '<path d="m6.5 14.5 5.5-5.5 5.5 5.5"/>',
    down: '<path d="m6.5 9.5 5.5 5.5 5.5-5.5"/>',
    flag: '<path d="M6 20.5V4.5"/><path d="M6 5.5h11l-2.2 3.5 2.2 3.5H6"/>',
    timer: '<circle cx="12" cy="13.5" r="7"/><path d="M12 10v3.5l2.2 2.2"/><path d="M9.5 3.5h5"/>',
    search: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4 4"/>',
    star: '<path d="m12 3.8 2.5 5.1 5.6.8-4 4 .9 5.6-5-2.7-5 2.7.9-5.6-4-4 5.6-.8z"/>',
    folder: '<path d="M3.5 7.5a2 2 0 0 1 2-2h4l2 2.2h7a2 2 0 0 1 2 2v7.8a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z"/>',
    folder_add: '<path d="M3.5 7.5a2 2 0 0 1 2-2h4l2 2.2h7a2 2 0 0 1 2 2v7.8a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z"/><path d="M12 11.3v5M9.5 13.8h5"/>',
    more: '<circle cx="6" cy="12" r="1.2" fill="currentColor"/><circle cx="12" cy="12" r="1.2" fill="currentColor"/><circle cx="18" cy="12" r="1.2" fill="currentColor"/>',
    grid: '<rect x="4.5" y="4.5" width="6" height="6" rx="1.5"/><rect x="13.5" y="4.5" width="6" height="6" rx="1.5"/><rect x="4.5" y="13.5" width="6" height="6" rx="1.5"/><rect x="13.5" y="13.5" width="6" height="6" rx="1.5"/>',
    list: '<path d="M9 7h11M9 12h11M9 17h11M4.5 7h.01M4.5 12h.01M4.5 17h.01"/>',
    edit: '<path d="m5 19 1-4L16.5 4.5l3 3L9 18z"/>',
    script: '<path d="M7 3.5h7.5l3.5 3.5v13.5H7z"/><path d="M14.5 3.5V7H18M9.8 11h5.4M9.8 14h5.4M9.8 17h3.4"/>',
    trim: '<path d="M9 5H6.5v14H9M15 5h2.5v14H15"/><path d="M3.5 12h3M17.5 12h3"/>',
    ripple: '<rect x="3.5" y="7.5" width="5" height="9" rx="1.2"/><rect x="15.5" y="7.5" width="5" height="9" rx="1.2"/><path d="m10.5 12h3M12.4 10.3l1.7 1.7-1.7 1.7"/>',
    focus: '<path d="M4 8.5v-3A1.5 1.5 0 0 1 5.5 4h3M15.5 4h3A1.5 1.5 0 0 1 20 5.5v3M20 15.5v3a1.5 1.5 0 0 1-1.5 1.5h-3M8.5 20h-3A1.5 1.5 0 0 1 4 18.5v-3"/><rect x="9" y="7" width="6" height="10" rx="1.2"/>'
  };
  const sico = n => '<i class="vs-i vs-is"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (ICS[n] || '') + '</svg></i>';
  const CHEV = '<svg class="vs-chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';
  // a section head: the title, and what it holds in the quiet ink beside it
  const H = (t, meta) => '<div class="vs-h"><b>' + t + '</b>' + (meta ? '<s>' + meta + '</s>' : '') + '</div>';
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const uid = () => Math.random().toString(36).slice(2, 9);
  const ease = p => 1 - Math.pow(1 - clamp(p, 0, 1), 3);

  // ── ARTWORK constants (never a chrome token) ─────────────────────────────────────────
  const ART = {
    ink: '#FFFFFF', navy: '#1A2942', brass: '#B0905C', ground: '#0A0B0D', wash: '26,41,66',   // the wash is the brand navy
    font: "'Google Sans Flex', system-ui, sans-serif",
    logoPx: 41, logoTrack: .04,               // the wordmark, as on the Reel thumbnail
    headTrack: -.046, headLead: 158 / 168,    // RCV.headTrack / RCV.headLead
    // 2026-11-13, by request: the thumbnail's leading is too tight on a wrapped headline at the smaller
    // sizes. Per text (`lead`); unset = Normal at Small and Medium, Tight (the thumbnail's) above.
    leads: { tight: 158 / 168, normal: 1.1, open: 1.26 },
    // 2026-11-13, by request: Small was too big. Now steps of the x1.2 scale (59.7, 86, 123.8), with
    // the Reel thumbnail's 168 kept as the top size. Was 116.7 / 140 / 168 / 201.6.
    sizes: { Small: 59.7, Medium: 86, Large: 123.8, Jumbo: 168 },
    order: ['Small', 'Medium', 'Large', 'Jumbo'],
    eyebrow: 28.8, sub: 41.5,                 // steps of the x1.2 scale from the 24px floor
    maxBlock: .42                             // copy covers at most ~40% of the canvas
  };
  ART.fontHead = ART.font; ART.eyeTrack = .1; ART.look = null;   // the look's headline face and eyebrow tracking (Unbranded)
  const ART0 = Object.assign({}, ART);
  // StudioBase.CO — the co-brand lockup as multiples of the wordmark size
  const CO = { gap: .52, rule: .055, ruleH: 1.02, h: .78, maxW: .42, cy: .30 };
  // margins: 9:16 is the Reels safe area (100 / 260 / 100 / 460); 1:1 is 80 all round
  const SIZES = {
    '9x16': { w: 1080, h: 1920, t: 260, r: 100, b: 460, l: 100, k: 1, name: 'Reel 9:16' },
    '1x1': { w: 1080, h: 1080, t: 80, r: 80, b: 80, l: 80, k: .62, name: 'Square 1:1' }
  };
  const TRACKS = [
    { id: 'text', name: 'Text', icon: 'title' },
    { id: 'logo', name: 'Mograph', icon: 'image' },
    { id: 'clip', name: 'Video', icon: 'movie' },
    { id: 'music', name: 'Music', icon: 'music_note' },
    { id: 'sfx', name: 'Sound', icon: 'graphic_eq' }
  ];
  // Camera moves for turning a photo into video (Higgsfield). The move is the CAMERA line of the
  // prompt. The prompt itself is the photo-to-video-prompt framework's 14 sections (2026-11-19):
  // promptFor() fills them from what the studio knows; Claude can rewrite them from the photo.
  // THE CAMERA MOVES (2026-12-01, by request: the moves catalogued on aicameramovements.com, 43 of its 46:
  // all but follow, chase and the body-mounted camera). [id, name, CAMERA wording, group, tip]. The first
  // ten ids predate this (old takes keep them); "Hold" is the site's Static, "Orbit" its Arc right.
  const MOVES = [
    ["hold", "Static", "Locked-off static shot, no camera movement", "Pan/Tilt", "The camera stays still; only what already moves in the photo moves."],
    ["pan_left", "Pan left", "Slow pan to camera-left on a fluid head, steady", "Pan/Tilt", "Turns left from where it stands."],
    ["pan_right", "Pan right", "Slow pan to camera-right on a fluid head, steady", "Pan/Tilt", "Turns right from where it stands."],
    ["whip_pan_left", "Whip pan left", "Whip pan left: a fast snap rotation to camera-left with natural motion blur, settling sharply on the new view", "Pan/Tilt", "A fast snap to the left with motion blur. The model has to invent what is off the left edge."],
    ["whip_pan_right", "Whip pan right", "Whip pan right: a fast snap rotation to camera-right with natural motion blur, settling sharply on the new view", "Pan/Tilt", "A fast snap to the right with motion blur. The model has to invent what is off the right edge."],
    ["tilt_up", "Tilt up", "Slow tilt up, steady", "Pan/Tilt", "Looks up from where it stands."],
    ["tilt_down", "Tilt down", "Slow tilt down, steady", "Pan/Tilt", "Looks down from where it stands."],
    ["zoom_in", "Slow zoom in", "Slow zoom in: the lens tightens gradually on the centre of the frame, the camera stays put", "Zoom/Lens", "The lens tightens; the camera does not move, so nothing shifts in depth."],
    ["zoom_out", "Slow zoom out", "Slow zoom out: the lens widens gradually, revealing more, the camera stays put", "Zoom/Lens", "The lens widens; the model adds what is around the photo."],
    ["zoom_in_fast", "Fast zoom in", "Fast zoom in: a quick, decisive focal-length push toward the centre of the frame, then it holds", "Zoom/Lens", "A quick zoom in that lands and holds."],
    ["zoom_out_fast", "Fast zoom out", "Fast zoom out: a quick, decisive focal-length pull back from the centre of the frame, then it holds", "Zoom/Lens", "A quick zoom out that lands and holds."],
    ["crash_zoom_in", "Crash zoom in", "Crash zoom in: a very fast, punchy snap zoom into the centre of the frame, then a dead stop", "Zoom/Lens", "A punchy snap zoom in, for an energetic cut."],
    ["crash_zoom_out", "Crash zoom out", "Crash zoom out: a very fast, punchy snap zoom out from the centre of the frame, then a dead stop", "Zoom/Lens", "A punchy snap zoom out, for an energetic reveal."],
    ["push_in", "Dolly in", "Slow dolly in at 1 km/h toward the centre of the frame, steady", "Dolly/Track", "The camera travels forward into the space."],
    ["pull_back", "Dolly out", "Slow dolly out at 1 km/h, revealing more of the space, steady", "Dolly/Track", "The camera travels backward, revealing more."],
    ["tracking", "Tracking shot", "Tracking shot moving smoothly through the space at walking pace, gimbal-steady, foreground passing with parallax", "Dolly/Track", "Moves through the space at walking pace."],
    ["reverse_tracking", "Reverse tracking", "Reverse tracking shot: the camera backs away ahead of anyone walking toward it, or slowly through the space, gimbal-steady", "Dolly/Track", "Backs away ahead of someone walking toward the camera. Works best with People on."],
    ["side_tracking", "Side tracking", "Side tracking shot moving parallel to the facade or room at walking pace, gimbal-steady, parallax on foreground objects", "Dolly/Track", "Runs alongside a facade, terrace or room."],
    ["low_tracking", "Low tracking", "Low tracking shot just above the ground, moving forward at walking pace, gimbal-steady, the floor or ground rushing gently beneath", "Dolly/Track", "Close to the floor or ground, gliding forward."],
    ["vehicle_tracking", "Vehicle tracking", "Vehicle tracking shot from a car moving alongside at a steady 20 km/h, smooth road-mounted motion, the scene sliding past", "Dolly/Track", "Shot from a moving car alongside. Suits exteriors and streets; the model may add a road or a car."],
    ["truck_left", "Truck left", "Truck left: the camera moves straight to camera-left on a level horizontal path, lens direction unchanged, steady", "Physical moves", "Slides left with the lens facing forward."],
    ["truck_right", "Truck right", "Truck right: the camera moves straight to camera-right on a level horizontal path, lens direction unchanged, steady", "Physical moves", "Slides right with the lens facing forward."],
    ["pedestal_up", "Pedestal up", "Pedestal up: the whole camera rises straight up, lens kept level, steady", "Physical moves", "Rises straight up with the lens level."],
    ["pedestal_down", "Pedestal down", "Pedestal down: the whole camera lowers straight down, lens kept level, steady", "Physical moves", "Lowers straight down with the lens level."],
    ["slider_left", "Slider left", "Slow lateral slide to camera-left at 1 km/h on a short slider, gimbal-smooth, parallax on foreground objects", "Physical moves", "A short, slow slide left; layers separate."],
    ["slide", "Slider right", "Slow lateral slide to camera-right at 1 km/h, parallel to the subject, gimbal-smooth, parallax on foreground objects", "Physical moves", "A short, slow slide right; layers separate."],
    ["push_past", "Push past", "Push past: the camera glides forward past a foreground edge, doorframe, plant or column into the space beyond, steady", "Physical moves", "Glides past something in the foreground into the room."],
    ["arc_left", "Arc left", "Slow arc to camera-left around the subject, about 15 degrees in total, smooth", "Physical moves", "A shallow curve around the subject to the left."],
    ["orbit", "Arc right", "Slow orbit to camera-right around the subject, about 15 degrees in total, smooth", "Physical moves", "A shallow curve around the subject to the right."],
    ["orbit_cw", "Orbit clockwise", "Clockwise orbit around the subject at a constant radius, about 45 degrees in total, smooth and level", "Physical moves", "Circles the subject clockwise. The model invents the sides it reveals."],
    ["orbit_ccw", "Orbit counterclockwise", "Counterclockwise orbit around the subject at a constant radius, about 45 degrees in total, smooth and level", "Physical moves", "Circles the subject counterclockwise. The model invents the sides it reveals."],
    ["handheld", "Handheld", "Handheld shot at eye height with natural sway and small micro-adjustments, moving slowly forward, no jolts", "Human camera", "A walkthrough feel with natural sway."],
    ["crane_up", "Crane up", "Slow crane up, rising straight up, steady, no shake", "Drone/Crane", "Rises smoothly through open space."],
    ["crane_down", "Crane down", "Slow crane down, descending straight down, steady, no shake", "Drone/Crane", "Descends smoothly through open space."],
    ["drone_push_in", "Drone push in", "Drone push in: a smooth aerial glide forward toward the building, slowly descending, stable", "Drone/Crane", "An aerial glide toward the building. Suits exterior and aerial photos."],
    ["drone_pull_back", "Drone pull back", "Drone pull back: a smooth aerial retreat backward and upward from the building, revealing its surroundings, stable", "Drone/Crane", "An aerial retreat that reveals the surroundings. The model invents what lies around."],
    ["helicopter", "Helicopter shot", "Helicopter-style aerial shot: a high, broad, gradual flight path circling slowly past the building, stable", "Drone/Crane", "A high, sweeping aerial path. Suits aerial photos."],
    ["fpv", "First-person view", "First-person view moving slowly forward at eye height through the space, gentle natural walking bob, as if the viewer is walking in", "Specials", "As if the viewer walks in. Natural bob, no hands added."],
    ["tilt_shift", "Tilt-shift", "Tilt-shift miniature view: a narrow sharp band across the middle, soft blur above and below, a very slow drift", "Specials", "The miniature look: a thin sharp band, blur above and below."],
    ["infinite_zoom", "Infinite zoom", "Infinite zoom: a continuous, steady zoom inward toward the centre of the frame that never stops", "Specials", "Zooms in without stopping. The model invents detail as it goes."],
    ["earth_zoom_out", "Earth zoom out", "Earth zoom out: a rapid pull up and away from the building to a wide aerial view of the city", "Specials", "Pulls far up and away. The model invents the city around."],
    ["time_lapse", "Time-lapse", "Locked-camera time-lapse: the camera stays still while light, shadows, clouds and passers-by move fast", "Specials", "The camera stays still while hours pass: light, shadows and sky move."],
    ["pass_through", "Pass-through", "Pass-through movement: the camera moves forward through a window, doorway or opening into the space beyond, steady", "Specials", "Moves through a window or opening into the space beyond."]
  ];
  const SOUND = 'Natural sound of the environment in each scene, every interaction with the environment, accurate sound details.';   // the sound line: user, 2026-11-13
  const PMAX = 2500;                // Kling's prompt cap; every model gets the same prompt
  const beatT = d => [0, .3, .7, 1].map(f => (Math.round(d * f * 10) / 10).toFixed(1));
  // the 14 sections, filled without seeing the photo (Claude's version, written from it, replaces this)
  // PEOPLE: No · In the scene · Walk in (2026-12-01, by request: "most of the time, i need people included in the
  // scene acting like they are in the middle of what their doing, basically interacting with the environment, natural
  // movements, maybe talking to each other, looking happy … dont have all of a sudden people appearing from nowhere"
  // and "i need them randomize, not like moving in unison"). A video starts on the exact photo, so people who are not
  // in it can only walk in or pop in; In the scene therefore means people ARE in the start frame (already in the photo,
  // or painted in first with Add people to this photo) and simply carry on, each on their own timing. Walk in keeps the
  // entrance for the shots that want one. A clip from before this has `people: true`, which reads as In the scene.
  const pplMode = c => c.pmode || (c.people ? 'scene' : 'no');
  function promptFor(c) {
    const mv = MOVES.find(x => x[0] === c.move); if (!mv) return '';
    const note = String(c.moveNote || '').trim(), d = genDurOf(c), t = beatT(d), hold = c.move === 'hold' || c.move === 'time_lapse';
    let pm = pplMode(c); if (pm === 'no' && NOTE_PPL.test(note)) pm = 'scene';
    const ppl = pm !== 'no', walk = pm === 'walk', own = NOTE_PPL.test(note);
    return [
      ['SCENE CONTEXT', 'Photoreal real estate film made from this exact photograph.' + (!ppl ? ' No people in frame.'
        : walk ? (own ? ' The people are as DIRECTION describes; anyone in @Image 1 stays as is, and newcomers walk in from the side, never popping in.' : ' People enjoy the place: anyone in @Image 1 stays as is; one or two residents who suit it walk in from the side in the first second and use the space, kept in the midground or background.')
        : ' The people in @Image 1 are already in the middle of what they are doing and simply carry on' + (own ? ', as DIRECTION describes' : ': chatting, laughing, using the space') + '. No one enters, leaves or appears.')],
      ['DIRECTION', note ? noteText(note) : ''],
      ['ACTIVE REFERENCES', '@Image 1 = start frame: the photograph exactly as framed, everything in it' + (ppl ? ', and every person in it with their face, hair and clothing' : '') + '. 100% matches the reference.'],
      ['LOCATION MAP', 'Camera at the photograph\'s own height and position; foreground, midground and background stay where they are.'],
      ['FIRST FRAME / BLOCKING', 'Opens on the exact framing of @Image 1' + (!ppl ? '' : walk ? '; anyone there keeps their pose; newcomers walk in from the edge, never popping in' : '; everyone starts mid-action, exactly as posed in @Image 1') + '.'],
      ['FORMAT MODE', 'One continuous shot, no cuts.'],
      ['OPTICS', /zoom/.test(c.move) ? 'The photograph\'s own lens to start; the focal length changes only as CAMERA says.'
        : c.move === 'tilt_shift' ? 'Tilt-shift lens: a narrow sharp band across the middle, soft blur above and below.' : 'The photograph\'s own lens and depth of field; no zoom, no lens change.'],
      ['CAMERA', mv[2] + '. Soft highlight roll-off, true-to-life colour.'],
      ['ACTION', t[0] + 's to ' + t[1] + 's: ' + (hold ? 'the frame holds on the exact framing of @Image 1' : 'the camera begins its move from the exact framing of @Image 1') + '.\n' +
        t[1] + 's to ' + t[2] + 's: ' + (hold ? 'the frame stays still' : 'the move continues evenly') + '; gentle natural motion where it already exists: light, leaves, water, curtains' +
          (!ppl ? '' : walk ? '; the residents pause and use the space: sit, lean on a rail, take in the view' : '; each person carries on at their own pace: talking, a gesture, a laugh, a glance at the view') + '.\n' +
        t[2] + 's to ' + t[3] + 's: ' + (hold ? 'everything settles' : 'the move eases out and the frame comes to rest') + (!ppl ? '' : walk ? '; the people settle into a natural pause' : '; they carry on, unhurried') + '.'],
      ['PERFORMANCE', ppl ? 'Unposed and natural, unaware of the camera; relaxed and happy' + (walk ? '' : ', talking to each other') + '; each person moves on their own timing, never in unison; nothing sudden or robotic; real proportions, pore-level skin realism.' : 'No people in frame; none appear.'],
      ['PHYSICS', ppl ? 'Real physics: feet planted, contact shadows, hands touching what they hold; people scaled to the perspective where they stand, matching light, shadow and focus; architecture never warps.' : 'Only natural motion that already exists in @Image 1; nothing warps or morphs.'],
      ['LIGHTING', 'Light stays as in @Image 1: same direction, colour and shadows.'],
      ['AUDIO', SOUND],
      ['STYLE', 'Photoreal editorial luxury film, fine natural grain.'],
      ['POSITIVE LOCKS', (!ppl ? '' : walk ? 'Anyone already in @Image 1 keeps their face, hair and outfit. People never float, slide or morph. ' : 'Everyone in @Image 1 keeps their face, hair and outfit; no one enters, leaves or appears. People never float, slide or morph. ') + 'Architecture, layout, furniture, materials and proportions stay 100% as in @Image 1. Any text, sign or logo stays sharp and unchanged. ' + (ppl ? 'No new objects, text or logos appear.' : 'No new people, objects, text or logos appear.') + (note ? ' DIRECTION overrides these.' : '')]
    ].filter(s => s[1]).map(s => s[0] + '\n' + s[1]).join('\n\n');
  }
  // what a written prompt was written for; when these change, the prompt is flagged (not dropped)
  const promptSig = c => [preOn(c) ? 'previz:' + c.pv.mid : c.move, genDurOf(c), P.size, pplMode(c), String(c.moveNote || '').trim().toLowerCase()].concat(c.genExt !== false && wideOf(c) ? ['ext'] : []).join('|');
  // EXTEND FIRST (2026-11-20, by request: a landscape photo was cropped to 9:16 before Higgsfield
  // saw it). A photo wider than the video is sent whole, full width and centred, with flat grey
  // bands above and below; the server has Nano Banana 2.1 paint those bands (more sky, more ground),
  // pastes the original photo back over the middle so it cannot drift, and animates that. On by
  // default for wide photos; Fill the frame, Zoom and the sliders do not apply to it.
  const EXT_CR = 2;                                   // Nano Banana 2.1 at 2k, priced 2026-11-20
  const EXT_GREY = '#808080';                         // a working file for the model, never artwork
  function photoAspect(c) { const m = media[c.mid], im = m && imgFor(m); return im && im.naturalWidth ? im.naturalWidth / im.naturalHeight : 0; }
  const wideOf = c => { const g = G(), a = photoAspect(c); return a > g.w / g.h * 1.03; };
  const extOn = c => wideOf(c) && c.genExt !== false;
  function extBox(c) { const g = G(), h = Math.round(g.w / photoAspect(c)); return { y: Math.round((g.h - h) / 2), h }; }
  // EXTRA DIRECTION ALWAYS REACHES THE MODEL (2026-12-01, by request: "is extra direction works? i dont feel like the
  // extra instructions i put are considered in the prompt"). It was one clause at the end of SCENE CONTEXT, outvoted by
  // "No people in frame" and "No new people … appear", and a prompt Claude wrote (or one edited by hand) left it out
  // altogether. Now it is its own DIRECTION section right after SCENE CONTEXT, saying it wins where the rest disagrees;
  // a direction that asks for people turns the people wording on (NOTE_PPL); and a written prompt that does not carry
  // the direction word for word gets the section added when it is sent.
  const NOTE_PPL = /\b(people|person|persons|man|men|woman|women|couple|couples|family|families|group|kids|child|children|residents?|crowd|guests?|friends|tourists|buyers?|someone|somebody|walker|jogger|swimmers?)\b/i;
  const noteText = n => n.charAt(0).toUpperCase() + n.slice(1).replace(/\.?$/, '.') + ' (The user\'s direction: it overrides the rest.)';
  const noteSec = c => { const n = String(c.moveNote || '').trim(); return n ? 'DIRECTION\n' + noteText(n) : ''; };
  function withNote(p, c) {
    const sec = noteSec(c), n = String(c.moveNote || '').trim(); if (!sec || p.toLowerCase().indexOf(n.toLowerCase()) >= 0) return p;
    const i = p.indexOf('\n\n'); return i > 0 ? p.slice(0, i) + '\n\n' + sec + p.slice(i) : sec + '\n\n' + p;
  }
  const promptOf = c => preOn(c) ? (c.pv.prompt ? withNote(c.pv.prompt, c) : prePrompt(c)) : c.genPromptBy && c.genPrompt ? withNote(c.genPrompt, c) : promptFor(c);
  // PREVIZ (2026-12-17, by request: "i need to control the movement of the camera, action of the subject (if human),
  // give me greater control on how i plan the shot"; "this needs to be inside Generation Window in CASV"). c.pv is the
  // shot planned in 3D: `scene` (the stage, so it can be opened again), `mid` (the clip it made, a media record marked
  // pv and kept out of the library), `dur`, `size`, `frame` (how the photo was framed then), `say` (what happens, in
  // words), `ask` (what the person asked for) and `on`. While it is on, the clip IS the move: it goes to MAGI-2 or
  // Seedance as the video reference beside the photo, and the preset move is left alone for when it is switched off.
  const PRE_MV = ['previz', 'Previz', 'Follow the previz', 'Previz', 'The camera and the people follow the clip you made on the 3D stage.'];
  const PRE_FOR = { magi: 1, seedance: 1 };            // the models that take a video reference beside the photo
  const preMade = c => !!(c && c.pv && c.pv.mid && media[c.pv.mid] && c.pv.size === P.size);
  const preOn = c => preMade(c) && c.pv.on !== false && !!PRE_FOR[genModel(c)[0]];
  const preFrame = c => [c.mid, c.fit || 'fill', c.z || 100, c.fx == null ? 50 : c.fx, c.fy == null ? 50 : c.fy, extOn(c) ? 'ext' : ''].join('|');
  const mvKey = id => id === 'previz' ? PRE_MV : MOVES.find(x => x[0] === id);
  const mvOf = c => preOn(c) ? PRE_MV : MOVES.find(x => x[0] === c.move);
  function prePrompt(c) {
    const sc = c.pv.scene || {}, obj = (sc.objects || []).filter(o => o.visible !== false), ppl = obj.filter(o => o.type === 'person');
    let things = [...new Set(obj.filter(o => o.type !== 'person').map(o => o.name).filter(Boolean))].join(', '); if (things.length > 260) things = things.slice(0, 260).replace(/,[^,]*$/, '');
    // the stage's own sentence: the first one is the camera, the ones naming a person are the action
    const say = String(c.pv.say || '').split(/(?<=\.)\s+/).filter(t => !/^(In the scene|The setting)|light(ing)?\b|^\d+:\d+|seconds?\.?$/i.test(t));
    const isP = t => ppl.some(o => t.toLowerCase().indexOf(String(o.name).toLowerCase()) >= 0), cam = say.filter(t => !isP(t)).join(' ').slice(0, 320), act = say.filter(isP).join(' ').slice(0, 420);
    // how far the camera really goes, measured on the plan: "subtle" and "slowly" say less than metres
    const ks = (sc.camera && sc.camera.keys) || [], K0 = ks[0], K1 = ks[ks.length - 1]; let far = '';
    if (ks.length > 1 && !sc.camera.follow) {
      const y = Math.atan2(K0.tg[0] - K0.p[0], K0.p[2] - K0.tg[2]), dx = K1.p[0] - K0.p[0], dz = K1.p[2] - K0.p[2], m = v => Math.round(Math.abs(v) * 10) / 10 + ' m ';
      const fw = dx * Math.sin(y) - dz * Math.cos(y), rt = dx * Math.cos(y) + dz * Math.sin(y), up = K1.p[1] - K0.p[1];
      const w = [Math.abs(fw) > .15 ? m(fw) + (fw > 0 ? 'forward' : 'back') : '', Math.abs(rt) > .15 ? m(rt) + (rt > 0 ? 'to the right' : 'to the left') : '', Math.abs(up) > .15 ? m(up) + (up > 0 ? 'up' : 'down') : ''].filter(Boolean);
      if (w.length) far = ' By the end the camera has moved ' + w.join(', ') + '.';
    }
    return [
      ['SCENE CONTEXT', 'Photoreal real estate film of the exact place in @Image 1.' + (ppl.length ? '' : ' No new people appear.')],
      ['DIRECTION', String(c.moveNote || '').trim() ? noteText(String(c.moveNote).trim()) : ''],
      ['ACTIVE REFERENCES', '@Image 1 = the real place and the opening frame: its architecture, materials, furniture, light and colour, matched 100%.\n@Video 1 = a rough 3D layout of this shot. Take from it ONLY the camera path, framing, speed and timing' + (ppl.length ? ', and where and when each person moves' : '') + '. Never copy its look: plain blocks, flat colours, bare walls' + (ppl.length ? ' and mannequins' : '') + ' are stand-ins and never appear.'],
      ['STAND-INS', [things ? 'Each block is the real thing at that place in @Image 1: ' + things + '.' : '', ppl.length ? 'Each mannequin is a real, natural person.' : ''].filter(Boolean).join(' ')],
      ['FIRST FRAME', 'Opens on the exact framing of @Image 1.'],
      ['CAMERA', 'Follow @Video 1 from first frame to last: the same path, height, turns, speed and stops, in one continuous shot. ' + cam + far],
      ['ACTION', ppl.length ? (act ? act + ' ' : '') + 'Keep the path, timing and stopping places of @Video 1, but move like a real person: weight shifting, natural arm swing, hair and cloth moving, looking around; never stiff or gliding.' : 'Only natural motion that already exists in @Image 1: light, leaves, water, curtains.'],
      ['PHYSICS', 'As the camera moves, near things pass faster than far ones; what comes into view continues the same place. ' + (ppl.length ? 'Feet planted, contact shadows, people scaled to where they stand, in the same light. ' : '') + 'Architecture never warps.'],
      ['LIGHTING', 'Light stays as in @Image 1: same direction, colour and shadows.'],
      ['AUDIO', SOUND],
      ['STYLE', 'Photoreal editorial luxury film, fine natural grain.'],
      ['POSITIVE LOCKS', 'Architecture, layout, furniture, materials and proportions stay 100% as in @Image 1. Anyone already in @Image 1 keeps their face, hair and outfit. No grey blocks, mannequins, grids, text or logos appear.']
    ].filter(x => x[1]).map(x => x[0] + '\n' + x[1]).join('\n\n');
  }
  const ANIMS = [['none', 'None'], ['fade', 'Fade'], ['rise', 'Rise'], ['lines', 'Line by line'], ['words', 'Word by word'], ['focus', 'Focus pull in'], ['defocus', 'Focus pull out'], ['parallax', 'Parallax push in'], ['pardrift', 'Parallax drift'], ['glue', 'Glued to a surface'], ['stand', 'Standing in the scene'], ['pin', 'Pinned to a point'], ['swing', '3D swing in'], ['tilt', '3D tilt back'], ['fly', '3D fly in'], ['card', '3D card turn']];
  const LBL = 112;

  // ── state ────────────────────────────────────────────────────────────────────────────
  const PKEY = 'provident-video-project', LKEY = 'provident-video-dev-logos', TKEY = 'provident-video-theme';
  function fresh() {
    return {
      v: 1, id: uid() + uid(), size: '9x16', clips: [], audio: [], texts: [], logos: [],
      brand: { on: true, align: 'left', vpos: 'top', scale: 100, wash: 40, partner: null, pScale: 100, tint: 'match', ink: 'white', qr: null, qrPos: 'bl', qrScale: 100 }
    };
  }
  let P = fresh();
  // ── NOTHING IS KEPT IN THE BROWSER (2026-11-26, by request). The project, the last video, the
  // developer logos and the library's folders live in the working folder on this Mac, written by
  // the local helper (/api/work/state); media files go there too (DB below). Save then sends them
  // to the ad set's Drive folder. Read once, synchronously, because the project is needed before
  // the first paint. What an older version left in the browser is moved over once and removed.
  // A helper started before this change has no such routes: the browser is used as before.
  const WS = (() => {
    const KEYS = { [PKEY]: 'project', 'provident-video-project-prev': 'prev', [LKEY]: 'logos', 'provident-video-lib': 'lib' };
    let st = {}, ok = false, q = Promise.resolve();
    try { const x = new XMLHttpRequest(); x.open('GET', '/api/work/state', false); x.send(); if (x.status === 200) { st = JSON.parse(x.responseText).state || {}; ok = true; } } catch (e) {}
    const post = (key, value) => (q = q.then(() => fetch('/api/work/state', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ key, value }) }).then(r => r.ok, () => false)));
    if (ok) Object.keys(KEYS).forEach(k => { try { const v = localStorage.getItem(k); if (v == null) return;
      if (st[KEYS[k]] == null) { st[KEYS[k]] = v; post(KEYS[k], v).then(done => { if (done) localStorage.removeItem(k); }); } else localStorage.removeItem(k); } catch (e) {} });
    return { ok,
      getItem: k => ok ? (st[KEYS[k]] == null ? null : st[KEYS[k]]) : localStorage.getItem(k),
      setItem(k, v) { if (!ok) return localStorage.setItem(k, v); st[KEYS[k]] = String(v); post(KEYS[k], String(v)); },
      removeItem(k) { if (!ok) return localStorage.removeItem(k); delete st[KEYS[k]]; post(KEYS[k], null); },
      flush: () => q };
  })();
  try { const s = JSON.parse(WS.getItem(PKEY) || 'null'); if (s && s.v === 1) { P = Object.assign(fresh(), s); P.brand = Object.assign(fresh().brand, s.brand); } } catch (e) {}
  // ── THE LIBRARY BELONGS TO ITS VIDEO (2026-11-26, standing instruction: "assets are only related
  // to the sessions"). Every media file carries `pid`, the id of the video it was added to, and the
  // library lists only the open video's. A new video starts with an empty library; Reopen the last
  // video, Open project and Open from an ad set bring that video's own files back. A file with no
  // pid (from before this rule) belongs to whichever video is open when it is first seen.
  // A NAME YOU CAN READ (2026-12-23): photos out of Higgsfield and the web are called by a 32 to 64 letter code.
  // On screen it is "Photo 1046"; the file keeps its own name, and Rename still changes it.
  const nmOf = m => String((m && m.name) || '').replace(/\b(?=[0-9a-f]*\d)([0-9a-f]{4})[0-9a-f]{16,}\b/gi, 'Photo $1').replace(/\s{2,}/g, ' ').trim();
  const ownV = m => { if (!m) return false; if (!m.pid) m.pid = P.id; return m.pid === P.id; };
  if (!SIZES[P.size]) P.size = '9x16';
  const media = {};                 // id -> { id, kind, name, url, dur, w, h, poster, peaks }
  let sel = null;                   // { kind: 'clip'|'audio'|'text'|'logo', id }
  // SEVERAL TEXTS AT ONCE (2026-11-17, by request): Shift- or Cmd-click on the Text track adds a
  // text to the group. `sel` stays the one last clicked; `multi` holds every id in the group and
  // only counts while `sel` is a text inside it (renderAll drops it otherwise). Dragging an end of
  // any member stretches or shrinks the whole group about its far end, so the spacing between the
  // texts scales with them; dragging a body moves them together; Delete removes them all.
  const multi = new Set();
  // ACROSS TRACKS, FOR THE ASSISTANT (2026-11-30, by request: "i picked 3 clips in video time line then
  // i select the voiceover clip, so it should understand i need to work with those layers"). Shift- or
  // Cmd-click on another track keeps what was picked on the track before in `pick` ("kind:id") and
  // starts there; it is highlighted and goes to the Assistant with the current item or group. Moving,
  // trimming, Delete and the inspector still act on the current track's item or group only. A plain
  // click elsewhere, or clicking off, clears it.
  const pick = new Set();
  // VIDEO CLIPS TOO (2026-11-18, by request): the same Shift- or Cmd-click on the Video track.
  // Clips sit end to end, so an end of any member scales every member's length by one factor
  // (the right end moves each clip's end, the left end its start); a body moves them as a block.
  // EVERY TRACK, AND DRAG A BOX (2026-12-04, by request: "give user ability to click and drag within the timeline to
  // select multiple clips in each layer"). Sounds and mographs group too. Pressing on empty track space and dragging
  // draws a box: everything it touches is highlighted, on every track (Shift or Cmd adds to what was highlighted). The
  // top track it touches becomes `sel` + `multi`, the rest goes in `pick`, so the Assistant reads it all. A plain click
  // on empty space still moves the playhead and clears; the ruler and the playhead still scrub. Delete removes
  // everything highlighted; dragging any highlighted text, sound or mograph moves all of those together (Video clips
  // sit end to end, so they move as their own block); an end scales a group only when every member is a text.
  const GK = { text: 1, clip: 1, audio: 1, logo: 1 };
  const group = () => sel && GK[sel.kind] && multi.size > 1 && multi.has(sel.id) ? listOf(sel.kind).filter(t => multi.has(t.id)) : null;
  function hiKeys() { const s = new Set(pick); if (sel && find(sel)) (group() || [find(sel)]).forEach(t => s.add(sel.kind + ':' + t.id)); return s; }
  function setHi(keys, prim) {
    multi.clear(); pick.clear();
    if (!prim || !keys.size) { sel = null; return; }
    const kind = prim.slice(0, prim.indexOf(':')); sel = { kind, id: prim.slice(kind.length + 1) };
    keys.forEach(k => { const i = k.indexOf(':'); if (k.slice(0, i) === kind) multi.add(k.slice(i + 1)); else pick.add(k); });
    if (multi.size < 2) multi.clear();
  }
  let T = 0, playing = false, exporting = false, dirty = true;
  let pps = 60, tab = 'media';
  const undo = [], redo = [];
  const vel = {}, ael = {}, imgs = {}, gvel = {};   // gvel: the motion graphics' own videos
  let actx = null, master = null;
  const stats = { seeked: 0 };       // for measuring scrub rate from the console
  const hits = {};                  // id -> { kind, x, y, w, h } of what was last painted

  let cv = $('#cv'), cx = cv.getContext('2d');   // let: the preview paints the Square into its own canvas through the same draw() (pvSquare)
  const tl = $('#tl'), tlin = $('#tlin');

  // ── storage: the working folder on this Mac (WS above, DB below). IDB is the browser store an
  // older version used: read once at boot to move its files over, then deleted.
  const IDB = {
    _p: null,
    open() {
      return this._p || (this._p = new Promise((res, rej) => {
        const r = indexedDB.open('provident-video', 1);
        r.onupgradeneeded = () => r.result.createObjectStore('media', { keyPath: 'id' });
        r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
      }));
    },
    async tx(mode, fn) {
      const db = await this.open();
      return new Promise((res, rej) => { const t = db.transaction('media', mode); const q = fn(t.objectStore('media')); t.oncomplete = () => res(q && q.result); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error || new Error('aborted')); });
    },
    put(rec) { if (!rec.pid) rec.pid = P.id; return this.tx('readwrite', s => s.put(rec)).catch(() => {}); },
    putStrict(rec) { if (!rec.pid) rec.pid = P.id; return this.tx('readwrite', s => s.put(rec)); },
    del(id) { return this.tx('readwrite', s => s.delete(id)).catch(() => {}); },
    all() { return this.tx('readonly', s => s.getAll()).catch(() => []); },
    idle() { return Promise.resolve(); }
  };
  // One file per media item in the working folder: its bytes once, its facts on every change.
  // Writes for one item run in order, so an older set of facts never lands on a newer one.
  const DB = !WS.ok ? IDB : {
    _up: {}, _q: {},
    putStrict(rec) {
      if (!rec.pid) rec.pid = P.id; if (!rec.at) rec.at = Date.now();
      const run = async () => {
        if (rec.blob && this._up[rec.id] !== rec.blob) {      // no bytes in hand: the file on disk stays as it is
          const r = await fetch('/api/work/media?id=' + rec.id, { method: 'PUT', body: rec.blob });
          if (!r.ok) throw new Error('work');
          this._up[rec.id] = rec.blob;
        }
        const meta = {}; Object.keys(rec).forEach(k => { if (k !== 'blob' && k !== 'url' && typeof rec[k] !== 'function' && !(rec[k] instanceof Element)) meta[k] = rec[k]; });
        meta.type = (rec.blob ? rec.blob.type : rec.type) || '';
        const r = await fetch('/api/work/meta', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: rec.id, meta }) });
        if (!r.ok) throw new Error('work');
      };
      const p = (this._q[rec.id] || Promise.resolve()).catch(() => {}).then(run);
      this._q[rec.id] = p; return p;
    },
    put(rec) { return this.putStrict(rec).catch(() => {}); },
    del(id) { delete this._up[id]; const p = (this._q[id] || Promise.resolve()).catch(() => {}).then(() => fetch('/api/work/del', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id }) })).catch(() => {}); this._q[id] = p; return p; },
    aside(id) { delete this._up[id]; return (this._q[id] || Promise.resolve()).catch(() => {}).then(() => fetch('/api/work/aside', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id }) })).catch(() => {}); },
    // `want` picks by a file's facts, before its bytes are read. `bad` says the helper did not answer, or
    // stopped answering part way: what came back is then not the whole library, and boot must not act on it.
    bad: false,
    // a file is asked for again for about half a minute: right after a reload the browser still holds the last
    // page's files and refuses new ones for some seconds (2026-12-23: clips came up empty)
    async _get(u, how) { let er; for (let n = 0; n < (how === 'blob' ? 16 : 6); n++) { if (n) await new Promise(r => setTimeout(r, Math.min(300 * n, 2500))); try { const q = await fetch(u); if (q.status === 404) return null; if (q.ok) return await q[how](); } catch (e) { er = e; } } throw er || new Error('work'); },
    // what is known of each file, without its bytes (null: the helper did not answer)
    async facts(want) {
      let list; try { list = ((await this._get('/api/work/list', 'json')) || {}).media || []; } catch (e) { this.bad = true; return []; }
      return (want ? list.filter(want) : list).map(m => { const x = Object.assign({}, m); if (!x.at && x.mtime) x.at = Math.round(x.mtime * 1000); delete x.size; delete x.mtime; return x; });
    },
    // one file's bytes: null when it is gone; the caller decides whether to keep them
    async bytes(m) { if (this._up[m.id]) return this._up[m.id]; const b = await this._get('/api/work/media?id=' + m.id, 'blob'); return b && new Blob([b], { type: m.type || b.type }); },
    async all(want) {
      const list = await this.facts(want), out = []; let i = 0;      // `bad` stays set until a caller that can carry on without the files clears it
      const one = async () => { while (i < list.length && !this.bad) { const m = list[i++]; let b;
        try { b = await this.bytes(m); } catch (e) { this.bad = true; continue; } if (!b) continue;
        const rec = Object.assign({}, m, { blob: b }); delete rec.type; out.push(rec); } };
      await Promise.all([one(), one(), one(), one()]);
      const at = {}; list.forEach((m, n) => { at[m.id] = n; }); return out.sort((a, b) => at[a.id] - at[b.id]);
    },
    idle() { return Promise.all(Object.keys(this._q).map(k => this._q[k].catch(() => {}))); }
  };
  let saveT = 0;
  let loading = false;               // a project from CAS is being put in place: nothing may save over it
  function save() { if (loading) return; clearTimeout(saveT); saveT = setTimeout(() => { if (loading) return; try { WS.setItem(PKEY, JSON.stringify(P)); } catch (e) {} drivePaint(); }, 250); }
  function mark() { const s = JSON.stringify(P); if (undo[undo.length - 1] !== s) { undo.push(s); if (undo.length > 80) undo.shift(); redo.length = 0; } }
  function restore(from, to) {
    if (!from.length) return;
    to.push(JSON.stringify(P)); P = JSON.parse(from.pop());
    if (sel && !find(sel)) sel = null;
    partnerLoad(); fitCanvas(); renderAll();
  }

  // ── model helpers ────────────────────────────────────────────────────────────────────
  // SPEED RAMP (2026-12-15, by request: "add a speed ramp effect for video clips"). `c.ramp` = { k, lo, hi, at }
  // and, once the clip has been cut, { a, b }: the stretch of the FILE the curve spans (unset: the clip's own
  // in to out, so it follows a trim). k is the shape (RAMPS), lo and hi the slow and fast speed in percent of
  // natural, `at` where it changes (0–1 of the stretch). `rate` still multiplies the whole, so Fit to a length
  // and Option-drag work on a ramped clip. EVERYTHING that turns clip time into file time or back goes through
  // fileAt / timeAt / spdAt; never write `in + t * rate` for a Video clip. A ramp object is never changed in
  // place: the copies a drag or a cut makes share it.
  const RAMPS = [['', 'Even'], ['up', 'Speed up'], ['down', 'Slow down'], ['hero', 'Slow middle'], ['rush', 'Fast middle']];
  const sstep = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
  function rampW(k, u, at) {                                  // 0 = the slow speed, 1 = the fast one
    if (k === 'up' || k === 'down') { const w = sstep((u - at + .2) / .4); return k === 'up' ? w : 1 - w; }
    const w = sstep((u - at + .3) / .2) * (1 - sstep((u - at - .1) / .2)); return k === 'rush' ? w : 1 - w;
  }
  function spdAt(c, ft) {                                     // how fast the file runs at file time ft
    const r = c.rate || 1, R = c.ramp; if (!R) return r;
    const a = R.a == null ? c.in : R.a, b = R.b == null ? c.out : R.b, w = rampW(R.k, (ft - a) / Math.max(1e-6, b - a), R.at == null ? .5 : R.at);
    return r * Math.pow(R.lo / 100, 1 - w) * Math.pow(R.hi / 100, w);
  }
  const RN = 240, rampTabs = new WeakMap();
  function rampTab(c) {                                       // seconds on the timeline at each of RN + 1 even steps of the file
    let t = rampTabs.get(c);
    if (t && t.R === c.ramp && t.i === c.in && t.o === c.out && t.r === c.rate) return t.v;
    const v = new Float64Array(RN + 1), d = (c.out - c.in) / RN;
    for (let i = 0; i < RN; i++) v[i + 1] = v[i] + d / spdAt(c, c.in + (i + .5) * d);
    rampTabs.set(c, { R: c.ramp, i: c.in, o: c.out, r: c.rate, v }); return v;
  }
  const clipLen = c => c.ramp ? rampTab(c)[RN] : (c.out - c.in) / (c.rate || 1);   // rate: time stretch. The clip covers out - in seconds of the file, played rate times as fast
  function fileAt(c, t) {                                     // file time at t seconds into the clip; past either end it runs on at that end's speed
    if (!c.ramp) return c.in + t * (c.rate || 1);
    const v = rampTab(c), d = (c.out - c.in) / RN;
    if (t <= 0) return c.in + t * spdAt(c, c.in);
    if (t >= v[RN]) return c.out + (t - v[RN]) * spdAt(c, c.out);
    let lo = 0, hi = RN; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (v[m] <= t) lo = m; else hi = m; }
    return c.in + d * (lo + (t - v[lo]) / (v[hi] - v[lo]));
  }
  function timeAt(c, ft) {                                    // and back
    if (!c.ramp) return (ft - c.in) / (c.rate || 1);
    const v = rampTab(c), x = (ft - c.in) / (c.out - c.in) * RN;
    if (x <= 0) return (ft - c.in) / spdAt(c, c.in);
    if (x >= RN) return v[RN] + (ft - c.out) / spdAt(c, c.out);
    const i = Math.floor(x); return v[i] + (v[i + 1] - v[i]) * (x - i);
  }
  const avgR = c => (c.out - c.in) / clipLen(c);              // the even speed that would take as long
  // the out (or in) that makes clip o exactly len seconds on the timeline, the other end kept
  function fitEnd(o, len, head) {
    if (!o.ramp) return head ? o.out - len * (o.rate || 1) : o.in + len * (o.rate || 1);
    let lo = 1e-3, hi = Math.max(1, len * 20);                // seconds of file
    for (let i = 0; i < 34; i++) { const m = (lo + hi) / 2; if (clipLen(Object.assign({}, o, head ? { in: o.out - m } : { out: o.in + m })) < len) lo = m; else hi = m; }
    return head ? o.out - hi : o.in + hi;
  }
  // a cut keeps the motion: both pieces stay on the curve the whole clip had
  const rampPin = c => { if (c.ramp && c.ramp.a == null) c.ramp = Object.assign({}, c.ramp, { a: c.in, b: c.out }); };
  const VRATE = [.25, 4], ARATE = [.5, 2];                    // how far a video clip, and a sound, can be stretched
  // ── shot markers: where the picture cuts INSIDE one continuous video ─────────────────────
  // The file is played once, muted and fast, into a 36x64 canvas; a frame that differs from the
  // one before by far more than the video's usual motion is a cut. Kept on the media record
  // (`cuts`, in the file's own seconds) so it is found once. Other layers and the playhead snap
  // to these (edges()), which is the point: text and sound can be lined up with the edit.
  // SPEED (2026-11-26): one scan at a time (each renderTimeline used to start one per uncut
  // video, all playing at once), never beside a filmstrip being built, and paused while the
  // pointer is down on the timeline or the video plays: the decoder is the scrubber's.
  const bgBusy = () => playing || exporting || !!drag;
  let cutBusy = false;
  const nextCut = () => { const m = P.clips.map(k => media[k.mid]).find(x => x && x.kind === 'video' && !(x.cuts && x.cutsV === 2)); if (m) setTimeout(() => findCuts(m), 300); };
  async function findCuts(rec) {
    if (!rec || rec.kind !== 'video' || (rec.cuts && rec.cutsV === 2) || rec._cutting || exporting || cutBusy || stripBusy) return; if (cold(rec)) return bring(rec);   // never scan during an export: it plays the file
    rec._cutting = true; cutBusy = true; let hold = 0;
    try {
      const v = document.createElement('video'); v.muted = true; v.playsInline = true; v.src = rec.url;
      v.style.cssText = 'position:fixed;left:0;bottom:0;width:2px;height:2px;opacity:.01;pointer-events:none'; document.body.appendChild(v);
      await once(v, 'canplay');
      if (!v.requestVideoFrameCallback) { v.remove(); rec.cuts = []; rec.cutsV = 2; return; }
      const c = document.createElement('canvas'); c.width = 36; c.height = 64; const x = c.getContext('2d', { willReadFrequently: true });
      let prev = null; const d = [];
      const cb = (now, meta) => {
        x.drawImage(v, 0, 0, 36, 64); const px = x.getImageData(0, 0, 36, 64).data;
        if (prev) { let sum = 0; for (let i = 0; i < px.length; i += 4) sum += Math.abs(px[i] - prev[i]) + Math.abs(px[i + 1] - prev[i + 1]) + Math.abs(px[i + 2] - prev[i + 2]); d.push([meta.mediaTime, sum / (36 * 64 * 3)]); }
        prev = px.slice(); if (!v.ended) v.requestVideoFrameCallback(cb);
      };
      v.requestVideoFrameCallback(cb); v.playbackRate = 2;   // at 3x one real cut of ten was missed
      let left = Math.max(8000, (rec.dur || 30) / 2 * 1000 * 2.5);
      const done = new Promise(r => { v.onended = r; hold = setInterval(() => {
        if (bgBusy()) { if (!v.paused) v.pause(); return; }
        if (v.paused && !v.ended) v.play().catch(() => {});
        if ((left -= 250) <= 0) r();
      }, 250); });
      await v.play(); await done; clearInterval(hold); v.pause(); v.remove();
      const vals = d.map(e => e[1]).sort((p1, p2) => p1 - p2), med = vals[vals.length >> 1] || 0, thr = Math.max(40, med * 5), cuts = [];
      d.forEach(e => { if (e[1] < thr) return; const last = cuts[cuts.length - 1]; if (last && e[0] - last.t < .5) { if (e[1] > last.v) { last.t = e[0]; last.v = e[1]; } } else cuts.push({ t: e[0], v: e[1] }); });
      rec.cutsV = 2; rec.cuts = cuts.map(k => Math.round(k.t * 100) / 100).filter(t => t > .2 && t < (rec.dur || 1e9) - .2);
      DB.put(dbRec(rec));
      if (!drag) renderTimeline();
      if (sel && sel.kind === 'clip' && (find(sel) || {}).mid === rec.id) renderInspector();   // its Cut at scene changes count
    } catch (e) {} finally { clearInterval(hold); rec._cutting = false; cutBusy = false; }
    nextCut();
  }
  // ── filmstrips: a video clip on the timeline shows ITS OWN stretch of the file ─────────────
  // 2026-11-13, by request: every piece of a split clip showed the file's first frame, so the
  // pieces could not be told apart. Each video file gets one sprite of small frames, taken every
  // `step` seconds by seeking a spare <video> (in the page, or nothing is decoded), and
  // paintStrips() lays the frames that fall inside a clip's in..out along it. Kept in memory
  // only, built one file at a time, and never while the video plays or exports.
  let stripBusy = false;
  async function buildStrip(rec) {
    if (!rec || rec.kind !== 'video' || rec.strip || !rec.dur || stripBusy) return;
    // a strip built before is kept on the file (stripU, a JPEG) and only drawn back in
    if (rec.stripU && rec.stripM) {
      const S = rec.stripM, c = document.createElement('canvas'); c.width = S.fw * S.n; c.height = S.fh;
      const st = rec.strip = { c, step: S.step, n: S.n, fw: S.fw, fh: S.fh, got: new Uint8Array(S.n) };
      const im = new Image(); im.onload = () => { c.getContext('2d').drawImage(im, 0, 0); st.got.fill(1); paintStrips(); }; im.src = rec.stripU;
      return;
    }
    if (cold(rec)) return bring(rec);
    if (cutBusy) { setTimeout(() => buildStrip(rec), 1500); return; }
    stripBusy = true;
    const fh = 92, fw = Math.max(8, Math.round(fh * (rec.w || 9) / (rec.h || 16))), step = Math.max(.5, rec.dur / 120), n = Math.max(1, Math.ceil(rec.dur / step));
    const c = document.createElement('canvas'); c.width = fw * n; c.height = fh;
    const st = rec.strip = { c, step, n, fw, fh, got: new Uint8Array(n) }, x = c.getContext('2d');
    const v = document.createElement('video'); v.muted = true; v.playsInline = true; v.preload = 'auto'; v.src = rec.url;
    v.style.cssText = 'position:fixed;left:0;bottom:0;width:2px;height:2px;opacity:.01;pointer-events:none'; document.body.appendChild(v);
    try {
      await once(v, 'loadeddata');
      for (let i = 0; i < n; i++) {
        while (bgBusy()) await new Promise(r => setTimeout(r, 300));
        if (!media[rec.id]) break;            // removed from the library meanwhile
        v.currentTime = Math.min(rec.dur - .05, i * step + step / 2); await once(v, 'seeked');
        x.drawImage(v, i * fw, 0, fw, fh); st.got[i] = 1;
        if (i % 8 === 7 || i === n - 1) paintStrips();
      }
      if (st.got.every(Boolean)) { try { rec.stripU = c.toDataURL('image/jpeg', .7); rec.stripM = { step, n, fw, fh }; DB.put(dbRec(rec)); } catch (e) {} }
    } catch (e) {} finally { v.removeAttribute('src'); v.load(); v.remove(); stripBusy = false; }
    const next = P.clips.map(k => media[k.mid]).find(m => m && m.kind === 'video' && !m.strip); if (next) buildStrip(next); else nextCut();
  }
  function paintStrips() {
    tlin.querySelectorAll('canvas[data-strip]').forEach(k => {
      const c = P.clips.find(q => q.id === k.dataset.strip), m = c && media[c.mid], st = m && m.strip; if (!st) return;
      const wpx = Math.max(6, clipLen(c) * pps - 1), sc = Math.min(2, 8000 / wpx), tw = 46 * st.fw / st.fh;   // 46: the clip's height on the timeline
      k.width = Math.max(2, Math.round(wpx * sc)); k.height = Math.round(46 * sc);
      const x = k.getContext('2d');
      for (let px = 0; px < wpx; px += tw) {
        const i = Math.max(0, Math.min(st.n - 1, Math.floor(fileAt(c, (px + tw / 2) / pps) / st.step)));
        if (st.got[i]) x.drawImage(st.c, i * st.fw, 0, st.fw, st.fh, px * sc, 0, tw * sc, k.height);
      }
    });
  }
  // marker times on the timeline: each cut that falls inside the part of a clip that is used
  // ── MARKERS, FOUR KINDS, EACH WITH ITS OWN SWITCH (2026-11-13, by request) ───────────────
  // scene: a shot change inside one video file (findCuts) · cut: where two clips meet, so a split
  // shows too · voice: where the voice stops (a pause, from the loudness) on the Sound track ·
  // beat: the music's beat or every fourth one (findBeats) on the Music track. The playhead and
  // anything dragged snap to whichever are on. The choice is kept per computer, not in the project.
  const MKEY = 'provident-video-markers';
  const MK = Object.assign({ scene: true, cut: true, voice: true, beat: 'bar' }, (() => { try { return JSON.parse(localStorage.getItem(MKEY) || '{}') || {}; } catch (e) { return {}; } })());
  const MKT = { scene: 'Scene change', cut: 'Clip cut', voice: 'Voice pause', beat: 'Beat' };
  // where the voice stops: 0.2 s or more of speech followed by 0.3 s of quiet, or by the end of the file
  function voiceStops(m) {
    if (!m || !m.peaks || m.peaks.length < 9) return [];
    if (m._stops && m._stopsN === m.peaks.length) return m._stops;
    const pk = m.peaks, N = pk.length, per = (m.dur || N / 40) / N, srt = pk.slice().sort((x, y) => x - y), thr = Math.max(.03, srt[Math.floor(N * .95)] * .14);
    const v = pk.map(x => x > thr);
    for (let i = 0, gap = 0; i < N; i++) { if (v[i]) { if (gap && gap <= 6 && i - gap - 1 >= 0) for (let j = i - gap; j < i; j++) v[j] = true; gap = 0; } else gap++; }
    const out = []; let run = 0;
    for (let i = 0; i <= N; i++) {
      if (i < N && v[i]) { run++; continue; }
      if (run >= 8) { let g = 0; while (i + g < N && !v[i + g]) g++; if (g >= 12 || i + g >= N) out.push(i * per); }
      run = 0;
    }
    m._stopsN = N; return m._stops = out;
  }
  // the music's beat: the rise in loudness 100 times a second, the tempo from its autocorrelation
  // (70 to 180 beats a minute, leaning to 120), then the period and the phase tuned so a grid of
  // beats sits on the rises. A track with no steady pulse gets none. In memory only.
  function beatGrid(d, sr) {
    const none = { all: [], bars: [], bpm: 0 };
    const hop = Math.max(1, Math.round(sr / 100)), N = Math.floor(d.length / hop), fr = sr / hop;
    if (N < fr * 4) return none;
    const e = new Float32Array(N), f = new Float32Array(N), g = new Float32Array(N), ps = new Float64Array(N + 1);
    for (let i = 0; i < N; i++) { let q = 0; for (let j = i * hop, z = j + hop; j < z; j += 2) q += d[j] * d[j]; e[i] = Math.log(1 + 1000 * Math.sqrt(q / (hop / 2))); }
    for (let i = 1; i < N; i++) f[i] = Math.max(0, e[i] - e[i - 1]);
    for (let i = 0; i < N; i++) ps[i + 1] = ps[i] + f[i];
    const W = Math.round(fr); let mean = 0;
    for (let i = 0; i < N; i++) { const a = Math.max(0, i - W), b = Math.min(N, i + W); g[i] = Math.max(0, f[i] - (ps[b] - ps[a]) / (b - a)); mean += g[i]; }
    mean /= N; if (!(mean > 1e-6)) return none;
    const lo = Math.round(fr * 60 / 180), hi = Math.round(fr * 60 / 70); let bestL = lo, bs = -1;
    for (let L = lo; L <= hi; L++) { let r = 0; for (let i = 0; i + L < N; i++) r += g[i] * g[i + L]; r = r / (N - L) * Math.exp(-.5 * Math.pow(Math.log2(L / (fr * .5)) / .8, 2)); if (r > bs) { bs = r; bestL = L; } }
    const at = x => { const i = Math.floor(x); return i < 0 || i + 1 >= N ? 0 : g[i] + (g[i + 1] - g[i]) * (x - i); };
    const comb = (p, ph) => { let q = 0, n = 0; for (let x = ph; x < N - 1; x += p) { q += at(x); n++; } return n ? q / n : 0; };
    let bp = bestL, bph = 0, bsc = -1;
    for (let p = bestL - 1; p <= bestL + 1; p += .02) for (let ph = 0; ph < p; ph += 1) { const q = comb(p, ph); if (q > bsc) { bsc = q; bp = p; bph = ph; } }
    for (let ph = Math.max(0, bph - 1), z = bph + 1; ph <= z; ph += .1) { const q = comb(bp, ph); if (q > bsc) { bsc = q; bph = ph; } }
    if (bsc < mean * 1.4) return none;
    const all = []; for (let x = bph; x < N; x += bp) all.push(Math.round(x / fr * 1000) / 1000);
    let bo = 0, bb = -1;                        // the bar starts on whichever of the four beats is loudest on average
    for (let o = 0; o < 4; o++) { let q = 0, n = 0; for (let k = o; k < all.length; k += 4) { q += at(all[k] * fr); n++; } q = n ? q / n : 0; if (q > bb) { bb = q; bo = o; } }
    return { all, bars: all.filter((t, k) => k % 4 === bo), bpm: Math.round(60 * fr / bp) };
  }
  async function findBeats(rec) {
    if (!rec || (rec.kind !== 'audio' && !rec.peaks) || rec.beats || rec._beating || exporting) return; if (cold(rec)) return bring(rec);
    rec._beating = true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext, c = new AC();
      const buf = await c.decodeAudioData(await rec.blob.arrayBuffer()); c.close();
      rec.beats = beatGrid(buf.getChannelData(0), buf.sampleRate);
    } catch (e) { rec.beats = { all: [], bars: [], bpm: 0 }; } finally { rec._beating = false; }
    renderTimeline(); mkPaint();
  }
  function markersAll() {
    const out = [], st = clipStarts();
    if (MK.scene) P.clips.forEach((c, i) => { const m = media[c.mid]; if (m && m.cuts) m.cuts.forEach(t => { if (t > c.in + .05 && t < c.out - .05) out.push({ t: st[i] + timeAt(c, t), k: 'scene' }); }); });
    if (MK.cut) st.forEach((t, i) => { if (i) out.push({ t, k: 'cut' }); });
    P.audio.forEach(a => {
      const m = media[a.mid]; if (!m) return;
      const end = a.at + a.dur, map = ft => a.at + (ft - a.in) / (a.rate || 1);
      if (a.track === 'sfx' && MK.voice) voiceStops(m).forEach(ft => { const t = map(ft); if (t > a.at + .05 && t <= end + 1e-3) out.push({ t, k: 'voice' }); });
      if (a.track === 'music' && MK.beat !== 'off' && m.beats) (MK.beat === 'bar' ? m.beats.bars : m.beats.all).forEach(ft => { const t = map(ft); if (t >= a.at && t < end) out.push({ t, k: 'beat' }); });
    });
    return out;
  }
  function markers() { return markersAll().map(x => x.t); }
  const spdTag = x => (x.ramp ? ' · ' + (RAMPS.find(r => r[0] === x.ramp.k) || RAMPS[1])[1] : '') + ((x.rate || 1) !== 1 ? ' · ' + Math.round(x.rate * 100) + '%' : '');
  // CLIP LENGTHS (2026-11-25, by request): each piece on the timeline can carry its length. Always on
  // the piece being resized or stretched, so the figure is read as it changes; on every piece when the
  // toggle in the timeline bar is on (remembered per browser).
  const LENKEY = 'provident-video-lens';
  let LENS = false; try { LENS = localStorage.getItem(LENKEY) === '1'; } catch (e) {}
  // RIPPLE (2026-12-08, pro edit tools, by request: DaVinci Resolve's Edit page). The Video track is
  // end to end already; with Ripple on (the default, remembered per computer), a Video clip that gets
  // longer, shorter or deleted also moves every text, sound and mograph that starts at or after its end,
  // so they stay on the picture they were made for. On Sound, Text and Mograph, a trimmed END or a
  // delete closes up that track (lane) only: Music and Sound are separate lanes. Head trims there
  // behave as before. Things that start inside the changed clip stay where they are.
  const RIPKEY = 'provident-video-ripple';
  let RIPPLE = true; try { RIPPLE = localStorage.getItem(RIPKEY) !== '0'; } catch (e) {}
  let ripSkip = null;                       // what a ripple is moving: never a snap target while it moves
  const laneOf = (kind, it) => kind === 'audio' ? 'a:' + (it.track || 'music') : kind;
  function ripPlan(t0, lane, skip) {
    const out = [];
    [['audio', P.audio], ['text', P.texts], ['logo', P.logos]].forEach(([k, L]) => L.forEach(i => {
      if ((skip && skip.has(i.id)) || (lane && laneOf(k, i) !== lane)) return;
      if (i.at >= t0 - 1e-3) out.push([i, i.at]);
    }));
    return out;
  }
  function ripApply(plan, d) { plan.forEach(([i, a0]) => { i.at = Math.max(0, +(a0 + d).toFixed(4)); }); }
  // the end of a clip on the timeline, by id
  const clipEndOf = id => { const st = clipStarts(), i = P.clips.findIndex(c => c.id === id); return i < 0 ? 0 : st[i] + clipLen(P.clips[i]); };
  // TRIM MODE: ROLL, SLIP, SLIDE (2026-12-08, pro edit tools, the user's pick: "Trim mode, like Resolve").
  // T (or the Trim button) turns it on for Video clips; where you grab decides, and the cursor and a tag
  // say which: an end that has a clip beside it ROLLS the cut (one clip longer, the other shorter, the
  // video the same length); the name strip SLIDES the clip between its neighbours (the one before grows,
  // the one after gives up the same; the clip's own frames stay); the picture below SLIPS it (the same
  // slot shows other frames of its file). A photo has no frames to slip, so its body slides. An end with
  // no neighbour trims as ever. Texts, sounds and mographs are not affected by the mode.
  let TRIM = false;
  function trimZone(itEl, e, h) {
    const i = P.clips.findIndex(c => c.id === itEl.dataset.id), c = P.clips[i]; if (!c) return null;
    if (h) { const l = h.dataset.h === 'l'; return l ? (i > 0 ? { tm: 'roll', a: i - 1, b: i } : null) : (i < P.clips.length - 1 ? { tm: 'roll', a: i, b: i + 1 } : null); }
    const strip = e.clientY - itEl.getBoundingClientRect().top < 22, vid = (media[c.mid] || {}).kind === 'video';
    if (strip || !vid) return i > 0 && i < P.clips.length - 1 ? { tm: 'slide', a: i - 1, b: i + 1 } : { tm: 'none' };
    return { tm: 'slip' };
  }
  const TM_WORD = { roll: 'Roll', slip: 'Slip', slide: 'Slide', trim: 'Trim', none: 'Slide needs a clip on each side' };
  const clipLim = c => { const m = media[c.mid]; return m && m.kind === 'video' ? m.dur : 120; };
  // A grows at its end by x timeline seconds, B gives up the same at its head; x is held so both stay
  // at least 0.2 s and inside their files. Returns the x used.
  function rollPair(A, B, oa, ob, x) {
    const ra = avgR(oa), rb = avgR(ob), la = clipLen(oa), lb = clipLen(ob), bV = (media[B.mid] || {}).kind === 'video';
    const lo = Math.max(-(la - .2), bV ? -ob.in / rb : -(clipLim(B) - lb)), hi = Math.min((clipLim(A) - oa.out) / ra, lb - .2);
    x = clamp(x, lo, Math.max(lo, hi));
    A.out = Math.min(clipLim(A), fitEnd(oa, la + x));
    if (bV) B.in = Math.max(0, fitEnd(ob, lb - x, 1)); else B.out = ob.out - x;
    return x;
  }
  function tmSnap(dg, t) {             // the playhead first, then the edges as they were when the drag began
    if (snapFree) return t;
    if (Math.abs(T - t) * pps <= 14) return T;
    let best = t, bd = 8 / pps; dg.edges.forEach(v => { const d = Math.abs(v - t); if (d < bd) { bd = d; best = v; } });
    return best;
  }
  const sgn = v => (v >= 0 ? '+' : '−') + Math.abs(v).toFixed(2) + ' s';
  function trimMove(dg, d) {
    const C = id => P.clips.find(c => c.id === id);
    if (dg.tm === 'slip') {
      const c = C(dg.id), o = dg.o, r = avgR(o); if (!c) return;
      const want = -d * r, sl = clamp(want, -o.in, clipLim(c) - o.out); c.in = o.in + sl; c.out = o.out + sl;
      if (o.ramp && o.ramp.a != null) c.ramp = Object.assign({}, o.ramp, { a: o.ramp.a + sl, b: o.ramp.b + sl });   // the curve stays with the slot
      dg.tag = 'Slip ' + sgn(sl / r) + (Math.abs(want - sl) > .02 ? ' · no more footage' : ''); return;
    }
    const A = C(dg.ia), B = C(dg.ib); if (!A || !B) return;
    let x = dg.tm === 'roll' ? tmSnap(dg, dg.t0 + d) - dg.t0 : d;
    if (dg.tm === 'slide') { const s1 = tmSnap(dg, dg.t0 + d), s2 = tmSnap(dg, dg.t1 + d); x = s1 !== dg.t0 + d ? s1 - dg.t0 : s2 !== dg.t1 + d ? s2 - dg.t1 : d; }
    const want = x; x = rollPair(A, B, dg.oa, dg.ob, x);
    dg.tag = TM_WORD[dg.tm] + ' ' + sgn(x) + (Math.abs(want - x) > .02 ? ' · no more footage' : '');
  }
  // TRIM MODE ON EVERY TRACK (2026-12-08, reported: "even hovering through clips, i dont see the icons
  // changing"; that video had texts only, and the mode used to act on Video clips alone). On Text,
  // Mograph, Music and Sound an end that TOUCHES a neighbour in the same lane rolls the cut between
  // them; the item SLIDES inside its gap (a touching neighbour before grows or shrinks by the same
  // time, one after gives up or takes back its head); the picture under the name strip of a sound or
  // a video mograph SLIPS it inside its file. An end with nothing touching trims as ever.
  const isSrc = (kind, it) => { const m = media[it.mid]; return (kind === 'audio' || (kind === 'logo' && m && m.kind === 'video')) && m ? m : null; };
  const laneSorted = (kind, it) => { const ln = laneOf(kind, it); return listOf(kind).filter(i => laneOf(kind, i) === ln).sort((a, b) => a.at - b.at); };
  function freeZone(itEl, e, h) {
    const kind = itEl.dataset.kind, it = listOf(kind).find(i => i.id === itEl.dataset.id); if (!it) return null;
    const L = laneSorted(kind, it), k = L.indexOf(it), pv = L[k - 1] || null, nx = L[k + 1] || null;
    const pT = pv && Math.abs(pv.at + pv.dur - it.at) < .05 ? pv : null, nT = nx && Math.abs(it.at + it.dur - nx.at) < .05 ? nx : null;
    if (h) { const l = h.dataset.h === 'l'; return l ? (pT ? { tm: 'roll', a: pT, b: it } : null) : (nT ? { tm: 'roll', a: it, b: nT } : null); }
    if (e.clientY - itEl.getBoundingClientRect().top >= 22 && isSrc(kind, it)) return { tm: 'slip' };
    return { tm: 'slide', pv, nx, pT, nT };
  }
  // how far an item may grow at its end (more of its file) and reach back at its head
  const growEnd = (kind, o) => { const m = isSrc(kind, o); return m ? Math.max(0, (m.dur - (o.in || 0)) / (o.rate || 1) - o.dur) : 600; };
  const reachBack = (kind, o) => isSrc(kind, o) ? (o.in || 0) / (o.rate || 1) : 600;
  function freeMove(dg, d) {
    const F = id => listOf(dg.kind).find(i => i.id === id), it = F(dg.id), o = dg.o, K = dg.kind; if (!it) return;
    const end = (want, x) => (Math.abs(want - x) > .02 ? ' · ' + (dg.tm === 'slip' ? 'no more footage' : 'as far as it goes') : '');
    if (dg.tm === 'slip') {
      const m = isSrc(K, it), r = o.rate || 1, i0 = o.in || 0, want = -d * r, sl = clamp(want, -i0, Math.max(-i0, m.dur - i0 - o.dur * r));
      it.in = i0 + sl; dg.tag = 'Slip ' + sgn(sl / r) + end(want, sl); return;
    }
    if (dg.tm === 'roll') {
      const A = F(dg.ia), B = F(dg.ib), oa = dg.oa, ob = dg.ob; if (!A || !B) return;
      const want = tmSnap(dg, dg.t0 + d) - dg.t0, lo = Math.max(-(oa.dur - .2), -reachBack(K, ob)), hi = Math.min(growEnd(K, oa), ob.dur - .2);
      const x = clamp(want, lo, Math.max(lo, hi));
      A.dur = oa.dur + x; B.at = ob.at + x; B.dur = ob.dur - x; if (isSrc(K, ob)) B.in = (ob.in || 0) + x * (ob.rate || 1);
      dg.tag = 'Roll ' + sgn(x) + end(want, x); return;
    }
    const s1 = tmSnap(dg, o.at + d), s2 = tmSnap(dg, o.at + o.dur + d);
    const want = s1 !== o.at + d ? s1 - o.at : s2 !== o.at + o.dur + d ? s2 - o.at - o.dur : d;
    let lo = dg.op ? -(dg.op.dur - .2) : (dg.pvEnd || 0) - o.at, hi = dg.op ? growEnd(K, dg.op) : 600;
    if (dg.on) { hi = Math.min(hi, dg.on.dur - .2); lo = Math.max(lo, -reachBack(K, dg.on)); }
    else if (dg.nxAt != null) hi = Math.min(hi, dg.nxAt - o.at - o.dur);
    const x = clamp(want, lo, Math.max(lo, hi));
    it.at = Math.max(0, o.at + x);
    if (dg.op) { const p = F(dg.op.id); if (p) p.dur = dg.op.dur + x; }
    if (dg.on) { const n = F(dg.on.id); if (n) { n.at = dg.on.at + x; n.dur = dg.on.dur - x; if (isSrc(K, dg.on)) n.in = (dg.on.in || 0) + x * (dg.on.rate || 1); } }
    dg.tag = 'Slide ' + sgn(x) + end(want, x);
  }
  let tmTag = null;
  function tmPaint(e, word) {
    if (!word) { if (tmTag) { tmTag.remove(); tmTag = null; } return; }
    if (!tmTag) { tmTag = document.createElement('i'); tmTag.className = 'vs-tmtag'; }
    if (tmTag.parentNode !== tlin) tlin.appendChild(tmTag);
    const r = tlin.getBoundingClientRect(); tmTag.textContent = word;
    tmTag.style.left = (e.clientX - r.left) + 'px'; tmTag.style.top = (e.clientY - r.top) + 'px';
  }
  function setTrim(on) {
    TRIM = on; tl.toggleAttribute('data-trim', on); delete tl.dataset.tz; tmPaint(null);
    const b = $('#trimBtn'); if (b) { b.setAttribute('aria-pressed', on); if (on) b.dataset.on = '1'; else delete b.dataset.on; }
    toast(on ? 'Trim mode, on every track: drag where two pieces meet to roll the cut, a piece to slide it, the picture of a video or sound to slip it. T to leave.' : 'Trim mode off: drag to trim and move as before.');
  }
  const lenFmt = t => t < 60 ? (Math.round(t * 10) / 10).toFixed(1) + ' s' : fmt(t).replace(/\.\d+$/, '');
  const lenTag = (id, t) => LENS || (drag && drag.moved && !drag.done && drag.mode !== 'move' && drag.mode !== 'seek' && (drag.id === id || (drag.g && drag.g.some(x => x.id === id)))) ? '<em class="vs-len">' + lenFmt(t) + '</em>' : '';
  function clipStarts() { let t = 0; return P.clips.map(c => { const s = t; t += clipLen(c); return s; }); }
  function videoEnd() { return P.clips.reduce((a, c) => a + clipLen(c), 0); }
  function total() {
    let d = videoEnd();
    [P.audio, P.texts, P.logos].forEach(L => L.forEach(i => { d = Math.max(d, i.at + i.dur); }));
    return d;
  }
  function listOf(kind) { return kind === 'clip' ? P.clips : kind === 'audio' ? P.audio : kind === 'text' ? P.texts : P.logos; }
  function find(s) { return s ? listOf(s.kind).find(i => i.id === s.id) : null; }
  function span(kind, it) {
    if (kind !== 'clip') return [it.at, it.at + it.dur];
    const st = clipStarts()[P.clips.indexOf(it)]; return [st, st + clipLen(it)];
  }
  // A TRANSITION STRADDLES ITS CUT (2026-11-27, by request: "fix the transitions, it looks glitchy").
  // It used to run over the first `trD` seconds of the incoming clip with the outgoing one frozen on
  // its last frame underneath, so a moving shot stopped dead and then faded: a stutter at every cut.
  // Now half of it runs before the cut and half after. Before the cut the outgoing clip is still
  // playing and the incoming one waits on its first frame; after it the incoming clip plays and the
  // outgoing one rests on its last. Whichever is still is always the fainter of the two. A trimmed
  // clip uses the footage beyond its trim instead of resting (sync() plays it, silent). The track
  // stays end to end and sound still cuts on the cut. `h` is half the length, never more than half
  // of either clip, so two transitions on one clip cannot meet.
  function trOf(i) {
    const c = P.clips[i]; if (!(i > 0) || !c || !c.tr || c.tr === 'cut') return null;
    const h = Math.min((c.trD || .5) / 2, clipLen(c) / 2, clipLen(P.clips[i - 1]) / 2);
    return h > .01 ? { tr: c.tr, h } : null;
  }
  function trAt(t) {
    const st = clipStarts();
    for (let i = 1; i < P.clips.length; i++) { const x = trOf(i); if (x && t >= st[i] - x.h && t < st[i] + x.h) return { tr: x.tr, dir: trDirOf(P.clips[i]), p: (t - (st[i] - x.h)) / (2 * x.h), from: P.clips[i - 1], to: P.clips[i] }; }
    return null;
  }
  function clipAt(t) {
    const st = clipStarts();
    for (let i = 0; i < P.clips.length; i++) if (t >= st[i] && t < st[i] + clipLen(P.clips[i]) - 1e-6) return { c: P.clips[i], start: st[i], i };
    return null;
  }
  // THE SCRUBBER SHOWS WHAT IT LANDS ON (2026-11-13, by request): scrubbing or stepping onto a
  // video clip selects it, so its options are in the right rail without a click. It never takes
  // the selection from a text, graphic or sound being worked on, and never runs during playback.
  function landOn() {
    if (playing || exporting || (sel && sel.kind !== 'clip')) return;
    const a = clipAt(T), id = a && a.c.id;
    if (id && (!sel || sel.id !== id)) { sel = { kind: 'clip', id }; selPaint(); renderInspector(); }
  }
  // SPEED (2026-11-26): the selection ring alone, without rebuilding the timeline (renderAll cost
  // ~37 ms on a 17-clip video, and the scrubber ran it at every clip it crossed)
  function selPaint() {
    tlin.querySelectorAll('.vs-it').forEach(el => { const on = !!sel && sel.kind === el.dataset.kind && sel.id === el.dataset.id; if (on) el.dataset.on = '1'; else delete el.dataset.on; });
  }
  const fmt = t => { t = Math.max(0, t); const m = Math.floor(t / 60), s = t - m * 60; return m + ':' + (s < 10 ? '0' : '') + s.toFixed(2); };
  function toast(msg) { const el = $('#toast'); el.textContent = msg; el.dataset.on = '1'; clearTimeout(toast._t); toast._t = setTimeout(() => delete el.dataset.on, 3800); }

  // ── media import ─────────────────────────────────────────────────────────────────────
  const once = (el, ok, bad) => new Promise((res, rej) => {
    el.addEventListener(ok, () => res(), { once: true });
    el.addEventListener(bad || 'error', () => rej(new Error('load')), { once: true });
  });
  // A FILE'S BYTES COME WHEN THEY ARE USED (2026-12-23, by request). Boot knows every library file by its facts
  // (name, size, length, poster) and reads the bytes of the timeline's only; `blob` and `url` are empty until then.
  //   need(m)     the bytes, kept from then on (a promise; rejects when they cannot be read)
  //   bring(m)    the same, asked for from a paint: never throws, and waits 10 s after a failure
  //   bytesOf(m)  the bytes for one job, not kept (a thumbnail)
  //   see(m, fn)  a file only looked at: kept while it is among the last few, then let go. True when it is here.
  // Whatever reads m.blob or m.url of a file that may not be on the timeline goes through one of these.
  const cold = m => !!m && !m.blob, needQ = []; let needN = 0, needT = 0, SEEN = [];
  const needRun = () => { while (needN < 4 && needQ.length) { needN++; const f = needQ.shift(); f().finally(() => { needN--; needRun(); }); } };
  function need(m) {
    if (!m) return Promise.reject(new Error('media')); if (m.blob) return Promise.resolve(m); if (m._need) return m._need;
    return (m._need = new Promise((res, rej) => { needQ.push(async () => {
      try {
        const b = await DB.bytes(m); if (!b) throw new Error('gone');
        if (!m.blob) { m.blob = b; m.url = URL.createObjectURL(b); if (DB._up) DB._up[m.id] = b; }
        delete m._need; delete m._failAt; if (media[m.id] !== m) URL.revokeObjectURL(m.url);      // removed meanwhile
        res(m); arrived();
      } catch (e) { delete m._need; m._failAt = Date.now(); rej(e); } }); needRun(); }));
  }
  const bring = m => { if (cold(m) && !m._need && !(Date.now() - m._failAt < 10000)) need(m).catch(() => {}); };
  const bytesOf = async m => { const b = m.blob || await DB.bytes(m); if (!b) throw new Error('gone'); return b; };
  const usedCold = () => { const t = JSON.stringify(P); return Object.values(media).filter(m => cold(m) && t.indexOf('"' + m.id + '"') >= 0); };
  function see(m, fn) {
    if (!m) return true; SEEN = SEEN.filter(id => id !== m.id).concat(m.id);
    if (m.blob) return true;
    need(m).then(() => { if (fn) fn(); seenTrim(); }, () => {}); return false;
  }
  function seenTrim() {
    if (SEEN.length <= 6 || !DB._up) return; const t = JSON.stringify(P);
    SEEN.slice(0, -6).forEach(id => { const m = media[id];
      if (m && m.blob && DB._up[id] === m.blob && t.indexOf('"' + id + '"') < 0 && !(hear && hear.id === id)) { URL.revokeObjectURL(m.url); m.type = m.blob.type; delete m.blob; delete m.url; delete DB._up[id]; delete imgs[id]; } });
    SEEN = SEEN.slice(-6);
  }
  function arrived() {                      // filmstrips, beats and cuts wait for the bytes; so do the big pictures of Media and Generate
    dirty = true; clearTimeout(needT);
    needT = setTimeout(() => { if (drag || exporting) return arrived(); const a = document.activeElement;
      if ((mpOn() || gpOn()) && !(a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName))) renderAll(); else renderTimeline(); }, 200);
  }
  async function probe(rec) {
    rec.url = URL.createObjectURL(rec.blob);
    if (rec.kind === 'video') {
      if (rec.dur && rec.poster) return rec;
      const v = document.createElement('video'); v.muted = true; v.playsInline = true; v.preload = 'auto'; v.src = rec.url;
      await once(v, 'loadedmetadata');
      if (!v.videoWidth) throw new Error('no video track');
      rec.dur = v.duration; rec.w = v.videoWidth; rec.h = v.videoHeight;
      try {
        v.currentTime = Math.min(.2, rec.dur / 2); await once(v, 'seeked');
        const c = document.createElement('canvas'); c.height = 92; c.width = Math.round(92 * rec.w / rec.h);
        c.getContext('2d').drawImage(v, 0, 0, c.width, c.height); rec.poster = c.toDataURL('image/jpeg', .7);
      } catch (e) {}
      v.removeAttribute('src'); v.load();
    } else if (rec.kind === 'audio') {
      if (rec.dur) return rec;
      const a = document.createElement('audio'); a.preload = 'metadata'; a.src = rec.url;
      await once(a, 'loadedmetadata'); rec.dur = a.duration;
      try {                                   // peaks for the waveform, 40 a second
        const AC = window.AudioContext || window.webkitAudioContext, c = new AC();
        const buf = await c.decodeAudioData(await rec.blob.arrayBuffer()); c.close();
        const d = buf.getChannelData(0), n = Math.max(1, Math.ceil(buf.duration * 40)), step = Math.floor(d.length / n) || 1, pk = [];
        for (let i = 0; i < n; i++) { let m = 0; for (let j = i * step, e = Math.min(d.length, j + step); j < e; j += 8) { const a2 = Math.abs(d[j]); if (a2 > m) m = a2; } pk.push(Math.round(m * 100) / 100); }
        rec.peaks = pk;
      } catch (e) {}
    } else {
      // SPEED (2026-11-26): a photo is read for its size and a 92px poster once; the library and the
      // timeline show the poster, never the full file (renders run to 5504px, ten of them in view
      // were decoded at full size on every library paint)
      if (rec.w && rec.h && rec.poster) { rec.dur = 0; return rec; }
      const im = new Image(); im.decoding = 'async'; im.src = rec.url; await once(im, 'load');
      rec.w = im.naturalWidth; rec.h = im.naturalHeight; rec.dur = 0;
      if (!/svg/.test(rec.blob.type || '')) try {
        const c = document.createElement('canvas'); c.height = 92; c.width = Math.max(8, Math.round(92 * rec.w / rec.h));
        c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); rec.poster = c.toDataURL('image/jpeg', .72); rec._newPoster = true;
      } catch (e) {}
    }
    return rec;
  }
  async function addFiles(files, want, pl) {
    let added = 0, firstVideo = !P.clips.length, marked = false, at = pl ? pl.t : 0, ci = pl ? pl.i : 0;
    for (const f of Array.from(files)) {
      const ty = f.type || '';
      let kind = ty.startsWith('video') ? 'video' : ty.startsWith('audio') ? 'audio' : ty.startsWith('image') ? (want === 'logo' ? 'logo' : 'image') : null;
      if (!kind && /\.(mov|mp4|m4v|webm)$/i.test(f.name)) kind = 'video';
      if (!kind && /\.(mp3|wav|m4a|aac|ogg)$/i.test(f.name)) kind = 'audio';
      if (!kind) { toast(f.name + ' is not a video, audio or image file.'); continue; }
      const rec = { id: uid(), at: Date.now(), kind, name: f.name.replace(/\.[^.]+$/, ''), blob: f };
      if (kind === 'video' && (want === 'logo' || want === 'cmrep' || (want === 'place' && pl && pl.trk === 'logo'))) rec.gfx = 1;
      // a Claude Motion export (picked up from Downloads, or dropped here while CASV waits for one)
      const cmx = kind === 'video' && rec.gfx && CMW ? CMW : null;
      if (cmx) { rec.cm = cmx.url; if (cmx.rep && media[cmx.rep]) rec.name = media[cmx.rep].name; cmStop(); }
      try { await probe(rec); } catch (e) {
        if (kind !== 'video') { toast('Could not read ' + f.name + '.'); continue; }
        // a video Chrome cannot play (a ProRes .mov, often with a transparent background): this Mac
        // converts it to HEVC with alpha, which keeps the transparency (2026-11-26)
        try {
          if (rec.url) URL.revokeObjectURL(rec.url);
          toast('Converting ' + f.name + ' so the browser can play it…');
          const r = await fetch('/api/convert?id=' + rec.id, { method: 'PUT', body: f });
          if (!r.ok) { let m = ''; try { m = (await r.json()).error || ''; } catch (x) {} throw new Error(m || 'convert'); }
          rec.blob = new File([await r.blob()], f.name.replace(/\.[^.]+$/, '') + '.mov', { type: 'video/quicktime' });
          await probe(rec);
          toast(r.headers.get('X-CASV-Alpha') === 'opaque'
            ? f.name + ' is converted, but the file has no transparent background (ProRes 422, or exported as RGB only). For transparency, export ProRes 4444 with RGB + Alpha, or a WebM.'
            : f.name + ' is converted and in the library. Its transparency is kept.');
        } catch (e2) {
          toast(e2 && e2.message && e2.message !== 'convert' && e2.message !== 'load' ? e2.message : 'This browser cannot play ' + f.name + ', and this Mac could not convert it. Try an MP4 (H.264), or a WebM for transparency.'); continue;
        }
      }
      media[rec.id] = rec; added++; delete rec._newPoster;
      if (P.casBg) (P.casBg.media = P.casBg.media || []).push(rec.id);
      DB.put(dbRec(rec));
      if (cmx && cmx.rep) {                   // Update from Claude Motion: the new export takes the old one's places
        mark(); let n = 0; P.logos.forEach(l => { if (l.mid === cmx.rep) { l.mid = rec.id; n++; } });
        // the old export goes: its star and folder pass to the new one, which takes its name
        if (LIB.meta[cmx.rep]) { LIB.meta[rec.id] = LIB.meta[cmx.rep]; libSave(); }
        removeMedia(cmx.rep); save();
        toast(rec.name + ' is updated from Claude Motion' + (n ? ' on the timeline (' + n + (n === 1 ? ' place).' : ' places).') : '.'));
        continue;
      }
      if (want === 'place') {                 // dropped on the timeline: where the marker showed
        if (!marked) { mark(); marked = true; }
        if (kind === 'audio') {
          const tk = pl.trk === 'sfx' ? 'sfx' : 'music', keep = T; T = at; addAudio(rec.id, tk, true); T = keep;
          const a = P.audio[P.audio.length - 1]; if (a && a.mid === rec.id) { a.at = at; at += a.dur; }
        } else if ((kind === 'image' || kind === 'video') && pl.trk === 'logo' && P.clips.length) {
          const keep = T; T = at; addLogo(rec.id, true); T = keep;
          const l = P.logos[P.logos.length - 1]; if (l && l.mid === rec.id) { l.at = at; at += l.dur; }
        } else if (kind === 'video' || kind === 'image') {
          addClip(rec.id, true); const c = P.clips.pop(); P.clips.splice(Math.min(ci, P.clips.length), 0, c); ci++;
        }
        continue;
      }
      // the first video dropped goes straight onto the timeline; so does anything dropped on the stage
      if (rec.gfx) { if (P.clips.length) { addLogo(rec.id, true); const l = P.logos[P.logos.length - 1]; if (cmx && cmx.at != null && l && l.mid === rec.id) { l.at = cmx.at; const room = total() - l.at; l.dur = Math.max(.2, Math.min(rec.dur || l.dur, room > .2 ? room : l.dur)); } } }
      else if (kind === 'image' && want === 'stage' && P.clips.length) addLogo(rec.id, true);
      else if ((kind === 'video' || kind === 'image') && (firstVideo || want === 'stage')) { addClip(rec.id, true); firstVideo = false; }
      if (kind === 'audio' && want === 'stage') addAudio(rec.id, 'music', true);
    }
    if (added && P.drive && P.drive.set && !syncOn() && Date.now() - syncTold > 60000) { syncTold = Date.now(); setTimeout(() => toast('Open the Drive link (the cloud button) to put this in ' + P.drive.set.name + ' › Video › Assets.'), 4000); }
    if (added) {
      const k = Object.values(media).pop().kind;
      if (want !== 'stage' && want !== 'place') tab = k === 'audio' ? 'audio' : k === 'logo' || want === 'logo' || want === 'cmrep' ? 'logos' : 'media';
      renderAll();
    }
  }
  function removeMedia(id, aside) {           // aside: moved to _work/<port>-removed, not deleted
    if (hear && hear.id === id) hearStop();
    if (LIB.meta[id]) { delete LIB.meta[id]; libSave(); }
    mark();
    P.clips = P.clips.filter(c => c.mid !== id); P.audio = P.audio.filter(c => c.mid !== id); P.logos = P.logos.filter(c => c.mid !== id);
    if (media[id]) URL.revokeObjectURL(media[id].url);
    delete media[id]; if (aside && DB.aside) DB.aside(id); else DB.del(id);
    if (sel && !find(sel)) sel = null;
    renderAll();
  }

  // ── adding things to the timeline ────────────────────────────────────────────────────
  function addClip(mid, quiet) {
    const m = media[mid]; if (!m) return;
    if (!quiet) mark();
    const c = { id: uid(), mid, in: 0, out: m.kind === 'image' ? 3 : m.dur, vol: 1, mute: false, fit: 'fill', z: 100, fx: 50, fy: 50 };
    P.clips.push(c); sel = { kind: 'clip', id: c.id };
    if (!quiet) renderAll();
  }
  function addAudio(mid, track, quiet) {
    const m = media[mid]; if (!m) return;
    if (!quiet) mark();
    const end = videoEnd(), at = track === 'music' ? 0 : T;
    const dur = track === 'music' && end > 0 ? Math.min(m.dur, end) : m.dur;
    const a = { id: uid(), mid, at, dur, in: 0, vol: track === 'music' ? .8 : 1, fi: 0, fo: track === 'music' ? 1 : 0, track };
    P.audio.push(a); sel = { kind: 'audio', id: a.id };
    if (!quiet) renderAll();
  }
  // Detach audio: the clip's own sound becomes a piece on the Music track (the same file, no copy),
  // lined up under the clip and at its speed, and the clip is muted. The loudness read doubles
  // as the test that the file has any sound at all.
  async function detachAudio(c) {
    const m = c && media[c.mid]; if (!m || m.kind !== 'video' || m._det) return;
    if (!m.peaks) {
      m._det = true; toast('Reading the sound…');
      try {
        const AC = window.AudioContext || window.webkitAudioContext, x = new AC();
        const buf = await x.decodeAudioData(await (await bytesOf(m)).arrayBuffer()); x.close();
        const d = buf.getChannelData(0), n = Math.max(1, Math.ceil(buf.duration * 40)), step = Math.floor(d.length / n) || 1, pk = [];
        for (let i = 0; i < n; i++) { let q = 0; for (let j = i * step, e = Math.min(d.length, j + step); j < e; j += 8) { const v = Math.abs(d[j]); if (v > q) q = v; } pk.push(Math.round(q * 100) / 100); }
        m.peaks = pk; DB.put(dbRec(m));
      } catch (e) {} finally { m._det = false; }
    }
    const i = P.clips.indexOf(c);
    if (i < 0) return;
    if (!m.peaks || !m.peaks.some(v => v > .01)) { toast('This clip has no sound to detach.'); return; }
    mark();
    const a = { id: uid(), mid: c.mid, at: clipStarts()[i], dur: clipLen(c), in: c.in, vol: c.mute ? 1 : c.vol, fi: 0, fo: 0, track: 'music' };
    const ar = avgR(c); if (Math.abs(ar - 1) > .002) a.rate = ar;      // a ramped clip's sound comes off at one even speed, as long as the clip
    c.mute = true; P.audio.push(a); sel = { kind: 'audio', id: a.id };
    save(); renderAll(); toast('Sound moved to the Music track. The clip itself is now muted.' + (c.ramp ? ' A sound piece plays at one even speed, so it no longer follows the ramp.' : ''));
    return a;
  }
  // EXTEND PHOTO (2026-11-25): CAS's Generative fill editor (genfill.js, the helper on :7315), opened on
  // a photo clip. It fills the frame around the photo with Firefly or Nano Banana; the result is a
  // NEW photo in the media list and the clip is pointed at it, so Undo and the original both remain.
  // Firefly is the engine it opens on here until the user picks another (asked for by name).
  // ADD PEOPLE TO THIS PHOTO (2026-12-01): for People: In the scene on a photo with nobody in it. Nano Banana 2.1 paints
  // people in, already mid-activity and each doing something different (the Extra direction says who and what). The price
  // is asked first and shown for a yes; the result is a NEW photo on the clip, like Extend photo, so Undo and the original
  // stay, and nothing is spent on video until the user has seen it.
  const PPLX = { busy: '', msg: '', t0: 0 };
  async function peopleAdd(c) {
    const m = c && media[c.mid]; if (!m || m.kind !== 'image' || PPLX.busy) return;
    try { await need(m); } catch (e) { toast('The photo could not be read.'); return; }
    const image = await new Promise(res => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => res(''); r.readAsDataURL(m.blob); });
    if (!image) { toast('The photo could not be read.'); return; }
    const id = uid() + uid().slice(0, 3), body = { id, image, note: String(c.moveNote || '').trim() };
    PPLX.busy = c.id; PPLX.msg = 'Asking Higgsfield for the price…'; PPLX.t0 = Date.now(); renderAll();
    let q; try { q = await api('/api/people/cost', body); } catch (e) { q = { error: e.message }; }
    PPLX.busy = ''; renderAll();
    if (q.error) { toast('No price came back (' + q.error + ').'); return; }
    const who = body.note ? '“' + body.note.slice(0, 80) + '”' : 'two to four people, chatting, sitting or enjoying the view';
    if (!(await ask('Add people to this photo?', 'Nano Banana 2.1 paints ' + who + ' into the photo, already in the middle of what they are doing. It comes back as a new photo on this clip; the original stays in Your media. This spends ' + q.credits + ' credits from your Higgsfield balance.', 'Spend ' + q.credits + ' credits'))) return;
    PPLX.busy = c.id; PPLX.msg = 'Painting the people in… about a minute.'; PPLX.t0 = Date.now(); renderAll();
    try {
      const r = await api('/api/people/make', body); if (r.error) throw new Error(r.error);
      const blob = await (await fetch('/_animate/' + r.file)).blob(), ext = r.file.split('.').pop();
      const rec = { id: uid(), kind: 'image', name: (m.name || 'Photo') + ' with people', blob: new File([blob], 'with-people.' + ext, { type: blob.type || 'image/png' }) };
      await probe(rec); media[rec.id] = rec; DB.put(dbRec(rec));
      if (P.casBg) (P.casBg.media = P.casBg.media || []).push(rec.id);
      PPLX.busy = '';
      if (P.clips.indexOf(c) < 0) { renderAll(); toast('The photo with people is in Your media.'); return; }
      mark(); c.mid = rec.id; c.pmode = 'scene'; c.people = true; delete c.genPrompt; delete c.genPromptBy;
      save(); renderAll(); toast('People added. Check the photo, then set up the take. The original is still in Your media.');
    } catch (e) { PPLX.busy = ''; renderAll(); toast('The people could not be added (' + e.message + ').'); }
  }
  function extendPhoto(c) {
    const m = c && media[c.mid], G = window.ProvidentGenfill; if (!G || !m || m.kind !== 'image') return;
    if (cold(m)) { need(m).then(() => extendPhoto(c), () => toast('The photo could not be read.')); return; }
    try { if (!localStorage.getItem('provident-genfill-engine')) localStorage.setItem('provident-genfill-engine', 'firefly'); } catch (e) {}
    const sizes = [{ key: '9x16', label: '9:16', W: 1080, H: 1920, pad: [260, 100, 460, 100] }, { key: '1x1', label: '1:1', W: 1080, H: 1080, pad: [80, 80, 80, 80] }];
    // in the background (2026-12-08): the run goes on with the editor closed; Use lands only while the clip
    // still shows this photo. No reload survival here (a CASV photo is a blob URL of this page).
    G.open({ src: m.url, sizes, start: P.size, owner: 'casv:' + c.id, title: 'Clip photo',
      current: () => { const mm = media[c.mid]; return mm && mm.url; }, onApply: (key, url) => {
      (async () => {
        const blob = await (await fetch(url)).blob();
        const rec = { id: uid(), kind: 'image', name: (m.name || 'Photo') + ' extended ' + (key === '1x1' ? '1x1' : '9x16'), blob: new File([blob], 'extended.jpg', { type: blob.type || 'image/jpeg' }) };
        await probe(rec); media[rec.id] = rec; lset(rec.id, 'from', m.id);     // the Media page shows it as this photo's after
        if (P.casBg) (P.casBg.media = P.casBg.media || []).push(rec.id);
        DB.put(dbRec(rec));
        if (P.clips.indexOf(c) < 0) { renderAll(); toast('The extended photo is in Your media.'); return; }
        mark(); c.mid = rec.id; c.fit = 'fill'; c.z = 100; c.fx = 50; c.fy = 50;
        save(); renderAll(); toast('Photo extended. The original is still in Your media.');
      })().catch(() => toast('The extended photo could not be added.'));
    } });
  }
  // a new text or component joins the stack of the text it is added after (its edge and alignment)
  const alBeside = () => { const s0 = find(sel); return s0 && sel.kind === 'text' && !s0.call && T >= s0.at && T < s0.at + s0.dur ? s0 : null; };
  function addText(preset, near) {
    mark();
    const base = { id: uid(), at: T, dur: 3, eyebrow: '', text: 'Your Headline Here', sub: '', size: 'Medium', pos: 'bottom', align: 'left', anim: 'rise', washOn: true, wash: 55 };
    const pre = {
      headline: {},
      full: { eyebrow: 'New launch', sub: 'One supporting line under the headline.' },
      caption: { text: 'A short caption', size: 'Small', anim: 'fade' },
      centre: { pos: 'centre', align: 'centre', size: 'Large', anim: 'lines' },
      number: { eyebrow: 'Starting from', text: 'AED 2.4M', size: 'Jumbo', anim: 'words' }
    }[preset] || {};
    const t = Object.assign(base, pre);
    if (near && preset !== 'centre') { const by = alBeside(); if (by) { t.pos = by.pos || 'bottom'; t.align = by.align || 'left'; } }
    t.pre = preset; alJoin(t); P.texts.push(t); sel = { kind: 'text', id: t.id }; renderAll();
  }
  function addLogo(mid, quiet) {
    if (!media[mid]) return;
    if (!quiet) mark();
    // never past the end of the video: at the very end it steps back so it is on screen
    const mm = media[mid], vid = mm.kind === 'video', want0 = vid ? Math.max(.2, mm.dur || 5) : 5;
    const end = total(); let at = T, dur = want0;
    if (end > 0) { if (end - at < 1) at = Math.max(0, end - 3); dur = Math.min(want0, end - at); }
    const frameLike = vid && mm.w && mm.h && Math.abs(mm.w / mm.h - G().w / G().h) < .04;
    const l = { id: uid(), mid, at, dur, x: 50, y: 50, w: vid ? (frameLike ? 100 : 60) : 30, op: 100, fade: !vid, tint: vid ? 'orig' : P.brand.tint === 'match' ? 'match' : 'orig' };
    if (vid) l.in = 0;
    if (!frameLike) alJoin(l); else if (!P.texts.length && !P.logos.length) P.lay = 1;   // a full-frame one is a background, not an item of the layout
    P.logos.push(l); sel = { kind: 'logo', id: l.id };
    if (at !== T) T = at;
    if (!quiet) renderAll();
  }

  // ── cut, duplicate, delete ───────────────────────────────────────────────────────────
  function split() {
    let tg = null;
    if (sel) { const it = find(sel), sp = it && span(sel.kind, it); if (sp && T > sp[0] + .05 && T < sp[1] - .05) tg = { kind: sel.kind, it }; }
    if (!tg) { const a = clipAt(T); if (a && T > a.start + .05 && T < a.start + clipLen(a.c) - .05) tg = { kind: 'clip', it: a.c }; }
    if (!tg) { toast('Move the playhead inside a clip to cut it.'); return; }
    mark();
    const it = tg.it, L = listOf(tg.kind); if (tg.kind === 'clip') rampPin(it);
    const nb = Object.assign({}, it, { id: uid() });
    if (tg.kind === 'clip') {
      const st = span('clip', it)[0]; nb.in = fileAt(it, T - st); it.out = nb.in;
      delete nb.tr; delete nb.trD; delete nb.trDir;       // the transition belongs to the cut it was put on, not to this new one
    } else {
      const d = T - it.at; nb.at = T; nb.dur = it.dur - d; it.dur = d;
      if (tg.kind === 'audio') { nb.in = it.in + d * (it.rate || 1); it.fo = 0; nb.fi = 0; }
      // a video mograph's second piece carries on from the cut, not from its first frame (2026-11-27, fix)
      if (tg.kind === 'logo' && (media[it.mid] || {}).kind === 'video') { nb.in = (it.in || 0) + d * (it.rate || 1); }
    }
    if (nb.m) nb.m = JSON.parse(JSON.stringify(nb.m));   // a component piece edits on its own
    L.splice(L.indexOf(it) + 1, 0, nb);
    sel = { kind: tg.kind, id: nb.id }; renderAll();
  }
  // CUT AT MARKERS (2026-11-24): a video clip is cut at each scene change found in its file, a
  // voiceover piece (Sound track) at each voice pause. File times, so speed and trims hold; a cut
  // nearer than 0.2 s to an end or to the cut before it is skipped. The pieces stay where they were.
  const sceneCuts = c => { const m = media[c.mid], r = c.rate || 1, out = []; if (!m || m.kind !== 'video' || !m.cuts) return out;
    m.cuts.slice().sort((x, y) => x - y).forEach(t => { if (t > (out.length ? out[out.length - 1] : c.in) + .2 * r && t < c.out - .2 * r) out.push(t); }); return out; };
  const voiceCuts = a => { const m = media[a.mid], r = a.rate || 1, end = a.in + a.dur * r, out = []; if (a.track !== 'sfx' || !m) return out;
    voiceStops(m).forEach(t => { if (t > (out.length ? out[out.length - 1] : a.in) + .2 * r && t < end - .2 * r) out.push(t); }); return out; };
  function cutAtMarkers(kind, one) {
    const L = kind === 'clip' ? P.clips : P.audio, cutsOf = kind === 'clip' ? sceneCuts : voiceCuts;
    const jobs = (one ? [one] : L.slice()).map(it => [it, cutsOf(it)]).filter(j => j[1].length);
    if (!jobs.length) {
      const wait = kind === 'clip' && (one ? [one] : P.clips).some(c => { const m = media[c.mid]; return m && m.kind === 'video' && !m.cuts; });
      toast(wait ? 'Still looking for scene changes. Try again in a moment.' : kind === 'clip' ? 'No scene changes were found to cut at.' : 'No voice pauses were found to cut at.'); return 0;
    }
    mark(); let made = 0;
    jobs.forEach(([it, cuts]) => {
      if (kind === 'clip') rampPin(it);
      const r = it.rate || 1, parts = [it], end = kind === 'clip' ? it.out : it.in + it.dur * r, fo = it.fo;
      cuts.forEach(t => { const nb = Object.assign({}, parts[parts.length - 1], { id: uid(), in: t }); if (kind === 'clip') { delete nb.tr; delete nb.trD; delete nb.trDir; } else nb.fi = 0; parts.push(nb); });
      parts.forEach((p, i) => { const to = i + 1 < parts.length ? parts[i + 1].in : end;
        if (kind === 'clip') p.out = to; else { if (i) p.at = it.at + (p.in - it.in) / r; p.dur = (to - p.in) / r; p.fo = i + 1 < parts.length ? 0 : fo; } });
      L.splice.apply(L, [L.indexOf(it) + 1, 0].concat(parts.slice(1))); made += cuts.length;
    });
    save(); renderAll();
    toast((made === 1 ? '1 cut' : made + ' cuts') + ' made at ' + (kind === 'clip' ? 'scene changes.' : 'voice pauses.'));
    return made;
  }
  function del() {
    const it = find(sel); if (!it) return;
    mark();
    const gone = [...hiKeys()].map(k => { const i = k.indexOf(':'), kind = k.slice(0, i), x = find({ kind, id: k.slice(i + 1) }); return x && { kind, it: x, sp: span(kind, x) }; }).filter(Boolean);
    gone.forEach(g => { const L = listOf(g.kind), x = L.indexOf(g.it); if (x >= 0) L.splice(x, 1); });
    if (RIPPLE) ripDel(gone);
    multi.clear(); pick.clear(); sel = null;
    T = Math.min(T, total()); renderAll();
  }
  // RIPPLE DELETE: latest first, so each shift is measured where the earlier ones have not moved it.
  // A Video clip pulls every track in behind it by its length; elsewhere only that lane's own hole
  // closes, and only as much of it as nothing else on the lane still covers.
  function ripDel(gone) {
    gone.slice().sort((a, b) => b.sp[0] - a.sp[0]).forEach(g => {
      const [a, b] = g.sp, len = b - a;
      if (g.kind === 'clip') { ripApply(ripPlan(b, null), -len); return; }
      const lane = laneOf(g.kind, g.it), later = ripPlan(a + 1e-3, lane); if (!later.length) return;
      const next = Math.min(...later.map(x => x[1])), L = listOf(g.kind);
      const cover = L.filter(i => laneOf(g.kind, i) === lane && i.at < a + 1e-3).reduce((m, i) => Math.max(m, i.at + i.dur), a);
      const d = Math.min(next, b) - Math.max(a, Math.min(cover, next)); if (d > 1e-3) ripApply(later, -d);
    });
  }
  function dup() {
    const it = find(sel); if (!it) return;
    mark(); const L = listOf(sel.kind), nb = Object.assign({}, it, { id: uid() });
    if (nb.m) nb.m = JSON.parse(JSON.stringify(Object.assign({}, nb.m, { id: 'c' + nb.id })));
    if (sel.kind !== 'clip') nb.at = it.at + it.dur;
    L.splice(L.indexOf(it) + 1, 0, nb); sel = { kind: sel.kind, id: nb.id }; renderAll();
  }

  // ── audio graph: every element runs through a gain so volume, fades and export share one path ──
  function ensureCtx() {
    if (!actx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      actx = new AC(); master = actx.createGain(); master.connect(actx.destination);
    }
    if (actx.state === 'suspended') actx.resume();
  }
  function wire(el) {
    if (!actx || el._g) return;
    try { const s = actx.createMediaElementSource(el); el._g = actx.createGain(); s.connect(el._g); el._g.connect(master); } catch (e) {}
  }
  function setVol(el, v) { wire(el); if (el._g) { el._g.gain.value = v; el.volume = 1; } else el.volume = clamp(v, 0, 1); }
  function elFor(map, id, tag, url) {
    let el = map[id];
    if (!el) {
      el = map[id] = document.createElement(tag); el.preload = 'auto'; el.playsInline = true; el.src = url;
      el.addEventListener('seeked', () => { dirty = true; stats.seeked++; });
      el.addEventListener('loadeddata', () => { dirty = true; });
    }
    return el;
  }
  function imgFor(m) {
    if (cold(m)) { bring(m); return new Image(); }      // blank until its bytes are here
    let im = imgs[m.id];
    if (!im) { im = imgs[m.id] = new Image(); im.onload = () => { dirty = true; }; im.src = m.url; }
    return im;
  }
  // Slave every media element to the timeline clock.
  function drive(el, want, on, vol) {
    if (!on) { if (!el.paused) el.pause(); return; }
    const end = isFinite(el.duration) ? el.duration - .03 : want;
    const tail = want >= end;                 // the last frames of the file: nothing left to play
    want = clamp(want, 0, Math.max(0, end));
    setVol(el, vol);
    if (playing) {
      // THE END OF A FILE RESTS ON ITS LAST FRAME (2026-11-17). A video that has run out is
      // "ended", which reads as paused, and play() on an ended video starts it again from 0. So a
      // clip that used its file to the very end flashed its first frame, was sought back, ran out
      // again, and the clock (held while a clip seeks) never reached the next clip.
      if (tail || el.ended) { if (!el.paused) el.pause(); if (!tail && !el.seeking) el.currentTime = want; return; }
      if (el.paused) { if (Math.abs(el.currentTime - want) > .05) el.currentTime = want; const p = el.play(); if (p && p.catch) p.catch(() => {}); }
      else if (Math.abs(el.currentTime - want) > .3) el.currentTime = want;
    } else {
      if (!el.paused) el.pause();
      if (!el.seeking && Math.abs(el.currentTime - want) > .02) el.currentTime = want;
    }
  }
  // AUDIO DUCKING (2026-12-08, pro edit tools; the user's pick: −12 dB, on by default). Music drops under a
  // voiceover by `a.duck` dB (default −12; 0 = off), easing down over the 0.3 s before the voice starts and
  // back up over the 0.3 s after it ends. A voiceover is a Sound-track piece with a caption script, heard
  // words, or "voice" in its name; plain sound effects do not duck the music. In sync(), so the export
  // (which records what plays) hears exactly the same.
  const DUCK_EASE = .3;
  function isVoice(a) { if (a.track !== 'sfx') return false; const m = media[a.mid] || {}; return !!(a.cap || (m.words && m.words.length) || /voice|narrat/i.test(m.name || '')); }
  const duckDb = a => a.duck == null ? -12 : +a.duck;
  function duckGain(a, t) {
    const db = duckDb(a); if (a.track !== 'music' || !(db < 0)) return 1;
    let w = 0;
    P.audio.forEach(v => { if (v === a || !isVoice(v)) return; w = Math.max(w, clamp(Math.min((t - v.at + DUCK_EASE) / DUCK_EASE, (v.at + v.dur + DUCK_EASE - t) / DUCK_EASE), 0, 1)); });
    return 1 - w * (1 - Math.pow(10, db / 20));
  }
  function sync() {
    const st = clipStarts(); let hold = false;
    const live = {};
    P.clips.forEach((c, i) => {
      const m = media[c.mid]; if (!m || m.kind !== 'video') return;
      live[c.id] = 1;
      if (cold(m)) { bring(m); if (m._need && T >= st[i] && T < st[i] + clipLen(c)) hold = true; return; }      // still coming: the clock waits for it
      const el = elFor(vel, c.id, 'video', m.url), len = clipLen(c);
      const on = T >= st[i] && T < st[i] + len;
      // the clock already runs SPD times as fast (tick), so the file position never counts SPD again: at 2x a
      // clip used to be asked for twice as far in as it should be, and sought to catch up (fixed 2026-12-15)
      const want = fileAt(c, T - st[i]); let pr = spdAt(c, want) * SPD;
      // on a ramp the speed changes every frame, so the video is steered onto the curve (up to 20% faster or
      // slower) instead of drifting until it has to be sought, which would hold the clock
      if (c.ramp && playing && !el.paused && !el.seeking) pr *= 1 + clamp((want - el.currentTime) * 2, -.2, .2);
      pr = clamp(pr, .0625, 16);
      if (Math.abs(el.playbackRate - pr) > (c.ramp ? pr * .01 : 0)) { el.playbackRate = pr; try { el.preservesPitch = true; } catch (e) {} }
      // Its picture runs on, silent, through the half of a transition that lies outside it: after its
      // end always (drive() rests it on the file's last frame when nothing is left), before its start
      // only when the file has that much footage ahead of the trim; otherwise it waits on its first frame.
      const xi = trOf(i), xo = trOf(i + 1), hIn = xi && fileAt(c, -xi.h) >= -.001 ? xi.h : 0, hOut = xo ? xo.h : 0;
      const vis = on || (T >= st[i] - hIn && T < st[i]) || (T >= st[i] + len && T < st[i] + len + hOut);
      drive(el, want, vis, on && !c.mute ? c.vol : 0);
      if (vis && playing && (el.seeking || el.readyState < 2)) hold = true;
      // pre-roll the next clip so the cut (and a transition into it) lands on a decoded frame
      const pre = fileAt(c, -hIn);         // where its picture starts: ahead of the trim when the transition plays that footage
      if (!vis && st[i] > T && st[i] - T < 1.2 && !el.seeking && Math.abs(el.currentTime - pre) > .02) el.currentTime = pre;
    });
    Object.keys(vel).forEach(id => { if (!live[id]) { vel[id].pause(); vel[id].removeAttribute('src'); delete vel[id]; } });
    const liveG = {};
    P.logos.forEach(l => {
      const m = media[l.mid]; if (!m || m.kind !== 'video') return;
      liveG[l.id] = 1;
      if (cold(m)) { bring(m); if (m._need && T >= l.at && T < l.at + l.dur) hold = true; return; }
      const el = elFor(gvel, l.id, 'video', m.url); el.muted = true;
      const rel = T - l.at, on = rel >= 0 && rel < l.dur, lr = l.rate || 1;
      if (el.playbackRate !== lr * SPD) el.playbackRate = lr * SPD;     // TIME STRETCH on a video mograph (2026-11-27)
      drive(el, (l.in || 0) + rel * lr, on, 0);
      if (on && playing && (el.seeking || el.readyState < 2)) hold = true;
      if (!on && l.at > T && l.at - T < 1.2 && !el.seeking && Math.abs(el.currentTime - (l.in || 0)) > .02) el.currentTime = l.in || 0;   // pre-roll
    });
    Object.keys(gvel).forEach(id => { if (!liveG[id]) { gvel[id].pause(); gvel[id].removeAttribute('src'); delete gvel[id]; } });
    const liveA = {};
    P.audio.forEach(a => {
      const m = media[a.mid]; if (!m) return;
      liveA[a.id] = 1;
      if (cold(m)) { bring(m); if (m._need && T >= a.at && T < a.at + a.dur) hold = true; return; }
      const el = elFor(ael, a.id, 'audio', m.url), rel = T - a.at, on = rel >= 0 && rel < a.dur;
      let g = a.vol;
      if (a.fi > 0) g *= clamp(rel / a.fi, 0, 1);
      if (a.fo > 0) g *= clamp((a.dur - rel) / a.fo, 0, 1);
      g *= duckGain(a, T);
      const r = a.rate || 1;                 // speed: the timeline length covers dur * rate seconds of the file, pitch kept
      if (el.playbackRate !== r * SPD) { el.playbackRate = r * SPD; try { el.preservesPitch = true; } catch (e) {} }
      drive(el, a.in + rel * r, on && playing, g);
    });
    Object.keys(ael).forEach(id => { if (!liveA[id]) { ael[id].pause(); ael[id].removeAttribute('src'); delete ael[id]; } });
    // THE CLOCK WAITS, SO EVERYTHING WAITS (2026-12-04, by request: "one video clip is stuck playing"). While one
    // element seeks or loads, the clock holds; the others used to play on, drift past .3 s, get sought back, and hold
    // the clock again, so two videos on screen at once (a clip and a video mograph) pulled each other back and the
    // playhead crawled (3 s of timeline in 22 s) while the pictures kept moving. Now a hold pauses every element that
    // is playing; drive() starts them again, in step, on the first frame the clock moves.
    if (hold && playing) [vel, gvel, ael].forEach(o => Object.keys(o).forEach(id => { if (!o[id].paused) o[id].pause(); }));
    return hold;
  }

  // ── transport ────────────────────────────────────────────────────────────────────────
  let lastNow = 0;
  function play() {
    if (!total()) return;
    ensureCtx(); if (hearStop()) renderLib(); SPD = 1; REV = 0;
    if (T >= total() - .02) T = 0;
    trStop = null; playing = true; lastNow = performance.now(); paintTransport();
  }
  function pause() { trStop = null; playing = false; SPD = 1; REV = 0; sync(); paintTransport(); shPaint(); }
  // J K L (2026-12-08, pro edit tools): L plays, again 2x, 4x, 8x; J the same backwards (silent, the
  // picture seeks frame by frame); K stops. Holding K, J or L steps one frame. Space still plays at 1x.
  let SPD = 1, REV = 0, kHeld = false;
  function shPaint() { const t = $('#shTag'); if (!t) return; const w = REV ? REV + '× back' : playing && SPD !== 1 ? SPD + '×' : ''; t.textContent = w; t.hidden = !w; }
  function shuttle(dir) {
    if (kHeld) { if (playing || REV) pause(); seek(T + dir / 30); landOn(); return; }
    if (dir > 0) {
      if (REV) { REV = 0; }
      if (playing) SPD = Math.min(8, SPD * 2); else { play(); SPD = 1; }
    } else {
      if (playing) pause();
      REV = REV ? Math.min(8, REV * 2) : 1; lastNow = performance.now();
    }
    shPaint();
  }
  // I and O (2026-12-08): the start or the end of the selected piece (or of the clip under the playhead)
  // comes to the playhead. A clip keeps its place and gives up the frames before or after; with Ripple on
  // what follows moves with it. On Sound, Text and Mograph the start trims in place; the end ripples
  // its lane, like a dragged end.
  function trimTo(side) {
    let kind = sel && sel.kind, it = find(sel), sp = it && span(kind, it);
    if (!sp || T <= sp[0] + .05 || T >= sp[1] - .05) { const a = clipAt(T); it = a && T > a.start + .05 && T < a.start + clipLen(a.c) - .05 ? a.c : null; kind = 'clip'; sp = it && span(kind, it); }
    if (!it) { toast('Move the playhead inside a clip or a selected piece to trim it there.'); return; }
    if (playing || REV) pause();
    mark(); const [a, b] = sp, r = it.rate || 1;
    if (kind === 'clip') {
      const plan = RIPPLE ? ripPlan(b, null) : null;
      if (side === 'in') { const m = media[it.mid] || {}; if (m.kind === 'video') { const f = fileAt(it, T - a); rampPin(it); it.in = f; } else it.out -= (T - a); } else { const f = fileAt(it, T - a); rampPin(it); it.out = f; }
      if (plan) ripApply(plan, -(side === 'in' ? T - a : b - T));
      if (side === 'in') T = a;                // the frame that was under the playhead is now the clip's first
    } else if (side === 'in') {
      const d = T - a, content = kind === 'audio' || (kind === 'logo' && (media[it.mid] || {}).kind === 'video');
      it.at = T; it.dur -= d; if (content) it.in = (it.in || 0) + d * r;
    } else {
      const plan = RIPPLE ? ripPlan(b, laneOf(kind, it), new Set([it.id])) : null;
      it.dur = T - a; if (plan) ripApply(plan, -(b - T));
    }
    sel = { kind, id: it.id }; dirty = true; renderAll();
  }
  function seek(t) { T = clamp(t, 0, Math.max(0, total())); dirty = true; paintPlayhead(); }
  // Scrubbing lands on whole frames, and locks onto the start and end of whatever is near.
  function edges(skipId) {
    const c = [0]; let acc = 0; P.clips.forEach(k => { acc += clipLen(k); c.push(acc); });
    [P.audio, P.texts, P.logos].forEach(L => L.forEach(i => { if (!(skipId instanceof Set ? skipId.has(i.id) : i.id === skipId) && !(ripSkip && ripSkip.has(i.id))) c.push(i.at, i.at + i.dur); }));
    markers().forEach(t => c.push(t));
    return c;
  }
  function magnet(t) {
    const tol = 9 / pps; let best = null, bd = tol;
    edges().forEach(v => { const d = Math.abs(v - t); if (d < bd) { bd = d; best = v; } });
    return best == null ? Math.round(t * 30) / 30 : best;
  }
  function tick(now) {
    if (playing) {
      const hold = sync();
      if (!hold) T += (now - lastNow) / 1000 * SPD;
      lastNow = now;
      const back = trStop && T >= trStop.at ? trStop.back : null; if (back != null) { pause(); seek(back); }
      const end = total();
      if (playing && T >= end) { T = end; playing = false; sync(); paintTransport(); if (exporting) finishExport(); }
      draw(); paintPlayhead(); if (back != null) dirty = true;      // the cut's own frames are still to be fetched
    } else if (REV) {                        // J: backwards, a frame at a time, silent (no element plays in reverse)
      T = Math.max(0, T - (now - lastNow) / 1000 * REV); lastNow = now;
      if (T <= 0) { REV = 0; shPaint(); }
      draw(); sync(); paintPlayhead();
    } else if (dirty) {
      // PAINT FIRST, then ask for the next frame. The other way round, a scrub that keeps moving
      // starts a new seek before the frame that just arrived is painted, and the picture only
      // catches up when the pointer stops.
      draw(); sync(); paintPlayhead();
    }
    requestAnimationFrame(tick);
  }

  // ── painting the frame ───────────────────────────────────────────────────────────────
  const G = () => SIZES[P.size];
  function setFont(px, wt, track, hd) {
    if (ART.look) wt = lookW(wt, hd ? ART.look.wH : ART.look.wB);
    cx.font = wt + ' ' + px + 'px ' + (hd ? ART.fontHead : ART.font);
    try { cx.letterSpacing = (track * px).toFixed(2) + 'px'; } catch (e) {}
  }
  function wrap(str, maxW) {
    const out = [];
    String(str || '').split('\n').forEach(par => {
      const words = par.split(/\s+/).filter(Boolean); let line = '';
      if (!words.length) { out.push(''); return; }
      words.forEach(w => {
        const tr = line ? line + ' ' + w : w;
        if (line && cx.measureText(tr).width > maxW) { out.push(line); line = w; } else line = tr;
      });
      out.push(line);
    });
    return out;
  }
  // `**like this**` marks a brass highlight. It can start and stop inside a word, and runs on
  // across line breaks. Returns lines of { s: plain text, words: [{ s, runs: [{ s, hi }] }], hi }.
  const plain = s => String(s || '').replace(/\*\*/g, '');
  function wrapHi(str, maxW) {
    const out = []; let hi = false;
    String(str || '').split('\n').forEach(par => {
      const words = []; let cur = null;
      par.split(/(\*\*|\s+)/).forEach(part => {
        if (part === '**') hi = !hi;
        else if (!part || /^\s+$/.test(part)) cur = null;
        else { if (!cur) { cur = { s: '', runs: [] }; words.push(cur); } cur.s += part; cur.runs.push({ s: part, hi }); }
      });
      if (!words.length) { out.push({ s: '', words: [] }); return; }
      let line = [];
      const flush = () => { out.push({ s: line.map(w => w.s).join(' '), words: line, hi: line.some(w => w.runs.some(r => r.hi)) }); line = []; };
      words.forEach(w => {
        if (line.length && cx.measureText(line.map(x => x.s).join(' ') + ' ' + w.s).width > maxW) flush();
        line.push(w);
      });
      flush();
    });
    return out;
  }
  // one word at x, in its own colours; returns where the next word starts
  function putWord(w, x, y, sp) {
    w.runs.forEach(r => { cx.fillStyle = r.hi ? ART.brass : ART.ink; cx.fillText(r.s, x, y); x += cx.measureText(r.s).width; });
    cx.fillStyle = ART.ink; return x + sp;
  }
  function putRow(r, x, y) {
    if (!r.hi) { cx.fillText(r.s, x, y); return; }
    const sp = cx.measureText(' ').width; r.words.forEach(w => { x = putWord(w, x, y, sp); });
  }
  function drawCover(src, sw, sh, c) {
    const g = G(); if (!sw || !sh) return;
    const fill = c.fit !== 'fit', s = (fill ? Math.max(g.w / sw, g.h / sh) : Math.min(g.w / sw, g.h / sh)) * (c.z || 100) / 100;
    const dw = sw * s, dh = sh * s;
    cx.drawImage(src, (g.w - dw) * (c.fx == null ? 50 : c.fx) / 100, (g.h - dh) * (c.fy == null ? 50 : c.fy) / 100, dw, dh);
  }
  // The copy block: eyebrow (tracked caps 500), headline (Regular 400 on the thumbnail scale),
  // sub line (Light 300). The headline steps DOWN the scale to fit; it never shrinks off it.
  // An item of the shared layout (tx.auto) comes from alPlan(), at the size and place it was given; `step` is the
  // plan asking for the block some sizes down.
  function layoutText(tx, step) {
    const au = !!tx.auto; if (au && step == null) { const e = alOf(tx); return e ? e.L : { rows: [], h: 0, top: 0, x: 0, maxW: 0 }; }
    const g = G(), maxW = au ? alCol(tx).w : g.w - g.l - g.r, k = g.k;
    let idx = Math.max(0, ART.order.indexOf(tx.size) - (step || 0)), L = null, sc = 1;
    for (; idx >= 0; idx--) {
      const rows = []; let y = 0;
      const px = ART.sizes[ART.order[idx]] * k * sc, eb = Math.max(24, ART.eyebrow * (k < 1 ? .85 : 1)), sb = Math.max(24, ART.sub * (k < 1 ? .8 : 1) * sc);
      if (tx.eyebrow) { setFont(eb, 500, ART.eyeTrack); const es = plain(tx.eyebrow).toUpperCase(); (au ? wrap(es, maxW) : [es]).forEach((e1, i) => { y += i ? eb * 1.3 : eb; rows.push({ s: e1, px: eb, wt: 500, tr: ART.eyeTrack, y }); }); y += Math.max(px * .2, eb * .8); }   // 2026-11-13: was px * .16, which closed up at the smaller sizes
      if (tx.text) {
        setFont(px, 400, ART.headTrack, 1);
        wrapHi(tx.text, maxW).forEach((ln, i) => { y += i ? px * ART.leads[leadOf(tx)] : px * .8; rows.push(Object.assign(ln, { px, wt: 400, tr: ART.headTrack, y, head: 1 })); });
      }
      if (tx.sub) {
        setFont(sb, 300, 0); y += Math.max(px * .26, sb * .7);   // was px * .22
        wrapHi(tx.sub, maxW).forEach((ln, i) => { y += i ? sb * 1.3 : sb * 1.05; rows.push(Object.assign(ln, { px: sb, wt: 300, tr: 0, y })); });
      }
      const last = rows[rows.length - 1];
      L = { rows, h: last ? y + last.px * .22 : 0 };
      const wide = au ? Math.max(0, ...rows.map(q => { setFont(q.px, q.wt, q.tr, q.head); return cx.measureText(q.s).width; })) : 0;
      if (wide > maxW + 1 && !idx && sc === 1) { sc = Math.max(.3, maxW / wide * .99); idx++; continue; }   // one long word (a web address) at the smallest size: shrunk to the column
      if (L.h <= g.h * ART.maxBlock && !(idx && wide > maxW + 1)) break;   // a word wider than the column steps down too
    }
    const b = P.brand, lg = ART.logoPx * (b.scale / 100) * 2.4, bon = brandOn();
    let top;
    if (tx.pos === 'top') top = g.t + (bon && b.vpos === 'top' ? lg : 0);
    else if (tx.pos === 'centre') top = (g.h - L.h) / 2;
    else top = g.h - g.b - L.h - (bon && b.vpos === 'bottom' ? lg : 0);
    L.top = top; L.x = tx.align === 'centre' ? g.w / 2 : g.l; L.maxW = maxW;
    return L;
  }
  // FOCUS PULL (2026-12-08, text motion: depth of field). 'focus': the text comes out of a blur while the
  // picture behind it softens, held while it is up, reversed as it leaves. 'defocus': the reverse; the
  // text arrives sharp on a soft picture and at its end the focus racks back to the picture as the text
  // blurs away. A lens blur on the whole picture (no depth model yet). tb: the text's blur 0–1, pw: the
  // picture's 0–1, a: the text's opacity. Paused on the selected text: the held state (text sharp).
  const FPULL = { in: .9, out: .6, rack: 1, text: 22, pic: 9 };   // seconds; blur px at 1080 wide
  function focusAt(t, rel, still) {
    const k = t.anim; if (k !== 'focus' && k !== 'defocus') return null;
    if (still) return { tb: 0, pw: 1, a: 1 };
    const d = t.dur;
    if (k === 'focus') {
      const ri = Math.min(FPULL.in, d / 3), ro = Math.min(FPULL.out, d / 3), w = Math.min(ease(rel / ri), ease((d - rel) / ro));
      return { tb: 1 - w, pw: w, a: Math.min(ease(rel / (ri * .4)), ease((d - rel) / ro)) };
    }
    const rk = Math.min(FPULL.rack, d / 2), w = ease((d - rel) / rk), a0 = ease(rel / .45);
    return { tb: 1 - w, pw: Math.min(a0, w), a: Math.min(a0, w) };
  }
  // the picture's blur in px: the strongest focus pull on screen (end cards and callouts have none)
  function picBlur() {
    let w = 0;
    P.texts.forEach(t => { if (T >= t.at && T < t.at + t.dur && !t.call) { const f = focusAt(t, T - t.at, !playing && sel && sel.id === t.id); if (f && f.pw > w) w = f.pw; } });
    return w * FPULL.pic * G().w / 1080;
  }
  const blurPx = v => 'blur(' + v.toFixed(2) + 'px)';
  // PARALLAX (2026-12-08, text motion): the text goes between a photo's background and its foreground,
  // and the three move at different rates while the text is up, like a camera moving through the scene.
  // 'parallax' pushes in (the foreground grows fastest), 'pardrift' slides sideways (the foreground
  // travels furthest). The foreground is the rembg cut-out of the photo, made once by the helper
  // (/api/work/matte, kept as <id>.fg.png beside the photo). Photos only: on a video clip, or with the
  // cut-out service off, the text simply fades in on top. `PAR`: each layer's share of the move.
  const PAR = { bg: .05, txt: .08, fg: .14 };
  const mattes = {};
  function matteOf(mid) {
    let m = mattes[mid]; if (m) return m.st === 'ok' ? m.im : null;
    m = mattes[mid] = { st: 'wait' };
    toast('Cutting the foreground out of the photo for the parallax…');
    m.p = fetch('/api/work/matte?id=' + mid).then(async r => {
      if (!r.ok) { const j = await r.json().catch(() => ({})); throw new Error(j.error || 'The photo could not be cut out.'); }
      const im = new Image(); im.src = URL.createObjectURL(await r.blob()); await im.decode();
      m.im = im; m.st = 'ok'; dirty = true;
    }).catch(e => { m.st = 'no'; toast('Parallax: ' + e.message + ' The text sits on top of the photo.'); });
    return null;
  }
  const isPar = t => (t.anim === 'parallax' || t.anim === 'pardrift') && !t.call && !t.comp;
  // the photo under the playhead and the parallax text over it, and how far its camera has moved. The
  // camera belongs to the whole clip: held at its start before the text arrives and at its end after
  // the text has gone, so nothing jumps while the photo is up. Paused on the text: the end.
  function parFor(c) {
    const i = P.clips.indexOf(c), m = c && media[c.mid]; if (i < 0 || !m || m.kind === 'video') return null;
    const s0 = clipStarts()[i], e = s0 + clipLen(c), t = P.texts.find(t => isPar(t) && t.at < e - 1e-6 && t.at + t.dur > s0 + 1e-6); if (!t) return null;
    const on = T >= t.at && T < t.at + t.dur, still = on && !playing && sel && sel.id === t.id;
    return { t, on, c, u: still ? 1 : clamp((T - t.at) / t.dur, 0, 1), fg: matteOf(m.id), drift: t.anim === 'pardrift' };
  }
  // one layer's camera: k is its share of the move. Push in: scale 1 → 1 + k about the centre. Drift:
  // held at 1 + k (so the edges stay covered) and carried from +k/2 to −k/2 of the width.
  function parCam(pz, k) {
    const g = G(), s = 1 + (pz.drift ? k : k * pz.u), dx = pz.drift ? (.5 - pz.u) * k * g.w : 0;
    cx.translate(g.w / 2 + dx, g.h / 2); cx.scale(s, s); cx.translate(-g.w / 2, -g.h / 2);
  }
  // every photo under a parallax text, cut out before an export starts (null: nothing to wait for)
  function matteWait() {
    const ps = [];
    P.texts.forEach(t => { if (!isPar(t)) return; const a = clipAt(t.at + .01), m = a && media[a.c.mid]; if (!m || m.kind === 'video') return; matteOf(m.id); if (mattes[m.id].st === 'wait') ps.push(mattes[m.id].p); });
    Object.keys(TRK).forEach(id => { if (TRK[id].st === 'wait' && TRK[id].p) ps.push(TRK[id].p); });   // and tracks under way
    return ps.length ? Promise.race([Promise.all(ps), new Promise(r => setTimeout(r, 90000))]) : null;
  }
  // TRACKING (2026-12-08, text motion): 'glue' sticks the text flat on the wall, facade or floor behind
  // it and turns, shrinks and slides with it as the camera moves (perspective); 'pin' only carries it
  // with that place (it stays upright and the same size). The helper follows the text's box through the
  // video clip under the text's start (POST /api/track, casv-track.py with OpenCV) and answers one
  // homography per frame, from the box at the text's start to where it is in that frame (clip pixels).
  // The answer is kept with the text (`trk`, keyed on the clip, its stretch of file, the box and the
  // size), so it is asked for once, again after the text is moved (600 ms after it stops), never while
  // nothing changed. Until it arrives, or over a photo, the text is drawn flat and fades in.
  const TRK = {};                      // per text id: { st: 'wait' | 'err', key, msg, p }
  // 'stand' (2026-12-08, user: "i want the 3d text tracking in the videos 3d motion" → "Standing in the
  // scene"): the helper solves the camera from the same surface, takes it as the ground, stands the text
  // upright on its foot line like a sign, and answers the homography from the flat box to that card as
  // each frame's camera sees it; drawn exactly like 'glue'.
  const isTrk = t => (t.anim === 'glue' || t.anim === 'stand' || t.anim === 'pin') && !t.call && !t.comp;
  // ACROSS CUTS (2026-12-09, user: "tracking text is really not working"): a text that runs over a cut
  // was tracked only on the clip under its start, so after the cut it sat still. Each video clip under
  // the text now has its own track (`tx.trks`, by clip id), from where the text is laid out at the moment
  // that clip takes over; `tx.trk` (one clip, 2026-12-08) is still read for the clip it was made on.
  function trkSegs(t) {
    const st = clipStarts(), e = t.at + t.dur, out = [];
    P.clips.forEach((c, i) => {
      const s0 = st[i], s1 = s0 + clipLen(c), m = media[c.mid];
      if (Math.min(e, s1) - Math.max(t.at, s0) < .12 || !m || m.kind !== 'video') return;   // a sliver at a cut stays flat
      out.push({ c, start: s0, i, from: Math.max(t.at, s0), to: Math.min(e, s1) });
    });
    return out;
  }
  const trkGet = (t, a) => (t.trks && t.trks[a.c.id]) || (t.trk && t.trk.mid === a.c.mid && Math.abs((t.trk.t0 || 0) - fileAt(a.c, Math.max(t.at, a.start) - a.start)) < .02 ? t.trk : null);
  const trkSt = t => Object.keys(TRK).filter(k => k.split('|')[0] === t.id).map(k => TRK[k]);
  function clipFrame(c) {              // drawCover's mapping for a clip: canvas = source × s + (ox, oy)
    const g = G(), m = media[c.mid] || {}, el = vel[c.id], sw = (el && el.videoWidth) || m.w, sh = (el && el.videoHeight) || m.h; if (!sw || !sh) return null;
    const s = (c.fit !== 'fit' ? Math.max(g.w / sw, g.h / sh) : Math.min(g.w / sw, g.h / sh)) * (c.z || 100) / 100;
    return { s, ox: (g.w - sw * s) * (c.fx == null ? 50 : c.fx) / 100, oy: (g.h - sh * s) * (c.fy == null ? 50 : c.fy) / 100 };
  }
  function textBox(tx, L) {            // the rows as drawn: [x, y, w, h] on the canvas
    let x0 = 1e9, x1 = -1e9;
    L.rows.forEach(r => { setFont(r.px, r.wt, r.tr, r.head); const w = cx.measureText(r.s).width, a = tx.align === 'centre' ? L.x - w / 2 : L.x; x0 = Math.min(x0, a); x1 = Math.max(x1, a + w); });
    return [x0, L.top, x1 - x0, L.h];
  }
  const mul3 = (A, B) => [0, 1, 2].flatMap(r => [0, 1, 2].map(c => A[r * 3] * B[c] + A[r * 3 + 1] * B[3 + c] + A[r * 3 + 2] * B[6 + c]));
  function inv3(m) {
    const [a, b, c, d, e, f, g, h, i] = m, A = e * i - f * h, B = f * g - d * i, C = d * h - e * g, D = a * A + b * B + c * C;
    return [A, c * h - b * i, b * f - c * e, B, a * i - c * g, c * d - a * f, C, b * g - a * h, a * e - b * d].map(v => v / D);
  }
  const ap3 = (M, x, y) => { const w = M[6] * x + M[7] * y + M[8]; return [(M[0] * x + M[1] * y + M[2]) / w, (M[3] * x + M[4] * y + M[5]) / w]; };
  function trkLine(t) {
    if (!trkSegs(t).length) return 'Put the text over a video clip: it follows the wall or place behind it.';
    const ss = trkSt(t), w = ss.find(o => o.st === 'wait'), er = ss.find(o => o.st === 'err');
    if (w) return 'Following the surface behind the text…';
    if (er) return er.msg;
    const sg = trkSegs(t), got = sg.map(a => trkGet(t, a)).filter(Boolean), n = got.reduce((x, k) => x + k.frames.length, 0);
    if (got.length) return (t.anim === 'stand' ? 'Stands on the ground behind the text as the camera moves (' : 'Follows the surface behind the text (') + n + ' frames' + (sg.length > 1 ? ', ' + sg.length + ' clips' : '') + '). Move the text and it is followed again.';
    return 'It is followed when you stop moving the text.';
  }
  function trkNote(t) { const el = $('#trkNote'); if (el && sel && sel.id === t.id) el.textContent = trkLine(t); }
  function trkAsk(tx, a, key, box, t0, t1) {
    const id = tx.id + '|' + a.c.id;
    if (trkAsk.k[id] === key) return; trkAsk.k[id] = key;
    clearTimeout(trkAsk.t[id]);
    trkAsk.t[id] = setTimeout(() => {
      if (drag) { trkAsk.k[id] = ''; return; }               // still being moved: the next paint asks again
      const o = TRK[id] = { st: 'wait', key }; trkNote(tx);
      o.p = fetch('/api/track', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: a.c.mid, t0, t1, box, stand: tx.anim === 'stand' }) })
        .then(async r => { const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || 'Tracking failed.'); (tx.trks = tx.trks || {})[a.c.id] = { key, mid: a.c.mid, box, t0, frames: j.frames }; if (tx.trk && tx.trk.mid === a.c.mid) delete tx.trk; delete TRK[id]; save(); })
        .catch(e => { TRK[id] = { st: 'err', key, msg: e.message }; toast(e.message); })
        .then(() => { dirty = true; trkNote(tx); });
    }, 600);
  }
  trkAsk.k = {}; trkAsk.t = {};
  // → { M (canvas → canvas, start → now), glue } for a tracked text, or null (draw it flat)
  function trkNow(tx, L) {
    const sg = trkSegs(tx); if (!sg.length) return null;
    const b = textBox(tx, L);
    // the clip under the playhead; before the text, its first clip; after it, its last
    const on0 = sg.find(a => T >= a.from - 1e-6 && T < a.to) || (T < sg[0].from ? sg[0] : sg[sg.length - 1]);
    let cur = null;
    sg.forEach(a => {                    // every clip under the text is asked for, so a cut finds its track ready
      const f = clipFrame(a.c); if (!f) return;
      const t0 = fileAt(a.c, a.from - a.start), t1 = fileAt(a.c, a.to - a.start);
      const box = [(b[0] - f.ox) / f.s, (b[1] - f.oy) / f.s, b[2] / f.s, b[3] / f.s].map(Math.round);
      const key = [a.c.mid, t0.toFixed(2), t1.toFixed(2), box.join(','), P.size].join('|') + (tx.anim === 'stand' ? '|stand' : '') + '|v2';   // v2 (2026-12-09): new shots, the card through the laid-out text
      let k = trkGet(tx, a);
      if (!k || k.key !== key) {
        const s = TRK[tx.id + '|' + a.c.id]; if (!(s && s.key === key)) trkAsk(tx, a, key, box, t0, t1);
        if (k && /\|stand(\||$)/.test(k.key) !== (tx.anim === 'stand')) k = null;   // meanwhile the last track of the same clip and kind carries it
      }
      if (a === on0) cur = { a, f, k, t0, t1 };
    });
    if (!cur || !cur.k) return null;
    const { a, f, k, t0, t1 } = cur;
    // the clip's file time now: the frame on screen when its video is up, else the clock's
    const on = clipAt(T), el = vel[a.c.id];
    const ft = on && on.c === a.c ? (el && el.readyState >= 2 ? el.currentTime : fileAt(a.c, T - a.start)) : T < a.from ? t0 : t1;
    const F = k.frames; let lo = 0, hi = F.length - 1;
    if (ft >= F[hi][0]) lo = hi; else while (hi - lo > 1) { const m = (lo + hi) >> 1; if (F[m][0] <= ft + 1e-3) lo = m; else hi = m; }
    const C = [f.s, 0, f.ox, 0, f.s, f.oy, 0, 0, 1];
    return { M: mul3(mul3(C, F[lo].slice(1)), inv3(C)), glue: tx.anim === 'glue' || tx.anim === 'stand', box: b };
  }
  // the perspective warp: Canvas 2D is affine only, so the flat text is drawn into its own canvas and
  // WebGL maps every pixel of the picture back through the inverse homography (exact, no seams), then
  // the result is drawn onto the picture like any other layer (preview and export alike)
  const warp = (() => {
    let gl, c, uM, uS, uD;
    function init() {
      c = document.createElement('canvas'); gl = c.getContext('webgl', { premultipliedAlpha: true, alpha: true, antialias: false }); if (!gl) return false;
      const sh = (ty, src) => { const o = gl.createShader(ty); gl.shaderSource(o, src); gl.compileShader(o); return o; }, pr = gl.createProgram();
      gl.attachShader(pr, sh(gl.VERTEX_SHADER, 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}'));
      gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, 'precision highp float;uniform sampler2D t;uniform mat3 M;uniform vec2 S;uniform vec2 D;void main(){vec2 p=vec2(gl_FragCoord.x,D.y-gl_FragCoord.y);vec3 q=M*vec3(p,1.);if(q.z<=0.)discard;vec2 uv=q.xy/q.z/S;if(uv.x<0.||uv.y<0.||uv.x>1.||uv.y>1.)discard;gl_FragColor=texture2D(t,uv);}'));
      gl.linkProgram(pr); if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) { gl = null; return false; } gl.useProgram(pr);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      const loc = gl.getAttribLocation(pr, 'a'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]].forEach(x => gl.texParameteri(gl.TEXTURE_2D, x[0], x[1]));
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      uM = gl.getUniformLocation(pr, 'M'); uS = gl.getUniformLocation(pr, 'S'); uD = gl.getUniformLocation(pr, 'D'); return true;
    }
    // src: any canvas; Mi: picture → src pixels, row-major; W × H: the picture; clip [x, y, w, h]: only there
    return (src, Mi, W, H, clip) => {
      if (!gl && !init()) return null;
      W = W || src.width; H = H || src.height;
      if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
      gl.viewport(0, 0, W, H);
      if (clip) { gl.enable(gl.SCISSOR_TEST); gl.scissor(clip[0], H - clip[1] - clip[3], clip[2], clip[3]); } else gl.disable(gl.SCISSOR_TEST);
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
      gl.uniformMatrix3fv(uM, false, [Mi[0], Mi[3], Mi[6], Mi[1], Mi[4], Mi[7], Mi[2], Mi[5], Mi[8]]);
      gl.uniform2f(uS, src.width, src.height); gl.uniform2f(uD, W, H); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      return c;
    };
  })();
  // 3D TEXT (2026-12-08, text motion; the user: "not really 3d with depth, i just want it moving in 3d
  // space"). No extrusion, no thickness: each line (or word, `by3`) is a flat card that arrives through
  // 3D space in perspective and stays flat once it lands. 'swing' turns in on Y from its left edge,
  // 'tilt' stands up from lying back (on X, from its foot), 'fly' comes in from far away, 'card' turns
  // in on Y about its own centre. The pieces go one after another, eased in and out over 1.1 s; while it is up, the whole text
  // turns a few degrees on Y (`D3.drift`); it leaves by the same move, faster. The vanishing point is
  // the text's centre, the focal length 1.2 × the width. Each card is drawn flat into its own canvas and
  // carried onto the picture by `warp()` (the tracking's WebGL), its homography from the 4 projected
  // corners (`homog`). No WebGL: drawn flat, as a fade.
  const D3 = { in: 1.1, out: .5, gapL: .12, gapW: .07, drift: 4, f: 1.2, ang: { swing: 75, tilt: 72, card: 88 }, far: 3 };
  const is3d = t => !!D3.ang[t.anim] || t.anim === 'fly';
  const eio = p => { p = clamp(p, 0, 1); return p < .5 ? 4 * p * p * p : 1 - Math.pow(2 - 2 * p, 3) / 2; };   // a camera's move: eases in and out
  function homog(s, d) {               // the 3×3 (row-major) that carries 4 points s onto 4 points d
    const A = [], b = [];
    for (let i = 0; i < 4; i++) { const [x, y] = s[i], [u, v] = d[i]; A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]); b.push(u); A.push([0, 0, 0, x, y, 1, -v * x, -v * y]); b.push(v); }
    for (let c = 0; c < 8; c++) {
      let p = c; for (let r = c + 1; r < 8; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r;
      [A[c], A[p]] = [A[p], A[c]]; [b[c], b[p]] = [b[p], b[c]];
      for (let r = 0; r < 8; r++) { if (r === c) continue; const f = A[r][c] / A[c][c]; for (let k = c; k < 8; k++) A[r][k] -= f * A[c][k]; b[r] -= f * b[c]; }
    }
    return b.map((v, i) => v / A[i][i]).concat(1);
  }
  // a card's 4 corners on the picture: r = [x, y, w, h] at rest, a = 0 at rest … 1 fully away, dr the
  // whole text's turn (degrees), V the vanishing point, f the focal length. null when it is behind or edge-on
  function d3Corners(mode, r, a, dr, V, f) {
    const rad = Math.PI / 180, ry = (p, deg, px) => { const c = Math.cos(deg * rad), s = Math.sin(deg * rad), dx = p[0] - px; return [px + dx * c, p[1], p[2] + dx * s]; };
    let P3 = [[r[0], r[1], 0], [r[0] + r[2], r[1], 0], [r[0] + r[2], r[1] + r[3], 0], [r[0], r[1] + r[3], 0]];
    if (mode === 'swing') P3 = P3.map(p => ry(p, D3.ang.swing * a, r[0]));
    else if (mode === 'card') P3 = P3.map(p => ry(p, D3.ang.card * a, r[0] + r[2] / 2));
    else if (mode === 'tilt') { const c = Math.cos(D3.ang.tilt * a * rad), s = Math.sin(D3.ang.tilt * a * rad), py = r[1] + r[3]; P3 = P3.map(p => { const dy = p[1] - py; return [p[0], py + dy * c, p[2] - dy * s]; }); }
    else P3 = P3.map(p => [p[0], p[1], p[2] + a * D3.far * f]);
    if (dr) P3 = P3.map(p => ry(p, dr, V[0]));
    if (P3.some(p => f + p[2] < f * .05)) return null;
    return P3.map(p => [V[0] + (p[0] - V[0]) * f / (f + p[2]), V[1] + (p[1] - V[1]) * f / (f + p[2])]);
  }
  function d3Draw(tx, L, rel, still, vis) {
    const g = G(), main = cx, pad = 6, f = D3.f * g.w, byW = tx.by3 === 'word';
    const pc = d3Draw.pc || (d3Draw.pc = document.createElement('canvas'));
    // the pieces as they rest: [x, baseline, w, row, word | null]
    const ps = [];
    L.rows.forEach(r => {
      setFont(r.px, r.wt, r.tr, r.head);
      const y = L.top + r.y, w = cx.measureText(r.s).width, x0 = tx.align === 'centre' ? L.x - w / 2 : L.x;
      if (byW && r.words && r.words.length > 1) { const sp = cx.measureText(' ').width; let x = x0; r.words.forEach(wd => { const ww = wd.runs.reduce((s, q) => s + cx.measureText(q.s).width, 0); ps.push([x, y, ww, r, wd]); x += ww + sp; }); }
      else ps.push([x0, y, w, r, null]);
    });
    const bx0 = Math.min(...ps.map(p => p[0])), bx1 = Math.max(...ps.map(p => p[0] + p[2])), V = [(bx0 + bx1) / 2, L.top + L.h / 2];
    const dr = still ? 0 : D3.drift * (clamp(rel / tx.dur, 0, 1) * 2 - 1), q = still ? 1 : eio((tx.dur - rel) / D3.out), gap = byW ? D3.gapW : D3.gapL;
    ps.forEach((p, i) => {
      const r = p[3], pin = still ? 1 : eio((rel - i * gap) / D3.in), al = still ? 1 : Math.min(ease((rel - i * gap) / (D3.in * .45)), q);
      if (al <= 0) return;
      const a = Math.max(1 - pin, 1 - q), rect = [p[0] - pad, p[1] - r.px * .95 - pad, p[2] + pad * 2, r.px * 1.25 + pad * 2];
      const pw = Math.ceil(rect[2]), ph = Math.ceil(rect[3]);
      if (pc.width !== pw || pc.height !== ph) { pc.width = pw; pc.height = ph; } else pc.getContext('2d').clearRect(0, 0, pw, ph);
      cx = pc.getContext('2d'); setFont(r.px, r.wt, r.tr, r.head); cx.textBaseline = 'alphabetic'; cx.textAlign = 'left'; cx.fillStyle = ART.ink;
      const lx = p[0] - rect[0], ly = p[1] - rect[1];
      if (p[4]) putWord(p[4], lx, ly, 0); else putRow(r, lx, ly);
      cx = main;
      const d = a < 1e-4 && !dr ? null : d3Corners(tx.anim, rect, a, dr, V, f);
      cx.save(); cx.globalAlpha = al * (vis == null ? 1 : vis);
      if (!d) { if (a < 1e-4 && !dr) cx.drawImage(pc, rect[0], rect[1]); cx.restore(); return; }
      const H = homog([[0, 0], [pw, 0], [pw, ph], [0, ph]], d);
      const xs = d.map(v => v[0]), ys = d.map(v => v[1]), cl = [Math.max(0, Math.floor(Math.min(...xs)) - 2), Math.max(0, Math.floor(Math.min(...ys)) - 2)];
      cl.push(Math.min(g.w, Math.ceil(Math.max(...xs)) + 2) - cl[0], Math.min(g.h, Math.ceil(Math.max(...ys)) + 2) - cl[1]);
      const wc = cl[2] > 0 && cl[3] > 0 ? warp(pc, inv3(H), g.w, g.h, cl) : null;
      if (wc) cx.drawImage(wc, cl[0], cl[1], cl[2], cl[3], cl[0], cl[1], cl[2], cl[3]);
      else if (!(cl[2] > 0 && cl[3] > 0)) {} else cx.drawImage(pc, rect[0], rect[1]);
      cx.restore();
    });
    cx = main;
  }
  function drawText(tx) {
    // paused on the selected item: show it finished, so what is being edited is never mid-effect
    const still = alStill(tx);
    const g = G(), rel = still ? 99 : T - tx.at, L = layoutText(tx), vis = alVis(tx), rise = tx.auto ? AL.rise : 46;
    if (!L.rows.length || !vis) return;
    const out = (tx.anim === 'none' || still ? 1 : ease((tx.dur - rel) / .3)) * vis, inn = tx.anim === 'none' ? 1 : ease(rel / .45);
    const fo = focusAt(tx, rel, still), env = (fo ? fo.a : Math.min(inn, out)) * (fo ? vis : 1);
    // THE WASH BEHIND A TEXT (2026-11-27, by request): the mograph's controls (on/off, CAS's scrim
    // colours or a hex, intensity). Centred copy gets an overlay over the whole picture; copy at the
    // top or bottom gets a scrim that runs from that edge to just past the text and fades out.
    const wo = washOf(tx);
    if (wo.on && (!tx.auto || (drawText.pz && drawText.pz.t === tx))) {   // the shared layout paints one wash per edge (alWash)
      const WC = washRgb(tx.washHex);
      const a = wo.a / 100 * env, y0 = L.top - 20, y1 = L.top + L.h + 20, f = 320;
      let gr;
      if (tx.pos === 'top') { gr = cx.createLinearGradient(0, 0, 0, y1 + f); gr.addColorStop(0, 'rgba(' + WC + ',' + a + ')'); gr.addColorStop(y1 / (y1 + f), 'rgba(' + WC + ',' + a * .8 + ')'); gr.addColorStop(1, 'rgba(' + WC + ',0)'); cx.fillStyle = gr; cx.fillRect(0, 0, g.w, y1 + f); }
      else if (tx.pos === 'centre') { cx.fillStyle = 'rgba(' + WC + ',' + (a * .85).toFixed(3) + ')'; cx.fillRect(0, 0, g.w, g.h); }
      else { gr = cx.createLinearGradient(0, y0 - f, 0, g.h); gr.addColorStop(0, 'rgba(' + WC + ',0)'); gr.addColorStop(f / (g.h - y0 + f), 'rgba(' + WC + ',' + a * .8 + ')'); gr.addColorStop(1, 'rgba(' + WC + ',' + a + ')'); cx.fillStyle = gr; cx.fillRect(0, y0 - f, g.w, g.h - y0 + f); }
    }
    // tracked: glued, the rows go into their own canvas and are warped onto the picture; pinned, moved
    const tk = isTrk(tx) ? trkNow(tx, L) : null, main = cx;
    let pin = null;
    if (tk && tk.glue) {
      const oc = drawText.oc || (drawText.oc = document.createElement('canvas'));
      if (oc.width !== g.w || oc.height !== g.h) { oc.width = g.w; oc.height = g.h; }
      cx = oc.getContext('2d'); cx.setTransform(1, 0, 0, 1, 0, 0); cx.clearRect(0, 0, g.w, g.h);
    } else if (tk) { const b = tk.box, cxy = [b[0] + b[2] / 2, b[1] + b[3] / 2], to = ap3(tk.M, cxy[0], cxy[1]); pin = [to[0] - cxy[0], to[1] - cxy[1]]; }
    cx.fillStyle = ART.ink; cx.textBaseline = 'alphabetic';
    let wi = 0;
    if (is3d(tx)) d3Draw(tx, L, rel, still, vis);
    else L.rows.forEach((r, i) => {
      setFont(r.px, r.wt, r.tr, r.head);
      const y = L.top + r.y, w = cx.measureText(r.s).width, x0 = tx.align === 'centre' ? L.x - w / 2 : L.x;
      cx.textAlign = 'left';
      const p = ease((rel - i * .08) / .5);
      cx.save();
      if (drawText.pz && drawText.pz.t === tx) parCam(drawText.pz, PAR.txt);
      if (pin) cx.translate(pin[0], pin[1]);
      if (tx.anim === 'rise') { cx.globalAlpha = p * out; putRow(r, x0, y + (1 - p) * rise); }
      else if (tx.anim === 'lines') {
        cx.globalAlpha = out; cx.beginPath(); cx.rect(0, y - r.px * .95, g.w, r.px * 1.25); cx.clip();
        putRow(r, x0, y + (1 - p) * r.px * 1.25);
      } else if (tx.anim === 'words' && r.head) {
        let x = x0; const sp = cx.measureText(' ').width;
        r.words.forEach(wd => {
          const q = ease((rel - wi * .11) / .4); wi++;
          cx.globalAlpha = q * out; x = putWord(wd, x, y + (1 - q) * 18, sp);
        });
      } else if (fo) {
        cx.globalAlpha = fo.a * vis; const b = fo.tb * FPULL.text * g.w / 1080;
        if (b > .3) cx.filter = blurPx(b);
        putRow(r, x0, y);
      } else { cx.globalAlpha = env; putRow(r, x0, y); }
      cx.restore();
    });
    if (cx !== main) {
      try { cx.letterSpacing = '0px'; } catch (e) {}
      const oc = cx.canvas; cx = main;
      const wc = warp(oc, inv3(tk.M), g.w, g.h);
      cx.drawImage(wc || oc, 0, 0);                             // no WebGL: flat, where it was set
    }
    try { cx.letterSpacing = '0px'; } catch (e) {}
    { const e = tx.auto && alOf(tx); hits[tx.id] = e ? { kind: 'text', x: e.x, y: e.y, w: e.w, h: e.h } : { kind: 'text', x: g.l, y: L.top, w: L.maxW, h: L.h }; }
  }
  // A graphic has its own place and size in each size. x / y / w are the 9:16's; the Square's live in
  // `sq` once it is moved or resized there. Until then the Square derives them: the same place, at
  // 1080/1920 of the width, so two graphics stacked on the Reel do not land on each other (their gap
  // is a share of the HEIGHT, which is 56% as tall on the Square, while widths stayed the same).
  const SQW = 1080 / 1920;
  function lgeo(l) { return P.size === '1x1' ? (l.sq || { x: l.x, y: l.y, w: l.w * SQW }) : l; }                    // to read
  function lgeoW(l) { if (P.size !== '1x1') return l; if (!l.sq) l.sq = { x: l.x, y: l.y, w: Math.round(l.w * SQW * 10) / 10 }; return l.sq; }   // to write
  // the navy wash behind a graphic: the whole frame, the brand navy (ART.wash), at the graphic's
  // own fade and opacity
  // the wash colours are CAS's scrim swatches (CampaignStudio.SCRIMS), dark grounds and light ones
  const WASHES = {
    dark: [['Brand navy', '#1A2942'], ['Deep navy', '#0F1B2D'], ['Slate', '#2F4960'], ['Charcoal', '#2B2B2B'], ['Warm black', '#1A1614'], ['Black', '#000000']],
    light: [['Cream', '#ECE7DF'], ['Paper', '#FAF8F4'], ['White', '#FFFFFF'], ['Mist', '#E9E4DB'], ['Stone', '#D4CFC4'], ['Sand', '#DCD5C7']]
  };
  const washName = h => { h = String(h || WASHES.dark[0][1]).toLowerCase(); const w = WASHES.dark.concat(WASHES.light).find(x => x[1].toLowerCase() === h); return w ? w[0] : h.toUpperCase(); };
  const washRgb = h => { if (ART.look) return ART.wash; const m = /^#?([0-9a-f]{6}|[0-9a-f]{3})$/i.exec(String(h || '').trim()); if (!m) return ART.wash;
    const x = m[1].length === 3 ? m[1].replace(/./g, c => c + c) : m[1]; return [0, 2, 4].map(i => parseInt(x.substr(i, 2), 16)).join(','); };
  // a text's or component's wash: the mograph's fields; a text saved before 2026-11-27 had `scrim` alone
  const washOf = t => t.washOn === undefined ? { on: (+t.scrim || 0) > 0, a: +t.scrim || 0 } : { on: !!t.washOn, a: t.wash == null ? 55 : +t.wash };
  function drawWash(l) {
    if (!l.washOn) return;
    const g = G(), rel = T - l.at, k = (l.fade && !alStill(l) ? Math.min(ease(rel / .35), ease((l.dur - rel) / .3)) : 1);
    cx.save(); cx.globalAlpha = 1; cx.fillStyle = 'rgba(' + washRgb(l.washHex) + ',' + ((l.wash == null ? 40 : l.wash) / 100 * k * (l.op / 100)).toFixed(3) + ')'; cx.fillRect(0, 0, g.w, g.h); cx.restore();
  }
  function drawLogo(l) {
    const m = media[l.mid]; if (!m) return;
    if (m.kind === 'video') {                 // a motion graphic: its own frame, its own colours
      const el = gvel[l.id]; if (!el || !el.videoWidth || (el.readyState < 2 && !el._shown)) return; el._shown = 1;
      const rel = T - l.at, vw = el.videoWidth, vh = el.videoHeight;
      // A FULL-FRAME MOTION GRAPHIC COVERS EVERY SIZE (2026-11-26, by request: "overlay mograph should
      // crop on 1:1"): one made for the Reel (9:16, at full width there) fills the Square too,
      // centred and cropped top and bottom, instead of standing in it as a narrow column
      const { x, y, w, h } = logoBox(l, vw, vh), vis = alVis(l); if (!vis) return;
      cx.save(); cx.globalAlpha = vis * (l.op / 100) * (l.fade && !alStill(l) ? Math.min(ease(rel / .35), ease((l.dur - rel) / .3)) : 1);
      cx.drawImage(el, x, y, w, h); cx.restore();
      hits[l.id] = { kind: 'logo', x, y, w, h }; return;
    }
    const im = imgFor(m); if (!im.complete || !im.naturalWidth) return;
    const rel = T - l.at, { x, y, w, h } = logoBox(l, im.naturalWidth, im.naturalHeight), vis = alVis(l); if (!vis) return;
    cx.save(); cx.globalAlpha = vis * (l.op / 100) * (l.fade && !alStill(l) ? Math.min(ease(rel / .35), ease((l.dur - rel) / .3)) : 1);
    const tint = l.tint === 'match' ? (P.brand.ink === 'navy' ? ART.navy : ART.ink) : l.tint === 'navy' ? ART.navy : l.tint === 'white' ? ART.ink : null;
    cx.drawImage(tint ? flat(im, m.id, tint) : im, x, y, w, h); cx.restore();
    hits[l.id] = { kind: 'logo', x, y, w, h };
  }
  // One flat ink over a mark, keeping its own alpha (CAS's tintFlat). Cached per file and colour.
  const flats = {};
  function flat(im, id, colour) {
    const k = id + colour; if (flats[k]) return flats[k];
    const src = keyed(im, id) || im, sw = src.naturalWidth || src.width, sh = src.naturalHeight || src.height;
    const s = Math.min(1, 1600 / Math.max(sw, sh)), c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(sw * s)); c.height = Math.max(1, Math.round(sh * s));
    const x = c.getContext('2d'); x.drawImage(src, 0, 0, c.width, c.height);
    x.globalCompositeOperation = 'source-in'; x.fillStyle = colour; x.fillRect(0, 0, c.width, c.height);
    return (flats[k] = c);
  }
  // A logo saved on a flat background (a JPG, or a PNG with no transparency) has no shape to
  // tint: the whole rectangle is ink. When every edge is opaque and the four corners agree, the
  // background colour is keyed out so the mark itself can be painted. Null when the file has its
  // own transparency, or when the edge is a picture rather than a flat colour.
  const keys = {};
  function keyed(im, id) {
    if (id in keys) return keys[id];
    let out = null;
    try {
      const iw = im.naturalWidth, ih = im.naturalHeight, s = Math.min(1, 1400 / Math.max(iw, ih));
      const w = Math.max(2, Math.round(iw * s)), h = Math.max(2, Math.round(ih * s)), c = document.createElement('canvas');
      c.width = w; c.height = h;
      const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0, w, h);
      const id2 = x.getImageData(0, 0, w, h), d = id2.data, at = (px, py) => (py * w + px) * 4;
      let opaque = true;
      for (let i = 0; i < w && opaque; i += 3) if (d[at(i, 0) + 3] < 250 || d[at(i, h - 1) + 3] < 250) opaque = false;
      for (let j = 0; j < h && opaque; j += 3) if (d[at(0, j) + 3] < 250 || d[at(w - 1, j) + 3] < 250) opaque = false;
      if (opaque) {
        const cs = [at(0, 0), at(w - 1, 0), at(0, h - 1), at(w - 1, h - 1)], b = [0, 1, 2].map(k => cs.reduce((a, o) => a + d[o + k], 0) / 4);
        const flatBg = cs.every(o => Math.max(Math.abs(d[o] - b[0]), Math.abs(d[o + 1] - b[1]), Math.abs(d[o + 2] - b[2])) < 26);
        if (flatBg) {
          for (let i = 0; i < d.length; i += 4) {
            const dist = Math.max(Math.abs(d[i] - b[0]), Math.abs(d[i + 1] - b[1]), Math.abs(d[i + 2] - b[2]));
            d[i + 3] = Math.round(clamp((dist - 14) / 46, 0, 1) * 255);
          }
          x.putImageData(id2, 0, 0); out = c;
        }
      }
    } catch (e) {}
    return (keys[id] = out);
  }
  // ── the co-brand lockup: provident. | partner ────────────────────────────────────────
  let pImg = null, pInk = null, pTint = null, pKey = null, pKeyInk = null, pSeq = 0;
  function inkBox(img) {                      // StudioBase.inkBox, minus the cache
    const iw = img.naturalWidth || img.width || 1, ih = img.naturalHeight || img.height || 1;
    let out = { x: 0, y: 0, w: 1, h: 1, aspect: iw / ih };
    try {
      const s = Math.min(1, 240 / Math.max(iw, ih)), w = Math.max(1, Math.round(iw * s)), h = Math.max(1, Math.round(ih * s));
      const c = document.createElement('canvas'); c.width = w; c.height = h;
      const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0, w, h);
      const d = x.getImageData(0, 0, w, h).data; let x0 = w, y0 = h, x1 = -1, y1 = -1;
      for (let py = 0; py < h; py++) for (let px = 0; px < w; px++) if (d[(py * w + px) * 4 + 3] > 8) { if (px < x0) x0 = px; if (px > x1) x1 = px; if (py < y0) y0 = py; if (py > y1) y1 = py; }
      if (x1 >= x0 && y1 >= y0) { const bw = (x1 - x0 + 1) / w, bh = (y1 - y0 + 1) / h; out = { x: x0 / w, y: y0 / h, w: bw, h: bh, aspect: (bw * iw) / (bh * ih) }; }
    } catch (e) {}
    return out;
  }
  function partnerLoad() {
    const p = P.brand.partner; pTint = null;
    if (!p) { pImg = null; pInk = null; pKey = null; dirty = true; return; }
    if (pImg && pImg._u === p.u) return;
    const im = new Image(); im._u = p.u;
    im.onload = () => { pInk = inkBox(im); pKey = keyed(im, 'partner' + (++pSeq)); pKeyInk = pKey ? inkBox(pKey) : null; pTint = null; dirty = true; };
    pImg = im; pInk = null; pKey = null; im.src = p.u;
  }
  // THE QR CODE (2026-11-18, by request): one uploaded image for the whole video, a small rounded
  // square on a white plate (so it scans over any footage) in a bottom corner of the safe area, or
  // top right in the wordmark's row. qrBox is the one geometry. Bottom right keeps clear of the
  // Reels buttons (QR.rail, 9:16 only); a bottom wordmark lifts a bottom QR above its row; top
  // right needs the wordmark top left, otherwise it falls back to bottom left.
  const QR = { w: .16, pad: .07, r: .13, rail: 170, plate: '#ffffff' };
  let qImg = null;
  const qrTopOk = () => { const b = P.brand; return b.on && b.vpos === 'top' && b.align === 'left'; };
  function qrBox() {
    const b = P.brand, g = G(), S = g.w * QR.w * (b.qrScale || 100) / 100, pos = b.qrPos === 'tr' && !qrTopOk() ? 'bl' : b.qrPos || 'bl';
    const lift = b.on && b.vpos === 'bottom' ? ART.logoPx * (b.scale / 100) * 2.4 : 0;
    return { S, x: pos === 'bl' ? g.l : g.w - g.r - S - (pos === 'br' && P.size === '9x16' ? QR.rail : 0), y: pos === 'tr' ? g.t : g.h - g.b - S - lift };
  }
  // ADM & CN IN PLACE OF THE QR (2026-12-04, from the Inbox: "add an area on CASV where user can upload ADM and CN
  // number, same as we have in CAS"). As CAS (CampaignStudio.admEls, 2026-11-18): the QR code block prints QR code |
  // ADM & CN. ADM is the permit, typed per video (digits, 24 at most); CN is the company's licence, fixed. Chosen, no
  // code is drawn and the code's corner carries "ADM: …" over "CN: …" as tracked caps at the eyebrow size, Light 300,
  // in the wordmark's ink, hugging the corner's outer edge inside the QR's own box (so the corner's rules, the Reels
  // rail and a bottom wordmark's lift hold as they do for the code). A blank ADM prints CN alone.
  const CN_NO = '6323926';
  const admOn = () => P.brand.qrMode === 'adm';
  const admDigits = v => String(v == null ? '' : v).replace(/\D/g, '').slice(0, 24);
  function admBox() {                   // the lines' own box: what the shared layout keeps clear
    const g = G(), b = P.brand, k = qrBox(), px = Math.max(24, ART.eyebrow * (g.k < 1 ? .85 : 1)), lh = px * 1.25, a = admDigits(b.adm), ls = (a ? ['ADM: ' + a] : []).concat('CN: ' + CN_NO);
    setFont(px, 300, .1); const w = Math.max(...ls.map(t => cx.measureText(t).width - px * .1)), h = ls.length * lh, pos = b.qrPos === 'tr' && !qrTopOk() ? 'bl' : b.qrPos || 'bl'; try { cx.letterSpacing = '0px'; } catch (e) {}
    return { x: pos === 'bl' ? k.x : k.x + k.S - w, y: pos === 'tr' ? k.y : k.y + k.S - h, w, h };
  }
  function drawAdm() {
    const b = P.brand, g = G(), k = qrBox(), px = Math.max(24, ART.eyebrow * (g.k < 1 ? .85 : 1)), lh = px * 1.25, tr = .1;
    const a = admDigits(b.adm), lines = (a ? ['ADM: ' + a] : []).concat('CN: ' + CN_NO);
    const pos = b.qrPos === 'tr' && !qrTopOk() ? 'bl' : b.qrPos || 'bl', y0 = pos === 'tr' ? k.y : k.y + k.S - lines.length * lh;
    cx.save(); setFont(px, 300, tr); cx.fillStyle = b.ink === 'navy' ? ART.navy : ART.ink; cx.textAlign = 'left'; cx.textBaseline = 'alphabetic';
    lines.forEach((t, i) => { const w = cx.measureText(t).width - px * tr; cx.fillText(t, pos === 'bl' ? k.x : k.x + k.S - w, y0 + i * lh + lh / 2 + px * .35); });
    cx.restore(); try { cx.letterSpacing = '0px'; } catch (e) {}
  }
  function drawQr() {
    if (lookOn()) return;
    if (admOn()) { drawAdm(); return; }
    const q = P.brand.qr; if (!q) return;
    if (!qImg || qImg._u !== q.u) { const im = new Image(); im._u = q.u; im.onload = () => { dirty = true; }; qImg = im; im.src = q.u; }
    if (!qImg.complete || !qImg.naturalWidth) return;
    const k = qrBox(), pd = k.S * QR.pad;
    cx.save(); cx.fillStyle = QR.plate; cx.beginPath(); cx.roundRect(k.x, k.y, k.S, k.S, k.S * QR.r); cx.fill();
    cx.imageSmoothingEnabled = k.S - pd * 2 < qImg.naturalWidth; cx.drawImage(qImg, k.x + pd, k.y + pd, k.S - pd * 2, k.S - pd * 2); cx.restore();
  }
  function drawBrand() {
    const b = P.brand; if (!brandOn()) return;
    const g = G(), full = g.w - g.l - g.r, qt = P.lay && b.qrPos === 'tr' && qrTopOk() ? alQr() : null, innerW = qt ? Math.max(200, qt.x - 36 - g.l) : full;   // a top right QR shares the row: the lockup stops short of it
    let L = ART.logoPx * (b.scale / 100);
    setFont(L, 300, ART.logoTrack);
    let wm = cx.measureText('provident.').width - L * ART.logoTrack;
    if (qt && wm > innerW) { L *= innerW / wm; wm = innerW; }
    const has = pImg && pInk && pImg.complete && pImg.naturalWidth;
    // Match wordmark on a file with a flat background paints the keyed mark, measured by its own ink
    const useK = b.tint === 'match' && pKey && pKeyInk, pSrc = useK ? pKey : pImg, I = useK ? pKeyInk : pInk;
    const gap = L * CO.gap, rw = Math.max(1, L * CO.rule), rh = L * CO.ruleH;
    let th = L * CO.h * (b.pScale / 100), tw = has ? th * I.aspect : 0;
    if (has && tw > innerW * CO.maxW) { tw = innerW * CO.maxW; th = tw / I.aspect; }
    if (qt && has) { const room = innerW - wm - gap * 2 - rw; if (tw > room) { tw = Math.max(1, room); th = tw / I.aspect; } }
    const totalW = wm + (has ? gap + rw + gap + tw : 0);
    const x0 = b.align === 'centre' ? (g.w - totalW) / 2 : g.l;
    const base = b.vpos === 'top' ? g.t + L * .8 : g.h - g.b - L * .35;
    drawBrand.box = { x: x0, y: base - Math.max(L * .8, th / 2), w: totalW, h: Math.max(L, th) };
    if (b.wash > 0) {                         // a short wash behind the lockup only
      const a = b.wash / 100, reach = L * 4.2; let gr;
      if (b.vpos === 'top') { gr = cx.createLinearGradient(0, 0, 0, base + reach); gr.addColorStop(0, 'rgba(' + ART.wash + ',' + a + ')'); gr.addColorStop(1, 'rgba(' + ART.wash + ',0)'); cx.fillStyle = gr; cx.fillRect(0, 0, g.w, base + reach); }
      else { gr = cx.createLinearGradient(0, base - reach, 0, g.h); gr.addColorStop(0, 'rgba(' + ART.wash + ',0)'); gr.addColorStop(1, 'rgba(' + ART.wash + ',' + a + ')'); cx.fillStyle = gr; cx.fillRect(0, base - reach, g.w, g.h - base + reach); }
    }
    const ink = b.ink === 'navy' ? ART.navy : ART.ink;
    cx.fillStyle = ink; cx.textAlign = 'left'; cx.textBaseline = 'alphabetic';
    setFont(L, 300, ART.logoTrack);
    cx.fillText('provident.', x0, base);
    try { cx.letterSpacing = '0px'; } catch (e) {}
    if (has) {
      const cy = base - L * CO.cy, rx = x0 + wm + gap;
      cx.fillRect(rx, cy - rh / 2, rw, rh);
      const px = rx + rw + gap, py = cy - th / 2;
      const nw = pSrc.naturalWidth || pSrc.width, nh = pSrc.naturalHeight || pSrc.height;
      const sx = I.x * nw, sy = I.y * nh, sw = I.w * nw, sh = I.h * nh;
      if (b.tint === 'match') {               // one flat ink, keeping the mark's own alpha
        const key = Math.ceil(tw) + 'x' + Math.ceil(th) + ink;
        if (!pTint || pTint._k !== key) {
          const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(tw * 2)); c.height = Math.max(1, Math.ceil(th * 2)); c._k = key;
          const x = c.getContext('2d'); x.drawImage(pSrc, sx, sy, sw, sh, 0, 0, c.width, c.height);
          x.globalCompositeOperation = 'source-in'; x.fillStyle = ink; x.fillRect(0, 0, c.width, c.height); pTint = c;
        }
        cx.drawImage(pTint, px, py, tw, th);
      } else cx.drawImage(pImg, sx, sy, sw, sh, px, py, tw, th);
    }
  }

  // ── captions: a voiceover's script, a few words at a time, in step with the speech ──────────
  // No transcription service. The script is the user's; the timing comes from the audio's own
  // loudness (media.peaks, 40 a second): words are spread across the SPOKEN stretches in
  // proportion to their length, so pauses hold the caption and fast passages speed it up. It is
  // an estimate, usually within a word; capShift nudges it. Times are in the file's own seconds.
  function leadOf(tx) { return ART.leads[tx.lead] ? tx.lead : (tx.size === 'Small' || tx.size === 'Medium' ? 'normal' : 'tight'); }
  const CAP = { sizes: { S: 34.6, M: 41.5, L: 49.8 }, wt: 500, tr: .02, lead: 1.18, padX: 26, padY: 14, r: 18, pill: .78 };
  const capCache = {};
  function capTiming(a) {
    const m = media[a.mid], txt = String(a.cap || '').trim(); if (!m || !txt) return null;
    const n = Math.max(1, Math.min(3, +a.capN || 2)), sig = a.mid + '|' + n + '|' + (m.peaks ? m.peaks.length : 0) + '|' + txt;
    const c = capCache[a.id]; if (c && c.sig === sig) return c;
    const words = txt.split(/\s+/).filter(Boolean), dur = m.dur || 1;
    const pk = m.peaks && m.peaks.length > 8 ? m.peaks : null, N = pk ? pk.length : Math.ceil(dur * 40), per = dur / N;
    let voiced = new Array(N).fill(true);
    if (pk) {
      const srt = pk.slice().sort((x, y) => x - y), thr = Math.max(.03, srt[Math.floor(N * .95)] * .14);
      voiced = pk.map(v => v > thr);
      for (let i = 0, gap = 0; i < N; i++) {                      // a breath shorter than 0.15 s is still speech
        if (voiced[i]) { if (gap && gap <= 6 && i - gap - 1 >= 0) for (let j = i - gap; j < i; j++) voiced[j] = true; gap = 0; } else gap++;
      }
      if (!voiced.some(Boolean)) voiced.fill(true);
    }
    const cum = [0]; for (let i = 0; i < N; i++) cum.push(cum[i] + (voiced[i] ? 1 : 0));
    // seconds where fraction f of the speech between samples a and b has been spoken
    const at = (a, b, f) => {
      const want = cum[a] + f * (cum[b] - cum[a]); let lo = a, hi = b; while (lo < hi) { const mid = (lo + hi) >> 1; if (cum[mid + 1] > want) hi = mid; else lo = mid + 1; }
      return Math.min(b, lo + (voiced[lo] ? want - cum[lo] : 0)) * per;
    };
    const wOf = w => Math.max(2, w.replace(/[^\p{L}\p{N}]/gu, '').length) + 1;
    // sentences are anchored to the voice's own pauses: with S sentence breaks in the script, the S
    // longest silences are taken as those breaks, unless that would squeeze a sentence absurdly
    const sents = []; let sc = [];
    words.forEach(w => { sc.push(w); if (/[.!?…]["')\]]?$/.test(w)) { sents.push(sc); sc = []; } }); if (sc.length) sents.push(sc);
    let cuts = [];
    if (pk && sents.length > 1) {
      const gaps = []; let st = -1; const first = voiced.indexOf(true), last = voiced.lastIndexOf(true);
      for (let i = first; i <= last; i++) { if (!voiced[i]) { if (st < 0) st = i; } else if (st >= 0) { gaps.push([st, i]); st = -1; } }
      const pick = gaps.filter(g2 => g2[1] - g2[0] >= 12).sort((x, y) => (y[1] - y[0]) - (x[1] - x[0])).slice(0, sents.length - 1).sort((x, y) => x[0] - y[0]);
      if (pick.length === sents.length - 1) {
        const b = [0, ...pick.map(g2 => (g2[0] + g2[1]) >> 1), N], totW = words.reduce((x, w) => x + wOf(w), 0);
        const sane = sents.every((se, k) => { const share = se.reduce((x, w) => x + wOf(w), 0) / totW, got = (cum[b[k + 1]] - cum[b[k]]) / (cum[N] || 1); return got > share / 2.5 && got < share * 2.5; });
        if (sane) cuts = b;
      }
    }
    const ws = [];
    (cuts.length ? sents : [words]).forEach((se, k) => {
      const a0 = cuts.length ? cuts[k] : 0, b0 = cuts.length ? cuts[k + 1] : N, tot = se.reduce((x, w) => x + wOf(w), 0); let acc = 0;
      se.forEach(w => { const t0 = at(a0, b0, acc / tot); acc += wOf(w); ws.push({ w, t0, t1: at(a0, b0, Math.min(1, acc / tot) - 1e-9) }); });
    });
    const groups = []; let cur = [];
    ws.forEach(w => { cur.push(w); if (cur.length >= n || /[.!?…]$/.test(w.w)) { groups.push(cur); cur = []; } });
    if (cur.length) groups.push(cur);
    return capCache[a.id] = { sig, groups: groups.map((g, i) => ({ ws: g, t0: g[0].t0, t1: g[g.length - 1].t1 })) };
  }
  // CAPTIONS AS .SRT (2026-12-08, pro edit tools; the user's pick: with every export that has captions).
  // The same groups and the same timing as the burned-in captions (a group stays up until the next one,
  // or 0.35 s after its last word when a pause longer than 0.8 s follows), mapped through the piece's
  // place, trim, speed and nudge, cut where an end card hides the captions. The words are the script's
  // own (its case and punctuation), not the upper-case display.
  function srtCues() {
    const hide = P.texts.filter(t => t.call === 'cta' && t.capHide === 'hide').map(t => [t.at, t.at + t.dur]), cues = [];
    P.audio.forEach(a => {
      if (!a.capOn) return; const c = capTiming(a); if (!c) return;
      const r = a.rate || 1, sh = +a.capShift || 0, toT = ft => a.at + (ft + sh - a.in) / r, end = a.at + a.dur;
      c.groups.forEach((g, i) => {
        const nx = c.groups[i + 1]; let s0 = Math.max(a.at, toT(g.t0)), e0 = Math.min(end, toT(nx && nx.t0 - g.t1 <= .8 ? nx.t0 : g.t1 + .35));
        hide.forEach(([h0, h1]) => { if (s0 >= h0 && s0 < h1) s0 = h1; if (s0 < h0 && e0 > h0) e0 = h0; });
        if (e0 - s0 >= .05) cues.push({ s: s0, e: e0, txt: g.ws.map(w => w.w).join(' ') });
      });
    });
    return cues.sort((x, y) => x.s - y.s);
  }
  function srtText() {
    const ts = t => { const ms = Math.max(0, Math.round(t * 1000)), h = Math.floor(ms / 3600000), m = Math.floor(ms / 60000) % 60, sec = Math.floor(ms / 1000) % 60;
      return String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0') + ':' + String(sec).padStart(2, '0') + ',' + String(ms % 1000).padStart(3, '0'); };
    return srtCues().map((c, i) => (i + 1) + '\n' + ts(c.s) + ' --> ' + ts(c.e) + '\n' + c.txt + '\n').join('\n');
  }
  function drawCaption(a) {
    if (!a.capOn || T < a.at || T >= a.at + a.dur) return;
    const c = capTiming(a); if (!c) return;
    const t = a.in + (T - a.at) * (a.rate || 1) - (+a.capShift || 0);
    let gi = -1; for (let i = 0; i < c.groups.length; i++) { if (c.groups[i].t0 <= t) gi = i; else break; }
    if (gi < 0) return;
    const grp = c.groups[gi], nx = c.groups[gi + 1];
    if (t > grp.t1 + .35 && (!nx || nx.t0 - grp.t1 > .8)) return;   // a real pause: clear the screen
    const g = G(), caps = a.capCase !== 'as', words = grp.ws.map(w => { const d = w.w.replace(/[.,;:…]+$/, '') || w.w; return caps ? d.toUpperCase() : d; });   // full stops and commas are not shown
    let px = (CAP.sizes[a.capSize] || CAP.sizes.M), maxW = g.w - g.l - g.r - (a.capStyle === 'pill' ? CAP.padX * 2 : 0);
    setFont(px, CAP.wt, CAP.tr); const sp = () => cx.measureText(' ').width;
    let ww = words.map(w => cx.measureText(w).width), W = ww.reduce((x, y) => x + y, 0) + sp() * (words.length - 1);
    if (W > maxW) { px = px * maxW / W; setFont(px, CAP.wt, CAP.tr); ww = words.map(w => cx.measureText(w).width); W = ww.reduce((x, y) => x + y, 0) + sp() * (words.length - 1); }
    const y0 = g.t, y1 = g.h - g.b, cy0 = y0 + (y1 - y0) * (a.capY == null ? 90 : +a.capY) / 100, x0 = (g.w - W) / 2, cy = P.lay && alPlan().cap[a.id] ? alPlan().cap[a.id].cy : cy0;   // off the QR and the wordmark, one height for the whole voice
    cx.save(); cx.textBaseline = 'middle'; cx.textAlign = 'left';
    if (a.capStyle === 'pill') {
      const h = px * CAP.lead + CAP.padY * 2; cx.fillStyle = 'rgba(' + ART.wash + ',' + CAP.pill + ')';
      cx.beginPath(); cx.roundRect(x0 - CAP.padX, cy - h / 2, W + CAP.padX * 2, h, CAP.r); cx.fill();
    } else { cx.shadowColor = 'rgba(' + ART.wash + ',.7)'; cx.shadowBlur = 18; cx.shadowOffsetY = 2; }
    let x = x0; const gap = sp();
    words.forEach((w, i) => {
      const on = a.capHi !== false && a.capHi !== 'false' && t >= grp.ws[i].t0 && (i === words.length - 1 || t < grp.ws[i + 1].t0);
      cx.fillStyle = on && words.length > 1 ? ART.brass : ART.ink; cx.fillText(w, x, cy + px * .04); x += ww[i] + gap;
    });
    cx.restore(); hits[a.id] = { kind: 'audio', x: x0, y: cy - px * CAP.lead / 2, w: W, h: px * CAP.lead }; try { cx.letterSpacing = '0px'; } catch (e) {}
  }
  // what a clip shows right now, if it can be drawn: { src, w, h, c }
  function picOf(c) {
    const m = c && media[c.mid]; if (!m) return null;
    if (m.kind === 'video') {
      const el = vel[c.id];
      if (el && (el.readyState >= 2 || (el.seeking && el.videoWidth && el._shown))) { el._shown = 1; return { src: el, w: el.videoWidth, h: el.videoHeight, c }; }
      return null;
    }
    const im = imgFor(m); return im.complete && im.naturalWidth ? { src: im, w: im.naturalWidth, h: im.naturalHeight, c } : null;
  }
  // TRANSITIONS (a new set 2026-12-15, by request): fade to dip are the first five; the rest are new. One
  // geometry: trFx() says how each side looks at p (0 to 1 through the transition), and the picture, a
  // parallax photo's cut-out foreground and the gallery's thumbnails are all painted from it.
  const TRANS = [['cut', 'Cut'], ['fade', 'Fade'], ['blur', 'Blur'], ['zoom', 'Zoom'], ['push', 'Push'], ['whip', 'Whip pan'], ['cover', 'Cover'], ['wipe', 'Wipe'], ['soft', 'Soft wipe'], ['doors', 'Doors'], ['iris', 'Circle'], ['slats', 'Slats'], ['dip', 'Dip to navy'], ['flash', 'Flash']];
  const TRDIR = { push: 1, whip: 1, cover: 1, wipe: 1, soft: 1 };            // these travel: trDir is where to
  const TRDIRS = [['l', 'Left'], ['r', 'Right'], ['u', 'Up'], ['d', 'Down']];
  const trDirOf = c => c.trDir || (c.tr === 'wipe' || c.tr === 'soft' ? 'r' : 'l');
  // side 'a' is the clip going out, 'b' the one coming in. null: not drawn. al alpha · s scale · dx, dy shift ·
  // blur px · clip(path) · smear: how far it moves in one exposure (drawn over itself) · soft: a feathered edge · bg:
  // its own ground behind it, so a clip shown Fit inside does not let the other one through its bars
  function trFx(tr, p, side, dir, W, H) {
    const e = p * p * (3 - 2 * p), B = side === 'b', k = W / 1080, vx = dir === 'l' ? -1 : dir === 'r' ? 1 : 0, vy = dir === 'u' ? -1 : dir === 'd' ? 1 : 0;
    const part = f => dir === 'l' ? [W * (1 - f), 0, W * f, H] : dir === 'u' ? [0, H * (1 - f), W, H * f] : dir === 'd' ? [0, 0, W, H * f] : [0, 0, W * f, H];
    switch (tr) {
      case 'dip': case 'flash': return (p < .5) === !B ? {} : null;
      case 'wipe': return B ? { clip: c => c.rect(...part(e)) } : {};
      case 'slats': return B ? { clip: c => { const n = 12, sw = W / n; for (let i = 0; i < n; i++) c.rect(i * sw, 0, sw * e, H); } } : {};
      case 'blur': { const b = 34 * k * Math.sin(Math.PI * p); return { al: B ? sstep((p - .25) / .5) : 1, blur: b, s: 1 + b * 5 / W, bg: 1 }; }
      case 'zoom': { const q = B ? 1 - p : p, z = q * q; return { al: B ? sstep((p - .35) / .3) : 1, s: 1 + (B ? .5 : .9) * z, blur: 12 * k * Math.sin(Math.PI * p), bg: 1 }; }
      case 'push': return { dx: W * vx * (B ? e - 1 : e), dy: H * vy * (B ? e - 1 : e), bg: 1 };
      case 'cover': return B ? { dx: W * vx * (e - 1), dy: H * vy * (e - 1), bg: 1 } : { dx: W * vx * e * .22, dy: H * vy * e * .22, dim: .45 * e, bg: 1 };
      case 'whip': { const f = x => x < .5 ? 8 * x * x * x * x : 1 - 8 * Math.pow(1 - x, 4), q = f(p), v = (f(Math.min(1, p + .02)) - f(Math.max(0, p - .02))) / .04;
        return { dx: W * vx * (B ? q - 1 : q), dy: H * vy * (B ? q - 1 : q), smear: [W * vx * v * .035, H * vy * v * .035], bg: 1 }; }
      case 'soft': return B ? { soft: [e, dir], bg: 1 } : {};
      case 'doors': return B ? { clip: c => c.rect(W / 2 * (1 - e), 0, W * e, H), bg: 1 } : {};
      case 'iris': return B ? { clip: c => c.arc(W / 2, H / 2, Math.max(.01, Math.hypot(W, H) / 2 * e), 0, Math.PI * 2), bg: 1 } : {};
      default: return B ? { al: e } : {};
    }
  }
  const trMoves = tr => tr === 'push' || tr === 'whip' || tr === 'cover' || tr === 'zoom';
  let trSoft = null;                       // the soft wipe's own layer
  // paint one side: `pic` draws the picture whole, at W x H, on the context it is given
  function trSide(tr, p, side, dir, W, H, pic, fg) {
    const f = trFx(tr, p, side, dir, W, H); if (!f) return;
    const solid = f.bg && !fg && (f.al == null || f.al >= 1);      // a ground under a see-through side would darken the mix
    const body = (x, over) => { if (solid && !over) { x.fillStyle = ART.ground; x.fillRect(0, 0, W, H); } pic(); if (f.dim && !fg) { x.fillStyle = 'rgba(10,11,13,' + f.dim + ')'; x.fillRect(0, 0, W, H); } };
    cx.save();
    if (f.al != null) cx.globalAlpha = f.al;
    if (f.clip) { cx.beginPath(); f.clip(cx); cx.clip(); }
    if (f.dx || f.dy) cx.translate(f.dx || 0, f.dy || 0);
    if (f.s && f.s !== 1) { cx.translate(W / 2, H / 2); cx.scale(f.s, f.s); cx.translate(-W / 2, -H / 2); }
    if (f.blur > .3 && 'filter' in cx) { if (solid) { cx.fillStyle = ART.ground; cx.fillRect(0, 0, W, H); } cx.filter = blurPx(f.blur); pic(); }
    else if (f.smear && Math.hypot(f.smear[0], f.smear[1]) > 2) {       // one exposure: the picture averaged along its path
      const n = 9, a0 = cx.globalAlpha;
      for (let i = 0; i < n; i++) { const q = i / (n - 1) - .5; cx.save(); cx.globalAlpha = a0 / (i + 1); cx.translate(f.smear[0] * q, f.smear[1] * q); body(cx, i); cx.restore(); }
    } else if (f.soft) {
      const L = trSoft = trSoft || document.createElement('canvas'); if (L.width !== W || L.height !== H) { L.width = W; L.height = H; }
      const l = L.getContext('2d'), main = cx, [e, d] = f.soft, w = .28, q = e * (1 + w), hz = d === 'l' || d === 'r', back = d === 'l' || d === 'u', len = hz ? W : H;
      l.setTransform(1, 0, 0, 1, 0, 0); l.globalCompositeOperation = 'source-over'; l.clearRect(0, 0, W, H); l.save(); cx = l; try { body(l); } finally { cx = main; } l.restore();
      const at = v => back ? len * (1 - v) : len * v, g = hz ? l.createLinearGradient(at(q - w), 0, at(q), 0) : l.createLinearGradient(0, at(q - w), 0, at(q));
      for (let i = 0; i <= 6; i++) g.addColorStop(i / 6, 'rgba(0,0,0,' + (1 - sstep(i / 6)) + ')');
      l.globalCompositeOperation = 'destination-in'; l.fillStyle = g; l.fillRect(0, 0, W, H); l.globalCompositeOperation = 'source-over';
      cx.drawImage(L, 0, 0);
    } else body(cx);
    cx.restore();
  }
  // what lies over both: the dip's navy and the flash's white, full exactly on the cut
  function trVeil(tr, p, W, H) {
    if (tr !== 'dip' && tr !== 'flash') return;
    const q = Math.min(1, (p < .5 ? p : 1 - p) * 2);
    cx.fillStyle = tr === 'dip' ? 'rgba(' + ART.wash + ',' + q + ')' : 'rgba(255,255,255,' + q * q + ')'; cx.fillRect(0, 0, W, H);
  }

  // ── callouts: small explainer graphics that draw themselves on. They live on the Text track
  // (a text item with `call`), white only: gold is not on the list of recorded exemptions. ──
  // x, y, w, h are % of the canvas. `rel` seconds since the item began.
  const CALL = { line: 3, tick: 14, num: 86, label: 28.8, wtNum: 300, wtLab: 500, trLab: .16 };
  function drawCallout(t) {
    const g = G(), still = !playing && sel && sel.id === t.id, rel = still ? 99 : T - t.at;
    const out = (still ? 1 : ease((t.dur - rel) / .3)) * alVis(t), k = g.k || 1; if (!out && T < t.at + t.dur - .01) return;
    const X = g.w * t.x / 100, Y = g.h * t.y / 100, num = CALL.num * k * (t.scale || 100) / 100, lab = CALL.label * k * (t.scale || 100) / 100;
    cx.save(); cx.globalAlpha = out; cx.strokeStyle = ART.ink; cx.fillStyle = ART.ink; cx.lineWidth = CALL.line; cx.lineCap = 'round';
    cx.shadowColor = 'rgba(' + ART.wash + ',.55)'; cx.shadowBlur = 14;
    const label = String(t.label || '').toUpperCase();
    if (t.call === 'ruler') {                                   // a vertical measure that grows upward, then its figure
      const H = g.h * (t.h || 40) / 100, p = ease(rel / .9), top = Y - H * p, side = t.side === 'left' ? -1 : 1;
      cx.beginPath(); cx.moveTo(X, Y); cx.lineTo(X, top);
      for (let i = 0; i <= 10; i++) { const yy = Y - H * i / 10; if (yy < top - .5) break; const w = (i % 5 === 0 ? CALL.tick : CALL.tick * .55); cx.moveTo(X, yy); cx.lineTo(X - side * w, yy); }
      cx.stroke();
      const a2 = ease((rel - .5) / .5); cx.globalAlpha = out * a2; cx.textAlign = side > 0 ? 'right' : 'left'; cx.textBaseline = 'alphabetic';
      const tx = X - side * (CALL.tick + 22), ty = Y - H * .55;
      setFont(num, CALL.wtNum, -.02); cx.fillText(t.value || '', tx, ty);
      if (label) { setFont(lab, CALL.wtLab, CALL.trLab); cx.fillText(label, tx, ty + lab * 1.5); }
    } else if (t.call === 'count') {                            // a figure that counts up, with a label under it
      const p = ease(rel / 1.1), raw = String(t.value || '0'), m = raw.match(/-?[\d,]*\.?\d+/);
      let shown = raw;
      if (m) { const end = parseFloat(m[0].replace(/,/g, '')), dec = (m[0].split('.')[1] || '').length, v = end * p; shown = raw.replace(m[0], m[0].indexOf(',') >= 0 ? Number(v.toFixed(dec)).toLocaleString('en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec }) : v.toFixed(dec)); }
      cx.globalAlpha = out * ease(rel / .3); cx.textAlign = 'center'; cx.textBaseline = 'alphabetic';
      setFont(num * 1.4, CALL.wtNum, -.03); cx.fillText(shown, X, Y);
      if (label) { setFont(lab, CALL.wtLab, CALL.trLab); cx.fillText(label, X, Y + lab * 1.7); }
    } else {                                                    // box: an outline that draws round, with a label inside
      const W = g.w * (t.w || 60) / 100, H = g.h * (t.h || 12) / 100, x0 = X - W / 2, y0 = Y - H / 2, r = 14, per = 2 * (W + H), p = ease(rel / .9);
      cx.setLineDash([per * p, per]); cx.beginPath(); cx.roundRect(x0, y0, W, H, r); cx.stroke(); cx.setLineDash([]);
      if (label) { cx.globalAlpha = out * ease((rel - .45) / .4); cx.textAlign = 'center'; cx.textBaseline = 'middle'; setFont(lab * 1.25, CALL.wtLab, CALL.trLab); cx.fillText(label, X, Y + 2); }
    }
    cx.restore(); hits[t.id] = Object.assign({ kind: 'text' }, callBox(t)); try { cx.letterSpacing = '0px'; } catch (e) {} cx.textAlign = 'left';
  }
  // ── end card: OPS's CTA page as a video overlay ───────────────────────────────────────
  // A frosted panel in the middle of the frame: the brass overline (a recorded exemption, as on
  // the carousel), one Light line, the Regular headline, an outlined pill and the wordmark. The
  // corner wordmark is hidden while it shows (draw()), so the logo appears once. Every word is
  // the user's; an empty field drops its row.
  const CTA = { w: .76, r: 44, pad: 72, rule: [84, 4], line: 41.5, head: 86, btn: 36, mark: 62, glass: 46 };
  // A navy wash over the whole picture while the end card shows, so the card reads on a bright
  // shot. Painted before the captions (draw()), so they stay at full strength on top of it.
  function ctaWash(t) {
    const g = G(), still = !playing && sel && sel.id === t.id, rel = still ? 99 : T - t.at;
    const env = Math.min(ease(rel / .5), still ? 1 : ease((t.dur - rel) / .3)), a = clamp((t.wash == null ? 45 : +t.wash) / 100, 0, 1) * env;
    if (a > 0) { cx.fillStyle = 'rgba(' + ART.wash + ',' + a + ')'; cx.fillRect(0, 0, g.w, g.h); }
  }
  // the card's rows and size, `f` a step of the shared layout down from its drawn size (no type under 24)
  function ctaLay(t, f) {
    const g = G(), k = (g.k < 1 ? .86 : 1) * (f || 1), pad = CTA.pad * (f || 1), fl = f && f < 1 ? v => Math.max(24, v) : v => v;
    const W = g.w * CTA.w, maxW = W - pad * 2;
    // rows are [kind, height, lines/px]
    const rows = []; let px;
    rows.push(['rule', CTA.rule[1], 0, 64 * k]);
    if (t.line) { px = fl(CTA.line * k); setFont(px, 300, 0); const ls = wrap(t.line, maxW); rows.push(['line', ls.length * px * 1.3, { ls, px }, 30 * k]); }
    if (t.head) { px = CTA.head * k; setFont(px, 400, -.02, 1); let ls = wrap(t.head, maxW); while (ls.length > 2 && px > 50) { px *= .9; setFont(px, 400, -.02, 1); ls = wrap(t.head, maxW); } rows.push(['head', ls.length * px * 1.12, { ls, px }, 54 * k]); }
    if (t.btn) { px = fl(CTA.btn * k); setFont(px, 400, 0); rows.push(['btn', px * 2.7, { px, w: cx.measureText(t.btn).width + px * 2.6 }, 0]); }
    if (!lookOn() && t.mark !== false && t.mark !== 'false') rows.push(['mark', CTA.mark * k, 0, 0]);
    const markGap = 96 * k;
    let H = pad * 2; rows.forEach((r, i) => { H += r[1] + (i < rows.length - 1 ? (rows[i + 1][0] === 'mark' ? markGap : r[3]) : 0); });
    return { rows, W, H, pad, markGap };
  }
  // kept inside the safe area wherever it is put
  const ctaTop = (t, H) => { const g = G(); return clamp(g.h * (t.y == null ? 50 : t.y) / 100 - H / 2, g.t, Math.max(g.t, g.h - g.b - H)); };
  function drawCta(t) {
    const g = G(), au = alOf(t), still = alStill(t), rel = still ? 99 : T - t.at;
    const env = Math.min(ease(rel / .5), still ? 1 : ease((t.dur - rel) / .3)), rise = (1 - ease(rel / .6)) * (au ? AL.rise : 40);
    const { rows, W, H, pad, markGap } = au ? au.L : ctaLay(t, 1), cxm = g.w / 2; let px;
    // the box is a hit target so it can be dragged up and down
    const x0 = cxm - W / 2, yTop = au ? au.y : ctaTop(t, H), y0 = yTop + rise;
    hits[t.id] = { kind: 'text', x: x0, y: yTop, w: W, h: H };
    cx.save(); cx.globalAlpha = env;
    // the glass: the picture already on the canvas, blurred inside the panel, under a navy veil
    cx.save(); cx.beginPath(); cx.roundRect(x0, y0, W, H, CTA.r); cx.clip();
    if (t.glass !== 'plain' && 'filter' in cx) { try { cx.filter = 'blur(' + CTA.glass + 'px)'; cx.drawImage(cv, 0, 0); cx.filter = 'none'; } catch (e) {} }
    cx.fillStyle = 'rgba(' + ART.wash + ',' + (t.glass === 'plain' ? .82 : .34) + ')'; cx.fillRect(x0, y0, W, H);
    cx.fillStyle = 'rgba(255,255,255,.10)'; cx.fillRect(x0, y0, W, H);
    cx.restore();
    cx.strokeStyle = 'rgba(255,255,255,.28)'; cx.lineWidth = 1.5; cx.beginPath(); cx.roundRect(x0, y0, W, H, CTA.r); cx.stroke();
    cx.textAlign = 'center'; cx.textBaseline = 'alphabetic'; cx.fillStyle = ART.ink;
    let y = y0 + pad;
    rows.forEach((r, i) => {
      const d = r[2];
      if (r[0] === 'rule') { cx.fillStyle = ART.brass; cx.fillRect(cxm - CTA.rule[0] / 2, y, CTA.rule[0], CTA.rule[1]); cx.fillStyle = ART.ink; }
      else if (r[0] === 'line') { setFont(d.px, 300, 0); d.ls.forEach((ln, j) => cx.fillText(ln, cxm, y + d.px * (j * 1.3 + .95))); }
      else if (r[0] === 'head') { setFont(d.px, 400, -.02, 1); d.ls.forEach((ln, j) => cx.fillText(ln, cxm, y + d.px * (j * 1.12 + .9))); }
      else if (r[0] === 'btn') { cx.strokeStyle = ART.ink; cx.lineWidth = 2; cx.beginPath(); cx.roundRect(cxm - d.w / 2, y, d.w, r[1], r[1] / 2); cx.stroke(); setFont(d.px, 400, 0); cx.textBaseline = 'middle'; cx.fillText(t.btn, cxm, y + r[1] / 2 + 2); cx.textBaseline = 'alphabetic'; }
      else { setFont(r[1], 300, ART.logoTrack); cx.fillText('provident.', cxm, y + r[1] * .8); }
      y += r[1] + (i < rows.length - 1 ? (rows[i + 1][0] === 'mark' ? markGap : r[3]) : 0);
    });
    cx.restore(); cx.textAlign = 'left'; try { cx.letterSpacing = '0px'; } catch (e) {}
  }
  function addCta() {
    mark();
    const end = total(), dur = Math.min(4, Math.max(2, end || 4));
    const t = { id: uid(), at: Math.max(0, (videoEnd() || end) - dur), dur, call: 'cta', line: 'What this means for properties around DIFC?', head: 'Read the full story', btn: 'Link in bio', mark: true, glass: 'glass', y: 50 };
    alJoin(t); P.texts.push(t); sel = { kind: 'text', id: t.id }; seek(t.at + 1); renderAll();
  }

  // ── CAS COMPONENTS (2026-11-27, by request: "import all the design components from CAS to CASV, as
  // well as all their variants … function similar to CAS"). cas-components.js is a generated COPY of
  // CAS's own component code (tools/video-dev/cas-copy/make.cjs): modLayout lays a component out on
  // CAS's minor-third ladder at S/M/L/XL, emitEls turns it into ops and paintOps draws them on this
  // canvas, so glass blurs the video under it. A component is a Text-track item (`comp` = its type,
  // `m` = CAS's module record, `vr` its variant, `size` s/m/l/xl, `pos` top/bottom) with the text
  // effects. Those on the same edge that are on screen together stack like CAS's top / bottom group,
  // inside CAS's margins for the size (9:16 260/100/460/100 with the Reels rail on the bottom group).
  const CK = window.CasComp || null, CKI = CK ? new CK() : null;
  // ── THE UNBRANDED LOOK (2026-12-08, from the Inbox: "a feature where we can toggle for unbranded design similar to CAS").
  // CAS's look, with CAS's own code (cas-components.js carries LOOK_DEF, lookPal, lookEls, lookAssign, lookExtract,
  // lookGen, fontLoad): `P.look` is CAS's `state.look`, one per video, saved with it. While it is on, lookSync
  // publishes it the way CAS does — CK._look (every component reads it: palette, corners, glass, eyebrow tracking),
  // window.providentFont / providentFontHead (the components' faces) — and points ART at it, so CASV's own texts,
  // captions, callouts and the end card take the five roles (Text = ink, Accent = the highlight colour, Button,
  // Scrim = every wash) and the two faces. No wordmark, lockup, QR or ADM & CN is drawn, their clear space goes,
  // and the end card drops its "provident." line. Switching back restores the Provident look exactly.
  const lookOn = () => !!(CK && P.look && P.look.on);
  const brandOn = () => !!P.brand.on && !lookOn();
  const lookW = (wt, ws) => { const have = String(ws || '').split('').map(Number).filter(n => n >= 1 && n <= 9); if (!have.length) return wt;
    const t = wt / 100; return have.reduce((a, n) => Math.abs(n - t) < Math.abs(a - t) ? n : a, have[0]) * 100; };
  function lookSync() {
    const L = lookOn() ? Object.assign({}, CK.LOOK_DEF, P.look) : null, key = L ? JSON.stringify(L) : '';
    if (lookSync.k === key) return; lookSync.k = key;
    Object.assign(ART, ART0); if (CK) CK._look = L;
    if (typeof compThumbs !== 'undefined') compThumbs.clear();
    if (!L) { window.providentFont = '"Google Sans Flex", sans-serif'; window.providentFontFam = 'Google Sans Flex'; window.providentFontHead = null; dirty = true; return; }
    const st = f => '"' + f + '", "Google Sans Flex", sans-serif';
    Object.assign(ART, { look: L, ink: L.pal[0], brass: L.pal[1], navy: L.pal[2], wash: CK.rgbOf(L.pal[4]), font: st(L.fB), fontHead: st(L.fH), eyeTrack: (+L.trk || 0) / 100 });
    window.providentFont = st(L.fB); window.providentFontFam = L.fB; window.providentFontHead = st(L.fH);
    CK.fontLoad(L.fH, L.wH); CK.fontLoad(L.fB, L.wB); dirty = true;
  }
  if (CK) CK._rerender = () => { lookSync.k = null; dirty = true; };
  // never holds an export for long: an offline Mac records in the fallback face after 6 s
  const lookReady = () => !lookOn() ? Promise.resolve() : Promise.race([Promise.all([CK.fontLoad(P.look.fH || CK.LOOK_DEF.fH, P.look.wH || CK.LOOK_DEF.wH), CK.fontLoad(P.look.fB || CK.LOOK_DEF.fB, P.look.wB || CK.LOOK_DEF.wB)]), new Promise(r => setTimeout(r, 6000))]);
  const lookSet = patch => { P.look = Object.assign({}, CK.LOOK_DEF, P.look || {}, patch); };
  // the palette off the picture under the playhead (or the first clip): CAS's k-means and role assignment
  function lookFromPicture(quiet) {
    const a = clipAt(T), pic = picOf(a ? a.c : P.clips[0]);
    if (!pic) { if (!quiet) toast('Add a clip first: the colours are read from the picture.'); return; }
    let r; try { r = CK.lookExtract(pic.src); } catch (e) { if (!quiet) toast('That picture could not be read.'); return; }
    const L = Object.assign({}, CK.LOOK_DEF, P.look), p = CK.lookAssign(r.cols, L.tone, r.avg, .55);
    lookSet({ pal: L.pal.map((c, i) => L.lock[i] ? c : p[i]) });
  }
  function lookToggle(on) {
    mark(); const first = !(P.look && P.look.seeded);
    lookSet({ on: !!on, seeded: true });
    if (on && first) lookFromPicture(true);
    renderAll();
  }
  let gfReq = 0;
  function gfLoad() {
    if (window.providentGoogleFonts || gfReq) return; gfReq = 1;
    const sc = document.createElement('script'); sc.src = 'google-fonts.js';
    sc.onload = () => { const dl = document.getElementById('lkFonts'); if (dl) dl.innerHTML = lookFontOpts(); };
    sc.onerror = () => { gfReq = 0; }; document.head.appendChild(sc);
  }
  function lookFonts() {
    const seen = {}, out = [];
    (CK.LOOK_FONTS || []).forEach(f => { seen[f[0]] = 1; out.push({ n: f[0], w: f[1] }); });
    (CK.gfList() || []).forEach(f => { if (!seen[f.n]) { seen[f.n] = 1; out.push({ n: f.n, w: f.w }); } });
    return out;
  }
  const lookFontOpts = () => lookFonts().map(f => '<option value="' + esc(f.n) + '"></option>').join('');
  const COMP_TL = { eyebrow: 'Eyebrow', hero: 'Headline', hook: 'Hook', body: 'Body', price: 'Price', spec: 'Key facts', tags: 'Tags', list: 'Bullets', steps: 'Steps', cta: 'Button', divider: 'Divider', spacer: 'Spacer' };
  const COMP_TIP = { eyebrow: 'A small tracked label', hero: 'The headline', hook: 'One strong line under the headline', body: 'Support copy', price: 'A label over a figure', spec: 'Key facts, label and figure', tags: 'Short facts as pills or a strip', list: 'Bullet points', steps: 'Numbered steps', cta: 'The button', divider: 'A rule between components', spacer: 'Space between components' };
  const COMP_GROUPS = [['Text', ['eyebrow', 'hero', 'hook', 'body']], ['Data', ['price', 'spec', 'tags', 'list', 'steps']], ['Action and structure', ['cta', 'divider', 'spacer']]];
  // CAS's Add a component defaults (addDefaults), as they are there
  const COMP_SEED = {
    eyebrow: { text: 'Exclusive launch' }, hero: { text: 'Own the skyline view' },
    hook: { text: 'From AED 1.2M · handover 2028' }, body: { text: 'Flexible payment plans available.' },
    tags: { chips: ['0% property tax', '10% rental yield'] },
    spec: { cols: [{ l: 'Starting price', v: 'AED 799,000' }, { l: 'Payment plan', v: '40/60' }, { l: 'Handover', v: 'Q4 2028' }] },
    list: { text: 'Fully furnished apartments\nNear Wynn Al Marjan Island\nHandover Q4 2028' },
    cta: { text: 'Register your interest' }, price: { sub: 'Prices from', text: 'AED 2.6M' }, divider: {}, spacer: { h: 60 },
    steps: { text: 'Share your investment goals\nReceive a property shortlist\nReserve your property' }
  };
  const COMP_SPEC = {
    eyebrow: '<span class="vs-m"><small>NEW LAUNCH</small></span>', hero: '<span class="vs-m"><em>Skyline</em></span>',
    hook: '<span class="vs-m"><q>From 1.2M</q></span>', body: '<span class="vs-m"><u class="t" style="width:44px"></u><u class="t" style="width:30px"></u></span>',
    price: '<span class="vs-m"><small>FROM</small><em style="font-size:11px">2.6M</em></span>', spec: '<span class="vs-m"><q>799K · 40/60</q></span>',
    tags: '<span class="vs-m"><q class="vs-mp">0% tax</q></span>', list: '<span class="vs-m"><q>✓ Furnished</q><q>✓ Handover</q></span>',
    steps: '<span class="vs-m"><q>1 · 2 · 3</q></span>', cta: '<span class="vs-m"><q class="vs-mp" data-f="1">Register</q></span>',
    divider: '<span class="vs-m"><u class="t" style="width:48px"></u></span>', spacer: '<span class="vs-m"><u class="t" style="width:2px;height:16px"></u></span>'
  };
  const ICON_DEF = ['apartment', 'payments', 'event', 'verified', 'location_on', 'key'];
  const ICON_VR = { tags: 'icon', spec: 'icons', steps: 'icon' };     // the variants that draw an icon per item
  const compIcons = {};
  function compIcon(name) {                   // a Material Symbols icon, fetched as text so the canvas stays clean
    name = String(name || '').trim().toLowerCase().replace(/\s+/g, '_'); if (!name || !CK) return null;
    const c = compIcons[name]; if (c) return c.img ? c : null;
    compIcons[name] = {};
    fetch(CK.iconUrl(name)).then(r => r.ok ? r.text() : Promise.reject(r.status)).then(t => {
      if (!/<svg[\s>]/i.test(t)) throw 0;
      const u = URL.createObjectURL(new Blob([t], { type: 'image/svg+xml' })), im = new Image();
      im.onload = () => { compIcons[name] = { img: im, u }; compThumbs.clear(); dirty = true; }; im.src = u;
    }).catch(() => { compIcons[name] = { bad: 1 }; });
    return null;
  }
  const compItems = t => t.m.type === 'tags' ? (t.m.chips || []) : t.m.type === 'spec' ? (t.m.cols || []) : String(t.m.text || '').split('\n').filter(Boolean);
  function compAssets(t) {
    const A = {}; if (!ICON_VR[t.m.type]) return A;
    for (let i = 0; i < 6; i++) { const ic = compIcon((t.icons || {})[i] || ICON_DEF[i]); if (ic) A['ic' + t.m.id + '_' + i] = ic; }
    return A;
  }
  const compKey = () => P.size === '1x1' ? 'sq' : 'st';
  const compVar = (t, vr, size) => Object.assign(CK.newVariant('CASV'), { mvar: { [t.m.id]: vr || t.vr }, msize: { [t.m.id]: size || t.size || 'm' }, align: t.align === 'centre' ? 'center' : 'left' });
  function compLay(t, vr, size) {
    const v = compVar(t, vr, size), tk0 = CK.tkFor(compKey(), v), tk = CK.tkMod(tk0, v, t.m), pal = CK.palOf(v), center = v.align === 'center';
    const pL = tk0.pad[3], innerW = tk0.W - pL - tk0.pad[1];
    const box = (t.pos || 'bottom') !== 'bottom' ? { x0: pL, w: innerW } : CK.railBox(tk0, center, innerW, pL);
    const L = t.m.type === 'spacer' ? { els: [], h: (+t.m.h || 60) * CK.kOf(tk) } : CKI.modLayout(t.m, v, tk, box.w, pal, center);
    return { t, L, tk0, box, pal, v };
  }
  function compPaint(x, y) {
    const t = x.t, g = G(), still = alStill(t), rel = still ? 99 : T - t.at, anim = t.anim || 'rise', vis = alVis(t), rise = t.auto ? AL.rise : 40, e0 = t.auto && alOf(t), fit = () => { if (x.k < 1 || x.ox) { cx.translate(x.box.x0 + x.ox, y); cx.scale(x.k, x.k); cx.translate(-x.box.x0, -y); } };
    const hit = e0 ? { kind: 'text', x: e0.x, y: e0.y, w: e0.w, h: e0.h } : null; if (!vis) return;
    const out = (anim === 'none' || still ? 1 : ease((t.dur - rel) / .3)) * vis, h = Math.max(1, x.L.h), A = compAssets(t);
    const each = anim === 'lines' || anim === 'words', fo = focusAt(t, rel, still);
    if (fo) {   // a focus pull: the whole component comes out of (or goes into) the blur, in place
      if (fo.a <= 0) return;
      const ops = [], b = fo.tb * FPULL.text * g.w / 1080; CKI.emitEls(ops, x.L.els, x.box.x0, y, t.m, A);
      cx.save(); cx.globalAlpha = fo.a * vis; if (b > .3) cx.filter = blurPx(b); fit(); CKI.paintOps(cx, cv, { W: g.w, H: g.h, ops }, 1); cx.restore();
      hits[t.id] = hit || { kind: 'text', x: x.box.x0, y, w: x.box.w, h }; return;
    }
    // line by line / word by word: each piece of the component arrives in turn, top to bottom
    (each ? x.L.els.map(e => [e]) : [x.L.els]).forEach(gr => {
      const d = each ? clamp((gr[0].y || 0) / h, 0, 1) * (anim === 'words' ? .8 : .5) : 0;
      const inn = anim === 'none' || still ? 1 : ease((rel - d) / .45), a = Math.min(inn, out); if (a <= 0) return;
      const ops = []; CKI.emitEls(ops, gr, x.box.x0, y + (anim === 'rise' || anim === 'lines' || anim === 'words' ? (1 - inn) * rise : 0), t.m, A);
      cx.save(); cx.globalAlpha = a; fit(); CKI.paintOps(cx, cv, { W: g.w, H: g.h, ops }, 1); cx.restore();
    });
    hits[t.id] = hit || { kind: 'text', x: x.box.x0, y, w: x.box.w, h };
  }
  // the stack of components from before the shared layout (no `auto`), as it was: [{ x, y, pos, top, total }] at time `at`
  function compStack(at) {
    const out = [], on = P.texts.filter(t => t.comp && t.m && !t.auto && at >= t.at && at < t.at + t.dur);
    if (on.length) ['top', 'bottom'].forEach(pos => {
      const ls = on.filter(t => (t.pos || 'bottom') === pos).map(t => compLay(t)); if (!ls.length) return;
      const tk0 = ls[0].tk0, gap = tk0.gapS * CK.gapOf(ls[0].v), H = tk0.H;
      const total = ls.reduce((s, x, i) => s + x.L.h + (i ? gap : 0), 0);
      // the wordmark's band is kept clear on its own edge (CAS's 80 of clear space under / over it)
      const wm = P.brand && brandOn() && (P.brand.vpos || 'top') === pos ? tk0.logo + 80 : 0;
      let y = pos === 'top' ? tk0.pad[0] + wm : H - tk0.pad[2] - wm - total; const top = y;
      ls.forEach(x => { out.push({ x, y, pos, top, total }); y += x.L.h + gap; });
    });
    return out;
  }
  function drawComps() {
    if (!CK) return;
    const st = compStack(T);
    ['top', 'bottom'].forEach(pos => {
      const ls = st.filter(r => r.pos === pos); if (!ls.length) return; const y = ls[0].top, total = ls[0].total;
      // one scrim for the edge's group: the first component there with its wash on sets it
      const w = ls.map(r => r.x).find(x => washOf(x.t).on);
      if (w) {
        const t = w.t, still = !playing && sel && sel.id === t.id, rel = still ? 99 : T - t.at;
        const fo = focusAt(t, rel, still), env = fo ? fo.a : t.anim === 'none' || still ? 1 : Math.min(ease(rel / .45), ease((t.dur - rel) / .3));
        const a = washOf(t).a / 100 * env, WC = washRgb(t.washHex), f = 320, g = G();
        const y0 = y - 20, y1 = y + total + 20; let gr;
        if (pos === 'top') { gr = cx.createLinearGradient(0, 0, 0, y1 + f); gr.addColorStop(0, 'rgba(' + WC + ',' + a + ')'); gr.addColorStop(y1 / (y1 + f), 'rgba(' + WC + ',' + a * .8 + ')'); gr.addColorStop(1, 'rgba(' + WC + ',0)'); cx.fillStyle = gr; cx.fillRect(0, 0, g.w, y1 + f); }
        else { gr = cx.createLinearGradient(0, y0 - f, 0, g.h); gr.addColorStop(0, 'rgba(' + WC + ',0)'); gr.addColorStop(f / (g.h - y0 + f), 'rgba(' + WC + ',' + a * .8 + ')'); gr.addColorStop(1, 'rgba(' + WC + ',' + a + ')'); cx.fillStyle = gr; cx.fillRect(0, y0 - f, g.w, g.h - y0 + f); }
      }
      ls.forEach(r => lifted(r.x.t, () => compPaint(r.x, r.y)));
    });
    P.texts.forEach(t => { if (!t.comp || !t.auto || T < t.at || T >= t.at + t.dur) return; const e = alOf(t); if (e) lifted(t, () => compPaint(e.L, e.y)); });
  }
  // a style tile is the component drawn in that variant, like CAS's
  const compThumbs = new Map();
  function compThumb(t, vr) {
    const key = JSON.stringify([t.m, vr, t.size, t.align, t.icons, P.size]);
    if (compThumbs.has(key)) return compThumbs.get(key);
    let u = '';
    try {
      const x = compLay(t, vr), pad = 28, w = Math.ceil(x.box.w + pad * 2), h = Math.ceil(Math.max(40, x.L.h) + pad * 2);
      const c = document.createElement('canvas'); c.width = w; c.height = h;
      const c2 = c.getContext('2d'); c2.fillStyle = x.pal.base; c2.fillRect(0, 0, w, h);
      const ops = []; CKI.emitEls(ops, x.L.els, pad, pad, t.m, compAssets(t)); CKI.paintOps(c2, c, { W: w, H: h, ops }, 1);
      const s = Math.min(1, 260 / w), o = document.createElement('canvas'); o.width = Math.round(w * s); o.height = Math.round(h * s);
      o.getContext('2d').drawImage(c, 0, 0, o.width, o.height); u = o.toDataURL('image/png');
    } catch (e) {}
    if (compThumbs.size > 120) compThumbs.clear();
    compThumbs.set(key, u); return u;
  }
  function addComp(ty) {
    if (!CK) { toast('The component kit did not load. Reload the page.'); return; }
    mark(); const id = uid();
    const t = { id, at: T, dur: 4, comp: ty, m: Object.assign({ id: 'c' + id, type: ty }, JSON.parse(JSON.stringify(COMP_SEED[ty] || {}))),
      vr: CK.VOPT[ty][0][0], size: 'm', pos: 'bottom', align: 'left', anim: 'rise', washOn: true, wash: 55 };
    // it lands with the text it is added after: a divider or a space goes right under that text, or above the button
    { const by = alBeside();
      if (by) { t.pos = by.pos || 'bottom'; t.align = by.align || 'left'; if (ty === 'divider' || ty === 'spacer') t.ord = alRank(by) + .5; } }
    alJoin(t); P.texts.push(t); sel = { kind: 'text', id }; renderAll();
  }
  const compWords = t => { const m = t.m || {}; return plain(m.text || m.sub || (m.chips || [])[0] || ((m.cols || [])[0] || {}).v || '').split('\n')[0]; };
  function addCallout(kind) {
    mark();
    const t = Object.assign({ id: uid(), at: T, dur: 3, call: kind, scale: 100 }, {
      ruler: { x: 86, y: 62, h: 38, value: '380 m', label: 'Tall', side: 'right' },
      count: { x: 50, y: 48, value: '73', label: 'Floors' },
      box: { x: 50, y: 50, w: 70, h: 10, label: 'One home' }
    }[kind]);
    P.texts.push(t); sel = { kind: 'text', id: t.id }; renderAll();
  }

  // ── ONE LAYOUT FOR EVERYTHING ON THE PICTURE (2026-12-23, by request: "make these text work altogether … i want
  // them recognize each other, so when placed on canvas the layout is automatic, nothing overlaps, also the qr code
  // should not overlap with other graphics"). Until now each kind placed itself: a text against its own edge, the CAS
  // components as a stack of their own, the end card in the middle, the QR in its corner, captions at a height.
  // alPlan() lays out everything that carries `auto` (every item added from now on) and is the one geometry the
  // preview, the export, the canvas gestures and the inspector read.
  //  · ORDER: each edge's stack reads top to bottom by AL.rank (label, headline, hook, body, figures, button), then by
  //    the order added; `ord` (Move up / Move down) overrides it. One gap between items: the components' own.
  //  · TIME: only items on screen together see each other, and an item keeps ONE place for its whole life, so nothing
  //    jumps when a neighbour comes or goes. Two texts one after the other share a place.
  //  · RESERVED: the QR (or ADM & CN) and the wordmark's band. Also laid around: anything placed by hand (`hand`, a
  //    dragged end card or mograph), captions, callouts and items from before this change (no `auto`).
  //  · NO ROOM: sizes step down first (S / Small at the least), then the last one added is left out (`held`) and said
  //    so on the picture, the timeline, in Selected and before an export. Never drawn over something else.
  //  · THE END CARD goes in the middle; what does not fit beside it rests while it shows, as the wordmark and QR do.
  //  · A video from before this is drawn exactly as it was until Tidy layout: `P.lay` is on for a new one only, and
  //    items without `auto` keep their old geometry.
  const AL = { rank: { eyebrow: 10, hero: 20, caption: 30, hook: 35, body: 40, number: 50, price: 50, spec: 60, tags: 70, list: 80, steps: 90, cta: 110, divider: 65, spacer: 65 },
    csz: ['s', 'm', 'l', 'xl'], card: [1, .88, .76], logo: [1, .85, .7, .55], rise: 24, eps: .02, over: .4, big: .45, drift: .14, rest: .25 };
  const alRank = t => t.ord != null ? +t.ord : t.comp ? AL.rank[t.comp] || 60 : AL.rank[t.pre] || 20;
  const alCo = (a, b, e) => a.at < b.end - (e || AL.eps) && b.at < a.end - (e || AL.eps);
  // two items of the stack that only brush in time (one goes as the next comes, up to AL.over) follow each other: they
  // share a place, and the first is gone when the second starts. Counting them as together left a hole (2026-12-23)
  const alMeet = (a, b) => alCo(a, b, Math.max(AL.eps, Math.min(AL.over, (a.end - a.at) / 3, (b.end - b.at) / 3)));
  const alHit = (a, b, p) => a.x < b.x + b.w + p && b.x < a.x + a.w + p && a.y < b.y + b.h + p - .01 && b.y < a.y + a.h + p - .01;
  const alGap = () => P.size === '1x1' ? 36 : 45;             // CAS's own component gap (gapS x 1.5) at each size
  // what belongs to the words over it (tags, a line, a hook) sits closer than the next block does
  const alPair = (a, b) => { const head = !a.t.comp || /^(hero|eyebrow|hook|body)$/.test(a.t.comp), own = /^(tags|body|hook|divider)$/.test(b.t.comp || '') || b.t.pre === 'caption' || (a.t.comp === 'eyebrow' && b.kind !== 'logo');
    return a.kind !== 'logo' && b.kind !== 'logo' && head && own ? (P.size === '1x1' ? 20 : 24) : alGap(); };
  // a new item takes part; the first one on an empty video turns the layout on for the whole of it
  function alJoin(t) { if (!P.lay && !P.texts.length && !P.logos.length && !P.audio.some(a => a.capOn)) P.lay = 1; t.auto = 1; return t; }
  // the column: the safe area, less the Reels buttons for the bottom stack (9:16), as CAS's railBox
  function alCol(t) {
    const g = G(), c = t.align === 'centre';
    if ((t.pos || 'bottom') !== 'bottom' || P.size !== '9x16') return { x: g.l, w: g.w - g.l - g.r };
    return c ? { x: QR.rail, w: g.w - QR.rail * 2 } : { x: g.l, w: g.w - QR.rail - g.l };
  }
  // the QR's (or ADM & CN's) own box, whatever is drawn in it; null when neither is
  function alQr() {
    if (lookOn()) return null;
    if (admOn()) return admBox();
    if (!P.brand.qr) return null; const k = qrBox(); return { x: k.x, y: k.y, w: k.S, h: k.S };
  }
  // the lockup's band and 80 of clear space on its edge (CAS's)
  function alBounds() {
    const g = G(), b = P.brand, band = brandOn() ? ART.logoPx * (b.scale / 100) + 80 : 0;
    return { t: g.t + ((b.vpos || 'top') === 'top' ? band : 0), b: g.h - g.b - (b.vpos === 'bottom' ? band : 0) };
  }
  // where a component's ink starts and ends in its column
  function alInk(x) {
    let a = 1e9, z = -1e9;
    x.L.els.forEach(e => {
      let l = e.x, r = e.x + (e.w || 0);
      if (e.k === 'text') r = l + CKI.meas(e.text, e.px, e.weight, false, e.ls || 0);
      else if (e.k === 'poly') { l = Math.min(...e.pts.map(p => p[0])); r = Math.max(...e.pts.map(p => p[0])); }
      if (l < a) a = l; if (r > z) z = r;
    });
    return z > a ? [a, z] : [0, x.box.w];
  }
  // one item at a step: its box (y comes later) and what draws it
  function alLay(it, step) {
    const t = it.t, g = G();
    if (it.kind === 'logo') { const q = lgeo(t), m = media[t.mid], w = g.w * q.w / 100 * AL.logo[step], h = w * m.h / m.w; return { x: clamp(g.w * q.x / 100 - w / 2, 0, Math.max(0, g.w - w)), w, h, k: AL.logo[step] }; }
    if (t.call === 'cta') { const L = ctaLay(t, AL.card[step]); return { x: (g.w - L.W) / 2, w: L.W, h: L.H, L }; }
    if (t.comp) {
      let i = Math.max(0, AL.csz.indexOf(t.size || 'm') - step), x, k;
      do { x = compLay(t, null, AL.csz[i]); k = alInk(x); } while (k[1] - k[0] > x.box.w + 1 && i-- > 0);   // a long price or word: a size down
      const f = x.k = Math.min(1, x.box.w / Math.max(1, k[1] - k[0]) * (k[1] - k[0] > x.box.w + 1 ? .99 : 1)), w = (k[1] - k[0]) * f;   // still too wide at the smallest: shrunk to the column
      x.ox = f < 1 ? (t.align === 'centre' ? (x.box.w - w) / 2 : 0) - k[0] * f : Math.max(0, -k[0]) - Math.max(0, k[1] - x.box.w);
      return { x: x.box.x0 + x.ox + k[0] * f, w, h: Math.max(1, x.L.h) * f, L: x };
    }
    const L = layoutText(t, step), b = L.rows.length ? textBox(t, L) : [g.l, 0, 0, 0];
    return { x: b[0], w: b[2], h: L.h, L };
  }
  const alSteps = (it) => it.kind === 'logo' ? AL.logo.length - 1 : it.t.call === 'cta' ? AL.card.length - 1 : it.t.comp ? Math.max(0, AL.csz.indexOf(it.t.size || 'm')) : Math.max(0, ART.order.indexOf(it.t.size));
  const alHandOf = t => t.call === 'cta' ? (t.y == null || +t.y === 50 ? null : +t.y) : t.hand && t.hand[P.size] != null ? +t.hand[P.size] : null;   // the middle of the box, % of the height
  // a mograph's box: its place, or the layout's; one put by hand is kept off the QR (never moved in an older video)
  const alFrame = (t, vw, vh) => (media[t.mid] || {}).kind === 'video' && Math.abs(vw / vh - 1080 / 1920) < .03 && t.w >= 99;
  function logoBox(t, vw, vh) {
    const g = G(), q = lgeo(t);
    if (alFrame(t, vw, vh)) { const sc = Math.max(g.w / vw, g.h / vh), w = vw * sc, h = vh * sc; return { x: (g.w - w) / 2, y: (g.h - h) / 2, w, h, full: 1 }; }
    const e = t.auto ? alPlan().at[t.id] : null; if (e) return { x: e.x, y: e.y, w: e.w, h: e.h };
    const w = g.w * q.w / 100, h = w * vh / vw, b = { x: g.w * q.x / 100 - w / 2, y: g.h * q.y / 100 - h / 2, w, h };
    return P.lay ? alPush(b) : b;
  }
  // out of the QR by the shortest way that stays on the picture; a graphic too big to move stays under it
  function alPush(b) {
    const g = G(), q = alQr(), p = 24; if (!q || !alHit(b, q, p) || b.w * b.h > g.w * g.h * AL.big) return b;
    const to = [{ y: q.y - p - b.h }, { y: q.y + q.h + p }, { x: q.x + q.w + p }, { x: q.x - p - b.w }].map(o => Object.assign({}, b, o))
      .filter(o => o.x >= 0 && o.y >= 0 && o.x + o.w <= g.w && o.y + o.h <= g.h).sort((m, n) => Math.abs(m.x - b.x) + Math.abs(m.y - b.y) - Math.abs(n.x - b.x) - Math.abs(n.y - b.y));
    return to[0] || b;
  }
  // a voiceover's captions as one band for the whole of it: as wide as its widest group, at one height
  function alCap(a, lay, others) {
    const c = capTiming(a); if (!c) return null;
    const g = G(), px0 = CAP.sizes[a.capSize] || CAP.sizes.M, pill = a.capStyle === 'pill', maxW = g.w - g.l - g.r - (pill ? CAP.padX * 2 : 0);
    setFont(px0, CAP.wt, CAP.tr); let w = 0;
    c.groups.forEach(q => { const s = q.ws.map(k => k.w).join(' '); w = Math.max(w, cx.measureText(a.capCase !== 'as' ? s.toUpperCase() : s).width); });
    w = Math.min(w, maxW) + (pill ? CAP.padX * 2 : 0);
    const h = px0 * CAP.lead + (pill ? CAP.padY * 2 : 0), y0 = g.t, y1 = g.h - g.b; let cy = y0 + (y1 - y0) * (a.capY == null ? 90 : +a.capY) / 100;
    const o = { id: a.id, kind: 'cap', at: a.at, end: a.at + a.dur, x: (g.w - w) / 2, w, h, y: cy - h / 2 };
    if (lay) {                                                  // clear of the wordmark's band, the QR and another voice's captions
      const B = alBounds(), q = alQr(), p = 24; o.y = clamp(o.y, Math.min(B.t, B.b - h), B.b - h);
      const ob = (q ? [q] : []).concat(others.filter(k => alCo(k, o)));
      for (let n = 0; n < 4; n++) { const k = ob.find(k2 => alHit(o, k2, p)); if (!k) break; o.y = k.y + k.h / 2 > g.h / 2 ? k.y - p - h : k.y + k.h + p; }
    }
    o.cy = o.y + h / 2; return o;
  }
  function callBox(t) {
    const g = G(), k = (g.k || 1) * (t.scale || 100) / 100, X = g.w * t.x / 100, Y = g.h * t.y / 100, num = CALL.num * k, lab = CALL.label * k; let w, h;
    if (t.call === 'box') { w = g.w * (t.w || 60) / 100; h = g.h * (t.h || 12) / 100; return { x: X - w / 2, y: Y - h / 2, w, h }; }
    setFont(num * (t.call === 'count' ? 1.4 : 1), CALL.wtNum, -.02); w = cx.measureText(t.value || '').width; setFont(lab, CALL.wtLab, CALL.trLab); w = Math.max(w, cx.measureText(String(t.label || '').toUpperCase()).width);
    if (t.call === 'count') return { x: X - w / 2, y: Y - num * 1.1, w, h: num * 1.1 + lab * 2 };
    const s = t.side === 'left' ? 1 : -1, W = w + CALL.tick + 22; h = g.h * (t.h || 40) / 100; return { x: s < 0 ? X - W : X, y: Y - h, w: W, h };
  }
  // what is already in place and does not move: older items at their old geometry, callouts, mographs put by hand
  function alFixed() {
    const g = G(), out = [], add = (t, b, kind) => out.push(Object.assign({ id: t.id, t, kind, at: t.at, end: t.at + t.dur }, b));
    P.texts.forEach(t => {
      if (t.auto) return;
      if (t.call === 'cta') { const L = ctaLay(t, 1); add(t, { x: (g.w - L.W) / 2, y: ctaTop(t, L.H), w: L.W, h: L.H }, 'card'); return; }
      if (t.call) {
        add(t, callBox(t), 'call');
        return;
      }
      if (t.comp) {                                             // the old components' stack, over every moment of this one's life
        if (!CK || !t.m) return; let y0 = 1e9, y1 = -1e9, b = null;
        P.texts.filter(o => o.comp && !o.auto && o.at < t.at + t.dur && o.at + o.dur > t.at).forEach(o => compStack(Math.max(o.at, t.at) + 1e-4).forEach(r => { if (r.x.t === t) { b = r.x.box; y0 = Math.min(y0, r.y); y1 = Math.max(y1, r.y + r.x.L.h); } }));
        if (b) add(t, { x: b.x0, y: y0, w: b.w, h: Math.max(1, y1 - y0) }, 'comp'); return;
      }
      const L = layoutText(t); if (!L.rows.length) return; const b = textBox(t, L); add(t, { x: b[0], y: b[1], w: b[2], h: b[3] }, 'text');
    });
    P.logos.forEach(l => { const m = media[l.mid]; if (l.auto || !m || !m.w || !m.h) return; const b = logoBox(l, m.w, m.h); if (!b.full && b.w * b.h < g.w * g.h * AL.big) add(l, b, 'logo'); });
    return out;
  }
  // everything the layout depends on, as one string: the plan is made again only when it changes
  function alSig() {
    const b = P.brand, fr = media;
    return JSON.stringify([P.size, P.lay, alSig.fonts || 0, lookSync.k, b.on, b.vpos, b.align, b.scale, !!b.qr, b.qrPos, b.qrScale, b.qrMode, b.adm,
      P.texts.map(t => [t.id, t.at, t.dur, t.auto, t.pos, t.align, t.size, t.lead, t.hand, t.ord, t.pre, t.eyebrow, t.text, t.sub, t.comp, t.vr, t.m, t.call, t.line, t.head, t.btn, t.mark, t.x, t.y, t.w, t.h, t.scale, t.side, t.value, t.label]),
      P.logos.map(l => { const m = fr[l.mid] || {}; return [l.id, l.mid, l.at, l.dur, l.auto, l.x, l.y, l.w, l.sq, m.w, m.h]; }),
      P.audio.map(a => a.capOn ? [a.id, a.mid, a.at, a.dur, a.cap, a.capN, a.capY, a.capSize, a.capStyle, a.capCase, ((fr[a.mid] || {}).peaks || []).length] : 0)]);
  }
  try { document.fonts.addEventListener('loadingdone', () => { alSig.fonts = (alSig.fonts || 0) + 1; dirty = true; }); } catch (e) {}
  const alMemo = {};                                            // one plan per size: the Feed preview paints the Square beside the Reel
  function alPlan() {
    const sig = alSig(), c = alMemo[P.size]; if (c && c.sig === sig) return c;
    if (alPlan.busy) return { at: {}, held: {}, rest: {}, gone: {}, cap: {}, notes: [] };   // a box asked for while the plan is being made
    alPlan.busy = 1; let p; const f = cx.font; try { p = alMake(); } finally { alPlan.busy = 0; cx.font = f; try { cx.letterSpacing = '0px'; } catch (e) {} }
    p.sig = sig; return (alMemo[P.size] = p);
  }
  function alMake() {
    const g = G(), gap = alGap(), B = alBounds(), q = alQr(), plan = { at: {}, held: {}, rest: {}, gone: {}, cap: {}, notes: [] };
    const caps = []; P.audio.forEach(a => { if (!a.capOn) return; const o = alCap(a, P.lay, caps); if (o) { caps.push(o); plan.cap[a.id] = o; } });
    const fixed = alFixed(), hand = [];
    const all = []; let n = 0;
    P.texts.forEach(t => { n++; if (!t.auto || (t.call && t.call !== 'cta') || (t.comp && (!CK || !t.m)) || (!t.comp && !t.call && !plain((t.eyebrow || '') + (t.text || '') + (t.sub || '')).trim())) return; all.push({ id: t.id, t, kind: t.call === 'cta' ? 'card' : t.comp ? 'comp' : 'text', at: t.at, end: t.at + t.dur, zone: t.pos === 'top' || t.pos === 'centre' ? t.pos : 'bottom', rank: alRank(t), n }); });
    P.logos.forEach(l => { n++; const m = media[l.mid]; if (l.auto && m && m.w && m.h && !alFrame(l, m.w, m.h)) all.push({ id: l.id, t: l, kind: 'logo', at: l.at, end: l.at + l.dur, zone: 'centre', rank: 5, n }); });
    all.forEach(i => { i.max = alSteps(i); i.memo = []; i.lay = s => i.memo[s] || (i.memo[s] = alLay(i, s)); });
    const cards = all.filter(i => i.kind === 'card'), flow = [];
    // put by hand: kept there, inside the margins and off the QR; everything else is laid around it
    all.forEach(i => {
      if (i.kind === 'card') return; const p = alHandOf(i.t); if (p == null) { flow.push(i); return; }
      i.step = 0; const L = i.lay(0), r = Object.assign(i, { x: L.x, w: L.w, h: L.h, hand: 1 }); r.y = clamp(g.h * p / 100 - L.h / 2, Math.min(B.t, B.b - L.h), Math.max(B.t, B.b - L.h));
      if (q && alHit(r, q, 24)) r.y = q.y > g.h / 2 ? q.y - 24 - r.h : q.y + q.h + 24; hand.push(r);
    });
    // also with what is in place: a text put by hand, or an older one that comes after (an older one never leaves early)
    const brush = (i, o) => (o.hand || ((o.kind === 'text' || o.kind === 'comp') && i.at <= o.at)) && !alMeet(i, o);
    const qo = q ? [Object.assign({ kind: 'qr', at: -1e9, end: 1e9 }, q)] : [], solid = qo.concat(caps, hand, fixed.filter(o => o.kind !== 'card'));
    const live = () => flow.filter(i => !plan.held[i.id]);
    // one pass at the current steps: a stack per edge, then the middle. Returns the item that found no room
    const place = its => {
      const put = [];
      for (const zone of ['top', 'bottom', 'centre']) {
        const Z = its.filter(i => i.zone === zone).sort((a, b) => a.rank - b.rank || a.n - b.n); if (zone === 'bottom') Z.reverse();
        const seen = new Set();
        for (const z of Z) {
          if (seen.has(z)) continue;
          const chain = new Set([z]); chain.forEach(a => Z.forEach(b => { if (!chain.has(b) && alMeet(a, b)) chain.add(b); }));   // on screen together, directly or through a neighbour
          const C = Z.filter(i => chain.has(i)); C.forEach(i => seen.add(i));
          C.forEach((i, k) => { i.off = 0; for (let j = 0; j < k; j++) if (alMeet(C[j], i)) i.off = Math.max(i.off, C[j].off + C[j].h + (zone === 'bottom' ? alPair(i, C[j]) : alPair(C[j], i))); });
          const H = Math.max(...C.map(i => i.off + i.h)), y0 = (g.h - H) / 2, yOf = zone === 'bottom' ? (i, s) => B.b - i.off - i.h - s : (i, s) => (zone === 'top' ? B.t : y0) + i.off + s;
          const obs = i => solid.filter(o => alCo(i, o) && !brush(i, o)).concat(put.filter(o => alMeet(i, o))), S = [0];
          C.forEach(i => { i.obs = obs(i); i.obs.forEach(o => { if (i.x >= o.x + o.w + gap || o.x >= i.x + i.w + gap) return; const a = o.y - gap - i.h, b = o.y + o.h + gap, base = yOf(i, 0);
            if (zone === 'bottom') S.push(base - a); else if (zone === 'top') S.push(b - base); else S.push(a - base, b - base); }); });
          if (zone === 'centre') S.push(B.t - y0, B.b - H - y0);
          let best = null;
          S.filter(s => zone === 'centre' || s >= 0).sort((a, b) => Math.abs(a) - Math.abs(b)).some(s => {
            const bad = C.filter(i => { const r = { x: i.x, w: i.w, h: i.h, y: yOf(i, s) }; return r.y < B.t - .5 || r.y + r.h > B.b + .5 || i.obs.some(o => alHit(r, o, gap)); });
            if (!best || bad.length < best.bad.length) best = { s, bad }; return !bad.length;
          });
          if (best.bad.length) return best.bad[best.bad.length - 1];
          C.forEach(i => { i.y = yOf(i, best.s); put.push(i); });
        }
      }
      return null;
    };
    // copy covers at most ~40% of the height: the moment that is over it, or null
    const over = its => { for (const m of its) { const on = its.filter(i => i.kind !== 'logo' && i.at <= m.at + AL.eps && (i === m || alMeet(i, m))), h = on.reduce((s, i) => s + i.h, 0) + gap * Math.max(0, on.length - 1); if (h > g.h * ART.maxBlock && on.length > 1) return on; } return null; };
    let much = null;
    for (let turn = 0; turn < 60; turn++) {
      const its = live(); its.forEach(i => { i.step = 0; Object.assign(i, (({ x, w, h }) => ({ x, w, h }))(i.lay(0))); }); much = null;
      const down = set => { let any = 0; set.forEach(i => { if (i.step < i.max) { i.step++; const L = i.lay(i.step); i.x = L.x; i.w = L.w; i.h = L.h; any = 1; } }); return any; };
      const full = []; let stuck = null;
      for (let k = 0; k < 40; k++) {
        const o = over(its.filter(i => full.indexOf(i) < 0)); if (o) { if (!down(o)) { much = much || o; full.push(...o); } continue; }
        const v = place(its); if (!v) break;
        const set = its.filter(i => i === v || alMeet(i, v)); if (!down(set)) { stuck = set; break; }
      }
      if (!stuck) break;
      const last = stuck.sort((a, b) => b.n - a.n)[0]; plan.held[last.id] = 1;   // the one added last gives way
    }
    const placed = live().concat(hand);
    placed.forEach(a => placed.concat(fixed.filter(o => o.kind === 'text' || o.kind === 'comp')).forEach(b => { if (a !== b && a.at <= b.at && alCo(a, b) && !alMeet(a, b) && alHit(a, b, 0)) plan.gone[a.id] = Math.min(plan.gone[a.id] || 1e9, b.at); }));
    placed.forEach(i => { const e = plan.at[i.id] = { x: i.x, y: i.y, w: i.w, h: i.h, step: i.step, hand: i.hand, zone: i.zone, L: i.lay(i.step).L, k: i.lay(i.step).k }; if (e.L && i.kind === 'text') e.L.top = i.y; });
    // the end card, last: the wordmark and QR rest while it shows, so the whole safe area is its own
    cards.forEach(c => {
      const near = placed.filter(i => alCo(i, c)), wall = caps.filter(o => (c.t.capHide || 'show') !== 'hide' && alCo(o, c)).concat(fixed.filter(o => alCo(o, c)), cards.filter(o => o !== c && o.y != null && alCo(o, c))), p = alHandOf(c.t), rest = [];
      const T0 = g.t, B0 = g.h - g.b;
      const fit = (L, obs) => {
        const base = p == null ? (g.h - L.h) / 2 : clamp(g.h * p / 100 - L.h / 2, T0, Math.max(T0, B0 - L.h)), S = [base];
        if (p == null) { obs.forEach(o => S.push(o.y - gap - L.h, o.y + o.h + gap)); S.push(T0, B0 - L.h); }
        return S.filter(y => y >= T0 - .5 && y + L.h <= B0 + .5 && (p != null || Math.abs(y - base) <= g.h * AL.drift)).sort((a, b) => Math.abs(a - base) - Math.abs(b - base)).find(y => obs.every(o => !alHit({ x: L.x, w: L.w, h: L.h, y }, o, gap * .6)));
      };
      let y, s = 0;
      const try1 = () => { const stay = near.filter(i => rest.indexOf(i) < 0); y = fit(c.lay(s), wall.concat(stay)); return y != null; };
      const big = near.slice().sort((a, b) => b.h * b.w - a.h * a.w);
      while (!try1() && big.length) { rest.push(big.shift()); }
      while (y == null && s < c.max) { s++; try1(); }
      const L = c.lay(s); if (y == null) { y = p == null ? clamp((g.h - L.h) / 2, T0, Math.max(T0, B0 - L.h)) : clamp(g.h * p / 100 - L.h / 2, T0, Math.max(T0, B0 - L.h)); }
      // what the card would not touch after all need not rest
      rest.forEach(i => { if (alHit(i, { x: L.x, y, w: L.w, h: L.h }, gap * .6)) (plan.rest[i.id] = plan.rest[i.id] || []).push(c.t); });
      Object.assign(c, { x: L.x, y, w: L.w, h: L.h }); plan.at[c.id] = { x: L.x, y, w: L.w, h: L.h, step: s, L: L.L, hand: p != null ? 1 : 0 };
    });
    fixed.filter(o => o.kind === 'card').forEach(c => placed.forEach(i => { if (alCo(i, c) && alHit(i, c, gap * .6)) (plan.rest[i.id] = plan.rest[i.id] || []).push(c.t); }));
    // WHAT IS SAID: left out, resting, too much copy, and anything that still meets (older items, two put by hand)
    Object.keys(plan.held).forEach(id => { const i = all.find(x => x.id === id); plan.notes.push({ k: 'held', ids: [id], at: i.at, end: i.end }); });
    if (much) plan.notes.push({ k: 'much', ids: much.map(i => i.id), at: Math.max(...much.map(i => i.at)), end: Math.min(...much.map(i => i.end)) });
    const solidAll = placed.concat(cards, fixed, caps, qo);
    for (let i = 0; i < solidAll.length; i++) for (let j = i + 1; j < solidAll.length; j++) {
      const a = solidAll[i], b = solidAll[j]; if (!alCo(a, b) || !alHit(a, b, 0) || (plan.gone[a.id] <= b.at || plan.gone[b.id] <= a.at)) continue;
      if ((a.kind === 'card' && b.kind === 'qr') || (a.kind === 'qr' && b.kind === 'card')) continue;
      if ([[a, b], [b, a]].some(([m, o]) => o.kind === 'card' && (plan.rest[m.id] || []).indexOf(o.t) >= 0)) continue;
      if ((a.kind === 'cap' && b.kind === 'card' && b.t.capHide === 'hide') || (b.kind === 'cap' && a.kind === 'card' && a.t.capHide === 'hide')) continue;
      plan.notes.push({ k: 'clash', ids: [a.id, b.id].filter(Boolean), qr: a.kind === 'qr' || b.kind === 'qr', at: Math.max(a.at, b.at, 0), end: Math.min(a.end, b.end) });
    }
    return plan;
  }
  const alOf = t => t.auto ? alPlan().at[t.id] || null : null;
  // 1 on screen, 0 left out or resting under an end card; it leaves just before the card comes and returns just after
  function alVis(t) {
    if (!t.auto) return 1; const p = alPlan(); if (p.held[t.id]) return 0;
    let v = p.gone && p.gone[t.id] != null ? clamp((p.gone[t.id] - T) / .2, 0, 1) : 1; (p.rest[t.id] || []).forEach(c => { v = Math.min(v, T < c.at ? clamp((c.at - T) / AL.rest, 0, 1) : T >= c.at + c.dur ? clamp((T - c.at - c.dur) / AL.rest, 0, 1) : 0); });
    return v;
  }
  // paused with something selected: it is drawn settled, and so is what arrives with it (else a stack being built at the
  // playhead shows only the last one added). Playing and exporting draw every arrival as it is
  function alStill(t) {
    if (playing || !sel) return false; if (sel.id === t.id) return true; if (!t.auto || T - t.at > .6) return false;
    const s = find(sel); return !!(s && s.auto && T >= s.at && T < s.at + s.dur);
  }
  const alName = id => { const t = P.texts.find(x => x.id === id), l = !t && P.logos.find(x => x.id === id); if (l) return nmOf(media[l.mid]) || 'Mograph'; if (!t) return 'The captions';
    if (t.comp) return (compWords(t) || COMP_TL[t.comp]).slice(0, 28); return t.call === 'cta' ? 'the end card' : plain(t.text || t.eyebrow || t.sub || t.label || t.value || 'Text').split('\n')[0].slice(0, 28); };
  // the stacks' washes: one scrim per edge and one overlay for the middle, however many items share it. Its reach and
  // strength follow each item's own fade, so nothing steps when one comes or goes
  function alWash(skip) {
    const g = G(), Z = {};
    P.texts.forEach(t => {
      if (!t.auto || t.call || T < t.at || T >= t.at + t.dur || skip.indexOf(t) >= 0) return; const e = alOf(t), w = washOf(t), v = alVis(t); if (!e || !w.on || !v) return;
      const still = alStill(t), rel = still ? 99 : T - t.at, fo = focusAt(t, rel, still);
      const env = (fo ? fo.a : t.anim === 'none' || still ? 1 : Math.min(ease(rel / .45), ease((t.dur - rel) / .3))) * v; if (env <= 0) return;
      const zn = e.hand ? (e.y + e.h / 2 < g.h / 2 ? 'top' : 'bottom') : e.zone, z = Z[zn] = Z[zn] || { a: 0, r: 0 }, a = w.a / 100 * env;
      if (a > z.a) { z.a = a; z.c = washRgb(t.washHex); }
      z.r = Math.max(z.r, (zn === 'top' ? e.y + e.h + 20 : g.h - e.y + 20) * env);
    });
    const f = 320;
    ['top', 'bottom', 'centre'].forEach(k => {
      const z = Z[k]; if (!z) return; const c = o => 'rgba(' + z.c + ',' + (z.a * o).toFixed(3) + ')'; let gr;
      if (k === 'centre') { cx.fillStyle = c(.85); cx.fillRect(0, 0, g.w, g.h); return; }
      const R = z.r + f, y0 = k === 'top' ? 0 : g.h, y1 = k === 'top' ? R : g.h - R;
      gr = cx.createLinearGradient(0, y0, 0, y1); gr.addColorStop(0, c(1)); gr.addColorStop(z.r / R, c(.8)); gr.addColorStop(1, c(0)); cx.fillStyle = gr; cx.fillRect(0, Math.min(y0, y1), g.w, R);
    });
  }
  // TIDY LAYOUT: an older video's items join the layout, and texts put by hand go back to it. Mographs, callouts and
  // an end card that was moved stay where they were put.
  const alOld = () => P.texts.some(t => !t.call && !t.auto) || P.texts.some(t => t.call === 'cta' && !t.auto) || (!P.lay && (P.logos.length || P.audio.some(a => a.capOn)));
  const alHands = () => P.texts.some(t => t.hand);
  function alTidy() {
    mark(); P.lay = 1; let n = 0;
    P.texts.forEach(t => { if (t.call && t.call !== 'cta') return; t.auto = 1; delete t.hand; n++; });
    P.logos.forEach(l => { if (!l.auto && !l.sq && +l.x === 50 && +l.y === 50) l.auto = 1; });
    save(); renderAll(); toast((n === 1 ? '1 item is' : n + ' items are') + ' laid out. ⌘Z undoes it.');
  }
  // up or down one place among what is on screen with it on the same edge
  const alPeers = t => { const p = alPlan(), z = t.pos || 'bottom', me = { at: t.at, end: t.at + t.dur }; return P.texts.filter(o => o.auto && !o.call && (o.pos || 'bottom') === z && p.at[o.id] && !p.at[o.id].hand && (o === t || alMeet(me, { at: o.at, end: o.at + o.dur }))).sort((a, b) => p.at[a.id].y - p.at[b.id].y); };
  function alMove(t, d) {
    const L = alPeers(t), i = L.indexOf(t), j = i + d; if (i < 0 || j < 0 || j >= L.length) return;
    mark(); L.splice(i, 1); alSeat(L, t, j); renderAll();
  }
  // give `t` place j among `L` (its peers top to bottom, without it)
  function alSeat(L, t, j) {
    L.splice(j, 0, t); if (L.length < 2) return; const a = j ? alRank(L[j - 1]) : null, b = j < L.length - 1 ? alRank(L[j + 1]) : null;
    if (a != null && b != null && a < b) t.ord = (a + b) / 2; else if (a == null) t.ord = b - 1; else if (b == null) t.ord = a + 1; else L.forEach((o, k) => { o.ord = 10 + k; });
  }
  // DRAG TO A PLACE (2026-12-23, by request: "much like how in CAS components work"). A text or component picked up on
  // the picture follows the pointer (LIFT), and a line says where it will land: under or over the item the pointer is
  // on, else the top, middle or bottom third. A clear move sideways sets it left or centred. Nothing changes until it
  // is let go: one undo step. With Option held it stays at the very height it is let go at (`hand`).
  let LIFT = null;                          // { id, dx, dy }
  const alZone = t => t.pos === 'top' || t.pos === 'centre' ? t.pos : 'bottom';
  const lifted = (t, fn) => { if (!LIFT || LIFT.id !== t.id) return fn(); cx.save(); cx.translate(LIFT.dx, LIFT.dy); try { fn(); } finally { cx.restore(); } };
  function alDropAt(t, p, d) {
    const g = G(), B = alBounds(), gap = alGap(), at = o => hits[o.id], on = (h, m) => p.y >= h.y - m && p.y <= h.y + h.h + m;
    const ws = P.texts.filter(o => o !== t && !o.call && at(o) && T >= o.at && T < o.at + o.dur && !(o.auto && alHandOf(o) != null)).sort((a, b) => at(a).y - at(b).y);
    const over = ws.find(o => on(at(o), gap / 2)), free = t.auto && alHandOf(t) != null;
    const zone = over ? alZone(over) : !free && on(d.box, 0) ? alZone(t) : p.y < g.h * .37 ? 'top' : p.y > g.h * .61 ? 'bottom' : 'centre';
    const dx = p.x - d.p.x, was = t.align === 'centre' ? 'centre' : 'left', align = dx < -g.w * .16 ? 'left' : dx > g.w * .16 ? 'centre' : was;
    let to = over, bd = 1e9; if (!to) ws.forEach(o => { const k = Math.abs(p.y - at(o).y - at(o).h / 2); if (alZone(o) === zone && k < bd) { bd = k; to = o; } });
    const after = !!to && p.y > at(to).y + at(to).h / 2;
    return { zone, align, turn: align !== was, tid: to && to.id, after, y: to ? (after ? at(to).y + at(to).h + gap / 2 : at(to).y - gap / 2) : zone === 'top' ? B.t : zone === 'bottom' ? B.b : g.h / 2 };
  }
  // an item from before the shared layout joins it when it is moved, with the older ones on screen with it (they were
  // placed one against the other, so they go together)
  function alJoinOn(t) {
    const S = new Set([t]), sp = o => ({ at: o.at, end: o.at + o.dur });
    S.forEach(a => P.texts.forEach(o => { if (!o.call && !o.auto && alMeet(sp(a), sp(o))) S.add(o); })); S.forEach(o => { o.auto = 1; });
  }
  function alDrop(t, d, y) {                // y: the middle of its box in canvas px, for Option
    if (d) {
      const L0 = alPeers(t), i0 = L0.indexOf(t), k = L0.filter(o => o !== t), j = d.tid ? k.findIndex(o => o.id === d.tid) + (d.after ? 1 : 0) : i0;
      if (t.auto && alHandOf(t) == null && d.zone === alZone(t) && d.align === (t.align === 'centre' ? 'centre' : 'left') && i0 >= 0 && j === i0) return;   // back where it was
    }
    mark(); alJoinOn(t);
    if (!d) { t.hand = Object.assign({}, t.hand, { [P.size]: Math.round(y / G().h * 1000) / 10 }); return; }
    delete t.hand; t.pos = d.zone; t.align = d.align; if (!d.tid) return;
    const L = alPeers(t).filter(o => o !== t), i = L.findIndex(o => o.id === d.tid); if (i >= 0) alSeat(L, t, i + (d.after ? 1 : 0));
  }
  // what an item's panel says about its place
  function alLine(t) {
    if (!t.auto) return { s: 'Placed the old way: it does not see the other items.', b: ['join', 'Lay it out'] };
    const p = alPlan(), e = p.at[t.id];
    if (p.held[t.id]) return { bad: 1, s: 'Not shown: there is no room for it with what is on screen at the same time. Shorten or remove something, or move it in time.' };
    if (e && e.hand) return { s: 'Placed by hand in ' + (P.size === '1x1' ? '1:1' : '9:16') + '. The rest is laid out around it.', b: ['auto', 'Back to automatic'] };
    const st = e && e.step ? 'Shown ' + (e.step === 1 ? 'a size' : e.step + ' sizes') + ' smaller so everything fits. ' : '', rs = (p.rest[t.id] || []).length ? 'Rests while the end card shows. ' : '';
    return { s: st + rs || 'Placed automatically. Drag it on the picture to move it, or hold ⌥ to put it at an exact height.' };
  }
  function alNoteLine() { const el = $('#alNote'), t = find(sel); if (!el || !t) return; const l = alLine(t); el.textContent = l.s; if (l.bad) el.dataset.bad = '1'; else delete el.dataset.bad; }
  function alHtml(t) {
    const l = alLine(t), pe = t.auto && !t.call ? alPeers(t) : [], i = pe.indexOf(t);
    return (pe.length > 1 && i >= 0 ? '<div class="vs-row"><span>Order</span><div class="vs-al-o"><button class="vs-sq" data-almv="-1" title="Move up" aria-label="Move up"' + (i ? '' : ' disabled') + '>' + sico('up') + '</button><button class="vs-sq" data-almv="1" title="Move down" aria-label="Move down"' + (i < pe.length - 1 ? '' : ' disabled') + '>' + sico('down') + '</button></div></div>' : '') +
      '<div class="vs-wn" id="alNote"' + (l.bad ? ' data-bad="1"' : '') + '>' + l.s + '</div>' + (l.b ? '<div class="vs-acts"><button class="p-ghost p-sm" data-al="' + l.b[0] + '">' + l.b[1] + '</button></div>' : '');
  }
  // the note over the picture (chrome, never painted on the canvas): only while something at the playhead is wrong
  function alNote() {
    const el = $('#alFit'); if (!el) return; const p = !playing && !exporting && !pvBusy && total() ? alPlan() : null;
    const on = p ? p.notes.filter(n => T >= n.at - AL.eps && T < n.end) : [], held = on.filter(n => n.k === 'held'), cl = on.filter(n => n.k === 'clash'), wm = p && P.lay && drawBrand.box && alFixed().some(o => (o.kind === 'logo' || o.kind === 'call') && T >= o.at && T < o.end && alHit(o, drawBrand.box, 0)), mu = on.filter(n => n.k === 'much');
    const old = cl.some(n => n.ids.some(id => { const t = P.texts.concat(P.logos).find(x => x.id === id); return t && !t.auto; })) && alOld();
    const s = held.length ? (held.length === 1 ? '“' + alName(held[0].ids[0]) + '” is not shown: no room' : held.length + ' items are not shown: no room') : cl.length ? (cl.some(n => n.qr) ? 'Something is over the QR code' : 'Two items overlap') : wm ? 'Something is over the wordmark' : mu.length ? 'Copy covers over 40% of the picture' : '';
    const k = s + (old ? '|t' : '') + (held.length ? held[0].ids[0] : ''); if (alNote.k === k) return; alNote.k = k;
    el.hidden = !s; el.innerHTML = s ? '<span>' + esc(s) + '</span>' + (old ? '<button data-altidy="1">Tidy layout</button>' : held.length ? '<button data-alsel="' + held[0].ids[0] + '">' + (held.length === 1 ? 'Select it' : 'Select one') + '</button>' : '') : '';
  }
  // before an export or a send: what will not be on the video, per size. '' when all of it will
  function alMissing(sizes) {
    const keep = P.size, out = [];
    sizes.forEach(z => { P.size = z; try { const p = alPlan(), h = Object.keys(p.held), c = P.lay ? p.notes.filter(n => n.k === 'clash') : []; if (h.length) out.push((h.length === 1 ? '“' + alName(h[0]) + '” does' : h.length + ' items do') + ' not fit in the ' + (z === '1x1' ? 'Square 1:1' : 'Reel 9:16') + ' and will not show.'); if (c.length) out.push('Items overlap in the ' + (z === '1x1' ? 'Square 1:1' : 'Reel 9:16') + ' at ' + fmt(c[0].at) + '.'); } finally { P.size = keep; } });
    return out.join(' ');
  }

  function draw() {
    dirty = false; lookSync(); drawBrand.box = null;
    const g = G();
    for (const k in hits) delete hits[k];
    const a = clipAt(T) || (T > 0 && T >= videoEnd() - 1e-6 && P.clips.length ? { c: P.clips[P.clips.length - 1] } : null);
    // the picture: the clip under the playhead, and for the length of its transition the clip
    // before it underneath (held on its last frame; sync() parks that video there)
    // parallax: the clip(s) on screen with a parallax text (both sides of a transition)
    const X0 = trAt(T), pzs = (X0 ? [X0.from, X0.to] : a ? [a.c] : []).map(parFor).filter(Boolean), pzOf = c => pzs.find(z => z.c === c);
    const pic = a ? picOf(a.c) : null;
    if (a && !pic && media[a.c.mid] && media[a.c.mid].kind === 'video' && draw._had) return;   // nothing decoded yet: leave the last frame up; 'seeked' repaints
    cx.fillStyle = ART.ground; cx.fillRect(0, 0, g.w, g.h);
    if (pic) {
      // a transition straddles its cut (trAt): `was` is the clip going out, `to` the one coming in,
      // and the clip under the playhead is one of the two
      const X = trAt(T), was = X ? (X.from === a.c ? pic : picOf(X.from)) : null, to = X ? (X.to === a.c ? pic : picOf(X.to)) : null;
      const put = q => { const z = pzOf(q.c); if (z) { cx.save(); parCam(z, PAR.bg); drawCover(q.src, q.w, q.h, q.c); cx.restore(); } else drawCover(q.src, q.w, q.h, q.c); };
      if (!X || !to) put(pic);                                                  // no transition here, or the incoming clip has no frame yet
      else {
        if (was) trSide(X.tr, X.p, 'a', X.dir, g.w, g.h, () => put(was));
        trSide(X.tr, X.p, 'b', X.dir, g.w, g.h, () => put(to));
        trVeil(X.tr, X.p, g.w, g.h);
      }
    }
    // a focus pull on a text softens the picture behind it: the picture drawn over itself through a blur
    // (the sharp copy underneath fills the blur's soft rim at the edges)
    if (pic) { const pb = picBlur(); if (pb > .05 && 'filter' in cx) { cx.save(); cx.filter = blurPx(pb); cx.drawImage(cv, 0, 0); cx.restore(); } }
    draw._had = !!a;
    // a motion graphic's navy wash sits on the picture only: under every text and graphic (2026-11-26, by request)
    P.logos.forEach(l => { if (T >= l.at && T < l.at + l.dur) drawWash(l); });
    // a parallax text goes first and the photo's cut-out foreground over it (not while a transition runs)
    // (through a transition each foreground fades with its own clip)
    const pzT = pzs.filter(z => z.on).map(z => z.t);
    const pzD = new Set(); pzs.forEach(z => { if (z.on && !pzD.has(z.t)) { pzD.add(z.t); drawText.pz = z; lifted(z.t, () => drawText(z.t)); } });   // a text over both clips is drawn once
    drawText.pz = null;
    pzs.forEach(z => {
      if (!z.fg) return;
      const fgd = () => { parCam(z, PAR.fg); drawCover(z.fg, z.fg.naturalWidth, z.fg.naturalHeight, z.c); };
      // through a transition that only mixes the two, the foreground fades with its clip; in one that moves the
      // picture it moves with it
      if (X0 && trMoves(X0.tr)) { trSide(X0.tr, X0.p, X0.to === z.c ? 'b' : 'a', X0.dir, g.w, g.h, () => { cx.save(); fgd(); cx.restore(); }, 1); return; }
      const e = X0 ? X0.p * X0.p * (3 - 2 * X0.p) : 1, fa = !X0 ? 1 : X0.to === z.c ? e : 1 - e;
      if (fa > 0) { cx.save(); cx.globalAlpha = fa; fgd(); cx.restore(); }
    });
    alWash(pzT);
    P.texts.forEach(t => { if (T >= t.at && T < t.at + t.dur && t.call !== 'cta' && !t.comp && pzT.indexOf(t) < 0) lifted(t, () => (t.call ? drawCallout : drawText)(t)); });
    drawComps();
    P.logos.forEach(l => { if (T >= l.at && T < l.at + l.dur) drawLogo(l); });
    // the end card goes over everything and carries the wordmark itself, so the corner lockup rests
    const ctas = P.texts.filter(t => t.call === 'cta' && T >= t.at && T < t.at + t.dur);
    ctas.forEach(ctaWash);
    if (!ctas.some(t => t.capHide === 'hide')) P.audio.forEach(drawCaption);
    if (ctas.length) ctas.forEach(drawCta); else { drawBrand(); drawQr(); }
    pvMirror(); alNote();
  }
  function fitCanvas() {
    const g = G(), box = $('#cvw');
    if (cv.width !== g.w || cv.height !== g.h) { cv.width = g.w; cv.height = g.h; }
    const pt = matchMedia('(orientation:portrait) and (min-width:1025px)').matches;   // a vertical monitor: the picture meets its column's edges
    const s = Math.min((box.clientWidth - (pt ? 4 : 36)) / g.w, (box.clientHeight - (pt ? 8 : 24)) / g.h);
    cv.style.width = Math.max(40, Math.floor(g.w * s)) + 'px'; cv.style.height = Math.max(40, Math.floor(g.h * s)) + 'px';
    if (showSafe) guideShow();
    dirty = true;
  }

  // the picture follows its box, whatever moved it (the 1:1 column is wider; a page or a panel can change it too)
  if (window.ResizeObserver) new ResizeObserver(() => { if ($('#cvw').clientWidth) fitCanvas(); }).observe($('#cvw'));

  // ── timeline ─────────────────────────────────────────────────────────────────────────
  function lanes(items) {                     // overlapping items step down a lane
    const ends = [], map = {};
    items.slice().sort((a, b) => a.at - b.at).forEach(i => {
      let n = ends.findIndex(e => e <= i.at + 1e-6); if (n < 0) n = ends.length;
      ends[n] = i.at + i.dur; map[i.id] = n;
    });
    return { map, n: Math.max(1, ends.length) };
  }
  // LEVEL LINE AND FADE HANDLES (2026-12-08, pro edit tools): on every sound and music piece a line at its
  // volume (0–150 %, drag it up or down) and a knob at each end of it (drag inward for the fade in / out,
  // up to 5 s, never past the other fade). The shaded ramps are the fades. The same values as Selected.
  const lvPct = v => clamp(100 - (v || 0) / 1.5 * 100, 3, 97);
  function audKnobs(a) {
    const fi = Math.min(a.fi || 0, a.dur), fo = Math.min(a.fo || 0, a.dur);
    return '<i class="vs-fade l" style="--lv:' + lvPct(a.vol) + '%;width:' + fi * pps + 'px"></i><i class="vs-fade r" style="--lv:' + lvPct(a.vol) + '%;width:' + fo * pps + 'px"></i>' +
      '<i class="vs-lvl" data-lv="1" style="top:' + lvPct(a.vol) + '%" title="Volume: drag up or down"></i>' +
      '<i class="vs-fk l" data-fk="i" style="top:' + lvPct(a.vol) + '%;left:' + fi * pps + 'px" title="Fade in: drag"></i><i class="vs-fk r" data-fk="o" style="top:' + lvPct(a.vol) + '%;right:' + fo * pps + 'px" title="Fade out: drag"></i>';
  }
  function audPaint(a) {
    const el = tlin.querySelector('.vs-it[data-id="' + a.id + '"]'); if (!el) return;
    const lv = lvPct(a.vol) + '%', fi = Math.min(a.fi || 0, a.dur) * pps + 'px', fo = Math.min(a.fo || 0, a.dur) * pps + 'px';
    el.querySelectorAll('.vs-fade,.vs-lvl,.vs-fk').forEach(k => { if (k.classList.contains('vs-fade')) { k.style.setProperty('--lv', lv); k.style.width = k.classList.contains('l') ? fi : fo; } else { k.style.top = lv; if (k.dataset.fk === 'i') k.style.left = fi; if (k.dataset.fk === 'o') k.style.right = fo; } });
  }
  // ── TRANSITIONS ON THE TIMELINE (2026-12-15, by request: "make the transition on the timeline clip visible and
  // intuitive to use"). Every cut carries a control at its foot: a round + where there is none, and where there is
  // one a bar as long as the transition itself, straddling the cut, with its name when it fits. A click opens the
  // gallery (#trPop); dragging an end of the bar makes it longer or shorter. The clips' own trim handles stay free
  // above it.
  const TRGL = '<i class="vs-i vs-is"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" aria-hidden="true"><path d="M4 6.5 12 12l-8 5.5zM20 6.5 12 12l8 5.5z"/></svg></i>';
  const TRPLUS = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M12 6v12M6 12h12"/></svg>';
  const trSet = c => !!(c.tr && c.tr !== 'cut');
  const trName = c => (TRANS.find(t => t[0] === (c.tr || 'cut')) || TRANS[0])[1];
  let trId = '';                           // the clip whose transition the gallery is open on
  function trBox(c, i, st) {               // where its control sits, or null when there is no room for an empty one
    const x = LBL + st[i] * pps - .5, o = trOf(i);
    if (!o) return Math.min(clipLen(c), clipLen(P.clips[i - 1])) * pps < 30 ? null : { x, w: 20 };
    return { x, w: Math.max(20, 2 * o.h * pps), sec: 2 * o.h };
  }
  const trTip = (c, b) => b.sec ? trName(c) + ', ' + b.sec.toFixed(1) + ' s. Click to change it, drag an end to change its length.' : 'Add a transition here';
  function trNode(c, i, st) {
    const b = trBox(c, i, st); if (!b) return '';
    return '<button class="vs-tr" data-tr="' + c.id + '"' + (b.sec ? ' data-set="1"' : '') + (trId === c.id ? ' data-open="1"' : '') + ' aria-haspopup="dialog" aria-label="' + esc(b.sec ? 'Transition: ' + trName(c) + ', ' + b.sec.toFixed(1) + ' seconds' : 'Add a transition between clips ' + i + ' and ' + (i + 1)) + '" title="' + esc(trTip(c, b)) +
      '" style="left:' + b.x + 'px;width:' + b.w + 'px">' + (b.sec ? '<i class="vs-tr-g l" data-trg="l"></i>' + TRGL + (b.w > 44 + trName(c).length * 6 ? '<span>' + esc(trName(c)) + '</span>' : '') + '<i class="vs-tr-g r" data-trg="r"></i>' : TRPLUS) + '</button>';
  }
  function trGeom(st) {
    tlin.querySelectorAll('.vs-tr').forEach(el => {
      const i = P.clips.findIndex(c => c.id === el.dataset.tr), b = i > 0 && trBox(P.clips[i], i, st); el.hidden = !b;
      if (b) { el.style.left = b.x + 'px'; el.style.width = b.w + 'px'; }
    });
  }
  // the ramp drawn on its clip: the line is the speed, high is fast
  const rampSvg = c => c.ramp ? '<svg class="vs-rc" viewBox="0 0 100 20" preserveAspectRatio="none" aria-hidden="true"><path d="' + rampPath(c, 100, 20) + '" vector-effect="non-scaling-stroke"/></svg>' : '';
  function renderTimeline() {
    const end = total(), W = LBL + Math.max(tl.clientWidth - LBL, (end + 4) * pps + 80);
    const step = [.5, 1, 2, 5, 10, 15, 30, 60].find(s => s * pps >= 64) || 60;
    let h = '<div class="vs-ruler" style="margin-left:' + LBL + 'px;--mi:' + (step * pps / (step === 5 || step === 10 || step === 15 ? 5 : 4)) + 'px">';   // minor ticks are the ruler's own background
    for (let t = 0; t * pps < W - LBL; t += step) h += '<span class="vs-tick" style="left:' + (t * pps) + 'px">' + (step < 1 ? t.toFixed(1) : Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0')) + '</span>';
    h += '</div>';
    const grp = group(), on = (k, id) => (sel && sel.kind === k && (sel.id === id || (grp && multi.has(id)))) || pick.has(k + ':' + id) ? ' data-on="1"' : '';
    const hd = '<span class="vs-hd l" data-h="l"></span><span class="vs-hd r" data-h="r"></span>';
    TRACKS.forEach(tr => {
      let body = '', rowH = 38;
      if (tr.id === 'clip') {
        rowH = 54; const st = clipStarts();
        P.clips.forEach((c, i) => {
          const m = media[c.mid] || {};
          body += '<div class="vs-it" data-kind="clip" data-id="' + c.id + '" tabindex="0" role="button" aria-label="' + esc((nmOf(m) || 'Clip') + ', ' + (m.kind === 'video' ? 'video' : 'photo') + ' clip') + '"' + on('clip', c.id) + ' style="left:' + (LBL + st[i] * pps) + 'px;width:' + Math.max(6, clipLen(c) * pps - 1) + 'px;top:4px;' +
            (m.poster || m.kind === 'image' ? "background-image:url('" + (m.poster || m.url) + "')" : '') + '">' + (m.kind === 'video' ? '<canvas data-strip="' + c.id + '"></canvas>' : '') + rampSvg(c) + hd + '<span class="n">' + esc(nmOf(m) || 'Clip') + spdTag(c) + (c.mute ? ' · muted' : '') + (c.job && c.job.status === 'working' ? ' · generating…' : c.job && c.job.status === 'queued' ? ' · queued' : '') + '</span>' + lenTag(c.id, clipLen(c)) + '</div>';
        });
        P.clips.forEach((c, i) => { if (i) body += trNode(c, i, st); });
      } else {
        const kind = tr.id === 'text' ? 'text' : tr.id === 'logo' ? 'logo' : 'audio';
        const items = kind === 'audio' ? P.audio.filter(a => a.track === tr.id) : listOf(kind);
        const ln = lanes(items), ih = kind === 'audio' ? 36 : 30;
        if (!items.length && kind === 'audio') body += '<span class="vs-trk-e" style="left:' + (LBL + 10) + 'px">' + (tr.id === 'music' ? 'Drop music here' : 'Drop a sound here') + '</span>';
        rowH = ln.n * (ih + 4) + 4;
        items.forEach(it => {
          const m = media[it.mid] || {};
          const name = kind === 'text' ? (it.comp ? (COMP_TL[it.comp] || 'Component') + ' · ' + compWords(it) : it.call ? ({ ruler: 'Measure', count: 'Count', box: 'Box', cta: 'End card' }[it.call] + ' · ' + (it.value || it.label || it.head || '')) : plain(it.text || it.eyebrow || it.sub || 'Text').split('\n')[0]) : (m.name || kind);
          body += '<div class="vs-it" data-kind="' + kind + '" data-id="' + it.id + '" tabindex="0" role="button"' + (kind !== 'audio' && it.auto && alPlan().held[it.id] ? ' data-held="1" title="Not shown: no room with what is on screen at the same time"' : '') + ' aria-label="' + esc(name + ', ' + (kind === 'audio' ? 'sound' : kind === 'text' ? 'text' : 'graphic') + (kind !== 'audio' && it.auto && alPlan().held[it.id] ? ', not shown: no room' : '')) + '"' + on(kind, it.id) + (it.track === 'sfx' ? ' data-sfx="1"' : '') +
            ' style="left:' + (LBL + it.at * pps) + 'px;width:' + Math.max(6, it.dur * pps - 1) + 'px;top:' + (4 + ln.map[it.id] * (ih + 4)) + 'px">' +
            (kind === 'audio' ? '<canvas data-wave="' + it.id + '"></canvas>' + audKnobs(it) : '') + hd + '<span class="n">' + esc(name) + (kind === 'audio' || kind === 'logo' ? spdTag(it) : '') + '</span>' + lenTag(it.id, it.dur) + '</div>';
        });
      }
      h += '<div class="vs-trk" data-trk="' + tr.id + '" style="height:' + rowH + 'px"><div class="vs-trk-l">' + ico(tr.icon) + tr.name + '</div>' + body + '</div>';
    });
    CASN.forEach((n, i) => { if (!n.done) h += '<i class="vs-nt" style="left:' + (LBL + clamp(+n.t || 0, 0, total()) * pps) + 'px" title="' + esc((n.by || 'Comment') + ' at ' + fmt(+n.t || 0) + ': ' + n.text) + '"><b>' + (i + 1) + '</b></i>'; });
    markersAll().forEach(x => { h += '<i class="vs-mk" data-k="' + x.k + '" style="left:' + (LBL + x.t * pps) + 'px" title="' + MKT[x.k] + ' at ' + fmt(x.t) + '. Layers and the playhead snap here."></i>'; });
    if (MK.beat !== 'off') P.audio.forEach(a => { if (a.track === 'music') findBeats(media[a.mid]); });
    if (!drag) { P.clips.forEach(c => buildStrip(media[c.mid])); nextCut(); }
    h += '<div class="vs-ph" id="ph" title="Drag to scrub"><b id="phT"></b></div>';
    tlin.style.width = W + 'px'; tlin.innerHTML = h;
    tlin.querySelectorAll('canvas[data-wave]').forEach(c => {
      const a = P.audio.find(x => x.id === c.dataset.wave), m = a && media[a.mid]; if (!m || !m.peaks) return;
      const w = c.width = Math.max(2, Math.min(4000, Math.round(a.dur * pps))), hh = c.height = 36, x = c.getContext('2d');
      x.fillStyle = getComputedStyle(c).color;
      for (let i = 0; i < w; i++) { const p = m.peaks[Math.floor((a.in + i / w * a.dur * (a.rate || 1)) * 40)] || 0, bh = Math.max(1, p * hh * .9); x.fillRect(i, (hh - bh) / 2, 1, bh); }
    });
    paintStrips();
    paintPlayhead();
  }
  function paintPlayhead() {
    const ph = $('#ph'); if (ph) { ph.style.left = (LBL + T * pps) + 'px'; ph.firstChild.textContent = fmt(T); }
    $('#time').innerHTML = fmt(T) + ' <s>/ ' + fmt(total()) + '</s>';
    if (playing && ph) {                      // keep the playhead in view
      const x = LBL + T * pps;
      if (x > tl.scrollLeft + tl.clientWidth - 40 || x < tl.scrollLeft + LBL) tl.scrollLeft = Math.max(0, x - LBL - 40);
    }
  }
  function paintTransport() {
    $('#playBtn').innerHTML = ico(playing ? 'pause' : 'play_arrow');
    $('#playBtn').setAttribute('aria-label', playing ? 'Pause' : 'Play');
  }
  const xToT = e => (e.clientX - tlin.getBoundingClientRect().left - LBL) / pps;
  // The playhead wins (2026-11-26, by request): an end within 14px of it lands on it, before any
  // other edge or marker (8px) is looked at. Alt frees the drag from every snap.
  let snapFree = false;
  function snapT(t, skipId) {
    if (snapFree) return t;
    if (Math.abs(T - t) * pps <= 14) return T;
    const c = edges(skipId), tol = 8 / pps;
    let best = t, bd = tol; c.forEach(v => { const d = Math.abs(v - t); if (d < bd) { bd = d; best = v; } });
    return best;
  }
  let drag = null;
  // KEYBOARD (2026-11-25, from the audit: nothing on the timeline could be reached by Tab). Every
  // piece is a tab stop; Enter or Space selects it, then S, Delete and Cmd-D act on it as ever.
  tl.addEventListener('keydown', e => {
    const el = e.target.closest && e.target.closest('.vs-it'); if (!el || e.target !== el || (e.key !== 'Enter' && e.key !== ' ')) return;
    e.preventDefault(); e.stopPropagation();
    multi.clear(); pick.clear(); sel = { kind: el.dataset.kind, id: el.dataset.id }; rtab = 'sel'; renderAll();
    const again = tl.querySelector('.vs-it[data-id="' + el.dataset.id + '"]'); if (again) again.focus({ preventScroll: true });
  });
  tl.addEventListener('pointerdown', e => {
    if (e.button) return;
    const itEl = e.target.closest('.vs-it');
    if (e.target.closest('.vs-trk-l')) return;
    const trEl = e.target.closest('.vs-tr');
    if (trEl) {                                // a transition: its ends drag, the rest is a click (below)
      const g = e.target.closest('[data-trg]'); if (!g) return;
      const i = P.clips.findIndex(c => c.id === trEl.dataset.tr), o = trOf(i); if (!o) return;
      if (playing) pause();
      drag = { mode: 'trd', id: trEl.dataset.tr, side: g.dataset.trg, x0: e.clientX, h0: o.h, moved: false, snap: JSON.stringify(P) };
      tl.setPointerCapture(e.pointerId); e.preventDefault(); return;
    }
    if (e.target.closest('.vs-ph')) { drag = { mode: 'seek' }; if (playing) pause(); }
    else if (itEl) {
      const kind = itEl.dataset.kind, id = itEl.dataset.id, h = e.target.closest('.vs-hd');
      const ak = kind === 'audio' && !(e.shiftKey || e.metaKey) && e.target.closest('[data-fk],[data-lv]');
      if (ak) {                                  // a fade knob or the level line
        if (playing) pause(); multi.clear(); pick.clear(); sel = { kind, id };
        const it0 = find(sel);
        drag = { mode: ak.dataset.fk ? 'fade' : 'level', fk: ak.dataset.fk, au: 1, kind, id, x0: e.clientX, y0: e.clientY, h0: itEl.getBoundingClientRect().height, o: Object.assign({}, it0), moved: false, snap: JSON.stringify(P), t: xToT(e) };
        renderAll(); tl.setPointerCapture(e.pointerId); e.preventDefault(); return;
      }
      const z = TRIM && !(e.shiftKey || e.metaKey) ? (kind === 'clip' ? trimZone(itEl, e, h) : freeZone(itEl, e, h)) : null;
      if (z && kind !== 'clip') {               // TRIM MODE on a text, mograph or sound: roll, slide or slip
        if (playing) pause();
        multi.clear(); pick.clear(); sel = { kind, id };
        const it = find(sel), cp = x => x && Object.assign({}, x);
        const dg = { mode: z.tm, tm: z.tm, free: 1, kind, id, x0: e.clientX, o: cp(it), moved: false, snap: JSON.stringify(P), t: xToT(e) };
        if (z.tm === 'roll') { dg.ia = z.a.id; dg.ib = z.b.id; dg.oa = cp(z.a); dg.ob = cp(z.b); dg.t0 = z.b.at; }
        if (z.tm === 'slide') { dg.op = cp(z.pT); dg.on = cp(z.nT); dg.pvEnd = z.pv ? z.pv.at + z.pv.dur : 0; dg.nxAt = z.nx ? z.nx.at : null; }
        const skip = z.tm === 'roll' ? [z.b.at] : [it.at, it.at + it.dur];
        dg.edges = edges().filter(v => !skip.some(k => Math.abs(k - v) < 1e-4));
        drag = dg; tmPaint(e, TM_WORD[z.tm]); renderAll(); tl.setPointerCapture(e.pointerId); e.preventDefault(); return;
      }
      if (z) {                                   // TRIM MODE: roll, slip or slide this clip
        if (playing) pause();
        multi.clear(); pick.clear(); sel = { kind, id };
        if (z.tm === 'none') { toast('Slide needs a clip on each side.'); renderAll(); e.preventDefault(); return; }
        const st = clipStarts(), i = P.clips.findIndex(c => c.id === id), dg = { mode: z.tm, tm: z.tm, kind, id, x0: e.clientX, o: Object.assign({}, P.clips[i]), moved: false, snap: JSON.stringify(P), t: xToT(e) };
        if (z.tm !== 'slip') {
          const A = P.clips[z.a], B = P.clips[z.b]; dg.ia = A.id; dg.ib = B.id; dg.oa = Object.assign({}, A); dg.ob = Object.assign({}, B);
          dg.t0 = z.tm === 'roll' ? st[z.b] : st[i]; dg.t1 = st[i] + clipLen(P.clips[i]);
          const skip = z.tm === 'roll' ? [st[z.b]] : [st[i], dg.t1];
          dg.edges = edges().filter(v => !skip.some(k => Math.abs(k - v) < 1e-4));
        }
        drag = dg; tmPaint(e, TM_WORD[z.tm]); renderAll(); tl.setPointerCapture(e.pointerId); e.preventDefault(); return;
      }
      const mod = e.shiftKey || e.metaKey, pk = kind + ':' + id, hi0 = hiKeys(), inHi = !mod && hi0.size > 1 && hi0.has(pk);
      if (inHi) setHi(hi0, pk);                                 // pressing one of a highlighted set keeps the set
      if (mod && pick.has(pk)) { pick.delete(pk); renderAll(); e.preventDefault(); return; }   // Shift-click again takes it back out
      if (mod && sel && find(sel) && (sel.kind !== kind || !GK[kind]) && sel.id !== id) { (group() || [find(sel)]).forEach(t => pick.add(sel.kind + ':' + t.id)); if (sel.kind !== kind) multi.clear(); }
      if (!mod && !pick.has(pk) && !(sel && sel.kind === kind && (sel.id === id || multi.has(id)))) pick.clear();
      const add = !!GK[kind] && mod;
      if (add) {
        if (sel && sel.kind === kind) multi.add(sel.id); else multi.clear();
        if (multi.has(id) && multi.size > 1 && !h) {          // a second Shift-click takes it back out
          multi.delete(id); sel = { kind, id: [...multi].pop() }; renderAll(); e.preventDefault(); return;
        }
        multi.add(id);
      } else if (!(sel && sel.kind === kind && multi.has(id))) multi.clear();
      sel = { kind, id }; const it = find(sel), g0 = group();
      let g = kind === 'clip' ? g0 : [...hiKeys()].filter(k => k.indexOf('clip:')).map(k => { const i = k.indexOf(':'); return Object.assign({}, find({ kind: k.slice(0, i), id: k.slice(i + 1) }), { kind: k.slice(0, i) }); }).filter(t => t.id);
      if (g && kind !== 'clip' && (g.length < 2 || (h && g.some(t => t.kind !== 'text')))) g = null;   // an end scales a group of texts only (a Video group's ends scale as ever)
      drag = { mode: h ? 'trim' + h.dataset.h : 'move', hi: inHi, kind, id, st: !!(h && e.altKey && (kind === 'audio' || ((kind === 'clip' || kind === 'logo') && (media[it.mid] || {}).kind === 'video'))), x0: e.clientX, o: Object.assign({}, it), moved: false, snap: JSON.stringify(P), t: xToT(e), add,
        g: g && g.map(t => ({ kind: t.kind || kind, id: t.id, at: t.at, dur: t.dur, in: t.in, out: t.out })) };
      if (RIPPLE && h && !drag.add) {          // RIPPLE: what follows the end being changed
        if (kind === 'clip') {
          const ids = drag.g ? drag.g.map(x => x.id) : [id], last = P.clips.filter(c => ids.indexOf(c.id) >= 0).pop();
          if (last) { const e0 = clipEndOf(last.id); drag.rip = { id: last.id, e0, plan: ripPlan(e0, null) }; }
        } else if (!drag.g && h.dataset.h === 'r') {
          const e0 = it.at + it.dur; drag.rip = { e0, plan: ripPlan(e0, laneOf(kind, it), new Set([id])) };
        }
        if (drag.rip) ripSkip = new Set(drag.rip.plan.map(x => x[0].id));
      }
      renderAll();
    } else if (!e.target.closest('.vs-ruler')) {                 // empty space: a box on drag, the playhead on a click
      if (playing) pause();
      const r = tlin.getBoundingClientRect();
      drag = { mode: 'box', x0: e.clientX - r.left, y0: e.clientY - r.top, base: e.shiftKey || e.metaKey ? hiKeys() : new Set(), trk: !!e.target.closest('.vs-trk'), t: xToT(e), moved: false };
    } else {
      drag = { mode: 'seek' };
      if (playing) pause();
      seek(magnet(xToT(e))); landOn();
    }
    tl.setPointerCapture(e.pointerId); e.preventDefault();
  });
  tl.addEventListener('pointermove', e => {
    if (!drag) {                          // Trim mode: the cursor and the tag say what a press here would do
      if (!TRIM) return;
      const itEl = e.target.closest && e.target.closest('.vs-it'), hd = itEl && e.target.closest('.vs-hd');
      const z = itEl && !e.target.closest('[data-fk],[data-lv]') ? (itEl.dataset.kind === 'clip' ? trimZone(itEl, e, hd) : freeZone(itEl, e, hd)) : null;
      // an end with nothing beside it still says what it does, so every piece answers the pointer
      const tz = z ? z.tm : hd ? 'trim' : '';
      if (tz) tl.dataset.tz = tz; else delete tl.dataset.tz;
      tmPaint(e, tz && TM_WORD[tz]); return;
    }
    if (drag.mode === 'trd') {
      const dx = e.clientX - drag.x0; if (!drag.moved) { if (Math.abs(dx) < 3) return; drag.moved = true; undo.push(drag.snap); redo.length = 0; }
      const i = P.clips.findIndex(c => c.id === drag.id), c = P.clips[i]; if (!c) return;
      c.trD = Math.round(clamp(2 * (drag.h0 + (drag.side === 'r' ? dx : -dx) / pps), .2, 2) * 20) / 20;
      const o = trOf(i); if (!o) return; if (c.trD > 2 * o.h) c.trD = Math.max(.2, Math.round(2 * o.h * 100) / 100);
      tmPaint(e, trName(c) + ' ' + c.trD.toFixed(2) + ' s'); dirty = true; tlGeomSoon(); return;
    }
    if (drag.mode === 'box') {
      const r = tlin.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
      if (!drag.moved) { if (Math.hypot(x - drag.x0, y - drag.y0) < 4) return; drag.moved = true; drag.el = document.createElement('div'); drag.el.className = 'vs-box'; tlin.appendChild(drag.el); }
      const bl = Math.min(x, drag.x0), bt = Math.min(y, drag.y0), bw = Math.abs(x - drag.x0), bh = Math.abs(y - drag.y0);
      Object.assign(drag.el.style, { left: bl + 'px', top: bt + 'px', width: bw + 'px', height: bh + 'px' });
      const keys = new Set(drag.base); let prim = null;
      tlin.querySelectorAll('.vs-it').forEach(el => {
        const b = el.getBoundingClientRect(), ix = b.left - r.left, iy = b.top - r.top, k = el.dataset.kind + ':' + el.dataset.id;
        if (ix < bl + bw && ix + b.width > bl && iy < bt + bh && iy + b.height > bt) { keys.add(k); if (!prim) prim = k; }
        if (keys.has(k)) el.dataset.on = '1'; else delete el.dataset.on;
      });
      drag.keys = keys; drag.prim = prim || [...keys][0] || null;
      const tr = tl.getBoundingClientRect();     // a box past an edge scrolls the timeline
      if (e.clientX > tr.right - 30) tl.scrollLeft += 14; else if (e.clientX < tr.left + LBL + 20) tl.scrollLeft -= 14;
      if (e.clientY > tr.bottom - 16) tl.scrollTop += 10; else if (e.clientY < tr.top + 16) tl.scrollTop -= 10;
      return;
    }
    if (drag.mode === 'seek') {
      seek(magnet(xToT(e))); landOn();
      const r = tl.getBoundingClientRect();     // scrubbing past an edge scrolls the timeline
      if (e.clientX > r.right - 30) tl.scrollLeft += 14; else if (e.clientX < r.left + LBL + 20) tl.scrollLeft -= 14;
      return;
    }
    snapFree = e.altKey && !drag.st;
    if (drag.au) {                            // the level line or a fade knob of a sound
      const dx = e.clientX - drag.x0, dy = e.clientY - drag.y0;
      if (!drag.moved) { if (Math.hypot(dx, dy) < 3) return; drag.moved = true; undo.push(drag.snap); redo.length = 0; }
      const it = find(drag), o = drag.o; if (!it) return;
      if (drag.mode === 'level') { it.vol = Math.round(clamp(o.vol - dy / drag.h0 * 1.5, 0, 1.5) * 100) / 100; drag.tag = 'Volume ' + Math.round(it.vol * 100) + '%'; }
      else if (drag.fk === 'i') { it.fi = Math.round(clamp((o.fi || 0) + dx / pps, 0, Math.min(5, it.dur - (it.fo || 0))) * 20) / 20; drag.tag = 'Fade in ' + it.fi.toFixed(2) + ' s'; }
      else { it.fo = Math.round(clamp((o.fo || 0) - dx / pps, 0, Math.min(5, it.dur - (it.fi || 0))) * 20) / 20; drag.tag = 'Fade out ' + it.fo.toFixed(2) + ' s'; }
      audPaint(it); tmPaint(e, drag.tag); dirty = true; return;
    }
    const dx = e.clientX - drag.x0;
    if (!drag.moved) { if (Math.abs(dx) < 3) return; drag.moved = true; undo.push(drag.snap); redo.length = 0; }
    if (drag.tm) { (drag.free ? freeMove : trimMove)(drag, dx / pps); tmPaint(e, drag.tag); dirty = true; tlGeomSoon(); return; }
    const it = find(drag), o = drag.o, d = dx / pps, m = media[it.mid];
    if (drag.st && !(drag.kind === 'clip' && drag.g)) {   // Option-drag an end: TIME STRETCH. The same stretch of the file, faster or slower
      const lim = drag.kind === 'audio' ? ARATE : VRATE, r0 = o.rate || 1, len0 = drag.kind === 'clip' ? clipLen(o) : o.dur, span = len0 * r0;
      // the end being dragged snaps to the playhead and the other edges, like every other resize
      let want = len0 + (drag.mode === 'trimr' ? d : -d);
      if (drag.kind === 'clip') { const s0 = clipStarts()[P.clips.indexOf(it)] || 0; want = snapT(s0 + want, it.id) - s0; }
      else if (drag.mode === 'trimr') want = snapT(o.at + want, it.id) - o.at;
      else want = o.at + o.dur - snapT(o.at + o.dur - want, it.id);
      const len = clamp(want, span / lim[1], span / lim[0]);
      it.rate = +(span / len).toFixed(4); if (Math.abs(it.rate - 1) < .015) it.rate = 1;
      if (drag.kind !== 'clip') { it.dur = span / it.rate; if (drag.mode === 'triml') it.at = Math.max(0, o.at + o.dur - it.dur); }
    } else if (drag.kind === 'clip' && drag.g) {     // several clips: every length by one factor, or the block moves
      const g = drag.g, L = g.reduce((a, x) => a + (x.out - x.in), 0), least = .2 / Math.min(...g.map(x => x.out - x.in));
      if (drag.mode === 'move') {
        const ids = new Set(g.map(x => x.id)), blk = P.clips.filter(c => ids.has(c.id)), rest = P.clips.filter(c => !ids.has(c.id));
        const t = xToT(e); let acc = 0, idx = rest.length;
        for (let i = 0; i < rest.length; i++) { const l = clipLen(rest[i]); if (t < acc + l / 2) { idx = i; break; } acc += l; }
        rest.splice(idx, 0, ...blk); P.clips = rest;
      } else {
        const f = Math.max(least, (L + (drag.mode === 'trimr' ? d : -d)) / L);
        g.forEach(x => { const c = P.clips.find(q => q.id === x.id), cm = c && media[c.mid]; if (!c) return;
          const len = (x.out - x.in) * f, lim = cm && cm.kind === 'video' ? cm.dur : 120;
          if (drag.mode === 'trimr') c.out = clamp(x.in + len, x.in + .2, lim); else c.in = clamp(x.out - len, 0, x.out - .2); });
      }
    } else if (drag.kind === 'clip') {
      const lim = m && m.kind === 'video' ? m.dur : 120;
      // clips sit end to end, so either handle moves this clip's END on the timeline: that end snaps
      // to the playhead and to the other edges (2026-11-25, by request)
      const s0 = drag.mode === 'move' ? 0 : clipStarts()[P.clips.indexOf(it)] || 0, len0 = clipLen(o);
      if (drag.mode === 'triml') it.in = clamp(fitEnd(o, Math.max(.2, snapT(s0 + len0 - d, it.id) - s0), 1), 0, o.out - .05);
      else if (drag.mode === 'trimr') it.out = clamp(fitEnd(o, Math.max(.2, snapT(s0 + len0 + d, it.id) - s0)), o.in + .05, lim);
      else {                                  // reorder: the clip lands before every clip whose middle is past the pointer
        const t = xToT(e), rest = P.clips.filter(c => c !== it); let acc = 0, idx = rest.length;
        for (let i = 0; i < rest.length; i++) { const L = clipLen(rest[i]); if (t < acc + L / 2) { idx = i; break; } acc += L; }
        rest.splice(idx, 0, it); P.clips = rest;
      }
    } else if (drag.g) {                      // the group: one span, scaled about its far end
      const g = drag.g, ids = new Set(g.map(x => x.id)), a0 = Math.min(...g.map(x => x.at)), e0 = Math.max(...g.map(x => x.at + x.dur));
      const L = e0 - a0, least = L * .2 / Math.min(...g.map(x => x.dur)), put = (x, at, dur) => { const t = listOf(x.kind).find(q => q.id === x.id); if (t) { t.at = Math.max(0, at); t.dur = dur; } };
      if (drag.mode === 'move') {
        let dd = Math.max(-a0, d); const s1 = snapT(a0 + dd, ids), s2 = snapT(e0 + dd, ids);
        if (s1 !== a0 + dd) dd = s1 - a0; else if (s2 !== e0 + dd) dd = Math.max(-a0, s2 - e0);
        g.forEach(x => put(x, x.at + dd, x.dur));
      } else if (drag.mode === 'trimr') {
        const f = (clamp(snapT(e0 + d, ids), a0 + least, 600) - a0) / L;
        g.forEach(x => put(x, a0 + (x.at - a0) * f, x.dur * f));
      } else {
        const f = (e0 - clamp(snapT(a0 + d, ids), 0, e0 - least)) / L;
        g.forEach(x => put(x, e0 - (e0 - x.at) * f, x.dur * f));
      }
    } else {
      const isA = drag.kind === 'audio' || (drag.kind === 'logo' && m && m.kind === 'video'), lim = isA && m ? m.dur : 600;
      if (drag.mode === 'move') {
        let at = Math.max(0, o.at + d); const s1 = snapT(at, it.id), s2 = snapT(at + o.dur, it.id);
        if (s1 !== at) at = s1; else if (s2 !== at + o.dur) at = Math.max(0, s2 - o.dur);
        it.at = at;
      } else if (drag.mode === 'triml') {
        const rt = isA ? (o.rate || 1) : 1;
        let nat = clamp(snapT(o.at + d, it.id), Math.max(0, isA ? o.at - o.in / rt : 0), o.at + o.dur - .2);
        it.at = nat; it.dur = o.dur - (nat - o.at); if (isA) it.in = o.in + (nat - o.at) * rt;
      } else it.dur = clamp(snapT(o.at + o.dur + d, it.id) - o.at, .2, isA ? (lim - o.in) / (o.rate || 1) : lim);
    }
    if (drag.rip) ripApply(drag.rip.plan, (drag.rip.id ? clipEndOf(drag.rip.id) : it.at + it.dur) - drag.rip.e0);
    dirty = true; tlGeomSoon();
    // ACROSS TRACKS (2026-11-26, by request): a photo or video clip dragged up onto Motion graphics
    // becomes a motion graphic there, and one dragged down onto Video becomes a clip in the gap
    // nearest the pointer. The track lights while it would; the change happens on release.
    drag.x = null;
    if (drag.mode === 'move' && !drag.g && m && (m.kind === 'video' || m.kind === 'image')) {
      const ov = document.elementFromPoint(e.clientX, e.clientY), row = ov && ov.closest && ov.closest('.vs-trk'), trk = row && row.dataset.trk;
      if (drag.kind === 'clip' && trk === 'logo' && P.clips.length > 1) drag.x = { trk: 'logo', t: snapT(Math.max(0, xToT(e))) };
      else if (drag.kind === 'logo' && trk === 'clip') drag.x = planFor(m.kind, ov, e);
    }
    dropPaint(drag.x);
    const sp = drag.mode !== 'move' && !drag.g && span(drag.kind, it);   // the playhead lights while an end sits on it
    tl.toggleAttribute('data-snapped', !!sp && (Math.abs(sp[0] - T) < 1e-4 || Math.abs(sp[1] - T) < 1e-4));
  });
  // SPEED (2026-11-26): a drag used to rebuild the whole timeline (waveforms, filmstrips, every
  // marker) on each pointer move. Now the boxes are moved in place, once a frame; the full
  // render runs on release. A piece that changes lane while moving lands in it on release.
  let geomQ = 0;
  function tlGeomSoon() { if (!geomQ) geomQ = requestAnimationFrame(() => { geomQ = 0; tlGeom(); }); }
  function tlGeom() {
    const st = clipStarts(), W = LBL + Math.max(tl.clientWidth - LBL, (total() + 4) * pps + 80);
    if (parseFloat(tlin.style.width) < W) tlin.style.width = W + 'px';
    tlin.querySelectorAll('.vs-it').forEach(el => {
      const k = el.dataset.kind, it = find({ kind: k, id: el.dataset.id }); if (!it) return;
      const at = k === 'clip' ? st[P.clips.indexOf(it)] : it.at, len = k === 'clip' ? clipLen(it) : it.dur;
      el.style.left = (LBL + at * pps) + 'px'; el.style.width = Math.max(6, len * pps - 1) + 'px';
      const tag = lenTag(it.id, len); let em = el.querySelector('.vs-len');
      if (tag && !em) { el.insertAdjacentHTML('beforeend', tag); em = el.querySelector('.vs-len'); }
      if (em) { if (tag) em.textContent = lenFmt(len); else em.remove(); }
    });
    trGeom(st);
    paintPlayhead();
  }
  const endDrag = () => {
    snapFree = false; ripSkip = null; tl.removeAttribute('data-snapped');
    if (drag && (drag.tm || drag.au || drag.mode === 'trd')) tmPaint(null);
    if (drag && drag.mode === 'trd') { const d = drag; drag = null; if (d.moved) { save(); renderAll(); trPaint(); } else trOpen(d.id); return; }
    if (drag && drag.au && drag.moved) { drag = null; save(); renderAll(); return; }
    if (drag && drag.mode === 'box') {
      const d = drag; drag = null; if (d.el) d.el.remove();
      if (d.moved) { setHi(d.keys || d.base, d.prim); renderAll(); return; }
      if (d.trk && sel && !d.base.size) { sel = null; multi.clear(); pick.clear(); renderAll(); }
      seek(magnet(d.t)); landOn(); return;
    }
    if (drag && drag.x && drag.moved) {    // released over the other track: undo the slide, then move it across
      const x = drag.x, kind = drag.kind, id = drag.id; dropPaint(null); drag = null;
      P = JSON.parse(undo[undo.length - 1]);
      const keep = T;
      if (kind === 'clip') {
        const c = P.clips.find(q => q.id === id); if (!c) { renderAll(); return; }
        const len = clipLen(c), isV = (media[c.mid] || {}).kind === 'video';
        P.clips = P.clips.filter(q => q !== c);
        T = x.t; addLogo(c.mid, true); T = keep;
        const l = P.logos[P.logos.length - 1]; if (l && l.mid === c.mid) { l.at = x.t; l.dur = len; if (isV) l.in = c.in || 0; sel = { kind: 'logo', id: l.id }; }
      } else {
        const l = P.logos.find(q => q.id === id); if (!l) { renderAll(); return; }
        const isV = (media[l.mid] || {}).kind === 'video';
        P.logos = P.logos.filter(q => q !== l);
        addClip(l.mid, true); const c = P.clips.pop();
        if (isV) { c.in = l.in || 0; c.out = Math.min(media[l.mid].dur, c.in + l.dur); } else { c.in = 0; c.out = l.dur; }
        P.clips.splice(Math.min(x.i, P.clips.length), 0, c); sel = { kind: 'clip', id: c.id };
      }
      dirty = true; save(); renderAll(); return;
    }
    dropPaint(null);
    if (drag) drag.done = true;            // the length tag of a resize goes with the release
    if (drag && drag.moved) renderAll();
    else if (drag && drag.kind) {
      if ((drag.g || drag.hi) && !drag.add) { multi.clear(); pick.clear(); renderAll(); }   // a plain click on one of the group goes back to that one             // a plain click on an item also brings the playhead to it
      const it = find(drag), sp = it && span(drag.kind, it);
      if (sp && (drag.kind === 'clip' || T < sp[0] || T >= sp[1])) { if (playing) pause(); seek(clamp(magnet(drag.t), sp[0], Math.max(sp[0], sp[1] - 1 / 30))); }
    }
    drag = null;
  };
  tl.addEventListener('click', e => { const b = e.target.closest('.vs-tr'); if (b && !e.target.closest('[data-trg]')) trOpen(b.dataset.tr); });

  // ── the transition gallery ───────────────────────────────────────────────────────────
  // Every transition as a small picture of it between these two clips, half-way through; it plays under the
  // pointer. A press puts it on the cut and plays the cut on the big picture.
  const TRH = { W: 60, H: 84 }; let trAnim = 0, trStop = null;
  const trCut = () => P.clips.findIndex(c => c.id === trId);
  function trThumb(k, tr, dir, p) {
    const i = trCut(); if (i < 1) return; const W = k.width, H = k.height;
    const pic = c => { const m = media[c.mid] || {}; let im = null;
      if (m.kind === 'image') { im = imgFor(m); if (!im.complete && !im._trw) { im._trw = 1; im.addEventListener('load', () => trThumbs(), { once: true }); } } else if (m.poster) { im = trThumb.im[m.id]; if (!im) { im = trThumb.im[m.id] = new Image(); im.onload = () => trThumbs(); im.src = m.poster; } }
      return () => { if (!im || !im.complete || !im.naturalWidth) { cx.fillStyle = c === P.clips[i] ? '#5B6B85' : '#2B3648'; cx.fillRect(0, 0, W, H); return; }
        const s = Math.max(W / im.naturalWidth, H / im.naturalHeight), w = im.naturalWidth * s, h = im.naturalHeight * s; cx.drawImage(im, (W - w) / 2, (H - h) / 2, w, h); }; };
    const main = cx; cx = k.getContext('2d'); try {
      cx.setTransform(1, 0, 0, 1, 0, 0); cx.fillStyle = ART.ground; cx.fillRect(0, 0, W, H);
      if (tr === 'cut') { (p < .5 ? pic(P.clips[i - 1]) : pic(P.clips[i]))(); if (p === .5) { cx.save(); cx.beginPath(); cx.rect(0, 0, W / 2, H); cx.clip(); pic(P.clips[i - 1])(); cx.restore(); cx.fillStyle = '#fff'; cx.fillRect(W / 2 - 1, 0, 2, H); } }
      else { trSide(tr, p, 'a', dir, W, H, pic(P.clips[i - 1])); trSide(tr, p, 'b', dir, W, H, pic(P.clips[i])); trVeil(tr, p, W, H); }
    } finally { cx = main; }
  }
  trThumb.im = {};
  const trStill = { dip: .3, flash: .66, zoom: .42, whip: .4 };      // where each reads best standing still
  const trDirFor = (c, tr) => c.tr === tr ? trDirOf(c) : trDirOf({ tr });
  function trThumbs() { const c = P.clips[trCut()]; if (c) $('#trPop').querySelectorAll('canvas[data-trt]').forEach(k => { if (k.dataset.trt !== trThumbs.hot) trThumb(k, k.dataset.trt, trDirFor(c, k.dataset.trt), trStill[k.dataset.trt] || .5); }); }
  function trHot(k) {
    cancelAnimationFrame(trAnim); trThumbs.hot = k ? k.dataset.trt : ''; trThumbs(); if (!k || matchMedia('(prefers-reduced-motion: reduce)').matches) { trThumbs.hot = ''; trThumbs(); return; }
    const t0 = performance.now(), c = P.clips[trCut()]; if (!c) return;
    const run = now => { if (!k.isConnected || trThumbs.hot !== k.dataset.trt) return; const q = ((now - t0) / 1000) % 1.5; trThumb(k, k.dataset.trt, trDirFor(c, k.dataset.trt), clamp((q - .2) / .9, 0, 1)); trAnim = requestAnimationFrame(run); };
    trAnim = requestAnimationFrame(run);
  }
  function trPaint() {
    const pop = $('#trPop'), i = trCut(), c = P.clips[i]; if (!pop.matches(':popover-open')) return; if (i < 1) { pop.hidePopover(); return; }
    const o = trOf(i), cur = c.tr || 'cut', short = o && (c.trD || .5) - 2 * o.h > .04, hot = document.activeElement && pop.contains(document.activeElement) ? document.activeElement.dataset : null;
    pop.innerHTML = '<div class="vs-trh">Transition<s>' + esc((media[P.clips[i - 1].mid] || {}).name || 'Clip ' + i) + ' to ' + esc((media[c.mid] || {}).name || 'Clip ' + (i + 1)) + '</s></div>' +
      '<div class="vs-trg" role="group" aria-label="Transition">' + TRANS.map(t => '<button data-trk="' + t[0] + '" aria-pressed="' + (cur === t[0]) + '"' + (cur === t[0] ? ' data-on="1"' : '') + '><canvas data-trt="' + t[0] + '" width="' + TRH.W * 2 + '" height="' + TRH.H * 2 + '"></canvas><span>' + (t[0] === 'cut' ? 'None' : t[1]) + '</span></button>').join('') + '</div>' +
      (o ? '<div class="vs-trc">' + (TRDIR[cur] ? '<span>Moves</span><div class="vs-seg" role="group" aria-label="Moves">' + TRDIRS.map(d => '<button data-trd="' + d[0] + '" aria-label="' + d[1] + '" title="' + d[1] + '" aria-pressed="' + (trDirOf(c) === d[0]) + '"' + (trDirOf(c) === d[0] ? ' data-on="1"' : '') + '><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + { l: 'M19 12H5m6-6-6 6 6 6', r: 'M5 12h14m-6-6 6 6-6 6', u: 'M12 19V5m-6 6 6-6 6 6', d: 'M12 5v14m-6-6 6 6 6-6' }[d[0]] + '"/></svg></button>').join('') + '</div>' : '') +
        '<label for="trLen">Lasts</label><input type="range" class="p-range" id="trLen" min="0.2" max="2" step="0.1" value="' + (c.trD || .5) + '"><output id="trLenO">' + (c.trD || .5).toFixed(1) + ' s</output></div>' +
        '<p class="vs-trn" id="trNote"' + (short ? '' : ' hidden') + '>Plays for ' + (2 * o.h).toFixed(1) + ' s: the shorter clip has no room for more.</p>' : '') +
      (o || P.clips.some((q, n) => n && trSet(q)) ? '<div class="vs-trf">' + (o ? '<button class="go" data-tra="play">' + ico('play_arrow') + 'Play it</button>' : '<span></span>') + (P.clips.length > 2 ? '<button data-tra="all">' + (o ? 'Use on every cut' : 'Clear every cut') + '</button>' : '') + '</div>' : '');
    { const k = trThumbs.hot && pop.querySelector('canvas[data-trt="' + trThumbs.hot + '"]'); trHot(k || null); }   // the tile under the pointer is a new one: play it on
    if (hot) { const f = hot.trk ? '[data-trk="' + hot.trk + '"]' : hot.trd ? '[data-trd="' + hot.trd + '"]' : hot.tra ? '[data-tra="' + hot.tra + '"]' : ''; const b = f && pop.querySelector(f); if (b) b.focus({ preventScroll: true }); }
  }
  function trPlace(near) {
    const pop = $('#trPop'), b = near || tlin.querySelector('.vs-tr[data-tr="' + trId + '"]'); if (!b) return; const r = b.getBoundingClientRect();
    const w = pop.offsetWidth, mid = r.left + r.width / 2, max = Math.max(12, innerWidth - w - 12); let x = clamp(mid - w / 2, 12, max);
    // the transition plays on the big picture, so the gallery steps beside it when that keeps it near its cut
    const c = cv.getBoundingClientRect();
    if (x < c.right + 8 && x + w > c.left - 8) { const o = [c.left - w - 12, c.right + 12].filter(v => v >= 12 && v <= max && mid > v - 130 && mid < v + w + 130).sort((a, b) => Math.abs(a - x) - Math.abs(b - x)); if (o.length) x = o[0]; }
    pop.style.left = x + 'px';
    pop.style.top = clamp(r.top - pop.offsetHeight - 10, 12, Math.max(12, innerHeight - pop.offsetHeight - 12)) + 'px';
  }
  function trOpen(id, near) {
    const i = P.clips.findIndex(c => c.id === id); if (i < 1) return; if (playing) pause();
    const pop = $('#trPop'); trId = id; if (!pop.matches(':popover-open')) pop.showPopover(); trPaint(); trPlace(near);
    const was = clipStarts()[i]; if (Math.abs(T - was) > .001) seek(was);       // the cut itself is on the big picture
    tlin.querySelectorAll('.vs-tr').forEach(x => x.toggleAttribute('data-open', x.dataset.tr === id));
    const on = pop.querySelector('[data-trk][data-on]'); if (on) on.focus({ preventScroll: true });
  }
  function trPlay() {                      // half a second before it, through it, half a second after, then back to the cut
    const i = trCut(); if (i < 1) return; const t = clipStarts()[i], h = (trOf(i) || { h: 0 }).h;
    if (playing) pause(); seek(Math.max(0, t - h - .5)); play(); trStop = { at: Math.min(total() - .05, t + h + .5), back: t };
  }
  $('#trPop').addEventListener('toggle', e => { if (e.newState === 'open') return; trId = ''; trThumbs.hot = ''; tlin.querySelectorAll('.vs-tr[data-open]').forEach(x => x.removeAttribute('data-open')); if (rtab === 'sel' && sel && sel.kind === 'clip') renderInspector(); });
  $('#trPop').addEventListener('pointerover', e => { const b = e.target.closest('[data-trk]'), k = b && b.querySelector('canvas'); if (k && trThumbs.hot !== k.dataset.trt) trHot(k); });
  $('#trPop').addEventListener('pointerleave', () => trHot(null));
  $('#trPop').addEventListener('click', e => {
    const b = e.target.closest('button'), i = trCut(), c = P.clips[i]; if (!b || i < 1) return;
    if (b.dataset.trk) {
      mark(); if (b.dataset.trk === 'cut') { delete c.tr; delete c.trD; delete c.trDir; } else { if (c.tr !== b.dataset.trk) delete c.trDir; c.tr = b.dataset.trk; if (!c.trD) c.trD = .6; }
      save(); renderAll(); trPaint(); trPlace(); if (trSet(c)) trPlay();
    } else if (b.dataset.trd) { mark(); c.trDir = b.dataset.trd; save(); renderAll(); trPaint(); trPlay(); }
    else if (b.dataset.tra === 'play') trPlay();
    else if (b.dataset.tra === 'all') {
      mark(); P.clips.forEach((q, n) => { if (!n || q === c) return; ['tr', 'trD', 'trDir'].forEach(k => { if (c[k] === undefined) delete q[k]; else q[k] = c[k]; }); });
      save(); renderAll(); trPaint(); toast((trSet(c) ? trName(c) + ' is on' : 'No transition on') + ' all ' + (P.clips.length - 1) + ' cuts. ⌘Z undoes it.');
    }
  });
  $('#trPop').addEventListener('input', e => {
    const c = P.clips[trCut()]; if (e.target.id !== 'trLen' || !c) return;
    if (!e.target.dataset.marked) { mark(); e.target.dataset.marked = '1'; }
    c.trD = +e.target.value; $('#trLenO').textContent = c.trD.toFixed(1) + ' s'; dirty = true; save(); renderTimeline();
    const o = trOf(trCut()), n = $('#trNote'), short = o && c.trD - 2 * o.h > .04; n.hidden = !short; if (short) n.textContent = 'Plays for ' + (2 * o.h).toFixed(1) + ' s: the shorter clip has no room for more.';
  });
  $('#trPop').addEventListener('change', e => { if (e.target.id === 'trLen') { delete e.target.dataset.marked; trPlay(); } });
  tl.addEventListener('pointerleave', () => { if (!drag) { tmPaint(null); delete tl.dataset.tz; } });
  tl.addEventListener('pointerup', endDrag); tl.addEventListener('pointercancel', endDrag);
  tl.addEventListener('wheel', e => {
    if (!(e.ctrlKey || e.metaKey)) return;
    e.preventDefault(); pps = clamp(pps * (e.deltaY < 0 ? 1.12 : .89), 8, 240); $('#zoom').value = pps; renderTimeline();
  }, { passive: false });

  // ── canvas gestures: click selects, everything on the picture drags ───────────────────
  let cdrag = null;
  const cvPt = e => { const r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) * cv.width / r.width, y: (e.clientY - r.top) * cv.height / r.height }; };
  cv.addEventListener('pointerdown', e => {
    if (e.button) return; const p = cvPt(e), hit = cvHit(p);
    if (!hit) { if (sel) { sel = null; renderAll(); } return; }
    if (playing) pause();
    const h = Object.assign({}, hits[hit.id]), g = G(); sel = { kind: hit.kind, id: hit.id }; renderAll();
    const it = find(sel); if (!it) return; cdrag = { p, box: h, snap: JSON.stringify(P), moved: false };
    if (hit.kind === 'logo') { const q = it.auto ? { x: (h.x + h.w / 2) / g.w * 100, y: (h.y + h.h / 2) / g.h * 100 } : lgeo(it); Object.assign(cdrag, { x: q.x, y: q.y, w: it.auto ? h.w / g.w * 100 : 0 }); }
    else if (hit.kind === 'audio') cdrag.cap = it.capY == null ? 90 : +it.capY;
    else if (it.call === 'cta') { cdrag.cta = true; cdrag.y = (h.y + h.h / 2) / g.h * 100; }
    else if (it.call) { cdrag.call = true; cdrag.x = +it.x; cdrag.y = +it.y; }
    else cdrag.lift = true;
    cv.setPointerCapture(e.pointerId);
  });
  // the smallest thing under the pointer, so a big mograph does not cover the words on it
  function cvHit(p) {
    let hit = null; Object.keys(hits).forEach(id => { const h = hits[id], a = h.w * h.h; if (p.x >= h.x && p.x <= h.x + h.w && p.y >= h.y && p.y <= h.y + h.h && (!hit || a < hit.a)) hit = { id, kind: h.kind, a }; });
    return hit;
  }
  const dropEl = document.createElement('i'); dropEl.className = 'vs-g-drop'; dropEl.hidden = true;
  function dropShow(d) {
    dropEl.hidden = !d; if (!d) return; const g = G(), c = alCol({ pos: d.zone, align: d.align }), w = c.w * .7, x = d.align === 'centre' ? c.x + (c.w - w) / 2 : c.x;
    if (dropEl.parentNode !== guide) guide.appendChild(dropEl);
    dropEl.style.cssText = 'left:' + x / g.w * 100 + '%;width:' + w / g.w * 100 + '%;top:' + d.y / g.h * 100 + '%'; dropEl.dataset.al = d.align;
    dropEl.innerHTML = '<b>' + { top: 'Top', centre: 'Centre', bottom: 'Bottom' }[d.zone] + (d.turn ? d.align === 'centre' ? ' · aligned centre' : ' · aligned left' : '') + '</b>';
  }
  // ── drag guides (chrome only, never painted on the canvas, so never exported) ────────
  // While a graphic is dragged: the safe area, the Reel interface in x-ray over the 9:16,
  // and a centre line each way that lights when the graphic locks onto it.
  const guide = document.createElement('div'); guide.className = 'vs-guide'; $('#cvw').appendChild(guide);
  { const n = document.createElement('div'); n.id = 'alFit'; n.className = 'vs-fit'; n.hidden = true; n.setAttribute('role', 'status'); $('#cvw').appendChild(n);
    n.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.altidy) return alTidy();
      const id = b.dataset.alsel; sel = { kind: P.texts.some(t => t.id === id) ? 'text' : 'logo', id }; renderAll(); }); }
  function guideShow() {
    const g = G(), pc = (v, of) => (v / of * 100).toFixed(3) + '%';
    let h = '<i class="vs-g-band" style="left:0;right:0;top:0;height:' + pc(g.t, g.h) + '"></i>' +
      '<i class="vs-g-band" style="left:0;right:0;bottom:0;height:' + pc(g.b, g.h) + '"></i>' +
      '<i class="vs-g-band" style="left:0;width:' + pc(g.l, g.w) + ';top:' + pc(g.t, g.h) + ';bottom:' + pc(g.b, g.h) + '"></i>' +
      '<i class="vs-g-band" style="right:0;width:' + pc(g.r, g.w) + ';top:' + pc(g.t, g.h) + ';bottom:' + pc(g.b, g.h) + '"></i>' +
      '<i class="vs-g-safe" style="left:' + pc(g.l, g.w) + ';right:' + pc(g.r, g.w) + ';top:' + pc(g.t, g.h) + ';bottom:' + pc(g.b, g.h) + '"><b>Safe area</b></i>';
    if (P.size === '9x16') {                  // the Reel interface, traced off a phone screenshot
      const box = (x, y, w, hh, r, cls) => '<i class="vs-g-ui' + (cls ? ' ' + cls : '') + '" style="left:' + x + '%;top:' + y + '%;width:' + w + '%;height:' + hh + '%;border-radius:' + (r || 0) + 'px"></i>';
      h += box(5, 7.2, 3, 2.2, 3) + box(11, 7.2, 16, 2.2, 4) + box(80, 7.2, 5, 2.6, 99) + box(89, 7, 7, 3.9, 99) +   // back, Reels, search, profile
        box(88.5, 48, 8, 4.5, 99) + box(88.5, 55.5, 8, 4.5, 99) + box(88.5, 63, 8, 4.5, 99) + box(90.5, 70.3, 4, 1, 99) + // like, comment, share, more
        box(4.5, 72.5, 9.5, 5.3, 99) + box(16.5, 72.8, 54, 1.9, 4) + box(16.5, 75.4, 20, 1.4, 4) +                      // avatar, name, Sponsored
        box(4.5, 78.4, 66, 1.6, 4) + box(4.5, 80.5, 22, 1.6, 4) +                                                       // caption
        box(4.5, 83.2, 91, 4.7, 8, 'cta') + box(4.5, 89, 91, .25, 2) +                                                  // button, progress
        box(0, 90.6, 100, 9.4, 0, 'nav');
    }
    h += '<i class="vs-g-cx" data-cx></i><i class="vs-g-cy" data-cy></i>';
    guide.innerHTML = h;
    guide.style.left = cv.offsetLeft + 'px'; guide.style.top = cv.offsetTop + 'px';
    guide.style.width = cv.offsetWidth + 'px'; guide.style.height = cv.offsetHeight + 'px';
    guide.dataset.on = '1';
  }
  function guideLock(x, y) {
    const a = guide.querySelector('[data-cx]'), b = guide.querySelector('[data-cy]');
    if (a) { if (x) a.dataset.on = '1'; else delete a.dataset.on; }
    if (b) { if (y) b.dataset.on = '1'; else delete b.dataset.on; }
  }
  let showSafe = false;
  const guideHide = () => { if (showSafe) guideLock(false, false); else delete guide.dataset.on; };
  cv.addEventListener('pointermove', e => {
    const p = cvPt(e); if (!cdrag) { if (e.pointerType !== 'touch') cv.style.cursor = cvHit(p) ? 'grab' : ''; return; }
    const l = find(sel); if (!l) return;
    if (!cdrag.moved) {
      if (Math.abs(p.x - cdrag.p.x) + Math.abs(p.y - cdrag.p.y) < 4) return;
      cdrag.moved = true; cv.style.cursor = 'grabbing'; if (!cdrag.lift) { undo.push(cdrag.snap); redo.length = 0; } guideShow();
      if (l.auto && sel.kind === 'logo') { delete l.auto; const q = lgeoW(l); q.x = cdrag.x; q.y = cdrag.y; q.w = Math.round(cdrag.w * 10) / 10; }   // put by hand from here on
    }
    if (cdrag.lift) {                         // a text or a component: carried, with a line where it will land
      LIFT = { id: l.id, dx: p.x - cdrag.p.x, dy: p.y - cdrag.p.y }; cdrag.free = e.altKey; cdrag.drop = e.altKey ? null : alDropAt(l, p, cdrag); dropShow(cdrag.drop); guide.toggleAttribute('data-lift', !e.altKey && !showSafe); dirty = true; return;
    }
    if (cdrag.cap != null) {                  // a voiceover's captions: up and down, one height for all of them
      const g = G(); l.capY = Math.round(clamp(cdrag.cap + (p.y - cdrag.p.y) / (g.h - g.b - g.t) * 100, 0, 100)); dirty = true; return;
    }
    if (cdrag.call) {                         // a callout goes anywhere, its box kept on the picture; its middle locks on the centre
      const g = G(), b = cdrag.box, pull = 9 * cv.width / (cv.getBoundingClientRect().width || cv.width); let dx = clamp(p.x - cdrag.p.x, Math.min(0, -b.x), Math.max(0, g.w - b.x - b.w)), dy = clamp(p.y - cdrag.p.y, Math.min(0, -b.y), Math.max(0, g.h - b.y - b.h)), lx = false, ly = false;
      if (!e.altKey) { const ox = g.w / 2 - b.x - b.w / 2, oy = g.h / 2 - b.y - b.h / 2; if (Math.abs(dx - ox) < pull) { dx = ox; lx = true; } if (Math.abs(dy - oy) < pull) { dy = oy; ly = true; } }
      l.x = Math.round((cdrag.x + dx / g.w * 100) * 10) / 10; l.y = Math.round((cdrag.y + dy / g.h * 100) * 10) / 10; guideLock(lx, ly); dirty = true; return;
    }
    if (cdrag.cta) {                          // the end card moves up and down only, inside the safe area
      const g = G(), hb = hits[l.id] || { h: 0 }, half = hb.h / g.h * 50, lo = g.t / g.h * 100 + half, hi = (g.h - g.b) / g.h * 100 - half;
      let y = cdrag.y + (p.y - cdrag.p.y) / g.h * 100, ly = false;
      if (!e.altKey && Math.abs(y - 50) < 9 * cv.width / (cv.getBoundingClientRect().width || cv.width) / g.h * 100) { y = 50; ly = true; }
      l.y = Math.round(clamp(y, Math.min(lo, hi), Math.max(lo, hi))); guideLock(false, ly); dirty = true; return;
    }
    const g = G(), hb = hits[l.id] || { w: g.w * lgeo(l).w / 100, h: 0 };
    let x = cdrag.x + (p.x - cdrag.p.x) / g.w * 100, y = cdrag.y + (p.y - cdrag.p.y) / g.h * 100;
    // magnetic: the centre first, then the graphic's edges against the safe area (Alt frees it)
    const pull = 9 * cv.width / (cv.getBoundingClientRect().width || cv.width);   // 9px on screen, whatever the zoom
    const tx = pull / g.w * 100, ty = pull / g.h * 100, hw = hb.w / g.w * 50, hh = hb.h / g.h * 50;
    let lx = false, ly = false;
    if (!e.altKey) {
      const L = g.l / g.w * 100, R = (g.w - g.r) / g.w * 100, Tp = g.t / g.h * 100, B = (g.h - g.b) / g.h * 100;
      if (Math.abs(x - 50) < tx) { x = 50; lx = true; }
      else if (Math.abs(x - hw - L) < tx) x = L + hw; else if (Math.abs(x + hw - R) < tx) x = R - hw;
      if (Math.abs(y - 50) < ty) { y = 50; ly = true; }
      else if (Math.abs(y - hh - Tp) < ty) y = Tp + hh; else if (Math.abs(y + hh - B) < ty) y = B - hh;
    }
    const q = lgeoW(l); q.x = clamp(x, 0, 100); q.y = clamp(y, 0, 100);
    guideLock(lx, ly); dirty = true;
  });
  function cEnd(keep) {
    const d = cdrag, m = d && d.moved, t = m && find(sel); cdrag = null; dropShow(null); guide.removeAttribute('data-lift'); guideHide(); cv.style.cursor = ''; const L = LIFT; LIFT = null; if (!m) return;
    if (d.lift) { if (keep && t && L) alDrop(t, d.free ? null : d.drop, d.box.y + d.box.h / 2 + L.dy); }
    else if (!keep) { P = JSON.parse(d.snap); undo.pop(); }
    if (keep) save(); dirty = true; renderAll();
  }
  cv.addEventListener('pointerup', () => cEnd(true)); cv.addEventListener('pointercancel', () => cEnd(false));
  window.addEventListener('keydown', e => { if (e.key === 'Escape' && cdrag && cdrag.moved) { e.stopPropagation(); e.preventDefault(); cEnd(false); } }, true);

  // ── left rail ────────────────────────────────────────────────────────────────────────
  function devLib() {
    let own = []; try { own = JSON.parse(WS.getItem(LKEY) || '[]'); } catch (e) {}
    return (window.providentDevLogos || []).concat(own.map(o => Object.assign({ own: 1 }, o)));
  }
  // ── make a voiceover: a script, a voice, and it lands on the Sound track with captions on ──
  // Higgsfield voices cost credits, so they are
  // priced first and need a yes. Both need the local server.
  // an audio item can play 25% slower to 35% faster with its pitch kept; beyond that it sounds wrong
  const RATE = [.75, 1.35], PACE = 2.5;                    // PACE: natural speech, words a second
  // Speed, for a video clip, a video mograph and a sound: a slider, an exact length, and the way back. Option-drag an end on the timeline does the same.
  // the curve as a path in a w x h box: time across, speed up (a log scale, so half and double are the same step)
  function rampPath(c, w, h) {
    const L = clipLen(c), top = Math.log(Math.max(c.ramp.hi, 100) / 100), bot = Math.log(Math.min(c.ramp.lo, 100) / 100), r = c.rate || 1, n = 40; let d = '';
    for (let i = 0; i <= n; i++) { const v = Math.log(spdAt(c, fileAt(c, L * i / n)) / r); d += (i ? 'L' : 'M') + (w * i / n).toFixed(1) + ' ' + (h - h * (v - bot) / Math.max(.01, top - bot)).toFixed(1); }
    return d;
  }
  const rampDemo = k => ({ in: 0, out: 4, ramp: { k, lo: 50, hi: 250, at: .5 } });
  const rampGlyph = k => { const d = rampPath(rampDemo(k), 34, 14).replace(/([ML])([\d.]+) ([\d.]+)/g, (m, a, x, y) => a + (+x + 1) + ' ' + (+y + 4));
    return '<svg viewBox="0 0 36 22" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path class="a" d="' + d + 'L35 22L1 22Z"/><path d="' + d + '"/></svg>'; };
  function rampSec(it) {
    const R = it.ramp;
    return '<div class="vs-rmph"><span>Speed ramp</span>' + (R ? '<button data-ramp="" title="Back to one even speed">Remove</button>' : '') + '</div><div class="vs-rmp" role="group" aria-label="Speed ramp">' +
      RAMPS.slice(1).map(r => { const on = !!R && R.k === r[0]; return '<button data-ramp="' + r[0] + '" aria-pressed="' + on + '"' + (on ? ' data-on="1"' : '') + '>' + rampGlyph(r[0]) + '<span>' + r[1] + '</span></button>'; }).join('') + '</div>' +
      (R ? rng('i', 'rlo', 'Slow part', R.lo, 25, 100, '%') + rng('i', 'rhi', 'Fast part', R.hi, 100, 400, '%') + rng('i', 'rat', R.k === 'up' || R.k === 'down' ? 'Changes at' : 'Centred at', Math.round((R.at == null ? .5 : R.at) * 100), 10, 90, '%') : '');
  }
  // RETIMING A VIDEO CLIP WITH RIPPLE ON moves what follows it, as a dragged end does. One plan per gesture, so
  // a slider run down and back leaves every text, sound and mograph where it was.
  let rtPlan = null;
  function retime(it, kind, fn) {
    if (kind !== 'clip' || !RIPPLE) return fn();
    if (!rtPlan || rtPlan.id !== it.id) { const e0 = clipEndOf(it.id); rtPlan = { id: it.id, e0, plan: ripPlan(e0, null) }; }
    fn(); ripApply(rtPlan.plan, clipEndOf(it.id) - rtPlan.e0);
  }
  function setRamp(it, o) {
    retime(it, 'clip', () => { if (!o) delete it.ramp; else it.ramp = Object.assign({ lo: 50, hi: 250, at: .5 }, it.ramp, o); });
  }
  function speedSec(it, len, lim) {
    const vid = sel && sel.kind === 'clip';
    return (vid ? rampSec(it) : '') + rng('i', 'spd', it.ramp ? 'Overall speed' : 'Plays at', Math.round((it.rate || 1) * 100), lim[0] * 100, lim[1] * 100, '%') +
      '<span class="vs-note" id="rateNote">' + rateNote(it) + '</span>' +
      acc('fit', 'Fit to a length', 'seconds', '<div class="vs-f"><label>Fit to exactly <s>seconds</s></label><input class="p-in" type="number" data-n="fit" min="0.2" step="0.1" value="' + len.toFixed(2) + '"></div>') +
      ((it.rate || 1) !== 1 ? '<div class="vs-acts"><button class="p-ghost p-sm" id="rateReset">Back to natural speed</button></div>' : '');
  }
  // one place sets a speed: a sound keeps the same stretch of its file, so its length follows; a clip's length is worked out from its rate
  function setRate(it, kind, r) {
    const lim = kind === 'audio' ? ARATE : VRATE; r = clamp(r, lim[0], lim[1]);
    if (kind !== 'clip') { const span = it.dur * (it.rate || 1); it.rate = r; it.dur = span / r; } else it.rate = r;
    if (it.rate === 1 && kind !== 'audio') delete it.rate;
  }
  function rateNote(a, asked) {
    const r = a.rate || 1, pct = Math.round(r * 100);
    const lim = asked != null && Math.abs(a.dur - asked) > .05 ? ' <b>That is as far as it goes:</b> ' + a.dur.toFixed(1) + ' s. To reach ' + (+asked).toFixed(1) + ' s, ' + (asked < a.dur ? 'shorten' : 'lengthen') + ' the script or trim the audio.' : '';
    const far = a.track && (r < RATE[0] - .005 || r > RATE[1] + .005) ? ' A voice sounds natural between 75% and 135%.' : '';
    return ((pct === 100 && !a.ramp) || !(a.track || a.out) ? '' : 'Pitch is kept.') + (a.ramp && a.ramp.lo * r < 50 ? ' Below 50% the picture can look stepped: the video has no more frames to show.' : '') + far + lim;   // a mograph has no sound to keep
  }
  function voHint() {
    const w = voCap(VO.text).split(/\s+/).filter(Boolean).length, nat = w / PACE, tg = parseFloat(VO.target);
    if (!w) return '';
    let h = w + (w === 1 ? ' word' : ' words') + ' · about ' + Math.round(nat) + ' s.';
    if (tg > 0) {
      const r = nat / tg;
      h += r > RATE[1] ? ' <b>Too long for ' + tg + ' s:</b> cut about ' + Math.ceil(w - tg * PACE * RATE[1]) + ' words, or it will overrun.'
        : r < RATE[0] ? ' <b>Too short for ' + tg + ' s:</b> add about ' + Math.ceil(tg * PACE * RATE[0] - w) + ' words, or it will end early.'
        : ' Fits ' + tg + ' s' + (r > 1.08 ? ', spoken a little fast.' : r < .92 ? ', spoken a little slowly.' : '.');
    }
    return h;
  }
  // EVERY GENERATION SHOWS ITS TIME SO FAR (2026-11-27, by request). The voice and music makers answer in
  // one request, so the page times them itself: `t0` is set when the wait starts and the 1 s ticker
  // (beside jobSince's) repaints every <time data-el>. Photo takes and Claude's prompt use the job's own clock.
  const waitRow = o => '<div class="vs-jl" role="status"><span>' + o.busy + '</span><time data-el="' + o.t0 + '">' + mmss((Date.now() - o.t0) / 1000) + '</time></div><div class="vs-busy"><i></i></div>';
  const VO = { text: '', voice: '', list: null, busy: '', quote: null, target: '', t0: 0, eng: 'v4', stab: .5, sim: .75 };
  // VOICEOVER CONTROLS (2026-12-01, by request: "on CASV is there more controls on creating voice over?").
  // What really reaches the voice: ElevenLabs v4 / v4 Turbo take Steady ↔ Expressive (stability) and
  // Closer to the voice (similarity), and act on [tags] in the script (a tone, a pause). The standard
  // model takes only the words; for it the helper turns a pause into
  // a silence or "…" and drops other tags. Say it as (per video, P.sayAs) changes how a word is
  // spoken (DAMAC → Dah-mack) while captions keep the real spelling.
  const VO_ENG = [['v4', 'v4', 'ElevenLabs v4: tone, delivery and likeness'], ['v4t', 'v4 Turbo', 'ElevenLabs v4 Turbo: the same controls, cheaper'], ['v2', 'Standard', 'The model CASV used before: words only']];
  const VO_TONE = [['[warm]', 'Warm'], ['[confident]', 'Confident'], ['[calm]', 'Calm'], ['[excited]', 'Excited'], ['[whispers]', 'Whisper']];
  const voCap = t => String(t || '').replace(/\[[a-z][a-z \-]{0,24}\]/gi, ' ').replace(/\s{2,}/g, ' ').trim();   // what is read on screen
  const voSay = t => (P.sayAs || []).reduce((o, r) => r && r.a && r.b ? o.replace(new RegExp('(^|[^\\w])(' + r.a.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')(?=[^\\w]|$)', 'gi'), (m, pre) => pre + r.b) : o, String(t || ''));
  function voInsert(tag) {
    const ta = document.getElementById('voText'), at = ta ? ta.selectionStart : VO.text.length, end = ta ? ta.selectionEnd : at;
    const before = VO.text.slice(0, at), sp = before && !/\s$/.test(before) ? ' ' : '';
    VO.text = before + sp + tag + ' ' + VO.text.slice(end).replace(/^\s+/, ''); VO.quote = null; renderGen();
    const t2 = document.getElementById('voText'); if (t2) { const c = before.length + sp.length + tag.length + 1; t2.focus(); t2.setSelectionRange(c, c); }
  }
  // the generators live in the right rail's Generate panel (genHtml), one tab each
  const gsec = body => '<div class="vs-sec">' + body + '</div>';
  // Higgsfield voices only (2026-12-23, by request: "remove macos voices, they are irrelevant")
  const VOKEY = 'provident-video-voice', hfKey = v => 'hf:' + v.type + ':' + v.id;
  function voHtml() {
    if (!VO.list) {
      VO.list = { hf: [], wait: 1 };
      api('/api/voice/list').then(r => {
        VO.list = { hf: r.hf || [] }; const L = VO.list.hf, has = k => L.some(v => hfKey(v) === k);
        let was = ''; try { was = localStorage.getItem(VOKEY) || ''; } catch (e) {}
        if (!has(VO.voice)) { const d = L.find(v => v.type !== 'preset') || L[0]; VO.voice = has(was) ? was : d ? hfKey(d) : ''; }
        renderGen();
      }).catch(() => { VO.list = { hf: [], note: 'off' }; renderGen(); });
    }
    const L = VO.list, dis = VO.busy ? ' disabled' : '', opt = (v, t) => '<option value="' + esc(v) + '"' + (VO.voice === v ? ' selected' : '') + '>' + esc(t) + '</option>';
    const mine = L.hf.filter(v => v.type !== 'preset'), pre = L.hf.filter(v => v.type === 'preset'), cur = L.hf.find(v => hfKey(v) === VO.voice);
    const tag = (t, n, h) => '<button type="button" data-vot="' + t + '" title="' + h + '"' + dis + '>' + n + '</button>';
    const hear = VO.playing ? 'Stop' : cur && !cur.preview ? 'There is no sample for this voice' : 'Hear this voice';
    return gsec(
      '<div class="vs-f vs-vobox"><label>Script</label><div class="vs-voin"><textarea class="p-in" id="voText" rows="7" placeholder="Type what the voice should say"' + dis + '>' + esc(VO.text) + '</textarea>' +
        '<div class="vs-votg" role="group" aria-label="Add at the cursor">' + tag('[pause]', 'Pause', 'A short pause where the cursor is') + tag('[long pause]', 'Long pause', 'A longer pause where the cursor is') +
        (VO.eng !== 'v2' ? '<select id="voTone" aria-label="Add a tone at the cursor" title="How the next words are said, from the cursor on"' + dis + '><option value="">Tone</option>' + VO_TONE.map(o => '<option value="' + o[0] + '">' + o[1] + '</option>').join('') + '</select>' : '') + '</div></div>' +
        '<span class="vs-note" id="voHint">' + voHint() + '</span></div>' +
      '<div class="vs-f vs-vov"><label>Voice</label><div class="vs-vorow"><button type="button" id="voHear" aria-label="' + hear + '" title="' + hear + '"' + (cur && cur.preview ? '' : ' disabled') + '>' + ico(VO.playing ? 'pause' : 'play_arrow') + '</button>' +
        '<select class="p-in" id="voVoice"' + (VO.busy || !L.hf.length ? ' disabled' : '') + '>' +
        (L.hf.length ? '' : '<option>' + (L.wait ? 'Loading voices…' : 'No voices found') + '</option>') +
        (mine.length ? '<optgroup label="Your voices">' + mine.map(v => opt(hfKey(v), v.name)).join('') + '</optgroup>' : '') +
        (pre.length ? '<optgroup label="Higgsfield voices">' + pre.map(v => opt(hfKey(v), v.name + (v.gender ? ' · ' + v.gender : ''))).join('') + '</optgroup>' : '') +
      '</select></div></div>' +
      '<div class="vs-f vs-volen"><label>Length</label><span class="vs-vosec"><input class="p-in" type="number" id="voTarget" min="1" step="0.5" placeholder="Natural" title="Leave empty for the voice\'s natural speed" value="' + esc(VO.target) + '"' + dis + '><s>seconds</s></span></div>' +
      voDelivery() + voSayHtml() +
      (VO.busy ? waitRow(VO)
        : VO.quote != null ? '<span class="vs-note"><b>This will spend ' + VO.quote + ' credits</b> from your Higgsfield balance.</span><div class="vs-acts"><button class="p-ghost p-sm" id="voCancel">Cancel</button><button class="p-btn p-sm" id="voGo">Make it</button></div>'
        : '<div class="vs-acts vs-vogo"><button class="p-btn p-sm" id="voBtn"' + (cur ? ' title="The price is shown first"' : ' disabled') + '>Make voiceover</button></div>') +
      (L.note === 'off' ? '<span class="vs-note">The local server is not running, so voiceovers cannot be made here.</span>'
        : !L.wait && !L.hf.length ? '<span class="vs-note">Higgsfield gave no voices. Check that this Mac is signed in to Higgsfield, then reload.</span>' : ''));
  }
  function voDelivery() {
    const v4 = VO.eng !== 'v2', dis = VO.busy ? ' disabled' : '', eng = VO_ENG.find(o => o[0] === VO.eng) || VO_ENG[0];
    const sl = (k, lab, lo, hi, v) => '<div class="vs-f vs-vosl"><label>' + lab + '</label><div class="vs-vor"><input type="range" min="0" max="1" step="0.05" data-vos="' + k + '" value="' + v + '" aria-label="' + lab + '"' + dis + '><span><s>' + lo + '</s><s>' + hi + '</s></span></div></div>';
    const feel = !v4 ? 'words only' : VO.stab < .4 ? 'expressive' : VO.stab > .6 ? 'steady' : 'balanced';
    return '<details class="vs-pr" data-acc="vodel"' + (ACC.vodel ? ' open' : '') + '><summary><b>Delivery</b><s>' + eng[1] + ' · ' + feel + '</s>' + CHEV + '</summary><div class="vs-pr-b">' +
      '<div class="vs-seg vs-voeng" role="group" aria-label="ElevenLabs engine">' + VO_ENG.map(o => '<button data-voe="' + o[0] + '" title="' + o[2] + '" aria-pressed="' + (VO.eng === o[0]) + '"' + (VO.eng === o[0] ? ' data-on="1"' : '') + dis + '>' + o[1] + '</button>').join('') + '</div>' +
      (v4 ? sl('stab', 'Feel', 'Expressive', 'Steady', VO.stab) + sl('sim', 'Likeness', 'Freer', 'Closer', VO.sim)
        : '<span class="vs-note">Standard takes only the words: tone tags are left out and a pause becomes a short break.</span>') + '</div></details>';
  }
  function voSayHtml() {
    const L = P.sayAs || [], dis = VO.busy ? ' disabled' : '';
    return '<details class="vs-pr" data-acc="sayas"' + (ACC.sayas ? ' open' : '') + '><summary><b>Say it as</b><s>' + (L.length ? L.length + (L.length === 1 ? ' word' : ' words') : 'fix a name') + '</s>' + CHEV + '</summary><div class="vs-pr-b">' +
      L.map((r, i) => '<div class="vs-sayr"><input class="p-in" data-sa="' + i + ':a" value="' + esc(r.a) + '" placeholder="DAMAC" aria-label="Word"' + dis + '><span aria-hidden="true">→</span><input class="p-in" data-sa="' + i + ':b" value="' + esc(r.b) + '" placeholder="Dah-mack" aria-label="Say it as"' + dis + '><button class="vs-x" data-sax="' + i + '" title="Remove" aria-label="Remove">' + ico('close') + '</button></div>').join('') +
      '<button class="vs-link" data-saadd="1"' + dis + ' title="The voice says it your way; captions keep the real spelling. Kept with this video.">Add a word</button></div></details>';
  }
  // the chosen voice's sample is Higgsfield's own preview clip (free). Nothing is added to the project.
  // ── make music: a description becomes an instrumental bed under the whole video ──
  // Higgsfield only (credits), so it is always priced first. Sonilo is the cheaper model.
  const MU = { text: '', len: '', model: 'sonilo', busy: '', quote: null, t0: 0 };
  function muHtml() {
    const dis = MU.busy ? ' disabled' : '', end = videoEnd();
    return gsec(
      '<div class="vs-f"><label>Describe it</label><textarea class="p-in" id="muText" rows="3" placeholder="Calm cinematic piano with soft strings, slow build"' + dis + '>' + esc(MU.text) + '</textarea></div>' +
      '<div class="vs-f"><label>Length <s>seconds</s></label><input class="p-in" type="number" id="muLen" min="5" max="180" step="1" placeholder="' + (end > 0 ? Math.ceil(end) + ' (your video)' : '30') + '" value="' + esc(MU.len) + '"' + dis + '></div>' +
      '<div class="vs-row"><span>Model</span><div class="vs-seg">' + [['sonilo', 'Sonilo'], ['elevenlabs', 'ElevenLabs']].map(o => '<button data-mum="' + o[0] + '"' + (MU.model === o[0] ? ' data-on="1"' : '') + dis + '>' + o[1] + '</button>').join('') + '</div></div>' +
      (MU.busy ? waitRow(MU)
        : MU.quote != null ? '<span class="vs-note"><b>This will spend ' + MU.quote + ' credits</b> from your Higgsfield balance.</span><div class="vs-acts"><button class="p-ghost p-sm" id="muCancel">Cancel</button><button class="p-btn p-sm" id="muGo">Make it</button></div>'
        : '<div class="vs-acts"><button class="p-btn p-sm" id="muBtn">Make music</button></div>') +
      '<span class="vs-note">Instrumental only. It lands as the music bed from 0:00, trimmed to the video. The cost is shown first.</span>');
  }
  async function muMake(confirmed) {
    const text = MU.text.trim(); if (!text) { toast('Describe the music first.'); return; }
    const duration = clamp(parseFloat(MU.len) || Math.ceil(videoEnd()) || 30, 5, 180), body = { text, duration, model: MU.model };
    try {
      if (!confirmed) {
        MU.busy = 'Asking Higgsfield for the price…'; MU.t0 = Date.now(); renderGen();
        const q = await api('/api/music/cost', Object.assign({ id: uid() + 'mu' }, body)); MU.busy = '';
        if (q.error) { toast(q.error); renderGen(); return; }
        MU.quote = q.credits; renderGen(); return;
      }
      MU.quote = null; MU.busy = 'Making the music… this can take a minute or two.'; MU.t0 = Date.now(); renderGen();
      const r = await api('/api/music/make', Object.assign({ id: uid() + 'mu' }, body));
      if (r.error) throw new Error(r.error);
      const blob = await (await fetch('/_animate/' + r.file)).blob(), ext = r.file.split('.').pop(), name = 'Music ' + text.split(/\s+/).slice(0, 3).join(' ') + ' ' + uid().slice(0, 3);
      await addFiles([new File([blob], name + '.' + ext, { type: ext === 'wav' ? 'audio/wav' : ext === 'm4a' ? 'audio/mp4' : 'audio/mpeg' })], 'audio');
      const m = Object.values(media).filter(x => x.kind === 'audio' && x.name === name).pop();
      if (!m) throw new Error('the audio could not be read');
      addAudio(m.id, 'music'); MU.busy = ''; save(); renderAll(); toast('The music is on the Music track.');
    } catch (e) { MU.busy = ''; renderGen(); toast('The music could not be made (' + e.message + ').'); }
  }
  async function voHear() {
    if (VO.playing) { try { VO.playing.pause(); } catch (e) {} VO.playing = null; renderGen(); return; }
    const v = VO.voice.split(':'), src = ((VO.list.hf || []).find(x => x.id === v[2]) || {}).preview || ''; if (!src) { toast('There is no sample for that voice.'); return; }
    const a = new Audio(src); VO.playing = a; a.onended = a.onerror = () => { if (VO.playing === a) { VO.playing = null; renderGen(); } };
    renderGen(); a.play().catch(() => { VO.playing = null; renderGen(); toast('The sample could not be played.'); });
  }
  async function voMake(confirmed) {
    const text = VO.text.trim(), v = VO.voice.split(':'); if (!text) { toast('Type the script first.'); return; }
    if (!v[0]) { toast('Pick a voice.'); return; }
    const tg = parseFloat(VO.target) > 0 ? parseFloat(VO.target) : 0, said = voSay(text);
    // a Higgsfield voice takes no pace, so a length is fitted afterwards
    const body = Object.assign({ text: said, voice_type: v[1], voice_id: v[2], engine: VO.eng }, VO.eng !== 'v2' ? { stability: VO.stab, similarity: VO.sim } : {});
    try {
      if (!confirmed) {
        VO.busy = 'Asking Higgsfield for the price…'; VO.t0 = Date.now(); renderGen();
        const q = await api('/api/voice/cost', Object.assign({ id: uid() + 'vo' }, body)); VO.busy = '';
        if (q.error) { toast(q.error); renderGen(); return; }
        VO.quote = q.credits; renderGen(); return;
      }
      VO.quote = null; VO.busy = 'Making the voiceover…'; VO.t0 = Date.now(); renderGen();
      const r = await api('/api/voice/make', Object.assign({ id: uid() + 'vo' }, body));
      if (r.error) throw new Error(r.error);
      const blob = await (await fetch('/_animate/' + r.file)).blob(), ext = r.file.split('.').pop();
      const name = 'Voiceover ' + (((VO.list.hf || []).find(x => x.id === v[2]) || {}).name || 'Higgsfield') + ' ' + uid().slice(0, 3);
      await addFiles([new File([blob], name + '.' + ext, { type: ext === 'wav' ? 'audio/wav' : 'audio/mpeg' })], 'audio');
      const m = Object.values(media).filter(x => x.kind === 'audio' && x.name === name).pop();
      if (!m) throw new Error('the audio could not be read');
      addAudio(m.id, 'sfx');
      const a = P.audio[P.audio.length - 1];
      Object.assign(a, { capOn: true, cap: voCap(text), capN: '2', capStyle: 'plain', capSize: 'M', capCase: 'caps', capHi: true });
      let msg = 'The voiceover is on the Sound track, with captions.';
      if (tg) {                                            // land on the asked length exactly, within what still sounds natural
        a.rate = clamp(m.dur / tg, RATE[0], RATE[1]); a.dur = m.dur / a.rate;
        msg = Math.abs(a.dur - tg) < .05 ? 'The voiceover is exactly ' + tg + ' s (' + Math.round(a.rate * 100) + '% speed).' : 'The voice took ' + m.dur.toFixed(1) + ' s; the closest natural fit is ' + a.dur.toFixed(1) + ' s. Edit the script to reach ' + tg + ' s.';
      }
      VO.busy = ''; save(); renderAll(); toast(msg);
    } catch (e) { VO.busy = ''; renderGen(); toast('The voiceover could not be made (' + e.message + ').'); }
  }
  // THE LEFT RAIL IS WHAT CAN BE ADDED, and nothing else (2026-11-13 redesign, after CAS's
  // "Add a component"): uploads and the library as tiles, text and callouts as specimen tiles,
  // the two generators folded away. What is set once for the whole video (the wordmark, the
  // collaboration logo, the logo colour) moved to the right rail's Whole video (docHtml).
  // LISTEN TO A FILE IN THE LIBRARY (2026-11-17): one player, outside the timeline's audio graph,
  // so it never reaches an export. Playing the video, or removing the file, stops it.
  let hear = null;                  // { id, el }
  function hearStop() { if (hear) { hear.el.pause(); hear = null; return true; } return false; }
  function hearToggle(id) {
    const same = hear && hear.id === id; hearStop();
    if (!same && media[id]) {
      if (playing) pause();
      if (!see(media[id], () => { if (!hear && !playing) hearToggle(id); })) return;
      const el = new Audio(media[id].url); hear = { id, el };
      el.addEventListener('ended', () => { if (hear && hear.el === el) { hear = null; renderLib(); } });
      const p = el.play(); if (p && p.catch) p.catch(() => {});
    }
    renderLib();
  }
  // ── THE LIBRARY, ORGANISED (2026-11-17, by request: "how should I know which is which") ──
  // Search, filters, stars, folders, a name of your own, and a grid or list view. What a person
  // adds to a file (star, folder) lives in localStorage beside the project, keyed by the file's
  // id; a new name is written to the file's own record, so the timeline shows it too. Folders are
  // one list shared by Media, Audio and Graphics. The search and filter are per tab, per session.
  const LIBKEY = 'provident-video-lib';
  const LIB = Object.assign({ meta: {}, folders: [], view: 'grid' }, (() => { try { return JSON.parse(WS.getItem(LIBKEY)) || {}; } catch (e) { return {}; } })());
  const libSave = () => { try { WS.setItem(LIBKEY, JSON.stringify(LIB)); } catch (e) {} };
  const lm = id => LIB.meta[id] || {};
  const lset = (id, k, v) => { const o = LIB.meta[id] = LIB.meta[id] || {}; if (v) o[k] = v; else delete o[k]; if (!Object.keys(o).length) delete LIB.meta[id]; libSave(); };
  const LQ = { media: { q: '', f: 'all', dir: '' }, audio: { q: '', f: 'all', dir: '' }, logos: { q: '', f: 'all', dir: '' } };
  const LKIND = { media: ['video', 'image'], audio: ['audio'], logos: ['logo', 'image'] };
  const LNAME = { media: 'Your media', audio: 'Your audio', logos: 'Your mographs' };
  const libUses = (key, id) => (key === 'media' ? P.clips : key === 'audio' ? P.audio : P.logos).filter(x => x.mid === id).length;
  // MOTION GRAPHICS (2026-11-26, by request): the Graphics track takes videos too. A video added
  // from this tab (or dropped on the track) is marked `gfx` and lists here, not under Media; any
  // video placed on the track lists here as well.
  const libAll = (key, M) => M.filter(m => key === 'logos' ? m.kind === 'logo' || ((m.kind === 'image' || m.kind === 'video') && (m.gfx || P.logos.some(l => l.mid === m.id)))   // a photo shows here only once it is placed as one
    : key === 'media' && m.gfx ? false : LKIND[key].indexOf(m.kind) >= 0);
  // SORT (2026-11-26, by request): newest, oldest, name, length; kept per computer with the library's view
  const SORTS = [['new', 'Newest first'], ['old', 'Oldest first'], ['az', 'Name A–Z'], ['za', 'Name Z–A'], ['long', 'Longest first'], ['short', 'Shortest first']];
  const byName = (a, b) => String(a.name).localeCompare(String(b.name), undefined, { numeric: true, sensitivity: 'base' });
  function libSort(list) {
    const k = LIB.sort || 'new', at = m => m.at || 0, len = m => m.kind === 'image' || m.kind === 'logo' ? 0 : (m.dur || 0);
    const f = { new: (a, b) => at(b) - at(a) || byName(a, b), old: (a, b) => at(a) - at(b) || byName(a, b), az: byName, za: (a, b) => byName(b, a),
      long: (a, b) => len(b) - len(a) || byName(a, b), short: (a, b) => len(a) - len(b) || byName(a, b) }[k] || null;
    return f ? list.slice().sort(f) : list;
  }
  function libPick(key, M) {
    const st = LQ[key], q = st.q.trim().toLowerCase();
    return libSort(libAll(key, M)).filter(m => {
      const x = lm(m.id), u = libUses(key, m.id);
      if (q && String(m.name).toLowerCase().indexOf(q) < 0 && String(x.dir || '').toLowerCase().indexOf(q) < 0) return false;
      if (st.dir === '~' ? x.dir : st.dir && x.dir !== st.dir) return false;
      return st.f === 'star' ? !!x.star : st.f === 'used' ? u > 0 : st.f === 'free' ? !u : st.f === 'video' ? m.kind === 'video' : st.f === 'photo' ? m.kind === 'image' : true;
    });
  }
  const libM = () => { const used = P.casBg && !P.casBg.all ? JSON.stringify([P.clips, P.audio, P.logos]) : ''; return Object.values(media).filter(ownV).filter(m => !m.pv).filter(m => !used || (P.casBg.media || []).indexOf(m.id) >= 0 || used.indexOf(m.id) >= 0); };
  const sBtn = (id, cls) => { const on = !!lm(id).star; return '<span class="vs-st' + (cls || '') + '" role="button" tabindex="0" data-star="' + id + '"' + (on ? ' data-on="1"' : '') + ' aria-pressed="' + on + '" aria-label="' + (on ? 'Remove the star' : 'Star') + '" title="' + (on ? 'Starred' : 'Star') + '">' + sico('star') + '</span>'; };
  const mBtn = id => '<span class="vs-mo" role="button" tabindex="0" data-more="' + id + '" aria-haspopup="menu" aria-label="Rename, move or remove" title="Rename, move or remove">' + sico('more') + '</span>';
  function libList(key, M) {
    const v = libPick(key, M), all = libAll(key, M).length, st = LQ[key];
    if (!all) return '<div class="vs-none"><b>Nothing here yet</b>' + (key === 'media' ? 'Videos and photos you upload stay in this list, ready to add again.' : key === 'audio' ? 'Upload a track or a voiceover, or make one above.' : 'Upload one, or drop an image on the video.') + '</div>';
    if (!v.length) return '<div class="vs-none"><b>No file matches</b>' + (st.q.trim() ? 'Nothing is named “' + esc(st.q.trim()) + '”' + (st.f !== 'all' || st.dir ? ' in this view.' : '.') : 'Nothing fits this filter or folder.') + '<button class="vs-link" data-libclear="1">Show every file</button></div>';
    const dirTag = m => { const d = lm(m.id).dir; return d && !st.dir ? '<span class="vs-dir">' + sico('folder') + esc(d) + '</span>' : ''; };
    const usedTxt = u => u ? 'In video' + (u > 1 ? ' ×' + u : '') : '';
    if (key === 'audio') return v.map(m => { const u = libUses(key, m.id), on = hear && hear.id === m.id; return (
      '<div class="vs-arow"' + (on ? ' data-on="1"' : '') + '><button class="mk" data-hear="' + m.id + '" aria-pressed="' + on + '" aria-label="' + (on ? 'Stop ' : 'Play ') + esc(nmOf(m)) + '" title="' + (on ? 'Stop' : 'Listen') + '">' + ico(on ? 'pause' : 'play_arrow') + '</button>' +
      '<div class="n"><b title="' + esc(nmOf(m)) + '">' + esc(nmOf(m)) + '</b>' + dirTag(m) + '</div>' +
      '<div class="a"><s' + (u ? ' title="On the timeline' + (u > 1 ? ' ' + u + ' times' : '') + '"' : '') + '>' + fmt(m.dur).slice(0, -3) + (u ? ' · used' + (u > 1 ? ' ×' + u : '') : '') + '</s><button class="vs-mini" data-addaudio="' + m.id + '" data-trk="music" title="Add as the music bed, from the start">Music</button><button class="vs-mini" data-addaudio="' + m.id + '" data-trk="sfx" title="Add as a sound at the playhead">Sound</button></div>' +
      '<span class="vs-rt">' + sBtn(m.id) + mBtn(m.id) + '</span></div>'); }).join('');
    const add = key === 'media' ? 'data-addclip' : 'data-addlogo', tip = key === 'media' ? 'Click to add it to the end of the video track.' : 'Click to place it at the playhead.';
    // on Google Drive or only on this computer, once the video is linked to an ad set (the Drive link)
    const gd = m => P.drive && P.drive.set ? '<span class="vs-gd" data-s="' + (m.gid ? 'on' : 'off') + '" title="' + (m.gid ? 'In ' + esc(P.drive.set.name) + ' › Video › Assets on Google Drive' : 'Only on this computer until the Drive link uploads it') + '"></span>' : '';
    const bg = m => "background-image:url('" + mpThumb(m) + "')", kindTxt = m => m.kind === 'video' ? fmt(m.dur) : key === 'media' ? 'Photo' : '';
    if (key === 'media' && LIB.view === 'list') return '<div class="vs-ml">' + v.map(m => { const u = libUses(key, m.id); return (
      '<button class="vs-mr" ' + add + '="' + m.id + '" title="' + esc(nmOf(m)) + '. ' + tip + '"><i data-th="' + m.id + '" style="' + bg(m) + '"></i><span class="n"><b>' + esc(nmOf(m)) + '</b><s>' + [m.kind === 'video' ? 'Video · ' + fmt(m.dur).slice(0, -3) : 'Photo', usedTxt(u), lm(m.id).dir && !st.dir ? esc(lm(m.id).dir) : ''].filter(Boolean).join(' · ') + '</s></span>' +
      '<span class="vs-rt">' + sBtn(m.id) + mBtn(m.id) + '</span></button>'); }).join('') + '</div>';
    return '<div class="vs-grid"' + (key === 'media' ? ' data-m="1"' : '') + '>' + v.map(m => { const u = libUses(key, m.id), k = kindTxt(m); return (
      '<button class="vs-t" data-pic="' + (key === 'media' ? '1' : 'fit') + '" ' + add + '="' + m.id + '" title="' + esc(nmOf(m)) + '. ' + tip + '"><i data-th="' + m.id + '" style="' + bg(m) + '">' +
      (u && key === 'media' ? '<q>' + usedTxt(u) + '</q>' : '') + (k ? '<s>' + k + '</s>' : '') + '<em>' + ico('add') + '</em>' + sBtn(m.id) + mBtn(m.id) + gd(m) + '</i><b>' + esc(nmOf(m)) + '</b>' + dirTag(m) + '</button>'); }).join('') + '</div>';
  }
  function libSec(key, M) {
    const st = LQ[key], all = libAll(key, M), n = libPick(key, M).length;
    const chip = (f, label) => '<button class="vs-fc" data-libf="' + f + '" aria-pressed="' + (st.f === f) + '">' + label + '</button>';
    const dirs = dirsHere(), inDir = st.dir && st.dir !== '~';
    const tools = !all.length ? '' :
      '<div class="vs-lt"><label class="vs-q">' + sico('search') + '<input class="p-in" type="search" id="libQ" placeholder="Search by name" aria-label="Search ' + LNAME[key].toLowerCase() + '" value="' + esc(st.q) + '"></label>' +
        (key === 'media' ? '<span class="vs-vw" role="group" aria-label="View"><button data-libview="grid" aria-pressed="' + (LIB.view !== 'list') + '" title="Grid" aria-label="Grid view">' + sico('grid') + '</button><button data-libview="list" aria-pressed="' + (LIB.view === 'list') + '" title="List" aria-label="List view">' + sico('list') + '</button></span>' : '') + '</div>' +
      '<div class="vs-fl">' + chip('all', 'All') + chip('star', 'Starred') + chip('used', 'In video') + chip('free', 'Not used') + (key === 'media' ? chip('video', 'Videos') + chip('photo', 'Photos') : '') + '</div>' +
      '<div class="vs-lt"><select class="p-in" id="libDir" aria-label="Folder"><option value="">All folders</option><option value="~"' + (st.dir === '~' ? ' selected' : '') + '>Not in a folder</option>' +
        dirs.map(d => '<option value="' + esc(d) + '"' + (st.dir === d ? ' selected' : '') + '>' + esc(d) + '</option>').join('') + '</select>' +
        (inDir ? '<button class="vs-sq" data-dirren="1" title="Rename this folder" aria-label="Rename this folder">' + sico('edit') + '</button><button class="vs-sq" data-dirdel="1" title="Delete this folder. Its files stay in the library." aria-label="Delete this folder">' + ico('delete') + '</button>' : '') +
        '<button class="vs-sq" data-dirnew="1" title="New folder" aria-label="New folder">' + sico('folder_add') + '</button></div>' +
      '<div class="vs-lt"><select class="p-in" id="libSort" aria-label="Sort by" title="Sort the library">' + SORTS.map(o => '<option value="' + o[0] + '"' + ((LIB.sort || 'new') === o[0] ? ' selected' : '') + '>' + o[1] + '</option>').join('') + '</select></div>';
    return '<div class="vs-sec">' + '<div class="vs-h"><b>' + LNAME[key] + '</b><s id="libN">' + libCount(n, all.length) + '</s></div>' + tools +
      '<div id="libList">' + libList(key, M) + '</div></div>';
  }
  const libCount = (n, all) => !all ? '' : n === all ? all + (all === 1 ? ' file' : ' files') : n + ' of ' + all;
  const libKey = () => tab === 'media' || tab === 'audio' ? tab : 'logos';
  function libRefresh() {                     // the list and its count only, so the search field keeps its caret
    const key = libKey(), M = libM(), box = $('#libList'), n = $('#libN');
    if (!box) return renderLib();
    box.innerHTML = libList(key, M); if (n) n.textContent = libCount(libPick(key, M).length, libAll(key, M).length);
  }
  const dbRec = r => ({ id: r.id, at: r.at || Date.now(), pid: ownV(r) ? P.id : r.pid, kind: r.kind, name: r.name, blob: r.blob, type: r.blob ? undefined : r.type, dur: r.dur, w: r.w, h: r.h, poster: r.poster, peaks: r.peaks, cuts: r.cuts, cutsV: r.cutsV, stripU: r.stripU, stripM: r.stripM, gfx: r.gfx, cm: r.cm, gid: r.gid, gname: r.gname, words: r.words, job: r.job, pv: r.pv });
  async function libRename(id) {
    const m = media[id]; if (!m) return;
    const v = await ask('Rename', 'A name you will recognise. It shows here and on the timeline.', 'Rename', m.name);
    const name = v && String(v).trim().slice(0, 80); if (!name || name === m.name) return;
    m.name = name; DB.put(dbRec(m)); renderAll();
  }
  // folders are one list on this Mac; a video shows those holding its files, and any with nothing in them yet
  const dirMade = new Set();
  function dirsHere() {
    const here = {}, any = {}; Object.keys(LIB.meta).forEach(id => { const d = LIB.meta[id].dir; if (d) { any[d] = 1; if (ownV(media[id])) here[d] = 1; } });
    return LIB.folders.filter(d => here[d] || !any[d] || dirMade.has(d));
  }
  async function dirNew(forId) {
    const v = await ask('New folder', forId ? 'The file moves into it.' : 'Folders are shared by Media, Audio and Graphics.', 'Create', '');
    const name = v && String(v).trim().slice(0, 40); if (!name || name === '~') return;
    dirMade.add(name); if (LIB.folders.indexOf(name) < 0) { LIB.folders.push(name); LIB.folders.sort((a, b) => a.localeCompare(b)); }
    if (forId) lset(forId, 'dir', name); else { LQ[libKey()].dir = name; libSave(); }
    renderLib();
  }
  async function dirRename() {
    const st = LQ[libKey()], old = st.dir, v = await ask('Rename folder', 'Its files stay in it.', 'Rename', old);
    const name = v && String(v).trim().slice(0, 40); if (!name || name === old || name === '~' || LIB.folders.indexOf(name) >= 0) return;
    LIB.folders = LIB.folders.map(d => d === old ? name : d).sort((a, b) => a.localeCompare(b));
    Object.keys(LIB.meta).forEach(id => { if (LIB.meta[id].dir === old) LIB.meta[id].dir = name; });
    Object.keys(LQ).forEach(k => { if (LQ[k].dir === old) LQ[k].dir = name; }); libSave(); renderLib();
  }
  async function dirDelete() {
    const st = LQ[libKey()], old = st.dir;
    if (!(await ask('Delete the folder “' + old + '”?', 'Its files stay in the library, outside any folder.', 'Delete folder'))) return;
    LIB.folders = LIB.folders.filter(d => d !== old);
    Object.keys(LIB.meta).forEach(id => { if (LIB.meta[id].dir === old) lset(id, 'dir', ''); });
    Object.keys(LQ).forEach(k => { if (LQ[k].dir === old) LQ[k].dir = ''; }); libSave(); renderLib();
  }
  // the per-file menu: one popover, filled when it opens
  const lmenu = document.createElement('div'); lmenu.className = 'vs-pop vs-menu'; lmenu.id = 'libMenu'; lmenu.setAttribute('popover', ''); lmenu.setAttribute('role', 'menu'); document.body.appendChild(lmenu);
  function libMenu(id, btn) {
    const m = media[id]; if (!m) return; const x = lm(id);
    const it = (attr, label, icon, on) => '<button role="menuitem" ' + attr + (on ? ' data-on="1"' : '') + '>' + icon + '<span>' + label + '</span></button>';
    lmenu.dataset.id = id;
    lmenu.innerHTML = '<b title="' + esc(nmOf(m)) + '">' + esc(nmOf(m)) + '</b>' + it('data-mrename="1"', 'Rename', sico('edit')) + it('data-mstar="1"', x.star ? 'Remove the star' : 'Star', sico('star')) +
      '<s>Move to</s>' + it('data-mdir=""', 'No folder', sico('folder'), !x.dir) + dirsHere().map(d => it('data-mdir="' + esc(d) + '"', esc(d), sico('folder'), x.dir === d)).join('') + it('data-mdirnew="1"', 'New folder', sico('folder_add')) +
      '<hr>' + it('data-mremove="1"', 'Remove from the library', ico('delete'));
    try { lmenu.showPopover(); } catch (e) { return; }
    const r = btn.getBoundingClientRect(), w = lmenu.offsetWidth, hh = lmenu.offsetHeight;
    lmenu.style.left = clamp(r.left, 8, innerWidth - w - 8) + 'px'; lmenu.style.top = clamp(r.bottom + 6, 8, Math.max(8, innerHeight - hh - 8)) + 'px';
    const f = lmenu.querySelector('button'); if (f) f.focus();
  }
  lmenu.addEventListener('click', e => {
    const b = e.target.closest('button'), id = lmenu.dataset.id; if (!b) return;
    try { lmenu.hidePopover(); } catch (er) {}
    if (b.dataset.mrename) libRename(id);
    else if (b.dataset.mstar) { lset(id, 'star', lm(id).star ? 0 : 1); renderLib(); }
    else if (b.dataset.mdirnew) dirNew(id);
    else if (b.dataset.mremove) removeMedia(id);
    else if ('mdir' in b.dataset) { lset(id, 'dir', b.dataset.mdir); renderLib(); }
  });
  lmenu.addEventListener('keydown', e => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    const bs = [...lmenu.querySelectorAll('button')], i = bs.indexOf(document.activeElement); e.preventDefault();
    bs[(i + (e.key === 'ArrowDown' ? 1 : bs.length - 1)) % bs.length].focus();
  });
  function renderLib() {
    $('#tabs').querySelectorAll('button').forEach(b => { const on = b.dataset.tab === tab; if (on) b.dataset.on = '1'; else delete b.dataset.on; b.setAttribute('aria-selected', on); });
    // A VIDEO CAS STARTED (Edit in CASV) is a fresh canvas: the library shows only what this video
    // brought or uses, so nothing from earlier sessions is in the way; one click shows everything.
    const M = libM(); let h = '';
    const count = c => c ? c + (c === 1 ? ' file' : ' files') : '';
    const drop = (want, label, sub) => '<button class="vs-drop" data-up="' + want + '">' + ico('upload') + '<span>' + label + '</span><s>' + sub + '</s></button>';
    const rm = id => '<span class="vs-x" data-rm="' + id + '" title="Remove from the library and the timeline">' + ico('close') + '</span>';
    const none = (t, body) => '<div class="vs-none"><b>' + t + '</b>' + body + '</div>';
    if (tab === 'media' || tab === 'audio' || tab === 'logos') h += driveSec();
    if (tab === 'media' || tab === 'audio') {
      h += '<div class="vs-sec">' + (tab === 'media' ? drop('media', 'Drop video or photos', 'MP4, MOV, WebM, JPG or PNG') + '<div class="vs-srcs"><button class="vs-src" data-hf="1" title="Browse the videos you made on Higgsfield and import them">' + ico('movie') + 'Higgsfield</button><button class="vs-src" data-pdf="1" title="Take the photos out of a brochure PDF, keep the ones you pick on Drive, and expand them with Firefly">' + ico('image') + 'From a PDF</button></div>' : drop('audio', 'Drop music or sound', 'MP3, WAV or M4A') + '<div class="vs-srcs"><button class="vs-src" data-mk="vo" title="Make a voiceover or music in Voice & music, on the right">' + ico('graphic_eq') + 'Make voice or music</button></div>') + '</div>';
      h += libSec(tab, M) + (tab === 'media' && P.casBg ? '<div class="vs-sec"><button class="vs-mini" data-liball="1">' + (P.casBg.all ? 'Show only this video\'s media' : 'Show everything in the library') + '</button></div>' : '');
    } else if (tab === 'text') {
      // each tile is a specimen of what it adds, in the chrome's ink; the full description is its tooltip
      const tile = (attr, o) => '<button class="vs-t" ' + attr + '="' + o[0] + '" title="' + o[2] + '"><i>' + o[3] + '</i><b>' + o[1] + '</b></button>';
      // ONE LIBRARY (2026-12-23, by request: "they look like theyre from different library"): texts, the end card and
      // the CAS components under one head, one tile, one specimen style. The Headline text preset left the tiles (the
      // component is the one Headline); videos and the Assistant that use it keep it.
      const pre = [
        ['data-addtext', 'full', 'Three lines', 'Three lines: an eyebrow, a headline and a line under it', '<span class="vs-m"><small>LAUNCH</small><em>Skyline</em><u class="t" style="width:34px"></u></span>'],
        ['data-addtext', 'centre', 'Centred', 'Centred: a large headline in the middle, revealed line by line', '<span class="vs-m" data-a="c"><u style="width:40px"></u><u style="width:26px"></u></span>'],
        ['data-addtext', 'number', 'Big number', 'Big number: a large figure under an eyebrow, word by word', '<span class="vs-m"><small>HOMES</small><em>73</em></span>'],
        ['data-addtext', 'caption', 'Caption', 'Caption: a small line that fades in', '<span class="vs-m"><q>Now selling</q></span>'],
        // Measure, Count up and Outline box left the library (2026-11-27, by request); ones already on a video still play
        ['data-addcall', 'cta', 'End card', 'End card: a frosted panel at the end with your message, a button and the wordmark', '<span class="vs-m" data-a="c"><span class="k"><u style="width:26px"></u><u class="t" style="width:18px"></u><b></b></span></span>']
      ];
      const grp = (name, list) => '<div class="vs-cg"><s>' + name + '</s><div class="vs-grid">' + list.join('') + '</div></div>';
      h += '<div class="vs-sec vs-tx">' + H('Add text', 'at the playhead') + (alOld() || alHands() ? '<div class="vs-tidy"><span>' + (alOld() ? 'Some items here do not see each other.' : 'Some texts are placed by hand.') + '</span><button class="p-ghost p-sm" data-altidy="1" title="Lay everything out automatically so nothing overlaps. ⌘Z undoes it.">Tidy layout</button></div>' : '') +
        grp('Ready made', pre.map(o => tile(o[0], o.slice(1)))) +
        (CK ? COMP_GROUPS.map(gp => grp(gp[0], gp[1].map(ty => tile('data-addcomp', [ty, COMP_TL[ty], COMP_TL[ty] + ': ' + COMP_TIP[ty] + '. ' + CK.VOPT[ty].length + (CK.VOPT[ty].length === 1 ? ' style' : ' styles') + ', S to XL.', COMP_SPEC[ty]])))).join('') : '') + '</div>';
    } else {
      h += '<div class="vs-sec">' + drop('logo', 'Drop a mograph or logo', 'Video, PNG or SVG · WebM keeps transparency') +
        (CMW ? cmWaitHtml() : '<button class="vs-link" data-cm="1" title="Paste a Claude Motion link; CASV adds its export by itself">Or bring one from Claude Motion</button>') + '</div>';
      h += libSec('logos', M);
      h += '<div class="vs-sec"><button class="vs-link" data-go="doc" title="The Provident wordmark and the collaboration logo are set once for the whole video">The wordmark and partner logo are in Brand</button></div>';
    }
    $('#lib').innerHTML = h;
  }
  // THE RIGHT RAIL'S "WHOLE VIDEO": what is set once (CAS's Layout column). Comments from CAS
  // first when the video has been sent, then the wordmark, the collaboration logo, the logo colour.
  function qrPosHtml(b) {
    return '<div class="vs-f"><label>Position</label><div class="vs-seg">' + [['bl', 'Bottom left'], ['br', 'Bottom right'], ['tr', 'Top right']].map(o => { const off = o[0] === 'tr' && !qrTopOk(), cur = b.qrPos === 'tr' && !qrTopOk() ? 'bl' : b.qrPos || 'bl';
      return '<button data-bk="qrPos" data-bv="' + o[0] + '"' + (cur === o[0] ? ' data-on="1"' : '') + (off ? ' disabled title="Top right shares the wordmark\'s row: show the wordmark at the top left first"' : '') + '>' + o[1] + '</button>'; }).join('') + '</div></div>';
  }
  // the Look block: Provident | Unbranded, and while Unbranded CAS's strip in the rail: Colour, Type, Shape
  function lookHtml() {
    if (!CK) return '';
    const on = lookOn(), L = Object.assign({}, CK.LOOK_DEF, P.look || {});
    let h = '<div class="vs-sec">' + H('Look', on ? 'Unbranded' : 'Provident') +
      '<div class="vs-seg" role="radiogroup" aria-label="Look">' + [['0', 'Provident', 'The Provident brand: wordmark, QR code, Google Sans Flex'], ['1', 'Unbranded', 'No Provident branding: your own colours and fonts, no wordmark or QR code']].map(o =>
        '<button data-look="' + o[0] + '" title="' + o[2] + '" role="radio" aria-checked="' + ((on ? '1' : '0') === o[0]) + '"' + ((on ? '1' : '0') === o[0] ? ' data-on="1"' : '') + '>' + o[1] + '</button>').join('') + '</div>';
    if (!on) return h + '</div>';
    const ROLE_TIP = ['Headlines, body and labels', 'Highlights, the end card\'s rule, captions\' spoken word', 'The button\'s fill (components)', 'Chip and tag outlines', 'Every wash behind the copy'];
    const cr = (a, b) => { const v = CK.contrast(a, b); return '<i class="vs-lkcr"' + (v >= 4.5 ? ' data-ok="1"' : '') + ' title="' + v.toFixed(1) + ':1 on the scrim">' + v.toFixed(1) + '</i>'; };
    h += '<div class="vs-lkpal">' + CK.ROLES.map((r, i) => '<div class="vs-lksw" title="' + ROLE_TIP[i] + '"><label style="background:' + L.pal[i] + '"><input type="color" data-lkc="' + i + '" value="' + L.pal[i].toLowerCase() + '" aria-label="' + r + ' colour"></label>' +
      '<button class="vs-lklk" data-lklock="' + i + '"' + (L.lock[i] ? ' data-on="1"' : '') + ' title="' + (L.lock[i] ? 'Locked: kept when the colours change' : 'Lock this colour') + '" aria-pressed="' + !!L.lock[i] + '">' + ico(L.lock[i] ? 'lock' : 'lock_open') + '</button>' +
      '<b>' + r + '</b><s>' + L.pal[i].toUpperCase() + '</s>' + (i < 2 ? cr(L.pal[i], L.pal[4]) : '') + '</div>').join('') + '</div>' +
      '<div class="vs-acts"><button class="p-ghost p-sm" data-lkphoto="1" title="Read the colours from the picture under the playhead">From the picture</button><button class="p-ghost p-sm" data-lkgen="1" title="A new palette (locked colours stay)">Shuffle</button></div>' +
      '<div class="vs-row"><span>Tone</span><div class="vs-seg">' + [['d', 'Light on dark'], ['l', 'Dark on light']].map(o => '<button data-lktone="' + o[0] + '"' + (L.tone === o[0] ? ' data-on="1"' : '') + '>' + o[1] + '</button>').join('') + '</div></div>' +
      '<datalist id="lkFonts">' + lookFontOpts() + '</datalist>' +
      [['H', 'Headline font'], ['B', 'Body font']].map(f => '<div class="vs-f"><label for="lkF' + f[0] + '">' + f[1] + '</label><input class="p-in" id="lkF' + f[0] + '" data-lkf="' + f[0] + '" list="lkFonts" value="' + esc(L['f' + f[0]]) + '" placeholder="Search Google Fonts" spellcheck="false" autocomplete="off" style="font-family:\'' + esc(L['f' + f[0]]) + '\',var(--ps-font)"></div>').join('') +
      rng('lk', 'trk', 'Eyebrow spacing', +L.trk || 0, 0, 30, '') +
      rng('lk', 'rad', 'Corners', +L.rad || 0, 0, 64, 'px') + rng('lk', 'blur', 'Glass blur', +L.blur || 0, 0, 40, 'px') + rng('lk', 'gop', 'Glass fill', +L.gop || 0, 0, 40, '%');
    return h + '</div>';
  }
  // BRAND STANDS BESIDE THE PLAY BAR (2026-12-23, by request: "i want the options to reveal here when this is
  // toggled"): there its options open in #brp, above the button, and the settings keep what they were showing.
  // casv-brand.js says when there is room (data-casv-side); with none, Brand is the settings' tab as before.
  const brOut = () => { const r = document.documentElement.dataset; return !!r.casvSide && (r.page === 'edit' || r.page === 'script'); };
  let brOpen = false;
  function brShow(open) { brOpen = open; if (open && AI.open) aiShow(false); paintBrp(); }
  function paintBrp() {
    const w = $('#brp'), on = brOpen && brOut(), el = $('#brpIn'); w.hidden = !on; if (!on) { el.innerHTML = ''; return; }
    const y = el.scrollTop; el.innerHTML = brandHtml(); el.scrollTop = y;
  }
  const noneSel = () => '<div class="vs-sec"><div class="vs-none"><b>Nothing selected</b>Click a clip, a text, a graphic or a sound on the timeline, or anything on the picture, to edit it here.<div class="vs-qa"><button class="p-ghost p-sm" data-ltab="media">Add footage</button><button class="p-ghost p-sm" data-ltab="text">Add text</button><button class="p-ghost p-sm" data-ltab="graphics">Add a graphic</button><button class="p-ghost p-sm" data-go2="doc">Logos and QR code</button></div></div></div>';
  function docHtml() {
    const g = G(), out = brOut(), more = casNotesHtml() + scriptHtml();
    return '<div class="vs-cap"><b>' + (out ? 'Whole video' : 'Brand') + '</b><s>' + g.name + (total() ? ' · ' + fmt(total()) : '') + '</s></div>' + more +
      lookHtml() + (out ? noneSel() : brandHtml());
  }
  function brandHtml() {
    const b = P.brand, lib = devLib();
    const seg = (k, opts, cls) => '<div class="vs-seg' + (cls ? ' ' + cls : '') + '">' + opts.map(o => '<button data-bk="' + k + '" data-bv="' + o[0] + '"' + (String(b[k]) === String(o[0]) ? ' data-on="1"' : '') + '>' + o[1] + '</button>').join('') + '</div>';
    const row = (label, body) => '<div class="vs-row"><span>' + label + '</span>' + body + '</div>';
    const lk = lookOn();
    return (lk ? '' :
      '<div class="vs-sec">' + H('Provident wordmark') + row('Show', seg('on', [[true, 'Shown'], [false, 'Hidden']], 's')) +
        (b.on ? row('Align', seg('align', [['left', 'Left'], ['centre', 'Centre']])) + row('Position', seg('vpos', [['top', 'Top'], ['bottom', 'Bottom']])) +
          row('Colour', seg('ink', [['white', 'White'], ['navy', 'Navy']])) +
          rng('b', 'scale', 'Size', b.scale, 60, 200, '%') + rng('b', 'wash', 'Wash behind it', b.wash, 0, 100, '%') : '') + '</div>' +
      '<div class="vs-sec">' + H('Collaboration logo', b.partner ? esc(b.partner.name) : 'None') + '<div class="vs-grid">' +
        '<button class="vs-t" data-partner=""' + (!b.partner ? ' data-on="1"' : '') + ' title="No collaboration logo"><i><span class="vs-m" data-a="c"><u class="t" style="width:14px"></u></span></i><b>None</b></button>' +
        lib.map(l => '<button class="vs-t" data-partner="' + esc(l.id) + '" title="' + esc(l.name) + '"' + (b.partner && b.partner.id === l.id ? ' data-on="1"' : '') + '><i><u style="-webkit-mask-image:url(\'' + l.u + '\');mask-image:url(\'' + l.u + '\')"></u></i><b>' + esc(l.name) + '</b>' + (l.own ? '<span class="vs-x" data-rmdev="' + esc(l.id) + '" title="Remove from this computer">' + ico('close') + '</span>' : '') + '</button>').join('') +
        '<button class="vs-t" data-up="partner" title="Add a developer logo from this computer"><i>' + ico('add') + '</i><b>Add a logo</b></button></div>' +
        (b.partner ? rng('b', 'pScale', 'Size', b.pScale, 60, 160, '%') : '') +
        '</div>' +
      '<div class="vs-sec">' + H('QR code', admOn() ? 'ADM & CN' : b.qr ? esc(b.qr.name) : 'None') +
        row('Print', '<div class="vs-seg">' + [['qr', 'QR code', 'The project\'s QR code'], ['adm', 'ADM &amp; CN', 'The ADM permit and CN number, in place of the QR code']].map(o => '<button data-bk="qrMode" data-bv="' + o[0] + '" title="' + o[2] + '"' + ((b.qrMode || 'qr') === o[0] ? ' data-on="1"' : '') + '>' + o[1] + '</button>').join('') + '</div>') +
        (admOn() ? '<div class="vs-f"><label for="admIn">ADM<s>Permit number</s></label><input class="p-in" id="admIn" data-adm="1" inputmode="numeric" placeholder="Permit number" value="' + esc(b.adm || '') + '" spellcheck="false" autocomplete="off" aria-label="ADM permit number"></div>' +
            row('CN', '<span class="vs-cn" title="The company licence, the same on every video">' + CN_NO + '</span>') + qrPosHtml(b) :
        b.qr ? qrPosHtml(b) +
            rng('b', 'qrScale', 'Size', b.qrScale || 100, 60, 160, '%') +
            '<div class="vs-acts"><button class="p-ghost p-sm" data-qrrm="1">Remove</button><button class="p-ghost p-sm" data-up="qr">Replace</button></div>'
          : '<div class="vs-acts"><button class="p-btn p-sm" data-up="qr">Upload a QR code</button></div>') +
        '</div>') +
      '<div class="vs-sec">' + H('Logo colour') + seg('tint', [['match', 'Match wordmark'], ['orig', 'Original']]) +
        '</div>';
  }
  function rng(scope, k, label, v, min, max, unit, step) {
    return '<div class="vs-f"><label>' + label + ' <s data-out="' + k + '">' + v + (unit || '') + '</s></label><input type="range" class="p-range" data-' + scope + 'r="' + k + '" data-unit="' + (unit || '') + '" min="' + min + '" max="' + max + '" step="' + (step || 1) + '" value="' + v + '"></div>';
  }
  let upWant = 'media';
  function pickFiles(want) {
    upWant = want; const fi = $('#fileIn');
    fi.accept = want === 'media' ? 'video/*,image/*,.mov' : want === 'audio' ? 'audio/*' : want === 'script' ? '.md,.markdown,text/markdown,.pdf,application/pdf' : want === 'logo' ? 'image/*,video/*,.mov,.webm' : 'image/*';
    fi.multiple = want !== 'partner' && want !== 'qr'; fi.value = ''; fi.click();
  }
  // the wordmark, collaboration logo and logo colour controls, wherever they are drawn
  function brandClick(e) {
    const q = a => e.target.closest('[' + a + ']'); let el;
    if ((el = q('data-rmdev'))) {
      e.stopPropagation();
      let own = []; try { own = JSON.parse(WS.getItem(LKEY) || '[]'); } catch (x) {}
      WS.setItem(LKEY, JSON.stringify(own.filter(o => o.id !== el.dataset.rmdev))); renderInspector(); return true;
    }
    if ((el = q('data-up')) && (el.dataset.up === 'partner' || el.dataset.up === 'qr')) { pickFiles(el.dataset.up); return true; }
    if (q('data-qrrm')) { mark(); P.brand.qr = null; renderAll(); return true; }
    if ((el = q('data-partner'))) {
      mark(); const l = devLib().find(x => x.id === el.dataset.partner);
      P.brand.partner = l ? { id: l.id, name: l.name, u: l.u } : null; if (l) P.brand.on = true;
      partnerLoad(); renderAll(); return true;
    }
    if ((el = q('data-look'))) { if ((el.dataset.look === '1') !== lookOn()) lookToggle(el.dataset.look === '1'); return true; }
    if ((el = q('data-lklock'))) { mark(); const L = Object.assign({}, CK.LOOK_DEF, P.look), lock = L.lock.slice(); lock[+el.dataset.lklock] = lock[+el.dataset.lklock] ? 0 : 1; lookSet({ lock }); renderAll(); return true; }
    if (q('data-lkphoto')) { mark(); lookFromPicture(false); renderAll(); return true; }
    if (q('data-lkgen')) { mark(); const L = Object.assign({}, CK.LOOK_DEF, P.look), p = CK.lookGen(L.tone); lookSet({ pal: L.pal.map((c, i) => L.lock[i] ? c : p[i]) }); renderAll(); return true; }
    if ((el = q('data-lktone'))) { mark(); lookSet({ tone: el.dataset.lktone }); lookFromPicture(true); renderAll(); return true; }
    if ((el = q('data-bk'))) {
      mark(); const v = el.dataset.bv; P.brand[el.dataset.bk] = v === 'true' ? true : v === 'false' ? false : v;
      if (el.dataset.bk === 'tint') P.logos.forEach(l => { l.tint = v; });   // the one switch reaches every placed graphic
      pTint = null; renderAll(); return true;
    }
    return false;
  }
  $('#lib').addEventListener('keydown', e => {      // the star and the menu are spans inside a tile that is itself a button
    const el = e.target.closest('[data-star],[data-more]');
    if (el && e.target === el && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); e.stopPropagation(); el.click(); }
  });
  $('#lib').addEventListener('change', e => { if (e.target.id === 'libDir') { LQ[libKey()].dir = e.target.value; renderLib(); } else if (e.target.id === 'libSort') { LIB.sort = e.target.value; libSave(); renderLib(); } });
  $('#lib').addEventListener('input', e => { if (e.target.id === 'libQ') { LQ[libKey()].q = e.target.value; libRefresh(); return; } });
  $('#lib').addEventListener('click', e => {
    const q = a => e.target.closest('[' + a + ']');
    let el;
    if ((el = q('data-rm'))) { e.stopPropagation(); removeMedia(el.dataset.rm); }
    else if ((el = q('data-star'))) { e.stopPropagation(); lset(el.dataset.star, 'star', lm(el.dataset.star).star ? 0 : 1); libRefresh(); }
    else if ((el = q('data-more'))) { e.stopPropagation(); libMenu(el.dataset.more, el); }
    else if ((el = q('data-libf'))) { LQ[libKey()].f = el.dataset.libf; renderLib(); }
    else if ((el = q('data-libview'))) { LIB.view = el.dataset.libview; libSave(); renderLib(); }
    else if ((el = q('data-libclear'))) { LQ[libKey()] = { q: '', f: 'all', dir: '' }; renderLib(); }
    else if ((el = q('data-dirnew'))) dirNew();
    else if ((el = q('data-dirren'))) dirRename();
    else if ((el = q('data-dirdel'))) dirDelete();
    else if ((el = q('data-liball')) && P.casBg) { P.casBg.all = !P.casBg.all; save(); renderLib(); }
    else if ((el = q('data-dsync'))) dsSync();
    else if ((el = q('data-dsx'))) { dsOpen = false; renderLib(); }
    else if ((el = q('data-up'))) pickFiles(el.dataset.up);
    else if ((el = q('data-go')) && el.dataset.go === 'doc' && brOut()) brShow(true);
    else if ((el = q('data-go'))) { rtab = el.dataset.go; document.body.dataset.pane = 'edit'; paintPane(); renderInspector(); }
    else if ((el = q('data-addclip'))) addClip(el.dataset.addclip);
    else if ((el = q('data-hear'))) hearToggle(el.dataset.hear);
    else if ((el = q('data-addaudio'))) addAudio(el.dataset.addaudio, el.dataset.trk);
    else if ((el = q('data-addtext'))) addText(el.dataset.addtext, 1);
    else if (q('data-altidy')) alTidy();
    else if ((el = q('data-addcomp'))) addComp(el.dataset.addcomp);
    else if ((el = q('data-addcall'))) (el.dataset.addcall === 'cta' ? addCta() : addCallout(el.dataset.addcall));
    else if ((el = q('data-addlogo'))) addLogo(el.dataset.addlogo);
  });
  $('#fileIn').addEventListener('change', e => {
    const files = e.target.files; if (!files.length) return;
    if (upWant === 'script') { importScript(Array.from(files)); return; }
    if (upWant === 'qr') {                    // kept in the project itself, at most 600 px, so it travels with it
      const f = files[0], im = new Image(), url = URL.createObjectURL(f);
      im.onload = () => {
        const sc = Math.min(1, 600 / Math.max(im.naturalWidth, im.naturalHeight)), k = document.createElement('canvas');
        k.width = Math.max(1, Math.round(im.naturalWidth * sc)); k.height = Math.max(1, Math.round(im.naturalHeight * sc));
        const x = k.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, k.width, k.height); x.imageSmoothingEnabled = sc < 1; x.drawImage(im, 0, 0, k.width, k.height);
        URL.revokeObjectURL(url); mark(); P.brand.qr = { name: f.name.replace(/\.[^.]+$/, ''), u: k.toDataURL('image/png') }; renderAll();
      };
      im.onerror = () => { URL.revokeObjectURL(url); toast('That file could not be read as an image.'); };
      im.src = url;
    } else if (upWant === 'partner') {
      const f = files[0], rd = new FileReader();
      rd.onload = () => {
        const l = { id: 'own-' + uid(), name: f.name.replace(/\.[^.]+$/, ''), u: rd.result };
        let own = []; try { own = JSON.parse(WS.getItem(LKEY) || '[]'); } catch (x) {}
        own.push(l); try { WS.setItem(LKEY, JSON.stringify(own)); } catch (x) { toast('That logo is too large to keep in the list; it is used for this video only.'); }
        mark(); P.brand.partner = l; P.brand.on = true; partnerLoad(); renderAll();
      };
      rd.readAsDataURL(f);
    } else addFiles(files, upWant);
  });
  $('#tabs').addEventListener('click', e => { const b = e.target.closest('[data-tab]'); if (b) { tab = b.dataset.tab; renderLib(); } });

  // ── right rail: the selected item ────────────────────────────────────────────────────
  // TWO VIEWS BEHIND ONE SWITCH (2026-11-13 redesign): Selected is the item picked on the
  // timeline or the picture (CAS's "This component"); Whole video is what is set once (CAS's
  // Layout column). Picking something turns to Selected, dropping it turns back to Whole video,
  // and the switch lets either be opened by hand.
  let docAsked = false;             // Brand was pressed (beside the play bar): Script shows it too
  let rtab = 'doc', selKey = '', aiHold = false;     // aiHold: the Assistant is working, its steps select things; the rail stays on it
  const cutBtn = (kind, n, label, one) => '<button class="p-ghost p-sm" data-mkcut="' + kind + '"' + (one ? ' data-one="1"' : '') + (n ? '' : ' disabled') + ' title="Cut at every ' + (kind === 'clip' ? 'scene change' : 'pause') + (n ? ' (' + n + ')' : ': none found') + '">' + ico('content_cut') + label + (n ? ' · ' + n : '') + '</button>';
  function mkPaint() {
    const pop = $('#mkPop'); if (!pop) return;
    const seg = (k, opts, cls) => '<div class="vs-seg' + (cls ? ' ' + cls : '') + '">' + opts.map(o => '<button data-mk="' + k + '" data-v="' + o[0] + '"' + (String(MK[k]) === String(o[0]) ? ' data-on="1"' : '') + '>' + o[1] + '</button>').join('') + '</div>';
    const row = (k, label, body) => '<div class="vs-row"><span><i class="vs-mkd" data-k="' + k + '"></i>' + label + '</span>' + body + '</div>';
    const onoff = [[true, 'On'], [false, 'Off']];
    const mus = P.audio.filter(a => a.track === 'music').map(a => media[a.mid]).filter(Boolean);
    const beat = MK.beat === 'off' ? '' : !mus.length ? 'There is no music on the Music track yet. ' : mus.some(m => m._beating || !m.beats) ? 'Listening to the music… ' : mus.every(m => !m.beats.all.length) ? 'No steady beat was found in the music. ' : 'The music runs at about ' + mus.filter(m => m.beats.bpm).map(m => m.beats.bpm).join(' and ') + ' beats a minute. ';
    pop.innerHTML = '<b>Markers</b>' + row('scene', 'Scene changes', seg('scene', onoff, 's')) + row('cut', 'Clip cuts', seg('cut', onoff, 's')) +
      row('voice', 'Voice pauses', seg('voice', onoff, 's')) + row('beat', 'Music beats', seg('beat', [['off', 'Off'], ['bar', 'Bars'], ['beat', 'Beats']])) +
      '<p>' + beat + 'The playhead and anything you drag snap to the markers that are on. Voice pauses are read from the Sound track, beats from the Music track.</p>';
  }
  function paintPane() {
    const p = document.body.dataset.pane || 'add';
    $('#mseg').querySelectorAll('button').forEach(b => { const on = b.dataset.pane === p; if (on) b.dataset.on = '1'; else delete b.dataset.on; b.setAttribute('aria-selected', on); });
  }
  // APPLY TO ALL (2026-11-13, by request): what was set on one item, copied to every other item on
  // the same track, a group of settings at a time. Never the words, the file or the timing.
  const ALLG = {
    clip: [['Sound', ['vol', 'mute']], ['Transition', ['tr', 'trD', 'trDir']], ['Speed ramp', ['ramp']], ['Fit and zoom', ['fit', 'z', 'fx', 'fy']]],
    audio: [['Volume and fades', ['vol', 'fi', 'fo', 'duck']], ['Caption style', ['capOn', 'capN', 'capStyle', 'capSize', 'capCase', 'capHi', 'capY']]],
    text: [['Size, place and effect', ['size', 'pos', 'align', 'anim', 'lead']], ['Wash behind it', ['washOn', 'washHex', 'wash']]],
    call: [['Size', ['scale']]],
    logo: [['Size, opacity and colour', ['w', 'op', 'tint', 'fade']]]
  };
  function allOf(it) {
    const k = sel.kind;
    if (k === 'audio') return { g: ALLG.audio, peers: P.audio.filter(a => a !== it && a.track === it.track), word: it.track === 'music' ? 'music' : 'sound', track: it.track === 'music' ? 'Music' : 'Sound' };
    if (k === 'text' && it.comp) return { g: [['Style, size, place and effect', ['vr', 'size', 'pos', 'align', 'anim']], ['Wash behind it', ['washOn', 'washHex', 'wash']]], peers: P.texts.filter(t => t !== it && t.comp === it.comp), word: COMP_TL[it.comp].toLowerCase(), track: 'Text' };
    if (k === 'text') return it.call === 'cta' ? null : it.call ? { g: ALLG.call, peers: P.texts.filter(t => t !== it && t.call === it.call), word: 'callout of this kind', track: 'Text' }
      : { g: ALLG.text, peers: P.texts.filter(t => t !== it && !t.call), word: 'text', track: 'Text' };
    if (k === 'clip') return { g: ALLG.clip, peers: P.clips.filter(c => c !== it), word: 'clip', track: 'Video' };
    return { g: ALLG.logo, peers: P.logos.filter(l => l !== it), word: 'mograph', track: 'Mograph' };
  }
  function allHtml(it) {
    const a = allOf(it); if (!a || !a.peers.length) return '';
    return '<div class="vs-sec">' + acc('all', 'Apply to all', 'the other ' + a.peers.length + ' on ' + a.track,
      '<div class="vs-acts" style="flex-wrap:wrap">' + a.g.map((g, i) => '<button class="p-ghost p-sm" data-all="' + i + '" title="' + esc(g[0] + ': copy to every other ' + a.word + '. Words, files and timing are left alone.') + '">' + esc(g[0]) + '</button>').join('') + '</div>') + '</div>';
  }
  function allApply(it, i) {
    const a = allOf(it), g = a && a.g[+i]; if (!g || !a.peers.length) return;
    mark();
    a.peers.forEach(p2 => {
      g[1].forEach(k => {
        if (sel.kind === 'logo' && k === 'w') { lgeoW(p2).w = lgeo(it).w; return; }   // the size of the size being looked at
        if (k === 'ramp') {                    // the shape and speeds, over each clip's own length; photos have none
          if ((media[p2.mid] || {}).kind !== 'video') return;
          rtPlan = null; setRamp(p2, it.ramp ? { k: it.ramp.k, lo: it.ramp.lo, hi: it.ramp.hi, at: it.ramp.at, a: undefined, b: undefined } : null); rtPlan = null; return;
        }
        if (it[k] === undefined) delete p2[k]; else p2[k] = it[k];
        if (k === 'pos') delete p2.hand;
      });
    });
    pTint = null; dirty = true; save(); renderAll();
    toast(g[0] + ' applied to ' + a.peers.length + ' more on the ' + a.track + ' track. ⌘Z undoes it.');
  }
  let animOpen = true;              // Animate this photo is open by default (by request, 2026-11-18); folding it is remembered until reload
  function renderInspector() {
    paintBrp(); renderInsp();
    // the look's options are part of this panel, shown as a popover: keep them in it whatever is selected
    if (brOut() && rtab === 'sel' && !$('#insp').querySelector('[data-look]')) $('#insp').insertAdjacentHTML('beforeend', lookHtml());
  }
  function renderInsp() {
    const it = find(sel), el = $('#insp'); let h = '';
    if (gpOn()) { el.hidden = false; $('#gen').hidden = true; aiSelPaint(); return gpTake(el); }   // the Generate page: the whole take
    if (mpOn()) { el.hidden = false; $('#gen').hidden = true; aiSelPaint(); return mpFile(el); }   // the Media page: the chosen file
    const key = it ? sel.kind + ':' + sel.id : '';
    // THE SCRIPT PAGE'S PANEL (2026-12-08, critique P2): Selected and Voice & music; with nothing chosen it
    // opens on the voiceover, the script's other half. Brand stays on Edit (the tab is hidden on Script).
    const onScript = document.documentElement.dataset.page === 'script';
    if (key !== selKey) { selKey = key; docAsked = false; rtab = it ? 'sel' : onScript ? 'gen' : 'doc'; if (it) { document.body.dataset.pane = 'edit'; paintPane(); } }
    if (onScript && rtab === 'doc' && !docAsked) rtab = 'gen';
    if (it && rtab === 'doc' && brOut()) rtab = 'sel';
    const tabOn = rtab === 'doc' && brOut() ? 'sel' : rtab;
    $('#rtabs').querySelectorAll('button').forEach(b => { const on = b.dataset.rtab === tabOn; if (on) b.dataset.on = '1'; else delete b.dataset.on; b.setAttribute('aria-selected', on); });
    genTab(); $('#gen').hidden = rtab !== 'gen'; el.hidden = rtab === 'gen';
    if (rtab === 'gen') { paintGen(); return; }
    aiSelPaint();
    if (rtab === 'doc') { el.innerHTML = docHtml(); return; }
    { const g = group(); if (g && sel.kind === 'clip') {
      const st = clipStarts(), ix = g.map(c => P.clips.indexOf(c)), a0 = Math.min(...ix.map(k => st[k])), L = g.reduce((a, c) => a + clipLen(c), 0);
      el.innerHTML = '<div class="vs-cap"><b>' + g.length + ' clips selected</b><s>' + fmt(L) + ' in all, from ' + fmt(a0) + '</s></div>' +
        '<div class="vs-sec"><div class="vs-none"><b>They change as one</b>Drag an end to resize them together, or drag one to move them all.</div></div>';
      return;
    } if (g) {
      const a0 = Math.min(...g.map(t => t.at)), e0 = Math.max(...g.map(t => t.at + t.dur)), nm = { text: 'texts', audio: 'sounds', logo: 'mographs' }[sel.kind];
      el.innerHTML = '<div class="vs-cap"><b>' + g.length + ' ' + nm + ' selected</b><s>' + fmt(a0) + ' to ' + fmt(e0) + (pick.size ? ', and ' + pick.size + ' on other tracks' : '') + '</s></div>' +
        '<div class="vs-sec"><div class="vs-none"><b>They move as one</b>' + (sel.kind === 'text' ? 'Drag an end to resize them together, or drag one to move them all.' : 'Drag one to move them all. Delete removes them all.') + '</div></div>';
      return;
    } }
    const segv = (k, cur, opts, cls) => '<div class="vs-seg' + (cls ? ' ' + cls : '') + '">' + opts.map(o => '<button data-k="' + k + '" data-v="' + o[0] + '"' + (String(cur) === String(o[0]) ? ' data-on="1"' : '') + '>' + o[1] + '</button>').join('') + '</div>';
    const seg = (k, opts, cls) => segv(k, it[k], opts, cls);
    // THE WASH CONTROLS, one set for a mograph, a text and a component (2026-11-27)
    const washCtl = (def, what) => row('Wash behind it', seg('washOn', [[true, 'On'], [false, 'Off']], 's')) +
      (it.washOn ? (what ? '<div class="vs-wn">' + what + '</div>' : '') + '<div class="vs-f"><label>Wash colour <s>' + esc(washName(it.washHex)) + '</s></label>' +
        ['dark', 'light'].map(k => '<div class="vs-sws">' + WASHES[k].map(w => '<button data-k="washHex" data-v="' + w[1] + '" title="' + w[0] + ' ' + w[1] + '" aria-label="' + w[0] + '"' +
          ((it.washHex || WASHES.dark[0][1]).toLowerCase() === w[1].toLowerCase() ? ' data-on="1"' : '') + ' style="background:' + w[1] + '"></button>').join('') + '</div>').join('') +
        '<input class="p-in vs-hex" data-s="washHex" value="' + esc(it.washHex || WASHES.dark[0][1]) + '" maxlength="7" spellcheck="false" aria-label="Wash colour, hex"></div>' +
        rng('i', 'wash', 'Wash intensity', it.wash == null ? def : it.wash, 10, 90, '%') : '');
    if (it && sel.kind === 'text' && !it.call && it.washOn === undefined) { const w = washOf(it); it.washOn = w.on; it.wash = w.on ? w.a : 55; }
    const f = (label, body) => '<div class="vs-f"><label>' + label + '</label>' + body + '</div>';
    const row = (label, body) => '<div class="vs-row"><span>' + label + '</span>' + body + '</div>';
    const cap = (t, meta) => '<div class="vs-cap"><b>' + t + '</b>' + (meta ? '<s title="' + meta + '">' + meta + '</s>' : '') + '</div>';
    const sec = (title, meta, body) => '<div class="vs-sec">' + H(title, meta) + body + '</div>';
    const timing = () => sec('Timing', 'seconds', '<div class="vs-two">' +
      f('Starts at', '<input class="p-in" type="number" data-n="at" min="0" step="0.1" value="' + it.at.toFixed(2) + '">') +
      f('Lasts', '<input class="p-in" type="number" data-n="dur" min="0.2" step="0.1" value="' + it.dur.toFixed(2) + '">') + '</div>');
    if (!it) {
      h = noneSel();
    } else if (sel.kind === 'clip') {
      const m = media[it.mid] || {}, vid = m.kind === 'video';
      h = cap(vid ? 'Video clip' : 'Photo clip', esc(nmOf(m)));
      if (vid) h += '<div class="vs-sec">' + row('Length', '<s>' + fmt(clipLen(it)) + (Math.abs(avgR(it) - 1) > .002 ? ' from ' + fmt(it.out - it.in) : ' of ' + fmt(m.dur)) + '</s>') +
        row('Sound', seg('mute', [[false, 'On'], [true, 'Muted']], 's')) + (it.mute ? '' : rng('i', 'vol', 'Volume', Math.round(it.vol * 100), 0, 150, '%')) +
        '<div class="vs-acts"><button class="p-ghost p-sm" id="detachBtn" title="Detach audio: put this clip\'s sound on the Music track as its own piece, and mute the clip">' + ico('music_note') + 'Detach audio</button>' + cutBtn('clip', sceneCuts(it).length, 'Scene cuts', 1) + '</div></div>' + sec('Speed', '', speedSec(it, clipLen(it), VRATE));
      else h += '<div class="vs-sec">' + row('Lasts', '<span class="vs-numw"><input class="p-in vs-num" type="number" data-n="out" min="0.2" step="0.1" value="' + it.out.toFixed(2) + '" aria-label="Lasts, seconds"><i>s</i></span>') +
        (window.ProvidentGenfill ? '<div class="vs-acts"><button class="p-ghost p-sm" id="extBtn" title="Fill the frame around this photo with Firefly or Nano Banana. The photo itself is kept.">Extend photo</button></div>' : '') + '</div>';
      if (P.clips.indexOf(it) > 0) h += sec('Transition in', '', '<button class="vs-trb" data-tropen="1" aria-haspopup="dialog" title="Choose how the clip before turns into this one">' + (trSet(it) ? TRGL : '') + '<span>' + (trSet(it) ? esc(trName(it)) : 'Add a transition') + '</span>' + CHEV + '</button>' +
        (trSet(it) ? rng('i', 'trD', 'Lasts', it.trD || .5, .2, 2, 's', .1) : ''));
      h += sec('Framing', '', seg('fit', [['fill', 'Fill the frame'], ['fit', 'Fit inside']]) +
        rng('i', 'z', 'Zoom', it.z, 100, 300, '%') + rng('i', 'fx', 'Left to right', it.fx, 0, 100, '') + rng('i', 'fy', 'Top to bottom', it.fy, 0, 100, ''));
      if (!vid) {                          // the take lives on the Generate page (2026-12-01); here, where it stands
        const s = gpState(it), mv = mvOf(it);
        h += sec('Animate this photo', s === 'run' ? 'generating' : s === 'ask' ? 'waiting for your yes' : s === 'wait' ? 'in the queue' : s === 'fail' ? 'failed' : mv ? mv[1] + ' · ' + genModel(it)[1] : 'no move yet',
          '<div class="vs-acts"><button class="p-ghost p-sm" data-gpopen="1" title="Set its camera move, model, people and prompt, and generate (3)">Open on Generate</button></div>'); }
    } else if (sel.kind === 'audio') {
      const m = media[it.mid] || {};
      h = cap('Audio', esc(nmOf(m))) +
        '<div class="vs-sec">' + row('Track', seg('track', [['music', 'Music'], ['sfx', 'Sound']])) + rng('i', 'vol', 'Volume', Math.round(it.vol * 100), 0, 150, '%') +
        rng('i', 'fi', 'Fade in', it.fi, 0, 5, 's', .1) + rng('i', 'fo', 'Fade out', it.fo, 0, 5, 's', .1) +
        (it.track === 'music' ? rng('i', 'duck', 'Drops under the voice', duckDb(it), -24, 0, ' dB') : '') +
        (it.track === 'sfx' ? '<div class="vs-acts">' + cutBtn('audio', voiceCuts(it).length, 'Cut at voice pauses', 1) + '</div>' : '') + '</div>' +
        sec('Speed', '', speedSec(it, it.dur, ARATE)) +
        sec('Captions', it.capOn ? '' : 'Off', row('Show', seg('capOn', [[true, 'On'], [false, 'Off']], 's')) +
        (it.capOn ? f('Voiceover script', '<textarea class="p-in" data-s="cap" rows="6" placeholder="Paste exactly what is said in this audio">' + esc(it.cap || '') + '</textarea>') +
          row('Words at a time', seg('capN', [['1', 'One'], ['2', 'Two'], ['3', 'Three']])) +
          row('Style', seg('capStyle', [['plain', 'Plain'], ['pill', 'Navy pill']])) +
          row('Size', seg('capSize', [['S', 'Small'], ['M', 'Medium'], ['L', 'Large']])) +
          acc('capfine', 'Fine-tune', 'Letters, highlight, height, timing', row('Letters', seg('capCase', [['caps', 'Capitals'], ['as', 'As typed']])) +
          row('Spoken word in brass', seg('capHi', [[true, 'On'], [false, 'Off']], 's')) +
          rng('i', 'capY', 'Height', it.capY == null ? 90 : it.capY, 0, 100, '%') +
          rng('i', 'capShift', 'Earlier / later', it.capShift || 0, -1.5, 1.5, 's', .05) +
          '<span class="vs-note">Timing is estimated from the loudness of the speech. Nudge it with Earlier / later.</span>') : '')) + timing();
    } else if (sel.kind === 'text' && it.comp && it.m && CK) {
      const m = it.m, ty = m.type;
      const fld = (label, key, rows, ph) => f(label, rows ? '<textarea class="p-in" data-cf="' + key + '" rows="' + rows + '">' + esc(m[key] || '') + '</textarea>'
        : '<input class="p-in" data-cf="' + key + '" value="' + esc(m[key] || '') + '"' + (ph ? ' placeholder="' + esc(ph) + '"' : '') + '>');
      // a list is one field per item, stored as it is (no separators typed)
      const rows = (label, key, arr, one, pair) => f(label, arr.map((x, i) => '<div class="vs-ci">' +
          (pair ? '<input class="p-in" data-cf="' + key + '" data-ci="' + i + '" data-cp="l" value="' + esc(x.l || '') + '" placeholder="Label" aria-label="Label ' + (i + 1) + '">' +
                  '<input class="p-in" data-cf="' + key + '" data-ci="' + i + '" data-cp="v" value="' + esc(x.v || '') + '" placeholder="Figure" aria-label="Figure ' + (i + 1) + '">'
                : '<input class="p-in" data-cf="' + key + '" data-ci="' + i + '" value="' + esc(x) + '" aria-label="' + one + ' ' + (i + 1) + '">') +
          '<button class="vs-sq" data-crm="' + key + ':' + i + '" title="Remove" aria-label="Remove ' + one.toLowerCase() + ' ' + (i + 1) + '"' + (arr.length < 2 ? ' disabled' : '') + '>' + ico('close') + '</button></div>').join('') +
        (arr.length < 6 ? '<button class="vs-link" data-cadd="' + key + '">Add ' + one.toLowerCase() + '</button>' : ''));
      const lines = String(m.text || '').split('\n');
      let words = '';
      if (ty === 'eyebrow' || ty === 'cta') words = fld(ty === 'cta' ? 'What the button says' : 'Label', 'text');
      else if (ty === 'hero' || ty === 'hook' || ty === 'body') words = fld(COMP_TL[ty], 'text', 2);
      else if (ty === 'price') words = fld('Label over it', 'sub', 0, 'Prices from') + fld('Figure', 'text', 0, 'AED 2.6M');
      else if (ty === 'tags') words = rows('Tags', 'chips', m.chips || [], 'Tag');
      else if (ty === 'spec') words = rows('Facts', 'cols', m.cols || [], 'Fact', 1) +
        row('Figure', segv('_figTop', m.figTop ? 1 : 0, [[0, 'Under'], [1, 'Over']])) + row('Figures', segv('_big', m.big ? 1 : 0, [[0, 'Regular'], [1, 'Large']]));
      else if (ty === 'list' || ty === 'steps') words = rows(ty === 'list' ? 'Points' : 'Steps', '#text', lines, ty === 'list' ? 'Point' : 'Step');
      else if (ty === 'spacer') words = rng('i', 'sph', 'Space', +m.h || 60, 10, 300, 'px');
      const tiles = CK.VOPT[ty].length > 1 ? '<div class="vs-grid vs-vt">' + CK.VOPT[ty].map(o => '<button class="vs-t" data-k="vr" data-v="' + o[0] + '"' + (it.vr === o[0] ? ' data-on="1"' : '') +
        ' title="' + esc(o[1] + ((CK.VDESC[ty] || {})[o[0]] ? ': ' + CK.VDESC[ty][o[0]] : '')) + '"><i><img alt="" src="' + compThumb(it, o[0]) + '"></i><b>' + esc(o[1]) + '</b></button>').join('') + '</div>' : '';
      const ink = CK.inkSwatches(CK.palOf(compVar(it)));
      const inkRow = ty === 'divider' || ty === 'spacer' ? '' : f('Ink', '<div class="vs-sws" data-n4="1">' + ink.map(w => '<button data-ck="inkHex" data-cv="' + (w[2] ? '' : w[1]) + '" title="' + esc(w[0]) + '" aria-label="' + esc(w[0]) + '"' +
        ((m.inkHex || '') === (w[2] ? '' : w[1]) ? ' data-on="1"' : '') + ' style="background:' + w[1] + '"></button>').join('') + '</div>');
      const icons = ICON_VR[ty] === it.vr ? f('Icons <s>Material Symbols names</s>', compItems(it).slice(0, 6).map((x, i) => '<input class="p-in" data-ic="' + i + '" value="' + esc((it.icons || {})[i] || ICON_DEF[i]) + '" aria-label="Icon ' + (i + 1) + '" spellcheck="false">').join('')) : '';
      h = cap('Component', COMP_TL[ty]) + '<div class="vs-sec">' + (words || '<div class="vs-none">Nothing to type: it is drawn from the style below.</div>') + '</div>' +
        sec('Style', CK.VOPT[ty].length + (CK.VOPT[ty].length === 1 ? ' style' : ' styles'), tiles + row('Size', seg('size', [['s', 'S'], ['m', 'M'], ['l', 'L'], ['xl', 'XL']])) + inkRow + icons) +
        sec('Place and effect', '', row('Position', seg('pos', it.auto ? [['top', 'Top'], ['centre', 'Centre'], ['bottom', 'Bottom']] : [['top', 'Top'], ['bottom', 'Bottom']])) + alHtml(it) + row('Alignment', seg('align', [['left', 'Left'], ['centre', 'Centre']])) +
          f('Effect <s>how it arrives</s>', '<select class="p-in" data-s="anim">' + ANIMS.map(a => '<option value="' + a[0] + '"' + ((it.anim || 'rise') === a[0] ? ' selected' : '') + '>' + a[1] + '</option>').join('') + '</select>') +
          washCtl(55, it.pos === 'centre' ? 'Centred: an overlay over the whole picture.' : 'A scrim from the ' + ((it.pos || 'bottom') === 'top' ? 'top' : 'bottom') + ' edge, past the items there.')) + timing();
    } else if (sel.kind === 'text' && it.call === 'cta') {
      h = cap('End card', esc(it.head || '')) + '<div class="vs-sec">' +
        f('Line above <s>optional</s>', '<textarea class="p-in" data-s="line" rows="2">' + esc(it.line || '') + '</textarea>') +
        f('Headline', '<textarea class="p-in" data-s="head" rows="2">' + esc(it.head || '') + '</textarea>') +
        f('Button', '<input class="p-in" data-s="btn" value="' + esc(it.btn || '') + '" placeholder="Leave empty for no button">') + '</div>' +
        sec('Look', '', (lookOn() ? '' : row('Wordmark', seg('mark', [[true, 'Shown'], [false, 'Hidden']], 's'))) +   // Unbranded: no wordmark to show
        row('Panel', seg('glass', [['glass', 'Frosted glass'], ['plain', lookOn() ? 'Solid' : 'Navy']])) +
        rng('i', 'y', 'Up or down', it.y == null ? 50 : it.y, 15, 85, '%') +
        rng('i', 'wash', 'Background wash', it.wash == null ? 45 : it.wash, 0, 80, '%') +
        row('Captions under it', segv('capHide', it.capHide || 'show', [['show', 'Shown'], ['hide', 'Hidden']], 's')) +
        (it.auto && alLine(it).s.indexOf('Placed automatically') < 0 || !it.auto ? alHtml(it) : '')) + timing();
    } else if (sel.kind === 'text' && it.call) {
      const nm = { ruler: 'Measure line', count: 'Counting figure', box: 'Outline box' }[it.call];
      h = cap(nm, esc(it.value || it.label || '')) + '<div class="vs-sec">' +
        (it.call !== 'box' ? f(it.call === 'count' ? 'Figure it counts to' : 'Figure', '<input class="p-in" data-s="value" value="' + esc(it.value || '') + '">') : '') +
        f('Label', '<input class="p-in" data-s="label" value="' + esc(it.label || '') + '" placeholder="Set in capitals">') +
        (it.call === 'ruler' ? f('Figure sits', seg('side', [['right', 'Left of the line'], ['left', 'Right of the line']])) : '') + '</div>' +
        sec('Place and size', '', rng('i', 'x', 'Across', it.x, 0, 100, '%') + rng('i', 'y', 'Down', it.y, 0, 100, '%') +
        (it.call === 'box' ? rng('i', 'w', 'Width', it.w, 10, 100, '%') : '') + (it.call !== 'count' ? rng('i', 'h', it.call === 'ruler' ? 'Line length' : 'Height', it.h, 4, 90, '%') : '') +
        rng('i', 'scale', 'Type size', it.scale || 100, 50, 200, '%')) + timing();
    } else if (sel.kind === 'text') {
      h = cap('Text', esc(plain(it.text || it.eyebrow || it.sub || '').split('\n')[0])) + '<div class="vs-sec">' +
        f('Eyebrow <s>optional</s>', '<input class="p-in" data-s="eyebrow" value="' + esc(it.eyebrow) + '" placeholder="Set in capitals">') +
        '<div class="vs-f"><label>Headline <button class="vs-hi" data-hi="text" title="Paint the selected words, or the word under the caret, in brass. Press again to remove."><i></i>Brass highlight</button></label><textarea class="p-in" data-s="text" rows="3">' + esc(it.text) + '</textarea></div>' +
        f('Line under it <s>optional</s>', '<textarea class="p-in" data-s="sub" rows="2">' + esc(it.sub) + '</textarea>') + '</div>' +
        sec('Layout', '', f('Size', seg('size', ART.order.map(s => [s, s]))) +
        row('Line spacing', segv('lead', leadOf(it), [['tight', 'Tight'], ['normal', 'Normal'], ['open', 'Open']])) +
        row('Position', seg('pos', [['top', 'Top'], ['centre', 'Centre'], ['bottom', 'Bottom']])) + alHtml(it) + row('Alignment', seg('align', [['left', 'Left'], ['centre', 'Centre']])) +
        washCtl(55, it.pos === 'centre' ? 'Centred: an overlay over the whole picture.' : 'At the ' + (it.pos === 'top' ? 'top' : 'bottom') + ': a scrim from that edge, past the text.')) +
        sec('Effect', 'how it arrives', '<select class="p-in" data-s="anim">' + ANIMS.map(a => '<option value="' + a[0] + '"' + (it.anim === a[0] ? ' selected' : '') + '>' + a[1] + '</option>').join('') + '</select>' +
        (is3d(it) ? row('Moves by', segv('by3', it.by3 || 'line', [['line', 'Line'], ['word', 'Word']])) : '') +
        (isTrk(it) ? '<div class="vs-wn" id="trkNote">' + esc(trkLine(it)) + '</div><div class="vs-acts"><button class="p-ghost p-sm" id="trkAgain">Follow again</button></div>' : '') +
        '<div class="vs-acts"><button class="p-ghost p-sm" id="previewBtn">' + ico('play_arrow') + 'Play this text</button></div>') + timing();
    } else {
      const m = media[it.mid] || {};
      h = cap('Mograph', esc(nmOf(m))) + '<div class="vs-sec">' +
        rng('i', 'w', 'Size', Math.round(lgeo(it).w), 3, 100, '%') + rng('i', 'op', 'Opacity', it.op, 10, 100, '%') +
        ((media[it.mid] || {}).kind === 'video' ? '' : f('Colour', seg('tint', [['match', 'Match wordmark'], ['orig', 'Original']]))) +   // a motion graphic keeps its own colours
        row('Fades in and out', seg('fade', [[true, 'Yes'], [false, 'No']], 's')) +
        // NAVY WASH BEHIND IT (2026-11-26, by request): the brand navy over the whole picture while
        // the graphic is on screen, so a light graphic reads on a busy photo; intensity 10-90%
        washCtl(40, 'Over the whole picture while the mograph is on.') +
        '<div class="vs-acts"><button class="p-ghost p-sm" data-place="50,50">Centre it</button><button class="p-ghost p-sm" data-place="corner">Bottom corner</button></div>' +
        (it.auto ? alHtml(it) : P.lay && m.w && !alFrame(it, m.w, m.h) ? '<div class="vs-acts"><button class="p-ghost p-sm" data-al="auto">Back to automatic</button></div>' : '') +
        '</div>' + (m.kind === 'video' ? sec('Speed', 'time stretch', speedSec(it, it.dur, VRATE)) : '') + (m.cm ? sec('Claude Motion', 'where it was made',
          '<div class="vs-acts"><button class="p-ghost p-sm" data-cmopen="' + it.mid + '" title="' + esc(m.cm) + '">Open in Claude Motion</button><button class="p-ghost p-sm" data-cmup="' + it.mid + '" title="Open the film, Export it again, and the new file replaces this one wherever it is on the timeline">Update from Claude Motion</button></div>') : '') + timing();
    }
    if (it) h += allHtml(it);
    // the queue poll repaints this panel; the prompt being typed keeps its caret and scroll
    const a = document.activeElement, keep = a && a.id === 'genPrompt' && el.contains(a) && [a.selectionStart, a.selectionEnd, a.scrollTop], top = el.parentNode.scrollTop;
    el.innerHTML = h; labelFields(el);
    if (keep) { const b = document.getElementById('genPrompt'); if (b && !b.disabled) { b.focus({ preventScroll: true }); try { b.setSelectionRange(keep[0], keep[1]); } catch (e) {} b.scrollTop = keep[2]; } el.parentNode.scrollTop = top; }
  }
  // THE GENERATE PANEL (2026-11-18, by request): everything that is generated sits in one place,
  // the right rail's third tab, one inner tab each: the animate queue, the voiceover, the music.
  // It is its own container (#gen) beside #insp, so the inspector's handlers never see it.
  let gtab = 'anim';
  const jobClip = j => P.clips.find(x => (x.job && x.job.id === j.id) || x.descJob === j.id);
  const genN = () => JOBS.filter(j => jobActive(j) && jobClip(j)).length;        // this video's jobs only
  function genTab() { const b = $('#rtabs').querySelector('[data-rtab="gen"]'), n = genN(), t = 'Voice & music'; if (b && b.textContent !== t) b.textContent = t; }
  function genHtml() {
    // the animate queue moved to the take deck under the picture (2026-11-26, by request)
    if (VO.busy || VO.quote != null) gtab = 'vo'; else if (MU.busy || MU.quote != null) gtab = 'mu'; else if (gtab !== 'mu') gtab = 'vo';
    return '<div class="vs-sec"><div class="vs-seg" id="gtabs" role="tablist" aria-label="What to generate">' +
      [['vo', 'Voiceover'], ['mu', 'Music']].map(o => '<button role="tab" data-gtab="' + o[0] + '" aria-selected="' + (gtab === o[0]) + '"' + (gtab === o[0] ? ' data-on="1"' : '') + '>' + o[1] + '</button>').join('') + '</div></div>' +
      (gtab === 'mu' ? muHtml() : voHtml());
  }
  // repainting must not take the caret out of a script somebody is typing
  function paintGen() {
    const el = $('#gen'), a = document.activeElement, id = a && el.contains(a) && a.id, s0 = id && a.selectionStart, s1 = id && a.selectionEnd, top = el.parentNode.scrollTop;
    el.innerHTML = genHtml(); labelFields(el);
    if (id) { const b = document.getElementById(id); if (b) { b.focus(); try { if (s0 != null) b.setSelectionRange(s0, s1); } catch (e) {} } }
    el.parentNode.scrollTop = top;
  }
  function renderGen() { genTab(); if (rtab === 'gen') paintGen(); renderBar(); }

  // ── THE ASSISTANT (2026-11-27, by request: "give option for grok or claude cowork to take over,
  // let me prompt instruction then they take over"; the user chose the edits happening live here).
  // The person writes what to do; Claude or Grok (serve.py /api/assist) answers with the bot's own
  // edit steps, applied through VideoStudio.bot.edit one at a time so each shows as it lands. Steps
  // that fail go back once for a fix. The video as it was is kept: Undo all (or ⌘Z) takes the run back.
  const AI = { text: '', engine: 'claude', busy: false, log: [], said: '', err: '', before: null, can: null, t0: 0, open: false, skip: '' };
  // THE FLOATING WINDOW AND WHAT IS HIGHLIGHTED (2026-11-30, by request: "assistant ui to be sort of
  // floating window in the right bottom corner, and on the timeline, what ever i highlight, even as
  // group it recognize it when i prompt it"). The window sits bottom right over the timeline and stays
  // open while things are selected; minimised it is a pill. The selection (one item, or a Shift/Cmd
  // group) shows as a chip and goes with the instruction as `selected`; the chip's × leaves it out
  // until the selection changes. Open or not is kept per computer.
  const AIKEY = 'provident-video-ai-open';
  try { AI.open = localStorage.getItem(AIKEY) === '1'; } catch (e) {}
  function aiSel() {
    if (!sel || !find(sel)) return null;
    const by = { clip: [], text: [], audio: [], logo: [] }, seen = new Set();
    const put = (k, it) => { if (it && by[k] && !seen.has(k + ':' + it.id)) { seen.add(k + ':' + it.id); by[k].push(it); } };
    pick.forEach(key => { const i = key.indexOf(':'), k = key.slice(0, i); put(k, find({ kind: k, id: key.slice(i + 1) })); });
    (group() || [find(sel)]).forEach(it => put(sel.kind, it));
    by.clip.sort((a, b) => P.clips.indexOf(a) - P.clips.indexOf(b));
    const nm = it => aiQ((media[it.mid] || {}).name || ''), parts = [];
    if (by.clip.length) parts.push(by.clip.length === 1 ? 'clip ' + (P.clips.indexOf(by.clip[0]) + 1) : by.clip.length + ' clips (' + by.clip.map(c => P.clips.indexOf(c) + 1).join(', ') + ')');
    if (by.text.length) parts.push(by.text.length === 1 ? 'the text ' + aiQ(by.text[0].text) : by.text.length + ' texts');
    by.audio.forEach(a => parts.push('the ' + (a.track === 'sfx' ? 'voice / sound' : 'music') + ' ' + nm(a)));
    by.logo.forEach(l => parts.push('the mograph ' + nm(l)));
    const kinds = Object.keys(by).filter(k => by[k].length), all = kinds.flatMap(k => by[k].map(x => ({ kind: k, id: x.id })));
    return { kind: kinds.length > 1 ? 'mixed' : kinds[0], ids: all.map(x => x.id), what: parts.join(' + '), key: all.map(x => x.kind + ':' + x.id).join(','),
      parts: { clips: by.clip.map(x => x.id), texts: by.text.map(x => x.id), audio: by.audio.map(x => x.id), mographs: by.logo.map(x => x.id) } };
  }
  function aiSelPaint() {
    const el = $('#aiSel'); if (!el) return;
    const s0 = aiSel(); if (s0 && AI.skip && AI.skip !== s0.key) AI.skip = '';
    if (!s0) { el.hidden = true; el.innerHTML = ''; return; }
    const off = AI.skip === s0.key;
    el.hidden = false; el.className = 'vs-ai-sel'; if (off) el.dataset.off = '1'; else delete el.dataset.off;
    el.innerHTML = '<span>' + (off ? 'Not using the selection' : 'Using: ' + esc(s0.what)) + '</span><button type="button" data-aiskip="1" aria-label="' + (off ? 'Use the selection' : 'Leave the selection out') + '" title="' + (off ? 'Use it' : 'Leave it out') + '">' + ico(off ? 'add' : 'close') + '</button>';
  }
  function aiShow(open) {
    if (open && brOpen) brShow(false);      // one window at a time over the stage
    AI.open = open; try { localStorage.setItem(AIKEY, open ? '1' : '0'); } catch (e) {}
    $('#aiw').hidden = !open; $('#aiPill').setAttribute('aria-expanded', open);   // hidden by the skin, unless it stands beside the play bar
    if (open) { paintAi(); aiSelPaint(); const t = $('#aiIn'); if (t && !t.disabled) t.focus(); }
  }
  const aiQ = t => { t = plain(t); return '“' + t.slice(0, 40) + (t.length > 40 ? '…' : '') + '”'; };
  const aiWhat = id => {
    const c = P.clips.find(x => x.id === id); if (c) return 'clip ' + (P.clips.indexOf(c) + 1);
    const t = P.texts.find(x => x.id === id); if (t) return 'the text ' + aiQ(t.text);
    const a = P.audio.find(x => x.id === id); if (a) return 'the ' + (a.track === 'sfx' ? 'sound' : 'music');
    return 'an item';
  };
  function aiLabel(o) {
    const nm = id => media[id] ? aiQ(media[id].name) : 'a file';
    switch (o.op) {
      case 'add_clip': return 'Add ' + nm(o.media) + ' to the timeline';
      case 'add_text': return 'Add the text ' + aiQ(o.text);
      case 'add_audio': return 'Add ' + nm(o.media) + (o.track === 'sound' ? ' as a sound' : ' as music');
      case 'mograph': return 'Make a Claude Motion mograph for the voice, ' + (+o.from || 0).toFixed(1) + '–' + (+o.to || 0).toFixed(1) + ' s';
      case 'set': return 'Change ' + aiWhat(o.id);
      case 'remove': return 'Remove ' + aiWhat(o.id);
      case 'wordmark': return o.on === false ? 'Hide the wordmark' : 'Set the wordmark';
      case 'size': return 'Make it ' + o.size;
      case 'name': return 'Name the video ' + aiQ(o.name);
      default: return String(o.op);
    }
  }
  // what the assistant reads: the bot's summary, this video's whole library and the studio's lists
  function aiProject() {
    const s = bot.summary();
    s.library = Object.values(media).filter(ownV).filter(m => !m.pv).map(m => ({ id: m.id, kind: m.kind, name: m.name, seconds: m.dur ? +m.dur.toFixed(2) : undefined, width: m.w, height: m.h, mograph: m.gfx ? true : undefined }));
    s.playhead = +T.toFixed(2);
    { const s0 = aiSel(); if (s0 && AI.skip !== s0.key) { s.selected = { kind: s0.kind === 'logo' ? 'mograph' : s0.kind, ids: s0.ids, what: s0.what }; if (s0.kind === 'mixed') s.selected.parts = s0.parts; } }   // nothing selected: no `selected` (2026-12-01: this line used to throw then, shown as "did not answer")
    s.lists = { anims: ANIMS.map(a => a[0]), presets: ['headline', 'full', 'caption', 'centre', 'number'], sizes: ['Small', 'Medium', 'Large', 'Jumbo'] };
    return s;
  }
  function aiHtml() {
    const eng = AI.engine, who = eng === 'grok' ? 'Grok' : 'Claude', off = !!(AI.can && !AI.can[eng]);
    let h = '<div class="vs-sec"><div id="aiSel" hidden></div>' +
      '<textarea class="p-in vs-ai-in" id="aiIn" rows="4" spellcheck="true" aria-label="What should the assistant do" placeholder="e.g. Make each clip 3 seconds, add the headline “Palm Central” at the start and show the wordmark at the top"' + (AI.busy ? ' disabled' : '') + '>' + esc(AI.text) + '</textarea>' +
      '<div class="vs-ai-row"><div class="vs-seg" role="radiogroup" aria-label="Which assistant">' +
      [['claude', 'Claude'], ['grok', 'Grok']].map(([k, l]) => '<button type="button" role="radio" data-aieng="' + k + '" aria-checked="' + (eng === k) + '"' + (eng === k ? ' data-on="1"' : '') + (AI.busy ? ' disabled' : '') + '>' + l + '</button>').join('') +
      '</div><button type="button" class="p-btn p-sm" id="aiGo"' + (AI.busy || off ? ' disabled' : '') + '>' + (AI.busy ? 'Working…' : 'Let it work') + '</button></div>';
    h += off ? '<span class="vs-note">' + (eng === 'grok'
        ? '<b>Grok needs an xAI API key on this Mac.</b> In Terminal, in CASV’s folder, run <code>python3 tools/video-dev/serve.py --grok-key</code>, then press Grok again.'
        : '<b>Claude Code is not on this Mac.</b> Install CASV again, then sign in with <code>bash tools/video-dev/casv-local.sh signin</code>.') + '</span>'
      : '<span class="vs-note">It works with the files already in this video’s library and changes the timeline here, step by step. Nothing is saved to Drive or sent anywhere. ⌘Return starts it.</span>';
    h += '</div>';
    const rows = AI.log.slice();
    if (AI.busy && AI.wait) rows.push({ t: AI.ear ? 'Listening to the voiceover on this Mac…' : who + (AI.log.length ? ' is fixing the steps that did not work' : ' is reading the video and planning') + '…', s: 'run', e: mmss((Date.now() - AI.t0) / 1000) });
    if (rows.length) h += '<div class="vs-sec"><ul class="vs-ai-log" aria-live="polite">' + rows.map(l => '<li data-s="' + l.s + '"><i></i><span>' + esc(l.t) + (l.e ? '<small>' + esc(l.e) + '</small>' : '') + (l.href ? '<a class="vs-link" href="' + esc(l.href) + '" target="_blank" rel="noopener">' + esc(l.hl || 'Open') + '</a>' : '') + (l.acts ? '<span class="vs-ai-acts">' + l.acts.map(([k, t]) => '<button type="button" class="vs-link" data-aiact="' + k + '" data-ailine="' + AI.log.indexOf(l) + '">' + esc(t) + '</button>').join(' ') + '</span>' : '') + '</span></li>').join('') + '</ul></div>';
    if (AI.err) h += '<div class="vs-sec"><span class="vs-note" data-bad="1">' + esc(AI.err) + '</span></div>';
    if (!AI.busy && (AI.said || AI.before)) h += '<div class="vs-sec">' + (AI.said ? '<p class="vs-ai-said">' + esc(AI.said).replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>') + '</p>' : '') +
      (AI.before ? '<div class="vs-acts"><button type="button" class="p-ghost p-sm" id="aiUndo">Undo all</button></div>' : '') + '</div>';
    return h;
  }
  function paintAi() {
    const el = $('#ai'); if (!el || !AI.open) return;
    if (AI.can == null) { AI.can = {}; fetch('/api/assist/status', { cache: 'no-store' }).then(r => r.ok ? r.json() : { claude: true, grok: true }).then(j => { AI.can = j; paintAi(); }).catch(() => { AI.can = null; }); }
    const f = document.activeElement && document.activeElement.id === 'aiIn' ? [document.activeElement.selectionStart, document.activeElement.selectionEnd] : null;
    el.innerHTML = aiHtml(); aiSelPaint();
    if (f) { const t = $('#aiIn'); if (t && !t.disabled) { t.focus(); t.setSelectionRange(f[0], f[1]); } }
  }
  // A MOGRAPH FOR THE VOICE (2026-11-30, by request): the Assistant's {op:'mograph', from, to, brief}.
  // CASV cuts that stretch of the voiceover (a WAV, kept in this video's library and saved in
  // Downloads › CASV voice by serve.py /api/mograph, which also writes the prompt). Only a Claude in
  // the desktop app can make a Claude Motion film, so the step hands over: Copy for Claude, Show the
  // voice file. CASV waits for the Export as Bring from Claude Motion does (an hour); it lands on the
  // Mograph track at `from` (CMW.at). Mographs play muted here, so the voice in the film never doubles.
  const wavOf = (buf, a, b) => {
    const sr = buf.sampleRate, i0 = Math.max(0, Math.floor(a * sr)), i1 = Math.min(buf.length, Math.ceil(b * sr)), n = Math.max(0, i1 - i0), ch = buf.numberOfChannels;
    const out = new DataView(new ArrayBuffer(44 + n * 2)), str = (o, t) => { for (let i = 0; i < t.length; i++) out.setUint8(o + i, t.charCodeAt(i)); };
    str(0, 'RIFF'); out.setUint32(4, 36 + n * 2, true); str(8, 'WAVEfmt '); out.setUint32(16, 16, true); out.setUint16(20, 1, true); out.setUint16(22, 1, true);
    out.setUint32(24, sr, true); out.setUint32(28, sr * 2, true); out.setUint16(32, 2, true); out.setUint16(34, 16, true); str(36, 'data'); out.setUint32(40, n * 2, true);
    const d = []; for (let c = 0; c < ch; c++) d.push(buf.getChannelData(c));
    for (let i = 0; i < n; i++) { let v = 0; for (let c = 0; c < ch; c++) v += d[c][i0 + i]; v = Math.max(-1, Math.min(1, v / ch)); out.setInt16(44 + i * 2, v < 0 ? v * 0x8000 : v * 0x7fff, true); }
    return new Blob([out], { type: 'audio/wav' });
  };
  async function aiMograph(o, line) {
    const from = +o.from, to = +o.to;
    if (!isFinite(from) || !isFinite(to) || to - from < 1) throw new Error('mograph: from and to must be at least a second apart.');
    if (to - from > 90) throw new Error('mograph: at most 90 seconds of voice at a time.');
    const a = P.audio.find(x => x.track === 'sfx' && media[x.mid] && x.at < to && x.at + x.dur > from);
    if (!a) throw new Error('mograph: there is no voiceover on the Sound track between ' + from.toFixed(1) + ' and ' + to.toFixed(1) + ' s.');
    const m = media[a.mid], r = a.rate || 1, t0 = Math.max(from, a.at), t1 = Math.min(to, a.at + a.dur);
    const f0 = a.in + (t0 - a.at) * r, f1 = a.in + (t1 - a.at) * r;
    const buf = await new OfflineAudioContext(1, 1, 44100).decodeAudioData(await (await bytesOf(m)).arrayBuffer());
    const wav = wavOf(buf, f0, f1), name = 'Voice ' + t0.toFixed(1) + '–' + t1.toFixed(1) + ' s';
    const keepTab = tab; await addFiles([new File([wav], name + '.wav', { type: 'audio/wav' })], 'media'); tab = keepTab;   // the cut is kept in this video's library
    const v = voiceOf(a) || {}, words = (v.words || []).filter(w => w[0] >= t0 - .05 && w[0] < t1).map(w => [+(w[0] - t0).toFixed(2), w[1]]);
    const bin = new Uint8Array(await wav.arrayBuffer()); let b64 = ''; for (let k = 0; k < bin.length; k += 32768) b64 += String.fromCharCode.apply(null, bin.subarray(k, k + 32768));
    const go = await (await fetch('/api/mograph', { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ wav: btoa(b64), words, seconds: +(t1 - t0).toFixed(2), brief: String(o.brief || ''), size: P.size === '1x1' ? '1:1' : '9:16', name: (P.name ? P.name + ' - ' : '') + name }) })).json().catch(() => ({ error: 'old' }));
    if (go.error) throw new Error(go.error === 'old' ? 'CASV’s helper is older than this. Restart it, then ask again.' : go.error);
    // waits as Bring from Claude Motion does (no link yet: the film is made in Claude), up to an hour
    cmStop(); CMW = { url: '', rep: '', since: Date.now() / 1000, t0: Date.now(), last: {}, msg: '', at: t0, long: 1 }; cmTick();
    line.t = 'Voice cut ready (' + name + '). Copy for Claude, paste it in a Claude chat in the desktop app and attach the voice file. Export the film as MOV (overlay); CASV puts it on the Mograph track at ' + t0.toFixed(1) + ' s.';
    line.acts = [['copy', 'Copy for Claude'], ['show', 'Show the voice file']]; line.prompt = go.prompt; line.file = go.file;
    AI.said = 'The voice cut is ready for Claude Motion. Paste the prompt in Claude with the voice file attached; CASV is waiting for the film’s export.';
  }
  async function aiRun() {
    const text = AI.text.trim(); if (!text || AI.busy) return;
    if (playing) pause();
    const keepSel = sel && { sel: Object.assign({}, sel), multi: [...multi], pick: [...pick] };
    Object.assign(AI, { busy: true, wait: true, log: [], said: '', err: '', t0: Date.now(), before: JSON.stringify(P) });
    aiHold = true;
    paintAi();
    const tick = setInterval(() => { if (AI.wait) paintAi(); }, 1000);
    let errors = [], any = false, stage = 'page';   // page: before asking; ask: the request; read: its answer
    try {
      if (P.audio.some(a => a.track === 'sfx' && media[a.mid] && media[a.mid].words === undefined && !media[a.mid]._heard)) { AI.ear = true; paintAi(); await listenVoices(); AI.ear = false; }
      for (let round = 0; round < 2; round++) {
        AI.wait = true; paintAi();
        stage = 'page'; const body = JSON.stringify({ engine: AI.engine, instruction: text, project: aiProject(), errors });
        stage = 'ask'; const res = await fetch('/api/assist', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body });
        stage = 'read';
        // a helper started before the Assistant existed has no /api/assist
        const r = res.status === 404 ? { error: 'CASV\u2019s helper on this Mac is older than the Assistant. Restart it (quit and open Applications \u203a Provident Video Studio), then try again.' } : await res.json().catch(() => ({ error: 'CASV\u2019s helper answered (' + res.status + ') but not with steps it could read. Try again; if it repeats, restart the helper.' }));
        AI.wait = false; stage = 'page';
        if (r.error) { AI.err = r.error; break; }
        if (r.said) AI.said = r.said;
        errors = [];
        for (const op of r.ops || []) {
          const line = { t: aiLabel(op), s: 'run' }; AI.log.push(line); paintAi();
          try { if (op.op === 'mograph') await aiMograph(op, line); else bot.edit([op]); line.s = 'ok'; any = true; }
          catch (e) { line.s = 'bad'; line.e = String((e && e.message) || e); if (op.op !== 'mograph') errors.push({ step: op, error: line.e }); else AI.said = 'The mograph could not be made (see the red step). The voice cut is in the library.'; }   // a film is not retried unasked
          paintAi(); await new Promise(res => setTimeout(res, 180));
        }
        if (!errors.length || !(r.ops || []).length) break;
      }
    } catch (e) {                      // say what really failed (2026-12-01: a page error used to read "did not answer")
      const why = String((e && e.message) || e).slice(0, 160);
      AI.err = stage === 'ask' ? 'CASV’s helper did not answer (' + why + '). Is it still running? Reload this page, then try again.'
        : stage === 'read' ? 'The answer from CASV’s helper was cut off (' + why + '). Try again.'
        : 'Something went wrong in CASV before or after asking (' + why + '). Nothing was sent if no steps show. Reload the page and try again.';
      console.error('Assistant:', stage, e);
    }
    clearInterval(tick);
    AI.busy = false; AI.wait = false; aiHold = false; sel = null;
    if (keepSel && find(keepSel.sel)) { sel = keepSel.sel; multi.clear(); keepSel.multi.forEach(id => multi.add(id)); pick.clear(); keepSel.pick.forEach(k => pick.add(k)); }   // what was highlighted stays highlighted
    if (any) {                         // one step back for ⌘Z too: the video as it was before the run
      if (undo[undo.length - 1] !== AI.before) { undo.push(AI.before); if (undo.length > 80) undo.shift(); redo.length = 0; }
      dirty = true; save();
    } else AI.before = null;
    if (!AI.said && !AI.err && !any) AI.said = 'Nothing changed.';
    renderAll(); paintAi();
  }
  function aiUndo() {
    if (!AI.before) return;
    mark(); P = JSON.parse(AI.before); AI.before = null; AI.said = 'Taken back: the video is as it was before the assistant started.'; AI.log = []; AI.err = '';
    sel = null; partnerLoad(); fitCanvas(); renderAll(); dirty = true; save(); paintAi();
  }
  $('#aiPill').addEventListener('click', () => aiShow(!AI.open));
  $('#aiMin').innerHTML = ico('remove'); $('#aiMin').addEventListener('click', () => aiShow(false));
  aiShow(AI.open);
  { const el = $('#ai');
    el.addEventListener('input', e => { if (e.target.id === 'aiIn') AI.text = e.target.value; });
    el.addEventListener('keydown', e => { if (e.target.id === 'aiIn' && e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); aiRun(); } });
    el.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b || b.disabled) return;
      if (b.dataset.aieng) { AI.engine = b.dataset.aieng; paintAi(); }
      else if (b.id === 'aiGo') aiRun();
      else if (b.id === 'aiUndo') aiUndo();
      else if (b.dataset.aiskip) { const s0 = aiSel(); AI.skip = s0 && AI.skip !== s0.key ? s0.key : ''; aiSelPaint(); }
      else if (b.dataset.aiact) {                          // a mograph step's hand-off to Claude
        const l = AI.log[+b.dataset.ailine]; if (!l) return;
        if (b.dataset.aiact === 'copy') {
          const ok = () => toast('Copied. Paste it in Claude and attach ' + l.file + '.');
          // the helper's pbcopy when the browser refuses the clipboard
          navigator.clipboard.writeText(l.prompt || '').then(ok, () => fetch('/api/mograph/copy', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text: l.prompt || '' }) })
            .then(r => r.json()).then(j => j.ok ? ok() : toast('Could not copy. Try again.')).catch(() => toast('Could not copy. Try again.')));
        }
        else fetch('/api/mograph/show', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ file: l.file }) }).then(r => r.json()).then(j => { if (j.error) toast(j.error); }).catch(() => toast('CASV’s helper did not answer.'));
      }
    });
  }
  const gen = $('#gen');
  // a field's visible label names it for assistive tech too (the helpers emit a sibling label with no `for`)
  function labelFields(root) {
    root.querySelectorAll('.vs-f').forEach(f => { const lb = f.querySelector(':scope > label'), c = f.querySelector('input,select,textarea'); if (!lb || !c || c.getAttribute('aria-label')) return;
      const t = [...lb.childNodes].filter(x => x.nodeType === 3 || (x.nodeType === 1 && x.tagName !== 'S' && x.tagName !== 'BUTTON')).map(x => x.textContent).join(' ').replace(/\s+/g, ' ').trim(); if (t) c.setAttribute('aria-label', t); });
    root.querySelectorAll('.vs-row').forEach(r => { const c = r.querySelector('select,input'), sp = r.querySelector(':scope > span'); if (c && sp && !c.getAttribute('aria-label')) c.setAttribute('aria-label', sp.textContent.trim()); });
  }
  gen.addEventListener('toggle', e => { const a = e.target.dataset && e.target.dataset.acc; if (a) ACC[a] = e.target.open; }, true);
  gen.addEventListener('keydown', e => { const el = e.target.closest('[data-qcancel],[data-qsel]'); if (el && e.target === el && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); e.stopPropagation(); el.click(); } });
  gen.addEventListener('input', e => {
    const id = e.target.id;
    if (id === 'muText') MU.text = e.target.value; else if (id === 'muLen') { MU.len = e.target.value; MU.quote = null; }
    else if (id === 'voText' || id === 'voTarget') { VO[id === 'voText' ? 'text' : 'target'] = e.target.value; const hn = document.getElementById('voHint'); if (hn) hn.innerHTML = voHint(); }
    else if (id === 'voVoice') { VO.voice = e.target.value; try { localStorage.setItem(VOKEY, VO.voice); } catch (x) {} VO.quote = null; renderGen(); }
    else if (id === 'voTone') { if (e.target.value) voInsert(e.target.value); }
    else if (e.target.dataset.vos) { VO[e.target.dataset.vos] = +e.target.value; VO.quote = null; }
    else if (e.target.dataset.sa) { const [i, k] = e.target.dataset.sa.split(':'), L = P.sayAs || []; if (L[+i]) { L[+i][k] = e.target.value.slice(0, 60); VO.quote = null; save(); } }
  });
  gen.addEventListener('click', e => {
    const q = a => e.target.closest('[' + a + ']'); let el;
    if ((el = q('data-gtab'))) { gtab = el.dataset.gtab; renderGen(); }
    else if ((el = q('data-qcancel'))) { e.stopPropagation(); const id = el.dataset.qcancel, c = P.clips.find(x => x.job && x.job.id === id);
      if (c) animCancel(c); else api('/api/animate/cancel', { id }).catch(() => {}).then(() => { JOBS = JOBS.filter(j => j.id !== id); renderGen(); }); }
    else if (e.target.closest('#qClear')) { const ids = JOBS.filter(j => jobActive(j) && !jobClip(j) && jobStale(j)).map(j => j.id);
      Promise.all(ids.map(id => api('/api/animate/cancel', { id }).catch(() => {}))).then(() => { JOBS = JOBS.filter(j => ids.indexOf(j.id) < 0); renderGen(); toast(ids.length + (ids.length === 1 ? ' stalled job' : ' stalled jobs') + ' cleared.'); }); }
    else if ((el = q('data-qsel'))) { sel = { kind: 'clip', id: el.dataset.qsel }; rtab = 'sel'; const sp = span('clip', find(sel)); if (sp) seek(sp[0]); renderAll(); }
    else if (e.target.closest('#voHear')) voHear();
    else if (e.target.closest('#muBtn')) muMake(false);
    else if (e.target.closest('#muGo')) muMake(true);
    else if (e.target.closest('#muCancel')) { MU.quote = null; renderGen(); }
    else if ((el = q('data-mum'))) { MU.model = el.dataset.mum; MU.quote = null; renderGen(); }
    else if ((el = q('data-vot'))) voInsert(el.dataset.vot);
    else if ((el = q('data-voe'))) { VO.eng = el.dataset.voe; VO.quote = null; renderGen(); }
    else if ((el = q('data-saadd'))) { mark(); (P.sayAs = P.sayAs || []).push({ a: '', b: '' }); ACC.sayas = true; save(); renderGen(); const f = gen.querySelector('[data-sa="' + (P.sayAs.length - 1) + ':a"]'); if (f) f.focus(); }
    else if ((el = q('data-sax'))) { mark(); (P.sayAs || []).splice(+el.dataset.sax, 1); save(); renderGen(); }
    else if (e.target.closest('#voBtn')) voMake(false);
    else if (e.target.closest('#voGo')) voMake(true);
    else if (e.target.closest('#voCancel')) { VO.quote = null; renderGen(); }
  });
  const insp = $('#insp');
  { const W = $('#brp'), I = $('#brpIn');      // Brand, above its button
    $('#brpX').innerHTML = ico('close'); $('#brpX').addEventListener('click', () => { brShow(false); const b = document.querySelector('.casv-brbtn'); if (b) b.focus(); });
    I.addEventListener('pointerdown', e => { if (e.target.matches('input[type=range]')) mark(); });
    I.addEventListener('input', e => brandInput(e, I));
    I.addEventListener('click', e => { if (brandClick(e)) return; });
    W.addEventListener('keydown', e => { if (e.key === 'Escape') { e.stopPropagation(); $('#brpX').click(); } });
    document.addEventListener('casvbrandtoggle', () => brShow(!brOpen));
    document.addEventListener('casvside', () => { if (!loading) renderInspector(); });
  }
  // the ADM permit and the wordmark's, the partner's and the QR code's sliders, wherever Brand is drawn
  function brandInput(e, root) {
    const d = e.target.dataset;
    if (d.adm) {                              // the ADM permit: digits only, as CAS keeps it
      const v = admDigits(e.target.value); if (e.target.value !== v) e.target.value = v;
      if (!e.target.dataset.marked) { mark(); e.target.dataset.marked = '1'; }
      P.brand.adm = v; dirty = true; save(); return true;
    }
    if (d.br) {
      P.brand[d.br] = +e.target.value; pTint = null;
      const o = root.querySelector('[data-out="' + d.br + '"]'); if (o) o.textContent = e.target.value + (d.unit || '');
      dirty = true; save(); return true;
    }
    return false;
  }
  insp.addEventListener('toggle', e => { const a = e.target.dataset && e.target.dataset.acc; if (a === 'anim') animOpen = e.target.open; else if (a === 'prompt') promptOpen = e.target.open; else if (a === 'more') moreOpen = e.target.open; else if (a) ACC[a] = e.target.open; }, true);
  insp.addEventListener('pointerdown', e => { if (e.target.matches('input[type=range]')) mark(); });
  insp.addEventListener('focusin', e => { if (e.target.matches('input:not([type=range]),textarea,select')) mark(); });
  insp.addEventListener('input', e => {
    const it = find(sel), d = e.target.dataset;
    if (brandInput(e, insp)) return;
    if (d.lkr) {                              // a look slider
      lookSet({ [d.lkr]: +e.target.value }); const o = insp.querySelector('[data-out="' + d.lkr + '"]'); if (o) o.textContent = e.target.value + (d.unit || '');
      dirty = true; save(); return;
    }
    if (d.lkc != null) {                      // a colour picked by hand is locked, as in CAS
      const L = Object.assign({}, CK.LOOK_DEF, P.look), i = +d.lkc, pal = L.pal.slice(), lock = L.lock.slice(); pal[i] = e.target.value.toUpperCase(); lock[i] = 1;
      lookSet({ pal, lock }); const sw = e.target.parentNode; if (sw) sw.style.background = pal[i];
      dirty = true; save(); return;
    }
    if (d.lkf) { gfLoad(); return; }          // the font is taken on change (below), once it names a family
    if (!it || rtab !== 'sel') return;
    if (e.target.id === 'genPrompt') {        // a prompt edited by hand is kept as it is, and remembers what it was written for
      const v = e.target.value, pv = preOn(it), first = pv ? !it.pv.prompt : it.genPromptBy !== 'you';
      if (pv) { it.pv.prompt = v; if (!it.pv.promptFor || first) it.pv.promptFor = promptSig(it); if (first) { dirty = true; save(); renderInspector(); return; } const n = document.getElementById('genPromptN'); if (n) { n.textContent = pCount(v); delete n.dataset.over; } dirty = true; save(); return; }
      if (first) { it.genPromptBy = 'you'; if (!it.genPromptFor) it.genPromptFor = promptSig(it); }
      it.genPrompt = v;
      if (first) { dirty = true; save(); renderInspector(); return; }   // shows "Edited by you" and the way back; the caret is kept
      const n = document.getElementById('genPromptN'); if (n) { n.textContent = pCount(v); if (v.length > PMAX) n.dataset.over = '1'; else delete n.dataset.over; }
      dirty = true; save(); return;
    }
    if (d.ir) {
      let v = +e.target.value; const k = d.ir;
      const o = insp.querySelector('[data-out="' + k + '"]'); if (o) o.textContent = e.target.value + (d.unit || '');
      if (k === 'spd') {
        retime(it, sel.kind, () => setRate(it, sel.kind, v / 100));
        { const du = insp.querySelector('[data-n="dur"]'); if (du && sel.kind !== 'clip') du.value = it.dur.toFixed(2); }   // Lasts follows the speed
        const fi = insp.querySelector('[data-n="fit"]'), nt = insp.querySelector('#rateNote'); if (fi) fi.value = (sel.kind === 'clip' ? clipLen(it) : it.dur).toFixed(2); if (nt) nt.innerHTML = rateNote(it);
      }
      else if (k === 'rlo' || k === 'rhi' || k === 'rat') {
        if (!it.ramp) return;
        setRamp(it, k === 'rat' ? { at: v / 100 } : { [k === 'rlo' ? 'lo' : 'hi']: v });
        const fi = insp.querySelector('[data-n="fit"]'), nt = insp.querySelector('#rateNote'); if (fi) fi.value = clipLen(it).toFixed(2); if (nt) nt.innerHTML = rateNote(it);
      }
      else if (sel.kind === 'logo' && (k === 'w' || k === 'x' || k === 'y')) lgeoW(it)[k] = v;
      else if (k === 'sph' && it.m) it.m.h = v;
      else it[k] = k === 'vol' ? v / 100 : v;
      if (k === 'genDur') {                    // the price follows the slider; the prompt's beats are rewritten on release (change)
        const gb = insp.querySelector('#animNow'), gs = insp.querySelector('#genWhat'); if (gb && !gb.disabled) gb.textContent = 'Generate · ' + genCredits(it) + ' credits'; if (gs) gs.textContent = genWhat(it);
        dirty = true; save(); return;
      }
    } else if (d.cf && it.m) {                // a component's words (CAS's module fields)
      const v = e.target.value;
      if (d.cf === '#text') { const a = String(it.m.text || '').split('\n'); a[+d.ci] = v.replace(/\n/g, ' '); it.m.text = a.join('\n'); }
      else if (d.ci != null) { const a = it.m[d.cf] = (it.m[d.cf] || []).slice(); if (d.cp) a[+d.ci] = Object.assign({}, a[+d.ci], { [d.cp]: v }); else a[+d.ci] = v; }
      else it.m[d.cf] = v;
      dirty = true; save(); renderTimeline(); alNoteLine(); return;
    } else if (d.ic != null && it.m) { it.icons = Object.assign({}, it.icons, { [d.ic]: e.target.value.trim() }); dirty = true; save(); return; }
    else if (d.s) it[d.s] = e.target.value;
    else if (d.n) {
      const v = parseFloat(e.target.value); if (!isFinite(v)) return;
      const m = media[it.mid];
      if (d.n === 'at') it.at = Math.max(0, v);
      else if (d.n === 'dur') it.dur = clamp(v, .2, (sel.kind === 'audio' || (sel.kind === 'logo' && m && m.kind === 'video')) && m ? (m.dur - (it.in || 0)) / (it.rate || 1) : 600);
      else if (d.n === 'fit') {                              // play the same stretch of the file in exactly v seconds
        const clip = sel.kind === 'clip', span = (clip ? clipLen(it) : it.dur) * (it.rate || 1); retime(it, sel.kind, () => setRate(it, sel.kind, span / Math.max(.2, v)));
        const o = insp.querySelector('#rateNote'), len = clip ? clipLen(it) : it.dur; if (o) o.innerHTML = rateNote(clip ? { rate: it.rate, dur: len, out: 1 } : it, v);
        const sl = insp.querySelector('[data-ir="spd"]'), so = insp.querySelector('[data-out="spd"]'), pc = Math.round((it.rate || 1) * 100); if (sl) sl.value = pc; if (so) so.textContent = pc + '%';
      }
      else if (d.n === 'out') it.out = clamp(v, .2, 120);
    } else return;
    dirty = true; save(); renderTimeline(); alNoteLine();
  });
  insp.addEventListener('change', e => {
    const d = e.target.dataset || {}; rtPlan = null;
    if (d.ir === 'spd' || /^r(lo|hi|at)$/.test(d.ir || '')) renderAll();
    if (d.ir === 'genDur') renderInspector();   // the prompt's beats follow the new length
    if (d.s === 'anim') renderInspector();      // an effect with its own controls (3D's Moves by, tracking's line)
    if (d.lkc != null) renderAll();             // the hex and the readability scores
    if (d.lkf) {                                // a font: only a family the catalog knows, with its weights
      const n = e.target.value.trim().toLowerCase(), f = lookFonts().find(x => x.n.toLowerCase() === n);
      if (!f) { toast('Pick a font from the list.'); renderInspector(); return; }
      mark(); lookSet({ ['f' + d.lkf]: f.n, ['w' + d.lkf]: f.w }); save(); renderAll();
    }
  });   // the prompt's beats follow the new length
  $('#rtabs').addEventListener('click', e => { const b = e.target.closest('[data-rtab]'); if (b) { rtab = b.dataset.rtab; docAsked = rtab === 'doc'; renderInspector(); } });
  insp.addEventListener('click', e => {
    if (scriptClick(e) || brandClick(e)) return;
    const it = find(sel), b = e.target.closest('button'); if (!b) return;
    if (b.dataset.nt != null) { if (playing) pause(); seek(+b.dataset.nt); return; }
    if (b.dataset.all != null && it) return allApply(it, b.dataset.all);
    if (b.dataset.gpopen != null) return setPage('gen');
    if (!it || rtab !== 'sel') return;
    if (b.dataset.mv) { mark(); it.move = b.dataset.mv; renderAll(); return; }
    if (b.dataset.gd) { mark(); it.genDur = +b.dataset.gd; renderAll(); return; }
    if (b.dataset.gm) { mark(); it.genModel = b.dataset.gm; it.genDur = genDurOf(it); renderAll(); return; }
    if (b.dataset.gq) { mark(); it.genMode = b.dataset.gq; delete it.genRes; delete it.genBit; renderAll(); return; }
    if (b.dataset.gr) { mark(); it.genRes = b.dataset.gr; it.genMode = /1080p|4k/.test(it.genRes) ? 'pro' : 'std'; renderAll(); return; }
    if (b.dataset.gb) { mark(); it.genBit = b.dataset.gb; renderAll(); return; }
    if (b.dataset.gp) { mark(); it.pmode = b.dataset.gp; it.people = it.pmode !== 'no'; renderAll(); return; }
    if (b.dataset.gpadd) return peopleAdd(it);
    if (b.dataset.gx) { mark(); it.genExt = b.dataset.gx === '1'; renderAll(); return; }
    if (b.id === 'descBtn') return descSend(it);
    if (b.id === 'descCancel') { const id = it.descJob; mark(); delete it.descJob; JOBS = JOBS.filter(j => j.id !== id); api('/api/animate/cancel', { id }).catch(() => {}); renderAll(); return; }
    if (b.id === 'promptReset' && preOn(it)) { mark(); delete it.pv.prompt; delete it.pv.promptFor; renderAll(); return; }
    if (b.id === 'promptReset') { mark(); delete it.genPrompt; delete it.genPromptBy; delete it.genPromptFor; delete it.descErr; renderAll(); return; }
    if (b.dataset.mvall) { mvAll = true; renderInspector(); return; }
    if (b.id === 'detachBtn') return detachAudio(it);
    if (b.id === 'extBtn') return extendPhoto(it);
    if (b.dataset.mkcut) { cutAtMarkers(b.dataset.mkcut, it); return; }
    if (b.id === 'rateReset') { mark(); rtPlan = null; retime(it, sel.kind, () => setRate(it, sel.kind, 1)); rtPlan = null; save(); renderAll(); return; }
    if (b.dataset.ramp != null) { mark(); rtPlan = null; setRamp(it, b.dataset.ramp ? Object.assign({ k: b.dataset.ramp }, { a: undefined, b: undefined }) : null); rtPlan = null; save(); renderAll(); return; }
    if (b.dataset.tropen != null) { trOpen(it.id, b); return; }
    if (b.id === 'animBtn') return animSend(it);
    if (b.id === 'animNow') return animSend(it, true);
    if (b.id === 'animGo') return animRun(it);
    if (b.id === 'animCancel') return animCancel(it);
    if (b.dataset.hi) {                       // wrap the selection (or the word under the caret) in the marker, or unwrap it
      const ta = insp.querySelector('[data-s="' + b.dataset.hi + '"]'), v = ta.value; let a = ta.selectionStart, z = ta.selectionEnd;
      if (a === z) { while (a > 0 && !/[\s*]/.test(v[a - 1])) a--; while (z < v.length && !/[\s*]/.test(v[z])) z++; }
      if (a === z) return;
      mark(); let nv, na, nz;
      if (v.slice(a - 2, a) === '**' && v.slice(z, z + 2) === '**') { nv = v.slice(0, a - 2) + v.slice(a, z) + v.slice(z + 2); na = a - 2; nz = z - 2; }
      else if (v.slice(a, a + 2) === '**' && v.slice(z - 2, z) === '**' && z - a >= 4) { nv = v.slice(0, a) + v.slice(a + 2, z - 2) + v.slice(z); na = a; nz = z - 4; }
      else { nv = v.slice(0, a) + '**' + v.slice(a, z) + '**' + v.slice(z); na = a + 2; nz = z + 2; }
      it[b.dataset.hi] = nv; ta.value = nv; ta.focus(); ta.setSelectionRange(na, nz);
      dirty = true; save(); renderTimeline(); return;
    }
    if (b.dataset.almv) return alMove(it, +b.dataset.almv);
    if (b.dataset.al) { mark(); if (sel.kind === 'logo') { it.x = it.y = 50; delete it.sq; } if (it.hand) { delete it.hand[P.size]; if (!Object.keys(it.hand).length) delete it.hand; } if (b.dataset.al === 'join' && it.call === 'cta') it.y = 50; if (b.dataset.al === 'join' && !it.call && sel.kind === 'text') alJoinOn(it); it.auto = 1; renderAll(); return; }
    if (b.id === 'iDel') return del();
    if (b.id === 'iDup') return dup();
    if (b.id === 'trkAgain') { delete it.trk; delete it.trks; Object.keys(TRK).forEach(k => { if (k.split('|')[0] === it.id) delete TRK[k]; }); Object.keys(trkAsk.k).forEach(k => { if (k.split('|')[0] === it.id) trkAsk.k[k] = ''; }); dirty = true; trkNote(it); return; }
    if (b.id === 'previewBtn') { seek(it.at); play(); const stopAt = it.at + it.dur; const iv = setInterval(() => { if (!playing || T >= stopAt) { clearInterval(iv); if (playing) pause(); } }, 40); return; }
    if (it.m && (b.dataset.cadd || b.dataset.crm || b.dataset.ck || (b.dataset.k && b.dataset.k[0] === '_'))) {   // a component's lists and flags
      mark();
      if (b.dataset.k) it.m[b.dataset.k.slice(1)] = b.dataset.v === '1';
      else if (b.dataset.ck) { if (b.dataset.cv) it.m[b.dataset.ck] = b.dataset.cv; else delete it.m[b.dataset.ck]; }
      else if (b.dataset.cadd) { const k = b.dataset.cadd;
        if (k === '#text') it.m.text = (it.m.text ? it.m.text + '\n' : '') + 'New ' + (it.m.type === 'steps' ? 'step' : 'point');
        else (it.m[k] = (it.m[k] || []).slice()).push(k === 'cols' ? { l: 'Label', v: 'Figure' } : 'New tag'); }
      else { const [k, i] = b.dataset.crm.split(':');
        if (k === '#text') { const a = String(it.m.text || '').split('\n'); a.splice(+i, 1); it.m.text = a.join('\n'); }
        else { it.m[k] = (it.m[k] || []).slice(); it.m[k].splice(+i, 1); } }
      renderAll(); return;
    }
    if (b.dataset.place) {
      mark(); const g = G(); delete it.auto;
      const q = lgeoW(it);
      if (b.dataset.place === 'corner') { q.x = (g.w - g.r) / g.w * 100 - q.w / 2; q.y = (g.h - g.b) / g.h * 100 - 4; } else { q.x = 50; q.y = 50; }
      renderAll(); return;
    }
    if (b.dataset.k) {
      mark(); const v = b.dataset.v; it[b.dataset.k] = v === 'true' ? true : v === 'false' ? false : v;
      if (b.dataset.k === 'pos') delete it.hand;               // a new edge: the layout places it there
      if (b.dataset.k === 'capOn' && it.capOn && !P.texts.length && !P.logos.length && !P.audio.some(a => a !== it && a.capOn)) P.lay = 1;
      if (b.dataset.k === 'capOn' && it.capOn) { if (!it.capN) it.capN = '2'; if (!it.capStyle) it.capStyle = 'plain'; if (!it.capSize) it.capSize = 'M'; if (!it.capCase) it.capCase = 'caps'; if (it.capHi == null) it.capHi = true; }
      renderAll();
    }
  });

  // ── export: the canvas and the mix are recorded as the video plays ───────────────────
  let rec = null, recDest = null, recCancel = false;
  // `cb` (Send to CAS): the recorded file is handed to it instead of being downloaded; null = nothing recorded.
  function exportVideo(cb) {
    if (typeof cb !== 'function') cb = null;
    if (!exportVideo._mt) { const w = matteWait(); if (w) { exportVideo._mt = 1; w.then(() => { try { exportVideo(cb); } finally { exportVideo._mt = 0; } }); return; } }
    if (lookOn() && !exportVideo._ready) { lookReady().then(() => { exportVideo._ready = 1; try { exportVideo(cb); } finally { exportVideo._ready = 0; } }); return; }
    if (!total()) { toast('Add a video first.'); if (cb) cb(null); return; }
    { const wait = usedCold(); if (wait.length) {      // never record a clip that has not arrived
      if (exportVideo._ld) { if (cb) cb(null); return; } exportVideo._ld = 1; toast('Loading the clips first…');
      Promise.all(wait.map(need)).then(() => { exportVideo._ld = 0; exportVideo(cb); }, () => { exportVideo._ld = 0; toast('Some clips could not be loaded, so nothing was exported. Try again in a moment.'); if (cb) cb(null); }); return; } }
    if (!window.MediaRecorder || !cv.captureStream) { toast('This browser cannot record video. Use Chrome.'); if (cb) cb(null); return; }
    const mime = ['video/mp4;codecs=avc1.640028,mp4a.40.2', 'video/mp4;codecs=avc1,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm'].find(m => MediaRecorder.isTypeSupported(m));
    ensureCtx(); pause(); sel = null; renderAll(); seek(0); recCancel = false;
    $('#ov').dataset.on = '1'; $('#ovP').style.width = '0';
    const start = () => {
      const stream = cv.captureStream(30); recDest = actx.createMediaStreamDestination(); master.connect(recDest);
      recDest.stream.getAudioTracks().forEach(t => stream.addTrack(t));
      const chunks = []; rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 12000000, audioBitsPerSecond: 192000 });
      rec.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
      rec.onstop = () => {
        try { master.disconnect(recDest); } catch (e) {}
        stream.getTracks().forEach(t => t.stop());
        exporting = false; delete $('#ov').dataset.on; rec = null;
        if (recCancel) { if (cb) cb(null); return; }
        const blob = new Blob(chunks, { type: mime.split(';')[0] });
        const ext = mime.indexOf('mp4') > 0 ? 'mp4' : 'webm', a = document.createElement('a'), want = total();
        a.href = URL.createObjectURL(blob);
        a.download = 'provident-video_' + P.size + '.' + ext;
        // 2026-11-13: two exports of four came out 1.6 s and 2.9 s long from a 32 s video (the sound
        // engine was suspended; see ready() below). Never hand over a short file silently: measure it.
        const chk = document.createElement('video'); chk.muted = true; chk.preload = 'metadata';
        const give = () => { if (cb) { URL.revokeObjectURL(a.href); return cb(blob); } document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
          const srt = srtText();               // the captions as .srt, same name, when the video has any
          if (srt) setTimeout(() => { const s = document.createElement('a'); s.href = URL.createObjectURL(new Blob([srt], { type: 'application/x-subrip' })); s.download = a.download.replace(/\.\w+$/, '.srt'); document.body.appendChild(s); s.click(); s.remove(); setTimeout(() => URL.revokeObjectURL(s.href), 60000); }, 400);
          toast('Saved ' + a.download + (srt ? ' and its captions (.srt)' : '') + ' to Downloads.'); };
        let settled = false; const settle = ok => { if (settled) return; settled = true; chk.removeAttribute('src'); if (ok) give(); else { URL.revokeObjectURL(a.href); toast('That export came out short, so it was not saved. Press Export video again.'); if (cb) cb(null); } };
        chk.onloadedmetadata = () => settle(!isFinite(chk.duration) || chk.duration >= want * .9);
        chk.onerror = () => settle(true); setTimeout(() => settle(true), 5000);
        chk.src = a.href;
      };
      exporting = true; rec.start(500); play();
    };
    // wait for the first frame to be decoded before recording
    let n = 0; const wait = () => { sync(); const a = clipAt(0), el = a && vel[a.c.id]; if (!el || (el.readyState >= 2 && !el.seeking) || n++ > 80) { draw(); start(); } else setTimeout(wait, 50); };
    // The sound engine must be RUNNING before anything is recorded. Suspended (the browser has not
    // seen a real click on this page yet), the recording's sound track carries no time, the file
    // comes out a few seconds long, and the videos refuse to play so the timeline crawls. That was
    // the cause of the short exports of 2026-11-13 (the test pressed Export from a script).
    const stop = () => { delete $('#ov').dataset.on; toast('The sound could not start, so nothing was exported. Click anywhere on the page, then press Export video again.'); if (cb) cb(null); };
    let m = 0; const ready = () => { if (actx.state === 'running') return wait(); if (m++ > 30) return stop(); const p = actx.resume(); if (p && p.catch) p.catch(() => {}); setTimeout(ready, 50); };
    ready();
  }
  function finishExport() { setTimeout(() => { if (rec && rec.state !== 'inactive') rec.stop(); }, 200); }
  setInterval(() => { if (exporting) { $('#ovP').style.width = (T / Math.max(.01, total()) * 100) + '%'; $('#ovC').textContent = fmt(T) + ' of ' + fmt(total()); } }, 120);
  $('#ovX').addEventListener('click', () => { recCancel = true; casStop = true; pause(); if (rec && rec.state !== 'inactive') rec.stop(); else { exporting = false; delete $('#ov').dataset.on; } });
  // ── Send to CAS ──────────────────────────────────────────────────────────────────────
  // The editor stays on this computer; CAS on the website holds the Google sign-in and the ad
  // sets. So CASV records BOTH sizes (Reel, then Square: twice the video's length), parks them with
  // a poster in the local server's outbox, and CAS's "Add video" fetches them from this computer
  // and uploads them into the ad set's Drive folder. `P.cas` remembers the outbox id, so sending
  // again replaces the same video and the reviewers' comments find their way back (casNotes).
  let casStop = false, casBusy = false;
  const CAS_SITE = () => { try { return localStorage.getItem('provident-casv-site') || 'https://design-studio.ngrok-free.dev/'; } catch (e) { return 'https://design-studio.ngrok-free.dev/'; } };
  // The wordmark opens PDS itself (the live site, in its own app or a new tab), never the copy of
  // the site that sits in CASV's folder, and never inside CASV's app window (2026-11-27).
  { const wm = document.querySelector('.p-top .p-wm'); if (wm) { wm.href = CAS_SITE(); wm.target = '_blank'; wm.rel = 'noopener'; } }
  // ── SAVE TO THE AD SET'S DRIVE FOLDER (2026-11-26, by request) ─────────────────────────
  // Google refuses a sign-in from this page's address (localhost), so Save opens a small window of
  // the Design Studio site (casv-save.html), which is signed in. That window reads the project and
  // its media from the working folder on this Mac (/api/work/…) and writes them to
  // <ad set folder>/Video: <name>.casv (the project) and <name> Assets/ (one file per media item,
  // named by its role: video-01.mp4, photo-01.jpg, music-01.mp3 …). The two talk by postMessage:
  // the window says `ready`, this page answers `go` once everything is written to the working
  // folder, the window answers `saved` with the ad set and the file names it gave.
  // P.drive = { set: { name, folder }, names: { mediaId: file }, at, sig }. `sig` is the project as
  // it was saved, so the button reads Saved until something changes.
  const hashOf = t => { let h = 5381; for (let i = 0; i < t.length; i++) h = ((h << 5) + h + t.charCodeAt(i)) | 0; return (h >>> 0).toString(36) + '.' + t.length.toString(36); };
  const driveSig = () => { const o = Object.assign({}, P); delete o.drive; return hashOf(JSON.stringify(o)); };
  const siteOrigin = () => { try { return new URL(CAS_SITE()).origin; } catch (e) { return ''; } };
  let drivePend = '';
  function drivePaint() {
    const b = $('#saveBtn'); if (!b || !b.firstChild) return;
    const d = P.drive, saved = !!(d && d.sig && d.sig === driveSig()), l = b.querySelector('.vs-l2'), want = saved ? 'Saved' : 'Save';
    if (l.textContent !== want) l.textContent = want;
    if (saved) b.dataset.saved = '1'; else delete b.dataset.saved;
    b.disabled = !total();
    b.title = d && d.set ? (saved ? 'Saved in ' : 'Save to ') + d.set.name + ' › Video on Google Drive' + (d.at ? ' · last saved ' + new Date(d.at).toLocaleString([], { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '')
      : 'Save this video and every file it uses to an ad set’s Google Drive folder';
    b.setAttribute('aria-label', want + (d && d.set ? ' to ' + d.set.name : ' to Google Drive'));
    const sb = $('#setBtn'); if (sb) sb.hidden = !(d && d.set);
    syncPaint();
  }
  async function driveGo(mode) {
    if (!WS.ok) { toast('Restart the Video Studio on this computer, then try again: it is running an older helper.'); return; }
    if (mode !== 'open') {
      if (!total()) { toast('Add a video first.'); return; }
      if (!P.name) {
        const n = await ask('Name this video', 'The name is used for its files in the ad set’s Google Drive folder.', 'Continue', (P.cas && P.cas.title) || '');
        if (n == null) return;
        if (!n.trim()) { toast('Name the video first.'); return; }
        P.name = n.trim().slice(0, 60); renderAll();
      }
      clearTimeout(saveT); WS.setItem(PKEY, JSON.stringify(P)); drivePend = driveSig();
    }
    const w = window.open(CAS_SITE().replace(/\/?$/, '/') + 'casv-save.html#' + mode + '.' + (location.port || '80'), 'casv-save', 'width=520,height=680');
    if (!w) toast('Allow pop-ups for this page, then press ' + (mode === 'open' ? 'Open' : 'Save') + ' again.');
  }
  window.addEventListener('message', async e => {
    const d = e.data, site = siteOrigin();
    if (!site || e.origin !== site || !d || d.casv !== 1) return;
    if (d.what === 'ready') { await WS.flush(); await DB.idle(); try { e.source.postMessage({ casv: 1, what: 'go' }, site); } catch (x) {} }
    else if (d.what === 'saved') driveSaved(d);
    else if (d.what === 'linked') driveLinked(d);
    else if (d.what === 'sync') { syncS = d.state === 'off' ? null : Object.assign({}, d, { seen: Date.now() }); syncPaint(); if (d.state === 'ok') syncPull(); }
    else if (d.what === 'token') dlTake(d);
    else if (d.what === 'opened') casInbox();
  });
  function driveSaved(d) {
    if (!d || !d.set || !/^[\w-]{10,}$/.test(d.set.folder || '') || (P.drive && d.at && P.drive.at === d.at)) return;
    const names = {}; Object.keys(d.names || {}).slice(0, 500).forEach(k => { if (/^[a-z0-9]{4,16}$/.test(k) && /^[a-z]+-\d{2,3}\.[a-z0-9]{2,5}$/.test(d.names[k])) names[k] = d.names[k]; });
    P.drive = { set: { name: String(d.set.name || 'Ad set').slice(0, 120), folder: d.set.folder }, names, at: +d.at || Date.now(), sig: drivePend || driveSig() };
    save(); drivePaint(); toast('Saved to ' + P.drive.set.name + ' › Video on Google Drive');
  }
  // the save window also leaves its answer in the working folder, for a browser that cut the two
  // windows apart: read when this page is looked at again
  const driveAsk = async () => {
    if (!WS.ok) return;
    try {
      const v = ((await (await fetch('/api/work/state')).json()).state || {}).drive; if (!v) return;
      await fetch('/api/work/state', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ key: 'drive', value: null }) });
      const a = JSON.parse(v); if (a && a.what === 'linked') driveLinked(a); else driveSaved(a);
    } catch (e) {}
  };
  // THE DRIVE LINK (2026-11-27, by request): the site's window (casv-save.html#sync) keeps the
  // library and <ad set>/Video/Assets on Drive the same while it is open: what is imported here
  // goes up, what is in the folder comes down into the working folder. This side links the video,
  // opens the window, shows its state on the cloud button and on each library file, and takes in
  // files the window downloaded (syncPull). A video's link is P.drive.set, the same as Save's.
  // THE DRIVE LINK RUNS IN CASV (2026-12-01, by request: "redesign this and dont make it as a pop
  // window, make it still a pop but part of the main window, and have progress bar and indicator of
  // completed"). Google refuses a sign-in on localhost, so the site's brief window
  // (casv-save.html#auth) signs in, links the ad set the first time, hands over a one-hour access
  // token and closes. CASV then talks to Google Drive itself (Drive allows it from any page with a
  // token) and keeps the library and <ad set>/Video/Assets the same, the way the old #sync window did:
  // what is imported goes up, named by its role; what is in the folder comes down; nothing is
  // deleted. The pass lives in this page and in the helper's memory (a reload keeps it), never on disk.
  // The library's Google Drive section shows it all: an overall bar, a bar per file, and Completed.
  let syncS = null, syncWin = null;      // syncS: an older #sync window's heartbeat, still honoured
  const DL = { pass: null, assets: '', assetsOf: '', phase: 'idle', msg: '', files: [], total: 0, done: 0, bytes: 0, bytesDone: 0, at: 0, busy: false, ups: 0, downs: 0 };
  const dlOk = () => !!(DL.pass && DL.pass.exp > Date.now() + 60000);
  const syncOn = () => dlOk() || !!(syncS && Date.now() - syncS.seen < 15000);
  function driveLinked(d) {
    if (!d || !d.set || !/^[\w-]{10,}$/.test(d.set.folder || '')) return;
    if (P.drive && P.drive.set && P.drive.set.folder === d.set.folder) return;
    P.drive = Object.assign({}, P.drive, { set: { name: String(d.set.name || 'Ad set').slice(0, 120), folder: d.set.folder } });
    save(); drivePaint(); syncPaint(); renderLib(); toast('Linked to ' + P.drive.set.name + ' › Video › Assets on Google Drive');
    dlRun();                            // signed in already: bring the folder in straight away
  }
  function syncGo() {                   // the brief sign-in window (a click opens it, so it is not blocked)
    if (!WS.ok) { toast('Restart the Video Studio on this computer, then try again: it is running an older helper.'); return; }
    clearTimeout(saveT); WS.setItem(PKEY, JSON.stringify(P));
    const w = window.open(CAS_SITE().replace(/\/?$/, '/') + 'casv-save.html#auth.' + (location.port || '80'), 'casv-auth', 'width=440,height=560');
    syncWin = w || null;
    if (!w) { toast('Allow pop-ups for this page, then press Sign in again.'); return; }
    DL.phase = 'signin'; DL.msg = ''; dlPaint();
  }
  function dlTake(d) {
    if (!d || !d.at || !(+d.exp > Date.now())) return;
    DL.pass = { at: String(d.at), exp: +d.exp, base: /^https?:\/\/[^/]+$/.test(d.base || '') ? d.base : 'https://www.googleapis.com' };
    DL.msg = ''; if (DL.phase === 'signin') DL.phase = 'idle'; dlRun();
  }
  async function dlRestore() { try { dlTake(await (await fetch('/api/drive/token', { cache: 'no-store' })).json()); } catch (e) {} }
  // ── Google Drive, straight from this page ──
  const GFOLDER = 'application/vnd.google-apps.folder', GF = 'id,name,mimeType,size,parents,modifiedTime', GALL = '&supportsAllDrives=true';
  const gq1 = v => "'" + String(v).replace(/\\/g, '\\\\').replace(/'/g, "\\'") + "'";
  async function gd(path, opt) {
    const o = Object.assign({}, opt); o.headers = Object.assign({ Authorization: 'Bearer ' + DL.pass.at }, (opt && opt.headers) || {});
    const r = await fetch(DL.pass.base + path, o);
    if (r.status === 401) { DL.pass = null; throw new Error('signin'); }
    if (!r.ok) throw new Error('Google Drive answered ' + r.status + '.');
    return r;
  }
  async function gq(qs) {
    const out = []; let tok = '';
    do { const d = await (await gd('/drive/v3/files?q=' + encodeURIComponent(qs) + '&fields=nextPageToken,files(' + GF + ')&pageSize=1000&includeItemsFromAllDrives=true&corpora=allDrives' + GALL + (tok ? '&pageToken=' + tok : ''))).json();
      out.push(...(d.files || [])); tok = d.nextPageToken || ''; } while (tok);
    return out;
  }
  async function gfolder(parent, name) {
    const f = (await gq(gq1(parent) + ' in parents and trashed=false')).find(x => x.mimeType === GFOLDER && x.name === name); if (f) return f.id;
    return (await (await gd('/drive/v3/files?fields=id' + GALL, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name, mimeType: GFOLDER, parents: [parent] }) })).json()).id;
  }
  async function gput(parent, name, blob, onp) {        // made empty first, then filled, with its progress
    const f = await (await gd('/drive/v3/files?fields=id' + GALL, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name, parents: [parent], mimeType: blob.type || undefined }) })).json();
    return new Promise((res, rej) => {
      const x = new XMLHttpRequest(); x.open('PATCH', DL.pass.base + '/upload/drive/v3/files/' + f.id + '?uploadType=media' + GALL);
      x.setRequestHeader('Authorization', 'Bearer ' + DL.pass.at); x.setRequestHeader('Content-Type', blob.type || 'application/octet-stream');
      x.upload.onprogress = e => { if (e.lengthComputable) onp(e.loaded); };
      x.onload = () => { if (x.status === 401) { DL.pass = null; rej(new Error('signin')); } else if (x.status < 300) res(f.id); else rej(new Error('Google Drive answered ' + x.status + '.')); };
      x.onerror = () => rej(new Error('The upload was cut off.'));
      x.send(blob);
    });
  }
  async function gget(id, onp) {                         // the bytes, counted as they arrive
    const r = await gd('/drive/v3/files/' + id + '?alt=media' + GALL);
    if (!r.body) return r.blob();
    const rd = r.body.getReader(), parts = []; let n = 0;
    for (;;) { const c = await rd.read(); if (c.done) break; parts.push(c.value); n += c.value.length; onp(n); }
    return new Blob(parts, { type: r.headers.get('Content-Type') || '' });
  }
  // what a file is called in Assets: its role on the timeline, then a number (as the save window names it)
  const DEXT = { 'video/mp4': 'mp4', 'video/quicktime': 'mov', 'video/webm': 'webm', 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/svg+xml': 'svg', 'image/gif': 'gif',
    'audio/mpeg': 'mp3', 'audio/mp3': 'mp3', 'audio/wav': 'wav', 'audio/x-wav': 'wav', 'audio/wave': 'wav', 'audio/mp4': 'm4a', 'audio/x-m4a': 'm4a', 'audio/aac': 'aac', 'audio/ogg': 'ogg', 'audio/webm': 'webm' };
  const DTYPE = { mp4: 'video/mp4', mov: 'video/quicktime', m4v: 'video/mp4', webm: 'video/webm', mp3: 'audio/mpeg', m4a: 'audio/mp4', wav: 'audio/wav', aac: 'audio/aac', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', gif: 'image/gif', svg: 'image/svg+xml' };
  const dExt = md => { const t = String(md.type || '').split(';')[0].trim().toLowerCase(), n = /\.([a-z0-9]{2,5})$/i.exec(md.name || ''); return DEXT[t] || (n ? n[1].toLowerCase() : md.kind === 'video' ? 'mp4' : md.kind === 'audio' ? 'mp3' : 'jpg'); };
  const dType = f => { const mt = String(f.mimeType || ''); return /^(video|audio|image)\//.test(mt) ? mt : DTYPE[String(f.name || '').split('.').pop().toLowerCase()] || mt; };
  const dKind = t => /^video\//.test(t) ? 'video' : /^audio\//.test(t) ? 'audio' : /^image\//.test(t) ? 'image' : '';
  function dRole(md) {
    const has = l => (l || []).some(x => x && x.mid === md.id);
    if (has(P.clips)) return md.kind === 'image' ? 'photo' : 'video';
    const a = (P.audio || []).find(x => x && x.mid === md.id);
    if (a) return a.track === 'music' ? 'music' : /voice/i.test(md.name || '') ? 'voiceover' : 'sound';
    if (has(P.logos)) return 'graphic';
    return md.kind === 'audio' ? 'sound' : md.kind === 'video' ? 'video' : md.kind === 'logo' ? 'graphic' : 'photo';
  }
  function dNames(used) {
    const names = {}, taken = {}, old = (P.drive && P.drive.names) || {}, order = {};
    [P.clips, P.audio, P.logos].forEach(l => (l || []).forEach(x => { if (x && x.mid && order[x.mid] == null) order[x.mid] = Object.keys(order).length; }));
    used.sort((a, b) => (order[a.id] == null ? 1e6 : order[a.id]) - (order[b.id] == null ? 1e6 : order[b.id]));
    used.forEach(md => { const o = old[md.id], want = dRole(md) + '-'; if (o && o.indexOf(want) === 0 && o.split('.').pop() === dExt(md) && !taken[o]) { names[md.id] = o; taken[o] = 1; } });
    used.forEach(md => {
      if (names[md.id]) return;
      const role = dRole(md), ext = dExt(md), busy = stem => Object.keys(taken).some(k => k.split('.')[0] === stem); let n = 1, nm;
      do { nm = role + '-' + (n < 10 ? '0' : '') + n; n++; } while (busy(nm));
      names[md.id] = nm + '.' + ext; taken[names[md.id]] = 1;
    });
    return names;
  }
  const dMeta = (md, add) => { const o = Object.assign({}, md, add); delete o.size; delete o.mtime; return fetch('/api/work/meta', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: md.id, meta: o }) }); };
  // one round: look, plan every file that has to move (so the bar is true from the start), move them
  async function dlRun() {
    if (DL.busy || !WS.ok || !(P.drive && P.drive.set)) return;
    if (!dlOk()) { if (DL.phase !== 'signin') { DL.phase = 'signin'; dlPaint(); syncPaint(); } return; }
    DL.busy = true; DL.phase = DL.phase === 'done' ? 'done' : 'check'; DL.msg = ''; dlPaint();
    const set = P.drive.set, pid = P.id;
    try {
      if (DL.assetsOf !== set.folder) { DL.assets = await gfolder(await gfolder(set.folder, 'Video'), 'Assets'); DL.assetsOf = set.folder; }
      const lib = ((await (await fetch('/api/work/list')).json()).media || []).filter(m => !m.pid || m.pid === pid);
      const there = (await gq(gq1(DL.assets) + ' in parents and trashed=false')).filter(f => f.mimeType !== GFOLDER);
      const byId = {}, byName = {}, owned = {}, plan = [];
      there.forEach(f => { byId[f.id] = f; byName[f.name] = f; });
      const names = dNames(lib.slice());
      lib.forEach(md => { if (md.gid && byId[md.gid]) owned[md.gid] = 1; });
      for (const md of lib) {
        if (md.gid && byId[md.gid]) continue;
        let nm = md.gname || names[md.id]; const same = byName[nm];
        if (same && !owned[same.id] && (!same.size || +same.size === md.size)) { await dMeta(md, { gid: same.id, gname: same.name }); owned[same.id] = 1; continue; }   // a Save already wrote it
        if (same) { let n = 2; const stem = nm.replace(/\.[^.]+$/, ''), ext = nm.split('.').pop(); while (byName[stem + '-' + n + '.' + ext]) n++; nm = stem + '-' + n + '.' + ext; }
        byName[nm] = { id: '', name: nm };
        plan.push({ up: 1, md, row: { id: '', n: nm, s: md.size || 0, st: 'wait', up: 1, got: 0 } });
      }
      const rows = there.map(f => {
        const type = dType(f), kind = dKind(type), r = { id: f.id, n: f.name, s: +f.size || 0, type, kind, got: 0,
          st: !kind || /\.casv$/i.test(f.name) ? 'skip' : owned[f.id] ? 'ok' : 'wait' };
        if (r.st === 'wait') plan.push({ row: r });
        return r;
      });
      DL.files = rows.concat(plan.filter(x => x.up).map(x => x.row));
      DL.total = plan.length; DL.done = 0; DL.bytes = plan.reduce((t, x) => t + (x.row.s || 0), 0); DL.bytesDone = 0;
      if (plan.length) DL.phase = 'run';
      dlPaint();
      for (const x of plan) {
        const r = x.row, base = DL.bytesDone; r.st = x.up ? 'up' : 'down'; dlPaint();
        const onp = n => { r.got = n; DL.bytesDone = base + Math.min(n, r.s || n); dlTick(); };
        try {
          if (x.up) {
            const b = await (await fetch('/api/work/media?id=' + x.md.id)).blob();
            const gid = await gput(DL.assets, r.n, new Blob([b], { type: String(x.md.type || b.type || '').split(';')[0] || 'application/octet-stream' }), onp);
            await dMeta(x.md, { gid, gname: r.n }); r.id = gid; r.st = 'sent'; DL.ups++;
          } else {
            const blob = await gget(r.id, onp), id = Math.random().toString(36).slice(2, 12);
            if (!r.s) r.s = blob.size;
            await fetch('/api/work/media?id=' + id, { method: 'PUT', body: blob });
            await fetch('/api/work/meta', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, meta: { id, kind: r.kind, name: r.n.replace(/\.[^.]+$/, ''), pid, at: Date.now(), type: r.type, gid: r.id, gname: r.n } }) });
            r.st = 'new'; DL.downs++; syncPull();
          }
          r.got = r.s;
        } catch (e) { if (e.message === 'signin') throw e; r.st = 'fail'; r.why = (e && e.message) || String(e); }
        DL.done++; DL.bytesDone = base + (r.s || 0); dlPaint();
      }
      DL.phase = DL.files.some(f => f.st === 'fail') ? 'partial' : 'done'; DL.at = Date.now();
    } catch (e) {
      if (e.message === 'signin') DL.phase = 'signin'; else { DL.phase = 'error'; DL.msg = (e && e.message) || String(e); }
    } finally { DL.busy = false; dlPaint(); syncPaint(); }
  }
  function syncPaint() {
    const b = $('#syncBtn'); if (!b) return;
    const linked = !!(P.drive && P.drive.set), bad = DL.phase === 'error' || DL.phase === 'partial', run = DL.phase === 'run' || DL.phase === 'check';
    const st = !linked ? 'off' : bad ? 'bad' : run ? 'run' : syncOn() ? 'on' : 'idle';
    if (b.dataset.s !== st) { b.dataset.s = st; b.innerHTML = ico(st === 'on' || st === 'run' ? 'cloud_done' : st === 'off' ? 'cloud_upload' : 'cloud_off'); }
    const t = !linked ? 'Link this video to an ad set: what you import goes to its Video › Assets folder on Google Drive, and what is there comes into the library'
      : bad ? 'Google Drive: ' + (DL.msg || 'some files did not move') + ' Open the Google Drive panel.'
      : run ? 'Google Drive: syncing ' + DL.done + ' of ' + DL.total
      : syncOn() ? 'Google Drive: in step with ' + P.drive.set.name + ' › Video › Assets'
      : 'Google Drive: sign in to keep this video in step with ' + P.drive.set.name + ' › Video › Assets';
    b.title = t; b.setAttribute('aria-label', t);
  }
  // THE GOOGLE DRIVE PANEL (the library's section): Sync now / Sign in, an overall bar, a bar per
  // file while it moves, and Completed with the time it last checked.
  let dsOpen = false, dsSig = '';
  function dsSync() {
    dsOpen = true; dsSig = '';
    if (!(P.drive && P.drive.set) || !dlOk()) syncGo(); else dlRun();
    renderLib();
  }
  const mb = n => n >= 1048576 ? (Math.round(n / 104857.6) / 10) + ' MB' : Math.max(1, Math.round((n || 0) / 1024)) + ' KB';
  const midName = (n, w) => { n = String(n || ''); if (n.length <= w) return n; const tail = Math.min(14, Math.floor(w / 2.5)); return n.slice(0, w - tail - 1) + '…' + n.slice(-tail); };
  const DST = { wait: 'Waiting', up: 'Uploading', down: 'Downloading', ok: 'In the library', new: 'Added', sent: 'Sent to Drive', fail: 'Did not move', skip: 'Not used here' };
  function dlStatus() {
    const linked = !!(P.drive && P.drive.set), n = DL.files.filter(f => f.st !== 'skip').length, inn = DL.files.filter(f => f.st === 'ok' || f.st === 'new' || f.st === 'sent').length;
    const when = DL.at ? new Date(DL.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '';
    if (!linked) return ['idle', 'Link this video to its ad set: what you import goes to Video › Assets, and what is there comes in.'];
    if (DL.phase === 'signin' || !dlOk()) return ['signin', 'Sign in to Google to sync. A small window opens for a moment and closes by itself.'];
    if (DL.phase === 'error') return ['bad', DL.msg || 'Google Drive did not answer.'];
    if (DL.phase === 'run') { const cur = DL.files.find(f => f.st === 'up' || f.st === 'down');
      return ['run', (cur ? (cur.st === 'up' ? 'Uploading ' : 'Downloading ') : 'Moving ') + Math.min(DL.done + 1, DL.total) + ' of ' + DL.total + ' · ' + mb(DL.bytesDone) + ' of ' + mb(DL.bytes)]; }
    if (DL.phase === 'check' && !DL.at) return ['run', 'Checking Video › Assets…'];
    if (DL.phase === 'partial') return ['bad', 'Completed with ' + DL.files.filter(f => f.st === 'fail').length + ' problem(s) · checked ' + when + '. Press Sync now to try them again.'];
    if (DL.at) return ['done', 'Completed · ' + (n ? inn + ' of ' + n + (n === 1 ? ' file' : ' files') + ' in step' : 'the folder is empty') + ' · checked ' + when];
    return ['idle', 'Press Sync now to bring in what is in Video › Assets.'];
  }
  function driveSec() {
    const linked = !!(P.drive && P.drive.set), s = dlStatus(), pct = DL.bytes ? DL.bytesDone / DL.bytes : DL.total ? DL.done / DL.total : 0;
    const btn = !linked ? 'Link and sync' : s[0] === 'signin' ? 'Sign in' : s[0] === 'run' ? 'Syncing…' : 'Sync now';
    let h = '<div class="vs-sec vs-ds" id="dsSec" data-st="' + s[0] + '"><div class="vs-dsh">' + ico(s[0] === 'done' ? 'cloud_done' : linked ? (s[0] === 'signin' ? 'cloud_off' : 'cloud_done') : 'cloud_upload') +
      '<span><b>Google Drive</b></span><button class="vs-mini' + (s[0] === 'signin' || s[0] === 'run' ? '' : ' vs-icb') + '" data-dsync="1" aria-label="' + btn + '"' + (s[0] === 'run' ? ' data-busy="1"' : '') +
      ' title="' + (linked ? 'Bring in every file in Video › Assets on Google Drive, and send up what is only on this computer' : 'Link and sync: choose the ad set this video belongs to; what you import goes to its Video › Assets folder, and what is there comes in') + '">' + (s[0] === 'signin' || s[0] === 'run' ? btn : ico('cloud_upload')) + '</button></div>' +
      '<s class="vs-dss">' + (linked ? esc(P.drive.set.name) + ' › Video › Assets' : 'Not linked to an ad set yet') + '</s>' +
      '<div class="vs-dsp" role="status" aria-live="polite"><p data-k="' + s[0] + '">' + (s[0] === 'done' ? ico('cloud_done') : '') + '<span id="dsMsg">' + esc(s[1]) + '</span></p>' +
      (s[0] === 'run' ? '<div class="vs-dsbar" role="progressbar" aria-label="Google Drive sync" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + Math.round(pct * 100) + '"><i id="dsAll" style="transform:scaleX(' + pct.toFixed(3) + ')"></i></div>' : '') + '</div>';
    const rows = DL.files.filter(f => f.st !== 'skip' || dsOpen);
    if (rows.length) {
      h += '<details class="vs-dsl"' + (dsOpen || s[0] === 'run' ? ' open' : '') + ' data-dsl="1"><summary>Files in Video › Assets (' + DL.files.length + ')</summary><ul>' +
        DL.files.map((f, i) => '<li data-st="' + f.st + '"' + (f.why ? ' title="' + esc(f.why) + '"' : ' title="' + esc(f.n) + '"') + '><b>' + esc(midName(f.n, 34)) + '</b><s>' + (f.s ? mb(f.s) + ' · ' : '') + '<em data-dsr="' + i + '">' + DST[f.st] + '</em></s>' +
          (f.st === 'up' || f.st === 'down' ? '<div class="vs-dsbar sm"><i data-dsb="' + i + '" style="transform:scaleX(' + (f.s ? Math.min(1, f.got / f.s) : 0).toFixed(3) + ')"></i></div>' : '') + '</li>').join('') + '</ul></details>';
    }
    return h + '</div>';
  }
  function dlPaint() {
    syncPaint();
    const el = $('#dsSec'); if (!el || !['media', 'audio', 'logos'].includes(tab)) return;
    const sig = DL.phase + '|' + DL.done + '|' + DL.at + '|' + dlOk() + '|' + dsOpen + '|' + DL.files.map(f => f.st).join(',');
    if (sig === dsSig) return; dsSig = sig;
    const t = document.createElement('div'); t.innerHTML = driveSec(); el.replaceWith(t.firstChild);
  }
  function dlTick() {                    // the bars only, many times a second, without redrawing
    const pct = DL.bytes ? DL.bytesDone / DL.bytes : 0, a = $('#dsAll'); if (a) { a.style.transform = 'scaleX(' + pct.toFixed(3) + ')'; a.parentNode.setAttribute('aria-valuenow', Math.round(pct * 100)); }
    const m = $('#dsMsg'), s = dlStatus(); if (m && s[0] === 'run') m.textContent = s[1];
    DL.files.forEach((f, i) => { const b = document.querySelector('[data-dsb="' + i + '"]'); if (b && f.s) b.style.transform = 'scaleX(' + Math.min(1, f.got / f.s).toFixed(3) + ')'; });
  }
  // files the Drive link downloaded, and the Drive ids it wrote, come into the library
  let syncBusy = false;
  async function syncPull() {
    if (syncBusy || !WS.ok) return; syncBusy = true;
    try {
      const list = ((await (await fetch('/api/work/list')).json()).media || []).filter(m => m.pid === P.id);
      let changed = false;
      for (const m of list) {
        const have = media[m.id];
        if (have) { if (m.gid && have.gid !== m.gid) { have.gid = m.gid; have.gname = m.gname; changed = true; } continue; }
        try {
          const b = await (await fetch('/api/work/media?id=' + m.id)).blob();
          const rec = Object.assign({}, m, { blob: new Blob([b], { type: m.type || b.type }) }); delete rec.size; delete rec.mtime;
          await probe(rec); delete rec._newPoster; media[rec.id] = rec; DB.put(dbRec(rec)); changed = true;
          if (!DL.busy) toast(rec.name + ' came in from Google Drive.');
        } catch (e) {}
      }
      if (changed) renderLib();
    } catch (e) {} finally { syncBusy = false; }
  }
  // every 20 s while signed in and linked; an older #sync window, if one is open, is still honoured
  setInterval(async () => {
    if (!(P.drive && P.drive.set) && WS.ok) await driveAsk();   // linked from the sign-in window
    if (P.drive && P.drive.set && WS.ok && !dlOk()) {
      try { const v = ((await (await fetch('/api/work/state')).json()).state || {}).sync, d = v && JSON.parse(v);
        if (d && d.at && Date.now() - d.at < 15000) { syncS = Object.assign({}, d, { seen: d.at }); syncPull(); } } catch (e) {}
    }
    syncPaint();
  }, 5000);
  setInterval(() => { if (dlOk() && P.drive && P.drive.set && document.visibilityState === 'visible') dlRun(); }, 20000);
  $('#lib').addEventListener('toggle', e => { if (e.target.dataset && e.target.dataset.dsl) { dsOpen = e.target.open; dsSig = ''; } }, true);
  dlRestore();
  window.addEventListener('focus', driveAsk);
  const recordOnce = () => new Promise(res => exportVideo(res));
  const wait = ms => new Promise(r => setTimeout(r, ms));
  async function sendToCas() {
    if (casBusy || exporting) return;
    if (!total()) { toast('Add a video first.'); return; }
    const first = P.texts.find(t => !t.call && t.text), def = (P.cas && P.cas.title) || P.name || (first ? plain(first.text).replace(/\s+/g, ' ').slice(0, 60) : 'Video');
    const title = await ask('Send this video to CAS', 'CASV records the Reel 9:16 and then the Square 1:1, which takes twice the video\'s length. Keep this tab in front until it finishes.', 'Record and send', def);
    if (title == null) return;
    const keep = P.size, id = (P.cas && P.cas.id) || uid() + uid().slice(0, 2), out = {};
    casBusy = true; casStop = false;
    try {
      const up = async (part, blob) => { const r = await fetch('/api/outbox/file?id=' + id + '&part=' + part, { method: 'PUT', body: blob }); if (!r.ok) throw new Error('outbox'); };
      for (const size of ['9x16', '1x1']) {
        P.size = size; pTint = null; fitCanvas(); renderAll();
        if (size === '9x16') {                // the poster: a frame a third of the way in, before anything is recorded
          seek(Math.min(total() * .33, 4)); await wait(900); sync(); draw(); await wait(250); draw();
          const jpg = await new Promise(r => cv.toBlob(r, 'image/jpeg', .82));
          if (jpg) await up('poster', jpg);
        }
        $('#ovT').textContent = size === '9x16' ? 'Recording the Reel 9:16 (1 of 2)' : 'Recording the Square 1:1 (2 of 2)';
        const blob = await recordOnce();
        if (!blob || casStop) throw new Error('stopped');
        if (blob.type.indexOf('mp4') < 0) throw new Error('mp4');
        await up(size, blob);
        out[size] = { bytes: blob.size, w: SIZES[size].w, h: SIZES[size].h };
      }
      const cas = { id, title: title.trim() || 'Video', at: Date.now() };
      // the project and its media ride along, so CAS can keep them in the ad set's Drive folder
      let packed = 0;
      try { $('#ovT').textContent = 'Packing the project'; const pk = await casPack(Object.assign({}, P, { size: keep, cas })); await up('project', pk); packed = pk.size; } catch (e) {}
      const r = await fetch('/api/outbox/meta', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, title: cas.title, dur: Math.round(total() * 100) / 100, sizes: out, project: packed }) });
      if (!r.ok) throw new Error('outbox');
      P.cas = cas;
      casDone(!!packed);
    } catch (e) {
      toast(e.message === 'mp4' ? 'This browser did not record an MP4. Use Chrome.' : e.message === 'outbox' ? 'Could not reach the local server, so nothing was sent. Is serve.py running?' : 'Nothing was sent to CAS.');
    } finally {
      P.size = keep; pTint = null; fitCanvas(); $('#ovT').textContent = 'Exporting the video'; casBusy = false; save(); renderAll();
    }
  }
  // SEND BACK TO CAS (2026-11-17): the video CAS asked for (Edit in CASV) is recorded once at 9:16 and
  // parked as the outbox part `bg` of the id CAS gave; CAS is watching for it and places it as the
  // design's video background (and saves it with the project on Drive). Sending again replaces it.
  async function sendBack() {
    if (casBusy || exporting || !P.casBg) return;
    if (!total()) { toast('Add a video first.'); return; }
    const keep = P.size; casBusy = true; casStop = false;
    try {
      P.size = '9x16'; pTint = null; fitCanvas(); renderAll();
      $('#ovT').textContent = 'Recording the 9:16 for ' + (P.casBg.app || 'CAS');
      const blob = await recordOnce();
      if (!blob || casStop) throw new Error('stopped');
      if (blob.type.indexOf('mp4') < 0) throw new Error('mp4');
      const r = await fetch('/api/outbox/file?id=' + P.casBg.id + '&part=bg', { method: 'PUT', body: blob });
      if (!r.ok) throw new Error('outbox');
      P.casBg.sent = Date.now();
      toast('Sent back to ' + (P.casBg.app || 'CAS') + '. It plays behind the design there in a few seconds.');
    } catch (e) {
      toast(e.message === 'mp4' ? 'This browser did not record an MP4. Use Chrome.' : e.message === 'outbox' ? 'Could not reach the local server, so nothing was sent. Is serve.py running?' : 'Nothing was sent back to ' + (P.casBg.app || 'CAS') + '.');
    } finally {
      P.size = keep; pTint = null; fitCanvas(); $('#ovT').textContent = 'Exporting the video'; casBusy = false; save(); renderAll();
    }
  }
  // Comments a reviewer left on the video's timeline in CAS. CAS posts them to the local server when
  // the designer opens the video there ("Send comments to CASV"); they show as numbered pins on the
  // ruler and as a list while nothing is selected. Read-only here: they are answered in CAS.
  let CASN = [];
  function casNotesHtml() {
    if (!P.cas) return '';
    const open = CASN.filter(n => !n.done);
    return '<div class="vs-sec">' + H('Comments from CAS', CASN.length ? open.length + ' open' : '') + (CASN.length
      ? CASN.map((n, i) => '<button class="vs-cm" data-nt="' + (+n.t || 0) + '"' + (n.done ? ' data-done="1"' : '') + ' title="Jump to this moment"><i>' + (i + 1) + '</i><b>' + fmt(+n.t || 0) + (n.by ? ' · ' + esc(n.by) : '') + (n.done ? ' · done' : '') + '</b><s>' + esc(n.text) + '</s></button>').join('') +
        '<span class="vs-note">Click one to jump to it. Send the video to CAS again once they are dealt with.</span>'
      : '<div class="vs-none">“' + esc(P.cas.title) + '” was sent to CAS. Comments left on its timeline there appear here.</div>') + '</div>';
  }
  async function casNotes() {
    if (!P.cas || document.hidden || exporting) return;
    try {
      const r = await fetch('/api/outbox/notes?id=' + P.cas.id), j = await r.json(), n = Array.isArray(j.notes) ? j.notes : [];
      if (JSON.stringify(n) !== JSON.stringify(CASN)) { CASN = n; renderTimeline(); if (rtab === 'doc') renderInspector(); }
    } catch (e) {}
  }
  setInterval(casNotes, 15000); setTimeout(casNotes, 1200);
  // ONE FILE HOLDS THE PROJECT (2026-11-16): 'CASV', the header's length, the header (the project,
  // this computer's own logos, a row per media file), then the media files end to end. Only the
  // media the project uses goes in. CAS keeps the file in the ad set's Drive folder; casUnpack
  // reads it back on any computer.
  async function casPack(proj) {
    const bad0 = DB.bad;
    (proj.clips || []).forEach(c => { const k = preTaken(c) && !c.pv.photo && prePhoto(c); if (k) c.pv = Object.assign({}, c.pv, { photo: k }); });   // takes from before c.pv.photo: their photo travels too
    const used = JSON.stringify(proj), recs = ((await DB.all(m => used.indexOf('"' + m.id + '"') >= 0)) || []).filter(r => r.blob && used.indexOf('"' + r.id + '"') >= 0);
    if (DB.bad) { DB.bad = bad0; throw new Error('media'); }        // never a project file with files missing from it
    let logos = []; try { logos = JSON.parse(WS.getItem(LKEY) || '[]'); } catch (e) {}
    const head = new TextEncoder().encode(JSON.stringify({ casv: 1, at: Date.now(), project: proj, logos,
      media: recs.map(r => ({ id: r.id, kind: r.kind, name: r.name, type: r.blob.type, size: r.blob.size, dur: r.dur, w: r.w, h: r.h, poster: r.poster, peaks: r.peaks, cuts: r.cuts, cutsV: r.cutsV, pv: r.pv })) }));
    const pre = new DataView(new ArrayBuffer(8)); pre.setUint32(0, 0x43415356); pre.setUint32(4, head.length);
    return new Blob([pre.buffer, head].concat(recs.map(r => r.blob)), { type: 'application/octet-stream' });
  }
  async function casUnpack(blob) {
    const pre = new DataView(await blob.slice(0, 8).arrayBuffer());
    if (blob.size < 8 || pre.getUint32(0) !== 0x43415356) throw new Error('not a project');
    const n = pre.getUint32(4), head = JSON.parse(await blob.slice(8, 8 + n).text()); let off = 8 + n;
    if (!head.project || head.project.v !== 1) throw new Error('not a project');
    const recs = (head.media || []).map(m => { const b = blob.slice(off, off + m.size, m.type); off += m.size; return { id: m.id, kind: m.kind, name: m.name, blob: b, dur: m.dur, w: m.w, h: m.h, poster: m.poster, peaks: m.peaks, cuts: m.cuts, cutsV: m.cutsV, pv: m.pv }; });
    if (off !== blob.size) throw new Error('cut short');
    return { head, recs };
  }
  // CAS's "Open in Video Studio" left a project on this computer (the local server's inbox). Opening
  // it REPLACES the project here, so it asks first. The new media is stored before anything old is
  // removed; if the browser has no room, nothing changes.
  const inboxSeen = {};
  async function casInbox() {
    if (document.hidden || exporting || casBusy || loading || $('#ask').open) return;
    let row = null;
    try { const j = await (await fetch('/api/inbox/list')).json(); row = (j.projects || []).find(p => !inboxSeen[p.id + ':' + p.at]); } catch (e) { return; }
    if (!row) return;
    inboxSeen[row.id + ':' + row.at] = 1;
    const done = () => fetch('/api/inbox/done', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: row.id }) }).catch(() => {});
    // handed over by the Grok bot (row.from): like Open project, the video open here is kept as the last video
    if (row.from) {
      if (!(await ask('Open “' + row.title + '” from ' + row.from + '?', row.from + ' made this video and handed it over to you.' + (total() ? ' It replaces the video open here, which is kept: Reopen the last video brings it back.' : ''), 'Open it'))) { done(); return; }
      let u = null;
      try { u = await casUnpack(await (await fetch('/api/inbox/file?id=' + row.id)).blob()); } catch (e) { toast('That project could not be opened. Nothing was changed.'); return; }
      await putProject(u, done); return;
    }
    const yes = await ask('Open “' + row.title + '” from CAS', 'CAS sent this project from its ad set’s Drive folder. Opening it replaces the project that is open here now' + (total() ? ', which is not saved anywhere else unless you sent it to CAS' : '') + '.', 'Open it');
    if (!yes) { done(); return; }
    try {
      const u = await casUnpack(await (await fetch('/api/inbox/file?id=' + row.id)).blob());
      pidIn(u);
      // only the replaced video's own files go (it used to be every video's on this Mac)
      const mine = m => !m.pid || m.pid === P.id, old = (DB.facts ? await DB.facts(mine) : ((await DB.all()) || []).filter(mine)).map(r => r.id), keep = {};
      if (DB.bad) throw new Error('media');
      for (const r of u.recs) { keep[r.id] = 1; await DB.putStrict(r); }
      loading = true; clearTimeout(saveT);
      WS.setItem(PKEY, JSON.stringify(u.head.project));
      try { const own = JSON.parse(WS.getItem(LKEY) || '[]'), have = {}; own.forEach(o => { have[o.id] = 1; }); (u.head.logos || []).forEach(o => { if (o && o.id && !have[o.id]) own.push(o); }); WS.setItem(LKEY, JSON.stringify(own)); } catch (e) {}
      for (const id of old) if (!keep[id]) await DB.del(id);
      await done(); await WS.flush();
      location.reload();
    } catch (e) { loading = false; toast(e && e.name === 'QuotaExceededError' ? 'This browser has no room for that project’s media. Nothing was changed.' : 'That project could not be opened. Nothing was changed.'); }
  }
  setInterval(casInbox, 15000); setTimeout(casInbox, 2500);
  // OPEN PROJECT (2026-11-19, by request: "theres casv made by grok bots"): a .casv file from disk,
  // by the top bar's button, the empty timeline's link or dropped on the window. Unlike the inbox it
  // keeps the replaced video as the last video (PREV) and deletes no media, so Reopen the last video
  // brings it back whole.
  const isCasv = f => !!f && /\.casv$/i.test(f.name || '');
  async function openProject(file) {
    if (!file || exporting || casBusy || loading || $('#ask').open) return;
    let u = null;
    try { u = await casUnpack(file); } catch (e) { toast('“' + (file.name || 'That file') + '” is not a Video Studio project (.casv). Nothing was changed.'); return; }
    const nm = (u.head.project.name || (u.head.project.cas && u.head.project.cas.title) || String(file.name || '').replace(/\.casv$/i, '') || 'this project').slice(0, 60);
    if (total() && !(await ask('Open “' + nm + '”?', 'It replaces the video open here. That one is kept: Reopen the last video brings it back' + (P.cas ? '' : ' — it has not been sent to CAS') + '.', 'Open it'))) return;
    await putProject(u);
  }
  function pidIn(u) {
    const pr = u.head.project; if (!pr.id) pr.id = uid() + uid();
    u.recs.forEach(r => { r.pid = pr.id; });
  }
  async function putProject(u, after) {
    pidIn(u);
    try {
      for (const r of u.recs) await DB.putStrict(r);
      loading = true; clearTimeout(saveT);
      if (total()) WS.setItem(PREV, JSON.stringify(P));
      WS.setItem(PKEY, JSON.stringify(u.head.project));
      try { const own = JSON.parse(WS.getItem(LKEY) || '[]'), have = {}; own.forEach(o => { have[o.id] = 1; }); (u.head.logos || []).forEach(o => { if (o && o.id && !have[o.id]) own.push(o); }); WS.setItem(LKEY, JSON.stringify(own)); } catch (e) {}
      if (after) await after();
      await WS.flush(); location.reload();
    } catch (e) { loading = false; toast(e && e.name === 'QuotaExceededError' ? 'This browser has no room for that project’s media. Nothing was changed.' : 'That project could not be opened. Nothing was changed.'); }
  }
  const projIn = document.createElement('input'); projIn.type = 'file'; projIn.accept = '.casv'; projIn.hidden = true; document.body.appendChild(projIn);
  projIn.addEventListener('change', () => { const f = projIn.files[0]; projIn.value = ''; openProject(f); });
  function casDone(packed) {
    const d = document.createElement('div'); d.className = 'vs-ov'; d.dataset.on = '1';
    d.innerHTML = '<div class="vs-dlg" role="dialog" aria-modal="true"><b>Ready for CAS</b><p>The Reel 9:16 and the Square 1:1 are waiting on this computer' + (packed ? ', with this project and its media' : '') + '. In CAS, open the ad set, press <b>Add video</b> on the audience and choose <b>From CASV on this computer</b>.' + (packed ? ' CAS saves the project in the ad set’s Drive folder with the video.' : ' The project could not be packed, so only the video goes to the ad set.') + '</p>' +
      '<div class="vs-dlg-a"><button class="p-ghost" data-go="0">Close</button><button class="p-btn" data-go="1">Open CAS</button></div></div>';
    d.addEventListener('click', e => { const b = e.target.closest('[data-go]'); if (!b && e.target !== d) return; if (b && b.dataset.go === '1') window.open(CAS_SITE(), '_blank', 'noopener'); d.remove(); });
    document.body.appendChild(d);
  }
  function saveFrame() {
    sync(); draw();
    cv.toBlob(b => { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'provident-video_' + P.size + '_frame.png'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 30000); }, 'image/png');
  }

  // ── animate queue: a photo clip goes out as the frame it shows; the finished video comes back ──
  // The local server keeps the queue in `_animate/`; the animate-photos skill (Claude, talking to
  // Higgsfield) works through it. The studio never talks to Higgsfield itself.
  const api = (path, body) => fetch(path, body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : undefined).then(r => r.json());
  // [key, label, Higgsfield model id, credits per second Draft, Full] — measured 2026-11-13, sound ON (clips are generated with their own sound since the same day)
  // MAGI-2 is first, so it is what a photo with no model chosen uses (2026-12-17, by request: "i will use MAGI 2 as my main model").
  const GEN_MODELS = [['magi', 'MAGI-2', 'magi_2', 2.5, 2.5], ['seedance', 'Seedance 2.5', 'seedance_2_5', 7, 16], ['kling', 'Kling 3.0', 'kling3_0', 1.75, 2], ['cinema', 'Cinema Studio', 'cinematic_studio_video_v2', 1.5, 2], ['muse', 'MUSE Video', 'muse_video_2_0', 1, 1]];
  function genModel(c) { return GEN_MODELS.find(m => m[0] === c.genModel) || GEN_MODELS[0]; }
  // HIGGSFIELD'S OWN SETTINGS (2026-11-25, by request: "a built in higgs, specially the duration slider").
  // Limits and prices read from Higgsfield's tool that day with free quotes: Seedance 2.5 takes 4 to 30 s
  // and costs 3 / 7 / 16 / 28 credits a second at 480p / 720p / 1080p / 4K (bitrate does not change the
  // price); Kling 3.0 takes 3 to 15 s, Cinema Studio 3 to 12 s. The button's figure is this table; the
  // exact price is still asked of Higgsfield and confirmed before anything is spent.
  // MAGI-2 (Sand AI, added 2026-11-27 by request): 4 to 30 s, 1080p only, 2.5 credits a second with
  // its own sound (free quotes that day: 12.5 for 5 s, 25 for 10 s with a start photo). One quality,
  // so its Quality pill has a single choice and the job always goes out at 1080p.
  // MUSE Video (Meta's Muse Video 2.0, added 2026-12-21 by request): 4 to 30 s, 720p only, 1 credit a
  // second with its own sound (free quotes that day: 4 / 5 / 10 / 30 credits at 4 / 5 / 10 / 30 s, the same
  // at 9:16 and 1:1). It takes no start image: the photo goes as an image reference, so the clip follows
  // the photo but need not open on it exactly. It cannot follow a previz (not in PRE_FOR).
  const GEN_LIM = { seedance: [4, 30, [4, 10, 15, 20, 30]], magi: [4, 30, [4, 10, 15, 20, 30]], muse: [4, 30, [4, 10, 15, 20, 30]], kling: [3, 15, [3, 5, 10, 15]], cinema: [3, 12, [3, 5, 8, 12]] };
  const GEN_RES = [['480p', '480p', 3], ['720p', '720p', 7], ['1080p', '1080p', 16], ['4k', '4K', 28]];
  function genLim(c) { return GEN_LIM[genModel(c)[0]]; }
  function genDurOf(c) { const l = genLim(c); if (preOn(c)) return clamp(Math.ceil(c.pv.dur - .05), l[0], l[1]); return clamp(Math.round(c.genDur || 5), l[0], l[1]); }
  function genRes(c) { return GEN_RES.find(r => r[0] === c.genRes) || GEN_RES[c.genMode === 'pro' ? 2 : 1]; }
  function genBit(c) { return c.genBit || (c.genMode === 'pro' ? 'high' : 'standard'); }
  const genSeed = c => genModel(c)[0] === 'seedance', GEN_ONE = { magi: '1080p', muse: '720p' }, genOne = c => GEN_ONE[genModel(c)[0]];
  function genQ(c) { return genOne(c) ? genOne(c) : genSeed(c) ? genRes(c)[1] + (genBit(c) === 'high' ? ' · high bitrate' : '') : c.genMode === 'pro' ? 'Pro' : 'Standard'; }
  function genWhat(c) { const mv = mvOf(c); return [mv ? mv[1] : '', genDurOf(c) + ' s', genModel(c)[1], genQ(c)].filter(Boolean).join(' · '); }
  function genCredits(c) { return +(genDurOf(c) * (genSeed(c) ? genRes(c)[2] : genModel(c)[c.genMode === 'pro' ? 4 : 3]) + (extOn(c) ? EXT_CR : 0)).toFixed(2); }
  // THE ANIMATE PANEL, ONE STATE AT A TIME (2026-11-17, by request: "confusing to use"). With no
  // job the panel is the form, and the one thing still missing is said beside the buttons. Once a
  // job exists the form gives way to a status card: what was asked for, where it stands, how long
  // it has been, and what happens when it lands. The server gives no percentage, so the bar is an
  // honest "busy" bar beside a running clock, never a made-up number.
  let JOBS = [];                    // the server's queue as last polled (every job, any project)
  const jobActive = j => j.status === 'queued' || j.status === 'working' || j.status === 'describe';
  // the tool waits 25 minutes at most, so a job still "working" after 40 has lost its worker (the server was restarted)
  const jobStale = j => j.status === 'working' && Date.now() / 1000 - (j.started || j.at || 0) > 2400;
  const jobSince = j => { const t0 = (j.status === 'working' && j.started) || j.at || 0, d = Math.max(0, Math.floor(Date.now() / 1000 - t0)); return !t0 ? '' : d < 3600 ? Math.floor(d / 60) + ':' + String(d % 60).padStart(2, '0') : d < 172800 ? Math.round(d / 3600) + ' h' : Math.round(d / 86400) + ' days'; };
  const jobStep = j => ({ extending: 'Nano Banana is extending the photo to ' + (P.size === '1x1' ? '1:1' : '9:16'), sending:'Sending the photo to Higgsfield', rendering: 'Higgsfield is rendering the clip', downloading: 'Downloading the finished clip' })[j.step] || 'Higgsfield is rendering the clip';
  function queueLine(id) {            // "2nd of 3 waiting · 1 generating"
    const w = JOBS.filter(j => j.status === 'queued').sort((a, b) => (a.at || 0) - (b.at || 0)), g = JOBS.filter(j => j.status === 'working' && !jobStale(j)).length;
    const i = w.findIndex(j => j.id === id), ord = n => n + (n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th');
    return [i >= 0 ? (w.length > 1 ? ord(i + 1) + ' of ' + w.length + ' waiting' : 'The only one waiting') : '', g ? g + ' generating' : ''].filter(Boolean).join(' · ');
  }
  // THE RIGHT PANEL KEEPS ONLY WHAT THE TAKE DECK DOES NOT HAVE (2026-11-26, by request: "remove
  // anything here that is already on the horizontal window"). Move, model, length, quality,
  // Generate, the price, the progress and the queue are the deck's; here: extend, the prompt,
  // extra direction, people, and queueing it for Claude. Hidden while a job is in hand.
  function animHtml(it, sec, f, row) {
    const st = it.job && it.job.status;
    if (st === 'confirm' || st === 'working' || st === 'queued' || st === 'describe') return '';
    const pv = preOn(it);                // the people are the previz's, and /animate-photos does not know how to send one
    return sec('Animate this photo', gpOn() ? (pv ? 'direction and prompt' : 'people, direction and prompt') : 'set the move under the picture',

      (wideOf(it) ? row('<span title="A photo wider than the video is not cropped: Nano Banana 2.1 adds more of the scene above and below first (' + EXT_CR + ' credits). No crops it to the frame.">Extend to ' + (P.size === '1x1' ? '1:1' : '9:16') + '</span>', '<div class="vs-seg s">' + [[1, 'Yes'], [0, 'No']].map(q => '<button data-gx="' + q[0] + '"' + ((extOn(it) ? 1 : 0) === q[0] ? ' data-on="1"' : '') + '>' + q[1] + '</button>').join('') + '</div>') : '') +
      promptBox(it) +
      f('Extra direction <s>optional</s>', '<input class="p-in" data-s="moveNote" value="' + esc(it.moveNote || '') + '" placeholder="Golden hour light">') +
      (pv ? '' : row('<span title="In the scene: people already in the photo carry on with what they are doing, each on their own timing; nobody walks in. Walk in: people enter from the side. No: nobody appears.">People</span>', '<div class="vs-seg">' + [['no', 'No'], ['scene', 'In the scene'], ['walk', 'Walk in']].map(q => '<button data-gp="' + q[0] + '"' + (pplMode(it) === q[0] ? ' data-on="1"' : '') + '>' + q[1] + '</button>').join('') + '</div>') +
      (pplMode(it) === 'scene' ? '<div class="vs-pplx">' + (PPLX.busy === it.id ? '<span class="vs-note" role="status">' + esc(PPLX.msg) + ' <time data-el="' + PPLX.t0 + '">' + mmss((Date.now() - PPLX.t0) / 1000) + '</time></span>'
        : '<button class="p-ghost p-sm" data-gpadd="1" title="The video starts on this exact photo, so the people have to be in it. Paint them in first (about 2 credits); you see the photo before any video is paid for.">' + ico('add') + 'Add people to this photo</button>') + '</div>' : '') +
        '<button class="vs-link" id="animBtn" title="Costs nothing until you run /animate-photos in Claude, which works through the queue"' + (it.move ? '' : ' disabled') + '>Add it to the queue for Claude instead</button>'));
  }
  // THE PROMPT (2026-11-19, by request: "bake this skill in CASV"). The prompt is the
  // photo-to-video-prompt framework's 14 sections. The studio fills them without seeing the photo
  // (promptFor); "Have Claude write it from the photo" queues a free describe job that
  // /animate-photos answers by reading the start frame and writing all 14 from what it sees.
  // Edits by hand are kept. Either kind is flagged, not dropped, when the move, length, size or
  // People change after it was written.
  let promptOpen = false, moreOpen = false, mvAll = false;
  const ACC = {};                      // which of the inspector's small accordions are open
  const acc = (key, title, meta, body) => '<details class="vs-pr" data-acc="' + key + '"' + (ACC[key] ? ' open' : '') + '><summary><b>' + title + '</b><s>' + (meta || '') + '</s>' + CHEV + '</summary><div class="vs-pr-b">' + body + '</div></details>';
  const pCount = p => p.length.toLocaleString() + ' of ' + PMAX.toLocaleString() + ' characters';
  function promptBox(it) {
    const pv = preOn(it); if (!it.move && !pv) return '';
    const by = pv ? (it.pv.prompt ? 'you' : '') : it.genPromptBy, wait = !!it.descJob, p = promptOf(it), stale = pv ? !!it.pv.prompt && it.pv.promptFor !== promptSig(it) : by && it.genPromptFor && it.genPromptFor !== promptSig(it);
    const who = pv && !by ? 'Written from your previz' : wait ? 'Claude is writing it' : by === 'claude' ? 'Written by Claude from the photo' : by === 'you' ? 'Edited by you' : 'The studio\'s template';
    const fw = String(it.genPromptFor || '').split('|'), fm = MOVES.find(m => m[0] === fw[0]);
    const err = it.descErr ? esc(it.descErr).replace(/`([^`]+)`/g, '<b>$1</b>') : '';
    return (pv ? '' : '<div class="vs-f vs-prw">' +
      (wait ? '<div class="vs-jl"><span>Claude is reading the photo and writing the prompt, usually about a minute</span><time data-since="' + it.descJob + '">' + ((JOBS.find(x => x.id === it.descJob) && jobSince(JOBS.find(x => x.id === it.descJob))) || '0:00') + '</time></div><div class="vs-busy"><i></i></div>' +
          '<button class="vs-link" id="descCancel">Stop</button>'
        : '<button class="p-ghost p-sm" id="descBtn" title="Free. Claude looks at the photo (people, room, light, what can move) and writes the prompt from what it sees.">' + (by === 'claude' ? 'Have Claude write it again' : 'Have Claude write it from the photo') + '</button>' +
          '') +
      (err ? '<span class="vs-note vs-bad">Claude could not write it: ' + err + '</span>' : '') + '</div>') +
      '<details class="vs-pr" data-acc="prompt"' + (promptOpen ? ' open' : '') + '><summary><b>Prompt</b><s>' + who + '</s>' + CHEV + '</summary><div class="vs-pr-b">' +
      '<textarea class="p-in" id="genPrompt" rows="10" spellcheck="false" aria-label="Prompt" maxlength="' + PMAX + '"' + (wait ? ' disabled' : '') + '>' + esc(p) + '</textarea>' +
      '<span class="vs-note" id="genPromptN"' + (p.length > PMAX ? ' data-over="1"' : '') + '>' + pCount(p) + '</span>' +
      (stale && pv ? '<span class="vs-note vs-bad">You edited this for an earlier version of the previz. Check it still fits, or go back to the one written for you.</span>' : stale ? '<span class="vs-note vs-bad">Written for ' + esc([fm ? fm[1] : '', fw[1] ? fw[1] + ' s' : '', fw[3] === '1' ? 'people' : ''].filter(Boolean).join(' · ')) + '. The settings have changed since: write it again, or it is used as it is.</span>' : '') +
      (by && !wait ? '<button class="vs-link" id="promptReset">' + (pv ? 'Back to the one written from the previz' : 'Back to the studio\'s template') + '</button>' : '') +
      '</div></details>';
  }
  // the start frame: the photo exactly as this clip frames it, at the video's size
  // (or, when it is extended first, whole and centred between the grey bands)
  function frameFor(c) {
    const m = media[c.mid], im = m && imgFor(m); if (!im || !im.complete || !im.naturalWidth) return null;
    const g = G(), k = document.createElement('canvas'); k.width = g.w; k.height = g.h;
    if (extOn(c)) {
      const x = k.getContext('2d'), b = extBox(c); x.fillStyle = EXT_GREY; x.fillRect(0, 0, g.w, g.h);
      x.drawImage(im, 0, b.y, g.w, b.h); return k.toDataURL('image/jpeg', .92);
    }
    const x = k.getContext('2d'); x.fillStyle = ART.ground; x.fillRect(0, 0, g.w, g.h);
    const fill = c.fit !== 'fit', sc = (fill ? Math.max(g.w / im.naturalWidth, g.h / im.naturalHeight) : Math.min(g.w / im.naturalWidth, g.h / im.naturalHeight)) * (c.z || 100) / 100;
    const dw = im.naturalWidth * sc, dh = im.naturalHeight * sc;
    x.drawImage(im, (g.w - dw) * (c.fx == null ? 50 : c.fx) / 100, (g.h - dh) * (c.fy == null ? 50 : c.fy) / 100, dw, dh);
    return k.toDataURL('image/jpeg', .92);
  }
  // what every job carries so Claude can write the prompt for exactly these settings
  const jobBase = (c, mv) => ({ name: media[c.mid].name, move: mv[1], move_phrase: mv[2], duration: genDurOf(c), resolution: genOne(c) || genRes(c)[0], bitrate: genBit(c), aspect: P.size === '1x1' ? '1:1' : '9:16',
    note: String(c.moveNote || '').trim(), people: pplMode(c) !== 'no' || NOTE_PPL.test(String(c.moveNote || '')), pmode: pplMode(c), sig: promptSig(c), model: genModel(c)[2], mode: c.genMode === 'pro' ? 'pro' : 'std',
    extend: extOn(c) || undefined, ext: extOn(c) ? extBox(c) : undefined, clip: c.id });
  async function descSend(c) {
    const mv = MOVES.find(x => x[0] === c.move); if (!media[c.mid] || !mv) return;
    const photo = frameFor(c); if (!photo) { toast('The photo is still loading. Try again in a moment.'); return; }
    const id = uid() + uid().slice(0, 3);
    try {
      const r = await api('/api/animate/job', Object.assign(jobBase(c, mv), { id, kind: 'describe', prompt: promptFor(c), photo }));
      if (r.error) throw new Error(r.error);
      // a server from before 2026-11-19 drops `kind` and files it as a video to generate: take it back off
      if (r.status !== 'describe') { await api('/api/animate/cancel', { id }).catch(() => {}); toast('The local server is an older copy. Restart it (python3 tools/video-dev/serve.py), then try again.'); return; }
      mark(); c.descJob = id; delete c.descErr;
      JOBS.push({ id, kind: 'describe', status: 'describe', name: media[c.mid].name, move: mv[1], duration: genDurOf(c), photo: id + '.jpg', at: Math.floor(Date.now() / 1000) });
      renderAll(); animWatch(); toast('Claude is reading the photo. The prompt comes back here in about a minute.');
    } catch (e) { toast('Could not reach the local server\'s animate queue (' + e.message + ').'); }
  }
  // the queue, in the Generate panel's Animate tab: every job still waiting or generating, whichever video it is for
  function queueHtml() {
    const all = JOBS.filter(jobActive).sort((a, b) => (a.status === 'working' ? 0 : 1) - (b.status === 'working' ? 0 : 1) || (a.at || 0) - (b.at || 0));
    const act = all.filter(jobClip), oth = all.filter(j => !jobClip(j)), stale = oth.filter(jobStale).length;
    if (!all.length) return '';
    const g = act.filter(j => j.status === 'working' && !jobStale(j)).length, w = act.filter(j => j.status === 'queued').length, dn = act.filter(j => j.status === 'describe').length, x = act.length - g - w - dn;
    const rowOf = j => { const c = jobClip(j); return (
        '<div class="vs-qr" data-st="' + j.status + '"' + (c ? ' data-qsel="' + c.id + '" role="button" tabindex="0" title="Show this clip"' : '') + '><i style="background-image:url(\'/_animate/' + esc(j.photo || '') + '\')"></i>' +
        '<span class="n"><b>' + esc((c && nmOf(media[c.mid])) || nmOf(j) || 'Photo') + '</b><s>' + esc(j.move || '') + ' · ' + (j.duration || 5) + ' s</s>' +
        (j.status === 'working' && !jobStale(j) ? '<div class="vs-busy"><i></i></div>' : '') +
        '<s class="t"' + (jobStale(j) ? ' title="No result came back. It has probably stopped; remove it and generate again."' : '') + '>' + (jobStale(j) ? 'Stalled' : j.status === 'working' ? 'Generating' : j.status === 'describe' ? 'Claude is writing the prompt · free' : j.read ? 'Waiting · Claude writes the prompt first' : 'Waiting') + ' · <time data-since="' + j.id + '">' + jobSince(j) + '</time></s></span>' +
        '<span class="vs-mo" role="button" tabindex="0" data-qcancel="' + j.id + '" aria-label="Remove from the queue" title="Remove from the queue">' + ico('close') + '</span></div>'); };
    return '<div class="vs-sec" id="animQ">' + (act.length ? '<div class="vs-h"><b>Animating</b><s>' + [g ? g + ' generating' : '', w ? w + ' waiting' : '', dn ? dn + (dn === 1 ? ' prompt' : ' prompts') + ' being written' : '', x ? x + ' stalled' : ''].filter(Boolean).join(' · ') + '</s></div>' +
      act.map(rowOf).join('') +
      (w ? '<span class="vs-note">Waiting clips start when you run <b>/animate-photos</b> in Claude, or press <b>Generate</b> on the photo.</span>' : '') : '') +
      (oth.length ? acc('qoth', 'Other videos', oth.length + (oth.length === 1 ? ' job' : ' jobs') + (stale ? ' · ' + stale + ' stalled' : ''), oth.map(rowOf).join('') +
        (stale ? '<div class="vs-acts"><button class="p-ghost p-sm" id="qClear" title="Remove every stalled job that is not in this video. Nothing is refunded or charged.">Clear ' + stale + ' stalled</button></div>' : '')) : '') + '</div>';
  }
  setInterval(() => { document.querySelectorAll('[data-since]').forEach(t => { const j = JOBS.find(x => x.id === t.dataset.since); if (j) t.textContent = jobSince(j); });
    document.querySelectorAll('time[data-el]').forEach(t => { t.textContent = mmss((Date.now() - +t.dataset.el) / 1000); }); barTick(); }, 1000);
  // ── THE GENERATION STRIP (2026-11-26, by request): under the picture, the selected photo's
  // Higgsfield settings in one row with its Generate button, the running job's progress and time,
  // and this video's queue. It drives the same job as the Generate tab (animSend, animRun,
  // animCancel), so the price is still asked for and confirmed before anything is spent.
  // Higgsfield reports no percentage: the bar is the time so far against how long that model has
  // taken on this computer (the median of its finished jobs), and it never claims to be done.
  const EST0 = { seedance_2_5: 200, kling3_0: 160, cinematic_studio_video_v2: 150 };
  function jobEst(j) {
    const ds = JOBS.filter(x => x.model === j.model && x.started && x.done_at && x.done_at > x.started).map(x => x.done_at - x.started).sort((a, b) => a - b);
    return Math.max(30, ds.length >= 3 ? ds[ds.length >> 1] : EST0[j.model] || 180);
  }
  const mmss = d => Math.floor(d / 60) + ':' + String(Math.floor(d % 60)).padStart(2, '0');
  function jobProg(j) {                // { pct, txt } for a job that is generating
    const t = Math.max(0, Date.now() / 1000 - (j.started || j.at || Date.now() / 1000)), e = jobEst(j);
    const pct = t <= e * .9 ? t / e * 100 : Math.min(99, 90 + 9 * (1 - Math.exp(-(t - e * .9) / e)));
    return { pct, txt: mmss(t) + (t <= e ? ' of about ' + mmss(e) : ' · taking longer than usual') };
  }
  const barSel = () => { const it = sel && sel.kind === 'clip' && find(sel), m = it && media[it.mid]; return m && m.kind === 'image' ? it : null; };
  const barSj = it => it && it.job && (JOBS.find(x => x.id === it.job.id) || it.job);
  // THE TAKE DECK (2026-11-26, /impeccable redesign). A console card floating on the stage under
  // the picture. Its thumbnail PLAYS the chosen camera move on this photo (the move tiles' own
  // keyframes), so the take is seen before credits are spent. One row: the take (preview, name,
  // what it will be), the settings as labelled pills, one navy action. The same card becomes the
  // confirmation, then the progress band, without moving. The queue sits at the deck's end as
  // 9:16 tiles that fill from below while they render. Folds to one line (per computer).
  let deckFold = false; try { deckFold = localStorage.getItem('provident-video-deck') === 'fold'; } catch (e) {}
  const FOLD = '<button class="vs-dk-fold" data-gba="fold" aria-expanded="' + '{X}' + '" aria-label="{L}" title="{L}">' + CHEV + '</button>';
  function barHtml() {
    const it = barSel(), q = JOBS.filter(j => jobClip(j) && (jobActive(j) || j.status === 'failed')).sort((a, b) => (a.at || 0) - (b.at || 0));
    if (!it && !q.length) return '';
    const fold = FOLD.replace('{X}', deckFold ? 'false' : 'true').replace(/\{L\}/g, deckFold ? 'Show the generation deck' : 'Fold the generation deck to one line');
    const m = it && media[it.mid], j = it && it.job, st = j && j.status, sj = it && barSj(it);
    const mv = it && MOVES.find(x => x[0] === it.move), photo = m ? (m.url || m.poster) : '';
    const what = it ? [mv ? mv[1] : '', genDurOf(it) + ' s', genModel(it)[1], genQ(it)].filter(Boolean).join(' · ') : '';
    const wk = q.filter(x => x.status === 'working' && !jobStale(x)), stale = q.filter(jobStale).length;
    if (deckFold) {                     // one line: what is happening, and how far along
      const lead = it && st === 'working' ? jobProg(sj) : wk[0] ? jobProg(wk[0]) : null, who = it && st === 'working' ? m.name : wk[0] ? ((jobClip(wk[0]) && (media[jobClip(wk[0]).mid] || {}).name) || wk[0].name) : '';
      return '<div class="vs-dk-line">' + (lead ? '<span class="vs-dk-dot" data-s="run"></span><b>Generating</b><span class="vs-dk-who">' + esc(who) + '</span><span class="vs-dk-mini"><i data-gbp="' + (it && st === 'working' ? j.id : wk[0].id) + '" style="transform:scaleX(' + (lead.pct / 100).toFixed(3) + ')"></i></span><time data-gbt="' + (it && st === 'working' ? j.id : wk[0].id) + '">' + lead.txt + '</time>'
        : it ? '<b>' + esc(nmOf(m)) + '</b><span class="vs-dk-who">' + esc(mv ? what : 'Choose a camera move to animate it') + '</span>' : '<b>Queue</b>') +
        (q.length ? '<span class="vs-dk-n">' + q.length + (q.length === 1 ? ' in the queue' : ' in the queue') + '</span>' : '') + fold + '</div>';
    }
    let h = '';
    if (it) {
      const pv = '<span class="vs-dk-pv' + (mv ? '' : ' is-still') + '" aria-hidden="true"><u class="vs-mvx"' + (mv ? ' data-m="' + mv[0] + '"' : '') + ' style="background-image:url(\'' + photo + '\');background-position:' + (it.fx == null ? 50 : it.fx) + '% ' + (it.fy == null ? 50 : it.fy) + '%"></u></span>';
      const head = (sub, cls) => '<div class="vs-dk-id"><b title="' + esc(nmOf(m)) + '">' + esc(nmOf(m)) + '</b><span' + (cls ? ' class="' + cls + '"' : '') + '>' + sub + '</span></div>';
      h += '<div class="vs-dk-take" data-st="' + (st === 'working' ? 'run' : st === 'confirm' ? 'ask' : st === 'queued' || st === 'describe' ? 'wait' : 'set') + '">' + pv;
      if (st === 'working') {
        const pr = jobProg(sj), tx = pr.txt.split(' '), t0 = tx[0], rest = pr.txt.slice(t0.length).replace(/^ of /, 'of ').replace(/^ · /, '');
        h += '<div class="vs-dk-run">' + head(esc(jobStep(sj)) + ' · ' + esc(what)) +
          '<div class="vs-dk-track" role="progressbar" aria-label="Generating ' + esc(nmOf(m)) + '" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + Math.round(pr.pct) + '"><i data-gbp="' + j.id + '" style="transform:scaleX(' + (pr.pct / 100).toFixed(3) + ')"></i></div>' +
          '<div class="vs-dk-clock"><time data-gbt="' + j.id + '" data-part="t">' + t0 + '</time><span data-gbt="' + j.id + '" data-part="r">' + esc(rest) + '</span></div></div>' +
          '<div class="vs-dk-acts"><button class="vs-dk-q" data-gba="cancel" title="Stops waiting for this clip here. Higgsfield may already have charged for it.">Stop waiting</button></div>';
      } else if (st === 'confirm') {
        h += head('This comes out of your Higgsfield balance. Nothing has been spent yet.') .replace('<b ', '<b data-ask="1" ').replace('>' + esc(nmOf(m)) + '</b>', '>Spend ' + (j.credits == null ? 'credits' : j.credits + ' credits') + ' on this take?</b>') +
          '<div class="vs-dk-acts"><button class="p-ghost" data-gba="cancel">Cancel</button><button class="p-btn" data-gba="go">Generate' + (j.credits == null ? '' : ' · ' + j.credits + ' credits') + '</button></div>';
      } else if (st === 'queued' || st === 'describe') {
        h += head((st === 'describe' ? 'Claude is writing the prompt' : 'Waiting in the queue for /animate-photos in Claude') + ' · <time data-since="' + j.id + '">' + jobSince(sj) + '</time>') +
          '<div class="vs-dk-acts"><button class="vs-dk-q" data-gba="cancel">Take it off the queue</button></div>';
      } else {
        const opt = (v, l, on) => '<option value="' + v + '"' + (on ? ' selected' : '') + '>' + l + '</option>', lim = genLim(it), d = genDurOf(it);
        const pill = (k, lab, inner) => '<label class="vs-dk-pill" data-k="' + k + '"><span>' + lab + '</span>' + inner + '</label>';
        const sel2 = (k, lab, opts) => pill(k, lab, '<select data-gbs="' + k + '" aria-label="' + lab + '">' + opts + '</select>' + CHEV);
        h += head(st === 'failed' ? 'That take did not work: ' + esc(j.error || 'no reason was given') + '. Change anything and try again.' : mv ? esc(what) : 'Choose a camera move to see it play here', st === 'failed' ? 'is-bad' : '') +
          // SET UP THE TAKE (2026-12-01, by request: "leave the horizontal strip as queuing window, for setting up
          // generation for video maybe have a pop up to show more of the preview"): the settings live in the pop-up
          '<div class="vs-dk-setup"><button class="p-ghost" data-gba="setup">' + (mv ? 'Change the take' : 'Set up the take') + '</button>' +
          '</div><div class="vs-dk-acts"><button class="p-btn vs-gb-go" data-gba="now"' + (it.move && !it.descJob ? '' : ' disabled') + '>' + (st === 'failed' ? 'Try again' : 'Generate') + (it.move ? ' · ' + genCredits(it) + ' credits' : '') + '</button></div>';
      }
      h += '</div>';
    } else h += '<div class="vs-dk-take" data-st="none"><div class="vs-dk-id"><b>Generating for this video</b><span>Select a photo clip to set up its take.</span></div></div>';
    if (q.length) {
      h += '<div class="vs-dk-queue" role="list" aria-label="This video\'s queue"><span class="vs-dk-qh">Queue <s>' + q.length + '</s></span><div class="vs-dk-tiles">' + q.map(x => {
        const c = jobClip(x), w = x.status === 'working' && !jobStale(x), pr = w ? jobProg(x) : null, s2 = jobStale(x) ? 'stale' : x.status;
        const dsc = s2 === 'describe', lab = s2 === 'stale' ? 'Stalled' : w ? pr.txt.split(' ')[0] : s2 === 'failed' ? 'Failed' : dsc ? 'Claude is writing the prompt' : 'Waiting';
        const cm = c && media[c.mid], img = (cm && (cm.poster || cm.url)) || (x.photo ? '/_animate/' + x.photo : '');
        return '<button class="vs-dk-tile" role="listitem" data-st="' + s2 + '"' + (c ? ' data-gbc="' + c.id + '"' : '') + (sel && c && sel.id === c.id ? ' aria-current="true"' : '') + ' title="' + esc(((cm && cm.name) || x.name || 'Photo') + ' · ' + (x.move || '') + ' · ' + (x.duration || 5) + ' s · ' + lab) + '">' +
          '<i style="background-image:url(\'' + esc(img) + '\')">' + (w ? '<em data-gbp="' + x.id + '" style="transform:scaleY(' + (pr.pct / 100).toFixed(3) + ')"></em>' : '') + '</i><span' + (dsc ? ' data-since="' + x.id + '">' + (jobSince(x) || '0:00') : '>' + lab) + '</span></button>';
      }).join('') + '</div>' + (stale ? '<button class="vs-dk-q" data-gba="clear">Clear ' + stale + ' stalled</button>' : '') + '</div>';
    }
    return '<div class="vs-dk-body">' + h + '</div>' + fold;
  }
  function genSet(it, k, v) {
    if (k === 'move') it.move = v;
    else if (k === 'model') { it.genModel = v; it.genDur = genDurOf(it); }
    else if (k === 'q') { if (genOne(it)) ; else if (genSeed(it)) { it.genRes = v; it.genMode = /1080p|4k/.test(v) ? 'pro' : 'std'; } else { it.genMode = v; delete it.genRes; delete it.genBit; } }
  }
  // THE SET UP THE TAKE POP-UP (2026-12-01): every move, the big preview playing the move under the pointer
  // (else the chosen one), then model, length, quality and Generate, which asks for the credits in the strip
  // as before. The strip under the picture stays the queue. Redesigned the same day (below).
  const TK = { id: null, hover: null };
  // THEIR EXAMPLE (2026-12-01, by request: "i mean get the actual preview from the website"): the
  // site's own clip for the move (ACM_FILE: its file under previews/hq/), played from their server
  // with a credit and a link to the move's card (ACM_SHOT). Nothing of theirs is copied into CASV or the repo.
  const ACM = 'https://aicameramovements.com/', ACM_SHOT = { hold: '01', pan_right: '02', pan_left: '02b', whip_pan_right: '03', whip_pan_left: '03b', tilt_up: '04', tilt_down: '04b',
    zoom_in: '05', zoom_out: '05b', zoom_in_fast: '06', zoom_out_fast: '06b', crash_zoom_in: '07a', crash_zoom_out: '07b', push_in: '08', pull_back: '09',
    truck_right: '10', truck_left: '10b', pedestal_up: '11a', pedestal_down: '11b', slide: '12', slider_left: '12b', push_past: '13', orbit: '14', arc_left: '14b',
    orbit_cw: '15', orbit_ccw: '15b', tracking: '16', reverse_tracking: '18', side_tracking: '19', low_tracking: '20', vehicle_tracking: '21', handheld: '23',
    crane_up: '25', crane_down: '25b', drone_push_in: '26', drone_pull_back: '26b', helicopter: '27', fpv: 's1', tilt_shift: 's2', infinite_zoom: 's3',
    earth_zoom_out: 's4', time_lapse: 's5', pass_through: 's6' };
  const ACM_FILE = {
    hold: '01-static-shot', pan_right: '02-pan-right', pan_left: '2b-pan-left', whip_pan_right: '03-whip-pan-right',
    whip_pan_left: '3b-whip-pan-left', tilt_up: '04-tilt-up', tilt_down: '4b-tilt-down', zoom_in: '05-slow-zoom-in',
    zoom_out: '5b-slow-zoom-out', zoom_in_fast: '06-fast-zoom-in-v2', zoom_out_fast: '06b-fast-zoom-out-v2', crash_zoom_in: '07a-crash-zoom-in-v2',
    crash_zoom_out: '07b-crash-zoom-out-v2', push_in: '08-dolly-in', pull_back: '09-dolly-out', truck_right: '10-truck-right',
    truck_left: '10b-truck-left', pedestal_up: '11a-pedestal-up', pedestal_down: '11b-pedestal-down', slide: '12-slider-right',
    slider_left: '12b-slider-left', push_past: '13-push-past-pass-by-shot', orbit: '14-arc-right', arc_left: '14b-arc-left',
    orbit_cw: '15-orbit-clockwise', orbit_ccw: '15b-orbit-counterclockwise', tracking: '16-tracking-shot', reverse_tracking: '18-reverse-tracking-walk-and-talk',
    side_tracking: '19-side-tracking', low_tracking: '20-low-tracking-v2', vehicle_tracking: '21-vehicle-tracking', handheld: '23-handheld-shot',
    crane_up: '25-crane-up', crane_down: '25b-crane-down', drone_push_in: '26-drone-push-in', drone_pull_back: '26b-drone-pull-back',
    helicopter: '27-helicopter-shot', fpv: 's1-first-person-view', tilt_shift: 's2-tilt-shift', infinite_zoom: 's3-infinite-zoom',
    earth_zoom_out: 's4-earth-zoom-out', time_lapse: 's5-time-lapse', pass_through: 's6-pass-through-objects'
  };
  const acmUrl = id => ACM + (ACM_SHOT[id] ? '#shot-' + ACM_SHOT[id] : '');
  const acmFile = (id, ext) => ACM_FILE[id] ? ACM + 'previews/hq/' + ACM_FILE[id] + '-hq.' + ext : '';
  let tkView = 'mine'; try { tkView = localStorage.getItem('provident-video-tkview') === 'site' ? 'site' : 'mine'; } catch (e) {}
  const MV_GROUPS = ['Pan/Tilt', 'Zoom/Lens', 'Dolly/Track', 'Physical moves', 'Human camera', 'Drone/Crane', 'Specials'];
  const MV_GNAME = { 'Pan/Tilt': 'Pan and tilt', 'Zoom/Lens': 'Zoom and lens', 'Dolly/Track': 'Dolly and track', 'Physical moves': 'Physical moves', 'Human camera': 'Handheld', 'Drone/Crane': 'Drone and crane', 'Specials': 'Specials' };
  const MV_SUGGEST = ['push_in', 'slide', 'orbit', 'crane_up', 'drone_push_in', 'hold'];   // what suits a property photo
  // THE SET UP THE TAKE REDESIGN (2026-12-01, by request: "redesign the UX and UI of this"). The old grid showed
  // 43 copies of the same photo, so moves could only be told apart by pointing at each. Now each move is a
  // small drawing of what the camera does (mvGlyph: the frame, and the path the camera takes, which draws
  // itself on hover), grouped, findable by name, with Suggested first. Your photo plays the move in the
  // preview on the right, beside everything else the take needs: model, length, quality and one Generate.
  const GL = { f: (x, y, w, h) => '<rect class="f" x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="2"/>',
    a: (d, hx, hy, deg, cls) => { const r = deg * Math.PI / 180, p = (k) => (hx - 5 * Math.cos(r + k)).toFixed(1) + ' ' + (hy - 5 * Math.sin(r + k)).toFixed(1);
      return '<path class="a' + (cls ? ' ' + cls : '') + '" pathLength="1" d="' + d + '"/><path class="h' + (cls ? ' ' + cls : '') + '" d="M' + p(.5) + ' L' + hx + ' ' + hy + ' L' + p(-.5) + '"/>'; },
    l: (d, cls) => '<path class="' + (cls || 'g') + '" d="' + d + '"/>', c: (x, y, r, cls) => '<circle class="' + (cls || 'g') + '" cx="' + x + '" cy="' + y + '" r="' + r + '"/>',
    speed: (x, y, dir) => [0, 1, 2].map(i => '<path class="g" d="M' + (x + dir * i * 3) + ' ' + (y + i * 4) + ' l' + (dir * 5) + ' 0"/>').join('') };
  const GFR = GL.f(24, 12, 24, 18);
  const MV_GLYPH = {
    previz: GL.l('M36 5 L54 14 L54 31 L36 40 L18 31 L18 14 Z M18 14 L36 23 L54 14 M36 23 L36 40'),
    hold: GFR + GL.l('M30 30 L26 38 M42 30 L46 38 M36 30 L36 38'),
    pan_left: GFR + GL.a('M47 9 Q36 2 25 9', 25, 9, 155), pan_right: GFR + GL.a('M25 9 Q36 2 47 9', 47, 9, 25),
    whip_pan_left: GFR + GL.a('M47 9 Q36 2 25 9', 25, 9, 155, 'b') + GL.speed(51, 4, 1), whip_pan_right: GFR + GL.a('M25 9 Q36 2 47 9', 47, 9, 25, 'b') + GL.speed(21, 4, -1),
    tilt_up: GFR + GL.a('M54 31 Q61 21 54 11', 54, 11, -115), tilt_down: GFR + GL.a('M54 11 Q61 21 54 31', 54, 31, 115),
    zoom_in: GL.f(16, 7, 40, 30) + GL.f(28, 16, 16, 12) + GL.a('M18 9 L27 15', 27, 15, 34) + GL.a('M54 35 L45 29', 45, 29, 214),
    zoom_out: GL.f(16, 7, 40, 30) + GL.f(28, 16, 16, 12) + GL.a('M27 15 L18 9', 18, 9, 214) + GL.a('M45 29 L54 35', 54, 35, 34),
    zoom_in_fast: GL.f(16, 7, 40, 30) + GL.f(28, 16, 16, 12) + GL.a('M18 9 L27 15', 27, 15, 34, 'b') + GL.a('M54 35 L45 29', 45, 29, 214, 'b'),
    zoom_out_fast: GL.f(16, 7, 40, 30) + GL.f(28, 16, 16, 12) + GL.a('M27 15 L18 9', 18, 9, 214, 'b') + GL.a('M45 29 L54 35', 54, 35, 34, 'b'),
    crash_zoom_in: GL.f(16, 7, 40, 30) + GL.f(31, 18, 10, 8) + GL.a('M18 9 L30 17', 30, 17, 34, 'b') + GL.a('M54 35 L42 27', 42, 27, 214, 'b') + GL.speed(58, 6, 1),
    crash_zoom_out: GL.f(16, 7, 40, 30) + GL.f(31, 18, 10, 8) + GL.a('M30 17 L18 9', 18, 9, 214, 'b') + GL.a('M42 27 L54 35', 54, 35, 34, 'b') + GL.speed(58, 6, 1),
    push_in: GL.l('M8 40 L30 22 M64 40 L42 22 M30 22 L42 22') + GL.a('M36 40 L36 26', 36, 26, -90),
    pull_back: GL.l('M8 40 L30 22 M64 40 L42 22 M30 22 L42 22') + GL.a('M36 25 L36 40', 36, 40, 90),
    tracking: GL.l('M8 40 L64 40') + GL.a('M12 34 C26 34 36 24 60 20', 60, 20, -10),
    reverse_tracking: GL.l('M8 40 L64 40') + GL.c(52, 20, 3) + GL.a('M44 22 C34 26 26 32 12 36', 12, 36, 160),
    side_tracking: GL.f(22, 6, 28, 18) + GL.l('M10 38 L62 38', 'g d') + GL.a('M14 32 L58 32', 58, 32, 0),
    low_tracking: GL.l('M6 40 L66 40') + GL.f(24, 6, 24, 16) + GL.a('M14 35 L58 35', 58, 35, 0),
    vehicle_tracking: GL.l('M6 40 L66 40 M6 34 L66 34', 'g d') + GL.c(26, 30, 2.5) + GL.c(40, 30, 2.5) + GL.l('M22 27 L44 27 L44 30 M22 27 L22 30') + GL.a('M14 20 L58 20', 58, 20, 0),
    truck_left: GFR + GL.l('M36 30 L36 34') + GL.a('M50 37 L22 37', 22, 37, 180), truck_right: GFR + GL.l('M36 30 L36 34') + GL.a('M22 37 L50 37', 50, 37, 0),
    pedestal_up: GFR + GL.l('M36 30 L36 34') + GL.a('M57 33 L57 10', 57, 10, -90), pedestal_down: GFR + GL.l('M36 30 L36 34') + GL.a('M57 10 L57 33', 57, 33, 90),
    slider_left: GFR + GL.l('M18 38 L54 38') + GL.l('M18 36 L18 40 M54 36 L54 40') + GL.a('M42 34 L30 34', 30, 34, 180),
    slide: GFR + GL.l('M18 38 L54 38') + GL.l('M18 36 L18 40 M54 36 L54 40') + GL.a('M30 34 L42 34', 42, 34, 0),
    push_past: '<rect class="s" x="12" y="5" width="7" height="34" rx="1"/>' + GL.a('M24 40 C26 28 34 20 58 14', 58, 14, -15),
    arc_left: GL.c(36, 18, 3, 's') + GL.a('M50 32 A16 7 0 0 1 22 32', 22, 32, 200), orbit: GL.c(36, 18, 3, 's') + GL.a('M22 32 A16 7 0 0 0 50 32', 50, 32, -20),
    orbit_cw: GL.c(36, 20, 3, 's') + GL.a('M36 35 A20 10 0 1 1 56 22', 56, 22, 80), orbit_ccw: GL.c(36, 20, 3, 's') + GL.a('M36 35 A20 10 0 1 0 16 22', 16, 22, 100),
    handheld: GFR + GL.a('M12 38 q4 -4 8 0 t8 0 t8 0 t8 0 t8 0 t8 0', 60, 38, 0),
    crane_up: GL.l('M14 40 L22 40 M18 40 L18 30 L40 14') + GL.f(40, 9, 14, 10) + GL.a('M60 32 L60 12', 60, 12, -90),
    crane_down: GL.l('M14 40 L22 40 M18 40 L18 30 L40 14') + GL.f(40, 9, 14, 10) + GL.a('M60 12 L60 32', 60, 32, 90),
    drone_push_in: GL.l('M10 9 L22 9 M16 9 L16 12') + GL.c(10, 8, 2) + GL.c(22, 8, 2) + GL.l('M40 40 L40 26 L60 26 L60 40', 'g') + GL.a('M20 16 L42 30', 42, 30, 32),
    drone_pull_back: GL.l('M10 9 L22 9 M16 9 L16 12') + GL.c(10, 8, 2) + GL.c(22, 8, 2) + GL.l('M40 40 L40 26 L60 26 L60 40', 'g') + GL.a('M42 30 L24 17', 24, 17, 216),
    helicopter: GL.l('M24 40 L24 30 L34 30 L34 40 M40 40 L40 24 L48 24 L48 40', 'g') + GL.a('M8 30 Q36 -2 64 26', 64, 26, 50),
    fpv: '<path class="g" d="M22 22 Q36 10 50 22 Q36 34 22 22 Z"/>' + GL.c(36, 22, 3.5, 's') + GL.a('M36 40 L36 32', 36, 32, -90),
    tilt_shift: GL.f(12, 6, 48, 32) + GL.l('M14 10 L58 10 M14 13 L58 13 M14 31 L58 31 M14 34 L58 34', 'g d') + '<rect class="s" x="12" y="18" width="48" height="8"/>',
    infinite_zoom: GL.f(12, 4, 48, 36) + GL.f(22, 11, 28, 22) + GL.f(29, 16, 14, 12) + GL.f(33, 19, 6, 6) + GL.a('M14 6 L31 18', 31, 18, 35),
    earth_zoom_out: GL.c(36, 24, 13) + GL.l('M23 24 L49 24 M36 11 Q28 24 36 37 Q44 24 36 11') + GL.a('M48 14 L60 5', 60, 5, -37),
    time_lapse: GL.f(14, 10, 44, 28) + '<path class="g d" d="M18 30 Q36 4 54 30"/>' + GL.c(27, 17, 2.5, 's') + GL.c(45, 17, 2.5, 's'),
    pass_through: '<rect class="f" x="26" y="8" width="20" height="28" rx="1"/>' + GL.l('M36 8 L36 36 M26 22 L46 22') + GL.a('M8 30 C20 28 30 24 64 16', 64, 16, -13)
  };
  const mvGlyph = id => '<svg viewBox="0 0 72 44" aria-hidden="true" focusable="false">' + (MV_GLYPH[id] || GFR) + '</svg>';
  const tkIt = () => TK.id && P.clips.find(x => x.id === TK.id);
  let tkFind = '';
  function tkOpen(it) {
    TK.id = it.id; TK.hover = null; tkFind = ''; $('#tkOv').dataset.on = '1'; if (playing) pause(); tkRender();
    const t = $('#tkG [aria-pressed=true]');         // the chosen move, else the search box: nothing is previewed until asked
    if (t) { t.focus({ preventScroll: true }); t.scrollIntoView({ block: 'center' }); TK.hover = null; tkBig(it); } else { const f = $('#tkFind'); if (f) f.focus(); }
  }
  function tkClose() { TK.id = null; delete $('#tkOv').dataset.on; $('#tkG').innerHTML = ''; $('#tkP').innerHTML = ''; $('#tkNav').innerHTML = ''; }
  const tkU = (it, id) => { const m = media[it.mid] || {}, ph = m.url || m.poster || '';
    return '<u class="vs-mvx"' + (id ? ' data-m="' + id + '"' : '') + ' style="background-image:url(\'' + ph + '\');background-position:' + (it.fx == null ? 50 : it.fx) + '% ' + (it.fy == null ? 50 : it.fy) + '%"></u>'; };
  function tkBig(it) {
    const id = TK.hover || it.move, mv = MOVES.find(x => x[0] === id);
    document.querySelectorAll('#tkP [data-tkv]').forEach(b => { b.setAttribute('aria-pressed', b.dataset.tkv === tkView); b.toggleAttribute('data-on', b.dataset.tkv === tkView); });
    const big = $('#tkBig');
    if (tkView === 'site') {
      big.className = 'vs-tk-big vs-tk-site';
      const v = big.querySelector('video'), src = acmFile(id, 'mp4'), nm = ((MOVES.find(x => x[0] === id) || [])[1] || '') + ' on aicameramovements.com';
      if (!id) big.innerHTML = '<p class="vs-tk-pe">Point at a move to see it filmed.</p>';
      else if (!v) big.innerHTML = '<video src="' + src + '" poster="' + acmFile(id, 'jpg') + '" autoplay muted loop playsinline preload="auto" aria-label="' + esc(nm) + '"></video><s class="vs-tk-cr">Preview: aicameramovements.com</s>';
      else if (v.getAttribute('src') !== src) { v.src = src; v.poster = acmFile(id, 'jpg'); v.setAttribute('aria-label', nm); v.play().catch(() => {}); }
    } else { big.className = 'vs-tk-big' + (id === 'tilt_shift' ? ' vs-tk-ts' : ''); big.innerHTML = tkU(it, id); }
    const a = $('#tkAcm'); if (a) { a.href = acmUrl(id); a.hidden = !id; }
    const peek = TK.hover && TK.hover !== it.move;
    $('#tkMv').innerHTML = mv ? '<div class="vs-tk-mvh">' + mvGlyph(mv[0]) + '<b>' + mv[1] + '</b>' + (peek ? '<em>Preview</em>' : '<em data-on="1">Chosen</em>') + '</div><p>' + mv[4] + '</p>'
      : '<div class="vs-tk-mvh"><b>Choose a camera move</b></div><p>Point at a move to see it play on this photo. Click to choose it.</p>';
  }
  function tkTiles(list, it) {
    return '<div class="vs-tk-gg" role="list">' + list.map(x => '<button class="vs-tk-t" role="listitem" data-tkm="' + x[0] + '" aria-pressed="' + (it.move === x[0]) + '" title="' + esc(x[4]) + '">' +
      '<span class="vs-tk-gl">' + mvGlyph(x[0]) + '</span><b>' + x[1] + '</b></button>').join('') + '</div>';
  }
  function tkGrid() {
    const it = tkIt(); if (!it) return;
    const k = tkFind.trim().toLowerCase(), hit = x => !k || (x[1] + ' ' + x[3] + ' ' + x[4]).toLowerCase().indexOf(k) >= 0;
    let h = '';
    if (!k) h += '<section data-g="Suggested"><h3 class="vs-tk-gh">Suggested for property</h3>' + tkTiles(MV_SUGGEST.map(id => MOVES.find(x => x[0] === id)).filter(Boolean), it) + '</section>';
    MV_GROUPS.forEach(g => { const l = MOVES.filter(x => x[3] === g && hit(x)); if (l.length) h += '<section data-g="' + g + '"><h3 class="vs-tk-gh">' + MV_GNAME[g] + '</h3>' + tkTiles(l, it) + '</section>'; });
    $('#tkG').innerHTML = h || '<p class="vs-tk-none"><b>No move called “' + esc(tkFind.trim()) + '”</b>Try pan, zoom, orbit, drone or crane.</p>';
    $('#tkNav').querySelectorAll('[data-tkg]').forEach(b => { const n = b.dataset.tkg === 'Suggested' ? (k ? 0 : MV_SUGGEST.length) : MOVES.filter(x => x[3] === b.dataset.tkg && hit(x)).length; b.disabled = !n; b.querySelector('s').textContent = n || ''; });
    tkSpy();
  }
  function tkSpy() {                       // the group list marks the group at the top of the moves
    const g = $('#tkG'), secs = [...g.querySelectorAll('section')], top = g.getBoundingClientRect().top + 56;
    let cur = secs[0]; secs.forEach(s => { const h = s.querySelector('h3'); if ((h || s).getBoundingClientRect().top <= top) cur = s; });
    if (g.scrollTop + g.clientHeight >= g.scrollHeight - 4 && secs.length) cur = secs[secs.length - 1];   // at the end: the last group
    $('#tkNav').querySelectorAll('[data-tkg]').forEach(b => b.toggleAttribute('data-on', !!cur && b.dataset.tkg === cur.dataset.g));
  }
  function tkRender() {
    const it = tkIt(); if (!it) return tkClose();
    const m = media[it.mid] || {}, opt = (v, l, on) => '<option value="' + v + '"' + (on ? ' selected' : '') + '>' + l + '</option>', lim = genLim(it), d = genDurOf(it);
    $('#tkOv .vs-tk').toggleAttribute('data-sq', P.size === '1x1');
    $('#tkS').innerHTML = '<i style="background-image:url(\'' + esc(m.poster || m.url || '') + '\')"></i><span title="' + esc(nmOf(m) || '') + '">' + esc(nmOf(m) || 'Photo') + '</span>';
    $('#tkNav').innerHTML = '<label class="vs-tk-find"><input class="p-in" id="tkFind" type="search" placeholder="Find a move" autocomplete="off" aria-label="Find a move" value="' + esc(tkFind) + '"></label>' +
      '<nav aria-label="Groups">' + ['Suggested'].concat(MV_GROUPS).map(g => '<button data-tkg="' + g + '"><span>' + (g === 'Suggested' ? 'Suggested' : MV_GNAME[g]) + '</span><s></s></button>').join('') + '</nav>';
    tkGrid();
    $('#tkP').innerHTML = '<div class="vs-tk-stage"><div id="tkBig"></div><div class="vs-seg vs-tk-v" role="group" aria-label="Preview"><button data-tkv="mine" aria-pressed="' + (tkView === 'mine') + '">On your photo</button><button data-tkv="site" aria-pressed="' + (tkView === 'site') + '">Their example</button></div></div>' +
      '<div class="vs-tk-card"><div class="vs-tk-mv" id="tkMv"></div>' +
      '<a class="vs-link" id="tkAcm" href="' + ACM + '" target="_blank" rel="noopener noreferrer">See it filmed on aicameramovements.com</a>' +
      '<div class="vs-tk-set">' +
      '<label class="vs-tk-row"><span>Model</span><select class="p-in" data-tks="model">' + GEN_MODELS.map(x => opt(x[0], x[1], genModel(it)[0] === x[0])).join('') + '</select></label>' +
      '<label class="vs-tk-row"><span>Length</span><input type="range" data-tks="dur" min="' + lim[0] + '" max="' + lim[1] + '" step="1" value="' + d + '"><b data-tko="1">' + d + ' s</b></label>' +
      '<label class="vs-tk-row"><span>Quality</span><select class="p-in" data-tks="q">' + (genOne(it) ? opt(genOne(it), genOne(it), true) : genSeed(it) ? GEN_RES.map(x => opt(x[0], x[1], genRes(it)[0] === x[0])).join('') : opt('std', 'Standard', (it.genMode || 'std') === 'std') + opt('pro', 'Pro', it.genMode === 'pro')) + '</select></label></div>' +
      '</div><div class="vs-tk-foot"><button class="p-btn vs-tk-go" id="tkGo"></button><span class="vs-tk-note" id="tkN"></span></div>';
    tkBig(it); tkFoot(it);
  }
  function tkFoot(it) {
    const g = $('#tkGo'); if (!g) return;
    g.disabled = !it.move || !!it.descJob;
    g.innerHTML = it.move ? 'Generate <s>' + genCredits(it) + ' credits</s>' : 'Choose a move to generate';
    $('#tkN').textContent = it.move ? genWhat(it) + '. You confirm the credits under the picture before anything is spent.' : 'Nothing is spent until you confirm.';
  }
  function tkGo() { const it = tkIt(); if (!it || !it.move || it.descJob) return; tkClose(); animSend(it, true); }
  { const o = $('#tkOv');
    $('#tkX').innerHTML = ico('close');
    $('#tkX').addEventListener('click', tkClose);
    o.addEventListener('pointerdown', e => { if (e.target === o) tkClose(); });
    const hov = e => { const t = e.target.closest && e.target.closest('[data-tkm]'), it = tkIt(); if (!it) return; const v = t ? t.dataset.tkm : null; if (v !== TK.hover) { TK.hover = v; tkBig(it); } };
    $('#tkG').addEventListener('pointerover', hov); $('#tkG').addEventListener('focusin', hov);
    $('#tkG').addEventListener('pointerleave', () => { const it = tkIt(); if (it && TK.hover && !$('#tkG').contains(document.activeElement)) { TK.hover = null; tkBig(it); } });
    $('#tkG').addEventListener('focusout', e => { const it = tkIt(); if (it && !$('#tkG').contains(e.relatedTarget) && TK.hover) { TK.hover = null; tkBig(it); } });
    $('#tkG').addEventListener('scroll', tkSpy, { passive: true });
    $('#tkG').addEventListener('click', e => { const t = e.target.closest('[data-tkm]'), it = tkIt(); if (!t || !it) return;
      mark(); genSet(it, 'move', t.dataset.tkm); TK.hover = null;
      $('#tkG').querySelectorAll('[data-tkm]').forEach(b => b.setAttribute('aria-pressed', b.dataset.tkm === it.move)); tkBig(it); tkFoot(it); renderAll(); });
    // arrow keys walk the tiles by rows and columns; Enter chooses (a button); ⌘Enter generates
    $('#tkG').addEventListener('keydown', e => {
      const t = e.target.closest('[data-tkm]'); if (!t || !/^Arrow/.test(e.key)) return;
      const all = [...$('#tkG').querySelectorAll('[data-tkm]')], i = all.indexOf(t), r0 = t.getBoundingClientRect();
      let n = null;
      if (e.key === 'ArrowRight') n = all[i + 1]; else if (e.key === 'ArrowLeft') n = all[i - 1];
      else { const down = e.key === 'ArrowDown', cand = all.filter(b => { const r = b.getBoundingClientRect(); return down ? r.top > r0.top + 4 : r.top < r0.top - 4; });
        const rowTop = down ? Math.min(...cand.map(b => b.getBoundingClientRect().top)) : Math.max(...cand.map(b => b.getBoundingClientRect().top));
        const row = cand.filter(b => Math.abs(b.getBoundingClientRect().top - rowTop) < 4);
        n = row.sort((a, b) => Math.abs(a.getBoundingClientRect().left - r0.left) - Math.abs(b.getBoundingClientRect().left - r0.left))[0]; }
      if (n) { e.preventDefault(); n.focus(); n.scrollIntoView({ block: 'nearest' }); }
    });
    o.addEventListener('keydown', e => { if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') { e.preventDefault(); tkGo(); } });
    $('#tkNav').addEventListener('click', e => { const b = e.target.closest('[data-tkg]'); if (!b) return; const s = $('#tkG').querySelector('section[data-g="' + b.dataset.tkg + '"]'); if (s) $('#tkG').scrollTo({ top: s.offsetTop - $('#tkG').offsetTop - 4, behavior: 'smooth' }); });
    $('#tkNav').addEventListener('input', e => { if (e.target.id !== 'tkFind') return; tkFind = e.target.value; tkGrid(); $('#tkG').scrollTop = 0; });
    $('#tkNav').addEventListener('keydown', e => { if (e.target.id === 'tkFind' && e.key === 'ArrowDown') { const t = $('#tkG [data-tkm]'); if (t) { e.preventDefault(); t.focus(); } } });
    $('#tkP').addEventListener('click', e => { const v = e.target.closest('[data-tkv]'), it = tkIt();
      if (e.target.closest('#tkGo')) return tkGo();
      if (!v || !it) return; tkView = v.dataset.tkv; try { localStorage.setItem('provident-video-tkview', tkView); } catch (x) {} $('#tkBig').innerHTML = ''; tkBig(it); });
    $('#tkP').addEventListener('change', e => { const k = e.target.dataset.tks, it = tkIt(); if (!k || !it) return;
      if (k === 'dur') { it.genDur = +e.target.value; } else { mark(); genSet(it, k, e.target.value); }
      tkRender(); renderAll(); });
    $('#tkP').addEventListener('pointerdown', e => { if (e.target.dataset.tks === 'dur') mark(); });
    $('#tkP').addEventListener('input', e => { if (e.target.dataset.tks !== 'dur') return; const it = tkIt(); if (!it) return;
      it.genDur = +e.target.value; const b = $('#tkP [data-tko]'); if (b) b.textContent = it.genDur + ' s'; tkFoot(it); dirty = true; save(); });
  }
  let barShown = null;
  function renderBar() {
    const b = $('#genBar'); if (!b) return;
    if (b.contains(document.activeElement) && document.activeElement.matches('input[type=range]')) return;   // not while its slider is held
    const h = barHtml();
    if (b._h !== h) { b._h = h; b.innerHTML = h; }
    const on = !!h; b.hidden = !on; b.toggleAttribute('data-fold', deckFold);
    if (barShown !== on + '' + deckFold) { barShown = on + '' + deckFold; fitCanvas(); }
  }
  function barTick() {
    document.querySelectorAll('#genBar [data-gbp]').forEach(el => { const j = JOBS.find(x => x.id === el.dataset.gbp); if (j) el.style.transform = (el.tagName === 'EM' ? 'scaleY(' : 'scaleX(') + (jobProg(j).pct / 100).toFixed(3) + ')'; });
    document.querySelectorAll('#genBar [data-gbt]').forEach(el => { const j = JOBS.find(x => x.id === el.dataset.gbt); if (!j) return; const t = jobProg(j).txt, t0 = t.split(' ')[0];
      el.textContent = el.dataset.part === 't' ? t0 : el.dataset.part === 'r' ? t.slice(t0.length).replace(/^ of /, 'of ').replace(/^ · /, '') : t; });
    document.querySelectorAll('#genBar .vs-dk-tile[data-st=working] span').forEach(el => { const c = el.closest('[data-gbc]'), it = c && P.clips.find(x => x.id === c.dataset.gbc), j = it && it.job && JOBS.find(x => x.id === it.job.id); if (j) el.textContent = jobProg(j).txt.split(' ')[0]; });
  }
  { const b = $('#genBar');
    b.addEventListener('change', e => {
      const it = barSel(), k = e.target.dataset.gbs; if (!it || !k || k === 'dur') return;
      mark(); genSet(it, k, e.target.value); renderAll();
    });
    b.addEventListener('pointerdown', e => { if (e.target.matches('input[type=range]')) mark(); });
    b.addEventListener('input', e => {
      const it = barSel(); if (!it || e.target.dataset.gbs !== 'dur') return;
      it.genDur = +e.target.value; const o = b.querySelector('[data-gbo]'), g = b.querySelector('.vs-gb-go');
      if (o) o.textContent = it.genDur + ' s'; if (g && !g.disabled) g.textContent = g.textContent.split(' · ')[0] + ' · ' + genCredits(it) + ' credits';
      const sub = b.querySelector('.vs-dk-id span'); if (sub && it.move) sub.textContent = genWhat(it);
      dirty = true; save();
    });
    b.addEventListener('change', e => { if (e.target.dataset.gbs === 'dur') { e.target.blur(); renderAll(); } });
    b.addEventListener('click', e => {
      const c = e.target.closest('[data-gbc]');
      if (c) { const it = P.clips.find(x => x.id === c.dataset.gbc); if (!it) return; multi.clear(); pick.clear(); sel = { kind: 'clip', id: it.id }; rtab = 'sel'; if (playing) pause(); seek(clipStarts()[P.clips.indexOf(it)] || 0); renderAll(); return; }
      const a = e.target.closest('[data-gba]'); if (!a) return;
      const it = barSel(), k = a.dataset.gba;
      if (k === 'fold') { deckFold = !deckFold; try { localStorage.setItem('provident-video-deck', deckFold ? 'fold' : 'open'); } catch (x) {} b._h = ''; renderBar(); fitCanvas(); const f = b.querySelector('[data-gba=fold]'); if (f) f.focus(); return; }
      if (k === 'clear') { const ids = JOBS.filter(j => jobClip(j) && jobStale(j)).map(j => j.id); Promise.all(ids.map(id => api('/api/animate/cancel', { id }).catch(() => {}))).then(() => { JOBS = JOBS.filter(j => ids.indexOf(j.id) < 0); P.clips.forEach(x => { if (x.job && ids.indexOf(x.job.id) >= 0) delete x.job; }); renderAll(); }); return; }
      if (!it) return;
      if (k === 'setup') return tkOpen(it);
      if (k === 'now') return animSend(it, true);
      if (k === 'go') return animRun(it);
      if (k === 'cancel') return animCancel(it);
    });
  }
  // ── THE GENERATE PAGE (2026-12-01, by request: "Image to Video Generation" as its own stage; mock
  // approved: "Yes, build it"). Every photo clip on the Video track is a row (#gpL); the chosen one's
  // move plays in the middle (#gpV); its whole take (move, model, length, quality, people, direction,
  // prompt, extend) is the right rail (#insp, gpTake), which keeps the inspector's own handlers.
  // Tick rows, then ONE yes: each take is quoted by Higgsfield first (animSend), the dialog lists
  // every quote and the total, and only then do they run (animRun). The strip under the picture
  // and the Set up the take pop-up are no longer shown on Edit.
  const GP = { tick: new Set(), filt: 'all', grp: 'Suggested', find: '', hover: null, busy: false };
  const gpOn = () => document.documentElement.dataset.page === 'gen';
  const gpPhoto = c => { const m = media[c.mid]; return !!m && m.kind === 'image'; };
  function gpState(c) {                  // what a row is doing: none / set / ask / wait / run / fail / done / video
    if (!gpPhoto(c)) return c.genDone ? 'done' : 'video';
    const s = c.job && c.job.status;
    if (s === 'working') return 'run'; if (s === 'confirm') return 'ask'; if (s === 'queued' || s === 'describe' || c.descJob) return 'wait'; if (s === 'failed') return 'fail';
    return c.move || preOn(c) ? 'set' : 'none';
  }
  const gpCanTick = c => { const s = gpState(c); return s === 'set' || s === 'fail'; };
  const gpReady = () => P.clips.filter(c => (gpPhoto(c) || c.genDone) && gpCanTick(c));
  const gpReadySum = () => +gpReady().reduce((a, c) => a + genCredits(c), 0).toFixed(2);
  function gpRow(c, i, st) {
    const m = media[c.mid] || {}, s = gpState(c), on = sel && sel.kind === 'clip' && sel.id === c.id, mv = s === 'done' ? mvKey(c.genDone) : mvOf(c);
    const j = c.job && JOBS.find(x => x.id === c.job.id), pic = m.poster || (m.kind === 'image' ? m.url : '') || '';
    let stH = '';
    if (s === 'run') { const pr = j ? jobProg(j) : { pct: 0, txt: '0:00' }; stH = '<span class="vs-gp-tag" data-k="run">Generating · <time data-gpt="' + c.job.id + '">' + pr.txt.split(' ')[0] + '</time></span><span class="vs-gp-bar"><i data-gpp="' + c.job.id + '" style="transform:scaleX(' + (pr.pct / 100).toFixed(3) + ')"></i></span>'; }
    else if (s === 'ask') stH = '<span class="vs-gp-tag" data-k="wait">Waiting for your yes</span>';
    else if (s === 'wait') stH = '<span class="vs-gp-tag" data-k="wait">' + (c.descJob ? 'Claude is writing' : 'Waiting for Claude') + '</span>';
    else if (s === 'fail') stH = '<span class="vs-gp-tag" data-k="bad">Failed</span><span class="vs-gp-sub">Tick to try again</span>';
    else if (s === 'none') stH = '<span class="vs-gp-tag" data-k="bad">Choose a move</span>';
    else if (s === 'set') stH = '<span class="vs-gp-tag" data-k="set">About ' + genCredits(c) + ' credits</span><span class="vs-gp-sub">Ready</span>';
    else if (s === 'done') stH = '<span class="vs-gp-tag" data-k="ok">Done</span>';
    else stH = '<span class="vs-gp-sub">Video clip</span>';
    const take = s === 'video' ? '' : mv ? mvGlyph(mv[0]) + '<span><b>' + mv[1] + '</b>' + (s === 'done' ? '' : '<s>' + genModel(c)[1] + ' · ' + genDurOf(c) + ' s</s>') + '</span>' : '<span><s>No move yet</s></span>';
    const can = gpCanTick(c), tk = can && GP.tick.has(c.id);
    return '<div class="vs-gpr" role="button" tabindex="0" data-gpc="' + c.id + '" data-st="' + s + '"' + (on ? ' aria-current="true"' : '') + ' aria-label="' + esc((nmOf(m) || 'Clip') + ', clip ' + (i + 1)) + '">' +
      '<button class="vs-gpck" data-gpt="' + c.id + '" aria-pressed="' + tk + '"' + (can ? '' : ' disabled') + ' aria-label="Tick ' + esc(nmOf(m) || 'this clip') + '"></button>' +
      '<i class="vs-gpth"' + (pic ? ' style="background-image:url(\'' + esc(pic) + '\')"' : '') + '></i>' +
      '<span class="vs-gpw"><b>' + esc(nmOf(m).replace(mv ? ' · ' + mv[1] : '\0', '') || 'Clip') + '</b><s>Clip ' + (i + 1) + ' · ' + fmt(st[i]) + ' – ' + fmt(st[i] + clipLen(c)) + (s !== 'video' && s !== 'done' && !preOn(c) && pplMode(c) !== 'no' ? ' · ' + (pplMode(c) === 'scene' ? 'In the scene' : 'Walk in') : '') + '</s></span>' +
      '<span class="vs-gpk">' + take + '</span><span class="vs-gps">' + stH + '</span></div>';
  }
  function gpRender() {
    const box = $('#gp'); if (!box || !gpOn()) return;
    if (!sel) { const c0 = P.clips.find(gpPhoto) || P.clips.find(c => c.genDone); if (c0) { sel = { kind: 'clip', id: c0.id }; renderInspector(); } }   // opened straight onto this page: the first photo is the shot
    const st = clipStarts(), rows = P.clips.map((c, i) => [c, i]).filter(([c]) => gpPhoto(c) || c.genDone);
    const cnt = { all: rows.length, todo: 0, run: 0, wait: 0, done: 0 };
    rows.forEach(([c]) => { const s = gpState(c); if (s === 'run') cnt.run++; else if (s === 'ask' || s === 'wait') cnt.wait++; else if (s === 'done') cnt.done++; else cnt.todo++; });
    GP.tick.forEach(id => { const c = P.clips.find(x => x.id === id); if (!c || !gpCanTick(c)) GP.tick.delete(id); });
    const shown = rows.filter(([c]) => { const s = gpState(c); return GP.filt === 'all' || (GP.filt === 'todo' ? s === 'set' || s === 'none' || s === 'fail' : GP.filt === 'run' ? s === 'run' || s === 'ask' || s === 'wait' : s === 'done'); });
    const tk = P.clips.filter(c => GP.tick.has(c.id)), sum = +tk.reduce((a, c) => a + genCredits(c), 0).toFixed(2);
    const models = {}; tk.forEach(c => { const n = genModel(c)[1]; models[n] = (models[n] || 0) + 1; });
    const ready = rows.filter(([c]) => gpCanTick(c)).length;
    const list = '<div class="vs-gp-hd"><b>Shots</b><s>' + rows.length + (rows.length === 1 ? ' photo' : ' photos') + (cnt.run ? ' · ' + cnt.run + ' generating' : '') + (cnt.wait ? ' · ' + cnt.wait + ' waiting' : '') + (cnt.done ? ' · ' + cnt.done + ' done' : '') + '</s>' +
        '<div class="vs-gp-flt" role="group" aria-label="Show">' + [['all', 'All'], ['todo', 'To do'], ['run', 'Generating'], ['done', 'Done']].map(f => '<button data-gpf="' + f[0] + '" aria-pressed="' + (GP.filt === f[0]) + '">' + f[1] + '</button>').join('') + '</div></div>' +
      '<div class="vs-gp-list" role="list">' + (rows.length ? '<div class="vs-gp-gh"><span>On the Video track</span>' + (ready ? '<button class="vs-link" data-gpall="1">' + (GP.tick.size >= ready ? 'Untick all' : 'Tick all ' + ready + ' ready') + '</button>' : '') + '</div>' + shown.map(([c, i]) => gpRow(c, i, st)).join('') + (shown.length ? '' : '<p class="vs-gp-none">Nothing here.</p>')
        : '<div class="vs-none"><b>No photos on the Video track yet</b>Add photos on Edit (or bring a brochure in from a PDF), then set each one\'s take here.</div>') + '</div>' +
      '<div class="vs-gp-ft"><span class="vs-gp-sum">' + (tk.length ? '<b>' + tk.length + ' ticked</b> · ' + Object.keys(models).map(k => k + (models[k] > 1 ? ' × ' + models[k] : '')).join(', ') + '' : ready ? 'Every ready shot, or tick to choose' : 'Tick the shots to generate together') + '</span>' +
        (tk.length ? '<button class="p-ghost" data-gpcopy="1"' + (barSel() ? '' : ' disabled') + ' title="Give every ticked shot this shot\'s model, length and quality">Copy settings to ticked</button>' : '') +
        // NOTHING TICKED, SHOTS READY (2026-12-08, critique P1): the main button takes every ready shot, with its estimate
        ((tk.length || ready) ? '<button class="p-btn" data-gpgo="1" title="Higgsfield quotes each take first; nothing is spent until you say yes"' + (GP.busy ? ' disabled' : '') + '>' + (GP.busy ? 'Asking Higgsfield…' : tk.length ? 'Generate ' + tk.length + ' · about ' + sum + ' credits' : 'Generate ' + ready + ' ready · about ' + gpReadySum() + ' credits') + '</button>' : '') +
        pgNextBtn('gen', tk.length || ready ? 'p-ghost' : 'p-btn') + '</div>';
    const L = $('#gpL'); if (L._h !== list) { const sc = (L.querySelector('.vs-gp-list') || {}).scrollTop || 0; L._h = list; L.innerHTML = list; const nl = L.querySelector('.vs-gp-list'); if (nl) nl.scrollTop = sc; }
    gpPrev();
  }
  function gpPrev() {
    const V = $('#gpV'); if (!V || !gpOn()) return;
    const it = sel && sel.kind === 'clip' && find(sel), m = it && media[it.mid];
    let h = '';
    if (!it) h = '<p class="vs-gp-pe">Choose a shot on the left.</p>';
    else if (m && m.kind === 'video') h = '<div class="vs-gp-big"><video src="' + esc(m.url || '') + '" autoplay muted loop playsinline aria-label="' + esc(nmOf(m)) + '"></video></div><p class="vs-gp-cap"><b>' + esc(nmOf(m)) + '</b>' + (it.genDone ? 'The finished clip, on the timeline in place of the photo.' : 'A video clip: nothing to generate.') + '</p>' + (preTaken(it) && prePhoto(it) ? '<div class="vs-pre-a"><button class="p-ghost" data-prechange="1" title="Puts your photo back and opens the stage. This take stays in Your media">Change the plan</button></div>' : '');
    else {
      const id = GP.hover || it.move, mv = MOVES.find(x => x[0] === id), vw = preShown(it) ? 'pv' : tkView === 'site' ? 'site' : 'mine', site = vw === 'site' && id;
      h = '<div class="vs-seg vs-gp-v" role="group" aria-label="Preview">' + [['mine', 'On your photo'], ['site', 'Their example'], ['pv', 'Previz']].map(o => '<button data-gpv="' + o[0] + '" aria-pressed="' + (vw === o[0]) + '"' + (vw === o[0] ? ' data-on="1"' : '') + '>' + o[1] + '</button>').join('') + '</div>' +
        (vw === 'pv' ? preHtml(it) : (site ? '<div class="vs-gp-big vs-gp-site"><video src="' + acmFile(id, 'mp4') + '" poster="' + acmFile(id, 'jpg') + '" autoplay muted loop playsinline aria-label="' + esc((mv ? mv[1] : '') + ' on aicameramovements.com') + '"></video><s class="vs-tk-cr">Preview: aicameramovements.com</s></div>'
          : '<div class="vs-gp-big' + (P.size === '1x1' ? ' is-sq' : '') + (id === 'tilt_shift' ? ' vs-tk-ts' : '') + '">' + tkU(it, id) + '</div>') +
        '<p class="vs-gp-cap">' + (mv ? '<b>' + mv[1] + (GP.hover && GP.hover !== it.move ? ' <em>Preview</em>' : '') + '</b>' + esc(mv[4]) : '<b>Choose a camera move</b>Point at a move on the right to see it play on this photo, or plan the shot yourself with Previz.') + '</p>');
    }
    if (V._h !== h) {                    // what is being typed in the previz card outlives a repaint
      const a = document.activeElement, keep = a && a.id === 'preAsk' && [a.selectionStart, a.selectionEnd];
      V._h = h; V.innerHTML = h;
      if (keep) { const b = $('#preAsk'); if (b && !b.disabled) { b.focus({ preventScroll: true }); try { b.setSelectionRange(keep[0], keep[1]); } catch (e) {} } }
    }
  }
  // ── PREVIZ ON THE GENERATE PAGE (2026-12-17) ── the third view in the middle. With nothing planned it asks what
  // happens in the shot and builds the room (Claude, from the photo) or an empty stage; once there is a clip it plays
  // it. The stage itself (previz.js) takes the whole page while it is open: three panels of its own need the width.
  const PRER = { busy: '', t0: 0, say: '', again: '' };   // the one room being built: its clip id
  let PRES = null;                                        // the open stage: { id, pid, st, seen, timer }
  const preShown = it => GP.preFor === it.id ? !!GP.pv : preOn(it);
  const preClip = id => P.clips.find(x => x.id === id);
  function preHtml(it) {
    const v = it.pv, made = v && v.mid && media[v.mid], name = genModel(it)[1];
    if (PRER.busy === it.id) return '<div class="vs-pre"><b>Building the room from your photo</b><p>Claude is measuring the walls, windows and furniture, and blocking your shot. Usually one to two minutes; you can work on other shots meanwhile.</p>' +
      '<div class="vs-jl"><span role="status">Reading the photo</span><time data-el="' + PRER.t0 + '">' + mmss((Date.now() - PRER.t0) / 1000) + '</time></div><div class="vs-busy"><i></i></div><button class="vs-link" data-prestop="1">Stop</button></div>';
    if (!(v && v.scene) || PRER.again === it.id) return '<div class="vs-pre"><b>Plan this shot in 3D</b><p>Build a simple 3D copy of the room, set where the camera goes and walk a person through it. The take then follows your plan, and your photo stays the look.</p>' +
      '<label for="preAsk">What happens in the shot <s>optional</s></label><textarea class="p-in" id="preAsk" rows="4" maxlength="1200" placeholder="A woman walks from behind the wood screen to the window and looks out, while the camera moves slowly forward">' + esc((v && v.ask) || '') + '</textarea>' +
      '<div class="vs-pre-a"><button class="p-btn" data-preroom="1"' + (PRER.busy ? ' disabled title="One room at a time: another shot is being built"' : ' title="Free. Claude reads the photo, builds the room and blocks the shot you describe"') + '>Build it from the photo</button>' +
      '<button class="p-ghost" data-preempty="1" title="A bare floor and a camera: add people and props yourself. Walls and shapes are in Advanced mode, under the gear on the stage">Start empty</button></div>' +
      (PRER.again === it.id ? '<button class="vs-link" data-preback="1">Keep the one I have</button>' : '<s class="vs-pre-n">Free. Nothing is sent to Higgsfield until you generate.</s>') + '</div>';
    const open = '<button class="' + (made ? 'p-ghost' : 'p-btn') + '" data-preopen="1"' + (made ? '' : ' autofocus') + '>' + (made ? 'Open the stage' : 'Open the stage') + '</button>';
    if (!made) return '<div class="vs-pre"><b>The room is ready</b><p>' + esc(v.said || 'Open the stage to place the camera and people.') + '</p><div class="vs-pre-a">' + open + '</div><button class="vs-link" data-preagain="1">Build it again</button></div>';
    return '<div class="vs-gp-big' + (v.size === '1x1' ? ' is-sq' : '') + '"><video src="' + esc(media[v.mid].url || '') + '" autoplay muted loop playsinline aria-label="Your previz"></video></div>' +
      '<p class="vs-gp-cap"><b>Your plan · ' + (Math.round(v.dur * 10) / 10) + ' s</b>' + (preOn(it) ? name + ' follows its camera and people. The plain shapes are only stand-ins.' : 'Not used for this take.') + '</p>' +
      '<div class="vs-pre-a">' + open + '<button class="vs-link" data-preagain="1">Build it again</button></div>';
  }
  function preRail(it, busy) {             // the same thing in the take's rail: is the previz used, and is it still right
    const v = it.pv, made = preMade(it), on = v.on !== false, can = PRE_FOR[genModel(it)[0]];
    const say = !v.mid ? 'The room is ready but there is no clip yet. Open the stage, then press Use this plan.' : v.size !== P.size ? 'This plan was made for ' + (v.size === '1x1' ? '1:1' : '9:16') + '. Build it again for this size.'
      : !media[v.mid] ? 'The plan\'s clip is missing. Open the stage and press Use this plan again.' : on && !can ? genModel(it)[1] + ' cannot follow a plan. Choose MAGI-2 or Seedance 2.5.' : v.edited ? 'You changed the stage after this clip was made, so the take still follows the earlier version. Open the stage and press Use this plan to update it.' : v.frame && v.frame !== preFrame(it) ? 'The photo or its framing has changed since. Open the stage and check it still lines up.' : '';
    return '<div class="vs-sec">' + H('Previz', made && on && can ? 'the take follows it' : made ? 'not used' : '') +
      (made ? '<div class="vs-row"><span>Follow the plan</span><div class="vs-seg s">' + [[1, 'Yes'], [0, 'No']].map(o => '<button data-preon="' + o[0] + '"' + ((on ? 1 : 0) === o[0] ? ' data-on="1"' : '') + (busy ? ' disabled' : '') + '>' + o[1] + '</button>').join('') + '</div></div>' : '') +
      (say ? '<span class="vs-note vs-bad">' + say + '</span>' : '') + '<div class="vs-acts"><button class="p-ghost p-sm" data-preopen="1"' + (busy ? ' disabled' : '') + '>Open the stage</button></div>' +
      (v.take && media[v.take.mid] && !busy ? '<button class="vs-link" data-pretake="1" title="Back to the finished take you had here. Your plan is kept">Put the last take back</button>' : '') + '</div>';
  }
  const preData = blob => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).replace(/^data:[^,]*,/, 'data:video/mp4;base64,')); r.onerror = () => rej(new Error('the previz clip could not be read')); r.readAsDataURL(blob); });
  function preGrid(src) {                  // the photo again with a numbered percent grid, so a place on it can be named exactly
    return new Promise((res, rej) => { const im = new Image(); im.onerror = () => rej(new Error('the photo could not be read')); im.onload = () => {
      const k = document.createElement('canvas'); k.width = im.naturalWidth; k.height = im.naturalHeight; const x = k.getContext('2d'), w = k.width, h = k.height; x.drawImage(im, 0, 0);
      x.font = '500 ' + Math.round(w / 45) + 'px sans-serif'; x.textBaseline = 'top';
      for (let i = 0; i <= 100; i += 5) { const b = i % 10 === 0; x.strokeStyle = b ? 'rgba(255,0,80,.85)' : 'rgba(255,0,80,.35)'; x.lineWidth = b ? 2 : 1;
        x.beginPath(); x.moveTo(w * i / 100, 0); x.lineTo(w * i / 100, h); x.moveTo(0, h * i / 100); x.lineTo(w, h * i / 100); x.stroke();
        if (b && i < 100) [[w * i / 100 + 3, 3], [w * i / 100 + 3, h / 2 + 3], [3, h * i / 100 + 3], [w / 2 + 3, h * i / 100 + 3]].forEach(q => { const t = String(i), m = x.measureText(t).width; x.fillStyle = 'rgba(0,0,0,.75)'; x.fillRect(q[0] - 2, q[1] - 2, m + 6, w / 45 + 4); x.fillStyle = '#fff'; x.fillText(t, q[0] + 1, q[1]); }); }
      res(k.toDataURL('image/jpeg', .88)); }; im.src = src; });
  }
  async function preRoom(c) {              // Claude reads the photo; the answer lands on the clip even if another shot is open by then
    const photo = frameFor(c), id = c.id, pid = P.id, size = P.size; if (!photo) { toast('The photo is still loading. Try again in a moment.'); return; }
    const want = ($('#preAsk') || {}).value || '', dur = clamp(genDurOf(c), 4, 15), run = uid() + uid().slice(0, 3), fr = preFrame(c);
    PRER.busy = id; PRER.run = run; PRER.t0 = Date.now(); PRER.again = ''; mark(); c.pv = Object.assign({}, c.pv, { ask: want.trim() }); gpPrev();
    let err = '';
    try {
      const r = await api('/api/previz/room', { id: run, photo, grid: await preGrid(photo), shot: want, duration: dur });
      if (PRER.run !== run) return;        // stopped
      if (r.error === 'not found') throw new Error('The Video Studio\'s helper is an older copy. Restart it, then try again.');
      if (r.error) throw new Error(r.error);
      const k = P.id === pid && preClip(id); if (!k) return;
      mark(); k.pv = { take: (k.pv || {}).take, on: true, ask: want.trim(), said: String(r.room.said || '').slice(0, 240), size, frame: fr, scene: ProvidentPreviz.roomScene(r.room, size === '1x1', dur) };
      if (sel && sel.id === id) { GP.pv = true; GP.preFor = id; }
      toast('The room is ready. Open the stage to check it and adjust the shot.');
    } catch (e) { err = e.message === 'Failed to fetch' ? 'Could not reach the Video Studio\'s helper.' : e.message; }
    finally { if (PRER.run === run) { PRER.busy = ''; renderAll(); save(); if (err) toast(err); } }
  }
  async function preOpen(c, scene) {
    if (PRES) return; const box = $('#gpS'), photo = frameFor(c); if (!photo) { toast('The photo is still loading. Try again in a moment.'); return; }
    if (c.job && c.job.status !== 'failed') { toast('This shot is being generated. Its plan can change once that is finished or stopped.'); return; }
    mark(); if (scene) c.pv = { take: (c.pv || {}).take, on: true, ask: ($('#preAsk') || {}).value || (c.pv && c.pv.ask) || '', size: P.size, scene };
    PRER.again = ''; const me = PRES = { id: c.id, pid: P.id, st: null, seen: '', timer: 0, size: P.size, frame: preFrame(c) };
    document.documentElement.dataset.pre = '1'; if (playing) pause();
    box.innerHTML = '<div class="vs-pre-h"><b>Previz</b><s>' + esc(nmOf(media[c.mid]) || 'Photo') + '</s><span id="preSay" role="status">Opening the stage</span>' +
      '<button class="vs-chipb" id="preGh" aria-pressed="false" title="Lay your photo over the first frame, to check the blocks line up with it. It hides as soon as the shot moves and is never in the clip." disabled>Photo over the first frame</button>' +
      '<button class="p-ghost" id="preX" title="Your changes to the stage are kept">Back to shots</button><button class="p-btn" id="preUse" title="Make the clip and let the take follow it" disabled>Use this plan</button></div><div class="vs-pre-s" id="preHost"></div>';
    try {
      me.st = await ProvidentPreviz.open({ host: $('#preHost'), project: c.pv.scene, aspect: P.size === '1x1' ? '1:1' : '9:16', photo });
      if (PRES !== me) { me.st.close(); return; }
      me.seen = JSON.stringify(me.st.scene()); $('#preUse').disabled = $('#preGh').disabled = false; preSay('');
      me.timer = setInterval(() => preKeep(), 1500);
    } catch (e) { if (PRES === me) { preShut(true); toast(e.message === 'closed' ? 'The stage was closed.' : 'Could not open the 3D stage: ' + e.message + '.'); } }
  }
  const preSay = t => { const el = $('#preSay'); if (el) el.textContent = t; };
  function preKeep() {                     // the stage's changes go into the project as they are made, never into the browser
    if (!PRES || !PRES.st) return; const c = P.id === PRES.pid && preClip(PRES.id); if (!c) return preShut(true);
    const s = JSON.stringify(PRES.st.scene()); if (s === PRES.seen) return;
    PRES.seen = s; c.pv = Object.assign({ on: true }, c.pv, { scene: JSON.parse(s) }); if (c.pv.mid) c.pv.edited = true; dirty = true; save();
  }
  function preShut(drop) {
    if (!PRES) return; const me = PRES; if (!drop) preKeep(); if (PRES !== me) return;
    PRES = null; clearInterval(me.timer); if (me.st) { me.st.stop(); me.st.close(); }
    delete document.documentElement.dataset.pre; $('#gpS').innerHTML = ''; GP.pv = true; GP.preFor = me.id; if (gpOn()) { $('#gpV')._h = ''; renderAll(); }
  }
  async function preUse() {
    const me = PRES; if (!me || !me.st || me.run) return; const c = preClip(me.id), b = $('#preUse'), lim = (PRE_FOR[genModel(c)[0]] ? genLim(c) : GEN_LIM.magi), d = me.st.seconds();
    if (d < lim[0] || d > lim[1]) { toast('The shot is ' + d + ' s. ' + (PRE_FOR[genModel(c)[0]] ? genModel(c)[1] : 'MAGI-2') + ' makes ' + lim[0] + ' to ' + lim[1] + ' s: change Length under the stage.'); return; }
    me.run = true; b.disabled = true; b.textContent = 'Making the clip'; $('#preGh').disabled = true;
    try {
      const r = await me.st.render((i, n) => preSay('Frame ' + i + ' of ' + n)); if (PRES !== me) return;
      if (!r) throw new Error('it was stopped');
      const rec = { id: uid(), kind: 'video', pv: me.id, name: 'Previz · ' + ((media[c.mid] || {}).name || 'Photo'), blob: new File([r.blob], 'previz.mp4', { type: 'video/mp4' }) };
      await probe(rec); if (PRES !== me) return; preKeep();
      media[rec.id] = rec; await DB.put(dbRec(rec)); const k = preClip(me.id); if (!k) return preShut(true);
      mark(); k.pv = Object.assign({}, k.pv, { on: true, mid: rec.id, edited: undefined, dur: r.dur, size: me.size, frame: me.frame, say: String(me.st.say() || '').slice(0, 1500) });
      if (!PRE_FOR[genModel(k)[0]]) k.genModel = 'magi'; k.genDur = genDurOf(k);
      preSweep(); preShut(); dirty = true; save(); toast('The take follows your plan now. Generate it when you are ready.');
    } catch (e) { if (PRES === me) { me.run = false; b.disabled = $('#preGh').disabled = false; b.textContent = 'Use this plan'; preSay(''); toast('The clip was not made: ' + e.message + '.'); } }
  }
  function preSweep() {                    // earlier clips of a plan go once neither the video nor undo names them
    const used = JSON.stringify(P) + undo.join('') + redo.join('');
    Object.values(media).filter(m => m.pv && ownV(m) && used.indexOf('"' + m.id + '"') < 0).forEach(m => { URL.revokeObjectURL(m.url); delete media[m.id]; DB.del(m.id); });
  }
  // BACK TO THE PLAN (2026-12-17, user: "how do i go back to the previz build after i generate?"). A take lands in the
  // photo's place, so the clip remembers the photo (c.pv.photo) and, once gone back, the take (c.pv.take); one button
  // each way. Neither file is deleted: both stay in Your media, and both travel in the saved video (casPack goes by id).
  const preKeepOf = c => ({ mid: c.mid, fit: c.fit, z: c.z, fx: c.fx, fy: c.fy });
  function prePhoto(c) {                   // the photo a finished take was made from; takes from before this read it off the plan
    const v = c.pv || {}, f = String(v.frame || '').split('|'), k = v.photo || (f.length > 4 ? { mid: f[0], fit: f[1], z: +f[2], fx: +f[3], fy: +f[4] } : null);
    return k && media[k.mid] && media[k.mid].kind === 'image' ? k : null;
  }
  const preTaken = c => c.genDone === 'previz' && !!(c.pv && c.pv.scene);
  async function preBack(c) {
    const k = prePhoto(c); if (!k || PRES) return; const L = clipLen(c), pid = P.id;
    mark(); const take = Object.assign(preKeepOf(c), { in: c.in, out: c.out, mute: !!c.mute }); if (c.rate) take.rate = c.rate; if (c.ramp) take.ramp = c.ramp;
    delete c.rate; delete c.ramp; delete c.genDone; Object.assign(c, k, { in: 0, out: L, pv: Object.assign({}, c.pv, { photo: k, take }) });
    GP.preFor = null; dirty = true; renderAll(); save();
    for (let i = 0; i < 40 && !frameFor(c); i++) { await new Promise(r => setTimeout(r, 100)); if (P.id !== pid || !preClip(c.id)) return; }
    preOpen(c);
  }
  function preForth(c) {
    const t = c.pv && c.pv.take; if (!t || !media[t.mid]) return; mark(); const pv = Object.assign({}, c.pv, { photo: preKeepOf(c) }); delete pv.take;
    delete c.rate; delete c.ramp; Object.assign(c, t, { pv, genDone: 'previz' }); GP.preFor = null; dirty = true; renderAll(); save();
    toast('The finished take is back on the timeline.');
  }
  function preDoneRail(c) {
    const ok = prePhoto(c);
    return '<div class="vs-sec">' + H('Previz', 'this take followed it') + '<span class="vs-note' + (ok ? '' : ' vs-bad') + '">' + (ok ? 'Change the plan puts your photo back on the timeline and opens the stage, ready for another take. This take stays in Your media.'
      : 'The photo this take was made from is no longer in this video, so its plan cannot be changed.') + '</span><div class="vs-acts"><button class="p-ghost p-sm" data-prechange="1"' + (ok ? '' : ' disabled') + '>Change the plan</button></div></div>';
  }
  function preClick(e) {                   // every Previz button, in the middle and in the rail; true when it was one
    const b = e.target.closest('[data-prego],[data-preroom],[data-preempty],[data-preopen],[data-preagain],[data-preback],[data-prestop],[data-preon],[data-prechange],[data-pretake]'); if (!b || b.disabled) return false;
    const it = barSel(), d = b.dataset; if (d.prechange) { const v = sel && sel.kind === 'clip' && find(sel); if (v && preTaken(v)) preBack(v); return true; }
    if (!it) return true;
    if (d.prego) { GP.pv = true; GP.preFor = it.id; gpPrev(); const t = $('#preAsk'); if (t) t.focus(); }
    else if (d.preroom) preRoom(it);
    else if (d.preempty) preOpen(it, ProvidentPreviz.blank(P.size === '1x1', clamp(genDurOf(it), 4, 15)));
    else if (d.preopen) preOpen(it);
    else if (d.pretake) preForth(it);
    else if (d.preagain) { PRER.again = it.id; gpPrev(); const t = $('#preAsk'); if (t) t.focus(); }
    else if (d.preback) { PRER.again = ''; gpPrev(); }
    else if (d.prestop) { PRER.busy = ''; PRER.run = ''; gpPrev(); }
    else if (d.preon) { mark(); it.pv.on = d.preon === '1'; if (it.pv.on && !PRE_FOR[genModel(it)[0]]) it.genModel = 'magi'; GP.preFor = null; renderAll(); }
    return true;
  }
  $('#gpS').addEventListener('click', e => { const b = e.target.closest('button'); if (!b || !PRES) return;
    if (b.id === 'preX') preShut(); else if (b.id === 'preUse') preUse();
    else if (b.id === 'preGh') { const on = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', on); PRES.st.ghost(on ? .5 : 0); if (on) PRES.st.start(); } });
  // the stage has its own keys; while it is open none of CASV's reach the video behind it (Backspace there removes a clip)
  window.addEventListener('keydown', e => { if (PRES && !$('#ask').open && e.key !== 'Tab' && !(e.target.closest && e.target.closest('#gpS button') && (e.key === 'Enter' || e.key === ' '))) e.stopImmediatePropagation(); }, true);
  function gpTick() {                    // the clocks and bars of the shots generating
    if (!gpOn()) return;
    document.querySelectorAll('#gpL [data-gpp]').forEach(el => { const j = JOBS.find(x => x.id === el.dataset.gpp); if (j) el.style.transform = 'scaleX(' + (jobProg(j).pct / 100).toFixed(3) + ')'; });
    document.querySelectorAll('#gpL time[data-gpt]').forEach(el => { const j = JOBS.find(x => x.id === el.dataset.gpt); if (j) el.textContent = jobProg(j).txt.split(' ')[0]; });
  }
  setInterval(gpTick, 1000);
  // the take, in the right rail: the whole of what a photo needs to become a clip
  function gpTake(el) {
    const it = barSel();
    const fin = !it && sel && sel.kind === 'clip' && find(sel); if (fin && preTaken(fin)) { el.innerHTML = preDoneRail(fin); return; }
    // a finished take says what it is and where to go next (2026-12-23); it used to say "A video clip. Only photos are animated"
    if (fin && fin.genDone) {
      const m = media[fin.mid] || {}, mv = mvKey(fin.genDone), fact = (k, v) => '<span>' + k + '</span><b>' + v + '</b>';
      el.innerHTML = '<div class="vs-cap"><b>' + esc(nmOf(m) || 'Clip') + '</b><s>Clip ' + (P.clips.indexOf(fin) + 1) + '</s></div><div class="vs-sec vs-gpfin">' + H('Finished take') +
        '<div class="vs-mpfacts">' + (mv ? fact('Camera move', mv[1]) : '') + fact('In the video', fmt(clipLen(fin)) + ' of ' + fmt(m.dur || 0)) + (m.w ? fact('Size', m.w + ' × ' + m.h) : '') + '</div></div>' +
        '<div class="vs-sec vs-gpfin">' + H('Next') + '<div class="vs-acts"><button class="p-ghost p-sm" data-pgnext="edit" title="Opens Edit with this clip selected">Trim and frame it on Edit</button></div>' +
        '<span class="vs-note">For another take, add its photo to the video again on Media.</span></div>';
      return;
    }
    if (!it) { el.innerHTML = '<div class="vs-sec"><div class="vs-none"><b>' + (sel && sel.kind === 'clip' ? 'A video clip' : 'No shot chosen') + '</b>' + (sel && sel.kind === 'clip' ? 'Only photos are animated. Choose a photo on the left.' : 'Choose a photo on the left to set up its take.') + '</div></div>'; return; }
    const m = media[it.mid] || {}, busy = !!(it.job && (it.job.status === 'working' || it.job.status === 'queued' || it.job.status === 'confirm' || it.job.status === 'describe'));
    const f = (label, body) => '<div class="vs-f"><label>' + label + '</label>' + body + '</div>';
    const row = (label, body) => '<div class="vs-row"><span>' + label + '</span>' + body + '</div>';
    const sec = (title, meta, body) => '<div class="vs-sec">' + H(title, meta) + body + '</div>';
    const k = GP.find.trim().toLowerCase(), hit = x => !k || (x[1] + ' ' + x[3] + ' ' + x[4]).toLowerCase().indexOf(k) >= 0;
    const list = k ? MOVES.filter(hit) : GP.grp === 'Suggested' ? MV_SUGGEST.map(id => MOVES.find(x => x[0] === id)).filter(Boolean) : MOVES.filter(x => x[3] === GP.grp);
    const tiles = list.length ? list.map(x => '<button class="vs-tk-t" data-mv="' + x[0] + '" aria-pressed="' + (it.move === x[0]) + '" title="' + esc(x[4]) + '"' + (busy ? ' disabled' : '') + '><span class="vs-tk-gl">' + mvGlyph(x[0]) + '</span><b>' + x[1] + '</b></button>').join('') : '<p class="vs-gp-pe">No move called “' + esc(GP.find.trim()) + '”.</p>';
    const lim = genLim(it), d = genDurOf(it);
    const q = genOne(it) ? '<span class="vs-note"' + (genModel(it)[0] === 'muse' ? ' title="MUSE Video takes the photo as a reference, not as its first frame, so the clip may not open on it exactly."' : '') + '>' + genOne(it) + ' only</span>' : genSeed(it)
      ? '<div class="vs-seg">' + GEN_RES.map(r => '<button data-gr="' + r[0] + '"' + (genRes(it)[0] === r[0] ? ' data-on="1"' : '') + '>' + r[1] + '</button>').join('') + '</div>'
      : '<div class="vs-seg">' + [['std', 'Standard'], ['pro', 'Pro']].map(o => '<button data-gq="' + o[0] + '"' + ((it.genMode || 'std') === o[0] ? ' data-on="1"' : '') + '>' + o[1] + '</button>').join('') + '</div>';
    let h = '<div class="vs-cap"><b>' + esc(nmOf(m) || 'Photo') + '</b><s>Clip ' + (P.clips.indexOf(it) + 1) + '</s></div>';
    if (busy) h += '<div class="vs-sec"><div class="vs-none"><b>' + (it.job.status === 'working' ? 'Generating' : it.job.status === 'confirm' ? 'Waiting for your yes' : 'In the queue') + '</b>Its take can change once this one is finished or stopped.</div>' +
      (it.job.status !== 'confirm' ? '<div class="vs-acts"><button class="p-ghost p-sm" data-gpstop="1" title="Stops waiting for this clip here. Higgsfield may already have charged for it.">' + (it.job.status === 'working' ? 'Stop waiting' : 'Take it off the queue') + '</button></div>' : '') + '</div>';
    if (preMade(it) || (it.pv && it.pv.scene)) h += preRail(it, busy);
    if (!preOn(it)) h += '<div class="vs-sec vs-gpm">' + H('Camera move', it.move ? (MOVES.find(x => x[0] === it.move) || [])[1] : '') +
      '<input class="p-in" id="gpFind" type="search" placeholder="Find a move" autocomplete="off" aria-label="Find a move" value="' + esc(GP.find) + '">' +
      '<div class="vs-gp-grp" role="group" aria-label="Groups">' + ['Suggested'].concat(MV_GROUPS).map(g => '<button data-gpg="' + g + '" aria-pressed="' + (!k && GP.grp === g) + '">' + (g === 'Suggested' ? 'Suggested' : MV_GNAME[g]) + '</button>').join('') + '</div>' +
      '<div class="vs-gp-mvs" id="gpMvs">' + tiles + '</div>' +
      (it.pv && it.pv.scene ? '' : '<button class="vs-link" data-prego="1" title="Block the room in 3D, move the camera and walk a person through it; the take follows it">Plan it in 3D with Previz instead</button>') + '</div>';
    h += sec('Take', genWhat(it),
      row('Model', '<div class="vs-seg vs-gp-mdl">' + GEN_MODELS.map(x => '<button data-gm="' + x[0] + '"' + (genModel(it)[0] === x[0] ? ' data-on="1"' : '') + (busy || (preOn(it) && !PRE_FOR[x[0]]) ? ' disabled' : '') + (preOn(it) && !PRE_FOR[x[0]] ? ' title="' + x[1] + ' cannot follow a previz"' : '') + '>' + x[1] + '</button>').join('') + '</div>') +
      (preOn(it) ? row('Length', '<span class="vs-note">' + d + ' s, from the previz</span>') : rng('i', 'genDur', 'Length', d, lim[0], lim[1], ' s')) + row('Quality', q));
    h += animHtml(it, sec, f, row);
    h += '<div class="vs-sec"><div class="vs-acts"><button class="p-ghost" data-gpone="1"' + ((it.move || preOn(it)) && !busy && !it.descJob ? '' : ' disabled') + '>Generate this one · about ' + genCredits(it) + ' credits</button></div></div>';
    const a = document.activeElement, keep = a && (a.id === 'genPrompt' || a.id === 'gpFind') && el.contains(a) && [a.id, a.selectionStart, a.selectionEnd, a.scrollTop], top = el.parentNode.scrollTop;
    el.innerHTML = h; labelFields(el);
    if (keep) { const b = document.getElementById(keep[0]); if (b && !b.disabled) { b.focus({ preventScroll: true }); try { b.setSelectionRange(keep[1], keep[2]); } catch (e) {} b.scrollTop = keep[3]; } }
    el.parentNode.scrollTop = top;
  }
  // ONE YES FOR SEVERAL TAKES: quote each (nothing is spent), list them, then run them all or none
  async function gpGenerate(list) {
    list = list.filter(c => gpCanTick(c) && (c.move || preOn(c)) && !c.descJob); if (!list.length || GP.busy) return;
    for (const c of list) if (c.job && c.job.status === 'failed') delete c.job;
    GP.busy = true; gpRender();
    const asked = [];
    for (const c of list) { await animSend(c, true); if (c.job && c.job.status === 'confirm') asked.push(c); }
    GP.busy = false; renderAll();
    if (!asked.length) return;
    const tot = +asked.reduce((a, c) => a + (+c.job.credits || 0), 0).toFixed(2);
    const lines = asked.map(c => '• ' + (nmOf(media[c.mid]) || 'Photo') + ': ' + genWhat(c) + ' — ' + (c.job.credits == null ? '?' : c.job.credits) + ' credits').join('\n');
    const yes = await ask('Spend ' + tot + ' credits on ' + asked.length + (asked.length === 1 ? ' take?' : ' takes?'), 'Higgsfield\'s quotes, just now. Nothing has been spent yet.\n\n' + lines, 'Spend ' + tot + ' credits');
    for (const c of asked) { if (yes) await animRun(c); else await animCancel(c); }
    if (yes) asked.forEach(c => GP.tick.delete(c.id));
    renderAll();
  }
  { const L = $('#gpL'), V = $('#gpV'), R = $('#insp');
    const pickRow = id => { const it = P.clips.find(x => x.id === id); if (!it) return; multi.clear(); pick.clear(); sel = { kind: 'clip', id }; GP.hover = null; if (playing) pause(); seek(clipStarts()[P.clips.indexOf(it)] || 0); renderAll(); };
    L.addEventListener('click', e => {
      const t = e.target.closest('[data-gpt]'); if (t) { e.stopPropagation(); if (t.disabled) return; const id = t.dataset.gpt; GP.tick.has(id) ? GP.tick.delete(id) : GP.tick.add(id); gpRender(); return; }
      const f = e.target.closest('[data-gpf]'); if (f) { GP.filt = f.dataset.gpf; gpRender(); return; }
      if (e.target.closest('[data-gpall]')) { const r = P.clips.filter(gpCanTick); if (GP.tick.size >= r.length) GP.tick.clear(); else r.forEach(c => GP.tick.add(c.id)); gpRender(); return; }
      if (e.target.closest('[data-gpgo]')) return gpGenerate(GP.tick.size ? P.clips.filter(c => GP.tick.has(c.id)) : gpReady());
      if (e.target.closest('[data-gpcopy]')) { const s = barSel(); if (!s) return; mark(); P.clips.filter(c => GP.tick.has(c.id) && c !== s).forEach(c => { c.genModel = s.genModel; c.genDur = s.genDur; c.genMode = s.genMode; if (s.genRes) c.genRes = s.genRes; else delete c.genRes; if (s.genBit) c.genBit = s.genBit; else delete c.genBit; c.genDur = genDurOf(c); }); renderAll(); toast('The ticked shots take this shot\'s model, length and quality.'); return; }
      const r = e.target.closest('[data-gpc]'); if (r) pickRow(r.dataset.gpc);
    });
    L.addEventListener('keydown', e => {
      const r = e.target.closest('[data-gpc]'); if (!r || e.target !== r) return;
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pickRow(r.dataset.gpc); }
      else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); const all = [...L.querySelectorAll('[data-gpc]')], n = all[all.indexOf(r) + (e.key === 'ArrowDown' ? 1 : -1)]; if (n) { n.focus(); pickRow(n.dataset.gpc); setTimeout(() => { const x = L.querySelector('[data-gpc="' + n.dataset.gpc + '"]'); if (x) x.focus(); }); } }
    });
    V.addEventListener('click', e => { if (preClick(e)) return; const v = e.target.closest('[data-gpv]'); if (!v) return; GP.pv = v.dataset.gpv === 'pv'; GP.preFor = sel && sel.id; if (GP.pv) { V._h = ''; return gpPrev(); } tkView = v.dataset.gpv; try { localStorage.setItem('provident-video-tkview', tkView); } catch (x) {} V._h = ''; gpPrev(); });
    // the take's own controls in the rail (the inspector's handlers do the rest)
    R.addEventListener('click', e => {
      if (!gpOn()) return; const it = barSel(); if (preClick(e)) return;
      const g = e.target.closest('[data-gpg]'); if (g) { GP.grp = g.dataset.gpg; GP.find = ''; renderInspector(); return; }
      if (!it) return;
      if (e.target.closest('[data-gpone]')) { GP.tick.clear(); GP.tick.add(it.id); return gpGenerate([it]); }
      if (e.target.closest('[data-gpstop]')) return animCancel(it);
    });
    R.addEventListener('input', e => { if (e.target.id !== 'gpFind' || !gpOn()) return; GP.find = e.target.value; renderInspector(); });
    const hov = e => { if (!gpOn()) return; const t = e.target.closest && e.target.closest('#gpMvs [data-mv]'), v = t ? t.dataset.mv : null; if (v !== GP.hover) { GP.hover = v; if (v) GP.pv = false; gpPrev(); } };
    R.addEventListener('pointerover', hov); R.addEventListener('focusin', hov);
  }
  // NEXT STAGE (2026-12-08, critique P1: nothing moved you on from Script, Media or Generate). One main
  // button at the foot of each of those pages, and ⌘→ does the same; it skips Media when the clips are
  // already in (a script import lays them out) and Generate when there is no photo to animate.
  function pgNext(cur) {
    const ph = P.clips.some(c => gpPhoto(c) || c.genDone);
    if (cur === 'script') return P.clips.length ? (ph ? ['gen', 'Media is in · Next: Generate'] : ['edit', 'Media is in · Next: Edit']) : ['media', 'Next: Media'];
    if (cur === 'media') return ph ? ['gen', 'Next: Generate'] : ['edit', 'Next: Edit'];
    if (cur === 'gen') return ['edit', 'Next: Edit'];
    return null;
  }
  function pgNextBtn(cur, cls) {
    const n = pgNext(cur); if (!n) return '';
    return '<button class="' + (cls || 'p-btn') + ' vs-nx" data-pgnext="' + n[0] + '" title="Go on to ' + { media: 'Media', gen: 'Generate', edit: 'Edit' }[n[0]] + ' (⌘→)">' + esc(n[1]) + ico('chevron_right') + '</button>';
  }
  const pgNextBar = cur => '<div class="vs-pgnx">' + pgNextBtn(cur) + '</div>';
  // THE PAGE BAR'S STAGES (2026-12-07): done or in progress, from what the video holds. Script: a script
  // was brought in, or a text is on the timeline. Media: a clip is on the Video track. Generate: a take is
  // out (in progress), or clips came from takes and no photo is left waiting for one. Edit is never done.
  function pgPaint() {
    const b = $('#pgBar'); if (!b) return;
    const ph = P.clips.filter(gpPhoto), out = ph.some(c => c.job && c.job.status !== 'failed');
    const st = { script: P.script || P.texts.length ? 'done' : '', media: P.clips.length ? 'done' : '',
      gen: out ? 'run' : P.clips.some(c => c.genDone) && !ph.some(c => c.move || preOn(c)) ? 'done' : '', edit: '' };
    const say = { done: ', done', run: ', in progress', '': '' };
    b.querySelectorAll('[data-page]').forEach(x => { const v = st[x.dataset.page] || ''; if (v) x.dataset.st = v; else delete x.dataset.st;
      const base = x.title.replace(/, (done|in progress)$/, ''); x.title = base + say[v]; });
  }
  // ── THE MEDIA PAGE (2026-12-07, by request: the workflow's "Media pool import + PDF image extract … +
  // image extension" stage; mock approved: "Yes, build it"). Video and photos only (audio stays in Edit).
  // Left: the Drive card, Bring in, and the folders (LQ.media and LIB, the same state as Edit's library).
  // Middle: the pool (libPick), tick to act on several. Right (#insp, mpFile): the chosen file, before and
  // after, Extend (one photo in the Generative fill editor; ticked photos with Firefly, straight away with
  // the estimate on the button, as the PDF batch), and the file's own actions. Edit keeps its library.
  const MP = { sel: '', tick: [], sizes: ['9:16'], busy: false, msg: '' };
  const mpOn = () => document.documentElement.dataset.page === 'media';
  const mpPool = () => libPick('media', libM());
  function mpPic(m) { return m.poster || (m.kind === 'image' ? m.url : '') || ''; }
  // SHARP THUMBNAILS (2026-12-08, by request: "have the thumbnail to have a clear quality, currently is blurred,
  // and give me ability to scale the thumbnail"). The stored poster is 92 px tall, so a tile on a Retina
  // screen stretched it about four times. Each tile now asks for a thumbnail drawn at its real pixel size
  // (tile width × devicePixelRatio, at least 480 px, at most 900): a photo from its own file, a video from a
  // frame a second in. Made once per session, one video at a time, kept as blob URLs (nothing stored);
  // the stored poster shows until it is ready, then the tile is repainted in place.
  var THUMB = {}, THQ = new Set(), thVid = Promise.resolve();   // var: Edit's library may draw before this line has run
  function thPx() {                    // the widest tile on screen (a grid stretches its columns), at the screen's pixel ratio
    let w = mpTileW(); document.querySelectorAll('[data-th]').forEach(i => { w = Math.max(w, i.getBoundingClientRect().width); });
    return clamp(Math.round(w * (window.devicePixelRatio || 1) / 40) * 40, 480, 1200);
  }
  function thDraw(src, w, h, px) {
    const s2 = Math.min(1, px / Math.max(1, w)), k = document.createElement('canvas'); k.width = Math.max(1, Math.round(w * s2)); k.height = Math.max(1, Math.round(h * s2));
    const x = k.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(src, 0, 0, k.width, k.height);
    return new Promise(res => k.toBlob(b => res(b ? URL.createObjectURL(b) : ''), 'image/jpeg', .86));
  }
  async function thMake(m, px) {
    if (m.kind === 'image' || m.kind === 'logo') { const b = await createImageBitmap(await bytesOf(m)); const u = await thDraw(b, b.width, b.height, px); b.close && b.close(); return u; }
    return (thVid = thVid.then(() => bytesOf(m).catch(() => null)).then(b => !b ? '' : new Promise(res => {             // videos one at a time: each needs a decoder
      const src = URL.createObjectURL(b), v = document.createElement('video'); v.muted = true; v.preload = 'auto'; v.src = src;
      const done = u => { v.removeAttribute('src'); v.load(); URL.revokeObjectURL(src); res(u); };
      const t = setTimeout(() => done(''), 8000);
      v.addEventListener('loadeddata', () => { v.currentTime = Math.min(1, (v.duration || 2) / 4); }, { once: true });
      v.addEventListener('seeked', () => { clearTimeout(t); thDraw(v, v.videoWidth, v.videoHeight, px).then(done); }, { once: true });
      v.addEventListener('error', () => { clearTimeout(t); done(''); }, { once: true });
    })));
  }
  // ONLY THE TILES ON SCREEN (2026-12-23): a sharp thumbnail reads the whole file, and making one for every tile of
  // the library read them all at each start. A tile shows its small poster until it scrolls into view; three at a time.
  const thWait = []; let thN = 0, thT = 0, thIO = null;
  function thSoon() {
    clearTimeout(thT); thT = setTimeout(() => {
      if (thIO) thIO.disconnect();
      thIO = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { thIO.unobserve(e.target); thAsk(e.target.dataset.th); } }), { rootMargin: '120px' });
      const px = thPx(); document.querySelectorAll('[data-th]').forEach(i => { const h = THUMB[i.dataset.th]; if (!h || h.px < px) thIO.observe(i); });
    }, 60);
  }
  function thAsk(id) { if (!THQ.has(id)) { THQ.add(id); thWait.push(id); thRun(); } }
  function thRun() {
    while (thN < 3 && thWait.length) {
      const id = thWait.shift(), m = media[id], have = THUMB[id], px = thPx();
      if (!m || !document.querySelector('[data-th="' + id + '"]')) { THQ.delete(id); continue; }      // scrolled or filtered away before its turn
      thN++;
      thMake(m, px).then(u => { if (!u) return; if (have) URL.revokeObjectURL(have.u); THUMB[id] = { u, px };
        document.querySelectorAll('[data-th="' + id + '"]').forEach(i => { i.style.backgroundImage = "url('" + u + "')"; }); }).catch(() => {}).finally(() => { THQ.delete(id); thN--; thRun(); });
    }
  }
  function mpThumb(m) {
    if (!THUMB) return mpPic(m);
    const px = thPx(), have = THUMB[m.id];
    if (have && have.px >= px) return have.u;
    thSoon();
    return have ? have.u : mpPic(m);
  }
  // the tile size (Media page), per computer
  var MPTILE = 132; try { MPTILE = clamp(+localStorage.getItem('provident-video-mptile') || 132, 96, 300); } catch (e) {}
  function mpTileW() { return MPTILE || 132; }
  const mpShaped = (m, z) => m.w && m.h && Math.abs(m.w / m.h - (z === '1:1' ? 1 : 9 / 16)) < .01;   // already that shape: nothing to extend
  const mpKids = id => Object.values(media).filter(x => lm(x.id).from === id);
  function mpFolder(name) { if (name && LIB.folders.indexOf(name) < 0) { LIB.folders.push(name); libSave(); } return name; }
  function mpRender() {
    const box = $('#mpg'); if (!box || !mpOn()) return;
    box.style.setProperty('--mp-tile', MPTILE + 'px');
    const M = libM(), all = libAll('media', M), st = LQ.media, v = mpPool();
    if (MP.sel && !media[MP.sel]) MP.sel = '';
    if (!MP.sel && v.length) MP.sel = v[0].id;
    MP.tick = MP.tick.filter(id => media[id]);
    const cnt = f => all.filter(m => { const x = lm(m.id), u = libUses('media', m.id); return f === 'star' ? !!x.star : f === 'used' ? u > 0 : f === 'free' ? !u : true; }).length;
    const fold = (f, dir, label, n) => '<button class="vs-mpf" data-mpf="' + f + '" data-mpd="' + esc(dir) + '" aria-pressed="' + (st.f === f && st.dir === dir) + '"><span>' + label + '</span><s>' + n + '</s></button>';
    const left = '<div class="vs-mp-l">' + driveSec() +
      '<div class="vs-sec"><div class="vs-h"><b>Bring in</b></div>' +
        '<button class="vs-drop" data-up="media">' + ico('upload') + '<span>Drop or upload</span><s>Video, photos</s></button>' +
        '<button class="vs-mps" data-pdf="1" title="Take the photos out of a brochure PDF">' + ico('image') + 'From a PDF</button>' +
        '<button class="vs-mps" data-hf="1" title="Bring in videos you made on Higgsfield">' + ico('movie') + 'From Higgsfield</button></div>' +
      '<div class="vs-sec vs-mp-dirs"><div class="vs-h"><b>Folders</b><button class="vs-sq" data-dirnew="1" title="New folder" aria-label="New folder">' + sico('folder_add') + '</button></div>' +
        fold('all', '', 'All media', all.length) + fold('star', '', 'Starred', cnt('star')) + fold('used', '', 'In video', cnt('used')) + fold('free', '', 'Not used', cnt('free')) +
        dirsHere().map(d => fold('all', d, esc(d), all.filter(m => lm(m.id).dir === d).length)).join('') + '</div></div>';
    const chip = (f, l) => '<button class="vs-fc" data-mpk="' + f + '" aria-pressed="' + (st.f === f) + '">' + l + '</button>';
    const tile = m => { const x = lm(m.id), u = libUses('media', m.id), tk = MP.tick.indexOf(m.id) >= 0;
      const tag = m.kind === 'video' ? fmt(m.dur).slice(0, -3) : x.size || 'Photo';
      return '<div class="vs-mpt" role="button" tabindex="0" data-mpc="' + m.id + '"' + (MP.sel === m.id ? ' aria-current="true"' : '') + ' aria-label="' + esc(nmOf(m)) + '">' +
        '<i data-th="' + m.id + '" style="background-image:url(\'' + esc(mpThumb(m)) + '\')">' +
        '<button class="vs-mptk" data-mpt="' + m.id + '" aria-pressed="' + tk + '" aria-label="Tick ' + esc(nmOf(m)) + '"></button>' +
        (u ? '<u>In video</u>' : '') + '<s>' + tag + '</s>' + (P.drive && P.drive.set && m.gid ? '<em title="On Google Drive"></em>' : '') + '</i><b title="' + esc(nmOf(m)) + '">' + esc(nmOf(m)) + '</b></div>'; };
    const groups = {}; v.forEach(m => { const d = st.dir ? '' : lm(m.id).dir || ''; (groups[d] = groups[d] || []).push(m); });
    const keys = Object.keys(groups).sort((a, b) => (a === '') - (b === '') || a.localeCompare(b));
    const grid = !all.length ? '<div class="vs-none"><b>No media yet</b>Drop video or photos here, or bring them in from a PDF or Higgsfield.</div>'
      : !v.length ? '<div class="vs-none"><b>No file matches</b>Nothing fits this search, filter or folder.</div>'
      : keys.map(d => (keys.length > 1 || d ? '<div class="vs-mpgh"><b>' + (d ? esc(d) : 'Not in a folder') + '</b><s>' + groups[d].length + '</s></div>' : '') + '<div class="vs-mpgg">' + groups[d].map(tile).join('') + '</div>').join('');
    const tk = MP.tick.map(id => media[id]).filter(Boolean), ph = tk.filter(m => m.kind === 'image'), runs = ph.reduce((a, m) => a + MP.sizes.filter(z => !mpShaped(m, z)).length, 0);
    const sizeSw = '<div class="vs-seg vs-mpsz" role="group" aria-label="Extend to">' + [['9:16', 'Reel 9:16'], ['1:1', 'Square 1:1']].map(o => '<button data-mpz="' + o[0] + '"' + (MP.sizes.indexOf(o[0]) >= 0 ? ' data-on="1"' : '') + ' aria-pressed="' + (MP.sizes.indexOf(o[0]) >= 0) + '">' + o[1] + '</button>').join('') + '</div>';
    const said = MP.msg ? '<div class="vs-mptr"><span class="vs-mpn" role="status">' + esc(MP.msg) + '</span><button class="vs-link" data-mpmsg="1">OK</button></div>' : '';
    const tray = MP.busy ? '<div class="vs-mptr"><span class="vs-mpn" role="status">' + esc(MP.msg) + '</span></div>'
      : tk.length ? said + '<div class="vs-mptr"><span class="vs-mpn"><b>' + tk.length + ' ticked</b>' + (ph.length !== tk.length ? ' · ' + ph.length + (ph.length === 1 ? ' photo' : ' photos') : '') + '</span>' +
        '<button class="p-ghost p-sm" data-mpadd="1" title="Add to the video: at the end of the Video track, in the order ticked">' + ico('add') + 'Add</button>' +
        '<select class="p-in vs-mpmv" data-mpmv="1" aria-label="Move to folder"><option value="">Move to…</option><option value="~">No folder</option>' + dirsHere().map(d => '<option value="' + esc(d) + '">' + esc(d) + '</option>').join('') + '</select>' +
        '<button class="p-ghost p-sm vs-icb" data-mprm="1" title="Remove from this video\'s media (moved aside, not deleted)" aria-label="Remove">' + ico('delete') + '</button>' +
        '<span class="vs-sp"></span>' +
        (ph.length ? sizeSw + '<button class="p-btn p-sm" data-mpext="1"' + (runs ? '' : ' disabled') + ' title="Firefly Generative Expand fills each photo out to the frame; the photo itself is not changed">' + (runs ? 'Extend · about ' + runs + ' Adobe credit' + (runs === 1 ? '' : 's') : 'Already that shape') + '</button>' : '') + '</div>'
      : said;
    const mid = '<div class="vs-mp-c"><div class="vs-mph"><label class="vs-q">' + sico('search') + '<input class="p-in" type="search" id="mpQ" placeholder="Search by name" aria-label="Search media" value="' + esc(st.q) + '"></label>' +
        chip('all', 'All') + chip('photo', 'Photos') + chip('video', 'Videos') + '<span class="vs-sp"></span>' +
        '<select class="p-in" id="mpSort" aria-label="Sort by">' + SORTS.filter(o => o[0] !== 'long' && o[0] !== 'short').map(o => '<option value="' + o[0] + '"' + ((LIB.sort || 'new') === o[0] ? ' selected' : '') + '>' + o[1] + '</option>').join('') + '</select>' +
        '<label class="vs-mpzs" title="Thumbnail size">' + ico('zoom_out') + '<input type="range" class="p-range" id="mpSize" min="96" max="300" step="4" value="' + MPTILE + '" aria-label="Thumbnail size">' + ico('zoom_in') + '</label>' +
        (v.length ? '<button class="vs-link" data-mpall="1">' + (MP.tick.length >= v.length ? 'Untick all' : 'Tick all ' + v.length) + '</button>' : '') + '</div>' +
      '<div class="vs-mp-g" id="mpG">' + grid + '</div>' + tray + pgNextBar('media') + '</div>';
    const h = left + mid;
    if (box._h !== h) {
      const a = document.activeElement, keep = a && a.id === 'mpQ' && [a.selectionStart, a.selectionEnd], g = $('#mpG'), sc = g ? g.scrollTop : 0;
      box._h = h; box.innerHTML = h;
      const ng = $('#mpG'); if (ng) ng.scrollTop = sc;
      if (keep) { const q = $('#mpQ'); q.focus(); try { q.setSelectionRange(keep[0], keep[1]); } catch (e) {} }
    }
  }
  // the chosen file, in the right rail
  function mpFile(el) {
    const m = media[MP.sel];
    if (!m) { el.innerHTML = '<div class="vs-sec"><div class="vs-none"><b>No file chosen</b>Choose a photo or a video in the pool.</div></div>'; return; }
    const x = lm(m.id), u = libUses('media', m.id), src = x.from && media[x.from], kids = mpKids(m.id), after = kids[0];
    [m, src, after].forEach(r => see(r));      // painted again when they arrive (arrived)
    const pic = (r, lab) => '<figure class="vs-mpfig"><i style="background-image:url(\'' + esc((!/svg/.test((r.blob || r).type || '') && r.url) || mpPic(r)) + '\');aspect-ratio:' + (r.w && r.h ? r.w + ' / ' + r.h : '1') + '"></i><figcaption>' + lab + '</figcaption></figure>';
    const view = m.kind === 'video' ? '<div class="vs-mpbva vs-mpv"><video id="mpVid"' + (m.url ? ' src="' + esc(m.url) + '"' : '') + (m.poster ? ' poster="' + esc(m.poster) + '"' : '') + ' muted loop autoplay playsinline aria-label="' + esc(nmOf(m)) + '"></video>' +
        '<div class="vs-mppl" role="group" aria-label="Play this clip"><button class="vs-ib" id="mpPlay" aria-label="Pause" title="Play or pause">' + ico('pause') + '</button>' +
        '<div class="vs-mpbar" id="mpBar" role="slider" tabindex="0" aria-label="Position in the clip" aria-valuemin="0" aria-valuemax="' + Math.round((m.dur || 0) * 100) / 100 + '" aria-valuenow="0"><i id="mpFill"></i><b id="mpKnob"></b></div>' +
        '<span class="vs-mpt2" id="mpTime">0:00.00 <s>/ ' + fmt(m.dur || 0) + '</s></span>' +
        '<button class="vs-ib" id="mpMute" aria-label="Sound on" title="Sound on or off">' + ico('volume_off') + '</button></div></div>'
      : '<div class="vs-mpbva">' + (src ? pic(src, 'Original') + pic(m, 'Extended') : pic(m, after ? 'Original' : 'Photo') + (after ? pic(after, 'Extended' + (kids.length > 1 ? ' · ' + kids.length : '')) : '')) + '</div>';
    const fact = (k, v) => '<span>' + k + '</span><b>' + v + '</b>';
    let h = '<div class="vs-cap"><b title="' + esc(nmOf(m)) + '">' + esc(nmOf(m)) + '</b><s>' + (m.kind === 'video' ? 'Video · ' + fmt(m.dur).slice(0, -3) : 'Photo') + (m.w ? ' · ' + m.w + ' × ' + m.h : '') + '</s></div>' + view +
      '<div class="vs-sec"><div class="vs-mpfacts">' + fact('Folder', x.dir ? esc(x.dir) : 'None') +
        (P.drive && P.drive.set ? fact('On Drive', m.gid ? 'Video › Assets' : 'Not yet; the Drive link uploads it') : '') +
        fact('In the video', u ? (u === 1 ? 'Once' : u + ' times') : 'Not yet') + (src ? fact('Extended from', esc(nmOf(src))) : '') + '</div></div>';
    if (m.kind === 'image' && window.ProvidentGenfill) h += '<div class="vs-sec">' + H('Extend', 'to the Reel or the Square') +
      '<div class="vs-acts"><button class="p-ghost p-sm" data-mpone="1" title="Opens the Generative fill editor (Firefly or Nano Banana). The result is a new photo; this one is kept.">' + ico('image') + 'Extend this photo…</button></div></div>';
    h += '<div class="vs-sec">' + H('This file') + '<div class="vs-acts">' +
      '<button class="p-btn p-sm" data-mpadd1="1">' + ico('add') + 'Add to the video</button>' +
      '<button class="p-ghost p-sm vs-icb" data-mpstar="1" aria-pressed="' + !!x.star + '" title="' + (x.star ? 'Remove the star' : 'Star') + '" aria-label="' + (x.star ? 'Remove the star' : 'Star') + '"' + (x.star ? ' data-on="1"' : '') + '>' + sico('star') + '</button>' +
      '<button class="p-ghost p-sm vs-icb" data-mpren="1" title="Rename" aria-label="Rename">' + sico('edit') + '</button>' +
      '<button class="p-ghost p-sm vs-icb" data-mprm1="1" title="Remove from this video\'s media (moved aside, not deleted)" aria-label="Remove">' + ico('delete') + '</button></div>' +
      '<div class="vs-f"><label>Folder</label><select class="p-in" data-mpmv1="1"><option value="~"' + (x.dir ? '' : ' selected') + '>No folder</option>' + dirsHere().map(d => '<option value="' + esc(d) + '"' + (x.dir === d ? ' selected' : '') + '>' + esc(d) + '</option>').join('') + '</select></div></div>';
    if (el._h === h && el.querySelector('#mpVid,.vs-mpfig')) return;   // same file: keep the player where it is
    el._h = h; el.innerHTML = h; labelFields(el);
  }
  // THE PREVIEW'S PLAYER (2026-12-08, by request: "in preview window give me a timeline control"): play or pause,
  // a bar to click or drag (arrow keys step a frame, Shift a second), the time, and the sound
  function mpTick() {
    const v = $('#mpVid'); if (!v || !mpOn()) return;
    const d = v.duration || 0, t = v.currentTime || 0, f = d ? t / d : 0;
    $('#mpFill').style.transform = 'scaleX(' + f.toFixed(4) + ')'; $('#mpKnob').style.left = (f * 100).toFixed(2) + '%';
    $('#mpTime').innerHTML = fmt(t) + ' <s>/ ' + fmt(d) + '</s>'; $('#mpBar').setAttribute('aria-valuenow', t.toFixed(2));
    const pb = $('#mpPlay'), on = !v.paused; if (pb.dataset.on !== String(on)) { pb.dataset.on = on; pb.innerHTML = ico(on ? 'pause' : 'play_arrow'); pb.setAttribute('aria-label', on ? 'Pause' : 'Play'); }
    const mb = $('#mpMute'), so = !v.muted; if (mb.dataset.on !== String(so)) { mb.dataset.on = so; mb.innerHTML = ico(so ? 'volume_up' : 'volume_off'); mb.setAttribute('aria-label', so ? 'Sound off' : 'Sound on'); }
  }
  (function loop() { mpTick(); requestAnimationFrame(loop); })();
  { const R = $('#insp'); let drag = null;
    const at = e => { const b = $('#mpBar').getBoundingClientRect(), v = $('#mpVid'); v.currentTime = clamp((e.clientX - b.left) / b.width, 0, 1) * (v.duration || 0); };
    R.addEventListener('click', e => { if (!mpOn()) return; const v = $('#mpVid'); if (!v) return;
      if (e.target.closest('#mpPlay')) { v.paused ? v.play().catch(() => {}) : v.pause(); }
      else if (e.target.closest('#mpMute')) v.muted = !v.muted; });
    R.addEventListener('pointerdown', e => { if (!mpOn() || !e.target.closest('#mpBar')) return; const v = $('#mpVid'); drag = { was: !v.paused }; v.pause(); e.target.closest('#mpBar').setPointerCapture(e.pointerId); at(e); });
    R.addEventListener('pointermove', e => { if (drag) at(e); });
    R.addEventListener('pointerup', () => { if (!drag) return; const v = $('#mpVid'); if (v && drag.was) v.play().catch(() => {}); drag = null; });
    R.addEventListener('keydown', e => { if (!mpOn() || e.target.id !== 'mpBar') return; const v = $('#mpVid');
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); v.pause(); v.currentTime = clamp(v.currentTime + (e.key === 'ArrowLeft' ? -1 : 1) * (e.shiftKey ? 1 : 1 / 30), 0, v.duration || 0); }
      else if (e.key === ' ') { e.preventDefault(); v.paused ? v.play().catch(() => {}) : v.pause(); } });
  }
  // HOVER SCRUB (2026-12-08, by request: "a scrubber that plays the video back and forth depending on the mouse
  // scrub on the thumbnail"): over a video tile, the pointer's x is the clip's time; a thin line marks it.
  // One hidden-until-ready video per hovered tile, removed on leave (Media page and Edit's library grid).
  { let hv = null;
    const off = () => { if (!hv) return; hv.v.removeAttribute('src'); hv.v.load(); hv.v.remove(); hv.ln.remove(); hv.i.removeAttribute('data-scrub'); hv = null; };
    document.addEventListener('pointerover', e => {
      const i = e.target.closest && e.target.closest('[data-th]'); if (!i || e.pointerType === 'touch') return;
      const m = media[i.dataset.th]; if (!m || m.kind !== 'video' || (hv && hv.i === i)) return;
      off();
      const v = document.createElement('video'); v.muted = true; v.preload = 'auto'; v.playsInline = true; v.className = 'vs-scrubv';
      if (see(m, () => { if (hv && hv.v === v) v.src = m.url; })) v.src = m.url;
      const ln = document.createElement('span'); ln.className = 'vs-scrubl';
      i.append(v, ln); hv = { i, v, ln, m, want: null, busy: false };
      v.addEventListener('seeked', () => { hv && hv.v === v && (hv.busy = false, v.dataset.on = '1', hv.want != null && go()); });
    });
    const go = () => { const h = hv; if (!h || h.busy || h.want == null || !(h.v.readyState >= 1)) return; h.busy = true; const t = h.want; h.want = null;
      if (h.v.fastSeek && Math.abs(h.v.currentTime - t) > .5) h.v.fastSeek(t); else h.v.currentTime = t; };
    document.addEventListener('pointermove', e => {
      if (!hv) return; const r = hv.i.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) return off();
      const f = clamp((e.clientX - r.left) / r.width, 0, 1); hv.ln.style.left = (f * 100).toFixed(2) + '%'; hv.i.dataset.scrub = '1';
      hv.want = f * (hv.m.dur || hv.v.duration || 0); if (hv.v.readyState >= 1) go(); else hv.v.addEventListener('loadedmetadata', go, { once: true });
    });
    document.addEventListener('pointerleave', off); window.addEventListener('blur', off);
  }
  const mpMove = (ids, d) => { ids.forEach(id => lset(id, 'dir', d === '~' ? 0 : d)); };
  function mpAdd(ids) { ids = ids.filter(id => media[id]); if (!ids.length) return; mark(); ids.forEach(id => addClip(id, true)); renderAll(); toast(ids.length === 1 ? 'Added to the end of the Video track.' : ids.length + ' added to the end of the Video track, in the order ticked.'); }
  async function mpRemove(ids) {
    ids = ids.filter(id => media[id]); if (!ids.length) return;
    const used = ids.filter(id => libUses('media', id)).length;
    if (!(await ask('Remove ' + (ids.length === 1 ? 'this file' : ids.length + ' files') + '?', (used ? used + ' of them ' + (used === 1 ? 'is' : 'are') + ' in the video and come off the timeline too. ' : '') + 'They move to Removed on this computer; nothing is deleted.', 'Remove'))) return;
    ids.forEach(id => removeMedia(id, true)); MP.tick = MP.tick.filter(id => ids.indexOf(id) < 0);
  }
  // ticked photos, Firefly Generative Expand, two at a time (CAS's helper on 7315, as the PDF batch)
  async function mpExtend() {
    const ph = MP.tick.map(id => media[id]).filter(m => m && m.kind === 'image'), sizes = MP.sizes.slice(); if (!ph.length || !sizes.length || MP.busy) return;
    try { const hh = await ffGet('/health'); if (!hh.claude) throw new Error(FF_NOCC); }
    catch (e) { MP.msg = e.message; mpRender(); return; }
    const jobs = []; ph.forEach(m => sizes.forEach(s => jobs.push({ m, s })));
    MP.busy = true; let q = 0, done = 0, bad = 0, why = ''; const t0 = Date.now(), dir = mpFolder('Extended');
    const tick = () => { MP.msg = 'Firefly · ' + done + ' of ' + jobs.length + ' done · ' + Math.round((Date.now() - t0) / 1000) + ' s'; mpRender(); };
    const clock = setInterval(tick, 1000); tick();
    const one = async ({ m, s }) => {
      const blob0 = await bytesOf(m), sm = await pxSmall(blob0), pad = pxPad(sm.w, sm.h, s);
      if (!pad.left && !pad.right && !pad.top && !pad.bottom) return;            // already that shape
      const j = await ffGet('/expand', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ image: sm.url, expand: pad, w: sm.w, h: sm.h, variations: 1 }) });
      if (!j.job) throw new Error('Firefly’s helper said no.');
      let blob;
      for (;;) { await new Promise(res => setTimeout(res, 2500));
        const st = await ffGet('/job/' + j.job);
        if (st.state === 'failed') throw new Error(st.error || 'Firefly did not return a picture.');
        if (st.state === 'done' && st.results && st.results[0]) { blob = await (await fetch(st.results[0])).blob(); break; } }
      const tag = s === '1:1' ? '1x1' : '9x16';
      const rec = { id: uid(), at: Date.now(), kind: 'image', name: (m.name || 'Photo') + '-' + tag, blob: new File([blob], (m.name || 'photo') + '-' + tag + '.jpg', { type: blob.type || 'image/jpeg' }) };
      await probe(rec); media[rec.id] = rec; DB.put(dbRec(rec));
      if (P.casBg) (P.casBg.media = P.casBg.media || []).push(rec.id);
      lset(rec.id, 'dir', dir); lset(rec.id, 'from', m.id); lset(rec.id, 'size', s);
    };
    const lane = async () => { while (q < jobs.length) { const jb = jobs[q++]; try { await one(jb); } catch (e) { bad++; why = why || (e && e.message) || String(e); } done++; tick(); } };
    await Promise.all([lane(), lane()]);
    clearInterval(clock); MP.busy = false; MP.tick = [];
    MP.msg = (jobs.length - bad) + ' of ' + jobs.length + ' extended in ' + Math.round((Date.now() - t0) / 1000) + ' s, in the Extended folder' + (bad ? ' · ' + bad + ' did not work: ' + why : '');
    renderAll();
  }
  { const G = $('#mpg'), R = $('#insp');
    const pick = id => { MP.sel = id; mpRender(); renderInspector(); };
    G.addEventListener('click', e => {
      if (!mpOn()) return; let el;
      if ((el = e.target.closest('[data-mpt]'))) { e.stopPropagation(); const id = el.dataset.mpt, i = MP.tick.indexOf(id); if (i >= 0) MP.tick.splice(i, 1); else MP.tick.push(id); MP.msg = ''; mpRender(); return; }
      if ((el = e.target.closest('[data-mpf]'))) { LQ.media.f = el.dataset.mpf; LQ.media.dir = el.dataset.mpd || ''; mpRender(); return; }
      if ((el = e.target.closest('[data-mpk]'))) { LQ.media.f = el.dataset.mpk; mpRender(); return; }
      if ((el = e.target.closest('[data-mpz]'))) { const z = el.dataset.mpz, i = MP.sizes.indexOf(z); if (i >= 0) MP.sizes.splice(i, 1); else MP.sizes.push(z); mpRender(); return; }
      if (e.target.closest('[data-mpall]')) { const v = mpPool().map(m => m.id); MP.tick = MP.tick.length >= v.length ? [] : v; mpRender(); return; }
      if (e.target.closest('[data-mpclr]')) { MP.tick = []; mpRender(); return; }
      if (e.target.closest('[data-mpmsg]')) { MP.msg = ''; mpRender(); return; }
      if (e.target.closest('[data-mpadd]')) return mpAdd(MP.tick.slice());
      if (e.target.closest('[data-mprm]')) return mpRemove(MP.tick.slice());
      if (e.target.closest('[data-mpext]')) return mpExtend();
      if (e.target.closest('[data-up]')) return pickFiles('media');
      if (e.target.closest('[data-dsync]')) return dsSync();
      if (e.target.closest('[data-dirnew]')) { (async () => { const v = await ask('New folder', 'A name for the folder.', 'Make it', ''); const n = v && String(v).trim(); if (n) { mpFolder(n); mpRender(); } })(); return; }
      if ((el = e.target.closest('[data-mpc]'))) pick(el.dataset.mpc);
    });
    G.addEventListener('keydown', e => { const el = e.target.closest('[data-mpc]'); if (el && e.target === el && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); pick(el.dataset.mpc); } });
    G.addEventListener('dblclick', e => { const el = e.target.closest('[data-mpc]'); if (el && !e.target.closest('[data-mpt]')) mpAdd([el.dataset.mpc]); });
    G.addEventListener('input', e => {
      if (e.target.id === 'mpQ') { LQ.media.q = e.target.value; mpRender(); }
      else if (e.target.id === 'mpSize') { MPTILE = +e.target.value; G.style.setProperty('--mp-tile', MPTILE + 'px'); try { localStorage.setItem('provident-video-mptile', MPTILE); } catch (x) {} }
    });
    G.addEventListener('change', e => { if (e.target.id === 'mpSize') { G._h = ''; mpRender(); } });   // let go: sharper thumbnails if the tiles grew
    G.addEventListener('change', e => {
      if (e.target.id === 'mpSort') { LIB.sort = e.target.value; libSave(); mpRender(); }
      else if (e.target.dataset.mpmv && e.target.value) { mpMove(MP.tick, e.target.value); MP.tick = []; renderAll(); }
    });
    R.addEventListener('click', e => {
      if (!mpOn()) return; const m = media[MP.sel]; if (!m) return;
      if (e.target.closest('[data-mpone]')) return extendPhoto({ mid: m.id });
      if (e.target.closest('[data-mpadd1]')) return mpAdd([m.id]);
      if (e.target.closest('[data-mpstar]')) { lset(m.id, 'star', lm(m.id).star ? 0 : 1); renderAll(); return; }
      if (e.target.closest('[data-mpren]')) return libRename(m.id);
      if (e.target.closest('[data-mprm1]')) return mpRemove([m.id]);
    });
    R.addEventListener('change', e => { if (mpOn() && e.target.dataset.mpmv1) { mpMove([MP.sel], e.target.value); renderAll(); } });
  }
  // ── THE SCRIPT PAGE (2026-12-07, by request: the workflow's "Script + Text Graphics + Voice over" stage;
  // mock approved: "Yes, build it"). The script stays on screen as scene cards (P.script.list, kept since
  // this change; texts carry `sc` like clips). A card shows the scene's photo, time and pages, its on-screen
  // words (edited in place: they are the scene's text on the video) and its voice line (the voiceover's
  // words), and what is done. The picture, the play controls and a timeline of Text and Sound stay; the
  // right rail is Selected (the text's style), Brand and Voice & music. "Add text" shows the Text library.
  const SP = { tab: 'scenes', at: 0 };
  const spOn = () => document.documentElement.dataset.page === 'script';
  const spList = () => (P.script && P.script.list) || [];
  const spText = s => P.texts.find(t => t.sc === s.n && !t.call) || P.texts.find(t => t.sc === s.n);
  const spWords = t => !t ? '' : t.call ? [t.line, t.head, t.btn].filter(Boolean).join(' / ') : [t.eyebrow, t.text, t.sub].filter(Boolean).join(' / ');
  const spVoiced = s => P.audio.some(a => a.track === 'sfx' && a.at <= s.at + .05 && a.at + a.dur > s.at + .05);
  function spRender() {
    const box = $('#spg'); if (!box || !spOn()) return;
    document.documentElement.dataset.sptab = SP.tab;
    const tabs = '<div class="vs-sp-tabs" role="tablist"><button role="tab" data-spt="scenes" aria-selected="' + (SP.tab === 'scenes') + '">Scenes</button><button role="tab" data-spt="text" aria-selected="' + (SP.tab === 'text') + '">Add text</button></div>';
    let h = tabs;
    if (SP.tab === 'scenes') {
      const s = P.script, L = spList();
      if (!s) h += '<div class="vs-sec"><div class="vs-none"><b>No script yet</b>Bring in the video script (.md) and its brochure: the photos, texts and end card are laid out, and each scene gets a card here.<div class="vs-acts" style="margin-top:10px"><button class="p-btn p-sm" data-spimp="1">' + ico('upload') + 'Import a script</button></div></div></div>';
      else if (!L.length) h += '<div class="vs-sec"><div class="vs-none"><b>' + esc(s.file) + '</b>This video was made from a script before scenes were kept. Choose the same .md to see its scenes here; nothing on the timeline changes.<div class="vs-acts" style="margin-top:10px"><button class="p-ghost p-sm" data-spre="1">Re-read the script</button></div></div></div>';
      else {
        const voiced = L.filter(spVoiced).length, need = L.filter(x => hasNeed(spText(x) || {})).length;
        h += '<div class="vs-sp-hd"><div class="vs-sp-r"><b title="' + esc(s.file) + '">' + esc(s.file) + '</b><button class="p-ghost p-sm" data-spimp="1" title="Replace: bring in another script; the timeline is rebuilt from it">' + ico('upload') + 'Replace</button></div>' +
          '<div class="vs-sp-tags"><span class="vs-gp-tag">' + L.length + ' scenes · ' + fmt(s.len || 0).slice(0, -3) + '</span><span class="vs-gp-tag" data-k="' + (voiced === L.length ? 'ok' : 'set') + '">' + voiced + ' voiced</span>' +
          (need ? '<span class="vs-gp-tag" data-k="bad">' + need + ' [NEED]</span>' : '') + (s.pdf ? '<span class="vs-gp-tag" title="' + esc(s.pdf) + '">' + esc(s.pdf.replace(/\.pdf$/i, '')) + '</span>' : '') + '</div></div>';
        const nd = (s.needs || []).filter(n => !/^On screen:/.test(n.t) || L.some(x => x.n === n.s && hasNeed(spText(x) || {})));
        if (nd.length) h += '<div class="vs-sp-need"><b>Still needed</b>' + nd.map(n => '<span>' + (n.s ? '<button class="vs-link" data-spgo="' + n.s + '">Scene ' + n.s + '</button> · ' : '') + esc(n.t) + '</span>').join('') + '</div>';
        const cur = L.find(x => T >= x.at - .01 && T < x.end - .01);
        const sts = clipStarts();     // a clip put in by hand carries no scene: the picture playing as the scene starts is its picture
        h += '<div class="vs-sp-list" id="spList">' + L.map(x => {
          const t = spText(x), c = P.clips.find(k => k.sc === x.n) || P.clips.find((k, i) => sts[i] <= x.at + .05 && sts[i] + clipLen(k) > x.at + .05), m = c && media[c.mid], pic = m ? (m.poster || (m.kind === 'image' ? m.url : '')) : '';
          const noPic = x.pages.length && !P.clips.some(k => k.sc === x.n), nd2 = hasNeed(t || {}), v = spVoiced(x), end = t && t.call;
          return '<div class="vs-spc" role="button" tabindex="0" data-spc="' + x.n + '"' + (cur === x ? ' aria-current="true"' : '') + '>' +
            '<i class="vs-gpth"' + (pic ? ' style="background-image:url(\'' + esc(pic) + '\')"' : '') + '></i>' +
            '<span class="vs-spk"><b>Scene ' + x.n + '</b>' + fmt(x.at).slice(0, -3) + ' – ' + fmt(x.end).slice(0, -3) + (x.pages.length ? ' · p.' + x.pages.join(', ') : '') + (end ? ' · end card' : '') + '</span>' +
            '<label class="vs-spf"><s>On screen</s>' + (end ? '<span class="vs-spro" title="The end card: edit it in Selected">' + esc(spWords(t)) + '</span>'
              : '<input class="p-in" data-spw="' + x.n + '" value="' + esc(t ? spWords(t) : '') + '" placeholder="No text for this scene" aria-label="Scene ' + x.n + ', on-screen words"' + (nd2 ? ' data-need="1"' : '') + ' title="Parts split by / : headline / line under, or eyebrow / headline / line under">') + '</label>' +
            '<label class="vs-spf"><s>Voice</s><textarea class="p-in" rows="2" data-spv="' + x.n + '" placeholder="No voice line" aria-label="Scene ' + x.n + ', voice line">' + esc(x.vo || '') + '</textarea></label>' +
            '<span class="vs-sp-st"><span class="vs-gp-tag" data-k="' + (!t ? 'set' : nd2 ? 'bad' : 'ok') + '">' + (!t ? 'No text' : nd2 ? 'Needs words' : 'Text') + '</span>' +
              '<span class="vs-gp-tag" data-k="' + (noPic ? 'run' : 'ok') + '">' + (noPic ? 'No photo' : 'Photo') + '</span>' +
              (v ? '<span class="vs-gp-tag" data-k="ok">Voiced</span>' : '<button class="vs-gp-tag" data-k="set" data-spvo="' + x.n + '" title="Make this scene\'s voiceover in Voice & music">Not voiced</button>') + '</span></div>';
        }).join('') + '</div>';
      }
      h += pgNextBar('script');
    }
    if (box._h !== h) {
      const a = document.activeElement; if (a && box.contains(a) && a.matches('input,textarea')) return;   // not while a card is being typed in
      const l = $('#spList'), sc = l ? l.scrollTop : 0; box._h = h; box.innerHTML = h; const nl = $('#spList'); if (nl) nl.scrollTop = sc;
    }
  }
  function spSetWords(n, v) {
    const x = spList().find(s => s.n === n); if (!x) return;
    let t = spText(x); const parts = String(v).split(/\s+\/\s+/).map(p => p.trim()).filter(Boolean);
    if (!t) { if (!parts.length) return; t = { id: uid(), at: x.at, dur: x.end - x.at, size: 'Medium', pos: 'bottom', align: 'left', anim: 'rise', scrim: 55, sc: n }; alJoin(t); P.texts.push(t); }
    Object.assign(t, parts.length >= 3 ? { eyebrow: parts[0], text: parts[1], sub: parts.slice(2).join(' · ') } : { eyebrow: '', text: parts[0] || '', sub: parts[1] || '' });
    dirty = true; save(); renderTimeline();
  }
  function spSetVoice(n, v) {
    const x = spList().find(s => s.n === n); if (!x) return;
    const old = P.script.vo; x.vo = v; P.script.vo = spList().map(s => s.vo).filter(Boolean).join(' ');
    if (!VO.text || VO.text === old) VO.text = P.script.vo;       // the voiceover form follows until it is typed in
    save();
  }
  function spGo(n) {
    const x = spList().find(s => s.n === n); if (!x) return;
    if (playing) pause(); seek(x.at + .05);
    const t = spText(x); sel = t ? { kind: 'text', id: t.id } : null;    // a scene with no text: the panel shows its voiceover
    rtab = t ? 'sel' : 'gen'; renderAll();
  }
  async function spReread() {                    // a video made before scenes were kept: read the same .md again
    const f = await pickOne('.md,.markdown,text/markdown'); if (!f) return;
    let S; try { S = parseScript(await f.text()); } catch (e) { S = null; }
    if (!S || !S.scenes.length) { toast('No scene table was found in ' + f.name + '.'); return; }
    mark(); P.script.list = S.scenes.map(s => ({ n: s.n, at: s.at, end: s.end, pages: s.pages, screen: s.screen, vo: s.vo }));
    P.texts.forEach(t => { if (t.sc == null) { const x = P.script.list.find(s => Math.abs(s.at - t.at) < .05); if (x) t.sc = x.n; } });
    save(); renderAll(); toast(S.scenes.length + ' scenes read from ' + f.name + '. Nothing on the timeline changed.');
  }
  { const B = $('#spg');
    B.addEventListener('click', e => {
      if (!spOn()) return; let el;
      if ((el = e.target.closest('[data-spt]'))) { SP.tab = el.dataset.spt; if (SP.tab === 'text') { tab = 'text'; renderLib(); } spRender(); return; }
      if (e.target.closest('[data-spimp]')) { (async () => { if (P.script && P.clips.length && !(await ask('Replace the script?', 'The timeline is rebuilt from the new script; this video is kept as the last video, so you can reopen it.', 'Choose a script'))) return; pickFiles('script'); })(); return; }
      if (e.target.closest('[data-spre]')) return spReread();
      if ((el = e.target.closest('[data-spgo]'))) return spGo(+el.dataset.spgo);
      if ((el = e.target.closest('[data-spvo]'))) { const x = spList().find(s => s.n === +el.dataset.spvo); if (x) { if (playing) pause(); seek(x.at + .05); } sel = null; rtab = 'gen'; gtab = 'vo'; renderAll(); return; }
      if (e.target.closest('input,textarea,label')) return;
      if ((el = e.target.closest('[data-spc]'))) spGo(+el.dataset.spc);
    });
    B.addEventListener('keydown', e => { const el = e.target.closest('[data-spc]'); if (el && e.target === el && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); spGo(+el.dataset.spc); } });
    B.addEventListener('focusin', e => { if (e.target.matches('[data-spw],[data-spv]')) mark(); });
    B.addEventListener('input', e => { if (e.target.dataset.spw) spSetWords(+e.target.dataset.spw, e.target.value); else if (e.target.dataset.spv) spSetVoice(+e.target.dataset.spv, e.target.value); });
    B.addEventListener('focusout', e => { if (e.target.matches('[data-spw],[data-spv]')) setTimeout(() => { B._h = ''; renderAll(); }); });
  }
  // a finished clip nobody on this timeline is waiting for (the photo was deleted, another video
  // asked for it, the page was closed) still comes home: into Your media, once per browser
  const GOTKEY = 'provident-video-anim-got';
  let GOT = {}; try { GOT = JSON.parse(localStorage.getItem(GOTKEY)) || {}; } catch (e) {}
  // ── THE HIGGSFIELD LIBRARY (2026-11-19): a pop-up of the account's finished videos, to play and
  // import. The local server lists them with Higgsfield's own tool (free, read-only) and fetches a
  // chosen file; the page never talks to Higgsfield except to show a thumbnail and play a preview.
  const HFL = { open: false, items: null, err: '', busy: false, more: false, size: 24, f: 'all', pick: new Set(), cur: null, imp: '' }, HFKEY = 'provident-video-hf';
  let HFGOT = {}; try { HFGOT = JSON.parse(localStorage.getItem(HFKEY) || '{}'); } catch (e) {}
  const hfAsp = x => x.aspect || (x.w && x.h ? (x.w === x.h ? '1:1' : x.w < x.h ? '9:16' : '16:9') : '');
  const hfWhen = x => { const d = new Date(x.at); return isNaN(d) ? '' : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) + ', ' + d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }); };
  const hfHas = x => ownV(media[HFGOT[x.id]]);
  const hfShown = () => (HFL.items || []).filter(x => HFL.f === 'all' || hfAsp(x) === HFL.f);
  // CLAUDE MOTION (2026-11-26, by request): a CM film's link has no video in it; the file comes from
  // the film's own Export. "Or bring one from Claude Motion" takes the link, opens the film in a new
  // tab and waits: the helper reports video files landing in ~/Downloads (/api/cm/wait), and the
  // first one there after the film opened, its size steady, comes in as a motion graphic carrying
  // its link (`cm`). Its inspector then has Open in Claude Motion and Update from Claude Motion (the
  // new export replaces it wherever it sits). A file dropped on the tab while waiting counts too.
  let CMW = null;                              // { url, rep, since (s), t0, last: {name: size} }
  const CM_RE = /^https:\/\/claude\.ai\/(code\/)?artifact\/[A-Za-z0-9_-]{8,}/;
  function cmWaitHtml() {
    const s = Math.round((Date.now() - CMW.t0) / 1000);
    return '<div class="vs-cmw" role="status"><b>' + (CMW.rep ? 'Waiting for the new export' : 'Waiting for Claude Motion') + ' <s>' + Math.floor(s / 60) + ':' + ('0' + s % 60).slice(-2) + '</s></b>' +
      (CMW.msg ? '<span data-bad="1">' + esc(CMW.msg) + '</span>' : '<span>In the film’s tab press the download arrow (Export) and choose <b>MOV (overlay)</b> for a transparent background, or MP4. CASV adds the file when it lands in Downloads.</span>') +
      '<span class="vs-cmw-a">' + (CMW.url ? '<a class="vs-link" href="' + esc(CMW.url) + '" target="_blank" rel="noopener">Open the film again</a>' : '') + '<button class="vs-link" data-cmx="1">Stop waiting</button></span></div>';
  }
  async function cmStart(url, rep) {
    if (!url) {
      const v = await ask('From Claude Motion', 'Paste the film’s link (claude.ai/artifact/…). It opens in a new tab; Export it there and CASV brings the file in by itself.', 'Open the film', '');
      url = v && String(v).trim(); if (!url) return;
      if (!CM_RE.test(url)) { toast('That is not a Claude Motion link. It starts with https://claude.ai/artifact/'); return; }
    }
    window.open(url, '_blank', 'noopener');
    CMW = { url, rep: rep || '', since: Date.now() / 1000, t0: Date.now(), last: {}, msg: '' };
    tab = 'logos'; renderAll(); cmTick();
  }
  function cmStop() { if (CMW) clearTimeout(CMW.tm); CMW = null; }
  // THE PDS EXTENSION HANDS THE EXPORT OVER AS IT DOWNLOADS (2026-11-27): Chrome's downloads API
  // sees it finish on claude.ai, so CASV gets the file at once, with the film's link (the
  // download's page), with no Downloads polling. While CASV is waiting it counts as that export
  // (an Update replaces the old one); otherwise it comes in as a new mograph with its link.
  async function cmDeliver(file, link) {
    const w = CMW || { url: CM_RE.test(link || '') ? link : '', rep: '' };
    if (!CMW) { CMW = Object.assign({ since: Date.now() / 1000, t0: Date.now(), last: {}, msg: '' }, w); if (!CMW.url) CMW = null; }
    else if (!CMW.url && CM_RE.test(link || '')) CMW.url = link;
    await addFiles([file], w.rep ? 'cmrep' : 'logo');
    if (CMW && !CMW.tm) cmStop();          // set only for this file: addFiles has taken the link
    tab = 'logos'; renderAll();
    return { ok: true, said: (w.rep ? 'Replaced the mograph with the new export: ' : 'Added as a mograph: ') + file.name };
  }
  async function cmTick() {
    const w = CMW; if (!w) return;
    if (Date.now() - w.t0 > (w.long ? 60 : 20) * 60e3) { cmStop(); toast('Stopped waiting for Claude Motion after 20 minutes. Drop the exported file here instead.'); renderLib(); return; }
    try {
      const r = await fetch('/api/cm/wait?since=' + w.since, { cache: 'no-store' }), j = await r.json();
      w.msg = r.ok ? '' : (j.error || 'CASV could not look in Downloads.');
      const f = r.ok && !j.busy && (j.files || [])[0];
      if (f && w.last[f.name] === f.size && f.size > 0) {          // the same size twice: the download is done
        const b = await (await fetch('/api/cm/file?name=' + encodeURIComponent(f.name), { cache: 'no-store' })).blob();
        if (CMW !== w) return;
        await addFiles([new File([b], f.name, { type: b.type })], w.rep ? 'cmrep' : 'logo');
        return;
      }
      if (f) w.last[f.name] = f.size;
    } catch (e) { w.msg = 'CASV’s helper did not answer. Is it still running?'; }
    if (CMW !== w) return;
    const box = document.querySelector('.vs-cmw'); if (box && tab === 'logos') box.outerHTML = cmWaitHtml();
    w.tm = setTimeout(cmTick, 2000);
  }
  function hfOpen() { HFL.open = true; HFL.pick.clear(); HFL.imp = ''; $('#hfOv').dataset.on = '1'; if (playing) pause(); hfRender(); hfLoad(); $('#hfX').focus(); }
  function hfClose() { if (HFL.imp) return; HFL.open = false; delete $('#hfOv').dataset.on; $('#hfP').innerHTML = ''; }
  async function hfLoad() {
    HFL.busy = true; hfRender();
    try { const r = await api('/api/hf/list?size=' + HFL.size); if (r.error) HFL.err = r.error; else { HFL.items = r.items || []; HFL.more = !!r.more; HFL.err = ''; } }
    catch (e) { HFL.err = 'off'; }
    HFL.busy = false; if (HFL.open) hfRender();
  }
  function hfRender() {
    const none = (t, b) => '<div class="vs-none"><b>' + t + '</b>' + b + '</div>', v = hfShown();
    $('#hfF').innerHTML = [['all', 'All'], ['9:16', '9:16'], ['1:1', '1:1']].map(o => '<button data-hff="' + o[0] + '"' + (HFL.f === o[0] ? ' data-on="1"' : '') + ' aria-pressed="' + (HFL.f === o[0]) + '">' + o[1] + '</button>').join('');
    let g;
    if (HFL.err === 'off') g = none('The local server is not running', 'The library is read through the Video Studio server on this computer. Start it, then open this again.');
    else if (HFL.err === 'signin') g = none('Higgsfield is not signed in on this computer', 'Run <b>higgsfield auth login</b> in Terminal once, then open this again.');
    else if (HFL.err) g = none('Higgsfield did not answer', esc(HFL.err));
    else if (!HFL.items) g = none('Asking Higgsfield for your videos…', 'This takes a few seconds.');
    else if (!v.length) g = none(HFL.items.length ? 'No ' + HFL.f + ' videos here' : 'No finished videos yet', HFL.items.length ? 'Choose All to see the other sizes.' : 'Videos you generate on Higgsfield appear here.');
    else g = v.map(x => '<div class="vs-hft"' + (HFL.cur === x.id ? ' data-on="1"' : '') + '><button class="pv" data-hfpv="' + x.id + '" aria-label="Play ' + esc(x.model) + ', ' + esc(hfWhen(x)) + '"><img loading="lazy" alt="" data-src="' + esc(x.thumb) + '"></button>' +
        '<button class="ck" data-hfck="' + x.id + '" aria-pressed="' + HFL.pick.has(x.id) + '" aria-label="Select to import" title="Select to import"></button>' +
        '<s>' + [x.seconds ? x.seconds + ' s' : '', hfAsp(x)].filter(Boolean).join(' · ') + '<em>' + (hfHas(x) ? 'Imported' : esc(hfWhen(x))) + '</em></s></div>').join('') +
      (HFL.more ? '<div class="vs-hf-more"><button class="p-ghost p-sm" id="hfMore"' + (HFL.busy ? ' disabled' : '') + '>' + (HFL.busy ? 'Loading…' : 'Load more') + '</button></div>' : '');
    $('#hfG').innerHTML = g;
    $('#hfG').querySelectorAll('img[data-src]').forEach(i => { if (i.dataset.src) i.src = i.dataset.src; });
    hfFoot();
  }
  function hfIds() { return HFL.pick.size ? [...HFL.pick] : HFL.cur ? [HFL.cur] : []; }
  function hfFoot() {
    const n = hfIds().length;
    $('#hfN').textContent = HFL.imp || (n ? n + (n === 1 ? ' video chosen' : ' videos chosen') : HFL.items && HFL.items.length ? 'Click a video to play it. Tick several to import them together.' : '');
    $('#hfAdd').disabled = $('#hfAddT').disabled = !n || !!HFL.imp;
    $('#hfAdd').textContent = n > 1 ? 'Import ' + n : 'Import';
  }
  function hfShow(id) {
    const x = (HFL.items || []).find(q => q.id === id); HFL.cur = x ? id : null;
    $('#hfG').querySelectorAll('.vs-hft').forEach(t => { if (t.querySelector('.pv').dataset.hfpv === HFL.cur) t.dataset.on = '1'; else delete t.dataset.on; });
    const p = $('#hfP'); p.innerHTML = '';
    if (x) {
      const vd = document.createElement('video'); vd.controls = true; vd.loop = true; vd.playsInline = true; vd.autoplay = true; vd.src = x.url; p.appendChild(vd);
      const d = document.createElement('div');
      d.innerHTML = '<b>' + esc(x.model) + '</b><p>' + [hfWhen(x), x.seconds ? x.seconds + ' s' : '', hfAsp(x), x.w && x.h ? x.w + ' × ' + x.h : ''].filter(Boolean).map(esc).join(' · ') + (hfHas(x) ? ' · already in Media' : '') + '</p>' +
        (x.prompt ? '<p class="q">' + esc(x.prompt.replace(/\s+/g, ' ').slice(0, 220)) + (x.prompt.length > 220 ? '…' : '') + '</p>' : '');
      p.appendChild(d);
    }
    hfFoot();
  }
  async function hfImport(toTimeline) {
    const ids = hfIds(); if (!ids.length || HFL.imp) return;
    const pv = $('#hfP video'); if (pv) pv.pause();
    let ok = 0, marked = false; const bad = [];
    for (let i = 0; i < ids.length; i++) {
      const x = HFL.items.find(q => q.id === ids[i]); if (!x) continue;
      HFL.imp = 'Importing ' + (i + 1) + ' of ' + ids.length + '…'; hfFoot();
      try {
        let rec = media[HFGOT[x.id]];          // already in this video: use it again, never a second copy
        if (rec && !ownV(rec)) { const o = rec; rec = { id: uid(), kind: o.kind, name: o.name, blob: await bytesOf(o) }; await probe(rec); media[rec.id] = rec; DB.put(dbRec(rec)); HFGOT[x.id] = rec.id; try { localStorage.setItem(HFKEY, JSON.stringify(HFGOT)); } catch (e) {} }
        if (!rec) {
          const r = await fetch('/api/hf/file?id=' + x.id); if (!r.ok) throw new Error('download');
          const blob = await r.blob(), ext = (blob.type.split('/')[1] || 'mp4').replace('quicktime', 'mov');
          rec = { id: uid(), kind: 'video', name: x.model + ' · ' + hfWhen(x), blob: new File([blob], 'higgsfield-' + x.id.slice(0, 8) + '.' + ext, { type: blob.type || 'video/mp4' }) };
          await probe(rec); media[rec.id] = rec; DB.put(dbRec(rec));
          if (P.casBg) (P.casBg.media = P.casBg.media || []).push(rec.id);
          HFGOT[x.id] = rec.id; try { localStorage.setItem(HFKEY, JSON.stringify(HFGOT)); } catch (e) {}
        }
        if (toTimeline) { if (!marked) { mark(); marked = true; } addClip(rec.id, true); }
        ok++;
      } catch (e) { bad.push(x.model); }
    }
    HFL.imp = ''; HFL.pick.clear();
    if (ok) { tab = 'media'; hfClose(); renderAll(); toast(ok + (ok === 1 ? ' video' : ' videos') + (toTimeline ? ' added to the timeline.' : ' imported into Media.') + (bad.length ? ' ' + bad.length + ' could not be downloaded.' : '')); }
    else { hfRender(); toast('The video could not be downloaded. Check the local server and try again.'); }
  }
  $('#hfX').innerHTML = ico('close');
  $('#hfX').addEventListener('click', hfClose);
  $('#hfOv').addEventListener('pointerdown', e => { if (e.target === e.currentTarget) hfClose(); });
  $('#hfOv').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.hff) { HFL.f = b.dataset.hff; hfRender(); }
    else if (b.dataset.hfck) { const id = b.dataset.hfck; if (HFL.pick.has(id)) HFL.pick.delete(id); else HFL.pick.add(id); b.setAttribute('aria-pressed', HFL.pick.has(id)); hfFoot(); }
    else if (b.dataset.hfpv) hfShow(b.dataset.hfpv);
    else if (b.id === 'hfMore') { HFL.size = Math.min(120, HFL.size + 24); hfLoad(); }
    else if (b.id === 'hfAdd') hfImport(false);
    else if (b.id === 'hfAddT') hfImport(true);
  });
  // FROM A PDF (2026-12-01, by request: "upload a PDF, it scans all the image assets, lets me select
  // which one i want … holds those images in the same google drive folder of the CASV project …
  // firefly will batch process them in 1 click … auto downloads them in the same drive folder, then
  // removes the rest that was not processed by firefly"). The pictures come out of the PDF at their
  // own pixels (pdf.js, no service). Kept ones go to the library and straight into Video › Assets.
  // Firefly's Generative Expand (CAS's helper on 7315, headless Claude + the Adobe connector) fills
  // each one out to 9:16 and/or 1:1; the results go to Assets and the library. Kept extracts the run
  // left out move to Assets › Removed on Drive and to _work/<port>-removed here: never deleted.
  const FF = (() => { try { return localStorage.getItem('provident-casv-ff') || 'http://127.0.0.1:7315'; } catch (e) { return 'http://127.0.0.1:7315'; } })();   // a test copy points this at a stand-in
  // The helper's answer, or a sentence that says what is wrong: the browser's own "Failed to fetch" names
  // neither the helper nor the fix (2026-12-17, reported). A full disk and a missing sign-in come back as
  // the helper's own words.
  const FF_OFF = 'Firefly’s helper is not running on this Mac. Start it from the PDS folder, then try again. In Terminal run: sh tools/genfill/install.sh';
  const FF_NOCC = 'Firefly runs through Claude Code on this Mac, and it was not found.';
  async function ffGet(path, opt) {
    let r; try { r = await fetch(FF + path, Object.assign({ cache: 'no-store' }, opt || {})); } catch (e) { throw new Error(FF_OFF); }
    const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || 'Firefly’s helper said no.'); return j;
  }
  const PX = { open: false, step: 'pick', name: '', items: [], msg: '', busy: false, sizes: { '9:16': true, '1:1': false }, ff: null };
  const pxBase = () => String(PX.name || 'brochure').replace(/\.pdf$/i, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'brochure';
  function pxOpen() { PX.open = true; $('#pxOv').dataset.on = '1'; if (playing) pause(); pxRender(); $('#pxX').focus(); }
  function pxClose() { if (PX.busy) return; PX.open = false; delete $('#pxOv').dataset.on; }
  function pxReset() { PX.items.forEach(x => { if (x.url) URL.revokeObjectURL(x.url); }); PX.items = []; PX.step = 'pick'; PX.name = ''; PX.msg = ''; }
  async function pxImage(page, name) {            // one image object at its own pixels, as a JPEG
    const im = await new Promise(res => { try { page.objs.get(name, res); } catch (e) { try { page.commonObjs.get(name, res); } catch (e2) { res(null); } } });
    if (!im || !im.width || !im.height) return null;
    const k = document.createElement('canvas'); k.width = im.width; k.height = im.height; const x = k.getContext('2d');
    x.fillStyle = '#fff'; x.fillRect(0, 0, k.width, k.height);
    if (im.bitmap) x.drawImage(im.bitmap, 0, 0);
    else if (im.data) {
      const n = im.width * im.height, d = new ImageData(im.width, im.height), s = im.data;
      if (im.kind === 3) d.data.set(s.subarray(0, n * 4));                                 // RGBA
      else if (im.kind === 2) for (let i = 0, j = 0; i < n; i++, j += 3) { d.data[i * 4] = s[j]; d.data[i * 4 + 1] = s[j + 1]; d.data[i * 4 + 2] = s[j + 2]; d.data[i * 4 + 3] = 255; }
      else return null;                                                                      // 1-bit masks are not photos
      const t = document.createElement('canvas'); t.width = im.width; t.height = im.height; t.getContext('2d').putImageData(d, 0, 0); x.drawImage(t, 0, 0);
    } else return null;
    return { w: im.width, h: im.height, blob: await new Promise(r => k.toBlob(r, 'image/jpeg', .92)) };
  }
  async function pxScan(f) {
    pxReset(); PX.name = f.name; PX.step = 'scan'; PX.msg = 'Opening ' + f.name + '…'; pxRender();
    try {
      const lib = await pdfjs(), doc = await lib.getDocument({ data: new Uint8Array(await f.arrayBuffer()) }).promise, OPS = lib.OPS, seen = {};
      let small = 0;
      for (let n = 1; n <= doc.numPages; n++) {
        if (!PX.open) return;
        PX.msg = 'Looking for pictures · page ' + n + ' of ' + doc.numPages + ' · ' + PX.items.length + ' found'; pxFoot();
        const page = await doc.getPage(n), ops = await page.getOperatorList();
        for (let i = 0; i < ops.fnArray.length; i++) {
          if (ops.fnArray[i] !== OPS.paintImageXObject) continue;
          const a = ops.argsArray[i], nm = a[0], w = +a[1] || 0, h = +a[2] || 0, key = nm + ':' + w + 'x' + h;
          if (seen[key] || (n > 1 && Object.keys(seen).some(k => k.split(':').pop() === w + 'x' + h && seen[k].page !== n && seen[k].w === w))) continue;
          if (Math.min(w, h) < 300) { small++; seen[key] = { page: n, w }; continue; }        // icons, logos, rules
          const got = await pxImage(page, nm); seen[key] = { page: n, w };
          if (!got || !got.blob) continue;
          const k = PX.items.filter(x => x.page === n).length + 1;
          PX.items.push({ id: uid(), page: n, w: got.w, h: got.h, blob: got.blob, url: URL.createObjectURL(got.blob), pick: false, file: pxBase() + '-p' + String(n).padStart(2, '0') + '-' + k + '.jpg', st: '' });
          pxGrid();
        }
        page.cleanup();
      }
      PX.step = 'pick'; PX.msg = PX.items.length ? '' : 'No photos in this PDF' + (small ? ' (only ' + small + (small === 1 ? ' small graphic' : ' small graphics') + ', under 300 px)' : '') + '.';
      if (small && PX.items.length) PX.msg = small + (small === 1 ? ' small graphic' : ' small graphics') + ' under 300 px ' + (small === 1 ? 'was' : 'were') + ' left out.';
    } catch (e) { PX.step = 'pick'; PX.msg = 'This PDF could not be read: ' + ((e && e.message) || e); }
    pxRender();
  }
  const pxKept = () => PX.items.filter(x => x.mid);
  const pxRun = () => pxKept().filter(x => x.run);
  const pxSizes = () => Object.keys(PX.sizes).filter(k => PX.sizes[k]);
  function pxRender() {
    const H = { pick: 'Pick the pictures to keep', scan: 'Reading the PDF', keep: 'Saving to Google Drive', fire: 'Firefly batch', run: 'Firefly batch', done: 'Done' }[PX.step];
    $('#pxT').textContent = PX.items.length || PX.step !== 'pick' ? H : 'Photos from a PDF';
    $('#pxS').textContent = PX.name ? PX.name + (PX.items.length ? ' · ' + PX.items.length + (PX.items.length === 1 ? ' picture' : ' pictures') : '') : '';
    const linked = !!(P.drive && P.drive.set); $('#pxNew').style.display = PX.items.length && !PX.busy ? '' : 'none';
    $('#pxP').innerHTML = PX.step === 'pick' || PX.step === 'scan' || PX.step === 'keep'
      ? '<b>1 · Keep</b><p>Tick the pictures you want. They go into the library and into ' + (linked ? esc(P.drive.set.name) + ' › ' : '') + 'Video › Assets on Google Drive.</p>' +
        (linked ? '' : '<p class="q">This video is not linked to an ad set yet. Keep asks you to link it first.</p>') +
        '<b>2 · Firefly</b><p>One click fills each kept picture out to the video’s frame with Generative Expand. The pictures you leave out of the run move to Video › Assets › Removed.</p>'
      : '<b>Generative Expand</b><p>Firefly fills each picture out to the frame. The photo itself is kept pixel for pixel; only the new edges are generated.</p>' +
        '<div class="vs-px-sz" role="group" aria-label="Expand to">' + ['9:16', '1:1'].map(s => '<button data-pxsz="' + s + '" aria-pressed="' + !!PX.sizes[s] + '"' + (PX.step !== 'fire' ? ' disabled' : '') + '>' + (s === '9:16' ? 'Reel 9:16' : 'Square 1:1') + '</button>').join('') + '</div>' +
        '<p class="q">Each picture and size is one Firefly generation, billed to the Adobe account connected to Claude on this Mac (about 1 generative credit each; Adobe’s own counter is final).</p>' +
        '<p class="q">Untick a picture to leave it out. It moves to Video › Assets › Removed when the run ends.</p>';
    pxGrid();
  }
  function pxGrid() {
    const g = $('#pxG'); if (!g) return;
    const none = (t, b) => '<div class="vs-none"><b>' + t + '</b>' + b + '</div>';
    const list = PX.step === 'pick' || PX.step === 'scan' || PX.step === 'keep' ? PX.items : pxKept();
    if (!list.length) g.innerHTML = PX.step === 'scan' ? none('Reading the PDF…', 'Pictures appear here as they are found.')
      : '<button class="vs-drop vs-px-in" data-pxin="1">' + ico('upload') + '<span>Choose a PDF</span><s>A brochure or fact sheet · its photos come out at full size</s></button>' + (PX.msg ? '<p class="vs-px-m">' + esc(PX.msg) + '</p>' : '');
    else {
      const fire = PX.step === 'fire' || PX.step === 'run' || PX.step === 'done';
      g.innerHTML = list.map(x => { const on = fire ? !!x.run : !!x.pick, lock = PX.busy || x.mid && !fire || PX.step === 'done';
        const st = { wait: 'Waiting', up: 'Saving…', kept: 'On Drive', go: 'Firefly…', ok: 'Expanded', fail: 'Did not work', aside: 'Moved to Removed' }[x.st] || '';
        return '<div class="vs-pxt"' + (x.st ? ' data-st="' + x.st + '"' : '') + '><img alt="" src="' + x.url + '">' +
          '<button class="ck" data-pxck="' + x.id + '" aria-pressed="' + on + '"' + (lock ? ' disabled' : '') + ' aria-label="' + (fire ? 'Include in the Firefly run' : 'Keep this picture') + '"></button>' +
          '<s>p' + x.page + ' · ' + x.w + ' × ' + x.h + '<em' + (x.why && x.st === 'fail' ? ' title="' + esc(x.why) + '"' : '') + '>' + esc(x.why && x.st === 'fail' ? x.why : st) + '</em></s></div>'; }).join('');
    }
    pxFoot();
  }
  function pxFoot() {
    const n = PX.items.filter(x => x.pick && !x.mid).length, r = pxRun().length, sz = pxSizes().length, a = $('#pxGo'), b = $('#pxAll');
    b.style.display = PX.step === 'pick' && PX.items.length ? '' : 'none'; b.textContent = PX.items.length && PX.items.every(x => x.pick) ? 'Clear' : 'Select all';
    if (PX.step === 'pick' || PX.step === 'scan') { a.textContent = n ? 'Keep ' + n + ' on Drive' : 'Keep on Drive'; a.disabled = !n || PX.step === 'scan'; }
    else if (PX.step === 'keep') { a.textContent = 'Saving…'; a.disabled = true; }
    else if (PX.step === 'fire') { a.textContent = r && sz ? 'Run Firefly on ' + r + ' · about ' + r * sz + (r * sz === 1 ? ' Adobe credit' : ' Adobe credits') : 'Run Firefly'; a.disabled = !r || !sz || PX.ff === false; }
    else if (PX.step === 'run') { a.textContent = 'Firefly is working…'; a.disabled = true; }
    else { a.textContent = 'Close'; a.disabled = false; }
    $('#pxN').textContent = PX.msg || (PX.step === 'pick' && PX.items.length ? (n ? n + ' chosen' : 'Tick the pictures to keep.') : '');
  }
  function pxMeta(rec) { const m = {}; Object.keys(rec).forEach(k => { if (k !== 'blob' && k !== 'url' && typeof rec[k] !== 'function') m[k] = rec[k]; }); m.type = rec.blob.type || ''; return m; }
  async function pxAdd(blob, name, file) {        // into the library, then into Video › Assets under its own name
    const rec = { id: uid(), at: Date.now(), kind: 'image', name, blob: new File([blob], file, { type: blob.type || 'image/jpeg' }) };
    await probe(rec); media[rec.id] = rec; await DB.putStrict(rec);
    lset(rec.id, 'dir', mpFolder(pxBase()));      // the PDF's photos stay together under its name (2026-12-07)
    if (P.casBg) (P.casBg.media = P.casBg.media || []).push(rec.id);
    if (DL.assetsOf !== P.drive.set.folder) { DL.assets = await gfolder(await gfolder(P.drive.set.folder, 'Video'), 'Assets'); DL.assetsOf = P.drive.set.folder; }
    const gid = await gput(DL.assets, file, rec.blob, () => {});
    await dMeta(pxMeta(rec), { gid, gname: file });
    return rec.id;
  }
  async function pxKeep() {
    if (!(P.drive && P.drive.set) || !dlOk()) { toast('Link this video to its ad set and sign in to Google first; then press Keep again.'); dsSync(); return; }
    const go = PX.items.filter(x => x.pick && !x.mid); if (!go.length) return;
    PX.busy = true; PX.step = 'keep'; go.forEach(x => { x.st = 'wait'; }); pxRender();
    let i = 0;
    for (const x of go) {
      i++; x.st = 'up'; PX.msg = 'Saving ' + i + ' of ' + go.length + ' to Video › Assets…'; pxGrid();
      try { x.mid = await pxAdd(x.blob, pxBase() + ' · p' + x.page, x.file); x.st = 'kept'; x.run = true; }
      catch (e) { if (e.message === 'signin') { DL.phase = 'signin'; PX.msg = 'The Google sign-in ran out. Sign in again, then press Keep.'; break; } x.st = 'fail'; x.why = (e && e.message) || String(e); }
    }
    PX.busy = false; renderLib();
    if (pxKept().length && !PX.msg.startsWith('The Google')) { PX.step = 'fire'; PX.msg = ''; pxFf(); }
    else PX.step = 'pick';
    pxRender();
  }
  async function pxFf() {                         // is CAS's Firefly helper on this Mac?
    try { const h = await ffGet('/health'); PX.ff = !!(h.ok && h.claude); if (!h.claude) PX.msg = FF_NOCC; }
    catch (e) { PX.ff = false; PX.msg = e.message; }
    pxFoot();
  }
  function pxPad(w, h, size) {                    // how far Generative Expand reaches on each side
    if (size === '1:1') { const s = Math.max(w, h); return { left: Math.floor((s - w) / 2), right: Math.ceil((s - w) / 2), top: Math.floor((s - h) / 2), bottom: Math.ceil((s - h) / 2) }; }
    if (w / h > 9 / 16) { const H = Math.round(w * 16 / 9) - h; return { left: 0, right: 0, top: Math.floor(H / 2), bottom: Math.ceil(H / 2) }; }
    const W = Math.round(h * 9 / 16) - w; return { left: Math.floor(W / 2), right: Math.ceil(W / 2), top: 0, bottom: 0 };
  }
  async function pxSmall(blob) {                  // at most 2048 on the long side, as a JPEG data URL
    const b = await createImageBitmap(blob), s = Math.min(1, 2048 / Math.max(b.width, b.height)), k = document.createElement('canvas');
    k.width = Math.round(b.width * s); k.height = Math.round(b.height * s); k.getContext('2d').drawImage(b, 0, 0, k.width, k.height);
    return { w: k.width, h: k.height, url: k.toDataURL('image/jpeg', .92) };
  }
  async function pxOne(x, size) {
    const sm = await pxSmall(x.blob), pad = pxPad(sm.w, sm.h, size);
    let blob;
    if (!pad.left && !pad.right && !pad.top && !pad.bottom) blob = x.blob;         // already that shape
    else {
      const j = await ffGet('/expand', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ image: sm.url, expand: pad, w: sm.w, h: sm.h, variations: 1 }) });
      if (!j.job) throw new Error('Firefly’s helper said no.');
      for (;;) {
        await new Promise(res => setTimeout(res, 2500));
        const s = await ffGet('/job/' + j.job);
        if (s.state === 'failed') throw new Error(s.error || 'Firefly did not return a picture.');
        if (s.state === 'done' && s.results && s.results[0]) { blob = await (await fetch(s.results[0])).blob(); break; }
      }
      const bm = await createImageBitmap(blob), k = document.createElement('canvas'); k.width = bm.width; k.height = bm.height;
      k.getContext('2d').drawImage(bm, 0, 0); blob = await new Promise(res => k.toBlob(res, 'image/jpeg', .92));
    }
    const tag = size === '1:1' ? '1x1' : '9x16';
    return pxAdd(blob, pxBase() + ' · p' + x.page + ' · ' + size, x.file.replace(/\.jpg$/, '-' + tag + '.jpg'));
  }
  async function pxFire() {
    const run = pxRun(), sizes = pxSizes(); if (!run.length || !sizes.length || PX.busy) return;
    if (!dlOk()) { toast('Sign in to Google again first: the results go to Video › Assets.'); dsSync(); return; }
    PX.busy = true; PX.step = 'run'; run.forEach(x => { x.st = 'wait'; }); pxRender();
    const jobs = []; run.forEach(x => sizes.forEach(s => jobs.push({ x, s })));
    let done = 0, bad = 0; const t0 = Date.now();
    const tick = () => { PX.msg = 'Firefly · ' + done + ' of ' + jobs.length + ' done · ' + Math.round((Date.now() - t0) / 1000) + ' s'; pxFoot(); };
    const clock = setInterval(tick, 1000);
    let q = 0;
    const lane = async () => { while (q < jobs.length) { const jb = jobs[q++]; jb.x.st = 'go'; pxGrid();
      try { await pxOne(jb.x, jb.s); jb.x.ok = (jb.x.ok || 0) + 1; } catch (e) { bad++; jb.x.why = (e && e.message) || String(e); jb.x.bad = 1; }
      done++; if (jobs.filter(o => o.x === jb.x).every(o => jobs.indexOf(o) < q)) jb.x.st = jb.x.bad ? 'fail' : 'go'; tick(); } };
    await Promise.all([lane(), lane()]);
    clearInterval(clock);
    run.forEach(x => { x.st = x.bad ? 'fail' : 'ok'; });
    // the rest: kept extracts left out of the run move aside, on Drive and here
    let moved = 0;
    for (const x of pxKept().filter(x => !x.run)) {
      try { await pxAside(x.mid); x.st = 'aside'; moved++; } catch (e) { x.st = 'fail'; x.why = 'Could not move: ' + ((e && e.message) || e); }
    }
    PX.busy = false; PX.step = 'done'; renderLib();
    PX.msg = (jobs.length - bad) + ' of ' + jobs.length + ' expanded in ' + Math.round((Date.now() - t0) / 1000) + ' s' + (moved ? ' · ' + moved + ' moved to Removed' : '') + (bad ? ' · ' + bad + ' did not work: ' + ((run.find(x => x.bad) || {}).why || 'no reason was given') : '');
    pxRender();
  }
  async function pxAside(id) {
    const md = (((await (await fetch('/api/work/list')).json()).media) || []).find(m => m.id === id);
    if (md && md.gid) {
      const rm = await gfolder(DL.assets, 'Removed');
      await gd('/drive/v3/files/' + md.gid + '?addParents=' + rm + '&removeParents=' + DL.assets + '&fields=id' + GALL, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: '{}' });
    }
    removeMedia(id, true);
  }
  $('#pxX').innerHTML = ico('close');
  $('#pxX').addEventListener('click', pxClose);
  $('#pxOv').addEventListener('pointerdown', e => { if (e.target === e.currentTarget) pxClose(); });
  $('#pxF').addEventListener('change', e => { const f = e.target.files[0]; e.target.value = ''; if (f) pxScan(f); });
  $('#pxOv').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b || b.disabled) return;
    if (b.dataset.pxin) $('#pxF').click();
    else if (b.dataset.pxck) { const x = PX.items.find(o => o.id === b.dataset.pxck); if (!x) return; if (PX.step === 'fire') x.run = !x.run; else x.pick = !x.pick; pxGrid(); }
    else if (b.dataset.pxsz) { PX.sizes[b.dataset.pxsz] = !PX.sizes[b.dataset.pxsz]; pxRender(); }
    else if (b.id === 'pxAll') { const all = !PX.items.every(x => x.pick); PX.items.forEach(x => { if (!x.mid) x.pick = all; }); pxGrid(); }
    else if (b.id === 'pxNew') { if (!PX.busy) { pxReset(); pxRender(); $('#pxF').click(); } }
    else if (b.id === 'pxGo') { if (PX.step === 'pick') pxKeep(); else if (PX.step === 'fire') pxFire(); else if (PX.step === 'done') { pxClose(); pxReset(); } }
  });
  // A finished take is paid for: its download is tried three times here, and again on every poll after
  // (2026-12-10, bug: one broken download showed "That take did not work" and the take was generated twice).
  async function jobBlob(j) {
    let err;
    for (let k = 0; k < 3; k++) {
      try {
        const r = await fetch('/_animate/' + j.video, { cache: 'no-store' }); if (!r.ok) throw new Error('HTTP ' + r.status);
        const b = await r.blob(), n = +r.headers.get('Content-Length') || 0; if (!b.size || (n && b.size !== n)) throw new Error('short download');
        return b;
      } catch (e) { err = e; await new Promise(res => setTimeout(res, 1500 * (k + 1))); }
    }
    throw err;
  }
  async function jobToMedia(j) {
    const have = Object.values(media).find(r => r.job === j.id && ownV(r)); if (have) { GOT[j.id] = 1; return have; }   // already in Your media: no second copy
    const blob = await jobBlob(j);
    const rec = { id: uid(), kind: 'video', job: j.id, name: (j.name || 'Photo') + ' · ' + (j.move || 'animated'), blob: new File([blob], j.video, { type: 'video/mp4' }) };
    await probe(rec); media[rec.id] = rec; DB.put(dbRec(rec));
    if (P.casBg) (P.casBg.media = P.casBg.media || []).push(rec.id);
    GOT[j.id] = 1; try { localStorage.setItem(GOTKEY, JSON.stringify(GOT)); } catch (e) {}
    return rec;
  }
  // the take already made or being made for this clip with these settings (one with no clip id matches by photo name)
  const takeOf = c => { const m = media[c.mid], sg = promptSig(c), as = P.size === '1x1' ? '1:1' : '9:16';
    return JOBS.filter(j => j.kind !== 'describe' && j.sig === sg && (j.aspect || '9:16') === as && (j.clip ? j.clip === c.id : m && j.name === m.name) &&
      (j.status === 'working' || (j.status === 'done' && j.video))).sort((a, b) => (b.at || 0) - (a.at || 0))[0]; };
  async function animSend(c, now) {
    const m = media[c.mid], mv = mvOf(c), pv = preOn(c) ? media[c.pv.mid] : null; if (!m || !mv) return;
    if (now) {                            // never pay twice (2026-12-10): bring in the take that exists instead
      const t = takeOf(c);
      if (t) {
        mark(); c.job = { id: t.id, status: 'working' }; renderAll(); animWatch();
        toast(t.status === 'done' ? 'This take is already finished, so it is coming in now. Nothing is charged. Press Generate again for a new take.' : 'This take is already generating. It lands here when it is done.');
        return;
      }
    }
    const photo = frameFor(c); if (!photo) { toast('The photo is still loading. Try again in a moment.'); return; }
    const id = uid() + uid().slice(0, 3), prompt = promptOf(c);
    if (prompt.length > PMAX) { toast('The prompt is ' + prompt.length + ' characters; Higgsfield takes ' + PMAX + '. Shorten it under Prompt.'); return; }
    try {
      // queued for Claude with the studio's template: Claude reads the photo and writes the prompt first (read)
      const r = await api('/api/animate/job', Object.assign(jobBase(c, mv), { id, prompt, read: !now && !c.genPromptBy, photo, previz: pv ? await preData(await bytesOf(pv)) : undefined }));
      if (r.error) { if (pv) { toast(r.error); return; } throw new Error(r.error); }
      if (pv && !r.previz) { await api('/api/animate/cancel', { id }).catch(() => {}); toast('The Video Studio\'s helper is an older copy and would leave the previz out. Restart it, then try again. Nothing was spent.'); return; }
      mark(); c.job = { id, status: 'queued' }; JOBS.push({ id, status: 'queued', name: m.name, move: mv[1], duration: genDurOf(c), photo: id + '.jpg', at: Math.floor(Date.now() / 1000) }); renderAll();
      if (!now) { animWatch(); toast('Added to the queue. Run /animate-photos in Claude to generate it.'); return; }
      // Generate now: Higgsfield's command-line tool on this computer, no Claude. Price first, then a yes.
      const q = await api('/api/animate/cost', { id });
      if (q.error) { await api('/api/animate/cancel', { id }).catch(() => {}); delete c.job; renderAll(); toast(q.error); return; }
      c.job = { id, status: 'confirm', credits: q.credits }; renderAll();
    } catch (e) { toast('Could not reach the local server\'s animate queue (' + e.message + ').'); }
  }
  async function animRun(c) {
    if (!c.job || c.job.status !== 'confirm') return;
    try {
      const r = await api('/api/animate/run', { id: c.job.id });
      if (r.error) throw new Error(r.error);
      const sj = JOBS.find(x => x.id === c.job.id); if (sj) Object.assign(sj, { status: 'working', started: Math.floor(Date.now() / 1000) });
      c.job = { id: c.job.id, status: 'working' }; renderAll(); animWatch();
    } catch (e) { toast('Could not start the generation (' + e.message + ').'); }
  }
  async function animCancel(c) {
    if (!c.job) return;
    try { await api('/api/animate/cancel', { id: c.job.id }); } catch (e) {}
    JOBS = JOBS.filter(j => j.id !== c.job.id); delete c.job; renderAll();
  }
  let animT = 0, animSig = ''; const GOTTRY = {};
  function animWatch() {              // fast while anything is waiting or generating, slow otherwise (CAS or Claude may add a job)
    clearTimeout(animT);
    const busy = JOBS.some(jobActive) || P.clips.some(c => c.job && (c.job.status === 'queued' || c.job.status === 'working'));
    animT = setTimeout(animPoll, busy ? 4000 : 20000);
  }
  async function animPoll() {
    if (DB.bad) return;        // the library is not all here: a take already in it would come in twice
    let jobs = [];
    try { jobs = (await api('/api/animate/jobs')).jobs || []; } catch (e) { return animWatch(); }
    JOBS = jobs.filter(j => j && j.id);
    let changed = false; const mine = {};
    for (const c of P.clips) {
      if (!c.job) continue; mine[c.job.id] = 1;
      const j = JOBS.find(x => x.id === c.job.id);
      if (c.job.status === 'failed' && !(j && j.status === 'done' && j.video)) continue;   // a done take marked failed by a lost download comes back
      if (!j) { delete c.job; changed = true; continue; }                   // taken off the queue elsewhere
      if (j.status === 'done' && j.video) {
        try {
          const rec = await jobToMedia(j);
          // the video takes the photo's place on the timeline, whole and unreframed (it was generated at this size);
          // a clip from a script keeps its scene's length, so the voiceover and texts stay on their cues
          const was = clipLen(c);
          if (preOn(c)) c.pv = Object.assign({}, c.pv, { photo: preKeepOf(c) });   // the way back to the plan (preBack)
          delete c.rate; delete c.ramp; c.genDone = preOn(c) ? 'previz' : c.move; Object.assign(c, { mid: rec.id, in: 0, out: c.sc ? Math.min(rec.dur, was) : rec.dur, fit: 'fill', z: 100, fx: 50, fy: 50, mute: false });   // generated with natural sound, so it plays
          delete c.job; changed = true;
          api('/api/animate/placed', { id: j.id }).catch(() => {});
          toast('The animated clip is on the timeline and in Your media.');
        } catch (e) {                     // finished and paid: keep trying on every poll, never offer to generate it again
          const n = (c.job.landTry || 0) + 1; c.job = { id: j.id, status: 'working', landTry: n }; changed = true;
          if (n === 3) toast('The animated clip is finished but did not load yet. CASV keeps trying; nothing is charged again.');
        }
      } else if (j.status !== c.job.status && !(c.job.status === 'confirm' && j.status === 'queued')) {
        c.job = j.status === 'failed' ? { id: j.id, status: 'failed', error: j.error } : { id: j.id, status: j.status }; changed = true;
      }
    }
    // a prompt Claude wrote from the photo comes back to its clip; the describe job is then cleared
    for (const c of P.clips) {
      if (!c.descJob) continue;
      const j = JOBS.find(x => x.id === c.descJob);
      if (!j) { delete c.descJob; changed = true; continue; }                // taken off the queue elsewhere
      if (j.status === 'described' && j.prompt) {
        Object.assign(c, { genPrompt: j.prompt, genPromptBy: 'claude', genPromptFor: j.sig || promptSig(c) }); delete c.descJob; delete c.descErr; changed = true; promptOpen = true;
        api('/api/animate/cancel', { id: j.id }).catch(() => {}); toast('Claude wrote the prompt from the photo.');
      } else if (j.status === 'failed') {
        c.descErr = j.error || 'no reason was given'; delete c.descJob; changed = true; api('/api/animate/cancel', { id: j.id }).catch(() => {});
      }
    }
    let got = 0;
    for (const j of JOBS) {
      if (j.status !== 'done' || !j.video || mine[j.id] || GOT[j.id]) continue;
      try { await jobToMedia(j); got++; } catch (e) { if ((GOTTRY[j.id] = (GOTTRY[j.id] || 0) + 1) >= 3) GOT[j.id] = 1; }   // three polls, then not asked for again this page
    }
    if (got) { changed = true; toast(got === 1 ? 'A finished clip was added to Your media.' : got + ' finished clips were added to Your media.'); }
    const sig = JOBS.filter(jobActive).map(j => j.id + j.status + (j.step || '')).join();
    if (changed) renderAll(); else if (sig !== animSig) { renderGen(); if (sel && sel.kind === 'clip' && rtab !== 'gen') renderInspector(); }
    animSig = sig;
    animWatch();
  }

  // ── START FROM A SCRIPT (2026-11-19, by request) ─────────────────────────────────────
  // The video-script skill writes a Markdown file: a header (Format, Total length, Music mood,
  // End card), Table 1 (# | Time | Voiceover | On-screen text) and Table 2, the image map
  // (# | Time | Scene | Image | PDF file | Page | Treatment). This turns it into a first cut: one
  // still per brochure page, cut to the scene's time and framed from the treatment's crop words,
  // its camera move chosen (nothing is queued or spent), the on-screen lines as texts, the end
  // card, the voiceover script and music mood filled into the Generate panel, and every
  // [NEED: …] kept visible. The pages are rendered here with pdf.js (vendor/pdfjs, 3.11.174).
  // The words come from the script verbatim; CASV writes none of its own.
  const NEEDRX = /\[NEED:[^\]]*\]/gi, NEED1 = /\[NEED:/i;
  const hasNeed = t => NEED1.test([t.eyebrow, t.text, t.sub, t.line, t.head, t.btn].join(' '));
  const mdPlain = s => String(s || '').replace(/\*\*|__|`/g, '').replace(/\[([^\]]+)\]\((?:[^)]+)\)/g, '$1').trim();
  const secs = s => { const m = /(\d+):(\d+(?:\.\d+)?)/.exec(s || ''); return m ? +m[1] * 60 + +m[2] : NaN; };
  function mdTable(lines, first) {                // the table whose header starts with these column names
    const i = lines.findIndex(l => { const c = l.split('|').map(x => mdPlain(x).toLowerCase()).filter(Boolean); return l.trim().startsWith('|') && first.every((f, k) => c[k] === f); });
    if (i < 0) return null;
    const cells = l => { const c = l.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map(x => x.trim()); return c; };
    const head = cells(lines[i]).map(x => mdPlain(x).toLowerCase()), rows = [];
    // each column is also kept under its first word, so "Image (what it shows)" reads as image
    for (let j = i + 2; j < lines.length && lines[j].trim().startsWith('|'); j++) { const c = cells(lines[j]), o = {}; head.forEach((h, k) => { o[h] = c[k] || ''; const w = h.split(/[\s(]/)[0]; if (!(w in o)) o[w] = c[k] || ''; }); rows.push(o); }
    return rows;
  }
  function parseScript(md) {
    const lines = String(md).replace(/\r/g, '').split('\n'), meta = {}, end = {};
    let inEnd = false;
    lines.forEach(l => {
      const m = /^-\s+\*\*([^*:]+):?\*\*:?\s*(.*)$/.exec(l.trim());
      if (m && !/^\s{2,}/.test(l)) { meta[m[1].trim().toLowerCase()] = mdPlain(m[2]); inEnd = /end card/i.test(m[1]); return; }
      const e = /^\s{2,}-\s+([^:]+):\s*(.*)$/.exec(l);
      if (e && inEnd) end[e[1].trim().toLowerCase()] = mdPlain(e[2]);
      else if (l.trim() && !/^\s{2,}-/.test(l)) inEnd = false;
    });
    const title = mdPlain((lines.find(l => /^#\s/.test(l)) || '').replace(/^#\s+/, ''));
    const open = []; { const i = lines.findIndex(l => /^##\s+open items/i.test(l)); if (i >= 0) for (let j = i + 1; j < lines.length && !/^#/.test(lines[j]); j++) if (/^-\s/.test(lines[j].trim())) open.push(mdPlain(lines[j].trim().slice(2))); }
    const t1 = mdTable(lines, ['#', 'time', 'voiceover']) || [], t2 = mdTable(lines, ['#', 'time', 'scene']) || [];
    const scenes = t1.map(r => {
      const n = parseInt(r['#'], 10), tm = (r.time || '').split(/[–—-]/), a = secs(tm[0]), b = secs(tm[1]);
      const im = t2.find(x => parseInt(x['#'], 10) === n) || {};
      // the page column: "19 (alt 17)", "28, 29, 30, 32, 34", "28–34"; an alternative is never used
      const pg = String(im.page || '').replace(/\(alt[^)]*\)/gi, ''), pages = [];
      pg.replace(/(\d+)\s*[–—-]\s*(\d+)|(\d+)/g, (s, x, y, z) => { if (z) pages.push(+z); else for (let k = +x; k <= +y && k - x < 40; k++) pages.push(k); return s; });
      const treat = mdPlain(im.treatment), textOnly = {}; treat.replace(/\bp(\d+) is text\b/gi, (s, p) => { textOnly[p] = 1; return s; });
      return { n, at: a, end: b, vo: mdPlain(r.voiceover), screen: mdPlain(r['on-screen text']), scene: mdPlain(im.scene), image: mdPlain(im.image), treat, pages: pages.filter(p => !textOnly[p]) };
    }).filter(s => s.n && isFinite(s.at) && isFinite(s.end) && s.end > s.at);
    const px = {}; String(md).replace(/\bp(\d+)\s[^()\n|]*\((\d+)\s*[x×]\s*(\d+)[,)]/g, (s0, p, w, h) => { px[p] = [+w, +h]; return s0; });   // the low-res notes
    const fmtKey = (meta.format || '').replace(/\s/g, '').replace(':', 'x');
    return {
      title, name: meta.project || title.split(/[·|]/)[0].trim() || 'Video from a script', developer: meta['developer (collab logo)'] || meta.developer || '',
      size: SIZES[fmtKey] ? fmtKey : '9x16', len: secs(meta['total length']) || (scenes.length ? scenes[scenes.length - 1].end : 0),
      px, voice: meta.voice || '', music: meta['music mood'] || '', pdf: (meta['pdf used'] || '').replace(/\s*\(.*$/, '').split('/').pop(),
      end: { line: end['line above'] || '', head: end.headline || '', btn: end.cta || '', legal: end.legal || '' }, open, scenes
    };
  }
  // a camera move from the treatment's words; "Hold" (or nothing) leaves the photo still
  function moveOf(s) {
    const a = /Animate this photo:\s*([^.]+)/i.exec(s || ''), t = (a ? a[1] : s || '').toLowerCase();
    if (/pull[- ]?back|pull out|reveal/.test(t)) return 'pull_back';
    if (/push[- ]?in|dolly in|zoom in/.test(t)) return 'push_in';
    if (/left to right/.test(t)) return 'pan_right';     // before "pan left": "Pan left to right" moves right
    if (/right to left|pan[- ]left/.test(t)) return 'pan_left';
    if (/pan[- ]right|\bpan\b/.test(t)) return 'pan_right';
    if (/tilt[- ]up/.test(t)) return 'tilt_up';
    if (/tilt[- ]down/.test(t)) return 'tilt_down';
    if (/crane/.test(t)) return 'crane_up';
    if (/orbit/.test(t)) return 'orbit';
    if (/slide|tracking/.test(t)) return 'slide';
    return null;
  }
  // where to centre the crop, as fractions of the page: "right 40%", "centre-left", "50% across, 45% down"
  function aimOf(s) {
    s = String(s || '').toLowerCase(); let x = .5, y = .5, m;
    if ((m = /(\d+)%\s*across/.exec(s))) x = +m[1] / 100;
    else if ((m = /\bright\s+(\d+)%/.exec(s))) x = 1 - +m[1] / 200;
    else if ((m = /\bleft\s+(\d+)%/.exec(s))) x = +m[1] / 200;
    else if (/centre-left|center-left/.test(s)) x = .38;
    else if (/centre-right|center-right/.test(s)) x = .62;
    else if (/left half/.test(s)) x = .25;
    else if (/right half/.test(s)) x = .75;
    if ((m = /(\d+)%\s*down/.exec(s))) y = +m[1] / 100;
    else if ((m = /\btop\s+(\d+)%/.exec(s))) y = +m[1] / 200;
    else if ((m = /\bbottom\s+(\d+)%/.exec(s))) y = 1 - +m[1] / 200;
    return { x, y };
  }
  // the clip's focus (fx, fy) that puts that point in the middle of a fill-cropped frame
  function focusFor(w, h, aim) {
    const g = G(), sc = Math.max(g.w / w, g.h / h), vx = g.w / (w * sc), vy = g.h / (h * sc);
    const f = (c, v) => v >= .999 ? 50 : Math.round(clamp((c - v / 2) / (1 - v), 0, 1) * 1000) / 10;
    return { fx: f(aim.x, vx), fy: f(aim.y, vy) };
  }
  // the words about one page inside a treatment that names several ("p18 crop right 45%, … p15 crop centre, …")
  function pageWords(treat, pages, p) {
    const main = treat.split(/\bAlt:/i)[0], re = /\bp(\d+)\b/gi, hits = []; let m;
    while ((m = re.exec(main))) hits.push({ p: +m[1], i: m.index });
    const i = hits.findIndex(h => h.p === p);
    if (i < 0) return pages.length > 1 && hits.length ? '' : main;
    return main.slice(hits[i].i, i + 1 < hits.length ? hits[i + 1].i : main.length);
  }
  let pdfjsP = null;
  const pdfjs = () => pdfjsP || (pdfjsP = new Promise((res, rej) => {
    if (window.pdfjsLib) return res(window.pdfjsLib);
    const s = document.createElement('script'); s.src = 'vendor/pdfjs/pdf.min.js';
    s.onload = () => { window.pdfjsLib.GlobalWorkerOptions.workerSrc = 'vendor/pdfjs/pdf.worker.min.js'; res(window.pdfjsLib); };
    s.onerror = () => { pdfjsP = null; rej(new Error('pdf.js did not load')); }; document.head.appendChild(s);
  }));
  // THE PICTURE ON THE PAGE, NOT THE PAGE: brochure pages are spreads with type around the photo,
  // and the script means the photo (its image map quotes the photo's own pixel size). The page's
  // drawing list says where each image lands, and the script says which one it means: a pixel
  // size from its low-res notes ("p7 map (1840x1197)") wins, then "portrait" / "landscape" in its
  // words, then the biggest. (The Wilds p19: the biggest is a full-page paper texture; the photo
  // is the 2608x3376 portrait on it.) Strips of one photo lying edge to edge are joined. The
  // chosen picture is rendered alone at its own resolution. A page with no image covering 4% of
  // it is rendered whole.
  async function pageImage(doc, n, want) {
    want = want || {};
    const L = window.pdfjsLib, OPS = L.OPS, page = await doc.getPage(n), vp1 = page.getViewport({ scale: 1 });
    const ops = await page.getOperatorList(), mul = (a, b) => [a[0] * b[0] + a[2] * b[1], a[1] * b[0] + a[3] * b[1], a[0] * b[2] + a[2] * b[3], a[1] * b[2] + a[3] * b[3], a[0] * b[4] + a[2] * b[5] + a[4], a[1] * b[4] + a[3] * b[5] + a[5]];
    let m = [1, 0, 0, 1, 0, 0]; const stack = [], ims = [];
    for (let i = 0; i < ops.fnArray.length; i++) {
      const f = ops.fnArray[i], a = ops.argsArray[i];
      if (f === OPS.save) stack.push(m);
      else if (f === OPS.restore) m = stack.pop() || [1, 0, 0, 1, 0, 0];
      else if (f === OPS.transform) m = mul(m, a);
      else if (f === OPS.paintFormXObjectBegin) { stack.push(m); if (a && a[0]) m = mul(m, a[0]); }
      else if (f === OPS.paintFormXObjectEnd) m = stack.pop() || [1, 0, 0, 1, 0, 0];
      else if (f === OPS.paintImageXObject || f === OPS.paintInlineImageXObject) {
        const pts = [[0, 0], [1, 0], [0, 1], [1, 1]].map(p => vp1.convertToViewportPoint(m[0] * p[0] + m[2] * p[1] + m[4], m[1] * p[0] + m[3] * p[1] + m[5]));
        const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
        const r = { x0: Math.max(0, Math.min(...xs)), y0: Math.max(0, Math.min(...ys)), x1: Math.min(vp1.width, Math.max(...xs)), y1: Math.min(vp1.height, Math.max(...ys)) };
        const nw = f === OPS.paintImageXObject ? +a[1] || 0 : (a[0] && a[0].width) || 0, nh = f === OPS.paintImageXObject ? +a[2] || 0 : (a[0] && a[0].height) || 0;
        if (r.x1 - r.x0 > 2 && r.y1 - r.y0 > 2) ims.push(Object.assign(r, { nw, nh, area: (r.x1 - r.x0) * (r.y1 - r.y0) }));
      }
    }
    ims.sort((p, q) => q.area - p.area);
    const big = ims.filter(r => r.area > .04 * vp1.width * vp1.height), tall = r => r.y1 - r.y0 > r.x1 - r.x0;
    const pick = (want.px && big.find(r => Math.abs(r.nw - want.px[0]) <= 2 && Math.abs(r.nh - want.px[1]) <= 2))
      || (want.orient && big.find(r => tall(r) === (want.orient === 'p'))) || big[0];
    let box = { x0: 0, y0: 0, x1: vp1.width, y1: vp1.height }, res = 0, whole = true;
    if (pick) {
      box = Object.assign({}, pick); res = Math.max(pick.nw / (pick.x1 - pick.x0), pick.nh / (pick.y1 - pick.y0)); whole = false;
      const near = (a, b) => Math.abs(a - b) <= 2;
      for (let grew = true; grew;) {              // strips: same width and touching above or below, or same height beside
        grew = false;
        big.forEach(r => { if (r.used || r === pick) return;
          if ((near(r.x0, box.x0) && near(r.x1, box.x1) && (near(r.y0, box.y1) || near(r.y1, box.y0))) || (near(r.y0, box.y0) && near(r.y1, box.y1) && (near(r.x0, box.x1) || near(r.x1, box.x0)))) {
            r.used = 1; grew = true; box = { x0: Math.min(box.x0, r.x0), y0: Math.min(box.y0, r.y0), x1: Math.max(box.x1, r.x1), y1: Math.max(box.y1, r.y1) }; } });
      }
    }
    const bw = box.x1 - box.x0, bh = box.y1 - box.y0;
    // the image's own resolution, but never less than fills the frame, and at most 4096 a side
    const need = Math.max(1920 / bh, 1080 / bw) * 1.1, sc = Math.min(Math.max(res, need), 4096 / Math.max(bw, bh), Math.sqrt(16e6 / (bw * bh)));
    const vp = page.getViewport({ scale: sc, offsetX: -box.x0 * sc, offsetY: -box.y0 * sc });
    const k = document.createElement('canvas'); k.width = Math.max(1, Math.round(bw * sc)); k.height = Math.max(1, Math.round(bh * sc));
    const x = k.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, k.width, k.height);
    await page.render({ canvasContext: x, viewport: vp }).promise; page.cleanup();
    return { blob: await new Promise(r => k.toBlob(r, 'image/jpeg', .9)), whole, native: pick ? pick.nw + 'x' + pick.nh : '' };
  }
  function pickOne(accept) {                     // a second file picker, for the brochure after the script
    return new Promise(res => {
      const fi = document.createElement('input'); fi.type = 'file'; fi.accept = accept;
      fi.onchange = () => res(fi.files[0] || null); fi.addEventListener('cancel', () => res(null)); fi.click();
    });
  }
  const needsOf = s => (String(s || '').match(NEEDRX) || []);
  function scriptProg(title, note, done, of) {
    $('#ovT').textContent = title; $('#ovN').textContent = note; $('#ovP').style.width = (of ? done / of * 100 : 0) + '%';
    $('#ovC').textContent = of ? done + ' of ' + of : ''; $('#ovX').hidden = true; $('#ov').dataset.on = '1';
  }
  function scriptProgEnd() { delete $('#ov').dataset.on; $('#ovX').hidden = false; $('#ovT').textContent = 'Exporting the video'; $('#ovN').textContent = 'The video is recorded as it plays, so this takes as long as the video. Keep this tab in front until it finishes.'; }
  async function importScript(files) {
    files = Array.from(files || []);
    const mdF = files.find(f => /\.(md|markdown|txt)$/i.test(f.name)); let pdfF = files.find(f => /\.pdf$/i.test(f.name));
    if (!mdF) { toast('Choose the video script (.md), with its brochure PDF if you have it.'); return; }
    let S; try { S = parseScript(await mdF.text()); } catch (e) { S = null; }
    if (!S || !S.scenes.length) { toast('No scene table was found in ' + mdF.name + '. It needs the # | Time | Voiceover | On-screen text table.'); return; }
    const want = [...new Set(S.scenes.flatMap(s => s.pages))], hint = {};
    S.scenes.forEach(s => s.pages.forEach(p => {   // which picture on the page: its size, or the words about it
      const w = (pageWords(s.treat, s.pages, p) || s.treat.split(/\bAlt:/i)[0]) + ' ' + (s.pages.length === 1 ? s.image : ''), lw = w.toLowerCase();
      if (!hint[p]) hint[p] = { px: S.px[p], orient: /portrait/.test(lw) ? 'p' : /landscape/.test(lw) ? 'l' : '' };
    }));
    if (!pdfF && want.length) {
      if (!(await ask('Now choose the brochure', 'The script takes its pictures from ' + (S.pdf || 'the brochure PDF') + ' (pages ' + want.slice(0, 8).join(', ') + (want.length > 8 ? ' …' : '') + '). Choose that PDF next.', 'Choose the PDF'))) return;
      pdfF = await pickOne('application/pdf,.pdf'); if (!pdfF) return;
    }
    if (!(await startNew(S.name, 'the script'))) return;
    P.size = S.size; fitCanvas();
    const pageMid = {}, missing = [], wholePages = [];
    if (pdfF) {
      try {
        scriptProg('Reading the brochure', 'Each page the script uses becomes a photo in Your media.', 0, want.length);
        const lib = await pdfjs(), doc = await lib.getDocument({ data: new Uint8Array(await pdfF.arrayBuffer()) }).promise;
        for (let i = 0; i < want.length; i++) {
          const n = want[i]; scriptProg('Reading the brochure', 'Page ' + n + ' of ' + doc.numPages + ' · each page the script uses becomes a photo in Your media.', i, want.length);
          if (n < 1 || n > doc.numPages) { missing.push(n); continue; }
          const pi = await pageImage(doc, n, hint[n]), nm = S.name + ' · p' + n;
          const rec = { id: uid(), kind: 'image', name: nm, blob: new File([pi.blob], nm + '.jpg', { type: 'image/jpeg' }) };
          if (pi.whole) wholePages.push(n);
          await probe(rec); media[rec.id] = rec; DB.put(dbRec(rec)); pageMid[n] = rec.id;
        }
        doc.destroy();
      } catch (e) { scriptProgEnd(); toast('The brochure could not be read (' + e.message + '). The script was not imported.'); return; }
      scriptProgEnd();
    }
    // the timeline: each scene's pages share its time equally; text and the end card ride on top
    if (!P.texts.length && !P.logos.length) P.lay = 1;
    const last = S.scenes[S.scenes.length - 1], hasEnd = !!(S.end.head || S.end.btn);
    S.scenes.forEach(s => {
      const pages = s.pages.filter(p => pageMid[p]), len = s.end - s.at, each = len / Math.max(1, pages.length);
      if (!pages.length) return;
      pages.forEach(p => {
        const m = media[pageMid[p]], words = pageWords(s.treat, s.pages, p), aim = aimOf(words || s.treat.split(/\bAlt:/i)[0]);
        const mv = moveOf(words || s.treat.split(/\bAlt:/i)[0]), f = focusFor(m.w, m.h, aim);
        const c = { id: uid(), mid: m.id, in: 0, out: Math.round(each * 1000) / 1000, vol: 1, mute: false, fit: 'fill', z: 100, fx: f.fx, fy: f.fy, sc: s.n };
        if (mv) { c.move = mv; c.genDur = clamp(Math.ceil(each - .05), 4, 30); }
        P.clips.push(c);
      });
    });
    S.scenes.forEach(s => {
      const len = s.end - s.at;
      if (s === last && hasEnd) {
        P.texts.push({ id: uid(), at: s.at, dur: len, call: 'cta', line: S.end.line, head: S.end.head, btn: S.end.btn, mark: true, glass: 'glass', y: 50, sc: s.n, auto: 1 });
        if (S.end.legal) P.texts.push({ id: uid(), at: s.at, dur: len, eyebrow: '', text: S.end.legal, sub: '', size: 'Small', pos: 'bottom', align: 'centre', anim: 'fade', scrim: 0, sc: s.n, pre: 'caption', auto: 1 });
        return;
      }
      const parts = s.screen.split(/\s+\/\s+/).map(x => x.trim()).filter(Boolean);
      if (!parts.length) return;
      const tx = parts.length >= 3 ? { eyebrow: parts[0], text: parts[1], sub: parts.slice(2).join(' · ') } : { eyebrow: '', text: parts[0], sub: parts[1] || '' };
      P.texts.push(Object.assign({ id: uid(), at: s.at, dur: len, size: 'Medium', pos: 'bottom', align: 'left', anim: 'rise', scrim: 55, sc: s.n, auto: 1 }, tx));
    });
    // the collaboration logo, when this computer has the developer's
    const dev = S.developer && devLib().find(l => l.name.toLowerCase() === S.developer.toLowerCase()) || (S.developer && devLib().find(l => l.name.toLowerCase().indexOf(S.developer.toLowerCase()) >= 0));
    if (dev) { P.brand.partner = { id: dev.id, name: dev.name, u: dev.u }; P.brand.on = true; }
    const needs = [];
    if (S.developer && !dev) needs.push({ s: 0, t: S.developer + '\'s logo is not on this computer: add it under Collaboration logo.' });
    missing.forEach(n => needs.push({ s: 0, t: 'Page ' + n + ' is not in the PDF you chose.' }));
    S.scenes.forEach(s => s.pages.filter(p => wholePages.indexOf(p) >= 0).forEach(p => needs.push({ s: s.n, t: 'p' + p + ' has no photo on it, so the whole page was used.' })));
    S.scenes.forEach(s => {
      needsOf(s.image).forEach(t => needs.push({ s: s.n, t: t.replace(/^\[NEED:\s*/i, '').replace(/\]$/, '') }));
      if (s.pages.length && !s.pages.some(p => pageMid[p])) needs.push({ s: s.n, t: 'No picture: the brochure was not chosen.' });
      needsOf(s.screen + ' ' + s.vo + (s === last ? ' ' + S.end.legal : '')).forEach(t => needs.push({ s: s.n, t: 'On screen: ' + t }));
    });
    const seen = {}; for (let i = needs.length - 1; i >= 0; i--) { const k = needs[i].s + needs[i].t; if (seen[k]) needs.splice(i, 1); seen[k] = 1; }
    P.script = { file: mdF.name, pdf: pdfF ? pdfF.name : '', name: S.name, len: S.len, scenes: S.scenes.length, voice: S.voice, music: S.music, vo: S.scenes.map(s => s.vo).filter(Boolean).join(' '), needs, open: S.open,
      list: S.scenes.map(s => ({ n: s.n, at: s.at, end: s.end, pages: s.pages, screen: s.screen, vo: s.vo })) };   // the Script page's scene cards (2026-12-07)
    scriptFill(true);
    sel = null; T = 0; partnerLoad(); rtab = 'doc'; selKey = ''; renderAll(); save();
    const mv = P.clips.filter(c => c.move).length;
    toast(S.scenes.length + ' scenes on the timeline' + (mv ? ', ' + mv + ' camera moves chosen (not queued)' : '') + '. Each scene is a card on the Script page, with what is still needed.');
  }
  // the voiceover and music forms take the script's words, unless something is typed there already
  function scriptFill(force) {
    const s = P.script; if (!s) return;
    if (force || !VO.text) { VO.text = s.vo || ''; VO.target = s.len ? String(Math.round(s.len * 10) / 10) : ''; }
    if (force || !MU.text) { MU.text = s.music || ''; MU.len = s.len ? String(Math.ceil(s.len)) : ''; }
  }
  // another video is open: the voice and music forms are its own, never the last video's words
  function voFresh() { VO.text = ''; VO.target = ''; VO.quote = null; MU.text = ''; MU.len = ''; scriptFill(false); renderGen(); }
  const leftNeeds = () => P.texts.filter(hasNeed).length;
  function scriptHtml() {
    const s = P.script; if (!s) return '';
    const queued = P.clips.filter(c => (c.move || preOn(c)) && !c.job && !c.genDone && (media[c.mid] || {}).kind === 'image'), onTl = leftNeeds();
    const li = n => '<li>' + (n.s ? '<button class="vs-link" data-scn="' + n.s + '">Scene ' + n.s + '</button> ' : '') + esc(n.t) + '</li>';
    return '<div class="vs-sec">' + H('From the script', esc(s.file)) +
      '<span class="vs-note">' + s.scenes + ' scenes, ' + fmt(s.len || 0) + (s.pdf ? ', pictures from ' + esc(s.pdf) : '') + '. Words are the script\'s; check the framing of each photo.</span>' +
      (s.needs.length ? '<div class="vs-none vs-need"><b>Still needed</b><ul>' + s.needs.map(li).join('') + '</ul>' +
        (onTl ? '<span>' + onTl + (onTl === 1 ? ' text on the video still says' : ' texts on the video still say') + ' [NEED: …]. Export asks before it records them.</span>' : '') + '</div>' : '') +
      (s.open && s.open.length ? '<details class="vs-open"><summary>Open items from the script (' + s.open.length + ')</summary><ul>' + s.open.map(t => '<li>' + esc(t) + '</li>').join('') + '</ul></details>' : '') +
      '<div class="vs-acts">' + '<button class="p-ghost p-sm" data-scgo="vo">Voiceover</button><button class="p-ghost p-sm" data-scgo="mu">Music</button>' +
        (queued.length ? '<button class="p-btn p-sm" data-scq="1">Queue ' + queued.length + ' camera move' + (queued.length === 1 ? '' : 's') + '</button>' : '') + '</div>' +
      (queued.length ? '<span class="vs-note">Queuing costs nothing. Run <b>/animate-photos</b> in Claude to generate them; each clip keeps its scene\'s length.</span>' : '') +
      (s.voice ? '<span class="vs-note">Voice in the script: ' + esc(s.voice) + '.</span>' : '') + '</div>';
  }
  function scriptClick(e) {
    const q = a => e.target.closest('[' + a + ']'); let el;
    if ((el = q('data-scn'))) { const st = clipStarts(), i = P.clips.findIndex(c => c.sc === +el.dataset.scn); if (i >= 0) { if (playing) pause(); seek(st[i] + .05); sel = { kind: 'clip', id: P.clips[i].id }; renderAll(); } return true; }
    if ((el = q('data-scgo'))) { scriptFill(false); gtab = el.dataset.scgo; rtab = 'gen'; renderInspector(); return true; }
    if ((el = q('data-scq'))) {
      el.disabled = true;
      (async () => {
        for (const c of P.clips.filter(x => x.move && !x.job && !x.genDone && (media[x.mid] || {}).kind === 'image')) { const m = media[c.mid]; if (m) { await need(m).catch(() => {}); const im = imgFor(m); if (!im.complete) await once(im, 'load').catch(() => {}); } await animSend(c, false); }
        renderAll();
      })();
      return true;
    }
    return false;
  }
  async function needsOk() {
    const miss = alMissing(needsOk.both ? ['9x16', '1x1'] : [P.size]);
    if (miss && !(await ask('Not everything fits', miss + ' Fix it first, or record anyway.', 'Record anyway'))) return false;
    if (!leftNeeds()) return true;
    return !!(await ask('Some text still says [NEED: …]', 'The video has placeholders the script could not fill. Fill them in first, or record anyway for a draft.', 'Record anyway'));
  }

  // ── placement preview (CAS's phone frames and app chrome; see tools/video-dev/build-preview.py) ──
  const PV = window.providentVideoPreview || {};
  let pvOn = false, pvPlat = 'fb', pvMode = 'dark', pvShots = [];
  const pv = document.createElement('div'); pv.className = 'mk-ov'; pv.hidden = true; document.body.appendChild(pv);
  function pvCopy() {
    const t = P.texts[0] || {}, fb = pvPlat === 'fb';
    return {
      page: 'Provident Real Estate', handle: 'providentestate', domain: 'providentestate.com',
      primary: plain(t.sub || t.text || 'Your primary text sits here, above the video.').replace(/\n+/g, ' '),
      headline: plain(t.text || 'Headline').replace(/\n+/g, ' '), desc: 'providentestate.com', cta: 'Learn more',
      story: fb ? 'Provident Real Estate' : 'providentestate', mode: pvMode
    };
  }
  function pvRender() {
    const g = G(), c = pvCopy(), sq = P.size === '1x1';
    // all three placements, whichever size the video is. 2026-11-13, by request: the Feed phone shows
    // the SQUARE version of the video (pvSquare), not a 4:5 crop of the 9:16, which cut the headline
    // off; a 1:1 in Reels and Stories sits in the middle of the screen
    const phones = [['feed', 'Feed', sq ? '1:1 · 1080 × 1080' : 'The Square 1:1 version'], ['reel', 'Reels', sq ? '1:1 centred' : '9:16 · 1080 × 1920'], ['story', 'Story', sq ? '1:1 centred' : '9:16 · 1080 × 1920']];
    const seg = (cur, opts, k) => opts.map(o => '<button data-pv="' + k + '" data-v="' + o[0] + '"' + (cur === o[0] ? ' data-on="1"' : '') + ' role="radio">' + o[1] + '</button>').join('');
    pv.innerHTML = '<div class="mk-bar"><b>Placement preview</b>' +
      '<div class="p-seg mk-seg" role="radiogroup" aria-label="Platform">' + seg(pvPlat, [['fb', 'Facebook'], ['ig', 'Instagram']], 'plat') + '</div>' +
      '<s>' + (sq ? 'Feed 1:1 · centred in Reels and Story' : 'Reels and Story 9:16 · Feed shows the Square 1:1') + '</s>' +
      '<div class="p-seg mk-seg" role="radiogroup" aria-label="Phone appearance" title="The phone\'s own appearance. Reels and Stories stay dark in both apps.">' + seg(pvMode, [['light', 'Light'], ['dark', 'Dark']], 'mode') + '</div>' +
      '<span class="vs-sp"></span><button class="p-ghost" data-pv="close">Close ' + ico('close') + '</button></div>' +
      '<div class="mk-stage"><div class="mk-row">' + phones.map(p =>
        '<figure class="mk-fig"><figcaption><b>' + p[1] + '</b><s>' + p[2] + '</s></figcaption>' +
        (PV[pvPlat + ':' + p[0]] || '').replace(/\[\[([a-z]+)\]\]/g, (m, k) => esc(c[k] || '')) + '</figure>').join('') + '</div>' +
      // THE TIMELINE UNDER THE PHONES (2026-12-09, by request: "in preview window give me a timeline control"):
      // Play or Pause, a scrub bar and the time; dragging seeks the video, and all three phones follow it
      '<div class="mk-tp"><button class="vs-ib" data-pv="play" id="pvPlay" aria-label="' + (playing ? 'Pause' : 'Play') + '" title="Play or pause (Space)">' + ico(playing ? 'pause' : 'play_arrow') + '</button>' +
        '<div class="vs-mpbar" id="pvBar" role="slider" tabindex="0" aria-label="Position in the video" aria-valuemin="0" aria-valuemax="' + total().toFixed(2) + '"><i></i><b></b></div>' +
        '<span class="vs-mpt2" id="pvTime"></span></div>' +
      '<div class="mk-note">The video plays here exactly as it exports, only smaller. A Reel is cover-cropped and loses a little of its width at each side; a Story is shown whole; the Feed shows the Square 1:1 version, so check it there before exporting Square. The app chrome is drawn here, with no Meta logo art.</div></div>';
    pvShots = Array.from(pv.querySelectorAll('canvas.mk-shot')); pvPl = null;
    pvShots.forEach(k => {
      const feed = !!k.closest('[data-view="feed"]');
      k.width = 540; k.height = feed ? 540 : 960; k._feed = feed;
    });
    pvMirror();
  }
  // The same frame as the Square 1:1 would paint it: draw() run once more into an offscreen canvas
  // with the size switched, then everything put back. Synchronous, so nothing sees the switch.
  let pvSq = null, pvBusy = false;
  function pvSquare() {
    if (!pvSq) { pvSq = document.createElement('canvas'); pvSq.width = SIZES['1x1'].w; pvSq.height = SIZES['1x1'].h; }
    const keep = { cv, cx, size: P.size, hits: Object.assign({}, hits), tint: pTint, dirty, had: draw._had };
    pvBusy = true;
    try { cv = pvSq; cx = pvSq.getContext('2d'); P.size = '1x1'; draw(); }
    catch (e) {}
    finally {
      cv = keep.cv; cx = keep.cx; P.size = keep.size; pTint = keep.tint; dirty = keep.dirty; draw._had = keep.had;
      for (const k in hits) delete hits[k]; Object.assign(hits, keep.hits); pvBusy = false;
    }
    return pvSq;
  }
  let pvPl = null;
  function pvBarPaint() {
    const bar = pv.querySelector('#pvBar'); if (!bar) return;
    const L = total() || 1, f = clamp(T / L, 0, 1);
    bar.querySelector('i').style.transform = 'scaleX(' + f + ')'; bar.querySelector('b').style.left = (f * 100) + '%';
    bar.setAttribute('aria-valuenow', T.toFixed(2)); bar.setAttribute('aria-valuetext', fmt(T) + ' of ' + fmt(total()));
    pv.querySelector('#pvTime').innerHTML = fmt(T) + ' <s>/ ' + fmt(total()) + '</s>';
    if (pvPl !== playing) { pvPl = playing; const b = pv.querySelector('#pvPlay'); b.innerHTML = ico(playing ? 'pause' : 'play_arrow'); b.setAttribute('aria-label', playing ? 'Pause' : 'Play'); }
  }
  function pvMirror() {
    if (!pvOn || pvBusy) return;
    pvBarPaint();
    const sqPic = P.size === '9x16' && pvShots.some(k => k._feed) ? pvSquare() : null;
    pvShots.forEach(k => {
      if (k._feed && sqPic) { k.getContext('2d').drawImage(sqPic, 0, 0, k.width, k.height); return; }
      const x = k.getContext('2d'), s = Math.max(k.width / cv.width, k.height / cv.height), fit = Math.min(k.width / cv.width, k.height / cv.height);
      if (k.height < 900) { const w = cv.width * s, h = cv.height * s; x.drawImage(cv, (k.width - w) / 2, (k.height - h) / 2, w, h); }   // feed: cover
      else { const w = cv.width * fit, h = cv.height * fit; if (h < k.height) { x.fillStyle = '#000'; x.fillRect(0, 0, k.width, k.height); } x.drawImage(cv, (k.width - w) / 2, (k.height - h) / 2, w, h); }
    });
  }
  function pvOpen() { if (!total()) { toast('Add a video first.'); return; } pvOn = true; pv.hidden = false; sel = null; renderAll(); pvRender(); }
  function pvClose() { pvOn = false; pv.hidden = true; if (playing) pause(); }
  { let pvD = false;
    const pvAt = e => { const r = pv.querySelector('#pvBar').getBoundingClientRect(); return clamp((e.clientX - r.left) / r.width, 0, 1) * total(); };
    pv.addEventListener('pointerdown', e => { const bar = e.target.closest('#pvBar'); if (!bar || e.button) return; pvD = true; if (playing) pause(); bar.setPointerCapture(e.pointerId); seek(pvAt(e)); e.preventDefault(); });
    pv.addEventListener('pointermove', e => { if (pvD) seek(pvAt(e)); });
    const end = () => { pvD = false; }; pv.addEventListener('pointerup', end); pv.addEventListener('pointercancel', end);
    pv.addEventListener('keydown', e => { if (!e.target.closest('#pvBar') || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')) return; e.preventDefault(); e.stopPropagation(); if (playing) pause(); seek(clamp(T + (e.key === 'ArrowLeft' ? -1 : 1) * (e.shiftKey ? 1 : 1 / 30), 0, total())); });
  }
  pv.addEventListener('click', e => {
    const b = e.target.closest('[data-pv]'); if (!b) return;
    const k = b.dataset.pv;
    if (k === 'close') return pvClose();
    if (k === 'play') { playing ? pause() : play(); return pvBarPaint(); }
    else if (k === 'plat') pvPlat = b.dataset.v; else if (k === 'mode') pvMode = b.dataset.v;
    pvRender();
  });

  // ── chrome wiring ────────────────────────────────────────────────────────────────────
  function renderAll() {
    lookSync();
    $('#sizeSeg').querySelectorAll('button').forEach(b => { const on = b.dataset.size === P.size; if (on) b.dataset.on = '1'; else delete b.dataset.on; b.setAttribute('aria-checked', on); });
    const g = G(), nm = g.name.split(' '), has = total() > 0;
    $('#szName').textContent = nm[0]; $('#szRatio').textContent = nm[1] || ''; $('#szMeta').textContent = g.w + ' × ' + g.h + (has ? ' · ' + fmt(total()) : '');
    $('#empty').style.display = has ? 'none' : '';
    $('#exportBtn').disabled = $('#sendBtn').disabled = $('#frameBtn').disabled = $('#shotBtn').disabled = $('#previewBtn2').disabled = $('#outBtn').disabled = !has;
    { const fn = $('#fileName'), nmv = P.name || (P.cas && P.cas.title) || '', fb = $('#fileBtn'); if (fn.firstChild == null || fn.dataset.v !== nmv) { fn.dataset.v = nmv; fn.textContent = nmv || 'Untitled video'; } if (nmv) delete fb.dataset.none; else fb.dataset.none = '1'; }
    drivePaint(); renderBar(); gpRender(); mpRender(); spRender(); pgPaint();
    { const l = $('#sendBtn').querySelector('.vs-l2'), want = P.casBg ? 'Send back to ' + (P.casBg.app || 'CAS') : 'Send to CAS'; if (l && l.textContent !== want) l.textContent = want;
      $('#sendBtn').title = P.casBg ? 'Records this video at 9:16 and places it behind the design in ' + (P.casBg.app || 'CAS') + (P.casBg.name ? ' (' + P.casBg.name + ')' : '') : ''; }
    $('#undoBtn').disabled = !undo.length; $('#redoBtn').disabled = !redo.length;
    $('#delBtn').disabled = $('#dupBtn').disabled = !find(sel);
    T = clamp(T, 0, Math.max(0, total()));
    if (!sel || !GK[sel.kind] || !multi.has(sel.id)) multi.clear();
    if (!sel) pick.clear(); else pick.forEach(k => { const i = k.indexOf(':'); if (!find({ kind: k.slice(0, i), id: k.slice(i + 1) })) pick.delete(k); });
    renderLib(); renderInspector(); renderTimeline(); dirty = true; save();
  }
  $('#undoBtn').innerHTML = ico('undo'); $('#redoBtn').innerHTML = ico('redo'); $('#splitBtn').innerHTML = ico('content_cut');
  $('#dupBtn').innerHTML = ico('content_copy'); $('#delBtn').innerHTML = ico('delete'); $('#homeBtn').innerHTML = ico('skip_previous');
  // the viewer's transport (2026-11-30 polish): a frame back or on, the end, and Save this frame beside the picture
  $('#fbBtn').innerHTML = ico('chevron_left'); $('#ffBtn').innerHTML = ico('chevron_right'); $('#endBtn').innerHTML = ico('skip_previous'); $('#shotBtn').innerHTML = ico('photo_camera');
  [['#fbBtn', -1], ['#ffBtn', 1]].forEach(([q, d]) => $(q).addEventListener('click', () => { if (playing) pause(); seek(T + d / 30); landOn(); }));
  $('#endBtn').addEventListener('click', () => { if (playing) pause(); seek(total()); landOn(); });
  $('#shotBtn').addEventListener('click', () => $('#frameBtn').click());
  { const TI = { media: 'movie', audio: 'music_note', text: 'title', logos: 'image' };     // the library's tabs carry the track icons
    $('#tabs').querySelectorAll('[data-tab]').forEach(b => b.insertAdjacentHTML('afterbegin', ico(TI[b.dataset.tab]))); }
  $('#safeBtn').innerHTML = ico('smartphone') + '<span>Safe zones</span>'; $('#safeBtn').setAttribute('aria-label', 'Safe zones');
  $('#newBtn').innerHTML = sico('add_box') + 'Start a new video'; $('#scriptBtn').innerHTML = sico('script') + 'Start from a video script'; $('#keysBtn').innerHTML = sico('keyboard'); $('#empty').querySelectorAll('[data-pdf]').forEach(b => { b.innerHTML = ico('image') + 'From a PDF'; }); $('#empty').querySelectorAll('[data-hf]').forEach(b => { b.innerHTML = ico('movie') + 'Higgsfield'; });
  $('#emptyUp').addEventListener('click', () => pickFiles('media'));
  // one small dialog for the questions the studio asks (the kit's card; Esc cancels). With `value`
  // it carries a field and answers with the text; without, it answers true. Cancelled, null.
  function ask(title, body, yes, value) {
    const d = $('#ask'), inp = $('#askIn');
    $('#askT').textContent = title; $('#askN').textContent = body; $('#askYes').textContent = yes;
    inp.hidden = value == null; inp.value = value || '';
    return new Promise(res => {
      d.onclose = () => res(d.returnValue === 'yes' ? (value == null ? true : inp.value) : null);
      d.returnValue = ''; d.showModal(); if (value != null) { inp.focus(); inp.select(); }
    });
  }
  $('#askYes').addEventListener('click', () => $('#ask').close('yes')); $('#askNo').addEventListener('click', () => $('#ask').close(''));
  $('#askIn').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); $('#ask').close('yes'); } });
  // START NEW (2026-11-16): the video being replaced is kept as "the last video" (PREV), so a new
  // one never loses it: the empty timeline offers Reopen the last video. CAS's Make a new one in
  // CASV opens this page with #new=<ad set name>: the same question, and the name is what Send to
  // CAS suggests (P.name). A new video has no P.cas, so its Send to CAS is a new outbox video.
  const PREV = 'provident-video-project-prev';
  const prevOn = () => { let ok = false; try { ok = !!WS.getItem(PREV); } catch (e) {} $('#prevBtn').hidden = $('#prevBtn2').hidden = !ok; };
  async function startNew(name, from, quiet) {
    if (total() && !quiet && !(await ask(from ? 'Start a new video for ' + from + '?' : 'Start a new video?',
      'The timeline and the library are cleared for a new video. This one is kept, with its files: Reopen the last video brings it back' + (P.cas ? '' : ' — it has not been sent to CAS') + '.', 'Start new'))) return false;
    if (total()) { try { WS.setItem(PREV, JSON.stringify(P)); } catch (e) {} }
    mark(); const keep = P.size; P = fresh(); P.size = keep; if (name) P.name = String(name).slice(0, 60); sel = null; T = 0; partnerLoad(); voFresh(); renderAll(); prevOn(); save();
    return true;
  }
  $('#newBtn').addEventListener('click', () => startNew());
  $('#saveBtn').innerHTML = ico('upload') + '<span class="vs-l2">Save</span>'; $('#saveBtn').addEventListener('click', () => driveGo('save'));
  $('#syncBtn').addEventListener('click', () => { if (!['media', 'audio', 'logos'].includes(tab)) tab = 'media'; dsSync(); });
  $('#openDriveBtn').innerHTML = sico('folder') + 'Open from an ad set<s>Google Drive</s>'; $('#openDriveBtn').addEventListener('click', () => { $('#filePop').hidePopover(); driveGo('open'); });
  $('#setBtn').innerHTML = ico('upload') + 'Save to another ad set'; $('#setBtn').addEventListener('click', () => { $('#filePop').hidePopover(); driveGo('pick'); });
  $('#openBtn').innerHTML = sico('folder') + 'Open a project file<s>.casv</s>'; $('#prevBtn2').innerHTML = ico('undo') + 'Reopen the last video'; $('#prevBtn2').addEventListener('click', () => $('#prevBtn').click()); $('#openBtn').addEventListener('click', () => projIn.click()); $('#emptyOpen').addEventListener('click', () => projIn.click());
  $('#scriptBtn').addEventListener('click', () => pickFiles('script')); $('#emptyScript').addEventListener('click', () => pickFiles('script'));
  scriptFill(false);
  $('#prevBtn').addEventListener('click', async () => {
    let old = null; try { old = JSON.parse(WS.getItem(PREV) || 'null'); } catch (e) {}
    if (!old || old.v !== 1) { prevOn(); return; }
    if (total() && !(await ask('Reopen the last video?', 'It swaps places with the video open now, which becomes the last video.', 'Reopen'))) return;
    // THE PAGE STARTS AGAIN WITH IT (2026-12-23): two videos' files together are more than the browser holds when
    // the disk is nearly full, so the two swap places in the working copy and boot reads the reopened one's files.
    toast('Opening the last video…'); loading = true; clearTimeout(saveT);
    const was = WS.getItem(PREV), now = JSON.stringify(P), n0 = total();
    try { WS.setItem(PKEY, was); if (n0) WS.setItem(PREV, now); else WS.removeItem(PREV); await WS.flush(); await DB.idle(); } catch (e) { loading = false; toast('The last video could not be opened. Nothing was changed.'); try { WS.setItem(PKEY, now); WS.setItem(PREV, was); } catch (x) {} return; }
    location.reload();
  });
  prevOn();
  // CAS's Edit in CASV adds &photo=<id>: the ad's photo (parked by the local server in `_inbox/`)
  // goes onto the new video's timeline
  // &back=1 (2026-11-17): CAS's Edit in CASV, like Edit in Photoshop. A fresh canvas — no question,
  // the open video kept as the last one, no wordmark (the video goes BEHIND a CAS design), the
  // library showing only this video's media — and the top button becomes Send back to CAS.
  // &qr=<id> (2026-11-20): the ad set's QR code (CAS's Ad set settings), parked the same way —
  // the new video's QR code starts as it, kept in the project like an uploaded one
  { const m = /^#new=([^&]*)(?:&photo=([a-z0-9]{4,16}))?(?:&qr=([a-z0-9]{4,16}))?(&back=1)?$/.exec(location.hash || '');
    if (m) { history.replaceState(null, '', location.pathname + location.search); let nm = ''; try { nm = decodeURIComponent(m[1]); } catch (e) {}
      setTimeout(async () => {
        const back = !!(m[4] && m[2]);
        if (!(await startNew(nm, nm || 'CAS', back))) return;
        if (m[3]) try {
          const r = await fetch('/api/inbox/photo?id=' + m[3]); if (!r.ok) throw new Error(r.status);
          const u = await new Promise((ok, no) => { const fr = new FileReader(); fr.onload = () => ok(fr.result); fr.onerror = no; r.blob().then(b => fr.readAsDataURL(b), no); });
          mark(); P.brand.qr = { name: (nm ? nm + ' ' : '') + 'QR code', u }; save(); renderAll();
        } catch (e) { toast('The ad set’s QR code from CAS could not be opened (' + e.message + ').'); }
        if (!m[2]) return;
        if (back) { P.casBg = { id: m[2], name: nm, media: [], app: new URLSearchParams(location.search).get('ops') ? 'OPS' : undefined }; P.brand.on = false; save(); renderAll(); }
        try {
          const r = await fetch('/api/inbox/photo?id=' + m[2]); if (!r.ok) throw new Error(r.status);
          await addFiles([new File([await r.blob()], (nm || 'CAS') + ' photo.jpg', { type: 'image/jpeg' })]);
        } catch (e) { toast('The photo from CAS could not be opened (' + e.message + ').'); }
      }, 600); } }
  // a card opens above its button (the shortcuts, the markers)
  const popAt = (pop, btn) => e => {
    const open = e.newState === 'open', r = btn.getBoundingClientRect();
    btn.setAttribute('aria-expanded', open);
    if (open) { pop.style.left = Math.max(12, Math.min(innerWidth - pop.offsetWidth - 12, r.right - pop.offsetWidth)) + 'px'; pop.style.top = Math.max(12, r.top - pop.offsetHeight - 8) + 'px'; }
  };
  $('#keys').addEventListener('toggle', popAt($('#keys'), $('#keysBtn')));
  // THE TOP BAR'S TWO MENUS (2026-11-19 redesign): the video's name opens what used to be three
  // unlabelled icons and the theme switch; Export holds the video and the single frame. The old
  // buttons keep their ids, so their handlers are untouched; a click on a row closes its menu.
  const popUnder = (pop, btn, left) => e => {
    const open = e.newState === 'open', r = btn.getBoundingClientRect();
    btn.setAttribute('aria-expanded', open);
    if (open) { pop.style.left = Math.max(12, Math.min(innerWidth - pop.offsetWidth - 12, left ? r.left : r.right - pop.offsetWidth)) + 'px'; pop.style.top = (r.bottom + 8) + 'px'; }
  };
  $('#fileBtn').insertAdjacentHTML('beforeend', CHEV);
  $('#filePop').addEventListener('toggle', e => { if (e.newState === 'open') $('#nameIn').value = P.name || (P.cas && P.cas.title) || ''; popUnder($('#filePop'), $('#fileBtn'), true)(e); });
  $('#outPop').addEventListener('toggle', popUnder($('#outPop'), $('#outBtn')));
  [$('#filePop'), $('#outPop')].forEach(p => p.addEventListener('click', e => { if (e.target.closest('.vs-mi')) p.hidePopover(); }));
  $('#nameIn').addEventListener('input', e => { P.name = e.target.value.slice(0, 60); if (!P.name) delete P.name; const fn = $('#fileName'); fn.dataset.v = P.name || ''; fn.textContent = P.name || 'Untitled video'; if (P.name) delete $('#fileBtn').dataset.none; else $('#fileBtn').dataset.none = '1'; save(); });
  $('#nameIn').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); $('#filePop').hidePopover(); } e.stopPropagation(); });
  // shortcuts from the right rail's empty state and the Audio tab into the other rail
  document.addEventListener('click', e => {
    let el;
    if ((el = e.target.closest('[data-ltab]'))) { const b = document.querySelector('[data-tab="' + el.dataset.ltab + '"]'); if (b) b.click(); }
    else if (e.target.closest('[data-hf]')) hfOpen();
    else if (e.target.closest('[data-pdf]')) pxOpen();
    else if (e.target.closest('[data-cm]')) cmStart();
    else if (e.target.closest('[data-cmx]')) { cmStop(); renderLib(); }
    else if (e.target.closest('[data-cmopen]')) { const m = media[e.target.closest('[data-cmopen]').dataset.cmopen]; if (m && m.cm) window.open(m.cm, '_blank', 'noopener'); }
    else if (e.target.closest('[data-cmup]')) { const id = e.target.closest('[data-cmup]').dataset.cmup; if (media[id] && media[id].cm) cmStart(media[id].cm, id); }
    else if ((el = e.target.closest('[data-go2]'))) { if (el.dataset.go2 === 'doc' && brOut()) brShow(true); else { rtab = el.dataset.go2; renderInspector(); } }
    else if ((el = e.target.closest('[data-mk]'))) { gtab = el.dataset.mk; rtab = 'gen'; document.body.dataset.pane = 'edit'; paintPane(); renderInspector(); }
  });
  $('#mkBtn').innerHTML = sico('flag') + '<span>Markers</span>'; $('#mkBtn').setAttribute('aria-label', 'Markers');
  const lenBtn = $('#lenBtn');
  const lenPaint = () => { lenBtn.setAttribute('aria-pressed', LENS); if (LENS) lenBtn.dataset.on = '1'; else delete lenBtn.dataset.on; };
  lenBtn.innerHTML = sico('timer') + '<span>Lengths</span>'; lenPaint();
  $('#trimBtn').innerHTML = sico('trim') + '<span>Trim</span>'; $('#trimBtn').addEventListener('click', () => setTrim(!TRIM));
  const ripBtn = $('#ripBtn');
  const ripPaint = () => { ripBtn.setAttribute('aria-pressed', RIPPLE); if (RIPPLE) ripBtn.dataset.on = '1'; else delete ripBtn.dataset.on; };
  ripBtn.innerHTML = sico('ripple') + '<span>Ripple</span>'; ripPaint();
  ripBtn.addEventListener('click', () => { RIPPLE = !RIPPLE; try { localStorage.setItem(RIPKEY, RIPPLE ? '1' : '0'); } catch (e) {} ripPaint(); toast(RIPPLE ? 'Ripple on: what follows moves with a trim or delete.' : 'Ripple off: only the piece you edit changes.'); });
  lenBtn.addEventListener('click', () => { LENS = !LENS; try { localStorage.setItem(LENKEY, LENS ? '1' : '0'); } catch (e) {} lenPaint(); renderTimeline(); });
  $('#mkPop').addEventListener('toggle', e => { if (e.newState === 'open') mkPaint(); popAt($('#mkPop'), $('#mkBtn'))(e); });
  $('#mkPop').addEventListener('click', e => {
    const b = e.target.closest('[data-mk]'); if (!b) return;
    const v = b.dataset.v; MK[b.dataset.mk] = v === 'true' ? true : v === 'false' ? false : v;
    try { localStorage.setItem(MKEY, JSON.stringify(MK)); } catch (x) {}
    renderTimeline(); mkPaint();
  });
  $('#mseg').addEventListener('click', e => { const b = e.target.closest('[data-pane]'); if (b) { document.body.dataset.pane = b.dataset.pane; paintPane(); } });
  paintPane();
  $('#safeBtn').addEventListener('click', () => { showSafe = !showSafe; $('#safeBtn').setAttribute('aria-pressed', showSafe); if (showSafe) guideShow(); else guideHide(); });
  $('#zoIc').innerHTML = ico('zoom_out'); $('#ziIc').innerHTML = ico('zoom_in');
  $('#frameBtn').innerHTML = ico('photo_camera') + 'Save this frame<s>PNG</s>'; $('#exportBtn').innerHTML = ico('download') + 'Export the video<s>MP4</s>'; $('#outBtn').innerHTML = ico('download') + '<span class="vs-l2">Export</span>' + CHEV;
  function paintTheme() {
    const light = document.documentElement.dataset.theme === 'light'; $('#themeBtn').innerHTML = ico(light ? 'dark_mode' : 'light_mode') + (light ? 'Switch to the dark theme' : 'Switch to the light theme');
    const tc = document.querySelector('meta[name="theme-color"]'), app = getComputedStyle(document.documentElement).getPropertyValue('--ps-app').trim();
    if (tc && app) tc.content = app;   // the app window's title bar takes the chrome's ground
  }
  // Chrome web app (casv-manifest.json). Chrome offers the install once the page qualifies; the
  // menu item shows only then, and never inside the installed window.
  let installEvt = null;
  const paintInstall = () => { $('#installBtn').hidden = !installEvt || matchMedia('(display-mode: standalone)').matches; };
  $('#installBtn').innerHTML = ico('install_desktop') + 'Install CASV as an app<s>Chrome</s>';
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; paintInstall(); });
  addEventListener('appinstalled', () => { installEvt = null; paintInstall(); toast('CASV is installed. Open it from the Dock, Launchpad or Spotlight.'); });
  $('#installBtn').addEventListener('click', async () => {
    if (!installEvt) return; const e = installEvt; installEvt = null; paintInstall();
    try { await e.prompt(); } catch (_) {}
  });
  if (localStorage.getItem(TKEY) === 'light') document.documentElement.dataset.theme = 'light';
  $('#themeBtn').addEventListener('click', () => {
    const r = document.documentElement; if (r.dataset.theme === 'light') delete r.dataset.theme; else r.dataset.theme = 'light';
    localStorage.setItem(TKEY, r.dataset.theme || 'dark'); paintTheme(); renderTimeline();   // the waveforms take the theme's tint
  });
  $('#sizeSeg').addEventListener('click', e => { const b = e.target.closest('[data-size]'); if (b && b.dataset.size !== P.size) { mark(); P.size = b.dataset.size; pTint = null; fitCanvas(); renderAll(); } });
  $('#undoBtn').addEventListener('click', () => restore(undo, redo)); $('#redoBtn').addEventListener('click', () => restore(redo, undo));
  $('#splitBtn').addEventListener('click', split); $('#delBtn').addEventListener('click', del); $('#dupBtn').addEventListener('click', dup);
  // THE WORKFLOW PAGES (2026-12-01): Script · Media · Generate · Edit over one project, kept per
  // computer. Only built pages can be opened; the others are disabled in the bar until they exist.
  const PGKEY = 'provident-video-page', PG_ORDER = ['script', 'media', 'gen', 'edit'], PG_BUILT = { script: 1, media: 1, gen: 1, edit: 1 };
  function setPage(p) {
    if (!PG_BUILT[p]) return; if (p !== 'gen') preShut();
    if (p !== 'edit' && matchMedia('(max-width:860px)').matches) p = 'edit';   // phones keep the one screen for now
    document.documentElement.dataset.page = p;
    if (p === 'gen') { rtab = 'sel'; if (playing) pause(); if (!barSel()) { const c = P.clips.find(gpPhoto) || (sel && sel.kind === 'clip' && find(sel)) || P.clips.find(c => c.genDone); if (c) sel = { kind: 'clip', id: c.id }; } }
    // Script and Media open Edit's screen on their own panels until they get pages of their own
    else if (p === 'script') { tab = 'text'; if (sel && sel.kind !== 'text' && sel.kind !== 'audio') sel = null; if (!sel) rtab = 'gen'; } else if (p === 'media') { if (playing) pause(); }
    $('#pgBar').querySelectorAll('[data-page]').forEach(b => { if (b.dataset.page === p) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
    try { localStorage.setItem(PGKEY, p); } catch (e) {}
    if (p !== 'gen') fitCanvas(); renderAll();
  }
  $('#pgBar').addEventListener('click', e => { const b = e.target.closest('[data-page]'); if (b && !b.disabled) setPage(b.dataset.page); });
  document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('[data-pgnext]'); if (b) setPage(b.dataset.pgnext); });
  function stepPage(d) {                 // ⌘→ follows the page's Next button; ⌘← goes back one stage
    const cur = document.documentElement.dataset.page, n = d > 0 ? pgNext(cur) : null;
    const t = d > 0 ? (n && n[0]) : PG_ORDER[PG_ORDER.indexOf(cur) - 1]; if (t) setPage(t);
  }
  // PICTURE ONLY (2026-12-08, critique P1): F, or the button in the transport, folds the timeline and its bar away
  let FOCUS = false;
  function setFocus(on) {
    FOCUS = !!on; const r = document.documentElement; if (FOCUS) r.dataset.focus = '1'; else delete r.dataset.focus;
    $('#focusBtn').setAttribute('aria-pressed', FOCUS); fitCanvas(); renderTimeline();
  }
  $('#focusBtn').innerHTML = sico('focus'); $('#focusBtn').addEventListener('click', () => setFocus(!FOCUS));
  { let p0 = 'edit'; try { p0 = localStorage.getItem(PGKEY) || 'edit'; } catch (e) {} setPage(PG_BUILT[p0] ? p0 : 'edit'); }
  $('#homeBtn').addEventListener('click', () => { seek(0); tl.scrollLeft = 0; });
  $('#playBtn').addEventListener('click', () => (playing ? pause() : play()));
  $('#previewBtn2').innerHTML = ico('visibility') + '<span class="vs-l">Preview</span>'; $('#previewBtn2').addEventListener('click', pvOpen);
  $('#exportBtn').addEventListener('click', async () => { needsOk.both = 0; if (await needsOk()) exportVideo(); }); $('#sendBtn').innerHTML = ico('send') + '<span class="vs-l2">Send to CAS</span>'; $('#sendBtn').addEventListener('click', async () => { needsOk.both = !P.casBg; if (await needsOk()) (P.casBg ? sendBack() : sendToCas()); }); $('#frameBtn').addEventListener('click', saveFrame);
  $('#zoom').addEventListener('input', e => { pps = +e.target.value; renderTimeline(); });
  // THE TIMELINE CAN BE PULLED TALLER (2026-11-13, by request): drag the top edge of its bar, or
  // focus it and use the arrow keys; double-click puts it back. Kept per computer.
  // A vertical monitor keeps its own height: its timeline runs the full width under the picture.
  const TPT = matchMedia('(orientation:portrait) and (min-width:1025px)'), HKEY = () => 'provident-video-tlh' + (TPT.matches ? '-pt' : ''), rz = $('#tlRz');
  function setTlh(px, keep) {
    const root = document.documentElement;
    if (px == null) { root.style.removeProperty('--vs-tlh'); try { localStorage.removeItem(HKEY()); } catch (e) {} }
    else {
      px = Math.round(clamp(px, 120, Math.max(160, innerHeight - 56 - 48 - 40 - 190)));
      root.style.setProperty('--vs-tlh', px + 'px'); if (keep) { try { localStorage.setItem(HKEY(), px); } catch (e) {} }
    }
    fitCanvas(); renderTimeline();
  }
  const tlh0 = () => { const h0 = parseFloat(localStorage.getItem(HKEY())); if (h0 > 0) setTlh(h0); };
  tlh0(); TPT.addEventListener('change', () => { document.documentElement.style.removeProperty('--vs-tlh'); tlh0(); fitCanvas(); renderTimeline(); });
  let rzD = null;
  rz.addEventListener('pointerdown', e => { if (e.button) return; rzD = { y: e.clientY, h: tl.offsetHeight }; rz.setPointerCapture(e.pointerId); rz.dataset.on = '1'; e.preventDefault(); });
  rz.addEventListener('pointermove', e => { if (rzD) setTlh(rzD.h + (rzD.y - e.clientY), true); });
  const rzEnd = () => { rzD = null; delete rz.dataset.on; };
  rz.addEventListener('pointerup', rzEnd); rz.addEventListener('pointercancel', rzEnd);
  rz.addEventListener('dblclick', () => setTlh(null));
  rz.addEventListener('keydown', e => { if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); e.stopPropagation(); setTlh(tl.offsetHeight + (e.key === 'ArrowUp' ? 24 : -24), true); } });
  window.addEventListener('resize', () => { const h = parseFloat(document.documentElement.style.getPropertyValue('--vs-tlh')); if (h > 0) setTlh(h); else { fitCanvas(); renderTimeline(); } });
  // THE LIBRARY'S WIDTH IS THE USER'S (2026-11-17, by request): drag the rail's right edge. Kept
  // per browser; double-click puts the default back; the arrow keys move it while it has focus.
  const WKEY = 'provident-video-libw', lz = $('#libRz'), railL = document.querySelector('.vs-rail.l');
  function setLibW(px, keep) {
    const root = document.documentElement;
    if (px == null) { root.style.removeProperty('--vs-lw'); try { localStorage.removeItem(WKEY); } catch (e) {} }
    else {
      px = Math.round(clamp(px, 220, Math.max(240, Math.min(640, innerWidth - 332 - 380))));
      root.style.setProperty('--vs-lw', px + 'px'); if (keep) { try { localStorage.setItem(WKEY, px); } catch (e) {} }
    }
    fitCanvas();
  }
  { const w0 = parseFloat(localStorage.getItem(WKEY)); if (w0 > 0) setLibW(w0); }
  let lzD = null;
  lz.addEventListener('pointerdown', e => { if (e.button) return; lzD = { x: e.clientX, w: railL.offsetWidth }; lz.setPointerCapture(e.pointerId); lz.dataset.on = '1'; e.preventDefault(); });
  lz.addEventListener('pointermove', e => { if (lzD) setLibW(lzD.w + (e.clientX - lzD.x), true); });
  const lzEnd = () => { lzD = null; delete lz.dataset.on; };
  lz.addEventListener('pointerup', lzEnd); lz.addEventListener('pointercancel', lzEnd);
  lz.addEventListener('dblclick', () => setLibW(null));
  lz.addEventListener('keydown', e => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); e.stopPropagation(); setLibW(railL.offsetWidth + (e.key === 'ArrowRight' ? 24 : -24), true); } });
  window.addEventListener('resize', () => { const w = parseFloat(document.documentElement.style.getPropertyValue('--vs-lw')); if (w > 0) setLibW(w); });
  document.addEventListener('keydown', e => {
    if (exporting || $('#ask').open) return;
    if (document.querySelector('.gf-ov')) return;                 // Extend photo's editor is a modal with its own keys
    if (HFL.open) { if (e.key === 'Escape') hfClose(); return; }
    if (PX.open) { if (e.key === 'Escape') pxClose(); return; }
    if (TK.id) { if (e.key === 'Escape') tkClose(); return; }   // the take pop-up is a modal too   // the library is a modal: no timeline shortcut reaches under it
    const tg = e.target, typing = tg.matches && tg.matches('input:not([type=range]),textarea,select');
    const mod = e.metaKey || e.ctrlKey;
    if (mod && e.key.toLowerCase() === 'z' && !typing) { e.preventDefault(); e.shiftKey ? restore(redo, undo) : restore(undo, redo); return; }
    if (mod && e.key.toLowerCase() === 'd') { e.preventDefault(); dup(); return; }
    if (mod && !typing && !e.shiftKey && !e.altKey && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) { e.preventDefault(); stepPage(e.key === 'ArrowRight' ? 1 : -1); return; }
    if (typing || mod) return;
    if (/^[1-4]$/.test(e.key) && !e.altKey) { setPage(PG_ORDER[+e.key - 1]); return; }
    if (gpOn() || mpOn()) return;                                // Generate and Media have no timeline: no cut, delete or play from the keys
    if (e.code === 'Space') { e.preventDefault(); playing ? pause() : play(); }
    else if (e.key.toLowerCase() === 's') split();
    else if (e.key.toLowerCase() === 't' && !e.altKey) setTrim(!TRIM);
    else if (e.key.toLowerCase() === 'l' && !e.altKey) shuttle(1);
    else if (e.key.toLowerCase() === 'j' && !e.altKey) shuttle(-1);
    else if (e.key.toLowerCase() === 'k' && !e.altKey) { kHeld = true; if (playing || REV) pause(); }
    else if (e.key.toLowerCase() === 'i' && !e.altKey) trimTo('in');
    else if (e.key.toLowerCase() === 'o' && !e.altKey) trimTo('out');
    else if (e.key.toLowerCase() === 'a' && !e.altKey) { if (TRIM) setTrim(false); }
    else if (e.key === 'R' && e.shiftKey) $('#ripBtn').click();
    else if (e.key.toLowerCase() === 'f' && !e.altKey && !e.shiftKey) setFocus(!FOCUS);
    else if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); del(); }
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); if (playing) pause(); seek(T + (e.key === 'ArrowLeft' ? -1 : 1) * (e.shiftKey ? 1 : 1 / 30)); landOn(); }
    else if (e.key === 'Home') seek(0);
    else if (e.key === 'Escape' && pvOn) pvClose();
    else if (e.key === 'Escape' && brOpen && brOut()) brShow(false);
    else if (e.key === 'Escape' && sel) { sel = null; renderAll(); }
  });
  document.addEventListener('keyup', e => { if (e.key && e.key.toLowerCase() === 'k') kHeld = false; });
  window.addEventListener('blur', () => { kHeld = false; });
  // files dropped anywhere on the page
  const stage = $('#cvw');
  document.addEventListener('dragover', e => { if (e.dataTransfer && Array.from(e.dataTransfer.types).indexOf('Files') >= 0) e.preventDefault(); });
  let dragN = 0;
  const hasFiles = e => e.dataTransfer && Array.from(e.dataTransfer.types).indexOf('Files') >= 0;
  document.addEventListener('dragenter', e => { if (hasFiles(e)) { dragN++; document.body.dataset.drag = '1'; } });
  document.addEventListener('dragleave', e => { if (hasFiles(e) && --dragN <= 0) { dragN = 0; delete document.body.dataset.drag; } });
  // FROM FINDER ONTO THE TIMELINE (2026-11-26, by request). While files are dragged over the
  // timeline, the track they will land on lights and a marker shows where: a photo over the
  // Graphics track becomes a graphic at that moment, anywhere else on the timeline a clip on the
  // Video track, between the two clips nearest the pointer; a video always goes to Video; a sound
  // to Music, or to Sound when it is over the Sound track. The file type is known while dragging
  // (DataTransfer.items), the files themselves only on drop.
  function dropKind(dt) {
    const it = Array.from(dt.items || []).filter(i => i.kind === 'file'), t = it.map(i => i.type || '');
    if (t.some(x => x.startsWith('video'))) return 'video';
    if (t.some(x => x.startsWith('image'))) return 'image';
    if (t.some(x => x.startsWith('audio'))) return 'audio';
    return it.length ? 'video' : '';          // a .mov often reports no type
  }
  function dropPlan(e) { return planFor(dropKind(e.dataTransfer), e.target, e); }
  function planFor(kind, target, e) {
    if (!kind) return null;
    if (kind === 'logo') kind = 'image';
    const row = target && target.closest && target.closest('.vs-trk'), over = row && row.dataset.trk;
    const t = Math.max(0, xToT(e));
    if ((kind === 'image' || kind === 'video') && over === 'logo' && P.clips.length) return { trk: 'logo', t: snapT(t) };
    if (kind === 'audio') return { trk: over === 'sfx' ? 'sfx' : 'music', t: over === 'sfx' || over === 'music' ? snapT(t) : 0 };
    const st = clipStarts().concat([videoEnd()]); let i = 0, bd = 1e9;   // the gap nearest the pointer
    st.forEach((v, k) => { const d = Math.abs(v - t); if (d < bd) { bd = d; i = k; } });
    return { trk: 'clip', i, t: st[i] || 0 };
  }
  let dropMk = null;
  function dropPaint(pl) {
    tlin.querySelectorAll('.vs-trk[data-drop]').forEach(r => delete r.dataset.drop);
    if (!pl) { if (dropMk) { dropMk.remove(); dropMk = null; } return; }
    const row = tlin.querySelector('.vs-trk[data-trk="' + pl.trk + '"]'); if (!row) return;
    row.dataset.drop = '1';
    if (!dropMk) { dropMk = document.createElement('i'); dropMk.className = 'vs-dropmk'; }
    if (dropMk.parentNode !== row) row.appendChild(dropMk);
    dropMk.dataset.k = pl.trk === 'clip' && !pl.w ? 'gap' : 'at';
    dropMk.style.left = (LBL + pl.t * pps) + 'px';
    dropMk.style.width = pl.w ? Math.max(6, pl.w * pps) + 'px' : pl.trk === 'clip' ? '' : Math.max(24, (pl.trk === 'logo' ? 3 : 4) * pps) + 'px';
  }
  // FROM THE LIBRARY ONTO THE TIMELINE (2026-11-26, by request: "let me drag the video on the
  // motion graphics section"). Any tile can be dragged (pointer events, never native DnD) onto a
  // track; the same light and marker as a Finder drop show where it lands: a photo or video over
  // Motion graphics becomes a motion graphic there, over anything else a clip in the nearest gap
  // on Video; a sound goes to Music, or Sound. A tile clicked without moving still adds as before.
  let lDrag = null, lGhost = null, lSwallow = false;
  // INSERT, OVERWRITE, REPLACE (2026-12-08, pro edit tools). A photo or video dragged from the library
  // onto the Video track: a plain drop INSERTS (at the cut nearest the pointer when one is within reach,
  // otherwise the clip under the pointer is cut there and the new one goes between), and what follows
  // moves later (Ripple carries the other tracks too); hold ⌘ to OVERWRITE (the new clip covers that
  // stretch of the track from the pointer on, the video keeps its length unless it runs past the end);
  // hold ⌥ to REPLACE the clip under the pointer (same slot, same length when the file is long enough,
  // the transition kept). The marker and a tag by the pointer show which.
  const DROP_WORD = { ins: 'Insert', over: 'Overwrite', rep: 'Replace' };
  function newLen(mid) { const m = media[mid]; return m ? (m.kind === 'image' ? 3 : m.dur) : 0; }
  function vPlan(mid, e) {
    const mode = e.metaKey || e.ctrlKey ? 'over' : e.altKey ? 'rep' : 'ins';
    const st = clipStarts(), end = videoEnd(), cuts = st.concat([end]);
    let t = Math.max(0, xToT(e)); if (Math.abs(T - t) * pps <= 14) t = T; else t = Math.round(t * 30) / 30;
    let ci = 0, cd = 1e9; cuts.forEach((v, k) => { const d = Math.abs(v - t); if (d < cd) { cd = d; ci = k; } });
    const near = cd * pps <= 16, a = clipAt(Math.min(t, end - 1e-3));
    if (mode === 'rep' && a && t < end) return { trk: 'clip', mode, i: a.i, t: a.start, w: clipLen(a.c) };
    if (mode === 'over') { const at = near || t >= end ? cuts[ci] : t; return { trk: 'clip', mode, t: Math.min(at, end), w: newLen(mid) }; }
    if (near || !a || t >= end) return { trk: 'clip', mode: 'ins', i: ci, t: cuts[ci] };
    return { trk: 'clip', mode: 'ins', i: a.i, t, split: true };
  }
  function cutClipAt(t) {                  // the clip under t becomes two at t; returns the index that starts at t
    const st = clipStarts(), a = clipAt(t);
    if (!a || t - a.start < 1e-3 || a.start + clipLen(a.c) - t < 1e-3) { const k = st.findIndex(v => Math.abs(v - t) < 1e-3); return k < 0 ? P.clips.length : k; }
    const c = a.c, m = media[c.mid] || {}; rampPin(c); const nb = Object.assign({}, c, { id: uid() });
    if (m.kind === 'video') { nb.in = fileAt(c, t - a.start); c.out = nb.in; } else { nb.in = 0; nb.out = (c.out - c.in) - (t - a.start); c.out = c.in + (t - a.start); }
    delete nb.tr; delete nb.trD; delete nb.trDir;
    P.clips.splice(a.i + 1, 0, nb); return a.i + 1;
  }
  function placeClip(mid, pl) {
    addClip(mid, true); const c = P.clips.pop(), len = clipLen(c);
    if (pl.mode === 'rep') {
      const old = P.clips[pl.i], slot = clipLen(old), oldEnd = clipEndOf(old.id), m = media[mid];
      c.out = m.kind === 'image' ? slot : Math.min(m.dur, slot);
      if (old.tr) { c.tr = old.tr; c.trD = old.trD; if (old.trDir) c.trDir = old.trDir; }
      const plan = RIPPLE && clipLen(c) < slot - 1e-3 ? ripPlan(oldEnd, null) : null;
      P.clips[pl.i] = c; if (plan) ripApply(plan, clipLen(c) - slot);
    } else if (pl.mode === 'over') {
      const a0 = pl.t, b0 = pl.t + len, i0 = cutClipAt(a0); cutClipAt(b0);
      const st = clipStarts(); let n = 0; for (let k = i0; k < P.clips.length && st[k] < b0 - 1e-3; k++) n++;
      P.clips.splice(i0, n, c);
    } else {
      const plan = RIPPLE ? ripPlan(pl.t, null) : null;
      const i = pl.split ? cutClipAt(pl.t) : Math.min(pl.i, P.clips.length);
      P.clips.splice(i, 0, c); if (plan) ripApply(plan, len);
    }
    sel = { kind: 'clip', id: c.id };
  }
  function placeMid(mid, pl) {
    const m = media[mid]; if (!m || !pl) return;
    mark(); const keep = T;
    if (m.kind === 'audio') { T = pl.t; addAudio(mid, pl.trk === 'sfx' ? 'sfx' : 'music', true); T = keep; const a = P.audio[P.audio.length - 1]; if (a && a.mid === mid) a.at = pl.t; }
    else if (pl.trk === 'logo') { T = pl.t; addLogo(mid, true); T = keep; const l = P.logos[P.logos.length - 1]; if (l && l.mid === mid) l.at = pl.t; }
    else if (pl.mode) placeClip(mid, pl);
    else { addClip(mid, true); const c = P.clips.pop(); P.clips.splice(Math.min(pl.i, P.clips.length), 0, c); }
    renderAll();
  }
  function lPlan(e) {
    const over = document.elementFromPoint(e.clientX, e.clientY), m = media[lDrag.mid];
    lDrag.pl = over && tl.contains(over) ? planFor(m.kind, over, e) : null;
    if (lDrag.pl && m.kind === 'audio' && lDrag.pl.trk === 'music' && !(over.closest('.vs-trk') || {}).dataset) lDrag.pl = null;
    if (lDrag.pl && lDrag.pl.trk === 'clip' && P.clips.length) lDrag.pl = vPlan(lDrag.mid, e);
    dropPaint(lDrag.pl); tmPaint(e, lDrag.pl && lDrag.pl.mode ? DROP_WORD[lDrag.pl.mode] : null);
    return over;
  }
  $('#lib').addEventListener('pointerdown', e => {
    if (e.button || e.target.closest('[data-star],[data-more],input,select')) return;
    const t = e.target.closest('[data-addclip],[data-addlogo],[data-addaudio]'); if (!t) return;
    const mid = t.dataset.addclip || t.dataset.addlogo || t.dataset.addaudio; if (!media[mid]) return;
    lDrag = { mid, x0: e.clientX, y0: e.clientY, on: false, pl: null };
  });
  window.addEventListener('pointermove', e => {
    if (!lDrag) return;
    if (!lDrag.on) {
      if (Math.hypot(e.clientX - lDrag.x0, e.clientY - lDrag.y0) < 6) return;
      lDrag.on = true; const m = media[lDrag.mid];
      lGhost = document.createElement('i'); lGhost.className = 'vs-lghost'; lGhost.style.backgroundImage = "url('" + (m.poster || m.url) + "')"; document.body.appendChild(lGhost);
      document.body.dataset.ldrag = '1'; if (playing) pause();
    }
    lGhost.style.transform = 'translate(' + (e.clientX + 10) + 'px,' + (e.clientY + 10) + 'px)';
    lDrag.e = { clientX: e.clientX, clientY: e.clientY };
    const over = lPlan(e);
    if (over && tl.contains(over)) { const r = tl.getBoundingClientRect(); if (e.clientX > r.right - 30) tl.scrollLeft += 12; else if (e.clientX < r.left + LBL + 20) tl.scrollLeft -= 12; }
  });
  const lEnd = place => {
    if (!lDrag) return;
    const d = lDrag; lDrag = null;
    if (!d.on) return;
    lSwallow = true; setTimeout(() => { lSwallow = false; }, 0);
    if (lGhost) { lGhost.remove(); lGhost = null; } delete document.body.dataset.ldrag; dropPaint(null); tmPaint(null);
    if (place && d.pl) placeMid(d.mid, d.pl);
  };
  window.addEventListener('pointerup', () => lEnd(true));
  window.addEventListener('pointercancel', () => lEnd(false));
  window.addEventListener('keydown', e => { if (e.key === 'Escape' && lDrag && lDrag.on) lEnd(false); });
  ['keydown', 'keyup'].forEach(k => window.addEventListener(k, e => {     // ⌘ or ⌥ pressed or let go mid-drag: the mode follows
    if (lDrag && lDrag.on && lDrag.e && /^(Meta|Control|Alt)$/.test(e.key)) lPlan(Object.assign({}, lDrag.e, { metaKey: e.metaKey, ctrlKey: e.ctrlKey, altKey: e.altKey }));
  }));
  $('#lib').addEventListener('click', e => { if (lSwallow) { e.stopPropagation(); e.preventDefault(); } }, true);
  tl.addEventListener('dragover', e => { if (!hasFiles(e)) return; e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; dropPaint(dropPlan(e)); });
  tl.addEventListener('dragleave', e => { if (!tl.contains(e.relatedTarget)) dropPaint(null); });
  document.addEventListener('drop', e => {
    dragN = 0; delete document.body.dataset.drag;
    const pl = tl.contains(e.target) && e.dataTransfer ? dropPlan(e) : null; dropPaint(null);
    if (!e.dataTransfer || !e.dataTransfer.files.length) return;
    e.preventDefault();
    { const pf = Array.from(e.dataTransfer.files).find(isCasv); if (pf) { openProject(pf); return; } }
    if (pl) { addFiles(e.dataTransfer.files, 'place', pl); return; }
    addFiles(e.dataTransfer.files, stage.contains(e.target) ? 'stage' : (tab === 'logos' ? 'logo' : tab));
  });

  // ── boot ─────────────────────────────────────────────────────────────────────────────
  (async function boot() {
    paintTheme(); paintTransport(); fitCanvas(); partnerLoad(); renderAll();
    // ONLY WHAT THIS VIDEO NEEDS (2026-12-23): every video's files used to be read into the browser here (341 files,
    // 2.4 GB, for a video with 54), until it had no room and clips came up blank. Now the open video's files are known
    // by their facts, the timeline's bytes are read below, and the rest when they are used (need, above). A file with
    // no size, length or poster yet is read here once, to find them.
    const now = JSON.stringify(P), mine = P.id ? m => !m.pid || m.pid === P.id || now.indexOf('"' + m.id + '"') >= 0 : null, recs = [];
    const known = m => m.kind === 'audio' ? m.dur : m.kind === 'video' ? m.dur && m.poster : m.w && m.h && m.poster;
    if (!DB.facts) recs.push(...((await DB.all()) || []));
    else for (const m of await DB.facts(mine)) {
      if (!known(m)) { try { const b = await DB.bytes(m); if (!b) continue; m.blob = DB._up[m.id] = b; delete m.type; } catch (e) { if (now.indexOf('"' + m.id + '"') >= 0) DB.bad = true; continue; } }
      recs.push(m);
    }
    // The helper did not answer: the clips whose files are missing are NOT dropped, and nothing is saved over them
    if (DB.bad) { loading = true; clearTimeout(saveT); const say = () => { if (DB.bad) toast('The media on this Mac could not be read, so some clips look empty. Nothing was changed. Reload the page to try again.'); }; say(); setInterval(say, 12000); }
    if (WS.ok && !DB.bad) {
      try {
        const dbs = indexedDB.databases ? await indexedDB.databases() : [];
        if (dbs.some(d => d.name === 'provident-video')) {
          const have = {}; recs.forEach(r => { have[r.id] = 1; });
          let fail = false;
          for (const r of await IDB.all()) if (r && r.blob && !have[r.id]) { try { await DB.putStrict(r); recs.push(r); } catch (e) { fail = true; } }
          if (!fail) { try { (await IDB.open()).close(); } catch (e) {} indexedDB.deleteDatabase('provident-video'); }
        }
      } catch (e) {}
    }
    for (const r of recs) { try { if (r.blob) await probe(r); media[r.id] = r; } catch (e) {} }
    const ok = i => !!media[i.mid];
    if (!DB.bad) { P.clips = P.clips.filter(ok); P.audio = P.audio.filter(ok); P.logos = P.logos.filter(ok); }
    // the video's id is what ties its files to it: one that went missing or changed is taken back from
    // the files its own timeline uses, so the library never empties itself
    { const own = Object.values(media).some(m => m.pid && m.pid === P.id), cnt = {};
      [P.clips, P.audio, P.logos].forEach(l => (l || []).forEach(x => { const m = media[x.mid]; if (m && m.pid) cnt[m.pid] = (cnt[m.pid] || 0) + 1; }));
      const top = Object.keys(cnt).sort((a, b) => cnt[b] - cnt[a])[0];
      if ((!P.id || !own) && top) { P.id = top; save(); } else if (!P.id) { P.id = uid() + uid(); save(); } }
    Object.values(media).forEach(m => { if (!m.pid || m._newPoster) { if (!m.pid) m.pid = P.id; delete m._newPoster; DB.put(dbRec(m)); } });
    if (P.drive && P.drive.sig === 'open') { P.drive.sig = driveSig(); save(); }
    driveAsk();   // just opened from its ad set: it is as Drive has it
    if (document.fonts && document.fonts.load) { try { await Promise.all([300, 400, 500].map(w => document.fonts.load(w + " 40px 'Google Sans Flex'"))); } catch (e) {} }
    fitCanvas(); renderAll(); requestAnimationFrame(tick);
    // the timeline's own files, first in line; one that will not come is asked for again, and nothing is lost meanwhile
    const lost = (await Promise.all(usedCold().map(m => need(m).then(() => 0, () => 1)))).reduce((a, b) => a + b, 0);
    if (lost) toast((lost === 1 ? 'One clip has' : lost + ' clips have') + ' not loaded yet. CASV keeps trying, and your edits are saved.');
    setInterval(() => usedCold().forEach(bring), 5000);
    animPoll(); bot.ready = true;
  })();

  // THE BOT'S DOOR (2026-11-19, by request: "give them ability to handover me what they did").
  // The Grok bot's video tools (tools/studio-mcp/video.py on main) drive this page in their own
  // headless Chrome, whose storage is not the user's. Files cross in base64 pieces (push / chunk);
  // the .casv on the bridge's disk is the truth, this page only holds it while a tool runs.
  const botBuf = {}; let botOut = null;
  const b64In = t => { const bin = atob(t), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u; };
  const bnum = (v, d) => (v != null && isFinite(+v) ? +v : d);
  const bpick = (to, from, keys) => { keys.forEach(k => { if (from[k] != null) to[k] = from[k]; }); };
  // THE VOICE AS SPOKEN (2026-11-30, by request: "line up the overlay text on the voice over"). A
  // voiceover piece on the Sound track tells the Assistant what is said when, in timeline seconds:
  // words heard on this Mac (m.words, serve.py /api/listen) or, failing that, its script timed from
  // loudness (capTiming); phrases break at punctuation or a 0.35 s gap; pauses from voiceStops.
  function voiceOf(a) {
    const m = media[a.mid]; if (a.track !== 'sfx' || !m) return undefined;
    const r = a.rate || 1, end = a.in + a.dur * r, tl = ft => +(a.at + (ft - a.in) / r).toFixed(2), inn = ft => ft >= a.in - .05 && ft < end;
    let ws = [], source;
    if (m.words && m.words.length) { ws = m.words.map(x => ({ w: x[2], t0: x[0], t1: x[1] })); source = 'heard'; }
    else { const c = String(a.cap || '').trim() && capTiming(a); if (c) { c.groups.forEach(g => g.ws.forEach(w => ws.push(w))); source = 'script'; } }
    ws = ws.filter(w => inn(w.t0));
    const lines = []; let cur = null;
    ws.forEach((w, i) => {
      if (!cur) cur = { at: tl(w.t0), say: [] };
      cur.say.push(w.w); cur.to = tl(w.t1);
      const nx = ws[i + 1];
      if (!nx || /[.!?…,;:]["')\]]?$/.test(w.w) || nx.t0 - w.t1 >= .35) { lines.push({ at: cur.at, to: cur.to, say: cur.say.join(' ') }); cur = null; }
    });
    const v = { pauses: voiceStops(m).filter(inn).map(tl) };
    if (source) Object.assign(v, { source, lines, words: ws.slice(0, 600).map(w => [tl(w.t0), w.w]) });
    return v;
  }
  // hear each voiceover once on this Mac (free, on device) so the Assistant knows what is said when
  async function listenVoices() {
    const ms = [...new Set(P.audio.filter(a => a.track === 'sfx').map(a => a.mid))].map(id => media[id]).filter(m => m && m.blob && m.words === undefined && !m._heard);
    for (const m of ms) {
      m._heard = 1;
      try {
        const ext = (String(m.name || '').match(/\.([a-z0-9]{2,4})$/i) || [, (m.blob.type || '').indexOf('wav') >= 0 ? 'wav' : (m.blob.type || '').indexOf('mp4') >= 0 || (m.blob.type || '').indexOf('m4a') >= 0 ? 'm4a' : 'mp3'])[1].toLowerCase();
        const res = await fetch('/api/listen?id=' + uid() + '&ext=' + ext, { method: 'PUT', body: m.blob });
        if (!res.ok) continue;
        const j = await res.json(); if (!j.words) continue;
        m.words = j.words.map(x => [x.t, x.e, x.w]); DB.put(dbRec(m));
      } catch (e) {}
    }
  }
  const bot = {
    ready: false,
    push(key, b64) { (botBuf[key] = botBuf[key] || []).push(b64In(b64)); return botBuf[key].length; },
    take(key, type) { const b = new Blob(botBuf[key] || [], { type: type || '' }); delete botBuf[key]; return b; },
    summary() {
      const used = JSON.stringify(P);
      return { name: P.name || '', size: P.size === '1x1' ? '1:1' : '9:16', seconds: +total().toFixed(2),
        clips: P.clips.map(c => { const m = media[c.mid] || {}; return { id: c.id, media: c.mid, name: m.name, kind: m.kind, from: +c.in.toFixed(2), to: +c.out.toFixed(2), speed: Math.round((c.rate || 1) * 100), ramp: c.ramp ? (RAMPS.find(r => r[0] === c.ramp.k) || RAMPS[1])[1] + ' ' + c.ramp.lo + '–' + c.ramp.hi + '%' : undefined, transitionIn: c.tr && c.tr !== 'cut' ? (TRANS.find(t => t[0] === c.tr) || [0, c.tr])[1] : undefined, seconds: +clipLen(c).toFixed(2), fit: c.fit, mute: !!c.mute }; }),
        texts: P.texts.map(t => ({ id: t.id, at: t.at, seconds: t.dur, eyebrow: t.eyebrow, text: plain(t.text), sub: t.sub, size: t.size, pos: t.pos, align: t.align, anim: t.anim, notShown: t.auto && alPlan().held[t.id] ? 'no room with the others on screen' : undefined })),
        audio: P.audio.map(a => ({ id: a.id, media: a.mid, name: (media[a.mid] || {}).name, track: a.track === 'sfx' ? 'sound' : 'music', at: a.at, seconds: a.dur, speed: Math.round((a.rate || 1) * 100), volume: a.vol, voice: voiceOf(a) })),
        wordmark: { on: P.brand.on, align: P.brand.align, vpos: P.brand.vpos, ink: P.brand.ink },
        media: Object.values(media).filter(m => !m.pv && (used.indexOf('"' + m.id + '"') >= 0 || m.bot)).map(m => ({ id: m.id, kind: m.kind, name: m.name, seconds: m.dur ? +m.dur.toFixed(2) : undefined, width: m.w, height: m.h })) };
    },
    start(name, size) {
      P = fresh(); if (size === '1:1' || size === '1x1') P.size = '1x1'; if (name) P.name = String(name).slice(0, 60);
      Object.values(media).forEach(m => { delete m.bot; }); sel = null; T = 0; partnerLoad(); renderAll(); return bot.summary();
    },
    async open(key) {
      const u = await casUnpack(bot.take(key));
      for (const r of u.recs) { await probe(r); media[r.id] = r; r.bot = 1; DB.put(dbRec(r)); }
      P = Object.assign(fresh(), u.head.project); P.brand = Object.assign(fresh().brand, u.head.project.brand); if (!SIZES[P.size]) P.size = '9x16';
      sel = null; T = 0; partnerLoad(); renderAll(); return bot.summary();
    },
    async addMedia(key, name, type, as) {
      const had = new Set(Object.keys(media)), n = P.clips.length;
      await addFiles([new File([bot.take(key, type)], name, { type })], as === 'logo' ? 'logo' : 'media');
      P.clips.length = Math.min(P.clips.length, n);          // nothing lands on the timeline unasked
      const id = Object.keys(media).find(k => !had.has(k)); if (!id) throw new Error('The studio could not read ' + name + '. Video must be MP4 (H.264); photos JPG or PNG; sound MP3, WAV or M4A.');
      const m = media[id]; m.bot = 1; await DB.put(dbRec(m)); sel = null; renderAll();
      return { id, kind: m.kind, name: m.name, seconds: m.dur ? +m.dur.toFixed(2) : undefined, width: m.w, height: m.h };
    },
    edit(ops) {
      const done = [], byId = id => { for (const k of ['clips', 'texts', 'audio']) { const i = P[k].findIndex(x => x.id === id); if (i >= 0) return [k, i]; } throw new Error('Nothing on the timeline has the id ' + id + '.'); };
      const SZ = ['Small', 'Medium', 'Large', 'Jumbo'], inList = (v, l, what) => { if (v != null && l.indexOf(v) < 0) throw new Error(what + ' must be one of: ' + l.join(', ') + '.'); };
      const textSet = (t, o) => {
        inList(o.size, SZ, 'size'); inList(o.pos, ['top', 'centre', 'bottom'], 'pos'); inList(o.align, ['left', 'centre'], 'align'); inList(o.anim, ANIMS.map(a => a[0]), 'anim');
        bpick(t, o, ['size', 'pos', 'align', 'anim']); if (o.pos != null) delete t.hand; ['eyebrow', 'sub'].forEach(k => { if (o[k] != null) t[k] = String(o[k]).slice(0, 200); });
        if (o.text != null) t.text = String(o.text).slice(0, 300); if (o.at != null) t.at = Math.max(0, bnum(o.at, t.at)); if (o.seconds != null) t.dur = clamp(bnum(o.seconds, t.dur), .2, 120);
      };
      const clipSet = (c, o) => {
        const m = media[c.mid];
        if (m.kind === 'image') { if (o.seconds != null) { c.in = 0; c.out = clamp(bnum(o.seconds, 3), .2, 30); } }
        else { if (o.from != null) c.in = clamp(bnum(o.from, 0), 0, Math.max(0, m.dur - .2)); if (o.to != null || o.from != null) c.out = clamp(bnum(o.to, c.out), c.in + .2, m.dur); if (o.speed != null) setRate(c, 'clip', bnum(o.speed, 100) / 100); }
        inList(o.fit, ['fill', 'fit'], 'fit'); bpick(c, o, ['fit']); if (o.mute != null) c.mute = !!o.mute;
      };
      for (const o of ops || []) {
        if (o.op === 'add_clip') {
          const m = media[o.media]; if (!m || (m.kind !== 'video' && m.kind !== 'image')) throw new Error('add_clip: no video or photo has the media id ' + o.media + '.');
          addClip(o.media, true); const c = P.clips.pop(); clipSet(c, o);
          P.clips.splice(o.index == null ? P.clips.length : clamp(o.index | 0, 0, P.clips.length), 0, c); done.push({ op: o.op, id: c.id });
        } else if (o.op === 'add_text') {
          const pre = o.preset || 'headline'; inList(pre, ['headline', 'full', 'caption', 'centre', 'number'], 'preset');
          T = Math.max(0, bnum(o.at, 0)); addText(pre); const t = P.texts[P.texts.length - 1]; if (pre === 'full') { t.eyebrow = ''; t.sub = ''; } textSet(t, o); done.push({ op: o.op, id: t.id });
        } else if (o.op === 'add_audio') {
          const m = media[o.media]; if (!m || m.kind !== 'audio') throw new Error('add_audio: no sound has the media id ' + o.media + '.');
          const track = o.track === 'sound' ? 'sfx' : 'music'; /* the Sound track's key is sfx */ T = Math.max(0, bnum(o.at, 0)); addAudio(o.media, track, true);
          const a = P.audio[P.audio.length - 1]; if (o.volume != null) a.vol = clamp(bnum(o.volume, a.vol), 0, 1); if (o.speed != null) setRate(a, 'audio', bnum(o.speed, 100) / 100); done.push({ op: o.op, id: a.id });
        } else if (o.op === 'set') {
          const w = byId(o.id), it = P[w[0]][w[1]];
          if (w[0] === 'clips') { clipSet(it, o); if (o.index != null) { P.clips.splice(w[1], 1); P.clips.splice(clamp(o.index | 0, 0, P.clips.length), 0, it); } }
          else if (w[0] === 'texts') textSet(it, o);
          else { if (o.at != null) it.at = Math.max(0, bnum(o.at, it.at)); if (o.seconds != null) it.dur = clamp(bnum(o.seconds, it.dur), .2, (media[it.mid] || {}).dur || 600); if (o.volume != null) it.vol = clamp(bnum(o.volume, it.vol), 0, 1); }
          done.push({ op: o.op, id: o.id });
        } else if (o.op === 'remove') { const w = byId(o.id); P[w[0]].splice(w[1], 1); done.push({ op: o.op, id: o.id }); }
        else if (o.op === 'wordmark') {
          inList(o.align, ['left', 'centre'], 'align'); inList(o.vpos, ['top', 'bottom'], 'vpos'); inList(o.ink, ['white', 'navy'], 'ink');
          bpick(P.brand, o, ['align', 'vpos', 'ink']); if (o.on != null) P.brand.on = !!o.on; done.push({ op: o.op });
        } else if (o.op === 'size') { inList(o.size, ['9:16', '1:1'], 'size'); P.size = o.size === '1:1' ? '1x1' : '9x16'; done.push({ op: o.op }); }
        else if (o.op === 'name') { P.name = String(o.name || '').slice(0, 60); done.push({ op: o.op }); }
        else throw new Error('Unknown op ' + o.op + '. Use add_clip, add_text, add_audio, set, remove, wordmark, size or name.');
      }
      sel = null; T = 0; renderAll();
      return { done, project: bot.summary() };
    },
    async pack() { botOut = await casPack(P); return botOut.size; },
    async chunk(i, n) {
      const u = new Uint8Array(await botOut.slice(i, i + n).arrayBuffer()); let t = '';
      for (let k = 0; k < u.length; k += 32768) t += String.fromCharCode.apply(null, u.subarray(k, k + 32768));
      return btoa(t);
    }
  };
  // a small handle for tests and the console
  window.VideoStudio = { get project() { return P; }, get time() { return T; }, media, stats, bot, addFiles, cmDeliver, importScript, parseScript, seek, play, pause, split, total, srt: () => srtText(), draw: () => { sync(); draw(); },
    tidy: alTidy, layout: () => { const p = alPlan(), q = alQr(), B = alBounds(); return { size: P.size, bounds: B, qr: q, at: Object.keys(p.at).reduce((o, k) => { const e = p.at[k]; o[k] = { x: e.x, y: e.y, w: e.w, h: e.h, step: e.step, hand: !!e.hand, zone: e.zone }; return o; }, {}), held: Object.keys(p.held), rest: Object.keys(p.rest), gone: p.gone, cap: p.cap, notes: p.notes }; } };
})();
