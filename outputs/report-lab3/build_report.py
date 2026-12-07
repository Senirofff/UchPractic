from pathlib import Path
from copy import deepcopy
from io import BytesIO
import hashlib, json, re, uuid, zipfile
from lxml import etree
from PIL import Image, ImageDraw, ImageFont
from docx import Document
from docx.shared import Inches

BASE = Path(__file__).parent
ROOT = BASE.parent.parent
REF = BASE / 'reference.docx'
OUT = BASE / 'report.docx'
W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main'
R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships'
WP = 'http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing'
NS = {'w': W, 'r': R, 'wp': WP}
q = lambda x: '{'+W+'}'+x

def code_image(name, title, code):
    font = ImageFont.truetype('C:/Windows/Fonts/consola.ttf', 26)
    small = ImageFont.truetype('C:/Windows/Fonts/consola.ttf', 20)
    lines = code.strip('\n').splitlines()
    width = max(1120, int(max(font.getlength(line) for line in lines)) + 55)
    im = Image.new('RGB', (width, 66 + len(lines)*35 + 18), '#14171c')
    draw = ImageDraw.Draw(im)
    draw.text((22, 16), title, font=small, fill='#a4adb8')
    draw.line((20, 50, width-20, 50), fill='#343b46', width=1)
    pattern = re.compile(r'("[^"\n]*"|\x27[^\x27\n]*\x27|//.*$|\b(?:public|private|return|if|throw|new|const|await|try|catch|finally|import|from|true|false|null|CREATE|TABLE|ALTER|ADD|COLUMN|NOT|NULL|CHECK|DEFAULT|NUMERIC|SELECT|WHERE|interface|class)\b|\b\d+(?:\.\d+)?\b)', re.M)
    for row,line in enumerate(lines):
        x,y = 22, 64+row*35
        end=0
        for token in pattern.finditer(line):
            plain=line[end:token.start()]
            draw.text((x,y),plain,font=font,fill='#d5dce7'); x+=font.getlength(plain)
            text=token.group()
            color='#a6d189' if text.startswith(('"',"'")) else '#6f8d72' if text.startswith('//') else '#efb37a' if text[0].isdigit() else '#c6a0f6'
            draw.text((x,y),text,font=font,fill=color); x+=font.getlength(text); end=token.end()
        draw.text((x,y),line[end:],font=font,fill='#d5dce7')
    path=BASE/(name+'.png'); im.save(path)
    return path

figs={}
figs[21]=code_image('fig21','Структура проекта и запуск Spring Boot', '''neko-plush/
  nekoplush/                 // React и Vite
    src/api/client.js
    src/context/StoreContext.jsx
  backend/                   // Spring Boot и PostgreSQL
    pom.xml
    src/main/java/ru/nekoplush/
      AuthController.java
      ShopController.java
      ShopService.java
    src/main/resources/db/migration/

@SpringBootApplication(exclude=UserDetailsServiceAutoConfiguration.class)
public class NekoApplication {
    public static void main(String[] args) {
        SpringApplication.run(NekoApplication.class, args);
    }
}''')
figs[22]=code_image('fig22','V3__products_orders_and_balance.sql — фрагменты', '''ALTER TABLE users ADD COLUMN balance NUMERIC(12,2)
    NOT NULL DEFAULT 10000.00 CHECK (balance >= 0);

ALTER TABLE cart_items ALTER COLUMN service_id DROP NOT NULL;
ALTER TABLE cart_items ADD COLUMN product_id BIGINT
    REFERENCES products(id);
ALTER TABLE cart_items ADD CONSTRAINT cart_items_source
    CHECK ((service_id IS NULL) <> (product_id IS NULL));

ALTER TABLE payments ALTER COLUMN appointment_id DROP NOT NULL;
ALTER TABLE payments ADD COLUMN order_id BIGINT UNIQUE
    REFERENCES orders(id);
ALTER TABLE payments ADD CONSTRAINT payments_source
    CHECK ((appointment_id IS NULL) <> (order_id IS NULL));''')
