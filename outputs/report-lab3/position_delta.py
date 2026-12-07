import pdfplumber
from pathlib import Path
b=Path('outputs/report-lab3')
with pdfplumber.open(b/'reference.pdf') as a,pdfplumber.open(b/'report.pdf') as f:
 for i in [2,3,9,17]:
  ac=a.pages[i].chars;fc=f.pages[i].chars
  bad=[(j,x['text'],y['text'],round(x['x0']-y['x0'],3),round(x['top']-y['top'],3)) for j,(x,y) in enumerate(zip(ac,fc)) if x['text']!=y['text'] or abs(x['x0']-y['x0'])>.01 or abs(x['top']-y['top'])>.01]
  print('PAGE',i+1,'DIFFERENCES',len(bad),'FIRST',bad[:8])
