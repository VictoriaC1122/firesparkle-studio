import {puzzle} from './puzzles.js?v=3d8ab01500861f47'
import {story} from './story.js?v=3d8ab01500861f47'
import {awakening,stopAwakening} from './awakening.js?v=3d8ab01500861f47'
import {spawn,roam,shortcuts,drawShortcut} from './roam.js?v=3d8ab01500861f47'

const $=s=>document.getElementById(s)
const url=path=>path+'?v=3d8ab01500861f47'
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
const names={entry:'打開大門',torn_book:'撕過的日記',map_found:'拿起平面圖',entry_camera:'監視鏡頭',mingri_bag:'舊書包',tile:'磁磚',spring_plate:'門牌',mingri_plate:'門牌',blue_towel:'浴巾',parents_mirror:'鏡子',fold_corner:'翻開衣角',close_lid:'蓋上衣箱',newspaper:'報紙',bell:'對講機',shoe:'拖鞋',flashlight:'手電筒',photo:'相框',push:'推開矮櫃',diary:'日記碎片',letter:'信封',table:'餐桌',phone:'電話',month:'月曆',tap:'關水龍頭',cloth:'布巾',monitor:'監視器',warning:'除濕機便條',mother_coat:'灰色外衣',appliance_plate:'機身貼紙',parents_bed:'棉被',box:'衣箱',family_photo:'合照',registered_log:'代收簿',mothers_letter:'舊信',lining:'翻開內襯',spring_key:'小鑰匙',news:'看電腦',sister_desk:'申請表',sister_computer:'公用資料夾',mingri_laptop:'訊息記錄',love_letter:'信紙',rental:'剪報',commute:'課表',penguin:'吊飾',fridge:'冰箱便條',service_receipt:'收據',figure:'靠近',skirt:'紅裙',feet:'桌底',seated:'椅子',chair_moved:'挪開椅子',history:'維修紀錄',breakfast:'購物明細',drawer:'書桌抽屜',replay:'重看影格',cache:'快取索引'}
const defaultSave=()=>({room:'foyer',flags:{},view:'foyer',pending:'',lamp:false})
let state=load(storage,null)
if(!state?.flags||typeof state.flags!=='object'||Array.isArray(state.flags)||!Object.hasOwn(rooms,state.room))state=defaultSave()
if(state.pose&&(!Array.isArray(state.pose.foot)||state.pose.foot.length!==3||
  ![...state.pose.foot,state.pose.yaw,state.pose.pitch].every(Number.isFinite)))delete state.pose
