"""Bundle the member Worker without serving a second, unguarded copy of the assets."""
from pathlib import Path
import base64
import json
import runpy

root = Path(__file__).resolve().parent.parent
public = root / "public"
members = root / "members"
out = root / "member-dist"
runpy.run_path(str(root / "build.py"), run_name="__main__")
assets = {
    "/index.html": (public / "index.html", "text/html; charset=utf-8"),
    "/jupt-grok-prompts.txt": (public / "jupt-grok-prompts.txt", "text/plain; charset=utf-8"),
    "/library.js": (public / "library.js", "application/javascript; charset=utf-8"),
    "/style.css": (public / "style.css", "text/css; charset=utf-8"),
    "/member.css": (members / "member.css", "text/css; charset=utf-8"),
}
for path in sorted((public / "images").glob("*.webp")):
    assets["/images/" + path.name] = (path, "image/webp")
data = {}
for key, (file, mime) in assets.items():
    entry = {"type": mime}
    if mime.startswith("image/"):
        entry["b64"] = base64.b64encode(file.read_bytes()).decode("ascii")
    else:
        entry["text"] = file.read_text(encoding="utf-8")
    data[key] = entry
worker = (members / "worker.js").read_text(encoding="utf-8")
youtube = json.loads((members / "youtube.json").read_text(encoding="utf-8"))
out.mkdir(exist_ok=True)
bundled = {
    "FILES": data,
    "YOUTUBE": youtube,
}
globals_js = "".join(
    f"const {name} = {json.dumps(value, ensure_ascii=True, separators=(',', ':'))};\n"
    for name, value in bundled.items()
)
(out / "_worker.js").write_text(globals_js + worker, encoding="utf-8")
(out / "_routes.json").write_text('{"version":1,"include":["/*"],"exclude":[]}\n', encoding="utf-8")
