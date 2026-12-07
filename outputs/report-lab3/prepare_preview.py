import zipfile
from docx import Document
from pathlib import Path
from PIL import Image,ImageOps,ImageDraw
base=Path('outputs/report-lab3')
d=Document(base/'reference.docx')
for idx in [0,7]:
 part=d.part.related_parts[d.inline_shapes[idx]._inline.xpath('.//a:blip')[0].get('{http://schemas.openxmlformats.org/officeDocument/2006/relationships}embed')]
 (base/f'original-code-{idx}.png').write_bytes(part.blob)

(base/'reference-render').mkdir(exist_ok=True)

for name in ['catalog.jpg','validation.jpg','services.jpg','cart.jpg','payment-success.jpg','payment-failure.jpg']:
 im=Image.open(base/name)
 print(name,im.size)
 im.thumbnail((360,700))
 im.save(base/(Path(name).stem+'-preview.png'))

