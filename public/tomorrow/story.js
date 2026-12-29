import {t,language} from './language.js?v=dbed67ff98ef01b9'
// All memories, live conversations and journal replays use the same subtitles.
// Only the explicit final action commits a choice.
export function story(book,root,{play,back,done,call}){
  const add=(parent,tag,cls,text)=>{
    const e=document.createElement(tag)
    if(cls)e.className=cls
    if(text)e.textContent=t(text)
    parent.append(e)
    return e
  }
  const reader=add(root,'article','story-reader story-call')
  reader.setAttribute('aria-label',t(book.title))
  const line=add(reader,'p','story-words')
  const actions=add(reader,'div','story-actions')
  const total=book.pages.length
  let at=call?.start??0,choice=0,voice=null,closed=false
  line.setAttribute('aria-live','polite')
  line.setAttribute('aria-atomic','true')
  // Only a live call advances itself. Wait for the actual voice to finish,
  // keeping silent or muted lines on screen long enough to read.
  let frame,elapsed=0,last=0,endedAt=null,paused=false,knocking=false
  // A single reader spans the caller and the memory that follows. Neither
  // timed playback nor keyboard shortcuts can cross the hang-up boundary.
  const connected=()=>call&&at<call.firstThought
  const canAdvance=()=>at+1<(connected()?call.firstThought:total)
  function replay(delay=0){
    if(closed)return
    voice?.stop()
    const page=book.pages[at]
    line.textContent=t(page.text)
    knocking=false
    voice=page.sound?play(page.sound,.631,false,{delay}):null
    if(!call)return
    if(paused)call.hold(false)
    paused=false
    call.pause.textContent=t('暫停')
    elapsed=0;endedAt=null;last=performance.now()
    cancelAnimationFrame(frame)
    if(canAdvance())frame=requestAnimationFrame(advance)
  }
  function advance(now){
    if(closed||paused)return
    const dt=Math.max(0,Math.min(.1,(now-last)/1000))
    last=now
    if(!document.hidden){
      elapsed+=dt
      if(knocking){
        call.fadeAtDoor?.(elapsed)
        if(elapsed>=1.8){turn(at+1);return}
      }else{
        if(voice?.waiting&&elapsed>=15)voice.stop()
        if(!voice||voice.ended)endedAt??=elapsed
        const minimum=language==='zh'?Math.max(2.2,Math.min(4.6,.9+.14*book.pages[at].text.length)):
          Math.max(2.2,Math.min(7,.9+line.textContent.length*(['en','vi'].includes(language)?.06:.125)))
        if(endedAt!==null&&elapsed>=Math.max(minimum,endedAt+.5)){
          const thought=call.bridge(at)
          if(!thought){turn(at+1);return}
          line.textContent=t(thought)
          knocking=true;elapsed=0
        }
      }
    }
    frame=requestAnimationFrame(advance)
  }
  function toggle(){
    paused=!paused
    call.hold(paused)
    call.pause.textContent=t(paused?'繼續':'暫停')
    if(paused)cancelAnimationFrame(frame)
    else if(canAdvance()){
      last=performance.now()
      frame=requestAnimationFrame(advance)
    }
  }
  function select(n){
    const buttons=actions.children
    choice=(n+buttons.length)%buttons.length
    for(const btn of buttons)btn.classList.toggle('chosen',btn===buttons[choice])
  }
  function button(label,command,click){
    const btn=add(actions,'button','',label)
    btn.type='button'
    btn.dataset.command=command
    const i=actions.children.length-1
    btn.onfocus=()=>select(i)
    btn.onpointermove=e=>{
      if(e.pointerType==='mouse'&&(e.movementX||e.movementY))select(i)
    }
    btn.onclick=click
  }
  function commit(answer){
    if(closed||at!==total-1||!(book.action||book.choices))return
    if(!call)back()
    done?.(answer)
  }
  function turn(n,hangUp=false){
    if(closed||n<0||n>=total)return
    if(hangUp){
      if(!connected())return
      voice?.stop()
      voice=null
      call.hangUp()
    }else if(call&&connected()!==(n<call.firstThought))return
    at=n
    const page=book.pages[at]
    reader.dataset.page=String(at+1)
    call?.position(at)
    actions.replaceChildren()
    if(canAdvance())button('下一段','next',()=>turn(at+1))
    if(connected())button('放下','hangup',()=>turn(call.firstThought,true))
    if(at===total-1){
      if(book.choices)book.choices.forEach((label,i)=>button(label,i?'no':'yes',()=>commit(i===0)))
      else if(book.action)button(book.action,'commit',()=>commit())
      else button('收起','close',back)
    }
    if(at>0&&at!==call?.firstThought)button('上一段','prev',()=>turn(at-1))
    if(page.sound)button('重聽','replay',()=>replay())
    if(!call&&(at+1<total||book.action||book.choices))button('收起','close',back)
    select(0)
    root.scrollTop=0
    if(!call)play('click',.20)
    replay(hangUp ? .35 : 0)
  }
  function key(event){
    if(closed||event.ctrlKey||event.altKey||event.metaKey||event.isComposing)return
    let cmd
    switch(event.code){
      case 'ArrowLeft':case 'Backspace':cmd=()=>turn(at-1);break
      case 'ArrowRight':cmd=()=>turn(at+1);break
      case 'KeyW':case 'ArrowUp':case 'KeyA':cmd=()=>select(choice-1);break
      case 'KeyS':case 'ArrowDown':case 'KeyD':cmd=()=>select(choice+1);break
      case 'KeyR':cmd=replay;break
      case 'Space':case 'Enter':case 'NumpadEnter':
        if(event.target.closest?.('header button'))return
        // Fall through to the currently selected action.
      case 'KeyE':cmd=paused?toggle:()=>actions.children[choice].click();break
      case 'Escape':cmd=call?toggle:back;break
      default:return
    }
    event.preventDefault()
    event.stopImmediatePropagation()
    if(!event.repeat)cmd()
  }
  const backLabel=call?.pause.textContent
  if(call)call.pause.onclick=toggle
  turn(at)
  window.addEventListener('keydown',key,true)
  return ()=>{
    closed=true
    if(call){
      cancelAnimationFrame(frame)
      if(paused)call.hold(false)
      call.pause.textContent=backLabel
      call.pause.onclick=back
    }
    voice?.stop()
    window.removeEventListener('keydown',key,true)
  }
}
