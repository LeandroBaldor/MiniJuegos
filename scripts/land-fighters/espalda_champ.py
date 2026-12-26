# Retoca en assets/fighters/champ.webp lo que se ve del torso cuando la derecha se estira: le da a la espalda un contorno
# de músculo (en vez de una esquina recta) y la textura de la piel del dibujo. Se corre una sola vez después de
# cortar_luchador.py. Uso: python3 espalda_champ.py champ.webp champ.json
import sys, json
import numpy as np, cv2
from PIL import Image, ImageDraw
from scipy.interpolate import CubicSpline
f,j=sys.argv[1:3]; atlas=json.load(open(j))['atlas']; im=np.asarray(Image.open(f).convert('RGBA')).astype(np.float32).copy()
x,y,w,h=atlas['torso'][:4]; T=im[y:y+h,x:x+w].copy(); ux,uy,uw,uh=atlas['upN'][:4]; U=im[uy:uy+uh,ux:ux+uw]
# la trama: un pedazo del hombro, repetido en espejo, sin sus luces grandes
p=U[int(uh*.2):int(uh*.2)+90,int(uw*.38):int(uw*.38)+100,:3]; p=np.vstack([np.hstack([p,p[:,::-1]]),np.hstack([p,p[:,::-1]])[::-1]]); t=np.tile(p,(h//p.shape[0]+1,w//p.shape[1]+1,1))[:h,:w].astype(np.float32); hf=t-cv2.GaussianBlur(t,(0,0),9)
g=T[...,:3].mean(2); d=g-cv2.GaussianBlur(g,(0,0),2); sd=np.sqrt(cv2.GaussianBlur(d*d,(0,0),4)); smooth=np.clip((3.2-sd)/1.6,0,1); smooth=cv2.GaussianBlur(smooth,(0,0),3)[...,None]
T[...,:3]+=hf*smooth*.95
# el contorno
P=[(64,50),(36,62),(17,92),(14,130),(24,168),(33,205),(42,250),(50,300),(54,345)]; ys=[q[1] for q in P]; yy=np.arange(h); left=CubicSpline(ys,[q[0] for q in P])(np.clip(yy,50,345)); xx=np.arange(w)[None]
S=4; m=Image.new('L',(w*S,h*S),255); dr=ImageDraw.Draw(m); a=np.linspace(50,345,200); c=CubicSpline(ys,[q[0] for q in P])(a); dr.polygon([(-9,50*S),*[(cx*S,ay*S) for cx,ay in zip(c,a)],(-9,345*S)],fill=0); m=np.asarray(m.resize((w,h),Image.BOX)).astype(np.float32)/255
rim=cv2.erode(m,np.ones((5,5)))*np.ones_like(m); band=(yy[:,None]>50)&(yy[:,None]<345)&(xx<90); k=np.where(band,cv2.GaussianBlur(rim,(0,0),.8),1)[...,None]
shade=np.where(band,.55+.45*np.clip((xx-left[:,None])/34,0,1),1)[...,None]
T[...,:3]=(T[...,:3]*shade)*k+np.array([22,13,11])*(1-k); T[...,3]*=np.where(band|(xx<14)&(yy[:,None]>40),m,1)
im[y:y+h,x:x+w]=np.clip(T,0,255); Image.fromarray(im.round().astype(np.uint8),'RGBA').save(f,quality=92,method=6)
