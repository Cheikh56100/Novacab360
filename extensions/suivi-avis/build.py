# Assemble le script de contenu (moteur + orchestration) dans une portée isolée, pour pouvoir le réinjecter sans conflit.
import pathlib, re
root = pathlib.Path(__file__).parent
pdf = (root/'lib/pdftext.js').read_text()
tf = (root/'lib/avistf.js').read_text()
core = (root/'lib/core.js').read_text()
content = (root/'content.js').read_text()
strip = lambda s: re.sub(r"^'use strict';\s*$", '', s, flags=re.M)
# Une seule instance vivante par page : si le script est injecté une seconde fois (page en cours de chargement au moment d'une installation,
# réinjection de secours), la seconde copie ne s'installe pas. Sans cela, deux copies recevaient « ac:start » et lisaient en même temps,
# en se disputant le dossier sélectionné sur le site. Une copie orpheline (extension rechargée) ne compte pas : « vivant() » y répond non.
garde = "try { if (globalThis.__releveVivant && globalThis.__releveVivant()) return; } catch (e) {}\n"
fin = "\nglobalThis.__releveVivant = vivant;\n"
out = "// Fichier généré par build.py à partir de lib/pdftext.js, lib/avistf.js, lib/core.js et content.js : ne pas modifier.\n(() => {\n'use strict';\n" + garde + strip(pdf) + "\n" + strip(tf) + "\n" + strip(core) + "\n" + strip(content) + fin + "})();\n"
(root/'content.bundle.js').write_text(out)
print('content.bundle.js', len(out))
