// Reuse chapter I's measured set, collision fixtures and scene cameras.
const vs=`#version 300 es
precision highp float;
layout(location=0) in vec3 pos;
layout(location=1) in vec3 n;
layout(location=2) in vec4 rgba;
uniform vec3 eye,axis,up,front;
uniform vec2 view;
uniform float looped;
uniform bvec4 encounter;
uniform bool taken;
uniform vec4 story;
out vec3 v, normal, albedo;
flat out int kind;
// Chapter I quilt.gdshader, evaluated in the double bed’s local coordinates.
// A soft upper envelope lets the fabric bridge adjacent points of contact.
// Lengths are metres along the bed: headboard at -1 and feet at +1.
float drape(float a,float b,float softness){
  float h=max(softness-abs(a-b),0.)/softness;
  return max(a,b)+h*h*softness*.25;
}
float rise(vec2 at,vec2 radii){
  vec2 d=at/radii;
  return exp(-dot(d,d));
}
float dome(vec2 at,vec2 radii){
  vec2 d=at/radii;
  float a=dot(d,d);
  return exp(-a*(.33+.61*a));
}
float support(vec2 p0){
  const float recoil=0.;
  float inhale=clamp(.5+(story.z-1.)*10.,0.,1.);
  float z=p0.y;
  // The shoulder pulls toward the wall, followed by a bend at the knee.
  float turn=recoil*exp(-3.8*(z+.31)*(z+.31));
  float x=p0.x+.244-.175*(z+.64)+.014*sin(z*7.)-.113*turn;
  z+=.044*recoil*smoothstep(.08,.54,z);
  float ribs=rise(vec2(x,z+.245),vec2(.254,.237));
  float neck=.201*rise(vec2(x,z+.489),vec2(.190,.31));
  // Cloth settles against the pillow at either side of the skull.
  float pillow=.129*(1.-smoothstep(.258,.43,abs(p0.x+.427)))
    *smoothstep(-.94,-.814,z)*(1.-smoothstep(-.603,-.435,z));
  float head=dome(vec2(x+.014,z+.678),vec2(.146,.199));
  float y=drape(neck,pillow,.05)+.198*head;
  // A cheek and a tilted chin keep the hood from looking spherical.
  y+=.024*rise(vec2(x-.004,z+.729),vec2(.103,.062));
  y+=.046*rise(vec2(x+.056,z+.641),vec2(.034,.042));
  y+=.014*rise(vec2(x+.045,z+.61),vec2(.041,.043));
  y+=.025*rise(vec2(x+.052,z+.566),vec2(.069,.043));
  float shoulder=(.241+.04*turn)*dome(vec2(x,z+.364-.046*x),vec2(.301,.17));
  float chest=.264*ribs+.033*inhale*ribs;
  float waist=.211*rise(vec2(x,z+.048),vec2(.262,.298));
  float hips=.241*rise(vec2(x-.014,z-.069),vec2(.265,.209));
  y=drape(y,drape(shoulder,chest,.098),.074);
  y=drape(y,drape(waist,hips,.058),.088);
  // Arms taper toward the wrists, one crossing the stomach.
  y=drape(y,.185*rise(vec2(abs(x)-.234,z+.17),vec2(.133,.276)),.059);
  y=drape(y,.27*rise(vec2(x+.046,z+.101-.28*x),vec2(.246,.092)),.055);
  y+=.024*rise(vec2(x+.235,z+.309),vec2(.079,.101));
  float leg=x-.035*sin((z-.098)*5.);
  // The nearer knee is bent a little higher, feet turned outward.
  float left=.163*rise(vec2(leg+.097,z-.328),vec2(.148,.293));
  float right=.148*rise(vec2(leg-.102,z-.287),vec2(.151,.309));
  left+=(.09+.036*recoil)*rise(vec2(leg+.11,z-.396),vec2(.124,.119));
  right+=.059*rise(vec2(leg-.111,z-.436),vec2(.113,.143));
  float knees=drape(left,right,.096);
  y=drape(y,knees,.087);
  float shins=.109*rise(vec2(abs(x)-.091,z-.602),vec2(.119,.242));
  float toes=.175*dome(vec2(abs(x)-.104,z-.826-.126*x),vec2(.104,.118));
  y=drape(y,drape(shins,toes,.076),.063);
  // Broad sloping folds run away from the point of greatest tension.
  float pleat=z+.347-.41*abs(x)+.026*sin(9.*x);
  y+=.034*rise(vec2(abs(x)-.293,pleat),vec2(.206,.049));
  y+=.023*rise(vec2(abs(x)-.195,z-.28+.61*abs(x)),vec2(.283,.042));
  return y;
}

void main(){
  kind=int(rgba.w);
  vec3 p=pos;
  normal=normalize(n);
  // Bits 4 and 5 identify the movable chest and the papers underneath.
  // Bits 6 and 7 distinguish each slipper's pivot, matching slippers.gd.
  if(kind==227){
    if(taken){gl_Position=vec4(2.,2.,2.,1.);return;}
    kind=0;
  }else if(kind>=208 && kind<224){
    // The exported leaf is open. Undo its hinge rotation while locked.
    if(!encounter.w){
      vec2 hinge=vec2(-1.18,2.155);
      mat2 swing=mat2(cos(1.585),sin(1.585),-sin(1.585),cos(1.585));
      p.xz=hinge+swing*(p.xz-hinge);
      normal.xz=swing*normal.xz;
    }
    kind-=208;
  }else if(kind>=192 && kind<208){
    bool show=kind==192?encounter.x:kind==193?encounter.y:encounter.z;
    if(!show){gl_Position=vec4(2.,2.,2.,1.);return;}
    kind=0;
  }else if(kind>=64 && kind<192){
    if(looped>.5){
      vec2 pivot=kind>=128?vec2(-.176,6.922918):vec2(-.312,6.942912);
      p.xz=2.*pivot+vec2(.276,-.18)-p.xz;
      normal.xz*=-1.;
    }
    kind=kind%64;
  }
  if(kind>=32 && kind<64){
    if(story.y<.5){gl_Position=vec4(2.,2.,2.,1.);return;}
    kind-=32;
  }
  if(kind>=16 && kind<32){p.x-=.796*story.y;kind-=16;}
  float underfold=0.;
  if(kind==8 && story.z>0.){
    float x=-3.421-p.x;
    float mask=1.-smoothstep(.277,.598,abs(x+.289));
    float pull=.494-.056*sin(3.1*x)-.021*cos(7.1*x);
    float weight=1.-smoothstep(.687,.866,abs(x));
    p.z+=pull*mask*weight*(1.-smoothstep(0.,.568,rgba.y/255.));
    if(weight>0.){
      vec2 q=vec2(x,5.896-p.z);
      float y=support(q);
      vec2 gradient=(vec2(support(q+vec2(.003,0.)),support(q+vec2(0.,.003)))-y)/.003;
      float relax=.74*smoothstep(.012,.11,y)*weight;
      p.y+=weight*y-relax*(p.y-3.667);
      underfold=weight*smoothstep(.005,.051,y)*(1.-smoothstep(.066,.168,y));
      // Both horizontal axes point opposite to upholstery.gd's local axes.
      normal.xz=normal.xz*(1.-relax)+gradient*weight*normal.y;
      normal=normalize(normal);
    }
  }
  v=p-eye; albedo=rgba.xyz/255.;
  if(kind==8)albedo.z=underfold;
  float z=dot(v,front);
  gl_Position=vec4(dot(v,axis)/view.x,dot(v,up)/view.y,1.005*z-.071,z);
}`
const fs=`#version 300 es
precision highp float;
in vec3 v, normal, albedo;
flat in int kind;
out vec4 pixel;
uniform sampler2D bare, wood, stone, linen, seal, shade, family, wedding, pool;
uniform sampler2D noiseFrame, cacheFrame, clipping, calendar, desks, textiles, calico;
uniform bool restored;
uniform bvec4 encounter;
uniform bool taken;
uniform vec3 eye,front,axis,up;
uniform vec2 view;
uniform vec4 story;
uniform float looped;
float source(vec3 q,vec3 N){
  float r2=dot(q,q);
  return (.15+.85*max(0.,dot(q,N)*inversesqrt(.001+r2)))/(1.+r2*.57);
}
// Use a second, much broader window reflection on polished surfaces only.
float sheen(vec3 q,vec3 ray){
  float r2=dot(q,q);
  float h=max(0.,dot(q,ray)*inversesqrt(.001+r2));
  h*=h; h*=h; h*=h;
  return h*h/(1.+.16*r2);
}
float stitch(float d,float w){
  return 1.-smoothstep(w,w+max(.0006,fwidth(d)*.72),abs(d));
}
vec2 motif(vec2 at,vec2 corner){
  return corner+vec2(.007)+.486*abs(fract(at*.5)*2.-1.);
}
vec3 bedding(vec2 tex){
  bool pillow=kind==228,singleBed=kind==229||kind==230;
  vec2 metres=pillow?vec2(.742,.448):singleBed?vec2(1.716,1.794):vec2(2.443,1.74);
  vec2 q=tex*metres;
  vec2 rim=min(tex,1.-tex)*metres;
  float piping=min(rim.x,rim.y);
  vec3 dye=pillow?vec3(.843,.800,.694):kind==229?vec3(.671,.627,.545):
           kind==230?vec3(.545,.584,.631):vec3(.910,.839,.729);
  float grain=texture(linen,q*(pillow?3.75:2.31)).r;
  vec3 wrinkles=texture(textiles,motif(q*vec2(1.33,1.49)+vec2(.23,.34),vec2(.5))).rgb;
  float pleats=dot(wrinkles,vec3(.224,.637,.139));
  // These WebGL textures store display RGB, so tint gently in display space.
  vec3 color=dye*(.65+.62*grain)*clamp(.53+.76*pleats,.68,1.21);
  if(!pillow){
    vec3 flower=texture(textiles,motif(q*vec2(1.723,1.687)+vec2(.121,.017),vec2(0.))).rgb;
    vec3 thread=flower*vec3(1.19,1.28,1.41);
    if(singleBed){
      vec3 stripe=texture(textiles,motif(q*vec2(2.49,2.34),vec2(0.,.5))).rgb;
      vec3 blossom=texture(calico,abs(fract(q*.59+vec2(.14,.29))*2.-1.)).rgb;
      thread=mix(stripe*vec3(1.26,1.36,1.56),vec3(1.),.54);
      thread*=mix(vec3(1.),blossom*vec3(1.06,1.16,1.28),.384);
      vec2 seam=abs(fract(vec2(q.x+q.y,q.y-q.x)*2.61+.31)-.5);
      float crease=min(seam.x,seam.y);
      color*=.86+.14*smoothstep(0.,.092,crease)-.16*stitch(crease,.0053);
    }
    color*=thread*(1.-.24*stitch(piping-.049,.00156)-.22*stitch(piping-.055,.00145));
    color*=mix(vec3(.68,.49,.41),vec3(1.),smoothstep(.002,.017,piping));
  }else{
    color*=1.-.34*stitch(piping-.021,.0016)*step(.32,fract((q.x+q.y)*118.));
  }
  color*=mix(vec3(.45,.50,.43),vec3(1.),smoothstep(.012,.014,rim.y));
  return color*(1.-.36*stitch(rim.y-.023,.0016)-.23*stitch(rim.y-.029,.0009));
}
void main(){
  vec3 p=v+eye,d=normalize(v),N=normalize(normal);
  if(dot(N,d)>0.) N=-N;
  vec3 a=abs(N);
  vec2 uv=a.y>a.x && a.y>a.z?p.xz:(a.x>a.z?p.zy:p.xy);
  vec3 base=albedo;
  // Keep horizontal faces on their own floor. mod(y,3) was unstable at
  // y=0 and y=3 and made the contact shadows sparkle as the camera moved.
  float upper=step(2.977,p.y),height=clamp(p.y-3.*upper,0.,3.);
  float grit=texture(bare,uv*.64).r;
  float stain=texture(bare,uv*.207+vec2(.38,.16)).r;
  float gloss=0.;
  if(kind>=224 && kind<=226){
    // Dark glass, warm scanlines on the study CRT and two dimmer LCDs.
    vec2 t=clamp(albedo.xy,.003,.997);
    vec2 edge=t*2.-1.;
    float rim=dot(edge,edge);
    vec3 rgb=texture(desks,vec2(t.x,(t.y+float(kind-224))/3.)).rgb;
    float line=kind==224?.034*cos(663.*t.y)*(1.-smoothstep(.002,.005,fwidth(t.y))):0.;
    rgb*=vec3(.81,.94,.95)*(.80-.122*rim+line);
    pixel=vec4(rgb+vec3(.017,.035,.042),1.);
    return;
  }
  if(kind==10){
    base=texture(family,albedo.xy).rgb;
  }else if(kind==11){
    base=texture(wedding,albedo.xy).rgb;
  }else if(kind==12){
    base=texture(pool,albedo.xy).rgb;
  }else if(kind==13){
    // No footage on the screen before the player recovers the cache.
    vec2 screen=vec2(.15,.083)+albedo.xy*vec2(.70,.743);
    vec3 feed=restored?texture(cacheFrame,screen).rgb:texture(noiseFrame,screen).rgb;
    pixel=vec4(feed*.75+vec3(.012,.067,.069),1.);
    return;
  }else if(kind==14){
    // The inspection still includes the table around the folded newspaper.
    vec2 page=mix(vec2(.17,.157)+albedo.xy*vec2(.65,.0),
                  vec2(.142,.895)+albedo.xy*vec2(.71,.0),albedo.y);
    base=texture(clipping,page).rgb;
  }else if(kind==15){
    vec2 day=clamp(vec2(2.214-p.x,1.767-p.y)/vec2(.408,.602)+.5,.001,.999);
    base=texture(calendar,day).rgb*.67;
  }else if(kind==9){
    vec2 mark=vec2(-p.x,1.85-p.y)/.229+.5;
    if(all(greaterThan(mark,vec2(0))) && all(lessThan(mark,vec2(1))))
      base=mix(base,vec3(.96,.78,.50),texture(seal,mark).r);
  }else if(kind==1){
    float grain=texture(wood,uv*vec2(1.62,.68)).r;
    base*=.40+1.04*grain;
    gloss=.24+.35*grain;
  }else if(kind==2){
    vec2 grid=uv*3.125;
    vec2 aa=min(vec2(.19),fwidth(grid)*.58+.002);
    vec2 seam=smoothstep(.487-aa,.5+aa,abs(fract(grid)-.5));
    float grout=max(seam.x,seam.y);
    float stoneGrain=texture(stone,uv*.78).g;
    base*=(.51+.86*stoneGrain)*(1.-.46*grout);
    gloss=(.42+.39*stoneGrain)*(1.-grout);
  }else if(kind==8||kind==228||kind==229||kind==230){
    base=bedding(albedo.xy);
    if(kind==8){
      // The peaks catch light, with a cooler contact shadow below the folds.
      base*=vec3(.82,.775,.71)*(1.-.18*albedo.z);
      base*=.79+.21*smoothstep(.28,.66,height);
    }else if(kind==228){
      base*=.63+.27*smoothstep(.61,.735,height);
    }
  }else if(kind==3){
    base*=.60+.66*texture(linen,uv*2.7).r;
  }else{
    base*=.36+1.12*grit;
    if(kind==7){
      // The plaster darkens along the skirting and at damp ceiling edges.
      float stains=smoothstep(.74,.84,stain+.43*(grit-.795));
      float damp=1.-smoothstep(.0,.51,height)+smoothstep(2.44,2.97,height);
      base*=1.-damp*(.05+.31*stains);
    }else if(kind==0||kind==6)gloss=.22;
  }
  float dist=length(v),facing=max(0.,dot(-d,N));
  vec3 ray=reflect(d,N);
  vec3 light=vec3(.176,.207,.239)*(.78+.24*N.y);
  vec3 shine=vec3(0.);
  // Match the apartment's actual moon, pendant, monitor and rim positions.
  // Only shade the current storey, keeping the cost independent of lamp count.
  if(upper<.5){
    vec3 moon=vec3(-3.322,1.608,6.848)-p;
    vec3 window=vec3(2.667,1.464,6.91)-p;
    light+=vec3(.57,.84,1.08)*source(moon,N)
          +vec3(.45,.62,.78)*source(window,N)
          +vec3(.40,.26,.14)*source(vec3(-2.562,2.022,5.631)-p,N)
          +vec3(.14,.48,.48)*source(vec3(2.18,1.23,3.14)-p,N)
          +vec3(.36,.55,.63)*source(vec3(4.44,1.88,-1.59)-p,N)
          +vec3(.25,.50,.46)*source(vec3(-2.95,1.62,-5.59)-p,N);
    shine=vec3(.26,.39,.51)*(sheen(moon,ray)+sheen(window,ray));
  }else{
    vec3 rim=vec3(-4.377,4.462,6.238)-p;
    vec3 sky=vec3(1.60,5.13,-7.352)-p;
    light+=vec3(.56,.72,.91)*source(rim,N)
          +vec3(.55,.62,.68)*source(sky,N)
          +vec3(.29,.57,.73)*source(vec3(-2.827,4.21,-5.574)-p,N)
          +vec3(.20,.39,.43)*source(vec3(-.013,5.54,-2.49)-p,N)
          +vec3(.17,.29,.43)*source(vec3(-.171,4.39,3.19)-p,N);
    shine=vec3(.28,.36,.44)*(sheen(rim,ray)+sheen(sky,ray));
  }
  light*=1.-story.w*.24;
  if(story.w>.5 && upper<.5){
    // The red telephone is still identifiable against the burned wall.
    light+=vec3(.49,.215,.11)*source(vec3(-1.54,1.30,4.43)-p,N);
  }
  // Amber centre, softer neutral spill. Cap near-white paper highlights.
  float beam=max(0.,dot(d,front)),beam2=beam*beam;
  float hot=beam2*beam2;hot*=hot;hot*=hot;
  float cone=.042+.17*beam2+.69*smoothstep(.74,.995,beam)+.36*hot;
  float torch=story.x*cone/(1.+.132*dist*dist);
  light+=mix(vec3(.81,.86,.86),vec3(1.,.855,.672),smoothstep(.76,.989,beam))*torch*(.25+.75*facing);
  shine+=vec3(.20,.16,.118)*torch*pow(facing,24.);
  if(kind==4)light+=vec3(.41,.48,.48);
  vec2 plan=(p.xz+vec2(5.,8.))/vec2(10.,16.);
  float contact=texture(shade,vec2(plan.x,(plan.y+upper)*.5)).r;
  float ao=mix(.13+.87*contact,1.,smoothstep(.01,.61,height));
  ao*=.80+.20*max(a.y,smoothstep(.0,.55,height));
  // The small slippers leave no collision footprint in the baked floor map.
  if(height<.026 && upper<.5 && p.z>6.33){
    vec2 delta=(p.xz-vec2(-.244,6.934)-looped*vec2(.276,-.18))*vec2(5.95,5.49);
    ao*=.54+.46*smoothstep(.33,1.65,dot(delta,delta));
  }
  if(encounter.x && upper<.5 && p.z>6.48){
    // Anchor the cut-paper figure to the mat and subdue the torch behind it.
    vec2 footprint=(p.xz-vec2(-.022,7.01))*vec2(3.5,2.5);
    if(height<.10)ao*=.16+.84*smoothstep(.07,1.,dot(footprint,footprint));
    if(p.z>7.06){
      vec2 penumbra=(p.xy-vec2(-.022,.64))*vec2(2.3,.825);
      light*=.49+.51*smoothstep(.11,1.4,dot(penumbra,penumbra));
    }
  }
  vec3 c=(base*light+gloss*shine)*ao*.93;
  c*=.87+.25*grit;
  if(story.w>.5){
    // Smoke gathers at the ceiling joint and stains the plaster in streaks.
    float runs=texture(bare,uv*vec2(1.78,.32)).r;
    float plume=1.-smoothstep(.2,1.54,length(p.xz-vec2(-1.24,3.63)));
    float fleck=2.1*(.64*grit+.58*stain+.32*runs-1.23);
    float soot=smoothstep(.48,.76,.267*height+fleck+.24*plume);
    c*=mix(vec3(.87,.84,.80),vec3(.14,.117,.103),soot);
    if(upper<.5 && a.y>.9 && height<.04)c*=.69;
    c+=vec3(.008,.006,.005)*soot;
  }
  if(kind==0 && albedo.r<.01 && albedo.g<.01 && albedo.b<.01){
    // No features in the ink; slanted glints only on the cloth.
    float fold=texture(linen,p.xy*vec2(3.2,.53)).r;
    c=vec3(.011,.015,.018)+vec3(.046,.039,.033)*smoothstep(.75,.93,fold)*smoothstep(.05,1.40,height);
  }
  c/=1.+max(c-.56,vec3(0.))*.72;
  c=mix(vec3(.014,.024,.032),c,exp(-.012*dist*dist));
  // The same static film grain and optical falloff as house_stock.gdshaderinc.
  vec2 screen=.5*vec2(dot(d,axis),dot(d,up))/(view*max(.001,beam));
  screen.x*=1.096;
  float edge=smoothstep(.041,.581,dot(screen,screen));
  float tooth=fract(52.982*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))))-.5;
  c=mix(c,vec3(.013,.023,.028),edge*.40);
  pixel=vec4(c+.014*tooth,1.);
}`
const clamp=(x,lo,hi)=>Math.max(lo,Math.min(x,hi))
const {sin,cos,hypot}=Math

