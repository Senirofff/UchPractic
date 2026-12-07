import json,zipfile
from pathlib import Path
from docx import Document
from lxml import etree
v=json.loads(Path('outputs/report-lab3/inspection.json').read_text(encoding='utf-8'))
print('PAGE',v['sections'])
for i in [35,36,37,38,39,40,41,72,73,74,75,76,77,78,125]:
 p=next(x for x in v['paragraphs'] if x['i']==i)
 print(i,p['style'],p['runs'],p['pPr'].split('>')[-8:])
d=Document('outputs/report-lab3/reference.docx')
for i in [35,37,40,41,72]: print('XML',i,etree.tostring(d.paragraphs[i]._p,pretty_print=True).decode()[-4000:])
for s in d.styles:
 if s.name in ['Normal','Heading 1','Caption','Фотография','toc 1']:
  print('STYLE',s.name,etree.tostring(s.element,pretty_print=True).decode())
print('SIZES',[(round(i.width/914400,2),round(i.height/914400,2)) for i in d.inline_shapes])
with zipfile.ZipFile('outputs/report-lab3/reference.docx') as z:
 print('ENDXML',z.read('word/document.xml').decode()[-1500:])
