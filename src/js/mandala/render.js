/* 曼荼羅背景 — 描画(GPUで絵を描く小さなプログラム)
   docs/mandala/mandala-prototype-v2.9.html (v2.9) からの移植。数式と動きは試作のまま(変えるときは試作と見比べること)。
   調整用の数値は config.js にある。 */
(function(){
var M=window.OGSMandala=window.OGSMandala||{};
/* gl を受け取り、描画の準備をして、値の渡し口(U)を返す。準備できなければ null */
M.createRenderer=function(gl){
/* ===== 描画 =====
   曼荼羅は一つずつ「輪の形の領域」を持つ。An[i]=(内側の半径, 外側の半径)。
   生きている間は円盤(内側なし)として漂い、結末では同じ中心に並ぶ同心の帯になって一つの曼荼羅を組む。
   M1[i]=(花弁の数, 輪の密度, 花弁の尖り, らせんの傾き)  M2[i]=(色相, 輪ごとの色相の進み, 差し色までの色相差, 彩度)
   M3[i]=(珠の有無, 内花弁の比率, 未使用, 輪の位相)  Bm[i]=鼓動  Rp=回転の位相  O=花弁の開き  Pt=一点の光  Ac=中心の光の量 */
var vs='attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
var fs='#ifdef GL_FRAGMENT_PRECISION_HIGH\nprecision highp float;\n#else\nprecision mediump float;\n#endif\n'+
'uniform vec2 R;uniform float Z;uniform float T;uniform float B;uniform float P;uniform float W;uniform float L;uniform float Rp;uniform float O;uniform float Fs;uniform float Fv;uniform vec3 Bg;uniform vec3 Ca[12];uniform vec3 Cb[12];uniform vec3 Cc[12];uniform float Pt;uniform float Ac;uniform float Md;uniform vec2 Bw;uniform vec2 Gd;uniform vec4 Sk;uniform vec4 Dr[6];uniform vec4 Fx;uniform float As;uniform float Vt;uniform float Ey;uniform float Sb;uniform float Dz[12];uniform float Rr[12];uniform float Pr[12];uniform float Av[12];uniform float Sv;uniform float Fn;uniform vec4 Wp[12];uniform vec3 Q[9];uniform vec3 Qs;uniform float Cl;'+   /* Cl: 1=青だけで描く曲(config.js の winners)。0 の時は、下の mix(元の色,青,Cl) がすべて元の色になる */
'uniform vec2 C[12];uniform vec2 An[12];uniform float A[12];uniform float G[12];uniform float H[12];uniform float Bm[12];uniform vec4 M1[12];uniform vec4 M2[12];uniform vec4 M3[12];uniform float Pf[12];uniform float Tl;uniform vec3 Ts;uniform float Tn;uniform float Tr;uniform float Tz;uniform vec2 Tg;uniform vec2 Tv;'+
'float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}'+
/* 星: 三つの層が違う速さで流れる。遠い星は小さく暗くゆっくり、近い星は大きく明るく速い。層ごとに少し違う速さで動くので奥行きが出る。
   sc=格子の細かさ th=星になる割合 sp=流れる速さ(画面の高さ/秒)。3D表示では、遠い層ほど奥へ寄せる */
/* 星: 四つの層。Sk=(視点の横位置, 縦位置, 奥行きの位相, またたきの時計)。
   視点が横や縦へ動くと、近い星ほど速く流れる。奥行きの位相が進むと、星が奥から手前へ(逆なら手前から奥へ)通り過ぎる。
   星の位置は升目の中で大きくずらし、乱数も縦横に筋の出ないものを使う */
'float h2(vec2 p){vec3 a=fract(vec3(p.xyx)*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}'+
'vec3 star(vec2 q,float k,float px,float ey){float f=fract(Sk.z+k*.25),zs=.42*exp2(f*2.5);q.x-=ey*mix(.55,.15,f);vec2 g=(q/zs+Sk.xy)*56.+k*37.3;vec2 id=floor(g),fp=fract(g)-.5;float hv=h2(id);if(hv<.93)return vec3(0.);'+
'vec2 o=(vec2(h2(id+19.7),h2(id+71.3))-.5)*.72;float rd=clamp(1.3*56.*px/zs,.1,.14),d=length(fp-o);float tw=.7+.3*sin(Sk.w*(.5+h2(id+5.1)*1.6)+hv*670.);'+
'float kk=smoothstep(rd,0.,d)*tw*(.4+.6*h2(id+3.1))*smoothstep(0.,.14,f)*smoothstep(1.,.8,f)*mix(.5,1.45,f);return mix(vec3(.72,.82,1.),mix(vec3(1.,.9,.74),vec3(.78,.88,1.),Cl),h2(id+11.7))*kk;}'+
'float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+vec2(1.,1.)),f.x),f.y);}'+
/* 流体(試し v2.6): 油膜・シャボン玉の薄膜干渉。膜の厚み d を、ゆっくり流れる雲のような値(ねじった fbm)で作り、
   厚みに応じて光の波長ごとに強め合う色が変わる(赤・緑・青で周期をずらした余弦)。濃い所だけに膜があり、薄い所は暗い余白のまま。
   ねじりの向きを面の傾きと見なして、金属のような光沢を一点だけ乗せる */
'vec3 tfc(float t){vec3 c=sin(3.14159*t/vec3(.65,.55,.45));c*=c;vec3 q=smoothstep(.08,.97,c);return mix(q,vec3(q.z*.30+q.x*.18,q.y*.55+q.x*.15,.62+.38*q.x),Cl);}'+   /* 薄膜干渉の色。厚みが増えると、黄・橙・赤紫・青・緑・桃…と巡る */
'float fb(vec2 q){float s=0.,a=.5;for(int i=0;i<3;i++){s+=a*n(q);q=q*2.03+vec2(1.7,9.2);a*=.5;}return s/.875;}'+
'vec3 bub(vec2 q,float t){float rr=length(q);float a=.5*sin(t*.07)+1.1*exp(-rr*1.2)*sin(t*.09+rr*1.6);q=mat2(cos(a),-sin(a),sin(a),cos(a))*q;'+
'vec2 w=vec2(fb(q*1.3+vec2(t*.03,0.)),fb(q*1.3+vec2(3.1,-t*.025)));float d=fb(q*1.7+2.2*w+vec2(0.,t*.035));'+
'float th=.22+d*1.7+.05*sin(t*.45+d*11.);'+
'float m=.25+.75*smoothstep(.22,.68,fb(q*.8+w*.9-t*.01+4.));vec3 c=tfc(th);c=mix(c,vec3(dot(c,vec3(.33))),.18);return c*m;}'+   /* シャボン玉の表面(背景用): 渦を巻いて流れる膜の帯が、色を変えながら揺らめく。暗い宇宙に、うっすら */
'float hgt(vec2 p){float hh=0.;'+
'for(int i=0;i<12;i++){if(A[i]<.05)continue;vec2 an=An[i];float d=length(p-C[i]);if(d>=an.y)continue;float fi=float(i);float dz=Dz[i]*A[i];'+
'if(an.x<0.){float t=d/max(an.y,.02);hh+=dz*.75*(1.-t*t);}else{hh+=dz*.07;if(d<an.x)continue;}'+
'float u=log(max(d,1e-4))*M1[i].y-Z*(.8+.07*fi)-M3[i].w;float f=fract(u);hh+=.5*f*(1.-f)*A[i]*min(1.,M3[i].z*4.);}'+
'return clamp(hh,-1.3,1.7);}'+
'void main(){vec2 fc=gl_FragCoord.xy;vec2 V=R;float ey=Ey;if(Sb>.5){V.x=R.x*.5;if(fc.x>=V.x){fc.x-=V.x;}else{ey=-Ey;}}'+
'vec2 p=(fc-.5*V)/min(V.x,V.y);if(Vt>.5)p=vec2(p.y,-p.x);'+
/* 水滴の波紋(試し v2.6): Dr=(x,y,経過秒,強さ)。透明な輪が外へ広がり、通る所の絵(曼荼羅・星・流体)を屈折させて歪める。
   色は付けず、輪の斜面に白銀の光をわずかに乗せるだけ(金色は終曲の大波だけのもの)。座標は画面の高さを1とする単位なので、どの画面の形でも真円 */
/* 水滴の波紋(v2.7、別の演出として設計し直し): 静かな転換点で、澄んだ水面に一滴。
   ・中心から、細い輪が3〜4本の列になって外へ進む(先頭が速く、後ろの輪が続く)。遠くへ行くほど低く、時間とともに静まる。
   ・輪の斜面で、下の絵(曼荼羅や星)が屈折して揺れる。輪の山には左上からの光が細く光り、谷はわずかに暗い。色は付けない。
   ・落ちた瞬間、中心に小さな光の粒がはね、0.45秒後に跳ね返りの小さな二滴目が落ちる(JS で二滴目を足す)。
   Dr=(x,y,経過秒,強さ)。座標は画面の高さが1の単位なので、どの形の画面でも真円 */
'float rh=0.;float glt=0.;vec2 rof=vec2(0.);for(int k=0;k<6;k++){vec4 d=Dr[k];if(d.w<.001)continue;vec2 dv=p-d.xy;float r=length(dv);float ag=d.z;'+
'float fr=ag*mix(.10,.16,d.w);float x=r-fr;float wl=mix(72.,52.,d.w);float env=(x>0.?exp(-x*x*700.):exp(-x*x*mix(30.,18.,d.w)))*d.w*exp(-ag*.3)/sqrt(1.+r*4.)*smoothstep(0.,.08,ag);'+
'float hh=sin(x*wl)*env;float lnr=0.;for(int q=0;q<4;q++){float rq=fr-float(q)*mix(.055,.038,d.w);lnr+=step(0.,rq)*exp(-pow((r-rq)*mix(230.,180.,d.w),2.))*(1.-float(q)*.24);}glt+=lnr*d.w*exp(-ag*.33)*smoothstep(0.,.12,ag)*.85/(1.+r*1.2);float sl=cos(x*wl)*env*wl*.012;vec2 nn=dv/max(r,1e-4);rof+=nn*sl*.016;'+
'rh+=hh;glt+=pow(max(0.,hh),1.6)*3.2*(.45+.55*max(0.,dot(nn,vec2(-.6,.8))))+exp(-r*r*2600.)*exp(-ag*7.)*d.w*.9;}'+
'p+=rof*(1.-Tl);vec2 ps=p;float shd=1.;if(ey!=0.){shd=1.+clamp((hgt(p+vec2(-.006,.006))-hgt(p+vec2(.006,-.006)))*1.5,-.3,.3);p.x+=ey*(hgt(p)-.3);}p*=1.-.025*B;float r0=length(p);'+
/* 大波: 中心から外へ進む一つの大きなうねり。通る所の模様を外へ押し出す */
'float bwd=r0-Bw.x;float bwv=Bw.y*exp(-bwd*bwd*30.);p*=1.-.2*bwv*(1.-Tl);'+
'vec2 p0=p;'+   /* 2026-12-01 万華鏡の並び(試し): Tl=0〜1 の強さで、Ti 番の曼荼羅一つを、鏡で折り返した縦横の格子に並べる。ほかの曼荼羅は薄れ、揺らぎ・渦のねじれ・波紋のゆがみは止まり、多角形は辺を縦横にそろえる(形を崩さない)。Tv=(列のずれ, 行のずれ)。列は1つおきに上下逆へ、行は1つおきに左右逆へ、1枚ぶんずつすべる。Ts=並べる曼荼羅の番号(最大3つ。-1は無し), Tn=混ぜる種類の数(1なら1種類), Tr=基準の半径, Tz=大きさの倍率, Tg=斜めの傾き(遠近) */
'for(int j=0;j<9;j++){vec3 qq=Q[j];if(qq.z<.01)continue;vec2 dq=p-qq.xy;float tw=W*1.6*qq.z*exp(-length(dq)*Qs.x)*(1.-Tl);float cs=cos(tw),sn=sin(tw);p=qq.xy+vec2(dq.x*cs-dq.y*sn,dq.x*sn+dq.y*cs);}'+
'vec3 acc=vec3(0.);float ws=0.;float ln=0.;float wl=0.;float cov=0.;float rim=0.;float wr=P*.75;float w0=exp(-P*2.5);float lf=0.;float wg=step(1e-4,Bw.y);'+
'for(int i=0;i<12;i++){float fi=float(i);float sx=abs(fi-Ts.x)<.5?0.:abs(fi-Ts.y)<.5?1.:abs(fi-Ts.z)<.5?2.:-1.;float tsel=sx>-.5?1.:0.;float al=A[i]*mix(1.,tsel,Tl);if(al<.003)continue;vec4 m1=M1[i];vec4 m2=M2[i];vec4 m3=M3[i];vec2 an=An[i];'+
'vec2 q=p-C[i]*(1.-tsel*Tl);vec4 wp=Wp[i]*(1.-Tl);if(tsel*Tl>.001){float tk=tsel*Tl;q/=max(.3,1.+dot(Tg*tk,q));float tc=mix(2.5,max(Tr,.12)*Tz,tk);float tw2=2.*tc;vec2 qg=q;q.y+=Tv.x*tw2*(mod(floor((qg.x+tc)/tw2),2.)*2.-1.);q.x+=Tv.y*tw2*(mod(floor((qg.y+tc)/tw2),2.)*2.-1.);float pk=Tn>1.5?floor(h(floor((q+tc)/tw2)+vec2(3.7,1.3))*Tn*.999):0.;al*=mix(1.,abs(pk-sx)<.5?1.:0.,tk);q=abs(mod(q+tc,tw2)-tc);q*=mix(1.,max(An[i].y,.05)/max(tc,.05),tk);}if(al<.003)continue;'+
/* 有機的な場面: 座標そのものをゆがめる。x=流体と煙のうねり, y=植物のつるのしなり, z=炎のゆらぎ, w=輪郭のにじみ */
'if(wp.x>.002){vec2 s1=q*3.2+fi*7.;q+=wp.x*(vec2(n(s1+vec2(0.,T*.25)),n(s1+vec2(31.7,-T*.22)))-.5+.5*(vec2(n(s1*2.1+T*.3),n(s1*2.1+vec2(9.,-T*.3)))-.5));}'+
'if(wp.z>.002){float fy=max(q.y+.25,0.);q.x+=wp.z*(n(vec2(q.x*6.+fi,q.y*4.-T*1.9))-.5)*(.5+3.*fy);q.y-=wp.z*.5*fy*n(vec2(q.x*4.,T*1.3+fi));}'+
'float rc=length(q)+1e-4;float a=atan(q.y,q.x);'+
'a+=wp.y*(sin(log(rc)*4.-T*1.2+fi)+.5*sin(log(rc)*9.+T*.8+fi*2.));'+
'float sg=mod(fi,2.)*2.-1.;float N=m1.x;float b=Bm[i];'+
'float s=6.2832/G[i];float d=rc*cos(mod(a+mix(Pr[i],.5*s,tsel*Tl),s)-.5*s)*1.14;float r=mix(rc,d,H[i]);'+
'float rb=r*(1.-.05*b);'+
'float cv=smoothstep(an.x-.004,an.x+.004,rb)*(1.-smoothstep(an.y-.004-wp.w*.14,an.y+.004,rb));'+
'rim+=(1.-smoothstep(.0008,.003,abs(rb-an.y)))*al*smoothstep(.01,.05,an.y);'+
'if(cv<.002)continue;'+
'float wv=w0*exp(-pow((r-wr)*8.,2.));'+
'float rr=r*(1.-.09*b)-.035*wv-.008*b*sin(a*N+T*3.)*smoothstep(0.,.12,r)*(1.-H[i]*.7);rr=max(rr,1e-4);'+
'float u=log(rr)*m1.y-Z*(.8+.07*fi)-m3.w;float ring=floor(u);float f=fract(u);'+
'float v=(a+Rr[i]*(mod(ring,2.)*2.-1.)+W*.5*log(rr))/6.2832*N+m1.w*u+Av[i];'+
/* 花弁の型 Pf: 0=尖った花弁(これまでの形) 1=丸い花弁(うろこ・蓮) 2=波(ゆるやかにうねる帯) 3=角(凸凹の歯)。間の値は二つの型を混ぜる(型が変わる時もなめらか) */
'float tri=1.-abs(fract(v)-.5)*2.;float pf=Pf[i];float e=pow(tri,m1.z)*max(0.,1.-pf);'+
'if(pf>.001){e+=pow(sqrt(max(0.,1.-(1.-tri)*(1.-tri))),.6+.4*m1.z)*max(0.,1.-abs(pf-1.))+(.3+.34*(.5+.5*cos((fract(v)-.5)*6.2832)))*max(0.,1.-abs(pf-2.))+smoothstep(.44,.56,tri)*.92*max(0.,1.-abs(pf-3.));}'+
'float d1=e*(.85+.4*O)-f+.12;float pe=.025+wp.w*.3;float pet=smoothstep(0.,pe,d1);float inn=smoothstep(0.,pe,e*m3.y-f+.02);'+
'float ol=(1.-smoothstep(.012,.04,abs(d1)))*(1.-min(1.,wp.w*3.));'+
'float dt=smoothstep(.18,.15,length(vec2((fract(v+.5)-.5)*1.2,(f-.58)*1.6)))*m3.x;'+
'float alt=mod(ring,2.);vec3 ka=Ca[i];vec3 kb=Cb[i];vec3 c1=mix(ka,kb,alt);vec3 c2=mix(kb,ka,alt);'+
'float sh=.84+.16*sin(ring*2.4+fi);'+
'vec3 ink=vec3(.02,.02,.045);'+
/* 塗りは一色とは限らない。m2.x=根元から先へ色が移る, m2.y=花弁の芯が明るく縁が暗い, m2.z=中心が明るく外へ沈む */
'vec3 cf=mix(c1,mix(c1,c2,clamp(f*1.15,0.,1.)),m2.x)*sh;cf*=mix(1.,.5+.75*e,m2.y);'+
'vec3 c=mix(c2*.22+ink,cf,pet);c=mix(c,Cc[i],inn);c=mix(c,mix(vec3(.93,.85,.62),vec3(.7,.82,1.),Cl),dt);c=mix(c,ink,ol*.9);'+
'c*=mix(1.,1.2-.7*clamp(rb/max(an.y,.05),0.,1.),m2.z)*m2.w;'+
'float w0i=(exp(-r*r*3.)+.02)*cv*al*m3.z;float w=w0i*w0i*36.;acc+=c*w;ws+=w;wl+=w0i;cov+=cv*al;'+
'ln+=w0i*((1.-smoothstep(0.,.045,min(f,1.-f)))+wv*.9*(1.-wg));lf+=w0i*wv*wg;}'+
'vec3 gold=mix(vec3(.86,.72,.42),vec3(.55,.74,1.),Cl);'+
'vec3 col=acc/max(ws,1e-6);col=mix(col,gold,min(ln/max(wl,1e-4)*1.5,1.)*L);col*=1.+1.1*min(lf/max(wl,1e-4),1.);'+
/* 余白: 渦の中心へ向かう細い輪と放射の線。流れと一緒に動くので、吸い込みと湧き出しが闇の中でも見える */
'float dm=9.;vec2 dv=p;for(int j=0;j<9;j++){vec3 qq=Q[j];if(qq.z<.3)continue;vec2 ev=p-qq.xy;float le=length(ev);if(le<dm){dm=le;dv=ev;}}'+
'float fu=fract(log(dm+.002)*2.6-Z*.9);float fl=1.-smoothstep(0.,.058,min(fu,1.-fu));'+
'float fa=fract(atan(dv.x,dv.y)/6.2832*Fs);float fsp=1.-smoothstep(0.,.03,min(fa,1.-fa));'+
'vec3 bg=Bg*(.45+.75*exp(-dm*3.5))+gold*(fl*.075+fsp*.035)*smoothstep(0.,.05,dm);'+
'float spx=1./min(V.x,V.y);bg+=star(ps,0.,spx,ey)+star(ps,1.,spx,ey)+star(ps,2.,spx,ey)+star(ps,3.,spx,ey);'+
/* Fx=(背景の膜の量, 流れの時計, 滴から広がる量, 曼荼羅の表面の膜の量) */
'if(Cl>.5)bg+=vec3(.03,.06,.17)*pow(fb(ps*1.3+vec2(ey*.02+T*.004,3.+T*.002)),2.4)*1.3;else if(Fx.x>.003)bg+=bub(ps*1.05+vec2(ey*-.5,0.),Fx.y)*Fx.x*.34;bg*=Fv;'+   /* 背景の宇宙に、うっすらにじむ(明るさを抑える) */
'col=mix(bg,col,min(cov,1.)*Md);'+
'col=mix(col,gold,min(rim,1.)*.38*Md);float gd=Gd.x*smoothstep(Gd.y+.05,Gd.y-.16,r0)*smoothstep(0.,.3,Md);float gly=dot(col,vec3(.3,.59,.11));col=mix(col,mix(vec3(1.,.8,.42),vec3(.55,.74,1.),Cl)*(.2*min(gly*12.,1.)+1.55*gly),gd*.86);col+=(col*.45+mix(vec3(1.,.84,.5),vec3(.6,.78,1.),Cl)*.5)*bwv*Md;'+
'col*=.975+.04*n(p*64.+T*.05);'+   /* 絵の具のざらつき。以前は .95+.08・粗さ38 で、淡い色の上にまだらな斑点として見えたので、半分に弱めて細かくした */

/* 渦の中心の暗がりと明かり。cvm=その場所を曼荼羅が覆っている度合い。覆われた所では暗がりをほぼ消し(画面いっぱいの曼荼羅の上で目立つため)、明かりは宇宙(余白)でだけはっきり灯す */
'float cvm=min(cov,1.)*Md;float hole=max(0.,-W)*mix(.3,.05,cvm);float hl=1.;vec3 glw=vec3(0.);float gk=mix(.2,.07,cvm);'+
'for(int j=0;j<9;j++){vec3 qq=Q[j];if(qq.z<.01)continue;float dd=length(p0-qq.xy);hl*=mix(1.,smoothstep(0.,Qs.y,dd),hole*qq.z);'+
'glw+=qq.z*(mix(vec3(1.,.9,.7),vec3(.7,.85,1.),Cl)*(max(0.,W)*gk+B*.06*(1.-.75*wg))*Ac*exp(-dd*dd*Qs.z)+mix(vec3(1.,.93,.78),vec3(.78,.9,1.),Cl)*Pt*(exp(-dd*dd*2600.)*1.3+exp(-dd*dd*Qs.z*4.)*.22));}'+
'col*=hl;col+=glw;'+
'float lm=dot(col,vec3(.3,.59,.11));col=mix(vec3(lm),col,Sv);col*=.94+.1*(Sv-1.);'+
'col+=gold*Fn*(.16*exp(-pow((r0-.474)*42.,2.))+.05*exp(-pow((r0-.474)*9.,2.)));'+
/* 曼荼羅の表面に、水面の油膜のように薄く重ねる(明るい所ほど控えめ。終盤は Md で消える) */
/* 油膜の幕: 曼荼羅を闇へ引かせ(Fx.w=曼荼羅の見え方)、油膜の内側は油膜だけを描く(混ぜない) */

'col*=Fx.w;col*=1.-max(0.,-rh)*.32;col+=vec3(.9,.95,1.)*min(glt,1.2)*.75*Fv;'+   /* 波紋: 谷はわずかに暗く、山の斜面に細い光 */   /* 波紋の斜面の、白銀の光と、わずかな陰 */
'float rv=length(vec2(p.x/As,p.y));col*=(1.-.3*rv*rv*2.)*.94*shd;'+
'gl_FragColor=vec4(col,1.);}';
function sh(t,s){var x=gl.createShader(t);gl.shaderSource(x,s);gl.compileShader(x);return x;}
var pr=gl.createProgram();gl.attachShader(pr,sh(gl.VERTEX_SHADER,vs));gl.attachShader(pr,sh(gl.FRAGMENT_SHADER,fs));gl.linkProgram(pr);
if(!gl.getProgramParameter(pr,gl.LINK_STATUS))return null;
gl.useProgram(pr);
var bf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,bf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
var lp=gl.getAttribLocation(pr,'p');gl.enableVertexAttribArray(lp);gl.vertexAttribPointer(lp,2,gl.FLOAT,false,0,0);
var U={};['R','Z','T','B','P','W','L','Rp','O','Fs','Fv','Bg','Ca','Cb','Cc','Pt','Ac','Md','Bw','Gd','Sk','As','Vt','Dr','Fx','Ey','Sb','Dz','Rr','Pr','Av','Sv','Fn','Wp','Q','Qs','C','An','A','G','H','Bm','Pf','M1','M2','M3','Tl','Ts','Tn','Tr','Tz','Tg','Tv','Cl'].forEach(function(k){U[k]=gl.getUniformLocation(pr,k);});
return {U:U};
};
})();
