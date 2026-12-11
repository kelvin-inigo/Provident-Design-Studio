#!/usr/bin/env python3
"""Run Provident studio tools from Claude Code, without the provident-studio connector.

The same tools as tools/studio-mcp (studio_catalog, studio_new_project, studio_edit,
studio_set_image, studio_read_project, studio_preview, studio_export, studio_list_projects),
called in ONE process so headless Chrome boots once per batch.

    studio.py <tool> '<json args>'            one call
    studio.py batch <calls.json> [--shots DIR] a list of {"tool": ..., "args": {...}}

In a batch, the string "$project" in any arg is replaced by the project file the last
studio_new_project (or studio_read_project) returned. Previews are written as JPGs to --shots
(default: a "previews" folder beside the project) and their paths printed, so Read can look at them.
"""
import base64
import json
import os
import sys

REPO = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "..", ".."))
sys.path.insert(0, os.path.join(REPO, "tools", "studio-mcp"))
import server  # noqa: E402


def _sub(v, project):
    if isinstance(v, str):
        return v.replace("$project", project or "$project")
    if isinstance(v, list):
        return [_sub(x, project) for x in v]
    if isinstance(v, dict):
        return {k: _sub(x, project) for k, x in v.items()}
    return v


def run(tool, args, project, shots, n):
    args = _sub(args or {}, project)
    try:
        res = server.call_tool(tool, args)
    except server.ToolError as e:
        return {"tool": tool, "error": str(e)}, project, n
    content = res.get("content") or []
    texts, images = [], []
    label = ""
    for c in content:
        if c.get("type") == "text":
            label = c["text"]
            texts.append(c["text"])
        elif c.get("type") == "image":
            d = shots or os.path.join(os.path.dirname(args.get("path") or project or "."), "previews")
            os.makedirs(d, exist_ok=True)
            n += 1
            stem = "".join(ch if ch.isalnum() else "-" for ch in label).strip("-")[:60] or "shot"
            p = os.path.join(d, "%02d-%s.jpg" % (n, stem))
            with open(p, "wb") as f:
                f.write(base64.b64decode(c["data"]))
            images.append(p)
    out = {"tool": tool}
    if images:
        out["previews"] = images
    else:
        body = texts[0] if len(texts) == 1 else "\n".join(texts)
        try:
            out["result"] = json.loads(body)
        except ValueError:
            out["result"] = body
        r = out["result"]
        if isinstance(r, dict) and r.get("project_file") and tool in ("studio_new_project", "studio_read_project"):
            project = r["project_file"]
    return out, project, n


def main(argv):
    if len(argv) < 2:
        print(__doc__)
        return 2
    shots = None
    if "--shots" in argv:
        i = argv.index("--shots")
        shots = os.path.abspath(os.path.expanduser(argv[i + 1]))
        del argv[i:i + 2]
    if argv[1] == "batch":
        calls = json.load(open(argv[2], encoding="utf-8"))
    else:
        calls = [{"tool": argv[1], "args": json.loads(argv[2]) if len(argv) > 2 else {}}]
    project, n, outs, failed = None, 0, [], False
    try:
        for c in calls:
            o, project, n = run(c["tool"], c.get("args"), project, shots, n)
            outs.append(o)
            if "error" in o:
                failed = True
                break  # later calls usually depend on this one
    finally:
        server.S.close()
    print(json.dumps(outs if len(outs) > 1 else outs[0], indent=1, ensure_ascii=False))
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
