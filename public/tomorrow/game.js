import {puzzle} from './puzzles.js?v=4ceb39b1af5cc83e'
import {roam,shortcuts,drawShortcut} from './roam.js?v=4ceb39b1af5cc83e'

const $=s=>document.getElementById(s)
const url=path=>path+'?v=4ceb39b1af5cc83e'
const fetchJSON=async path=>{
  const r=await fetch(url(path))
  if(!r.ok)throw Error(path)
  return r.json()
}
const storage='firesparkle.tomorrow.1'
function load(key,otherwise){try{return JSON.parse(localStorage.getItem(key))??otherwise}catch{return otherwise}}
function store(key,value){try{localStorage.setItem(key,JSON.stringify(value));return true}catch{return false}}
const rooms={foyer:'玄關',living:'客廳',dining:'餐廳',landing:'樓梯口',kitchen:'廚房',bathroom:'浴室',spring:'春日房',
  hall:'走廊',parents:'父母房',mingri:'明日房',study:'書房',laundry:'洗衣陽台'}
const upper=['hall','parents','mingri','study','laundry']
const names={entry:'打開大門',outside:'走出公寓',down:'下樓',leave:'推開出口',newspaper:'報紙',bell:'對講機',shoe:'拖鞋',flashlight:'手電筒',photo:'相框',push:'推開矮櫃',diary:'日記碎片',letter:'信封',table:'餐桌',phone:'電話',month:'月曆',tap:'關水龍頭',cloth:'布巾',monitor:'監視器',warning:'除濕機便條',mother_coat:'灰色外衣',appliance_plate:'機身貼紙',parents_bed:'棉被',box:'衣箱',family_photo:'合照',registered_log:'代收簿',mothers_letter:'舊信',lining:'翻開內襯',spring_key:'小鑰匙',verify:'核對證物',news:'看電腦',sister_desk:'申請表',sister_computer:'公用資料夾',mingri_laptop:'訊息記錄',love_letter:'信紙',rental:'剪報',commute:'課表',penguin:'吊飾',fridge:'冰箱便條',service_receipt:'收據',figure:'靠近',skirt:'紅裙',feet:'桌底',seated:'椅子',chair_moved:'挪開椅子',history:'維修紀錄',breakfast:'購物明細',drawer:'書桌抽屜',replay:'重看影格',cache:'快取索引'}
const defaultSave=()=>({room:'foyer',flags:{},view:'foyer',pending:'',lamp:false})
let state=load(storage,null)
if(!state?.flags||typeof state.flags!=='object'||Array.isArray(state.flags)||!Object.hasOwn(rooms,state.room))state=defaultSave()
if(state.pose&&(!Array.isArray(state.pose.foot)||state.pose.foot.length!==3||
  ![...state.pose.foot,state.pose.yaw,state.pose.pitch].every(Number.isFinite)))delete state.pose
let F=state.flags,data,views,clips,walker,target=null,lastSaved=0,mode='home',previous='',dismiss=null,toastID,cinema=null,dispose,visits=0,resetPosition=true
// Legacy web saves started with the torch in hand.
if(state.begun&&!state.pose)F.flashlight=true
const soundKey=storage+'.quiet'
let quiet=!!load(soundKey,false)
const fine=matchMedia('(any-pointer:fine)')
let mouseInput=fine.matches&&!matchMedia('(pointer:coarse)').matches
document.addEventListener('pointerdown',e=>{
  if(e.pointerType)mouseInput=e.pointerType==='mouse'&&(fine.matches||!navigator.maxTouchPoints)
},true)
const lessMotion=matchMedia('(prefers-reduced-motion:reduce)')
const settingKey=storage+'.settings'
const prefs=Object.assign({volume:100,speed:100,calm:false,mouse:true},load(settingKey,{}))
function limit(value,min,max){return Number.isFinite(value)?Math.max(min,Math.min(max,value)):100}
prefs.volume=limit(prefs.volume,1,100)
prefs.speed=limit(prefs.speed,35,200)
let reduced
function motion(){
  reduced=lessMotion.matches||prefs.calm
  $('stage').classList.toggle('calm',reduced)
}
motion();lessMotion.addEventListener('change',motion)
const gainValue=()=>quiet?0:prefs.volume/100
function say(text){
  clearTimeout(toastID);$('toast').textContent=text;$('toast').hidden=!text
  if(text)toastID=setTimeout(()=>{$('toast').hidden=true},3000)
}
function save(){
  if(walker&&!resetPosition)state.pose=walker.pose()
  if(!store(storage,state)&&!visits++){say('瀏覽器無法儲存進度，請在這一頁繼續遊玩。')}
}
function mark(id){F[id]=true;save()}
function button(parent,text,fn,cls=''){
  const b=document.createElement('button')
  b.type='button';b.textContent=text;b.className=cls;b.onclick=fn;parent.append(b)
  return b
}
function add(parent,tag,txt,cls=''){
  const el=document.createElement(tag);el.className=cls
  if(txt!=null)el.textContent=txt
  parent.append(el);return el
}
function image(parent,path,cls,alt){
  const img=add(parent,'img',null,cls)
  img.src=url(path);img.alt=alt
  return img
}
let media
function prepare(){
  return media??=Promise.all(['world.json','rooms/rooms.json','audio/clips.json'].map(fetchJSON))
    .then(([w,r,a])=>{data=w;views=r;clips=a;return true})
    .catch(()=>{media=null;return false})
}
prepare()

