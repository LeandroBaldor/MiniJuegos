# Land of Fighters: separa el dibujo del Mecha Rojo (el PNG del usuario, con fondo transparente) en piezas articulables y
# oscurece lo que estaba tapado por otra pieza. Uso: python3 cortar_mecha.py mecha.png carpeta  (necesita pillow, numpy y opencv)
import sys, json
from PIL import Image, ImageDraw, ImageFilter
import numpy as np, cv2
src=Image.open(sys.argv[1]).convert('RGBA'); W,H=src.size; out=sys.argv[2]
P={
'head':[(587,103),(604,105),(603,192),(618,172),(652,148),(697,148),(720,168),(737,188),(745,196),(746,125),(761,127),(758,200),(756,235),(749,273),(728,292),(704,308),(696,321),(662,319),(640,302),(622,298),(606,276),(592,255),(574,248),(576,200),(586,190)],
'podN':[(0,0),(545,0),(545,100),(515,180),(472,207),(459,216),(458,251),(430,247),(400,243),(366,257),(330,272),(303,293),(290,345),(190,345),(200,250),(100,240)],
'padN':[(400,242),(453,251),(512,268),(522,312),(508,347),(476,371),(447,354),(383,387),(347,363),(352,322),(325,322),(303,350),(288,379),(276,352),(283,325),(303,292),(330,271),(366,256)],
'upN':[(318,322),(352,322),(347,363),(383,387),(400,381),(427,405),(420,442),(400,470),(375,488),(345,492),(332,470),(318,455),(300,440),(290,432),(270,415),(276,385),(303,350)],
'foreN':[(270,425),(290,430),(318,455),(332,470),(345,492),(352,520),(330,570),(330,660),(250,712),(90,700),(90,540),(110,480),(180,395),(255,395),(262,425)],
'podF':[(640,170),(700,60),(840,55),(1010,95),(1010,150),(960,250),(905,280),(878,283),(866,314),(808,304),(790,280),(775,262),(752,262),(757,235),(758,200),(761,126),(746,125),(745,196),(737,188),(720,168),(697,148),(655,148)],
'padF':[(806,304),(858,306),(895,330),(918,385),(912,440),(895,455),(868,419),(845,416),(845,385),(840,350),(822,328),(812,318)],
'upF':[(845,415),(870,418),(895,453),(893,488),(885,497),(865,512),(850,535),(822,545),(800,532),(782,508),(795,480),(812,455),(830,430)],
'foreF':[(866,512),(885,497),(895,489),(912,502),(935,462),(975,468),(1030,515),(1062,502),(1100,500),(1160,550),(1170,590),(1138,660),(1078,697),(1040,695),(1012,672),(945,665),(885,645),(832,612),(820,575),(832,548),(850,535)],
'thigh':[(790,648),(798,638),(815,626),(860,638),(912,690),(927,730),(924,757),(948,778),(936,805),(931,842),(905,853),(888,810),(850,798),(812,810),(795,828),(708,795),(708,762),(728,735),(742,695),(752,645)],
'shin':[(803,838),(815,812),(850,798),(886,812),(905,846),(915,848),(930,838),(930,795),(948,755),(978,742),(1010,752),(1033,805),(1031,880),(1012,958),(992,966),(995,1000),(998,1027),(960,1045),(934,1060),(930,1077),(904,1084),(886,1066),(870,1064),(835,1062),(810,1048),(812,1015),(765,1005),(735,965),(740,895),(762,862),(790,850)],
'foot':[(755,1060),(790,1046),(812,1050),(835,1062),(870,1064),(886,1066),(904,1084),(930,1077),(934,1060),(960,1045),(1000,1025),(1045,1040),(1073,1075),(1070,1110),(1090,1140),(1155,1163),(1190,1230),(1185,1262),(715,1262),(715,1225),(750,1160),(755,1120)],
'pelvis':[(430,605),(445,570),(490,535),(545,540),(600,565),(607,578),(662,580),(680,562),(745,560),(750,567),(785,560),(800,570),(815,625),(797,640),(790,648),(752,645),(742,695),(728,735),(708,772),(660,772),(620,765),(600,745),(575,740),(575,725),(556,680),(550,640),(500,605),(470,612),(435,626)],
}
SS=3
def mask(poly):
    m=Image.new('L',(W*SS,H*SS)); ImageDraw.Draw(m).polygon([(x*SS,y*SS) for x,y in poly],fill=255); return np.asarray(m.resize((W,H),Image.LANCZOS)).astype(float)/255
