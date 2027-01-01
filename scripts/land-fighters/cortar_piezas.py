# Land of Fighters: separa en piezas a los personajes de `piezas.py` (Black Ninja, Cyborg Heart, Drácula, Green Ninja,
# Evil Shark, Mutante X, Ranger y Spider). Uso: python3 cortar_piezas.py nombre carpeta   (los mismos programas que
# cortar_luchador.py, y `rellenar` compilado). A diferencia de aquel, cada pieza tiene su contorno y lo que estaba tapado
# se rellena siempre copiando la textura de la misma pieza.
import sys, json, os, subprocess
import numpy as np, cv2
from PIL import Image, ImageDraw
from scipy import ndimage as nd
from skimage.graph import route_through_array
from piezas import CFG
from piezas2 import CFG2
CFG.update(CFG2)
AQUI=os.path.dirname(os.path.abspath(__file__)); name,out=sys.argv[1:3]; os.makedirs(out,exist_ok=True); C=CFG[name]
FOTO=f'{AQUI}/{name}'; a=np.asarray(Image.open(FOTO+('.png' if os.path.exists(FOTO+'.png') else '.webp')).convert('RGBA')).copy(); H,W=a.shape[:2]
a[a[...,3]<(110 if name=='dracula' else 40)]=0; lab,n=nd.label(a[...,3]>0); sz=nd.sum(a[...,3]>0,lab,range(1,n+1)); a[~np.isin(lab,[i+1 for i in range(n) if sz[i]>400])]=0
rgb=a[...,:3].astype(np.float32); al=np.minimum(1,a[...,3]/250.).astype(np.float32); lum=cv2.GaussianBlur(rgb.max(2),(0,0),1.2)/255
yy,xx=np.mgrid[0:H,0:W].astype(np.float32); P=C['at']; E=lambda n:cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(n,n))
def wire(p,q): # en las armaduras el corte sigue la línea oscura más cercana
    (x0,y0),(x1,y1)=p,q; ok=lambda x,y:0<=x<W and 0<=y<H and al[y,x]>.5
    if not ok(x0,y0) or not ok(x1,y1) or np.hypot(x1-x0,y1-y0)<6: return [p]
    r=14; bx,by=max(0,min(x0,x1)-r),max(0,min(y0,y1)-r); g=np.mgrid[by:min(H,max(y0,y1)+r+1),bx:min(W,max(x0,x1)+r+1)]; d=abs((g[1]-x0)*(y1-y0)-(g[0]-y0)*(x1-x0))/np.hypot(x1-x0,y1-y0)
    s=(slice(by,by+g.shape[1]),slice(bx,bx+g.shape[2])); c=(.03+np.clip(lum[s]-.1,0,1)**1.3)*(1+.03*d)+np.where(d>r,50,0)+np.where(al[s]<.5,.6,0)
    path,_=route_through_array(c,(y0-by,x0-bx),(y1-by,x1-bx),fully_connected=True,geometric=True); return [(x+bx,y+by) for y,x in path[:-1]]
def poly(pts,ink=False):
    if ink: pts=[q for i,p in enumerate(pts) for q in wire(p,pts[(i+1)%len(pts)])]
    m=Image.new('L',(W*2,H*2)); ImageDraw.Draw(m).polygon([(x*2+1,y*2+1) for x,y in pts],fill=255); return np.asarray(m.resize((W,H),Image.BOX)).astype(np.float32)/255
def disc(c,r,soft=8): return np.clip((r-np.hypot(xx-c[0],yy-c[1]))/soft+.5,0,1)
PL={k:poly(v,C.get('ink',False) and k not in C.get('tight',[])) for k,v in C['poly'].items()}
if 'red' in C: # las puntas de la vincha: solo lo rojo
    R=rgb; red=((R[...,0]>55)&(R[...,0]>R[...,1]*2.1)&(R[...,0]>R[...,2]*2.1)).astype(np.uint8); red=cv2.morphologyEx(cv2.morphologyEx(red,cv2.MORPH_CLOSE,E(9)),cv2.MORPH_OPEN,E(5)); PL['hang']=PL['hang']*cv2.GaussianBlur(cv2.dilate(red,E(5)).astype(np.float32),(0,0),1)
if 'blond' in C: # el pelo que cae sobre otra pieza: solo lo rubio
    R=rgb; gold=((R[...,0]>R[...,2]*1.3)&(R[...,0]>70)&(R[...,1]>R[...,2]*1.02)).astype(np.uint8); gold=cv2.morphologyEx(gold,cv2.MORPH_CLOSE,E(5)); PL['head']=PL['head']*np.where(xx<C['blond'],cv2.GaussianBlur(gold.astype(np.float32),(0,0),.8),1)
rE,rEF,rK,rA=C['r']; M={k:v.copy() for k,v in PL.items() if k not in('armN','armF','foreN','foreF')}
for s,r in(('N',rE),('F',rEF)):
    fo=PL['fore'+s]; arm=PL['arm'+s]=np.maximum(PL['arm'+s],fo); d=disc(P['el'+s],r); M['up'+s]=arm*np.maximum(1-fo,d); M['fore'+s]=arm*np.maximum(fo,d)
