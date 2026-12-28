// Chapter I — hud.intro, game.wake and game.mood. The white screen runs
// before the awakening clock. A skip shortens only the white screen.
const white=2.75, end=8.52
let stop
export function stopAwakening(){stop?.()}

function smooth(a,b,t){
  const k=Math.min(1,Math.max(0,(t-a)/(b-a)))
  return k*k*(3-2*k)
}

export function awakening({state,play,save,cancel,ready,isWalking}){
  stopAwakening()
  const scene=document.getElementById('walk'),tip=document.getElementById('tutorial')
  function layer(id){
    const element=document.createElement('div')
    element.id=id
    scene.appendChild(element)
    return element
  }
  const breath=layer('wakeBreath'),caption=layer('wakeLine'),veil=layer('awakening')
  const question=document.createElement('span')
  question.textContent='這是哪裡？'
  veil.appendChild(question)
  caption.setAttribute('role','status')
  const input=new AbortController()
  const sounds=[]
  let elapsed=Number.isFinite(state.opening)?Math.max(0,state.opening):0
  let last=performance.now(),ticket=0,awake=false
  state.opening=elapsed
  scene.classList.add('awakening','waking','before-aim')
  tip.hidden=true

  function resetClock(){last=null}
  document.addEventListener('visibilitychange',resetClock)
  function clear(){
    input.abort()
    document.removeEventListener('visibilitychange',resetClock)
    cancelAnimationFrame(ticket)
    scene.classList.remove('awakening','waking','before-aim')
    veil.remove();caption.remove();breath.remove()
    tip.hidden=true
    tip.style.removeProperty('opacity')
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
      // audio.gd attenuates one-shots another 3.5 dB. No vocal track
      // accompanies either of the two internal questions.
      sounds.push(play('threshold',.211),play('phone_ring',.299))
    }
    ready?.()
    if(signal)save()
  }

  function paint(){
    if(!awake){
      question.style.opacity=smooth(.43,.86,elapsed)
      return
    }
    const age=elapsed-white
    if(age<.88)veil.style.opacity=1-age/.88
    else if(veil.isConnected)veil.remove()
    const line=age>=.76&&age<2.6?'我……是誰？':''
    if(caption.textContent!==line)caption.textContent=line
    scene.classList.toggle('waking',age<.92)
    scene.classList.toggle('before-aim',age<2.6)
    tip.hidden=age<.92||age>=7.92
    if(!tip.hidden)tip.style.opacity=1-smooth(5.92,7.92,age)
    const fear=.57-.41*smooth(3,8.1,age)
    breath.style.opacity=fear*(.143+.024*Math.sin(7*age))
  }

  function advance(to){
    const before=elapsed
    elapsed=state.opening=to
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
