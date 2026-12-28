// The living city outside the windows: towers with rooms you can see into, traffic, trains, boats, air lanes, birds, a drifting sky,
// and one big screen on a neighbouring tower that shows how the office is doing. Everything is made here, nothing is downloaded.
import { FULL } from '../engine/gl.js';
import { rng } from '../engine/math.js';
import { summary, everyone, STATES } from './status.js';
import { CAST, ORDER } from './cast.js';

const DOWN = 230, AX = 12, SZ = -7.5, PX = 104, PZ = 96, AVE = 13, STR = 9;          // office height, one avenue and one street, block size, half road widths
const CH = 25.3*Math.PI/180, cc = Math.cos(CH), cs = Math.sin(CH);                    // the channel runs from the tower towards the sunset
const bank = (x, z) => { const u = x*cc-z*cs, v = -x*cs-z*cc; return [Math.abs(v+70*Math.sin(u/420)), u, 105+u*.05]; };

const SKY = `const vec3 SD=vec3(.79420,.26804,-.54601);uniform float time;
uint hu(uint x){x^=x>>16;x*=0x7feb352du;x^=x>>15;x*=0x846ca68bu;x^=x>>16;return x;}
float hs(ivec3 p){return float(hu(uint(p.x)*73856093u^hu(uint(p.y)*19349663u^hu(uint(p.z)*83492791u+77u)))>>8)/16777216.;}
float vn(vec2 p){ivec2 i=ivec2(floor(p));vec2 f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hs(ivec3(i,3)),hs(ivec3(i+ivec2(1,0),3)),f.x),mix(hs(ivec3(i+ivec2(0,1),3)),hs(ivec3(i+ivec2(1,1),3)),f.x),f.y);}
vec3 air(vec3 d){float s=max(dot(d,SD),0.),e=max(d.y,0.),z=dot(normalize(d.xz+1e-5),normalize(SD.xz))*.5+.5;
vec3 hz=mix(vec3(.27,.185,.21),vec3(1.55,.74,.36),pow(z,5.)),zn=mix(vec3(.040,.060,.125),vec3(.105,.105,.165),z);
return mix(zn,hz,exp(-e*mix(5.,3.3,z)))+vec3(1.,.50,.20)*(pow(s,8.)*.32+pow(s,70.)*1.1);}`;

const SKY_FS = `${SKY}uniform mat4 ivp;uniform vec3 eye;in vec2 uv;out vec4 o;
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*vn(p);p=mat2(1.6,1.2,-1.2,1.6)*p+7.3;a*=.5;}return s/.94;}
void main(){vec4 a=ivp*vec4(uv*2.-1.,1.,1.);vec3 d=normalize(a.xyz/a.w-eye),c=air(d);float s=dot(d,SD),z=dot(normalize(d.xz+1e-5),normalize(SD.xz))*.5+.5;
if(d.y>.004){vec2 p=d.xz/(d.y+.10)*1.25;p=vec2(p.x*.55-p.y*.83,(p.x*.83+p.y*.55)*2.1)+vec2(time*.006,time*.002);float n=fbm(p+fbm(p*.7+3.)*.9),k=smoothstep(.44,.74,n)*smoothstep(.0,.16,d.y);
vec3 lit=mix(vec3(.115,.095,.135),vec3(2.1,.86,.42),pow(z,3.5)*(1.-.6*smoothstep(.5,.85,n)));c=mix(c,lit,k*.72);
float w=smoothstep(.55,.9,vn(p*vec2(3.1,.8)+11.)*.6+n*.5);c+=vec3(.9,.42,.22)*w*.16*pow(z,2.)*smoothstep(.05,.3,d.y);c+=(1.-k)*smoothstep(.99955,.99985,s)*vec3(26.,14.,6.);}
o=vec4(c,1.);}`;

const VS = `layout(location=0) in vec3 aP;layout(location=1) in vec3 aN;layout(location=2) in vec2 aU;
layout(location=4) in vec4 i0;layout(location=5) in vec4 i1;layout(location=6) in vec4 i2;layout(location=7) in vec4 i3;uniform mat4 vp;out vec3 P,N;out vec2 U,Q;flat out vec4 K;flat out vec3 C;flat out vec4 W;
void main(){float t=1.-(1.-i1.w)*aP.y,a=i1.z+i2.w*aP.y,c=cos(a),s=sin(a);vec3 p=vec3(aP.x*i1.x*t,aP.y*i0.w,aP.z*i1.y*t),n=aN;
P=vec3(i0.x+c*p.x+s*p.z,i0.z+p.y-${DOWN}.,i0.y-s*p.x+c*p.z);N=vec3(c*n.x+s*n.z,n.y,-s*n.x+c*n.z);
float w=aU.y<.5?i1.x*2.:aU.y<1.5?i1.y*2.:3.14159*(i1.x+i1.y);U=vec2((aU.x*.5+.5)*w,i0.z+p.y);Q=aN.y>.5?vec2(p.x,p.z):vec2(aU.x,aP.y);K=vec4(i2.xyz,i3.w);C=i3.rgb;W=vec4(w,i0.z,i0.w,min(i1.x,i1.y));
vec4 q=vp*vec4(P,1.);gl_Position=vec4(q.xy,1.0100503*q.w-60.3015,q.w);}`;          // same picture as the room, with its own near (30 m) and far (6 km)