let F=state.flags,data,views,clips,walker,target=null,lastSaved=0,mode='home',previous='',dismiss=null,toastID,dispose,transition=null,visits=0,resetPosition=true
// Legacy web saves started with the torch in hand.
if(state.begun&&!state.pose)F.flashlight=true
// Carry the same slot back into the physical scene if it was saved in
// a pre-3.0 web photograph. New saves never use a photograph as a location.
if(['door','outside','down'].includes(state.view)){
  state.room='foyer'
  F.door_ajar=F.opened=true
  if(state.view==='outside')state.pose={foot:[-.435,0,8.72],yaw:Math.PI,pitch:-.35}
  if(state.view==='down')state.pose={foot:[.96,-3,8.51],yaw:0,pitch:-.14}
}
if(F.table)F.last_memory=true
if(F.monitor_damaged)F.damaged=true
if(F.cache&&!F.damaged)F.monitor_near=true
if(F.touched)F.bed_touched=true
let kneeling=null,promptVoice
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
function say(text,ms=3000){
  clearTimeout(toastID);$('toast').textContent=text;$('toast').hidden=!text
  if(text)toastID=setTimeout(()=>{$('toast').hidden=true},ms)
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
  const exploring=mode==='walk'&&(!Number.isFinite(state.opening)||state.opening>=2.75)
  if(exploring&&context&&!air)air=play('room_air',.20,true)
  if(!exploring){air?.stop();air=null}
  const running=exploring&&state.room==='bathroom'&&!F.tap
  if(!running){wet?.stop();wet=null}else if(!wet)wet=play('water_near',.22,true)
  const listening=exploring&&state.room==='parents'&&!F.box
  if(!listening){tv?.stop();tv=null}else if(!tv)tv=play('listen_tv',.34,true)
  const calling=exploring&&((F.last_memory&&!F.answered)||F.door_echo)
  const ringVolume=state.room==='dining'?.47:.25
  if(!calling||ring?.volume!==ringVolume){ring?.stop();ring=null}
  if(calling&&!ring)ring=play('phone_ring',ringVolume,true)
}
function volume(){
  document.querySelectorAll('[data-sound]').forEach(b=>{b.textContent=quiet?'聲音　關':'聲音　開';b.setAttribute('aria-pressed',String(!quiet))})
  if(master)master.gain.value=gainValue()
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
  if(next!=='walk'){promptVoice?.stop();promptVoice=null}
  say('')
  if(next!=='modal')parents.length=0
  if(mode==='walk'&&next!=='walk'){
    $('tutorial').hidden=true
    releaseMouse();save();walker?.stop();target=null
    $('use').hidden=true
  }
  mode=next
  for(const id of ['home','play','modal','end'])$(id).hidden=id!==(next==='walk'?'play':next)
  if(next==='walk'){
    $('room').textContent=locationName()
    walker.enter(resetPosition?(state.pose||(state.room==='foyer'?spawn():views[state.room])):null)
    resetPosition=false
    updateCrouch()
    $('lamp').hidden=!F.flashlight
    $('lamp').setAttribute('aria-pressed',String(state.lamp))
    $('look-tip').textContent=freeLook()?'滑鼠轉頭':'拖曳轉頭'
    // WebKit requires a request on the actual click/key, before a frame or await.
    if($('loading').hidden)followMouse()
  }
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
  fn?.()
}
$('back').onclick=back
function title(){
  stopAwakening();transition=null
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
  for(const [key,desc] of [['左手推搖桿','走動'],['右手拖曳','轉頭、抬頭或低頭'],['右下按鈕','調查對準的物品'],['右上暫停','地圖、提示與設定'],['WASD','移動'],['Shift','按住快走'],['C','蹲下或站起來'],['滑鼠或 ← →','轉頭'],['Page Up / Down','抬頭、低頭'],['E 或滑鼠左鍵','調查或收起文件'],['F','開關手電筒'],['M ／ H','地圖 ／ 提示'],['Esc','暫停或返回'],['← → ／ R','翻閱上一頁或下一頁 ／ 重聽']]){
    add(keys,'dt',key);add(keys,'dd',desc)
  }
  add(p,'p','在玄關拿起平面圖後可查看地圖。暫停選單裡能重讀文件。進度會自動存在這個瀏覽器。')
  if(fine.matches)add(p,'p','進門時面向大門，按 S 後退就能走進屋內。用 E 或左鍵開門，就能直接走出去。若瀏覽器無法鎖定游標，把滑鼠移到畫面左右邊緣可持續轉身。')
  add(p,'small','含家庭暴力、性暴力相關對話，部分場景有突發聲響與閃光。可隨時關閉聲音。')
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
  const memories={bell:F.bell,water:F.tap,cloth:F.floor_seen,mother_coat:F.recorder_seen,skirt:F.skirt,table:F.last_memory,call:F.answered}
  if(Object.values(memories).some(Boolean)){
    add(p,'h4','回想')
    const files=add(p,'div',null,'files')
    for(const id in memories)if(memories[id])button(files,clips.story[id].title,()=>child(()=>memory(id)))
  }
}
$('menu').onclick=pauseMenu

