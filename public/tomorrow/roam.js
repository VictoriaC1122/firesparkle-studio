// Reuse chapter I's measured set, collision fixtures and scene cameras.
const vs=`#version 300 es
precision highp float;
layout(location=0) in vec3 pos;
layout(location=1) in vec3 n;
layout(location=2) in vec4 rgba;
layout(location=3) in float joint;
layout(location=4) in float part;
uniform highp sampler2D movement;
uniform int reflected;
uniform float recoil;
flat out float opacity;
uniform vec3 gate,boxPivot;
uniform vec2 angles;
uniform bvec4 reveal;
uniform bvec3 remembered;
uniform vec3 eye,axis,up,front;
uniform vec2 view;
uniform vec3 frustum;
uniform float looped;
uniform bvec4 encounter;
uniform bool tapClosed;
uniform bool taken;
uniform vec4 story;
out vec3 v, normal, albedo;
flat out int kind;
// Chapter I quilt.gdshader, evaluated in the double bed’s local coordinates.
// The loose fold is a draft in the linen, not a solid under the quilt.
float rise(vec2 at,vec2 radii){
  vec2 d=at/radii;
  return exp(-dot(d,d));
}
float support(vec2 q){
  float inhale=clamp((story.z-1.)*10.,0.,1.);
  float x=q.x+.23-.08*recoil;
  float z=q.y+.17*sin(3.8*x)-.035*inhale;
  float lifted=(.079+.063*inhale)*rise(vec2(x,z+.21),vec2(.61,.245));
  float seam=.051*rise(vec2(x,z+.41-.13*x),vec2(.59,.058));
  float fold=.087*rise(vec2(x+.14,z-.34+.31*x),vec2(.56,.13));
  float hem=(.054+.068*recoil)*rise(vec2(x-.13,z-.58-.12*x),vec2(.34,.085));
  return lifted+seam+fold+hem;
}

void main(){
  kind=int(rgba.w);
  vec3 p=pos;
  normal=normalize(n);
  opacity=1.;
  if(part>.5){
    int id=int(part);
    vec4 info=texelFetch(movement,ivec2(3,id),0);
    if(info.x<=0. || (info.y>0. && int(info.y)!=reflected)){
      gl_Position=vec4(2.,2.,2.,1.);return;
    }
    opacity=info.x;
    if(info.w>.5){
      // washcloth.gdshader. Only the fold below the pipe is wrung.
      vec2 uv=rgba.xy/255.;
      float pull=info.z;
      float delayed=pull-smoothstep(.19,.94,uv.y)*1.04;
      float end=smoothstep(.21,.96,uv.y);
      float side=smoothstep(-.057,.057,p.x-2.761)*2.-1.;
      float curl=sin(delayed)*side;
      p.x+=.0048*side*sin(.631*pull)-.009*end*sin(delayed);
      p.y+=.01*curl+.002*cos(uv.x*33.+delayed);
      p.z+=.011*cos(delayed)*side+.008*end*sin(uv.x*16.+delayed);
      float clutch=smoothstep(.03,.052,abs(p.x-2.761))*(1.-smoothstep(.25,.49,uv.y));
      p.z-=.0024*clutch;
      p.y+=.0026*clutch*sin(pull-.39)*side;
      normal=normalize(normal+vec3(.105*cos(delayed+uv.x*6.2),0.,.06*curl));
    }
    vec4 a=texelFetch(movement,ivec2(0,id),0);
    vec4 b=texelFetch(movement,ivec2(1,id),0);
    vec4 c=texelFetch(movement,ivec2(2,id),0);
    mat3 rot=transpose(mat3(a.xyz,b.xyz,c.xyz));
    p=rot*p+vec3(a.w,b.w,c.w);
    normal=normalize(rot*normal);
  }
  if(joint==1.){
    mat2 turn=mat2(cos(angles.x),-sin(angles.x),sin(angles.x),cos(angles.x));
    p.xz=gate.xz+turn*(p.xz-gate.xz);
    normal.xz=turn*normal.xz;
  }else if(joint==2.){
    mat2 turn=mat2(cos(angles.y),sin(angles.y),-sin(angles.y),cos(angles.y));
    p.xy=boxPivot.xy+turn*(p.xy-boxPivot.xy);
    normal.xy=turn*normal.xy;
  }else if((joint==3.&&!reveal.x)||(joint==4.&&!reveal.y)||(joint==5.&&!reveal.z)||(joint==6.&&!reveal.w)
    ||(joint==7.&&remembered.x)||(joint==8.&&!remembered.x)
    ||(joint==9.&&remembered.y)||(joint==10.&&remembered.z)){
    gl_Position=vec4(2.,2.,2.,1.);return;
  }
  // Bits 4 and 5 identify the movable chest and the papers underneath.
  // Bits 6 and 7 distinguish each slipper's pivot, matching slippers.gd.
  if(kind==237&&tapClosed){gl_Position=vec4(2.,2.,2.,1.);return;}
  if(kind==227){
    if(taken){gl_Position=vec4(2.,2.,2.,1.);return;}
    kind=0;
  }else if(kind>=192 && kind<208){
    bool show=kind==192?encounter.x:kind==193?encounter.y:encounter.z;
    if(!show){gl_Position=vec4(2.,2.,2.,1.);return;}
    kind=kind==194?0:251;
  }else if(kind>=64 && kind<192){
    if(looped>.5){
      vec2 pivot=kind>=128?vec2(-.176,6.922918):vec2(-.312,6.942912);
      p.xz=2.*pivot+vec2(.276,-.18)-p.xz;
      normal.xz*=-1.;
    }
    kind=kind%64;
  }
  if(kind>=32 && kind<64){
    if(story.y<=0.){gl_Position=vec4(2.,2.,2.,1.);return;}
    kind-=32;
  }
  if(kind>=16 && kind<32){p.x-=.796*story.y;kind-=16;}
  if(kind==251&&reflected<0){gl_Position=vec4(2.,2.,2.,1.);return;}
  if(kind==241){p.x-=.796*story.y;kind=239;}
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
  if(kind==1){
    int bits=int(rgba.z);
    albedo=vec3((rgba.xy+256.*vec2((bits>>2)&7,bits>>5)-1024.)/256.,float(bits&3));
  }
  if(kind==8)albedo.z=underfold;
  float z=dot(v,front);
  vec2 xy=vec2(dot(v,axis),dot(v,up))-frustum.xy*z;
  float near=frustum.z;
  gl_Position=vec4(xy/view,near>0.?z+2.*near*(z-14.2)/(14.2-near):1.005*z-.071,z);
}`
const fs=`#version 300 es
precision highp float;
in vec3 v, normal, albedo;
flat in int kind;
flat in float opacity;
uniform vec3 changes;
uniform vec4 trailLight;
uniform vec2 memoryLights;
out vec4 pixel;
uniform sampler2D bare, linen, seal, shade, prints, reflection;
uniform highp sampler2DShadow shadowMap;
uniform int mirrorID;
uniform highp int reflected;
uniform bool shadows;
uniform highp sampler2DArray finishes;
uniform highp sampler3D solids;
uniform vec3 phase;
uniform sampler2D noiseFrame, cacheFrame, clipping, calendar, desks, textiles, calico;
uniform bool restored;
uniform bvec4 encounter;
uniform bool taken;
uniform vec3 eye,front,axis,up;
uniform vec2 view;
uniform vec4 story;
uniform float looped;
float source(vec3 q,vec3 N,float range){
  float r2=dot(q,q);
  // Keep a strip of bounced light, but don't illuminate the next room.
  float fade=max(0.,1.-r2/(range*range));
  return fade*(.12+.88*max(0.,dot(q,N)*inversesqrt(.001+r2)))/(1.+r2*.54);
}
// Use a second, much broader window reflection on polished surfaces only.
float sheen(vec3 q,vec3 ray){
  float r2=dot(q,q);
  float h=max(0.,dot(q,ray)*inversesqrt(.001+r2));
  h*=h; h*=h; h*=h;
  float soft=h*h,glint=soft*soft;
  return (.62*soft+.94*glint*glint)*max(0.,1.-r2*.054)/(1.+.16*r2);
}
// Project the hand-held reflector from flashlight.gd. The lens is a little
// off-centre within its 24-degree cone, with a much wider, soft bounce.
float reflector(vec3 q){
  float reach=dot(q,vec3(-.10667,-.04898,.99309));
  if(reach<=.001)return 0.;
  vec2 plane=vec2(dot(q,vec3(.99428,0.,.10680)),dot(q,vec3(-.00523,.99880,.04870)));
  float r=length(plane*(2.246/reach)-vec2(.024,.028));
  float centre=1.-smoothstep(.16,.98,r);
  float ring=1.-smoothstep(.0,.092,abs(r-.826));
  float bounce=1.-smoothstep(.04,2.62,r);
  return .028+.62*bounce+.232*centre+.036*ring;
}
// Two soles per pair. Only shade the floor and mat, never the uppers.
float slippers(vec2 offset,float scale){
  offset.x=abs(offset.x)-.068;
  vec2 q=offset*vec2(14.9,7.4)/scale;
  return .50+.50*smoothstep(.42,1.68,dot(q,q));
}
float stitch(float d,float w){
  return 1.-smoothstep(w,w+max(.0006,fwidth(d)*.72),abs(d));
}
float fissure(vec2 st,vec2 a,vec2 b,float progress){
  vec2 axis=normalize(b-a),d=st-a;
  float u=dot(axis,d),v=dot(vec2(-axis.y,axis.x),d),tip=length(b-a);
  float bend=.004*sin(u*113.)+.002*sin(u*194.);
  float gap=abs(v+bend*smoothstep(.0,.016,min(u,tip-u)));
  return stitch(gap,.00047)*step(0.,u)*step(u,tip*progress);
}
vec2 motif(vec2 at,vec2 corner){
  return corner+vec2(.007)+.486*abs(fract(at*.5)*2.-1.);
}
vec3 finishAt(float i,vec2 q){
  return texture(finishes,vec3(q,i)).rgb;
}
// Project tangent-space relief onto the same board or wall axes as the
// colour layer. Keep contact shading on the smooth geometry normal.
vec3 relief(vec3 n,vec3 pos,vec2 coord,vec2 bump){
  vec3 u=cross(dFdy(pos),n),v0=cross(n,dFdx(pos));
  vec3 x=u*dFdx(coord).x+v0*dFdy(coord).x;
  vec3 y=u*dFdx(coord).y+v0*dFdy(coord).y;
  return normalize(n+(x*bump.x-y*bump.y)*inversesqrt(max(1e-16,max(dot(x,x),dot(y,y)))));
}
float contactLight(vec3 p,vec3 n,vec3 a){
  vec3 size=vec3(10.,6.25,16.);
  vec3 q=p+vec3(5.,.125,8.);
  vec3 bias=n*(.1875/max(a.x,max(a.y,a.z)));
  float nearWall=textureLod(solids,(q+bias)/size,1.).r;
  float farWall=textureLod(solids,(q+2.*bias)/size,2.).r;
  float mask=.49*nearWall+.39*farWall;
  // Solid collision volumes may enclose the legs or shelves of a table.
  if(a.y<.55&&nearWall>.82)mask*=.54;
  vec3 box=abs(p+bias-vec3(-3.0525-.796*story.y,.4765,3.942))-vec3(.8155,.4065,.275);
  mask=max(mask,.54*(1.-smoothstep(.0,.18,length(max(box,vec3(0.))))));
  return 1.-min(.57,mask);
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
  if(kind==251){
    // silhouette.gdshader. The lower hem wicks away and the sides
    // feather into the room. Light passes through the ink.
    float side=abs(albedo.x*2.-1.);
    float wick=.035*sin(37.*albedo.x)+.027*sin(67.*albedo.x);
    float density=smoothstep(.04,.985,opacity)*smoothstep(.0,.29,albedo.y+wick)*(1.-smoothstep(.72,1.,side));
    float noise=fract(52.982*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))));
    if(noise>density)discard;
    pixel=vec4(.0023,.0032,.0037,1.);
    return;
  }
  vec3 p=v+eye,d=normalize(v),N=normalize(normal);
  if(dot(N,d)>0.) N=-N;
  vec3 a=abs(N);
  vec2 uv=a.y>a.x && a.y>a.z?p.xz:(a.x>a.z?p.zy:p.xy);
  vec3 base=albedo;
  vec3 emission=vec3(0.);
  float coverage=1.;
  // Keep horizontal faces on their own floor. mod(y,3) was unstable at
  // y=0 and y=3 and made the contact shadows sparkle as the camera moved.
  float upper=step(2.977,p.y),height=clamp(p.y-3.*upper,0.,3.);
  float grit=texture(bare,uv*.64).r;
  float stain=texture(bare,uv*.207+vec2(.38,.16)).r;
  float gloss=0.;
  bool commonStair=p.z>7.43||p.y<-.18;
  if(commonStair)height=p.y+(p.z>11.55?1.5:p.y< -1.49?3.:0.);
  float occlusion=commonStair?1.:contactLight(p,N,a);
  bool top=a.y>max(a.x,a.z);
  vec2 at=top?uv:uv*vec2(1.,-1.);
  if(kind>=224 && kind<=226){
    // Dark glass, warm scanlines on the study CRT and two dimmer LCDs.
    vec2 t=clamp(albedo.xy,.003,.997);
    vec2 edge=t*2.-1.;
    float rim=dot(edge,edge);
    vec3 rgb=texture(desks,vec2(t.x,(t.y+float(kind-224))/3.)).rgb;
    float line=kind==224?.034*cos(663.*t.y)*(1.-smoothstep(.002,.005,fwidth(t.y))):0.;
    rgb*=vec3(.92,.99,1.)*(.936-.112*rim+line);
    pixel=vec4(rgb*(kind==224?changes.y:1.)+vec3(.017,.035,.042),1.);
    return;
  }
  if(kind>=10&&kind<=12){
    base=texture(prints,vec2(albedo.x,(clamp(albedo.y,.003,.997)+float(kind-10))/6.)).rgb;
  }
  if(kind==250){
    vec2 uv=clamp(albedo.xy,vec2(.004),vec2(.996));
    if(changes.x>.5)uv.x=.504+.492*uv.x;
    base=texture(prints,vec2(uv.x,(uv.y+3.+changes.x)/6.)).rgb;
  }
  if(kind==10){
    float f=smoothstep(.22,.68,phase.z);
    vec2 hit=vec2(.226,.759),t=albedo.xy;
    float crack=max(fissure(t,hit,vec2(.012,.637),f),fissure(t,hit,vec2(.331,1.),f));
    crack=max(crack,fissure(t,hit,vec2(.403,.581),f));
    crack=max(crack,fissure(t,vec2(.403,.581),vec2(.687,.493),f)*smoothstep(.64,.91,f));
    crack=max(crack,fissure(t,hit,vec2(.019,.806),f));
    base=mix(base,vec3(.84,.82,.76),crack*.59*f);
  }else if(kind==11||kind==12){
    gloss=.19;
  }else if(kind==13){
    // No footage on the screen before the player recovers the cache.
    vec2 screen=vec2(.15,.083)+albedo.xy*vec2(.70,.743);
    vec3 feed=texture(cacheFrame,screen).rgb;
    if(!restored){
      // Show the broken analogue signal, reserving the error dialog for inspection.
      vec2 uv=vec2(screen.x,.08+.19*fract(screen.y*3.));
      float snow=texture(noiseFrame,uv).g+texture(bare,screen*1.8).r*.37;
      float line=.017*cos(screen.y*173.)+.018*sin(screen.y*45.);
      float speck=fract(52.982*fract(dot(floor(screen*vec2(212.,112.)),vec2(.06711056,.00583715))))-.5;
      feed=vec3(.82,.87,.84)*(.143+snow*.39+line+.144*speck);
    }
    if(changes.z>0.)feed=mix(feed,texture(prints,vec2(screen.x,(screen.y+5.)/6.)).rgb,changes.z);
    pixel=vec4(feed*.75+vec3(.012,.031,.035),1.);
    return;
  }else if(kind==14){
    // The inspection still includes the table around the folded newspaper.
    vec2 page=mix(vec2(.17,.157)+albedo.xy*vec2(.65,.0),
                  vec2(.142,.895)+albedo.xy*vec2(.71,.0),albedo.y);
    base=texture(clipping,page).rgb;
  }else if(kind==15){
    vec2 day=clamp(vec2(2.214-p.x,1.767-p.y)/vec2(.408,.602)+.5,.001,.999);
    base=texture(calendar,day).rgb*.67;
  }else if(kind==239){
    // Actual printed strokes share the light and smoke of their backing.
    vec4 ink=texture(seal,albedo.xy*(255./256.));
    base=ink.rgb/max(.001,ink.a);
    float limit=albedo.z*2.55;
    coverage=ink.a*(limit>0.?1.-smoothstep(limit-.18,limit,length(v)):1.);
  }else if(kind==9 && textureSize(seal,0).x==256){
    vec2 mark=vec2(-p.x,1.85-p.y)/.229+.5;
    if(all(greaterThan(mark,vec2(0))) && all(lessThan(mark,vec2(1))))
      base=mix(base,vec3(.96,.78,.50),texture(seal,mark).r);
  }else if(kind==1){
    int species=int(albedo.z+.5);
    vec3 tint=species==0?vec3(.51,.327,.226):species==1?vec3(.34,.202,.137):
      species==2?vec3(.676,.509,.368):vec3(.287,.154,.114);
    vec2 q=albedo.xy;
    float veneer=finishAt(1.,motif(q,vec2(0.))).r;
    float wood=finishAt(6.,q).r;
    base=tint*clamp(.98+2.7*(wood-.26)+1.56*(veneer-.46),.37,1.64);
    float edge=smoothstep(.022,.17,1.-max(a.x,max(a.y,a.z)));
    base*=vec3(1.025,1.,.98)*(.96+.24*edge);
    gloss=.17+.25*veneer+.15*edge;
    N=relief(N,p,q,(finishAt(7.,q).rg-.493)*1.63);
  }else if(kind==2||kind==231){
    bool stairs=kind==231;
    vec2 q=at*(stairs?.208:.26);
    vec3 stone=finishAt(0.,motif(at*(stairs?2.26:1.86)+vec2(.19,.34),vec2(0.)));
    vec3 salt=finishAt(0.,motif(vec2(at.y,-at.x)*2.74+.1,vec2(0.)));
    vec3 chips=mix(stone,salt,.23+.34*stain);
    base*=clamp(.96+(chips-vec3(.514,.478,.439))*1.63+1.04*(finishAt(4.,q).r-.537),.24,1.72);
    gloss=.37+.23*chips.r;
    if(!stairs&&top&&height<.06){
      vec2 strip=abs(fract((at+vec2(.183,.297))/1.115)-.5)*1.115;
      float seam=min(strip.x,strip.y);
      float brass=stitch(seam,.00173)*(1.-smoothstep(.004,.028,fwidth(seam)));
      base=mix(base,vec3(.57,.446,.342)*(.45+grit),brass);
      gloss+=.32*brass;
    }
    N=relief(N,p,q,(finishAt(5.,q).rg-.5)*1.5);
  }else if(kind==242){
    // The wet room is fitted with 15 cm glazed tile above 5 cm mosaics.
    vec3 offset=p-vec3(1.412,.016,-3.35);
    vec2 plane=vec2(a.x>.6?offset.z:offset.x,top?offset.z:offset.y);
    float side=top?.05:.15;
    vec2 grid=plane/side,index=floor(grid),q=fract(grid);
    vec2 edges=min(q,1.-q)*side;
    float nearest=min(edges.x,edges.y);
    float aa=max(.00022,.43*max(fwidth(plane.x),fwidth(plane.y)));
    float seam=1.-smoothstep(.0014-aa,.0014+aa,nearest);
    bool green=top||index.y<8.;
    bool flower=!top&&index.y==8.&&mod(index.x,3.)==1.;
    vec2 cell=vec2(green?1.:0.,flower?1.:0.);
    vec2 scan=.011+.478*vec2(q.x,1.-q.y);
    vec2 gx=dFdx(grid)*.478,gy=dFdy(grid)*.478;
    base=textureGrad(finishes,vec3(cell*.5+scan,11.),gx,gy).rgb;
    vec3 grout=textureGrad(finishes,vec3(.5+scan,11.),gx,gy).rgb;
    if(top){
      float seed=fract(sin(dot(index,vec2(25.67,46.32)))*43758.47);
      base*=mix(vec3(.48,.63,.62),vec3(.74,.82,.79),seed);
      vec2 line=min(index,vec2(67.,52.)-index);
      if(min(line.x,line.y)==2.)base*=.46;
      if(min(line.x,line.y)==3.)base=vec3(.68,.66,.62);
    }else if(green)base*=index.y==0.?vec3(.59,.72,.73):vec3(.87,.98,1.03);
    else if(index.y==8.&&!flower)base*=1.-.32*stitch(edges.y-.018,.0016);
    base=mix(base,grout*.85,seam)*(.82+.19*grit);
    gloss=.47*(1.-seam);
    N=relief(N,p,grid,sign(q-.5)*exp(-pow(abs(edges-.0022)*391.,vec2(2.)))*.216);
  }else if(kind==232){
    float size=top?.23:.199;
    vec2 grid=at/size+vec2(.32,.137);
    vec2 inset=(.5-abs(fract(grid)-.5))*size;
    float gap=min(inset.x,inset.y);
    float grout=stitch(gap,.0016+.00068*grit);
    vec2 q=vec2(at.x-at.y,at.x+at.y)*.575;
    float glaze=finishAt(0.,motif(grid,vec2(.5,0.))).r;
    base*=clamp(.88+.45*(glaze-.74)+.52*(finishAt(8.,q).g-.59),.56,1.28)*(1.-.48*grout);
    if(!top)base*=1.-.45*(stitch(height-2.297,.005)+stitch(height-2.324,.0025));
    gloss=.65*(1.-grout);
    vec2 bevel=sign(fract(grid)-.5)*exp(-pow(abs(inset-.0022)*391.,vec2(2.)))*.225;
    N=relief(N,p,grid,bevel+(finishAt(9.,q).rg-.5)*.7);
  }else if(kind==234||kind==5){
    bool steel=kind==234;
    vec2 q=at*(steel?1.21:3.64);
    vec3 finish=finishAt(1.,motif(q,steel?vec2(.5,0.):vec2(0.,.5)));
    if(steel){
      base=mix(base,finish,.72)*(.78+.37*grit);
      gloss=.48+.13*stain;
    }else{
      base*=.48+.91*finish.g;
      gloss=.97;
    }
    N=relief(N,p,q,(finishAt(3.,q).rg-.5)*(steel?.47:.22));
  }else if(kind==245||kind==247||kind==248){
    float layer=kind==245?12.:kind==247?13.:14.;
    base=finishAt(layer,albedo.xy);
    base*=kind==245?.93:clamp(albedo.z*1.594,.60,1.12);
    gloss=kind==245?.19:.13;
  }else if(kind==246){
    // Scuffed enamel around the two cold-storage door handles.
    bool freezer=p.y>1.376;
    vec2 q=vec2(p.z+3.051,p.y-(freezer?1.699:.693));
    vec2 edge=vec2(.5405,freezer?.3115:.661)-abs(q);
    float lip=stitch(min(edge.x,edge.y)-.012,.0016);
    float touch=length((q-vec2(.382,freezer?-.147:.464))*vec2(7.4,3.6));
    float scuff=texture(bare,q*vec2(2.8,.67)).r;
    base=vec3(.70,.735,.632)*(.91+.13*scuff+.05*grit);
    base*=1.-.33*lip-.28*(1.-smoothstep(.18,.51,touch));
    gloss=.27+.14*lip+.08*(1.-smoothstep(.4,1.05,touch));
  }else if(kind==249){
    vec2 weave=vec2(p.x+p.z,-p.y);
    base*=.55+.83*texture(linen,weave*2.6).r;
    base*=.74+.5*texture(calico,weave*1.31).g;
    gloss=.075;
  }else if(kind==243){
    // The wet six-petal pressed panes in the apartment and laundry.
    vec2 cell=fract(at*17.)-.5;
    float petal=cos(6.*atan(cell.y,cell.x+.00001));
    float detail=1.-smoothstep(.009,.038,fwidth(at.x)+fwidth(at.y));
    float lace=detail*(.15*cos(34.*length(cell)+1.7*petal)+.15*petal);
    float ripple=texture(bare,at*vec2(2.4,.51)).r;
    float rain=texture(bare,at*vec2(5.4,2.)).r;
    float middle=1.-smoothstep(.05,.81,length(albedo.xy-.5));
    float veil=(.67+.68*middle)*(.9+lace+.56*(ripple-.5)+.28*(rain-.5));
    vec2 blocks=at*vec2(3.1,4.26)+.22*vec2(rain,ripple)+.026*petal;
    vec2 pane=abs(fract(blocks)-.5);
    float distant=textureLod(bare,floor(blocks)*vec2(.417,.611),3.).r;
    float glow=(1.-smoothstep(.07,.426,max(pane.x,pane.y)))*smoothstep(.59,.72,distant);
    bool laundryDoor=abs(p.z+6.019)<.02;
    vec3 tint=laundryDoor?vec3(.59,.62,.60):vec3(.19,.229,.266);
    base=tint*veil*.63;
    emission=(tint*veil+vec3(.15,.08,.045)*glow)*sqrt(albedo.z);
    if(upper>.5&&p.z>7.2){
      vec2 lobe=(p.xy-vec2(-3.76,4.53))*vec2(4.1,2.6);
      emission+=vec3(.94,1.08,1.21)*exp(-dot(lobe,lobe))*(.6+rain);
    }
    gloss=.39;
    N=relief(N,p,at,detail*vec2(.064*cell.x+.17*(rain-.5),.07*cell.y+.18*(ripple-.5)));
  }else if(kind==244){
    vec2 edge=min(albedo.xy,1.-albedo.xy);
    float streak=texture(bare,albedo.xy*vec2(4.4,1.6)).r;
    float scale=texture(bare,albedo.xy*12.).r;
    float tarnish=(1.-smoothstep(.006,.112,min(edge.x,edge.y)+.08*(scale-.5)+.122*(streak-.48)))
                 *(.23+.77*smoothstep(.43,.68,streak));
    base=mix(vec3(.018,.026,.021),vec3(.215,.131,.064),tarnish);
    if(mirrorID==int(albedo.z*255.+.5))
      emission=texture(reflection,vec2(albedo.x,1.-albedo.y)+.001*(scale-.5)).rgb*vec3(.737,.791,.791)*(1.-tarnish);
    gloss=.054;
  }else if(kind==235){
    vec3 pane=vec3(.19,.29,.32)*(.58+.48*stain+.17*grit);
    float rim=1.-abs(dot(N,d));
    base=mix(pane*.41,vec3(.34,.43,.47),.37*rim*rim);
    gloss=.41+.45*rim;
  }else if(kind==7||kind==233||kind==236){
    vec2 q=at*(kind==7?.39:kind==233?.442:.50);
    float chalk=finishAt(0.,motif(at*1.29,vec2(0.,.5))).r;
    float chip=finishAt(10.,at*.54).r;
    float broken=.35*smoothstep(.48,.59,1.-chip+.08*(1.-stain));
    base*=finishAt(2.,q)*1.48*clamp(.93+.42*(grit-.50)+1.64*(chalk-.842),.39,1.29);
    base*=mix(vec3(1.),vec3(.69,.61,.52),broken);
    if(kind==233&&!top){
      float band=1.-smoothstep(1.007,1.011,height+.004*(grit-.53));
      base*=mix(vec3(1.),vec3(.57,.69,.64),band)*(1.-.46*stitch(height-1.024,.0032));
      gloss=.21*band;
    }
    float damp=1.-smoothstep(.08,.59,height)+smoothstep(1.95,2.9,height);
    float plume=upper<.5?max(.73*(1.-smoothstep(0.,2.45,distance(p.xz,vec2(-.97,7.24)))),
      .71*(1.-smoothstep(0.,2.01,distance(p.xz,vec2(-3.91,3.69))))):
      max(1.-smoothstep(.12,2.28,distance(p.xz,vec2(3.99,-5.93))),.96*(1.-smoothstep(0.,2.65,distance(p.xz,vec2(.72,-5.24)))));
    float dirt=smoothstep(.49,.84,plume*.57+.38*smoothstep(1.1,3.,height)+.51*(stain-.5)+.27*(grit-.53));
    vec3 carbon=finishAt(0.,motif(at*1.32,vec2(.5)));
    base*=mix(vec3(1.),.21+carbon*.61,dirt)*(1.-.14*damp);
    N=relief(N,p,q,(finishAt(3.,q).rg-.50)*(.91+broken));
  }else if(kind==237){
    base=vec3(.656,.807,.825);
    gloss=.93;
  }else if(kind==238){
    vec2 t=albedo.xy;
    float f=texture(bare,t*1.6).r,k=texture(bare,t*7.2).r;
    float spot=1.-smoothstep(.086,.203,length((t-vec2(.35,.713))*vec2(.69,.99))+(f-.75)*.59+(k-.76)*.46);
    base=mix(vec3(.553,.47,.437),vec3(.32,.099,.065),spot);
    base*=(.68+.4*f)*(.51+.87*texture(linen,t*vec2(.54,.7)).r);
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
    if(kind==0||kind==6)gloss=.22;
  }
  float dist=length(v),facing=max(0.,dot(-d,N));
  vec3 ray=reflect(d,N);
  // The house starts at night with the overhead tubes and pendant off.
  // Reduce the fill in two stages, as in game.gd's apply_lighting().
  float fill=1.-.16*phase.x-.15*phase.y;
  vec3 light=vec3(.154,.172,.191)*(.81+.2*N.y+.09*facing)*fill;
  vec3 shine=vec3(0.);
  // Match the apartment's actual moon, pendant, monitor and rim positions.
  // Only shade the current storey, keeping the cost independent of lamp count.
  if(commonStair){
    vec3 landing=vec3(.21,2.26,8.74)-p;
    vec3 window=vec3(.17,.611,12.399)-p;
    vec3 exitLight=vec3(1.031,-.894,8.079)-p;
    float topFloor=smoothstep(-.65,.12,p.y);
    float stair=smoothstep(8.49,10.14,p.z);
    light=vec3(.105,.157,.157)+vec3(.49,.862,.734)*source(landing,N,4.34)*max(topFloor,stair)
         +vec3(.48,.687,.89)*source(window,N,3.852)
         +vec3(.776,.91,.633)*source(exitLight,N,3.86)*max(1.-topFloor,stair);
    shine=vec3(.41,.674,.615)*sheen(landing,ray)*topFloor
         +vec3(.334,.576,.793)*sheen(window,ray)+vec3(.402,.55,.34)*sheen(exitLight,ray)*(1.-topFloor);
    if(kind==235)emission+=vec3(.085,.166,.206)*(.7+grit);
    if(kind==4)emission+=vec3(.526,.745,.646);
  }else if(upper<.5){
    vec3 moon=vec3(-3.322,1.608,6.848)-p;
    vec3 window=vec3(2.667,1.464,6.91)-p;
    if(p.z>3.35){
      float east=1.+.45*phase.y+.36*story.w;
      float moonlight=source(moon,N,3.46);
      light+=vec3(.49,.94,1.34)*moonlight
            +vec3(.57,.70,.89)*east*source(window,N,3.49)
            +vec3(.13,.134,.122)*source(vec3(.012,2.536,4.847)-p,N,3.12)
            +vec3(.26,.178,.109)*(1.-phase.y)*source(vec3(-1.68,2.32,4.269)-p,N,3.55);
      shine=vec3(.35,.55,.78)*(sheen(moon,ray)+east*sheen(window,ray));
      // A broad reflection survives the fine relief of the polished floor.
      if(kind==2&&height<.06)shine+=vec3(.19,.31,.42)*sheen(moon,reflect(d,vec3(0.,1.,0.)));
      // Cool daylight catches the dining-room china and the left window jamb.
      float china=(1.-smoothstep(-4.25,-3.54,p.x))*smoothstep(4.75,5.55,p.z);
      light+=vec3(.108,.174,.25)*china*(.21+.79*max(N.z,0.));
      // Pale porcelain faces the dining window. Its glaze stays visible
      // even after the warm hall fill is cut.
      if(kind==6)light+=vec3(.61,.88,1.08)*moonlight;
      // Low reflected light from the vestibule, including the lens visible
      // on the shoe cabinet before pickup. No cone follows the player here.
      float recess=smoothstep(5.22,6.86,p.z)*(1.-smoothstep(1.08,1.68,abs(p.x)));
      light+=vec3(.211,.169,.10)*recess*(.52+.48*facing)*fill;
      if(!taken&&p.z>6.58&&p.x<-.69){
        vec3 lens=p-vec3(-.7766,.973,6.633);
        float r2=dot(lens,lens);
        light+=vec3(.47,.43,.38)*(1.-smoothstep(.00067,.00171,r2))
              +vec3(.75,.84,.98)*(1.-smoothstep(.00011,.00048,r2));
      }
    }
    if(p.z<5.37){
      vec3 rim=vec3(-4.368,1.743,1.066)-p;
      vec3 stove=vec3(-2.95,1.62,-5.59)-p;
      // Keep the monitor spill close to its bezel. The calendar and wall
      // catch the warmer stair light rather than the monitor's blue cast.
      light+=vec3(.105,.176,.204)*source(vec3(2.18,1.23,3.14)-p,N,1.54)
            +vec3(.064,.187,.233)*source(vec3(1.429,1.93,3.05)-p,N,1.44)
            +vec3(.352,.219,.093)*fill*source(vec3(1.477,2.219,2.639)-p,N,2.72)
            +vec3(.235,.326,.437)*fill*source(rim,N,2.625)
            +vec3(.32,.44,.52)*fill*source(vec3(4.44,1.88,-1.59)-p,N,2.79)
            +vec3(.242,.394,.32)*source(stove,N,3.14)
            +vec3(.023,.061,.044)*(1.-smoothstep(3.2,13.5,dot(stove,stove)));
      shine+=vec3(.13,.19,.245)*sheen(rim,ray);
    }
  }else{
    vec3 rim=p.z>1.59?vec3(-4.377,4.462,6.238):p.z> -3.46?vec3(-4.368,4.743,-1.584):vec3(-4.44,4.486,-5.48);
    rim-=p;
    vec3 sky=vec3(1.60,5.13,-7.352)-p;
    vec3 monitor=vec3(-2.827,4.21,-5.574)-p;
    float crt=(1.-smoothstep(.15,kind==7?7.84:6.25,dot(monitor,monitor)))*(1.-smoothstep(-3.98,-3.51,p.z));
    // The screen casts a broad, soft wash on the plaster behind the desk.
    light+=vec3(.56,.79,1.03)*fill*source(rim,N,2.81)
          +vec3(.48,.56,.63)*source(sky,N,5.8)
          +vec3(.265,.46,.59)*source(monitor,N,2.22)*changes.y
          +(kind==7?vec3(.262,.54,.71):vec3(.093,.253,.364))*crt*changes.y
          +vec3(.215,.202,.158)*fill*source(vec3(-.013,5.54,-2.49)-p,N,3.1)
          +vec3(.17,.24,.33)*source(vec3(-.171,4.39,3.19)-p,N,2.7);
    shine=vec3(.37,.55,.74)*(fill*sheen(rim,ray)+sheen(sky,ray));
    if(kind==2&&height<.06){
      vec3 floorRay=reflect(d,vec3(0.,1.,0.));
      shine+=vec3(.253,.386,.53)*fill*sheen(rim,floorRay);
      vec3 pane=vec3(-3.76,4.58,7.13)-p;
      shine+=vec3(.93,1.34,1.69)*sheen(pane,floorRay)*(.5+.8*grit);
    }
    light+=vec3(.71,.528,.273)*source(vec3(-3.733,4.934,3.052)-p,N,2.762);
    light+=vec3(.23,.207,.122)*source(vec3(.213,4.95,2.56)-p,N,2.77);
  }
  if(upper<.5&&!commonStair){
    // These lights belong to distinct memories. The phone only pulses
    // between the final table memory and lifting the receiver.
    light+=vec3(.48,.17,.055)*memoryLights.x*source(vec3(-.934,1.256,4.298)-p,N,1.41);
    light+=vec3(.59,.70,.81)*memoryLights.y*source(vec3(-2.38,1.753,5.67)-p,N,2.15);
  }
  if(trailLight.w>0.)light+=vec3(.749,.776,.659)*trailLight.w*source(trailLight.xyz-p,N,1.65);
  float beam=max(0.,dot(d,front));
  if(story.x>.001){
    vec3 q=vec3(dot(v,axis),dot(v,up),dot(v,front))-vec3(.092,-.086,.052);
    float torch=story.x*reflector(q)*(1.-.26*phase.y)/(1.+.054*dot(q,q));
    if(upper>.5&&p.z< -4.&&p.x< -1.2)torch*=.833;
    if(shadows&&q.z>.041){
      vec2 st=q.xy/q.z;
      float border=max(abs(st.x),abs(st.y));
      if(border<1.){
        float bias=.000038+(.00012+.00057*(1.-facing))/q.z;
        float lit=texture(shadowMap,vec3(.5+.5*st,1.0025-.0355/q.z-bias));
        torch*=1.-.86*(1.-lit)*(1.-smoothstep(.78,1.,border));
      }
    }
    // Diffuse textiles absorb the hot centre; the window rim remains cool.
    if(kind==8||kind==228||kind==229||kind==230)torch*=.78;
    vec3 incident=normalize(.092*axis-.086*up+.052*front-v);
    float direct=max(0.,dot(incident,N));
    light+=vec3(1.,.819,.598)*torch*(.294+.706*direct);
    float spot=max(0.,dot(ray,incident));
    shine+=vec3(.48,.394,.298)*torch*pow(spot,58.);
  }
  if(kind==4){
    float pendant=1.-smoothstep(.3,.44,length(p-vec3(-2.562,2.13,5.631)));
    light+=vec3(.38,.44,.49)*(1.-pendant);
  }
  // The old paint and calendar pick up warm reflected light on the landing.
  if(kind==233){
    float lit=smoothstep(.18,.66,light.g);
    light*=upper<.5?mix(vec3(.951,.934,.856),vec3(1.29,1.13,.955),lit)
                  :mix(vec3(1.056,1.,.91),vec3(1.23,1.155,.947),lit);
  }
  if(kind==15)light*=vec3(1.47,1.49,1.34);
  // Cotton on the laundry rail absorbs the blue sky and has no hard glint.
  if((kind==0||kind==249)&&upper>.5&&height>1.4&&p.z< -6.62&&p.z> -7.34&&p.x>.8&&p.x<2.29){
    light*=vec3(.943,.845,.735);
    if(p.x<1.5)light*=.873;
    shine*=.17;
  }
  light*=1.-.18*story.w;
  vec2 plan=(p.xz+vec2(5.,8.))/vec2(10.,16.);
  float contact=commonStair?1.:texture(shade,vec2(plan.x,(plan.y+upper)*.5)).r;
  float ao=mix(.13+.87*contact,1.,smoothstep(.01,.61,height));
  ao*=.80+.20*max(a.y,smoothstep(.0,.55,height));
  // These have no collision footprint in the baked floor map. Follow the
  // small pair through the turn, without leaving its shadow on the old spot.
  // Mat trim and fabric tops are .021 and .0275 m; the small soles start at .028.
  if(!commonStair&&height<.0278 && upper<.5 && p.z>6.21 && p.x>-.9 && p.x<.38){
    if(height<.002){
      ao*=slippers(p.xz-vec2(-.543,6.493),1.04);
      ao*=slippers(p.xz-vec2(-.244,6.493),.977);
    }
    ao*=slippers(p.xz-vec2(-.543,6.932),.905);
    ao*=slippers(p.xz-vec2(-.244,6.934)-looped*vec2(.276,-.18),.745);
  }
  ao*=occlusion;
  vec3 c=(base*light+gloss*shine)*ao*.93;
  c*=.87+.25*grit;
  c+=emission*(1.-phase.z*.46);
  if(kind==1)c*=vec3(.93,.898,.844);
  if(kind==2&&height<.06)c*=vec3(.902,.94,.97);
  if(kind==246)c*=.89;
  if(upper>.5&&p.z>3.47&&p.x< -1.2){
    float left=smoothstep(3.94,6.72,p.z);
    c*=mix(vec3(1.),vec3(.632,.676,.748),left);
  }
  if(phase.z>0.){
    // Smoke gathers at the ceiling joint and stains the plaster in streaks.
    float runs=texture(bare,uv*vec2(1.78,.32)).r;
    float plume=1.-smoothstep(.2,1.54,length(p.xz-vec2(-1.24,3.63)));
    float fleck=2.1*(.64*grit+.58*stain+.32*runs-1.23);
    float soot=smoothstep(.48,.76,.267*height+fleck+.24*plume);
    float progress=smoothstep(.0,.83,phase.z);
    c*=mix(vec3(1.),mix(vec3(.87,.84,.80),vec3(.14,.117,.103),soot),progress);
    if(a.y>.9 && height<.04){
      vec2 centre=upper<.5?vec2(-.981,4.77):vec2(.34,-4.19);
      float basin=length((p.xz-centre)*vec2(1.28,.58));
      float poolEdge=basin+.72*(stain-.5)+.25*(grit-.5);
      float wet=(1.-smoothstep(.64,.69,poolEdge))*smoothstep(.27,.9,phase.z);
      c*=1.-.49*wet;
      c+=.45*wet*shine;
    }
    c+=vec3(.008,.006,.005)*soot*progress;
  }
  if(kind==0 && albedo.r<.01 && albedo.g<.01 && albedo.b<.01){
    // No features in the ink; slanted glints only on the cloth.
    float fold=texture(linen,p.xy*vec2(3.2,.53)).r;
    c=vec3(.011,.015,.018)+vec3(.046,.039,.033)*smoothstep(.75,.93,fold)*smoothstep(.05,1.40,height);
  }
  // Roll off highlights as one colour, keeping white paper and brass distinct.
  float peak=max(c.r,max(c.g,c.b));
  c/=1.+max(peak-.62,0.)*.84;
  // Deepen low values gradually without crushing the unlit entrance.
  c*=1.-(.036+.095*story.x)*(1.-smoothstep(.046,.254,peak))*(1.-.85*phase.y);
  c=mix(c,vec3(dot(c,vec3(.213,.715,.072))),.148);
  c=mix(vec3(.033,.046,.054),c,exp(-(.008+.022*phase.z)*dist));
  if(reflected>0){pixel=vec4(c,coverage);return;}
  // The same static film grain and optical falloff as house_stock.gdshaderinc.
  vec2 screen=.5*vec2(dot(d,axis),dot(d,up))/(view*max(.001,beam));
  screen.x*=1.096;
  float edge=smoothstep(.041,.581,dot(screen,screen));
  float tooth=fract(52.982*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))))-.5;
  c=mix(c,vec3(.01,.017,.021),edge*(.58+.016*phase.x));
  pixel=vec4(c+.009*tooth,coverage);
}`
const clamp=(x,lo,hi)=>Math.max(lo,Math.min(x,hi))
const {sin,cos,hypot}=Math

