import pdfplumber
from PIL import Image,ImageChops
from pathlib import Path
b=Path('outputs/report-lab3')
with pdfplumber.open(b/'reference.pdf') as a, pdfplumber.open(b/'report.pdf') as f:
 for i in [2,9,17]:
  ac=a.pages[i].chars;fc=f.pages[i].chars
  print(i+1, len(ac),len(fc), 'TEXT_SAME',a.pages[i].extract_text()==f.pages[i].extract_text())
  print('FIRST',[(c['text'],round(c['x0'],3),round(c['top'],3)) for c in ac[:5]],[(c['text'],round(c['x0'],3),round(c['top'],3)) for c in fc[:5]])