// A single AudioContext is unlocked by the first gesture, including on iOS.
let context,master,air,ring,wet,tv
const effects=new Map(),sources=new Set()
function unlock(){
  if(!context)try{
    context=new (window.AudioContext||window.webkitAudioContext)()
    master=context.createGain();master.connect(context.destination)
  }catch{return}
  master.gain.value=gainValue()
  if(['suspended','interrupted'].includes(context.state)&&!document.hidden)context.resume().catch(()=>{})
}
function play(name,volume=.47,loop=false){
  if(!clips?.sounds[name]||!context||(!loop&&quiet))return null
  const ctx=context
  if(!effects.has(name))effects.set(name,fetch(url('audio/'+clips.sounds[name]))
    .then(r=>r.arrayBuffer()).then(b=>ctx.decodeAudioData(b)).catch(()=>{effects.delete(name);return null}))
  const node=ctx.createBufferSource(),gain=ctx.createGain()
  node.loop=loop;node.connect(gain);gain.gain.value=volume;gain.connect(master)
  const instance={volume,stop(){if(!sources.delete(instance))return;try{node.stop()}catch{}node.disconnect();gain.disconnect()}}
  sources.add(instance)
  node.onended=()=>instance.stop()
  effects.get(name).then(buffer=>{
    if(!buffer||!sources.has(instance)){
      if(air===instance)air=null
      if(wet===instance)wet=null
      if(tv===instance)tv=null
      if(ring===instance)ring=null
      instance.stop();return
    }
    node.buffer=buffer;node.start()
  })
  return instance
}
function ambience(){
  const exploring=mode==='walk'||mode==='photo'
  if(exploring&&context&&!air)air=play('room_air',.20,true)
  if(!exploring){air?.stop();air=null}
  const running=exploring&&state.room==='bathroom'&&!F.tap
  if(!running){wet?.stop();wet=null}else if(!wet)wet=play('water_near',.22,true)
  const listening=exploring&&state.room==='parents'&&!F.box
  if(!listening){tv?.stop();tv=null}else if(!tv)tv=play('listen_tv',.34,true)
  const calling=exploring&&((F.table&&!F.answered)||F.door_echo)
  const ringVolume=state.room==='dining'?.47:.25
  if(!calling||ring?.volume!==ringVolume){ring?.stop();ring=null}
  if(calling&&!ring)ring=play('phone_ring',ringVolume,true)
}
function volume(){
  document.querySelectorAll('[data-sound]').forEach(b=>{b.textContent=quiet?'聲音　關':'聲音　開';b.setAttribute('aria-pressed',String(!quiet))})
  if(master)master.gain.value=gainValue()
  if(cinema&&!cinema.node){cinema.audio.muted=quiet;cinema.audio.volume=prefs.volume/100}
  if($('volume')){
    $('volume').value=quiet?0:prefs.volume
    $('volume-value').textContent=$('volume').value+'%'
  }
}
document.querySelectorAll('[data-sound]').forEach(b=>b.onclick=()=>{
  quiet=!quiet;unlock();volume();store(soundKey,quiet)
  if(!quiet)play('click')
})
volume()
document.querySelectorAll('[data-share]').forEach(b=>b.onclick=async()=>{
  const link='https://firesparkle.com/tomorrow/'
  try{
    if(navigator.share)await navigator.share({title:'明日｜第一章・為妳',url:link})
    else{await navigator.clipboard.writeText(link);say('試玩連結已複製')}
  }catch(e){if(e.name!=='AbortError')window.prompt('複製試玩連結',link)}
})

const parents=[]
let captured=false,locking=false,reclaim=false,unlockedAt=-1000
const freeLook=()=>prefs.mouse&&mouseInput
const wantsMouse=()=>freeLook()&&!document.hidden&&(mode==='walk'||!$('loading').hidden)
function followMouse(){
  if(!wantsMouse()||!$('world').requestPointerLock||locking)return
  if(document.pointerLockElement){
    reclaim=!captured&&document.pointerLockElement===$('world')
    return
  }
  reclaim=false
  locking=true
  try{
    $('world').requestPointerLock()?.catch(()=>{locking=false})
  }catch{locking=false}
}
function releaseMouse(){
  // The browser can grant the lock before it dispatches pointerlockchange.
  // Never let the previous request block a quick close and reopen of the map.
  captured=locking=reclaim=false
  $('walk').classList.remove('captured')
  if(document.pointerLockElement===$('world'))document.exitPointerLock()
}
document.addEventListener('pointerlockerror',()=>{locking=false})
document.addEventListener('pointerlockchange',()=>{
  locking=false
  if(document.pointerLockElement===$('world')){
    if(!wantsMouse()){releaseMouse();return}
    captured=true
    reclaim=false
    $('walk').classList.add('captured')
    $('look-tip').textContent='滑鼠轉頭'
  }else{
    $('look-tip').textContent=freeLook()?'滑鼠轉頭':'拖曳轉頭'
    $('walk').classList.remove('captured')
    if(captured&&mode==='walk'){
      unlockedAt=performance.now()
      pauseMenu()
    }
    captured=false
    if(reclaim)followMouse()
  }
})
// Some browsers require a fresh click after a cutscene or Esc.
$('world').addEventListener('click',e=>{if(e.pointerType!=='touch')followMouse()})
function show(next){
  say('')
  if(next!=='modal'&&next!=='movie')parents.length=0
  if(mode==='walk'&&next!=='walk'){
    $('tutorial').hidden=true
    releaseMouse();save();walker?.stop();target=null
    $('use').hidden=true
  }
  mode=next
  for(const id of ['home','play','walk','close','modal','movie','end']){
    $(id).hidden=!(id===next||(id==='play'&&['photo','walk'].includes(next))||(id==='close'&&next==='photo'))
  }
  $('focus').hidden=next!=='photo'
  if(next==='walk'){
    $('room').textContent=floorName(state.room)
    walker.enter(resetPosition?(state.pose||views[state.room]):null)
    resetPosition=false
    $('lamp').hidden=!F.flashlight
    $('lamp').setAttribute('aria-pressed',String(state.lamp))
    $('look-tip').textContent=freeLook()?'滑鼠轉頭':'拖曳轉頭'
    // WebKit requires a request on the actual click/key, before a frame or await.
    if($('loading').hidden)followMouse()
  }
  if(next==='photo')$('lamp').hidden=true
  ambience()
}
// Keep the actual controls and scroll position when opening a reference
// from the pause menu or reading one document from another.
function child(open){
  const content=$('content')
  parents.push({nodes:Array.from(content.childNodes),scroll:content.scrollTop,
    focus:document.activeElement,topic:$('topic').textContent,dismiss})
  open()
}
function restoreParent(){
  const page=parents.pop()
  show('modal')
  dismiss=page.dismiss
  $('topic').textContent=page.topic
  $('content').replaceChildren(...page.nodes)
  $('content').scrollTop=page.scroll
  volume()
  page.focus?.focus({preventScroll:true})
}
function popup(title,after){
  if(mode!=='modal')previous=mode
  dispose?.();dispose=null
  dismiss=after
  show('modal')
  $('topic').textContent=title;$('content').replaceChildren();$('content').scrollTop=0
  return $('content')
}
function panel(title,after){return add(popup(title,after),'div',null,'panel')}
function back(){
  if(mode!=='modal')return
  const fn=dismiss;dismiss=null;dispose?.();dispose=null
  if(parents.length){restoreParent();return}
  $('content').replaceChildren()
  show(previous)
  if(previous==='photo')renderView()
  fn?.()
}
$('back').onclick=back
function title(){
  const resume=state.begun&&!F.done
  $('resume').hidden=!resume
  $('resume').textContent=resume?'上次停在　'+locationName():''
  if(resume){$('start').textContent='繼續遊戲';$('new').hidden=false}
  else{$('start').textContent=F.done?'再玩一次':'進入公寓';$('new').hidden=true}
  show('home')
}
title()
function help(){
  const p=panel('玩法')
  p.classList.add('help')
  add(p,'small','明日　／　第一章　為妳')
  add(p,'h3','在公寓裡尋找明日')
  add(p,'p','走近物品，讓畫面中央的白點對準它。看見名稱時，點一下就能調查。別忘了低頭看看。')
  const keys=add(p,'dl',null,'controls')
  for(const [key,desc] of [['左手推搖桿','走動'],['右手拖曳','轉頭、抬頭或低頭'],['右下按鈕','調查對準的物品'],['右上暫停','地圖、提示與設定'],['WASD','移動'],['滑鼠或 ← →','轉頭'],['Page Up / Down','抬頭、低頭'],['E 或滑鼠左鍵','調查或收起文件'],['F','開關手電筒'],['M ／ H','地圖 ／ 提示'],['Esc','暫停或返回'],['空白鍵 ／ ←','暫停過場 ／ 倒回五秒']]){
    add(keys,'dt',key);add(keys,'dd',desc)
  }
  add(p,'p','地圖可標示線索。暫停選單裡能重讀文件、重看過場。進度會自動存在這個瀏覽器。')
  if(fine.matches)add(p,'p','進門時面向大門，按 S 後退就能走進屋內。調查特寫時按 WASD 可直接退開。若瀏覽器無法鎖定游標，把滑鼠移到畫面左右邊緣可持續轉身。')
  add(p,'small','含家庭暴力、性暴力相關對話，部分場景有突發聲響與閃光。可隨時關閉聲音或略過過場。')
}
$('help').onclick=help
function settingsPanel(p){
  const tools=add(p,'div',null,'preferences')
  function slider(key,label,min,max,step){
    const line=add(tools,'label')
    add(line,'span',label)
    const range=add(line,'input')
    range.type='range';range.min=min;range.max=max;range.step=step;range.id=key
    range.value=key==='volume'&&quiet?0:prefs[key]
    const value=add(line,'output',range.value+'%')
    value.id=key+'-value';value.htmlFor.add(key)
    range.oninput=()=>{
      value.textContent=range.value+'%'
      if(key==='volume'){
        quiet=+range.value===0
        if(!quiet)prefs.volume=+range.value
        unlock();volume();store(soundKey,quiet)
      }else prefs[key]=+range.value
      store(settingKey,prefs)
    }
    if(key==='volume')range.onchange=()=>play('click')
  }
  function check(key,label){
    const line=add(tools,'label',null,'switch')
    const input=add(line,'input')
    input.type='checkbox';input.checked=prefs[key]
    add(line,'span',label)
    input.onchange=()=>{prefs[key]=input.checked;motion();store(settingKey,prefs)}
  }
  slider('volume','音量',0,100,1)
  slider('speed','視角速度',35,200,5)
  check('calm','減少閃光')
  if(fine.matches)check('mouse','滑鼠直接轉頭')
}
$('settings').onclick=()=>{
  const p=panel('設定')
  settingsPanel(p)
  button(p,'完成',back,'trip')
}
function pauseMenu(){
  const p=panel('暫停')
  add(p,'small','明日　／　第一章　為妳　 v3.0.0　#175')
  p.classList.add('journal')
  add(p,'h3',locationName())
  const row=add(p,'div',null,'row')
  button(row,'繼續',back,'trip')
  button(row,'地圖',()=>map()).id='map'
  button(row,'提示',hint).id='hint'
  button(row,'玩法',()=>child(help))
  button(row,'回標題',()=>{save();title()})
  settingsPanel(p)
  const notes=Object.keys(F).filter(k=>F[k]&&(k==='mingri_laptop'||data.docs[docID(k)]))
  if(notes.length){
    add(p,'h4','調查紀錄　'+notes.length)
    const files=add(p,'div',null,'files')
    for(const id of notes){
      const label=({news:'火警報導',cache:'監視器快取',mingri_laptop:'MSN 訊息'})[id]||names[id]||data.docs[docID(id)][0]
      button(files,label,()=>child(()=>id==='mingri_laptop'?messages():read(id,true)))
    }
  }
  const seen=['shoe','water','floor','wall','skirt','table','call'].filter(k=>F['watched_'+k])
  if(seen.length){
    add(p,'h4','重看過場')
    const files=add(p,'div',null,'files replays')
    for(const key of seen)button(files,({shoe:'鞋櫃',water:'水聲',floor:'地板',wall:'牆',skirt:'紅裙',table:'餐桌',call:'電話'})[key],()=>child(()=>film(key,true)))
  }
}
$('menu').onclick=pauseMenu