// Locomotion and interaction rays have to agree about the cabinet's position.
function chestOffset(pushed,l,h,t,r){
  return pushed&&l< -2&&l> -3.91&&h<1.42&&t>=3.56&&t<4.33&&r> -2.62 ? .796 : 0
}

// The dog-leg stair starts at 2F. The inner landing connects its two runs.
export const spawn=()=>({foot:[.407,0,5.958],yaw:-2.682,pitch:-.217})
export function walk(blocks,point,dx,dz,flags,angle=flags.door_ajar?1.56:0){
  let [x,y,z]=point
  function step(a,b){
    if(Math.abs(a)>4.7 || b>12.68 || b< -7.39)return
    // The two flights turn at the window, above the separate street lobby.
    // On the upper floor the rail blocks the right flight. Downstairs the
    // partition blocks the left flight. Never snap across this divider.
    const outside=b>7.408||y<0
    if(b>7.17){
      if(y>0||a<-.969||a>1.486)return
      if(y> -1.5){
        if(!flags.door_ajar)return
        if(b<7.658&&Math.abs(a)>.349){
          if(z>7.17||b<=z||Math.abs(a)>.455)return
          a=Math.sign(a)*.345
        }
        const X=a-.521,Z=b-7.408,t=clamp(-X*cos(angle)+Z*sin(angle),0,1.041)
        if(hypot(X+t*cos(angle),Z-t*sin(angle))<.221)return
      }
    }
    if(y< -1.5&&b<7.826)return
    if(!y&&flags.answered&&!flags.door_echo&&b>6.68&&Math.abs(a)<.40&&b>z)return
    const rise=1.5*clamp((2.44-b)/2.04,0,1)
    const run=1.5*clamp((b-9.04)/2.52,0,1)
    const floor=outside?(b>=11.56?-1.5:b<=9.04?(y< -1.5?-3:0):a<.26?-run:run-3)
      :a>.80 && b>=-.59 && b<2.44 ? (a<2.795?rise:3-rise) : (y>1.5?3:0)
    if(Math.abs(floor-y)>.28)return
    if(a< -1.018&&x>=-1.018){
      if(!floor&&!flags.spring_open&&b>-.79&&b<3.5)return
      if(floor===3&&b> -3.46&&b<3.57&&!flags[b>1.59?'parents_open':'sister_open'])return
    }
    if(floor===3&&!flags.wash_open&&a>1.178&&x<=1.178&&b> -3.46&&b<-.65)return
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
  if(y<0||z>7.43)return y< -2.89?'exit':'outside'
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

function obstructed(origin,delta,blocks,pushed,margin=.137){
  const limit=1-margin/hypot(...delta)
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

export function sight(foot,front,right,up,A,B,world,flags,previous,height=1.568){
  const [x,y,z]=foot,p=world.points,eye=[x,y+height,z]
  const room=roomAt(foot,previous),rig=world.rig,D=rig?.D
  let target=D?.catchTarget({eye,front})||(rig?.feet()?'under_table':null)
  if(target)return {room,target}
  let best=1.05
  const inside=flags.box&&!flags.box_closed
  for(const [id,[,size,range,group]] of Object.entries(world.hits)){
    if(id==='bath_curtain'||D?.ids.includes(id)&&!D.visible(id))continue
    const door=['parents','wash','sister','spring'].includes(id)
    const child=id==='child_pair'||id==='child_alone'
    if(door&&flags[id+'_open']||child&&(x>=-1.19||flags.last_memory||flags[id+'_answer']||flags[id+'_seen']))continue
    if(['hanger','flashlight','map_found','push','tap','news_bits'].includes(id)&&flags[id])continue
    if(id==='desk_coins'&&!flags.desk_change||id==='diary'&&!flags.push||id==='parents_bed'&&flags.bed_touched||
       id==='entry'&&flags.door_ajar||id==='under_table'&&height>1||id==='box'&&inside||
       (id==='close_lid'||group==='boxInside')&&!inside||id==='fold_corner'&&flags.box_clothes_folded)continue
    const at=rig?rig.point(id):p[id]
    if(!at)continue
    const a=at[0]-x,b=at[1]-eye[1],c=at[2]-z,dist=hypot(a,b,c)
    if(dist>range||dist<.02||door&&front[0]*Math.sign(a)<.4)continue
    if(rig&&(id==='spring_plate'||id==='mingri_plate')){
      const m=rig.matrices[group],pt=world.pivots[group].at
      if(m[2]*(x-pt[0])+m[10]*(z-pt[2])<=0)continue
    }
    const dot=a*front[0]+b*front[1]+c*front[2]
    if(dot<.01)continue
    let radius=size+.044*dist
    if(!flags[id]&&['diary','letter','monitor','mother_coat','warning','lining','registered_log','appliance_plate','service_receipt'].includes(id))radius+=.055
    let score=hypot(a-dot*front[0],b-dot*front[1],c-dot*front[2])/radius
    if(child&&flags.crouch){
      const t=dot+.285*front[1],off=hypot(a-t*front[0],b+.285-t*front[1],c-t*front[2])
      if(t>0&&off<.205)score=Math.min(score,.63*off)
    }
    if(score>best)continue
    if(id==='bath_drain'){
      const t=(3.605-at[1])/Math.max(.01,-b)
      if(t>=1||at[0]-a*t<3.955)continue
    }else if(obstructed(eye,[a,b,c],world.blocks,flags.push,door?.18:.137)&&id!=='under_table')continue
    best=score;target=id
  }
  if(!target&&!flags.door_ajar&&z>6.85&&z<7.4&&Math.abs(x)<.53&&front[2]>.45)target='entry'
  return {room,target}
}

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

// Keep the decompressed geometry and triangle sort buffers out of the
// renderer closure. They can be collected before the first image decode.
async function uploadGeometry(g,url,world){
  const response=await fetch(url('house.bin'))
  if(!response.ok)throw Error('house.bin')
  const data=await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
  const [size,count]=new Uint32Array(data,0,2)
  if(data.byteLength!==8+size*28+count*4)throw Error('house format')
  g.bindBuffer(g.ARRAY_BUFFER,g.createBuffer())
  // Each ink outline in remnants.gd is a strip of paired vertices.
  // Reuse its redundant black RGB channels for the native (side,height)
  // coordinates. Nothing is added to the download or vertex stride.
  const paints=new Uint8Array(data,8+24*size,4*size)
  function inkStrip(start,count,kind){
    for(let i=0;i<count;i++){
      const k=4*(start+i)
      paints[k]=i%2*255
      paints[k+1]=Math.round(255*Math.floor(i/2)/(count/2-1))
      paints[k+3]=kind
    }
  }
  for(const key of ['childPair','childAlone','trail','empty','shade','unknown','father','mother',
      'glass_hand','missing','bath_echo','seated_memory','standing_memory','passing']){
    const pieces=key==='childPair'?2:1
    for(const [start,count] of world.pivots[key].ranges){
      const size=count/pieces
      for(let i=0;i<pieces;i++)inkStrip(start+i*size,size,251)
    }
  }
  for(let i=0;i<size;i++){
    const kind=paints[4*i+3]
    if(kind!==192&&kind!==193)continue
    const start=i
    while(i+1<size&&paints[4*(i+1)+3]===kind)i++
    inkStrip(start,i+1-start,kind)
  }
  g.bufferData(g.ARRAY_BUFFER,new Uint8Array(data,8,28*size),g.STATIC_DRAW)
  for(let i=0;i<3;i++){
    g.enableVertexAttribArray(i)
    g.vertexAttribPointer(i,i===2?4:3,i===2?g.UNSIGNED_BYTE:g.FLOAT,false,0,12*i*size)
  }
  const parts=new Uint8Array(size)
  for(const part of Object.values(world.pivots).sort((a,b)=>a.index-b.index))
    for(const [start,count] of part.ranges)parts.fill(part.index,start,start+count)
  g.bindBuffer(g.ARRAY_BUFFER,g.createBuffer())
  g.bufferData(g.ARRAY_BUFFER,parts,g.STATIC_DRAW)
  g.enableVertexAttribArray(4)
  g.vertexAttribPointer(4,1,g.UNSIGNED_BYTE,false,0,0)
  const joints=new Uint8Array(size)
  for(const [id,key] of ['entryRanges','boxLid','boxInside','boxCorner','boxKey','mapRanges','phoneWire','copper','childPair','childAlone'].entries())
    for(const [start,count] of world[key]||[])joints.fill(id+1,start,start+count)
  g.bindBuffer(g.ARRAY_BUFFER,g.createBuffer())
  g.bufferData(g.ARRAY_BUFFER,joints,g.STATIC_DRAW)
  g.enableVertexAttribArray(3)
  g.vertexAttribPointer(3,1,g.UNSIGNED_BYTE,false,0,0)
  // Batch by floor and lateral zone. Count first, then scatter directly into
  // one typed buffer instead of growing JS arrays for millions of indices.
  const groups=new Map(),pos=new Float32Array(data,8,3*size),indices=new Uint32Array(data,8+28*size,count)
  const batches=[],owner=new Uint16Array(count/3)
  for(let i=0;i<count;i+=3){
    const j=indices[i]*3,k=indices[i+1]*3,l=indices[i+2]*3
    const x0=Math.min(pos[j],pos[k],pos[l]),x1=Math.max(pos[j],pos[k],pos[l])
    const y0=Math.min(pos[j+1],pos[k+1],pos[l+1]),y1=Math.max(pos[j+1],pos[k+1],pos[l+1])
    const z0=Math.min(pos[j+2],pos[k+2],pos[l+2]),z1=Math.max(pos[j+2],pos[k+2],pos[l+2])
    const type=paints[4*indices[i]+3]
    // A long wall or slab must not enlarge the bounds of every nearby prop.
    // Use 2 m cells by the triangle bounds' midpoint; floors are 3 m apart.
    const floor=(y0+y1)*.5>=2.94?256:0
    // Keep adjoining wall faces together so turning in a doorway cannot
    // reverse the paint order of coplanar plaster and hall trim.
    const structure=type===7||type===233||x1-x0>.9||z1-z0>.9
    let group=floor+(structure?128:Math.floor((x0+x1)/4)+16*Math.floor((z0+z1)/4))
    if(type>=239&&type<=241)group='labels'
    else if(joints[indices[i]]===1||joints[indices[i]]===2)group='hinges'
    else if(parts[indices[i]])group='p'+parts[indices[i]]
    else if(type===8)group='quilt'
    else if(type>=16&&type<32)group='chest'
    else if(type>=64&&type<192)group='shoes'
    let b=groups.get(group)
    if(!b){
      b={low:[99,99,99],high:[-99,-99,-99],id:batches.length,n:0,group}
      groups.set(group,b);batches.push(b)
    }
    owner[i/3]=b.id
    b.n+=3
    const lo=b.low,hi=b.high
    lo[0]=Math.min(lo[0],x0);hi[0]=Math.max(hi[0],x1)
    lo[1]=Math.min(lo[1],y0);hi[1]=Math.max(hi[1],y1)
    lo[2]=Math.min(lo[2],z0);hi[2]=Math.max(hi[2],z1)
  }
  // Inflation in metres covers all poses, including the closed door and the raised quilt.
  const motion={door:1.9,quilt:1.2,chest:.81,shoes:.55,hinges:1.6}
  let offset=0
  for(const b of batches){
    b.center=b.low.map((v,k)=>(v+b.high[k])/2)
    const pad=b.group==='p'+world.pivots.trail.index?16:String(b.group).startsWith('p')?1.86:motion[b.group]||.01
    b.half=b.high.map((v,k)=>v-b.center[k]+pad)
    b.r=hypot(...b.half)
    b.offset=offset*4
    b.next=offset
    offset+=b.n
  }
  const sorted=new Uint32Array(count)
  for(let i=0;i<count;i+=3){
    const b=batches[owner[i/3]],j=b.next
    sorted[j]=indices[i];sorted[j+1]=indices[i+1];sorted[j+2]=indices[i+2]
    b.next+=3
  }
  // One translucent pass after opaque geometry keeps the tiny letters sharp
  // without disabling early depth rejection on the rest of the apartment.
  const labels=groups.get('labels')
  if(labels)batches.splice(labels.id,1)
  g.bindBuffer(g.ELEMENT_ARRAY_BUFFER,g.createBuffer())
  g.bufferData(g.ELEMENT_ARRAY_BUFFER,sorted,g.STATIC_DRAW)
  return {batches,labels}
}

async function loadScene(g,url,world,compact){
  const {blocks,prints}=world
  const {batches,labels}=await uploadGeometry(g,url,world)
  if(g.isContextLost())throw Error('WebGL interrupted')
  // cinders.gdshader. The same 590 seeded particles as the packaged
  // chapter, in world space, with their own depth-tested translucent pass.
  const motes=world.cinders?new Float32Array(Uint8Array.from(atob(world.cinders),s=>s.charCodeAt(0)).buffer):null
  let flakes,ashVao,ash
  if(motes){
    flakes=g.createProgram()
    for(const [type,source] of [[g.VERTEX_SHADER,`#version 300 es
precision highp float;
layout(location=0) in vec4 at;
layout(location=1) in vec3 sampleData;
uniform vec3 eye,axis,up,front,frustum;
uniform vec2 view;
uniform float seconds,smoke,beam;
out vec2 uv;
out float fade;
out float flake;
void main(){
  float seed=sampleData.x;
  float age=fract(seconds*(.039+.048*sampleData.y)+seed);
  float arc=seed*87.4+seconds*.92;
  uv=vec2(float(gl_VertexID%2),float(gl_VertexID/2));
  vec3 p=vec3((uv-.5)*vec2(.009,.013),0.);
  p.z+=cos(arc)*p.y;
  p.x*=.43+.48*sin(arc+age*13.);
  p.y+=(.5-age)*2.36;
  p.x+=.18*sin(arc*.48)+.063*sin(arc*1.33);
  p.z+=.117*cos(arc*.43);
  p.yz=mat2(cos(.09),sin(.09),-sin(.09),cos(.09))*p.yz;
  p.xz=mat2(cos(at.w),-sin(at.w),sin(at.w),cos(at.w))*p.xz;
  vec3 delta=at.xyz+p-eye;
  float z=dot(delta,front),near=frustum.z;
  vec2 xy=vec2(dot(delta,axis),dot(delta,up))-frustum.xy*z;
  gl_Position=vec4(xy/view,near>0.?z+2.*near*(z-14.2)/(14.2-near):1.005*z-.071,z);
  float cone=1.-smoothstep(.18,.71,length(xy)/max(.01,z));
  flake=(.18+.55*sampleData.z)*(.41+.59*beam*cone);
  fade=step(.28,length(delta))*smoke*smoothstep(.0,.19,age)*(1.-smoothstep(.86,1.,age));
}`],[g.FRAGMENT_SHADER,`#version 300 es
precision highp float;
in vec2 uv;
in float fade;
in float flake;
out vec4 pixel;
void main(){
  float cut=length(uv-.5)+.06*sin(uv.x*13.+7.*uv.y);
  pixel=vec4(vec3(.91,.85,.72)*flake,fade*(1.-smoothstep(.31,.52,cut))*.87);
}`]]){
      const shader=g.createShader(type)
      g.shaderSource(shader,source);g.compileShader(shader)
      if(!g.getShaderParameter(shader,g.COMPILE_STATUS))throw Error(g.getShaderInfoLog(shader))
      g.attachShader(flakes,shader);g.deleteShader(shader)
    }
    g.linkProgram(flakes)
    if(!g.getProgramParameter(flakes,g.LINK_STATUS))throw Error(g.getProgramInfoLog(flakes))
    ashVao=g.createVertexArray()
    g.bindVertexArray(ashVao)
    g.bindBuffer(g.ARRAY_BUFFER,g.createBuffer())
    g.bufferData(g.ARRAY_BUFFER,motes,g.STATIC_DRAW)
    for(const i of [0,1]){
      g.enableVertexAttribArray(i)
      g.vertexAttribPointer(i,4-i,g.FLOAT,false,28,i*16)
      g.vertexAttribDivisor(i,1)
    }
    g.bindVertexArray(null)
    ash=['eye','front','axis','up','view','frustum','seconds','smoke','beam'].map(id=>g.getUniformLocation(flakes,id))
  }
  const program=g.createProgram(),depthProgram=g.createProgram()
  for(const [type,src,target] of [[g.VERTEX_SHADER,vs,program],[g.FRAGMENT_SHADER,fs,program],
    [g.FRAGMENT_SHADER,'#version 300 es\nprecision highp float;void main(){}',depthProgram]]){
    const shader=g.createShader(type)
    g.shaderSource(shader,src)
    g.compileShader(shader)
    if(!g.getShaderParameter(shader,g.COMPILE_STATUS))throw Error(g.getShaderInfoLog(shader))
    g.attachShader(target,shader)
    if(type===g.VERTEX_SHADER)g.attachShader(depthProgram,shader)
    g.deleteShader(shader)
  }
  for(const pass of [program,depthProgram]){
    g.linkProgram(pass)
    if(!g.getProgramParameter(pass,g.LINK_STATUS))throw Error(g.getProgramInfoLog(pass))
  }
  g.useProgram(program)
  g.enable(g.DEPTH_TEST)
  const uniform=name=>g.getUniformLocation(program,name)
  const names=['eye','front','axis','up','view','story','looped','restored','encounter','taken','phase','tapClosed','frustum','gate','boxPivot','angles','reveal','remembered','reflected','recoil','changes','movement','trailLight','memoryLights']
  const mainLocs=names.map(uniform),depthLocs=names.map(name=>g.getUniformLocation(depthProgram,name))
  const textures=[url('props/tex-plaster.jpg'),,,url('props/tex-cloth.jpg')]
  const samplers=['bare',null,null,'linen',null,null,'prints',null,null,'noiseFrame','cacheFrame','clipping',null,null,'textiles','calico']
  // Use trilinear filtering instead of WebGL's nearest-texel mip default.
  // One extra sample along oblique floors, prints and fabrics is enough.
  const aniso=g.getExtension('EXT_texture_filter_anisotropic')
  const taps=aniso?Math.min(2,g.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT)):1
  function mipmaps(unit){
    g.generateMipmap(g.TEXTURE_2D)
    g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.LINEAR_MIPMAP_LINEAR)
    if(taps>1&&(unit===1||unit===2||unit===3||unit>=6&&unit<=8||unit>=11))
      g.texParameterf(g.TEXTURE_2D,aniso.TEXTURE_MAX_ANISOTROPY_EXT,taps)
  }
  // One photo sheet leaves two of WebGL 2's 16 units for mirrors and shadows.
  const tile=compact?320:640,side=compact?512:1024
  const photos=document.createElement('canvas')
  photos.width=tile;photos.height=6*tile
  const sheet=photos.getContext('2d')
  const small=document.createElement('canvas')
  const resize=small.getContext('2d')
  // Upload before yielding so every job can share one scaling surface.
  function fit(img,limit){
    if(!compact||Math.max(img.width,img.height)<=limit)return img
    const factor=limit/Math.max(img.width,img.height)
    const w=Math.round(img.width*factor),h=Math.round(img.height*factor)
    if(small.width!==w)small.width=w
    if(small.height!==h)small.height=h
    resize.drawImage(img,0,0,w,h)
    return small
  }
  const jobs=[]
  for(const [i,jpeg] of prints.entries()){
    const src='data:image/jpeg;base64,'+jpeg
    if(i===3||i===4)textures[11+i]=src
    else jobs.push([src,img=>sheet.drawImage(img,0,(i>=5?i-2:i)*tile,tile,tile)])
  }
  jobs.push([url('props/cam-near.jpg'),img=>sheet.drawImage(img,0,5*tile,tile,tile)])
  for(const [i,name] of ['fault','cam0','newspaper'].entries())textures[9+i]=url('props/'+name+'.jpg')
  const array=g.TEXTURE_2D_ARRAY
  g.activeTexture(g.TEXTURE2)
  g.bindTexture(array,g.createTexture())
  const layerCount=12+(world.sheets?.length||0)
  g.texStorage3D(array,1+Math.log2(side),g.RGBA8,side,side,layerCount)
  g.uniform1i(uniform('finishes'),2)
  for(let i=0;i<layerCount;i++){
    const src=i<12?url('props/finish-'+String(i).padStart(2,'0')+'.jpg'):'data:image/jpeg;base64,'+world.sheets[i-12]
    jobs.push([src,img=>{
      g.activeTexture(g.TEXTURE2)
      g.texSubImage3D(array,0,0,0,i,side,side,1,g.RGBA,g.UNSIGNED_BYTE,fit(img,side))
    }])
  }
  textures.forEach((src,i)=>jobs.push([src,img=>{
    g.activeTexture(g.TEXTURE0+i)
    g.bindTexture(g.TEXTURE_2D,g.createTexture())
    g.texImage2D(g.TEXTURE_2D,0,g.RGB,g.RGB,g.UNSIGNED_BYTE,fit(img,640))
    mipmaps(i)
    if(i>=6){
      g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_S,g.CLAMP_TO_EDGE)
      g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_T,g.CLAMP_TO_EDGE)
    }
    g.uniform1i(uniform(samplers[i]),i)
  }]))
  // Never hold all 28 decoded images at once. Mobile WebKit can reclaim
  // each bitmap immediately after the copy, including on an interrupted load.
  async function upload(){
    while(jobs.length){
      if(g.isContextLost())throw Error('WebGL interrupted')
      const [src,write]=jobs.shift()
      let image
      try{
        if(compact&&window.createImageBitmap){
          const response=await fetch(src)
          if(!response.ok)throw Error('Texture unavailable')
          image=await createImageBitmap(await response.blob())
        }else{
          image=new Image()
          image.src=src
          await image.decode()
        }
        if(g.isContextLost())throw Error('WebGL interrupted')
        write(image)
      }catch(error){
        jobs.length=0
        throw error
      }finally{
        if(image?.close)image.close()
        else image?.removeAttribute('src')
      }
    }
  }
  await Promise.all(Array.from({length:compact?2:6},upload))
  small.width=small.height=0
  g.activeTexture(g.TEXTURE6)
  g.bindTexture(g.TEXTURE_2D,g.createTexture())
  g.texImage2D(g.TEXTURE_2D,0,g.RGB,g.RGB,g.UNSIGNED_BYTE,photos)
  g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_S,g.CLAMP_TO_EDGE)
  g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_T,g.CLAMP_TO_EDGE)
  photos.width=photos.height=0
  mipmaps(6)
  g.uniform1i(uniform('prints'),6)
  g.activeTexture(g.TEXTURE2)
  g.generateMipmap(array)
  g.texParameteri(array,g.TEXTURE_MIN_FILTER,g.LINEAR_MIPMAP_LINEAR)
  if(taps>1)g.texParameterf(array,aniso.TEXTURE_MAX_ANISOTROPY_EXT,taps)
  // Four million R8 cells at 16 samples/metre. Mips measure how much
  // furniture and masonry shelter a surface from the overall room light.
  const occ=new Uint8Array(160*100*256),T=g.TEXTURE_3D
  function slab(x,y,z,r,j,k){
    const cell=(p,o,n)=>clamp(Math.round((p+o)*16),0,n)
    const L=cell(x,5,160),R=Math.min(160,Math.max(L+1,cell(r,5,160)))
    const B=cell(y,.125,100),H=cell(j,.125,100),F=cell(z,8,256),K=cell(k,8,256)
    if(r<=-5||R<=L)return
    for(let a=F;a<K;a++)for(let b=B;b<H;b++){
      const i=160*(100*a+b);occ.fill(255,i+L,i+R)
    }
  }
  // A desk is solid for walking, but the air below the top admits light.
  const openBelow=(x,y,z,r,t,k)=>y%3<.005&&t-y>=.63&&t-y<=.825&&r-x>.4&&k-z>.36
  for(const b of blocks){
    if(chestOffset(true,...b))continue
    if(!openBelow(...b)){slab(...b);continue}
    const [x,y,z,r,t,k]=b
    slab(x,t-.09,z,r,t,k)
    for(const a of [x+.04,r-.11])for(const c of [z+.04,k-.11])slab(a,y,c,a+.07,t,c+.07)
  }
  slab(-4.9,-.125,-7.6,4.9,0,7.41);slab(-4.9,5.85,-7.6,4.9,6.125,7.41)
  slab(-4.9,2.85,-7.6,4.9,3,-.6);slab(-4.9,2.85,-.6,.79,3,3.57)
  slab(-4.9,2.85,3.57,4.9,3,7.41);slab(.816,2.85,2.435,4.863,3,3.57)
  g.activeTexture(g.TEXTURE1);g.bindTexture(T,g.createTexture())
  g.texImage3D(T,0,g.R8,160,100,256,0,g.RED,g.UNSIGNED_BYTE,occ)
  for(const k of [g.TEXTURE_WRAP_S,g.TEXTURE_WRAP_T,g.TEXTURE_WRAP_R])g.texParameteri(T,k,g.CLAMP_TO_EDGE)
  g.texParameteri(T,g.TEXTURE_MIN_FILTER,g.LINEAR_MIPMAP_LINEAR)
  g.generateMipmap(T);g.uniform1i(uniform('solids'),1)
  // The original label atlas replaces the single door stamp on texture unit 4.
  for(const [unit,name] of [[4,'seal'],[5,'shade'],[12,'calendar'],[13,'desks']]){
    const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d')
    let picture=canvas
    if(unit===13){
      terminals(canvas,world)
    }else if(unit===4&&world.lettering){
      picture=new Image()
      picture.src='data:image/png;base64,'+world.lettering
      await picture.decode()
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
        if(h<y+.4&&t>y+.2&&!chestOffset(true,x,h,z,r)){
          ctx.globalAlpha=openBelow(x,h,z,r,t,b)?.34:1
          ctx.fillRect((x+5)*32,(z+8)*32+(y?512:0),(r-x)*32,(b-z)*32)
        }
      }
    }
    g.activeTexture(g.TEXTURE0+unit)
    g.bindTexture(g.TEXTURE_2D,g.createTexture())
    if(unit===4){
      g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true)
      g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MAX_LEVEL,3)
    }
    g.texImage2D(g.TEXTURE_2D,0,g.RGBA,g.RGBA,g.UNSIGNED_BYTE,picture)
    canvas.width=canvas.height=0
    if(picture!==canvas)picture.removeAttribute('src')
    if(unit===4)g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false)
    mipmaps(unit)
    g.uniform1i(uniform(name),unit)
  }
  const shadowSize=compact?384:640,mirrorSize=compact?256:448
  const mirrorID=uniform('mirrorID'),shadows=uniform('shadows')
  function offscreen(unit,size,depth){
    const fb=g.createFramebuffer(),tex=g.createTexture(),t=g.TEXTURE_2D
    g.bindFramebuffer(g.FRAMEBUFFER,fb)
    g.activeTexture(g.TEXTURE0+unit)
    g.bindTexture(t,tex)
    g.texStorage2D(t,1,depth?g.DEPTH_COMPONENT16:g.RGBA8,size,size)
    for(const axis of [g.TEXTURE_WRAP_S,g.TEXTURE_WRAP_T])g.texParameteri(t,axis,g.CLAMP_TO_EDGE)
    for(const filter of [g.TEXTURE_MIN_FILTER,g.TEXTURE_MAG_FILTER])g.texParameteri(t,filter,g.LINEAR)
    if(depth){
      g.texParameteri(t,g.TEXTURE_COMPARE_MODE,g.COMPARE_REF_TO_TEXTURE)
      g.texParameteri(t,g.TEXTURE_COMPARE_FUNC,g.LEQUAL)
      g.framebufferTexture2D(g.FRAMEBUFFER,g.DEPTH_ATTACHMENT,t,tex,0)
      g.drawBuffers([g.NONE]);g.readBuffer(g.NONE)
    }else{
      const z=g.createRenderbuffer()
      g.bindRenderbuffer(g.RENDERBUFFER,z)
      g.renderbufferStorage(g.RENDERBUFFER,g.DEPTH_COMPONENT16,size,size)
      g.framebufferRenderbuffer(g.FRAMEBUFFER,g.DEPTH_ATTACHMENT,g.RENDERBUFFER,z)
      g.framebufferTexture2D(g.FRAMEBUFFER,g.COLOR_ATTACHMENT0,t,tex,0)
      g.bindRenderbuffer(g.RENDERBUFFER,null)
    }
    const ok=g.checkFramebufferStatus(g.FRAMEBUFFER)===g.FRAMEBUFFER_COMPLETE
    g.bindFramebuffer(g.FRAMEBUFFER,null)
    g.uniform1i(uniform(depth?'shadowMap':'reflection'),unit)
    return {fb:ok?fb:null,tex}
  }
  const shadow=offscreen(7,shadowSize,true),mirror=offscreen(8,mirrorSize,false)
  const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
  const rows=Object.keys(world.pivots).length+1
  g.activeTexture(g.TEXTURE0+16)
  g.bindTexture(g.TEXTURE_2D,g.createTexture())
  g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.NEAREST)
  g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MAG_FILTER,g.NEAREST)
  g.texImage2D(g.TEXTURE_2D,0,g.RGBA32F,4,rows,0,g.RGBA,g.FLOAT,null)
  function draw(eye,front,right,up,A,B,lamp,flags,breath,smoke,depth=false,sx=0,sy=0,near=0,reflected=0){
    const locs=depth?depthLocs:mainLocs,fx=world.rig.fx
    if(!depth){
      const [x,y,z]=fx.trailFoot
      g.uniform4f(locs[22],x-.44*sin(fx.trailYaw),y+1.19,z-.44*cos(fx.trailYaw),fx.opacity.trail?fx.trailLight:0)
      g.uniform2f(locs[23],flags.last_memory&&!flags.answered?fx.phone:0,.82*fx.opacity.memory)
    }
    g.uniform1i(locs[21],16)
    g.uniform3f(locs[20],+!!flags.portrait_changed,fx.monitorPower,fx.monitorNear)
    g.uniform1f(locs[19],fx.recoil)
    g.uniform1i(locs[18],depth?-1:reflected)
    g.clear(depth?g.DEPTH_BUFFER_BIT:g.COLOR_BUFFER_BIT|g.DEPTH_BUFFER_BIT)
    const axes=[eye,front,right,up]
    axes.forEach((v,i)=>g.uniform3fv(locs[i],v))
    g.uniform2f(locs[4],A,B)
    g.uniform3f(locs[12],sx,sy,near)
    g.uniform3fv(locs[13],world.entryHinge||[.521,0,7.408])
    g.uniform3fv(locs[14],world.boxPivot||[0,0,0])
    g.uniform2f(locs[15],world.entryTurn||0,world.boxTurn||0)
    const inside=flags.box&&!flags.box_closed
    g.uniform3i(locs[17],flags.door_echo?1:0,flags.child_pair_seen||flags.last_memory?1:0,flags.child_alone_seen||flags.last_memory?1:0)
    g.uniform4i(locs[16],inside?1:0,inside&&!flags.box_clothes_folded?1:0,inside&&flags.lining&&!flags.spring_key?1:0,flags.map_found?0:1)
    g.uniform4f(locs[5],lamp?fx.torch:0,world.chestShift??+!!flags.push,flags.occupied?1+.1*fx.bedRise:0,flags.answered?1:0)
    g.uniform1f(locs[6],flags.loop?1:0)
    g.uniform1i(locs[7],flags.cache?1:0)
    g.uniform1i(locs[9],flags.flashlight?1:0)
    const f=clamp((smoke-7)/85,0,1)
    g.uniform3f(locs[10],flags.news?1:0,flags.solved?1:0,f*f*(3-2*f))
    g.uniform1i(locs[11],flags.tap?1:0)
    g.uniform4i(locs[8],+!!fx.opacity.last,+!!fx.opacity.figure,+!!fx.opacity.feet,0)
    // Test the support point of each box against the camera's clip planes.
    const side=(axis,scale,sign)=>[
      front[0]*scale+axis[0]*sign,front[1]*scale+axis[1]*sign,front[2]*scale+axis[2]*sign]
    const planes=[side(right,A-sx,1),side(right,A+sx,-1),side(up,B-sy,1),side(up,B+sy,-1)]
    for(const b of batches){
      const x=b.center[0]-eye[0],y=b.center[1]-eye[1],z=b.center[2]-eye[2]
      const half=b.half
      b.depth=x*front[0]+y*front[1]+z*front[2]
      const along=half[0]*Math.abs(front[0])+half[1]*Math.abs(front[1])+half[2]*Math.abs(front[2])
      // The shader's 1.005*z-.071 clip coordinate gives a 14.2 m far plane.
      b.show=b.depth+along>=near&&b.depth-along<14.21
      if(!b.show)continue
      for(const n of planes){
        if(x*n[0]+y*n[1]+z*n[2]+half[0]*Math.abs(n[0])+half[1]*Math.abs(n[1])+half[2]*Math.abs(n[2])<0){
          b.show=false;break
        }
      }
    }
    batches.sort((a,b)=>a.depth-b.depth)
    for(const b of batches)if(b.show)g.drawElements(g.TRIANGLES,b.n,g.UNSIGNED_INT,b.offset)
    if(depth)return
    const ashLevel=flags.news&&motes?clamp((f*f*(3-2*f)-.044)/.576,0,1):0
    if(labels||ashLevel){
      g.enable(g.BLEND)
      g.blendFunc(g.SRC_ALPHA,g.ONE_MINUS_SRC_ALPHA)
      g.depthMask(false)
      if(labels)g.drawElements(g.TRIANGLES,labels.n,g.UNSIGNED_INT,labels.offset)
      if(ashLevel){
        g.useProgram(flakes);g.bindVertexArray(ashVao)
        axes.forEach((v,i)=>g.uniform3fv(ash[i],v))
        g.uniform2f(ash[4],A,B)
        g.uniform3f(ash[5],sx,sy,near)
        g.uniform1f(ash[6],fx.drift)
        g.uniform1f(ash[7],ashLevel*ashLevel*(3-2*ashLevel))
        g.uniform1f(ash[8],lamp?fx.torch:0)
        g.drawArraysInstanced(g.TRIANGLE_STRIP,0,4,motes.length/7)
        g.bindVertexArray(null);g.useProgram(program)
      }
      g.depthMask(true)
      g.disable(g.BLEND)
    }
  }
  g.clearColor(.015,.02,.028,1)
  return (eye,front,right,up,A,B,lamp,flags,breath,smoke)=>{
    g.activeTexture(g.TEXTURE0+16)
    g.texSubImage2D(g.TEXTURE_2D,0,0,0,4,rows,g.RGBA,g.FLOAT,world.rig.pixels)
    // Match the torch's hand offset. Its depth pass uses the same animated
    // positions as the colour pass, including the door, quilt and slippers.
    if(lamp&&shadow.fb){
      const grip=eye.map((x,i)=>x+.092*right[i]-.086*up[i]+.052*front[i])
      g.useProgram(depthProgram)
      g.bindFramebuffer(g.FRAMEBUFFER,shadow.fb)
      g.viewport(0,0,shadowSize,shadowSize)
      g.enable(g.POLYGON_OFFSET_FILL)
      g.polygonOffset(1.35,1.5)
      draw(grip,front,right,up,1,1,false,flags,breath,smoke,true)
      g.disable(g.POLYGON_OFFSET_FILL)
      g.useProgram(program)
    }
    g.uniform1i(shadows,shadow.fb?1:0)
    // Only the nearest mirror in the player's room can be visible. Place
    // the reflected eye behind the silvering and clip at the glass itself.
    let activeMirror=0
    if(mirror.fb)for(const [i,[center,x,y,n,w,h]] of (world.mirrors||[]).entries()){
      if(Math.abs(eye[1]-center[1])>1.85)continue
      const offset=eye.map((v,k)=>v-center[k])
      const z=dot(offset,n),u=dot(offset,x),v=dot(offset,y),f=-dot(offset,front)
      if(z<.035||z>(n[0]>.9?3.85:2.73)||Math.abs(u)>2.29||f<-.12)continue
      const radius=.5*hypot(w,h)
      if(Math.abs(dot(offset,right))>f*A+radius*hypot(1,A)||
         Math.abs(dot(offset,up))>f*B+radius*hypot(1,B))continue
      const reflected=eye.map((a,k)=>a-2*z*n[k])
      g.activeTexture(g.TEXTURE8)
      g.bindTexture(g.TEXTURE_2D,null)
      g.bindFramebuffer(g.FRAMEBUFFER,mirror.fb)
      g.viewport(0,0,mirrorSize,mirrorSize)
      g.uniform1i(mirrorID,0)
      draw(reflected,n,x,y,w/(2*z),h/(2*z),false,flags,breath,smoke,false,-u/z,-v/z,z+.006,i+1)
      g.bindTexture(g.TEXTURE_2D,mirror.tex)
      activeMirror=i+1
      break
    }
    g.bindFramebuffer(g.FRAMEBUFFER,null)
    g.viewport(0,0,g.canvas.width,g.canvas.height)
    g.uniform1i(mirrorID,activeMirror)
    draw(eye,front,right,up,A,B,lamp,flags,breath,smoke)
  }
}

