# Land of Fighters: separa el dibujo de un luchador (el PNG del usuario, parado en guardia y mirando a la derecha) en
# piezas articulables. Uso: python3 cortar_luchador.py tony|champ|mantis|karate|inferno|duro carpeta
# (necesita pillow, numpy, scipy, opencv, scikit-image y compilar rellenar.c: gcc -O3 -march=native -ffast-math rellenar.c -o rellenar -lm). Los puntos están en píxeles del PNG: entre dos puntos que caen
# adentro del dibujo, el corte sigue solo la línea de tinta más cercana. Lo que estaba tapado se rellena.
import sys, json, os
import numpy as np, cv2
from PIL import Image, ImageDraw
from scipy import ndimage as nd
from skimage.graph import route_through_array
from luchadores import CFG
AQUI=os.path.dirname(os.path.abspath(__file__))
name=sys.argv[1]; out=sys.argv[2]; os.makedirs(out,exist_ok=True); C=CFG[name]
a=np.asarray(Image.open(f'{AQUI}/{name}.png').convert('RGBA')).copy(); H,W=a.shape[:2]
a[a[...,3]<24]=0; lab,n=nd.label(a[...,3]>0); sz=nd.sum(a[...,3]>0,lab,range(1,n+1)); a[~np.isin(lab,[i+1 for i in range(n) if sz[i]>400])]=0
rgb=a[...,:3].astype(np.float32); al=np.minimum(1,a[...,3]/250.).astype(np.float32)
lum=cv2.GaussianBlur(rgb.max(2),(0,0),1.2)/255; inside=nd.binary_erosion(al>.9,iterations=3)
cost=.03+np.clip(lum-.12,0,1)**1.3
def wire(p,q):
    (x0,y0),(x1,y1)=p,q
    if not (0<=x0<W and 0<=y0<H and 0<=x1<W and 0<=y1<H and al[y0,x0]>.5 and al[y1,x1]>.5) or np.hypot(x1-x0,y1-y0)<6: return [p]
    r=16; bx0,by0=max(0,min(x0,x1)-r),max(0,min(y0,y1)-r); bx1,by1=min(W,max(x0,x1)+r+1),min(H,max(y0,y1)+r+1)
    yy,xx=np.mgrid[by0:by1,bx0:bx1]; L=np.hypot(x1-x0,y1-y0); d=abs((xx-x0)*(y1-y0)-(yy-y0)*(x1-x0))/L
    c=cost[by0:by1,bx0:bx1]*(1+.02*d)+np.where(d>r,50,0)+np.where(al[by0:by1,bx0:bx1]<.5,.6,0)
    path,_=route_through_array(c,(y0-by0,x0-bx0),(y1-by0,x1-bx0),fully_connected=True,geometric=True); return [(x+bx0,y+by0) for y,x in path[:-1]]
def snap(p):
    x,y=p
    if not(0<=x<W and 0<=y<H) or al[y,x]<.5: return p
    r=7; b=lum[max(0,y-r):y+r+1,max(0,x-r):x+r+1]+(al[max(0,y-r):y+r+1,max(0,x-r):x+r+1]<.5)*1.; j=np.unravel_index(b.argmin(),b.shape); return (max(0,x-r)+int(j[1]),max(0,y-r)+int(j[0]))
def poly(pts,ink=True):
    if ink: pts=[snap(p) for p in pts]; pts=[q for i,p in enumerate(pts) for q in wire(p,pts[(i+1)%len(pts)])]
    m=Image.new('L',(W*2,H*2)); ImageDraw.Draw(m).polygon([(x*2+1,y*2+1) for x,y in pts],fill=255); return np.asarray(m.resize((W,H),Image.BOX)).astype(np.float32)/255
yy,xx=np.mgrid[0:H,0:W].astype(np.float32)
def disc(c,r,soft=14): return np.clip((r-np.hypot(xx-c[0],yy-c[1]))/soft+.5,0,1)
def side(line): # lo que queda a la izquierda del dibujo si la línea baja (o a la derecha si sube, o arriba si va hacia la izquierda)
    p=[np.array(q,float) for q in line]; u=(p[0]-p[1])/np.hypot(*(p[0]-p[1])); v=(p[-1]-p[-2])/np.hypot(*(p[-1]-p[-2])); q=[p[0]+u*3000,*p,p[-1]+v*3000]; n=np.array([-(q[-1]-q[0])[1],(q[-1]-q[0])[0]]); n=n/np.hypot(*n)*4000
    m=Image.new('L',(W,H)); ImageDraw.Draw(m).polygon([tuple(t) for t in q]+[tuple(q[-1]+n),tuple(q[0]+n)],fill=255); m=np.asarray(m).astype(np.float32)/255; return cv2.GaussianBlur(m,(0,0),3)
