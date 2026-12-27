// Reuse chapter I's measured set, collision fixtures and scene cameras.
const vs=`#version 300 es
precision highp float;
layout(location=0) in vec3 pos;
layout(location=1) in vec3 n;
layout(location=2) in vec4 rgba;
uniform vec3 eye,axis,up,front;
uniform vec2 view;
uniform vec4 story;
out vec3 v, normal, albedo;
flat out int kind;
void main(){
  kind=int(rgba.w);
  vec3 p=pos;
  if(kind>=16){p.x-=.796*story.y;kind-=16;}
  if(kind==8 && story.z>0. && p.y>3.56){
    float z=5.896-p.z;
    float x=-3.421-p.x+.244-.175*(z+.64);
    float edge=1.-smoothstep(-.44,-.12,z);
    p.z+=.50*edge*exp(-3.*x*x);
    z=5.896-p.z;
    float shoulders=.31*exp(-11.*x*x-10.*(z+.27)*(z+.27));
    float head=.26*exp(-42.*x*x-43.*(z+.68)*(z+.68));
    float legs=.22*exp(-16.*x*x-4.*(z-.23)*(z-.23));
    p.y+=max(shoulders,max(head,legs))*story.z;
  }
  v=p-eye; normal=normalize(n); albedo=rgba.xyz/255.;
  float z=dot(v,front);
  gl_Position=vec4(dot(v,axis)/view.x,dot(v,up)/view.y,1.005*z-.071,z);
}`
const fs=`#version 300 es
precision highp float;
in vec3 v, normal, albedo;
flat in int kind;
out vec4 pixel;
uniform sampler2D bare, wood, stone, linen, seal, shade;
uniform vec3 eye,front;
uniform vec4 story;
float source(vec3 q,vec3 N) {return (.22+.78*max(0.,dot(normalize(q),N)))/(1.+dot(q,q)*.51);}
void main(){
  vec3 p=v+eye,d=normalize(v),N=normalize(normal);
  if(kind==8) N=normalize(cross(dFdx(p),dFdy(p)));
  if(dot(N,d)>0.) N=-N;
  vec3 a=abs(N);
  vec2 uv=a.y>a.x && a.y>a.z?p.xz:(a.x>a.z?p.zy:p.xy);
  vec3 base=albedo;
  float grit=texture(bare,uv*.64).r;
  if(kind==9){
    vec2 mark=vec2(-p.x,1.85-p.y)/.229+.5;
    if(all(greaterThan(mark,vec2(0))) && all(lessThan(mark,vec2(1))))
      base=mix(base,vec3(.96,.78,.50),texture(seal,mark).r);
  }else if(kind==1){
    float k=texture(wood,uv*vec2(1.8,.75)).r;
    base*=.52+.83*k;
  }else if(kind==2){
    vec2 seam=abs(fract(uv*3.125)-.5);
    base*=(.72+.55*texture(stone,uv*.75).g)*(1.-.37*smoothstep(.48,.498,max(seam.x,seam.y)));
  }else if(kind==8 || kind==3){
    base*=.72+.52*texture(linen,uv*2.7).r;
  }else{
    base*=.53+.84*grit;
    if(kind==7) base*=.72+.31*smoothstep(.08,.94,mod(p.y,3.));
  }
  float dist=length(v);
  float facing=max(.0,dot(-d,N));
  float beam=max(0.,dot(d,front));
  vec3 light=vec3(.154,.194,.228)*(.8+.27*N.y)
    +vec3(.51,.57,.62)*source(vec3(-2.95,5.1,7.45)-p,N)
    +vec3(.58,.41,.27)*source(vec3(-2.66,2.41,5.9)-p,N)
    +vec3(.14,.44,.44)*source(vec3(2.2,1.28,3.1)-p,N)
    +vec3(.48,.58,.66)*source(vec3(2.2,5.2,-7.01)-p,N)
    +vec3(.47,.51,.64)*source(vec3(-2.6,4.35,-6.41)-p,N);
  light*=1.-story.w*.40;
  light+=vec3(1.,.87,.65)*story.x*(.12+.55*pow(beam,5.)+.44*smoothstep(.841,.935,beam)+.24*pow(beam,29.))*(.22+.78*facing)/(1.+.16*dist*dist);
  if(kind==4)light+=vec3(.56,.58,.52);
  float ao=smoothstep(.05,.96,mod(p.y,3.));
  vec2 uvPlan=(p.xz+vec2(5.,8.))/vec2(10.,16.);
  float occlusion=texture(shade,vec2(uvPlan.x,(uvPlan.y+step(2.91,p.y))*.5)).r;
  vec3 c=base*light*(.71+.29*max(ao,a.y))*mix(occlusion,1.,smoothstep(.01,.57,mod(p.y,3.)));
  c*=.945+.10*smoothstep(.12,.6,grit);
  if(story.w>.5) c*=mix(vec3(.94,.80,.75),vec3(.12,.09,.09),smoothstep(.58,.88,grit*.64+.24*mod(p.y,3.)));
  c=mix(vec3(.015,.024,.032),c,exp(-.017*dist*dist));
  c*=.58+.42*smoothstep(.49,.96,beam);
  pixel=vec4(c,1.);
}`
const clamp=(x,lo,hi)=>Math.max(lo,Math.min(x,hi))
const {sin,cos,hypot}=Math

