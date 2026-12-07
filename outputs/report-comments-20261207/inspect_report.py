from pathlib import Path
from docx import Document
import zipfile,re,json,hashlib
b=Path('outputs/report-comments-20261207');p=b/'reference.docx';d=Document(p);last=None;rows=[]
for par in d.paragraphs:
 if par._p.xpath('.//w:drawing'):
  rid=par._p.xpath('.//a:blip')[0].get('{http://schemas.openxmlformats.org/officeDocument/2006/relationships}embed');last=d.part.related_parts[rid]
 if par.style.name=='Caption' and re.search(r'Рисунок\s+\d+', ''.join(par._p.xpath('.//w:t/text()'))):
  n=int(re.search(r'Рисунок\s+(\d+)', ''.join(par._p.xpath('.//w:t/text()'))).group(1));name=str(last.partname).lstrip('/');data=last.blob
  (b/f'figure-{n}{Path(name).suffix}').write_bytes(data)
  rows.append({'n':n,'caption':par.text,'media':name})
(b/'figures.json').write_text(json.dumps(rows,ensure_ascii=False,indent=2),encoding='utf-8')
print('SHA256',hashlib.sha256(p.read_bytes()).hexdigest(),'FIGURES',len(rows))
print('CURRENT_EQUALS_PRIOR',p.read_bytes()==Path('outputs/report-lab3/report.docx').read_bytes())
print([x for x in rows if x['n'] in [11,13,21,26,27,29]])