// Same order and predicates as foyer_story.hint and game.can_confront.
function next(){
  if(F.door_echo)return ['dining','電話又響了。']
  if(F.answered)return ['foyer','剛才敲門的……還在玄關嗎？']
  if(F.last_memory)return ['dining','餐桌旁的電話在響。']
  if(!F.flashlight)return ['foyer','玄關鞋櫃上有支手電筒。']
  if(!F.diary)return ['living',F.push?'矮櫃後面掉出來一張紙。':F.photo?'相框背後寫著，不要再推這座矮櫃。':'客廳的相框裡有四個人。']
  if(!F.letter)return ['dining','餐桌那疊書底下露出半截信封。']
  if(!F.cache)return ['landing',F.damaged?'再打開一次監視器。':'樓梯旁的監視器，能看到誰拿過信嗎？']
  if(!F.registered_log)return !F.laundry_key?['laundry','三樓洗衣陽台，灰外衣的口袋裡有把鑰匙。']:['parents','父母房的衣箱裡，還有代收掛號的存根。']
  if(!F.photo&&!F.family_photo)return ['parents','衣箱裡那張合照，誰把手壓在信上？']
  return ['dining','回餐桌看看，那天有誰在場？']
}
function ready(){
  return F.diary&&F.letter&&F.cache&&F.registered_log&&(F.family_photo||F.photo)
}
function floorName(id){return (upper.includes(id)?'三樓':'二樓')+'　'+rooms[id]}
function locationName(){
  if(state.view==='outside'||state.transit==='outside')return '二樓　樓梯間'
  if(state.view==='down'||state.transit==='exit')return '一樓　出口'
  return state.transit==='stairs'?'樓梯間':state.transit==='passage'?'二樓　走道':floorName(state.room)
}
function clue(parent){
  const [id,tip]=next()
  add(parent,'small',floorName(id))
  add(parent,'h3',tip)
  if(F.map_found)button(parent,'查看平面圖',()=>map(+upper.includes(id),true),'trip')
}
function hint(){
  const p=panel('調查方向')
  p.classList.add('hint-card')
  clue(p)
}
// Layout comes from the paper on the shoe cabinet in the desktop game.
function map(level,guide=false){
  if(!F.map_found){say('有沒有這裡的平面圖？');return}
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
  const outside=z>7.43||y<0
  if(level===here&&!outside){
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
  }else add(legend,'p',outside?'公寓外的公共樓梯未標在圖上。':level===here?'紅色箭頭是你面向的方向。':'你在'+(here?'三樓':'二樓')+'，可切回查看位置。')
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
function label(key){
  if(key==='child_alone'||key==='child_pair')return !F[key+'_near']?'蹲下來':key==='child_alone'?'看著她':'看她們玩'
  if(data.notes[key])return data.notes[key][0]
  if(key==='table')return F.door_echo?'把椅子拉出來':F.last_memory?'重看桌上的信紙':ready()?'攤開餐桌上的信紙':'摸餐桌上的紙'
  if(key==='phone')return F.door_echo?'接最後一通電話':F.last_memory?(F.answered?'再聽一次':'接電話'):'拿起聽筒'
  if(key==='cloth'&&F.cloth)return '翻開布巾的破角'
  if(key==='mingri_bag'&&F.mingri_bag&&!F.seam_ripper)return '查看針線包'
  if(key==='mother_coat'&&F.laundry_key)return '把灰外衣的袖口貼近耳邊'
  if(key==='today')return '看日曆'
  if(key==='mother_coat'&&F.mother_coat&&!F.laundry_key)return '摸口袋'
  if(key==='diary'&&F.diary)return '重讀日記'
  if(key==='tap'&&F.tap)return '水龍頭'
  if(key==='monitor'&&F.damaged)return F.cache?'重看錄影':'重開螢幕'
  if(key==='box')return F.box?'打開衣箱':F.laundry_key?'用銅鑰匙開鎖':'衣箱'
  if(key==='lining'&&F.lining)return F.spring_key?'查看夾層':'拿起小鑰匙'
  return ({figure:'靠近',wardrobe:'衣櫃',spring:'春日房門',seated:'靠近椅背'})[key]||names[key]
}
// The lobby below the stairs folds back to the foyer automatically.
function turnBack(){
  if(transition)return
  transition={time:0,first:!F.loop}
  play('horror_hall_steps',.32)
  $('walk').animate([{opacity:1},{opacity:0,offset:.37/1.56},{opacity:0,offset:.69/1.56},{opacity:1}],1560)
}
function advanceTransition(dt){
  if(!transition)return
  transition.time+=dt
  if(transition.time<.69)return
  const first=transition.first
  transition=null
  stopAwakening();delete state.opening
  F.door_ajar=false;F.crouch=false;updateCrouch()
  state.transit=''
  state.room=state.view='foyer'
  walker.enter(spawn())
  mark('loop');play('horror_entry_latch',.79)
  if(first)state.panic=0
}
function startle(id){
  if(F['reacted_'+id])return
  if(id!=='feet'&&state.panic<11.41){state.pendingShadow=id;return}
  mark('reacted_'+id)
  const feet=id==='feet',words=feet?'我可不敢碰。':'誰在那裡？'
  play('gasp2',.3);say(words)
  const owner=state
  setTimeout(()=>{
    if(owner===state&&mode==='walk'&&!$('toast').hidden&&$('toast').textContent===words)play(feet?'no_touch':'who_there',.5)
  },460)
}
function doorEcho(){
  mark('door_echo');play('cloth_shift',.35);ambience();walker.update()
}
function look(pos,front,seen){
  if(mode!=='walk')return
  const room=seen.room
  const [x,y,z]=pos
  if(y< -2.89&&z>7.43&&z<8.05&&x>.241)turnBack()
  function watching(a,b,c,reach,angle){
    const dx=a-x,dy=b-y-(F.crouch?.746:1.568),dz=c-z
    const d=Math.hypot(dx,dy,dz)
    return d<reach&&(front[0]*dx+front[1]*dy+front[2]*dz)>d*angle
  }
  if(F.loop&&!F.again&&y>2.9&&z> -2.978){mark('again');play('return',.446)}
  if(F.loop&&!F.chair&&!F.diary&&y>=0&&y<.48&&z>3.4&&z<5.92&&x<.8&&watching(-3.141,1.224,5.011,4.5,.738)){
    if(!F.sat){mark('sat');startle('figure');state.seated=1.24}
    if(!state.seated){mark('chair');play('floor_creak',.63);walker.update()}
  }
  if(F.answered&&!F.door_echo){
    const distance=Math.hypot(x+.018,y-.012,z-7.012)
    if(distance<1.29||watching(-.018,1.312,7.012,4.6,.8))startle('last')
    if(distance<.86)doorEcho()
  }
  if(seen.target==='feet')startle('feet')
  state.transit=['stairs','passage','outside','exit'].includes(room)?room:''
  if(state.transit){
    $('room').textContent=locationName()
  }else{
    enterRoom(room)
    if(seen.seesBed)foundBed()
    $('room').textContent=floorName(room)
  }
  target=transition||F.door_echo&&seen.target==='figure'?null:seen.target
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
  if(mode==='walk'&&!transition&&!state.waterDelay&&!$('walk').classList.contains('waking')&&target&&!$('use').hidden){
    const id=target
    target=null
    $('use').hidden=true
    use(id)
    walker.update()
  }
}
function updateCrouch(){
  $('crouch').setAttribute('aria-pressed',String(!!F.crouch))
  $('crouch').textContent=F.crouch?'站起':'蹲下'
}
function posture(id=null){
  if(mode!=='walk'||transition||$('walk').classList.contains('waking'))return
  kneeling=id
  F.crouch=!!id||!F.crouch
  updateCrouch();walker.update();save()
}
$('crouch').onclick=()=>posture()
function toggleLamp(){
  if(!F.flashlight){say('得找支手電筒。');return}
  state.lamp=!state.lamp
  $('lamp').setAttribute('aria-pressed',String(state.lamp))
  walker?.update();play('click');save()
}
$('lamp').onclick=toggleLamp
$('use').onclick=inspect
let lost=false
function fallback(network=false){
  walker?.stop()
  stopAwakening()
  parents.length=0
  const p=panel('公寓暫時無法載入',lost?()=>location.reload():title)
  previous='home'
  add(p,'p',network?'場景資料讀取中斷。請確認網路連線後再試一次。':
    lost?'瀏覽器中斷了 3D 畫面。請重新載入，再從上次的位置繼續。':'請確認瀏覽器能使用 WebGL 2，並檢查網路連線。')
  button(p,network?'重試':'重新載入',network?()=>begin(false):()=>location.reload(),'trip')
}
function advanceSmoke(dt){
  if(document.hidden||mode!=='walk')return state.smoke||0
  advanceTransition(dt)
  if(Number.isFinite(state.panic)){
    const t=state.panic
    state.panic+=dt
    if(t<2.6&&state.panic>=2.6)play('return_knock',.7)
    if(t<5.75&&state.panic>=5.75)play('drag',.56)
    if(state.panic>=12.43){
      delete state.panic
      if(state.pendingShadow){startle(state.pendingShadow);delete state.pendingShadow}
      mark('steady')
    }
  }
  if(state.seated>0){
    state.seated=Math.max(0,state.seated-dt)
    if(!state.seated)walker.update()
  }
  for(const id of ['child_alone','child_pair']){
    if(F[id+'_answer']&&!F[id+'_seen']){
      const k=id+'_timer'
      state[k]=(state[k]||0)+dt
      if(state[k]>3.82){delete state[k];mark(id+'_seen');play('gasp2',.3);walker.update()}
    }
  }
  if(state.waterDelay>0&&!document.hidden){
    state.waterDelay-=dt
    if(state.waterDelay<=0){delete state.waterDelay;memory('water')}
  }
  if(!F.news||document.hidden||mode!=='walk')return 0
  const age=Number.isFinite(state.smoke)?state.smoke:(F.solved?92:0)
  state.smoke=Math.min(92,age+dt*(F.answered?2.2:F.solved?1.46:1))
  return state.smoke
}
async function startWalk(){
  if(!walker){
    try{
      walker=await roam($('world'),url,data,{flags:()=>F,lamp:()=>state.lamp,look,use:inspect,kneel:()=>kneeling,blocked:()=>!!transition||state.waterDelay>0,freeLook,sensitivity:()=>prefs.speed/100,advanceSmoke,
        lost:()=>{lost=true;fallback()},
        step:h=>play(h<-.01||h>.01&&h<2.99?'stair2':h>=2.99?'floor_creak':'tile2',.24)})
    }catch(e){console.warn(e.message);fallback(true);return false}
    if(!walker){fallback();return false}
  }
  state.view=state.room
  $('tutorial').hidden=true
  const intro=!state.begun||Number.isFinite(state.opening)
  if(!state.begun)state.opening=0
  show('walk')
  if(intro)awakening({state,play,save,cancel:title,ready:ambience,isWalking:()=>mode==='walk'})
  return true
}

const documentPhotos=['love_letter','penguin','newspaper','letter','photo','cloth','warning','commute','rental','breakfast','family_photo','registered_log','diary']
function docID(key){return key==='letter'?'notice':key==='news'?'fire_report':key}
function read(key,revisit=false){
  const id=docID(key)
  const first=!F[key]
  const [heading,text]=data.docs[id]
  const after=()=>{
    if(key==='sister_desk')say('表格下壓著一角藍格紙。')
    if(first&&key==='diary')play('paper',.5)

    if(first&&key==='news'){
      say(data.fire[0][0]);play('horror_screen_fault',.3)
      if(!reduced)$('play').animate([{filter:'brightness(.28)'},{filter:'brightness(1)'}],630)
    }
  }
  if(first&&key==='news')play('listen_cough',.39)
  play('paper',.32)
  if(!revisit){
    mark(key)
  }
  const el=add(popup('調查',after),'article',null,'reading')
  if(key==='newspaper'){
    let elapsed=0,last=performance.now(),ticket
    const line=add(el,'div','','paper-line')
    function beat(now){
      if(!document.hidden)elapsed+=Math.min(.15,(now-last)/1000)
      last=now
      const t=elapsed-4.75,first=data.paper[0][1]
      line.textContent=t<0||t>=first+data.paper[1][1]?'':data.paper[t<first?0:1][0]
      if(t<first+data.paper[1][1])ticket=requestAnimationFrame(beat)
    }
    ticket=requestAnimationFrame(beat)
    dispose=()=>cancelAnimationFrame(ticket)
  }
  if(documentPhotos.includes(key)){
    const holder=add(el,'div',null,'zoomframe')
    const pic=image(holder,'props/'+key+'.jpg','evidence',heading)
    const tools=add(el,'div',null,'docTools')
    let reverse=false
    if(key==='photo'||key==='family_photo'){
      const cabinet=key==='photo'
      const flip=button(tools,cabinet?'翻看背面':'細看袖口',()=>{
        if(pic.classList.contains('zoom'))zoomAt(.5,.5)
        pic.src=url('props/'+(cabinet?'frame-back':'sleeve')+'.jpg')
        if(cabinet){
          if(!F.back)mark('back')
          play('floor_creak',.16)
          page.querySelector('p').textContent=data.photoBack+'\n\n企管三甲　明日\n下次換我站中間！\n考完帶牠去海邊拍照。'
        }
        flip.remove()
      })
      flip.dataset.flip='true'
    }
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
    read('diary')
  }
  const cover=button(el,'收起日記',hide,'watch-hide')
  const revealPage=button(el,'翻開日記',turn,'watch-read')
  revealPage.hidden=revealPage.disabled=true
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
      revealPage.hidden=revealPage.disabled=false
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
function monitor(){
  if(!F.damaged&&!F.cache){
    F.monitor_damaged=true
    mark('damaged');play('return_cut',.63)
    detail(url('props/fault.jpg'),'檔案損毀')
    return
  }
  mark('cache')
  const el=popup('十一月十九日')
  dispose=puzzle('cctv',el,{data,url,say,seenLens:()=>!!F.monitor_near,
    sawLens:()=>mark('monitor_near'),sound:name=>play(name,.29),done:back})
}
function memory(id,done){
  const book=clips.story[id]
  dispose=story(book,popup(book.title),{play,url,back,done})
}
function putBack(){
  if(F.last_memory)return
  F.table=true;mark('last_memory');play('listen_stairs',.79);ambience()
}
function hangUp(){
  if(F.answered){say(data.phoneMemory);return}
  mark('answered');play('return_knock',.7);ambience()
}
function finish(){
  mark('done');stopAwakening();show('end')
}
function use(key){
  if(mode!=='walk')return
  say('')
  if(data.notes[key]){
    const [,line,smoky]=data.notes[key]
    say(state.smoke>=30&&smoky?smoky:line)
    return
  }
  switch(key){
    case 'today':play('paper');say(data.today);break
    case 'spring':play('latch');say(F.spring_key?'門鎖開了。':'房門上了鎖。');break
    case 'entry':
      F.door_ajar=true;mark('opened')
      play('horror_entry_latch',.79);play('creak',.7);play('other2',.25)
      break
    case 'entry_camera':say('鏡頭正對著門。');break
    case 'map_found':mark(key);play('paper',.35);map();break
    case 'bell':
      play('click')
      if(!F.bell){mark('bell');play('return_knock');memory('bell')}
      else say('螢幕沒亮。開門那顆鍵磨得發亮。')
      break
    case 'shoe':say(data.shoe[0][0]);break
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
      if(F.diary||F.door_passed)read('diary')
      else atDoor()
      break
    case 'tap':
      if(F.tap){memory('water');break}
      mark('tap');ambience();play('valve');later(650,'listen_breath',.43)
      if(!reduced)$('walk').animate([{filter:'none'},{filter:'brightness(.38)'},{filter:'none'}],840)
      state.waterDelay=.84;save()
      break
    case 'cloth':
      if(!F.tap){say('還在滴。先把水龍頭關緊。');break}
      if(F.cloth){mark('floor_seen');memory('cloth')}
      else read('cloth')
      break
    case 'monitor':monitor();break
    case 'warning':
      read(key)
      break
    case 'mother_coat':
      play('cloth_shift')
      if(!F.mother_coat){mark(key);say('口袋裡有個硬硬的東西。')}
      else if(!F.laundry_key){mark('laundry_key');say('一把銅鑰匙。紙籤上寫著「衣箱」。')}
      else{mark('recorder_seen');memory('mother_coat')}
      break
    case 'box':case 'close_lid':
      if(!F.box&&!F.laundry_key){play('latch');say('上了鎖。');break}
      if(!F.box){
        play('listen_off',.56)
        later(850,F.door_caught?'listen_handle':'listen_stairs',.51)
      }
      F.box_closed=key==='close_lid'
      mark('box');play('drag',.35);ambience()
      break
    case 'fold_corner':play('cloth_shift');mark('box_clothes_folded');break
    case 'lining':
      play('cloth_shift')
      if(!F.box_clothes_folded){mark('box_clothes_folded');break}
      if(!F.lining){mark('lining');say('有東西縫在裡面。')}
      else if(!F.spring_key){mark('spring_key');say('紙籤上寫著「春日」。')}
      else say('只剩藍色的線頭。')
      break
    case 'parents_mirror':say(F.family_photo?'合照裡那枚銀戒……缺角的地方會刮手。':'左手無名指上，還摸得到一圈凹痕。');break
    case 'parents_bed':
      if(!F.occupied){foundBed();say(data.lines.parents_bed)}
      else if(!F.bed_touched){mark('bed_touched');play('return_linen',.63)}
      break
    case 'wardrobe':case 'skirt':
      mark('skirt');play('cloth_shift',.25);memory(F.answered?'skirt_answered':'skirt')
      break
    case 'child_pair':case 'child_alone':{
      if(!F.crouch)posture(key)
      if(!F[key+'_near']){
        mark(key+'_near')
        const prompt=clips.story[key].pages[0]
        promptVoice?.stop();say(prompt.text);promptVoice=play(prompt.sound,.5)
      }else memory(key,yes=>{
        F[key+'_yes']=yes;mark(key+'_answer')
        memory(key+(yes?'_yes':'_no'))
      })
      break
    }
    case 'blue_towel':say('浴巾脫線了。');break
    case 'tile':
      promptVoice?.stop()
      promptVoice=play('i_amber',.5)
      say(data.lines.tile,4500);break
    case 'torn_book':
      if(F.diary)read('diary')
      else say('這裡被撕掉了一頁。')
      break
    case 'mingri_bag':
      if(!F.mingri_bag){mark(key);say(data.lines.mingri_bag+'\n她上大學以後，背的是掛兔子的黑背包。')}
      else if(!F.seam_ripper){mark('seam_ripper');say('一支拆線器。線纏住了一顆釦子。')}
      else say(data.lines.mingri_bag)
      break
    case 'mingri_laptop':messages();break
    case 'news':{
      if(!F.news){read(key);break}
      const p=panel('我的電腦')
      add(p,'h3','本機磁碟 (C:)　／　我的文件')
      button(p,'城北新聞網　　公寓深夜火警',()=>child(()=>read('news',true)),'trip')
      button(p,'家電維修紀錄',()=>child(()=>read('service_history')),'trip')
      break
    }
    case 'sister_computer':{
      if(!F.heard_spring){mark('heard_spring');play('listen_sob',.38)}
      const p=panel('公用資料夾')
      add(p,'h3','訪客　／　共用文件')
      add(p,'p','春日的個人資料夾已上鎖')
      button(p,'玄關監視器　　原始檔索引',()=>child(()=>{
        const index=panel('監視器　／　原始檔索引')
        add(index,'p','CAM 01　　玄關\n11 / 19　19:12　僅存三張快取\n11 / 20　08:12　讀取失敗\n11 / 23　21:17　最後索引\n\n原始影片讀取失敗\n快取位置　樓梯口螢幕')
      }),'trip')
      button(p,'工作申請表',()=>child(()=>read('sister_desk')),'trip');break
    }
    case 'history':read('service_history');break
    case 'drawer':read('service_crosscheck');break
    case 'feet':say('我可不敢碰。');play('no_touch',.5);break
    case 'table':
      if(F.door_echo){memory('ending',finish);break}
      if(!ready()){say(next()[1]);break}
      if(!F.solved){mark('solved');play('paper',.35)}
      memory('table',putBack)
      break
    case 'phone':
      play('receiver',.316)
      if(F.door_echo)memory('ending',finish)
      else if(F.last_memory)memory('call',hangUp)
      else memory('missed')
      break
    case 'figure':say(next()[1]);break // The figure disappears only as the player approaches.
    default:
      if(data.docs[key]||key==='letter')read(key)
      else if(data.lines[key])say(data.lines[key])
  }
}
function resumePending(){
  const key=state.pending
  state.pending=''
  const id=({floor:'cloth',wall:'mother_coat',shoe:'bell'})[key]||key
  if(clips.story[id])memory(id,({table:putBack,call:hangUp,ending:finish})[id])
}
async function begin(fresh){
  unlock()
  if($('start').disabled)return
  if(lost){location.reload();return}
  $('start').disabled=true
  const busy=$('loading')
  busy.hidden=false
  followMouse()
  $('stage').querySelectorAll('section').forEach(s=>{s.inert=true})
  try{
    if(!await prepare()){fallback(true);return}
    const saved=state
    if(fresh||F.done){stopAwakening();transition=null;state=defaultSave();F=state.flags}
    resetPosition=true;kneeling=null
    if(!await startWalk()){state=saved;F=state.flags;return}
    state.begun=true
    if(state.pending)resumePending()
    save()
  }finally{
    $('stage').querySelectorAll('section').forEach(s=>{s.inert=false})
    busy.hidden=true
    $('start').disabled=false
    if(mode!=='walk')releaseMouse()
  }
}
window.addEventListener('pagehide',()=>{if(mode==='walk')save()})
$('start').onclick=()=>begin(false)
$('again').onclick=title
$('new').onclick=()=>{
  const p=panel('重新開始')
  add(p,'p','從頭開始第一章？目前的進度會被取代。')
  button(p,'重新開始',()=>begin(true),'action')
}
document.addEventListener('visibilitychange',()=>{
  if(document.hidden){
    context?.suspend().catch(()=>{})
    if(mode==='walk')pauseMenu()
  }else if(context)unlock()
})
window.addEventListener('keydown',e=>{
  if(e.repeat||e.metaKey||e.ctrlKey||e.altKey||!$('loading').hidden)return
  if(e.code==='Escape'){
    if(mode==='modal'&&performance.now()-unlockedAt<220)return
    if(mode==='modal')back()
    else if(mode==='walk')pauseMenu()
    return
  }
  if(mode==='modal'&&e.code==='KeyM'&&$('content').querySelector('.map-sheet')){back();return}
  if(mode==='modal'&&e.code==='KeyE'&&!$('content').querySelector('.mrp')){
    const flip=$('content').querySelector('[data-flip]')
    if(flip)flip.click()
    else back()
    return
  }
  if(mode!=='walk'||transition||$('walk').classList.contains('waking'))return
  if(e.code==='KeyM')map()
  else if(e.code==='KeyC')posture()
  else if(e.code==='KeyF'&&mode==='walk')toggleLamp()
  else if(e.code==='KeyE'&&mode==='walk')inspect()
  else if(e.code==='KeyH')hint()
})
