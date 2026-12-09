"""CASV's tracking pass (2026-12-08, text motion: tracking).

Follows a flat region of a video clip (a wall, a facade, a floor) from one moment to another and
writes, for every frame, the homography that carries the region's points at the start onto where
they are in that frame. The page glues a text to that surface (perspective) or pins it to the
region's centre (point), and draws it on the canvas, so the preview and the export match.

Run by serve.py (`POST /api/track`) with the OpenCV venv in
~/Library/Application Support/Provident/casv-track (tools/video-dev/casv-track-install.sh):

    python casv-track.py   < {"file": path, "t0": s, "t1": s, "box": [x, y, w, h]}   (source pixels)
                           > {"fps": f, "w": W, "h": H, "frames": [[t, h00..h22], ...], "kept": n}

Method: corners (Shi-Tomasi) inside the box at t0, followed frame to frame with pyramidal
Lucas-Kanade, each point checked by tracking it back (forward-backward error under 1 px); the
homography from the start points to the current ones by RANSAC (3 px). When fewer than 40 % of the
points are left, new corners are found inside where the box is now and mapped back to the start
through the inverse homography. After a cut or a whip pan inside the clip (most points lost at once, or
3 frames without a hold) the text waits for the next sharp frame, starts again where it was laid out and follows the new shot. The box's corners are smoothed over 5 frames and the homography
taken again from them, so the text does not shiver. Frames are tracked at up to 960 px wide.
"""
import json
import sys

import cv2
import numpy as np


