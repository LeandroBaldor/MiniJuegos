// Relleno por parches parecidos (PatchMatch + votación, de chico a grande). gcc -O3 -march=native -ffast-math rellenar.c -o rellenar -lm
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <math.h>
#define R 4
typedef struct { int w,h; float *c; unsigned char *k,*d; } L;
static unsigned rs=7; static unsigned rnd(){ rs^=rs<<13; rs^=rs>>17; rs^=rs<<5; return rs; }
static L down(L a){ L b; b.w=a.w/2; b.h=a.h/2; b.c=calloc(b.w*b.h*3,4); b.k=calloc(b.w*b.h,1); b.d=calloc(b.w*b.h,1);
  for(int y=0;y<b.h;y++)for(int x=0;x<b.w;x++){ int n=0,dd=0; float s[3]={0}; for(int j=0;j<2;j++)for(int i=0;i<2;i++){ int q=(y*2+j)*a.w+x*2+i; if(a.k[q]){ n++; for(int c=0;c<3;c++) s[c]+=a.c[q*3+c]; } dd|=a.d[q]; }
    int p=y*b.w+x; b.k[p]=n==4||(n>0&&!dd); b.d[p]=dd&&!b.k[p]; if(n) for(int c=0;c<3;c++) b.c[p*3+c]=s[c]/n; } return b; }
