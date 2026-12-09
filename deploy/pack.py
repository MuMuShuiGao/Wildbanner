"""Inline the release's local CSS and JavaScript, preserving source order."""

import re
import shutil
import sys
from pathlib import Path


def pack(directory: Path) -> None:
    entry = directory / "index.html"
    html = entry.read_text(encoding="utf-8-sig")

    def inline(tag: str, link: re.Match[str]) -> str:
        source = (directory / link[1]).read_text(encoding="utf-8-sig").rstrip()
        if not source or f"</{tag}" in source.lower():
            raise ValueError(f"Cannot inline {link[1]}")
        return f"<{tag}>\n{source}\n</{tag}>"

    html, styles = re.subn(
        r'<link rel="stylesheet" href="(src/[\w.-]+\.css)">',
        lambda link: inline("style", link),
        html,
    )
    body, before_body, scripts = html.partition("<body>")
    if not before_body:
        raise ValueError("The entry page has no body")
    scripts, script_count = re.subn(
        r'<script src="(src/[\w.-]+\.js)"></script>',
        lambda link: inline("script", link),
        scripts,
    )
    html = body + before_body + scripts
    if not styles or not script_count or re.search(r"""(?:src|href)=["']src/""", html):
        raise ValueError("The page still depends on external source files")

    entry.write_text(html, encoding="utf-8", newline="\n")
    shutil.rmtree(directory / "src")


if __name__ == "__main__":
    pack(Path(sys.argv[1]))