// Locomotion and interaction rays have to agree about the cabinet's position.
function chestOffset(pushed,l,h,t,r){
  return pushed&&l< -2&&l> -3.91&&h<1.42&&t>=3.56&&t<4.33&&r> -2.62 ? .796 : 0
}

// The dog-leg stair starts at 2F. The inner landing connects its two runs.
export function walk(blocks,point,dx,dz,flags){
  let [x,y,z]=point
  function step(a,b){
    if(Math.abs(a)>4.7 || b>7.17 || b< -7.39)return
    if(!y&&flags.answered&&!flags.door_echo&&b>6.68&&Math.abs(a)<.40&&b>z)return
    const rise=1.5*clamp((2.44-b)/2.04,0,1)
    const floor=a>.80 && b>=-.59 && b<2.44 ? (a<2.795?rise:3-rise) : (y>1.5?3:0)
    if(Math.abs(floor-y)>.28)return
    if(!floor && !flags.spring_key && a< -1.05 && b>-.79 && b<3.5)return
    for(const [l,h,t,r,j,k] of blocks){
      if(h>=floor+1.65 || j<=floor+.135)continue
      const shift=chestOffset(flags.push,l,h,t,r)
      if(a>l-.164-shift && a<r+.164-shift && b>t-.164 && b<k+.164)return
    }
    x=a;z=b;y=floor
  }
  const count=Math.max(1,Math.ceil(hypot(dx,dz)/.05))
  for(let i=0;i<count;i++){step(x+dx/count,z);step(x,z+dz/count)}
  return [x,y,z]
}

