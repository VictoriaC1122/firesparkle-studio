import {puzzle} from './puzzles.js?v=d8d4d0b651b53f51'
import {roam} from './roam.js?v=d8d4d0b651b53f51'

const $=s=>document.getElementById(s)
const url=path=>path+'?v=d8d4d0b651b53f51'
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
const defaultSave=()=>({room:'foyer',flags:{},view:'foyer',pending:'',lamp:true})
let state=load(storage,null)
if(!state?.flags||!Object.hasOwn(rooms,state.room))state=defaultSave()
let F=state.flags,data,views,clips,walker,loading,unavailable=false,mode='home',previous='',dismiss=null,toastID,cinema=null,dispose,visits=0,resetPosition=true
const soundKey=storage+'.quiet'
let quiet=!!load(soundKey,false)
const reduced=matchMedia('(prefers-reduced-motion:reduce)').matches
function say(text){
  clearTimeout(toastID);$('toast').textContent=text;$('toast').hidden=!text
  if(text)toastID=setTimeout(()=>{$('toast').hidden=true},3000)
}
function save(){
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
const media=Promise.all(['world.json','rooms/rooms.json','audio/clips.json'].map(fetchJSON))
  .then(([w,r,a])=>{data=w;views=r;clips=a;return true})
  .catch(()=>{say('讀取失敗，請重新整理頁面。');return false})

// A single AudioContext is unlocked by the first gesture, including on iOS.
let context,master,air,ring,wet
const effects=new Map(),sources=new Set()
function unlock(){
  if(!context)try{
    context=new (window.AudioContext||window.webkitAudioContext)()
    master=context.createGain();master.connect(context.destination)
  }catch{return}
  master.gain.value=quiet?0:1
  if(context.state==='suspended'&&!document.hidden)context.resume().catch(()=>{})
}
function play(name,volume=.47,loop=false){
  if(!clips?.sounds[name]||!context||(!loop&&quiet))return null
  const ctx=context
  if(!effects.has(name))effects.set(name,fetch(url('audio/'+clips.sounds[name]))
    .then(r=>r.arrayBuffer()).then(b=>ctx.decodeAudioData(b)).catch(()=>null))
  const node=ctx.createBufferSource(),gain=ctx.createGain()
  node.loop=loop;node.connect(gain);gain.gain.value=volume;gain.connect(master)
  const instance={stop(){if(!sources.delete(instance))return;try{node.stop()}catch{}node.disconnect();gain.disconnect()}}
  sources.add(instance)
  node.onended=()=>instance.stop()
  effects.get(name).then(buffer=>{
    if(!buffer||!sources.has(instance)){instance.stop();return}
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
  const calling=exploring&&((F.table&&!F.answered)||F.door_echo)
  if(!calling){ring?.stop();ring=null}else if(!ring)ring=play('phone_ring',state.room==='dining'?.47:.25,true)
}
function volume(){
  document.querySelectorAll('[data-sound]').forEach(b=>{b.textContent=quiet?'聲音　關':'聲音　開';b.setAttribute('aria-pressed',String(!quiet))})
  if(master)master.gain.value=quiet?0:1
  if(cinema)cinema.audio.muted=quiet
}
document.querySelectorAll('[data-sound]').forEach(b=>b.onclick=()=>{
  quiet=!quiet;unlock();volume();store(soundKey,quiet)
  if(!quiet)play('click')
})
volume()
document.querySelectorAll('[data-share]').forEach(b=>b.onclick=async()=>{
  const link='https://firesparkle.com/tomorrow/'
  try{
    if(navigator.share)await navigator.share({title:'明日｜第一章・為妳',text:'明日失聯第五天。家裡的電話響了。',url:link})
    else{await navigator.clipboard.writeText(link);say('試玩連結已複製')}
  }catch(e){if(e.name!=='AbortError')window.prompt('複製試玩連結',link)}
})

function show(next){
  say('')
  if(mode==='walk'&&next!=='walk')walker?.stop()
  mode=next
  for(const id of ['home','play','walk','close','modal','movie','end']){
    $(id).hidden=!(id===next||(id==='play'&&['photo','walk'].includes(next))||(id==='close'&&next==='photo'))
  }
  if(next==='walk'){
    walker.enter(resetPosition?views[state.room]:null)
    resetPosition=false
    $('lamp').setAttribute('aria-pressed',String(state.lamp))
  }
  ambience()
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
  $('content').replaceChildren()
  show(previous)
  if(previous==='photo')renderView()
  fn?.()
}
$('back').onclick=back
function title(){
  if(state.begun&&!F.done){$('start').textContent='繼續遊戲';$('new').hidden=false}
  else{$('start').textContent=F.done?'再玩一次':'進入公寓';$('new').hidden=true}
  show('home')
}
title()
function help(){
  const p=panel('玩法')
  add(p,'small','明日　／　第一章　為妳')
  add(p,'h3','在公寓裡找出明日的下落')
  add(p,'p','手機左手推搖桿移動，右手拖動畫面轉頭。直拿時先進入房間近景，按「自由走動」就能切換。')
  add(p,'p','電腦用 WASD 移動，拖曳滑鼠轉頭。E 近看，F 開關手電筒，M 開地圖，Esc 返回。')
  add(p,'p','點畫面上的光點，或按物件名稱調查。打開地圖可以直達房間。進度自動留在這個瀏覽器，清除網站資料也會清除進度。')
  add(p,'small','含家庭暴力、性暴力相關對話，部分場景有突發聲響與閃光。可隨時關閉聲音或略過過場。')
}
$('help').onclick=help
function pauseMenu(){
  const p=panel('暫停')
  add(p,'small','明日　／　第一章　為妳　 v2.8.0　#163')
  add(p,'h3',floorName(state.room))
  const row=add(p,'div',null,'row')
  button(row,'繼續',back);button(row,'玩法',help)
  button(row,'回標題',()=>{save();title()})
  const notes=Object.keys(F).filter(k=>F[k]&&data.docs[k==='letter'?'notice':k]&&k!=='news')
  if(F.news)notes.push('fire_report')
  if(notes.length){
    add(p,'p','已調查的物件')
    const files=add(p,'div',null,'files')
    for(const id of notes)button(files,names[id]||data.docs[id][0],()=>read(id,true))
  }
  const seen=['shoe','water','floor','wall','skirt','table','call'].filter(k=>F['watched_'+k])
  if(seen.length){
    add(p,'p','重播')
    const files=add(p,'div',null,'files')
    for(const key of seen)button(files,({shoe:'鞋櫃',water:'水聲',floor:'地板',wall:'牆',skirt:'紅裙',table:'餐桌',call:'電話'})[key],()=>film(key,true))
  }
}
$('menu').onclick=pauseMenu

function next(){
  if(F.door_echo)return ['dining','聽筒']
  if(F.answered)return ['foyer','門前']
  if(F.table)return ['dining','電話']
  const path=[['newspaper','foyer','門口的報紙'],['photo','living','矮櫃上的相框'],['push','living','矮櫃下的刮痕'],['diary','living','矮櫃後面的紙片'],['letter','dining','桌上的信封'],['tap','bathroom','水龍頭'],['cloth','bathroom','水槽旁的布巾'],['cache','landing',F.damaged?'再開一次監視器':'監視器'],['warning','laundry','除濕機上的便條'],['laundry_key','laundry',F.mother_coat?'灰色外衣的口袋':'灰色外衣'],['news','study','電腦上的報導'],['box','parents','用銅鑰匙開衣箱'],['registered_log','parents','衣箱裡的代收簿'],['family_photo','parents','衣箱裡的合照'],['verify','parents','打開衣箱，核對證物']]
  for(const [id,r,label] of path)if(!F[id])return [r,label]
  return ['dining','回到餐桌']
}
function ready(){
  return ['letter','diary','cloth','cache','warning','news','verify'].every(k=>F[k])
}
function floorName(id){return (upper.includes(id)?'三樓':'二樓')+'　'+rooms[id]}
function clue(parent){
  const [id,tip]=next()
  add(parent,'p',floorName(id)+'　／　'+tip)
  button(parent,'前往'+rooms[id],()=>go(id),'trip')
}
function hint(){
  const p=panel('調查方向')
  add(p,'small','線索')
  clue(p)
}
$('hint').onclick=hint
function map(){
  const p=panel('公寓地圖')
  const grid=add(p,'div',null,'plan')
  for(const [n,ids] of [['二樓',['kitchen','bathroom','spring','landing','living','dining','foyer']],['三樓',['study','laundry','mingri','hall','parents']]]){
    const level=add(grid,'div')
    add(level,'h4',n)
    const routes=add(level,'div',null,'routes')
    for(const id of ids){
      const b=button(routes,rooms[id]+(id==='spring'&&!F.spring_key?' ‧ 鎖':''),()=>go(id),id===state.room?'here':'')
      b.dataset.go=id
    }
  }
  add(p,'small','點房間直接調查。進度會自動儲存在此裝置。')
  const row=add(p,'div',null,'row')
  button(row,'看提示',hint)
  button(row,'自由走動',startWalk)
  if(F.laundry_key||F.spring_key)add(p,'p',('隨身　'+(F.laundry_key?'衣箱鑰匙　':'')+(F.spring_key?'春日房鑰匙':'')))
}
$('map').onclick=map

function enterRoom(id){
  if(id===state.room)return
  if(id==='parents'){
    if(F.entered&&!F.occupied){F.occupied=true;play('return_springs');play('return_lung',.26)}
    else{F.entered=true;play('creak',.32)}
  }
  if(id==='hall'&&!F.steps){F.steps=true;play('horror_hall_steps',.49)}
  if(id==='bathroom'&&F.tap)play('horror_return_drips',.4)
  if(id==='landing'&&F.cache&&!F.echo){F.echo=true;play('return_knock',.33)}
  state.room=id;state.view=id;save();ambience()
}
function go(id){
  if(id==='spring'&&!F.spring_key){
    play('latch');say(F.box?'再看一次衣箱裡的內襯。':'房門上了鎖。')
    return
  }
  enterRoom(id);resetPosition=true
  view(id)
}
function view(id){
  state.view=id
  show('photo');renderView();save()
}
function setPhoto(id){
  const box=$('photo')
  const changed=box.dataset.source!==id
  if(box.dataset.source!==id){
    box.dataset.source=id
    box.replaceChildren()
    image(box,'rooms/'+id+'.jpg','',rooms[state.room])
  }
  box.querySelectorAll('button').forEach(b=>b.remove())
  $('close').style.setProperty('--room-image','url("'+url('rooms/'+id+'.jpg')+'")')
  setPhotoSize(changed)
  return box
}
function renderView(){
  const r=state.room,f=state.view
  let sid=f,extra=[],omit=['fold_corner','hanging_sleeves','washer_controls']
  if(f==='parents'&&F.occupied)sid='parents2'
  if(f==='bed'&&F.occupied)sid='bed2'
  if(f==='living'&&F.push)sid='living2'
  if(f==='foyer'&&F.answered&&!F.door_echo)sid='figure'
  if(f==='dining'&&F.answered)sid='burned'
  if(f==='trunk'&&F.box)sid='trunk2'
  if(f==='trunk2'||sid==='trunk2')extra.push('verify')
  if(f==='door')extra.push('outside')
  if(f==='outside')extra.push('down')
  if(f==='down')extra.push('leave')
  if(f==='parents')extra.push('wardrobe')
  if(f==='dining'&&!F.table)extra.push('feet')
  if(f==='landing')extra.push('upstairs')
  if(f==='landing'&&F.cache)extra.push('cache')
  if(f==='study'&&F.news)extra.push('history','drawer')
  if(f==='kitchen')extra.push('breakfast')
  if(f==='mingri')extra.push('penguin')
  if(f==='laundry'){omit.push('appliance_plate');extra.push('dryer')}
  if(f==='hall')extra.push('study','laundry','mingri','parents','landing')
  if(f==='trunk3'&&F.spring_key){state.view='trunk';return renderView()}
  if(!views[sid]){state.view=r;return renderView()}
  $('room').textContent=floorName(r)
  const photo=setPhoto(sid),items=$('items')
  items.replaceChildren()
  const points=views[sid].points
  const labels={dryer:'除濕機',wardrobe:'衣櫃',upstairs:'上三樓',landing:'下二樓',...rooms}
  if(f==='hall')labels.landing='下二樓'
  if(F.mother_coat)labels.mother_coat=F.laundry_key?'灰色外衣':'摸口袋'
  if(F.tap)labels.tap='水龍頭'
  if(F.damaged)labels.monitor=F.cache?'重看監視器':'重開監視器'
  if(F.diary)labels.diary='日記'
  if(f==='trunk'&&!F.box)labels.box=F.laundry_key?'用銅鑰匙開鎖':'拉開銅鎖'
  if(f==='bed')labels.parents_bed='碰一下'
  if(F.table)labels.phone=F.answered&&!F.door_echo?'聽筒':'接電話'
  if(F.door_echo)labels.phone='拿起聽筒'
  if(F.spring_key)labels.lining='內襯'
  for(const key of [...Object.keys(points),...extra]){
    if(omit.includes(key))continue
    const label=labels[key]||names[key]||key
    const inspected=!!F[key]&&!['phone','table','box','mother_coat','parents_bed'].includes(key)
    const cls=inspected?'seen':key==='verify'||key==='spring_key'||(key==='phone'&&F.table)?'keyitem':''
    const b=button(items,label,()=>use(key),cls);b.dataset.use=key
    if(!points[key])continue
    const pin=button(photo,'',()=>use(key),'pin '+cls)
    pin.title=label;pin.setAttribute('aria-label',label)
    add(pin,'span');pin.style.left=points[key][0]+'%';pin.style.top=points[key][1]+'%'
  }
  if(f!==r)button(items,'退開',()=>view(r),'move')
  else{
    if(!unavailable)button(items,'自由走動',startWalk,'move')
    button(items,'換房間',map,'move')
  }
}
new ResizeObserver(()=>{if(mode==='photo')setPhotoSize(true)}).observe($('picture'))
function setPhotoSize(center=false){
  const b=$('picture'),id=$('photo').dataset.source
  const portrait=matchMedia('(max-aspect-ratio:4/5)').matches
  const w=portrait?Math.max(b.clientWidth,Math.round(b.clientHeight*1.5)):Math.min(b.clientWidth,b.clientHeight*1.5)
  $('photo').style.width=w+'px';$('photo').style.height=w/1.5+'px'
  if(center||!portrait)b.scrollLeft=(views[id]?.focus??50)*w/100-b.clientWidth/2
}
function zone([x,y,z],front){
  if(y>.2&&y<2.8)return y>=1.5?'hall':'landing'
  if(y>=2.8){
    if(x< -1.19&&z>1.6)return 'parents'
    if(x< -1.19&&z>=-3.47)return 'mingri'
    if(x<0&&z< -3.47)return 'study'
    if(x>0&&z< -5.69)return 'laundry'
    return 'hall'
  }
  if(x< -1.18&&z>-.8&&z<3.55)return 'spring'
  if(x>1.32&&z<-.62)return 'bathroom'
  if(z< -2.29||x< -1.18&&z<-.8)return 'kitchen'
  if(z<3.56)return 'landing'
  if(x>-.84&&front[0]>-.6&&front[2]>.2||z>6&&x>-.96)return 'foyer'
  if(x< -1.59&&z<5.14&&front[2]<.26)return 'living'
  if(x>0&&front[2]<-.72)return 'landing'
  return 'dining'
}
function look(pos,front){
  const zoneId=zone(pos,front)
  enterRoom(zoneId)
  $('room').textContent=floorName(zoneId)
  $('use').textContent='近看'+rooms[zoneId]
}
function inspect(){if(mode==='walk')view(state.room)}
function toggleLamp(){
  state.lamp=!state.lamp
  $('lamp').setAttribute('aria-pressed',String(state.lamp))
  walker?.update();play('click');save()
}
$('lamp').onclick=toggleLamp
$('use').onclick=inspect
function fallback(){
  unavailable=true;walker=null
  if(mode==='walk'||mode==='photo'||mode==='modal'){
    view(state.room)
    say('3D 暫時無法使用，請點房間內的物件，從地圖移動。')
  }
}
async function startWalk(){
  if(unavailable){fallback();return}
  if(mode==='modal')back()
  if(!walker){
    say('正在載入公寓…')
    const counter=state
    loading??=roam($('world'),url,data,{flags:()=>F,lamp:()=>state.lamp,look,use:inspect,lost:fallback,
      step:h=>play(h>.01&&h<2.99?'stair2':h>=2.99?'floor_creak':'tile2',.24)}).catch(e=>{console.warn(e.message);return null})
    walker=await loading
    if(state!==counter||mode!=='photo')return
    if(!walker){fallback();return}
  }
  show('walk')
  setTimeout(()=>{$('tutorial').hidden=true},6500)
}


const documentPhotos=['newspaper','letter','photo','cloth','warning','commute','rental','breakfast','family_photo','registered_log','diary']
function read(key,revisit=false){
  const id=key==='letter'?'notice':key==='news'?'fire_report':key
  const first=!F[key]
  const [heading,text]=data.docs[id]
  const after=()=>{
    if(revisit){pauseMenu();return}
    if(key==='cloth'&&state.pending==='floor')film('floor')
    if(key==='warning'&&state.view==='dryer')view('laundry')
    if(first&&key==='news'){
      play('horror_screen_fault',.3)
      if(!reduced)$('play').animate([{filter:'brightness(.28)'},{filter:'brightness(1)'}],630)
    }
  }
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
    button(tools,'放大原件',()=>{
      const zoom=pic.classList.toggle('zoom')
      el.classList.toggle('zoomed',zoom)
      tools.lastChild.textContent=zoom?'縮小':'放大原件'
    })
  }
  const page=add(el,'div',null,'paper')
  add(page,'h3',heading)
  add(page,'p',text)
  const tools=add(el,'div',null,'docTools')
  button(tools,'放下',back)
}
function detail(path,name,after){
  const el=add(popup(name,after),'div',null,'reading full')
  const pic=add(el,'img',null,'evidence')
  pic.src=path;pic.alt=name
  pic.onclick=back
}
function messages(){
  const p=panel('訊息記錄')
  add(p,'small','明日　／　離線')
  const nav=add(p,'div',null,'files')
  const list=add(p,'div',null,'thread')
  const choose=id=>{
    list.textContent=data.threads[id].map(row=>row.date?'\n'+row.date+'\n':row.who+'　'+row.text+'\n').join('').trim()
    for(const child of nav.children)child.classList.toggle('selected',child.textContent===data.people[id])
  }
  for(const id of data.order)button(nav,data.people[id],()=>choose(id))
  choose(data.order[0]);mark('mingri_laptop')
}
function tryPuzzle(id){
  const headings={diary:'日記碎片',cctv:'十一月十九日',identity:'誰拿了信？',dates:'十一月'}
  const el=popup(headings[id])
  dispose=puzzle(id,el,{data,url,say,sound:name=>play(({tap:'click',error:'horror_screen_fault',solved:'latch',static:'horror_screen_fault'})[name]||name,.29),
    done(){
      if(id==='diary'){read('diary');return}
      if(id==='cctv'){mark('cache');back();play('horror_entry_latch');return}
      if(id==='identity'){mark('verify');back();play('three',.36);return}
      if(id==='dates'){F.solved=true;film('table')}
    }})
}
function use(key){
  if(mode!=='photo')return
  const f=state.view
  say('')
  if(Object.hasOwn(rooms,key)){go(key);return}
  switch(key){
    case 'entry':play('horror_entry_latch');play('creak',.35);view('door');break
    case 'outside':play('threshold');view('outside');break
    case 'down':play('horror_hall_steps');view('down');break
    case 'leave':
      play('horror_entry_latch');play('pulse',F.loop?.31:.59)
      if(!F.loop)play('gasp2',.28)
      mark('loop');view('foyer')
      if(!reduced)$('picture').animate([{opacity:0},{opacity:0,offset:.58},{opacity:1}],1200)
      break
    case 'upstairs':go('hall');break
    case 'shoe':case 'bell':
      if(key==='bell'&&f!=='intercom'){view('intercom');return}
      play('click')
      if(!F.bell){F.bell=true;F.shoe=true;film('shoe')}
      else play('return_knock')
      break
    case 'flashlight':
      state.lamp=true;mark(key);play('click');renderView()
      say('拿起手電筒。自由走動時可開關。')
      break
    case 'push':play('drag');mark(key);view('living');break
    case 'diary':if(F.diary)read('diary');else tryPuzzle('diary');break
    case 'tap':
      play('valve')
      if(!F.tap){F.tap=true;film('water')}else play('horror_return_drips',.3)
      break
    case 'cloth':if(!F.tap){play('water_near');say('先把水關掉。');return}read('cloth');break
    case 'monitor':
      if(!F.damaged){
        play('horror_screen_fault')
        mark('damaged')
        detail(url('props/fault.jpg'),'檔案損毀')
      }else tryPuzzle('cctv')
      break
    case 'dryer':view('dryer');break
    case 'warning':
      if(f==='laundry')view('dryer')
      read(key)
      break
    case 'mother_coat':
      play('cloth_shift')
      if(f==='laundry'||f==='dryer')view('coat')
      if(!F.mother_coat){mark('mother_coat');renderView();play('pipe_tick')}
      else if(!F.laundry_key){F.laundry_key=true;play('latch');film('wall')}
      else say('口袋空了。')
      break
    case 'box':
      if(f!=='trunk'){view('trunk');play('creak');break}
      if(!F.laundry_key){play('latch');say('上了鎖。');break}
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
      const p=panel('公用資料夾')
      add(p,'h3','玄關監視器　／　原始檔索引')
      add(p,'p','CAM 01　　玄關\n11 / 02　13:40　讀取失敗\n11 / 19　19:12　僅存三張快取\n11 / 23　21:17　最後索引\n\n原始影片讀取失敗\n快取位置　樓梯口螢幕')
      button(p,'工作申請表',()=>read('sister_desk'),'trip');break
    }
    case 'history':read('service_history');break
    case 'drawer':read('service_crosscheck');break
    case 'feet':view('feet');play('pulse',.38);break
    case 'table':
      if(F.door_echo){film('ending');break}
      if(F.table){play(F.answered?'horror_door_knocks':'phone_ring');break}
      if(!ready()){
        if(!F.chair){mark('chair');play('drag');view('chair')}
        else hint()
        break
      }
      if(F.solved)film('table');else tryPuzzle('dates')
      break
    case 'seated':case 'chair_moved':play('echo_dining',.38);view('dining');break
    case 'phone':
      if(F.door_echo){view('phone');film('ending')}
      else if(F.table&&!F.answered){view('ring');film('call')}
      else{play('receiver',.5);view('phone')}
      break
    case 'figure':
      mark('door_echo');play('return_cut',.4);view('foyer')
      if(!reduced)$('picture').animate([{opacity:0},{opacity:0,offset:.45},{opacity:1}],750)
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
  $('pause').textContent='暫停';$('sub').textContent='';$('actor').textContent=''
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
  function finish(){
    if(cinema!==c)return
    cinema=null;audio.pause()
    audio.removeAttribute('src');audio.load()
    $('still').removeAttribute('src')
    if(!replay){
      F['watched_'+key]=true
      if(key==='table')F.table=true
      if(key==='call')F.answered=true
      if(key==='ending')F.done=true
      state.pending=''
      if(['table','call'].includes(key))state.view='dining'
      save()
      if(F.done){show('end');return}
    }
    view(state.view)
    if(replay)return
    if(key==='wall')say('銅鑰匙　／　衣箱')
    if(key==='call')play('horror_door_knocks',.64)
  }
  c.finish=finish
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
      $('progress').value=c.t/duration
      let cue=tracks[0]
      for(const item of tracks){if(item.time>c.t)break;cue=item}
      if(cue!==c.last){
        if(cue.image&&c.last?.image!==cue.image)$('still').src=url('audio/'+cue.image)
        $('still').hidden=!cue.image
        $('actor').textContent=cue.name;$('sub').textContent=cue.line;c.last=cue
      }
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
$('pause').onclick=pauseMovie
async function begin(fresh){
  unlock()
  $('start').disabled=true
  const ok=await media
  $('start').disabled=false
  if(!ok){location.reload();return}
  if(fresh||F.done){state=defaultSave();F=state.flags}
  if(!state.begun)play('horror_entry_latch',.54)
  state.begun=true
  if(!views[state.view])state.view=state.room
  if(state.pending&&clips.films[state.pending]){film(state.pending);return}
  resetPosition=true
  view(state.view)
  if(innerWidth>innerHeight&&state.view===state.room&&!F.answered&&!F.table&&!unavailable)startWalk()
}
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
  if(e.repeat||e.metaKey||e.ctrlKey||e.altKey)return
  if(e.code==='Escape'){
    if(mode==='modal')back()
    else if(mode==='movie')pauseMovie()
    else if(mode==='walk')pauseMenu()
    else if(mode==='photo'){
      if(state.view!==state.room)view(state.room)
      else if(walker)startWalk()
      else pauseMenu()
    }
    return
  }
  if(mode==='modal'&&e.code==='KeyE'&&!$('content').querySelector('.mrp')){back();return}
  if(!['walk','photo'].includes(mode))return
  if(e.code==='KeyM')map()
  else if(e.code==='KeyF'&&mode==='walk')toggleLamp()
  else if(e.code==='KeyE'&&mode==='walk')inspect()
  else if(e.code==='KeyE'&&mode==='photo'&&walker)startWalk()
  else if(e.code==='KeyH')hint()
})