function next(){
  if(F.door_echo)return ['dining','再拿起聽筒']
  if(F.answered)return ['foyer','靠近大門的門把']
  if(F.table)return ['dining','接起電話']
  if(ready())return ['dining','回到餐桌']
  const path=[
    ['flashlight','foyer','鞋櫃上的手電筒'],['newspaper','foyer','門墊旁的報紙'],
    ['photo','living','矮櫃上的相框'],['push','living','矮櫃下的刮痕'],['diary','living','矮櫃後面的紙片'],
    ['letter','dining','桌上的信封'],['tap','bathroom','水龍頭'],['cloth','bathroom','水槽旁的布巾'],
    ['cache','landing',F.damaged?'再開一次監視器':'監視器'],
    ['checked_box','parents','床邊的衣箱'],['warning','laundry','除濕機上的便條'],
    ['laundry_key','laundry',F.mother_coat?'灰色外衣的口袋':'灰色外衣'],['news','study','電腦上的報導'],
    ['box','parents','用銅鑰匙開衣箱'],['registered_log','parents','衣箱裡的代收簿'],
    ['family_photo','parents','衣箱裡的合照'],['verify','parents','打開衣箱，核對證物']
  ]
  for(const [id,r,label] of path){
    if(id==='checked_box'&&(F.box||F.laundry_key))continue
    if(!F[id])return [r,label]
  }
  return ['dining','回到餐桌']
}
function ready(){
  return ['letter','diary','cloth','cache','warning','news','verify'].every(k=>F[k])
}
function floorName(id){return (upper.includes(id)?'三樓':'二樓')+'　'+rooms[id]}
function locationName(){
  if(state.view==='outside')return '二樓　樓梯間'
  if(state.view==='down')return '一樓　出口'
  return state.transit==='stairs'?'樓梯間':state.transit==='passage'?'二樓　走道':floorName(state.room)
}
function clue(parent){
  const [id,tip]=next()
  add(parent,'small',floorName(id))
  add(parent,'h3',tip)
  button(parent,'查看平面圖',()=>map(+upper.includes(id),true),'trip')
}
function hint(){
  const p=panel('調查方向')
  p.classList.add('hint-card')
  clue(p)
}
// Layout comes from the paper on the shoe cabinet in the desktop game.
function map(level,guide=false){
  const {foot:[x,y,z],yaw}=walker.pose()
  const here=+(y>=1.5)
  if(!Number.isInteger(level))level=here
  const [goal,tip]=next(),destination=+upper.includes(goal)
  const root=panel('公寓平面圖')
  root.classList.add('map-sheet')
  const tabs=add(root,'div',null,'map-tabs')
  for(const [i,label] of ['二樓','三樓'].entries()){
    const b=button(tabs,label,()=>map(i,guide),i===here?'here':'')
    if(i===here)b.setAttribute('aria-current','location')
    b.setAttribute('aria-pressed',String(i===level))
  }
  const drawing=add(root,'canvas',null,'blueprint')
  drawing.width=820;drawing.height=964
  drawing.setAttribute('aria-label',(level?'三樓':'二樓')+'平面圖，現在位於'+locationName())
  const ctx=drawing.getContext('2d')
  ctx.scale(2.2,2.2);ctx.translate(-14,14)
  const paper='#e3d7bb',ink='#4a3d30'
  const sheet=data.plans[level]
  const area=({foyer:'entrance',dining:'living',landing:'stairs',hall:'landing',spring:'sister',laundry:'utility'})[goal]||goal
  const key=guide?(level===destination?area:'stairs'):null
  function stroke(x,y,u,v,color=ink,width=1.65){
    ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(u,v);ctx.lineWidth=width;ctx.strokeStyle=color;ctx.stroke()
  }
  ctx.textAlign='center';ctx.textBaseline='middle'
  for(const [id,{path,at,label}] of Object.entries(sheet.areas)){
    ctx.beginPath()
    for(const pt of path)ctx.lineTo(...pt)
    ctx.closePath()
    if(id===key){ctx.fillStyle='#a937273b';ctx.fill()}
    ctx.lineWidth=1.8;ctx.strokeStyle=ink;ctx.stroke()
    const words=({sister:'春日房',mingri:'明日房',parents:'父母房',stairs:'樓梯',living:'客餐廳'})[id]||label
    ctx.fillStyle=id===key?'#8f2c26':ink
    ctx.font='18px Iansui, GenRyu, serif'
    words.split('\n').forEach((t,i,a)=>ctx.fillText(t,at[0],at[1]+(i-(a.length-1)/2)*21))
  }
  for(const line of sheet.doors)stroke(...line,paper,5)
  for(const line of sheet.windows)stroke(...line,'#77888b',4)
  for(let i=0;i<8;i++)stroke(257,247+i*7,328,247+i*7,ink,1)
  if(level===here){
    // The original drawing uses different scales for the two corridors.
    const stations=[[-7.55,0],[-3.46,105],[-2.35,145],[-.75,185],[1.59,245],[3.57,320],[5.29,375],[7.24,410]]
    const j=stations.findIndex(a=>a[0]>z)
    const i=j<0?stations.length-1:Math.max(1,j)
    const [a,b]=stations[i-1], [c,d]=stations[i]
    ctx.translate(200+x*33.333,b+(d-b)*(z-a)/(c-a))
    ctx.rotate(yaw)
    ctx.fillStyle='#92281e';ctx.strokeStyle='#f8eacc';ctx.lineWidth=2.25
    ctx.beginPath();ctx.moveTo(0,-16);ctx.lineTo(10,10);ctx.lineTo(0,5);ctx.lineTo(-10,10);ctx.closePath();ctx.fill();ctx.stroke()
  }
  const legend=add(root,'div',null,'legend')
  add(legend,'small','目前位置　'+locationName())
  if(guide){
    add(legend,'p',floorName(goal)+'　／　'+tip)
    if(level!==destination)add(legend,'small',destination?'從樓梯上三樓':'從樓梯下二樓')
  }else add(legend,'p',level===here?'紅色箭頭是你面向的方向。':'你在'+(here?'三樓':'二樓')+'，可切回查看位置。')
  const toggle=button(legend,guide?'隱藏線索':'標示線索',()=>map(level,!guide),'map-toggle trip')
  toggle.setAttribute('aria-pressed',String(guide))
  if(F.laundry_key||F.spring_key)add(legend,'small',('隨身　'+(F.laundry_key?'衣箱鑰匙　':'')+(F.spring_key?'春日房鑰匙':'')))
}