// Doors and stairs follow house.gd's physical thresholds. Turning in a
// corridor cannot move the player into a bedroom or onto another floor.
function roomAt([x,y,z],previous){
  if(y>0&&y<3)return 'stairs'
  const inside=id=>x< -1.18+(previous===id ? .06 : -.06)
  if(y>=3){
    if(z>3.57||z>1.59&&inside('parents'))return 'parents'
    if(z>=-3.46&&inside('mingri'))return 'mingri'
    if(x<0&&z< -3.46)return 'study'
    if(x>0&&z< -5.91)return 'laundry'
    return 'hall'
  }
  if(inside('spring')&&z>-.81&&z<3.57)return 'spring'
  if(x>1.34&&z<-.6&&z> -3.46)return 'bathroom'
  if(z< -2.35||x< -1.18&&z<-.81)return 'kitchen'
  if(z<3.57)return x>.79&&z>=2.44?'landing':'passage'
  if(Math.abs(x)<1.244&&z>5.29)return 'foyer'
  if(x< -1.11&&z<5.13||x>1.24)return 'living'
  return 'dining'
}

// Interactions use the same anchors as the desktop chapter. The apartment's
// open living / dining space is one physical room with two sets of props.
const targets={
  foyer:['entry','flashlight','bell','newspaper','shoe'],
  dining:['table','letter','phone','feet'],
  living:['photo','push','diary'],
  kitchen:['fridge','service_receipt'],
  bathroom:['cloth','tap'],
  landing:['monitor','month'],
  passage:['spring'],
  spring:['sister_computer','sister_desk'],
  laundry:['mother_coat','warning','appliance_plate'],
  parents:['parents_bed','box','wardrobe'],
  study:['news','drawer'],
  mingri:['mingri_laptop','commute','love_letter','rental','penguin','breakfast']
}

