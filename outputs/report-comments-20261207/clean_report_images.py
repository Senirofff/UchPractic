from pathlib import Path
from io import BytesIO
import ast, hashlib, json, re, zipfile
from PIL import Image, ImageDraw, ImageFont

BASE=Path(__file__).parent
previous=BASE.parent/'report-lab3'
source=BASE/'reference.docx'
output=BASE/'report.docx'
tree=ast.parse((previous/'build_report.py').read_text(encoding='utf-8-sig'))
renderer=next(n for n in tree.body if isinstance(n,ast.FunctionDef) and n.name=='code_image')
exec(compile(ast.Module(body=[renderer],type_ignores=[]),'<code renderer>','exec'),globals())
snippets={}
for n in tree.body:
    if isinstance(n,ast.Assign) and isinstance(n.targets[0],ast.Subscript) and isinstance(n.targets[0].value,ast.Name) and n.targets[0].value.id=='figs' and isinstance(n.value,ast.Call):
        if isinstance(n.value.func,ast.Name) and n.value.func.id=='code_image':
            snippets[ast.literal_eval(n.targets[0].slice)]=[ast.literal_eval(a) for a in n.value.args]

rows=json.loads((BASE/'figures.json').read_text(encoding='utf-8'))
replacements={}
with zipfile.ZipFile(source) as z:
    source_parts={i.filename:z.read(i.filename) for i in z.infolist()}
    for old_number,current_number in [(26,25),(27,26),(29,28)]:
        name,title,code=snippets[old_number]
        cleaned='\n'.join('' if line.lstrip().startswith('//') else line for line in code.splitlines())
        assert '//' not in cleaned and '/*' not in cleaned
        file=code_image('clean-'+str(current_number),title,cleaned)
        media=next(x['media'] for x in rows if x['n']==current_number)
        assert Image.open(BytesIO(source_parts[media])).size==Image.open(file).size
        replacements[media]=file.read_bytes()

def historical_image(number,code):
    media=next(x['media'] for x in rows if x['n']==number)
    width,height=Image.open(BytesIO(source_parts[media])).size
    lines=code.splitlines();font_size=18
    while True:
        font=ImageFont.truetype('C:/Windows/Fonts/consola.ttf',font_size)
        if max(font.getlength(x) for x in lines)<=width-20:break
        font_size-=1
    image=Image.new('RGB',(width,height),'#111111');draw=ImageDraw.Draw(image)
    tokens=re.compile(r'("[^"\n]*"|\x27[^\x27\n]*\x27|\b(?:const|return|try|catch|if|true|false)\b|\b\d+\b)')
    line_height=(height-6)/len(lines)
    for row,line in enumerate(lines):
        x,y=12,round(row*line_height);end=0
        for token in tokens.finditer(line):
            text=line[end:token.start()];draw.text((x,y),text,font=font,fill='#9cdcfe');x+=font.getlength(text)
            text=token.group();color='#ce9178' if text.startswith(('"',"'")) else '#b5cea8' if text.isdigit() else '#c586c0'
            draw.text((x,y),text,font=font,fill=color);x+=font.getlength(text);end=token.end()
        draw.text((x,y),line[end:],font=font,fill='#9cdcfe')
    file=BASE/f'clean-{number}.png';image.save(file);replacements[media]=file.read_bytes()

historical_image(11,"""useEffect(() => {
  document.documentElement.dataset.theme = theme;
  try { localStorage.setItem('neko-theme', JSON.stringify(theme)); } catch {}
}, [theme]);
const items = cart.map((item) => ({ ...products.find((product) => product.id === item.id), quantity: item.quantity }));
const count = items.reduce((sum, item) => sum + item.quantity, 0);
const total = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
return <StoreContext.Provider value={{ items, count, total, theme,""")
historical_image(13,"""const [theme, setTheme] = useState(() => readSaved('neko-theme', 'light') === 'dark' ? 'dark' : 'light');
useEffect(() => {
  if (!cartKey) return;
  try { localStorage.setItem(cartKey, JSON.stringify(cart)); } catch {}
}, [cart, cartKey]);""")

with zipfile.ZipFile(source) as zin,zipfile.ZipFile(output,'w') as zout:
    for info in zin.infolist():zout.writestr(info,replacements.get(info.filename,source_parts[info.filename]))
with zipfile.ZipFile(output) as out:
    changed=[name for name,data in source_parts.items() if out.read(name)!=data]
    assert set(changed)==set(replacements)
    for name in changed:assert Image.open(BytesIO(out.read(name))).size==Image.open(BytesIO(source_parts[name])).size
result={'source_sha256':hashlib.sha256(source.read_bytes()).hexdigest(),'changed_parts':changed,'changed_figures':[11,13,25,26,28],'all_other_parts_identical':True}
(BASE/'changes.json').write_text(json.dumps(result,ensure_ascii=False,indent=2),encoding='utf-8')
print(json.dumps(result,ensure_ascii=False))