M={k:mask(v) for k,v in P.items()}
M['pelvis']=np.clip(M['pelvis'],0,1)
legN=mask([(360,750),(358,725),(383,668),(395,645),(435,625),(470,612),(500,605),(550,640),(556,680),(575,725),(572,745),(550,785),(500,850),(500,1330),(0,1330),(0,760)])
box=mask([(385,190),(860,190),(850,300),(835,560),(800,600),(430,600),(370,530),(370,330)])
M['torso']=box.copy()
for k in ('head','podN','padN','upN','foreN','podF','padF','upF','foreF','pelvis','thigh'): M['torso']*=1-M[k]
a=np.asarray(src).astype(np.uint8); rgb,al=a[...,:3].copy(),a[...,3]/255.
# el color de los bordes transparentes, tomado de adentro
hard=(al>.9).astype(np.uint8)
def save(k,m,fill=None):
    al2=al*m; col=rgb.copy()
    if fill is not None: # rellena lo que estaba tapado por otra pieza
        dark=(np.random.default_rng(3).normal(0,1,(H//6+1,W//6+1,1))*3+np.array([25,22,24])); dark=cv2.resize(np.repeat(dark,1,2),(W,H),interpolation=cv2.INTER_CUBIC)
        g=fill[...,None]*np.clip(1-al2[...,None],0,1)
        res=col*al2[...,None]+dark*g; na=al2+(1-al2)*fill; col=np.where(na[...,None]>0,res/np.maximum(na[...,None],1e-3),0); al2=na
    op=cv2.morphologyEx((al2>.4).astype(np.uint8),cv2.MORPH_OPEN,np.ones((7,7))); al2=al2*cv2.dilate(op,np.ones((5,5))) # sin hilitos sueltos
    n,lab,st,_=cv2.connectedComponentsWithStats((al2>.12).astype(np.uint8)); big=max(st[1:,4]); keep=np.isin(lab,[i for i in range(1,n) if st[i,4]>big*.03]); al2=al2*cv2.dilate(keep.astype(np.uint8),np.ones((3,3)))
    im=np.dstack([np.clip(col,0,255),al2*255]).round().astype(np.uint8); im=Image.fromarray(im,'RGBA'); b=im.getchannel('A').point(lambda v:255 if v>8 else 0).getbbox(); im.crop(b).save(f'{out}/{k}.png'); return b
boxes={}
fills={'head':None,
 'torso':mask([(500,250),(600,235),(760,255),(815,330),(836,352),(834,400),(800,480),(775,601),(585,601),(520,530),(470,500),(430,480),(420,420),(400,380),(395,330),(420,280)]),
 'thigh':mask([(752,645),(790,630),(815,626),(812,700),(740,700)]),
 'pelvis':mask([(500,560),(800,565),(800,660),(752,690),(560,700),(500,620)]),
 'podF':mask([(655,150),(760,125),(790,200),(790,262),(752,262),(735,215)])}
for k,m in M.items(): boxes[k]=save(k,m,fills.get(k))
json.dump(boxes,open(f'{out}/boxes.json','w'))
# todas las piezas en una sola imagen, y dónde quedó cada una: [x, y, ancho, alto, x en el dibujo, y en el dibujo]
use=['torso','podN','podF','foreF','thigh','shin','foot','pelvis','head','padN','upN','padF']; x=y=row=0; at={}; sheet=Image.new('RGBA',(1150,1150))
for k in sorted(use,key=lambda k:boxes[k][1]-boxes[k][3]):
    i=Image.open(f'{out}/{k}.png')
    if x+i.width>1150: x=0; y+=row+4; row=0
    sheet.paste(i,(x,y)); at[k]=[x,y,i.width,i.height,boxes[k][0],boxes[k][1]]; x+=i.width+4; row=max(row,i.height)
sheet.crop((0,0,1150,y+row)).save(f'{out}/mecha-rojo.webp',quality=90,method=6); json.dump(at,open(f'{out}/mecha-rojo.json','w')); print(json.dumps(at),y+row)