const FS = `${SKY}uniform vec3 eye;uniform float lite;uniform sampler2D board;in vec3 P,N;in vec2 U,Q;flat in vec4 K;flat in vec3 C;flat in vec4 W;out vec4 o;
float pulse(float x,float a,float b,float w){w=max(w,1e-3);vec2 e=vec2(x-w*.5,x+w*.5),f=floor(e)*(b-a)+clamp(fract(e)-a,0.,b-a);return (f.y-f.x)/w;}
float on(ivec3 k,float lit){float r=hs(k+ivec3(0,0,5)),x=time/(18.+80.*hs(k+ivec3(9,1,2)))+r*9.;int n=int(floor(x));return mix(step(hs(k+ivec3(0,0,n*31+40)),lit),step(hs(k+ivec3(0,0,n*31+71)),lit),smoothstep(.992,1.,fract(x)));}
vec3 tint(float h){return h<.80?mix(vec3(1.,.47,.17),vec3(1.,.68,.38),h*1.25):h<.96?vec3(.62,.76,.95):vec3(.22,.62,.62);}
vec3 haze(vec3 c){vec3 r=P-eye;float D=length(r),y=max(P.y+${DOWN}.,0.);r/=D;float f=1.-exp(-D*.00040*(.55+1.3*exp(-y/110.)));vec3 h=air(normalize(vec3(r.x,max(r.y,.02)+.02,r.z)));return mix(c,h*mix(.50,.86,smoothstep(0.,260.,y)),f);}
// somebody's room behind the window: walls, ceiling light, a desk, now and then a person
vec3 room(vec2 f,vec3 r,vec2 s,ivec3 k,vec3 l){vec3 b=vec3(s,5.5),p=vec3(f*s,0.),t=(step(vec3(0.),r)*b-p)/(r+vec3(1e-4));float m=min(t.x,min(t.y,t.z));vec3 q=p+r*m;float h=hs(k),v=.42+.2*h;
if(m==t.y)v=r.y>0.?.75+2.6*step(abs(fract(q.x/2.6)-.5),.18)*step(abs(q.z-2.6),1.1):.20;else if(m==t.z){v=.62+.22*h;v*=1.-.55*step(abs(q.x/s.x-.3-.4*h),.10)*step(q.y,2.2);v+=.5*step(abs(q.x/s.x-.8+.5*h),.07)*step(abs(q.y-1.7),.35);}
v*=1.-.06*q.z;vec3 g=p+r*(1.9/r.z);v*=1.-.7*step(g.y,.78)*step(abs(g.x/s.x-.5),.36)*step(.25,h);
float e=hs(k+ivec3(3,3,3));if(e>.52){g=p+r*((1.1+1.6*h)/r.z);float x=g.x-s.x*(.2+.6*h)-.5*sin(time*.23+e*40.)*step(.8,e);float d=min(length(vec2(x,max(abs(g.y-.75)-.55,0.)))-.24,length(vec2(x,g.y-1.62))-.14);v*=1.-.88*smoothstep(.05,-.03,d);}return l*v;}
// a road: s = metres along it and metres from its middle. h = half width. Cars, lamps, crossings and people, all drawn by rule
vec3 road(vec2 s,float h,int id,float w,float toMe){float ax=abs(s.y),ln=3.3,n=floor((h-3.2)/ln),ed=n*ln;vec3 c=vec3(.030,.030,.034);
if(ax>ed){c=vec3(.075,.068,.062);if(w<1.&&lite<.5){float side=s.y>0.?1.:-1.;for(int i=0;i<2;i++){float sp=i==0?1.2:-1.4,x=s.x-sp*time,j=floor(x/4.5),r=hs(ivec3(int(j),id*8+i+int(side)*2,51));vec2 q=vec2(x-(j+.2+.6*r)*4.5,ax-ed-.8-float(i)*1.2);c=mix(c,vec3(.012)+vec3(.05,.03,.03)*r,step(r,.55)*smoothstep(.42+w*.3,.2,length(q))*(1.-w));}}}
else{c+=.10*(1.-smoothstep(.0,.8,w))*smoothstep(.14+w,.07,abs(abs(fract(s.y/ln+.5)-.5)*ln))*step(fract(s.x/7.),.45)*step(.2,ax);
c+=.10*(1.-smoothstep(.3,1.4,w))*step(abs(abs(mod(s.x+W.x,1.)-.5)-0.),-1.);}
float lx=mod(s.x,26.)-13.,ly=ax-ed-1.;c+=vec3(1.,.56,.24)*(.17*exp(-(lx*lx+ly*ly)/46.)+3.2*smoothstep(.5+w*.5,.0,length(vec2(lx,ly)))*min(1.,.5/(.5+w*.5)));
if(ax<ed){float li=floor(s.y/ln),dr=li<0.?1.:-1.,v=8.5+6.*hs(ivec3(int(li),id,1)),sp=15.,x=s.x-dr*v*time,j=floor(x/sp);ivec3 k=ivec3(int(j),int(li)+20,id);float r=hs(k),r2=hs(k+ivec3(0,0,90)),den=.40+.32*hs(ivec3(int(li),id,2));
float far=smoothstep(3.,8.,w),face=clamp(toMe*dr*.5+.5,0.,1.);vec3 wh=vec3(1.,.86,.66),rd=vec3(1.,.07,.03);vec3 near=vec3(0.);
if(r<den&&far<1.){float a=(x-(j+.5+.42*(r2-.5))*sp)*dr,y=s.y-(li+.5)*ln,g=max(.30,w*.62),e=pow(.30/g,1.25);
float bd=smoothstep(w,-w,abs(a)-2.2)*smoothstep(w,-w,abs(y)-.9);vec3 pt=r2<.35?vec3(.02):r2<.6?vec3(.20):r2<.8?vec3(.09,.10,.13):vec3(.16,.045,.03);c=mix(c,pt*(.35+.4*step(abs(a+.2),1.1)),bd);
float hy=abs(y)-.62;near+=wh*9.*e*(.35+.65*face)*exp(-(pow(a-2.1,2.)+hy*hy)/(g*g));near+=rd*6.*e*(1.05-.75*face)*exp(-(pow(a+2.2,2.)+hy*hy)/(g*g));
float b=a-2.2;near+=wh*.30*step(0.,b)*exp(-b/6.)*smoothstep(1.7+b*.10,.3,abs(y))*smoothstep(0.,1.5,(.5-abs(fract(x/sp)-.5))*sp);}
c+=mix(near,(wh*(.10+.85*face*face)+rd*.75*(1.-face))*den*.55,far);}return c;}
vec3 ground(vec3 rd,float D){vec3 q=P;vec2 px=dFdx(P.xz),py=dFdy(P.xz);float w=max(length(px),length(py));vec2 g=vec2(mod(q.x-${AX}.+${PX/2}.,${PX}.)-${PX/2}.,mod(q.z-(${SZ})+${PZ/2}.,${PZ}.)-${PZ/2}.);ivec2 id=ivec2(floor((q.x-${AX}.)/${PX}.+.5),floor((q.z-(${SZ}))/${PZ}.+.5));
float u=q.x*${cc.toFixed(5)}-q.z*${cs.toFixed(5)},v=abs(-q.x*${cs.toFixed(5)}-q.z*${cc.toFixed(5)}+70.*sin(u/420.)),hw=105.+u*.05,sh=hw-v;vec2 to=normalize(eye.xz-q.xz);
if(sh>0.&&u>-100.){float fl=1./(1.+w*.5);vec2 r=vec2(vn(q.xz*.22+time*vec2(.5,.3))-.5,vn(q.zx*.27-time*vec2(.4,.45))-.5)+.5*vec2(vn(q.xz*.9-time*.8)-.5,vn(q.zx*.8+time*.9)-.5);vec3 n=normalize(vec3(r.x*.20*fl+.02*(vn(q.xz*.02+time*.05)-.5),1.,r.y*.20*fl)),m=reflect(rd,n);m.y=abs(m.y);float f=.03+.97*pow(1.-max(dot(-rd,n),0.),5.);
vec3 c=vec3(.010,.016,.022)+air(m)*f*mix(.30,1.,smoothstep(0.,70.,sh)*smoothstep(-.02,.10,m.y));c+=vec3(1.,.55,.24)*22.*pow(max(dot(m,SD),0.),240.)*f*4.;
float st=vn(vec2(dot(q.xz,vec2(-to.y,to.x))*.16,3.))*vn(vec2(dot(q.xz,vec2(-to.y,to.x))*.7,9.));c+=tint(hs(ivec3(floor(dot(q.xz,vec2(-to.y,to.x))*.12),1,8)))*st*st*1.9*exp(-sh/34.)*(.55+.9*vn(vec2(dot(q.xz,to)*.5-time*.8,q.x*.3)));
float e=mod(u,24.)-12.;c=mix(c,vec3(.09,.08,.075),smoothstep(3.,2.,sh));c+=vec3(1.,.6,.3)*3.*exp(-(e*e+pow(sh-3.,2.))/max(.5,w*w))*min(1.,.7/max(w,.5));return c;}
float ax=abs(g.x),az=abs(g.y);if(az<${STR}.)return road(vec2(q.x,g.y),${STR}.,id.y*2+301,w,to.x);
if(ax<${AVE}.)return vec3(.028);                                                           // the avenue itself runs on its deck above this
vec2 b=vec2(ax-${AVE}.,az-${STR}.);float e=min(min(b.x,b.y),min(${PX/2}.-ax,99.));float tr=smoothstep(.52,.62,vn(q.xz*.16+5.))*smoothstep(.35,.7,vn(q.xz*.021));vec3 c=mix(vec3(.050,.046,.044),vec3(.020,.034,.018)*(.7+.8*vn(q.xz*.6)),tr);
float l=length(fract(q.xz/17.)-.5)*17.;c+=vec3(1.,.58,.27)*(.16*exp(-l*l/22.)+1.6*exp(-l*l/max(.12,w*w))*min(1.,.35/max(w,.35)));return c;}

void main(){vec3 n=normalize(N),r=P-eye;float D=length(r);vec3 rd=r/D;float y=P.y+${DOWN}.;int ty=int(K.x+.5);float seed=K.y;
if(ty==9){o=vec4(haze(ground(rd,D)),1.);return;}
if(ty==8){vec3 c;if(n.y>.5){float w=max(length(dFdx(P.xz)),length(dFdy(P.xz)));bool al=W.w>=12.9;c=road(vec2(-P.z,P.x-C.x),${AVE}.,int(seed),w,-normalize(eye.xz-P.xz).y);}else c=vec3(.05,.047,.045)*(.5+.5*n.y)+vec3(1.,.55,.25)*.05;o=vec4(haze(c),1.);return;}
float sh=smoothstep(50.,125.,y+34.*(seed-.5)),nl=max(dot(n,SD),0.);vec3 sun=vec3(1.,.50,.22)*2.5*nl*sh,amb=mix(vec3(.105,.095,.125),air(normalize(vec3(n.x,.55,n.z)))*.62,.65)*mix(.22,1.,smoothstep(0.,150.,y))*(.62+.38*n.y+.2*max(dot(n.xz,normalize(SD.xz)),0.));
vec3 glow=vec3(1.,.52,.22)*.42*exp(-y/11.);
if(ty==7){vec2 q=vec2(Q.x*.5+.5,1.-Q.y);vec3 c;if(n.y>.5||W.x<2.)c=vec3(.02);else if(seed<0.)c=pow(texture(board,q).rgb,vec3(2.2))*2.3;else{vec2 f=vec2(Q.x*W.x*.5,Q.y*W.z);float t=time*.10+seed*50.;int m=int(floor(t));vec3 a=tint(hs(ivec3(m,int(seed*999.),1))),b=tint(hs(ivec3(m,int(seed*999.),2)));float s=hs(ivec3(m,int(seed*999.),3));
float v=s<.34?smoothstep(-.1,.1,sin(f.y*.5+f.x*.25+time*.7)):s<.67?smoothstep(.1,-.1,abs(length(f-vec2(0.,W.z*.5))-mod(time*2.4,W.z*.8))-.9):pulse(f.y*.28-time*.25,.1,.62,fwidth(f.y)*.28)*step(abs(f.x),W.x*(.2+.25*hs(ivec3(int(floor(f.y*.28-time*.25)),m,4))));c=mix(b*.10,a*1.5,v)*(.25+.75*smoothstep(0.,.05,fract(t))*smoothstep(1.,.95,fract(t)));}
o=vec4(haze(c),1.);return;}
if(ty==6){float wn=step(n.y,.5)*pulse(U.x/1.6,.14,.86,fwidth(U.x)/1.6)*smoothstep(.36,.42,Q.y)*smoothstep(.86,.80,Q.y);vec3 c=C*(sun*.32+amb+glow)+air(reflect(rd,n))*.10;c=mix(c,tint(seed)*K.z,wn);o=vec4(haze(c),1.);return;}
if(ty==5||n.y>.5){vec3 c=C;if(ty!=5){float e=W.w-max(abs(Q.x),abs(Q.y))*1.;vec2 f=Q*.5;c=vec3(.085,.080,.078)*(.75+.5*vn(Q*.35+seed*40.));c=mix(c,vec3(.05),step(e,.7));if(seed>.90&&W.w>9.){float d=length(Q);c=mix(c,vec3(.32,.30,.27),smoothstep(.25,.0,abs(d-6.2)-.25)+step(abs(abs(Q.x)-1.5),.3)*step(abs(Q.y),2.6)+step(abs(Q.y),.3)*step(abs(Q.x),1.5));}
else if(seed>.80&&W.w>9.){vec2 b=abs(Q-vec2(2.,1.))-vec2(5.,2.6);c=mix(c,vec3(.03,.34,.38)*2.2*(.8+.5*vn(Q*1.2+time*.7)),step(max(b.x,b.y),0.));}else if(seed>.66)c=mix(c,vec3(.030,.052,.024),smoothstep(.45,.6,vn(Q*.3+seed*9.))*step(1.5,e));}
c=c*(sun*.32*3.1+amb*1.3+glow);if(ty!=5&&K.w>.5&&K.w<4.)c+=.0;o=vec4(haze(c),1.);return;}
// ---- a facade
float bay=ty==0?1.9:ty==1?3.3:ty==2?4.6:ty==3?1.5:5.2,fl=ty==4?3.1:3.8,nb=max(1.,floor(W.x/bay+.5)),cu=U.x/W.x*nb,cv=U.y/fl;vec2 ux=vec2(dFdx(U.x),dFdy(U.x)),uy=vec2(dFdx(U.y),dFdy(U.y));float wu=length(ux)*nb/W.x,wv=length(uy)/fl;
vec4 wi=ty==0?vec4(.04,.96,.10,.95):ty==1?vec4(.26,.74,.22,.80):ty==2?vec4(.0,1.,.34,.84):ty==3?vec4(.20,.92,.06,.96):vec4(.10,.90,.12,.80);
float mk=(ty==2?1.:pulse(cu,wi.x,wi.y,wu))*pulse(cv,wi.z,wi.w,wv);ivec2 ce=ivec2(floor(vec2(cu,cv)));int sd=int(seed*9999.);
float top=W.y+W.z-U.y;vec3 wall=C*(.9+.2*vn(vec2(U.x*.4,U.y*.05)+seed*77.));if(ty==4)wall*=1.-.45*pulse(cv,.0,.12,wv);if(ty==3)wall*=1.15;wall*=1.-.35*smoothstep(1.2,.6,top);
vec3 c=wall*(sun*.32*3.1+amb+glow);
// glass: every pane leans a little differently, so the sunset breaks up over it
float pt=hs(ivec3(ce,sd+7)),pn=1.-smoothstep(.4,1.2,max(wu,wv));vec3 gn=normalize(n+(vec3(pt,hs(ivec3(ce,sd+8)),hs(ivec3(ce,sd+9)))-.5)*.030*pn),m=reflect(rd,gn);float nv=max(dot(-rd,gn),0.),F=(ty==0||ty==3?.20:.08)+.75*pow(1.-nv,5.);
vec3 rf=air(vec3(m.x,abs(m.y),m.z))*mix(.30,1.,smoothstep(-.10,.16,m.y+.25*(seed-.5)));rf+=vec3(1.,.52,.22)*min(30.*pow(max(dot(m,SD),0.),ty==0?420.:160.),14.)*sh;
vec3 gl=mix(vec3(.010,.014,.018),C*.12,.4)*(amb*2.+.2)+rf*F;
// light behind the glass; where windows get smaller than a pixel, groups of them share one value
float lit=K.z,big=max(wu,wv)*1.3,lv=max(log2(max(big,1.)),0.),L=floor(lv);float fo=hs(ivec3(ce.y,sd,12));float la=fo<.05?.75:fo>.85?.03:lit;vec3 li;
if(lv<=0.){int gw=ty==0||ty==3?3:1;ivec3 k=ivec3(int(floor(float(ce.x)/float(gw))),ce.y,sd);float a=on(k,la);vec3 tc=tint(hs(k+ivec3(5,0,0)))*(.35+1.25*pow(hs(k+ivec3(6,0,0)),1.6));if(hs(k+ivec3(8,0,0))>.965)tc=vec3(.35,.55,1.)*(.5+.5*vn(vec2(time*5.,float(ce.x))));
float cl=(1.-smoothstep(.10,.26,max(wu,wv)))*(1.-lite);li=tc*.62;if(cl>0.){vec3 T=normalize(cross(vec3(0.,1.,0.),n));vec3 q=vec3(dot(rd,T),rd.y,-dot(rd,n));vec2 f=vec2((float(((ce.x%gw)+gw)%gw)+fract(cu))/float(gw),fract(cv));li=mix(li,room(f,q,vec2(W.x/nb*float(gw),fl),k,tc)*1.15,cl);}li*=a;}
else{float f=fract(lv);vec3 s=vec3(0.);for(int i=0;i<2;i++){float z=exp2(L+float(i));ivec3 k=ivec3(floor(vec2(cu,cv)/z),sd+50+int(L)+i);float h=hs(k),am=1.7/(1.+.55*(L+float(i)));float v=max(lit*(1.+am*(h-.5)*2.),0.);v*=.93+.14*vn(vec2(time*.25,h*900.));s+=mix(vec3(1.,.64,.34),tint(hs(k+ivec3(5,0,0))),.6)*v*.62*(i==0?1.-f:f);}li=s;}
gl+=li*mix(.95,1.25,smoothstep(0.,2.,lv));c=mix(c,gl,mk);
if(ty==4&&wv<.5){float b=smoothstep(.30,.24,fract(cv))*step(fract(cu),.92)*step(.08,fract(cu));c=mix(c,C*(amb*.9+sun*.5)+glow,b*.65*(1.-wv*2.));}
if(U.y<7.&&U.y-W.y<7.&&W.y<1.)c=mix(c,tint(hs(ivec3(int(cu/3.),sd,21)))*1.5,step(.12,fract(cu/3.))*smoothstep(7.,5.,U.y)*step(.6,U.y)*step(.35,hs(ivec3(int(cu/3.),sd,22))));                              // shops
if(K.w>.5&&K.w<4.){vec3 g=K.w<1.5?vec3(1.,.46,.20):K.w<2.5?vec3(.16,.78,.78):vec3(1.,.72,.38);float b=smoothstep(3.4,3.0,top)*smoothstep(2.0,2.4,top);c+=g*b*2.4;c+=g*.16*exp(-top/9.);}
o=vec4(haze(c),1.);}`;