figs[23]=code_image('fig23','src/api/client.js — обработка ответа API', '''const response = await fetch(`/api${path}`, {
  method, headers, credentials: 'same-origin',
  signal: controller.signal,
  ...(body !== undefined && { body: JSON.stringify(body) }),
});
let data;
try { data = await response.json(); }
catch {
  throw new Error('Сервер вернул некорректный ответ. Попробуйте позже.');
}
if (!response.ok) {
  const error = new Error(data.error || 'Не удалось выполнить запрос.');
  error.fields = data.fields || {};
  error.status = response.status;
  throw error;
}
return data;''')
Image.open(BASE/'services.jpg').crop((15,35,1240,475)).save(BASE/'services-figure.png')
figs[24]=BASE/'services-figure.png'
Image.open(BASE/'validation.jpg').crop((400,30,850,638)).save(BASE/'validation-figure.png')
figs[25]=BASE/'validation-figure.png'
figs[26]=code_image('fig26','src/App.jsx — разделение позиций и обработка кнопки «−»', '''const products = items.filter(item => item.type === 'PRODUCT');
const services = items.filter(item => item.type === 'SERVICE');

onClick={() => update(() =>
  item.quantity === 1
    ? removeFromCart(item.id)
    : changeQuantity(item.id, item.quantity - 1)
)}

// StoreContext.jsx: запросы направляются в Spring
changeQuantity: (id, quantity) =>
  mutate(`/cart/items/${id}`, 'PATCH', { quantity }),
removeFromCart: id => mutate(`/cart/items/${id}`, 'DELETE'),''')
figs[27]=code_image('fig27','ShopService.java — фрагменты оплаты записи', '''public AppointmentView pay(Long userId, Long id) {
    var user = lock(userId);
    var appointment = appointments.findByIdAndUserId(id, userId)
        .orElseThrow(() -> missing("Запись не найдена."));
    var payment = payments.findByAppointmentId(id).orElseThrow();
    if (payment.status.equals("SUCCEEDED")) return view(appointment);
    debit(user, payment.amount);
    payment.status = "SUCCEEDED";
    appointment.status = "CONFIRMED";
    return view(appointment);
}

// debit(): после проверки достаточности средств
user.balance = user.balance.subtract(amount);''')
Image.open(BASE/'payment-failure.jpg').crop((910,260,1240,640)).save(BASE/'payment-failure-figure.png')
figs[28]=BASE/'payment-failure-figure.png'
figs[29]=code_image('fig29','PaymentNotice.jsx и PaymentContext.jsx — фрагменты', '''useEffect(() => {
  if (!notice) return;
  const timer = setTimeout(() => setNotice(null), 3000);
  return () => clearTimeout(timer);
}, [notice]);

const result = await action();
void playSound('success', ready);
return result;

// В обработчике catch
if (error.status === 402) void playSound('failure', ready);''')
log=(ROOT/'.runtime/backend-tests.log').read_text(encoding='utf-8',errors='replace')
assert 'Tests run: 9, Failures: 0, Errors: 0, Skipped: 0' in log
figs[30]=code_image('fig30','Результаты интеграционных проверок', '''ApiIntegrationTest
Tests run: 8, Failures: 0, Errors: 0, Skipped: 0
BalanceConcurrencyTest
Tests run: 1, Failures: 0, Errors: 0, Skipped: 0
Results:
Tests run: 9, Failures: 0, Errors: 0, Skipped: 0
BUILD SUCCESS
npm run build — успешно''')

with zipfile.ZipFile(REF) as z:
    source={i.filename:z.read(i.filename) for i in z.infolist()}
root=etree.fromstring(source['word/document.xml'])
body=root.find(q('body'))
old_children=list(body)
old_xml=[etree.tostring(x) for x in old_children]
paras=body.findall(q('p'))
# Use the existing document's actual paragraph/run formatting.
refdoc=Document(REF)
patterns={name:deepcopy(refdoc.paragraphs[idx]._p) for name,idx in [('heading',72),('body',76),('label',73),('photo',77),('caption',78)]}
new_nodes=[]

