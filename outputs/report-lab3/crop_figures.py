from pathlib import Path
from PIL import Image
b=Path('outputs/report-lab3')
for name,box in [('validation',(380,82,885,650)),('payment-failure',(650,130,1250,620)),('services',(15,0,1240,675))]:
 im=Image.open(b/(name+'.jpg'))
 im.crop(box).save(b/(name+'-figure.png'))
print('prepared')