def main():
    job = json.load(sys.stdin)
    cap = cv2.VideoCapture(job['file'])
    if not cap.isOpened():
        raise SystemExit(json.dumps({'error': 'The clip could not be opened for tracking.'}))
    fps = cap.get(cv2.CAP_PROP_FPS) or 30.0
    W, H = cap.get(cv2.CAP_PROP_FRAME_WIDTH), cap.get(cv2.CAP_PROP_FRAME_HEIGHT)
    t0, t1 = float(job['t0']), float(job['t1'])
    bx, by, bw, bh = [float(v) for v in job['box']]
    k = min(1.0, 960.0 / max(W, 1))                     # work scale
    S = np.array([[k, 0, 0], [0, k, 0], [0, 0, 1]], float)
    Si = np.linalg.inv(S)

    cap.set(cv2.CAP_PROP_POS_MSEC, max(0.0, t0) * 1000)
    ok, fr = cap.read()
    if not ok:
        raise SystemExit(json.dumps({'error': 'No frame at the start of the text.'}))
    tcur = cap.get(cv2.CAP_PROP_POS_MSEC) / 1000.0 - 1.0 / fps

    def gray(f):
        g = cv2.cvtColor(f, cv2.COLOR_BGR2GRAY)
        return cv2.resize(g, None, fx=k, fy=k, interpolation=cv2.INTER_AREA) if k < 1 else g

    box = np.array([[bx, by], [bx + bw, by], [bx + bw, by + bh], [bx, by + bh]], np.float32) * k
    prev = gray(fr)

    def find(img, quad, grow=1.1):
        c = quad.mean(0)
        q = (quad - c) * grow + c
        mask = np.zeros(img.shape, np.uint8)
        cv2.fillConvexPoly(mask, q.astype(np.int32), 255)
        p = cv2.goodFeaturesToTrack(img, 400, 0.01, 7, mask=mask, blockSize=7)
        return p.reshape(-1, 2) if p is not None else np.zeros((0, 2), np.float32)

    diag = float(np.hypot(bw, bh)) * k

    def sane(Ha, Hb):
        qa = cv2.perspectiveTransform(box.reshape(-1, 1, 2), Ha).reshape(-1, 2)
        qb = cv2.perspectiveTransform(box.reshape(-1, 1, 2), Hb).reshape(-1, 2)
        if not cv2.isContourConvex(qb.astype(np.float32)):
            return False
        aa, ab = abs(cv2.contourArea(qa.astype(np.float32))), abs(cv2.contourArea(qb.astype(np.float32)))
        return np.max(np.linalg.norm(qb - qa, axis=1)) < 0.08 * diag and 0.85 < ab / max(aa, 1) < 1.18

    def anchor(img):                                    # start (again) with the text where it was laid out
        p = find(img, box)
        if len(p) < 8:
            p = find(img, box, 1.6)
        return p.astype(np.float32)

    p0 = anchor(prev)
    if len(p0) < 8:
        raise SystemExit(json.dumps({'error': 'Not enough detail behind the text to track. Move it over a wall or facade with some texture.'}))
    pc = p0.copy()
    n0 = len(p0)
    Hc = np.eye(3)
    out = [(tcur, Hc.copy())]
    seg = [0]                                           # frame index where each shot's track starts
    lk = dict(winSize=(21, 21), maxLevel=4, criteria=(cv2.TERM_CRITERIA_EPS | cv2.TERM_CRITERIA_COUNT, 30, 0.01))
    lost = streak = 0
    want = False
    while tcur < t1 - 1e-3:
        ok, fr = cap.read()
        if not ok:
            break
        tcur = cap.get(cv2.CAP_PROP_POS_MSEC) / 1000.0 - 1.0 / fps
        cur = gray(fr)
        held = True
        if len(pc) >= 4:
            p1, st, _ = cv2.calcOpticalFlowPyrLK(prev, cur, pc, None, **lk)
            pb, st2, _ = cv2.calcOpticalFlowPyrLK(cur, prev, p1, None, **lk)
            good = (st.ravel() == 1) & (st2.ravel() == 1) & (np.linalg.norm(pb - pc, axis=1) < 1.0)
            cut = good.sum() < 0.25 * len(pc)            # most points gone in one step: a cut or a whip pan
            p0, pc = p0[good], p1[good]
        else:
            cut = True
        if len(pc) >= 8 and not cut:
            Hn, inl = cv2.findHomography(p0, pc, cv2.RANSAC, 3.0)
            if Hn is not None and sane(Hc, Hn):
                Hc, held = Hn, False
                keep = inl.ravel() == 1
                if keep.sum() >= 8:
                    p0, pc = p0[keep], pc[keep]
        streak = streak + 1 if held else 0
        lost += held
        # NEW SHOT (2026-12-09, user: "tracking text is really not working"): a clip can hold cuts and
        # whip pans of its own. Holding the last place forever froze the text for the rest of the clip;
        # after a cut (or 3 frames without a hold) the text starts again where it was laid out and
        # follows the new shot from there.
        # It waits for a sharp frame (a whip pan is a run of blurred ones) before it starts again.
        if cut or streak >= 3:
            want = True
        if want:
            q = anchor(cur) if cv2.Laplacian(cur, cv2.CV_64F).var() >= 60 else []
            if len(q) >= 30:
                p0, pc, n0, Hc, streak, want = q, q.copy(), len(q), np.eye(3), 0, False
                seg.append(len(out))
        elif len(pc) < 0.4 * n0:                         # top up inside where the surface is now
            quad = cv2.perspectiveTransform(box.reshape(-1, 1, 2), Hc).reshape(-1, 2)
            q = find(cur, quad)
            if len(q):
                d = np.min(np.linalg.norm(q[:, None] - pc[None], axis=2), axis=1) if len(pc) else np.full(len(q), 99.0)
                q = q[d > 7].astype(np.float32)
                if len(q):
                    back = cv2.perspectiveTransform(q.reshape(-1, 1, 2), np.linalg.inv(Hc)).reshape(-1, 2).astype(np.float32)
                    p0 = np.vstack([p0, back]).astype(np.float32)
                    pc = np.vstack([pc, q]).astype(np.float32)
        out.append((tcur, Hc.copy()))
        prev = cur

    # smooth the box's corners over 5 frames, then the homography again from them (back in source px)
    quads = np.array([cv2.perspectiveTransform(box.reshape(-1, 1, 2), h).reshape(-1, 2) for _, h in out])
    sm = quads.copy()
    ends = seg[1:] + [len(quads)]
    for a0, b0 in zip(seg, ends):                       # smoothed within each shot, never across a cut
        for i in range(a0, b0):
            a, b = max(a0, i - 2), min(b0, i + 3)
            sm[i] = quads[a:b].mean(0)
        sm[a0] = quads[a0]
    hs = [cv2.getPerspectiveTransform(box, q.astype(np.float32)) for q in sm]       # work px, start → now
    extra = {'shots': len(seg)}
    if job.get('stand'):
        st_ = []
        for a0, b0 in zip(seg, ends):
            part, info = stand(hs[a0:b0], box, prev.shape[1], prev.shape[0])
            hs[a0:b0] = part
            st_.append(info['stand'])
        extra['stand'] = st_[0] if len(st_) == 1 else st_
    frames = []
    for (t, _), h in zip(out, hs):
        h = Si @ h @ S
        h = h / h[2, 2]
        frames.append([round(t, 4)] + [round(float(v), 6) for v in h.ravel()])
    json.dump(dict({'fps': fps, 'w': W, 'h': H, 'frames': frames, 'kept': int(len(pc)), 'start': n0, 'lost': lost}, **extra), sys.stdout)