def base_para(kind):
    p=deepcopy(patterns[kind])
    for child in list(p):
        if child.tag != q('pPr'): p.remove(child)
    p.attrib.clear()
    return p

def run(text,bold=False):
    r=etree.Element(q('r'))
    if bold:
        rp=etree.SubElement(r,q('rPr')); etree.SubElement(rp,q('b'))
    t=etree.SubElement(r,q('t')); t.text=text
    if text.startswith(' ') or text.endswith(' '): t.set('{http://www.w3.org/XML/1998/namespace}space','preserve')
    return r

def paragraph(text,kind='body'):
    p=base_para(kind); p.append(run(text,kind=='label')); new_nodes.append(p); return p

bookmark_id=max([int(x) for x in root.xpath('//w:bookmarkStart/@w:id',namespaces=NS)]+[0])+1
p=base_para('heading')
start=etree.SubElement(p,q('bookmarkStart')); start.set(q('id'),str(bookmark_id)); start.set(q('name'),'lab3')
p.append(run('Лабораторная работа № 3'))
r=etree.SubElement(p,q('r')); etree.SubElement(r,q('br')); t=etree.SubElement(r,q('t')); t.text='Интеграция API, корзина и формы с проверкой'
end=etree.SubElement(p,q('bookmarkEnd')); end.set(q('id'),str(bookmark_id))
new_nodes.append(p)

rels=etree.fromstring(source['word/_rels/document.xml.rels'])
RELNS='http://schemas.openxmlformats.org/package/2006/relationships'
next_rid=max([int(x.get('Id')[3:]) for x in rels if re.fullmatch(r'rId\d+',x.get('Id',''))]+[0])+1
next_pic=max([int(x) for x in root.xpath('//wp:docPr/@id',namespaces=NS)]+[0])+1
added={}

def figure(number,caption,width=6.3):
    global next_rid,next_pic
    path=figs[number]
    temp=Document(); rr=temp.add_paragraph().add_run(); rr.add_picture(str(path),width=Inches(width))
    image_run=deepcopy(rr._r)
    rid=f'rId{next_rid}'; next_rid+=1
    for blip in image_run.xpath('.//a:blip'): blip.set('{'+R+'}embed',rid)
    for prop in image_run.xpath('.//wp:docPr'):
        prop.set('id',str(next_pic)); prop.set('name',f'Рисунок {number}'); prop.set('descr',caption)
    next_pic+=1
    filename=f'lab3_figure_{number}.png'
    rel=etree.SubElement(rels,'{'+RELNS+'}Relationship'); rel.set('Id',rid); rel.set('Type',R+'/image'); rel.set('Target','media/'+filename)
    added['word/media/'+filename]=path.read_bytes()
    p=base_para('photo'); p.append(image_run); new_nodes.append(p)
    cap=base_para('caption'); cap.append(run('Рисунок '))
    for kind in ['begin','instruction','separate','value','end']:
        rr=etree.SubElement(cap,q('r'))
        if kind in ['begin','separate','end']:
            field=etree.SubElement(rr,q('fldChar')); field.set(q('fldCharType'),kind)
        elif kind=='instruction':
            field=etree.SubElement(rr,q('instrText')); field.set('{http://www.w3.org/XML/1998/namespace}space','preserve'); field.text=' SEQ Рисунок \\* ARABIC '
        else: etree.SubElement(rr,q('t')).text=str(number)
    cap.append(run(' - '+caption)); new_nodes.append(cap)