// Clip a finite eye-to-prop segment against the exported solid walls, doors
// and furniture. Leave a few centimetres for a marker set into the surface.
function obstructed(origin,delta,blocks,pushed){
  const limit=1-.075/hypot(...delta)
  for(const [l,h,t,r,j,k] of blocks){
    if(h>Math.max(origin[1],origin[1]+delta[1])||j<Math.min(origin[1],origin[1]+delta[1]))continue
    const shift=chestOffset(pushed,l,h,t,r)
    let near=0,far=limit
    for(let axis=0;axis<3;axis++){
      const base=origin[axis],v=delta[axis]
      const lo=axis===0?l-shift:axis===1?h:t
      const hi=axis===0?r-shift:axis===1?j:k
      if(Math.abs(v)<1e-7){
        if(base<lo||base>hi){near=2;break}
      }else{
        const a=(lo-base)/v,b=(hi-base)/v
        near=Math.max(near,Math.min(a,b))
        far=Math.min(far,Math.max(a,b))
        if(near>far)break
      }
    }
    if(near<=far)return true
  }
  return false
}

export function sight(foot,front,right,up,A,B,world,flags,previous){
  const [x,y,z]=foot,p=world.points,eye=[x,y+1.53,z]
  const area=roomAt(foot,previous)
  let room=area,target=null,best=Infinity
  const dot=(v,w)=>v[0]*w[0]+v[1]*w[1]+v[2]*w[2]
  function project(pt){
    const v=[pt[0]-x,pt[1]-eye[1],pt[2]-z],d=dot(v,front)
    if(d<=.035)return
    const u=dot(v,right)/d,t=dot(v,up)/d
    if(Math.abs(u)>A*.93||Math.abs(t)>B*.93)return
    return {v,error:hypot(u,t)}
  }
  function aim(id,pt,owner,range=1.56,cone=.34){
    if(!pt||hypot(pt[0]-x,pt[2]-z)>range)return
    const hit=project(pt)
    if(!hit||hit.error>cone)return
    const score=hit.error+.009*hypot(...hit.v)
    if(score>=best||obstructed(eye,hit.v,world.blocks,flags.push))return
    best=score;target=id;room=owner
  }
  function test(owner){
    for(const id of targets[owner]||[]){
      switch(id){
        case 'entry':
          if(flags.answered&&!flags.door_echo){
            aim('figure',[-.018,1.21,7.012],owner,1.86,.49)
            aim('figure',p.entry,owner,1.86,.45)
          }else aim(id,p.entry,owner,1.72,.44)
          break
        case 'flashlight':if(!flags.flashlight)aim(id,p[id],owner,1.67,.4);break
        case 'shoe':
          aim(id,flags.loop?[.032,.061,6.745]:p.shoes_out,owner)
          aim(id,p.shoe,owner)
          break
        case 'photo':aim(id,flags.push?[p.photo[0]-.796,...p.photo.slice(1)]:p.photo,owner);break
        case 'push':if(!flags.push)aim(id,p.push,owner,1.53,.43);break
        case 'diary':if(flags.push)aim(id,p.diary,owner,1.64,.48);break
        case 'table':
          aim(id,p.table,owner,1.84,.42)
          aim(id,[-2.56,.89,5.63],owner,1.87,.42)
          if(flags.loop&&!flags.chair&&!flags.diary)aim(id,[-3.141,1.14,5.011],owner,1.74,.37)
          break
        case 'feet':
          if(flags.diary&&!flags.solved)aim(id,[clamp(x,-3.53,-1.6),.27,clamp(z,5.11,6.25)],owner,1.13,.34)
          break
        case 'monitor':case 'month':
          if(z<p.monitor[2])aim(id,p[id],owner,1.45,.4)
          break
        case 'spring':if(!flags.spring_key)aim(id,[-1.18,1.18,1.637],owner,1.35,.46);break
        case 'parents_bed':
          aim(id,p[id],owner,1.98,.46)
          aim(id,[-3.23,3.89,6.18],owner,2.07,.46)
          aim(id,[-3.22,3.67,5.06],owner,1.76,.44)
          break
        case 'wardrobe':
          aim(id,p[id],owner,1.72,.47)
          aim(id,p.skirt,owner,1.72,.47)
          break
        case 'mingri_laptop':case 'sister_computer':case 'news':
          aim(id,p[id],owner,1.76,.38)
          break
        case 'drawer':if(flags.news)aim(id,p.study_drawer,owner);break
        default:aim(id,p[id],owner)
      }
    }
  }
  if(area==='living'||area==='dining'||area==='foyer'){
    test('living');test('dining');test('foyer')
  }else test(area)
  const seesBed=area==='parents'&&[[-3.21,3.83,6.18],[-3.21,3.85,6.55]].some(pt=>{
    const h=project(pt)
    return h&&!obstructed(eye,h.v,world.blocks,flags.push)
  })
  const entered=previous&&previous!==room&&room!=='stairs'&&room!=='passage'?room:null
  return {room,seesBed,canInspect:target!==null,target,entered}
}

