# Land of Fighters: dibuja el escenario del octágono (jaula, lona, público y luces). Uso: python3 octagono.py salida.webp
# (necesita cairocffi, numpy, opencv y pillow). Las medidas son reales, en metros: la cámara está adentro de la jaula y la
# línea de pelea (z = 0) queda al 84 % del alto, igual que en los otros fondos.
import sys, math
import numpy as np, cv2, cairocffi as cairo
from PIL import Image
W,H=2640,1000; PX=250.; D=9.; EYE=1.5; F=PX*D; HOR=840-EYE*PX; A=4.57; rng=np.random.default_rng(11)
def pr(x,y,z): s=F/(D-z); return W/2+x*s, HOR-(y-EYE)*s
def layer(): sf=cairo.ImageSurface(cairo.FORMAT_ARGB32,W,H); return sf,cairo.Context(sf)
def arr(sf): return np.frombuffer(sf.get_data(),np.uint8).reshape(H,W,4)[...,[2,1,0,3]].astype(np.float32)
def over(b,l,k=1.): a=l[...,3:]/255*k; return b*(1-a)+l[...,:3]*k
def path(c,pts): c.move_to(*pts[0]); [c.line_to(*p) for p in pts[1:]]; c.close_path()
yy,xx=np.mgrid[0:H,0:W].astype(np.float32)
# el estadio, oscuro y azulado
img=np.zeros((H,W,3),np.float32); g=np.clip((yy/H),0,1)[...,None]; img+=np.array([10,13,26])*(1-g)+np.array([20,24,44])*g
img+=np.array([26,40,86])*np.exp(-((xx-W/2)/900)**2-((yy-330)/230)**2)[...,None]
# el público: filas de cabezas que se achican hacia el fondo
sf,c=layer()
for r in range(15,-1,-1):
    z=-A-2.2-r*1.05; h=.15+r*.42; s=F/(D-z); n=int(W/s/.5)+3; l=.35+.65*math.exp(-r/6)
    for i in range(n):
        if rng.random()<.07: continue
        x=(i-n/2)*.5+(r%2)*.25+rng.normal(0,.05); px,py=pr(x,h+1.0+rng.normal(0,.05),z); q=.115*s; hue=rng.integers(0,6)
        body=np.array([(34,38,58),(52,30,38),(28,44,60),(44,44,52),(30,30,44),(58,48,40)][hue])*l/255; skin=np.array([(96,70,60),(70,50,44),(110,84,72)][rng.integers(0,3)])*l/255*.8
        c.set_source_rgb(*body); c.save(); c.translate(px,py+q*3.1); c.scale(q*1.95,q*2.1); c.arc(0,0,1,math.pi,0); c.line_to(1,2.6); c.line_to(-1,2.6); c.restore(); c.fill()
        c.set_source_rgb(*skin); c.save(); c.translate(px,py); c.scale(q*.82,q); c.arc(0,0,1,0,7); c.restore(); c.fill()
        c.set_source_rgba(.5,.62,1,.35*l); c.set_line_width(max(1,q*.16)); c.arc(px,py,q*.9,-2.6,-.8); c.stroke()
        if rng.random()<.1: # brazo en alto
            c.set_source_rgb(*skin); c.set_line_width(q*.6); c.set_line_cap(cairo.LINE_CAP_ROUND); c.move_to(px+q*1.5,py+q*2.4); c.line_to(px+q*(1.8+rng.normal(0,.4)),py-q*1.9); c.stroke()
crowd=cv2.GaussianBlur(arr(sf),(0,0),2.6); img=over(img,crowd*np.array([1.3,1.3,1.3,1]))
sf,c=layer()
for _ in range(70): # celulares y flashes
    x,y=rng.uniform(0,W),rng.uniform(120,560); q=rng.uniform(1.2,3.4); c.set_source_rgba(.85,.92,1,rng.uniform(.35,.95)); c.arc(x,y,q,0,7); c.fill()
fl=arr(sf); img=over(img,cv2.GaussianBlur(fl,(0,0),1.2)); img+=cv2.GaussianBlur(fl[...,:3],(0,0),9)*1.4
# pantallas colgadas y la estructura de luces
def text(c,t,x,y,size,col,font='sans-serif'):
    c.select_font_face(font,cairo.FONT_SLANT_ITALIC,cairo.FONT_WEIGHT_BOLD); c.set_font_size(size); e=c.text_extents(t); c.move_to(x-e[2]/2-e[0],y-e[3]/2-e[1]); c.set_source_rgba(*col); c.show_text(t)
