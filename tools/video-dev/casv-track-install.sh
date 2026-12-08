#!/bin/sh
# CASV's tracking pass needs OpenCV. It lives in its own folder, outside the repo and the system Python:
# ~/Library/Application Support/Provident/casv-track/venv (about 100 MB). Run once per Mac.
set -e
D="$HOME/Library/Application Support/Provident/casv-track"
mkdir -p "$D"
[ -x "$D/venv/bin/python" ] || python3 -m venv "$D/venv"
"$D/venv/bin/pip" install -q --disable-pip-version-check opencv-python-headless numpy
"$D/venv/bin/python" -c "import cv2; print('OpenCV', cv2.__version__, 'ready for CASV tracking')"