// Both the room texture and the readable desktop use these decorative icons.
export const shortcuts=[['MSN','Messenger'],['Yahoo!奇摩','即時通'],['無名小站'],['KKMan'],['Internet','Explorer'],['Windows','Media Player']]
export function drawShortcut(ctx,i){
  ctx.save()
  function box(x,y,w,h,c){ctx.fillStyle=c;ctx.fillRect(x,y,w,h)}
  function oval(x,y,w,h,c){
    ctx.beginPath();ctx.ellipse(x,y,w,h,0,0,Math.PI*2);ctx.fillStyle=c;ctx.fill()
  }
  function type(s,x,y,size,c){
    ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle=c
    ctx.font='bold '+size+'px Arial,sans-serif';ctx.fillText(s,x,y)
  }
  const navy='#153d74',blue='#238be4',gold='#ffcb36'
  if(i===0){
    for(const [x,y,c] of [[38,12,blue],[19,17,'#69be38']]){
      oval(x,y+21,15,14,navy);oval(x,y+20,14,13,c)
      oval(x,y,11,11,navy);oval(x,y,10,10,c);oval(x-3,y-4,4,3,'#efffff')
    }
  }else if(i===1){
    type('Y!',21,20,35,'#632398')
    oval(37,35,16,16,'#a56525');oval(37,34,15,15,gold)
    for(const x of [32,42])oval(x,31,2,3,navy)
    ctx.beginPath();ctx.arc(37,34,9,.35,Math.PI-.35);ctx.strokeStyle=navy;ctx.lineWidth=2;ctx.stroke()
  }else if(i===2){
    ctx.save();ctx.translate(27,27);ctx.rotate(-.13)
    box(-22,-23,46,49,'#395878');box(-23,-24,46,48,'#fffef2')
    box(-19,-20,38,33,blue);oval(9,-11,6,6,gold)
    box(-19,1,38,12,'#67a444');oval(-5,2,14,7,'#67a444')
    ctx.restore()
  }else if(i===3){
    box(2,5,52,43,'#c9d4db');box(5,8,46,6,navy);box(5,15,46,30,'#111920')
    type('KK',28,31,23,'#71f469')
  }else if(i===4){
    type('e',28,23,74,'#0667bf')
    ctx.beginPath();ctx.ellipse(28,28,30,11,-.68,.3,Math.PI*1.93)
    ctx.strokeStyle=gold;ctx.lineWidth=4;ctx.stroke()
  }else{
    oval(28,27,26,26,navy);oval(28,27,23,23,blue)
    ctx.beginPath();ctx.moveTo(21,12);ctx.lineTo(43,27);ctx.lineTo(21,42);ctx.closePath()
    ctx.strokeStyle='white';ctx.lineWidth=3;ctx.stroke();ctx.fillStyle='#ff9512';ctx.fill()
  }
  box(0,39,17,17,'#607490');box(1,40,15,15,'white')
  ctx.beginPath();ctx.moveTo(4,53);ctx.lineTo(13,43);ctx.lineTo(6,43);ctx.moveTo(13,43);ctx.lineTo(13,50)
  ctx.strokeStyle=navy;ctx.lineWidth=2;ctx.stroke();ctx.restore()
}

