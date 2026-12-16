/* SMILEY SOLVER · Live Link Face take -> per-frame looks. The rulebook (talker-trigger-rules.md) lives here.
   fromCSV(text) -> track · solve(track,{words,mouth,overrides}) -> {fps,frames,specials,state(i,bg)} */
(function(root){
const BPM=128, SPIN_S=0.9, HYS=0.08, EYE_HOLD=0.40, MOUTH_HOLD=0.07, SHUT_MIN=0.25, SHUT_ON=0.60, FAR_EYE_YAW=12, SLIDE_PX=45, PEAK=1.6, FIRE_PEAK=1.3;
const ANGER=['default','smug','annoyed','angry'], SAD=['default','sad'], SHUT_STEPS=[0,0.33,0.66,1];
const SPECIALS=[
 ['hypno',/^(w+h?o+a+h?|woah+)$/,0.3],
 ['star',/^(wo+w|holy|god|stars?|space|lift-?off|amaz(e|ed|es|ing))$/,1.2],
 ['heart',/^(love[sd]?|loving|lovely|sexy|sexier|cute(r|st)?|beautiful|kiss(es|ed|ing)?)$/,1.5],
 ['x',/^(dead|cut(s|ting)?|kill(s|ed|ing|er)?|sick|nasty)$/,1.2],
 ['cry',/^(cry|cried|cries|crying|sweat(s|ed|ing|y)?|tear(s|ed|ing)?|sad(ly|der|dest|ness)?)$/,1.4],
 ['fire',/^(hot(ter|test)?|heat(s|ed|ing)?|fuego|spicy|insane)$/,1.5]];
const DUR=Object.fromEntries(SPECIALS.map(s=>[s[0],s[2]]));
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
function pct(arr,p){const v=arr.filter(x=>!Number.isNaN(x)).sort((a,b)=>a-b);if(!v.length)return 0;const i=(v.length-1)*p/100,l=Math.floor(i);return v[l]+(v[Math.min(v.length-1,l+1)]-v[l])*(i-l);}
const fill=x=>{let last=0;return x.map(v=>Number.isNaN(v)?last:(last=v));};
function smooth(x,s){if(s<=0)return x.slice();const r=Math.floor(3*s),k=[];for(let i=-r;i<=r;i++)k.push(Math.exp(-0.5*(i/s)**2));const sum=k.reduce((a,b)=>a+b,0),n=x.length;
  return x.map((_,i)=>{let t=0;for(let j=-r;j<=r;j++)t+=x[clamp(i+j,0,n-1)]*k[j+r];return t/sum;});}
/* ---- Live Link Face CSV -> track (position/size stay centred unless a camera track gives cx/cy/size) */
function fromCSV(text){
  const rows=text.trim().split(/\r?\n/).map(r=>r.split(','));const H=rows[0];
  if(!H.includes('HeadYaw')||!H.includes('JawOpen'))throw new Error('This is not a Live Link Face take CSV (use the file ending in _cal.csv).');
  const tc=s=>{const [h,m,sec,f]=s.split(':');return +h*3600+ +m*60+ +sec+parseFloat(f)/60;};
  const R=rows.slice(1).filter(r=>r.length===H.length);const t0=tc(R[0][0]);
  const names=H.slice(2),lc=s=>s[0].toLowerCase()+s.slice(1),deg=180/Math.PI,ix=Object.fromEntries(H.map((h,i)=>[h,i]));
  const times=R.map(r=>{let t=tc(r[0])-t0;return t<-3600?t+86400:t;});
  const n=Math.round(times[times.length-1]*60)+1,frames=[];let j=0;
  for(let i=0;i<n;i++){const tv=i/60;while(j+1<times.length&&Math.abs(times[j+1]-tv)<=Math.abs(times[j]-tv))j++;
    if(Math.abs(times[j]-tv)>1.6/60){frames.push({found:false});continue;}
    const r=R[j],bs={};for(let k=0;k<52;k++)bs[lc(names[k])]=+r[k+2];
    frames.push({found:true,src:'llf',bs,yaw:-r[ix.HeadYaw]*deg,pitch:-r[ix.HeadPitch]*deg,roll:-r[ix.HeadRoll]*deg,cx:0.5,cy:0.5,size:0.4});}
  return {fps:60,frames};
}
function solve(T,opt){
  opt=opt||{};const fps=opt.fps||60,F=T.frames,sf=T.fps,N=Math.round(F.length/sf*fps);
  const src=i=>F[Math.min(F.length-1,Math.floor(i*sf/fps))];
  const found=[];for(let i=0;i<N;i++)found.push(!!src(i).found);
  for(let i=0;i<N;){if(found[i]){let j=i;while(j<N&&found[j])j++;if(i>0&&j<N&&j-i<8)for(let k=i;k<j;k++)found[k]=false;i=j;}else i++;}
  const raw=k=>found.map((f,i)=>f?(src(i).bs[k]||0):NaN);
  const rcache={};const R=k=>rcache[k]||(rcache[k]=raw(k));
  const gain=k=>{if(!/^(mouthFrown|mouthPress|cheekSquint)/.test(k))return 1;return clamp(0.5/Math.max(pct(fill(R(k)),99.5),1e-3),1,2);};
  const rr=(k,lo,hi,s=2)=>{const g=gain(k);return smooth(fill(R(k)).map(v=>clamp((v*g-lo)/(hi-lo),0,1)),s);};
  const avg=(a,b)=>a.map((v,i)=>(v+b[i])/2),mx=(a,b)=>a.map((v,i)=>Math.max(v,b[i]));
  const to=found.map((f,i)=>f?(src(i).bs.tongueOut||0):0);
  const ch={blinkL:rr('eyeBlinkLeft',0.35,0.80,1),blinkR:rr('eyeBlinkRight',0.35,0.80,1),wideL:rr('eyeWideLeft',0.30,0.80),wideR:rr('eyeWideRight',0.30,0.80),
    squintL:rr('eyeSquintLeft',0.30,0.80),squintR:rr('eyeSquintRight',0.30,0.80),browDownL:rr('browDownLeft',0.20,0.70),browDownR:rr('browDownRight',0.20,0.70),
    browInner:rr('browInnerUp',0.30,0.80),smile:avg(rr('mouthSmileLeft',0.25,0.75),rr('mouthSmileRight',0.25,0.75)),jaw:rr('jawOpen',0.30,0.70),
    pucker:mx(rr('mouthPucker',0.20,0.60),rr('mouthFunnel',0.25,0.65)),frown:avg(rr('mouthFrownLeft',0.10,0.50),rr('mouthFrownRight',0.10,0.50)),
    press:avg(rr('mouthPressLeft',0.20,0.60),rr('mouthPressRight',0.20,0.60)),stretch:avg(rr('mouthStretchLeft',0.25,0.65),rr('mouthStretchRight',0.25,0.65)),
    cheekL:rr('cheekSquintLeft',0.25,0.70),cheekR:rr('cheekSquintRight',0.25,0.70),
    lr:(()=>{const a=fill(R('mouthLeft')),b=fill(R('mouthRight')),c=fill(R('jawLeft')),d=fill(R('jawRight'));return smooth(a.map((v,i)=>clamp(2*(v-b[i])+(c[i]-d[i]),-1,1)),3);})(),
    tongue:smooth(to.map(v=>clamp((v-0.15)/0.45,0,1)),3),jawRaw:smooth(fill(R('jawOpen')),1)};
  /* head pose */
  const col=k=>found.map((f,i)=>f?src(i)[k]:NaN);const yaw=col('yaw'),pitch=col('pitch'),roll=col('roll'),size=col('size'),cx=col('cx'),cy=col('cy');
  const med=a=>pct(a,50),rest={size:med(size),cx:med(cx),cy:med(cy),pitch:med(pitch)};const home={yaw:0,pitch:rest.pitch,roll:0,size:rest.size,cx:rest.cx,cy:rest.cy};
  const arrs={yaw,pitch,roll,size,cx,cy};
  for(let i=0;i<N;){if(found[i]){i++;continue;}let j=i;while(j<N&&!found[j])j++;const g0=i,g1=j,L=g1-g0;i=j;
    const y0=g0>0?yaw[g0-1]:0,y1=g1<N?yaw[g1]:0,edge=g0>0&&g1<N;
    const full=edge&&Math.abs(y0)>35&&Math.abs(y1)>21&&Math.sign(y0)!==Math.sign(y1);
    const same=edge&&Math.abs(y0)>35&&Math.abs(y1)>17.5&&Math.sign(y0)===Math.sign(y1)&&L<2.5*fps;
    if(full||same){for(let k=0;k<L;k++){let u=(k+1)/(L+1);if(full){u=u*u*(3-2*u);yaw[g0+k]=y0+(y1+360*Math.sign(y0)-y0)*u;}else yaw[g0+k]=y0+(y1-y0)*u+(Math.sign(y0)*Math.max(105,Math.abs(y0)+35)-(y0+y1)/2)*Math.sin(Math.PI*u);}
        for(const n of ['pitch','roll','size','cx','cy']){const a=arrs[n],a0=a[g0-1],a1=a[g1];for(let k=0;k<L;k++){const u=(k+1)/(L+1);a[g0+k]=a0+(a1-a0)*u;}}
        if(full)for(let k=g1;k<N;k++)yaw[k]+=360*Math.sign(y0);}
    else{const ease=Math.floor(0.5*fps);for(const n in arrs){const a=arrs[n],a0=g0>0?a[g0-1]:home[n];for(let k=0;k<L;k++){let u=Math.min(1,(k+1)/Math.max(ease,1));u=u*u*(3-2*u);a[g0+k]=a0+(home[n]-a0)*u;}}}}
  const Y=smooth(yaw,3),Pt=smooth(pitch.map(v=>v-rest.pitch),3),Ro=smooth(roll,3);
  const spring=t=>{const k=260,d=18,dt=1/fps;let x=t[0],v=0;return t.map(g=>{v+=(k*(g-x)-d*v)*dt;x+=v*dt;return x;});};
  const scale=spring(smooth(size.map(s=>clamp(0.56*s/rest.size,0.30,0.95)),4)).map(s=>clamp(s,0.30,0.95));
  const room=i=>Math.max(0,(0.90-scale[i])/2);
  const px=spring(smooth(cx.map(c=>(c-rest.cx)*0.9),3)).map((v,i)=>clamp(v,-room(i),room(i)));
  const py=spring(smooth(cy.map(c=>(c-rest.cy)*0.9),3)).map((v,i)=>clamp(v,-room(i),room(i)));

  /* ---- looks (rulebook) */
  const sec=t=>Math.max(1,Math.round(t*fps));
  const vis=new Array(N).fill('X');if(opt.mouth)for(const c of opt.mouth.mouthCues)for(let i=Math.floor(c.start*fps);i<Math.min(N,Math.floor(c.end*fps));i++)vis[i]=c.value;
  const words=opt.words||null;
  function shutRuns(side){const b=ch['blink'+side],out=new Array(N).fill(false);for(let i=0;i<N;){if(b[i]>=SHUT_ON){let j=i;while(j<N&&b[j]>=SHUT_ON-HYS)j++;if(j-i>=sec(SHUT_MIN))out.fill(true,i,j);i=j;}else i++;}return out;}
  function eyeChannel(side){
    const g=(k,i)=>ch[k+side][i],shut=shutRuns(side),looks=[],amts=[],used=[];let cur='default',held=1e6;
    for(let i=0;i<N;i++){const smile=ch.smile[i],inner=ch.browInner[i],frown=ch.frown[i],wide=g('wide',i),brow=g('browDown',i),squint=g('squint',i),cheek=g('cheek',i),blink=g('blink',i);
      const over=(v,thr,look)=>{let bias=look===cur?-HYS:HYS;if(look!==cur){let n=0;for(let k=Math.max(0,used.length-sec(8));k<used.length;k++)if(used[k]===look)n++;if(n>sec(2.5))bias+=0.15;}return v>thr+bias;};
      const anger=Math.max(brow,squint*(1-smile));let want;
      if(shut[i])want='shut';
      else if(over(smile,0.7,'laugh')&&over(cheek,0.6,'laugh')&&blink>=0.3&&blink<=0.7)want='laugh';
      else if(over(inner,0.5,'sad')&&over(frown,0.3,'sad')&&smile<0.2)want='sad';
      else if(wide>0.6&&wide>anger+0.1)want=inner>0.5&&smile<0.3?'puppy':'wide';
      else if(over(anger,0.75,'angry'))want='angry';
      else if(over(anger,0.50,'annoyed'))want='annoyed';
      else if(over(anger,0.25,'smug'))want='smug';
      else if(over(wide,0.5,'puppy')&&over(inner,0.5,'puppy')&&smile<0.3)want='puppy';
      else if(over(wide,0.5,'wide'))want='wide';
      else want='default';
      const urgent=want==='shut'||cur==='shut'||(ANGER.indexOf(cur)>0&&(want==='wide'||want==='puppy'));
      if(want!==cur&&(urgent||held>=sec(EYE_HOLD))){cur=want;held=0;}
      held++;used.push(cur);
      if(cur==='shut'){const l=smile<0.2?0:smile<0.45?1:smile<=0.7?2:3;looks.push('arc');amts.push(SHUT_STEPS[l]);}
      else if(cur==='default'&&blink>0.25){looks.push('blink');amts.push(Math.round(Math.min(1,blink)*4)/4);}
      else{looks.push(cur);amts.push(1);}}
    return [looks,amts];
  }
  function transitions([looks,amts]){
    const out=looks.slice(),oa=amts.slice();
    for(let i=1;i<N;){const a=out[i-1],b=looks[i];
      if(a===b||a==='blink'||b==='blink'||a==='arc'||b==='arc'){i++;continue;}
      let seq=[];
      if(ANGER.includes(a)&&ANGER.includes(b)){const x=ANGER.indexOf(a),y=ANGER.indexOf(b),d=y>x?1:-1;for(let k=x+d;k!==y;k+=d)for(let n=0;n<sec(0.08);n++)seq.push([ANGER[k],1]);}
      else if((SAD.includes(a)&&SAD.includes(b))||(a!==b&&['sad','cry'].includes(a)&&['sad','cry'].includes(b)))seq=[];
      else{const c=sec(0.08),o=sec(0.12);for(let k=0;k<c;k++)seq.push(['blink',(k+1)/c]);for(let k=0;k<o;k++)seq.push(['blink',1-(k+1)/(o+1)]);}
      seq.forEach(([l,am],k)=>{if(i+k<N){out[i+k]=l;oa[i+k]=Math.round(am*4)/4;}});
      i+=Math.max(1,seq.length);}
    return [out,oa];
  }
  function silentMouth(i){const v=k=>ch[k][i],jaw=v('jaw'),puck=v('pucker'),smile=v('smile'),st=v('stretch'),brow=Math.max(v('browDownL'),v('browDownR'));
    if(v('tongue')>0.5)return 'tongue';if(jaw>0.6&&puck<0.4&&smile<0.4)return 'yell';if(jaw>0.55&&puck>=0.4)return 'aww';if(jaw>=0.3&&jaw<=0.6&&puck>0.4)return 'gasp';
    if(st>0.5&&jaw>=0.2&&jaw<=0.5)return 'grimace';if(st>0.5&&jaw<0.2)return 'clench';if(smile>0.7&&brow>0.4)return 'crescent';if(smile>0.55)return 'logo';if(smile>0.25)return 'smileline';
    if(v('frown')>0.4)return 'frown';if(puck>0.8&&jaw<0.1)return 'kiss';if(puck>0.4)return 'ooh';if(jaw>0.1&&jaw<0.25)return 'uh';if(v('press')>0.5&&brow>0.4)return 'flat';if(v('press')>0.5)return 'dash';return 'logo';}
  function mouthAt(i){let k=vis[i];if(words&&!words.some(w=>i/fps>=w.t0-0.1&&i/fps<=w.t1+0.1))k='X';
    if(k==='X'||ch.tongue[i]>0.5)return silentMouth(i);const jaw=ch.jaw[i],smile=ch.smile[i],r=ch.jawRaw[i];
    if(k==='A'){if(jaw>0.4||smile>0.55)return silentMouth(i);return r>0.15?'uh':'dash';}
    if(smile>0.55&&'BCDH'.includes(k))return 'logo';if(k==='D'&&r<0.1)return silentMouth(i);
    return {B:'uh',C:'gasp',D:'yell',E:'aww',F:'ooh',G:'dash',H:'gasp'}[k];}
  const mouths=[];{let cur='logo',held=1e6;for(let i=0;i<N;i++){const w=mouthAt(i);if(w!==cur&&held>=sec(MOUTH_HOLD)){cur=w;held=0;}held++;mouths.push(cur);}}
  const chan=[eyeChannel('L'),eyeChannel('R')];
  for(let i=0;i<N;i++){const y=((Y[i]+180)%360+360)%360-180;if(Math.abs(y)>FAR_EYE_YAW){const near=y>0?0:1,far=1-near;chan[far][0][i]=chan[near][0][i];chan[far][1][i]=chan[near][1][i];}}
  const specials=opt.specials||findSpecials(words||[]);
  const rot=new Array(N).fill(0),pulse=new Array(N).fill(1),fxt=new Array(N).fill(-1);
  applySpecials({fps,N,ch,manual:!!opt.specials},specials,chan,rot,pulse,fxt);
  const [eL,aL]=transitions(chan[0]),[eR,aR]=transitions(chan[1]);
  const mouth=mouths,slide=ch.lr.map(v=>Math.round(-v*SLIDE_PX/5)*5);
  const slots={eyeL:[eL,aL],eyeR:[eR,aR]};
  for(const line of (opt.overrides||'').split('\n')){const m=line.split('#')[0].match(/^\s*([\d.]+)\s*-\s*([\d.]+)\s*=\s*(.+)$/);if(!m)continue;
    for(const part of m[3].split(',')){const [slot,look]=part.split(':').map(x=>x.trim());
      for(let i=Math.floor(m[1]*fps);i<Math.min(N,Math.floor(m[2]*fps));i++){if(slot==='mouth'){mouth[i]=look;continue;}for(const s of slot==='eyes'?['eyeL','eyeR']:[slot])if(slots[s]){slots[s][0][i]=look;slots[s][1][i]=1;}}}}
  const trk={cx:smooth(cx,4),cy:smooth(cy,4),size:smooth(size,8)};
  return {fps,frames:N,specials,trk,eyeL:eL,eyeR:eR,amtL:aL,amtR:aR,mouth,slide,rot,pulse,fxt,yaw:Y,
    state(i,bg){i=clamp(Math.floor(i),0,N-1);return {eyeL:eL[i],eyeR:eR[i],amtL:aL[i],amtR:aR[i],mouth:mouth[i],slide:slide[i],rot:rot[i],pulse:pulse[i],fxt:fxt[i],
      yaw:Y[i],pitch:-Pt[i],roll:-Ro[i],scale:scale[i],px:px[i],py:py[i],bg:bg||['#000000','#000000']};}};
}
function findSpecials(words){
  const clean=words.map(w=>w.w.toLowerCase().replace(/[^a-z'-]/g,'')),hits=[];
  words.forEach((w,n)=>{const c=clean[n];let look=SPECIALS.find(s=>s[1].test(c));look=look?[look[0],look[2]]:null;
    if(c==='keep'&&clean[n+1]==='going')look=['fire',1.5];if(!look)return;const [k,d]=look,end=k==='hypno'?w.t1+d:Math.max(w.t0+d,w.t1),last=hits[hits.length-1];
    if(last&&w.t0<last[1]&&last[2]===k){last[1]=Math.max(last[1],end);return;}
    if(last&&w.t0-last[0]<0.5)hits.pop();else if(last)last[1]=Math.min(last[1],w.t0);
    hits.push([w.t0,end,k]);});
  return hits;
}
/* animation values of one special at t seconds after it starts */
function beatOf(look,t){const beat=0.5-0.5*Math.cos(2*Math.PI*t*BPM/60);
  const pulse=look==='cry'?1:Math.round((1+((look==='fire'?FIRE_PEAK:PEAK)-1)*beat)*1000)/1000;
  let rot=0;if(look==='star'&&t<SPIN_S){const u=t/SPIN_S;rot=Math.round(360*u*u*(3-2*u))%360;}
  return {pulse,rot,fxt:t};}
const wholeBeats=(look,d)=>look==='cry'?d:Math.max(1,Math.round(d*BPM/60))*60/BPM;
function applySpecials({fps,N,ch,manual},hits,chan,rot,pulse,fxt){
  for(let [t0,t1,k] of hits){t1=t0+wholeBeats(k,t1-t0);const a=Math.floor(t0*fps),b=Math.min(N,Math.floor(t1*fps));if(a>=N||b<=a)continue;
    if(!manual&&k==='hypno'&&Math.max(...ch.wideL.slice(a,b),...ch.wideR.slice(a,b))<=0.5)continue;
    if(!manual&&k==='heart'&&Math.min(ch.blinkL[a],ch.blinkR[a])>=SHUT_ON)continue;
    for(let i=a;i<b;i++){const t=(i-a)/fps,v=beatOf(k,t);pulse[i]=v.pulse;rot[i]=v.rot;fxt[i]=t;
      chan.forEach(([looks,amts],s)=>{const open=1-ch['blink'+'LR'[s]][i];
        if(k==='cry'){looks[i]=t<0.35?'sad':'cry';amts[i]=1;return;}
        looks[i]=k;amts[i]=Math.round((['star','fire','heart'].includes(k)?Math.max(0,open):1)*10)/10;});}}
}
root.SmileySolver={fromCSV,solve,findSpecials,beatOf,wholeBeats,DUR,BPM};
})(typeof window!=='undefined'?window:globalThis);
