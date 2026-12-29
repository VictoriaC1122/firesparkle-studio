// All memories, live conversations and journal replays use the same subtitles.
// Only the explicit final action commits a choice.
export function story(book,root,{play,back,done}){
  const add=(parent,tag,cls,text)=>{
    const e=document.createElement(tag)
    if(cls)e.className=cls
    if(text)e.textContent=text
    parent.append(e)
    return e
  }
  const reader=add(root,'article','story-reader story-call')
  reader.setAttribute('aria-label',book.title)
  const line=add(reader,'p','story-words')
  const actions=add(reader,'div','story-actions')
  const total=book.pages.length
  let at=0,choice=0,voice=null,closed=false
  line.setAttribute('aria-live','polite')
  line.setAttribute('aria-atomic','true')
  function replay(){
    voice?.stop()
    const id=book.pages[at].sound
    voice=id?play(id,.631):null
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
    back()
    done?.(answer)
  }
  function turn(n){
    if(closed||n<0||n>=total)return
    at=n
    const page=book.pages[at]
    reader.dataset.page=String(at+1)
    line.textContent=page.text
    actions.replaceChildren()
    if(at+1<total)button('下一段','next',()=>turn(at+1))
    else if(book.choices)book.choices.forEach((label,i)=>button(label,i?'no':'yes',()=>commit(i===0)))
    else if(book.action)button(book.action,'commit',()=>commit())
    else button('收起','close',back)
    if(at>0)button('上一段','prev',()=>turn(at-1))
    if(page.sound)button('重聽','replay',replay)
    if(at+1<total||book.action||book.choices)button('收起','close',back)
    select(0)
    root.scrollTop=0
    play('click',.20)
    replay()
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
      case 'KeyE':cmd=()=>actions.children[choice].click();break
      case 'Escape':cmd=back;break
      default:return
    }
    event.preventDefault()
    event.stopImmediatePropagation()
    if(!event.repeat)cmd()
  }
  turn(0)
  window.addEventListener('keydown',key,true)
  return ()=>{
    closed=true
    voice?.stop()
    window.removeEventListener('keydown',key,true)
  }
}