leg=np.maximum(np.maximum(PL['thighF'],PL['shin']),PL['foot']); M['shin']=leg*np.maximum(PL['shin']*(1-PL['foot']),np.maximum(disc(P['kneeF'],rK),disc(P['ankle'],rA))); M['foot']=leg*np.maximum(PL['foot'],disc(P['ankle'],rA*.8)); M['thighF']=leg*np.maximum(PL['thighF'],disc(P['kneeF'],rK*.8))
for k,us in C['under'].items():
    for t in(['up'+k[-1],'fore'+k[-1]] if k.startswith('arm') else [k]):
        for u in us: M[t]=M[t]*(1-cv2.dilate(PL[u]*al,E(7)))
for k in C.get('drop',[]): M.pop(k)
def patchfill(known,hole,src=()): # `src`: otros pedazos del dibujo de donde también puede copiar
    global rgb
    s=2; k0=cv2.erode((known>.95).astype(np.uint8),E(7));
    for x0,y0,x1,y1 in C.get('avoid',[]): k0[y0:y1,x0:x1]=0; hole=hole if 'socket' not in C else hole&~((yy>=y0)&(yy<y1)&(xx>=x0)&(xx<x1))
    ys,xs=np.where((hole>0)|(k0>0)); b=(slice(max(0,ys.min()-10),ys.max()+11),slice(max(0,xs.min()-10),xs.max()+11)); I=cv2.resize(rgb[b],None,fx=1/s,fy=1/s,interpolation=cv2.INTER_AREA).astype(np.uint8); z=(I.shape[1],I.shape[0])
    K=cv2.resize(k0[b]*255,z,interpolation=cv2.INTER_AREA)>250; D=(cv2.resize(hole[b].astype(np.float32),z)>0)&~K
    for x0,y0,x1,y1 in src:
        q=cv2.resize(rgb[y0:y1,x0:x1],None,fx=1/s,fy=1/s,interpolation=cv2.INTER_AREA).astype(np.uint8); u=cv2.resize((al[y0:y1,x0:x1]>.95).astype(np.uint8)*255,(q.shape[1],q.shape[0]),interpolation=cv2.INTER_AREA)>250; h=max(I.shape[0],q.shape[0]); w0=I.shape[1]; pad=lambda m,w:np.pad(m,[(0,h-m.shape[0]),(0,w)]+[(0,0)]*(m.ndim-2)); I,K,D=pad(I,q.shape[1]+12),pad(K,q.shape[1]+12),pad(D,q.shape[1]+12); I[:q.shape[0],w0+12:]=q; K[:q.shape[0],w0+12:]=u
    z0,z=z,(I.shape[1],I.shape[0])
    for f,v in(('_i',I),('_k',K.astype(np.uint8)),('_d',D.astype(np.uint8))): v.tofile(f'{out}/{f}.raw')
    subprocess.check_call([f'{AQUI}/rellenar',out,str(z[0]),str(z[1])]); r=np.fromfile(f'{out}/_o.raw',np.uint8).reshape(I.shape)[:z0[1],:z0[0]]; g=rgb.copy(); g[b]=cv2.resize(r,(rgb[b].shape[1],rgb[b].shape[0]),interpolation=cv2.INTER_CUBIC); return g
def rounded(p):
    from scipy.interpolate import splprep,splev
    q=np.array(p+[p[0]],float).T; t,_=splprep(q,s=len(p)*60,per=True); return [tuple(v) for v in np.array(splev(np.linspace(0,1,200),t)).T]
SH,HP=C['hide']; F={k:poly(rounded(v) if k in('torso','tail') else v) for k,v in C.get('fill',{}).items()}
def capsule(p,q,r): # del hombro o la cadera hacia la articulación
    p,q=np.array(p,float),np.array(q,float); v=q-p; t=np.clip(((xx-p[0])*v[0]+(yy-p[1])*v[1])/(v@v),0,.6); return np.clip((r-np.hypot(xx-p[0]-t*v[0],yy-p[1]-t*v[1]))/8+.5,0,1)
