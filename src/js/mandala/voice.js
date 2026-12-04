/* 曼荼羅背景 — 歌の切れ目を音から拾う(試し)
   試作には無い。高尾さんの要望「歌の途中ではなく、メロディ・歌詞の変わり目で映像を変えたい」(2026-11-14)を、
   手元で確かめるためのもの。いまは localhost の試しで、右下の表示を光らせるのに使うだけ(場面の切り替えには使っていない)。

   考え方: 歌は、左右の真ん中に、人の声の音域(およそ250〜3400Hz)で入っていることが多い。
   その音量が、近く(前後 refSpan 秒)でいちばん大きい所の off 倍より小さくなったら「歌が引いた」、
   on 倍を超えたら「歌い出した」とみなす。引いていた時間が minGap 秒以上あり、歌い出した後 hold 秒のあいだ
   おおむね鳴り続けた時だけ、その立ち上がりを「歌い出し」として返す。
   (最初の版は「まわりの平均との比」が戻った瞬間を拾っていたが、歌が引いたまま平均のほうが下がっただけの所、
    つまり歌い終わりでも光った。2026-11-14 高尾さんの指摘。いまは実際に音量が立ち上がった所だけを拾う)
   伴奏が同じ音域で鳴り続ける曲では拾えない。 */
(function(){
var M=window.OGSMandala=window.OGSMandala||{};
/* b: {sampleRate, length, numberOfChannels, getChannelData(i)}(解読ずみの音)。o: config.js の voice。
   返すもの: [{t:歌い出しの時刻(秒), gap:その前に歌が引いていた長さ(秒)}, …] */
M.vocalBreaks=function(b,o){
var sr=b.sampleRate,L=b.getChannelData(0),R=b.numberOfChannels>1?b.getChannelData(1):L;
var hop=Math.max(1,Math.round(sr/100)),nF=Math.floor(b.length/hop),fps=sr/hop;
var aLo=1-Math.exp(-2*Math.PI*o.lo/sr),aHi=1-Math.exp(-2*Math.PI*o.hi/sr),y1=0,y2=0,y3=0,f,k;
var env=new Float32Array(nF);
/* 低い音(伴奏のベースや太鼓)を二度に分けて落としてから、高すぎる音を落とす。
   一度だけだと低音が漏れて、歌が引いた所を隠してしまう */
for(f=0;f<nF;f++){var s=0,p=f*hop;for(k=0;k<hop;k++){var c=(L[p+k]+R[p+k])*.5;y1+=aLo*(c-y1);var h1=c-y1;y3+=aLo*(h1-y3);var h2=h1-y3;y2+=aHi*(h2-y2);s+=y2*y2;}env[f]=Math.sqrt(s/hop);}
/* 前後に同じ幅を取る平均(遅れが出ない) */
var ps=new Float64Array(nF+1);for(f=0;f<nF;f++)ps[f+1]=ps[f]+env[f];
function avg(i,w){var h=w>>1,x=Math.max(0,i-h),y=Math.min(nF,i+h+1);return (ps[y]-ps[x])/(y-x);}
var wf=Math.max(1,Math.round(fps*o.fast)),wr=Math.max(1,Math.round(fps*o.refAvg));
/* 近くでいちばん大きい音量(基準)。refAvg 秒ごとの山を取り、前後 refSpan 秒の中の最大を使う。
   曲全体の最大の floor 倍より小さくはしない(静かな所で、小さな音を歌と取り違えないため) */
var blk=wr,nb=Math.ceil(nF/blk),bm=new Float32Array(nb),gmax=0,q;
for(f=0;f<nF;f++){var m0=avg(f,wr),bi=Math.floor(f/blk);if(m0>bm[bi])bm[bi]=m0;if(m0>gmax)gmax=m0;}
var span=Math.max(1,Math.round(o.refSpan*fps/blk)),ref=new Float32Array(nb);
for(q=0;q<nb;q++){var mx=0;for(k=Math.max(0,q-span);k<=Math.min(nb-1,q+span);k++)if(bm[k]>mx)mx=bm[k];ref[q]=Math.max(mx,gmax*o.floor,1e-9);}
function rel(i){return avg(i,wf)/ref[Math.floor(i/blk)];}
var out=[],active=false,offStart=0,lastT=-1e9,hf=Math.round(o.hold*fps);
for(f=0;f<nF;f++){var r=rel(f);
if(active){if(r<o.off){active=false;offStart=f;}}
else if(r>o.on){active=true;var gap=(f-offStart)/fps,t=f/fps,e=Math.min(nF,f+hf),n=0,c=0,g;
for(g=f;g<e;g++){c++;if(rel(g)>o.off)n++;}
/* 引いていた間の音量と、歌い出した後の音量を比べる。実際に rise 倍以上に立ち上がっていなければ数えない
   (基準のほうが下がっただけで「超えた」ように見える所を除く) */
var before=(ps[f]-ps[offStart])/Math.max(1,f-offStart),after=(ps[e]-ps[f])/Math.max(1,e-f);
if(gap>=o.minGap&&c>0&&n/c>=o.holdFrac&&after>=o.rise*before&&t-lastT>=o.minSpace){out.push({t:t,gap:gap});lastT=t;}}}
return out;
};

/* 場面を切り替える所を「曲の大きな変わり目」だけにする(試し)。
   高尾さんの要望(2026-11-14):「Aメロ・Bメロの歌い出し、サビの入りなど、大きな変化の時に、タイミングよく切り替わるとよい。切り替わりすぎは目障り」。
   secs: 下読み(preAnalyse)が出した、曲調の大きな変わり目 [{t, up, amt}, …]
   voice: vocalBreaks が出した歌い出し [{t}, …]
   それぞれの変わり目の近く(snapBefore 秒前〜snapAfter 秒後)に歌い出しがあれば、いちばん近い歌い出しの時刻へ寄せる。
   前の切り替えから minSpace 秒たっていないものは捨てる。
   返すもの: 下読みの「節の頭」(cuts)と同じ形 [{t, w, up, snapped, src}, …]。w は 1(大きな区切り)で固定 */
M.sectionCuts=function(secs,voice,o){
var out=[],last=-1e9,i,k;
var list=(secs||[]).slice().sort(function(a,b){return a.t-b.t;});
for(i=0;i<list.length;i++){var s=list[i],best=null;
for(k=0;k<(voice||[]).length;k++){var d=voice[k].t-s.t;if(d>=-o.snapBefore&&d<=o.snapAfter&&(best===null||Math.abs(d)<Math.abs(best-s.t)))best=voice[k].t;}
var t=best!==null?best:s.t;
if(t-last>=o.minSpace){out.push({t:t,w:1,up:!!s.up,snapped:best!==null,src:s.t});last=t;}}
return out;
};
/* 場面を切り替える所を「静かになった直後に、大きな波が来る所」にする(試し)。
   高尾さんの言葉(2026-11-14):「曲の波形を見て、大きな波が来る時など、見当をつける方法はないか」。
   手順: 曲全体の音量を hop 秒ごとに出し、smooth 秒でならす → 前後 valley 秒の中でいちばん小さい所(谷)を探す →
   谷の後 ahead 秒の平均が、谷の ratio 倍以上あり、曲全体の最大の minLevel 倍以上あるものだけ残す →
   谷の後、音量(細かくならしたもの)が「後 ahead 秒の平均の reach 倍」に届いた時刻を「波の来る所」とする。
   点数 =(後の平均 − 谷)×(前 ahead 秒より大きくなった分の割り増し)。点数の大きい順に、minSpace 秒より近いものを捨てながら選ぶ。
   音が途切れずに鳴り続ける曲では、谷が無いので拾えない。
   返すもの: 下読みの「節の頭」(cuts)と同じ形 [{t, w:1, up, score, valley, fill}, …](時刻の順)。fill は、強い波なら ''、埋めた所なら 'valley'/'step'/'phrase' */
/* 曲全体の音量の波。左右を混ぜた音の、hop 秒ごとの大きさ(二乗平均の平方根)。返すもの: {env, fps}。短すぎる音は null */
M.loudness=function(b,hopSec){
var sr=b.sampleRate,L=b.getChannelData(0),R=b.numberOfChannels>1?b.getChannelData(1):L;
var hop=Math.max(1,Math.round(sr*hopSec)),nF=Math.floor(b.length/hop),f,k;
if(nF<4)return null;
var env=new Float64Array(nF);
for(f=0;f<nF;f++){var s=0,p=f*hop;for(k=0;k<hop;k++){var c=(L[p+k]+R[p+k])*.5;s+=c*c;}env[f]=Math.sqrt(s/hop);}
return {env:env,fps:sr/hop};
};
M.waveCuts=function(b,o,range){var w=M.loudness(b,o.hop);return w?M.waveCutsEnv(w.env,w.fps,o,range):[];};
/* env=音量の波(M.loudness の env), fps=1秒あたりのコマ数。手順は上の説明のとおり */
M.waveCutsEnv=function(env,fps,o,range){
var nF=env.length,f,k;
var ps=new Float64Array(nF+1);for(f=0;f<nF;f++)ps[f+1]=ps[f]+env[f];
function mean(x,y){x=Math.max(0,x);y=Math.min(nF,y);return y>x?(ps[y]-ps[x])/(y-x):0;}
var hs=Math.max(1,Math.round(o.smooth*fps/2)),hq=Math.max(1,Math.round(o.quick*fps/2));
var sm=new Float64Array(nF),gmax=0;for(f=0;f<nF;f++){sm[f]=mean(f-hs,f+hs+1);if(sm[f]>gmax)gmax=sm[f];}
if(!(gmax>0))return [];
var wv=Math.max(1,Math.round(o.valley*fps)),wa=Math.max(1,Math.round(o.ahead*fps));
/* 谷のあとに波が来る所を、決めた厳しさ(ratio, minLevel)で全部挙げる */
function find(ratio,minLevel,kind){var cand=[],f,k;
for(f=0;f<nF-1;f++){
if(!(sm[f]<sm[f+1]))continue;                      // 谷の底(ここから上がり始める所)だけを見る
var lo=true;for(k=Math.max(0,f-wv);k<=Math.min(nF-1,f+wv);k++)if(sm[k]<sm[f]){lo=false;break;}
if(!lo||nF-f<wa/2)continue;                        // 曲の終わりぎわは見ない
var after=mean(f+1,f+1+wa),before=mean(f-wa,f);
if(after<ratio*sm[f]||after<minLevel*gmax)continue;
/* 波が来た時刻。弱い候補(埋める用)は谷が浅く、「後の平均の reach 倍」には初めから届いていることがあるので、谷と後の平均の中ほどに届いた時とする */
var thr=kind?sm[f]+(after-sm[f])*o.fill.reach:o.reach*after;
var g=f+1,e=Math.min(nF,f+1+wa);while(g<e&&mean(g-hq,g+hq+1)<thr)g++;
if(g>=e)continue;
cand.push({t:g/fps,w:1,up:after>before,score:(after-sm[f])/gmax*(1+Math.max(0,after-before)/gmax),valley:f/fps,fill:kind});}
return cand;}
var cand=find(o.ratio,o.minLevel,'');
cand.sort(function(a,c){return c.score-a.score;});
var out=[],i,j,ok;
for(i=0;i<cand.length;i++){ok=true;for(j=0;j<out.length;j++)if(Math.abs(out[j].t-cand[i].t)<o.minSpace){ok=false;break;}if(ok)out.push(cand[i]);}
out.sort(function(a,c){return a.t-c.t;});
/* 切り替えが少なすぎる所を埋める(高尾さんの言葉 2026-11-14:「あまりに切り替わらないと飽きる。1曲に最低4回くらい、長い曲は30秒に1回程度」)。
   range={t0,t1,maxGap,extra}: 本編の始まりと終わり、空いてよい長さの上限(秒)、最後の頼みの候補(節の頭)[{t,up,w}]。
   maxGap 秒より長く空いた区間に、「やや弱い候補」を足す。候補は点数の高い順に:
   小さめの谷のあとの波('valley') → 谷は無いが音量が一段上がる所('step') → 節の頭('phrase')。両端から fill.minSpace 秒は空ける */
if(range&&o.fill&&range.maxGap>0){var fo=o.fill,weak=find(fo.ratio,fo.minLevel,'valley');
var ws=Math.max(1,Math.round(fo.stepSpan*fps)),d=new Float64Array(nF);
for(f=0;f<nF;f++)d[f]=f<ws||f>nF-ws?0:(mean(f,f+ws)-mean(f-ws,f))/gmax;
for(f=ws;f<nF-ws;f++){if(d[f]<fo.step)continue;var top=true;for(k=Math.max(0,f-wv);k<=Math.min(nF-1,f+wv);k++)if(d[k]>d[f]){top=false;break;}
if(top)weak.push({t:f/fps,w:1,up:true,score:d[f]*fo.stepWeight,valley:f/fps,fill:'step'});}
var ex=range.extra||[];for(i=0;i<ex.length;i++)weak.push({t:ex[i].t,w:1,up:!!ex[i].up,score:(ex[i].w||0)*fo.phraseWeight,valley:ex[i].t,fill:'phrase'});
/* 前から順に見ていく。前の切り替え(a)から次(z)までが maxGap 秒より長ければ、a の fill.from×maxGap 秒後〜maxGap 秒後の中で
   いちばん点数の高い候補を足す(だいたい maxGap 秒に1回の間合いになる)。そこに無ければ a に近い側、それも無ければ遠い側へ広げる */
function best(x,y){var pick=null,j;for(j=0;j<weak.length;j++){var w=weak[j];if(w.t<x||w.t>y)continue;if(!pick||w.score>pick.score)pick=w;}return pick;}
var a=range.t0,idx=0;
for(var guard=0;guard<500;guard++){var z=idx<out.length?out[idx].t:range.t1;
if(z-a<=range.maxGap){if(idx>=out.length)break;a=z;idx++;continue;}
var hi=z-fo.minSpace,pk=best(a+range.maxGap*fo.from,Math.min(a+range.maxGap,hi))||best(a+fo.minSpace,Math.min(a+range.maxGap,hi))||best(a+range.maxGap,hi);
if(!pk){if(idx>=out.length)break;a=z;idx++;continue;}   // 候補が無い区間は、空いたままにする
out.splice(idx,0,pk);a=pk.t;idx++;}}
return out;
};
})();
