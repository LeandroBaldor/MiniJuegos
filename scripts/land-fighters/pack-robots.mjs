/* global document, Image */
// Run with node scripts/land-fighters/pack-robots.mjs from the repository root.
// Keep the two legs separate. Coordinates are in the original 1199 x 1312 drawings.
import { Buffer } from 'node:buffer';
import fs from 'node:fs';
import { chromium } from 'playwright';
const output = 'src/features/games/assets/fighters/';
const red = {
  podN: '105,0 570,0 540,211 452,219 440,246 345,262 307,320 268,388 150,388',
  podF: '520,77 897,40 900,266 770,248 694,184 565,195 520,227',
  head: '535,194 594,184 579,78 660,117 661,156 721,177 778,239 764,294 742,339 664,300 640,341 560,304',
  torso: '447,250 553,210 626,234 680,305 750,351 810,416 795,465 690,530 650,589 477,615 439,494 498,405 467,335',
  pelvis: '397,603 483,572 585,575 693,585 718,627 656,746 590,775 545,717 492,632 432,654 401,680 389,646',
  upN: '268,446 311,353 442,302 501,348 450,451 358,522 280,516',
  padN: '267,410 288,307 349,246 457,237 518,261 543,358 520,375 475,357 360,394 305,372',
  upF: '709,430 775,400 835,493 822,610 728,579 678,529',
  padF: '734,347 800,348 820,451 795,465 768,397',
  foreN: '214,462 310,424 385,455 469,487 564,434 614,450 653,513 632,573 569,587 482,593 363,628 238,606',
  foreF: '809,480 897,438 885,356 972,315 1064,363 1080,505 932,625 809,646 733,599 745,554 813,530',
  thigh: '576,733 653,666 710,635 833,736 802,831 740,881 589,815',
  shin: '627,867 716,770 845,743 912,812 848,1002 839,1027 793,1081 678,1040',
  foot: '622,1120 690,1023 766,1038 788,1078 847,1013 1055,1085 1051,1281 598,1255',
  thighN: '333,736 410,651 502,617 586,659 570,796 515,847 384,850',
  shinN: '245,943 318,801 381,809 452,737 535,764 557,824 414,1042 320,1104 239,1059',
  footN: '151,1176 216,1033 355,1028 395,1042 472,1171 485,1304 150,1308'
};
const rear = {
  thighN: '478,696 543,575 596,550 681,582 649,724 542,836 435,847',
  shinN: '360,944 421,704 481,823 543,769 570,876 433,1083 324,1094',
  footN: '295,1165 356,1056 434,1054 546,1206 529,1309 270,1308'
};
const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  for (const [id, masks] of [['red-destroyer', red], ['f11-800', rear]]) {
    const read = path => fs.readFileSync(path).toString('base64');
    const old = id === 'f11-800' && { data: read(output + id + '.webp'), map: JSON.parse(fs.readFileSync(output + id + '.json')) };
    const result = await page.evaluate(async ({ source, masks, old }) => {
      const load = async url => { const im = new Image(); im.src = url; await im.decode(); return im; };
      const image = await load('data:image/png;base64,' + source);
      const canvas = (w,h) => Object.assign(document.createElement('canvas'), {width:w,height:h});
      const atlas = canvas(1536,2400), ctx = atlas.getContext('2d');
      const map = {};
      let x = 2, y = 2, bottom = 2;
      if (old) {
        const sheet = await load('data:image/webp;base64,' + old.data);
        for (const [key, rect] of Object.entries(old.map)) {
          if (key in masks) continue;
          const [a,b,w,h] = rect;
          ctx.drawImage(sheet,a,b,w,h,a,b,w,h);
          map[key] = rect;
          bottom = Math.max(bottom,b+h+4);
        }
        y = bottom;
      }
      for (const [key, polygon] of Object.entries(masks)) {
        const pts = polygon.split(' ').map(p=>p.split(',').map(Number));
        const bounds = i => pts.map(p=>p[i]);
        const l = Math.min(...bounds(0)), t = Math.min(...bounds(1));
        const w = Math.max(...bounds(0))-l, h = Math.max(...bounds(1))-t;
        if (x+w+2>atlas.width) { x=2; y=bottom; }
        map[key]=[x,y,w,h,l,t];
        ctx.save(); ctx.translate(x-l,y-t); ctx.beginPath();
        for(const p of pts) ctx.lineTo(...p);
        ctx.clip(); ctx.drawImage(image,0,0); ctx.restore();
        bottom=Math.max(bottom,y+h+4); x+=w+4;
      }
      if (bottom>atlas.height) throw Error('Atlas overflow');
      const sprite = (im,w,h,...crop) => {
        const cv=canvas(w,h), g=cv.getContext('2d');
        g.imageSmoothingQuality='high'; g.drawImage(im,...crop,0,0,w,h);
        return cv.toDataURL('image/webp',0.97).split(',')[1];
      };
      return { map, sheet:sprite(atlas,1536,bottom,0,0,1536,bottom),
        face:sprite(image,256,256,493,69,330,330), body:sprite(image,600,656,0,0,1199,1312) };
    }, { source:read('scripts/land-fighters/'+id+'.png'),masks,old });
    const save = (name,data) => fs.writeFileSync(output+name+'.webp',Buffer.from(data,'base64'));
    save(id,result.sheet);
    fs.writeFileSync(output+id+'.json',JSON.stringify(result.map));
    if (!old) { save('cara/red',result.face); save('pose/red',result.body); }
  }
} finally { await browser.close(); }