for k,p,q,r in(('upN','shN','elN',SH),('upF','shF','elF',SH*.8),('thighN','hipN','kneeN',HP),('thighF','hipF','kneeF',HP)): F[k]=np.maximum(F.get(k,0),capsule(P[p],P[q],r)) # (y lo que diga `fill`)
boxes={}; S=.64
for k,m in M.items():
    al2=al*m; col=rgb
    if k in F:
        hole=(F[k]>.02)&(al2<.95); tube=C.get('ink') and k in('upN','upF')
        if tube: # en las armaduras, lo que asoma entre pieza y pieza es un caño oscuro
            p,q=(np.array(P[n+k[-1]],float) for n in('sh','el')); v=(q-p)/np.hypot(*(q-p)); d=np.abs(-(xx-p[0])*v[1]+(yy-p[1])*v[0])/(SH*.6); t=(xx-p[0])*v[0]+(yy-p[1])*v[1]; l=np.clip(1-d*d,0,1)**.5*(.72+.28*np.cos(t*.42)); g=np.stack([14+70*l,12+64*l,18+72*l],2); hole=hole&(d<1); F[k]=F[k]*(d<1)
        else: g=patchfill(al2,hole,C.get('src',{}).get(k,()))
        if k=='torso' and 'socket' in C: # el encastre del hombro, que se ve cuando el brazo se adelanta
            q=np.hypot(xx-P['shN'][0],yy-P['shN'][1])/C['socket']; F[k]=np.maximum(F[k]*(xx>P['shN'][0]),(q<1)*1.); hole=(F[k]>.02)&(al2<.95); ring=.35+.65*np.abs(np.sin(q*9.5))**.6; lit=np.clip(.75-(yy-P['shN'][1]+.5*(xx-P['shN'][0]))/C['socket']*.5,.25,1.3); g=np.where((q<1)[...,None],np.stack([84*ring*lit,78*ring*lit,86*ring*lit],2),g)
        if k=='torso' and 'back' in C: # la espalda: del color del lomo y con bultos de músculo
            B=C['back']; h=np.full((2,H,W),-60.,np.float32)
            for cx,cy,rx,ry,t,z in B['bumps']:
                u=((xx-cx)*np.cos(t)+(yy-cy)*np.sin(t))/rx; v=(-(xx-cx)*np.sin(t)+(yy-cy)*np.cos(t))/ry; b=np.where(u*u+v*v<1,np.sqrt(np.clip(1-u*u-v*v,0,1))*min(rx,ry)*.62+z,-60).astype(np.float32); h=np.stack([np.maximum(h[0],b),np.maximum(np.minimum(h[0],b),h[1])])
            cr=np.exp(-np.clip(h[0]-h[1],0,99)/5.)*(h[1]>-60); b=cv2.GaussianBlur(np.maximum(h[0],-14),(0,0),3); gx,gy=cv2.Sobel(b,cv2.CV_32F,1,0)/8,cv2.Sobel(b,cv2.CV_32F,0,1)/8; l=np.clip((.3*gx+.6*gy+.72)/np.sqrt(1+gx*gx+gy*gy),0,1); m2=cv2.GaussianBlur(((.42+.75*l)*(1-.5*cr)).astype(np.float32),(0,0),1.5)[...,None]
            f=np.clip((B['x'][1]-xx-.25*(yy-300))/(B['x'][1]-B['x'][0]),0,1); f=(f*f*(3-2*f))[...,None]; g=g*m2*((1-f)+f*np.array(B['tint'])*1.25)
        w=cv2.GaussianBlur((al2>.95).astype(np.float32),(0,0),1.5)[...,None]; w=np.clip(w*2-1,0,1); na=np.maximum(al2,F[k]); col=rgb*w+g*(1-w)*(.8 if k in('cape','tail') else .9)
        ed=cv2.GaussianBlur(((na>.5)&~nd.binary_erosion(na>.5,iterations=7)&(al2<.5)).astype(np.float32),(0,0),2.4)[...,None]; col=col*(1-ed*.7); al2=na
    if k not in('packN','packF','clawN','clawF','hang'): al2=al2*cv2.dilate(cv2.morphologyEx((al2>.35).astype(np.uint8),cv2.MORPH_OPEN,E(7)),E(11))
    lb,n=nd.label(al2>.1); sz=nd.sum(al2>.1,lb,range(1,n+1)); al2=al2*np.isin(lb,[i+1 for i in range(n) if sz[i]>max(sz)*.04])
    im=np.dstack([np.clip(col,0,255)*al2[...,None],al2*255]).astype(np.float32); im=cv2.resize(im,None,fx=S,fy=S,interpolation=cv2.INTER_AREA); A=im[...,3:]; im[...,:3]=np.where(A>1,im[...,:3]*255/np.maximum(A,1),0)
    i=Image.fromarray(np.clip(im,0,255).round().astype(np.uint8),'RGBA'); b=i.getchannel('A').point(lambda v:255 if v>8 else 0).getbbox(); i.crop(b).save(f'{out}/{k}.png'); boxes[k]=b
SW=900; x=y=row=0; at={}; sheet=Image.new('RGBA',(SW,3000))
for k in sorted(boxes,key=lambda k:boxes[k][1]-boxes[k][3]):
    i=Image.open(f'{out}/{k}.png')
    if x+i.width>SW: x=0; y+=row+4; row=0
    sheet.paste(i,(x,y)); at[k]=[x,y,i.width,i.height,*[round(v/S,1) for v in boxes[k][:2]],round(i.width/S,1),round(i.height/S,1)]; x+=i.width+4; row=max(row,i.height)
sheet=sheet.crop((0,0,SW,y+row)); sheet.save(f'{out}/{name}.webp',quality=86,method=6); json.dump(dict(at=P,floor=C['floor'],toe=C['toe'],heel=C['heel'],atlas=at),open(f'{out}/{name}.json','w')); print(name,sheet.size,os.path.getsize(f'{out}/{name}.webp'))
for f in('_i','_k','_d','_o'): os.path.exists(f'{out}/{f}.raw') and os.remove(f'{out}/{f}.raw')