sf,c=layer()
for sx in (-1,1):
    x0,x1=W/2+sx*430,W/2+sx*900; ya,yb,yc,yd=108,250,268,88; path(c,[(x0,ya),(x1,yd),(x1,yc),(x0,yb)]); c.set_source_rgb(.03,.05,.1); c.fill_preserve(); c.set_source_rgb(.18,.22,.32); c.set_line_width(7); c.stroke()
    path(c,[(x0+sx*12,ya+10),(x1-sx*12,yd+12),(x1-sx*12,yc-12),(x0+sx*12,yb-10)]); gr=cairo.LinearGradient(x0,ya,x1,yc); a,b=((.75,.06,.08),(.25,.02,.06)) if sx<0 else ((.04,.2,.72),(.02,.07,.3)); gr.add_color_stop_rgb(0,*a); gr.add_color_stop_rgb(1,*b); c.set_source(gr); c.fill()
    text(c,'LAND OF',(x0+x1)/2,152,46,(1,1,1,.95)); text(c,'FIGHTERS',(x0+x1)/2,204,58,(1,.82,.2,1))
for y in (26,58):
    c.set_source_rgb(.12,.14,.2); c.set_line_width(7); c.move_to(0,y); c.line_to(W,y); c.stroke()
c.set_line_width(3)
for i in range(0,W,44): c.set_source_rgb(.1,.12,.18); c.move_to(i,26); c.line_to(i+22,58); c.line_to(i+44,26); c.stroke()
LAMPS=[W/2+i*230 for i in range(-5,6)]
for x in LAMPS: c.set_source_rgb(.05,.06,.09); c.rectangle(x-26,56,52,30); c.fill(); c.set_source_rgb(1,1,1); c.save(); c.translate(x,88); c.scale(22,7); c.arc(0,0,1,0,7); c.restore(); c.fill()
top=arr(sf); img=over(img,top); lam=np.where(top[...,:3].min(2,keepdims=True)>240,top[...,:3],0); img+=cv2.GaussianBlur(lam*(yy[...,None]<105),(0,0),16)*2.2
beams=np.zeros((H,W),np.float32)
for i,x in enumerate(LAMPS): m=np.zeros((H,W),np.uint8); t=x+(W/2-x)*.5; cv2.fillPoly(m,[np.array([(x-14,90),(x+14,90),(t+210,850),(t-210,850)],np.int32)],255); beams+=cv2.GaussianBlur(m.astype(np.float32)/255,(0,0),16)
img+=(beams*np.clip(1-(yy-90)/620,0,1)*24)[...,None]*np.array([.8,.9,1.15])
# la lona: vista de arriba y proyectada
S=200; T=int(2*A*S); sf=cairo.ImageSurface(cairo.FORMAT_ARGB32,T,T); c=cairo.Context(sf); m=T/2; octa=lambda r:[(m+r*S/math.cos(math.pi/8)*math.cos(math.pi/8+k*math.pi/4),m+r*S/math.cos(math.pi/8)*math.sin(math.pi/8+k*math.pi/4)) for k in range(8)]
c.set_source_rgb(.69,.68,.67); c.paint(); path(c,octa(A-.12)); c.set_source_rgb(.62,.08,.09); c.set_line_width(26); c.stroke(); path(c,octa(3.55)); c.set_source_rgb(.16,.17,.2); c.set_line_width(9); c.stroke()
path(c,octa(1.75)); c.set_source_rgb(.12,.13,.17); c.fill(); path(c,octa(1.66)); c.set_source_rgb(.93,.7,.12); c.set_line_width(10); c.stroke(); path(c,octa(1.55)); c.set_source_rgb(.7,.09,.1); c.fill()
text(c,'LAND OF',m,m-80,104,(1,1,1,1)); text(c,'FIGHTERS',m,m+62,112,(1,.84,.25,1))
for sx,co in ((-1,(.62,.08,.09)),(1,(.07,.2,.6))): path(c,[(m+sx*S*(A-.25),m-S*1.2),(m+sx*S*(A-.95),m-S*.75),(m+sx*S*(A-.95),m+S*.75),(m+sx*S*(A-.25),m+S*1.2)]); c.set_source_rgba(*co,.9); c.fill()
mat=np.frombuffer(sf.get_data(),np.uint8).reshape(T,T,4)[...,[2,1,0]].astype(np.float32).copy(order='C')
mat=np.ascontiguousarray(mat); n=cv2.GaussianBlur(rng.normal(0,1,(T,T)).astype(np.float32),(0,0),1); n/=n.std(); big=cv2.GaussianBlur(rng.normal(0,1,(T,T)).astype(np.float32),(0,0),50); big/=big.std(); mat*=(1+.035*n+.045*big)[...,None]
for _ in range(26): x,y=rng.integers(0,T,2); l=rng.integers(20,120); an=rng.uniform(0,3.14); cv2.line(mat,(int(x),int(y)),(int(x+l*math.cos(an)),int(y+l*math.sin(an))),(146,143,140),2,cv2.LINE_AA)
z2=2.9; src=[(0,0),(T,0),(T,m+z2*S),(0,m+z2*S)]; dst=[pr(-A,0,-A),pr(A,0,-A),pr(A,0,z2),pr(-A,0,z2)]
P=cv2.getPerspectiveTransform(np.float32(src),np.float32(dst)); fl=cv2.warpPerspective(cv2.GaussianBlur(mat,(0,0),.8),P,(W,H),flags=cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE)
sf,c=layer(); V=[(A/math.cos(math.pi/8)*math.cos(math.pi/8+k*math.pi/4),A/math.cos(math.pi/8)*math.sin(math.pi/8+k*math.pi/4)) for k in range(8)] # (x, z)
path(c,[pr(-A,0,z2),pr(-A,0,-A*math.tan(math.pi/8)),pr(-A*math.tan(math.pi/8),0,-A),pr(A*math.tan(math.pi/8),0,-A),pr(A,0,-A*math.tan(math.pi/8)),pr(A,0,z2),(W+900,H+40),(-900,H+40)]); c.set_source_rgb(1,1,1); c.fill(); mk=arr(sf)[...,:1]/255
light=(.5+.62*np.exp(-((xx-W/2)/1050)**2-((yy-810)/190)**2))[...,None]; ao=(1-.45*np.exp(-np.clip(yy-712,0,999)/22))[...,None]
img=img*(1-mk)+fl*light*ao*np.array([.93,.97,1.06])*mk
# la jaula: tejido, caños acolchados y postes. De atrás para adelante
def lerp(a,b,t): return a+(b-a)*t
HF=1.78; back=[((-A,1.893),(-A,-1.893)),((A,1.893),(A,-1.893)),((-A,-1.893),(-1.893,-A)),((A,-1.893),(1.893,-A)),((-1.893,-A),(1.893,-A))]
sf,c=layer()
for (x0,z0),(x1,z1) in back:
    L=math.hypot(x1-x0,z1-z0); q=lambda u,y:pr(lerp(x0,x1,u/L),y,lerp(z0,z1,u/L)); path(c,[q(0,.1),q(L,.1),q(L,HF),q(0,HF)]); c.set_source_rgba(.02,.025,.05,.3); c.fill(); st=.085; hh=HF-.1
    for k in range(int(-hh/st),int(L/st)+1):
        for d in (1,-1):
            u0,u1=k*st,k*st+hh; ys=(.1,HF) if d>0 else (HF,.1); t0,t1=max(0,(0-u0)/hh),min(1,(L-u0)/hh)
            if t1<=t0: continue
            p0,p1=q(lerp(u0,u1,t0),lerp(*ys,t0)),q(lerp(u0,u1,t1),lerp(*ys,t1)); sc=F/(D-(z0+z1)/2)/166; c.set_line_width(1.5*sc); c.set_source_rgba(.36,.39,.48,.62); c.move_to(*p0); c.line_to(*p1); c.stroke()
