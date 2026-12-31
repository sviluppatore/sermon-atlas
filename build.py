from pathlib import Path
p=Path('vendor/fflate')
Path('SermonAtlas.html').write_text(Path('template.html').read_text().replace('/*LIBRARY*/',Path('sources.js').read_text()+'\n'+Path('edits.js').read_text()+'\n'+Path('library.js').read_text()).replace('/*STORAGE*/',Path('storage.js').read_text()).replace('/*LIB*/','/*'+(p/'LICENSE').read_text()+'*/\n'+(p/'umd/index.js').read_text()))
