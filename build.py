from pathlib import Path
p=Path('/tmp/deps/node_modules/fflate')
Path('SermonAtlas.html').write_text(Path('template.html').read_text().replace('/*LIB*/','/*'+(p/'LICENSE').read_text()+'*/\n'+(p/'umd/index.js').read_text()))
