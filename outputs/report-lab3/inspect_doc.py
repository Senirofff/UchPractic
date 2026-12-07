import json, zipfile
from docx import Document
from lxml import etree
from pathlib import Path
p=Path('outputs/report-lab3/reference.docx')
d=Document(p)
rows=[]
for i,x in enumerate(d.paragraphs):
    if x.text.strip() or x._p.xpath('.//w:drawing'):
        rows.append({'i':i,'style':x.style.name,'text':x.text,'image':bool(x._p.xpath('.//w:drawing')),'pPr':etree.tostring(x._p.pPr).decode() if x._p.pPr is not None else '', 'runs':[{'text':r.text,'font':r.font.name,'size':r.font.size.pt if r.font.size else None,'bold':r.bold,'italic':r.italic} for r in x.runs if r.text.strip()]})
Path('outputs/report-lab3/inspection.json').write_text(json.dumps({'paragraphs':rows,'sections':[{'width':s.page_width.mm,'height':s.page_height.mm,'top':s.top_margin.mm,'bottom':s.bottom_margin.mm,'left':s.left_margin.mm,'right':s.right_margin.mm} for s in d.sections],'tables':len(d.tables),'images':len(d.inline_shapes)},ensure_ascii=False,indent=2),encoding='utf-8')
for x in rows: print(x['i'], '['+x['style']+']',x['text'] or '[IMAGE]')
with zipfile.ZipFile(p) as z:
    root=etree.fromstring(z.read('word/document.xml'))
    ns={'w':'http://schemas.openxmlformats.org/wordprocessingml/2006/main'}
    print('FIELDS',root.xpath('//w:instrText/text()|//w:fldSimple/@w:instr',namespaces=ns))
print('SECTIONS',len(d.sections),'TABLES',len(d.tables),'IMAGES',len(d.inline_shapes))
