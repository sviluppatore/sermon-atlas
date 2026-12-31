"""Assemble the standalone app from local source files."""
from base64 import b64encode
from pathlib import Path

vendor = Path('vendor/fflate')
lib = '/*' + (vendor / 'LICENSE').read_text() + '*/\n' + (vendor / 'umd/index.js').read_text()
modules = '\n'.join(Path(name).read_text() for name in ('cleanup.js', 'sync.js', 'mobile.js', 'outlines.js', 'research.js', 'connections.js', 'notebook.js', 'explore.js', 'sources.js', 'edits.js', 'library.js'))
html = (Path('template.html').read_text()
        .replace('LOGO_DATA', 'data:image/png;base64,' + b64encode(Path('header.png').read_bytes()).decode())
        .replace('/*LIBRARY*/', modules)
        .replace('/*STORAGE*/', Path('storage.js').read_text())
        .replace('/*LIB*/', lib))
Path('SermonAtlas.html').write_text(html)
