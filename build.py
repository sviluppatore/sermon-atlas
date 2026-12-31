from pathlib import Path
p=Path('vendor/fflate')
Path('SermonAtlas.html').write_text(Path('template.html').read_text().replace('/*LIB*/','/*'+(p/'LICENSE').read_text()+'*/\n'+(p/'umd/index.js').read_text()))
