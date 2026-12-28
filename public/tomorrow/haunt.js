// Chapter I, exploration clock. No wall-clock callbacks: opening a menu,
// changing saves and leaving a room must not spend a timed encounter.
const {abs,cos,sin,hypot,max,min,PI}=Math
const clamp=(v,a=0,b=1)=>max(a,min(v,b))
const smooth=(a,b,t)=>{const x=clamp((t-a)/(b-a));return x*x*(3-2*x)}
const move=(x,y,d)=>x+clamp(y-x,-d,d)
const gain=db=>10**(db/20)
const dist=(a,b)=>hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2])
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
const up=(p,h)=>[p[0],p[1]+h,p[2]]
const offset=(p,v,k)=>[p[0]+v[0]*k,p[1]+v[1]*k,p[2]+v[2]*k]
const chest=[-3.21,3.97,6.13],head=[-3.21,4.04,6.56],frame=[-3.15,3.45,5.37]
const entry=[.38,1.09,7.32],under=[-2.24,.45,5.26]
// Object pivots in the released 3.0.0 (175) pack. Prefer live exports
// for any pivots that have moved in subsequent builds.
const pivots={
  screen:[2.185,1.061,3.225],portrait:[-4.425611,4.072552,3.255268],
  upper_mirror:[3.122,4.615,-3.266],hand:[2.761,.527,-2.742],
  shirt0:[1.112,5.419,-6.995],shirt1:[1.986,5.419,-6.995],
  lever:[-.401,1.064,7.408],chair_end:[-3.826,0,5.668],drum:[4.157,3,-6.887],
  figure:[-3.141,.044,5.011],empty:[-2.962,.044,6.367],last:[-.018,.012,7.012],
  shade:[-.219,3.006,2.984],unknown:[.346,3.006,-3.156],father:[.514,3.006,-5.684],mother:[-4.56,3.003,5.34]
}
const stepsAtDoor=[[.65,'other2',.61,10.31],[1.57,'other4',.37,9.45],[2.35,'other1',.22,8.73],[3.25,'other3',-.09,7.83]]
const noTouch='我可不敢碰。',who='誰在那裡？'

// As with game.watching, only the FIRST intersection matters. The simple
// collision hulls under tables and sinks also cover the space below them.
function clearRay(world,F,origin,point,clearance,apron){
  const d=[point[0]-origin[0],point[1]-origin[1],point[2]-origin[2]]
  let first=1
  for(const [l,h,t,r,j,k] of world.blocks||[]){
    if(h>max(origin[1],point[1])||j<min(origin[1],point[1]))continue
    const shift=F.push&&l< -2&&l> -3.91&&h<1.42&&t>=3.56&&t<4.33&&r> -2.62?.796:0
    let near=0,far=first
    for(let axis=0;axis<3;axis++){
      const lo=axis===0?l-shift:axis===1?h:t
      const hi=axis===0?r-shift:axis===1?j:k
      if(abs(d[axis])<1e-7){
        if(origin[axis]<lo||origin[axis]>hi){near=2;break}
      }else{
        const a=(lo-origin[axis])/d[axis],b=(hi-origin[axis])/d[axis]
        near=max(near,min(a,b));far=min(far,max(a,b))
        if(near>far)break
      }
    }
    if(near<=far)first=near
  }
  return first===1||((1-first)*hypot(...d)<clearance&&(!apron||origin[1]+d[1]*first<apron))
}