function enterRoom(id){
  if(id===state.room)return
  if(id==='parents'){
    if(F.entered&&!F.occupied){F.occupied=true;play('return_springs');play('return_lung',.26)}
    else play('creak',.32)
  }
  if(id==='hall'&&!F.steps){F.steps=true;play('horror_hall_steps',.49)}
  if(id==='bathroom'&&F.tap)play('horror_return_drips',.4)
  if(id==='landing'&&F.cache&&!F.echo){F.echo=true;play('return_knock',.33)}
  state.room=id;state.view=id;save();ambience()
}
function foundBed(){
  if(!F.entered&&!F.occupied)mark('entered')
}
function view(id){
  state.view=id
  show('photo');renderView();save()
}
function setPhoto(id){
  const box=$('photo')
  const changed=box.dataset.source!==id
  if(box.dataset.source!==id){
    $('focus').setAttribute('aria-pressed','false')
    $('focus').textContent='放大'
    $('close').classList.remove('magnified')
    box.dataset.source=id
    box.replaceChildren()
    image(box,'rooms/'+id+'.jpg','',rooms[state.room])
  }
  box.querySelectorAll('button').forEach(b=>b.remove())
  $('close').style.setProperty('--room-image','url("'+url('rooms/'+id+'.jpg')+'")')
  setPhotoSize(changed)
  return box
}
function label(key){
  if(key==='today')return '看日曆'
  if(key==='mother_coat'&&F.mother_coat&&!F.laundry_key)return '摸口袋'
  if(key==='diary'&&F.diary)return '重讀日記'
  if(key==='tap'&&F.tap)return '水龍頭'
  if(key==='monitor'&&F.damaged)return F.cache?'重看錄影':'重開螢幕'
  if(key==='phone'&&F.table)return F.answered?'拿起聽筒':'接電話'
  if(key==='box'&&state.view==='trunk'&&!F.box)return F.laundry_key?'用銅鑰匙開鎖':'拉開銅鎖'
  if(key==='lining'&&F.spring_key)return '內襯'
  if(key==='parents_bed'&&state.view==='bed')return '碰一下'
  return ({figure:'門把',wardrobe:'衣櫃',spring:'春日房門',seated:'靠近椅背'})[key]||names[key]
}
function resumeWalk(){
  state.view=state.room
  show('walk');save()
}
// Close-ups are only for the object in reach. They never open a room.
function renderView(){
  const f=state.view
  let sid=f,extra=[]
  if(f==='bed'&&F.occupied)sid='bed2'
  if(f==='door'&&F.loop)sid='door_loop'
  if(f==='trunk'&&F.box)sid='trunk2'
  if(sid==='trunk2')extra.push('verify')
  if(f==='door')extra.push('outside')
  if(f==='outside')extra.push('down')
  if(f==='down')extra.push('leave')
  if(!views[sid]||rooms[sid]){resumeWalk();return}
  $('room').textContent=locationName()
  const photo=setPhoto(sid),items=$('items')
  items.replaceChildren()
  if(f==='bed')foundBed()
  const points=views[sid].points
  for(const key of [...Object.keys(points),...extra]){
    if(['fold_corner','hanging_sleeves','washer_controls'].includes(key))continue
    const title=label(key)
    const cls=F[key]&&['registered_log','mothers_letter','family_photo'].includes(key)?'seen':
      ['verify','spring_key'].includes(key)?'keyitem':''
    const b=button(items,title,()=>use(key),cls);b.dataset.use=key
    if(!points[key]||['bed','chair','feet'].includes(f))continue
    const pin=button(photo,'',()=>use(key),'pin '+cls)
    pin.title=title;pin.setAttribute('aria-label',title)
    add(pin,'span');pin.style.left=points[key][0]+'%';pin.style.top=points[key][1]+'%'
  }
  button(items,'退開',resumeWalk,'move')
}
new ResizeObserver(()=>{if(mode==='photo')setPhotoSize(true)}).observe($('picture'))
$('focus').onclick=()=>{
  const enlarged=$('close').classList.toggle('magnified')
  $('focus').setAttribute('aria-pressed',String(enlarged))
  $('focus').textContent=enlarged?'全景':'放大'
  setPhotoSize(true)
}
function setPhotoSize(center=false){
  const b=$('picture'),id=$('photo').dataset.source
  const zoom=$('close').classList.contains('magnified')
  const fit=Math.min(b.clientWidth,b.clientHeight*1.5)
  const w=zoom?fit*1.8:fit
  $('photo').style.width=w+'px';$('photo').style.height=w/1.5+'px'
  const focus=views[id]?.focus
  if(center||!zoom){
    b.scrollLeft=(focus??50)*w/100-b.clientWidth/2
    b.scrollTop=(b.scrollHeight-b.clientHeight)/2
  }
}
function look(pos,front,seen){
  if(mode!=='walk')return
  const room=seen.room
  state.transit=room==='stairs'||room==='passage'?room:''
  if(room==='stairs'||room==='passage'){
    $('room').textContent=room==='stairs'?'樓梯間':'二樓　走道'
  }else{
    enterRoom(room)
    if(seen.seesBed)foundBed()
    $('room').textContent=floorName(room)
  }
  target=seen.target
  const use=$('use')
  use.hidden=!target
  use.disabled=!target
  if(target){
    if(use.dataset.use!==target)use.dataset.use=target
    const title=label(target)
    if(use.textContent!==title){use.textContent=title;use.setAttribute('aria-label',title)}
  }else delete use.dataset.use
  const now=performance.now()
  if(now-lastSaved>1800){lastSaved=now;save()}
}
function inspect(){
  if(mode==='walk'&&target&&!$('use').hidden){
    const id=target
    target=null
    $('use').hidden=true
    use(id)
    walker.update()
  }
}
function toggleLamp(){
  if(!F.flashlight)return
  state.lamp=!state.lamp
  $('lamp').setAttribute('aria-pressed',String(state.lamp))
  walker?.update();play('click');save()
}
$('lamp').onclick=toggleLamp
$('use').onclick=inspect
let lost=false,tutorialTimeout
function fallback(network=false){
  walker?.stop()
  cinema?.stop()
  parents.length=0
  const p=panel('公寓暫時無法載入',lost?()=>location.reload():title)
  previous='home'
  add(p,'p',network?'場景資料讀取中斷。請確認網路連線後再試一次。':
    lost?'瀏覽器中斷了 3D 畫面。請重新載入，再從上次的位置繼續。':'請確認瀏覽器能使用 WebGL 2，並檢查網路連線。')
  button(p,network?'重試':'重新載入',network?()=>begin(false):()=>location.reload(),'trip')
}
function advanceSmoke(dt){
  if(!F.news||document.hidden||mode!=='walk')return 0
  const age=Number.isFinite(state.smoke)?state.smoke:(F.solved?92:0)
  state.smoke=Math.min(92,age+dt*(F.answered?2.2:F.solved?1.46:1))
  return state.smoke
}
const closeUps=new Set(['door','outside','down','intercom','coat','trunk','trunk3','bed','skirt','feet','chair','phone'])
async function startWalk(){
  if(!walker){
    try{
      walker=await roam($('world'),url,data,{flags:()=>F,lamp:()=>state.lamp,look,use:inspect,freeLook,sensitivity:()=>prefs.speed/100,advanceSmoke,
        lost:()=>{lost=true;fallback()},
        step:h=>play(h>.01&&h<2.99?'stair2':h>=2.99?'floor_creak':'tile2',.24)})
    }catch(e){console.warn(e.message);fallback(true);return false}
    if(!walker){fallback();return false}
  }
  const savedView=state.view
  state.view=state.room
  show('walk')
  clearTimeout(tutorialTimeout)
  $('tutorial').hidden=!!state.begun
  if(!state.begun)tutorialTimeout=setTimeout(()=>{$('tutorial').hidden=true},7200)
  if(state.begun&&!state.pending&&closeUps.has(savedView)){
    view(savedView)
  }
  return true
}

