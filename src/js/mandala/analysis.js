/* 曼荼羅背景 — 曲の下読み(拍の位置・節の頭・曲調の区切り・本編の範囲を割り出す計算)
   docs/mandala/mandala-prototype-v2.9.html (v2.9) からの移植。数式と動きは試作のまま(変えるときは試作と見比べること)。
   調整用の数値は config.js にある。 */
(function(){
var M=window.OGSMandala=window.OGSMandala||{};
var TAU=Math.PI*2;
/* b: {sampleRate, length, numberOfChannels, duration, getChannelData(i)}(解読ずみの音)。音の解読や再生はここでは行わない */
/* ===== 曲の下読み: 再生の前に曲全体を読み、拍の位置・曲調の区切り・本編の始まりと終わりを割り出す =====
   その場で音を拾う方式は「過去」しか分からないが、下読みなら「この先」が分かる。
   本番では、投稿時に一度だけこれを行い、結果を小さなデータとして曲に添える(スマホでも使える) */
function preAnalyse(b){
var sr=b.sampleRate,L=b.length,c0=b.getChannelData(0),c1=b.numberOfChannels>1?b.getChannelData(1):null,hop=512,nF=Math.floor(L/hop),fps=sr/hop;
var lo=new Float32Array(nF),mi=new Float32Array(nF),hi=new Float32Array(nF),a1=1-Math.exp(-TAU*160/sr),a2=1-Math.exp(-TAU*2800/sr),y1=0,y2=0,i,k,f;
for(f=0;f<nF;f++){var sl=0,sm=0,sh=0,o=f*hop;for(k=0;k<hop;k++){var x=c1?(c0[o+k]+c1[o+k])*.5:c0[o+k];y1+=a1*(x-y1);y2+=a2*(x-y2);var m=y2-y1,h=x-y2;sl+=y1*y1;sm+=m*m;sh+=h*h;}
lo[f]=Math.sqrt(sl/hop);mi[f]=Math.sqrt(sm/hop);hi[f]=Math.sqrt(sh/hop);}
function norm(a){var s=Array.prototype.slice.call(a).sort(function(p,q){return p-q;}),p=s[Math.floor(s.length*.97)]||1e-6;for(var q=0;q<a.length;q++)a[q]=Math.min(1.2,a[q]/(p+1e-9));}
norm(lo);norm(mi);norm(hi);
var en=new Float32Array(nF),on=new Float32Array(nF),mfl=new Float32Array(nF);
for(f=0;f<nF;f++){en[f]=(lo[f]+mi[f]+hi[f])/3;if(f){on[f]=Math.max(0,lo[f]-lo[f-1])+.4*Math.max(0,mi[f]+hi[f]-mi[f-1]-hi[f-1]);mfl[f]=Math.max(0,mi[f]-mi[f-1]);}}
function box(a,w){var out=new Float32Array(a.length),s=0,q;for(q=0;q<a.length;q++){s+=a[q];if(q>=w)s-=a[q-w];out[q]=s/Math.min(q+1,w);}return out;}
var e07=box(en,Math.round(fps*1.2)),hits=new Float32Array(nF);for(f=0;f<nF;f++)hits[f]=on[f]>0.1?1:0;
var dn=box(hits,Math.round(fps*2.5)),it=new Float32Array(nF);
function span(a){var q=[],st=Math.max(1,Math.floor(a.length/4000));for(var z=0;z<a.length;z+=st)q.push(a[z]);q.sort(function(u,v){return u-v;});return [q[Math.floor(q.length*.12)],q[Math.floor(q.length*.95)]+1e-6];}
var se=span(e07),sd=span(dn);
for(f=0;f<nF;f++){var ie=(e07[f]-se[0])/(se[1]-se[0]),id=(dn[f]-sd[0])/(sd[1]-sd[0]);it[f]=Math.max(0,Math.min(1,.65*ie+.35*id));}
var e2=box(en,Math.round(fps*2)),emax=0;for(f=0;f<nF;f++)if(e2[f]>emax)emax=e2[f];
/* 本編の始まりと終わり(前後の無音を除く) */
var f0=0,f1=nF-1;while(f0<nF-1&&e2[f0]<emax*.07)f0++;while(f1>f0&&e2[f1]<emax*.07)f1--;
f0=Math.max(0,f0-Math.round(fps*1.2));
/* テンポ: 打点の並びが、どの間隔で繰り返しているか */
var lmin=Math.round(fps*60/176),lmax=Math.round(fps*60/68),best=0,bl=lmin,ac0=1e-9,lag;
for(f=f0;f<f1;f++)ac0+=on[f]*on[f];
var acs=[];for(lag=lmin;lag<=lmax;lag++){var s=0;for(f=f0;f<f1-lag;f++)s+=on[f]*on[f+lag];var bpm0=fps*60/lag,pri=Math.exp(-Math.pow(Math.log(bpm0/118)/.55,2));s*=.6+.4*pri;acs.push(s);if(s>best){best=s;bl=lag;}}
var bi=bl-lmin,lagf=bl;if(bi>0&&bi<acs.length-1){var d=acs[bi-1]-2*acs[bi]+acs[bi+1];if(d<0)lagf=bl+.5*(acs[bi-1]-acs[bi+1])/d;}
var conf=best/ac0,beats=null,down=0,Tb=lagf/fps;
if(conf>0.07){
/* 拍の位置: まず全体でいちばん合う出だしを探し、その後は一拍ずつ、近くの打点に少しだけ寄せながら進む */
function track(lg,win,pull){var bp=0,bs=-1,ph,q2,s2;for(ph=0;ph<lg;ph++){s2=0;for(q2=f0+ph;q2<f1;q2+=lg)s2+=on[Math.round(q2)];if(s2>bs){bs=s2;bp=ph;}}
var out=[],pos=f0+bp,wn=Math.max(1,Math.round(lg*win));
while(pos<f1){var c=Math.round(pos),bj=0,bv=-1;for(k=-wn;k<=wn;k++){var v=(on[c+k]||0)*(1-.5*Math.abs(k)/wn);if(v>bv){bv=v;bj=k;}}
var hit=bv>.03;out.push({f:pos+(hit?bj*pull:0),t:(pos+(hit?bj*pull:0))/fps,s:Math.min(1,.55+bv*1.6),hit:hit,lo:lo[Math.max(0,Math.min(nF-1,c))]});pos+=lg+(hit?bj*pull*.6:0);}
return out;}
beats=track(lagf,.14,.5);
var sx=0,sy=0,sxx=0,sxy=0,nn=0;beats.forEach(function(bb,q){if(!bb.hit)return;sx+=q;sy+=bb.f;sxx+=q*q;sxy+=q*bb.f;nn++;});
if(nn>16){var slope=(nn*sxy-sx*sy)/(nn*sxx-sx*sx);if(slope>lagf*.94&&slope<lagf*1.06){lagf=slope;Tb=lagf/fps;beats=track(lagf,.09,.6);}}
var ds=[0,0,0,0];beats.forEach(function(bb,q){ds[q%4]+=bb.lo+bb.s*.5;});for(k=1;k<4;k++)if(ds[k]>ds[down])down=k;}
/* 曲調の区切り: 前の4秒と次の4秒で、勢いや明るさが大きく変わる所 */
var br=new Float32Array(nF);for(f=0;f<nF;f++)br[f]=hi[f]/(lo[f]+hi[f]+.05);
var w4=Math.round(fps*4),E4=box(en,w4),B4=box(br,w4),nov=new Float32Array(nF);
for(f=f0+w4;f<f1-w4;f++)nov[f]=Math.abs(E4[f+w4]-E4[f])+.35*Math.abs(B4[f+w4]-B4[f]);
var secs=[],gap=Math.round(fps*8);
for(f=f0+w4;f<f1-w4;f++){if(nov[f]<.16)continue;var pk=true;for(k=-gap;k<=gap;k++)if(nov[f+k]>nov[f]){pk=false;break;}if(!pk)continue;
var ts=f/fps;if(beats){var nb=0,nd=9;beats.forEach(function(bb,q){if((q-down+400)%4===0&&Math.abs(bb.t-ts)<nd){nd=Math.abs(bb.t-ts);nb=bb.t;}});if(nd<Tb*2.2)ts=nb;}   /* 小節の頭にそろえる */
secs.push({t:ts,up:E4[Math.min(nF-1,f+w4)]>E4[f],amt:nov[f]});}
/* フレーズの頭を割り出す。小節(4拍)を数え、4小節ごとの区切りが、曲調の変わり目にいちばん重なる並びを選ぶ。
   それぞれの区切りに「変化の大きさ」w(0..1)を付ける。場面の切り替えはこの区切りでだけ行い、大きさに応じて変える量を決める */
var cuts=[],bars=[],nq2=[];for(f=f0;f<f1;f+=8)nq2.push(nov[f]);nq2.sort(function(u,v){return u-v;});var nref=Math.max(.12,nq2[Math.floor(nq2.length*.97)]||0);
function novAt(tq){var c=Math.round(tq*fps),m=0,hw=Math.round(fps*.9);for(var z=-hw;z<=hw;z+=4){var v=nov[c+z]||0;if(v>m)m=v;}return m;}
function upAt(tq){var c=Math.max(0,Math.min(nF-1,Math.round(tq*fps)));return E4[Math.min(nF-1,c+w4)]>E4[c];}
if(beats){beats.forEach(function(bb,q){if(((q-down)%4+4)%4===0)bars.push(bb.t);});
/* 節は4小節ごとが基本。ただし曲の途中に2小節や6小節の節が挟まると、その先がずっと節の途中で切り替わってしまう。
   そこで、小節の頭を順にたどり、「基本は4小節おき、曲調の変わり目に重なるなら2や6小節おきも許す」並びのうち、いちばん曲に合うものを選ぶ */
var nB2=bars.length,nvw=[],Sc=[],Pv=[],zz,dd,DS=[4,2,6],DB={4:.25,2:-.4,6:-.4};
for(zz=0;zz<nB2;zz++){nvw.push(Math.min(1,novAt(bars[zz])/nref));Sc.push(zz<4?nvw[zz]:-1e9);Pv.push(-1);}
for(zz=0;zz<nB2;zz++)for(dd=0;dd<3;dd++){var jj=zz-DS[dd];if(jj<0||Sc[jj]<-1e8)continue;var cs=Sc[jj]+nvw[zz]+DB[DS[dd]];if(cs>Sc[zz]){Sc[zz]=cs;Pv[zz]=jj;}}
var be=-1,bsc=-1e9;for(zz=Math.max(0,nB2-4);zz<nB2;zz++)if(Sc[zz]>bsc){bsc=Sc[zz];be=zz;}
var chain=[];while(be>=0){chain.push(be);be=Pv[be];}chain.reverse();
chain.forEach(function(q){cuts.push({t:bars[q],w:nvw[q],up:upAt(bars[q])});});}
else{   /* 拍のない曲: 曲調の変わり目と、旋律の息継ぎ(中音がふっと引く所)を区切りにする */
secs.forEach(function(q){cuts.push({t:q.t,w:Math.min(1,q.amt/nref),up:q.up});});
var m06=box(mi,Math.round(fps*.6)),m4=box(mi,Math.round(fps*4)),hw2=Math.round(fps*1.5);
for(f=f0+hw2;f<f1-hw2;f++){if(m06[f]>.6*m4[f])continue;var mn2=true;for(k=-hw2;k<=hw2;k+=3)if(m06[f+k]<m06[f]){mn2=false;break;}if(!mn2)continue;
var ts2=f/fps,far=true;cuts.forEach(function(c){if(Math.abs(c.t-ts2)<6)far=false;});if(far)cuts.push({t:ts2,w:.3,up:upAt(ts2)});}
cuts.sort(function(u,v){return u.t-v.t;});}
var mean=0;for(f=f0;f<=f1;f++)mean+=en[f];mean/=(f1-f0+1);
return {cuts:cuts,bars:bars,it:it,fps:fps,nF:nF,lo:lo,mi:mi,hi:hi,mfl:mfl,e2:e2,t0:f0/fps,t1:Math.min(b.duration,(f1+1)/fps+0.6),beats:beats,down:down,Tb:Tb,bpm:60/Tb,conf:conf,secs:secs,level:mean<0.36?0:mean<0.5?1:2,mean:mean};}
M.preAnalyse=preAnalyse;
})();
