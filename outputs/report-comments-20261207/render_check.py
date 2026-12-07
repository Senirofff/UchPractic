from pathlib import Path
import pypdfium2 as pdfium
from pypdf import PdfReader
from PIL import ImageChops
b=Path('outputs/report-comments-20261207');(b/'rendered').mkdir(exist_ok=True)
a=pdfium.PdfDocument(b/'reference.pdf');f=pdfium.PdfDocument(b/'report.pdf'); ar=PdfReader(b/'reference.pdf');fr=PdfReader(b/'report.pdf')
assert len(a)==len(f)==26
changed=[]
for i in range(len(f)):
 old=a[i].render(scale=4/3).to_pil().convert('RGB');new=f[i].render(scale=4/3).to_pil().convert('RGB')
 new.save(b/'rendered'/f'page-{i+1:02}.png')
 assert ar.pages[i].extract_text()==fr.pages[i].extract_text(),i+1
 if ImageChops.difference(old,new).getbbox() is not None: changed.append(i+1)
print('Pages:',len(f),'Changed pages:',changed,'All page text unchanged')
