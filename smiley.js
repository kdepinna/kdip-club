/* SMILEY MASTER RENDERER · the single source of truth for every Kdip smiley (Kyle, Dec 14 2026).
   Needs atlas.js (art). Used by the Talker page, custom animations and video export.
   Smiley.create().draw(ctx2d, state) — state fields: see DEFAULTS. */
(function(root){
const P={PEAK:1.6, FIRE_PEAK:1.3, LIFT_Z:0.36, PUFF:0.23, SPLAY:18, FACE_YOU:0.8, EDGE:13, EYE_GAP:26, LIFT:55, MOUTH_DROP:52, BPM:128, STROKE:26/470, RIM:0.4*26/470};
const POPS={default:0,star:1,heart:1,x:1,hypno:1,fire:1};
const SPECIAL=['star','heart','x','hypno','fire'];
const DEFAULTS={eyeL:'default',eyeR:'default',mouth:'logo',amtL:1,amtR:1,slide:0,rot:0,pulse:1,fxt:-1,yaw:0,pitch:0,roll:0,scale:0.62,px:0,py:0,bg:['#000000','#000000']};
const VS=`#version 300 es
in vec2 a; void main(){gl_Position=vec4(a,0.,1.);}`;
const FS=`#version 300 es
precision highp float;
uniform sampler2D atlas; uniform vec2 asize; uniform float S; uniform vec2 ctr; uniform float Rs; uniform mat3 Mi; uniform vec3 bg0,bg1;
// printed layers: 0 eyeL, 1 eyeR, 2 mouth, 3 tear
uniform vec4 lr[4], la[4]; uniform vec4 lt[4]; uniform vec2 lp[4];          // atlas rect, art rect, (kx,ky,tx,ty), pivot
// popped eyes
uniform int pon[2]; uniform int kind[2]; uniform vec4 pr[2], pa[2], cr[2], ca[2], hr[2], ha[2];
uniform vec4 pt[2]; uniform vec2 pp[2]; uniform vec4 pm[2]; uniform vec4 pbox[2]; uniform vec4 ib[2];  // (k,out,up,dmax) pivot (beat,sg,cx,cy) box ink-box
uniform float rot, heat; uniform int clearBg;        // 1 = see-through background (overlay)
uniform mat3 Q[2]; uniform vec3 Cp[2];        // head -> eye-local rotation and its pivot: popped eyes turn to face you
out vec4 o;
const float STROKE=${P.STROKE}, RIM=${P.RIM}, EDGE=${P.EDGE}.0;
vec3 tex(vec4 r, vec4 art, vec2 q){            // q in art px -> (ink sdf px, depth px, fill sdf px)
  vec2 u=q-art.xy; if(u.x<0.5||u.y<0.5||u.x>art.z-0.5||u.y>art.w-0.5) return vec3(-16.,0.,-16.);
  vec3 c=texture(atlas,(r.xy+u)/asize).rgb*255.;
  return vec3((c.r-128.)/8., c.g*80./255., (c.b-128.)/8.);
}
float layer(int i, vec2 q, float fw, float grow){
  if(la[i].z<1.) return 0.;
  vec2 src=lp[i]+(q-lt[i].zw-lp[i])/lt[i].xy; float k=min(lt[i].x,lt[i].y);
  float d=tex(lr[i],la[i],src).x; return d<=-15.9 ? 0. : clamp(0.5+(d*k+grow)/fw,0.,1.);
}
vec2 eyeSrc(int e, vec2 h){                    // head xy -> resting art px of this eye
  vec2 q=500.+h*470.;
  vec2 s=pp[e]+(q-pp[e]-vec2(pt[e].y,-pt[e].z))/pt[e].x;
  if(kind[e]==2){ float base=ib[e].y+ib[e].w, hg=ib[e].w, ph=e==0?0.:1.9, TAU=6.2831853;
    float up=clamp((base-s.y)/hg,0.,1.2);
    float wave=sin(TAU*(s.y/(hg*0.55)+heat*2.2)+ph)+0.45*sin(TAU*(s.y/(hg*0.29)+heat*3.6)+ph*2.);
    float lift=1.+0.07*up*sin(TAU*(heat*2.6+s.x/hg)+ph);
    s=vec2(s.x+hg*0.055*up*wave, base-(base-s.y)/lift); }
  return s;
}
// returns (ink sdf, depth, fill sdf) of the eye at art point s, star spin included
vec3 eyeTex(int e, vec2 s){
  if(kind[e]!=1) return tex(pr[e],pa[e],s);
  float c=cos(rot), n=sin(rot); vec2 d=s-pp[e]; vec2 rs=pp[e]+vec2(c*d.x+n*d.y,-n*d.x+c*d.y);
  vec3 a=tex(pr[e],pa[e],rs), core=tex(cr[e],ca[e],rs); float shrink=1.-0.22*smoothstep(0.,0.7,1.-cos(rot)); vec3 hl=tex(hr[e],ha[e],pp[e]+d/shrink);
  float ink=min(max(a.x,core.x), -min(hl.x,core.x));      // highlight stays put, top right
  return vec3(ink, max(a.y,core.y), max(a.z,core.z));
}
float zmid(int e, vec2 h){
  float beat=pm[e].x, sz=sqrt(1.-min(dot(h,h),0.88)); vec2 c=pm[e].zw; float szc=sqrt(1.-min(dot(c,c),0.88));
  float flt=0.85*beat, tilt=tan(radians(${P.SPLAY}.0*beat))*pm[e].y*(h.x-c.x);
  return mix(sz, szc+tilt, flt)+0.012+${P.LIFT_Z}*beat;
}
bool inside(int e, vec3 p){
  vec3 t=eyeTex(e,eyeSrc(e,p.xy)); float k=pt[e].x;
  if(t.z*k+EDGE<=0.) return false;
  float u=clamp(t.y*k/min(pt[e].w*k,80.),0.,1.);
  float th=${P.PUFF}*(0.45+0.55*pm[e].x)*sqrt(u*(2.-u));
  return abs(p.z-zmid(e,p.xy))<=th+0.004;
}
void main(){
  vec2 scr=vec2(gl_FragCoord.x, S-gl_FragCoord.y);
  vec2 xy=(scr-ctr)/Rs; float r=length(xy), px1=1./Rs;
  vec3 bg=mix(bg0,bg1,scr.y/S), col=bg; float zb=-9.;
  float rim=clamp((1.+RIM-r)/px1+0.5,0.,1.);
  if(rim>0.){
    float z=sqrt(max(0.,1.-r*r)); if(r<=1.+RIM) zb=z;
    vec3 h=Mi*vec3(xy,z); float ink=0.;
    if(h.z>0.){ vec2 q=500.+h.xy*470.; float fw=470./Rs/max(z,0.25);
      ink=max(max(layer(0,q,fw,0.),layer(1,q,fw,0.)),layer(2,q,fw,0.));
      if(la[3].z>0.){ ink*=1.-layer(3,q,fw,14.*lt[3].x); ink=max(ink,layer(3,q,fw,0.)); }
    }
    ink*=clamp((1.-STROKE-r)/px1+0.5,0.,1.);
    float face=1.-ink;
    float ring=clamp((r-(1.-STROKE))/px1+0.5,0.,1.)*clamp((1.-r)/px1+0.5,0.,1.);
    face=mix(face,0.,ring); face=mix(face,1.,clamp((r-1.)/px1+0.5,0.,1.));
    col=clearBg==1?vec3(face):mix(bg,vec3(face),rim);
  }
  float alpha=clearBg==1?rim:1.;
  for(int e=0;e<2;e++){
    if(pon[e]==0) continue;
    vec3 ro=Mi*vec3(xy,0.), rd=Mi*vec3(0.,0.,1.);
    ro=Q[e]*(ro-Cp[e])+Cp[e]; rd=Q[e]*rd;
    vec3 lo=vec3(pbox[e].xy,-0.3), hi=vec3(pbox[e].zw,1.95);
    vec3 d=rd; d=mix(d, vec3(1e-5), lessThan(abs(d),vec3(1e-5)));
    vec3 t1=(lo-ro)/d, t2=(hi-ro)/d, mn=min(t1,t2), mx=max(t1,t2);
    float near=max(max(mn.x,mn.y),mn.z), far=min(min(mx.x,mx.y),mx.z);
    if(far<=near) continue;
    float prev=far, hit=-99., dz=(far-near)/71.;
    for(int i=0;i<72;i++){ float s=far-dz*float(i); if(inside(e,ro+s*rd)){hit=s;break;} prev=s; }
    if(hit<-90.) continue;
    for(int i=0;i<6;i++){ float m=(hit+prev)*0.5; if(inside(e,ro+m*rd)) hit=m; else prev=m; }
    if(hit<=zb) continue;
    vec3 p=ro+hit*rd; vec3 t=eyeTex(e,eyeSrc(e,p.xy)); float k=pt[e].x, fw=470./Rs/0.8;
    float front=step(-0.02, p.z-zmid(e,p.xy));
    float ink=clamp(0.5+t.x*k/fw,0.,1.)*front;
    float turned=clamp((1.-Mi[2][2])*5.,0.,1.);                 // keyline + side shade only once the head turns
    float edge=t.z*k+EDGE; float key=(1.-smoothstep(9.,13.,edge))*turned;
    float shade=mix(1.,0.93,turned*(1.-front));
    col=vec3((1.-ink)*shade*(1.-key)); zb=hit; alpha=1.;
  }
  o=vec4(col,alpha);
}`;
const hex=c=>[1,3,5].map(i=>parseInt(c.slice(i,i+2),16)/255);
function matrix(yaw,pitch,roll){const d=Math.PI/180,y=yaw*d,p=pitch*d,r=roll*d;
  const Ry=[[Math.cos(y),0,Math.sin(y)],[0,1,0],[-Math.sin(y),0,Math.cos(y)]],Rx=[[1,0,0],[0,Math.cos(p),-Math.sin(p)],[0,Math.sin(p),Math.cos(p)]],Rz=[[Math.cos(r),-Math.sin(r),0],[Math.sin(r),Math.cos(r),0],[0,0,1]];
  const mul=(A,B)=>A.map(row=>[0,1,2].map(j=>row[0]*B[0][j]+row[1]*B[1][j]+row[2]*B[2][j]));return mul(mul(Rz,Ry),Rx).flat();}
function create(atlas, opts){
  atlas=atlas||root.SMILEY_ATLAS; opts=opts||{};
  const glc=document.createElement('canvas'); const gl=glc.getContext('webgl2',{antialias:false,preserveDrawingBuffer:true,premultipliedAlpha:false});
  if(!gl) throw new Error('WebGL2 is not available in this browser');
  const sh=(t,s)=>{const x=gl.createShader(t);gl.shaderSource(x,s);gl.compileShader(x);if(!gl.getShaderParameter(x,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(x));return x;};
  const pg=gl.createProgram();gl.attachShader(pg,sh(gl.VERTEX_SHADER,VS));gl.attachShader(pg,sh(gl.FRAGMENT_SHADER,FS));gl.linkProgram(pg);
  if(!gl.getProgramParameter(pg,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(pg));gl.useProgram(pg);
  const buf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
  const al=gl.getAttribLocation(pg,'a');gl.enableVertexAttribArray(al);gl.vertexAttribPointer(al,2,gl.FLOAT,false,0,0);
  const U={};const u=n=>U[n]!==undefined?U[n]:(U[n]=gl.getUniformLocation(pg,n));
  const tx=gl.createTexture();let ready=false;
  const img=new Image();
  const loaded=new Promise((res,rej)=>{img.onload=()=>{gl.bindTexture(gl.TEXTURE_2D,tx);gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL,gl.NONE);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB8,gl.RGB,gl.UNSIGNED_BYTE,img);
    for(const [k,v] of [[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v);
    ready=true;res();};img.onerror=rej;});
  img.src=atlas.png;
  const SP=atlas.sprites;

  function eyePlan(side,look,amt){                       // -> printed layer or popped eye
    const sg=side==='L'?1:-1, def=SP[side+'.default'];
    if(POPS[look]) return {pop:true,look};
    let name=look, kx=1, ky=1, piv=[0,0];
    if(look==='blink'){ if(amt<0.99){name='default';ky=Math.max(0.12,1-amt);const b=def.box;piv=[b[0]+b[2]/2,b[1]+b[3]*0.62];} else name='blinkline'; }
    else if(look==='arc'){const L=[0,0.33,0.66,1];let k=0;for(let i=1;i<4;i++)if(Math.abs(L[i]-amt)<Math.abs(L[k]-amt))k=i;name='arc'+k;}
    else if(look==='cry') name='sad';
    if(!SP[side+'.'+name]) name='default';
    return {pop:false,sprite:SP[side+'.'+name],kx,ky,tx:0,ty:0,piv};
  }
  function resolve(st){
    const s=Object.assign({},DEFAULTS,st);
    const beat=Math.max(0,Math.min(1,(s.pulse-1)/(P.PEAK-1)));
    return {s,beat};
  }
  function setLayer(i,L){
    if(!L){gl.uniform4f(u(`la[${i}]`),0,0,0,0);gl.uniform4f(u(`lr[${i}]`),0,0,0,0);gl.uniform4f(u(`lt[${i}]`),1,1,0,0);gl.uniform2f(u(`lp[${i}]`),0,0);return;}
    gl.uniform4fv(u(`lr[${i}]`),L.sprite.a);gl.uniform4fv(u(`la[${i}]`),L.sprite.art);gl.uniform4f(u(`lt[${i}]`),L.kx,L.ky,L.tx,L.ty);gl.uniform2fv(u(`lp[${i}]`),L.piv);
  }
  const wrap=a=>((a+180)%360+360)%360-180;
  const ease=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};
  function orient(e,cx,cy,lift,s){                        // pivot + how far this eye turns toward the camera
    const M=matrix(s.yaw,s.pitch,s.roll), cz=Math.sqrt(1-Math.min(cx*cx+cy*cy,0.88));
    const nz=M[6]*cx+M[7]*cy+M[8]*cz, b=P.FACE_YOU*Math.min(1,lift*2.5)*ease(-0.15,0.55,nz);
    const W=matrix(wrap(s.yaw)*(1-b), wrap(s.pitch)*(1-b), s.roll), R=[];
    for(let i=0;i<3;i++)for(let j=0;j<3;j++)R[i*3+j]=M[i]*W[j]+M[3+i]*W[3+j]+M[6+i]*W[6+j];   // M^T W
    gl.uniformMatrix3fv(u(`Q[${e}]`),false,R);
    gl.uniform3f(u(`Cp[${e}]`),cx,cy,cz+P.LIFT_Z*lift);
  }
  function setPop(e,side,look,amt,s,beat){
    const sg=side==='L'?1:-1, fire=look==='fire', star=look==='star';
    const base=SP[side+'.'+(star?'starbase':look)];
    const still=SP[side+'.'+look]; const b=still.box; const hx=b[0]+b[2]/2, hy=b[1]+b[3]/2;
    const fb=fire?Math.max(0,Math.min(1,(s.pulse-1)/(P.FIRE_PEAK-1))):beat;
    const lift=look==='default'?0:fb;                          // plain eyes never leave the face
    const k=(look==='default'?1:1+((fire?P.FIRE_PEAK:P.PEAK)-1)*lift)*(['star','heart','fire'].includes(look)?0.55+0.45*amt:1);
    const out=-sg*Math.max(0,(b[2]*k+P.EYE_GAP)/2-Math.abs(500-hx))*Math.min(1,lift*4);
    const up=P.LIFT*Math.max(0,k-1);
    gl.uniform1i(u(`pon[${e}]`),1);gl.uniform1i(u(`kind[${e}]`),star?1:fire?2:0);
    gl.uniform4fv(u(`pr[${e}]`),base.a);gl.uniform4fv(u(`pa[${e}]`),base.art);
    if(star){const c=SP[side+'.starcore'],h=SP[side+'.starhl'];gl.uniform4fv(u(`cr[${e}]`),c.a);gl.uniform4fv(u(`ca[${e}]`),c.art);gl.uniform4fv(u(`hr[${e}]`),h.a);gl.uniform4fv(u(`ha[${e}]`),h.art);}
    gl.uniform4f(u(`pt[${e}]`),k,out,up,base.dmax||80);gl.uniform2f(u(`pp[${e}]`),hx,hy);
    const grow=(fire?b[3]*0.14:0);
    const map=(x,y)=>[(hx+(x-hx)*k+out-500)/470,(hy+(y-hy)*k-up-500)/470];
    const A=base.art, lo=map(A[0]-grow,A[1]-grow*2), hi=map(A[0]+A[2]+grow,A[1]+A[3]+grow);
    gl.uniform4f(u(`pbox[${e}]`),lo[0],lo[1],hi[0],hi[1]);
    gl.uniform4f(u(`pm[${e}]`),lift,sg,(hx+out-500)/470,(hy-up-500)/470);
    gl.uniform4fv(u(`ib[${e}]`),b);
    orient(e,(hx+out-500)/470,(hy-up-500)/470,lift,s);
  }
  function mouthLayer(s,beat){
    const m=SP['m.'+s.mouth]||SP['m.logo'], name=SP['m.'+s.mouth]?s.mouth:'logo';
    const dl=atlas.drop[`L.${s.eyeL==='cry'?'sad':s.eyeL}.${name}`]||0, dr=atlas.drop[`R.${s.eyeR==='cry'?'sad':s.eyeR}.${name}`]||0;
    let dy=Math.max(dl,dr);
    const popping=SPECIAL.includes(s.eyeL)||SPECIAL.includes(s.eyeR);
    if(popping&&s.pulse>1) dy+=Math.max(0,Math.min(P.MOUTH_DROP*beat, 915-(m.box[1]+m.box[3]+dy)));
    return {sprite:m,kx:1,ky:1,tx:s.slide,ty:dy,piv:[0,0]};
  }
  function tearLayer(s){
    if(s.eyeL!=='cry'&&s.eyeR!=='cry') return null;
    const sp=SP['tear'], [x0,y0]=atlas.tear; let k=1,x=x0,y=y0;
    if(s.fxt>=0){const t=s.fxt-0.35; if(t<0) return null;
      if(t<0.2)k=0.35+0.65*t/0.2; else {const q=Math.min(1,(t-0.2)/0.75);k=1-Math.pow(q,2.4);x=x0+16*Math.sin(Math.PI*q*0.6);y=y0+(892-y0)*Math.pow(q,1.6);}
      if(k<0.05) return null;}
    return {sprite:sp,kx:k,ky:k,tx:x-x0,ty:y-y0,piv:[x0,y0]};
  }
  /* ss = supersampling; ctx.canvas size is the output size */
  function draw(ctx,state,ss){
    if(!ready) return false;
    const {s,beat}=resolve(state); const W=ctx.canvas.width; ss=ss||opts.ss||2; const S=Math.min(4096,Math.round(W*ss));
    if(glc.width!==S){glc.width=S;glc.height=S;}
    gl.viewport(0,0,S,S);gl.bindTexture(gl.TEXTURE_2D,tx);gl.uniform1i(u('atlas'),0);
    gl.uniform2f(u('asize'),atlas.w,atlas.h);gl.uniform1f(u('S'),S);
    gl.uniform2f(u('ctr'),S/2+s.px*S,S/2+s.py*S);gl.uniform1f(u('Rs'),s.scale*S/2/(1+P.RIM));
    gl.uniformMatrix3fv(u('Mi'),false,matrix(s.yaw,s.pitch,s.roll));
    gl.uniform1i(u('clearBg'),s.bg?0:1);if(s.bg){gl.uniform3fv(u('bg0'),hex(s.bg[0]));gl.uniform3fv(u('bg1'),hex(s.bg[1]));}
    gl.uniform1f(u('rot'),(s.rot||0)*Math.PI/180);gl.uniform1f(u('heat'),Math.max(0,s.fxt));
    [['L',s.eyeL,s.amtL],['R',s.eyeR,s.amtR]].forEach(([side,look,amt],e)=>{
      const plan=eyePlan(side,look,amt);
      if(plan.pop&&look!=='default'){setLayer(e,null);setPop(e,side,look,amt,s,beat);}
      else{gl.uniform1i(u(`pon[${e}]`),0);setLayer(e,plan.pop?{sprite:SP[side+'.default'],kx:1,ky:1,tx:0,ty:0,piv:[0,0]}:plan);}
    });
    setLayer(2,mouthLayer(s,beat));setLayer(3,tearLayer(s));
    gl.drawArrays(gl.TRIANGLES,0,3);
    ctx.clearRect(0,0,W,ctx.canvas.height);ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';ctx.drawImage(glc,0,0,W,ctx.canvas.height);
    return true;
  }
  return {draw,loaded,isReady:()=>ready};
}
root.Smiley={create,P,DEFAULTS,SPECIAL,
  LOOKS:['default','wide','arc','laugh','puppy','smug','annoyed','angry','sad','blink','star','heart','x','hypno','fire','cry'],
  MOUTHS:['logo','smileline','frown','crescent','grimace','clench','gasp','yell','uh','dash','flat','tongue','aww','ooh','kiss']};
})(window);
