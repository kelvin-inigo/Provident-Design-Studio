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
through the inverse homography. The box's corners are smoothed over 5 frames and the homography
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

    p0 = find(prev, box)
    if len(p0) < 8:
        p0 = find(prev, box, 1.6)
    if len(p0) < 8:
        raise SystemExit(json.dumps({'error': 'Not enough detail behind the text to track. Move it over a wall or facade with some texture.'}))
    p0 = p0.astype(np.float32)
    pc = p0.copy()
    n0 = len(p0)
    Hc = np.eye(3)
    out = [(tcur, Hc.copy())]
    lk = dict(winSize=(21, 21), maxLevel=4, criteria=(cv2.TERM_CRITERIA_EPS | cv2.TERM_CRITERIA_COUNT, 30, 0.01))
    lost = 0
    while tcur < t1 - 1e-3:
        ok, fr = cap.read()
        if not ok:
            break
        tcur = cap.get(cv2.CAP_PROP_POS_MSEC) / 1000.0 - 1.0 / fps
        cur = gray(fr)
        if len(pc) >= 4:
            p1, st, _ = cv2.calcOpticalFlowPyrLK(prev, cur, pc, None, **lk)
            pb, st2, _ = cv2.calcOpticalFlowPyrLK(cur, prev, p1, None, **lk)
            good = (st.ravel() == 1) & (st2.ravel() == 1) & (np.linalg.norm(pb - pc, axis=1) < 1.0)
            p0, pc = p0[good], p1[good]
        if len(pc) >= 8:
            Hn, inl = cv2.findHomography(p0, pc, cv2.RANSAC, 3.0)
            if Hn is not None and not sane(Hc, Hn):     # a jump (leaves or people crossing): hold the last one
                Hn = None
                lost += 1
            if Hn is not None:
                Hc = Hn
                keep = inl.ravel() == 1
                if keep.sum() >= 8:
                    p0, pc = p0[keep], pc[keep]
        else:
            lost += 1
        if len(pc) < 0.4 * n0:                           # top up inside where the surface is now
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
    for i in range(len(quads)):
        a, b = max(0, i - 2), min(len(quads), i + 3)
        sm[i] = quads[a:b].mean(0)
    sm[0] = quads[0]
    frames = []
    for (t, _), q in zip(out, sm):
        h = cv2.getPerspectiveTransform(box, q.astype(np.float32))
        h = Si @ h @ S
        h = h / h[2, 2]
        frames.append([round(t, 4)] + [round(float(v), 6) for v in h.ravel()])
    json.dump({'fps': fps, 'w': W, 'h': H, 'frames': frames, 'kept': int(len(pc)), 'start': n0, 'lost': lost}, sys.stdout)


if __name__ == '__main__':
    main()