static void read_(const char*d,const char*f,void*p,int n){ char s[500]; sprintf(s,"%s/%s",d,f); FILE*h=fopen(s,"rb"); if(fread(p,1,n,h)!=(size_t)n) exit(1); fclose(h); }
int main(int ac,char**av){ int w=atoi(av[2]),h=atoi(av[3]); L P[8]; unsigned char*t=malloc(w*h*3); P[0].w=w;P[0].h=h;P[0].c=malloc(w*h*12);P[0].k=malloc(w*h);P[0].d=malloc(w*h);
  read_(av[1],"_i.raw",t,w*h*3); read_(av[1],"_k.raw",P[0].k,w*h); read_(av[1],"_d.raw",P[0].d,w*h); for(int i=0;i<w*h*3;i++)P[0].c[i]=t[i];
  int n=1; while(n<5&&P[n-1].w>50&&P[n-1].h>50){ P[n]=down(P[n-1]); n++; }
  float*prev=0; int*nn=0; int pw=0,ph=0;
  for(int l=n-1;l>=0;l--){ L a=P[l]; int N=a.w*a.h; float*c=malloc(N*12); memcpy(c,a.c,N*12); unsigned char*ok=calloc(N,1),*dom=calloc(N,1); int*src=malloc(N*4),ns=0;
    for(int i=0;i<N;i++) dom[i]=a.k[i]||a.d[i];
    for(int y=R;y<a.h-R;y++)for(int x=R;x<a.w-R;x++){ int g=1; for(int j=-R;j<=R&&g;j++)for(int i=-R;i<=R;i++) if(!a.k[(y+j)*a.w+x+i]){g=0;break;} if(g){ ok[y*a.w+x]=1; src[ns++]=y*a.w+x; } }
    if(!ns){ fprintf(stderr,"sin origen\n"); if(l==0) exit(1); free(prev); prev=0; continue; }
    if(prev){ for(int y=0;y<a.h;y++)for(int x=0;x<a.w;x++) if(a.d[y*a.w+x]){ int px=x/2<pw?x/2:pw-1,py=y/2<ph?y/2:ph-1; for(int q=0;q<3;q++) c[(y*a.w+x)*3+q]=prev[(py*pw+px)*3+q]; } }
    else { float*u=malloc(N*12); for(int i=0;i<N;i++) if(a.d[i]) for(int q=0;q<3;q++) c[i*3+q]=120; unsigned char*f=malloc(N); memcpy(f,a.k,N); for(int pass=0;pass<a.w+a.h;pass++){ unsigned char*g=malloc(N); memcpy(g,f,N); for(int y=1;y<a.h-1;y++)for(int x=1;x<a.w-1;x++){ int p=y*a.w+x; if(!a.d[p]||f[p])continue; float s[3]={0}; int m=0; int o[8]={-1,1,-a.w,a.w,-a.w-1,-a.w+1,a.w-1,a.w+1}; for(int e=0;e<8;e++) if(f[p+o[e]]){ m++; for(int q=0;q<3;q++) s[q]+=c[(p+o[e])*3+q]; } if(m){ g[p]=1; for(int q=0;q<3;q++) c[p*3+q]=s[q]/m; } } memcpy(f,g,N); free(g);} 
      for(int it=0;it<200;it++){ memcpy(u,c,N*12); for(int y=1;y<a.h-1;y++)for(int x=1;x<a.w-1;x++){ int p=y*a.w+x; if(!a.d[p])continue; for(int q=0;q<3;q++){ float s=0;int m=0; int o[4]={-1,1,-a.w,a.w}; for(int e=0;e<4;e++) if(dom[p+o[e]]){ s+=u[(p+o[e])*3+q]; m++; } if(m) c[p*3+q]=s/m; } } } free(u); free(f); }
    int*m=malloc(N*4); for(int y=0;y<a.h;y++)for(int x=0;x<a.w;x++){ int p=y*a.w+x; m[p]=src[rnd()%ns]; if(nn){ int px=x/2<pw?x/2:pw-1,py=y/2<ph?y/2:ph-1,q=nn[py*pw+px]; int qx=(q%pw)*2+(x&1),qy=(q/pw)*2+(y&1); if(qx<a.w&&qy<a.h&&ok[qy*a.w+qx]) m[p]=qy*a.w+qx; } }
    float pen=l>1?0.02f:0.01f; int iters=l==0?4:14;
    #define DIST(p,q) ({ int X=(p)%a.w,Y=(p)/a.w; float s=0; int cnt=0; for(int j=-R;j<=R;j++){ if(Y+j<0||Y+j>=a.h)continue; for(int i=-R;i<=R;i++){ if(X+i<0||X+i>=a.w)continue; int pp=(p)+j*a.w+i; if(!dom[pp])continue; float*A=c+pp*3,*B=a.c+((q)+j*a.w+i)*3; float e=(A[0]-B[0])*(A[0]-B[0])+(A[1]-B[1])*(A[1]-B[1])+(A[2]-B[2])*(A[2]-B[2]); s+=a.k[pp]?e*2:e; cnt++; } } float dx=(q)%a.w-X,dy=(q)/a.w-Y; cnt?s/cnt+pen*sqrtf(dx*dx+dy*dy)*(1<<l):1e9f; })
    for(int it=0;it<iters;it++){
      float*best=malloc(N*4); for(int i=0;i<N;i++) best[i]=-1;
      unsigned char*need=calloc(N,1); for(int y=0;y<a.h;y++)for(int x=0;x<a.w;x++) if(a.d[y*a.w+x]) for(int j=-R;j<=R;j++)for(int i=-R;i<=R;i++){ int X=x+i,Y=y+j; if(X>=0&&Y>=0&&X<a.w&&Y<a.h&&dom[Y*a.w+X]) need[Y*a.w+X]=1; }
      for(int i=0;i<N;i++) if(need[i]) best[i]=DIST(i,m[i]);
      for(int pm=0;pm<4;pm++){ int dir=pm&1?-1:1; for(int t=0;t<N;t++){ int p=dir>0?t:N-1-t; if(!need[p])continue; int x=p%a.w,y=p/a.w;
        for(int e=0;e<2;e++){ int X=x-(e?0:dir),Y=y-(e?dir:0); if(X<0||Y<0||X>=a.w||Y>=a.h)continue; int q=m[Y*a.w+X]; int qx=q%a.w+(e?0:dir),qy=q/a.w+(e?dir:0); if(qx<0||qy<0||qx>=a.w||qy>=a.h)continue; q=qy*a.w+qx; if(!ok[q]||q==m[p])continue; float d=DIST(p,q); if(d<best[p]){best[p]=d;m[p]=q;} }
        for(int r=a.w>a.h?a.w:a.h;r>=1;r/=2){ int qx=m[p]%a.w+(int)(rnd()%(2*r+1))-r,qy=m[p]/a.w+(int)(rnd()%(2*r+1))-r; if(qx<0||qy<0||qx>=a.w||qy>=a.h)continue; int q=qy*a.w+qx; if(!ok[q])continue; float d=DIST(p,q); if(d<best[p]){best[p]=d;m[p]=q;} } } }
      float*s=calloc(N*4,4); for(int p=0;p<N;p++) if(need[p]){ int x=p%a.w,y=p/a.w; float ww=1/(1+best[p]*0.02f); ww*=ww; for(int j=-R;j<=R;j++)for(int i=-R;i<=R;i++){ int X=x+i,Y=y+j; if(X<0||Y<0||X>=a.w||Y>=a.h)continue; int pp=Y*a.w+X; if(!a.d[pp])continue; float*B=a.c+(m[p]+j*a.w+i)*3; float w2=ww*expf(-(i*i+j*j)/8.f); for(int q=0;q<3;q++) s[pp*4+q]+=B[q]*w2; s[pp*4+3]+=w2; } }
      for(int p=0;p<N;p++) if(a.d[p]&&s[p*4+3]>0) for(int q=0;q<3;q++) c[p*3+q]=s[p*4+q]/s[p*4+3];
      free(s); free(best); free(need); }
    free(prev); free(nn); prev=c; nn=m; pw=a.w; ph=a.h; free(ok); free(dom); free(src); }
  for(int i=0;i<w*h*3;i++) t[i]=prev[i]<0?0:prev[i]>255?255:prev[i]; char s[500]; sprintf(s,"%s/_o.raw",av[1]); FILE*f=fopen(s,"wb"); fwrite(t,1,w*h*3,f); fclose(f); return 0; }
