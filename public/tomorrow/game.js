import {t,language,setupLanguage,selectLanguage,putDown as putDownLabel,shareLink} from './language.js?v=dbed67ff98ef01b9'
import {puzzle} from './puzzles.js?v=dbed67ff98ef01b9'
import {watchUpdates} from './updates.js?v=dbed67ff98ef01b9'
import {story} from './story.js?v=dbed67ff98ef01b9'
import {awakening,stopAwakening} from './awakening.js?v=dbed67ff98ef01b9'
import {spawn,roam,shortcuts,drawShortcut} from './roam.js?v=dbed67ff98ef01b9'

import {haunt} from './haunt.js?v=dbed67ff98ef01b9'
import {household} from './household.js?v=dbed67ff98ef01b9'
import {scene} from './scene.js?v=dbed67ff98ef01b9'
let reply=null,H,D,reader=0,probeNote='',actionWait=0
const $=s=>document.getElementById(s)
const url=path=>path+'?v=dbed67ff98ef01b9'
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
const names={entry:'打開大門',torn_book:'撕過的日記',entry_camera:'監視鏡頭',mingri_bag:'舊書包',tile:'磁磚',spring_plate:'門牌',mingri_plate:'門牌',blue_towel:'浴巾',parents_mirror:'鏡子',fold_corner:'翻開衣角',close_lid:'蓋上衣箱',newspaper:'報紙',bell:'對講機',shoe:'拖鞋',flashlight:'手電筒',photo:'相框',push:'推開矮櫃',diary:'日記碎片',letter:'信封',table:'餐桌',phone:'電話',month:'月曆',tap:'關水龍頭',cloth:'布巾',monitor:'監視器',warning:'除濕機便條',mother_coat:'灰色外衣',appliance_plate:'機身貼紙',parents_bed:'棉被',box:'衣箱',family_photo:'合照',registered_log:'代收簿',mothers_letter:'錄取通知書與家書',lining:'翻開內襯',spring_key:'小鑰匙',news:'看電腦',sister_desk:'申請表',sister_computer:'公用資料夾',mingri_laptop:'訊息記錄',love_letter:'信紙',rental:'剪報',commute:'課表',penguin:'吊飾',fridge:'冰箱便條',service_receipt:'收據',figure:'靠近',skirt:'紅裙',feet:'桌底',seated:'椅子',chair_moved:'挪開椅子',history:'維修紀錄',breakfast:'購物明細',drawer:'書桌抽屜',replay:'重看影格',cache:'快取索引'}
const defaultSave=()=>({room:'foyer',flags:{},view:'foyer',pending:'',lamp:false})
// A background tab must not replace a newer checkpoint made in another tab.
function slotText(){
  try{return localStorage.getItem(storage)}catch{return undefined}
}
let lastSlot=slotText(),state
try{state=JSON.parse(lastSlot)}catch{state=null}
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
// Older slots only stored tap once the stream had stopped.
if(state.pending==='water'){
  F.tap=true
  delete state.waterDelay
}
if(!F.tap||!(state.waterDelay>0))delete state.waterDelay
// The caller has two lines. The next line is Mother's own question.
const firstThought=2
// A previous build allowed a preview, then made the player hang up after
// six lines. Resume that slot at the first unheard line, with no new ring.
if(state.pending==='missed')state.pending=''
if(!F.done&&(state.pending==='ending'||state.pending==='call'||F.answered||F.door_echo)){
  if(!Number.isInteger(state.call_page))state.call_page=F.answered||F.door_echo||state.pending==='ending'?6:0
  if(F.call_hung_up)state.call_page=Math.max(firstThought,state.call_page)
  if(state.call_page>=firstThought)F.call_hung_up=true
  if(state.call_page>=6)F.knock=F.door_echo=true
  F.answered=F.last_memory=state.begun=true
  state.pending='call'
  delete state.opening
}
if(F.monitor_damaged)F.damaged=true
if(F.cache&&!F.damaged)F.monitor_near=true
if(F.touched)F.bed_touched=true
// Keep progress and facing direction when an older slot is under new cabinetry.
if(!state.compactPlan&&state.pose){
  const [x,y,z]=state.pose.foot
  if(Math.abs(y)<.35&&x<-.91&&z> -2.35&&z<=-.81){
    state.pose.foot=[-.255,0,-1.67]
    state.room=state.view='landing'
    state.transit='passage'
  }else if(Math.abs(y)<.35&&z< -3.46&&(x>3.40||(x>1.32&&z> -4.85)||(z< -6.5&&Math.abs(x-.049)>.33))){
    state.pose.foot=[.45,0,-4.87]
    state.room=state.view='kitchen'
  }else if(Math.abs(y-3)<.35&&x>.73&&z>5.95){
    state.pose.foot=[2.95,3,5.45]
    state.room=state.view='parents'
  }
}
// Older builds let the player walk into Spring's room without her key.
// Keep the rest of the save, including documents already inspected inside.
if(!F.spring_key){
  delete F.spring_open
  const [x,y,z]=state.pose?.foot||[]
  const inside=x<-1.18&&z> -1.13&&z<3.57
  const threshold=x<-.91&&z>1.097&&z<2.178
  if(state.pose?Math.abs(y)<.25&&(inside||threshold):state.room==='spring'){
    state.room=state.view='landing'
    state.transit='passage'
    state.pose={foot:[-.231,0,1.632],yaw:-Math.PI/2,pitch:-.45}
  }
}
for(const id of ['child_pair','child_alone']){
  if(state.pending===id||String(state.pending).startsWith(id+'_'))state.pending=''
  if(state.pendingShadow===id)delete state.pendingShadow
  if(F.shadow_wait===id)delete F.shadow_wait
  delete state[id+'_timer']
  for(const key of Object.keys(F))if(key===id||key.startsWith(id+'_')||key==='reacted_'+id)delete F[key]
}
if(['skirt','skirt_answered','tile'].includes(state.pending))state.pending=''
delete F.skirt
delete F.map_found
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
  clearTimeout(toastID);$('toast').dataset.source=text;$('toast').textContent=t(text);$('toast').hidden=!text
  if(text)toastID=setTimeout(()=>{$('toast').hidden=true},ms)
}
function save(){
  state.compactPlan=true
  if(walker&&!resetPosition)state.pose=walker.pose()
  const before=slotText()
  if(before!==undefined&&before!==lastSlot){
    if(!visits++)say('另一個分頁已變更進度，這裡已暫停存檔。')
    return false
  }
  if(before!==undefined){
    try{
      const slot=JSON.stringify(state)
      localStorage.setItem(storage,slot)
      lastSlot=slot
      return true
    }catch{}
  }
  if(!visits++)say('瀏覽器無法儲存進度，請在這一頁繼續遊玩。')
  return false
}

