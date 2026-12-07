import pdfplumber
from pathlib import Path
b=Path('outputs/report-lab3')
with pdfplumber.open(b/'reference.pdf') as a, pdfplumber.open(b/'report.pdf') as f:
 for i in range(18):
  if i==1: continue
  assert a.pages[i].extract_text()==f.pages[i].extract_text(),i+1
  ac=a.pages[i].chars;fc=f.pages[i].chars
  assert len(ac)==len(fc),i+1
  assert all(x['text']==y['text'] and abs(x['top']-y['top'])<.01 for x,y in zip(ac,fc)), i+1
 print('Source pages: identical text, line breaks and vertical positions; contents page is the only intended original-page edit.')