// lights: position, size, colour, blink (0 steady, else the share of its phase)
const DOT_VS = `layout(location=0) in vec4 aP;layout(location=1) in vec4 aC;uniform mat4 vp;uniform vec3 eye;uniform float ph,time;out vec3 c;
void main(){vec3 P=vec3(aP.x,aP.y-${DOWN}.,aP.z);vec4 q=vp*vec4(P,1.);gl_Position=vec4(q.xy,1.0100503*q.w-60.3015,q.w);float D=distance(P,eye),s=ph*aP.w/D,b=aC.w<=0.?1.:pow(max(sin(time*(1.6+aC.w)+aC.w*40.),0.),6.)*1.3;gl_PointSize=clamp(s,2.6,48.);c=aC.rgb*b*min(1.,s/2.6)*exp(-D*.00035);}`;
const DOT_FS = `in vec3 c;out vec4 o;void main(){float r=length(gl_PointCoord-.5)*2.;o=vec4(c*(exp(-r*r*14.)*1.5+exp(-r*r*3.2)*.16)*smoothstep(1.,.75,r),0.);}`;
const BIRD_VS = `uniform mat4 vp;uniform float time;out float A;float h(float n){return fract(sin(n*12.9898)*4375.5453);}
void main(){int b=gl_VertexID/6,k=gl_VertexID%6;float i=float(b),g=floor(i/9.),t=time*(.085+.02*g)+g*2.1,R=62.+22.*g;vec3 c=vec3(12.+cos(t)*R,3.+6.*g+5.*sin(t*2.3+g),-7.5-sin(t)*R),f=normalize(vec3(-sin(t),.16*cos(t*2.3+g),-cos(t))),s=normalize(cross(f,vec3(0.,1.,0.)));
c+=f*(h(i)*16.-8.+2.*sin(time*.5+i))+s*(h(i+40.)*13.-6.5)+vec3(0.,h(i+80.)*6.-3.+sin(time*.8+i*2.)*.7,0.);float w=sin(time*(8.+h(i)*3.)+i*1.7)*.75*smoothstep(-.4,.5,sin(time*.55+i));
vec3 v=k==0||k==3?f*.42:k==1||k==4?-f*.34:s*(k==2?1.:-1.)*.95*cos(w)+vec3(0.,sin(w)*.95,0.)-f*.22;vec4 q=vp*vec4(c+v,1.);gl_Position=vec4(q.xy,1.0100503*q.w-60.3015,q.w);A=1.;}`;
const BIRD_FS = `in float A;out vec4 o;void main(){o=vec4(.035,.030,.034,1.);}`;