function checkpoint(){
  // The title can be displaying a previous save that was never loaded into
  // the renderer. Don't rewrite it with a new pose or a partial migration.
  if(!walker&&!state.begun)return ''
  const existing=slotText()
  if(existing!==undefined&&existing!==lastSlot)return '另一個分頁已變更進度。為了保留兩邊的現況，這裡不會重新整理。'
  if(existing===undefined||(!walker&&!existing)||(walker&&!save())||slotText()!==lastSlot){
    return '無法確認進度已儲存，已取消更新。請留在這個分頁繼續玩。'
  }
  return ''
}
function mark(id){F[id]=true;save()}
function button(parent,text,fn,cls=''){
  const b=document.createElement('button')
  b.type='button';b.textContent=t(text);b.className=cls;b.onclick=fn;parent.append(b)
  return b
}
function add(parent,tag,txt,cls=''){
  const el=document.createElement(tag);el.className=cls
  if(txt!=null)el.textContent=t(txt)
  parent.append(el);return el
}
function image(parent,path,cls,alt){
  const img=add(parent,'img',null,cls)
  img.src=url(path);img.alt=t(alt)
  return img
}
// Decide before fetching JSON. iPad can use a desktop user agent.
const mobile=navigator.deviceMemory<=4||/iPhone|iPad|iPod/.test(navigator.userAgent)||
  (navigator.maxTouchPoints>1&&(/Mac/.test(navigator.platform)||matchMedia('(pointer:coarse)').matches))
// A process termination bypasses JS errors and WebGL context-lost events.
// Keep just the interrupted step locally and outside the actual save slot.
const launchKey=storage+'.launch.dbed67ff98ef01b9'
const interrupted=mobile&&load(launchKey,null)
const steps={start:'準備資料',mesh:'載入房間',shaders:'準備畫面',textures:'載入材質',lighting:'準備光影','first-frame':'顯示場景'}
const safe=!!(interrupted&&Object.hasOwn(steps,interrupted))
function stage(step){
  if(!mobile)return
  if(step==='ready'){
    try{localStorage.removeItem(launchKey)}catch{}
  }else store(launchKey,step)
}
let media
function prepare(){
  return media??=Promise.all([mobile?'world-mobile.json':'world.json','rooms/rooms.json','audio/clips.json','props/writing.json'].map(fetchJSON))
    .then(([w,r,a,printed])=>{data=w;data.printed=printed;views=r;clips=a;return true})
    .catch(()=>{media=null;return false})
}
prepare()