// The dog-leg stair starts at 2F. The inner landing connects its two runs.
export function walk(blocks,point,dx,dz,flags){
  let [x,y,z]=point
  function step(a,b){
    if(Math.abs(a)>4.7 || b>7.17 || b< -7.39)return
    const rise=1.5*clamp((2.44-b)/2.04,0,1)
    const floor=a>.80 && b>=-.59 && b<2.44 ? (a<2.795?rise:3-rise) : (y>1.5?3:0)
    if(Math.abs(floor-y)>.28)return
    if(!floor && !flags.spring_key && a< -1.05 && b>-.79 && b<3.5)return
    for(const [l,h,t,r,j,k] of blocks){
      if(h>=floor+1.65 || j<=floor+.135)continue
      const shift=flags.push && l< -2 && l> -3.91 && h<1.42 && t>=3.56 && t<4.33 && r> -2.62 ? .796:0
      if(a>l-.164-shift && a<r+.164-shift && b>t-.164 && b<k+.164)return
    }
    x=a;z=b;y=floor
  }
  const count=Math.max(1,Math.ceil(hypot(dx,dz)/.05))
  for(let i=0;i<count;i++){step(x+dx/count,z);step(x,z+dz/count)}
  return [x,y,z]
}

async function loadScene(g,url,blocks){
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
  const locs=['eye','front','axis','up','view','story'].map(uniform)
  await Promise.all(['plaster','grain','stone','cloth'].map(async (name,i)=>{
    const img=new Image()
    img.src=url('props/tex-'+name+'.jpg')
    await img.decode()
    g.activeTexture(g.TEXTURE0+i)
    g.bindTexture(g.TEXTURE_2D,g.createTexture())
    g.texImage2D(g.TEXTURE_2D,0,g.RGB,g.RGB,g.UNSIGNED_BYTE,img)
    g.generateMipmap(g.TEXTURE_2D)
    g.uniform1i(uniform(['bare','wood','stone','linen'][i]),i)
  }))
  // Stamp the door paper and bake the real wall / furniture footprints into
  // two contact-shadow maps, outside the render loop.
  for(const [unit,name] of [[4,'seal'],[5,'shade']]){
    const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d')
    if(unit===4){
      canvas.width=canvas.height=256
      ctx.fillStyle='white';ctx.textAlign='center';ctx.textBaseline='middle'
      ctx.font='bold 168px Kaiti TC, STKaiti, serif';ctx.fillText('春',128,140)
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
  const draw=await loadScene(g,url,world.blocks)
  const keys=new Set(),joy=document.querySelector('#stick'),knob=joy.firstElementChild
  let foot=[0,0,0],yaw=0,pitch=0,active=false,dirty=true,last=0,lastStep=0,walking=0
  let ticket=0,drag=null,stick=null,dx=0,dz=0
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
    api.look(foot,front)
    draw(eye,front,right,up,A,B,api.lamp(),flags,1+.048*sin(now*.0022))
  }
  return {
    enter(camera){
      if(camera){
        const {spawn:[x,y,z],target:[a,b,c]}=camera
        foot=[x,Math.round(y),z]
        yaw=Math.atan2(a-x,z-c)
        pitch=Math.atan2(b-y-1.53,hypot(a-x,c-z))
      }
      dirty=true
      if(!active){active=true;last=performance.now();ticket=requestAnimationFrame(frame)}
    },
    stop(){active=false;cancelAnimationFrame(ticket);reset()},
    update(){dirty=true}
  }
}