fat=lambda m,n=9: cv2.dilate(m,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(n,n)))
P={k:tuple(v) for k,v in C['at'].items()}; M={}; soft=C.get('soft',True)
PL={k:poly(v) for k,v in C['poly'].items()}
if soft: # carne y tela: un brazo entero que se parte en el codo; las dos mitades comparten un disco para que doblen sin huecos
    for s in 'NF':
        arm=PL['arm'+s]; up=side(C['crease'+s]); d=disc(P['el'+s],C['rEl'][s=='F']); M['up'+s]=arm*np.maximum(up,d); M['fore'+s]=arm*np.maximum(1-up,d)
    split=side([C['crotch'],(C['crotch'][0]+C.get('lean',25),P['hipC'][1]-60)]); top=np.clip((yy-(P['hipC'][1]-15))/24,0,1); r=C['rKnee']; F,N=split,1-split
    kn=lambda k,a:side([(k[0]+100*np.cos(a),k[1]+100*np.sin(a)),(k[0]-100*np.cos(a),k[1]-100*np.sin(a))])
    noarm=(yy>P['hipC'][1]-40)*1.
    upF,upN=kn(P['kneeF'],C.get('cutF',-.4)),kn(P['kneeN'],C.get('cutN',.35)); 
    M['thighN']=N*top*noarm*np.maximum(upN,disc(P['kneeN'],r)); M['thighF']=F*top*noarm*np.maximum(upF,disc(P['kneeF'],r))
    an=np.clip((P['ankle'][1]-yy)/14+.5,0,1); M['shin']=F*np.maximum((1-upF)*an,np.maximum(disc(P['kneeF'],r)*(yy>P['kneeF'][1]-r),disc(P['ankle'],C['rAnkle'])*(1-upF))); M['foot']=F*(yy>P['kneeF'][1])*np.maximum(1-an,disc(P['ankle'],C['rAnkle']))
    band=np.clip((C['band']-yy)/40+.5,0,1)*(yy>P['waist'][1]-14) if 'band' in C else PL['pelvis']; M['pelvis']=band*(1-np.maximum(PL['armN'],PL['armF']))
    if 'band' not in C: # el faldón del kimono va aparte del pantalón
        for k in ('thighN','thighF'): M[k]=M[k]*(1-fat(PL['pelvis'],15))
    low=np.clip((P['waist'][1]+22-yy)/6,0,1); hs=np.clip(cv2.GaussianBlur(PL['head'],(0,0),1),0,1)
    M['torso']=(yy<P['waist'][1]-10)*(1-fat(PL['armN'],13))*(1-PL['armF'])*(1-hs*(1-poly(C['neck'],False)))
    M['head']=PL['head']*np.where(poly(C['neck'],False)>.5,cv2.GaussianBlur(PL['head'],(0,0),5)**2,1)
else:
    M.update({k:v for k,v in PL.items() if k!='torso'})
    for k,us in C.get('minus',{}).items():
        for u in us: M[k]=M[k]*(1-fat(PL[u],7)); rest=np.ones((H,W),np.float32)
    for k,v in PL.items():
        if k!='torso': rest=rest*(1-fat(v,7))
    M['torso']=PL['torso']*rest
def patchfill(img,known,hole):
    """Rellena `hole` copiando de lo que se ve de la misma pieza (de afuera hacia adentro) y lo funde."""
    s=2; k0=cv2.erode((known>.95).astype(np.uint8),np.ones((5,5))); ys,xs=np.where((hole>0)|(k0>0)); y0,y1,x0,x1=max(0,ys.min()-10),min(H,ys.max()+11),max(0,xs.min()-10),min(W,xs.max()+11)
    I=cv2.resize(img[y0:y1,x0:x1],None,fx=1/s,fy=1/s,interpolation=cv2.INTER_AREA).astype(np.uint8); K=cv2.resize(k0[y0:y1,x0:x1]*255,(I.shape[1],I.shape[0]),interpolation=cv2.INTER_AREA)>250; D=(cv2.resize(hole[y0:y1,x0:x1].astype(np.float32),(I.shape[1],I.shape[0]))>0)&~K
    np.save(f'{out}/_i.npy',I); I.tofile(f'{out}/_i.raw'); K.astype(np.uint8).tofile(f'{out}/_k.raw'); D.astype(np.uint8).tofile(f'{out}/_d.raw')
    import subprocess; subprocess.check_call([f'{AQUI}/rellenar',out,str(I.shape[1]),str(I.shape[0])]); R=np.fromfile(f'{out}/_o.raw',np.uint8).reshape(I.shape)
    big=img.copy(); big[y0:y1,x0:x1]=cv2.resize(R,(x1-x0,y1-y0),interpolation=cv2.INTER_CUBIC); return big