export function haunt({state,world,play,say,mark,update=()=>{},ambience=()=>{},captionBusy=()=>false,
                       captionText,random=Math.random}){
  const F=state.flags,p={...pivots,...world.anchors}
  const roll=(a,b)=>a+(b-a)*random()
  const fx={opacity:{},clock:0,blink:0,fear:0,closure:0,squeeze:0,torch:1,monitorPower:1,
    monitorNear:0,bedRise:0,recoil:0,chairPull:0,chairTurn:0,pulledYaw:-.18,leverZ:0,
    tableX:-2.88,passingX:.844,trailFoot:[0,0,0],trailYaw:0,trailTilt:0,trailStretch:1,trailLight:0,
    seamScale:.001,wring:0,dropY:-.253,cabinetGap:0,fridgeGap:0,quiet:0,inside:false,tableClock:-1,
    phone:0,dot:1,hush:false,outside:0,portraitTime:0,portraitBlink:-1,shirtTilt:[0,0,0],
    sleeveTilt:[0,0],sleeveScale:[1,1],drawer:0,drift:0,tension:0}
  const o=fx.opacity
  if(F.occupied||F.bed_occupied)F.occupied=F.bed_occupied=true
  if(F.entered)F.noticed_bed=true
  if(!F.bed_occupied&&!F.noticed_bed)delete F.parents_away
  if(F.damaged)F.monitor_damaged=true
  if(F.table)F.last_memory=true
  if(state.pendingShadow){F.shadow_wait=state.pendingShadow;delete state.pendingShadow}
  if(!(state.panic>=0))delete state.panic
  let cam,dirty=true,stopped=false
  const direction=()=>cam.front
  function watching(q,reach,cone=.88,clearance=.08,apron=0){
    const e=cam.eye,d=dist(e,q)
    return d<=reach&&dot(direction(),[q[0]-e[0],q[1]-e[1],q[2]-e[2]])>=cone*d&&
      clearRay(world,F,e,q,clearance,apron)
  }
  const beneath=(q,reach,apron)=>watching(q,reach,.91,1.18,apron)
  const flag=id=>{if(!F[id]){mark(id);dirty=true}}
  function emit(id,db,at=null,pitch=1,reach=1.95){
    return play(id,gain(db-3.5),false,{pitch,at,reach})
  }
  const spatial=(id,at,db,reach)=>emit('return_'+id,db,at,1,reach)
  let voice=null,gasp=-1,silence=0,startled=0,delayed='',delay=0,protectedTime=0,reaction=''
  const discoveries=[]
  function showLine([text,hold,sound]){
    beats.length=0
    const spoken=text===who||text===noTouch
    reaction=spoken?text:''
    protectedTime=spoken?hold:min(hold,clamp(.64+.108*text.length,1.44,3))
    if(sound==='i_solo')protectedTime=max(protectedTime,1.94)
    say(text,hold*1000)
    if(spoken){delayed=text;delay=.46}
    else if(sound){voice?.stop();voice=emit(sound,-6)}
  }
  function discoverLine(text,hold=2.42,sound=''){
    const cue=[text,hold,sound]
    if(protectedTime<=0)showLine(cue)
    else if(text!==reaction&&!discoveries.some(row=>row[0]===text))discoveries.push(cue)
  }
  function clearLines(){
    protectedTime=0;reaction=delayed='';discoveries.length=0
  }
  function flow(dt){
    silence=max(0,silence-dt);startled=max(0,startled-dt)
    if(delayed&&(delay-=dt)<=0){
      if(!captionText||captionText()===delayed){
        voice?.stop()
        voice=emit(delayed===who?'who_there':'no_touch',-6)
      }
      delayed=''
    }
    protectedTime=max(0,protectedTime-dt)
    if(!protectedTime&&discoveries.length)showLine(discoveries.shift())
  }
  let fear=0,pressure=0,blackout=-1,wavering=-1
  function startle(id,words=false){
    if(silence<=0){
      gasp=(gasp+1)%4;emit('gasp'+gasp,-10.3)
      inhale=1.32;heartbeat=.18;silence=1.63
    }
    startled=1.24;fear=max(fear,.673);dirty=true
    if(words&&(id==='feet'||!beats.length&&!(state.panic<11.4)))discoverLine(id==='feet'?noTouch:who)
  }
  function ask(id){
    if(F['reacted_'+id])return
    if(state.panic<11.41){
      F.shadow_wait=id
      startle(id);return
    }
    delete F.shadow_wait;F.asked_shadow=true
    flag('reacted_'+id);startle(id,true)
  }
  function mood(dt){
    const age=Number.isFinite(state.opening)?state.opening-2.75:-1
    if(age>=0)fear=.57-.41*smooth(3,8.1,age)
    if(state.panic>=0){
      const before=state.panic,t=state.panic+=dt
      if(before<2.6&&t>=2.6)spatial('knock',entry,-3,3.2)
      if(before<5.75&&t>=5.75)emit('drag',-5,[-2.97,1,5.12])
      fear=(.69+.31*smooth(.04,1.84,t))*(1-smooth(4.3,12.21,t))
      if(t>=12.43){
        delete state.panic;flag('steady')
        if(F.shadow_wait)ask(typeof F.shadow_wait==='string'?F.shadow_wait:'figure')
      }
    }else if(age<0)fear=max(0,fear-dt*.74)
    if(blackout>=0){
      const t=blackout+=dt
      fx.torch=1-.887*smooth(.25,1.11,t)*(1-smooth(3.28,5.06,t))
      if(t>=5.12){blackout=-1;fx.torch=1}
      dirty=true
    }
    if(wavering>=0){
      const t=wavering+=dt
      const low=smooth(.15,.68,t)*(1-smooth(1.1,1.62,t))+smooth(1.7,2.23,t)*(1-smooth(3.31,4.13,t))
      fx.monitorPower=1-.963*low
      if(t>=4.14)wavering=-1
      dirty=true
    }
    if(F.news&&!beats.length&&!captionBusy()&&protectedTime<=0){
      if(state.smoke>=5.4&&!F.scorched_scent){
        flag('scorched_scent');say('……哪裡傳來的焦味？',3100)
      }else if(state.smoke>=30&&!F.smoke_return){
        flag('smoke_return');say('焦味越來越重了。',2680)
        emit('pipe_tick',-15,[.32,5.32,-5.82],.69)
      }
    }
  }

  // audio.gd. The floor under the player chooses each of six dry takes.
  // A trapped player can hear a single extra step only AFTER stopping.
  const takes={}
  let heartbeat=0,inhale=0,stepCount=0,nextEcho=16,silent=1,tail=false,echoAt=-1,behind,distant=19
  function choose(key,count=6){
    let k=Math.floor(random()*count)
    if(k===takes[key])k=(k+1)%count
    takes[key]=k
    return key+k
  }
  function heading(front){
    const len=hypot(front[0],front[2])||1
    return [-front[0]/len,0,-front[2]/len]
  }
  function step({foot=cam?.foot,front=cam?.front,running=false}={}){
    if(!foot||!front)return
    const [x,y,z]=foot
    const stair=y>.064&&y<2.96||z>7.41||x>.79&&z>-.61&&z<3.57
    const wet=z< -5.91||y<.05&&(z< -2.35||z<-.61&&x>1.33)||y>2.93&&x>1.34&&z<-.61
    const pace=F.crouch?.81:running?.965:.886
    const db=(F.crouch?-23:running?-11:-14)+roll(-2,.5)
    emit(choose(stair?'stair':wet?'wet':'tile'),db,null,pace*roll(.94,1.05))
    behind=up(offset(foot,heading(front),1.974),.38)
    stepCount++;silent=0;echoAt=-1
    if(F.loop&&!F.crouch&&stepCount>=nextEcho)tail=true
  }
  function audio(dt){
    const intensity=max(fear,pressure)
    const level=fx.hush?.03:F.answered?.07:clamp(intensity+(F.loop?.31:.08)+(F.news?.21:0))
    fx.tension=move(fx.tension,level,dt*.95)
    if(busy()){tail=false;echoAt=-1;return}
    if(intensity>.08){
      heartbeat-=dt;inhale-=dt
      if(heartbeat<=0){
        emit('pulse',-23+14*intensity,null,.95+.14*intensity)
        heartbeat=.96-.569*intensity
      }
      if(inhale<=0){
        emit(choose('breath',4),-23+13*intensity,null,.76+.51*intensity)
        inhale=2.42-1.26*intensity
      }
    }else heartbeat=inhale=0
    if(fx.hush||fx.outside>0&&fx.outside<5.9){tail=false;echoAt=-1;return}
    silent+=dt
    if(tail&&silent>.69&&intensity<.28&&echoAt<0){tail=false;echoAt=roll(.14,.49)}
    if(echoAt>=0&&(echoAt-=dt)<0){
      nextEcho=stepCount+32+Math.floor(random()*23)
      emit(choose('other'),-12,behind,roll(.78,1.04))
    }
    distant-=dt
    if(distant<=0&&intensity<.21&&echoAt<0&&!tail&&silent>2.15){
      const at=offset(up(offset(cam.foot,heading(cam.front),3.1),1),cam.right,roll(-3.2,3.2))
      emit(['pipe_tick','cloth_shift','floor_creak'][Math.floor(random()*3)],-15,at,roll(.69,.96))
      distant=roll(19,36)
    }
  }

  // return_visit.gd. Seeing the empty quilt, losing sight of it outside
  // the doorway and entering again are three separate conditions.
  let away=-1,latch=-1,live=-1,emptyGaze=0,gaze=0,breath=-1,lung=null,held=-1,turned=0,struck=false,recoil=-1,pulled=false
  const busy=()=>fx.inside||away>=0||fx.tableClock>=0||latch>=0
  function clearBed(){
    lung?.stop();lung=null
    emptyGaze=gaze=turned=fx.bedRise=0;struck=false
    breath=held=recoil=-1
    fx.recoil=F.bed_touched?.66:0
  }
  function doorway(){
    const [x,y,z]=cam.foot,upper=y>2.87
    const inside=upper&&(x< -1.36&&z>1.59||z>3.63)
    const outside=!upper||z<1.53||x>-.99&&z<3.57
    if(!F.parents_entered&&F.noticed_bed){
      F.parents_entered=true
      if(outside)F.parents_away=true
    }
    if(inside&&!fx.inside){
      fx.inside=true;away=-1
      if(!F.parents_entered)flag('parents_entered')
      else if(F.noticed_bed&&F.parents_away&&!F.bed_occupied){
        F.occupied=true;flag('bed_occupied')
        spatial('linen',chest,-5,3.6)
      }
      ambience()
    }else if(outside){
      if(fx.inside){fx.inside=false;clearBed();ambience()}
      if(!F.noticed_bed||F.parents_away)return
      if(upper&&z>=1.53&&x<-.76)return
      if(watching(chest,5.9,.72,.38)||watching(head,6.1,.72,.35))return
      flag('parents_away');away=0
    }
  }
  function bedside(dt){
    const looking=watching(chest,3.61,.875,.38)||watching(head,3.7,.92,.35)
    if(!F.bed_occupied){
      emptyGaze=looking?emptyGaze+dt:0
      if(emptyGaze>=.19)flag('noticed_bed')
      return
    }
    gaze=looking?gaze+dt:0
    if(held<0){
      breath+=dt
      if(breath>=4.8){breath=0;lung?.stop();lung=null}
      if(breath>=0){
        if(!lung)lung=spatial('lung',head,-3,3.3)||{stop(){}}
        fx.bedRise=smooth(.12,1.76,breath)-smooth(2.19,4.36,breath)
      }
      if(gaze>.64&&fx.bedRise>.54){
        held=turned=0;struck=!!F.bed_held
        if(!struck)flag('bed_held')
      }
    }else{
      held+=dt
      if(lung){
        const db=-6.5-held*184
        lung.mix?.(gain(db),1,head)
        if(db< -58){lung.stop();lung=null}
      }
      turned=looking?0:turned+dt
      if(!struck&&(held>=1.21||turned>.23)){
        struck=true;spatial('knock',frame,-3,3.1);fear=max(fear,.59)
      }
      if(turned>.31&&held>1.84){
        if(!F.bed_turned){flag('bed_turned');spatial('linen',chest,-4,2.6);startle('bed')}
        held=-1;breath=-.53;gaze=0
      }
    }
    if(breath<0&&held<0)fx.bedRise=move(fx.bedRise,0,dt*1.92)
    if(recoil>=0){
      recoil+=dt
      fx.recoil=smooth(.12,.46,recoil)-.34*smooth(.59,1.62,recoil)
      if(recoil>1.66)recoil=-1
    }
  }
  function afterMonitor(){
    if(F.cache&&F.monitor_damaged&&!F.monitor_near)live=0
    if(F.monitor_latch||!F.monitor_damaged||!F.cache)return
    flag('monitor_latch');latch=0
  }
  function liveMonitor(dt){
    if(live<0)return
    dirty=true
    if(!watching(p.screen,3.12,.76,.32)){fx.monitorNear=0;live=-1;return}
    const before=live
    live+=min(dt,.1)
    fx.monitorNear=smooth(.09,.26,live)*(1-smooth(.64,.76,live))
    if(before<.26&&live>=.26){
      flag('monitor_near')
      emit('breath2',-5,offset(offset(offset(cam.eye,cam.right,.32),cam.up,.02),cam.front,-.18),.88)
    }
    if(live>=.76)live=-1
  }
  function visits(dt){
    liveMonitor(dt)
    doorway()
    if(fx.inside)bedside(dt)
    if(away>=0&&(away+=dt)>=.73){spatial('springs',frame,-3,4.9);away=-1}
    if(latch>=0){
      const before=latch
      latch+=dt
      if(before<.57&&latch>=.57)spatial('latch',entry,-3,5.1)
      if(F.lever_tried||!fx.outside){
        fx.leverZ=.24*(smooth(.54,.69,latch)-smooth(1.19,1.31,latch))
        if(latch>.54&&latch<1.4)dirty=true
      }
      if(latch>=1.97)latch=-1
    }
    if(fx.tableClock>=0){
      const before=fx.tableClock,t=fx.tableClock+=dt
      fx.chairTurn=smooth(.13,.91,t)
      fx.chairPull=pulled?1:fx.chairTurn
      if(before<1.12&&t>=1.12)spatial('knock',under,-3,4.1)
      if(t>=3.33)fx.tableClock=-1
      if(before<.92)dirty=true
    }
    const level=held>=0||fx.tableClock>=0?1:fx.inside&&F.bed_occupied?.48:busy()?.24:0
    const tension=held>=0?.73:fx.tableClock>=.7&&fx.tableClock<2.43?.57:0
    fx.quiet=move(fx.quiet,level,dt*(fx.quiet<level?2.88:.62))
    fx.squeeze=move(fx.squeeze,tension,dt*(tension>fx.squeeze?.85:1.18))
  }

  // presence.gd. The sequence is interrupted if the player opens the door
  // after the first sound. Testing the handle doesn't turn it into a lock.
  let release=-1,fibres=null,fibreDB=-13,washer=1.2
  function footsteps(dt){
    const [x,y,z]=cam.foot
    if(!F.steady||F.lever_tried||F.answered){
      if(F.answered)fx.leverZ=fx.outside=0
      return
    }
    if(F.door_ajar||z>7.47){
      if(fx.outside>=.65)flag('lever_tried')
      fx.outside=fx.leverZ=0
      return
    }
    if(!fx.outside&&(y>.38||z<3.8||abs(x)>3.5||startled>0))return
    const before=fx.outside,t=fx.outside+=dt
    for(const [at,id,a,b] of stepsAtDoor)if(before<at&&t>=at)emit(id,-9,[a,.16,b],.83)
    if(before<4.45&&t>=4.45)emit('click',-14,p.lever,.67)
    fx.leverZ=.235*(smooth(4.27,4.94,t)-smooth(5.46,5.85,t))
    if(t>4.27)dirty=true
    if(t>=5.9)flag('lever_tried')
  }
  const stopFibres=()=>{fibres?.stop();fibres=null;fibreDB=-13}
  function basin(dt){
    if(!o.hand||F.wrung_dry){stopFibres();return}
    const [x,y,z]=cam.foot,near=y<.4&&x>1.21&&z<-.61
    if(F.tap){
      if(near&&release<0&&(cam.eye[1]-y<.97||cam.front[1]<sin(-.5))&&beneath(p.hand,2.24,.74))release=0
      if(release>=0)release+=dt
      if(near){
        if(!fibres)fibres=play('wet_fibres',gain(-13),true,{at:p.hand,reach:1.95})
        const pitch=1-.39*smooth(.1,1.55,release)
        const db=-19-39*smooth(.24,1.56,release)-(state.waterDelay>0?14*smooth(0,.55,.84-state.waterDelay):0)
        fibreDB=move(fibreDB,db,dt*28)
        fibres?.mix?.(gain(fibreDB),pitch,p.hand)
      }else stopFibres()
      if(release>=1.58){
        stopFibres();o.drop=0;flag('wrung_dry');return
      }
    }
    fx.wring+=dt*(1-smooth(.07,1.58,release))
    fx.dropY=-.251-.293*(fx.wring*1.3%1)**2
    if(near&&cam.front[1]<-.1)animate()
  }
  function presence(dt){
    const [x,y,z]=cam.foot
    fx.hush=busy()||y>2.85&&x< -1.19&&z> -3.46&&z<1.59
    footsteps(dt)
    basin(dt)
    const drawer=F.desk_change?.239:0
    if(drawer!==fx.drawer){fx.drawer=move(fx.drawer,drawer,.58*dt);dirty=true}
    if(F.loop&&!F.chair_shift&&!F.solved){
      if(y<.5&&x<-.81&&z>3.96&&z<7.27)F.dined_here=true
      else if(F.dined_here&&(z<3.28||x>1.45||y>1)&&!watching(up(p.chair_end,.81),8,.42)){
        flag('chair_shift');fx.chairPull=1
      }
    }
    if(F.news){
      fx.drift+=dt
      if(smooth(7,92,state.smoke||0)>.044)animate()
      if(F.scorched_scent&&state.smoke>15&&state.smoke<35&&!F.passing_engine&&!fx.hush){
        flag('passing_engine');emit('far_engine',-17,[-5.6,3.74,1.95],.92,5.1)
      }
    }
  }

  // recollections.gd. A first look must be followed by a real departure.
  let passing=-1
  const dwell={cabinet:0,fridge:0}
  function observe(dt,id,inside,qualified){
    if(!inside){
      dwell[id]=0
      if(F[id+'_baseline'])flag(id+'_left')
      if(F[id+'_gap']){delete F[id+'_gap'];dirty=true}
      return
    }
    dwell[id]+=dt
    if(dwell[id]>1.25)flag(id+'_baseline')
    if(F[id+'_left']&&qualified&&dwell[id]>=.45&&!F[id+'_seen']){
      F[id+'_gap']=true
      flag(id+'_seen');startle(id)
    }
  }
  function recollections(dt){
    const [x,y,z]=cam.foot,upper=y>2.91
    observe(dt,'cabinet',!upper&&abs(x)<1.238&&z>5.94&&z<7.39,F.answered)
    observe(dt,'fridge',!upper&&z< -2.42&&(x<1.29||z< -3.48),F.cloth&&F.tap&&!F.open_fridge)
    fx.cabinetGap=F.cabinet_gap?.161:0;fx.fridgeGap=F.fridge_gap&&!F.open_fridge?.107:0
    if(upper&&F.spring_key&&!F.return_shadow&&abs(x)<1.14&&z>1.43&&z<3.39&&watching([.14,4.21,-1.248],5,.812)){
      flag('return_shadow');ask('passing');passing=0;emit('other2',-13,[.119,3.091,-1.262],.88)
    }
    if(passing>=0){
      passing+=dt
      fx.passingX=.987-1.825*smooth(.52,2.71,passing)
      o.passing=smooth(0,.84,passing)*(1-smooth(2.37,3.25,passing))*.813
      if(passing>3.25)passing=-1
      dirty=true
    }
    for(const id of ['child_pair','child_alone']){
      if(!F[id+'_answer']||F[id+'_seen']||F.last_memory)continue
      const key=id+'_timer'
      if((state[key]||0)>3.82){
        delete state[key];flag(id+'_seen');startle(id)
      }else state[key]=(state[key]||0)+dt
    }
  }

  // game.gd: events, haunt, discover. "Noticed" and "visible" are
  // independent. A recognised silhouette stays until the fade completes.
  const disturbances={},gone=new Set()
  let seated=0,chairTime=-1,seam=-1,nextFrame=0
  function animate(){
    if(fx.clock>=nextFrame){dirty=true;nextFrame=fx.clock+.066}
  }
  function opacity(id,value){
    value=Number(value||0)
    if(o[id]!==value){o[id]=value;dirty=true}
  }
  function shadow(id,on){
    const t=disturbances[id]
    opacity(id,on&&!gone.has(id)&&(t!==undefined?smooth(0,.83,t):!F['noticed_'+id]))
  }
  function visible(){
    const memory=F.solved&&!F.last_memory&&F.registered_log&&F.cache&&(F.family_photo||F.photo)
    opacity('memory',memory);opacity('seated_memory',memory);opacity('standing_memory',memory)
    opacity('figure',F.loop&&!F.chair&&!F.diary&&!memory)
    opacity('feet',F.diary&&!F.solved)
    opacity('last',F.answered&&F.knock&&!F.door_echo)
    opacity('shade',F.news&&!F.shade)
    opacity('sash',!F.portrait_changed)
    opacity('hand',!gone.has('hand'))
    opacity('drop',o.hand&&!F.wrung_dry)
    opacity('sleeve0',F.tap);opacity('sleeve1',F.tap)
    opacity('bath_echo',state.waterDelay>0&&.84-state.waterDelay>.087&&.84-state.waterDelay<.79)
    opacity('seam',seam>=0&&!F.spring_open)
    opacity('child_pair',!F.child_pair_seen&&!F.last_memory)
    opacity('child_alone',!F.child_alone_seen&&!F.last_memory)
    opacity('table_shadow',disturbances.empty>=.46&&!memory)
    shadow('empty',F.diary&&!memory)
    shadow('unknown',F.loop&&!F.news)
    shadow('father',F.news);shadow('mother',F.box)
    shadow('glass_hand',F.news&&!F.solved);shadow('missing',F.solved)
  }
  function notice(id,sound,at,seconds=0){
    if(F['noticed_'+id])return
    flag('noticed_'+id)
    if(['empty','unknown','father','mother'].includes(id))ask(id)
    else startle(id)
    emit(sound,-9,at,.82)
    if(seconds)disturbances[id]=seconds
  }
  function lookingAtFeet(){
    if(!cam)return false
    const [x,y,z]=cam.foot
    return F.crouch&&cam.eye[1]-y<.96&&o.feet&&abs(y)<=.23&&z>3.98&&x<-.68&&
      [-2.83,-2.29,-2.07].some(a=>beneath([a,.069,5.755],2.52,.589))
  }
  function touch(id){
    if(beats.length){beats.length=0;clearLines()}
    if(id==='sink'&&o.hand)notice('washing','cloth_shift',p.hand)
    else if(id==='parents_bed'){
      if(!F.bed_occupied){
        if(fx.inside)flag('noticed_bed')
        say(world.lines.parents_bed,2350)
      }else if(!F.bed_touched){
        flag('bed_touched');spatial('linen',chest,-4,2.2);recoil=0
      }
    }else if(id==='mother_photo'){
      if(F.portrait_changed)say('相框背後沒有日期。')
      else fx.portraitTime=max(fx.portraitTime,.69)
    }else if(id==='feet'||id==='under_table'){
      if(o.feet&&F.noticed_feet){
        if(!captionBusy()||captionText?.()!==noTouch)discoverLine(noTouch,2.45)
      }else if(world.lines.under_table)say(world.lines.under_table)
      else return false
    }else return false
    return true
  }
  function discover(){
    const [x,y,z]=cam.foot
    if(y<.23){
      if(!F.noticed_feet&&lookingAtFeet()){flag('noticed_feet');startle('feet',true)}
      if(o.empty&&!F.noticed_empty&&watching(up(p.empty,1.25),3.97,.805))
        notice('empty','floor_creak',p.empty,7.5)
      if(F.crouch&&disturbances.empty&&cam.front[1]<sin(-.207))disturbances.empty=min(disturbances.empty,.48)
      if(o.hand&&!F.noticed_washing&&x>1.28&&z<-.76&&(cam.eye[1]-y<.97||cam.front[1]<sin(-.567))&&beneath(p.hand,2.24,.74))
        notice('washing','cloth_shift',p.hand)
      if(F.tap&&F.noticed_washing&&(x<1.21||z>-.61))gone.add('hand')
      if(F.loop&&z<3.18&&!F.noticed_monitor&&watching(p.screen,1.91,.921))flag('noticed_monitor')
      return
    }
    if(y<2.94)return
    if(o.sleeve0&&z< -4.5){
      for(let i=0;i<2;i++){
        fx.sleeveTilt[i]=.154*sin(3.7*fx.clock+2.53*i)
        fx.sleeveScale[i]=.87+.23*cos(2.6*fx.clock+i)
      }
      if(z< -5.67&&!F.noticed_sleeve){
        for(let i=0;i<2;i++){
          const [a,b,c]=p['shirt'+i],tilt=fx.shirtTilt[i],yaw=i?.63:.81
          const u=.008*cos(tilt)+(.823-.041*i)*sin(tilt),v=.008*sin(tilt)-(.823-.041*i)*cos(tilt)
          const drip=[a+u*cos(yaw)+.311*sin(yaw),b+v-.122,c+.311*cos(yaw)-u*sin(yaw)]
          if(watching(drip,1.94,.929)){notice('sleeve','cloth_shift',drip);break}
        }
      }
    }
    if(x< -1.24&&z>1.69&&o.mother&&!F.noticed_mother&&watching(up(p.mother,1.29),4.13,.786))
      notice('mother','floor_creak',p.mother,8)
    const glass=p.upper_mirror
    if(x>1.32&&z<-.65&&z> -3.22&&watching(glass,2.68,.91)){
      if(o.missing)notice('missing','threshold',glass,8.5)
      else if(o.glass_hand)notice('glass_hand','pipe_tick',glass,6.98)
      else if(!F.news)notice('mirror','horror_return_drips',glass)
    }
    if(abs(x)<1.25){
      if(o.unknown&&!F.noticed_unknown&&watching(up(p.unknown,1.265),6.59,.81)){
        notice('unknown','horror_hall_steps',p.unknown,6.43);F.hall_steps=true
      }
      if(o.father&&!F.noticed_father&&watching(up(p.father,1.365),5.75,.836))notice('father','mother',p.father,6.92)
    }
    for(const id of ['unknown','father','mother'])if(o[id]&&dist(p[id],cam.foot)<.755){
      ask(id);gone.add(id);delete disturbances[id]
    }
  }
  function resetBlink(){fx.portraitTime=fx.blink=0;fx.portraitBlink=-1}
  const blocked=()=>fx.portraitBlink>=0&&fx.portraitBlink<.322
  function portrait(dt){
    if(fx.portraitBlink<0){
      if(F.portrait_changed)return
      const [x,y,z]=cam.foot
      if(y<2.9||z<1.59||x> -1.18||!watching(p.portrait,2.64,cam.target==='mother_photo'?.93:.989)){
        fx.portraitTime=0;return
      }
      fx.portraitTime+=min(dt,.05)
      if(fx.portraitTime<.94)return
      fx.portraitTime=fx.portraitBlink=0
    }
    // Never skip the fully opaque frame, even on a slow device.
    const t=fx.portraitBlink+=min(dt,.04)
    dirty=true
    if(t<.104)fx.blink=smooth(0,.104,t)
    else if(t<.153){
      fx.blink=1
      if(!F.portrait_changed){flag('portrait_changed');startle('portrait')}
    }else if(t<.322)fx.blink=1-smooth(.153,.322,t)
    else {fx.blink=0;if(t>.882)resetBlink()}
  }
  function hauntRoom(dt){
    portrait(dt)
    discover()
    fx.dot=1
    for(const id in disturbances){
      const t=disturbances[id]-=dt
      if(id==='empty'){
        fx.tableX=-2.214-.897*smooth(2.4,6.91,t)
        if(t>=.46)animate()
      }
      if(id==='unknown'&&!cam.target){
        const delta=offset(up(p.unknown,1.265),cam.eye,-1)
        const facing=dot(cam.front,delta)/(hypot(...delta)||1)
        fx.dot=1-.94*smooth(.979,.996,facing)*(1-smooth(2.4,3,6.43-t))
      }
      if(t<=0){delete disturbances[id];gone.add(id)}
    }
    const [x,y,z]=cam.foot
    if(y<.064&&z>3.7&&F.tap&&!F.solved){
      const returning=F.news&&F.diary&&!F.table_return
      if(!F.drips){
        flag('drips')
        if(!returning)emit('horror_return_drips',-6,[.529,.82,3.18],.814)
      }
      if(returning){
        pulled=!!F.chair_shift;F.chair_shift=true;flag('table_return');fx.tableClock=0
        emit('drag',-8,p.chair_end,.86)
      }
    }
    if(!F.loop)return
    if(y<.064){
      if(z<3.479&&z>1.55&&x<.8&&!F.stair_door){
        flag('stair_door');spatial('knock',[-1.24,1.08,1.638],-6,2.3)
        if(!F.spring_open)seam=0
      }
    }else if(y>=2.94&&x> -1.16&&x<1.34&&z> -3.413&&z<-.68){
      if(F.news){
        if(!F.blackout){
          flag('blackout');blackout=0;emit('horror_hall_steps',-9,[-.184,3.38,2.478],.84)
        }
      }else if(!F.hall_steps){
        flag('hall_steps');emit('horror_hall_steps',-11,[-.422,3.25,2.27],.783)
      }
    }
  }
  function knockAgain(){
    flag('knock');opacity('last',true);spatial('knock',entry,-3,4.1)
  }
  function hangUp(){
    if(F.answered){say(world.phoneMemory);return}
    flag('answered');resetRoom();knockAgain();ambience()
  }
  function events(dt){
    const [x,y,z]=cam.foot
    if(z>7.475)return
    recollections(dt)
    if(F.hanger&&!F.first_steps&&y>2.9&&z> -2.64&&blackout<0){
      flag('first_steps');emit('mother',-8,[1.49,3.31,.179])
    }
    if(F.loop&&!F.again&&y>2.9&&z> -2.978){
      flag('again');emit('return',-7,[1.56,2.33,1.58])
    }
    seated=max(0,seated-dt)
    if(o.figure&&y<.48&&z>3.4&&z<5.92&&x<.8&&watching(up(p.figure,1.18),4.5,.738)){
      if(!F.sat){flag('sat');ask('figure');seated=1.24}
      if(seated>0)return
      flag('chair');emit('floor_creak',-4,p.figure,.82);chairTime=0
    }
    if(o.shade&&y>2.85&&z> -1.68&&z<3.3&&abs(x)<1.17&&
      (watching(up(p.shade,1.34),5,.72)||dist(cam.foot,p.shade)<1.26)){
      ask('shade');flag('shade');emit('echo_dining',-7,[1.8,1.1,3.6])
    }
    if(F.last_memory&&!F.answered){fx.phone=.81+.78*sin(fx.clock*5.2);animate()}
    if(F.answered){
      if(!F.knock)knockAgain()
      if(o.last){
        const gap=dist(cam.foot,p.last)
        if(gap<1.29||watching(up(p.last,1.3),4.6,.8))ask('last')
        if(gap<.86){
          flag('door_echo');emit('cloth_shift',-9);ambience()
        }
      }
    }
    hauntRoom(dt)
  }

  // backtrail.gd. The pursuer moves along real player footsteps. Reading
  // protects the last step, but leaves enough time to hear it approach.
  const trail={prints:[],active:false,interval:0,silence:0,wait:0,pace:0,stare:0,surge:0,impact:0,
    readingTime:0,pageBreath:false,readerDelay:0,escapes:0,reached:0,held:false,steps:0,breath:0,nextLunge:0,rail:-1}
  let railPlayer=null,returnAt=0
  const trailSound=(id,at,db,pitch=1,reach=2.3)=>play(id,gain(db),false,{at,pitch,reach})
  function vanish(delay){
    opacity('trail',false);fx.trailLight=0
    trail.prints.length=0
    Object.assign(trail,{active:false,interval:delay,stare:0,held:false,pace:0,breath:0,nextLunge:0})
  }
  function markPath(foot){
    const prints=trail.prints
    if(prints.length){
      const stride=dist(prints[prints.length-1],foot)
      if(stride<.145)return
      if(stride>1.1){
        prints.length=0;trail.active=false;opacity('trail',false)
      }
    }
    prints.push(foot.slice())
    if(prints.length>48){
      if(trail.active&&trail.held)vanish(2.4)
      else prints.shift()
    }
  }
  function tickTrail(dt,armed,reading,block){
    const t=trail,prints=t.prints,{foot,eye,front,right,up:vertical,A=1,B=1}=cam
    dt=min(.1,dt)
    t.impact=max(0,t.impact-dt*.69)
    t.surge=move(t.surge,0,dt*1.9)
    markPath(foot)
    if(!armed){if(t.active)vanish(2);return 0}
    if(block){opacity('trail',false);return 0}
    t.interval-=dt
    if(reading){t.readingTime+=dt;t.readerDelay=.56}
    else{t.readingTime=0;t.readerDelay=max(0,t.readerDelay-dt)}
    if(!t.active){
      if(t.interval>0||prints.length<11)return t.impact
      const gap=dist(prints[0],foot)
      if(gap<1.55||gap<3.2&&t.readingTime<.6&&prints.length<26)return t.impact
      Object.assign(t,{active:true,pageBreath:false,pace:0,steps:t.steps+1,wait:.55,silence:0,held:false,nextLunge:roll(2.6,4.3)})
      trailSound('cloth_shift',up(prints[0],1.23),-12,.76)
    }
    const base=prints[0],point=up(base,1.32),delta=offset(point,eye,-1)
    const gap=dist(foot,base),depth=dot(front,delta),facing=depth/(hypot(...delta)||1)
    if(reading&&!t.pageBreath&&gap<=1.12){
      t.pageBreath=true;trailSound('breath1',point,-9,.79)
    }
    let watched=false
    if((facing>.55||gap<1.28)&&clearRay(world,F,eye,point,.12)){
      watched=!reading&&facing>.56&&abs(dot(right,delta))<=depth*A&&abs(dot(vertical,delta))<=depth*B
      if(gap<.86&&!reading&&t.readerDelay<=0&&abs(foot[1]-base[1])<.43){
        t.reached++;t.impact=1
        trailSound('breath2',offset(eye,right,t.reached%2?.37:-.37),-8,.83)
        trailSound('palm_strike',point,-8,.84)
        vanish(roll(16,26));return 1
      }
    }
    const charge=1-smooth(.86,4.85,gap)
    t.breath+=dt
    fx.trailFoot=base;fx.trailYaw=Math.atan2(delta[0],delta[2])+PI
    fx.trailTilt=.025*sin(2.77*t.breath)+.058*charge
    fx.trailStretch=1+.009*sin(3.02*t.breath)+.036*charge
    fx.trailLight=(.28+.22*charge)*(.94+.06*sin(5*t.breath))
    const pinned=watched&&state.lamp&&facing>.935
    t.stare=clamp(t.stare+dt*(pinned?1:-2),0,.72)
    opacity('trail',gap>.78?1-smooth(.32,.72,t.stare):0)
    if(o.trail&&watched)animate()
    if(t.stare>=.71){
      t.escapes++
      trailSound('cloth_shift',point,-9,1.33)
      vanish(roll(9,16));return .33
    }
    if(watched&&!t.held){
      t.held=true;t.silence=.64;t.surge=.76;trailSound('floor_creak',base,-10,.68)
    }
    t.silence-=dt;t.nextLunge-=dt
    if(!pinned&&(!watched||t.silence<=0&&!state.lamp))t.wait-=dt
    if(t.wait<=0&&!pinned&&!(watched&&(state.lamp||t.silence>0))&&(t.readerDelay<=0||gap>1.11)){
      const rush=t.nextLunge<=0
      if(rush)t.nextLunge=roll(2.6,4.2)
      const count=min(prints.length-1,rush?6:3)
      let taken=0
      while(taken<count){
        if(t.readerDelay>0&&dist(prints[1],foot)<.94)break
        prints.shift();taken++
      }
      if(taken){
        t.pace++
        trailSound('other'+((t.pace*5+t.steps)%6),up(prints[0],.14),-13+charge*5,.79+.19*charge)
        if(rush)t.surge=.63
        dirty=true
      }
      t.wait=.52-.12*charge
    }
    return max(t.impact,t.surge,.69*charge)
  }
  function footfall(dt,reading,monitor){
    const {foot,front}=cam
    const block=busy()||monitor||fx.portraitBlink>=0||state.waterDelay>0||state.panic>=0||state.opening<3.67||startled>.5
    const armed=F.flashlight&&(F.diary||F.steady||F.photo||F.letter)&&!F.solved&&!F.last_memory&&foot[2]<7.47
    if(!armed||F.answered){
      if(trail.rail>=0)railPlayer?.stop()
      trail.rail=-1
    }else if(!block){
      const phase=foot[1]>2.7?'rail_up':'rail_down'
      if(trail.rail<0&&!F[phase]&&(phase==='rail_down'||foot[2]<1.7)&&!beats.length&&!trail.active){
        trail.rail=0;F[phase]=true;returnAt=phase==='rail_down'?6.45:5.29
        railPlayer=trailSound('approach',[1.5,1.12,2.9],-7,1,4.7)
      }
      if(trail.rail>=0){
        const old=trail.rail
        trail.rail+=min(dt,.1)
        if(trail.rail<4.1){
          const t=trail.rail/4.1,s=sin(PI*t)
          railPlayer?.mix?.(gain(-7),1,[1.65+2*s,.9+t*3,2.9-2.74*s])
        }
        if(old<returnAt&&trail.rail>=returnAt)railPlayer=trailSound('doubleback',up(offset(foot,heading(front),2.35),.32),-8)
        if(trail.rail>returnAt+1.04)trail.rail=-1
      }
    }
    const value=tickTrail(dt,armed,reading,block||trail.rail>=0)
    pressure=move(pressure,value,dt*(value>pressure?5:1.55))
    const closure=armed?trail.impact:0
    if(fx.closure!==closure){dirty=true;fx.closure=closure}
    if(!reading){
      const level=max(fear,.79*smooth(0,1.24,startled),pressure>.01?pressure*1.85:0)
      if(level!==fx.fear){fx.fear=level;dirty=true}
    }
  }

  let beats=[],beatTime=0
  function advanceLines(dt){
    if(!beats.length||(beatTime-=dt)>0)return
    const [line,duration]=beats.shift()
    beatTime=duration
    say(line,duration*1000)
  }
  function sequence(lines,delay=0){
    clearLines()
    beats=lines.slice();beatTime=delay
    if(delay>0)say('',0)
    advanceLines(0)
  }
  function resetRoom(){
    for(const id in disturbances)delete disturbances[id]
    gone.clear()
    if(F.tap&&F.noticed_washing)gone.add('hand')
    resetBlink();clearBed()
    fx.monitorNear=fx.squeeze=fx.quiet=0;fx.inside=false
    fx.tableClock=away=latch=live=passing=chairTime=seam=-1
    fx.seamScale=.001;fx.pulledYaw=F.chair?.234:-.18
    fx.chairPull=F.chair_shift?1:0;fx.chairTurn=F.table_return?1:0
    fx.fridgeGap=F.fridge_gap&&!F.open_fridge?.107:0;fx.cabinetGap=F.cabinet_gap?.161:0
    dwell.cabinet=dwell.fridge=0
    delete state.child_pair_timer;delete state.child_alone_timer
    o.passing=0;fx.dot=1;visible()
    dirty=true
  }
  function afterNews(){
    if(F.fault)return
    resetRoom();flag('fault')
    sequence(world.fire,.001) // show only after closing the desktop interface
    wavering=0
    emit('horror_screen_fault',-8,world.points.news)
    update()
  }
  function afterDiary(){fx.feetHint=12;visible();update()}
  function turnBack(first){
    if(first)state.panic=0
    resetRoom();clearLines();beats.length=0
    update()
  }
  function animateHouse(dt){
    if(seam>=0){
      seam+=dt
      if(seam>=2.58||F.spring_open){seam=-1;fx.seamScale=.001}
      else fx.seamScale=.001+.999*(seam<.83?sin(PI/2*seam/.83):seam<1.56?1:1-sin(PI/2*(seam-1.56)/1.02))
      dirty=true
    }
    if(chairTime>=0){
      chairTime+=dt
      fx.pulledYaw=-.18+.414*min(1,chairTime/.54)
      if(chairTime>=.54)chairTime=-1
      dirty=true
    }
    for(let i=0;i<3;i++)fx.shirtTilt[i]=.046*sin(fx.clock*1.82+i*.59)+(F.loop?.149:0)
    const [x,y,z]=cam.foot
    if(y>2.94&&z< -4.38&&cam.front[2]<0)animate()
    if(y>2.94&&z< -4.38&&x>1.24){
      if((washer-=dt)<=0){washer=6.57;emit('drag',-19,p.drum,.6)}
      animate()
    }
  }
  function tick(dt,pose){
    if(stopped)return false
    const {foot,front,eye,right,up:vertical}=pose
    const back=heading(front)
    cam={...pose,right:right||[back[2],0,-back[0]],
      up:vertical||[back[0]*front[1],hypot(front[0],front[2]),back[2]*front[1]],
      eye:eye||up(foot,F.crouch?.746:1.568)}
    if(state.opening<2.75)return false
    fx.clock+=dt
    fx.feetHint=max(0,fx.feetHint-dt)
    visible()
    animateHouse(dt)
    flow(dt);mood(dt);presence(dt);audio(dt);advanceLines(dt)
    const lastRise=fx.bedRise,lastPull=fx.recoil,lastTension=fx.squeeze
    visits(dt)
    if(fx.bedRise!==lastRise||fx.recoil!==lastPull||fx.squeeze!==lastTension)dirty=true
    events(dt)
    footfall(dt,false,false)
    visible()
    const draw=dirty
    dirty=false
    return draw
  }
  function read(dt,monitor=false){
    if(!stopped&&cam)footfall(dt,true,monitor)
  }
  function pause(){
    resetBlink();opacity('trail',false);stopFibres()
    dirty=true
  }
  function stop(){
    stopped=true
    pause();clearBed();clearLines()
    railPlayer?.stop();voice?.stop()
  }
  fx.feetHint=0
  fx.drawer=F.desk_change?.239:0
  o.trail=0
  resetRoom()
  return {tick,read,pause,stop,touch,ask,reacting:()=>!!reaction&&protectedTime>0&&captionBusy()&&captionText?.()===reaction,afterNews,afterDiary,afterMonitor,turnBack,startle,blocked,hangUp,
    discoverLine,sequence,lookingAtFeet,step,fx,trail}
}