export async function roam(canvas,url,world,api){
  const g=canvas.getContext('webgl2',{alpha:false,antialias:false,powerPreference:'low-power'})
  if(!g||!window.DecompressionStream)return null
  // Safari does not report deviceMemory. iPad may identify as a Mac.
  const compact=navigator.deviceMemory<=4||/iPhone|iPad|iPod/.test(navigator.userAgent)||
    (navigator.maxTouchPoints>1&&(/Mac/.test(navigator.platform)||matchMedia('(pointer:coarse)').matches))
  let interrupted=false,stopOnLoss
  function lost(){
    if(interrupted)return
    interrupted=true
    stopOnLoss?.()
    api.lost()
  }
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();lost()},{once:true})
  let draw
  try{
    draw=await loadScene(g,url,world,compact)
    const code=g.getError()
    if(interrupted||g.isContextLost()||code===g.OUT_OF_MEMORY){lost();return null}
    if(code!==g.NO_ERROR)throw Error('WebGL setup '+code)
  }catch(error){
    if(interrupted||g.isContextLost()){lost();return null}
    throw error
  }
  const keys=new Set(),joy=document.querySelector('#stick'),knob=joy.firstElementChild
  const reducedMotion=window.matchMedia('(prefers-reduced-motion: reduce)')
  const controls=new Set(['ShiftLeft','ShiftRight','KeyW','KeyA','KeyS','KeyD','ArrowLeft','ArrowRight','ArrowUp','ArrowDown','PageUp','PageDown'])
  // A fixed backing store avoids allocating new color and depth surfaces
  // on every stop and start. Desktop keeps the higher-resolution idle frame.
  const stillPixels=compact?1048576:6291456,travelPixels=compact?stillPixels:1572864
  const maxSide=g.getParameter(g.MAX_RENDERBUFFER_SIZE)
  let refineAt=0,nextBreath=0,panned=false,lastSmoke=0
  let motionBudget=travelPixels,slowFrames=0,fastFrames=0,lastMotion=0
  let foot=[0,0,0],yaw=0,pitch=0,active=false,dirty=true,last=0,lastStep=0,walking=0
  let gateT=0,lidT=0,eyeHeight=1.568,pushT=0,stepWait=0,zoom=false,fov=65
  const blocked=()=>canvas.parentElement.classList.contains('waking')||api.blocked?.()
  let previous=null,ticket=0,drag=null,stick=null,dx=0,dz=0
  function reset(){
    if(stick!==null&&joy.hasPointerCapture(stick))joy.releasePointerCapture(stick)
    if(drag&&canvas.hasPointerCapture(drag.id))canvas.releasePointerCapture(drag.id)
    keys.clear();stepJoy(0,0);drag=stick=null;panned=false;zoom=false
  }
  function stepJoy(x,y){
    const r=joy.clientWidth*.33||32,d=hypot(x,y)
    // Ignore a resting thumb's jitter, keeping full throw and diagonal speed.
    const gain=d>0?clamp((d/r-.09)/.91,0,1)/d:0
    dx=x*gain;dz=-y*gain;knob.style.transform=`translate(${dx*r}px,${-dz*r}px)`
  }
  joy.onpointerdown=e=>{
    if(!active||blocked()||stick!==null||e.button!==0)return
    joy.setPointerCapture(e.pointerId);stick=e.pointerId;joy.onpointermove(e)
  }
  joy.onpointermove=e=>{
    if(stick!==e.pointerId)return
    const b=joy.getBoundingClientRect()
    stepJoy(e.clientX-b.left-b.width/2,e.clientY-b.top-b.height/2)
  }
  joy.onpointerup=joy.onpointercancel=joy.onlostpointercapture=e=>{
    if(stick!==e.pointerId)return
    stick=null;stepJoy(0,0)
  }
  const locked=()=>document.pointerLockElement===canvas
  // In WebViews without pointer lock, follow the physical mouse without a
  // button. Holding it at an edge keeps turning beyond the screen width.
  let cursor=null,edge=0
  function stopCursor(){cursor=null;edge=0}
  canvas.addEventListener('pointerleave',stopCursor)
  window.addEventListener('blur',stopCursor)
  function pan(x,y){
    if(!x&&!y)return
    const s=3.35*(api.sensitivity?.()??1)/Math.max(400,innerWidth,innerHeight)
    yaw+=x*s;pitch=clamp(pitch-y*s,-1.28,1.21)
    panned=true;dirty=true
  }
  document.addEventListener('mousemove',e=>{
    if(active&&!blocked()&&locked())pan(e.movementX,e.movementY)
  })
  canvas.oncontextmenu=e=>e.preventDefault()
  document.addEventListener('mouseup',e=>{if(e.button===2)zoom=false})
  document.addEventListener('mousedown',e=>{
    if(active&&!blocked()&&e.button===2&&(locked()||e.target===canvas))zoom=true
    if(active&&!blocked()&&locked()&&e.button===0)api.use()
  })
  document.addEventListener('pointerlockchange',()=>{drag=null;stopCursor()})
  canvas.onpointerdown=e=>{
    if(!active||blocked()||locked()||drag||e.button!==0)return
    stopCursor()
    canvas.setPointerCapture(e.pointerId)
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,turning:false}
  }
  canvas.onpointermove=e=>{
    if(!active||blocked()||locked())return
    if(!drag){
      if(e.pointerType!=='mouse'||!api.freeLook?.())return
      if(cursor)pan(e.clientX-cursor.x,e.clientY-cursor.y)
      cursor={x:e.clientX,y:e.clientY}
      edge=clamp((e.clientX-12)/12,-1,0)+clamp((e.clientX-innerWidth+12)/12,0,1)
      return
    }
    if(drag.id!==e.pointerId)return
    const x=e.clientX-drag.x,y=e.clientY-drag.y
    // A tap should not nudge the camera. On crossing the threshold, apply
    // the entire distance from touchdown so a slow pan still tracks 1:1.
    if(!drag.turning&&hypot(x,y)<6)return
    pan(x,y)
    drag.turning=true;drag.x=e.clientX;drag.y=e.clientY
  }
  canvas.onpointerup=e=>{
    if(drag?.id!==e.pointerId)return
    const tap=!drag.turning&&hypot(e.clientX-drag.x,e.clientY-drag.y)<6
    drag=null
    // On a touch screen only the separate action button investigates.
    if(active&&!blocked()&&!locked()&&tap&&e.pointerType==='mouse')api.use()
  }
  canvas.onpointercancel=canvas.onlostpointercapture=e=>{if(drag?.id===e.pointerId)drag=null}
  window.addEventListener('keydown',e=>{
    if(!active||blocked()||!controls.has(e.code)||e.metaKey||e.ctrlKey||e.altKey)return
    e.preventDefault()
    if(!e.repeat)keys.add(e.code)
  })
  window.addEventListener('keyup',e=>keys.delete(e.code))
  window.addEventListener('blur',reset)
  window.addEventListener('pagehide',reset)
  window.addEventListener('resize',()=>{dirty=true})
  stopOnLoss=()=>{active=false;cancelAnimationFrame(ticket);stopCursor();reset()}
  const held=k=>+keys.has(k)
  function frame(now){
    if(!active)return
    ticket=requestAnimationFrame(frame)
    if(now-last<14&&!dirty)return
    const elapsed=clamp((now-last)*.001,0,.5),dt=Math.min(elapsed,.084)
    last=now
    if(blocked()){stopCursor();if(keys.size||stick!==null||drag)reset()}
    const turn=held('ArrowRight')-held('ArrowLeft')+edge
    const tilt=held('PageUp')-held('PageDown')
    const u=dx+held('KeyD')-held('KeyA'),f=dz+held('KeyW')-held('KeyS')+held('ArrowUp')-held('ArrowDown')
    const oldPitch=pitch
    yaw+=turn*dt*1.95
    if(tilt)pitch=clamp(pitch+tilt*dt*1.35,-1.28,1.21)
    let moving=!!turn||oldPitch!==pitch||panned
    panned=false
    const flags=api.flags()
    const wantedHeight=flags.crouch?.746:1.568,goal=zoom?42:65
    if(fov!==goal){fov+=clamp(goal-fov,-dt*123,dt*123);moving=true}
    if(flags.push&&pushT<1){
      pushT=Math.min(1,pushT+dt/1.3)
      world.chestShift=.5-.5*cos(Math.PI*pushT)
      moving=true
    }
    stepWait=Math.max(0,stepWait-elapsed)
    if(Math.abs(eyeHeight-wantedHeight)>.0001){
      const old=eyeHeight
      eyeHeight+=clamp(wantedHeight-old,-dt*2.74,dt*2.74)
      if(flags.crouch&&api.kneel?.()){
        const [a,b,c]=world.points[api.kneel()]
        const d=hypot(a-foot[0],c-foot[2])
        pitch=clamp(pitch+Math.atan2(b-foot[1]-eyeHeight,d)-Math.atan2(b-foot[1]-old,d),-1.28,1.21)
      }
      moving=true
    }
    const gate=flags.door_ajar?1:0,lid=flags.box&&!flags.box_closed?1:0
    if(gateT!==gate||lidT!==lid)moving=true
    gateT+=clamp(gate-gateT,-dt/.91,dt/.91)
    lidT+=clamp(lid-lidT,-dt/.69,dt/.69)
    world.entryTurn=.78*(1-cos(Math.PI*gateT))
    world.boxTurn=.755*(1-cos(Math.PI*lidT))
    if(u||f){
      const speed=dt*(flags.crouch?1.19:(held('ShiftLeft')||held('ShiftRight'))?3.33:2.215)/Math.max(1,hypot(u,f))
      const point=walk(world.blocks,foot,(cos(yaw)*u+sin(yaw)*f)*speed,(sin(yaw)*u-cos(yaw)*f)*speed,flags,world.entryTurn)
      const distance=hypot(point[0]-foot[0],point[1]-foot[1],point[2]-foot[2])
      walking+=distance
      const stair=point[1]>.064&&point[1]<2.96||point[2]>9&&point[2]<11.59
      const running=!flags.crouch&&!!(held('ShiftLeft')||held('ShiftRight'))
      const stride=flags.crouch?.525:stair?.58:running?.934:.823
      if(walking-lastStep>=stride&&!stepWait){
        api.step({foot:point,front:[sin(yaw),0,-cos(yaw)],running})
        lastStep=walking-(walking-lastStep)%stride;stepWait=stair?.265:.286
      }
      foot=point
      if(distance)moving=true
    }
    const breathing=flags.occupied&&foot[1]>2.8&&foot[2]>1.7&&foot[0]<-1.1
    const smoke=api.advanceSmoke?.(elapsed)??(flags.solved?92:0)
    if(!active)return
    const width=canvas.clientWidth,height=canvas.clientHeight
    if(!width||!height){dirty=true;return}
    const a=width/height,B=clamp(.75/Math.sqrt(a*.82),.65,1.25)*Math.tan(fov*Math.PI/360)/Math.tan(65*Math.PI/360),A=B*a
    const bob=reducedMotion.matches||zoom?0:sin(walking*6.56)*.014
    const eye=[foot[0],foot[1]+eyeHeight+bob,foot[2]]
    const front=[sin(yaw)*cos(pitch),sin(pitch),-cos(yaw)*cos(pitch)],right=[cos(yaw),0,sin(yaw)]
    const up=[-sin(yaw)*sin(pitch),cos(pitch),cos(yaw)*sin(pitch)]
    const changed=world.rig.tick(elapsed,{foot,front,eye,right,up,A,B,target:api.target()})
    api.effects(world.rig.fx)
    const cameraChanged=moving||dirty||changed
    if(!cameraChanged&&!(refineAt&&now>=refineAt)&&!(breathing&&now>=nextBreath)&&smoke-lastSmoke<.55)return
    lastSmoke=smoke
    dirty=false
    const native=Math.min(devicePixelRatio,maxSide/Math.max(width,height),Math.sqrt(stillPixels/(width*height)))
    // Adapt sustained motion only. Exclude first frames after a pause or idle,
    // and wait considerably longer before raising the budget to avoid flicker.
    if(moving&&!compact){
      const gap=now-lastMotion
      if(gap<120&&lastMotion){
        slowFrames=gap>38?slowFrames+1:Math.max(0,slowFrames-1)
        fastFrames=gap<24?fastFrames+1:0
        if(slowFrames>=9||fastFrames>=96){
          motionBudget=clamp(motionBudget*(slowFrames>=9?.676:1.35),524288,travelPixels)
          slowFrames=fastFrames=0
        }
      }else slowFrames=fastFrames=0
      lastMotion=now
    }else lastMotion=0
    const travel=Math.min(native,Math.sqrt(motionBudget/(width*height)))
    if(moving&&travel<native)refineAt=now+340
    else if(now>=refineAt||travel===native)refineAt=0
    const ratio=refineAt?travel:native
    const w=Math.round(width*ratio),h=Math.round(height*ratio)
    // Shrink first on rotation to avoid an intermediate long-side square.
    if(h<canvas.height)canvas.height=h
    if(canvas.width!==w)canvas.width=w
    if(h>canvas.height)canvas.height=h
    // Restoring detail and the blanket's slow rise are graphics-only frames.
    // Never replay an investigation, autosave or room event to sharpen a still.
    if(cameraChanged){
      const seen=sight(foot,front,right,up,A,B,world,flags,previous,eyeHeight)
      previous=seen.room
      api.look(foot,front,seen)
    }
    nextBreath=now+80
    draw(eye,front,right,up,A,B,api.lamp(),flags,1+.048*sin(now*.0022),smoke)
  }
  return {
    compact,
    pose(){return {foot:foot.slice(),yaw,pitch}},
    enter(camera){
      refineAt=0
      if(camera){
        reset();stopCursor()
        const f=api.flags()
        eyeHeight=f.crouch?.746:1.568
        gateT=+!!f.door_ajar;lidT=+!!(f.box&&!f.box_closed)
        // A return from 1F can reset the camera in the middle of a frame.
        // The closed door must already be visible as the fade comes up.
        world.entryTurn=1.56*gateT
        world.boxTurn=1.51*lidT
        pushT=world.chestShift=+!!f.push
        walking=lastStep=stepWait=0;zoom=false;fov=65
      }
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
        pitch=Math.atan2(aim-y-eyeHeight,hypot(a-x,c-z))
      }
      dirty=true
      if(!active){active=true;last=performance.now();ticket=requestAnimationFrame(frame)}
    },
    stop(){active=false;cancelAnimationFrame(ticket);stopCursor();reset()},
    update(){dirty=true}
  }
}