def smooth(known,hole): # piel o tela lisa: el color de alrededor, sin la tinta ni los tatuajes, fundido suave
    s=4; hsv=cv2.cvtColor(rgb.astype(np.uint8),cv2.COLOR_RGB2HSV); lo,hi=C['tone']; good=(known>.95)&np.all((hsv>=lo)&(hsv<=hi),axis=2); good=nd.binary_opening(good,iterations=2)
    w=cv2.resize(good.astype(np.float32),(W//s,H//s),interpolation=cv2.INTER_AREA); c=cv2.resize(rgb*good[...,None],(W//s,H//s),interpolation=cv2.INTER_AREA); num=np.zeros_like(c); den=np.zeros_like(w); 
    for sig,k in ((6,1),(14,.05),(30,.002),(70,.0001)): num+=cv2.GaussianBlur(c,(0,0),sig)*k; den+=cv2.GaussianBlur(w,(0,0),sig)*k
    g=cv2.resize(num/np.maximum(den[...,None],1e-9),(W,H),interpolation=cv2.INTER_CUBIC); n=np.random.default_rng(3).normal(0,1,(H,W)).astype(np.float32); return g*(1+(cv2.GaussianBlur(n,(0,0),1.1)*.05+cv2.GaussianBlur(n,(0,0),14)*.7)[...,None])
def curve(pts,n=60):
    p=np.array(pts,float)
    if len(p)<3: return p
    from scipy.interpolate import CubicSpline
    t=np.r_[0,np.cumsum(np.hypot(*np.diff(p,axis=0).T))]; return CubicSpline(t,p)(np.linspace(0,t[-1],n))
def muscles(): # volumen para lo que tapaba el brazo: cada músculo es un bulto (x, y, ancho, alto, giro, altura)
    h=np.full((2,H,W),-60.,np.float32)
    for cx,cy,rx,ry,t,z in C['muscles']:
        c,q=np.cos(t),np.sin(t); u=((xx-cx)*c+(yy-cy)*q)/rx; v=(-(xx-cx)*q+(yy-cy)*c)/ry; k=np.sqrt(np.clip(1-u*u-v*v,0,1))*min(rx,ry)*.62+z; k=np.where(u*u+v*v<1,k,-60).astype(np.float32)
        h=np.stack([np.maximum(h[0],k),np.maximum(np.minimum(h[0],k),h[1])])
    crease=np.exp(-np.clip(h[0]-h[1],0,99)/4.)*(h[0]>-60)*(h[1]>-60); out=cv2.GaussianBlur((h[0]<=-60).astype(np.float32),(0,0),4); b=cv2.GaussianBlur(np.maximum(h[0],-14),(0,0),2.6); gx=cv2.Sobel(b,cv2.CV_32F,1,0,ksize=3)/8; gy=cv2.Sobel(b,cv2.CV_32F,0,1,ksize=3)/8
    n=1/np.sqrt(1+gx*gx+gy*gy); l=np.clip((.32*gx+.62*gy+.72)*n,0,1); sh=.5+.78*l+.4*np.clip(l-.75,0,1); return cv2.GaussianBlur((sh*(1-.55*crease)*(1-.3*out)).astype(np.float32),(0,0),1.)[...,None]
def rounded(pts): # el contorno, redondeado
    from scipy.interpolate import splprep,splev
    p=np.array(pts+[pts[0]],float).T; t,_=splprep(p,s=len(pts)*30,per=True); return [tuple(q) for q in np.array(splev(np.linspace(0,1,200),t)).T]
def paint(g): # lo que se dibuja a mano sobre el relleno: `areas` de color, `lines` de tinta y `bones`
    if 'muscles' in C: g=g*muscles()*np.array(C.get('tint',(1.03,1.,.96)))
    for pts,c in C.get('areas',[]): m=cv2.GaussianBlur(poly(pts,False),(0,0),1.5)[...,None]; g=g*(1-m)+np.array(c,np.float32)*m
    def stroke(pts,w,blur=.8):
        m=np.zeros((H,W),np.uint8); q=curve(pts)
        for i in range(len(q)-1): cv2.line(m,tuple(np.round(q[i]*8).astype(int).tolist()),tuple(np.round(q[i+1]*8).astype(int).tolist()),255,max(1,int(round(w))),cv2.LINE_AA,3)
        return cv2.GaussianBlur(m.astype(np.float32)/255,(0,0),blur)[...,None]
    for pts,w,k in C.get('lines',[]): 
        m=stroke(pts,w*6,w*3)*k*.55; g=g*(1-m); m=stroke(pts,w)*k; g=g*(1-m)+np.array([20,12,10])*m
    for pts,w in C.get('bones',[]):
        for ww,c,dy in ((w+7,(16,11,9),0),(w,(112,88,66),0),(w*.72,(168,142,108),-w*.1),(w*.3,(214,194,156),-w*.2)): m=stroke([(x,y+dy) for x,y in pts],ww,1 if ww>w else 1.8); g=g*(1-m)+np.array(c)*m
        n=np.random.default_rng(int(pts[0][0])).random((H//5,W//5)).astype(np.float32); sp=cv2.resize((n>.985).astype(np.float32),(W,H))[...,None]*stroke(pts,w*.8); g=g*(1-sp*.55)
    return g
boxes={}; S=C.get('res',.7)
for k in C.get('drop',[]): M.pop(k,None)
for k,m in M.items():
    al2=al*m; col=rgb.copy()
    if C.get('fill',{}).get(k):
        f=poly(rounded(C['fill'][k]) if k=='torso' and soft else C['fill'][k],False)*(low if k=='torso' and soft else 1); hole=(f>.5)&(al2<.95)
        if k=='torso' and 'mirror' in C: # las placas del pecho, repetidas del otro lado y en sombra
            sx=np.clip(2*C['mirror']-xx,0,W-1).astype(np.float32); kn=cv2.GaussianBlur((al2>.95).astype(np.float32),(0,0),1); mk=cv2.remap(kn,sx,yy,cv2.INTER_LINEAR)[...,None]; mir=cv2.remap(rgb,sx,yy,cv2.INTER_LINEAR)*.62*mk+np.array(C['dark'],np.float32)*(1-mk)
        g=mir if k=='torso' and 'mirror' in C else (paint if k=='torso' else (lambda q:q))(smooth(al2,hole) if 'tone' in C else np.ones_like(rgb)*np.array(C['dark'],np.float32)) if (k=='torso' and not C.get('patch')) or (soft and k.startswith('thigh')) else patchfill(rgb,al2,hole)
        shade=C.get('shade',.9); w=cv2.GaussianBlur((al2>.95).astype(np.float32),(0,0),1.5)[...,None]; w=np.clip(w*2-1,0,1); na=np.maximum(al2,f); col=rgb*w+g*(1-w)*(1 if k=='torso' else shade)
        edge=(na>.5)&~nd.binary_erosion(na>.5,iterations=5)&(al2<.5); e=cv2.GaussianBlur(edge.astype(np.float32),(0,0),1.2)[...,None]; col=col*(1-e*.9)+12*e*.9; al2=na
    op=cv2.morphologyEx((al2>.35).astype(np.uint8),cv2.MORPH_OPEN,np.ones((5,5))) if soft or k!='head' else (al2>.1).astype(np.uint8); al2=al2*cv2.dilate(op,np.ones((7,7)))
    lb,n=nd.label(al2>.1); sz=nd.sum(al2>.1,lb,range(1,n+1)); al2=al2*np.isin(lb,[i+1 for i in range(n) if sz[i]>max(sz)*.03])
    im=np.dstack([np.clip(col,0,255)*al2[...,None],al2*255]).astype(np.float32); im=cv2.resize(im,None,fx=S,fy=S,interpolation=cv2.INTER_AREA); A=im[...,3:]; im[...,:3]=np.where(A>1,im[...,:3]*255/np.maximum(A,1),0)
    i=Image.fromarray(np.clip(im,0,255).round().astype(np.uint8),'RGBA'); b=i.getchannel('A').point(lambda v:255 if v>8 else 0).getbbox(); i.crop(b).save(f'{out}/{k}.png'); boxes[k]=b
SW=900; x=y=row=0; at={}; sheet=Image.new('RGBA',(SW,3000))
for k in sorted(boxes,key=lambda k:boxes[k][1]-boxes[k][3]):
    i=Image.open(f'{out}/{k}.png')
    if x+i.width>SW: x=0; y+=row+4; row=0
    sheet.paste(i,(x,y)); at[k]=[x,y,i.width,i.height,*[round(v/S,1) for v in boxes[k][:2]],round(i.width/S,1),round(i.height/S,1)]; x+=i.width+4; row=max(row,i.height)
sheet=sheet.crop((0,0,SW,y+row)); sheet.save(f'{out}/{name}.webp',quality=88,method=6); json.dump(dict(at={k:v for k,v in P.items()},floor=C['floor'],toe=C['toe'],heel=C['heel'],atlas=at),open(f'{out}/{name}.json','w')); print(name,sheet.size,os.path.getsize(f'{out}/{name}.webp'))
for f in ('_i.npy','_i.raw','_k.raw','_d.raw','_o.raw'):
    if os.path.exists(f'{out}/{f}'): os.remove(f'{out}/{f}')