// A single AudioContext is unlocked by the first gesture, including on iOS.
let context,master,air,ring,wet,tv,callPaused=false
const effects=new Map(),loadingEffects=new Map(),sources=new Set()
const soundBudget=12*1024*1024
let soundBytes=0
const pcmBytes=buffer=>buffer.length*buffer.numberOfChannels*Float32Array.BYTES_PER_ELEMENT
function soundBuffer(name,ctx){
  // Keep pending decodes separate. Eviction only releases the cache's
  // reference, so playing voices and loops can finish uninterrupted.
  const hit=effects.get(name)
  if(hit){
    effects.delete(name)
    effects.set(name,hit)
    return Promise.resolve(hit)
  }
  if(loadingEffects.has(name))return loadingEffects.get(name)
  const pending=fetch(url('audio/'+clips.sounds[name])).then(async response=>{
    if(!response.ok)return null
    const buffer=await ctx.decodeAudioData(await response.arrayBuffer())
    const size=pcmBytes(buffer)
    if(size<=soundBudget){
      while(soundBytes+size>soundBudget){
        const oldest=effects.keys().next().value
        soundBytes-=pcmBytes(effects.get(oldest))
        effects.delete(oldest)
      }
      effects.set(name,buffer)
      soundBytes+=size
    }
    return buffer
  }).catch(()=>null).finally(()=>loadingEffects.delete(name))
  loadingEffects.set(name,pending)
  return pending
}
function unlock(){
  if(!context)try{
    context=new (window.AudioContext||window.webkitAudioContext)()
    master=context.createGain();master.connect(context.destination)
  }catch{return}
  master.gain.value=gainValue()
  if(!callPaused&&['suspended','interrupted'].includes(context.state)&&!document.hidden)context.resume().catch(()=>{})
}
// The walker and ambience are stopped while the receiver is up. Freeze
// Web Audio's clock so an interrupted line resumes at the same syllable.
function pauseReceiver(paused){
  callPaused=paused
  if(paused)context?.suspend().catch(()=>{})
  else resumeSound()
}
// After a call or app switch, Safari can require another user gesture.
function resumeSound(){
  if(context&&context.state!=='running')unlock()
}
document.addEventListener('pointerup',resumeSound,true)
document.addEventListener('keydown',resumeSound,true)
function play(name,volume=.47,loop=false,settings={},position=null){
  if(!clips?.sounds[name]||!context||(!loop&&quiet))return null
  const ctx=context
  // Suspended contexts don't dispatch ended events until they resume.
  const limit=ctx.state==='running'?16:6
  for(const sound of sources){
    if(sources.size<limit)break
    if(!sound.loop)sound.stop()
  }
  let node=ctx.createBufferSource(),gain=ctx.createGain()
  const opt=typeof settings==='number'?{pitch:settings,at:position}:settings
  let source=opt.at,rate=opt.pitch||1,lastLevel=0,lastPan=0,lastRate=1
  let pan=source&&ctx.createStereoPanner?.()
  node.loop=loop;node.connect(gain)
  if(pan){gain.connect(pan);pan.connect(master)}else gain.connect(master)
  const instance={volume,loop,
  get ended(){return !node},
  get waiting(){return node&&(!node.buffer||ctx.state!=='running')},
  mix(level=instance.volume,pitch=rate,at=source){
    if(!node)return
    instance.volume=level;rate=pitch;source=at
    const pose=data?.rig?.pose
    if(at&&pose){
      const v=at.map((x,i)=>x-pose.eye[i]),d=Math.max(.001,Math.hypot(...v))
      level*=Math.min(1,(opt.reach||1.95)/d)
      if(pan){
        const balance=Math.max(-1,Math.min(1,(v[0]*pose.right[0]+v[2]*pose.right[2])/d))
        if(balance!==lastPan)pan.pan.setTargetAtTime(balance,ctx.currentTime,.035)
        lastPan=balance
      }
    }
    if(lastRate!==pitch)node.playbackRate.value=pitch
    if(level!==lastLevel)gain.gain.setTargetAtTime(level,ctx.currentTime,.018)
    lastRate=pitch;lastLevel=level
  },stop(){
    if(!sources.delete(instance))return
    node.onended=null
    try{node.stop()}catch{}
    node.disconnect();gain.disconnect();pan?.disconnect()
    node=gain=pan=null
    if(air===instance)air=null
    if(wet===instance)wet=null
    if(tv===instance)tv=null
    if(ring===instance)ring=null
  }}
  gain.gain.value=0;instance.mix()
  sources.add(instance)
  node.onended=()=>instance.stop()
  soundBuffer(name,ctx).then(buffer=>{
    if(!node)return
    if(!buffer){instance.stop();return}
    node.buffer=buffer;node.start(ctx.currentTime+(opt.delay||0))
  })
  return instance
}
function ambience(){
  const exploring=mode==='walk'&&(!Number.isFinite(state.opening)||state.opening>=2.75)
  if(exploring&&context&&!air)air=play('room_air',.20,true)
  if(!exploring){air?.stop();air=null}
  const running=exploring&&state.room==='bathroom'&&!F.tap
  if(!running){wet?.stop();wet=null}else if(!wet)wet=play('water_near',.22,true)
  const listening=exploring&&H?.fx.inside&&!F.box
  if(!listening){tv?.stop();tv=null}else if(!tv)tv=play('listen_tv',.5,true,{at:[-.43,4.17,2.53],reach:4.6})
  const calling=exploring&&F.last_memory&&!F.answered
  const ringVolume=state.room==='dining'?.47:.25
  if(!calling||ring?.volume!==ringVolume){ring?.stop();ring=null}
  if(calling&&!ring)ring=play('phone_ring',ringVolume,true)
}
function volume(){
  document.querySelectorAll('[data-sound]').forEach(b=>{b.textContent=t(quiet?'聲音　關':'聲音　開');b.setAttribute('aria-pressed',String(!quiet))})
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
  const link=shareLink()
  try{
    if(navigator.share)await navigator.share({title:t('明日｜第一章・為妳'),url:link})
    else{await navigator.clipboard.writeText(link);say('試玩連結已複製')}
  }catch(e){if(e.name!=='AbortError')window.prompt(t('複製試玩連結'),link)}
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
  }else{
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
let heldKey='',keyTime=0
function showKey(id='',time=-1){
  const picture=$('held-key')
  heldKey=id;keyTime=time
  picture.hidden=!id
  if(!id)return
  picture.src=url('props/key-'+(id==='laundry_key'?'laundry':'spring')+'.png')
  picture.alt=t(id==='laundry_key'?'衣箱':'春日')
  play('click',.158,false,.86)
}
function show(next){
  if(next!=='walk')showKey()
  say('')
  if(next!=='modal')parents.length=0
  if(next==='home'||next==='end')reply=null
  if(mode==='walk'&&next!=='walk'){
    H?.pause();D?.stop()
    releaseMouse();save();walker?.stop();target=null
    $('use').hidden=true
  }
  mode=next
  $('play').inert=false
  cancelAnimationFrame(reader)
  if(next==='home'||next==='end'){H?.stop();D?.stop()}
  if(next==='modal'&&H){
    let last=performance.now()
    const follow=t=>{
      if(mode!=='modal')return
      if(!document.hidden&&!parents.length&&state.pending!=='call'){
        const dt=Math.min(.1,(t-last)/1000),el=$('content')
        if(el.querySelector('.reading,.story-reader,.mrp-cctv,.msgdesk,.computer')){
          H.read(dt,!!el.querySelector('.mrp-cctv'));listen(dt)
        }else if(el.querySelector('.watch-page'))listen(dt)
      }
      last=t;reader=requestAnimationFrame(follow)
    }
    reader=requestAnimationFrame(follow)
  }
  for(const id of ['home','play','modal','end'])$(id).hidden=id!==(next==='walk'?'play':next)
  if(next==='walk'){
    $('room').textContent=locationName()
    walker.enter(resetPosition?(state.pose||(state.room==='foyer'?spawn():views[state.room])):null)
    resetPosition=false
    updateCrouch()
    $('lamp').hidden=!F.flashlight
    $('lamp').setAttribute('aria-pressed',String(state.lamp))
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
  $('topic').textContent=t(title);$('content').replaceChildren();$('content').scrollTop=0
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
function drawResume(){
  const resume=state.begun&&!F.done
  $('resume').hidden=!resume
  $('resume').textContent=resume?t('上次停在　')+locationName():''
  if(resume){$('start').textContent=t('繼續遊戲');$('new').hidden=false}
  else{$('start').textContent=t(F.done?'再玩一次':'開始遊戲');$('new').hidden=true}
  if(safe)$('note').textContent=t('上次在「')+t(steps[interrupted])+t('」時中斷，這次將使用輕量模式。')
}
function title(){
  stopAwakening();transition=null
  drawResume()
  show('home')
}
setupLanguage(()=>{
  drawResume()
  volume()
  $('back').textContent=t('‹　返回')
  updateCrouch()
  walker?.translateDesks()
  if(!$('toast').hidden)$('toast').textContent=t($('toast').dataset.source)
  if(mode==='modal'){
    if($('content').querySelector('.journal'))pauseMenu()
    else $('settings').onclick()
  }
})
title()
function help(){
  const p=panel('玩法')
  p.classList.add('help')
  add(p,'small','明日　／　第一章　為妳')
  const keys=add(p,'dl',null,'controls')
  for(const [key,desc] of [['左手推搖桿','走動'],['右手拖曳','轉頭、抬頭或低頭'],['右下按鈕','調查對準的物品'],['右上暫停','重讀、重聽與設定'],['WASD','移動'],['Shift','按住快走'],['C','蹲下或站起來'],['滑鼠或 ← →','轉頭'],['Page Up / Down','抬頭、低頭'],['E 或滑鼠左鍵','調查或收起文件'],['F','開關手電筒'],['H','顯示或收起下一步提示'],['Esc','暫停或返回'],['← → ／ R','翻閱上一頁或下一頁 ／ 重聽']]){
    add(keys,'dt',key);add(keys,'dd',desc)
  }
  add(p,'small','含家庭暴力、性暴力相關對話，部分場景有突發聲響與閃光。可隨時關閉聲音。')
}
$('help').onclick=help
function settingsPanel(p){
  const languageRow=add(p,'label',null,'language')
  add(languageRow,'span',t('語言')+' · '+t('語音為中文'))
  selectLanguage(add(languageRow,'select'))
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
  add(p,'small','明日　／　第一章　為妳　 v3.0.14　#189')
  p.classList.add('journal')
  add(p,'h3',locationName())
  const row=add(p,'div',null,'row')
  button(row,'繼續',back,'trip')
  button(row,'玩法',()=>child(help))
  button(row,'回標題',()=>{save();title()})
  updates.addReview(p)
  settingsPanel(p)
  if(F.laundry_key||F.spring_key){
    add(p,'h4','隨身物品')
    const keys=add(p,'div',null,'files')
    for(const [key,label] of [['laundry_key','銅鑰匙'],['spring_key','小鑰匙']]){
      if(F[key])button(keys,label,()=>{back();showKey(key,2.3)})
    }
  }
  const notes=Object.keys(F).filter(k=>F[k]&&(k==='mingri_laptop'||data.docs[docID(k)]))
  if(notes.length){
    add(p,'h4',t('調查紀錄　')+notes.length)
    const files=add(p,'div',null,'files')
    for(const id of notes){
      const label=({news:'火警報導',cache:'監視器快取',mingri_laptop:'MSN 訊息'})[id]||names[id]||data.docs[docID(id)][0]
      button(files,label,()=>child(()=>id==='mingri_laptop'?messages():read(id,true)))
    }
  }
  const memories={bell:F.bell,water:F.tap&&!state.waterDelay,cloth:F.floor_seen,mother_coat:F.recorder_seen,table:F.last_memory}
  if(Object.values(memories).some(Boolean)){
    add(p,'h4','回想')
    const files=add(p,'div',null,'files')
    for(const id in memories)if(memories[id])button(files,clips.story[id].title,()=>child(()=>memory(id)))
  }
}
$('menu').onclick=pauseMenu

function nextStep(){
  if(F.answered)return ''
  if(F.last_memory)return data.hints.at(-1)[1]
  for(const [id,line] of data.hints){
    if(F[id])continue
    if(id==='photo'&&F.family_photo)continue
    if((id==='push'||id==='fragments')&&F.diary)continue
    if(id==='tap_tried'&&F.tap||id==='monitor_damaged'&&F.cache)continue
    if((id==='parents_open'||id==='box')&&F.registered_log)continue
    if(id==='registered_log'&&F.box_closed)return '重新打開三樓父母房的衣箱，找代收紀錄。'
    return line
  }
  return ''
}
let manualHint=false
function advanceHint(dt){
  const hint=$('next-step')
  let mask=F.family_photo?1:0
  for(const row of data.hints)mask=mask*2+(F[row[0]]?1:0)
  if(mask!==state.hintMask){state.hintMask=mask;state.stuckTime=0}
  state.stuckTime=Math.min(300,state.stuckTime+dt)
  if((manualHint||state.stuckTime>=300)&&$('toast').hidden&&!transition){
    const text=t(nextStep())
    if(hint.textContent!==text)hint.textContent=text
    hint.hidden=!text
  }else if(!hint.hidden)hint.hidden=true
}
function ready(){
  return F.last_memory||F.tap&&F.cloth&&F.diary&&F.letter&&F.cache&&F.registered_log&&(F.family_photo||F.photo)
}
function floorName(id){return t(upper.includes(id)?'三樓':'二樓')+'　'+t(rooms[id])}
function locationName(){
  if(state.view==='outside'||state.transit==='outside')return t('二樓　樓梯間')
  if(state.view==='down'||state.transit==='exit')return t('一樓　出口')
  return state.transit==='stairs'?t('樓梯間'):state.transit==='passage'?t('二樓　走道'):floorName(state.room)
}
function enterRoom(id){
  if(id===state.room)return
  state.room=id;state.view=id;save();ambience()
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
  H.turnBack(first)
}
const veil=$('veil')
function effectsFrame(fx){
  document.querySelector('#walk .center').style.opacity=String(fx.dot)
  if((!!tv)!==(!!fx.inside&&!F.box))ambience()
  const squeeze=Math.max(fx.squeeze,fx.fear*.35)
  const darkness=Math.max(fx.closure,fx.blink,walker?.compact?squeeze*.35:0)
  veil.style.opacity=String(reduced?Math.min(.16,darkness):darkness)
  if(!walker?.compact)$('world').style.filter=squeeze>.035&&!reduced?'brightness('+(1-squeeze*.35)+') saturate('+(1-squeeze*.4)+')':''
  if(air)air.mix(.2*(1-fx.quiet))
  for(const sound of sources)if(sound!==air)sound.mix()
}
function look(pos,front,seen){
  if(mode!=='walk')return
  const room=seen.room
  const [x,y,z]=pos
  if(y< -2.89&&z>7.43&&z<8.05&&x>.241)turnBack()
  state.transit=['stairs','passage','outside','exit'].includes(room)?room:''
  if(state.transit){
    $('room').textContent=locationName()
  }else{
    enterRoom(room)
    $('room').textContent=floorName(room)
  }
  const {eye}=data.rig.pose
  probeNote=!seen.target?data.rig.probe(eye,front):''
  target=transition||H.blocked()?null:seen.target||(probeNote?'inspect':null)
  const use=$('use')
  // A constant touch control, without contextual text, markers or directions.
  use.hidden=false
  use.disabled=false
  if(target){if(use.dataset.use!==target)use.dataset.use=target}
  else delete use.dataset.use
  if(use.textContent!==t('調查'))use.textContent=t('調查')
  const now=performance.now()
  if(now-lastSaved>1800){lastSaved=now;save()}
}
function inspect(){
  if(mode==='walk'&&!transition&&!H.blocked()&&!actionWait&&!state.waterDelay&&!$('walk').classList.contains('waking')&&target&&!$('use').hidden){
    const id=target
    if((id==='inspect'||data.notes[id])&&H.reacting())return
    target=null
    use(id)
    walker.update()
  }
}
function updateCrouch(){
  $('crouch').setAttribute('aria-pressed',String(!!F.crouch))
  $('crouch').textContent=t(F.crouch?'站起':'蹲下')
}
function posture(){
  if(mode!=='walk'||transition||$('walk').classList.contains('waking'))return
  F.crouch=!F.crouch
  updateCrouch();walker.update();save()
}
$('crouch').onclick=()=>posture()
function toggleLamp(){
  if(!F.flashlight)return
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
  advanceTransition(dt);listen(dt)
  if(!Number.isFinite(state.opening))advanceHint(dt)
  if(keyTime>0&&(keyTime-=dt)<=0)showKey()
  actionWait=Math.max(0,actionWait-dt)
  if(state.waterDelay>0&&!document.hidden){
    state.waterDelay-=dt
    if(state.waterDelay<=0){delete state.waterDelay;save();memory('water')}
  }
  if(!F.news||document.hidden||mode!=='walk')return 0
  const age=Number.isFinite(state.smoke)?state.smoke:(F.solved?92:0)
  state.smoke=Math.min(92,age+dt*(F.answered?2.2:F.solved?1.46:1))
  return state.smoke
}
async function startWalk(){
  if(!walker){
    try{
      walker=await roam($('world'),url,data,{t,stage,safe,flags:()=>F,lamp:()=>state.lamp,look,use:inspect,target:()=>target,effects:effectsFrame,blocked:()=>!!transition||state.waterDelay>0||H.blocked(),freeLook,sensitivity:()=>prefs.speed/100,advanceSmoke,
        lost:()=>{lost=true;fallback()},
        step:pose=>H.step(pose)})
    }catch(e){
      console.warn(e.message)
      // A partially initialised context can still own a full set of buffers.
      // Retry in a fresh document rather than duplicating those allocations.
      fallback()
      return false
    }
    if(!walker){if(!lost)fallback();return false}
  }
  state.view=state.room
  const intro=!state.begun||Number.isFinite(state.opening)
  if(!state.begun)state.opening=0
  show('walk')
  if(intro)awakening({state,play,save,cancel:title,ready:ambience,isWalking:()=>mode==='walk'})
  return true
}

const documentPhotos=['love_letter','penguin','newspaper','letter','photo','cloth','warning',
  'commute','rental','breakfast','family_photo','registered_log','diary','sister_desk',
  'mothers_letter','service_crosscheck','appliance_plate','service_receipt','fridge',
  'news','service_history','index','application']
function docID(key){return key==='letter'?'notice':key}

// The transcription follows what was drawn on each sheet in the game.
// Inventory summaries can disclose things not visible on the current side.
function printedText(id,turned){
  const raw=data.printed
  const sheets=language==='zh'?raw:Object.fromEntries(Object.entries(raw).map(([key,lines])=>
    [key,Array.isArray(lines)?lines.map(s=>typeof s==='string'?t(s):s):lines]))
  const rows=sheets[id]
  switch(id){
    case 'penguin':return (language==='zh'?rows:sheets.rabbit.slice(2)).join('\n')
    case 'family_photo':return ''
    case 'photo':{
      const [group,owner,...words]=sheets.rabbit
      return turned?[t(data.photoBack),'',group+'　'+owner,...words].join('\n'):''
    }
    case 'letter':return [...rows.slice(0,17),rows.slice(17).join(''),'',...(turned?sheets.reverse:sheets.envelope)].join('\n')
    case 'warning':return [...rows,'',...sheets.warning2].join('\n')
    case 'mothers_letter':{
      // Read across each row of the form, then the seal and the two handwritten notes.
      const lines=[...rows.slice(0,4),rows[4]+(language==='zh'?'':' ')+rows[5],'']
      for(let i=6;i<12;i+=2)lines.push(rows[i]+'　'+rows[i+1])
      lines.push('',rows[12]+'　'+rows[13],'〔'+rows[14]+rows[15]+'〕','',...rows.slice(16))
      return lines.join('\n')
    }
    case 'breakfast':{
      const lines=rows.slice(0,3)
      for(let i=3;i<=18;i+=3)lines.push(rows.slice(i,i+3).join('　'))
      return lines.concat(rows.slice(21)).join('\n')
    }
    case 'registered_log':{
      // The addressee and follow-up lines are blank on the actual slip.
      const fields=[rows[9],rows[10],'',rows[11],rows[12],'']
      return [rows.slice(0,3).join('　'),...fields.map((v,i)=>rows[3+i]+'　'+v),...rows.slice(13)].join('\n')
    }
    case 'commute':{
      const days=rows.slice(5,10),hours=rows.slice(10,19),end=19+sheets.classes.length*3
      const lines=rows.slice(0,5)
      for(const [i,[day,period,count]] of sheets.classes.entries()){
        const start=19+3*i
        lines.push(days[day-1]+'　'+hours[period]+' ～ '+hours[period+count-1],rows.slice(start,start+3).join('　'))
      }
      lines.push(hours[4],...rows.slice(end,end+2))
      for(const [i,day] of [0,2,4].entries())lines.push(days[day]+'　'+rows[end+2+i])
      return lines.concat(rows.slice(end+5)).join('\n')
    }
    case 'news':return [rows[7]+'　'+rows[8],rows[9],'',rows[10]].join('\n')
    case 'service_history':{
      const lines=[rows[0]]
      for(let i=7;i<rows.length;i+=2)lines.push(rows[i]+'　'+rows[i+1])
      return lines.join('\n')
    }
    case 'application':case 'index':return rows.slice(7).join('\n')
    default:return rows?rows.join('\n'):data.docs[docID(id)].map(t).join('\n\n')
  }
}

// HUD investigate screens use the current selection, while E on a held
// photograph turns it, and E on a held document puts it down.
function investigateKeys(el,active,reading=false){
  const options=()=>Array.from(el.querySelectorAll('button:not(:disabled)'))
  const select=b=>b?.focus({preventScroll:true})
  select(active)
  function key(e){
    if(!el.isConnected||e.ctrlKey||e.metaKey||e.altKey||e.isComposing)return
    const prev=['ArrowLeft','ArrowUp','KeyA','KeyW'].includes(e.code)
    const next=['ArrowRight','ArrowDown','KeyD','KeyS'].includes(e.code)
    const accept=['Enter','NumpadEnter','Space'].includes(e.code)||!reading&&e.code==='KeyE'
    if(!prev&&!next&&!accept)return
    if(accept&&e.target.closest?.('button,summary')&&e.code!=='KeyE')return
    e.preventDefault()
    e.stopImmediatePropagation()
    if(e.repeat)return
    const buttons=options()
    let at=buttons.indexOf(document.activeElement)
    if(at<0)at=Math.max(0,buttons.indexOf(active))
    if(accept)buttons[at]?.click()
    else select(buttons[(at+(prev?-1:1)+buttons.length)%buttons.length])
  }
  window.addEventListener('keydown',key,true)
  return ()=>window.removeEventListener('keydown',key,true)
}

function folder(id,open){
  play('click',.141,false,1.17,data.points[id==='study'?'news':'sister_computer'])
  const [title,,,,path,local,lang,header,first,second,count]=data.printed[id]
  const p=panel(title)
  p.classList.add('reading')
  const screen=add(p,'div',null,'computer')
  add(screen,'div',title,'titlebar')
  add(screen,'div',path,'path')
  const files=add(screen,'div',null,'pc-files')
  add(files,'div',header)
  button(files,first,open[0],'trip')
  button(files,second,open[1],'trip')
  add(files,'div',count)
  const status=add(screen,'div',null,'status')
  add(status,'span',local);add(status,'span',lang)
  button(add(p,'div',null,'docTools'),'關閉',back)
  dispose=investigateKeys(p,files.querySelector('button'))
}
function computer(){
  folder('study',[()=>read('news'),()=>read('service_history')])
}
function guest(id=''){
  if(id)read(id)
  else folder('guest',[()=>guest('index'),()=>guest('application')])
}

function read(key,revisit=false){
  if(key==='diary'&&!F.diary){
    if(!F.fragments)mark('fragments')
    play('paper',.35)
    dispose=puzzle('diary',popup('日記碎片'),{data,sound:name=>play(name,.29),
      done(){F.diary=true;read('diary')}})
    return
  }
  if(key==='cache'){
    // Do not substitute the inventory's guess at who opened the door.
    dispose=puzzle('cctv',popup('十一月十九日'),{data,url,say,seenLens:()=>true,sound:name=>play(name,.29),done:back})
    return
  }
  if(key==='fire_report')key='news'
  const first=!F[key]
  const news=key==='news',guestFile=key==='index'||key==='application'
  const screen=news||guestFile||key==='service_history'
  const photo=key==='photo'||key==='family_photo'
  const press=key==='newspaper'
  const heading=screen?data.printed[key][0]:names[key]||data.docs[docID(key)][0]
  let elapsed=0,last,ticket,turned=false
  const after=()=>{
    if(revisit)return
    if(key==='sister_desk')say('表格下壓著一角藍格紙。')
    if(key==='diary'&&!F.paper_noise){
      mark('paper_noise');play('paper',.501,false,.66,data.points.table);H.afterDiary()
    }
    if(news&&!F.fault)H.afterNews()
  }
  if(screen){
    if(news&&first&&!revisit)play('click',.398)
    play('click',.141,false,1.17,data.points[guestFile?'sister_computer':'news'])
  }else play('paper',['letter','photo','cloth','warning','fridge','month','diary'].includes(key)?.398:.355)
  if(!revisit){
    if(key==='sister_desk'){F.scrap_found=true;F.sister_trace_matched=true}
    if(key==='application')mark('scrap_found')
    else if(!guestFile)mark(key)
  }
  const el=add(popup(screen?heading:'調查',after),'article',null,'reading native-page')
  let holder,pic,closeup,zoomButton,active
  if(documentPhotos.includes(key)){
    holder=add(el,'div',null,'zoomframe')
    pic=image(holder,'props/'+key+'.jpg','evidence',heading)
    if(!reduced&&(press||key==='photo')){
      closeup=image(holder,'props/'+key+'-detail.jpg','evidence closer','')
      closeup.setAttribute('aria-hidden','true')
      last=performance.now()
      ticket=requestAnimationFrame(tick)
    }
  }
  const tools=add(el,'div',null,'docTools')
  if(photo){
    const cabinet=key==='photo'
    const flip=button(tools,cabinet?'翻看背面':'細看袖口',()=>{
      cancelAnimationFrame(ticket)
      closeup?.remove();closeup=null
      if(pic.classList.contains('zoom'))zoomAt(.5,.5)
      turned=true
      pic.src=url('props/'+(cabinet?'frame-back':'sleeve')+'.jpg')
      if(cabinet){
        if(!F.back)mark('back')
        play('floor_creak',.158,false,1.29,data.points.photo)
        transcript()
      }
      flip.remove()
      putDown.focus({preventScroll:true})
    })
    flip.dataset.flip='true'
    active=flip
  }
  if(key==='letter'){
    const flip=button(tools,'翻到背面',()=>{
      turned=!turned
      pic.src=url(turned?'props/reverse.jpg':'props/letter.jpg')
      flip.textContent=t(turned?'翻回正面':'翻到背面')
      play('paper',.224)
      transcript()
    })
  }
  if(news){
    if(revisit)button(tools,'維修紀錄',()=>child(()=>read('service_history',true)))
    else button(tools,'我的電腦',()=>{after();computer()})
  }else if(screen&&!revisit){
    active=button(tools,'返回',guestFile?()=>guest():computer)
  }
  if(pic){
    // With two sheets side by side, start a phone close-up on the notice.
    zoomButton=button(tools,'放大',()=>zoomAt(key==='mothers_letter' ? .35 : .5,.5))
    pic.onclick=e=>{
      const box=pic.getBoundingClientRect()
      const scale=Math.min(box.width/pic.naturalWidth,box.height/pic.naturalHeight)
      if(Number.isFinite(scale))zoomAt(.5+(e.clientX-box.left-box.width/2)/(pic.naturalWidth*scale),
        .5+(e.clientY-box.top-box.height/2)/(pic.naturalHeight*scale))
    }
  }
  const putDown=button(tools,news?'離開':screen?'關閉':putDownLabel(),back)
  if(news)tools.prepend(putDown)
  const page=add(el,pic?'details':'div',null,'paper')
  if(['diary','fridge','warning','photo','love_letter','cloth'].includes(key))page.classList.add('hand')
  if(pic)add(page,'summary',language!=='zh'?'譯文':news?'火警報導　文字版':'查看文字')
  const body=add(page,'p')
  function transcript(){
    const text=printedText(key,turned)
    page.hidden=!text
    body.textContent=text
    if(key==='cloth'||language!=='zh')page.open=true
  }
  transcript()
  const release=investigateKeys(el,active||putDown,!screen||news)
  dispose=()=>{cancelAnimationFrame(ticket);release()}

  function zoomAt(x,y){
    const zoom=pic.classList.toggle('zoom')
    el.classList.toggle('zoomed',zoom)
    if(closeup){cancelAnimationFrame(ticket);closeup.remove();closeup=null}
    zoomButton.textContent=t(zoom?'縮小':'放大')
    zoomButton.setAttribute('aria-pressed',String(zoom))
    holder.scrollLeft=zoom?x*pic.offsetWidth-holder.clientWidth/2:0
    holder.scrollTop=zoom?y*pic.offsetHeight-holder.clientHeight/2:0
  }
  function tick(now){
    if(!document.hidden)elapsed+=Math.min(.15,(now-last)/1000)
    last=now
    const [start,near,leave,end]=press?[3.65,5.15,12.35,13.65]:[3.7,4.56,9.27,10.11]
    const x=Math.max(0,Math.min(1,(elapsed-start)/(near-start),(end-elapsed)/(end-leave)))
    closeup.style.opacity=x*x*(3-2*x)
    if(elapsed<end)ticket=requestAnimationFrame(tick)
  }
}
function detail(path,name,after){
  const el=add(popup(name,after),'div',null,'reading full')
  const pic=add(el,'img',null,'evidence')
  pic.src=path;pic.alt=t(name)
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
    add(tile,'span',labels.map(t).join('\n'))
  })
  const p=add(desk,'div',null,'msn')
  add(p,'div','MSN Messenger　-　明日的訊息記錄（本機節錄）','titlebar')
  add(p,'div','聯絡人　　 動作　　 工具　　 說明　　　　　目前狀態　　離線','menuLine')
  const nav=add(p,'div',null,'files')
  nav.setAttribute('aria-label',t('聯絡人 (')+data.order.length+')')
  const label=add(p,'div',null,'conversation')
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
    play('click',.141,false,1.17,data.points.mingri_laptop)
    if(!F[id])mark(id)
    label.textContent=t('與 ')+t(data.people[id])+t(' 的對話')
    const rows=data.threads[id],start=page*lines,total=Math.ceil(rows.length/lines)
    list.replaceChildren()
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
      if(active)child.focus({preventScroll:true})
    }
  }
  for(const id of data.order)button(nav,data.people[id],()=>choose(id))
  button(p,'關閉',back,'msn-close')
  choose(data.order[0]);mark('mingri_laptop')
  dispose=investigateKeys(p,nav.firstElementChild)
}
function listen(dt){
  if(!reply||(reply.wait-=dt)>0)return
  play(reply.sound,.47,false,{at:reply.at,reach:4.4});reply=null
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
  let elapsed=0,hidden=false,caught=false,away=false,ready=false,handle=false,frame,now=performance.now()
  const sounds=[]
  const cue=(id,gain)=>sounds.push(play('listen_'+id,gain))
  function hide(){
    if(caught||away)return
    hidden=!hidden
    sheet.hidden=hidden
    cover.textContent=t(hidden?'重新翻開':'收起日記')
    play('paper',hidden?.28:.44)
    if(!hidden&&elapsed>=1.97)notice()
  }
  function notice(){
    caught=true
    elapsed=4.05
    cover.hidden=true
    if(!handle)cue('handle',.55)
    line.textContent=t('妳在裡面做什麼？')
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
    if(!document.hidden)elapsed+=Math.min(.1,(next-now)/1000)
    now=next
    if(elapsed>=1.97&&!away)feet.hidden=false
    if(elapsed>=2.88&&!hidden&&!handle&&!caught){handle=true;cue('handle',.6)}
    if(elapsed>=4.05&&!hidden&&!caught)notice()
    const leaveAt=caught?6.25:3.37, readyAt=caught?7.48:4.56
    if(!away&&elapsed>=leaveAt&&(hidden||caught)){
      away=true;cover.hidden=true;line.hidden=true;cue('away',.39)
    }
    if(away){
      const fade=Math.min(1,(elapsed-leaveAt)/(readyAt-leaveAt))
      feet.style.opacity=1-fade*fade*(3-2*fade)
    }
    if(away&&elapsed>=readyAt){
      feet.hidden=true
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
    detail(url('props/fault.jpg'),'檔案損毀',()=>H.afterMonitor())
    return
  }
  mark('cache')
  const el=popup('十一月十九日',()=>H.afterMonitor())
  dispose=puzzle('cctv',el,{data,url,say,seenLens:()=>!!F.monitor_near,
    sawLens:()=>mark('monitor_near'),sound:name=>play(name,.29),done:back})
}
function memory(id,done,call){
  const book=clips.story[id]
  const root=popup(book.title)
  // Keep the last rendered view in place without drawing a second copy.
  $('play').hidden=false
  $('play').inert=true
  dispose=story(book,root,{play,back,done,call})
}
function finishMemory(){
  if(F.last_memory)return
  F.table=true;mark('last_memory');play('listen_stairs',.79);ambience()
}
function telephone(){
  if(!F.last_memory){say('電話沒響。');return}
  let pickup
  if(!F.answered){
    state.pending='call'
    state.call_page=0
    F.call_hung_up=false
    mark('answered')
    pickup=play('receiver',.316)
  }
  const pages=clips.story.call.pages
  const afterKnock=pages.findIndex(p=>p.sound==='still_here')
  let shot=''
  function camera(id){
    if(shot===id)return
    shot=id
    if(id==='figure')walker.cutaway(views.figure,1.33,85)
    else walker.cutaway(views.phone,1.25,43)
  }
  memory('call',finish,{
    start:Math.max(0,Math.min(pages.length-1,state.call_page)),
    firstThought,pause:$('back'),hold:pauseReceiver,
    hangUp(){
      // position() saves the flag and the first thought together.
      pickup?.stop()
      F.call_hung_up=true
      play('receiver',.25,false,.82)
    },
    position(at){
      state.call_page=at
      if(at>=afterKnock)H.revealWire()
      camera(F.door_echo?'phone':F.call_hung_up?'rest':'ring')
      save()
    },
    fadeAtDoor(elapsed){
      const opacity=H.fx.opacity.last
      if(opacity-(1.8-elapsed)/1.38<.04)return
      H.fadeAtDoor(elapsed)
      walker.cutaway(views.figure,1.33,85)
    },
    bridge(at){
      if(at+1!==afterKnock||F.knock)return ''
      H.callKnock()
      camera('figure')
      return data.phoneMemory
    }
  })
}
function finish(){
  state.pending=''
  delete state.call_page
  dispose?.();dispose=null
  $('content').replaceChildren()
  mark('done');stopAwakening();show('end')
}
function use(key){
  if(mode!=='walk')return
  say('')
  if(key==='spring'||key==='box')showKey()
  if(key==='inspect'){if(probeNote)say(probeNote,2650);actionWait=.28;return}
  if(D.ids.includes(key)){D.use(key);return}
  if(H.touch(key))return
  if(key==='tea'&&state.smoke>=23){say('……怎麼冰了？');return}
  if(data.notes[key]){
    const [,line,smoky]=data.notes[key]
    say(state.smoke>=30&&smoky?smoky:line)
    return
  }
  switch(key){
    case 'today':play('paper');say(data.today);break
    case 'spring':case 'parents':case 'sister':case 'wash':
      if(key==='spring'&&!F.spring_key){
        play('latch',.25,false,.9,data.points[key])
        say('門鎖住了。')
        break
      }
      mark(key+'_open')
      play('latch',.25,false,.9,data.points[key]);play('creak',.5,false,key==='parents'?.78:1.09,data.points[key])
      break
    case 'desk_change':
      F.desk_change=!F.desk_change;save();play('drag',.141,false,1.36,data.points[key]);break
    case 'chair_moved':say('椅腳底下的毛氈磨穿了。');break
    case 'news_bits':mark(key);read('newspaper');break
    case 'hanger':
      mark(key);play('cloth_shift',.71);play('horror_door_knocks',.447,false,1,[.14,1.44,7.27]);break
    case 'entry':
      F.door_ajar=true;mark('opened')
      play('horror_entry_latch',.79,false,1,data.points.entry);play('creak',.7,false,1,data.points.entry);play('other2',.25,false,1,[.5,-.13,9.495])
      break
    case 'entry_camera':say('鏡頭正對著門。');break
    case 'bell':
      play('click')
      if(!F.bell){mark('bell');play('return_knock',.38,false,{at:data.points.entry,reach:2.5});memory('bell')}
      else say('螢幕沒亮。開門那顆鍵磨得發亮。')
      break
    case 'shoe':H.sequence(data.shoe);break
    case 'flashlight':
      state.lamp=true;mark(key);play('click');$('lamp').hidden=false;$('lamp').setAttribute('aria-pressed','true')
      break
    case 'push':
      play('drag');mark(key)
      for(const id of ['watch_clear','watch'])new Image().src=url('rooms/'+id+'.jpg')
      reply={wait:1.19,sound:'listen_above',at:[data.points.push[0],3.07,data.points.push[2]]}
      break
    case 'diary':
      if(F.diary||F.fragments||F.door_passed)read('diary')
      else atDoor()
      break
    case 'tap':
      if(F.tap)break
      if(!F.tap_tried)mark('tap_tried')
      play('valve',.22,false,1.24,data.points.tap)
      say('轉到底了，水還在流……右下方有個紅色的止水閥。',4000)
      break
    case 'valve':
      if(F.tap)break
      if(!F.tap_tried){say('這是止水閥。先試試看水龍頭。');break}
      state.waterDelay=.84
      mark('tap')
      ambience();H.stopFibres()
      play('valve',.4,false,1,data.points.valve)
      reply={wait:.65,sound:'listen_breath',at:[1.31,1.46,-1.65]}
      H.startle('bath_echo')
      break
    case 'cloth':
      if(!F.tap){say(F.tap_tried?'水還在流。試試右下方的紅色止水閥。':'水還在流。先把水龍頭關緊。');break}
      if(F.cloth){mark('floor_seen');memory('cloth')}
      else read('cloth')
      break
    case 'monitor':monitor();break
    case 'warning':
      read(key)
      break
    case 'mother_coat':
      play('cloth_shift')
      if(!F.mother_coat){mark(key);H.discoverLine('口袋裡有個硬硬的東西。')}
      else if(!F.laundry_key){mark('laundry_key');showKey('laundry_key',2.3);H.discoverLine('一把銅鑰匙。紙籤上寫著「衣箱」。',2.33)}
      else{mark('recorder_seen');memory('mother_coat')}
      break
    case 'box':case 'close_lid':
      if(!F.box){
        play('listen_off',.56)
        reply={wait:.85,sound:F.door_caught?'listen_handle':'listen_stairs',at:[-1.2,4.1,2.45]}
      }
      F.box_closed=key==='close_lid'
      mark('box');actionWait=.71;play('drag',.35,false,.71,data.points.box);ambience()
      break
    case 'fold_corner':play('cloth_shift');mark('box_clothes_folded');break
    case 'lining':
      play('cloth_shift')
      if(!F.lining){mark('lining');H.discoverLine('有東西縫在裡面。')}
      else if(!F.spring_key){mark('spring_key');showKey('spring_key',2.3);H.discoverLine('紙籤上寫著「春日」。')}
      else say('只剩藍色的線頭。')
      break
    case 'parents_mirror':say(F.family_photo?'合照裡那枚銀戒……缺角的地方會刮手。':'左手無名指上，還摸得到一圈凹痕。');break
    case 'skirt':
      play('cloth_shift',.25,false,1,data.points.skirt);say(data.lines.skirt)
      break
    case 'blue_towel':say('浴巾脫線了。');break
    case 'torn_book':
      if(F.diary||F.fragments)read('diary')
      else say('這裡被撕掉了一頁。')
      break
    case 'mingri_bag':
      if(!F.mingri_bag){mark(key);H.sequence([[data.lines.mingri_bag,3],['她上大學以後，背的是掛兔子的黑背包。',2.9]])}
      else if(!F.seam_ripper){mark('seam_ripper');say('一支拆線器。線纏住了一顆釦子。')}
      else say(data.lines.mingri_bag)
      break
    case 'mingri_laptop':messages();break
    case 'news':
      if(F.news)computer()
      else{play('listen_cough',.562,false,1,data.points.news);read(key)}
      break
    case 'sister_computer':
      if(!F.heard_spring){mark('heard_spring');play('listen_sob',.5,false,1,data.points[key])}
      guest();break
    case 'sister_desk':
      F.scrap_found=F.sister_trace_matched=true;read(key);break
    case 'study_drawer':read('service_crosscheck');break
    case 'table':
      if(!ready()){play('click',.20);say(nextStep(),4500);break}
      if(!F.solved)mark('solved')
      memory('table',finishMemory)
      break
    case 'phone':telephone();break
    default:
      if(data.docs[key]||data.printed[key]||key==='letter')read(key)
      else if(data.lines[key]){play('pipe_tick',.35,false,1,data.points[key]);say(data.lines[key])}
  }
}
function resumePending(){
  const key=state.pending
  if(key==='call'){telephone();return}
  state.pending=''
  const id=({floor:'cloth',wall:'mother_coat',shoe:'bell'})[key]||key
  if(clips.story[id])memory(id,id==='table'?finishMemory:null)
}
async function begin(fresh){
  unlock()
  if($('start').disabled)return
  if(lost){location.reload();return}
  $('start').disabled=true
  const busy=$('loading')
  busy.hidden=false
  if(!walker){
    stage('start')
    $('home').hidden=true
    busy.querySelector('span').textContent=t(safe?'輕量模式載入中':'載入中')
  }
  followMouse()
  $('stage').querySelectorAll('section').forEach(s=>{s.inert=true})
  try{
    if(!await prepare()){fallback(true);return}
    const saved=state
    reply=null
    if(fresh||F.done){stopAwakening();transition=null;state=defaultSave();F=state.flags}
    if(state.begun&&!state.physicalDoors){
      F.parents_open=F.sister_open=F.wash_open=true
      if(F.spring_key&&state.room==='spring')F.spring_open=true
    }
    state.physicalDoors=true
    manualHint=false
    $('next-step').hidden=true
    if(!Number.isFinite(state.stuckTime))state.stuckTime=0
    resetPosition=true;actionWait=0
    H?.stop();D?.stop()
    const update=()=>walker?.update()
    H=haunt({world:data,state,mark,play,say,update,ambience,captionBusy:()=>!$('toast').hidden,captionText:()=>$('toast').dataset.source})
    D=household({translate:t,localized:()=>language!=='zh',world:data,state,mark,say,play,read,popup,panel,button,add,back,save,update,url})
    data.rig=scene(data,state,H,D)
    if(!await startWalk()){state=saved;F=state.flags;return}
    state.begun=true
    if(state.pending){
      // The restored conversation pauses the walker. Draw its room first.
      await new Promise(requestAnimationFrame)
      if(lost||mode!=='walk')return
      resumePending()
    }
    save()
  }finally{
    $('stage').querySelectorAll('section').forEach(s=>{s.inert=s.id==='play'&&!!$('content').querySelector('.story-call')})
    busy.hidden=true
    $('start').disabled=false
    if(mode!=='walk')releaseMouse()
  }
}
const updates=watchUpdates({
  checkpoint,
  hasProgress:()=>state.begun&&!F.done,
  pause:pauseMenu,
  resume:back,
  surface(){
    if(!$('loading').hidden||lost)return ''
    if(mode==='home'||mode==='end')return mode
    if(transition||state.waterDelay>0||Number.isFinite(state.opening)||state.pending)return ''
    if(mode==='modal')return !parents.length&&$('content').querySelector('.journal')?'pause':''
    if(mode==='walk'&&$('toast').hidden&&!H?.blocked()&&!H?.reacting()&&actionWait<=0)return 'walk'
    return ''
  }
})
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
  if(e.target?.tagName==='SELECT'||$('update-dialog').open||e.repeat||e.metaKey||e.ctrlKey||e.altKey||!$('loading').hidden)return
  if(e.code==='Escape'){
    if(mode==='walk'&&heldKey){showKey();return}
    if(mode==='modal'&&performance.now()-unlockedAt<220)return
    if(mode==='modal')back()
    else if(mode==='walk')pauseMenu()
    return
  }
  if(mode==='modal'&&e.code==='KeyE'&&!$('content').querySelector('.mrp')){
    const flip=$('content').querySelector('[data-flip]')
    if(flip)flip.click()
    else back()
    return
  }
  if(mode!=='walk'||transition||$('walk').classList.contains('waking'))return
  if(e.code==='KeyI'||e.code==='KeyK'){
    const id=e.code==='KeyI'?'laundry_key':'spring_key'
    if(F[id])showKey(heldKey===id?'':id)
  }else if(e.code==='KeyH')manualHint=!manualHint
  else if(e.code==='KeyC')posture()
  else if(e.code==='KeyF'&&mode==='walk')toggleLamp()
  else if((e.code==='KeyE'||e.code==='Space')&&mode==='walk'){e.preventDefault();inspect()}
})
