/* 曼荼羅背景 — 物語の進行(無→一点→誕生→生成→秩序へ→曼荼羅→大波→一字→無)
   docs/mandala/mandala-prototype-v2.9.html (v2.9) からの移植。数式と動きは試作のまま(変えるときは試作と見比べること)。
   調整用の数値は config.js にある。 */
(function(){
var M=window.OGSMandala=window.OGSMandala||{};
/* host: gl, gc=曼荼羅のcanvas, gx=粉と字のcanvas, credit=クレジットの要素, crT/crA=曲名と作者の要素, marks, reduce, dpr, cfg,
         square=常に正方形として扱うか(指で操作する端末)
   返すもの: frame(ts, 曲の進行0..1, 止まっているか) / setTrack / resize / chapter。準備できなければ null
   (試作の frame の中に env という変数があるので、受け渡し口の名前は host にしてある) */
M.createEngine=function(host){
var CFG=host.cfg,gl=host.gl,gc=host.gc,gx=host.gx;
var RN=M.createRenderer(gl);if(!RN)return null;var U=RN.U;
var TAU=M.TAU,mul=M.mul;
var scale=Math.min(host.dpr||1,CFG.maxScale),NM=12,S=0,AR=1,KX=1,WN=0,SK=0,SKX=0,SKY=0,SKZ=0,SVX=0,SVY=0,SVZ=0,starN=0,PT=0;
var reduce=!!host.reduce;
var sbs=CFG.sbs,dep=CFG.depth,DZ=new Float32Array(12);
var recS=0;   /* 録画の間だけの、描く細かさの下限(0=使わない)。setRecScale で決まる */
/* 曼荼羅は画面いっぱい。横長かどうかは、描画先の縦横比から決まる(AR)。
   粉と字の canvas は、横は画面いっぱい、縦は短い辺の長さ(横長と正方形では試作と同じ。縦長では中央の正方形になる) */
function rs(){var cw=gc.clientWidth,ch=gc.clientHeight||cw;S=cw;
PT=0;   /* 縦長(試作 v2.5 の録画用)は、公開の画面では使わない。縦長の画面も、これまでどおり AR=1 で描く */
AR=(sbs||host.square)?1:Math.max(1,Math.min(2.4,PT?ch/cw:cw/ch));KX=1+(AR-1)*0.75;   /* 画面の横縦比。正方形なら1、16:9なら約1.78。KXは横に広げる度合い */
var sc2=scale,mp=CFG.maxPixels;if(cw*ch*sc2*sc2>mp)sc2=Math.sqrt(mp/(cw*ch));if(recS>0)sc2=Math.max(sc2,recS);   /* 全画面が大きくても、描く点の数は約260万までに抑える */
gc.width=Math.round(cw*sc2);gc.height=Math.round(ch*sc2);if(sbs)S=S/2;gx.width=gc.width;gx.height=sbs?gc.height:Math.round(Math.min(cw,ch)*sc2);gl.viewport(0,0,gc.width,gc.height);}
rs();
/* ===== 曲の種: 配色の型と、結末の曼荼羅の設計図 ===== */
/* 顔料の色。鮮やかな虹色をやめ、岩絵具に近い深い色を5色ずつ。最後の一色は余白の地色 */
function hx(s){return [parseInt(s.slice(1,3),16)/255,parseInt(s.slice(3,5),16)/255,parseInt(s.slice(5,7),16)/255];}
var PALS=CFG.palettes.map(function(P){return {n:P.n,c:P.c.slice(),bg:P.bg,heat:P.heat,fam:P.fam};});
/* 色合い。標準は落ち着いた色(温度0と1)。ポップな曲だけ華やかな色(温度2)。
   ポップかどうかは、曲のジャンルの組で決める(index.js が config.js の popGroups と見比べて、setTrack に渡す) */
var popOn=!!CFG.pop;   /* いまの曲を華やかな色にするか。setTrack で曲ごとに決まる */
function popNow(){return popOn;}
var coolOn=false,COOL=(CFG.coolPalettes||[]).map(function(P){return {n:P.n,c:P.c.map(hx),bg:hx(P.bg)};});   /* 青だけで描く曲(config.js の winners)の配色。setTrack で曲ごとに決まる */
function palFor(level,rf){if(coolOn&&COOL.length)return COOL[Math.floor(rf()*COOL.length)];var e=elIn;if(e){if(!FAMP){FAMP=[[],[],[],[],[]];PALS.forEach(function(P){if(P.fam!=null)FAMP[P.fam].push(P);});}var sc=e.map(function(v,i){return v/Math.pow(FMEAN[i],1.6);}),o=[0,1,2,3,4].sort(function(a,b){return sc[b]-sc[a];}),F=FAMP[o[0]],P=F[Math.floor(rf()*F.length)];if(!(sc[o[1]]>=0.6*sc[o[0]]))return P;var A=FAMP[o[1]],Q=A[Math.floor(rf()*A.length)];return {n:P.n,mix:Q.n,c:[P.c[0],P.c[1],Q.c[Math.floor(rf()*3)],P.c[3],P.c[4]],bg:P.bg,heat:P.heat,fam:P.fam};}var pop=popNow(),l=PALS.filter(function(P){return (P.fam==null||P.fam===4)&&(pop?P.heat===2:P.heat<=1);});return l[Math.floor(rf()*l.length)];}var FAMP=null,FMEAN=CFG.fiveMean;/* 五行のある曲: 全曲の平均(FMEAN、2026-12-02 の187曲)よりいちばん飛び出している行の型から選び、二番目に飛び出している行が近ければ(6割以上)、その型の色を1つ混ぜる。無い曲は、これまでどおり温度で選ぶ */
PALS.forEach(function(P){P.c=P.c.map(hx);P.bg=hx(P.bg);});
/* 結末の曼荼羅を組む。軸の数(1・3・4・5・6・8)、帯の幅、中心の厚み、間に入る小さな曼荼羅の有無まで、曲ごとに変わる。
   level=曲の勢い(0静か 1中間 2華やか)。静かな曲は軸が少なく、華やかな曲は軸が多い */
function makeFinal(g,seed,level){var r=mul(seed*104729+level*7+5);
function pk(a){return a[Math.floor(r()*a.length)];}
var fin=[],i,k,a;if(g.free)g.sym=pk([5,6,7,8,9,10,12]);var sym=g.sym;
for(i=0;i<12;i++){var m=pk([1,1,2,2,3]);if(sym*m>24)m=sym>12?1:2;
var ia=Math.floor(r()*4),ib=(ia+1+Math.floor(r()*3))%4,ic=pk([2,4,4]);
fin.push({N:sym*m,k:pk([1,2,2,3]),sharp:pk([.45,.8,1,1.6,2.6]),spiral:0,
dot:r()<.5?1:0,inner:.3+.35*r(),ia:ia,ib:ib,ic:ic,gx:pk([0,.6,1]),gy:pk([0,.5,1]),gz:pk([0,.5,.9]),ph:r()});}
/* 構図の型。静かな曲は軸の少ない型、華やかな曲は軸の多い型から選ぶ */
var sl=[],fam=pk(level===0?['one','one','ring3','ring4','twin','flower','spiral']:level===1?['one','ring4','ring5','ring6','grid4','flower','double','spiral']:['ring5','ring6','ring8','ring8','grid9','double','spiral','flower']);
var rot=Math.PI/2,cls=0,ord=0,n=0,twin=false,name='',wn=WN;
/* 横長の画面では、中央の大きな曼荼羅の両脇に、左右対称の曼荼羅を一つずつ置く。画面の端で少し切れてもよい */
function wings(){if(!wn)return;var hw=AR*.5,rw=Math.max(.12,Math.min(.34,(hw-.47)*.78)),xw=hw-rw*.92,cW=cls++;S(-xw,0,0,rw,cW,{solo:1,wing:1});S(xw,0,0,rw,cW,{solo:1,wing:1});}
function S(cx,cy,r1,r2,c,o){o=o||{};sl.push({cx:cx,cy:cy,r1:r1,r2:r2,cls:c,ord:ord++,solo:!!o.solo,wing:!!o.wing,pri:o.pri||1,bri:o.bri||1,dens:o.dens||0});}
function ground(){S(0,0,0,.47,cls++,{pri:.04,bri:.42,dens:1.9+r()*.9});}                 /* 地になる大きな曼荼羅 */
function borders(){var nb=12-sl.length;if(nb<=0)return;var bw=Math.min(.03,.066/nb);for(var q=0;q<nb;q++)S(0,0,.47-(nb-q)*bw,.47-(nb-q-1)*bw,cls++,{pri:4});}   /* 外周の輪 */
function disc(x,y,rr,c,bands){if(bands>1){for(var q=0;q<bands;q++)S(x,y,q===0?0:rr*(.3+.7*q/bands),rr*(.3+.7*(q+1)/bands),c+q);}else S(x,y,0,rr,c,{solo:1});}
if(fam==='one'){   /* 一つの軸: 12の帯。幅は不揃いにして、粗密のリズムを作る */
var nB=12-wn,ws=[],tot=0;for(i=0;i<nB;i++){ws.push(.6+r()*1.1+(i===0?.6:0));tot+=ws[i];}
var acc=0;for(i=0;i<nB;i++){var r1=acc/tot*.47;acc+=ws[i];S(0,0,r1,acc/tot*.47,i);}cls=nB;wings();name='一軸';
}else if(fam.slice(0,4)==='ring'){   /* 中心を軸の輪が囲む */
n=+fam.slice(4);ground();
twin=(n<=4&&r()<.45);var sb=(!twin&&n*2<=9)?2:1,rest=10-n*sb-(twin?n:0)-wn,cb=Math.max(1,Math.min(3,rest));
var Rs=.27+r()*.045,rs=Math.min(Rs*Math.sin(Math.PI/n)*.96,.435-Rs),rc=Math.max(.05,Math.min(.17,Rs-rs-.012));
for(i=0;i<cb;i++)S(0,0,i*rc/cb,(i+1)*rc/cb,cls++);
var cA=cls++,cB=cls++;
for(k=0;k<n;k++){a=rot+k*TAU/n;S(Math.cos(a)*Rs,Math.sin(a)*Rs,0,sb===2?rs*.52:rs,cA,{solo:sb===1});}
if(sb===2)for(k=0;k<n;k++){a=rot+k*TAU/n;S(Math.cos(a)*Rs,Math.sin(a)*Rs,rs*.52,rs,cB);}
if(twin){var Rb=Math.min(.375,Rs+.07),db=Math.sqrt(Rs*Rs+Rb*Rb-2*Rs*Rb*Math.cos(Math.PI/n))-rs-.006,rb=Math.max(.03,Math.min(.435-Rb,db,.085)),cT=cls++;
for(k=0;k<n;k++){a=rot+Math.PI/n+k*TAU/n;S(Math.cos(a)*Rb,Math.sin(a)*Rb,0,rb,cT,{solo:1});}}
wings();borders();name=n+'軸'+(twin?'・二重':'');
}else if(fam==='twin'){   /* 二つの軸が並び立つ */
n=2;ground();var cT2=cls;cls+=4;rot=r()<.5?0:Math.PI/2;for(k=0;k<2;k++){a=rot+k*Math.PI;disc(Math.cos(a)*.222,Math.sin(a)*.222,.205,cT2,4);}wings();borders();name='二軸';
}else if(fam==='grid4'||fam==='grid9'){   /* 格子: 無機的な秩序 */
var gN=fam==='grid4'?2:3,gs=gN===2?.4:.245,gr=gN===2?.185:.115,cG=cls;cls+=2;n=gN*gN;ground();
var ga=(gN===2&&r()<.4)?Math.PI/4:0,cr=Math.cos(ga),sr=Math.sin(ga);
for(i=0;i<gN;i++)for(k=0;k<gN;k++){var gx=(i-(gN-1)/2)*gs,gy=(k-(gN-1)/2)*gs;disc(gx*cr-gy*sr,gx*sr+gy*cr,gr,cG,gN===2?2:1);}
if(gN===2)S(0,0,0,.092,cls++,{solo:1});wings();borders();name=n+'軸・格子';
}else if(fam==='flower'){   /* 六つの円が重なり合って花になる */
n=7;ground();var fr=.19+r()*.03,cF=cls++;S(0,0,0,fr*.45,cls++);S(0,0,fr*.45,fr,cls++);
for(k=0;k<6;k++){a=rot+k*TAU/6;S(Math.cos(a)*fr,Math.sin(a)*fr,0,fr,cF,{solo:1});}wings();borders();name='七軸・花';
}else if(fam==='double'){   /* 内に三つ、外に六つ */
n=9;ground();if(!wn)S(0,0,0,.042,cls++);var cI=cls++,cO=cls++;
for(k=0;k<3;k++){a=rot+k*TAU/3;S(Math.cos(a)*.17,Math.sin(a)*.17,0,.12,cI,{solo:1});}
for(k=0;k<6;k++){a=rot+Math.PI/6+k*TAU/6;S(Math.cos(a)*.355,Math.sin(a)*.355,0,.078,cO,{solo:1});}wings();borders();name='九軸・二重の輪';
}else{   /* 渦巻き: ひまわりの種の並び。有機的な秩序 */
n=10;ground();var cS=cls;cls+=3;
rot=r()*TAU;for(k=0;k<10-wn;k++){a=rot+k*2.39996;var Rk=.065+.0365*k,rk=Math.min(.435-Rk,.05+.0075*k);S(Math.cos(a)*Rk,Math.sin(a)*Rk,0,rk,cS+k%3,{solo:1});}wings();borders();name='十軸・渦巻き';}
var cen=[];sl.forEach(function(q){if(cen.length>=9)return;for(var c=0;c<cen.length;c++)if(Math.abs(cen[c][0]-q.cx)+Math.abs(cen[c][1]-q.cy)<1e-4)return;cen.push([q.cx,q.cy]);});
g.fin=fin;g.slots=sl;g.cen=cen;g.poly=r()<0.4;g.axes=n||1;g.lay=name;g.level=level;g.pal=palFor(level,r);return g;}
function build(seed){var r=mul(seed*7919+13);
var g={sym:[5,6,7,8,9,10,12][Math.floor(r()*7)]};
return makeFinal(g,seed,Math.floor(r()*3));}
var GL=M.createGlyphLayer({gc:gc,gx:gx,marks:host.marks,reduce:reduce,cfg:CFG});
var elIn=null;   /* 曲の五行(実データ)。無い曲は null で、試作の仮の決め方になる */
function setGlyph(){GL.setGlyph(track,elIn);}
/* ===== 状態 ===== */
var DR=new Float32Array(24),RV=[],dropsFor=undefined,flA=0,flT=0,DLIFE=9,hush=0;   /* 静の一滴で、曼荼羅を少し沈める度合い(落ちる瞬間から3秒ほど沈み、ゆっくり戻る) */
var T=0,Z=0,ph=0,pbeat=0,phalf=0,th0=0,last=0,run=true,bpm=CFG.bpm,D=0.3,vel=0,spread=1,prog=0,DUR=100,dragging=false;
var Oe=0,zstep=0,bias=0,Rp=0,kick=0,beatEnv=0,beatN=0,lastBeatT=-9,ibi=0.6,beatNow=false,accentNow=false,Bs=0,speed=CFG.speed,inten=0.4,intenT=0.4,pulseOn=CFG.pulseOn,Ls=0.4,clickOn=false,cIdx=0,ZERO=new Float32Array(12);
var cnt=0,nextC=2,dirT=1,nextD=5,nextO=8,ord=0,ordT=0,comShape=0,track=147,sig=build(track),lastStage=0,finInit=false,Zf=0,Pt=0;
var SIDES=[3,4,5,6,8];
var cs=new Float32Array(NM*2),an=new Float32Array(NM*2),al=new Float32Array(NM),gn=new Float32Array(NM),hm=new Float32Array(NM),pul=new Float32Array(NM);
var PF=new Float32Array(NM),FAMS=[0,0,0,1,1,2,3],M1=new Float32Array(NM*4),M2=new Float32Array(NM*4),M3=new Float32Array(NM*4),pT=new Float32Array(NM);
var CA=new Float32Array(36),CB=new Float32Array(36),CC=new Float32Array(36),TA=new Float32Array(36),TB=new Float32Array(36),TC=new Float32Array(36),BG=new Float32Array(3);
var rr0=new Float32Array(NM),pr0=new Float32Array(NM),BMF=new Float32Array(NM),CUP=new Float32Array(NM*2),Zl=0,rotC=0,tF=0,phF=0;
var rrA=new Float32Array(NM),prA=new Float32Array(NM),avA=new Float32Array(NM),tiA=new Float32Array(NM);for(var qq0=0;qq0<NM;qq0++)prA[qq0]=qq0;
/* まっすぐな向き: 花弁の一枚が真上に来る回転と、多角形が正立する回転 */
function upR(v,N){var st=TAU/N;return Math.round(v/st)*st;}
function upA(N){var o=0.5-N/4;return o-Math.round(o);}
function upP(v,G){var hf=Math.PI/G;return -Math.PI/2+Math.round((v+Math.PI/2)/hf)*hf;}
var rad=new Float32Array(NM),radT=new Float32Array(NM),bof=new Float32Array(NM),mf=new Float32Array(NM),spr=new Float32Array(NM);
/* 渦の中心(収束と発散の起点)。一つとは限らない。Q[j]=(x, y, 効きの強さ) */
/* 場面: 混沌の間は有機的な質感のどれかになる。秩序の間と結末は幾何に戻る */
var SCN=['幾何','流体','煙','植物','炎'],scene=3,orgF=0,WP=new Float32Array(48),WT=new Float32Array(48),WU=new Float32Array(48),ordInit=false,nStep=0;
function organic(i){var m=Math.random()<0.8?scene:Math.floor(Math.random()*5),o=i*4;
WT[o]=m===1?rnd(.05,.1):m===2?rnd(.08,.13):m===4?.02:0;WT[o+1]=m===3?rnd(.45,.95):m===1?.15:0;WT[o+2]=m===4?rnd(.07,.13):0;WT[o+3]=m===2?rnd(.35,.6):m===4?.15:m===1?.08:0;}
function setScene(k){scene=k;for(var i=0;i<NM;i++)organic(i);}
var Q=new Float32Array(27),nq=1,qrot=0,qR=0,qRt=0,nextQ=10;
function setQ(n){nq=n;qRt=n<=1?0:rnd(.19,.26);}
var on=[],ht=[],pend=[],nextS=[],par=[],mt=[],fin=[],tl=0,tlI=0,lkC=-1,snapF=0,tlC=0,tlTs=[-1,-1,-1],tlM=false,tlN=1,tlSh=[0,0,0],tlG=[0.7071,0.7071],tlZ=0,tlV=[0,0],tlD=[1,1],tlS=0,tlK=0,tvx=0,tvy=0;
function rnd(a,b){return a+Math.random()*(b-a);}
function pick(a){return a[Math.floor(Math.random()*a.length)];}
function cl(x){return Math.max(0,Math.min(1,x));}
function ease(x){x=cl(x);return x*x*(3-2*x);}
function setCol(arr,i,c){arr[i*3]=c[0];arr[i*3+1]=c[1];arr[i*3+2]=c[2];}
/* 色は曲の顔料5色の中から取る。地の色2つと、内側の花弁の差し色1つ */
function recolor(i,now){var c=sig.pal.c,ia=Math.floor(Math.random()*4),ib=(ia+1+Math.floor(Math.random()*3))%4,ic=pick([2,4,4]);
if(ordInit){var F9=sig.fin[sig.slots[i].cls];ia=F9.ia;ib=F9.ib;ic=F9.ic;}   /* 「秩序へ」以降は、結末の設計どおりの色だけを使う(途中で別の色に振れない) */
setCol(TA,i,c[ia]);setCol(TB,i,c[ib]);setCol(TC,i,c[ic]);if(now){setCol(CA,i,c[ia]);setCol(CB,i,c[ib]);setCol(CC,i,c[ic]);if(ordInit){setCol(SA,i,c[ia]);setCol(SB,i,c[ib]);setCol(SC,i,c[ic]);}}}
/* 曼荼羅が生まれるたびに、模様と配色を振り直す */
/* 結末での凹凸: 地と帯は曲ごとに丘か鉢かが決まり、軸の曼荼羅は役ごとに凸か凹かが決まる */
function dzT(i){var sp=sig.slots[i],F=sig.fin[sp.cls],tsg=sig.fin[0].ph<0.35?-1:1;return (sp.dens||sp.cls===0)?tsg*0.8:(sp.r1>0?tsg:(F.ph<0.3?-1:1)*(0.7+0.3*F.inner));}
function roll(i){
M1[i*4]=pick([3,4,5,6,6,7,8,8,10,12,16]);M1[i*4+1]=rnd(1.0,2.4);M1[i*4+2]=pick([.45,.8,1,1,1.6,2.6]);M1[i*4+3]=pick([0,0,0,.25,-.25,.6,-.6]);
PF[i]=pick(FAMS);M2[i*4+3]=1;M3[i*4]=Math.random()<.45?1:0;M3[i*4+1]=rnd(.3,.65);M3[i*4+2]=1;M3[i*4+3]=Math.random();
avA[i]=0;DZ[i]=(Math.random()<0.3?-1:1)*rnd(.6,1);   /* 凸(手前へ盛り上がる)か、凹(奥へくぼむ)か */
M2[i*4]=pick([0,0,.6,1]);M2[i*4+1]=pick([0,.5,1]);M2[i*4+2]=pick([0,0,.6,1]);
recolor(i,true);organic(i);}
for(var i=0;i<NM;i++){on.push(false);ht.push(0);pend.push(0);nextS.push(rnd(1,6));par.push(-1);mt.push(-1);fin.push(false);gn[i]=4;roll(i);}
function RF(i){return 0.7+0.6*((i*0.618)%1);}
var Z3=0;
/* 結末の姿へ寄せる。kq=1 なら即座に、小さければゆっくり。「秩序へ」でも完成後でも同じ手続きを使うので、境目で止まらない */
function morph(i,kq,stepN){var sp=sig.slots[i],F=sig.fin[sp.cls],o4=i*4,dn=sp.dens||(sp.r1>0?F.k/Math.log(sp.r2/sp.r1):1.7);
radT[i]=sp.r2;avA[i]+=(upA(F.N)-avA[i])*kq;
if(F.fam===undefined)F.fam=FAMS[Math.floor(F.sharp*7.3+F.N*1.7+sp.cls*2.9)%FAMS.length];PF[i]+=(F.fam-PF[i])*kq;   /* 結末では、同じ役の曼荼羅は同じ花弁の型にそろえる */
M1[o4+1]+=(dn-M1[o4+1])*kq;M1[o4+2]+=(F.sharp-M1[o4+2])*kq;M1[o4+3]+=(F.spiral-M1[o4+3])*kq;
if(M1[o4]!==F.N&&stepN){var dN=F.N-M1[o4];M1[o4]+=Math.sign(dN)*(Math.abs(dN)>6?2:1);}
M2[o4]+=(F.gx-M2[o4])*kq;M2[o4+1]+=(F.gy-M2[o4+1])*kq;M2[o4+2]+=(F.gz-M2[o4+2])*kq;M2[o4+3]+=(sp.bri-M2[o4+3])*kq;
DZ[i]+=(dzT(i)-DZ[i])*kq;M3[o4]+=(F.dot-M3[o4])*kq;M3[o4+1]+=(F.inner-M3[o4+1])*kq;M3[o4+2]+=(sp.pri-M3[o4+2])*kq;
var pw=(sp.r1>0?Math.log(sp.r1)*dn:F.ph)-Z3*(0.8+0.07*i);pw+=Math.round(M3[o4+3]-pw);M3[o4+3]+=(pw-M3[o4+3])*kq;   /* 輪の位相は、いちばん近い所へ寄せる(大きく流さない) */
want(i,(sig.poly&&sp.solo)?(sig.sym>8?6:sig.sym):0);}
/* 画像用: すべてを結末の正確な姿にそろえ、正面を向かせて送る */
function poseForImage(){
var keep=[PF,M1,M2,M3,DZ,avA,radT,rad,an,al,gn,hm,ht,pend,CA,CB,CC].map(function(a){return [a,a.slice()];});   /* 画面の動きは乱さない: 写したら元へ戻す */
for(var i=0;i<NM;i++){var sp=sig.slots[i],F=sig.fin[sp.cls],G0=sig.sym>8?6:sig.sym,pl=(sig.poly&&sp.solo);
morph(i,1,false);M1[i*4]=F.N;if(pl)gn[i]=G0;hm[i]=pl?1:0;ht[i]=hm[i];pend[i]=0;
rad[i]=sp.r2;an[i*2]=sp.r1===0?-1:sp.r1;an[i*2+1]=sp.r2;al[i]=sp.wing?0:1;   /* 両脇の曼荼羅は、正方形の画像には写さない(半分切れて写るため) */
CUP[i*2]=sp.cx;CUP[i*2+1]=sp.cy;rr0[i]=upR(rrA[i],F.N);avA[i]=upA(F.N);}
CA.set(TA);CB.set(TB);CC.set(TC);
gl.uniform1f(U.Cl,coolOn?1:0);gl.uniform1f(U.Sb,0);gl.uniform1f(U.Ey,0);gl.uniform1f(U.B,0);gl.uniform1fv(U.Bm,ZERO);gl.uniform1f(U.P,4);gl.uniform1f(U.Fn,1);gl.uniform1f(U.Md,1);gl.uniform2f(U.Bw,0,0);gl.uniform2f(U.Gd,0,0);
gl.uniform1f(U.Z,Z3);gl.uniform1f(U.W,0);gl.uniform1f(U.O,0);gl.uniform1f(U.Pt,0);gl.uniform1f(U.Fv,1);gl.uniform1f(U.Ac,1);gl.uniform4fv(U.Wp,new Float32Array(48));
gl.uniform1fv(U.Rr,rr0);gl.uniform1fv(U.Pr,pr0);gl.uniform1fv(U.Av,avA);gl.uniform2fv(U.C,CUP);gl.uniform2fv(U.An,an);gl.uniform1fv(U.A,al);gl.uniform1fv(U.G,gn);gl.uniform1fv(U.H,hm);gl.uniform1fv(U.Pf,PF);gl.uniform1fv(U.Dz,DZ);
gl.uniform4fv(U.M1,M1);gl.uniform4fv(U.M2,M2);gl.uniform4fv(U.M3,M3);gl.uniform3fv(U.Ca,CA);gl.uniform3fv(U.Cb,CB);gl.uniform3fv(U.Cc,CC);
keep.forEach(function(k){for(var q=0;q<k[1].length;q++)k[0][q]=k[1][q];});}
function want(i,nn){if(nn===0){ht[i]=0;pend[i]=0;}else if(nn===gn[i]){ht[i]=1;pend[i]=0;}else if(hm[i]<0.03){gn[i]=nn;ht[i]=1;pend[i]=0;}else{pend[i]=nn;ht[i]=0;}}
function anyOn(not){var l=[];for(var j=0;j<NM;j++)if(on[j]&&j!==not)l.push(j);return l.length?pick(l):-1;}
/* 大きさの決め方: 一つなら画面いっぱい。整っている時は揃え、乱れている時はばらばら */
function retarget(){var c=rnd(.24,.5);
var k=nq>1?0.7:1;for(var i=0;i<NM;i++){if(!on[i])continue;radT[i]=cnt<=1?1.35:(ordT>0.5?c:rnd(.16,.78))*k;}}
function resetAll(){for(var i=0;i<NM;i++){on[i]=false;fin[i]=false;al[i]=0;rad[i]=0;radT[i]=0;bof[i]=0;mf[i]=0;hm[i]=0;ht[i]=0;pend[i]=0;}
for(var q9=0;q9<NM;q9++)tiA[q9]=0;
cnt=0;finInit=false;ordInit=false;ord=ordT=0;vel=0;setQ(1);scene=3;GL.clear();}

/* ===== 拍: 本物の音でも擬似でも、ここを通る ===== */
function beat(str){
beatNow=true;beatN++;accentNow=(beatN%4===0);
if(reduce)return;
beatEnv=Math.max(beatEnv,str);kick+=0.55*str;
for(var i=0;i<NM;i++){pT[i]=Math.max(pT[i],str*(((i+beatN)%2===0)?1:0.45));}
if(accentNow&&!finInit&&!ordInit){recolor(Math.floor(Math.random()*NM),false);}
}
/* フレーズの頭で起こす変化。区切りの大きさで、変える量を決める。色と数は、この先の音の勢いを先読みして選ぶ */
function onCut(c){starN++;
var ea=pre?(pre.lite?(c.e===undefined?eSlow:c.e):pre.e2[Math.min(pre.nF-1,Math.round((c.t+3)*pre.fps))]):eSlow,lvl=ea<0.38?0:ea<0.52?1:2,bs=bias===1?-1:1;
var cmax=Math.max(2,Math.min(9,Math.round(2+7*cl(ea*1.7))));
if(c.w>=0.55){                                          /* 大きな区切り: 向き・色・秩序と混沌・渦の数を入れ替える */
dirT=(bias===0?(c.up?1:-1):bs)*rnd(0.8,1);setPal(palFor(lvl,Math.random));
if(pre&&pre.lite){var kc=pre.cuts.indexOf(c);if(kc<=0)lkC=-1;var lk=!c.up?(lkC===2?0:2):(cutOrd(kc)?1:0);if(lk===0&&lkC===0)lk=1;lkC=lk;ordT=lk>=1?1:0;if(c.w>=0.95){snapF=1;tl=0;}}else ordT=c.up?0:1;   /* 2026-12-02: 見え方は3つ(0=崩れた絵, 1=整った並び, 2=静か: 大きな曼荼羅1つ)。静かになる所は静か、同じ見え方は続けない。w が 0.95 以上の切り替えは一瞬で変える */comShape=Math.random()<0.4?0:pick(SIDES);if(ordT<0.5)setScene(1+Math.floor(Math.random()*4));   /* 保存した下読み(本番)では、勢いがその曲の切り替えの中央値以上なら整った形(秩序)、下回れば崩す(混沌)。2026-12-01 案1 */
setQ(pick(c.up?[2,3,3,4,5]:[1,1,2,3]));cnt=c.up?Math.max(cnt+2,Math.round(cmax*0.8)):Math.max(1,Math.round(cnt*0.5));}
else if(c.w>=0.25){                                     /* 中くらい: どれか一つだけ */
var kk=Math.floor(Math.random()*3);
if(kk===0)setQ(pick([1,2,2,3,3,4,5]));
else if(kk===1){ordT=Math.random()<(0.75-0.6*cl(ea*1.6))?1:0;comShape=Math.random()<0.4?0:pick(SIDES);if(ordT<0.5)setScene(1+Math.floor(Math.random()*4));}
else dirT=(bias===0?-(Math.sign(dirT)||1):bs)*rnd(0.6,1);
if(Math.random()<0.35)setPal(palFor(lvl,Math.random));
cnt+=(Math.random()<0.5?-1:1)*(1+Math.floor(Math.random()*2));}
else{if(Math.random()<0.5)cnt+=(Math.random()<0.5?-1:1);else dirT=(bias===0?-(Math.sign(dirT)||1):bs)*rnd(0.5,1);}   /* 小さい: 数が一つ動くか、流れの向きが返るだけ */
if(pre&&pre.lite&&lkC===2)cnt=1;cnt=Math.max(1,Math.min(cmax,cnt));retarget();}
/* 小節の頭: 混沌の間だけ、どれか一つの曼荼羅が形を変える */
function onBar(){if(ordT>0.5)return;var l=[];for(var j=0;j<NM;j++)if(on[j])l.push(j);if(l.length)want(pick(l),Math.random()<0.3?0:pick(SIDES));}
/* 「秩序へ」の始まり: 結末の構図と色を決める */
var SA=new Float32Array(36),SB=new Float32Array(36),SC=new Float32Array(36),SG=new Float32Array(3);
function beginOrder(){ordInit=true;ordT=1;Z3=Z;WN=AR>1.15?2:0;SA.set(CA);SB.set(CB);SC.set(CC);SG.set(BG);   /* いまの色を覚えておく: 結末の色へは「秩序へ」の全体をかけて移る */
var lvl=(buf&&pre)?pre.level:(buf&&fN>8)?((fE/fN)<0.4?0:(fE/fN)<0.52?1:2):(fixedEnd?sig.level:Math.floor(Math.random()*3));
sig.free=!fixedEnd;makeFinal(sig,fixedEnd?track:Math.floor(Math.random()*1e6),lvl);
var pc0=sig.pal.c;for(var q0=0;q0<NM;q0++){var F0=sig.fin[sig.slots[q0].cls];setCol(TA,q0,pc0[F0.ia]);setCol(TB,q0,pc0[F0.ib]);setCol(TC,q0,pc0[F0.ic]);}}
function section(dir){   /* 曲調が大きく変わった瞬間: 向きを返し、秩序と混沌を入れ替え、全体の色を回す */
if(finInit)return;
if(bias===0){dirT=dir?dir*rnd(0.8,1):-(Math.sign(dirT)||1);nextD=T+rnd(4,10);}
if(ordInit)return;
setPal(palFor(mood(),Math.random));
ordT=ordT>0.5?0:1;nextO=T+rnd(6,14);nextC=T;setScene(1+Math.floor(Math.random()*4));setQ(pick([1,2,3,4,5]));nextQ=T+rnd(9,20);}

/* ===== 音 =====
   本番では曼荼羅のために音を解析しない(<audio> を AudioContext へつながない)。
   pre は、曲の下読みの結果(setAnalysis で入る)。無い時は擬似の拍で動く。buf は「下読みがある」印としてだけ使う */
var buf=null,playing=false,crossView=false,lastHT=0,cutLog=[],barN=0;
var prevMid=0,avgFluxM=0.01,mx=[.08,.08,.08],lv=[0,0,0],prevLo=0,avgFlux=0.01,eSlow=0,eLong=0,lastSec=0;
function newSeed(n){track=n;sig=build(track);setGlyph();fE=0;fN=0;for(var j=0;j<NM;j++)if(!fin[j])recolor(j,false);}
/* 曲調: いまの勢いを3段階で見る。色の組は曲調の変わり目でこの段階に合わせて移る */
var fE=0,fN=0,trackName='',fixedEnd=CFG.fixedEnd;
function mood(){return eSlow<0.38?0:eSlow<0.52?1:2;}
function setPal(P){if(P===sig.pal)return;sig.pal=P;for(var j=0;j<NM;j++)recolor(j,false);}
var pre=null,bIdx=0,sIdx=0,primed=false,kIdx=0,rIdx=0,kSnd=0,cutEv=null,barEv=false,crOn=false;
var PD=CFG.chapters;
function fmt(t){t=Math.max(0,Math.round(t));return Math.floor(t/60)+':'+('0'+t%60).slice(-2);}
/* 物語の区切りを曲の構成に合わせる。終盤にいちばん近い「曲調の区切り」から、秩序へ向かい始める */
function fitStory(){P1=PD[0];P2=PD[1];P3=PD[2];
/* v を、いちばん近い節の頭(割合 tol 以内)へ寄せる。なければ小節の頭へ。lo〜hi の外には出さない */
function snapP(v,tol,lo,hi){if(!pre)return v;var ln=pre.t1-pre.t0,bd=tol,bv=-1,q,fr;
for(q=0;q<pre.cuts.length;q++){fr=(pre.cuts[q].t-pre.t0)/ln;if(fr>=lo&&fr<=hi&&Math.abs(fr-v)<bd){bd=Math.abs(fr-v);bv=fr;}}
if(bv<0){bd=Math.min(tol,0.012);for(q=0;q<pre.bars.length;q++){fr=(pre.bars[q]-pre.t0)/ln;if(fr>=lo&&fr<=hi&&Math.abs(fr-v)<bd){bd=Math.abs(fr-v);bv=fr;}}}
return bv<0?v:bv;}
P1=snapP(P1,0.025,0.013,0.06);P2=snapP(P2,0.04,P1+0.03,0.16);
/* 「秩序へ」は、終盤のフレーズの頭から始める。変化の大きい区切りを優先する */
var len=pre?pre.t1-pre.t0:0;
if(pre){var bsf=-9,bf=-1;(pre.cuts.length?pre.cuts:pre.secs).forEach(function(q){var fr=(q.t-pre.t0)/len;if(fr>0.64&&fr<0.80){var sc=(q.w===undefined?0.5:q.w)*0.6-Math.abs(fr-0.77)*5;if(sc>bsf){bsf=sc;bf=fr;}}});if(bf>0)P3=bf;}
/* 終幕の順序: 曼荼羅(動き続ける) → 大波 → 字が現れる → 曼荼羅が消える → 字が砕ける → 闇に曲名と作者 */
P4=snapP(Math.min(P3+CFG.orderLen,CFG.orderEndMax),0.03,P3+0.05,CFG.orderEndMax);P5=P4+CFG.settle;PW=snapP(P4+CFG.waveAfter,0.02,P4+0.012,Math.min(P4+0.06,0.89));   /* 曼荼羅の完成と大波も、節の頭に */
if(pre&&pre.bars.length){var bw=9,bt=-1;pre.bars.forEach(function(tb){var fr=(tb-pre.t0)/len;if(Math.abs(fr-PW)<bw){bw=Math.abs(fr-PW);bt=fr;}});if(bw<0.012)PW=bt;}   /* 大波は小節の頭で打つ */
P6=PW+CFG.glyphAfterWave;P7=P6+CFG.glyphForm;P8=P7+CFG.glyphHold;PC=P8+CFG.creditAfter;}   /* 字: 4%かけて粉から組み上がり、少し留まり、3.6%かけて粉へ還る。闇になりきる頃に曲名が現れる */
function syncPointers(t){bIdx=0;sIdx=0;cIdx=0;primed=false;if(!pre)return;if(pre.beats){while(bIdx<pre.beats.length&&pre.beats[bIdx].t<t)bIdx++;cIdx=bIdx;}while(sIdx<pre.secs.length&&pre.secs[sIdx].t<t)sIdx++;
kIdx=0;while(kIdx<pre.cuts.length&&pre.cuts[kIdx].t<t)kIdx++;kSnd=kIdx;rIdx=0;while(rIdx<pre.bars.length&&pre.bars[rIdx]<t)rIdx++;}
/* 再生中: 下読みした結果を、いまの再生位置で引く。音が耳に届くまでの遅れも差し引く */
/* 擬似の拍と、擬似の音量。曲を読んでいない時(デモ)と、「小さな下読み」の時に使う。
   lvl=-1: デモ(これまでどおり)。lvl=0〜2: 小さな下読みの時。曲全体の激しさの段階に合わせて、勢いと数の上限の中心を上下させる */ /* 2026-12-01 R3: 保存した下読み(本番)では、切り替えの勢いが1つ前の切り替えより上がったら整った形(秩序)、下がったら崩す(混沌)。最初の切り替えは崩す */function cutOrd(k){var cs=pre.cuts,ev=function(q){return q.e===undefined?0.3:q.e;};return k>0&&k<cs.length&&cs[k].up&&ev(cs[k])>ev(cs[k-1])?1:0;}   /* 静かになる切り替え(up=0)は、いつも崩す(2026-12-02) */
function pseudo(dt,lvl){
ph+=dt*bpm/60;if(Math.floor(ph)>pbeat){pbeat=Math.floor(ph);if(lvl>=0){lastBeatT=T;if(pbeat%4===0&&pre&&!pre.bars.length)barEv=true;}   /* 小節の頭を持たない下読みでは、擬似の拍の4拍ごとを小節の頭の代わりにする(切り替えの間の、小さな形の変化のため) */
beat(pbeat%4===0?1:0.72);}
if(Math.floor(ph+0.5)>phalf){phalf=Math.floor(ph+0.5);if(!reduce){beatEnv=Math.max(beatEnv,0.22);Oe=Math.max(Oe,0.6);}}
lv[0]=beatEnv;lv[1]=0.45+0.25*Math.sin(T*0.7);lv[2]=0.35+0.3*Math.sin(T*1.9)*Math.sin(T*0.43);
if(lvl<0){eSlow=0.35+0.3*Math.sin(T*0.11);intenT=0.5-0.5*Math.cos(T*0.26);}
else{eSlow=[0.32,0.45,0.58][lvl]+0.14*Math.sin(T*0.11);intenT=[0.34,0.5,0.66][lvl]-0.3*Math.cos(T*0.26);}}
/* 小さな下読み: 切り替え位置・本編の範囲・激しさの段階だけを残したもの(本番で曲ごとに持たせるデータと同じ中身)。
   音量の曲線・拍・小節の頭は持たない(拍の割り出しは実曲で外れることがあるため、頼らない)。場面の切り替えと章の区切りは下読みに従い、音への細かな反応は擬似の拍で代用する */
function liteOf(p){return {lite:true,t0:p.t0,t1:p.t1,level:p.level,Tb:p.Tb||0.5,bpm:0,beats:null,secs:[],
bars:[],
cuts:p.cuts.map(function(c){return {t:c.t,w:c.w,up:c.up,e:p.e2[Math.min(p.nF-1,Math.round((c.t+3)*p.fps))]};})};}   /* e=その区切りの3秒後の勢い(色の激しさと、秩序か混沌かの選び方に使う) */
function scripted(dt,hostTime){
var lat=CFG.latency,t=hostTime-lat,fi=pre.lite?0:Math.max(0,Math.min(pre.nF-1,Math.round(t*pre.fps)));
if(pre.lite){pseudo(dt,pre.level||0);ibi=60/bpm;}
else{lv[0]=pre.lo[fi];lv[1]=pre.mi[fi];lv[2]=pre.hi[fi];eSlow=pre.e2[fi];intenT=pre.it[fi];}
if(!pre.lite&&pre.mfl[fi]>0.16&&!reduce)Oe=Math.max(Oe,Math.min(1,0.45+pre.mfl[fi]*2.5));
if(pre.beats){ibi=pre.Tb;while(bIdx<pre.beats.length&&pre.beats[bIdx].t<=t){var bb=pre.beats[bIdx];beatN=((bIdx-pre.down)%4+4)%4+3;lastBeatT=T;beat(bb.s*(0.55+0.45*Math.min(1,bb.lo*1.3)));bIdx++;}}
var CT=pre.cuts;
while(kIdx<CT.length&&CT[kIdx].t<=t){cutEv=CT[kIdx];kIdx++;primed=false;}
/* 大きく盛り上がる区切りの直前は、中心へ引き絞っておく。区切りの瞬間に一気に外へ放つ */
if(kIdx<CT.length){var nc=CT[kIdx];if(!primed&&nc.up&&nc.w>=0.55&&t>nc.t-pre.Tb*2.5&&!ordInit&&bias===0){primed=true;dirT=-1;}}
while(rIdx<pre.bars.length&&pre.bars[rIdx]<=t){barEv=true;rIdx++;}
return t;}
function setCredit(a,b){if(host.crT)host.crT.textContent=a||'';if(host.crA)host.crA.textContent=b||'';}
/* ===== 物語の区切り(曲の進行に対する割合) ===== */
var P1,P2,P3,P4,P5,P6,P7,P8,PW,PC,PWd=CFG.waveLen,GDS=CFG.glyphDissolve;fitStory();
setGlyph();
var NAMES=['無','一点','誕生','生成','秩序へ','曼荼羅','大波','一字','無'];
/* ===== 水滴の波紋(試し v2.6) =====
   いつ落ちるか: 曲から決めて固定。切り替え位置(cuts)のうち、前後の勢いの差がはっきりした所を、いちばん強いものから1つ(条件を満たせば2つ)。
   はっきりしない曲では出さない。終曲(完成から後)とは重ねない。
   どこに・いくつ・どの大きさで: 再生ごとにランダム。静まる転換点は中央に1滴、盛り上がる転換点は画面のあちこちに3〜7滴 */
var DTHR=0.095,DEMO_DROPS=false;   /* はっきりした転換点とみなす、勢いの差の下限(初期値。10曲で7〜8割に出るよう、本番の前に合わせる) */
function buildDrops(){RV=[];
var cand=[];
if(pre&&pre.cuts&&pre.cuts.length){var ln=pre.t1-pre.t0,pe=0.3;
pre.cuts.forEach(function(c,k){var fr=(c.t-pre.t0)/ln,dl;
if(pre.lite){var e=c.e===undefined?0.3:c.e;dl=e-pe;pe=e;}
else{var a0=0,a1=0,na=0,nb=0,f0=Math.round(c.t*pre.fps),W4=Math.round(4*pre.fps);for(var q=1;q<=W4;q++){if(f0-q>=0){a0+=pre.e2[f0-q];na++;}if(f0+q<pre.nF){a1+=pre.e2[f0+q];nb++;}}dl=(nb?a1/nb:0)-(na?a0/na:0);}
if(fr>P1+0.02&&fr<P4-0.03)cand.push({t:c.t,fr:fr,dl:dl,sc:Math.abs(dl)});});}
else if(DEMO_DROPS){cand=[{t:0.32*DUR,fr:0.32,dl:-0.3,sc:0.3},{t:0.56*DUR,fr:0.56,dl:0.4,sc:0.4}];}   /* 試作のデモ(曲を読んでいない時)だけ、見本として静と盛を1つずつ。本番では DEMO_DROPS を false にする(データの無い曲には水滴を出さない) */
cand.sort(function(a,b){return b.sc-a.sc;});
for(var i=0;i<cand.length&&RV.length<2;i++){var c=cand[i];if(c.sc<DTHR)break;
if(RV.length&&(c.sc<RV[0].sc*0.75||Math.abs(c.t-RV[0].t)<20))continue;
RV.push({t:c.t,rise:c.dl>0,str:Math.min(1,c.sc/0.4),sc:c.sc,drops:null});   /* 油膜の幕は、転換点でちょうど覆いきるよう、少し前から始める */}
RV.sort(function(a,b){return a.t-b.t;});
}
function genDrops(rise,str){var d=[],n=rise?3+Math.round(str*2*Math.random()):1,hw=Math.max(.3,AR*.5-.16),tries=0,acc=0;
if(!rise){var x0=(Math.random()-.5)*.1,y0=(Math.random()-.5)*.1;d.push({x:x0,y:y0,dl:0,a:0.75+0.25*str});d.push({x:x0+(Math.random()-.5)*.012,y:y0+(Math.random()-.5)*.012,dl:0.45,a:0.32});return d;}   /* 静: 一滴と、跳ね返りの小さな二滴目 */
while(d.length<n&&tries<200){tries++;var x=(Math.random()*2-1)*hw,y=(Math.random()*2-1)*.36,ok=true;
for(var k=0;k<d.length;k++)if(Math.hypot(d[k].x-x,d[k].y-y)<.24){ok=false;break;}
if(!ok)continue;d.push({x:x,y:y,dl:acc,a:0.6+0.3*Math.random()});acc+=0.1+0.4*Math.random();}
return d;   /* 盛: 画面のあちこちに3〜5滴、時間差で */
while(d.length<n&&tries<200){tries++;var x=(Math.random()*2-1)*hw,y=(Math.random()*2-1)*.36,ok=true;
for(var k=0;k<d.length;k++)if(Math.hypot(d[k].x-x,d[k].y-y)<.22){ok=false;break;}
if(!ok)continue;d.push({x:x,y:y,dl:acc,a:0.62+0.25*Math.random()});acc+=0.1+0.4*Math.random();}
return d;}
function tickDrops(st,dt){var k=0,i,j,off=false,hshD=0;DR.fill(0);
for(i=0;i<RV.length&&!off;i++){var e=RV[i];
if(st<e.t-0.05||st>e.t+DLIFE+3){if(st<e.t-0.05)e.drops=null;continue;}
if(!e.drops)e.drops=genDrops(e.rise,e.str);
var ae=st-e.t;if(!e.rise&&ae>=0&&ae<5.5)hshD=Math.max(hshD,Math.min(1,ae/0.35)*(1-Math.max(0,(ae-2.8)/2.7)));for(j=0;j<e.drops.length&&k<6;j++){var dd=e.drops[j],age=st-e.t-dd.dl;if(age<0||age>DLIFE)continue;DR[k*4]=dd.x;DR[k*4+1]=dd.y;DR[k*4+2]=age;DR[k*4+3]=dd.a*(1-Math.min(1,Math.max(0,(prog-P4+0.02)/0.02)));k++;}}
/* シャボン玉の膜: 生成の章で、曼荼羅が2つ以上ある(宇宙が見えている)時だけ、ゆっくり現れて、ゆっくり消える */
var stg=chapter(),tg=0,non=0;for(var q=0;q<NM;q++)if(on[q]&&rad[q]>0.05)non++;if(!off&&stg===3&&non>=2&&ordT<0.5&&(((track*2654435761)>>>16)&1))tg=0.85;   /* 2026-12-01: 崩れた区間だけ出す(整った並びの間は引く) */   /* シャボンは、半分ほどの曲だけ(曲の番号で決まる。同じ曲なら毎回同じ) */
hush=hshD;flA+=(tg-flA)*Math.min(1,dt*0.35);flT+=dt*(reduce?0.3:1)*(1.5+2*inten);   /* 2026-12-01: 流れを約2.5倍に(出ている時の動きを増やす) */}
function chapter(){return prog<0.012?0:prog<P1?1:prog<P2?2:prog<P3?3:prog<P4?4:prog<PW?5:prog<P7?6:prog<P8+GDS*0.8?7:8;}
/* ===== 毎コマの更新 ===== */
var slowF=0;
function frame(ts,hostProg,hostPaused,hostTime){
var raw=(ts-last)/1000,dt=Math.min(0.05,raw);last=ts;
if(raw>0.034&&raw<0.5){slowF++;if(slowF>50&&scale>CFG.minScale){scale=Math.max(CFG.minScale,scale-0.25);slowF=0;rs();}}else if(slowF>0)slowF--;
var live=!!pre&&!hostPaused,idle=!!hostPaused;   /* live=下読みに合わせて動く。曲が止まっている間は、試作の「一時停止中」と同じくゆっくり漂う */
if(run||buf){
var vd=idle?dt*0.3:dt;
T+=vd;beatNow=false;accentNow=false;cutEv=null;barEv=false;
var P,i;
if(pre){if(!(hostTime>=0))hostTime=0;if(hostTime<lastHT-0.25||hostTime>lastHT+1.5)syncPointers(hostTime-CFG.latency);lastHT=hostTime;}   /* 早送り・巻き戻し・曲の頭出し: 読む位置を合わせ直す */
if(live){scripted(dt,hostTime);P=Math.min(1,(T-lastBeatT)/ibi);}
else if(idle){lv[0]*=0.9;lv[1]*=0.9;lv[2]*=0.9;P=1;}
else{
pseudo(dt,-1);P=ph-Math.floor(ph);}
prog=pre?cl((hostTime-CFG.latency-pre.t0)/(pre.t1-pre.t0)):cl(hostProg);   /* 曲の進行は、再生位置から受け取る。下読みがあれば本編(無音の前後を除く)に対する割合 */
var pr2=Math.min(1,prog);
if(dropsFor!==pre){dropsFor=pre;buildDrops();}
tickDrops(pre?hostTime:pr2*DUR,dt);   /* 水滴の時計は <audio> の再生位置(一時停止中も、その位置のまま)。下読みが無い曲は水滴が0個 */

beatEnv*=Math.exp(-vd*4);kick*=Math.exp(-vd*3);Oe*=Math.exp(-vd*4);
/* 鼓動はなめらかに: 立ち上がりに少し時間をかけ、ゆっくり引く。打点で跳ねるのではなく、うねる */
Bs+=(beatEnv-Bs)*Math.min(1,vd*(beatEnv>Bs?13:4.5));
for(i=0;i<NM;i++){pT[i]*=Math.exp(-vd*3.6);pul[i]+=(pT[i]-pul[i])*Math.min(1,vd*(pT[i]>pul[i]?13:4.5));}
var quiet=live&&(T-lastBeatT>2.2);
var swell=quiet&&!reduce?0.55*lv[0]:0;
var B=(reduce||!pulseOn)?0:Math.min(1.3,Bs+(live?0.2*lv[0]:0)+swell);
if(idle)intenT=0.15;inten+=(intenT-inten)*Math.min(1,vd*(intenT>inten?2.2:1.1));Ls+=(lv[2]-Ls)*Math.min(1,vd*1.2);
var tf=1.9-1.5*inten;   /* 勢いがある所ほど、変化の間隔が詰まる */
if(quiet)for(i=0;i<NM;i++)pT[i]=Math.max(pT[i],swell);

var stage=pr2<P1?0:pr2<P2?1:pr2<P3?2:pr2<P4?3:4;
if(stage<lastStage&&(lastStage>=3||stage<2))resetAll();     /* 巻き戻しや次の周: 無からやり直す */
if(stage===2&&lastStage<2)nextQ=T+rnd(4,8);
lastStage=stage;
var noBeat=idle||quiet;
function due(t,acc){return T>t&&((acc?accentNow:beatNow)||noBeat||T>t+(acc?3:1.5));}

if(stage<2&&nq!==1)setQ(1);
if(stage===0){cnt=0;Pt=ease(pr2/P1);}
else if(stage===1){cnt=1;Pt=1-ease((pr2-P1)/0.03);}
else if(stage===2){Pt=0;if(cnt<1)cnt=1;
/* 曲の勢いが、数の上限と、秩序に寄るか混沌に寄るかを決める */
var cmax=Math.max(2,Math.min(9,Math.round(2+7*cl(eSlow*1.7))));
var cutMode=live&&pre&&pre.cuts.length>2;
if(cutMode){if(cutEv){onCut(cutEv);cutLog.push([hostTime,cutEv.t,cutEv.w]);if(host.onCut)host.onCut(cutEv);}if(barEv){onBar();barN++;}}   /* 曲を下読みできた時: 時計まかせの切り替えをやめ、フレーズの頭でだけ変える */
else{
if(due(nextD,true)){starN++;var cur=Math.sign(dirT)||1,bs=bias===1?-1:1;
var nd=bias===0?(Math.random()<0.8?-cur:cur):(cur===bs?(Math.random()<0.3?-bs:bs):bs);
dirT=nd*rnd(0.5,1);nextD=T+((bias!==0&&nd!==bs)?rnd(1.2,2.6):rnd(3,11))*tf;}
if(due(nextC,false)){var q=Math.random(),c0=cnt;
if(q<0.55){cnt+=(Math.random()<0.5?-1:1)*(Math.random()<0.7?1:2);}
else if(q<0.85){cnt=1+Math.floor(Math.random()*cmax);}
else{cnt=Math.random()<0.5?1:cmax;}
cnt=Math.max(1,Math.min(cmax,cnt));nextC=T+rnd(1.2,5.5)*tf;if(cnt!==c0)setTimeout(retarget,0);}
if(due(nextO,true)){ordT=Math.random()<(0.75-0.6*cl(eSlow*1.6))?1:0;nextO=T+rnd(6,15);
comShape=Math.random()<0.4?0:pick(SIDES);retarget();if(ordT<0.5)setScene(1+Math.floor(Math.random()*4));
if(Math.random()<0.6)setPal(palFor(mood(),Math.random));}
if(due(nextQ,true)){setQ(pick([1,2,2,3,3,4,5]));nextQ=T+rnd(9,20);retarget();}   /* 渦の中心の数が変わる */
}
}
else if(stage===3){   /* 秩序へ: 点に潰さず、いま在る曼荼羅がそのまま結末の位置と形へ移っていく */
Pt=0;cnt=NM;dirT=0;
if(!ordInit)beginOrder();
nq=sig.cen.length;}
else{Pt=0;dirT=0;if(!ordInit)beginOrder();nq=sig.cen.length;}
var t3=stage===3?(pr2-P3)/(P4-P3):0;
if(stage===3&&beatNow)nStep++;
orgF+=(((stage===2&&ordT<0.5)?1:(stage===1?0.45:0))-orgF)*(snapF?1:Math.min(1,vd*0.9));
ord+=(ordT-ord)*(snapF?1:Math.min(1,vd*0.8));var tlT=(pre&&pre.lite&&stage===2&&ordT>0.5&&lkC!==2&&!ordInit&&!reduce)?1:0;if(tlT&&tl<0.02){var oj=[];for(var jj=0;jj<NM;jj++)if(on[jj])oj.push(jj);if(oj.length)tlI=oj[0];tlTs=[oj.length?oj[0]:-1,-1,-1];tlM=oj.length>=2&&Math.random()<0.5;if(tlM){tlTs[1]=oj[1];if(oj.length>=3)tlTs[2]=oj[2];}tlN=tlM?(oj.length>=3?3:2):1;tlSh=[comShape,pick([0].concat(SIDES)),pick([0].concat(SIDES))];var gd=Math.floor(Math.random()*4)*Math.PI/2+Math.PI/4;tlG=[Math.cos(gd),Math.sin(gd)];tlZ=0;tlS=0;tlC=0;tlK=Math.random()<0.5?0:1;}if(tl>0.5){tlS+=vd;if(tlS>=3.2){tlS-=3.2;tlV[tlK]=Math.round(tlV[tlK]+tlD[tlK]);tlK=1-tlK;tlD[tlK]=Math.random()<0.5?-1:1;tlC++;if(tlC%2===0){var shs=[0].concat(SIDES);comShape=pick(shs.filter(function(v){return v!==comShape;}));tlSh=[comShape,pick(shs),pick(shs)];for(var rq=0;rq<3;rq++)if(tlTs[rq]>=0)recolor(tlTs[rq],false);}}}   /* 2026-12-02: 2回すべるごと(約6.4秒)に、形をなめらかに変え、色も移す(同じ柄が長く続かないように) */var tmv=Math.min(1,tlS/1.6),tme=tmv*tmv*(3-2*tmv),tvx=tlV[0]+(tlK===0?tlD[0]*tme:0),tvy=tlV[1]+(tlK===1?tlD[1]*tme:0);tl+=(tlT-tl)*(snapF?1:Math.min(1,vd*0.7));if(tl<0.001)tl=0;if(tl>0)tlZ+=vd;var tzz=1+0.28*Math.sin(tlZ*6.2832/11),tga=0.55*(0.5-0.5*Math.cos(tlZ*6.2832/16));   /* 大きさは11秒で一巡、傾きは16秒で平ら→斜め→平ら */

var sm=0,nOn=0,rank=[],mem=[0,0,0,0,0,0,0,0,0],j;
qR+=(qRt-qR)*Math.min(1,vd*0.8);qrot+=vd*0.05*(1+2*kick);
for(j=0;j<9;j++){var act=j<nq,qx=Q[j*3],qy=Q[j*3+1];
if(act){var gx,gy;if(stage>=3&&sig.cen[j]){gx=sig.cen[j][0];gy=sig.cen[j][1];}else{gx=Math.cos(j*TAU/nq+qrot)*qR*KX;gy=Math.sin(j*TAU/nq+qrot)*qR;}
var qs=Math.min(1,vd*(stage>=3?2.5:1.2));Q[j*3]=qx+(gx-qx)*qs;Q[j*3+1]=qy+(gy-qy)*qs;}
Q[j*3+2]+=((act?1:0)-Q[j*3+2])*Math.min(1,vd*1.5);}
if(stage<4){
vel+=(dirT-vel)*Math.min(1,vd*(stage===3?2.5:1.6));
D+=((dirT<0?0.1:0.36)-D)*Math.min(1,vd*0.5);
for(i=0;i<NM;i++){var w=i<cnt;
if(w&&!on[i]){
/* まだ見えている(縮んで消える途中の)曼荼羅を呼び戻す時は、作り直さない。その形・色・場所のまま、縮むのをやめて育ち直す。
   作り直すと、見えている曼荼羅が1コマで点に縮み、色も変わる(「秩序へ」に入る瞬間に、数%の確率で起きていた。2026-11-15 修正) */
var keepV=al[i]>0&&rad[i]>0.012;on[i]=true;mf[i]=0;mt[i]=-1;
if(keepV){par[i]=i;bof[i]=1;}   /* 自分のいまの場所から、本来の場所へなめらかに移る */
else{roll(i);al[i]=1;rad[i]=0;
par[i]=anyOn(i);bof[i]=par[i]>=0?1:0;                      /* 親がいれば、親の場所から分かれて出てくる */
gn[i]=stage===1?pick([6,6,8,8,5]):pick(SIDES);hm[i]=0;ht[i]=Math.random()<(stage===1?0.5:0.3)?0:1;}
radT[i]=stage===1?0.08:(cnt<=1?1.35:(ordT>0.5?rnd(.24,.5):rnd(.16,.78)));}
if(!w&&on[i]){on[i]=false;radT[i]=0;mf[i]=0;mt[i]=stage===3?-2:anyOn(i);}   /* 消える時は、隣の曼荼羅へ吸い込まれる */
if(stage===1&&i===0)radT[0]=0.08+1.27*ease((pr2-P1)/(P2-P1));
if(stage===3){var sp3=sig.slots[i],F3=sig.fin[sp3.cls],ti=ease((t3-sp3.ord*0.05)/0.55),o4=i*4;
tiA[i]=ti;
if(ti>0){var kq=Math.min(1,vd*2.2);prA[i]+=(upP(prA[i],sig.sym>8?6:sig.sym)-prA[i])*kq;morph(i,kq*ti,beatNow||noBeat||Math.random()<vd*3);}}
if(snapF&&!on[i])al[i]=0;rad[i]+=(radT[i]-rad[i])*(snapF&&on[i]?1:Math.min(1,vd*(on[i]?1.5:(stage===3?3.2:2.4))));   /* 一瞬の切り替えでは、消える曼荼羅は縮めずに、その場で見えなくする(大きさは見えないまま戻る) */
if(on[i]){bof[i]*=Math.exp(-vd*1.6);nOn++;rank[i]=mem[i%nq]++;
if(stage===2){
if(ordT>0.5){var sk=tlM?tlTs.indexOf(i):-1;want(i,sk>0?tlSh[sk]:comShape);}
else if(!cutMode&&due(nextS[i],false)){want(i,Math.random()<0.3?0:pick(SIDES));nextS[i]=T+rnd(2.5,9)*tf;}}
if(pend[i]>0&&hm[i]<0.03){gn[i]=pend[i];pend[i]=0;ht[i]=1;}
hm[i]+=(ht[i]-hm[i])*(snapF?1:Math.min(1,vd*1.6));}
else if(al[i]>0){mf[i]+=(1-mf[i])*Math.min(1,vd*2.2);if(rad[i]<0.012){al[i]=0;rad[i]=0;}}
sm+=al[i];
an[i*2]=-1;an[i*2+1]=rad[i]*(1+(pulseOn?0.04*pul[i]:0));   /* 2026-12-01: 拍ごとの大きさの伸び縮みも、pulseOn(既定で切)に従わせる。曲と合わない振動に見えるため */
if(stage===3){var s3=sig.slots[i],tj=ease((t3-s3.ord*0.05)/0.55);if(s3.r1>0&&tj>0)an[i*2]=s3.r1*tj;}}
var flow=0.08+2.5*Math.pow(inten,1.6);                /* 静かな所はほとんど止まり、激しい所は一気に流れる */
Z+=vd*vel*speed*flow*(1+(pulseOn?0.3*Bs:0));if(stage===3)Z+=vd*0.1*ease(t3*2);
var dR=vd*(0.1+1.7*inten+(pulseOn?2.2*kick:0));for(i=0;i<NM;i++){var sgi=(i%2)*2-1,fr=stage===3?1-tiA[i]:1;rrA[i]+=dR*0.1*sgi*fr+(stage===3?vd*0.05*RF(i)*sgi*tiA[i]:0);prA[i]+=dR*0.12*sgi*fr;}   /* 「秩序へ」では、止まるのではなく、完成後のゆっくりした速さへ落ち着いていく */
th0+=vd*(0.05+0.5*inten+0.55*Math.max(0,-vel)*(1-D/0.38)*(0.3+inten)+(pulseOn?0.5*kick:0));
var nx2=new Float32Array(NM*2);
for(i=0;i<NM;i++){
var th=i*2.39996+th0*(i%2?1:0.7)+0.4*Math.sin(T*0.31+i*2.1),of=0.55+0.6*((i*0.618)%1);
var qa=i%nq,ls=nq>1?0.5:1,bx=Q[qa*3],by=Q[qa*3+1];
spr[i]+=((mem[qa]>1?1:0)-spr[i])*Math.min(1,vd*1.6);
var rc0=D*of*ls*spr[i]*(1+0.25*Math.sin(T*0.53+i*1.7));
var x=bx+Math.cos(th)*rc0,y=by+Math.sin(th)*rc0;
if(on[i]){var tho=rank[i]*TAU/Math.max(1,mem[qa])+th0*0.6,ro=D*0.95*ls*spr[i];   /* 秩序: それぞれの渦の周りに、等間隔で並ぶ */
x+=(bx+Math.cos(tho)*ro-x)*ord;y+=(by+Math.sin(tho)*ro-y)*ord;
if(bof[i]>0.002&&par[i]>=0){x+=(cs[par[i]*2]-x)*bof[i];y+=(cs[par[i]*2+1]-y)*bof[i];}}
else if(al[i]>0){var tx=bx,ty=by;if(mt[i]>=0&&al[mt[i]]>0){tx=cs[mt[i]*2];ty=cs[mt[i]*2+1];}
else if(mt[i]===-2){var bd=9;sig.cen.forEach(function(c){var dd=Math.hypot(c[0]-cs[i*2],c[1]-cs[i*2+1]);if(dd<bd){bd=dd;tx=c[0];ty=c[1];}});}   /* 収束: いちばん近い結末の中心へ */
x=cs[i*2]+(tx-cs[i*2])*Math.min(1,vd*3);y=cs[i*2+1]+(ty-cs[i*2+1])*Math.min(1,vd*3);}
x*=KX;   /* 横長なら、曼荼羅どうしを横へ広げて並べる */
if(stage===3){var s4=sig.slots[i],tk=ease((t3-s4.ord*0.05)/0.55);x+=(s4.cx-x)*tk;y+=(s4.cy-y)*tk;}
nx2[i*2]=x;nx2[i*2+1]=y;}
cs.set(nx2);
}else{
/* ===== 結末: 一点から、内側の帯から順に開いて、一つの曼荼羅になる。そして散る ===== */
if(!finInit){finInit=true;rotC=0;tF=0;ordT=1;for(i=0;i<NM;i++){fin[i]=true;pr0[i]=upP(prA[i],sig.sym>8?6:sig.sym);}}
vel+=(0-vel)*Math.min(1,vd*3);
/* 完成しても止めない。「秩序へ」の終わりの速さのまま流れ続ける。形と位置は目標へ追いつき続けるだけで、固定はしない */
tF+=vd;var mv=(reduce?0.4:1)*ease(tF/3);
Z+=vd*0.1*(1+0.5*Math.sin(tF*0.45));rotC+=vd*0.02*mv;
var cR=Math.cos(rotC),sR=Math.sin(rotC),kq4=Math.min(1,vd*2.2),kp=Math.min(1,vd*2.5),stN=beatNow||noBeat||Math.random()<vd*3;
for(i=0;i<NM;i++){var sp=sig.slots[i],sg4=(i%2)*2-1;
morph(i,kq4,stN);
if(pend[i]>0&&hm[i]<0.03){gn[i]=pend[i];pend[i]=0;ht[i]=1;}
hm[i]+=(ht[i]-hm[i])*Math.min(1,vd*1.6);
al[i]+=(1-al[i])*Math.min(1,vd*2);sm+=al[i];
rrA[i]+=vd*0.05*RF(i)*sg4;prA[i]+=((pr0[i]-rotC)-prA[i])*kp;
cs[i*2]+=((sp.cx*cR-sp.cy*sR)-cs[i*2])*kp;cs[i*2+1]+=((sp.cx*sR+sp.cy*cR)-cs[i*2+1])*kp;
rad[i]+=(sp.r2-rad[i])*Math.min(1,vd*1.5);
var ax=an[i*2]<0?0:an[i*2];an[i*2]=sp.r1===0?-1:ax+(sp.r1-ax)*kp;an[i*2+1]=rad[i];
BMF[i]=0.3*mv*(0.5+0.5*Math.sin(tF*0.6+sp.cx*9+sp.cy*13));}   /* 同じ中心の帯はそろって、ゆっくり息をする */
}
if(stage===3&&ordInit){   /* 色はいきなり替えない。形が整っていくのと同じ歩みで、少しずつ結末の色に染まる */
var cw=ease(t3/0.92);for(i=0;i<36;i++){CA[i]=SA[i]+(TA[i]-SA[i])*cw;CB[i]=SB[i]+(TB[i]-SB[i])*cw;CC[i]=SC[i]+(TC[i]-SC[i])*cw;}
for(i=0;i<3;i++)BG[i]=SG[i]+(sig.pal.bg[i]-SG[i])*cw;}
else{var cq=snapF?1:Math.min(1,vd*0.9);for(i=0;i<36;i++){CA[i]+=(TA[i]-CA[i])*cq;CB[i]+=(TB[i]-CB[i])*cq;CC[i]+=(TC[i]-CC[i])*cq;}
for(i=0;i<3;i++)BG[i]+=(sig.pal.bg[i]-BG[i])*(snapF?1:Math.min(1,vd*0.6));}snapF=0;
var fv=stage===0?ease(pr2/P1):(stage===4?1-ease((pr2-P8)/GDS):1);
var energy=cl((eSlow-0.25)*2.2);
var holdGlow=stage===4?ease((pr2-P4)/0.012)*(1-ease((pr2-P6)/0.02)):0;
/* 大波: 止めていた鼓動を、ここで一度だけ、大きくゆっくり打つ */
var Bu=B,Pu=pulseOn?P:4,BmU=pulseOn?pul:ZERO,bwx=0,bwy=0,Md=1,gdA=0,gdF=0,RM=Math.hypot(AR/2,.5)/.7071;
if(stage===4){var tw=(pr2-PW)/PWd,env=0;
if(tw>0&&tw<1&&!reduce){env=tw<0.22?ease(tw/0.22):1-ease((tw-0.22)/0.78);bwx=tw*0.85*RM;bwy=Math.min(1,tw*7)*(1-ease((tw-0.75)/0.25));Pu=tw;}
/* 金: 鼓動とともに、中心から外へ染め広げる。染まった金は、曼荼羅が消えるまで残る */
if(tw>0){if(tw<1&&!reduce){gdA=ease(tw/0.12);gdF=(tw*1.25-0.04)*RM;}else{gdA=ease(tw);gdF=2;}}
for(i=0;i<NM;i++)BMF[i]+=env*1.3+(pulseOn?pul[i]:0);BmU=BMF;Bu=B+env*2.2;
Md=(1-0.45*ease((pr2-P6)/(P7-P6)))*(1-ease((pr2-(P7-0.006))/0.02));}   /* 字が現れるにつれて沈み、そのあと消える */
gl.uniform1f(U.Cl,coolOn?1:0);gl.uniform2f(U.R,gc.width,gc.height);gl.uniform1f(U.Sb,sbs?1:0);gl.uniform1f(U.Ey,sbs?(crossView?-1:1)*0.009*dep:0);gl.uniform1fv(U.Dz,DZ);gl.uniform1f(U.Z,Z);gl.uniform1f(U.T,T);gl.uniform1f(U.B,Bu);gl.uniform1f(U.P,Pu);gl.uniform1f(U.Md,Md);gl.uniform2f(U.Bw,bwx,bwy);gl.uniform2f(U.Gd,gdA,gdF);SK+=vd*(reduce?0.25:1);
/* 星の動き。おまかせでは物語に合わせて変える: 始まりは奥から手前へ、生成は場面が変わるたびに横と縦を入れ替え、秩序へは縦、
   曼荼羅と大波は奥から手前へ(大波は速く)、一字は横へ静かに、終わりの無は手前から奥へ遠ざかる。切り替えはゆっくり混ぜる */
var stMode='a',stVel=[0,0,0],chS=chapter();
if(stMode==='x')stVel=[1,0,.12];else if(stMode==='y')stVel=[0,1,.12];else if(stMode==='i')stVel=[.2,.08,1];else if(stMode==='o')stVel=[.2,.08,-1];
else stVel=chS<=2?[.2,.08,.5+.15*chS]:chS===3?(starN%2?[.1,1,.15]:[1,.1,.15]):chS===4?[.1,1,.2]:chS===5?[.2,.08,1]:chS===6?[.15,.05,2.4]:chS===7?[.6,.1,.1]:[.15,.05,-.8];
var stMix=Math.min(1,vd*0.7),stGain=(reduce?0.25:1)*(0.65+0.7*inten);SVX+=(stVel[0]-SVX)*stMix;SVY+=(stVel[1]-SVY)*stMix;SVZ+=(stVel[2]-SVZ)*stMix;
SKX+=SVX*0.012*stGain*vd;SKY+=SVY*0.012*stGain*vd;SKZ+=SVZ*0.02*stGain*vd;SKZ-=Math.floor(SKZ);
gl.uniform4f(U.Sk,SKX,SKY,SKZ,SK);gl.uniform1f(U.As,KX);gl.uniform1f(U.Vt,PT);gl.uniform4fv(U.Dr,DR);gl.uniform4f(U.Fx,flA,flT,0,1-0.3*hush);
gl.uniform1f(U.W,reduce?vel*0.3:vel);gl.uniform1f(U.L,0.36+0.2*Ls+0.2*holdGlow);gl.uniform1fv(U.Rr,rrA);gl.uniform1fv(U.Pr,prA);gl.uniform1fv(U.Av,avA);gl.uniform1f(U.Fs,sig.sym*2);gl.uniform1f(U.Fv,fv);gl.uniform3fv(U.Bg,BG);
gl.uniform3fv(U.Ca,CA);gl.uniform3fv(U.Cb,CB);gl.uniform3fv(U.Cc,CC);
gl.uniform1f(U.O,pulseOn?Oe:0);gl.uniform1f(U.Tl,tl);gl.uniform3f(U.Ts,tlTs[0],tlTs[1],tlTs[2]);gl.uniform1f(U.Tn,tlN);gl.uniform1f(U.Tr,tlI>=0?rad[tlI]:0.3);gl.uniform1f(U.Tz,tzz);gl.uniform2f(U.Tg,tlG[0]*tga,tlG[1]*tga);gl.uniform2f(U.Tv,tvx,tvy);gl.uniform1f(U.Sv,1.18+0.42*energy+0.25*holdGlow);gl.uniform1f(U.Fn,holdGlow);gl.uniform1f(U.Pt,Pt);gl.uniform1f(U.Ac,stage===4?Md:Math.min(1,sm));
gl.uniform3fv(U.Q,Q);gl.uniform3f(U.Qs,nq>1?4.6:2.2,nq>1?0.11:0.2,nq>1?90:26);
gl.uniform2fv(U.C,cs);gl.uniform2fv(U.An,an);gl.uniform1fv(U.A,al);gl.uniform1fv(U.G,gn);gl.uniform1fv(U.H,hm);gl.uniform1fv(U.Pf,PF);gl.uniform1fv(U.Bm,BmU);
for(i=0;i<48;i++){WP[i]+=(WT[i]-WP[i])*Math.min(1,vd*1.1);WU[i]=reduce?0:WP[i]*orgF*(0.45+0.9*inten);}
gl.uniform4fv(U.Wp,WU);gl.uniform4fv(U.M1,M1);gl.uniform4fv(U.M2,M2);gl.uniform4fv(U.M3,M3);
gl.drawArrays(gl.TRIANGLES,0,3);

GL.layer(pr2,Bu,{P6:P6,P7:P7,P8:P8,S:S,AR:AR,PT:PT,sbs:sbs,crossView:crossView,dep:dep});
var con=pr2>=PC;if(con!==crOn){crOn=con;if(host.credit)host.credit.classList.toggle('on',con);}
}
}
/* 五行(木火土金水の配合)を、字の気質に使う 0..1 の並びにする。いちばん強い要素が 1 になる(試作の elFor と同じ形) */
function elFrom(five){if(!five)return null;var e=[+five.wood||0,+five.fire||0,+five.earth||0,+five.metal||0,+five.water||0],m=Math.max.apply(null,e);
if(!(m>0))return null;return e.map(function(v){return Math.pow(v/m,1.6);});}
return {
frame:frame,
resize:rs,
/* 録画の間だけ、描く細かさ(画面の1ピクセルあたりの点の数)の下限を決める。0 で元へ戻す。
   画面が小さくても、動画の大きさ以上の細かさで描くため。決めた直後に描き直す大きさを合わせる */
setRecScale:function(s){recS=s>0?s:0;rs();},
/* 画像用の絵。曼荼羅が完成して大波の前なら、正面を向いた完成の姿を W×W で描いて返す(描く所は、試作の shot() の2行そのまま。
   両脇の曼荼羅は写さない)。写したら、画面の大きさへ戻す(次のコマで画面を描き直す)。完成の前や大波の後は null(呼ぶ側が、その時の画面を写す) */
shotPosed:function(W){
if(!(finInit&&prog>=P5&&prog<PW))return null;
var cv=document.createElement('canvas');cv.width=W;cv.height=W;var x=cv.getContext('2d'),ow=gc.width,oh=gc.height;
try{
gc.width=W;gc.height=W;gl.viewport(0,0,W,W);gl.uniform2f(U.R,W,W);gl.uniform1f(U.As,1);gl.uniform1f(U.Vt,0);poseForImage();   /* 画面では動き続けているが、画像は必ず正面を向いた完成の姿で写す */
gl.drawArrays(gl.TRIANGLES,0,3);
x.drawImage(gc,0,0,W,W);
}catch(e){cv=null;}
gc.width=ow;gc.height=oh;gl.viewport(0,0,ow,oh);
return cv;},
/* 曲が替わった: 無から始め直す。seed=曲の番号, pop=華やかな色にするか(省くと config.js の pop) */
setTrack:function(seed,title,artist,five,pop,cool){coolOn=!!cool;GL.cool=coolOn;popOn=pop===undefined?!!CFG.pop:!!pop;resetAll();pre=null;buf=null;cutLog=[];lastHT=0;fitStory();elIn=elFrom(five);newSeed(seed);lastStage=0;prog=0;setCredit(title,artist);crOn=false;if(host.credit)host.credit.classList.remove('on');},
resetClock:function(ts){last=ts;},
/* 曲の下読みの結果を渡す(null で外す)。now=いまの再生位置(秒)。届いたその場で、章の区切りと読む位置を合わせ直す */
setAnalysis:function(a,now){pre=a||null;buf=pre?{}:null;cutLog=[];barN=0;fitStory();lastHT=now>=0?now:0;if(pre)syncPointers(lastHT-CFG.latency);},
get analysis(){if(!pre)return null;var ln=pre.t1-pre.t0;return {lite:!!pre.lite,bpm:pre.beats?pre.bpm:null,Tb:pre.Tb,conf:pre.conf,level:pre.level,t0:pre.t0,t1:pre.t1,bars:pre.bars.slice(),
cuts:pre.cuts.map(function(c){return [c.t,c.w,c.up?1:0,c.e];}),chapters:[P1,P2,P3,P4,PW].map(function(v){return pre.t0+v*ln;})};},
get cutLog(){return cutLog.slice();},
get barCount(){return barN;},   /* 下読みに合わせて動いている間に、小節の頭(または、その代わりの4拍ごと)で形を変えた回数 */
chapter:function(){return chapter();},
names:NAMES,
get glyphCode(){return GL.code;},
/* 水滴の予定(時刻・盛り上がりか・強さ)と、背景の膜の量。確認と検査のための読むだけの口(試作には無い) */
get drops(){return RV.filter(function(e){return !e.manual;}).map(function(e){return {t:e.t,rise:e.rise,str:e.str};});},get film(){return flA;},get glyphEl(){return GL.el;},get scale(){return scale;},
get state(){return {Z:Z,rr0:rrA[0],prog:prog,ordT:ordT,tl:tl,ordInit:ordInit,finInit:finInit,lay:sig.lay,pal:sig.pal.n,AR:AR,KX:KX,WN:WN,
wings:(sig.slots||[]).filter(function(q){return q.wing;}).length,px:[gc.width,gc.height,gx.width,gx.height],star:[SKX,SKY,SKZ],P:[P1,P2,P3,P4,P5,PW,P6,P7,P8,PC]};}
};
};
})();
