import json,zipfile,hashlib
from pathlib import Path
b=Path('outputs/report-comments-20261207');rows=json.loads((b/'figures.json').read_text(encoding='utf-8'))
old={hashlib.sha256(p.read_bytes()).hexdigest():p.name for p in Path('outputs/report-lab3').glob('fig*.png')}
with zipfile.ZipFile(b/'reference.docx') as z:
 for x in rows:
  print(x['n'],x['media'],old.get(hashlib.sha256(z.read(x['media'])).hexdigest(),''),x['caption'])
