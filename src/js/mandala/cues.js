/* 曼荼羅背景 — 小さな下読み(曲ごとに持たせる、切り替え位置のデータ)
   試作には無い(試作 v2.4 の「小さな下読み」の形に合わせて、中身を作る・文字にする・読んで確かめる所)。
   高尾さんの決定(2026-11-14): 切り替え位置は、曲が登録される時にサーバーで計算して、前もって持たせる。再生の時は読むだけ。

   作り方(makeCues)は、「曲全体の音量の波」だけから決まる。拍・小節・音域ごとの曲線には頼らない。
   サーバー(Python)でも同じ手順で計算するので、ここを変える時は、サーバーの側も同じに変えること。
     音量の波 env: 左右を混ぜた音の、0.1秒ごとの大きさ(voice.js の M.loudness)
     n[f]   = env[f] ÷ (env を小さい順に並べた時の 97% 目の値)。上限 1.2。それに 0.78 を掛ける
              (音量の波1本だと、音域3本の平均より2〜3割高く出る。147・24・53番で、試作の下読みの値と目盛りを合わせた。2026-11-14)
     e2[f]  = n の、直前2秒の平均
     本編   = e2 が「e2 の最大 × 0.07」以上である最初〜最後。始まりは 1.2 秒手前、終わりは 0.6 秒後ろまで
     level  = 本編の n の平均が 0.36 未満なら 0、0.5 未満なら 1、それ以上なら 2
     cuts   = 波による切り替え位置(voice.js の M.waveCutsEnv。空いた所を埋める。節の頭には頼らない)
     e      = 各切り替えの3秒後の e2(その区切りの後が盛り上がっているか)
     w      = 1(どの切り替えも「大きな区切り」として扱う。高尾さんが「ちょうどいい」とした試しと同じ)
   (式と数値は、試作の下読み preAnalyse の「本編の範囲・level・e2」の決め方を、音域3本の代わりに音量の波1本で行ったもの) */
(function(){
var M=window.OGSMandala=window.OGSMandala||{};
function r2(v){return Math.round(v*100)/100;}
function num(v){return typeof v==='number'&&isFinite(v);}

/* b: 解読ずみの音。wo: config.js の wave。co: config.js の cues。返すもの: 小さな下読み(試作 v2.4 の liteOf と同じ形)。作れなければ null */
M.makeCues=function(b,wo,co){
var w=M.loudness(b,wo.hop);if(!w)return null;
var env=w.env,fps=w.fps,nF=env.length,f;
var sorted=Array.prototype.slice.call(env).sort(function(p,q){return p-q;}),p97=sorted[Math.floor(nF*co.pct)]||1e-6;
var n=new Float64Array(nF);for(f=0;f<nF;f++)n[f]=Math.min(co.cap,env[f]/(p97+1e-9))*co.scale;
var bw=Math.max(1,Math.round(fps*co.slow)),e2=new Float64Array(nF),s=0,emax=0;
for(f=0;f<nF;f++){s+=n[f];if(f>=bw)s-=n[f-bw];e2[f]=s/Math.min(f+1,bw);if(e2[f]>emax)emax=e2[f];}
if(!(emax>0))return null;
var f0=0,f1=nF-1;while(f0<nF-1&&e2[f0]<emax*co.edge)f0++;while(f1>f0&&e2[f1]<emax*co.edge)f1--;
f0=Math.max(0,f0-Math.round(fps*co.lead));
var t0=f0/fps,t1=Math.min(b.length/b.sampleRate,(f1+1)/fps+co.tail);
if(!(t1-t0>=co.minLen))return null;
var mean=0;for(f=f0;f<=f1;f++)mean+=n[f];mean/=(f1-f0+1);
var cuts=M.waveCutsEnv(env,fps,wo,{t0:t0,t1:t1,maxGap:Math.min(wo.maxGap,(t1-t0)/wo.gapDiv),extra:[]});
return {lite:true,t0:t0,t1:t1,level:mean<co.level[0]?0:mean<co.level[1]?1:2,mean:mean,Tb:0.5,bpm:0,beats:null,secs:[],bars:[],
cuts:cuts.map(function(c){return {t:c.t,w:1,up:!!c.up,e:e2[Math.min(nF-1,Math.round((c.t+co.after)*fps))],fill:c.fill||'',score:c.score};})};
};

/* 小さな下読みを、保存する形(小さな JSON)にする。時刻は 0.01 秒まで */
M.packCues=function(c){
return {v:1,t0:r2(c.t0),t1:r2(c.t1),level:c.level,cuts:c.cuts.map(function(q){return [r2(q.t),r2(q.w),q.up?1:0,r2(q.e)];})};
};

/* 保存された形(文字 または 物)を読んで、確かめて、小さな下読みに戻す。少しでもおかしければ null(=擬似の拍で動く)。
   x: JSON の文字、または JSON から戻した物。dur: 曲の長さ(秒)。分からなければ省く。co: config.js の cues */
M.readCues=function(x,dur,co){
try{
if(x==null)return null;
if(typeof x==='string'){if(x.length>co.maxChars)return null;x=JSON.parse(x);}
else{var txt=JSON.stringify(x);if(!txt||txt.length>co.maxChars)return null;x=JSON.parse(txt);}   // 写しを取る(渡された物を書き換えない・変わった物を混ぜない)
if(!x||typeof x!=='object'||Array.isArray(x)||x.v!==1)return null;
var t0=x.t0,t1=x.t1,lv=x.level,cs=x.cuts;
if(!num(t0)||!num(t1)||t0<0||!(t1-t0>=co.minLen)||t1>co.maxSec)return null;
if(num(dur)&&dur>0&&t1>dur+co.durSlack)return null;
if(lv!==0&&lv!==1&&lv!==2)return null;
if(!Array.isArray(cs)||cs.length>co.maxCuts)return null;
var out=[],last=-1e9,i;
for(i=0;i<cs.length;i++){var q=cs[i];
if(!Array.isArray(q)||q.length!==4)return null;
var t=q[0],w=q[1],up=q[2],e=q[3];
if(!num(t)||!num(w)||!num(e)||(up!==0&&up!==1))return null;
if(t<t0||t>t1||t-last<co.minSpace||w<0||w>1||e<0||e>co.cap)return null;
out.push({t:t,w:w,up:up===1,e:e});last=t;}
return {lite:true,t0:t0,t1:t1,level:lv,Tb:0.5,bpm:0,beats:null,secs:[],bars:[],cuts:out};
}catch(err){return null;}
};
})();
