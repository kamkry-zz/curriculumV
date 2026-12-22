// Everything beyond the Milky Way photograph: stars in depth and four objects the
// camera passes while the page scrolls. Drawn additively over the photo; only the
// black hole writes alpha, because it hides what lies behind it.
precision highp float;
uniform vec2 uRes; uniform float uTime, uScroll, uDim; uniform vec2 uPtr;
const float PI=3.14159265;
float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float hash3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float noise(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
 return mix(mix(mix(hash3(i),hash3(i+vec3(1,0,0)),f.x),mix(hash3(i+vec3(0,1,0)),hash3(i+vec3(1,1,0)),f.x),f.y),
            mix(mix(hash3(i+vec3(0,0,1)),hash3(i+vec3(1,0,1)),f.x),mix(hash3(i+vec3(0,1,1)),hash3(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){return noise(p)*.55+noise(p*2.1+7.)*.3+noise(p*4.3+3.)*.15;}
float sq(float x){return x*x;}
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}

// Stars in depth: every layer comes closer as the camera moves.
vec3 stars(vec2 uv,float cam){
 vec3 c=vec3(0);
 for(int i=0;i<6;i++){
  float fi=float(i),d=fract(fi/6.+cam*.22+uTime*.0035);
  float zoom=mix(16.,1.6,d),fade=smoothstep(0.,.25,d)*smoothstep(1.,.8,d);
  vec2 g=(uv-uPtr*.05*d)*zoom+fi*37.3,id=floor(g),f=fract(g)-.5;
  float h=hash(id+fi*11.);
  if(h<.62)continue;
  vec2 o=(vec2(hash(id+3.1),hash(id+8.7))-.5)*.7;
  float r=length(f-o)/zoom*uRes.y,m=pow((h-.62)/.38,5.);
  float s=.55+1.5*m;
  float tw=.8+.2*sin(uTime*(1.+h*3.)+h*90.);
  float k=hash(id+21.);
  vec3 tint=k<.2?vec3(1.,.66,.45):k<.45?vec3(1.,.9,.74):k<.75?vec3(.95,.96,1.):vec3(.6,.75,1.);
  c+=tint*fade*tw*(exp(-r*r/(s*s))*(.4+m)+m*.16*exp(-r/(5.*s))*smoothstep(.5,.25,max(abs(f.x),abs(f.y))));
 }
 return c;
}
// Neutron star: blue synchrotron rings, sweeping violet beams, amber filaments.
vec4 pulsar(vec2 q,float j,vec2 view){
 vec3 acc=vec3(0);const int N=54;float dt=2.8/float(N);
 float spin=uTime*.55;
 vec3 ax=normalize(vec3(sin(spin)*.42,1.,cos(spin)*.42));
 for(int i=0;i<N;i++){
  vec3 p=vec3(q,-1.4+(float(i)+j)*dt);
  p.xy*=rot(-.38);p.yz*=rot(-.5+view.y);p.xz*=rot(view.x);
  float r=length(p),rc=length(p.xz);
  float w=.55+.45*sin(rc*30.-uTime*2.2+noise(p*5.)*2.4);
  float disc=exp(-p.y*p.y/(.0016+rc*rc*.006))*w*smoothstep(.09,.2,rc)*exp(-rc*2.5);
  acc+=vec3(.13,.4,1.)*disc*17.;
  acc+=vec3(.45,.85,1.)*exp(-sq((rc-.27)/.026)-p.y*p.y*700.)*6.;
  float h=dot(p,ax);float d=length(p-ax*h);float ah=abs(h);
  float wd=.022+ah*.045;
  float beam=exp(-d*d/(wd*wd))*exp(-ah*1.7)*smoothstep(1.35,.6,ah);
  acc+=mix(vec3(.75,.8,1.),vec3(.66,.22,1.),smoothstep(0.,.65,ah))*beam*17.;
  float shell=smoothstep(.45,.8,r)*smoothstep(1.3,.85,r);
  if(shell>.01){float n=fbm(p*3.4+vec3(0,uTime*.02,0));float fil=pow(max(1.-abs(n*2.-1.),1e-3),9.);
   acc+=mix(vec3(1.,.36,.16),vec3(.95,.2,.42),noise(p*2.+9.))*fil*shell*.62;
   acc+=vec3(.12,.2,.55)*shell*n*n*.5;}
 }
 acc*=dt;
 float r=length(q);
 acc+=vec3(.75,.88,1.)*(.0011/(r*r+.0005)+.012/(r+.05)*exp(-r*3.));
 return vec4(acc*smoothstep(1.4,1.,r),0.);
}
// Planetary nebula: ionised oxygen teal inside, hydrogen and nitrogen red outside.
vec4 nebula(vec2 q,float j,vec2 view){
 vec3 acc=vec3(0);const int N=40;float dt=2.8/float(N);
 for(int i=0;i<N;i++){
  vec3 p=vec3(q,-1.4+(float(i)+j)*dt);
  p.xy*=rot(.5+uTime*.015);p.yz*=rot(.42+view.y);p.xz*=rot(.32+view.x);
  vec3 e=p*vec3(1.02,.84,.8);float r=length(e);
  float n=fbm(p*2.8+3.);float rr=r+(n-.5)*.42;
  float waist=1.-.93*smoothstep(.12,.52,abs(p.z));
  float rim=exp(-sq((rr-.7)/.08))*waist;
  float mid=exp(-sq((rr-.57)/.08))*waist;
  float inn=smoothstep(.62,.1,rr);
  float ray=pow(max(noise(normalize(p)*9.),1e-3),3.);
  float halo=smoothstep(.7,.8,rr)*smoothstep(1.35,.8,r)*ray;
  acc+=vec3(1.,.16,.16)*rim*3.4*(.2+n*1.3)+vec3(1.,.62,.16)*mid*1.5*(.3+n)+vec3(.02,.62,.74)*inn*.7*(.25+1.4*n)
      +vec3(.85,.18,.4)*halo*1.1;
 }
 acc*=dt;float r=length(q);
 acc+=vec3(.8,.92,1.)*.00045/(r*r+.0003);
 return vec4(acc*smoothstep(1.4,1.05,r),0.);
}
float sparkle(vec2 p){float c=0.;for(int k=0;k<2;k++){float z=k==0?34.:61.;vec2 g=p*z+float(k)*9.,i=floor(g);float h=hash(i+3.);vec2 o=(vec2(hash(i+1.),hash(i+5.))-.5)*.5;float d=length(fract(g)-.5-o);c+=step(.45,h)*h*exp(-d*d*60.);}return c;}
// Tilted spiral: old amber stars in the bulge, young blue arms, pink birth regions.
vec4 galaxy(vec2 q,float j,vec2 view){
 vec3 ro=vec3(q,-3.),rd=vec3(0,0,1);
 float a=.86+view.y,b=.0;
 ro.xy*=rot(-.5);rd.xy*=rot(-.5);
 ro.yz*=rot(a);rd.yz*=rot(a);
 vec3 acc=vec3(0);
 for(int i=0;i<7;i++){
  float y=(float(i)-3.)*.02;float t=(y-ro.y)/rd.y;vec3 p=ro+rd*t;
  float r=length(p.xz);if(r>1.3)continue;
  float th=atan(p.z,p.x)+view.x+uTime*.012;
  float n=fbm(vec3(p.xz*rot(-uTime*.012)*7.,y*9.));
  float arm=.5+.5*cos(2.*th-7.5*log(r+.06)+(n-.5)*2.4);
  float arms=pow(max(arm,1e-3),3.2);
  float fall=exp(-r*3.)*smoothstep(1.25,.75,r);
  float slab=exp(-y*y/.0016);
  float dust=smoothstep(.35,.62,fbm(vec3(p.xz*8.,2.))*(.55+.7*pow(.5+.5*cos(2.*th-7.5*log(r+.06)+1.1),2.)));
  vec3 col=mix(vec3(1.,.74,.45),vec3(.42,.62,1.),smoothstep(.1,.55,r));
  float mid=i==3?1.:0.;float knots=mid*pow(max(fbm(vec3(p.xz*15.,4.)),1e-3),5.)*arms;
  acc+=(col*(arms*1.05+.2)*(.55+.9*n)*(1.-.8*dust)*fall+vec3(1.,.28,.5)*knots*smoothstep(1.,.3,r)*7.+vec3(.75,.86,1.)*mid*sparkle(p.xz)*arms*smoothstep(1.2,.3,r)*2.2)*slab*.72;
 }
 vec2 e=q*rot(.5);float br=length(e*vec2(1.,1.55));
 acc+=vec3(1.,.8,.55)*(.9*exp(-br*br*90.)+.32*exp(-br*9.));
 return vec4(acc,0.);
}
// Black hole: light is bent step by step, which lifts the far disc over the top.
vec4 hole(vec2 q,float j,vec2 view){
 vec3 p=vec3(q*7.6,-14.),v=vec3(0,0,1);
 float tilt=.17+view.y*.5;
 p.xy*=rot(.2);v.xy*=rot(.2);p.yz*=rot(-tilt);v.yz*=rot(-tilt);
 vec3 hv=cross(p,v);float h2=dot(hv,hv);
 vec3 acc=vec3(0);float tr=1.;float shadow=0.;
 p+=v*j*.12;
 for(int i=0;i<150;i++){
  float r=length(p);
  if(r<1.){shadow=1.;break;}
  if(r>16.)break;
  float dt=clamp(r*.07,.028,.55);
  vec3 a=-1.5*h2*p/pow(r,5.);
  v+=a*dt;vec3 np=p+v*dt;
  if(p.y*np.y<0.){
   vec3 c=mix(p,np,p.y/(p.y-np.y));float rc=length(c.xz);
   if(rc>2.5&&rc<7.2){
    float th=atan(c.z,c.x);float w=uTime*2.2/pow(rc,1.5);
    float n=fbm(vec3(rc*3.6,cos(th+w)*2.4,sin(th+w)*2.4));
    float band=.45+.85*n;
    float dens=smoothstep(2.5,3.,rc)*sq(smoothstep(7.2,3.,rc))*band;
    float dop=1.+.45*(-c.x/rc);
    vec3 col=mix(vec3(1.,.9,.74),vec3(1.,.4,.1),smoothstep(2.6,5.2,rc));
    col=mix(col,vec3(.62,.1,.14),smoothstep(5.,7.2,rc));
    acc+=tr*col*dens*dop*dop*1.35;tr*=1.-clamp(dens*.75,0.,.9);
   }
  }
  p=np;
 }
 float r=length(q);
 acc+=vec3(1.,.42,.16)*.05*exp(-r*2.4);
 return vec4(acc*smoothstep(1.4,1.,r),shadow*tr);
}
void main(){
 vec2 uv=(gl_FragCoord.xy-.5*uRes)/uRes.y;float asp=uRes.x/uRes.y;
 bool tall=asp<1.;
 float cam=uScroll*6.;
 float j=hash(gl_FragCoord.xy+fract(uTime)*0.);
 vec3 col=stars(uv,cam)*.9;float alpha=0.;
 for(int i=0;i<4;i++){
  int k=3-i;float fi=float(k),dz=fi*2.+1.-cam;
  if(dz<.16||dz>3.8)continue;
  vec2 at=k==0?vec2(.25,.1):k==1?vec2(.31,.03):k==2?vec2(.3,-.02):vec2(.27,.05);
  vec2 pos=tall?vec2(.12*(k==1?-1.:1.),k==0?.05:.12):vec2(at.x*asp,at.y);
  pos=pos/dz-uPtr*.07/dz+vec2(-.05,.1)*max(dz-1.,0.);
  float R=(tall?.27:k==0?.44:k==1?.36:k==2?.5:.44)/dz;
  vec2 q=(uv-pos)/R;if(dot(q,q)>1.96)continue;
  vec2 view=uPtr*vec2(.45,-.35)+vec2((1.-dz)*.35,0.);
  vec4 o=k==0?pulsar(q,j,view):k==1?nebula(q,j,view):k==2?galaxy(q,j,view):hole(q,j,view);
  float f=smoothstep(.16,.62,dz)*smoothstep(3.8,1.7,dz)/max(1.,dz*.8);
  col=col*(1.-o.a*f)+o.rgb*f;alpha=max(alpha,o.a*f);
 }
 col=1.-exp(-col*1.25);
 col+=(hash(gl_FragCoord.xy+1.7)-.5)/255.;
 gl_FragColor=vec4(max(col,0.)*uDim,alpha);
}
