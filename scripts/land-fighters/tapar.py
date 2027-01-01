# Land of Fighters: tapa los huecos por donde se veía el fondo (axila, cuello, tobillo, rodilla, mochila). Es el ÚLTIMO paso, después de
# cortar_piezas.py: agranda cada pieza de la hoja ya armada por donde queda debajo de otra y la completa copiando su propia textura.
# Uso: python3 tapar.py entrada.webp entrada.json salida_sin_extension carpeta_temporal [clave=valor…]   (usa `rellenar` compilado)
import sys, json, os, subprocess
import numpy as np, cv2
from PIL import Image
from scipy import ndimage as nd
AQUI=os.path.dirname(os.path.abspath(__file__)); web,js,sal,tmp=sys.argv[1:5]; OPT=dict(a.split('=') for a in sys.argv[5:]); os.makedirs(tmp,exist_ok=True)
J=json.load(open(js)); P={k:np.array(v,float) for k,v in J['at'].items()}; SH=np.asarray(Image.open(web).convert('RGBA')); A=J['atlas']
S=np.median([v[2]/v[6] for v in A.values()]); U=np.hypot(*(P['neck']-P['hipC']))/430*S; M=int(90*S) # escala, medida del cuerpo y margen
E=lambda n:cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(n,n)); num=lambda k,d:float(OPT.get(k,d))
def fill(rgb,al,hole,solo=None):
    k=cv2.erode((al>.95).astype(np.uint8),E(5)); k=k if solo is None else k*solo; ys,xs=np.where((hole>0)|(k>0)); b=(slice(max(0,ys.min()-10),ys.max()+11),slice(max(0,xs.min()-10),xs.max()+11)); I=rgb[b].astype(np.uint8); K=k[b]; D=(hole[b]&(K==0)).astype(np.uint8)
    for f,v in(('_i',I),('_k',K),('_d',D)): np.ascontiguousarray(v).tofile(f'{tmp}/{f}.raw')
    r=subprocess.run([f'{AQUI}/rellenar',tmp,str(I.shape[1]),str(I.shape[0])],capture_output=True); g=rgb.copy()
    g[b]=np.fromfile(f'{tmp}/_o.raw',np.uint8).reshape(I.shape) if r.returncode==0 else cv2.inpaint(I,D,5,cv2.INPAINT_TELEA); return g
def hull(m):
    c,_=cv2.findContours(m.astype(np.uint8),cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_SIMPLE); o=np.zeros(m.shape,np.uint8)
    if c: cv2.fillPoly(o,[cv2.convexHull(np.vstack(c))],1)
    return o>0
