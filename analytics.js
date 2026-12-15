// Only public project identifiers belong here. Never add a personal API key.
const Metrics=(()=>{
 const token='phc_sgKnVHvq7apVdbG9G5pSzRQjWxuynnR2s4ABy4EQ8Qjc', region='us'
 const configured=/^phc_[a-zA-Z0-9_-]{20,}$/.test(token)&&['us','eu'].includes(region)
 const pref='stash.metrics.v1'
 const enabled=()=>configured&&localStorage.getItem(pref)==='yes'
 const choice=yes=>{
  if(!configured)return
  localStorage.setItem(pref,yes?'yes':'no')
  if(!yes){localStorage.removeItem(pref+'.id');sessionStorage.removeItem(pref+'.session')}
 }
 function id(store,key){
  const name=pref+'.'+key
  if(!store.getItem(name))store.setItem(name,crypto.randomUUID())
  return store.getItem(name)
 }
 const events=new Set('landing_viewed library_opened import_started import_previewed import_completed import_failed search_performed search_result_opened feature_used category_changed sorting_summary'.split(' '))
 const fields={
  source:['TikTok','Instagram'],outcome:['empty','invalid','storage','unchanged','saved','paused','finished','blocked'],
  feature:['Home','My Saves','Collections','Explore Map','Favorites','Settings','Bookmarks','Recently viewed','bookmark','favorite','play','open','Plans','filter'],
  mode:['demo','library','landing']
 }
 const numbers=['count','duplicates','elapsed_ms','categorized','checked','total']
 function send(event,values={}){
  try{
   if(!enabled()||!events.has(event))return
   const properties={distinct_id:id(localStorage,'id'),session_id:id(sessionStorage,'session'),$process_person_profile:false,$geoip_disable:true,$ip:null,mode:key?'library':data?'demo':'landing'}
   for(const [k,allowed] of Object.entries(fields))if(allowed.includes(values[k]))properties[k]=values[k]
   for(const k of numbers)if(Number.isSafeInteger(values[k])&&values[k]>=0)properties[k]=values[k]
   for(const k of ['attempt_id','search_id'])if(typeof values[k]==='string'&&/^[a-f0-9-]{36}$/.test(values[k]))properties[k]=values[k]
   fetch('https://'+region+'.i.posthog.com/i/v0/e/',{method:'POST',credentials:'omit',referrerPolicy:'no-referrer',keepalive:true,headers:{'Content-Type':'text/plain;charset=UTF-8'},body:JSON.stringify({api_key:token,event,distinct_id:properties.distinct_id,properties,timestamp:new Date().toISOString()})}).catch(()=>{})
  }catch{}
 }
 return {send,choice,enabled,configured}
})()