export function createCity(G) {
  const { gl } = G, R = rng(77), rnd = (a = 1, b) => b === undefined ? R()*a : a+R()*(b-a), pick = a => a[Math.floor(R()*a.length)];
  const pr = { sky: G.program('sky', FULL, SKY_FS), city: G.program('city', VS, FS), dot: G.program('dot', DOT_VS, DOT_FS), bird: G.program('bird', BIRD_VS, BIRD_FS) };

  // ---- two meshes: a box and a round tower, both 2 wide and 1 high
  const mesh = (() => { const V = [], I = [], sets = []; const add = (p, n, u) => V.push(...p, ...n, ...u)/8-1;
    for (const [n, t, f] of [[[0, 0, 1], [1, 0, 0], 0], [[0, 0, -1], [-1, 0, 0], 0], [[1, 0, 0], [0, 0, -1], 1], [[-1, 0, 0], [0, 0, 1], 1]]) { const q = [[-1, 0], [1, 0], [1, 1], [-1, 1]].map(([a, y]) => add([n[0]+t[0]*a, y, n[2]+t[2]*a], n, [a, f])); I.push(q[0], q[1], q[2], q[0], q[2], q[3]); }
    const q = [[-1, 1], [1, 1], [1, -1], [-1, -1]].map(([x, z]) => add([x, 1, z], [0, 1, 0], [0, 0])); I.push(q[0], q[1], q[2], q[0], q[2], q[3]); sets.push([0, I.length]); const o = I.length, S = 18, H = 6;
    for (let j = 0; j <= H; j++) for (let i = 0; i <= S; i++) { const a = i/S*Math.PI*2; add([Math.sin(a), j/H, Math.cos(a)], [Math.sin(a), 0, Math.cos(a)], [i/S*2-1, 2]); }
    const b = V.length/8-(S+1)*(H+1); for (let j = 0; j < H; j++) for (let i = 0; i < S; i++) { const p = b+j*(S+1)+i; I.push(p, p+1, p+S+2, p, p+S+2, p+S+1); } const c = add([0, 1, 0], [0, 1, 0], [0, 0]), r = Array.from({ length: S }, (_, i) => add([Math.sin(i/S*Math.PI*2), 1, Math.cos(i/S*Math.PI*2)], [0, 1, 0], [0, 0])); for (let i = 0; i < S; i++) I.push(c, r[i], r[(i+1)%S]);
    sets.push([o, I.length-o]); const vb = gl.createBuffer(), ib = gl.createBuffer(); gl.bindVertexArray(null); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(V), gl.STATIC_DRAW); gl.bindVertexArray(G.empty); gl.bindVertexArray(null); return { vb, ib, idx: new Uint16Array(I), sets }; })();
  const vaoFor = (buf, first) => { const v = gl.createVertexArray(); gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, mesh.vb); for (const [l, n, o] of [[0, 3, 0], [1, 3, 12], [2, 2, 24]]) { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, gl.FLOAT, false, 32, o); } gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, mesh.ib); if (mesh.idx) { gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.idx, gl.STATIC_DRAW); mesh.idx = null; }
    gl.bindBuffer(gl.ARRAY_BUFFER, buf); for (let i = 0; i < 4; i++) { gl.enableVertexAttribArray(4+i); gl.vertexAttribPointer(4+i, 4, gl.FLOAT, false, 64, first*64+i*16); gl.vertexAttribDivisor(4+i, 1); } gl.bindVertexArray(null); return v; };

  // ---- the plan of the city
  const box = [], round = [], lamps = [];           // one entry = 16 numbers: x z y0 height | half x, half z, turn, taper | kind, seed, lit, twist | colour, crown light
  const put = (list, x, z, y, h, hx, hz, o = {}) => { list.push([x, z, y, h, hx, hz, o.rot ?? 0, o.taper ?? 1, o.kind ?? 5, o.seed ?? R(), o.lit ?? .2, o.twist ?? 0, ...(o.col ?? [.10, .098, .095]), o.crown ?? 0]); };
  const COL = [[.10, .13, .15], [.40, .31, .24], [.13, .15, .17], [.46, .41, .35], [.07, .08, .10], [.30, .20, .16], [.24, .25, .26], [.34, .30, .28]];
  const beacon = (x, y, z, s = 7) => lamps.push([x, y, z, s, 5, .35, .18, .2+R()*.9]);
  const gear = (x, z, y, hx, hz, rot) => { const c = Math.cos(rot), s = Math.sin(rot), n = 2+Math.floor(R()*4); for (let i = 0; i < n; i++) { const a = rnd(-.62, .62)*hx, b = rnd(-.62, .62)*hz, w = rnd(1.2, Math.min(4.2, hx*.35)); put(box, x+c*a+s*b, z-s*a+c*b, y, rnd(1.2, 3.6), w, rnd(1, 3), { rot, col: pick([[.16, .155, .15], [.10, .10, .105], [.22, .20, .18]]) }); } if (R() < .22) { const a = rnd(-.5, .5)*hx, b = rnd(-.5, .5)*hz, X = x+c*a+s*b, Z = z-s*a+c*b; put(box, X, Z, y, 2.4, .9, .9, { col: [.07, .06, .055] }); put(round, X, Z, y+2.4, 3.6, 1.9, 1.9, { col: [.15, .095, .06], taper: .96 }); } };
  function tower(x, z, h, hx, hz, near) {
    const kind = pick([0, 0, 1, 1, 2, 3, 3, 4]), col = kind === 0 ? pick([COL[0], COL[2], COL[4], COL[4]]) : kind === 4 ? pick([COL[3], COL[5], COL[6], COL[7]]) : pick(COL), lit = rnd(.05, .19)+(kind === 4 ? .07 : 0), seed = R(), crown = h > 120 && R() < .34 ? 1+Math.floor(R()*3) : 0, o = { kind, col, lit, seed, crown };
    const slim = R(); let y = 0, a = hx, b = hz;
    if (slim < .13 && h > 70 && kind !== 1 && kind !== 4) { const r = Math.min(a, b); put(round, x, z, 0, h, r, r*rnd(.82, 1), { ...o, taper: rnd(.72, 1) }); a = r*.6; b = r*.6; y = h; }
    else if (slim < .22 && h > 110) { const r = Math.min(a, b)*.92; for (let i = 0, n = 9; i < n; i++) put(box, x, z, h*i/n, h/n, r*(1-i*.03), r*(1-i*.03), { ...o, rot: i*.075, crown: i === n-1 ? crown : 0 }); a = b = r*.7; y = h; }
    else { const n = near && h > 45 ? 1+Math.floor(R()*3) : h > 120 ? 2 : 1; for (let i = 0; i < n; i++) { const t = i === n-1 ? h : h*(i+rnd(.72, 1.05))/n; put(box, x, z, y, t-y, a, b, { ...o, crown: i === n-1 ? crown : 0 }); y = t; if (i < n-1) { a *= rnd(.70, .90); b *= rnd(.70, .90); } } }
    if (near) gear(x, z, y, a, b, 0);
    if (h > 165) { const m = rnd(14, 52); put(box, x, z, y, m, .55, .55, { taper: .35, col: [.12, .11, .11] }); beacon(x, y+m+.6, z); if (near) for (const [i, j] of [[-1, -1], [1, 1]]) beacon(x+a*.95*i, y+1, z+b*.95*j, 4); }
    if (near && h > 55 && R() < .17) { const f = Math.floor(R()*4), w = rnd(3, 6), t = rnd(9, 22), v = Math.min(h*.72, rnd(28, 120)), d = .5; f < 2 ? put(box, x+rnd(-.4, .4)*hx, z+(f ? 1 : -1)*(hz+d), Math.max(6, v-t), t, w, d, { kind: 7 }) : put(box, x+(f > 2 ? 1 : -1)*(hx+d), z+rnd(-.4, .4)*hz, Math.max(6, v-t), t, d, w, { kind: 7 }); }
  }
  const HERO = [[-62, -172, 292, 21, 19], [188, 62, 276, 19, 22]];          // two neighbours at eye level, one per window side
  for (let i = -23; i <= 23; i++) for (let j = -25; j <= 25; j++) {
    const X = AX+PX*(i+.5), Z = SZ+PZ*(j+.5), D = Math.hypot(X-AX, Z-SZ); if (D > 2350 || X < -160 && Z > 160) continue; const near = D < 760;
    const whole = R() < .16 && D > 170, lots = whole ? [[0, 0, 33, 33]] : R() < .35 ? [[-20, 0, 17, 34], [20, 0, 17, 34]] : [[-20, -20, 17, 17], [20, -20, 17, 17], [-20, 20, 17, 17], [20, 20, 17, 17]]; const hs = [];
    for (const [a, b, wx, wz] of lots) { const x = X+a, z = Z+b, d = Math.hypot(x-AX, z-SZ), [c, u, hw] = bank(x, z); if (d < 95 || u > -100 && c < hw+28 || R() < .07 || HERO.some(q => Math.hypot(q[0]-x, q[1]-z) < 52)) { hs.push(0); continue; }
      const core = Math.exp(-(((d-560)/520)**2)); let h = 24+R()**2.1*(70+260*core)+(c < 280 ? 60*core : 0); if (d < 240) h = Math.min(h, 130); if (whole) { put(box, x, z, 0, rnd(12, 22), 34, 34, { kind: 1, col: pick(COL), lit: .5 }); h = Math.max(h, 90)*1.12; }
      const s = whole ? .62 : rnd(.78, 1); tower(x, z, h, wx*s, wz*(whole ? s : rnd(.78, 1)), near); hs.push(h); }
    if (near && lots.length === 2 && hs[0] > 60 && hs[1] > 60) put(box, X, Z, Math.min(...hs)*rnd(.5, .8), 6, 9, 3.2, { kind: 2, col: COL[2], lit: .7 });         // a bridge between two towers
  }
  for (const [x, z, h, a, b] of HERO) { put(box, x, z, 0, h*.86, a, b, { kind: 0, col: COL[2], lit: .20, seed: .31 }); put(box, x, z, h*.86, h*.14, a*.8, b*.8, { kind: 0, col: COL[2], lit: .30, seed: .31, crown: 3 }); gear(x, z, h, a*.8, b*.8, 0); put(box, x, z, h, 34, .7, .7, { taper: .3 }); beacon(x, h+35, z, 9); }
  const [H1, H2] = HERO; put(box, H1[0], H1[1]+H1[4]+.7, 214, 21, 18.7, .6, { kind: 7, seed: -1 }); put(box, H2[0]-H2[3]-.7, H2[1], 208, 21, .6, 18.7, { kind: 7, seed: -1 });
  // avenue decks, rail beams, cranes
  for (let i = -22; i <= 22; i++) { const x = AX+PX*i, z1 = i === 0 ? SZ-46 : 2200, z0 = -2300; put(box, x, (z0+z1)/2, 5.4, 1.4, AVE, (z1-z0)/2, { kind: 8, seed: 601+i*2, col: [x, 0, 0] }); }
  const RAIL = [{ x: 0, z: SZ-PZ, d: 0 }, { x: AX+PX, z: 0, d: 1 }]; for (const r of RAIL) { r.d ? put(box, r.x, -100, 25, 1.3, 1.1, 2100) : put(box, 0, r.z, 25, 1.3, 2100, 1.1); for (let i = -30; i <= 30; i++) put(box, r.d ? r.x : 13+i*52, r.d ? -7+i*48 : r.z, 0, 25, .9, .9); }
  const CRANE = []; { const tall = box.filter(b => b[3]+b[2] > 60 && b[3]+b[2] < 190 && b[4] > 12 && b[8] < 5 && Math.hypot(b[0]-AX, b[1]-SZ) < 420).slice(0, 60); for (const k of [7, 23, 41]) { const b = tall[k]; if (!b) continue; const x = b[0]+6, z = b[1]-5, y = b[2]+b[3]; put(box, x, z, y, 38, .8, .8, { col: [.42, .22, .07] }); beacon(x, y+40, z, 5); CRANE.push([x, z, y+36, R()*6]); } }
  put(box, 0, 0, 0, .01, 6000, 6000, { kind: 9 });

  // ---- sixteen wedges around the office, each sorted from near to far, so whatever is out of view costs nothing
  const N = 16, wedge = b => Math.hypot(b[4], b[5]) > 300 ? N : Math.floor((Math.atan2(b[1]-SZ, b[0]-AX)/(2*Math.PI)+1)*N)%N, buf = gl.createBuffer(), parts = [], all = [];
  [box, round].forEach((L, m) => { const g = Array.from({ length: N+1 }, () => []); for (const b of L) g[wedge(b)].push(b); g.forEach((q, w) => { if (!q.length) return; q.sort((a, b) => Math.hypot(a[0]-AX, a[1]-SZ)-Math.hypot(b[0]-AX, b[1]-SZ)); parts.push({ m, w, first: all.length, n: q.length }); all.push(...q); }); });
  gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(all.flat()), gl.STATIC_DRAW); for (const p of parts) p.vao = vaoFor(buf, p.first); parts.sort((a, b) => a.w-b.w);

  // ---- things that move: trains, air lanes, boats, crane arms, a helicopter
  const LANES = Array.from({ length: 9 }, (_, i) => ({ d: i%2, at: i%2 ? AX+PX*(Math.floor(i/2)-1)+rnd(-8, 8) : SZ-PZ*(Math.floor(i/2)+1)+rnd(-8, 8), y: rnd(150, 322), v: rnd(16, 30)*(R() < .5 ? -1 : 1), n: 7 })), MAX = 2*6*5+LANES.length*7+10+CRANE.length*2+2, dyn = new Float32Array(MAX*16), dbuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, dbuf); gl.bufferData(gl.ARRAY_BUFFER, dyn.byteLength, gl.DYNAMIC_DRAW); const dvao = vaoFor(dbuf, 0);
  const cars = LANES.flatMap(l => Array.from({ length: l.n }, (_, k) => ({ l, o: (k+rnd(.1, .9))/l.n, s: R(), y: rnd(-5, 5), big: R() < .2 }))), boats = Array.from({ length: 10 }, () => ({ o: R(), v: rnd(3, 8)*(R() < .5 ? -1 : 1), side: rnd(-.55, .55), l: rnd(6, 26), s: R() }));
  const DOTS = lamps.length+cars.length*3+boats.length*3+24, dots = new Float32Array(DOTS*8), pbuf = gl.createBuffer(); lamps.forEach((l, i) => dots.set(l, i*8)); gl.bindBuffer(gl.ARRAY_BUFFER, pbuf); gl.bufferData(gl.ARRAY_BUFFER, dots, gl.DYNAMIC_DRAW); const pvao = gl.createVertexArray(); gl.bindVertexArray(pvao); for (let i = 0; i < 2; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, i*16); } gl.bindVertexArray(null);
  let nd = 0, np = 0; const mv = (x, z, y, h, hx, hz, rot, kind, seed, lit, r, g, b) => { const o = nd++*16; dyn[o] = x; dyn[o+1] = z; dyn[o+2] = y; dyn[o+3] = h; dyn[o+4] = hx; dyn[o+5] = hz; dyn[o+6] = rot; dyn[o+7] = 1; dyn[o+8] = kind; dyn[o+9] = seed; dyn[o+10] = lit; dyn[o+11] = 0; dyn[o+12] = r; dyn[o+13] = g; dyn[o+14] = b; dyn[o+15] = 0; }, dot = (x, y, z, s, r, g, b, k) => { const o = np++*8; dots[o] = x; dots[o+1] = y; dots[o+2] = z; dots[o+3] = s; dots[o+4] = r; dots[o+5] = g; dots[o+6] = b; dots[o+7] = k; };
  const mod = (a, n) => ((a%n)+n)%n;
  function move(t) { nd = 0; np = lamps.length;
    for (const r of RAIL) for (let k = 0; k < 6; k++) { const dir = k%2 ? 1 : -1, s = dir*(mod(t*30+k*620+(r.d ? 170 : 0), 3720)-1860), off = dir*1.9; for (let c = 0; c < 5; c++) { const p = s-dir*c*17.4; r.d ? mv(r.x+off, p, 26.6, 3.5, 1.45, 8.4, 0, 6, .4, 2.6, .30, .31, .33) : mv(p, r.z+off, 26.6, 3.5, 8.4, 1.45, 0, 6, .4, 2.6, .30, .31, .33); } }
    for (const c of cars) { const { l } = c, f = mod(c.o+t*l.v/2600, 1), p = f*2600-1300, w = 2.4*Math.sin(t*.3+c.s*40), x = l.d ? l.at+w : p, z = l.d ? p : l.at+w, y = l.y+c.y+1.2*Math.sin(t*.45+c.s*20), a = c.big ? 4.6 : 2.5, b = c.big ? 1.7 : 1.15, h = c.big ? 2.3 : 1.35, q = Math.sign(l.v); l.d ? mv(x, z, y, h, b, a, 0, 6, c.s*.9, 2.2, .10, .11, .13) : mv(x, z, y, h, a, b, 0, 6, c.s*.9, 2.2, .10, .11, .13);
      const e = a+.3; dot(x+(l.d ? 0 : e*q), y+.6, z+(l.d ? e*q : 0), 4.2, 5, 4.2, 3.2, 0); dot(x-(l.d ? 0 : e*q), y+.7, z-(l.d ? e*q : 0), 3, 4, .3, .12, 0); dot(x, y+h+.4, z, 2.6, 3, 3, 3.4, .3+c.s*.6); }
    for (const b of boats) { const u = mod(b.o*2400+t*b.v, 2400)-60, v = -70*Math.sin(u/420)+(105+u*.05)*b.side, x = u*cc-v*cs, z = -u*cs-v*cc, sl = -70/420*Math.cos(u/420), rot = CH+Math.atan(sl); mv(x, z, .2, 2.2, b.l, Math.min(4.4, b.l*.26), rot, 5, b.s, 0, .20, .19, .18); mv(x, z, 2.3, b.l > 14 ? 5 : 2.4, b.l*.55, Math.min(3.4, b.l*.2), rot, 6, b.s*.6, 2.4, .32, .30, .28);
      dot(x, 9, z, 6, 4.5, 3.6, 2.4, 0); dot(x+Math.cos(rot)*b.l, 3.6, z-Math.sin(rot)*b.l, 4, .3, 3, .8, 0); dot(x-Math.cos(rot)*b.l, 3.6, z+Math.sin(rot)*b.l, 4, 3.6, .4, .2, 0); }
    for (const [x, z, y, p] of CRANE) { const a = p+.5*Math.sin(t*.05+p)+t*.012, L = 24; mv(x+Math.cos(a)*L*.55, z-Math.sin(a)*L*.55, y, 1.2, L, .6, a, 5, .5, 0, .46, .24, .07); dot(x+Math.cos(a)*L*1.5, y+1.4, z-Math.sin(a)*L*1.5, 5, 5, .35, .18, .6); }
    { const a = t*.05, X = AX+260*Math.cos(a), Z = SZ-60-210*Math.sin(a), y = 268+14*Math.sin(t*.11), yaw = a+Math.PI/2; mv(X, Z, y, 2.6, 4.4, 1.2, yaw, 6, .75, 1.6, .06, .07, .09); mv(X, Z, y+3, .14, 5.4, .22, t*26, 5, .5, 0, .03, .03, .03); dot(X, y-.4, Z, 5, 6, .4, .2, .9); dot(X+Math.cos(yaw)*4.6, y+.6, Z-Math.sin(yaw)*4.6, 6, 6, 5.4, 4.6, 0); }
    gl.bindBuffer(gl.ARRAY_BUFFER, dbuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, dyn.subarray(0, nd*16)); gl.bindBuffer(gl.ARRAY_BUFFER, pbuf); gl.bufferSubData(gl.ARRAY_BUFFER, lamps.length*32, dots.subarray(lamps.length*8, np*8)); }

  // ---- the big screen outside: how the office is doing, in a few words
  const cv = document.createElement('canvas'); cv.width = 896; cv.height = 504; const cx = cv.getContext('2d'); let board = G.tex(1, 1, { internal: gl.RGBA8, type: gl.UNSIGNED_BYTE, data: new Uint8Array([40, 22, 12, 255]) }), last = '';
  const fit = (s, w, size, font) => { let n = size; do cx.font = font.replace('%', n); while (cx.measureText(s).width > w && (n -= 4) > 18); return n; };
  function news(st) { try { const s = summary(st), on = ORDER.map(i => st.agents[i]).filter(a => a && Date.now()-Date.parse(a.updatedAt) < 43200e3), subs = on.flatMap(everyone), stuck = on.filter(a => a.state === 'blocked').length+subs.filter(a => a.state === 'blocked').length, done = subs.filter(a => a.state === 'done').length+on.filter(a => a.state === 'done').length, name = (s.projects[0] || 'Agent Office').split(/[:,(]/)[0].trim(), n = s.agents+s.helpers;
      const new1 = on.map(a => [a.log?.at?.(-1), a]).filter(q => q[0]?.text).sort((a, b) => Date.parse(b[0].at || 0)-Date.parse(a[0].at || 0))[0], line = new1 ? `${CAST[new1[1].id]?.name.split(' ')[0] ?? ''}: ${new1[0].text}` : 'The desks fill up when a session starts work.', key = JSON.stringify([name, n, stuck, done, line]); if (key === last && document.fonts?.status !== 'loading') return; last = key;
      const g = cx.createLinearGradient(0, 0, 896, 504); g.addColorStop(0, '#3a1c0e'); g.addColorStop(1, '#120b0a'); cx.fillStyle = g; cx.fillRect(0, 0, 896, 504); cx.textBaseline = 'alphabetic'; cx.fillStyle = '#ffb469'; fit(name, 810, 150, '800 %px "Big Shoulders Display","Arial Narrow",sans-serif'); cx.fillText(name, 42, 158);
      cx.fillStyle = '#fff3e2'; cx.font = '700 58px Figtree,sans-serif'; const head = [n ? `${n} working` : 'All quiet', done ? `${done} done` : '', stuck ? `${stuck} stuck` : ''].filter(Boolean).join('   '); cx.fillText(head, 44, 250);
      cx.fillStyle = 'rgba(255,255,255,.22)'; cx.fillRect(44, 284, 808, 5); cx.fillStyle = '#e2cbb0'; cx.font = '500 42px Figtree,sans-serif'; const words = line.split(/\s+/), rows = ['']; for (const w of words) { const q = `${rows.at(-1)} ${w}`.trim(); if (cx.measureText(q).width > 806) { if (rows.length === 3) { rows[2] = rows[2].replace(/[\s.,;:]*$/, '…'); break; } rows.push(w); } else rows[rows.length-1] = q; } rows.forEach((r, i) => cx.fillText(r, 44, 352+i*54));
      const old = board; board = G.tex(896, 504, { internal: gl.RGBA8, format: gl.RGBA, type: gl.UNSIGNED_BYTE, data: cv, mips: true }); G.free(old); } catch (e) { console.warn('city board', e); } }

  const seen = (vp, w) => { if (w === N) return true; for (const D of [70, 700, 2400]) for (let e = 0; e <= 2; e++) { const a = (w+e/2)/N*2*Math.PI, x = AX+Math.cos(a)*D, z = SZ+Math.sin(a)*D; for (const y of [-DOWN, -60, 70]) { const q = vp[3]*x+vp[7]*y+vp[11]*z+vp[15], X = vp[0]*x+vp[4]*y+vp[8]*z+vp[12], Y = vp[1]*x+vp[5]*y+vp[9]*z+vp[13]; if (q > 0 && Math.abs(X) < q*1.25 && Math.abs(Y) < q*1.6) return true; } } return false; };
  let moved = -1; const C = { news, lite: 0, stats: { instances: all.length },
    // the solid city, then the sky behind it
    draw(vp, ivp, eye, time) { if (time !== moved) { move(time); moved = time; } gl.depthRange(.9990, 1); gl.disable(gl.BLEND); G.use(pr.city, { vp, eye, time, lite: C.lite, board }); let n = 0;
      gl.bindVertexArray(dvao); gl.drawElementsInstanced(gl.TRIANGLES, mesh.sets[0][1], gl.UNSIGNED_SHORT, 0, nd);
      for (const p of parts) { if (!seen(vp, p.w)) continue; gl.bindVertexArray(p.vao); gl.drawElementsInstanced(gl.TRIANGLES, mesh.sets[p.m][1], gl.UNSIGNED_SHORT, mesh.sets[p.m][0]*2, p.n); n += p.n; } C.stats.drawn = n;
      G.use(pr.bird, { vp, time }); gl.bindVertexArray(G.empty); gl.drawArrays(gl.TRIANGLES, 0, 27*6); gl.depthRange(0, 1);
      gl.depthFunc(gl.LEQUAL); gl.depthMask(false); G.use(pr.sky, { ivp, eye, time }); G.full(); gl.depthMask(true); gl.depthFunc(gl.LESS); },
    // its lights, added on top
    lights(vp, eye, time, ph) { gl.depthRange(.9990, 1); gl.enable(gl.BLEND); gl.depthMask(false); gl.blendFunc(gl.ONE, gl.ONE); G.use(pr.dot, { vp, eye, time, ph }); gl.bindVertexArray(pvao); gl.drawArrays(gl.POINTS, 0, np); gl.depthRange(0, 1); gl.depthMask(true); gl.disable(gl.BLEND); } };
  return C;
}
