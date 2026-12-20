/* 落字 — 受賞曲の曼荼羅の上に重ねる演出(第2回「落ちる般若心経」。2026-12-20 高尾さん指示)
   どの曲に何を出すかは src/js/mandala/config.js の winners。曼荼羅が入の間だけ動く。
     muga    優勝「無我落チル」: 「無」「我」が降る(少ない→多い)。曲の6割＋20秒で真ん中に墨が一滴落ち、広がって真っ暗になる。
             「秩序へ」に入ると墨が引いて、曼荼羅が現れる
     awa     準優勝「Save me, let me sink」: 泡。ぽつりぽつり → 多く。曲の後半から般若心経の字が降り始め、だんだん増える
     akebono 第三位「未明」: 般若心経の字が少し降る。曲の頭から小さな光の点が灯り、半分の20秒前から大きくなり光線が加わる。「秩序へ」で消える
   大波から一字(梵字)へ移るところで、字と泡は薄れて消える。
   絵の濃さはすべて曲の進行(曼荼羅の state.prog と区切り P)から決めるので、一時停止・途中への移動でもずれない。
   ここで何が起きても、音と曼荼羅は止めない。動きを減らす設定の人には出さない */
(function(){
'use strict';
var cv=document.getElementById('ochiji'),audio=document.getElementById('audio');
if(!cv||!cv.getContext||!audio)return;
try{if(matchMedia('(prefers-reduced-motion:reduce)').matches)return;}catch(e){}
var c=cv.getContext('2d');if(!c)return;
var touch=false;try{touch=matchMedia('(pointer:coarse)').matches;}catch(e){}
var TAU=Math.PI*2,FONT='"Shippori Mincho","Hiragino Mincho ProN","Yu Mincho",serif';
var SUTRA='観自在菩薩行深般若波羅蜜多時照見五蘊皆空度一切苦厄舎利子色不異空空不異色色即是空空即是色受想行識亦復如是諸法空相不生不滅不垢不浄不増不減無眼耳鼻舌身意無明尽老死苦集滅道智得心罣礙恐怖遠離夢想究竟涅槃真実不虚羯諦';
var W=0,H=0,D=1,mode='',parts=[],bubbles=[],drops=[],lastDrop=0,prev=0,lastP=0,dirty=false,sprites={};
function rnd(a,b){return a+Math.random()*(b-a);}
function sm(x,a,b){x=Math.min(1,Math.max(0,(x-a)/(b-a)));return x*x*(3-2*x);}
function size(){D=Math.min(window.devicePixelRatio||1,touch?1.5:2);W=window.innerWidth;H=window.innerHeight;cv.width=Math.round(W*D);cv.height=Math.round(H*D);}
/* 曼荼羅の層は、入にした時にあとから差し込まれる。そのすぐ上(暗転の幕より下)に置き直す */
function place(){var r=document.getElementById('mandalaBg');if(r&&r.nextSibling!==cv)r.parentNode.insertBefore(cv,r.nextSibling);}
function wipe(){parts=[];bubbles=[];drops=[];lastDrop=0;}
/* 字は一度だけ絵にして使い回す(影つきの字を毎コマ描くと重い) */
function sprite(ch){
  if(sprites[ch])return sprites[ch];
  var s=128,k=document.createElement('canvas');k.width=k.height=s;var x=k.getContext('2d');
  x.font='500 84px '+FONT;x.textAlign='center';x.textBaseline='middle';x.shadowColor='rgba(0,8,30,.9)';x.shadowBlur=12;x.fillStyle='#d6e4ff';x.fillText(ch,s/2,s/2);
  return sprites[ch]=k;
}
function addChar(ch,v0,v1,s0,s1){parts.push({ch:ch,x:rnd(0,W),y:-30,vy:rnd(v0,v1),sw:rnd(6,18),ph:rnd(0,TAU),sz:rnd(s0,s1),a:rnd(.35,.8)});}
function addBubbles(){
  var r=Math.random()<.18?rnd(9,20):rnd(2.5,8),x=rnd(0,W),n=Math.random()<.28?Math.floor(rnd(3,7)):1;
  for(var i=0;i<n;i++){var q=n>1?r*rnd(.35,.8):r;
    bubbles.push({x:x+(n>1?rnd(-14,14):0),y:H+q+i*rnd(16,34),r:q,vy:12+q*4.2+rnd(0,10),ph:rnd(0,TAU),wf:rnd(.9,1.8),wa:rnd(3,10)+q*.3,top:rnd(.1,.45),wob:rnd(0,TAU)});}
}
function drawBubble(b,al){
  var x=b.x+Math.sin(b.ph)*b.wa,r=b.r,k=1+.06*Math.sin(b.wob),rx=r*k,ry=r/k,g,hx=-rx*.38,hy=-ry*.42;
  al*=Math.min(1,Math.max(0,(b.y-H*b.top)/(H*.12)))*.95;if(al<=0)return;
  c.save();c.globalAlpha=al;c.translate(x,b.y);
  g=c.createRadialGradient(0,0,r*.15,0,0,r*1.02);   /* 中は透けて、縁だけ光る */
  g.addColorStop(0,'rgba(190,225,255,0)');g.addColorStop(.72,'rgba(170,210,255,.07)');g.addColorStop(.92,'rgba(200,230,255,.38)');g.addColorStop(1,'rgba(230,244,255,.55)');
  c.beginPath();c.ellipse(0,0,rx,ry,0,0,TAU);c.fillStyle=g;c.fill();c.lineWidth=Math.max(.6,r*.07);c.strokeStyle='rgba(210,235,255,.55)';c.stroke();
  c.beginPath();c.ellipse(0,0,rx*.86,ry*.86,0,.35*Math.PI,.8*Math.PI);c.lineWidth=Math.max(.8,r*.12);c.strokeStyle='rgba(120,170,255,.35)';c.stroke();
  g=c.createRadialGradient(hx,hy,0,hx,hy,r*.34);g.addColorStop(0,'rgba(255,255,255,.95)');g.addColorStop(1,'rgba(255,255,255,0)');
  c.beginPath();c.ellipse(hx,hy,r*.32,r*.2,-.6,0,TAU);c.fillStyle=g;c.fill();
  c.beginPath();c.arc(rx*.42,ry*.48,Math.max(.6,r*.09),0,TAU);c.fillStyle='rgba(235,245,255,.55)';c.fill();
  c.restore();
}
/* 墨: 真ん中の一滴から広がり、lv=1 で画面全体が真っ暗。
   縁のぼけた大きな面なので、縦横1/4の小さな絵に描いてから引き伸ばす(画面いっぱいのぼかしを何枚も重ねると重い) */
var ink=document.createElement('canvas'),ix=ink.getContext('2d');
function drawInk(lv,al,now){
  c.globalAlpha=al;
  if(lv<1){
    var iw=Math.ceil(W/4),ih=Math.ceil(H/4);if(ink.width!==iw||ink.height!==ih){ink.width=iw;ink.height=ih;}
    ix.setTransform(1,0,0,1,0,0);ix.clearRect(0,0,iw,ih);ix.setTransform(.25,0,0,.25,0,0);
    var R=4+Math.sqrt(W*W+H*H)*.62*Math.pow(lv,1.35),cx=W/2,cy=H/2,i,g;
    for(i=0;i<8;i++){var an=i*TAU/8+now*.00005*(i%2?1:-1),rr=i?R*(.6+.22*Math.sin(i*2.7)):R,x=cx+(i?Math.cos(an)*R*.38:0),y=cy+(i?Math.sin(an)*R*.38:0);
      g=ix.createRadialGradient(x,y,rr*.55,x,y,rr);g.addColorStop(0,'rgba(1,2,7,.99)');g.addColorStop(.8,'rgba(2,4,10,.95)');g.addColorStop(1,'rgba(2,4,10,0)');
      ix.fillStyle=g;ix.beginPath();ix.arc(x,y,rr,0,TAU);ix.fill();}
    c.drawImage(ink,0,0,iw*4,ih*4);
  }
  if(lv>.9){c.fillStyle='rgba(1,2,7,'+sm(lv,.9,1)+')';c.fillRect(0,0,W,H);}
  c.globalAlpha=1;
}
/* s0: 大きくなり始める進み(曲の半分より20秒前)。pe:「秩序へ」の始まり。そこでの大きさは、半分から育てた時と同じにする */
function drawSun(p,al,now,s0,pe){
  var vis=sm(p,0,.12)*al;if(vis<=0)return;
  var cx=W/2,cy=H/2,rad=p<s0?H*(.005+.012*sm(p,.02,s0)):H*(.017+.44*Math.pow((p-s0)/(pe-s0)*(pe-.5)/.5,1.3)),ray=sm(rad/H,.09,.2)*al,hr=rad*(1.6+ray),g,r;
  c.save();c.globalCompositeOperation='lighter';
  g=c.createRadialGradient(cx,cy,0,cx,cy,hr);g.addColorStop(0,'rgba(200,226,255,'+.5*vis*(.5+.5*ray)+')');g.addColorStop(.3,'rgba(120,175,255,'+.26*vis*(.4+.6*ray)+')');g.addColorStop(1,'rgba(60,100,200,0)');
  c.fillStyle=g;c.beginPath();c.arc(cx,cy,hr,0,TAU);c.fill();
  if(ray>.01){c.save();c.translate(cx,cy);c.rotate(now*.00004);
    for(r=0;r<14;r++){c.rotate(TAU/14);var len=rad*(2.2+.9*Math.sin(r*2.1)),wd=rad*.07;
      g=c.createLinearGradient(0,0,len,0);g.addColorStop(0,'rgba(170,208,255,'+.24*ray+')');g.addColorStop(1,'rgba(110,160,255,0)');
      c.fillStyle=g;c.beginPath();c.moveTo(0,-wd);c.lineTo(len,0);c.lineTo(0,wd);c.closePath();c.fill();}
    c.restore();}
  c.globalCompositeOperation='source-over';var cr=Math.max(3,rad*.55);
  g=c.createRadialGradient(cx,cy,0,cx,cy,cr);g.addColorStop(0,'rgba(255,255,255,'+vis+')');g.addColorStop(.6,'rgba(205,228,255,'+.8*vis+')');g.addColorStop(1,'rgba(140,188,255,0)');
  c.fillStyle=g;c.beginPath();c.arc(cx,cy,cr,0,TAU);c.fill();c.restore();
}
function frame(now){
  var dt=Math.min(.05,(now-prev)/1000),api=window.__ogsMandala,m=api&&api.winner||'',st=m&&api.info?api.info.state:null;prev=now;
  if(m!==mode){mode=m;wipe();lastP=0;if(m){size();place();}}
  if(dirty){c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,cv.width,cv.height);dirty=false;}
  if(!m||!st||!st.P)return;
  var p=st.prog,P=st.P,len=audio.duration||200,play=!audio.paused&&!audio.ended,i,o;
  if(Math.abs(p-lastP)>.02)wipe();   /* 曲の途中へ飛んだ・頭に戻った */
  lastP=p;
  var out=1-sm(p,P[5]-.004,P[6]+.012);             /* P[5]=大波 P[6]=一字の始まり */
  var back=1-sm(p,P[2],P[2]+6/len);                /* P[2]=「秩序へ」の始まり。6秒かけて、墨と太陽が引く */
  var k=Math.min(1.5,Math.max(.6,W/750));          /* 画面の幅に合わせて数を変える(細い画面で詰まりすぎないように) */
  if(play){
    if(out>.02){
      if(mode==='muga'&&Math.random()<(.8+15*Math.pow(p,1.6))*k*dt)addChar(Math.random()<.6?'無':'我',40,90,20,44);
      if(mode==='akebono'&&Math.random()<1.5*k*dt)addChar(SUTRA.charAt(Math.floor(Math.random()*SUTRA.length)),22,56,18,40);
      if(mode==='awa'&&Math.random()<(.25+6.5*Math.pow(p,1.4))*k*dt)addBubbles();
      if(mode==='awa'&&p>=.5&&Math.random()<(.25+7*Math.pow((p-.5)/(P[5]-.5),1.6))*k*dt)addChar(SUTRA.charAt(Math.floor(Math.random()*SUTRA.length)),28,64,18,42);
    }
    for(i=0;i<parts.length;i++){o=parts[i];o.y+=o.vy*dt;o.ph+=.8*dt;}
    for(i=0;i<bubbles.length;i++){o=bubbles[i];o.y-=o.vy*dt;o.ph+=o.wf*dt;o.wob+=2.2*dt;}
    for(i=0;i<drops.length;i++)drops[i].y+=drops[i].vy*dt;
    parts=parts.filter(function(q){return q.y<H+40;});bubbles=bubbles.filter(function(q){return q.y>H*q.top;});drops=drops.filter(function(q){return q.y<H/2;});
  }
  c.setTransform(D,0,0,D,0,0);dirty=true;
  var i0=Math.min(.6+20/len,P[2]-.05);              /* 墨の落ち始め。6割から20秒遅らせる(2026-12-20 高尾さん) */
  if(mode==='muga'&&p>=i0&&back>0){
    var lv=Math.min(1,(p-i0)/(P[2]-.015-i0));
    if(play&&lv<.9&&now-lastDrop>2600){lastDrop=now;drops.push({x:W/2+rnd(-10,10),y:-20,vy:rnd(520,700)});}
    drawInk(lv,back,now);
    c.fillStyle='rgba(1,2,7,'+back+')';drops.forEach(function(q){c.beginPath();c.ellipse(q.x,q.y,3,9,0,0,TAU);c.fill();});
  }
  if(mode==='akebono')drawSun(p,back,now,.5-20/len,P[2]);
  if(out>0){
    for(i=0;i<parts.length;i++){o=parts[i];var s=o.sz*128/84;c.globalAlpha=Math.max(0,o.a*Math.min(1,o.y/80,(H+60-o.y)/120))*out;c.drawImage(sprite(o.ch),o.x+Math.sin(o.ph)*o.sw-s/2,o.y-s/2,s,s);}
    c.globalAlpha=1;for(i=0;i<bubbles.length;i++)drawBubble(bubbles[i],out);
  }
}
var errs=0,skip=false;
function loop(now){
  if(errs>3){cv.style.display='none';return;}   /* 続けて失敗したら、重ね描きだけをやめる */
  skip=touch&&!skip;                            /* 触れる画面は、2コマに1回 */
  if(!skip){try{frame(now);errs=0;}catch(e){errs++;}}
  requestAnimationFrame(loop);
}
size();window.addEventListener('resize',function(){if(mode)size();});
if(document.fonts&&document.fonts.ready)document.fonts.ready.then(function(){sprites={};});
requestAnimationFrame(loop);
})();
