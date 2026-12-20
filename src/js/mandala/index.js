/* 曼荼羅背景 — 窓口(聞き流しページとのつなぎ)
   ・切り替えボタン(#btnMandala)で、既存の背景／曼荼羅を入れ替える。選択は端末に覚える(初期値は既存の背景)。
   ・コンテストの門「落」(gate=contest)では、覚えた選択によらず、入るたびに曼荼羅で始める。
     そこで押した入/切はその間だけ効き、端末には覚えない(ほかの門の選択を変えない)。門を出たら覚えた選択へ戻す(2026-12-06 高尾さん)
   ・曲の進行は <audio> の再生位置を読むだけ。曼荼羅のために音を解析しない(AudioContext へつながない)。
   ・曼荼羅の側で何が起きても、曲は止めず、既存の背景へ戻す。
   listen.html からは window.__ogsMandala.setTrack(曲) を呼ぶだけ。 */
(function(){
var M=window.OGSMandala;
var KEY='ogs-bg';                       // 'mandala' か 'living'
var html=document.documentElement;
var audio=null,btn=null,root=null,gc=null,gx=null,view=null,credit=null,crT=null,crA=null,crG=null;
var engine=null,on=false,raf=0,cur=null,breakNext=false;
var curGate=null,FORCE_GATE='contest';   // いまの門。FORCE_GATE の門では、入るたびに曼荼羅で始める
/* 段階2の試し: 手元のPC(localhost)で開いた時だけ、曲を別に取得して下読みし、それに合わせて動かす。本番では働かない */
var TRIAL=location.hostname==='localhost';
/* スマホ・タブレット(指で操作する端末)か。描くきめ細かさの上限を下げるのに使う */
var COARSE=!!(window.matchMedia&&window.matchMedia('(pointer:coarse)').matches);
/* 手元の試し(この Mac の localhost か、家の Wi-Fi の中の住所)の時だけ、住所の ?ms=1 などでスマホの倍率を上書きできる。本番では効かない */
var LOCALTEST=/^(localhost|127\.0\.0\.1|192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+)$/.test(location.hostname);
function phoneScale(){var s=M.CFG.phoneScale,m=LOCALTEST&&/[?&]ms=([0-9.]+)/.exec(location.search);if(m&&+m[1]>=0.5&&+m[1]<=3)s=+m[1];return s;}
var hud=null,anaSeq=0,anaKey='',anaPre=null,failNext=false,heldT=0;
var anaVoice=[],voice=[],vIdx=0,vLast=0,voiceLog=[],hudBase='',hudSec=-1,vShown='',anaSec=null,anaKind='',anaJSON='',usedStored=false;   // anaSec=大きな変わり目だけの切り替え(試し)
var TAPKEY='ogs-mandala-taps',tapBox=null,tapBtn=null,tapCount=null;   // 歌いはじめの記録(聴きながら押す)。曲の番号ごとに、この端末に覚える   // 歌の切れ目(歌い出しの時刻の並び)と、光らせた記録
var holding=false,wasSwap=false,heldP=0;   // 曲の替わり目: 暗転の幕が下りきるまで、前の曲の姿のまま待つ

var CSS=
'#mandalaBg{position:fixed;inset:0;z-index:0;pointer-events:none;display:none;background:#000;overflow:hidden}'+
'html.mandala #mandalaBg{display:block}'+
'#mandalaBg .mb-gl{position:absolute;inset:0;width:100%;height:100%;display:block}'+
'#mandalaBg .mb-view{position:absolute;left:0;right:0;top:50%;transform:translateY(-50%)}'+
'#mandalaBg .mb-fx{position:absolute;inset:0;width:100%;height:100%;display:block}'+
/* クレジット(試作 v2.2 の #credit と同じ見た目)。文字の大きさは箱の高さに比例する(--u = 高さの1/100)。小さい画面ではこれまでの大きさが下限 */
'#mandalaCredit{position:absolute;inset:0;display:flex;pointer-events:none;font-family:"Hiragino Mincho ProN","Yu Mincho","Noto Serif JP",serif;color:#efe6d0}'+
'#mandalaCredit .eye{flex:1;min-width:0;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:0 14%}'+
'#mandalaCredit .g{flex:none;width:clamp(30px,calc(var(--u,4px)*5.2),68px);height:clamp(30px,calc(var(--u,4px)*5.2),68px);opacity:0;margin-bottom:clamp(16px,calc(var(--u,4px)*2.4),30px)}'+
'#mandalaCredit .t{font-size:clamp(13px,calc(var(--u,4px)*2.5),32px);letter-spacing:.42em;margin-right:-.42em;line-height:1.9;opacity:0;text-wrap:balance}'+
'#mandalaCredit .r{width:0;height:1px;background:#d8b46a;opacity:.6;margin:clamp(14px,calc(var(--u,4px)*2),26px) 0 clamp(13px,calc(var(--u,4px)*1.9),25px)}'+
'#mandalaCredit .a{font-size:clamp(11px,calc(var(--u,4px)*1.7),22px);letter-spacing:.36em;margin-right:-.36em;color:#b9b09a;opacity:0}'+
'#mandalaCredit .o{font-size:clamp(10px,calc(var(--u,4px)*1.35),17px);letter-spacing:.44em;margin-right:-.44em;color:#d8b46a;opacity:0;margin-top:clamp(28px,calc(var(--u,4px)*4.2),54px);white-space:nowrap}'+
'#mandalaCredit.on .g{opacity:.85;transition:opacity 1.6s ease}'+
'#mandalaCredit.on .r{width:clamp(34px,calc(var(--u,4px)*5.5),72px);transition:width 1.6s ease .5s}'+
'#mandalaCredit.on .t{opacity:.95;transition:opacity 1.8s ease .8s}'+
'#mandalaCredit.on .a{opacity:.9;transition:opacity 1.8s ease 1.5s}'+
'#mandalaCredit.on .o{opacity:.6;transition:opacity 1.8s ease 2.3s}'+
/* 曼荼羅の間は、既存の背景・波・金箔・幻獣を隠す。暗転の幕(#blackout)はそのまま */
'html.mandala #living-bg,html.mandala #waves,html.mandala #goldLeaf,html.mandala #beastVeil{display:none !important}'+
/* 文字のための暗幕(.stage.playing::before)。既存は左側だけ。曼荼羅の間は、同じ濃さを右側にも重ねて左右対称にする。
   スマホ幅(700px以下)の暗幕は上下の作りなので、ここでは触らない */
'@media (min-width:701px){html.mandala .stage.playing::before{background:'+
'linear-gradient(100deg,rgba(8,11,20,.92) 0%,rgba(8,11,20,.62) 24%,rgba(8,11,20,.18) 42%,transparent 58%),'+
'linear-gradient(260deg,rgba(8,11,20,.92) 0%,rgba(8,11,20,.62) 24%,rgba(8,11,20,.18) 42%,transparent 58%)}}'+
/* 試しの表示(localhost の時だけ出る)。節の頭で場面が切り替わった瞬間に、短く光る */
'#mandalaHud{position:fixed;right:16px;bottom:52px;z-index:3;pointer-events:none;display:none;font:11px/1.6 system-ui,sans-serif;color:rgba(232,224,204,.66);'+
'background:rgba(8,11,20,.55);padding:3px 9px;border-radius:6px;border:1px solid transparent;transition:color .3s ease,border-color .3s ease,background .3s ease}'+
'html.mandala #mandalaHud{display:block}'+
/* 試しの道具(localhost の時だけ出る): 歌いはじめを、聴きながら押して記録する */
'#mandalaTap{position:fixed;right:16px;bottom:84px;z-index:3;display:none;gap:6px;align-items:center;flex-wrap:wrap;justify-content:flex-end;max-width:calc(100vw - 32px);font:11px/1.4 system-ui,sans-serif;color:rgba(232,224,204,.85)}'+
'html.mandala #mandalaTap{display:flex}'+
'#mandalaTap button{font:inherit;color:inherit;background:rgba(8,11,20,.72);border:1px solid rgba(216,180,106,.5);border-radius:6px;padding:5px 10px;cursor:pointer}'+
'#mandalaTap button.main{border-color:#d8b46a;color:#d8b46a}'+
'#mandalaTap button.hit{background:rgba(120,190,255,.6);border-color:#bfe0ff;color:#fff}'+
'#mandalaTap span{background:rgba(8,11,20,.55);padding:4px 8px;border-radius:6px}'+
'#mandalaHud.hit{color:#fff;border-color:#d8b46a;background:rgba(216,180,106,.55);transition:none}'+
'#btnMandala[aria-pressed="true"]{border-color:#d8b46a;color:#d8b46a}';

function el(tag,cls,parent){var e=document.createElement(tag);if(cls)e.className=cls;if(parent)parent.appendChild(e);return e;}

function build(){
  var st=el('style');st.textContent=CSS;document.head.appendChild(st);
  root=el('div');root.id='mandalaBg';root.setAttribute('aria-hidden','true');
  gc=el('canvas','mb-gl',root);
  view=el('div','mb-view',root);
  gx=el('canvas','mb-fx',view);
  credit=el('div','',view);credit.id='mandalaCredit';
  var eye=el('div','eye',credit);
  crG=el('canvas','g',eye);crG.width=120;crG.height=120;
  crT=el('div','t',eye);el('div','r',eye);crA=el('div','a',eye);
  el('div','o',eye).textContent='開羯諦経 OPEN GATE SUTRA';
  /* 暗転の幕より下に置く(幕の直前に差し込む。同じ重なり順なので、後ろにある幕が上になる) */
  var bo=document.getElementById('blackout');
  if(bo&&bo.parentNode)bo.parentNode.insertBefore(root,bo);else document.body.insertBefore(root,document.body.firstChild);
}

function sizeView(){var s=Math.min(gc.clientWidth,gc.clientHeight);view.style.height=s+'px';view.style.setProperty('--u',(s/100)+'px');}

function refit(){if(on&&engine&&gc&&gc.clientWidth>0){try{sizeView();engine.resize();}catch(e){fail(e);}}}

function seedOf(t){
  var n=Number(t&&t.id);if(isFinite(n)&&n>0)return Math.floor(n);
  var s=String((t&&t.title)||''),h=5381;for(var i=0;i<s.length;i++)h=((h*33)^s.charCodeAt(i))>>>0;   // 番号の無い曲(デモ)は、曲名から種を作る(試作と同じ作り方)
  return (h%999)+1;
}
/* 華やかな色にする曲か。曲のジャンルの組(genre_group)が、config.js の popGroups にあるかで決める */
function isPop(t){var g=M.CFG.popGroups||[];return !!M.CFG.pop||(!!t&&typeof t.genre_group==='string'&&g.indexOf(t.genre_group)>=0);}
/* 受賞曲の演出の名前('muga' など)。config.js の winners に番号がある曲だけ。無ければ '' */
function winnerOf(t){var w=M.CFG.winners||{};return (t&&t.id!=null&&w[String(Number(t.id))])||'';}
function pushTrack(){
  if(!engine)return;
  var t=cur||{};
  engine.setTrack(seedOf(t),t.title||'',t.artist_name||'',t.five_elements||null,isPop(t),!!winnerOf(t));
  /* 曲の情報に、前もって計算された小さな下読み(mandala)があれば、それに合わせて動く。
     無い・読めない・おかしい時は何もしない(=擬似の拍)。曲の別取得も解読もしない */
  usedStored=false;
  var c=null;try{if(M.readCues)c=M.readCues(t.mandala,undefined,M.CFG.cues);}catch(e){c=null;}
  if(c){engine.setAnalysis(c,audio?audio.currentTime||0:0);usedStored=true;}
}

/* ── 段階2の試し ── */
function hudText(s){if(!TRIAL)return;if(!hud){hud=el('div','',document.body);hud.id='mandalaHud';hud.setAttribute('aria-hidden','true');}hud.textContent=s;}
function hudFlash(){if(!hud)return;hud.classList.add('hit');setTimeout(function(){if(hud)hud.classList.remove('hit');},300);}
function mmss(t){t=Math.max(0,Math.round(t));return Math.floor(t/60)+':'+('0'+t%60).slice(-2);}
function describe(a){var big=a.cuts.filter(function(c){return c[1]>=0.55;}).length;
  if(anaKind==='cues'&&anaSec){var fc=anaSec.filter(function(c){return c.fill;}).length;
    return '小さな下読み（その場で計算）：切り替え '+anaSec.length+'か所（大きな波 '+(anaSec.length-fc)+'・間を埋めた所 '+fc+'）・ 激しさ '+a.level+' ・ 切り替わる時に光る';}
  if(anaSec&&anaKind==='wave'){var fn=anaSec.filter(function(c){return c.fill;}).length;
    return '切り替え '+anaSec.length+'か所（大きな波 '+(anaSec.length-fn)+'・間を埋めた所 '+fn+'）・ 切り替わる時に光る';}
  if(anaSec){var sn=anaSec.filter(function(c){return c.snapped;}).length;
    return '大きな変わり目 '+anaSec.length+'か所（歌い出しに合わせた所 '+sn+'）・ 切り替わる時に光る';}
  return '下読み：'+(a.bpm?'約'+Math.round(a.bpm)+'拍/分':'拍は不明瞭')+' ・ 節の頭 '+a.cuts.length+'（大 '+big+'） ・ 本編 '+mmss(a.t0)+'〜'+mmss(a.t1)+
    (M.CFG.trialFlash==='voice'?' ・ 歌い出し '+voice.length+'か所（ここで光る）':'');}
/* 歌の切れ目の並びを入れ替える。いまの再生位置より先の所から光らせる */
function setVoice(list){voice=list||[];voiceLog=[];hudBase='';vShown='';vLast=audio?audio.currentTime:0;vIdx=0;while(vIdx<voice.length&&voice[vIdx].t<=vLast)vIdx++;}
/* 再生位置が歌い出しの時刻を越えたら、右下の表示を光らせる(場面の切り替えには関わらない) */
function voiceTick(tm){
  if(!TRIAL)return;
  if(M.CFG.trialFlash!=='voice'||!voice.length){}
  else if(tm<vLast-0.25||tm>vLast+1.5){vIdx=0;while(vIdx<voice.length&&voice[vIdx].t<=tm)vIdx++;}   // 早送り・巻き戻し
  else while(vIdx<voice.length&&voice[vIdx].t<=tm){voiceLog.push([tm,voice[vIdx].t]);hudFlash();vIdx++;
    vShown=' ・ いま光ったのは '+vIdx+'番（'+mmss(voice[vIdx-1].t)+'）';hudSec=-1;}
  vLast=tm;
  /* いまの再生位置と、最後に光った番号を出す(どれが合っていて、どれが違うかを伝えやすくするため)。書き換えは1秒に1回 */
  var sec=Math.floor(tm);if(hudBase&&sec!==hudSec){hudSec=sec;hudText(hudBase+' ・ いま '+mmss(sec)+vShown);}
}
/* ── 歌いはじめの記録(正解づくり) ──
   曲を聴きながら、歌いはじめのたびに J キー(または「歌いはじめで押す」)を押すと、その時の再生位置を記録する。
   記録は曲の番号ごとにこの端末(localStorage)に残る。「記録をコピー」で、押した時刻と、いま光っている時刻を文字にして写せる */
function tapId(){return cur?String(cur.id!=null?cur.id:seedOf(cur)):'';}
function tapAll(){try{return JSON.parse(localStorage.getItem(TAPKEY)||'{}')||{};}catch(e){return {};}}
function tapList(){var a=tapAll()[tapId()];return Array.isArray(a)?a:[];}
function tapSave(list){try{var all=tapAll();if(list.length)all[tapId()]=list;else delete all[tapId()];localStorage.setItem(TAPKEY,JSON.stringify(all));}catch(e){}tapShow();}
function tapShow(){if(tapCount)tapCount.textContent='記録 '+tapList().length+'か所'+(cur&&cur.id!=null?'（曲'+cur.id+'）':'');}
function tapAdd(){
  if(!TRIAL||!on||!audio||!tapId()||audio.paused)return;
  var list=tapList();list.push(Math.round(audio.currentTime*100)/100);list.sort(function(a,b){return a-b;});tapSave(list);
  if(tapBtn){tapBtn.classList.add('hit');setTimeout(function(){if(tapBtn)tapBtn.classList.remove('hit');},200);}
}
function tapText(){var f=function(a){return a.map(function(v){return (+v).toFixed(1);}).join(', ');};
  return '【歌いはじめの記録】曲'+tapId()+(cur&&cur.title?'「'+cur.title+'」':'')+'\n押した時刻(秒): '+f(tapList())+'\n光った時刻(秒): '+f(voice.map(function(v){return v.t;}));}
function tapCopy(){var txt=tapText();
  function fallback(){try{window.prompt('この文字を全部選んでコピーしてください',txt);}catch(e){}}
  try{if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(txt).then(function(){if(tapCount)tapCount.textContent='コピーしました';setTimeout(tapShow,1500);},fallback);else fallback();}catch(e){fallback();}}
function tapBuild(){
  if(!TRIAL||tapBox)return;
  tapBox=el('div','',document.body);tapBox.id='mandalaTap';
  function b(label,cls,fn){var x=el('button',cls,tapBox);x.type='button';x.textContent=label;x.addEventListener('click',function(ev){ev.stopPropagation();fn();x.blur();});return x;}
  tapBtn=b('歌いはじめで押す（Jキー）','main',tapAdd);
  tapCount=el('span','',tapBox);
  b('1つ戻す','',function(){var l=tapList();if(!l.length)return;var t=audio?audio.currentTime:0,bi=0,i;   // いまの再生位置にいちばん近い(直前の)記録を消す
    for(i=0;i<l.length;i++)if(l[i]<=t+0.05)bi=i;l.splice(bi,1);tapSave(l);});
  b('この曲の記録を消す','',function(){if(tapList().length&&window.confirm('この曲の記録を全部消しますか？'))tapSave([]);});
  b('記録をコピー','',tapCopy);
  document.addEventListener('keydown',function(ev){
    if(!on||ev.repeat||ev.metaKey||ev.ctrlKey||ev.altKey)return;
    var t=ev.target,tag=t&&t.tagName;if(tag==='INPUT'||tag==='TEXTAREA'||tag==='SELECT'||(t&&t.isContentEditable))return;
    if(ev.code==='KeyJ'||ev.key==='j'||ev.key==='J'){ev.preventDefault();tapAdd();}
  });
  tapShow();
}

/* いまの曲の音声ファイルを別に取得→解読→下読み。<audio> には触れない(解読は、どこにもつながらない OfflineAudioContext で行う)。
   失敗したら何もせず、擬似の拍のまま */
function analyse(){
  if(!TRIAL||!on||!engine)return;
  var t=cur,my=++anaSeq;
  /* 保存されたデータで動かす設定の時は、その場の計算をしない */
  if(usedStored&&M.CFG.trialSource==='stored'){var sa=engine.analysis;anaKind='stored';anaSec=null;setVoice([]);
    hudBase='小さな下読み（保存したデータ）：切り替え '+sa.cuts.length+'か所 ・ 激しさ '+sa.level+' ・ 切り替わる時に光る';hudSec=-1;hudText(hudBase);return;}
  if(!t||!t.audio_url||!M.preAnalyse){hudText(usedStored?'小さな下読み（保存したデータ）':'下読みなし（擬似の拍）');return;}
  var key=String(t.audio_url);
  function apply(pre){if(my!==anaSeq||!on||!engine)return;engine.setAnalysis(pre,audio?audio.currentTime:0);setVoice(anaVoice);hudBase=describe(engine.analysis);hudSec=-1;hudText(hudBase);}
  function failed(e){if(my!==anaSeq)return;try{console.warn('[mandala] 下読みに失敗。擬似の拍で動きます:',e&&e.message?e.message:e);}catch(_){}
    try{if(engine)engine.setAnalysis(null,0);}catch(_){}usedStored=false;setVoice([]);hudText('下読みできず（擬似の拍）');}
  try{
    if(anaPre&&anaKey===key){apply(anaPre);return;}
    var OAC=window.OfflineAudioContext||window.webkitOfflineAudioContext;
    if(!OAC||!window.fetch||!window.Promise)throw new Error('この環境では下読みできません');
    hudText('下読み中…');
    var url=failNext?key+'.missing-for-test':key;failNext=false;
    fetch(url,{mode:'cors'})
      .then(function(r){if(!r.ok)throw new Error('取得できません（'+r.status+'）');return r.arrayBuffer();})
      .then(function(b){var ctx=new OAC(1,1,44100);return new Promise(function(res,rej){var p=ctx.decodeAudioData(b,res,rej);if(p&&p.catch)p.catch(rej);});})
      .then(function(ab){
        /* 'cues': 本番と同じ道を通す。音量の波から小さな下読みを作り、保存する形の文字にして、読んで確かめてから渡す */
        if(M.CFG.trialCuts==='cues'){var cu=M.makeCues(ab,M.CFG.wave,M.CFG.cues);if(!cu)throw new Error('小さな下読みを作れません');
          var js=JSON.stringify(M.packCues(cu)),lite=M.readCues(js,ab.duration,M.CFG.cues);if(!lite)throw new Error('小さな下読みが、読む時の確かめで外れました');
          anaKey=key;anaPre=lite;anaVoice=[];anaSec=cu.cuts;anaKind='cues';anaJSON=js;apply(lite);return;}
        var pre=M.preAnalyse(ab),vb=[];
        try{if(M.vocalBreaks)vb=M.vocalBreaks(ab,M.CFG.voice);}catch(e){vb=[];}   // 歌の切れ目が拾えなくても、下読みは使う
        /* 場面を切り替える所を、曲の大きな変わり目だけに差し替える(試し)。3か所に満たない曲は、試作のまま(節の頭ごと) */
        var sc=null,kind='',mode=M.CFG.trialCuts;
        /* 'wave': 静かになった直後に大きな波が来る所で切り替える(試し)。3か所に満たない曲は、'section' の拾い方へ回す */
        try{if(mode==='wave'&&M.waveCuts){var wo=M.CFG.wave;sc=M.waveCuts(ab,wo,{t0:pre.t0,t1:pre.t1,maxGap:Math.min(wo.maxGap,(pre.t1-pre.t0)/wo.gapDiv),extra:pre.cuts});if(sc.length>2)kind='wave';else sc=null;}}catch(e){sc=null;}
        try{if(!sc&&(mode==='wave'||mode==='section')&&M.sectionCuts){sc=M.sectionCuts(pre.secs,vb,M.CFG.section);if(sc.length>2)kind='section';else sc=null;}}catch(e){sc=null;}
        if(sc){pre.cutsPhrase=pre.cuts;pre.cuts=sc;}
        anaKey=key;anaPre=pre;anaVoice=vb;anaSec=sc;anaKind=kind;apply(pre);})
      .catch(failed);
  }catch(e){failed(e);}
}

function setPressed(v){if(!btn)return;btn.setAttribute('aria-pressed',v?'true':'false');var s=btn.querySelector('.mm-st');if(s)s.textContent=v?'ON':'OFF';}   // 釦の中の札も入/切に合わせる(2026-12-06)
function remember(v){try{localStorage.setItem(KEY,v);}catch(e){}}
function remembered(){try{return localStorage.getItem(KEY);}catch(e){return null;}}

function start(){
  if(on)return true;
  try{
    if(!root)build();
    html.classList.add('mandala');          // 先に見える状態にする(大きさを測るため)
    sizeView();
    if(!engine){
      var gl=gc.getContext('webgl',{preserveDrawingBuffer:true});
      if(!gl)throw new Error('WebGL が使えません');
      engine=M.createEngine({gl:gl,gc:gc,gx:gx,credit:credit,crT:crT,crA:crA,marks:[crG],cfg:M.CFG,
        /* スマホ・タブレットだけ、きめ細かさの上限を phoneScale(1.5倍)に下げる。PC はこれまでどおり */
        dpr:COARSE?Math.min(window.devicePixelRatio||1,phoneScale()):(window.devicePixelRatio||1),
        /* 指で操作する端末(スマホ・タブレット)は、横向きでも正方形として扱う(試作と同じ) */
        square:!!(window.matchMedia&&window.matchMedia('(pointer:coarse)').matches),
        onCut:function(c){if(M.CFG.trialFlash!=='cut')return;hudFlash();   // 場面が切り替わった(試しの時だけ起きる)
          var a=engine&&engine.analysis,n=0,i;if(a)for(i=0;i<a.cuts.length;i++)if(Math.abs(a.cuts[i][0]-c.t)<0.01)n=i+1;
          vShown=' ・ いま切り替わったのは '+n+'番（'+mmss(c.t)+'）';hudSec=-1;},
        reduce:!!(window.matchMedia&&window.matchMedia('(prefers-reduced-motion:reduce)').matches)});
      if(!engine)throw new Error('描画の準備に失敗しました');
      gc.addEventListener('webglcontextlost',function(ev){ev.preventDefault();fail(new Error('描画が途切れました'));});
      /* 表示の大きさが変わったら(全画面に入る・出る、窓の大きさを変える)、描く大きさを必ず合わせ直す */
      if(window.ResizeObserver){var box='',g0=gc;new ResizeObserver(function(){var k=g0.clientWidth+'x'+g0.clientHeight;if(k===box)return;box=k;refit();}).observe(g0);}
    }else engine.resize();
    pushTrack();
    on=true;holding=false;wasSwap=html.classList.contains('swap');
    engine.resetClock(performance.now());
    raf=requestAnimationFrame(tick);
    setPressed(true);
    tapBuild();tapShow();
    analyse();
    return true;
  }catch(e){fail(e);return false;}
}

function stop(){
  on=false;
  if(raf){cancelAnimationFrame(raf);raf=0;}
  html.classList.remove('mandala');          // 既存の背景・波・金箔・幻獣が元どおり見える
  setPressed(false);
}

/* 曼荼羅の側で何か起きた: 曲には触れず、既存の背景へ戻す */
function fail(e){
  try{console.warn('[mandala] 既存の背景へ戻します:',e&&e.message?e.message:e);}catch(_){}
  engine=null;                               // 次に選ばれたら作り直す
  if(root&&root.parentNode){root.parentNode.removeChild(root);}
  root=null;
  stop();
}

function tick(ts){
  raf=0;
  if(!on)return;
  try{
    if(breakNext){breakNext=false;throw new Error('確認用にわざと起こしたエラー');}
    var d=audio?audio.duration:0,p=(d>0&&isFinite(d))?audio.currentTime/d:0;
    /* 曲の替わり目。幕が下り始めてから、listen.html が次の曲を渡してくるまでは、前の曲の姿のまま待つ */
    var sw=html.classList.contains('swap');
    if(sw&&!wasSwap)holding=true;
    if(!sw)holding=false;
    wasSwap=sw;
    var tm=audio?audio.currentTime:0;
    if(holding){p=heldP;tm=heldT;}else{heldP=p;heldT=tm;}
    engine.frame(ts,p,!audio||audio.paused||!(d>0),tm);
    if(!holding)voiceTick(tm);
  }catch(e){fail(e);return;}
  raf=requestAnimationFrame(tick);
}

/* ── 画像・動画の保存に、曼荼羅の画面を渡す(listen.html の buildShot と vidFrame が、曼荼羅の間だけ呼ぶ) ──
   どちらも、渡された 2D の絵(ctx)の 0,0〜size,size に描く。文字や帯は描かない(それは listen.html の側)。 */
/* いまの画面をそのまま: 曼荼羅の中央の正方形と、その上の粉と字。横長の時の両脇は写らない */
function paintLive(ctx,size){
  if(!on||!gc||!gc.width||!gc.height)return false;
  var q=Math.min(gc.width,gc.height);
  ctx.drawImage(gc,(gc.width-q)/2,(gc.height-q)/2,q,q,0,0,size,size);
  if(gx&&gx.width&&gx.height){var g=Math.min(gx.width,gx.height);ctx.drawImage(gx,(gx.width-g)/2,(gx.height-g)/2,g,g,0,0,size,size);}
  return true;
}
/* 画像用: 完成した後(大波の前)は、正面を向いた完成の姿。それ以外は、その時の姿 */
function paintShot(ctx,size){
  if(!on||!engine)return false;
  var posed=null;try{posed=engine.shotPosed(size);}catch(e){posed=null;}
  if(posed){ctx.drawImage(posed,0,0,size,size);return 'posed';}
  return paintLive(ctx,size)?'live':false;
}

/* ── 動画の録画(listen.html が呼ぶ) 2026-11-30 高尾さん ──
   動画に写す範囲: 画面の曼荼羅から、動画と同じ縦横比の、いちばん大きな中央の範囲(画面の CSS ピクセルで返す) */
function recCrop(aspect){
  var cw=gc.clientWidth||1,ch=gc.clientHeight||1,w,h;
  if(cw/ch>=aspect){h=ch;w=ch*aspect;}else{w=cw;h=cw/aspect;}
  return {x:(cw-w)/2,y:(ch-h)/2,w:w,h:h,cw:cw,ch:ch};
}
/* 録画を始める時: 写す範囲が動画の大きさ(w×h)以上の細かさになるよう、描く細かさの下限を決める。画面が小さくても、ぼやけない */
function beginRec(w,h){
  if(!on||!engine||!engine.setRecScale)return false;
  var c=recCrop(w/h);engine.setRecScale(Math.max(w/c.w,h/c.h));return true;
}
function endRec(){if(engine&&engine.setRecScale)engine.setRecScale(0);}
/* 最後に浮かぶ曲名(クレジット)を、画面で見えているそのままの濃さ・位置で描く。
   クレジットは画面の文字(HTML)なので、曼荼羅の絵には入っていない。文字は一字ずつ、画面での位置に置く */
function creditText(ctx,el,ox,oy,f){
  var cs=getComputedStyle(el),op=+cs.opacity;if(!(op>0.004))return;
  var node=el.firstChild;if(!node||node.nodeType!==3||!node.data)return;
  ctx.save();ctx.globalAlpha=op;ctx.fillStyle=cs.color;ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.font=(cs.fontWeight||'400')+' '+(parseFloat(cs.fontSize)*f)+'px '+cs.fontFamily;
  var rg=document.createRange(),s=node.data,i;
  for(i=0;i<s.length;i++){
    if(/\s/.test(s[i]))continue;
    rg.setStart(node,i);rg.setEnd(node,i+1);var r=rg.getClientRects()[0];if(!r||!r.width)continue;
    /* 字の箱には、後ろの字間も入っている。字そのものの中心は、字間の半分だけ左 */
    var ls=parseFloat(cs.letterSpacing)||0;
    ctx.fillText(s[i],(r.left+(r.width-ls)/2-ox)*f,(r.top+r.height/2-oy)*f);
  }
  ctx.restore();
}
function paintCredit(ctx,ox,oy,f){
  if(!credit)return;
  var eye=credit.firstChild;if(!eye)return;
  for(var k=eye.firstChild;k;k=k.nextSibling){
    var cs=getComputedStyle(k),op=+cs.opacity;if(!(op>0.004))continue;
    var b=k.getBoundingClientRect();if(!b.width||!b.height)continue;
    if(k.tagName==='CANVAS'){ctx.save();ctx.globalAlpha=op;ctx.drawImage(k,(b.left-ox)*f,(b.top-oy)*f,b.width*f,b.height*f);ctx.restore();}
    else if(!k.firstChild){ctx.save();ctx.globalAlpha=op;ctx.fillStyle=cs.backgroundColor;ctx.fillRect((b.left-ox)*f,(b.top-oy)*f,b.width*f,Math.max(1,b.height*f));ctx.restore();}   // 曲名と作者の間の細い線
    else creditText(ctx,k,ox,oy,f);
  }
}
/* 動画の1コマ: 曼荼羅(と粉・字)を w×h へ写し、クレジットを重ねる */
function paintRec(ctx,w,h){
  if(!on||!gc||!gc.width||!gc.height)return false;
  var c=recCrop(w/h),k=gc.width/c.cw;
  ctx.drawImage(gc,c.x*k,c.y*k,c.w*k,c.h*k,0,0,w,h);
  if(gx&&gx.width&&gx.height){
    /* 粉と字の canvas は、横は画面いっぱい、縦は短い辺の長さで、上下の中央にある */
    var s=Math.min(c.cw,c.ch),top=(c.ch-s)/2,kx=gx.width/c.cw;
    ctx.drawImage(gx,c.x*kx,(c.y-top)*kx,c.w*kx,c.h*kx,0,0,w,h);
  }
  var gb=gc.getBoundingClientRect();
  try{paintCredit(ctx,gb.left+c.x,gb.top+c.y,w/c.w);}catch(e){}
  return true;
}

function recording(){var p=document.getElementById('recPill');return !!(p&&!p.hidden);}

function toggle(){
  var keep=curGate!==FORCE_GATE;             // 「落」の門で押した入/切は覚えない
  if(on){stop();if(keep)remember('living');}
  else{
    if(recording())return;                   // 録画の途中では切り替えない(録画は既存の背景を写しているため)
    if(start()&&keep)remember('mandala');
  }
}
/* 門が変わった: 「落」に入ったら曼荼羅で始める。「落」を出たら、端末に覚えた選択へ戻す。切り替えたら true(曲は start が渡す) */
function enterGate(g){
  if(g===curGate)return false;
  var was=curGate;curGate=g;
  if(recording())return false;
  if(g===FORCE_GATE){if(!on){start();return true;}return false;}
  if(was===FORCE_GATE){var want=remembered()==='mandala';if(on&&!want){stop();return true;}if(!on&&want){start();return true;}}
  return false;
}

function init(){
  audio=document.getElementById('audio');
  btn=document.getElementById('btnMandala');
  if(!M||!M.createEngine||!M.CFG||!audio||!btn)return;
  btn.addEventListener('click',toggle);
  window.addEventListener('resize',refit);
  document.addEventListener('visibilitychange',function(){if(on&&engine&&!document.hidden)engine.resetClock(performance.now());});
  var g0=null;try{g0=new URLSearchParams(location.search).get('gate');}catch(e){}
  if(g0===FORCE_GATE){curGate=g0;start();}   // 「落」の門の住所で開いた: 覚えた選択によらず曼荼羅で始める
  else if(remembered()==='mandala')start();
}

window.__ogsMandala={
  /* listen.html が、曲の表示を入れ替える時(暗転の幕が下りている間)に呼ぶ */
  /* gate: いまの門(listen.html の curAxis)。省くと門の扱いは変えない */
  setTrack:function(t,gate){
    cur=t||null;
    if(gate!==undefined&&enterGate(gate))return;
    if(!on)return;
    try{pushTrack();holding=false;heldP=0;heldT=0;setVoice([]);tapShow();analyse();}catch(e){fail(e);}
  },
  toggle:toggle,
  paintShot:paintShot,paintLive:paintLive,
  beginRec:beginRec,endRec:endRec,paintRec:paintRec,   // 動画の録画(正方形・横長)
  get on(){return on;},
  get winner(){return on&&engine?winnerOf(cur):'';},   // 受賞曲の演出の名前(ochiji.js が見る)
  get chapter(){return on&&engine?engine.names[engine.chapter()]:null;},
  get info(){return on&&engine?{glyph:engine.glyphCode,el:engine.glyphEl,scale:engine.scale,state:engine.state}:null;},
  /* 確認用: 次の1コマでわざとエラーを起こす(曲が止まらず既存の背景へ戻ることを確かめる) */
  breakForTest:function(){breakNext=true;},
  /* 段階2の試し(localhost だけ) */
  get trial(){return TRIAL;},
  get analysis(){return on&&engine?engine.analysis:null;},      // 下読みの結果(無ければ null)
  get cutLog(){return on&&engine?engine.cutLog:[];},            // 場面が切り替わった記録 [切り替わった時の再生位置, 節の頭, 変化の大きさ]
  get voiceBreaks(){return voice.map(function(v){return [v.t,v.gap];});},   // 歌の切れ目 [歌い出しの時刻, その前に歌が引いていた長さ]
  get voiceLog(){return voiceLog.slice();},
  get cutKind(){return anaKind;},   // いまの切り替え位置の拾い方('cues'=小さな下読みをその場で計算 / 'stored'=保存されたデータ / 'wave' / 'section' / ''=節の頭ごと)
  get usedStored(){return usedStored;},   // 曲の情報の mandala を読めたか
  get cuesJSON(){return anaKind==='cues'?anaJSON:'';},   // その場で計算した小さな下読み(保存する形の文字)
  get cueFills(){return anaKind==='cues'?(anaSec||[]).map(function(c){return [c.t,c.fill||'',c.score];}):[];},   // [時刻, 埋めた所なら種類, 点数]
  setTrialSource:function(s){M.CFG.trialSource=s;anaPre=null;anaKey='';if(on){pushTrack();analyse();}},   // 確認用: 'stored' / 'compute' を切り替えて、いまの曲に当て直す
  get waveCuts(){return anaKind==='wave'?(anaSec||[]).map(function(c){return [c.t,c.score,c.valley,c.up?1:0,c.fill||''];}):[];},   // 波の来る所 [時刻, 点数, 谷の時刻, 盛り上がるか, 埋めた所なら種類]
  get sectionCuts(){return (anaSec||[]).map(function(c){return [c.t,c.snapped?1:0,c.src,c.up?1:0];});},   // 大きな変わり目 [切り替える時刻, 歌い出しへ寄せたか, 元の時刻, 盛り上がるか]                                // 光らせた記録 [光った時の再生位置, 歌い出しの時刻]
  get taps(){return tapList();},                                           // 歌いはじめの記録(いまの曲)
  get tapText(){return tapText();},
  reanalyse:function(){anaPre=null;anaKey='';analyse();},
  failNextAnalysis:function(){failNext=true;anaPre=null;anaKey='';}   // 確認用: 次の下読みを、存在しない住所から取りに行かせる
};

if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
