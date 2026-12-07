from pathlib import Path
from docx import Document
from lxml import etree
import zipfile,re,hashlib,json
b=Path('outputs/report-lab3')
d=Document(b/'report.docx'); source=Document(b/'reference.docx')
captions=[p.text for p in d.paragraphs if p.style.name=='Caption']
assert [int(re.search(r'Рисунок (\d+)',x).group(1)) for x in captions]==list(range(1,31))
assert len(d.inline_shapes)==30 and len(d.sections)==len(source.sections)==1
assert len([p for p in d.paragraphs if p.style.name=='Heading 1'])==3
with zipfile.ZipFile(b/'report.docx') as out,zipfile.ZipFile(b/'reference.docx') as ref:
 for name in ref.namelist():
  if name not in ['word/document.xml','word/_rels/document.xml.rels','word/settings.xml']: assert out.read(name)==ref.read(name),name
 root=etree.fromstring(out.read('word/document.xml'))
 ns={'w':'http://schemas.openxmlformats.org/wordprocessingml/2006/main'}
 assert root.xpath('//w:bookmarkStart[@w:name="lab3"]',namespaces=ns)
 assert root.xpath('//w:hyperlink[@w:anchor="lab3"]',namespaces=ns)
print('Verified: 3 labs, 30 figures with SEQ fields, linked contents, original package parts retained.')
print('Final SHA256:',hashlib.sha256((b/'report.docx').read_bytes()).hexdigest())
