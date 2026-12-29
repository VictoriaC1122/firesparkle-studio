// All poses are deltas from the meshes exported by web_world.gd. The same
// transforms drive drawing, shadows, reflected actors and investigation rays.
const {cos,sin,abs,min,max}=Math
const origin=[0,0,0],one=[1,1,1]
const reflect={glass_hand:3,missing:3,bath_echo:1}
const doors={parents:-1.585,sister:1.585,wash:1.585,spring:1.585}
function transform(at,{move=origin,turn=origin,scale=one,visible=true,opacity=1,axisYaw},parent){
  const [x,y,z]=turn,a=cos(x),b=sin(x),c=cos(y),d=sin(y),e=cos(z),f=sin(z)
  const m=[e*c,e*d*b-f*a,e*d*a+f*b,0,f*c,f*d*b+e*a,f*d*a-e*b,0,-d,c*b,c*a,0]
  // These actors are exported in world space. Tilt around the local
  // hanger (or silhouette), keeping the sleeve attached to the shirt.
  if(axisYaw!==undefined){
    const X=cos(axisYaw),Z=sin(axisYaw),Y=cos(axisYaw+y),W=sin(axisYaw+y)
    m[0]=Y*e*X+W*Z; m[1]=-Y*f; m[2]=W*X-Y*e*Z
    m[4]=f*X; m[5]=e; m[6]=-f*Z
    m[8]=Y*Z-W*e*X; m[9]=W*f; m[10]=Y*X+W*e*Z
  }
  for(let i=0;i<3;i++){
    let t=at[i]+move[i]
    for(let j=0;j<3;j++)t-=at[j]*(m[4*i+j]*=scale[j])
    m[4*i+3]=t
  }
  if(parent){
    const u=m.slice()
    for(let i=0;i<12;i++){
      const j=i%4,k=i-j
      m[i]=parent[k]*u[j]+parent[k+1]*u[4+j]+parent[k+2]*u[8+j]+(j===3?parent[k+3]:0)
    }
  }
  m[12]=visible?opacity*(parent?parent[12]:1):0
  return m
}
function map(m,[x,y,z]){
  return [0,4,8].map(i=>m[i]*x+m[i+1]*y+m[i+2]*z+m[i+3])
}
function local(m,eye,dir){
  const x=eye[0]-m[3],y=eye[1]-m[7],z=eye[2]-m[11],out=[]
  for(let i=0;i<3;i++){
    const a=m[i],b=m[4+i],c=m[8+i],q=a*a+b*b+c*c
    out[i]=(a*x+b*y+c*z)/q
    out[i+3]=(a*dir[0]+b*dir[1]+c*dir[2])/q
  }
  return out
}
export function scene(world,state,H,D){
  const F=state.flags,fx=H.fx,groups=world.pivots
  const names=Object.keys(groups).sort((a,b)=>groups[a].index-groups[b].index)
  const pixels=new Float32Array(16*(names.length+1)),matrices={},byId=[],angles={}
  const raw=atob(world.inquiry.bounds),bytes=new Uint8Array(raw.length)
  for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i)
  const pieces=new Float32Array(bytes.buffer)
  let balcony=0,pose
  for(const door in doors)angles[door]=+!!F[door+'_open']
  function tick(dt,camera){
    pose=camera
    let dirty=H.tick(dt,pose)
    const draw=D.tick(dt,pose,fx.tableClock)
    for(const id in doors){
      const goal=+!!F[id+'_open']
      if(angles[id]!==goal){angles[id]=min(goal,angles[id]+dt/.82);dirty=true}
      draw[id+'_pivot']={turn:[0,doors[id]*(.5-.5*cos(Math.PI*angles[id])),0]}
    }
    const [x,y,z]=pose.foot,to=y>2.5&&z< -4.526&&abs(x-.676)<1.39?1.114:0
    if(balcony!==to){balcony+=min(dt*3.65,max(-dt*3.65,to-balcony));dirty=true}
    draw.balcony_leaf={move:[balcony,0,0]}
    draw.shoe_leaf={turn:[0,fx.cabinetGap,0]}
    draw.hook={visible:!F.hanger}
    draw.news_bits={visible:!F.news_bits}
    draw.student_drawer={move:[0,0,fx.drawer]}
    draw.chair_end={move:[-.315*fx.chairPull,0,-.186*fx.chairTurn],turn:[0,.131*fx.chairPull+.79*fx.chairTurn,0]}
    draw.pulled={turn:[0,fx.pulledYaw+.18,0]}
    // The entry door faces inward (rotation.y = PI).
    draw.lever={turn:[0,0,-fx.leverZ]}
    draw.table_shadow={move:[fx.tableX+2.88,0,0]}
    draw.passing={move:[fx.passingX-.844,0,0]}
    draw.trail={axisYaw:0,move:fx.trailFoot,turn:[0,fx.trailYaw,fx.trailTilt],scale:[1,fx.trailStretch,1]}
    draw.seam={scale:[1,1,fx.seamScale]}
    // Use game.gd's wring clock for the cloth and both grips. The parent
    // rocks as a unit and the wrists twist in opposite directions.
    const t=fx.wring*2.71,squeeze=t*1.69+.41*sin(t*1.17)+.226*sin(t*.82)
    draw.hand={move:[0,.009*sin(t+.63),0],turn:[0,.038*sin(t*.5),.045*sin(t+.09*sin(t*1.43))]}
    for(const side of [-1,1]){
      draw['wringing'+side]={
        move:[.0048*sin(.631*squeeze)*side,.01*sin(squeeze)*side,.011*cos(squeeze)*side],
        turn:[.053*cos(squeeze)*side,0,.048*sin(squeeze-.39)*side]
      }
    }
    draw.drop={move:[0,fx.dropY+.253,0]}
    for(let i=0;i<3;i++){
      const axisYaw=groups['shirt'+i].rotation[1]
      draw['shirt'+i]={axisYaw,turn:[0,0,fx.shirtTilt[i]]}
      if(i<2)draw['sleeve'+i]={axisYaw,turn:[0,0,fx.sleeveTilt[i]],scale:[1,fx.sleeveScale[i],1]}
    }
    const lifted=!!F.answered&&!F.call_hung_up
    draw.handset=lifted?groups.handset.lifted:null
    draw.raisedWire={visible:lifted}
    draw.phoneWire={visible:!lifted&&!F.door_echo}
    draw.copper={visible:!!F.door_echo}
    const opened=!!F.box&&!F.box_closed
    draw.boxCorner={visible:opened&&!F.box_clothes_folded}
    draw.boxKey={visible:opened&&!!F.lining&&!F.spring_key}
    // Parent ranges contain their descendants. Apply the parent's matrix
    // once, including its visibility, before uploading each child row.
    for(const id of names){
      const g=groups[id],def=draw[id]||{}
      const m=transform(g.at,def,matrices[g.parent])
      m[12]*=fx.opacity[id]??1
      if(id==='boxInside'&&(!F.box||F.box_closed))m[12]=0
      m[13]=reflect[id]||0
      if(id==='wet_fold'){
        m[14]=squeeze
        m[15]=1
      }
      pixels.set(m,g.index*16)
      byId[g.index]=matrices[id]=m
    }
    return !!dirty
  }
  function point(id){
    const p=world.points[id],group=world.hits[id][3],m=matrices[group]
    if(group==='boxLid')return world.lidTarget||p
    if(id==='photo'&&F.push)return [p[0]-.796*(world.chestShift??1),p[1],p[2]]
    if(m)return m[12]>0?map(m,p):null
    return p
  }
  function probe(eye,front){
    const rays=[[...eye,...front]]
    let nearest=2.47,note=''
    // The moving door is not among the static inquiry bounds. Stop the
    // generic inspection ray at the closed leaf as well as blocking entry.
    if(!F.spring_open&&eye[1]<2.85&&eye[0]>=-1.018&&front[0]<0){
      const t=(-1.18-eye[0])/front[0],z=eye[2]+t*front[2]
      if(z>1.097&&z<2.178)nearest=min(nearest,t)
    }
    outer:for(let i=0;i<pieces.length;i+=18){
      const group=pieces[i+1]
      if(group&&(!byId[group][12]||byId[group][13]))continue
      const ray=rays[group]??(rays[group]=local(byId[group],eye,front))
      const x=ray[0]-pieces[i+2],y=ray[1]-pieces[i+3],z=ray[2]-pieces[i+4]
      if(!group&&x*x+y*y+z*z>(nearest+pieces[i+5])**2)continue
      let lo=0,hi=nearest
      for(let j=0;j<3;j++){
        const k=i+9+j*3,a=pieces[k],b=pieces[k+1],c=pieces[k+2]
        const s=x*a+y*b+z*c,d=ray[3]*a+ray[4]*b+ray[5]*c,h=pieces[i+6+j]
        if(abs(d)<1e-8){if(abs(s)>h)continue outer;continue}
        const l=(-h-s)/d,r=(h-s)/d
        lo=max(lo,min(l,r));hi=min(hi,max(l,r))
        if(lo>hi)continue outer
      }
      if(lo>=.018&&lo<nearest){nearest=lo;note=world.inquiry.notes[pieces[i]]}
    }
    return note
  }
  return {feet:H.lookingAtFeet,tick,pixels,fx,point,probe,matrices,D,get pose(){return pose}}
}
