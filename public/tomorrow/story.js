// After the tap stops there is only the voice and its words. Tapping
// anywhere dismisses this memory, both here and in the journal.
function hush(root,page,play,back){
  const white=document.createElement('article')
  white.className='story-reader story-hush'
  white.dataset.page='1'
  white.tabIndex=0
  white.setAttribute('role','button')
  white.setAttribute('aria-keyshortcuts','Enter Space E Escape R')
  const text=document.createElement('p')
  text.className='story-words'
  text.textContent=page.text
  white.append(text)
  root.append(white)
  white.focus({preventScroll:true})
  let voice
  function replay(){
    voice?.stop()
    voice=play(page.sound,.631)
  }
  function key(e){
    if(e.metaKey||e.altKey||e.ctrlKey||e.isComposing)return
    if(!['KeyR','KeyE','Enter','NumpadEnter','Space','Escape'].includes(e.code))return
    e.preventDefault()
    e.stopImmediatePropagation()
    if(!e.repeat)(e.code==='KeyR'?replay:back)()
  }
  replay()
  white.onclick=back
  window.addEventListener('keydown',key,true)
  return ()=>{
    voice?.stop()
    window.removeEventListener('keydown',key,true)
  }
}

// Chapter 1 uses the same hand-turned pages and explicit final action as
// object_reader.gd. Closing a book never commits even on its last page.
export function story(book,root,{play,url,back,done}){
  if(book.pages.length===1&&book.pages[0].sound==='hush')return hush(root,book.pages[0],play,back)
  const add=(parent,tag,cls,text)=>{
    const e=document.createElement(tag)
    if(cls)e.className=cls
    if(text)e.textContent=text
    parent.append(e)
    return e
  }
  const paper=!['voice','phone','pc'].includes(book.kind)
  const reader=add(root,'article','story-reader '+(paper?'story-paper':'story-voice'))
  const sheet=add(reader,'div','story-sheet')
  const heading=add(sheet,'div','story-heading')
  add(heading,'h2','',book.title)
  const number=add(heading,'span')
  const body=add(sheet,'div','story-body')
  const photo=add(body,'div','story-photo')
  const line=add(body,'p','story-words')
  const actions=add(reader,'div','story-actions')
  const pad=i=>String(i).padStart(2,'0')
  const total=book.pages.length
  const src=page=>url('audio/'+page.image)
  let at=0,choice=0,voice=null,closed=false
  sheet.setAttribute('aria-live','polite')
  sheet.setAttribute('aria-atomic','true')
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
    number.textContent=pad(at+1)+'　/　'+pad(total)
    line.textContent=page.text
    const image=new Image()
    image.alt=''
    image.src=src(page)
    photo.replaceChildren(image)
    if(at+1<total)new Image().src=src(book.pages[at+1])
    actions.replaceChildren()
    if(at+1<total)button('下一頁','next',()=>turn(at+1))
    else if(book.choices)book.choices.forEach((label,i)=>button(label,i?'no':'yes',()=>commit(i===0)))
    else if(book.action)button(book.action,'commit',()=>commit())
    else button('收起','close',back)
    if(at>0)button('上一頁','prev',()=>turn(at-1))
    if(page.sound)button('重聽','replay',replay)
    if(at+1<total||book.action||book.choices)button('收起','close',back)
    select(0)
    root.scrollTop=0
    play(paper?'paper':'click',.20)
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
