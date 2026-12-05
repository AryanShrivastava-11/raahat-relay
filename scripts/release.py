"""Build the offline HTML demo and source archive into a chosen directory."""
import argparse
import base64
import mimetypes
import pathlib
import re
import zipfile

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("directory", type=pathlib.Path)
out = parser.parse_args().directory.resolve()
out.mkdir(parents=True, exist_ok=True)
root = pathlib.Path(__file__).resolve().parents[1]
dist = root / "dist"

def stylesheet(match):
    path = dist / match[1]
    def embed(asset):
        image = path.parent / asset[1]
        mime = mimetypes.guess_type(image)[0]
        return "url(data:" + mime + ";base64," + base64.b64encode(image.read_bytes()).decode() + ")"
    css = re.sub(r'url\((images/[^)]+)\)', embed, path.read_text())
    return "<style>" + css + "</style>"

def script(match):
    path = dist / match[1]
    source = re.sub(r'^//# sourceMappingURL=.*$', '', path.read_text(), flags=re.M)
    source = re.sub(r'</script', lambda _: r'<\/script', source, flags=re.I)
    if path.name == "leaflet.js":
        source = "/*\n" + (path.parent / "LICENSE").read_text() + "*/\n" + source
    return "<script>\n" + source + "\n</script>"

page = (dist / "index.html").read_text()
page = re.sub(r'<link rel="stylesheet" href="([^"]+)">', stylesheet, page)
page = re.sub(r'<script src="([^"]+)"></script>', script, page)
demo = out / "Raahat-Relay-Demo.html"
demo.write_text(page)
with zipfile.ZipFile(out / "Raahat-Relay-Source.zip", "w", zipfile.ZIP_DEFLATED) as archive:
    for folder in ["dist", "scripts", "tests", "docs", ".github"]:
        for path in sorted((root / folder).rglob("*")):
            if path.is_file() and not any(part.startswith(".") for part in path.relative_to(root / folder).parts):
                archive.write(path, "raahat-relay/" + str(path.relative_to(root)))
    for name in ["README.md", "AGENTS.md", "AREA-DATA.md", "EVIDENCE.md", "FIELD-GUIDE.md"]:
        archive.write(root / name, "raahat-relay/" + name)
    archive.write(demo, "raahat-relay/" + demo.name)
