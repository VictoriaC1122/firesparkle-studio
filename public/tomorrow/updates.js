import {t} from './language.js?v=dbed67ff98ef01b9'
// The page may outlive several deployments. Compare against the running
// script, never the query in a bookmark or a shared link.
const current='dbed67ff98ef01b9'
const build=Number('189')
const byId=id=>document.getElementById(id)
const dialog=byId('update-dialog')
const apply=byId('update-apply'),later=byId('update-later'),error=byId('update-error')

async function fetchFresh(path){
  const controller=new AbortController()
  const timer=setTimeout(()=>controller.abort(),12000)
  try{
    const response=await fetch(path,{cache:'no-store',mode:'same-origin',redirect:'error',signal:controller.signal})
    if(!response.ok)throw Error('Update unavailable')
    return await response.text()
  }finally{clearTimeout(timer)}
}

export function watchUpdates({surface,pause,resume,hasProgress,checkpoint}){
  let latest=null,dismissed='',checking=false,applying=false,returnToGame=false,retry=0
  function offer(manual=false){
    clearTimeout(retry)
    if(!latest||dialog.open||document.hidden||applying)return
    byId('update-home').hidden=false
    const review=byId('update-review')
    if(review)review.hidden=false
    if(!manual&&dismissed===latest.stamp)return
    const location=surface()
    if(!location){
      // Leave puzzles, conversations, transitions and their callbacks intact.
      retry=setTimeout(()=>offer(manual),1000)
      return
    }
    returnToGame=location==='walk'
    if(returnToGame)pause()
    error.hidden=true
    byId('update-version').textContent=t('明日　／　v')+latest.version+'　#'+latest.build
    byId('update-info').textContent=t(hasProgress()?
      '更新前會先儲存進度。重新整理後，按「繼續遊戲」就能接著玩。':
      '重新整理即可使用新版。也可以稍後再更新。')
    apply.textContent=t(hasProgress()?'儲存並重新整理':'重新整理')
    dialog.showModal()
  }
  function close(){
    if(applying)return
    dismissed=latest.stamp
    dialog.close()
    if(returnToGame)resume()
    returnToGame=false
  }
  later.onclick=close
  dialog.oncancel=event=>{event.preventDefault();close()}
  byId('update-home').onclick=()=>offer(true)
  function fail(message){
    error.textContent=t(message)
    error.hidden=false
    apply.disabled=later.disabled=applying=false
  }
  apply.onclick=async()=>{
    if(applying||!latest)return
    apply.disabled=later.disabled=applying=true
    error.hidden=true
    const next=new URL(window.location.href)
    next.searchParams.set('v',latest.stamp)
    try{
      // The manifest may have arrived at the CDN before the entry page.
      // Don't leave a playable tab for a stale or unavailable document.
      const html=await fetchFresh(next)
      if(!html.includes('src="game.js?v='+latest.stamp+'"'))throw Error('Old entry page')
      if(document.hidden||!surface())return fail('現在無法更新，請稍後再試。')
      const issue=checkpoint()
      if(issue)return fail(issue)
      window.location.replace(next.href)
    }catch{
      fail('暫時無法載入新版，請稍後再試。你可以留在這裡繼續玩。')
    }
  }
  async function check(){
    if(checking||document.hidden||dialog.open||applying)return
    checking=true
    try{
      const data=JSON.parse(await fetchFresh('version.json?check='+Date.now()))
      if(!Number.isSafeInteger(data?.build)||data.build<build||
        typeof data.stamp!=='string'||!/^[0-9a-f]{16}$/.test(data.stamp)||
        typeof data.version!=='string'||!/^\d+\.\d+\.\d+$/.test(data.version))return
      if(data.stamp===current){
        latest=null
        byId('update-home').hidden=true
        const review=byId('update-review')
        if(review)review.hidden=true
      }else latest=data
    }catch{
      // A failed version check must not disturb a running game.
    }finally{
      checking=false
      offer()
    }
  }
  window.addEventListener('online',check)
  window.addEventListener('pageshow',e=>{if(e.persisted)check()})
  document.addEventListener('visibilitychange',check)
  setInterval(check,120000)
  check()
  return {
    addReview(panel){
      const button=document.createElement('button')
      button.id='update-review'
      button.textContent=t('更新遊戲')
      button.hidden=!latest
      button.onclick=()=>offer(true)
      panel.append(button)
    }
  }
}