def pad(p,q,r0,r1,col): # un caño acolchado, con brillo
    dx,dy=q[0]-p[0],q[1]-p[1]; l=math.hypot(dx,dy); nx,ny=-dy/l,dx/l; path(c,[(p[0]+nx*r0,p[1]+ny*r0),(q[0]+nx*r1,q[1]+ny*r1),(q[0]-nx*r1,q[1]-ny*r1),(p[0]-nx*r0,p[1]-ny*r0)]); r=max(r0,r1); mx,my=(p[0]+q[0])/2,(p[1]+q[1])/2; s=1 if ny<0 or (abs(ny)<.1 and nx<0) else -1
    gr=cairo.LinearGradient(mx+nx*r*s,my+ny*r*s,mx-nx*r*s,my-ny*r*s)
    for t,k in ((0,.75),(.25,1.55),(.55,.9),(1,.3)): gr.add_color_stop_rgb(t,*[min(1,v*k) for v in col])
    c.set_source(gr); c.fill()
for (x0,z0),(x1,z1) in back:
    s0,s1=F/(D-z0),F/(D-z1); pad(pr(x0,HF,z0),pr(x1,HF,z1),.075*s0,.075*s1,(.13,.14,.18)); pad(pr(x0,.09,z0),pr(x1,.09,z1),.09*s0,.09*s1,(.13,.14,.18))
for x,z,col in ((-1.893,-A,(.6,.07,.08)),(1.893,-A,(.07,.2,.62)),(-A,-1.893,(.13,.14,.18)),(A,-1.893,(.13,.14,.18)),(-A,1.893,(.6,.07,.08)),(A,1.893,(.07,.2,.62))):
    s=F/(D-z); pad(pr(x,0,z),pr(x,HF+.1,z),.13*s,.13*s,col); px,py=pr(x,HF+.1,z); c.save(); c.translate(px,py); c.scale(.13*s,.045*s); c.arc(0,0,1,0,7); c.restore(); c.set_source_rgb(*[min(1,v*1.5) for v in col]); c.fill()
    for y in (.45,.9,1.35): p=pr(x,y,z); c.set_source_rgba(0,0,0,.45); c.set_line_width(.018*s); c.move_to(p[0]-.13*s,p[1]); c.line_to(p[0]+.13*s,p[1]); c.stroke()
cage=arr(sf); sh=cage[...,3].copy(); img=over(img,cage)
img*=(1-.38*np.clip(np.hypot((xx-W/2)/(W*.62),(yy-H*.55)/(H*.85)),0,1.2)**2.4)[...,None]; img+=rng.normal(0,1.6,(H,W,1))
out=Image.fromarray(np.clip(img,0,255).astype(np.uint8)); out.save(sys.argv[1],quality=86,method=6); print(out.size)