paragraph('Цель работы:','label')
paragraph('Доработать приложение Neko Plush и связать React с серверным API на Spring Boot. Организовать хранение пользователей, каталога, корзины, записей и платежей в PostgreSQL. Реализовать проверку форм, обработку загрузки и ошибок, а также оплату товаров и услуг с внутреннего баланса пользователя.')
paragraph('Ход работы:','label')
paragraph('За основу взято приложение из второй лабораторной работы. Клиентская часть сохранена в папке nekoplush, а рядом создана папка backend с проектом Spring Boot. Сервер Express заменён Java-приложением. Для обработки запросов подключены Spring Web, Spring Security, Spring Data JPA и Validation. В качестве базы данных используется PostgreSQL.')
figure(21,'Структура проекта и точка входа Spring Boot')
paragraph('При разработке интерфейс работает на порту 5173, сервер на 8080. В vite.config.js настроено перенаправление /api в Spring, поэтому клиент отправляет запросы по относительным адресам. Скрипт start.ps1 запускает отдельную базу проекта и обе части приложения. Пользователю доступен единый адрес магазина.')
paragraph('Структура БД описана миграциями Flyway. Таблица users хранит никнейм, email, хеш пароля, роль и баланс; roles содержит USER и ADMIN. В services находятся название, описание, длительность и цена услуги. appointments и appointment_items сохраняют запись и её состав, а payments содержит сумму и статус платежа.')
paragraph('Для продажи игрушек добавлены products, orders и order_items. В cart_items позиция связана либо с product_id, либо с service_id. Ограничение CHECK запрещает одновременно указать оба значения или оставить оба пустыми. Аналогичное ограничение связывает платёж ровно с одним заказом или записью.')
figure(22,'Миграция баланса и связей корзины с товарами и услугами')
paragraph('Начальный баланс каждого аккаунта равен 10 000 рублей. Он хранится в NUMERIC(12,2), а ограничение balance >= 0 исключает отрицательный остаток. Существующим аккаунтам сумма начисляется миграцией один раз. Новая регистрация создаёт такой же начальный баланс; повторный вход и перезапуск сервера его не восстанавливают.')
paragraph('Статический массив каталога заменён запросами GET /api/products и GET /api/services. В StoreContext данные загружаются через Promise.all. До получения ответа показывается «Загружаем каталог…», при ошибке появляется сообщение с повторным запросом. Полученные массивы проверяются перед отображением: цена должна быть числом, а длительность услуги положительным целым значением.')
figure(23,'Получение JSON и обработка ошибочного ответа API')
paragraph('Общий модуль src/api/client.js отправляет fetch с credentials: same-origin. Для изменяющих запросов предварительно запрашивается CSRF-токен и добавляется в заголовок. Проверяются HTTP-статус и формат JSON. AbortController ограничивает ожидание 15 секундами. Ошибки сети, некорректного ответа и отдельных полей передаются интерфейсу понятными сообщениями.')
paragraph('В начале страницы оставлены десять плюшевых игрушек с фотографиями, названиями и ценами. Ниже размещена категория услуг мастерской. Для услуги выводятся описание, длительность и стоимость, изображения не используются. Кнопки категорий переходят к нужному разделу страницы. Описания самих категорий и описания игрушек убраны, чтобы каталог оставался компактным.')
figure(24,'Карточки услуг с описанием, длительностью и ценой')
paragraph('Авторизация перенесена в AuthController. Регистрация принимает никнейм, email и пароль; форма входа содержит email и пароль. В React проверяются обязательность полей, формат почты, никнейм от 2 до 60 символов и пароль не короче 8 символов. Повторная проверка выполняется Spring Validation. Ошибки отображаются рядом с соответствующими полями.')
figure(25,'Сообщения при отправке пустой формы регистрации',3.0)
paragraph('Перед сохранением email приводится к нижнему регистру, а повторный адрес отклоняется. BCrypt записывает в БД хеш вместо открытого пароля. Новому аккаунту сервер назначает роль USER. При неверном входе возвращается HTTP 401 и сообщение «Неверная почта или пароль». После успешного входа идентификатор сессии передаётся в HttpOnly cookie с SameSite=Lax.')
paragraph('Маршруты /api/auth/me и /api/auth/logout проверяют текущий вход и завершают сессию. Каталог открыт гостям, а корзина, записи и заказы доступны после авторизации. Сервер определяет пользователя по сессии, а не по переданному из формы идентификатору. Поэтому запрос к чужой записи не даёт доступа к её оплате. После перезапуска Spring требуется повторный вход, но данные аккаунта сохраняются.')
paragraph('Корзина перенесена из localStorage в PostgreSQL. GET /api/cart возвращает позиции, общее количество и отдельные суммы для товаров и услуг. POST /api/cart/items добавляет позицию, PATCH меняет количество, DELETE удаляет её. Цена и итог вычисляются сервером по данным каталога. Количество ограничено диапазоном от 1 до 99.')
figure(26,'Разделение корзины и удаление позиции кнопкой «−»')
paragraph('В интерфейсе товары и услуги показаны отдельными блоками. Кнопка «+» увеличивает количество, «−» уменьшает его, а при одной единице удаляет позицию. Отдельная кнопка удаления не используется. После ответа API обновляются сумма и счётчик меню. При смене аккаунта StoreProvider пересоздаётся по user.id и загружает корзину выбранного пользователя.')
paragraph('Для игрушек предусмотрена кнопка «Оплатить игрушки». Сервер сохраняет заказ и цены его позиций, списывает сумму с баланса и удаляет из корзины только оплаченные товары. Для услуг сначала выбираются будущая дата и время. POST /api/appointments создаёт запись со статусом PENDING_PAYMENT, сохраняет состав и очищает только раздел услуг. Её оплата выполняется в личном кабинете отдельным запросом.')
figure(27,'Проверка владельца записи и списание средств с баланса')
paragraph('Операция оплаты выполняется в транзакции. Метод lock блокирует строку пользователя через PESSIMISTIC_WRITE, после чего debit сравнивает остаток с суммой. При достаточном балансе сумма вычитается, платёж получает SUCCEEDED, а запись CONFIRMED. При нехватке средств возвращается HTTP 402. Транзакция откатывается, поэтому не возникает частичного списания.')
paragraph('Повторная оплата уже оплаченной записи возвращает её текущее состояние без нового списания. Для покупки игрушек клиент передаёт checkoutKey; сочетание пользователя и ключа уникально. Повтор такого запроса возвращает прежний заказ. Блокировка одной строки пользователя также не позволяет двум одновременным платежам потратить один и тот же остаток.')
paragraph('Проверка выполнена с начальным балансом 10 000 рублей. Две игрушки Венти по 1 490 рублей оплачены на 2 980 рублей, остаток составил 7 020 рублей. Запись на ремонт за 990 рублей уменьшила его до 6 030 рублей. Покупка пяти Венти на 7 450 рублей была отклонена: баланс и товары в корзине сохранились.')
figure(28,'Отказ в оплате при недостаточном балансе',3.1)
paragraph('При успешном списании воспроизводится payment.mp3, при ответе 402 используется прежний insufficient-funds.mp3. В PaymentContext звуковой контекст активируется при нажатии, а нужный файл выбирается после ответа сервера. Ошибка сети не подменяется сообщением о нехватке денег. Если звук недоступен, интерфейс позволяет повторить его воспроизведение.')
figure(29,'Таймер уведомления и выбор звука по результату оплаты')
paragraph('Сообщение об успехе или ошибке выводится прямо под соответствующей кнопкой. usePaymentNotice сохраняет его в состоянии и удаляет через setTimeout с задержкой 3 000 мс. Очистка useEffect отменяет старый таймер при повторном сообщении или удалении компонента. После успешной покупки блок товаров сохраняется на это время, чтобы уведомление не исчезало вместе с очищенной корзиной.')
paragraph('Личный кабинет показывает никнейм, текущий баланс, заказы игрушек и записи на услуги. Статусы и состав загружаются с API. Во время оплаты повторное нажатие блокируется. Обновление страницы сохраняет остаток и историю. Расчёты выполняются внутри приложения: банковские карты и внешний платёжный сервис не используются.')
figure(30,'Результаты интеграционных тестов сервера и сборки клиента')
paragraph('Команда mvnw.cmd clean verify завершилась успешно: выполнено 9 тестов без ошибок. Проверены регистрация, вход и выход, CSRF, раздельные корзины, оплата ровно до нуля, нехватка средств, повторные запросы и одновременные списания. Сборка npm run build также прошла. В браузере проверены формы, удаление товаров и услуг кнопкой «−», сохранение баланса и исчезновение уведомлений через 3 секунды.')
paragraph('Вывод:','label')
p=paragraph('Приложение Neko Plush подключено к API на Spring Boot и PostgreSQL. Реализованы регистрация с никнеймом, серверная корзина, записи и оплата с баланса. Освоены запросы к API, проверка данных, миграции и транзакции. Тесты подтвердили корректное списание средств.')
pp=p.find(q('pPr'))
if pp is None: pp=etree.Element(q('pPr')); p.insert(0,pp)
etree.SubElement(pp,q('keepLines'))

