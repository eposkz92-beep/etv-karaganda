// Loaded by the published index only. Keep auth, filters and offline journal intact.
;(()=>{
 const installed=Number(new URL(document.currentScript.src).searchParams.get('v'))
 if(!installed)return
 const url=new URL(location.href)
 const attempted=Number(url.searchParams.get('etvBuild'))
 if(url.searchParams.has('etvBuild')){
  url.searchParams.delete('etvBuild')
  history.replaceState(history.state,'',url)
 }
 let pending=0,checking=false,lastCheck=0,lastAction=0,reloading=false
 function apply(){
  if(!pending||reloading||document.hidden||Date.now()-lastAction<5000)return
  if(document.querySelector('dialog[open],#theater:not([hidden]),#profile:not([hidden])'))return
  if(document.activeElement?.matches('input,textarea,select,[contenteditable]'))return
  const target=new URL(location.href)
  target.searchParams.set('etvBuild',pending)
  reloading=true
  location.replace(target)
 }
 async function check(){
  if(document.hidden||checking||reloading)return
  if(pending)return apply()
  const now=Date.now()
  if(now-lastCheck<10000)return
  lastCheck=now
  checking=true
  try{
   const response=await fetch('version.json?t='+now,{cache:'no-store',signal:AbortSignal.timeout(8000)})
   if(!response.ok)return
   const {version}=await response.json()
   if(Number.isSafeInteger(version)&&version>installed&&version!==attempted){
    pending=version
    apply()
   }
  }catch{/* Retry on the next check. */}finally{checking=false}
 }
 for(const event of ['keydown','pointerdown','scroll','input']){
  document.addEventListener(event,()=>{lastAction=Date.now()},{passive:true,capture:true})
 }
 document.addEventListener('visibilitychange',check)
 window.addEventListener('pageshow',check)
 window.addEventListener('online',check)
 setInterval(check,60000)
 setInterval(apply,5000)
})()
