import {t} from './language.js?v=dbed67ff98ef01b9'
// Chapter I — hud.intro, game.wake and game.mood. The white screen runs
// before the awakening clock. A skip shortens only the white screen.
const thoughts=['這是哪裡？','我叫什麼名字？','……什麼都想不起來。']
const beat=2.75, white=beat*thoughts.length, end=8.52
// Saved games and the house clock use 2.75 for the moment the room appears.
// Stretch only the white sequence, preserving every post-wake timestamp.
const fromSave=t=>t<beat?t*thoughts.length:white+(t-beat)
const toSave=t=>t<white?t/thoughts.length:beat+(t-white)
let stop
export function stopAwakening(){stop?.()}

function smooth(a,b,t){
  const k=Math.min(1,Math.max(0,(t-a)/(b-a)))
  return k*k*(3-2*k)
}

export function awakening({state,play,save,cancel,ready,isWalking}){
  stopAwakening()
  const scene=document.getElementById('walk')
  function layer(id){
    const element=document.createElement('div')
    element.id=id
    scene.appendChild(element)
    return element
  }
  const breath=layer('wakeBreath'),caption=layer('wakeLine'),veil=layer('awakening')
  const question=document.createElement('span')
  question.setAttribute('role','status')
  veil.appendChild(question)
  caption.setAttribute('role','status')
  const input=new AbortController()
  const sounds=[]
  let elapsed=fromSave(Number.isFinite(state.opening)?Math.max(0,state.opening):0)
  let last=performance.now(),ticket=0,awake=false
  state.opening=toSave(elapsed)
  scene.classList.add('awakening','waking','before-aim')

  function resetClock(){last=null}
  document.addEventListener('visibilitychange',resetClock)
  function clear(){
    input.abort()
    document.removeEventListener('visibilitychange',resetClock)
    cancelAnimationFrame(ticket)
    scene.classList.remove('awakening','waking','before-aim')
    veil.remove();caption.remove();breath.remove()
    for(const sound of sounds)sound?.stop()
    stop=null
  }
  stop=clear

  function wake(signal){
    awake=true
    input.abort()
    question.remove()
    veil.style.pointerEvents='none'
    if(signal){
      // audio.gd attenuates one-shots another 3.5 dB. The thoughts are silent.
      sounds.push(play('threshold',.211))
    }
    ready?.()
    if(signal)save()
  }

  function paint(){
    if(!awake){
      const index=Math.floor(elapsed/beat),age=elapsed-index*beat
      if(question.textContent!==t(thoughts[index]))question.textContent=t(thoughts[index])
      const start=index===0 ? .43 : 0
      question.style.opacity=smooth(start,start+.43,age)*(1-smooth(beat-.36,beat,age))
      return
    }
    const age=elapsed-white
    if(age<.88)veil.style.opacity=1-age/.88
    else if(veil.isConnected)veil.remove()
    const line=age>=.76&&age<2.6?t('我……是誰？'):''
    if(caption.textContent!==line)caption.textContent=line
    scene.classList.toggle('waking',age<.92)
    scene.classList.toggle('before-aim',age<2.6)
    const fear=.57-.41*smooth(3,8.1,age)
    breath.style.opacity=fear*(.143+.024*Math.sin(7*age))
  }

  function advance(to){
    const before=elapsed
    elapsed=to
    state.opening=toSave(to)
    if(!awake&&elapsed>=white)wake(true)
    if(before<white+3.13&&elapsed>=white+3.13){
      sounds.push(play('horror_entry_latch',.299))
      save()
    }
    if(elapsed>=white+end){
      clear()
      delete state.opening
      save()
    }else paint()
  }
  function frame(now){
    ticket=requestAnimationFrame(frame)
    // A menu, document or hidden tab must not count as time in the foyer.
    if(document.hidden||!isWalking()){last=null;return}
    if(last!==null)advance(elapsed+Math.max(0,now-last)/1000)
    last=now
  }
  if(elapsed>=white)wake(false)
  paint()
  ticket=requestAnimationFrame(frame)
  if(awake)return

  // Pointer lock may already be held on the canvas beneath the white page.
  // Consume the wake-up click so it cannot also operate the front door.
  function block(event){
    if(!isWalking()||event.metaKey||event.ctrlKey||event.altKey)return
    const key=event.type==='keydown'&&!event.repeat
    if(key&&event.code==='Escape'){
      state.opening=0
      clear();save();cancel()
    }else if(elapsed>.42&&(key||(event.type==='pointerdown'&&event.button===0))){
      advance(white)
      last=performance.now()
      if(key&&/^(Key[WASD]|Arrow(Left|Right|Up|Down))$/.test(event.code))return
    }
    if(event.cancelable)event.preventDefault()
    event.stopImmediatePropagation()
  }
  for(const type of ['keydown','pointerdown','pointermove','mousedown','mousemove','click']){
    window.addEventListener(type,block,{capture:true,signal:input.signal})
  }
}