sect=body.find(q('sectPr'))
for p in new_nodes: body.insert(body.index(sect),p)
# Extend the existing linked contents, keeping its style and field convention.
toc=deepcopy(refdoc.paragraphs[34]._p)
toc.attrib.clear()
for node in toc.iter():
    for name,value in list(node.attrib.items()):
        if value=='lab2': node.set(name,'lab3')
    if node.tag==q('instrText') and node.text: node.text=node.text.replace('lab2','lab3')
    if node.tag==q('t') and node.text:
        node.text=node.text.replace('Лабораторная работа № 2','Лабораторная работа № 3')
        if node.text=='10': node.text='19'
# Locate the source contents entry in this XML tree (not in the python-docx tree).
toc_source=next(p for p in body.findall(q('p')) if ''.join(p.itertext()).find('PAGEREF lab2')>=0 and p.find(q('pPr')) is not None)
body.insert(body.index(toc_source)+1,toc)

updated={'word/document.xml':etree.tostring(root,xml_declaration=True,encoding='UTF-8',standalone=True),
         'word/_rels/document.xml.rels':etree.tostring(rels,xml_declaration=True,encoding='UTF-8',standalone=True)}
settings=etree.fromstring(source['word/settings.xml'])
upd=settings.find(q('updateFields'))
if upd is None: upd=etree.SubElement(settings,q('updateFields'))
upd.set(q('val'),'true')
updated['word/settings.xml']=etree.tostring(settings,xml_declaration=True,encoding='UTF-8',standalone=True)
with zipfile.ZipFile(OUT,'w',zipfile.ZIP_DEFLATED) as z:
    for name,data in source.items(): z.writestr(name,updated.get(name,data))
    for name,data in added.items(): z.writestr(name,data)

