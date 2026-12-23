"""Regenerate the static invoices with ReportLab and Arial on Windows."""
import json
from pathlib import Path
from reportlab.pdfgen.canvas import Canvas
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.lib.utils import simpleSplit

for name, suffix in [('Regular',''),('Bold','bd')]:
    pdfmetrics.registerFont(TTFont(name, f'C:/Windows/Fonts/arial{suffix}.ttf'))

def read(name):
    return json.loads(Path('src/mocks/'+name+'.json').read_text(encoding='utf8'))

def price(n):
    return f'{n/100:,.2f}'.replace(',', ' ').replace('.', ',')

data = read('order')
for order in read('history'):
    if order['number'] != '853210':
        continue
    number = order['number']
    date = '08.12.2026'
    c = Canvas(f'public/materials/invoice-{number}-v2.pdf',pagesize=(595,842))
    c.setTitle('Счёт № '+number)
    c.setAuthor('СантехКомплект')
    ink, purple = '#1b1b38','#6444df'

    def text(x,y,value,size=10,font='Regular',color=ink,right=False):
        c.setFillColor(color)
        c.setFont(font,size)
        (c.drawRightString if right else c.drawString)(x,842-y,str(value))

    text(36,55,'Гектор',21,'Bold',purple)
    text(559,53,'Заявка № '+number,10,right=True)
    text(36,105,f'Счёт № {number} от {date}',21,'Bold')
    text(36,141,'Поставщик',10,'Bold')
    text(132,141,'ООО «СантехКомплект»')
    text(132,160,'ИНН 0000000000 · КПП 000000000')
    text(132,179,'Банк получателя: АО «Банк Расчётов»')
    text(132,198,'БИК 000000000 · счёт 00000000000000000000')
    text(132,217,'Корр. счёт 00000000000000000000')
    text(36,244,'Покупатель',10,'Bold')
    text(132,244,data['payer']['name']+'   ·   '+data['payer']['address'])
    c.setFillColor('#efebff')
    c.rect(36,542,523,31,fill=1,stroke=0)
    for x,label in [(45,'№'),(68,'Наименование'),(375,'Кол-во'),(455,'Цена, ₽'),(548,'Сумма, ₽')]:
        text(x,289,label,9,'Bold',purple,x>300)
    y,total=323,0
    rows=[i for i in data['items'] if i['id'] in order['ids'] and i['status']=='matched']
    for index,i in enumerate(rows,1):
        text(45,y,index,9)
        for k,line in enumerate(simpleSplit(i['clientName'],'Regular',9,240)):
            text(68,y+k*12,line,9)
        text(375,y,str(i['quantity'])+' '+i['unit'],9,right=True)
        text(455,y,price(i['unitPriceKopecks']),9,right=True)
        text(548,y,price(i['lineTotalKopecks']),9,'Bold',right=True)
        total+=i['lineTotalKopecks']
        y+=46
        c.setStrokeColor('#e5e5ee')
        c.line(36,842-y+18,559,842-y+18)
    text(548,y+14,'Итого   '+price(total)+' ₽',16,'Bold',purple,True)
    text(36,y+54,'В счёт включены полученные товары.')
    c.save()