// One small atlas for the study CRT and both laptops. The messages and
// headlines come from the same source as the readable investigation panel.
function terminals(canvas,world){
  canvas.width=600;canvas.height=410*3
  const ctx=canvas.getContext('2d')
  ctx.scale(.5,.5)
  ctx.textBaseline='middle'
  function box(x,y,w,h,color){
    ctx.fillStyle=color;ctx.fillRect(x,y,w,h)
  }
  function text(s,x,y,size=32,bold=false,color='#152937',max=1060){
    ctx.fillStyle=color
    ctx.font=(bold?'bold ':'')+size+'px "PingFang TC","Microsoft JhengHei",sans-serif'
    ctx.fillText(s,x,y,max)
  }
  function frame(name,bar){
    box(0,0,1200,820,'#184353')
    box(19,18,1162,777,'#f0f1e9')
    box(20,18,1160,73,'#173a5b')
    box(39,40,28,27,'#cddbd8')
    text(name,88,56,33,true,'#f0f1e9')
    for(let i=0;i<3;i++){
      box(997+57*i,33,49,42,'#d7e2df')
      text(['＿','□','×'][i],1007+i*57,54,28,true)
    }
    box(20,91,1160,57,'#cdd7d1')
    text(bar,49,119,27)
    box(20,744,1160,50,'#cdd7d1')
    text('本機　　／　　離線工作',45,769,24)
    text('中文 (繁體)　　注音',884,769,24)
  }
  frame('城北新聞網　 -　 瀏覽器','◀　▶　　 首頁　 ／　即時新聞　 ／　社會　 ／　北市')
  box(54,176,189,55,'#833a2c')
  text('地 方 新 聞',66,204,30,true,'#f0f1e9')
  text(world.docs.fire_report[1].split('｜')[0],271,204,27)
  text(world.docs.news[0],54,282,57,true)
  box(57,330,1077,3,'#617686')
  world.docs.news[1].split('\n').forEach((row,i)=>text(row,54,385+i*60,35))
  ctx.translate(0,820)
  frame('公用資料夾','訪客　 ／　 共用文件　　　　　春日的個人資料夾已上鎖')
  text('名稱',76,193,29,true)
  box(48,229,1104,2,'#7e9296')
  for(const [i,row] of ['玄關監視器　　原始檔索引','工作申請表'].entries()){
    const y=255+114*i
    box(52,y,1094,96,i?'#e8ece5':'#dee7e5')
    box(78,y+32,65,43,'#c5923f');box(78,y+24,30,15,'#c5923f')
    box(80,y+39,64,35,'#e0b765')
    text(row,168,y+48,36)
  }
  text('2 個項目',59,674,29)
  ctx.translate(0,820)
  const sky=ctx.createLinearGradient(0,0,0,820)
  sky.addColorStop(0,'#275c96');sky.addColorStop(.65,'#76b8d1');sky.addColorStop(.66,'#679763');sky.addColorStop(1,'#215852')
  box(0,0,160,820,sky)
  shortcuts.forEach((labels,i)=>{
    ctx.save()
    ctx.translate(52,20+120*i);drawShortcut(ctx,i)
    ctx.textAlign='center';ctx.shadowColor='#102731';ctx.shadowBlur=3;ctx.shadowOffsetY=1
    labels.forEach((s,j)=>text(s,28,74+j*24,23,true,'white',154))
    ctx.restore()
  })
  ctx.translate(160,0);ctx.scale(1040/1200,1)
  frame('MSN Messenger　-　明日的訊息記錄（本機節錄）','聯絡人　　 動作　　 工具　　 說明　　　　　　　目前狀態　　離線')
  box(20,148,252,596,'#e2e7e2')
  text('聯絡人  ('+world.order.length+')',53,193,29,true)
  world.order.forEach((id,i)=>{
    const y=235+i*90
    if(i===0)box(35,y,225,79,'#235870')
    box(54,y+33,14,14,'#94ada2')
    text(world.people[id],88,y+39,34,i===0,i?'#152937':'#f0f1e9')
  })
  text('與 '+world.people[world.order[0]]+' 的對話',308,190,33,true)
  text('1 / '+Math.ceil(world.threads[world.order[0]].length/8),1042,190,26)
  box(300,224,848,2,'#57737a')
  world.threads[world.order[0]].slice(0,8).forEach((row,i)=>{
    const y=238+61*i
    if(row.date){
      box(301,y,838,57,'#dee3dc');text(row.date,318,y+28,26)
    }else{
      text(row.who,310,y+29,28,true,row.who==='明日'?'#914a39':'#235870')
      text(row.text,419,y+29,29,false,'#152937',730)
    }
  })
}