# Confirm original paragraphs/sections and package parts are preserved.
for before,element in zip(old_xml,old_children):
    assert before==etree.tostring(element)
with zipfile.ZipFile(OUT) as z:
    changed=[name for name,data in source.items() if z.read(name)!=data]
assert set(changed)==set(updated)
metadata={'reference_sha256':hashlib.sha256(REF.read_bytes()).hexdigest(),'changed_parts':changed,'added_figures':list(figs),'new_paragraphs':len(new_nodes),'output':str(OUT.resolve())}
(BASE/'build-metadata.json').write_text(json.dumps(metadata,ensure_ascii=False,indent=2),encoding='utf-8')
(BASE/'artifact.md').write_text('''# Contract for the scoped report addition
Reference: reference.docx; 18 pages; one A4 section. Existing labs remain unchanged.
Page: 210 x 297 mm; margins top/bottom 20 mm, left 30 mm, right 15 mm.
Normal: Times New Roman 14 pt, justified, 1.5 lines, first-line indent 1.25 cm.
Heading 1: 16 pt, centered, new page. Labels: Normal with bold run.
Figure paragraphs: source Фотография style, centered, keep with following caption.
Captions: source Caption style, Times New Roman 12 pt, single line, centered.
Scope: append laboratory 3; add lab3 contents entry and bookmark; SEQ figures 21–30.
Preserve: every original body element and all original package parts except document.xml,
document relationships and settings updateFields. Original styles/numbering/media are byte-identical.
The user's original file is replaced only after rendering and review; retain a backup.
''',encoding='utf-8')
print(json.dumps(metadata,ensure_ascii=False))
