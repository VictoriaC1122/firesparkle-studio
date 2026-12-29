// Chapter I. Labels, the three slips and the order are exported by
// web_household.gd from the same kitchen used by the desktop game.
const {sin,cos,PI,hypot,atan2,asin}=Math
const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n))
function smooth(a,b,t){
  const x=clamp((t-a)/(b-a),0,1)
  return x*x*(3-2*x)
}
const food=['cold_pork','cold_duck','cold_goose']
const settings=['upright_near','upright_far']
const pulls={open_fridge:.6,ice_tub:.33,kitchen_drawer:.48,rice:.34,pickle_aside:.44}

export function household({translate=s=>s,localized=()=>false,world,state,mark,say,play,read,popup,button,add,back,save,update,url}){
  const F=state.flags,art=world.household,points=world.points
  const ids=Object.keys(art.labels)
  const [rail,start,open,closed,count]=art.rail
  const [low,high]=art.water
  let curtain=+!!F.bath_curtain,atEye=null,water=null,running=0,busy=0
  const width=()=>open+(closed-open)*smooth(0,1,curtain)
  const moving={},times={}
  const draw={}
  function sounds(id,db,pitch=1,at=null,loop=false){
    const reach=id.startsWith('dish_')?2.57:id==='water_near'?1.1:1.95
    return play(id,10**(db/20),loop,{pitch,at,reach})
  }
  function goal(id){
    if(id==='open_fridge')return F.open_fridge?1.54:F.fridge_gap ? .107 : 0
    return +!!F[id]
  }
  for(const id in pulls)moving[id]=goal(id)

  // pantry_view.gd. The order can be found before, after or without the
  // three slips. No choice is made merely by closing the inspection.
  function pantry(id){
    const root=popup('廚房',()=>{
      window.removeEventListener('keydown',key,{capture:true})
      sounds('pipe_tick',-21,1.27)
    })
    let actions=[],choice=0
    function select(index){
      choice=(index+actions.length)%actions.length
      actions.forEach((a,i)=>a.classList.toggle('chosen',i===choice))
    }
    function key(e){
      if(e.ctrlKey||e.metaKey||e.altKey||!root.isConnected)return
      const prev=['ArrowUp','KeyW','ArrowLeft','KeyA'].includes(e.code)
      const next=['ArrowDown','KeyS','ArrowRight','KeyD'].includes(e.code)
      const activate=['KeyE','Enter','Space','NumpadEnter'].includes(e.code)
      if(!prev&&!next&&!activate&&e.code!=='Escape')return
      if(activate&&e.code!=='KeyE'&&e.target.closest?.('header button'))return
      e.preventDefault()
      e.stopImmediatePropagation()
      if(e.repeat)return
      if(activate)actions[choice].click()
      else if(e.code==='Escape')back()
      else{select(choice+(prev?-1:1));actions[choice].focus({preventScroll:true})}
    }
    function show(page){
      const order=page==='order',jar=id==='curd',lifted=page==='read'
      const plate=art.plates[id]
      const source=order?'廚房　／　罐蓋裡的點菜單':jar?'廚房　／　醬菜罐後面':'廚房　／　冰箱裡的剩菜'
      const name=order?'四人份':jar?'豆腐乳罐':plate[0]
      const file=order?'order':id+(lifted?'-read':'')
      root.replaceChildren()
      const stage=add(root,'article',null,'pantry')
      stage.dataset.page=file
      const title=add(stage,'div',null,'pantry-title')
      add(title,'small',source)
      add(title,'h2',name)
      const image=add(stage,'img',null,'pantry-dish')
      image.src=url('props/pantry-'+file+'.jpg')
      image.alt=order?art.people.map((n,i)=>translate(n)+'　'+translate(art.plates[food[i]][1])).join(' · ')+translate('，魚的圖案　兩頭都要'):translate(name)
      const text=add(stage,'div',null,'pantry-copy')
      const options=add(stage,'div',null,'pantry-choices')
      actions=[]
      function option(label,fn){
        const i=actions.length
        const b=button(options,label,fn)
        b.onfocus=()=>select(i)
        b.onpointermove=e=>{if(e.pointerType==='mouse')select(i)}
        actions.push(b)
      }
      if(order){
        sounds('paper',-14,.86)
        if(!F.cold_roll)mark('cold_roll')
        if(localized())add(text,'p',image.alt)
        add(text,'p','背面　／　鉛筆字\n\n「爸爸，等一下。讓我說完。」','pantry-pencil')
        option('把單子墊回去',back)
      }else if(jar){
        if(lifted){
          sounds('click',-14,.72)
          mark('curd')
          add(text,'p','芋泥捲的兩頭。')
          option('查看點菜單',()=>show('order'))
        }else{
          add(text,'p','蓋子沒旋緊。\n罐口卡著一小截紫色的奶油。')
          option('旋開蓋子',()=>show('read'))
        }
        option('放回去',back)
      }else if(lifted){
        sounds('paper',-13,1.1)
        F[id]=true
        mark(food.every(k=>F[k])?'cold_meal':id)
        add(text,'div',plate[1],'pantry-slip')
        add(text,'p',plate[3])
        option('把盤子放回去',back)
      }else{
        sounds('pipe_tick',-20,1.19)
        add(text,'p',plate[2])
        option(F[id]?'再讀一次紙條':'抽出盤底下的紙條',()=>show('read'))
        option('放回去',back)
      }
      select(0)
      root.scrollTop=0
    }
    show('front')
    window.addEventListener('keydown',key,true)
  }

  // upper_bath.gd. Catch the cloth at its actual plane, including partway
  // through a pull. The stopper is visible only from above the tub rim.
  function catchTarget({eye,front}){
    const [x,y,z]=eye
    if(x<1.48||y<2.99||z>-.69||z< -3.35||front[0]<.025)return null
    const t=(rail-x)/front[0]
    if(t<0||t>2.27)return null
    const h=y+t*front[1],j=z+t*front[2]
    return h>3.411&&h<5.221&&j>=start-.02&&j<=start+width()+.018?'bath_curtain':null
  }
  function stop(){
    water?.stop()
    water=null;running=0
  }
  function bath(dt){
    const direction=F.bath_curtain?1:-1
    const old=curtain
    curtain=clamp(curtain+direction*dt*1.38,0,1)
    if(old!==curtain)update()
    const span=width()
    draw.bathCloth={scale:[1-.36*curtain,1,span/open]}
    for(let i=0;i<count;i++)draw['bathHook'+i]={move:[0,0,(span-open)*i/(count-1)]}
    const mode=F.tub_mode||0
    const rate=(mode===1 ? .025 : mode===2 ? .012 : 0)-(F.bath_drain ? .046 : 0)
    const prior=F.tub_level||0
    const level=clamp(prior+dt*rate,0,1)
    if(level!==prior){F.tub_level=level;update()}
    const t=Math.sqrt(level),height=low+(high-low)*level
    draw.tubWater={visible:level>.004,move:[0,height-3,.119-.101*t],scale:[.69+.328*t,1,.686+.349*t],opacity:.72}
    draw.tubFlow={visible:mode===1,move:[0,(height-3.829)*.5,0],scale:[1,3.829-height,1]}
    draw.tubSpray={visible:mode===2,scale:[1,5.084-height,1]}
    draw.tub_plug={move:[F.bath_drain ? .117 : 0,0,0]}
    const d=hypot(atEye[0]-4.243,atEye[1]-3.893,atEye[2]+1.096)
    const audible=d<=3.5?mode:0
    if(running!==audible){
      stop()
      running=audible
      if(running)water=sounds('water_near',-22,running===2?1.11:.93,[4.243,3.893,-1.096],true)
    }
  }

  // customs/supper.gd. Resting chopsticks, the offering and the two
  // independent pairs are all separate. Their clocks pause during a read.
  let placing=-1,t=0,watched=0,outside=0,linger=0,strike=-1
  const lift=settings.map(k=>F[k]&&!F[k+'_down']?1:0)
  function reach(){
    F.both_gripped=true;save()
    strike=0
    sounds('dish_hem',-4,.85,[-1.627,.768,5.605])
  }
  function touch(i){
    placing=i;t=0
    sounds('dish_sticks',-4,1-i*.09,art.places[i])
    F[settings[i]+'_down']=true
    save()
  }
  function lay(i){
    placing=i;t=0
    sounds('dish_drag',-6,1,art.places[i])
    F[settings[i]]=true
    save();update()
  }
  function supper(dt,{foot,eye,front},tableClock){
    if(strike>=0){
      const before=strike
      strike+=dt
      for(let i=0;i<2;i++){
        const delay=.17+.37*i,age=strike-delay
        if(before<delay&&age>=0)sounds('dish_grains',-8,.92+.11*i,art.places[i])
        const lifted=age>0 ? .055*Math.abs(sin(27*age))*(1-smooth(0,.69,age)) : 0
        lift[i]=F[settings[i]+'_down']?lifted:1-lifted
      }
      if(strike>=1.34)strike=-1
      update()
    }
    if(placing>=0){
      t+=dt
      const lowered=F[settings[placing]+'_down']
      lift[placing]=lowered?1-smooth(0,.55,t):smooth(.59,1.12,t)
      if(t>1.26){
        placing=-1
        if(lowered&&F.upright_near_down&&F.upright_far_down&&!F.both_gripped)reach()
      }
      update()
      return
    }
    if(tableClock>=0&&tableClock<1.47)return
    const d=hypot(foot[0]+2.3,foot[1]-.01,foot[2]-5.68)
    const x=-2.35-eye[0],y=.968-eye[1],z=5.7-eye[2]
    const gaze=(front[0]*x+front[1]*y+front[2]*z)/hypot(x,y,z)
    const looking=d<3.02&&gaze>.71&&foot[1]<.37
    if(!F.upright_near){
      if(!F.news&&!F.tap&&!F.diary&&!F.solved)return
      watched=looking?watched+dt:0
      if(watched>=.24)lay(0)
      return
    }
    if(F.upright_far){
      linger=!F.both_gripped&&looking?linger+dt:0
      if(linger>2.28)reach()
      return
    }
    if(!looking){
      if(outside<.45&&outside+dt>=.45&&F.upright_near_down&&d<3.35)sounds('dish_grains',-6,.76,art.places[1])
      outside+=dt
      return
    }
    if(outside>=.45||(F.upright_near_down&&gaze>.9&&t>4.35)){
      lay(1)
      return
    }
    t+=dt
    outside=0
  }
  function pair(i){
    const u=lift[i],a=smooth(.19,.93,u)
    const bounce=u>.86 ? .013*Math.max(0,sin(PI*(u-.86)/.14)) : 0
    const move=[.141*(1-a),-.229*(1-a)+.179*sin(u*PI)+bounce,.01*(1-a)]
    // Equivalent of the Node3D's YXZ basis for the web XYZ rotations.
    const x=PI*.5*(1-a),y=1.42*a,z=-.056*a
    const turn=[
      atan2(sin(y)*sin(z)+cos(y)*sin(x)*cos(z),cos(y)*cos(x)),
      asin(sin(y)*cos(z)-cos(y)*sin(x)*sin(z)),
      atan2(cos(x)*sin(z),cos(y)*cos(z)+sin(y)*sin(x)*sin(z))]
    const offered=!!F[settings[i]]
    draw['offering'+i]={visible:offered}
    draw['flat'+i]={visible:!offered}
    draw['pair'+i]={move,turn,visible:offered}
  }

  function visible(key){
    if(key==='open_fridge')return true
    if(key==='service_receipt'||key==='fridge')return !F.open_fridge
    if(food.includes(key)||key==='ice_tub'||key==='ice_bag'||key==='pickle_jar')return !!F.open_fridge
    if(key==='curd')return !!F.open_fridge&&!!F.pickle_aside
    if(key==='bath_curtain')return false // caught by the moving cloth plane instead
    if(key==='bath_drain'&&atEye){
      const [x,y]=atEye,t=(3.605-3.167)/Math.max(.01,y-3.167)
      return t<1&&4.243+(x-4.243)*t>=3.955
    }
    if(settings.includes(key))return placing<0&&strike<0&&!!F[key]&&!F[key+'_down']
    return true
  }
  function label(id){
    if(id==='bath_curtain'&&F.bath_curtain)return '拉開浴簾'
    if(id==='bath_tap'&&F.tub_mode===1)return '關上浴缸水龍頭'
    if(id==='bath_switch'&&F.tub_mode===2)return '關閉淋浴'
    if(id==='bath_drain'&&F.bath_drain)return '塞回浴缸塞'
    if(id==='open_fridge'&&F.open_fridge)return '關上冰箱'
    if(id==='ice_tub'&&F.ice_tub)return '蓋上冰淇淋盒'
    if(id==='kitchen_drawer'&&F.kitchen_drawer)return '推回抽屜'
    if(id==='rice'&&F.rice)return '蓋上鍋蓋'
    return art.labels[id]
  }
  function use(id){
    if(!ids.includes(id))return false
    if(busy>0||id!=='bath_curtain'&&!visible(id))return true
    const pos=world.rig?.point(id)||points[id]
    if(food.includes(id)||id==='curd'){pantry(id);return true}
    if(id==='ice_bag'){say(world.lines.ice_bag);return true}
    if(id==='fridge'||id==='service_receipt'){read(id);return true}
    if(settings.includes(id)){touch(settings.indexOf(id));return true}
    switch(id){
      case 'tea':
        if(state.smoke>=23)say('……怎麼冰了？')
        else{sounds('pipe_tick',-9,1,pos);say(world.lines.tea)}
        break
      case 'kitchen_stove':
        if(F.scorched_scent)say('瓦斯關著。')
        else{sounds('pipe_tick',-9,1,pos);say(world.lines.kitchen_stove)}
        break
      case 'open_fridge':case 'ice_tub':case 'kitchen_drawer':
        if(id==='open_fridge'){
          if(F.fridge_gap&&F.pickle_aside&&!F.pickle_returned){
            F.pickle_aside=false
            F.pickle_returned=true
            moving.pickle_aside=0;delete times.pickle_aside
          }
          delete F.fridge_gap
        }
        F[id]=!F[id]
        sounds(id==='open_fridge'?'creak':'drag',-13,1.13,pos)
        busy=.64
        if(F[id])say(id==='open_fridge'?'冰箱裡的燈沒亮。':id==='ice_tub'?'蔥。冰呢？':world.lines.kitchen_drawer)
        break
      case 'pickle_jar':
        if(F.pickle_aside){say(world.lines.pickle_jar);break}
        mark('pickle_aside')
        busy=.49
        sounds('drag',-19,1.4,pos)
        break
      case 'rice':
        F.rice=!F.rice
        sounds('pipe_tick',-12,1,pos)
        if(F.rice)say(world.lines.rice)
        break
      case 'bath_curtain':F.bath_curtain=!F.bath_curtain;sounds('cloth_shift',-20,.92,pos);break
      case 'bath_drain':F.bath_drain=!F.bath_drain;sounds('click',-22,.83,pos);break
      case 'bath_tub':say('浴缸邊緣摸起來冰冰的。');break
      case 'bath_tap':case 'bath_switch':{
        const mode=id==='bath_tap'?1:2
        F.tub_mode=F.tub_mode===mode?0:mode
        sounds('valve',-16,1,pos)
        break
      }
    }
    save();update()
    return true
  }

  function tick(dt,pose,tableClock=-1){
    atEye=pose.eye
    busy=Math.max(0,busy-dt)
    for(const id in pulls){
      const target=goal(id)
      if(target===moving[id])continue
      let m=times[id]
      if(!m||m.to!==target)m=times[id]={to:target,from:moving[id],age:0}
      m.age+=dt
      // game.gd uses Tween.TRANS_SINE, default EASE_IN_OUT. The rice
      // lid uses a linear tween and the unexpected narrow gap is instant.
      const t=id==='open_fridge'&&m.from<.2&&target<.2?1:Math.min(1,m.age/pulls[id])
      moving[id]=t===1?target:m.from+(target-m.from)*(id==='rice'?t:.5-.5*cos(PI*t))
      if(t===1)delete times[id]
      update()
    }
    draw.fridge_door={turn:[0,moving.open_fridge,0]}
    draw.ice_bag={visible:visible('ice_bag')}
    draw.pickle_bottle={move:[0,0,.184*moving.pickle_aside]}
    draw.rice_lid={move:[0,.201*moving.rice,0]}
    draw.ice_lid={move:[0,.216*moving.ice_tub,0]}
    draw.kitchenDrawer={move:[0,0,.313*moving.kitchen_drawer]}
    bath(dt)
    supper(Math.min(dt,.1),pose,tableClock)
    pair(0);pair(1)
    return draw
  }
  return {ids,tick,stop,label,visible,catchTarget,use}
}