async function loadScene(g,url,world){
  const {blocks,prints}=world
  const response=await fetch(url('house.bin'))
  if(!response.ok)throw Error('house.bin')
  const data=await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
  const [size,count]=new Uint32Array(data,0,2)
  if(data.byteLength!==8+size*28+count*4)throw Error('house format')
  const program=g.createProgram()
  for(const [type,src] of [[g.VERTEX_SHADER,vs],[g.FRAGMENT_SHADER,fs]]){
    const shader=g.createShader(type)
    g.shaderSource(shader,src)
    g.compileShader(shader)
    if(!g.getShaderParameter(shader,g.COMPILE_STATUS))throw Error(g.getShaderInfoLog(shader))
    g.attachShader(program,shader)
  }
  g.linkProgram(program)
  if(!g.getProgramParameter(program,g.LINK_STATUS))throw Error(g.getProgramInfoLog(program))
  g.useProgram(program)
  g.enable(g.DEPTH_TEST)
  g.bindBuffer(g.ARRAY_BUFFER,g.createBuffer())
  g.bufferData(g.ARRAY_BUFFER,new Uint8Array(data,8,28*size),g.STATIC_DRAW)
  for(let i=0;i<3;i++){
    g.enableVertexAttribArray(i)
    g.vertexAttribPointer(i,i===2?4:3,i===2?g.UNSIGNED_BYTE:g.FLOAT,false,0,12*i*size)
  }
  // Batch by floor and lateral zone. Don't submit a second floor hidden by the ceiling.
  const groups=new Map(),pos=new Float32Array(data,8,3*size),indices=new Uint32Array(data,8+28*size,count)
  for(let i=0;i<count;i+=3){
    const j=indices[i]*3,x=pos[j],y=pos[j+1],z=pos[j+2]
    const group=Math.floor(x/2.5)+10*Math.floor(z/2.5)+(y>=2.94?100:0)
    let b=groups.get(group)
    if(!b){b={low:[99,99,99],high:[-99,-99,-99],ids:[]};groups.set(group,b)}
    for(let h=0;h<3;h++){
      const index=indices[i+h]
      b.ids.push(index)
      for(let k=0;k<3;k++){
        const num=pos[3*index+k]
        if(num<b.low[k])b.low[k]=num
        if(num>b.high[k])b.high[k]=num
      }
    }
  }
  const batches=[]
  let offset=0
  for(const b of groups.values()){
    indices.set(b.ids,offset)
    const center=b.low.map((v,k)=>(v+b.high[k])/2)
    batches.push({center,r:hypot(...b.high.map((v,k)=>v-center[k]))+.49,offset:offset*4,n:b.ids.length})
    offset+=b.ids.length
  }
  g.bindBuffer(g.ELEMENT_ARRAY_BUFFER,g.createBuffer())
  g.bufferData(g.ELEMENT_ARRAY_BUFFER,indices,g.STATIC_DRAW)
  const uniform=name=>g.getUniformLocation(program,name)
  const locs=['eye','front','axis','up','view','story','looped','restored','encounter','taken'].map(uniform)
  const textures=['plaster','grain','stone','cloth'].map(name=>url('props/tex-'+name+'.jpg'))
  const samplers=['bare','wood','stone','linen',null,null,'family','wedding','pool','noiseFrame','cacheFrame','clipping',null,null,'textiles','calico']
  // The first three prints use the photo units. Keep the textile atlas and
  // calico in slots 14/15, within the WebGL 2 minimum fragment texture count.
  for(const [i,jpeg] of prints.entries())textures[[6,7,8,14,15][i]]='data:image/jpeg;base64,'+jpeg
  for(const [i,name] of ['fault','cam0','newspaper'].entries())textures[9+i]=url('props/'+name+'.jpg')
  await Promise.all(textures.map(async (src,i)=>{
    const img=new Image()
    img.src=src
    await img.decode()
    g.activeTexture(g.TEXTURE0+i)
    g.bindTexture(g.TEXTURE_2D,g.createTexture())
    g.texImage2D(g.TEXTURE_2D,0,g.RGB,g.RGB,g.UNSIGNED_BYTE,img)
    g.generateMipmap(g.TEXTURE_2D)
    if(i>=6){
      g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_S,g.CLAMP_TO_EDGE)
      g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_T,g.CLAMP_TO_EDGE)
    }
    g.uniform1i(uniform(samplers[i]),i)
  }))
  // Stamp the door paper and bake the real wall / furniture footprints into
  // two contact-shadow maps, outside the render loop.
  for(const [unit,name] of [[4,'seal'],[5,'shade'],[12,'calendar'],[13,'desks']]){
    const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d')
    if(unit===13){
      terminals(canvas,world)
    }else if(unit===4){
      canvas.width=canvas.height=256
      ctx.fillStyle='white';ctx.textAlign='center';ctx.textBaseline='middle'
      ctx.font='bold 168px Kaiti TC, STKaiti, serif';ctx.fillText('春',128,140)
    }else if(unit===12){
      // Match the hand marks on the November 2006 calendar in house.gd.
      canvas.width=408;canvas.height=602
      ctx.textAlign='center';ctx.textBaseline='middle'
      ctx.fillStyle='#efe9da';ctx.fillRect(0,0,408,602)
      ctx.fillStyle='#873128';ctx.fillRect(0,0,408,104)
      ctx.fillStyle='#f7e1b1';ctx.font='bold 47px serif';ctx.fillText('民國九十五年',204,54)
      ctx.fillStyle='#92332a';ctx.font='bold 115px serif';ctx.fillText('11',204,201)
      ctx.font='bold 25px serif';ctx.strokeStyle='#ab9781'
      for(let i=0;i<42;i++){
        const x=43+53.6*(i%7),y=319+46*Math.floor(i/7),day=i-9
        ctx.fillStyle=i%7?'#362a22':'#a83e2b'
        if(i<7){ctx.fillText('日一二三四五六'[i],x,y);continue}
        ctx.strokeRect(x-26.8,y-23,53.6,46)
        if(day<1||day>30)continue
        ctx.fillText(day,x,y)
        if([17,19,23].includes(day)){
          ctx.beginPath();ctx.ellipse(x,y,23,19,.12*day,0,Math.PI*2)
          ctx.save();ctx.strokeStyle='#932421';ctx.lineWidth=3;ctx.stroke();ctx.restore()
        }
        if(day===16){
          ctx.fillStyle='#952020';ctx.fillRect(x+16,y-6,4,17)
          ctx.fillStyle='#c68937';ctx.fillRect(x+16,y-14,4,7)
        }
        if(day===20){
          ctx.save();ctx.fillStyle='#352851';ctx.font='10px serif'
          ctx.fillText('早上八點',x,y+16);ctx.restore()
        }
      }
    }else{
      canvas.width=320;canvas.height=1024
      ctx.fillStyle='white';ctx.fillRect(0,0,320,1024)
      ctx.shadowColor='#000c';ctx.shadowBlur=20;ctx.fillStyle='#555'
      for(const [x,h,z,r,t,b] of blocks)for(const y of [0,3]){
        if(h<y+.4&&t>y+.2)
          ctx.fillRect((x+5)*32,(z+8)*32+(y?512:0),(r-x)*32,(b-z)*32)
      }
    }
    g.activeTexture(g.TEXTURE0+unit)
    g.bindTexture(g.TEXTURE_2D,g.createTexture())
    g.texImage2D(g.TEXTURE_2D,0,g.RGBA,g.RGBA,g.UNSIGNED_BYTE,canvas)
    g.generateMipmap(g.TEXTURE_2D)
    g.uniform1i(uniform(name),unit)
  }
  return (eye,front,right,up,A,B,lamp,flags,breath)=>{
    g.clearColor(.015,.02,.028,1)
    g.clear(g.COLOR_BUFFER_BIT|g.DEPTH_BUFFER_BIT)
    g.viewport(0,0,g.canvas.width,g.canvas.height)
    const axes=[eye,front,right,up]
    axes.forEach((v,i)=>g.uniform3fv(locs[i],v))
    g.uniform2f(locs[4],A,B)
    g.uniform4f(locs[5],lamp?1:0,flags.push?1:0,flags.occupied?breath:0,flags.answered?1:0)
    g.uniform1f(locs[6],flags.loop?1:0)
    g.uniform1i(locs[7],flags.cache?1:0)
    g.uniform1i(locs[9],flags.flashlight?1:0)
    g.uniform4i(locs[8],flags.answered&&!flags.door_echo?1:0,
      flags.loop&&!flags.chair&&!flags.diary?1:0,flags.diary&&!flags.solved?1:0,flags.spring_key?1:0)
    for(const b of batches){
      const v=b.center.map((c,i)=>c-eye[i])
      const dot=vec=>v[0]*vec[0]+v[1]*vec[1]+v[2]*vec[2]
      b.depth=dot(front)
      b.show=b.depth>=-b.r && b.depth<10+b.r && Math.abs(dot(right))<=b.depth*A+b.r*hypot(1,A) && Math.abs(dot(up))<=b.depth*B+b.r*hypot(1,B)
    }
    batches.sort((a,b)=>a.depth-b.depth)
    for(const b of batches)if(b.show)g.drawElements(g.TRIANGLES,b.n,g.UNSIGNED_INT,b.offset)
  }
}

