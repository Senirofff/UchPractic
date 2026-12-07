from pathlib import Path
import pypdfium2 as pdfium
from PIL import ImageChops
from pypdf import PdfReader
b=Path('outputs/report-lab3'); (b/'final-render').mkdir(exist_ok=True)
a=pdfium.PdfDocument(b/'reference.pdf'); f=pdfium.PdfDocument(b/'report.pdf')
same=[];different=[]
for i in range(len(f)):
 im=f[i].render(scale=4/3).to_pil().convert('RGB')
 im.save(b/'final-render'/f'page-{i+1:02}.png')
 if i<len(a):
  old=a[i].render(scale=4/3).to_pil().convert('RGB')
  (same if im.size==old.size and ImageChops.difference(im,old).getbbox() is None else different).append(i+1)
print('TOTAL',len(f),'UNCHANGED_OLD_PAGES',same,'CHANGED_OLD_PAGES',different)
pdf=PdfReader(b/'report.pdf')
for i,p in enumerate(pdf.pages):
 text=p.extract_text() or ''
 print(i+1,len(text),text[:105].replace('\n',' / '),text[-80:].replace('\n',' / '))
(b/'page-text.txt').write_text('\n\n'.join(f'PAGE {i+1}\n{p.extract_text()}' for i,p in enumerate(pdf.pages)),encoding='utf-8')