const documentPhotos=['newspaper','letter','photo','cloth','warning','commute','rental','breakfast','family_photo','registered_log','diary']
function docID(key){return key==='letter'?'notice':key==='news'?'fire_report':key}
function read(key,revisit=false){
  const id=docID(key)
  const first=!F[key]
  const [heading,text]=data.docs[id]
  const after=()=>{
    if(key==='cloth'&&state.pending==='floor')film('floor')

    if(first&&key==='news'){
      play('horror_screen_fault',.3)
      if(!reduced)$('play').animate([{filter:'brightness(.28)'},{filter:'brightness(1)'}],630)
    }
  }
  if(first&&key==='news')play('listen_cough',.39)
  play('paper',.32)
  if(!revisit){
    if(first&&key==='cloth')state.pending='floor'
    mark(key)
  }
  const el=add(popup('調查',after),'article',null,'reading')
  if(documentPhotos.includes(key)){
    const holder=add(el,'div',null,'zoomframe')
    const pic=image(holder,'props/'+key+'.jpg','evidence',heading)
    const tools=add(el,'div',null,'docTools')
    let reverse=false
    if(key==='letter'){
      const flip=button(tools,'翻到背面',()=>{
        reverse=!reverse
        pic.src=url(reverse?'props/reverse.jpg':'props/letter.jpg')
        flip.textContent=reverse?'翻回正面':'翻到背面'
        play('paper')
      })
    }
    const zoomButton=button(tools,'放大原件',()=>zoomAt(.5,.5))
    function zoomAt(x,y){
      const zoom=pic.classList.toggle('zoom')
      el.classList.toggle('zoomed',zoom)
      zoomButton.textContent=zoom?'縮小':'放大原件'
      zoomButton.setAttribute('aria-pressed',String(zoom))
      holder.scrollLeft=zoom?x*pic.offsetWidth-holder.clientWidth/2:0
      holder.scrollTop=zoom?y*pic.offsetHeight-holder.clientHeight/2:0
    }
    pic.onclick=e=>{
      const box=pic.getBoundingClientRect()
      const scale=Math.min(box.width/pic.naturalWidth,box.height/pic.naturalHeight)
      if(Number.isFinite(scale))zoomAt(.5+(e.clientX-box.left-box.width/2)/(pic.naturalWidth*scale),
        .5+(e.clientY-box.top-box.height/2)/(pic.naturalHeight*scale))
    }
  }
  const page=add(el,'div',null,'paper')
  page.onclick=e=>{
    if(!fine.matches||window.getSelection()?.toString())return
    if(e.detail>0)back()
  }
  if(['diary','fridge','warning','photo','love_letter','mothers_letter'].includes(key))page.classList.add('hand')
  add(page,'h3',heading)
  add(page,'p',text)
  const tools=add(el,'div',null,'docTools')
  if(key==='news'||key==='fire_report')button(tools,'維修紀錄',()=>child(()=>read('service_history')))
  button(tools,'放下',back)
}
function detail(path,name,after){
  const el=add(popup(name,after),'div',null,'reading full')
  const pic=add(el,'img',null,'evidence')
  pic.src=path;pic.alt=name
  pic.onclick=back
}
function messages(){
  const desk=add(popup('訊息記錄（本機節錄）'),'div',null,'msgdesk')
  const icons=add(desk,'div',null,'shortcuts')
  icons.setAttribute('aria-hidden','true')
  shortcuts.forEach((labels,i)=>{
    const tile=add(icons,'div'),icon=add(tile,'canvas')
    icon.width=icon.height=112
    const ctx=icon.getContext('2d')
    ctx.scale(2,2);drawShortcut(ctx,i)
    add(tile,'span',labels.join('\n'))
  })
  const p=add(desk,'div',null,'msn')
  add(p,'div','MSN Messenger　明日（離線）','titlebar')
  const nav=add(p,'div',null,'files')
  const list=add(p,'div',null,'thread')
  list.tabIndex=0
  const pager=add(p,'div',null,'pager')
  const prev=button(pager,'上一頁',()=>choose(contact,page-1))
  const number=add(pager,'span')
  number.setAttribute('aria-live','polite')
  const next=button(pager,'下一頁',()=>choose(contact,page+1))
  const lines=8
  let contact,page
  function choose(id,index=0){
    contact=id;page=index
    const rows=data.threads[id],start=page*lines,total=Math.ceil(rows.length/lines)
    list.replaceChildren()
    // Repeat the date when a conversation continues onto the next page.
    if(!rows[start].date){
      const stamp=rows.slice(0,start).reverse().find(r=>r.date)
      if(stamp)add(list,'div',stamp.date,'chat-date')
    }
    for(const row of rows.slice(start,start+lines)){
      if(row.date)add(list,'div',row.date,'chat-date')
      else{
        const line=add(list,'div',null,'message')
        add(line,'b',row.who,row.who==='明日'?'mine':'')
        add(line,'span',row.text)
      }
    }
    list.scrollTop=0
    prev.disabled=page===0;next.disabled=page===total-1
    number.textContent=(page+1)+' / '+total
    for(const [i,child] of Array.from(nav.children).entries()){
      const active=data.order[i]===id
      child.classList.toggle('selected',active)
      child.setAttribute('aria-pressed',String(active))
    }
  }
  for(const id of data.order)button(nav,data.people[id],()=>choose(id))
  choose(data.order[0]);mark('mingri_laptop')
}
function later(ms,id,gain){
  const owner=state
  setTimeout(()=>{if(state===owner&&!document.hidden&&!['home','end'].includes(mode))play(id,gain)},ms)
}
// Keep the scraps face down until the person in the hall has gone.
// Time only advances in the foreground, even with sound turned off.
function atDoor(){
  const el=add(popup('十一月十九日'),'div',null,'watch-page')
  image(el,'rooms/watch_clear.jpg','watch-door','門縫')
  const feet=image(el,'rooms/watch.jpg','watch-door','門外的拖鞋')
  feet.hidden=true
  const sheet=add(el,'div','11 月 19 日','watch-paper')
  const line=add(el,'div','','watch-question')
  line.setAttribute('aria-live','polite')
  line.hidden=true
  let t=0,hidden=false,caught=false,away=false,ready=false,handle=false,frame,now=performance.now()
  const sounds=[]
  const cue=(id,gain)=>sounds.push(play('listen_'+id,gain))
  function hide(){
    if(caught||away)return
    hidden=!hidden
    sheet.hidden=hidden
    cover.textContent=hidden?'重新翻開':'收起日記'
    play('paper',hidden?.28:.44)
    if(!hidden&&t>=1.97)notice()
  }
  function notice(){
    caught=true
    t=4.05
    cover.hidden=true
    if(!handle)cue('handle',.55)
    line.textContent='妳在裡面做什麼？'
    line.hidden=false
    cue('mom',.66)
  }
  function turn(){
    if(!ready)return
    tryPuzzle('diary')
  }
  const cover=button(el,'收起日記',hide,'watch-hide')
  const read=button(el,'翻開日記',turn,'watch-read')
  read.hidden=read.disabled=true
  $('back').hidden=true
  play('paper',.25)
  cue('near',.55)
  function tick(next){
    if(!document.hidden)t+=Math.min(.1,(next-now)/1000)
    now=next
    if(t>=1.97&&!away)feet.hidden=false
    if(t>=2.88&&!hidden&&!handle&&!caught){handle=true;cue('handle',.6)}
    if(t>=4.05&&!hidden&&!caught)notice()
    if(!away&&t>=(caught?6.25:3.37)&& (hidden||caught)){
      away=true;cover.hidden=true;line.hidden=true;cue('away',.39)
    }
    if(away&&t>=(caught?6.64:3.76))feet.hidden=true
    if(away&&t>=(caught?7.48:4.56)){
      ready=true
      F.door_caught=caught;mark('door_passed')
      read.hidden=read.disabled=false
      $('back').hidden=false
      return
    }
    frame=requestAnimationFrame(tick)
  }
  function key(e){
    if(e.repeat||e.altKey||e.metaKey||e.ctrlKey)return
    if(e.code==='KeyE'||e.code==='Escape'&&!ready){
      e.preventDefault();e.stopImmediatePropagation()
      if(ready)turn()
      else if(!hidden||e.code!=='Escape')hide()
    }
  }
  frame=requestAnimationFrame(tick)
  window.addEventListener('keydown',key,true)
  dispose=()=>{
    cancelAnimationFrame(frame)
    window.removeEventListener('keydown',key,true)
    $('back').hidden=false
    for(const sound of sounds)sound?.stop()
  }
}
function tryPuzzle(id){
  const headings={diary:'日記碎片',cctv:'十一月十九日',identity:'誰拿了信？',dates:'十一月'}
  const el=popup(headings[id])
  dispose=puzzle(id,el,{data,url,say,seenLens:()=>!!(F.monitor_near||F.cache),sawLens:()=>mark("monitor_near"),sound:name=>play(({tap:'click',error:'horror_screen_fault',solved:'latch',static:'horror_screen_fault'})[name]||name,.29),
    done(){
      if(id==='diary'){read('diary');return}
      if(id==='cctv'){mark('cache');back();play('horror_entry_latch');return}
      if(id==='identity'){mark('verify');back();play('three',.36);return}
      if(id==='dates'){F.solved=true;film('table')}
    }})
}
function use(key){
  if(mode!=='photo'&&mode!=='walk')return
  const f=state.view
  say('')

  switch(key){
    case 'today':play('paper');say(data.today);break
    case 'spring':play('latch');say(F.spring_key?'門鎖開了。':'房門上了鎖。');break
    case 'entry':play('horror_entry_latch');play('creak',.35);view('door');break
    case 'outside':play('threshold');view('outside');break
    case 'down':play('horror_hall_steps');view('down');break
    case 'leave':
      play('horror_entry_latch');play('pulse',F.loop?.31:.59)
      if(!F.loop)play('gasp2',.28)
      mark('loop');resetPosition=true;delete state.pose;state.room='foyer';resumeWalk()
      if(!reduced)$('walk').animate([{opacity:0},{opacity:0,offset:.58},{opacity:1}],1200)
      break
    case 'bell':
      if(f!=='intercom')view('intercom')
      play('click');if(!F.intercom){mark('intercom');play('return_knock')}
      break
    case 'shoe':
      play('click')
      if(!F.bell){F.bell=true;F.shoe=true;film('shoe')}
      else play('return_knock')
      break
    case 'flashlight':
      state.lamp=true;mark(key);play('click');$('lamp').hidden=false;$('lamp').setAttribute('aria-pressed','true')
      say('拿起手電筒。')
      break
    case 'push':
      play('drag');mark(key)
      for(const id of ['watch_clear','watch'])new Image().src=url('rooms/'+id+'.jpg')
      later(1190,'listen_above',.65)
      break
    case 'diary':
      if(F.diary)read('diary')
      else if(F.door_passed)tryPuzzle('diary')
      else atDoor()
      break
    case 'tap':
      play('valve')
      if(!F.tap){F.tap=true;film('water');later(650,'listen_breath',.43)}else play('horror_return_drips',.3)
      break
    case 'cloth':if(!F.tap){play('water_near');say('先把水關掉。');return}read('cloth');break
    case 'monitor':
      if(!F.damaged){
        play('horror_screen_fault')
        mark('damaged')
        detail(url('props/fault.jpg'),'檔案損毀')
      }else tryPuzzle('cctv')
      break
    case 'warning':
      read(key)
      break
    case 'mother_coat':
      play('cloth_shift')
      if(mode==='walk')view('coat')
      if(!F.mother_coat){mark('mother_coat');renderView();play('pipe_tick')}
      else if(!F.laundry_key){F.laundry_key=true;play('latch');film('wall')}
      else say('口袋空了。')
      break
    case 'box':
      if(!F.checked_box)mark('checked_box')
      if(f!=='trunk'){view('trunk');play('creak');break}
      if(!F.laundry_key){play('latch');say('上了鎖。');break}
      if(!F.box){
        play('listen_off',.6)
        later(850,F.door_caught?'listen_handle':'listen_stairs',.51)
      }
      mark('box');play('return_latch');view('trunk')
      break
    case 'lining':
      play('cloth_shift')
      if(!F.spring_key)view('trunk3')
      else say('只剩藍色的線頭。')
      break
    case 'spring_key':
      mark(key);play('latch');view('trunk');say('小鑰匙　／　春日')
      break
    case 'verify':
      if(!F.family_photo||!F.registered_log||!F.cache){
        say(!F.family_photo?'先看衣箱裡的合照。':!F.registered_log?'先翻開代收簿。':'還缺玄關監視器的影格。')
      }else tryPuzzle('identity')
      break
    case 'parents_bed':
      if(f!=='bed'){view('bed');play(F.occupied?'return_lung':'return_linen',.4);break}
      if(F.occupied&&!F.touched){
        mark('touched');play('return_cut',.44);play('gasp2',.3)
        if(!reduced)$('photo').animate([{transform:'scale(1)'},{transform:'scale(1.074)'},{transform:'scale(1.01)'}],470)
      }else play(F.occupied?'return_springs':'cloth_shift')
      break
    case 'wardrobe':view('skirt');play('creak');break
    case 'skirt':film('skirt');break
    case 'mingri_laptop':messages();break
    case 'sister_computer':{
      if(!F.heard_spring){mark('heard_spring');play('listen_sob',.38)}
      const p=panel('公用資料夾')
      add(p,'h3','玄關監視器　／　原始檔索引')
      add(p,'p','CAM 01　　玄關\n11 / 19　19:12　僅存三張快取\n11 / 20　08:12　讀取失敗\n11 / 23　21:17　最後索引\n\n原始影片讀取失敗\n快取位置　樓梯口螢幕')
      button(p,'工作申請表',()=>child(()=>read('sister_desk')),'trip');break
    }
    case 'history':read('service_history');break
    case 'drawer':read('service_crosscheck');break
    case 'feet':view('feet');play('pulse',.38);break
    case 'table':
      if(F.door_echo){film('ending');break}
      if(F.table){play(F.answered?'horror_door_knocks':'phone_ring');break}
      if(!ready()){
        if(F.loop&&!F.diary&&!F.chair){mark('chair');play('drag');view('chair')}
        else hint()
        break
      }
      if(F.solved)film('table');else tryPuzzle('dates')
      break
    case 'seated':case 'chair_moved':play('echo_dining',.38);resumeWalk();break
    case 'phone':
      if(F.door_echo){view('phone');film('ending')}
      else if(F.table&&!F.answered){view('ring');film('call')}
      else{play('receiver',.5);view('phone');if(F.answered)say(data.phoneMemory)}
      break
    case 'figure':
      mark('door_echo');play('return_cut',.4);ambience()
      if(!reduced)$('walk').animate([{opacity:0},{opacity:0,offset:.45},{opacity:1}],750)
      break
    default:if(data.docs[key]||key==='letter')read(key)
  }
}
function film(key,replay=false){
  dispose?.();dispose=null
  show('movie')
  if(!replay){state.pending=key;save()}
  const tracks=clips.films[key],duration=clips.duration[key]
  const audio=new Audio(url('audio/'+clips.sounds['film_'+key]))
  audio.muted=quiet;audio.playsInline=true
  const c=cinema={audio,paused:false,t:0,fallback:false,now:performance.now(),last:null}
  if(context?.state==='running')try{
    c.node=context.createMediaElementSource(audio)
    c.node.connect(master)
    audio.muted=false
  }catch{}
  volume()
  $('pause').textContent='暫停';$('sub').textContent='';$('actor').textContent=''
  $('rewind').hidden=duration<=5
  $('progress').value=0
  for(const src of new Set(tracks.map(t=>t.image).filter(Boolean))){new Image().src=url('audio/'+src)}
  const fail=()=>{
    if(cinema!==c)return
    c.fallback=true;c.now=performance.now()
    audio.pause()
  }
  c.play=()=>{
    c.now=performance.now()
    if(!c.fallback)audio.play().catch(e=>{if(!c.paused&&e.name!=='AbortError')fail()})
  }
  c.stop=()=>{
    cinema=null;audio.pause()
    c.node?.disconnect()
    audio.onended=audio.onerror=null
    audio.removeAttribute('src');audio.load()
    $('still').removeAttribute('src')
    $('halo').style.backgroundImage=''
  }
  function finish(){
    if(cinema!==c)return
    c.stop()
    if(replay){restoreParent();return}
    F['watched_'+key]=true
    if(key==='table'){F.table=true;play('listen_stairs',.49)}
    if(key==='call')F.answered=true
    if(key==='ending')F.done=true
    state.pending=''
    if(['table','call'].includes(key))state.view='dining'
    save()
    if(F.done){show('end');return}
    resumeWalk()
    if(key==='wall')say('銅鑰匙　／　衣箱')
    if(key==='call')play('horror_door_knocks',.64)
  }
  c.finish=finish
  function paint(){
    $('progress').value=c.t/duration
    let cue=tracks[0]
    for(const item of tracks){if(item.time>c.t)break;cue=item}
    if(cue===c.last)return
    if(cue.image&&c.last?.image!==cue.image){
      $('still').src=url('audio/'+cue.image)
      $('halo').style.backgroundImage='url("'+$('still').src+'")'
    }
    $('halo').hidden=!cue.image
    $('still').hidden=!cue.image
    $('actor').textContent=cue.name;$('sub').textContent=cue.line;c.last=cue
  }
  c.rewind=()=>{
    if(duration<=5)return
    c.t=Math.max(0,c.t-5)
    c.changed=c.now=performance.now()
    if(!c.fallback)audio.currentTime=c.t
    paint()
  }
  function tick(now){
    if(cinema!==c)return
    if(!c.paused){
      if(c.fallback)c.t+=Math.max(0,now-c.now)/1000
      else{
        if(c.t!==audio.currentTime)c.changed=now
        if(!c.changed)c.changed=now
        c.t=audio.currentTime
        if(now-c.changed>8500)fail()
      }
      if(c.t>=duration){finish();return}
      paint()
    }
    c.now=now;requestAnimationFrame(tick)
  }
  audio.onended=finish;audio.onerror=fail;c.play();tick(performance.now())
}
function pauseMovie(){
  if(!cinema)return
  cinema.paused=!cinema.paused
  if(cinema.paused)cinema.audio.pause()
  else{cinema.changed=performance.now();cinema.play()}
  $('pause').textContent=cinema.paused?'繼續':'暫停'
}
$('skip').onclick=()=>cinema?.finish()
$('rewind').onclick=()=>cinema?.rewind()
$('pause').onclick=pauseMovie
async function begin(fresh){
  unlock()
  if($('start').disabled)return
  if(lost){location.reload();return}
  $('start').disabled=true
  const busy=$('loading')
  busy.hidden=false
  if(fresh||F.done||!state.begun||(!state.pending&&!closeUps.has(state.view)))followMouse()
  $('stage').querySelectorAll('section').forEach(s=>{s.inert=true})
  try{
    if(!await prepare()){fallback(true);return}
    const saved=state
    if(fresh||F.done){state=defaultSave();F=state.flags}
    resetPosition=true
    if(!await startWalk()){state=saved;F=state.flags;return}
    if(!state.begun){play('horror_entry_latch',.54);play('phone_ring',.27)}
    state.begun=true
    save()
    if(state.pending&&clips.films[state.pending])film(state.pending)
  }finally{
    $('stage').querySelectorAll('section').forEach(s=>{s.inert=false})
    busy.hidden=true
    $('start').disabled=false
    if(mode!=='walk')releaseMouse()
  }
}
window.addEventListener('pagehide',()=>{if(mode==='walk')save()})
$('start').onclick=()=>begin(false)
$('again').onclick=()=>begin(true)
$('new').onclick=()=>{
  const p=panel('重新開始')
  add(p,'p','從玄關重新開始？目前的進度會被取代。')
  button(p,'重新開始',()=>begin(true),'action')
}
document.addEventListener('visibilitychange',()=>{
  if(document.hidden){
    if(mode==='movie'&&!cinema?.paused)pauseMovie()
    context?.suspend().catch(()=>{})
    if(mode==='walk')pauseMenu()
  }else if(context)unlock()
})
window.addEventListener('keydown',e=>{
  if(e.repeat||e.metaKey||e.ctrlKey||e.altKey||!$('loading').hidden)return
  if(mode==='movie'){
    if(e.code==='Space'&&!e.target.matches('button:focus-visible')){
      e.preventDefault();pauseMovie()
    }else if(e.code==='ArrowLeft'){e.preventDefault();cinema?.rewind()}
  }
  if(e.code==='Escape'){
    if(mode==='modal'&&performance.now()-unlockedAt<220)return
    if(mode==='modal')back()
    else if(mode==='movie')pauseMovie()
    else if(mode==='walk')pauseMenu()
    else if(mode==='photo')resumeWalk()
    return
  }
  if(mode==='modal'&&e.code==='KeyM'&&$('content').querySelector('.map-sheet')){back();return}
  if(mode==='modal'&&e.code==='KeyE'&&!$('content').querySelector('.mrp')){back();return}
  if(!['walk','photo'].includes(mode))return
  // Rejoin the 3D walk on this very keydown, including when resuming a close-up.
  if(mode==='photo'&&/^Key[WASD]$/.test(e.code))resumeWalk()
  if(e.code==='KeyM')map()
  else if(e.code==='KeyF'&&mode==='walk')toggleLamp()
  else if(e.code==='KeyE'&&mode==='walk')inspect()
  else if(e.code==='KeyE'&&mode==='photo')resumeWalk()
  else if(e.code==='KeyH')hint()
})