export async function roam(canvas,url,world,api){
  const g=canvas.getContext('webgl2',{alpha:false,antialias:false,powerPreference:'low-power'})
  if(!g||!window.DecompressionStream)return null
  const draw=await loadScene(g,url,world)
  const keys=new Set(),joy=document.querySelector('#stick'),knob=joy.firstElementChild
  let foot=[0,0,0],yaw=0,pitch=0,active=false,dirty=true,last=0,lastStep=0,walking=0
  let previous=null,ticket=0,drag=null,stick=null,dx=0,dz=0
  function reset(){
    keys.clear();stepJoy(0,0);drag=stick=null
  }
  function stepJoy(x,y){
    const r=joy.clientWidth*.33||32,ratio=Math.max(r,hypot(x,y))
    dx=x/ratio;dz=-y/ratio;knob.style.transform=`translate(${dx*r}px,${-dz*r}px)`
  }
  joy.onpointerdown=e=>{
    if(stick!==null)return
    joy.setPointerCapture(e.pointerId);stick=e.pointerId;joy.onpointermove(e)
  }
  joy.onpointermove=e=>{
    if(stick!==e.pointerId)return
    const b=joy.getBoundingClientRect()
    stepJoy(e.clientX-b.left-b.width/2,e.clientY-b.top-b.height/2)
  }
  joy.onlostpointercapture=()=>{stick=null;stepJoy(0,0)}
  canvas.onpointerdown=e=>{
    if(drag)return
    canvas.setPointerCapture(e.pointerId)
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,dist:0}
  }
  canvas.onpointermove=e=>{
    if(!drag||drag.id!==e.pointerId)return
    const x=e.clientX-drag.x,y=e.clientY-drag.y
    const s=3.35/Math.max(400,innerWidth,innerHeight)
    yaw+=x*s;pitch=clamp(pitch-y*s,-1.28,1.21);dirty=true
    drag.dist+=hypot(x,y);drag.x=e.clientX;drag.y=e.clientY
  }
  canvas.onpointerup=e=>{if(drag?.id===e.pointerId&&drag.dist<6)api.use()}
  canvas.onlostpointercapture=()=>{drag=null}
  window.addEventListener('keydown',e=>{if(active)keys.add(e.code)})
  window.addEventListener('keyup',e=>keys.delete(e.code))
  window.addEventListener('blur',reset)
  window.addEventListener('resize',()=>{dirty=true})
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();active=false;api.lost()})
  const held=k=>+keys.has(k)
  function frame(now){
    if(!active)return
    ticket=requestAnimationFrame(frame)
    if(now-last<21&&!dirty)return
    const dt=clamp((now-last)*.001,0,.084)
    last=now
    const turn=held('ArrowRight')-held('ArrowLeft')
    const u=dx+held('KeyD')-held('KeyA'),f=dz+held('KeyW')-held('KeyS')+held('ArrowUp')-held('ArrowDown')
    yaw+=turn*dt*1.95
    const flags=api.flags()
    if(u||f){
      const speed=dt*1.91/Math.max(1,hypot(u,f))
      const point=walk(world.blocks,foot,(cos(yaw)*u+sin(yaw)*f)*speed,(sin(yaw)*u-cos(yaw)*f)*speed,flags)
      walking+=hypot(point[0]-foot[0],point[2]-foot[2])
      if(walking-lastStep>.88){api.step(point[1]);lastStep=walking}
      foot=point
      dirty=true
    }
    if(!turn&&!dirty&&!(flags.occupied&&foot[1]>2.8&&foot[2]>1.7&&foot[0]<-1.1))return
    dirty=false
    const width=canvas.clientWidth,height=canvas.clientHeight
    if(!width||!height){dirty=true;return}
    const ratio=Math.min(devicePixelRatio,1.55,Math.sqrt(990000/(width*height)))
    if(canvas.width!==Math.round(width*ratio)||canvas.height!==Math.round(height*ratio)){
      canvas.width=Math.round(width*ratio);canvas.height=Math.round(height*ratio)
    }
    const a=width/height,B=clamp(.75/Math.sqrt(a*.82),.65,1.25),A=B*a
    const eye=[foot[0],foot[1]+1.53+sin(walking*7.12)*.019,foot[2]]
    const front=[sin(yaw)*cos(pitch),sin(pitch),-cos(yaw)*cos(pitch)],right=[cos(yaw),0,sin(yaw)]
    const up=[-sin(yaw)*sin(pitch),cos(pitch),cos(yaw)*sin(pitch)]
    const seen=sight(foot,front,right,up,A,B,world,flags,previous)
    previous=seen.room
    api.look(foot,front,seen)
    draw(eye,front,right,up,A,B,api.lamp(),flags,1+.048*sin(now*.0022))
  }
  return {
    pose(){return {foot:foot.slice(),yaw,pitch}},
    enter(camera){
      if(camera?.foot){
        previous=null
        foot=camera.foot.slice()
        yaw=camera.yaw;pitch=clamp(camera.pitch,-1.28,1.21)
      }else if(camera){
        previous=null
        const {spawn:[x,y,z],target:[a,b,c]}=camera
        foot=[x,Math.round(y),z]
        yaw=Math.atan2(a-x,z-c)
        // Keep the mat and both pairs of slippers inside wide phone views.
        const aim=Math.abs(x)<1.24&&z>5.29&&c>6.8?Math.min(b,.78):b
        pitch=Math.atan2(aim-y-1.53,hypot(a-x,c-z))
      }
      dirty=true
      if(!active){active=true;last=performance.now();ticket=requestAnimationFrame(frame)}
    },
    stop(){active=false;cancelAnimationFrame(ticket);reset()},
    update(){dirty=true}
  }
}