JOINT={'foot':[('ankle','foot')],'shin':[('kneeF','knee'),('ankle','ankle')],'thighN':[('kneeN','knee'),('hipN','hip')],'thighF':[('kneeF','knee'),('hipF','hip')],'upN':[('elN','el'),('shN','sh')],'upF':[('elF','el'),('shF','sh')],'foreN':[('elN','el')],'foreF':[('elF','el')]}
R0=dict(foot=92,knee=84,ankle=60,hip=80,el=62,sh=70)
out={}
for k,(sx,sy,w,h,x,y,W,H) in A.items():
    im=np.pad(SH[sy:sy+h,sx:sx+w],((M,M),(M,M),(0,0))); al=im[...,3]/255.; rgb=im[...,:3].astype(np.float32); m=al>.5; yy,xx=np.mgrid[0:m.shape[0],0:m.shape[1]]
    at=lambda p:((P[p][0]-x)*S+M,(P[p][1]-y)*S+M); dist=lambda p:np.hypot(xx-at(p)[0],yy-at(p)[1]); g=m.copy()
    if k=='torso' and 'rehacer' in OPT: # un parche que había quedado feo: se vuelve a hacer copiando solo de `solo` (polígonos en píxeles de la pieza)
        draw=lambda t:np.stack([cv2.fillPoly(np.zeros(m.shape,np.uint8),[np.array([[float(v) for v in q.split(',')] for q in t1.split(';')],float).round().astype(int)+M],1) for t1 in t.split('|')]).max(0)
        bad=(draw(OPT['rehacer'])>0)&m; 
        if 'espejo' in OPT: # el pectoral tapado se copia, dado vuelta, del que se ve
            c=int(num('espejo',0))+M; X2=np.clip(2*c-xx,0,m.shape[1]-1); okk=bad&(al[yy,X2]>.95)&~bad[yy,X2]; base=np.where(okk[...,None],rgb[yy,X2],rgb); alb=np.where(okk,1,np.where(bad,0,al)); rest=bad&~okk
            t=fill(base,alb,rest,np.maximum(draw(OPT['solo']),okk.astype(np.uint8))); t=np.where(okk[...,None],base,t); w=cv2.GaussianBlur(bad.astype(np.float32),(0,0),2.5)[...,None]; rgb=rgb*(1-w)+t*.9*w
        if 'espejo' not in OPT: t=fill(rgb,np.where(bad,0,al),bad,draw(OPT['solo'])); soft=cv2.GaussianBlur(bad.astype(np.float32),(0,0),2)[...,None]; rgb=rgb*(1-soft)+t*.86*soft
    holes=nd.binary_fill_holes(m)&~m
    if k not in OPT.get('abierto','').split(','): g|=holes
    for p,r in JOINT.get(k,[]):
        if p not in P: continue
        c=dist(p)<num(r,R0[r])*U; g|=hull(m&c)&c
    if k=='torso' and num('torso',1):
        q=m&(yy>at('shN')[1]-60*U)&(yy<at('waist')[1]+10*U); parts=q|(dist('shN')<num('axila',46)*U)|(dist('shF')<num('axilaF',30)*U)|(dist('neck')<num('cuello',34)*U)
        if num('nuca',0): parts|=np.hypot(xx-at('neck')[0]+num('nucaX',80)*U,yy-at('neck')[1]+num('nucaY',40)*U)<num('nuca',0)*U # (el hueco entre el cuello y lo que lleva al hombro)
        if num('lomo',0): a,b=at('shN'),at('waist'); parts|=np.hypot(xx-a[0]-num('lomoX',.06)*(b[0]-a[0]),yy-a[1]-num('lomoY',.45)*(b[1]-a[1]))<num('lomo',0)*U
        g|=hull(parts)&(yy<at('waist')[1]+10*U)
    if k=='packN' and num('mochila',1): # de la mochila al hombro, renglón por renglón
        tx=at('shN')[0]; lo,hi=at('shN')[1]-num('arriba',70)*U,at('shN')[1]+num('abajo',90)*U
        for r in range(max(0,int(lo)),min(m.shape[0],int(hi))):
            c=np.where(m[r])[0]
            if len(c) and c[0]<tx: g[r,c[0]:int(max(c[-1],min(tx,m.shape[1]-1)))]=True
    g=cv2.morphologyEx(cv2.copyMakeBorder(g.astype(np.uint8),9,9,9,9,cv2.BORDER_CONSTANT,value=0),cv2.MORPH_CLOSE,E(7))[9:-9,9:-9]>0
    add=g&(al<.95); add&=nd.binary_dilation(g&~m,iterations=2)
    if (g&~m).sum()>6:
        t=fill(rgb,al,add); na=np.maximum(al,cv2.GaussianBlur(g.astype(np.float32),(0,0),.8)*(g|m)); W1=np.clip(al*2-1,0,1)[...,None]; deep=np.clip(nd.distance_transform_edt(~m)/(16*U),0,1)[...,None]
        col=rgb*W1+t*(1-W1)*(.88-.2*deep) # (más oscuro cuanto más adentro: queda a la sombra de lo que tiene adelante)
        edge=np.clip(1-nd.distance_transform_edt(na>.5)/3.2,0,1)[...,None]*(al<.5)[...,None]; col=col*(1-.6*edge); rgb=np.where((g|m)[...,None],col,rgb); al=na
    i=Image.fromarray(np.dstack([np.clip(rgb,0,255),al*255]).round().astype(np.uint8),'RGBA'); b=i.getchannel('A').point(lambda v:255 if v>8 else 0).getbbox(); out[k]=(i.crop(b),x+(b[0]-M)/S,y+(b[1]-M)/S)
SW=max(900,SH.shape[1]); X=Y=row=0; at={}; sheet=Image.new('RGBA',(SW,4000))
for k in sorted(out,key=lambda k:-out[k][0].height):
    i,x,y=out[k]
    if X+i.width>SW: X=0; Y+=row+4; row=0
    sheet.paste(i,(X,Y)); at[k]=[X,Y,i.width,i.height,round(x,1),round(y,1),round(i.width/S,1),round(i.height/S,1)]; X+=i.width+4; row=max(row,i.height)
sheet=sheet.crop((0,0,SW,Y+row)); sheet.save(sal+'.webp',quality=88,method=6); J['atlas']=at; json.dump(J,open(sal+'.json','w')); print(os.path.basename(sal),sheet.size,os.path.getsize(sal+'.webp'))