def stand(hs, box, w, h):
    """Standing in the scene (2026-12-08): the tracked surface is taken as the ground the text stands on.
    The camera is solved from it (plane-induced homography → the ground's normal, then each frame's pose by
    planar PnP), an upright card the text's shape is stood on the box's foot line, and each frame answers
    the homography from the flat box to that card as the camera sees it. The focal length is not known:
    the one whose ground normal agrees best across the frames that moved most is taken."""
    def K(f):
        return np.array([[f, 0, w / 2.0], [0, f, h / 2.0], [0, 0, 1]], float)
    gx, gy = np.meshgrid(np.linspace(0, 1, 5), np.linspace(0, 1, 5))
    p0 = (box[0] + gx.reshape(-1, 1) * (box[1] - box[0]) + gy.reshape(-1, 1) * (box[3] - box[0])).astype(np.float32)
    move = [float(np.mean(np.linalg.norm(cv2.perspectiveTransform(p0.reshape(-1, 1, 2), H_).reshape(-1, 2) - p0, axis=1))) for H_ in hs]
    order = np.argsort(move)[::-1]
    picks = [int(i) for i in order[:8] if move[i] > 2.0]
    up_guess = np.array([0.0, 1.0, 0.6]); up_guess /= np.linalg.norm(up_guess)     # ground ahead and below
    best = None
    for c in np.linspace(0.5, 2.0, 16):
        k_ = K(c * max(w, h)); ns = []
        for i in picks:
            n_, Rs, ts, nn = cv2.decomposeHomographyMat(hs[i], k_)
            ok = cv2.filterHomographyDecompByVisibleRefpoints(Rs, nn, p0.reshape(-1, 1, 2), cv2.perspectiveTransform(p0.reshape(-1, 1, 2), hs[i]))
            cand = [nn[j].ravel() for j in (ok.ravel() if ok is not None else range(n_))]
            cand = [v / np.linalg.norm(v) for v in cand if np.linalg.norm(ts[0]) >= 0]
            if cand:
                ns.append(max(cand, key=lambda v: v @ up_guess))
        if len(ns) < 2:
            continue
        m = np.mean(ns, 0); m /= np.linalg.norm(m)
        spread = float(np.mean([np.arccos(np.clip(v @ m, -1, 1)) for v in ns]))
        if best is None or spread < best[0]:
            best = (spread, c, m)
    if best is None or best[0] > 0.35:              # too little camera travel to see the ground's tilt
        c, n = 1.0, up_guess
    else:
        _, c, n = best
    if n[2] < 0:
        n = -n                                         # nᵀX = 1 for points in front of the camera
    # 2026-12-09: with little travel the solve can pick the other answer, a surface facing the camera; the
    # card stood on that was seen edge-on and the text vanished. Ground faces up: anything else takes an
    # ordinary camera, 20° down.
    if n[1] / np.linalg.norm(n) < 0.7:
        n = np.array([0.0, np.cos(np.radians(20)), np.sin(np.radians(20))])
    k_ = K(c * max(w, h)); Ki = np.linalg.inv(k_)
    def onground(px):
        r = Ki @ np.array([px[0], px[1], 1.0]); return r / (n @ r)
    obj = np.array([onground(p) for p in p0], np.float64)
    bl, br = onground(box[3]), onground(box[2])
    wid = float(np.linalg.norm(br - bl)); hgt = wid * float(np.linalg.norm(box[3] - box[0]) / max(1e-6, np.linalg.norm(box[2] - box[3])))
    up = -n / np.linalg.norm(n)
    card = np.array([bl + up * hgt, br + up * hgt, br, bl])     # TL TR BR BL, standing on the foot line
    # the card is the upright plane through the foot line, and its top corners are where the laid-out
    # text's top corners are on it: at the first frame the text is exactly where it was put (2026-12-09)
    m = np.cross(br - bl, n); m /= max(1e-9, np.linalg.norm(m))
    tops = []
    for px in (box[0], box[1]):
        r = Ki @ np.array([px[0], px[1], 1.0]); den = float(m @ r)
        X = r * (float(m @ bl) / den) if abs(den) > 1e-9 else None
        tops.append(X if X is not None and X[2] > 1e-3 and float(n @ X) < 1.0 else None)
    if all(v is not None for v in tops):
        card = np.array([tops[0], tops[1], br, bl])
    out, last = [], None
    for H_ in hs:
        img = cv2.perspectiveTransform(p0.reshape(-1, 1, 2), H_).reshape(-1, 2).astype(np.float64)
        ok, rv, tv = cv2.solvePnP(obj, img, k_, None, flags=cv2.SOLVEPNP_IPPE)
        if ok:
            R = cv2.Rodrigues(rv)[0]; Xc = (R @ card.T).T + tv.ravel()
            if np.all(Xc[:, 2] > 1e-3):
                q = (k_ @ Xc.T).T; q = (q[:, :2] / q[:, 2:]).astype(np.float32)
                last = cv2.getPerspectiveTransform(box, q)
        out.append(last if last is not None else H_)
    return out, {'stand': {'f': round(float(c * max(w, h)) / max(w, h), 3), 'normal': [round(float(v), 4) for v in n], 'spread': round(float(best[0]), 4) if best else None}}


if __name__ == '__main__':
    main()
