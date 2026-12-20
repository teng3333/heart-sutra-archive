/* 曼荼羅背景 — 字と粉(曲ごとの一字、粉が集まって字になり、粉へ還る)
   docs/mandala/mandala-prototype-v2.9.html (v2.9) からの移植。数式と動きは試作のまま(変えるときは試作と見比べること)。
   調整用の数値は config.js にある。 */
(function(){
var M=window.OGSMandala=window.OGSMandala||{};
var TAU=Math.PI*2;
function mul(a){return function(){a|=0;a=a+0x6D2B79F5|0;var t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}
/* ===== 創作字: 部品を組み合わせて、曲ごとに一つの字を作る =====
   梵字の写しではない。頭・幹・胴・脚・飾りの五つの部位に、それぞれ数種類の形を用意し、曲の種と五行で選ぶ。
   線は平筆の理屈で描く(筆先を一定の角度に保つので、線の向きで太さが変わる)。
   el=[木,火,土,金,水] 各0..1 */
/* 字 v2: 曲の番号から、部品の組み合わせを1対1で割り当てる(どの2曲も同じ組み合わせにならない)。
   部品は悉曇文字の作りに倣う: 頭(5)・幹(4)・胴(6)・脚(5)・母音の印(7)・下に付く小字(5)・点(8) = 168,000通り。
   五大は、部品の選び方ではなく「書きぶり」(太さ・傾き・筆の角度・ゆらぎ)に効かせる。 */
var GN=[5,4,6,5,7,5,8],GTOT=168000,GK=7919,GC=12345;
function glyphCode(id){var x=((id%GTOT)*GK+GC)%GTOT,d=[];for(var i=0;i<GN.length;i++){d.push(x%GN[i]);x=Math.floor(x/GN[i]);}return d;}
function makeGlyph(id,el){
var r=mul((id*2654435761+97)>>>0),W=el[0],F=el[1],E=el[2],M=el[3],A=el[4],dg=glyphCode(id);
var h=dg[0],s=dg[1],b=dg[2],l=dg[3],v=dg[4],u=dg[5],m=dg[6];
var jit=.026*(.55+.9*W);function j(q){return q+(r()-.5)*jit;}
var sx=.10+r()*.09,S=[],D=[];
function st(pts,w){var o=[];for(var i=0;i<pts.length;i++)o.push(j(pts[i]));S.push({p:o,w:w||1});}
/* 頭 */
if(h===0)st([-.32,-.27,-.33,-.34,-.28,-.37,-.20,-.36,-.05,-.35,.12,-.36,.30,-.37,.33,-.37,.33,-.33,.30,-.31]);
else if(h===1)st([-.30,-.34,-.20,-.42,-.08,-.30,.04,-.36,.14,-.41,.24,-.38,.31,-.33]);
else if(h===2)st([-.18,-.35,-.05,-.37,.10,-.37,.22,-.36,.28,-.36,.33,-.40,.35,-.46]);
else if(h===3)st([-.28,-.28,-.24,-.40,.20,-.42,.28,-.30]);
else{st([-.26,-.36,-.18,-.38,-.10,-.38,-.02,-.36],.9);st([.06,-.36,.14,-.38,.24,-.38,.32,-.35],.9);}
/* 幹 */
if(s===0)st([sx,-.36,sx+.01,-.10,sx,.15,sx-.01,.30,sx-.02,.38,sx-.10,.40,sx-.16,.35],1.1);
else if(s===1)st([sx,-.36,sx+.06,-.15,sx-.08,.05,sx-.01,.22,sx+.03,.31,sx+.02,.37,sx-.04,.40],1.1);
else if(s===2)st([sx,-.36,sx,-.10,sx-.01,.15,sx-.01,.33,sx+.02,.39,sx+.10,.39,sx+.17,.34],1.1);
else st([sx,-.36,sx+.01,-.20,sx,-.05,sx-.02,.06],1.1);
/* 胴 */
if(b===0)st([sx,-.16,sx-.22,-.30,-.38,-.10,-.30,.04,-.24,.14,-.05,.12,sx,.02]);
else if(b===1)st([sx,-.22,-.10,-.34,-.34,-.24,-.28,-.12,-.24,-.04,-.06,-.04,sx-.02,-.08,-.16,-.06,-.38,.04,-.30,.16,-.24,.24,-.04,.20,sx,.12]);
else if(b===2)st([sx,-.18,-.08,-.26,-.34,-.20,-.33,-.02,-.32,.10,-.20,.16,-.10,.12]);
else if(b===3)st([-.32,-.10,-.18,-.24,sx+.14,-.26,sx+.16,-.10,sx+.17,.02,sx-.10,.08,-.28,.10]);
else if(b===4)st([sx,-.20,-.02,-.20,-.20,-.19,-.30,-.16,-.31,-.08,-.24,-.02,-.14,.00,-.20,.03,-.30,.08,-.32,.16]);
else st([sx,-.14,-.12,-.30,-.38,-.14,-.30,.04,-.24,.16,-.04,.10,-.08,-.02,-.10,-.09,-.20,-.08,-.20,-.01]);
/* 脚(幹が短い型で脚が無い時は、払いを付ける) */
if(s===3&&l===0)l=1;
var low=.40;
if(l===1){st([sx-.02,.14,-.05,.20,-.25,.22,-.36,.40]);low=.42;}
else if(l===2){st([sx-.03,.20,-.20,.20,-.34,.30,-.26,.40,-.20,.46,-.06,.44,.00,.38]);low=.47;}
else if(l===3){st([sx,.16,sx+.10,.20,sx+.20,.30,sx+.24,.42]);low=.43;}
else if(l===4){st([-.30,.42,-.10,.40,.12,.40,.32,.43]);low=.45;}
/* 母音の印 */
var top=false,right=false;
if(v===1){st([-.30,-.36,-.38,-.50,-.22,-.64,-.06,-.56],.85);top=true;}
else if(v===2){st([.31,-.37,.38,-.52,.22,-.64,.06,-.56],.85);top=true;}
else if(v===3){st([-.04,-.41,.02,-.49,.10,-.55,.19,-.61],.8);top=true;}
else if(v===4){st([.38,-.30,.39,-.10,.38,.10,.37,.30],1.0);right=true;}
else if(v===5){st([-.04,-.41,.02,-.49,.10,-.55,.19,-.61],.8);st([.38,-.30,.39,-.10,.38,.10,.37,.30],1.0);top=true;right=true;}
else if(v===6){st([sx,.36,sx+.02,low+.10,sx+.15,low+.14,sx+.20,low+.05],.85);low+=.14;}
/* 下に付く小字 */
var y0=low+.06;
if(u===1)st([-.08,y0,-.20,y0-.05,-.23,y0+.09,-.10,y0+.11,.02,y0+.13,.06,y0+.03,-.02,y0-.01],.7);
else if(u===2)st([-.24,y0+.02,-.14,y0-.05,-.06,y0+.09,.05,y0+.01],.72);
else if(u===3)st([sx-.02,y0-.02,sx-.08,y0+.07,sx-.16,y0+.09,sx-.22,y0+.04],.72);
else if(u===4)st([-.20,y0+.03,-.08,y0+.01,.04,y0+.01,.14,y0+.06],.72);
/* 点 */
var ty=top?-.72:-.50,rx=right?.48:.41;
if(m===1)D.push([j(.02),ty,.036]);
else if(m===2){st([-.10,ty+.03,-.06,ty+.08,.10,ty+.08,.14,ty+.03],.75);D.push([.02,ty-.045,.03]);}
else if(m===3){D.push([rx,j(-.08),.032]);D.push([rx,j(.08),.032]);}
else if(m===4)D.push([-.46,j(-.04),.032]);
else if(m===5)D.push([j(.0),(u?y0+.20:low+.09),.032]);
else if(m===6){D.push([-.06,ty,.03]);D.push([.10,ty,.03]);}
else if(m===7){D.push([.02,ty-.04,.028]);D.push([-.06,ty+.04,.028]);D.push([.10,ty+.04,.028]);}
var sc=.84;   /* 部品が増えた分、全体を少し小さくして枠に収める */
S.forEach(function(q){for(var i=0;i<q.p.length;i++)q.p[i]*=sc;});D.forEach(function(d){d[0]*=sc;d[1]=d[1]*sc+.02;d[2]*=sc;});
S.forEach(function(q){for(var i=1;i<q.p.length;i+=2)q.p[i]+=.02;});
return {S:S,D:D,nib:-(.35+.5*W*.6+r()*.25),thick:.084*(.8+.5*E+.15*M-.12*A),slant:(r()-.5)*.1+.09*(F-.4),code:dg.join('')};}
/* 字を多角形の集まりにする。画面でも画像でも同じ形を使う */
function glyphShapes(g){
var quads=[],lines=[],dots=[],nx=Math.cos(g.nib),ny=Math.sin(g.nib),k;
g.S.forEach(function(S){var p=S.p,pts=[],n=(p.length-2)/6,q,t;
for(q=0;q<n;q++){var o=q*6;for(k=(q?1:0);k<=14;k++){t=k/14;var a=1-t;
pts.push([a*a*a*p[o]+3*a*a*t*p[o+2]+3*a*t*t*p[o+4]+t*t*t*p[o+6],a*a*a*p[o+1]+3*a*a*t*p[o+3]+3*a*t*t*p[o+5]+t*t*t*p[o+7]]);}}
var L=pts.length,rib=[];
for(k=0;k<L;k++){var u=k/(L-1),pr=.42+.58*Math.pow(Math.sin(Math.PI*Math.min(1,.06+u*1.02)),.55),hw=g.thick*S.w*pr*.5;   /* 入りと抜きで細くなる */
var x=pts[k][0]+pts[k][1]*g.slant*-1,y=pts[k][1];pts[k]=[x,y];rib.push([x-nx*hw,y-ny*hw,x+nx*hw,y+ny*hw]);}
for(k=0;k<L-1;k++)quads.push([rib[k][0],rib[k][1],rib[k][2],rib[k][3],rib[k+1][2],rib[k+1][3],rib[k+1][0],rib[k+1][1]]);
lines.push({pts:pts,w:g.thick*S.w*.2});});
g.D.forEach(function(d){dots.push([d[0]+d[1]*g.slant*-1,d[1],d[2]]);});
return {quads:quads,lines:lines,dots:dots};}

/* 試作では五行を曲の種から仮に決める。本番ではOGSが持つ曲ごとの五行データを使う */
function elFor(seed){var r=mul(seed*31+7),e=[r(),r(),r(),r(),r()],m=Math.max.apply(null,e);return e.map(function(v){return Math.pow(v/m,1.6);});}
var ELN=['木','火','土','金','水'];
function drawGlyph(c,sh,cx,cy,R,col,blur){
c.save();c.translate(cx,cy);c.fillStyle=col;c.strokeStyle=col;c.lineJoin='round';c.lineCap='round';
if(blur){c.shadowColor=blur.c;c.shadowBlur=blur.px;}
c.beginPath();sh.quads.forEach(function(q){c.moveTo(q[0]*R,q[1]*R);c.lineTo(q[2]*R,q[3]*R);c.lineTo(q[4]*R,q[5]*R);c.lineTo(q[6]*R,q[7]*R);c.closePath();});
sh.dots.forEach(function(d){c.moveTo(d[0]*R+d[2]*R,d[1]*R);c.arc(d[0]*R,d[1]*R,d[2]*R,0,TAU);});c.fill();
sh.lines.forEach(function(l){c.beginPath();c.lineWidth=Math.max(1,l.w*R);l.pts.forEach(function(p,i){if(i)c.lineTo(p[0]*R,p[1]*R);else c.moveTo(p[0]*R,p[1]*R);});c.stroke();});
c.restore();}
M.TAU=TAU;M.mul=mul;M.makeGlyph=makeGlyph;M.glyphShapes=glyphShapes;M.elFor=elFor;M.ELN=ELN;M.drawGlyph=drawGlyph;M.glyphCode=glyphCode;
/* 終幕の層を作る。env: gc=曼荼羅のcanvas, gx=粉と字のcanvas, marks=クレジットの小さな印のcanvas, reduce, cfg */
M.createGlyphLayer=function(env){
var gc=env.gc,gx=env.gx,x2=gx.getContext('2d'),reduce=env.reduce,CFG=env.cfg;
function cl(x){return Math.max(0,Math.min(1,x));}
function ease(x){x=cl(x);return x*x*(3-2*x);}
var sbs=false,crossView=false,dep=1.6,S=0,AR=1,PT=0,P6=1,P7=1,P8=1,GDS=CFG.glyphDissolve;
var cool=false;   /* 青だけで描く曲か(config.js の winners) */
var glyph=null,gsh=null,gel=null,parts=null,hzI=null,GSZ=CFG.glyphSize;   /* 字の大きさ(画面幅に対する割合)。以前は0.66 */
/* seed=曲の番号, el=[木,火,土,金,水] 各0..1(無ければ試作の仮の決め方) */
function setGlyph(seed,el){gel=el||elFor(seed);glyph=makeGlyph(seed,gel);gsh=glyphShapes(glyph);parts=null;
(env.marks||[]).forEach(function(cv){var c=cv.getContext('2d');c.clearRect(0,0,120,120);drawGlyph(c,gsh,60,63,92,cool?'#9cc4f5':'#d8b46a',null);});}   /* クレジットに添える、曲の字の小さな印 */
/* 曼荼羅の光を粒に分け、字の形へ集める。粒の色は曼荼羅の色をそのまま受け継ぐ */
function makeParts(){
var sz=150,c=document.createElement('canvas');c.width=c.height=sz;var x=c.getContext('2d');
var src=[],tg=[],k,px,py,i;
var ar=sbs?1:AR,sw=PT?sz:Math.round(sz*ar),shh=PT?Math.round(sz*ar):sz;c.width=sw;c.height=shh;   /* 縦長(PT)なら縦に広く取る。縦長は、シェーダーの中で横長の絵を90度回して描いている(Vt) */   /* 横長なら、画面全体から粉を取る。座標は正方形を基準にそろえる(横へはみ出してよい) */
try{var q0=Math.min(gc.width,gc.height),sq=!sbs&&!(AR>1);x.drawImage(gc,sq?(gc.width-q0)/2:0,sq?(gc.height-q0)/2:0,sbs?gc.height:(sq?q0:gc.width),sq?q0:gc.height,0,0,sw,shh);var pix=x.getImageData(0,0,sw,shh).data;
for(py=2;py<shh-2;py+=2)for(px=2;px<sw-2;px+=2){k=(py*sw+px)*4;if(pix[k]*.3+pix[k+1]*.55+pix[k+2]*.15>38)src.push([PT?px/sw:.5+(px/sw-.5)*ar,PT?.5+(py/shh-.5)*ar:py/shh,pix[k],pix[k+1],pix[k+2]]);}}catch(e){}
if(src.length<50){src=[];for(i=0;i<500;i++){var aa=i*2.39996,rr=Math.sqrt((i+.5)/500)*.45;src.push([.5+Math.cos(aa)*rr,.5+Math.sin(aa)*rr,cool?124:216,cool?168:180,cool?240:106]);}}
x.clearRect(0,0,sz,sz);drawGlyph(x,gsh,sz/2,sz*.52,sz*GSZ,'#fff');var mk=x.getImageData(0,0,sz,sz).data;
for(py=0;py<sz;py++)for(px=0;px<sz;px++){if(mk[(py*sz+px)*4+3]>110)tg.push([px/sz,py/sz]);}
if(!tg.length)tg=[[.5,.5]];
hzI=[.024,.068].map(function(bl){var hc=document.createElement('canvas');hc.width=hc.height=240;var hx=hc.getContext('2d');hx.shadowColor=cool?'rgba(150,190,255,1)':'rgba(248,212,146,1)';hx.shadowBlur=240*bl;hx.shadowOffsetX=1000;
drawGlyph(hx,gsh,120-1000,240*.52,240*GSZ,'#000',null);drawGlyph(hx,gsh,120-1000,240*.52,240*GSZ,'#000',null);return hc;});
var n=S<CFG.partsSmallBelow?CFG.partsSmall:CFG.partsLarge;parts=[];   /* 粉の量: 以前の約1.5倍。字が小さくなった分、字の面積あたりでは約3.4倍の密度になる */
for(i=0;i<n;i++){var o=src[Math.floor(Math.random()*src.length)],t=tg[Math.floor(Math.random()*tg.length)],va=Math.random()*TAU,vs=.12+Math.random()*.55;
parts.push({x:o[0],y:o[1],tx:t[0]+(Math.random()-.5)/sz,ty:t[1]+(Math.random()-.5)/sz,r:o[2],g:o[3],b:o[4],d:Math.random()*.32,sp:(Math.random()<.5?-1:1)*(.6+Math.random()*1.4),
vx:Math.cos(va)*vs,vy:Math.sin(va)*vs-.08,z:.7+Math.random()*1.1});}}
/* 終幕の層: 凝縮 → 一字 → 砕けて無 */
function glyphLayer(p,B){
var fw=gx.width,h=gx.height,w=sbs?h:Math.min(fw,h);x2.setTransform(1,0,0,1,0,0);x2.globalCompositeOperation='source-over';x2.clearRect(0,0,fw,h);
if(p<P6){parts=null;return;}
if(!parts)makeParts();
var tC=cl((p-P6)/(P7-P6)),tS=cl((p-P8)/GDS),u=w/360,i,n=reduce?Math.round(parts.length*.4):sbs?Math.round(parts.length*.6):parts.length;   /* 3D表示は左右2回描くので、粉を6割に抑えて負荷をそろえる */
/* 3D表示では左目用と右目用に二度描く。字と粒は、曼荼羅より手前に浮かせる */
var views=sbs?[[0,1],[w,-1]]:[[(fw-w)/2,0]];
views.forEach(function(vw){x2.save();if(sbs){x2.beginPath();x2.rect(vw[0],0,w,h);x2.clip();}x2.translate(vw[0]+vw[1]*(crossView?-1:1)*w*0.016*dep,sbs?0:(h-w)/2);
x2.globalCompositeOperation='lighter';
var R=w*GSZ;
/* ぼんやりした字: あらかじめ作っておいた、輪郭のない光のにじみを重ねる */
function haze(al,k){if(al<=.01||!hzI)return;x2.save();x2.globalCompositeOperation='lighter';x2.globalAlpha=Math.min(1,al);x2.drawImage(hzI[k],0,0,w,w);x2.restore();}
for(i=0;i<n;i++){var q=parts[i],s=ease(cl((tC-q.d)/.62)),x=q.x+(q.tx-q.x)*s,y=q.y+(q.ty-q.y)*s;
if(!reduce){var dx=x-.5,dy=y-.5,a=q.sp*1.5*Math.sin(Math.PI*s)*(1-s*.4),ca=Math.cos(a),sa=Math.sin(a);x=.5+dx*ca-dy*sa;y=.5+dx*sa+dy*ca;}   /* 渦を巻いて集まる */
var tp=tS>0?cl((tS-q.d*.9)/.7):0;
if(tp>0){var e=tp*tp*(3-2*tp)*.55+tp*.45;                                                                                                 /* 粉へ還る: 弾け飛ばず、一粒ずつ時間差でほどけ、漂いながら薄れる */
x+=q.vx*.42*e+.012*Math.sin(tp*5+q.z*9)*e;y+=q.vy*.42*e-.035*e;}
var m=s*.75,cr=q.r+((cool?170:240)-q.r)*m,cg=q.g+((cool?205:206)-q.g)*m,cb=q.b+((cool?255:140)-q.b)*m,op=(.5+.3*s)*ease(tC/.22)*(1-ease((tp-.2)/.8));
if(op<=.01)continue;var z=q.z*u*(1.5-.6*s)*(1+.5*tp);
x2.fillStyle='rgba('+(cr|0)+','+(cg|0)+','+(cb|0)+','+op.toFixed(3)+')';x2.fillRect(x*w-z/2,y*w-z/2,z,z);}
/* 字は、にじみ → 輪郭の順に、ゆっくり浮かぶ。消える時は逆に、輪郭 → にじみの順に薄れる */
var hz=ease((tC-.3)/.5)*(1-ease((tS-.12)/.6)),co=ease((tC-.62)/.38)*(1-ease(tS/.4));
var tight=ease((tC-.4)/.6)*(1-ease(tS/.6));haze(hz*.75*(1-.55*tight),1);haze(hz*.8*tight,0);   /* 広いにじみから締まったにじみへ。消える時は逆に、広がりながら薄れる */
if(co>0){x2.globalCompositeOperation='source-over';x2.globalAlpha=co;var pb=1+.012*B;
drawGlyph(x2,gsh,w/2,w*.52,R*pb,'rgba(3,4,9,.6)',{c:'rgba(2,3,8,.95)',px:w*.04});   /* 曼荼羅の上でも読めるよう、字の背を暗く沈める */
drawGlyph(x2,gsh,w/2,w*.52,R*pb,cool?'rgba(176,208,255,1)':'rgba(243,214,150,1)',{c:cool?'rgba(110,160,245,.85)':'rgba(255,186,96,.85)',px:w*.024});
drawGlyph(x2,gsh,w/2,w*.52,R*pb,cool?'#e2eeff':'#fbeccb',null);x2.globalAlpha=1;}
x2.restore();});}
return {setGlyph:setGlyph,
set cool(v){cool=!!v;},
clear:function(){parts=null;},
/* p=曲の進行(0..1), B=鼓動, t=物語の区切りと画面の状態 */
layer:function(p,B,t){P6=t.P6;P7=t.P7;P8=t.P8;S=t.S;AR=t.AR;PT=t.PT||0;sbs=t.sbs;crossView=t.crossView;dep=t.dep;glyphLayer(p,B);},
get el(){return gel;},get code(){return glyph?glyph.code:'';}};
};
})();
