const TikSort=(()=>{
 const eligible=p=>p.a==='TikTok'&&p.c==='Other'&&!p.edited&&!!p.u
 function topic(text){
 const s=text.replace(/([a-z])([A-Z])/g,'$1 $2').replace(/[_#]/g,' ')
 const c=classify(s)
 if(c!=='Other')return c
 for(const [category,pattern] of [
 ['Food',/meal prep|ingredients?|protein snacks?|smoothie|baking|air fryer|protein bowl|dumpling|biryani|curry|tiramisu|macros|easy meals/i],
 ['Fitness',/gym|squats?|leg day|push day|abs routine|cardio|lifting|treadmill/i],
 ['Beauty',/concealer|blush|mascara|foundation routine|curl routine|sephora|eyeliner/i],
 ['Travel',/road trip|things to do in|weekend getaway|national park|walking tour|camping/i],
 ['Style',/ootd|clothing haul|sneakers|styling tips|lookbook/i],
 ['Jobs',/linkedin|recruiter|jobsearch|jobhunt|jobapplication|cover letter|salary negotiation/i],
 ['Education',/coding|leetcode|exam prep|programming|flashcards|college|calculus/i],
 ['Lifestyle',/apartment|room tour|cleaning routine|day in my life|morning routine/i]
 ])if(pattern.test(s))return category
 return 'Other'
 }
 function apply(p,text='',creator=''){
 if(!eligible(p))return false
 if(text){
 p.caption=text.slice(0,420)
 p.t=displayTitle(text).slice(0,95)
 }
 if(creator)p.creator=creator.slice(0,60)
 const c=topic([p.caption,p.t,p.tags,p.note,p.creator].filter(Boolean).join(' '))
 if(c==='Other')return false
 p.c=c
 return true
 }
 function local(posts){for(const p of posts){
 if(p.edited||p.demo)continue
 const intent=specialTopic([p.t,p.caption,p.tags].join(' '))
 if(intent&&cats.includes(p.c))p.c=intent
 else if(eligible(p))apply(p)
 }}
 function matchPage(html,posts){
 const byID=new Map(posts.filter(eligible).map(p=>[postId(p),p]))
 const updates=new Map()
 // Treat saved HTML as text. Never mount its elements or request its resources.
 for(const a of html.matchAll(/<a\b[^>]*?\shref\s*=\s*["'](?:https?:\/\/(?:www\.)?tiktok\.com)?(\/@([\w.-]+)\/(?:video|photo)\/(\d+))(?=[/?#'"])[^>]*>[\s\S]*?<\/a>/gi)){
 const p=byID.get('tt:'+a[3])
 if(!p)continue
 const desc=Array.from(a[0].matchAll(/\s(?:alt|title|aria-label)\s*=\s*(["'])([\s\S]*?)\1/gi),m=>cleanText(m[2])).filter(t=>t&&!/^(?:video|play|photo|thumbnail|watch video|open video)$/i.test(t)).sort((x,y)=>y.length-x.length)[0]
 if(!updates.has(p)||desc)updates.set(p,{url:'https://www.tiktok.com'+a[1],creator:a[2],desc})
 }
 let sorted=0,captions=0
 for(const [p,x] of updates){
 p.u=x.url;delete p.ttTried
 if(x.desc)captions++
 if(apply(p,x.desc||'',x.creator))sorted++
 }
 return updates.size+' matching saves · '+captions+' captions · '+sorted+' categorized. '+(!updates.size?'Check that the saved page contains loaded Favorites.':'')
 }
 async function lookup(p,signal){
 const id=postId(p).match(/^tt:(\d+)$/)?.[1]
 if(!id)return {error:'No video ID'}
 const real=/^https:\/\/(?:www\.)?tiktok\.com\/@[\w.-]+\/(video|photo)\/\d+/.test(p.u)
 const urls=real?[p.u.split(/[?#]/)[0]]:['https://www.tiktok.com/share/video/'+id+'/','https://www.tiktok.com/v/'+id+'.html']
 let error='Empty caption'
 for(const url of urls){
 const response=await fetch('https://www.tiktok.com/oembed?url='+encodeURIComponent(url),{signal,credentials:'omit',referrerPolicy:'no-referrer',redirect:'error'})
 if(response.status===429||response.status===403)throw Error('TikTok returned '+response.status+'. Lookup paused. Try again later.')
 if(!response.ok){error='HTTP '+response.status;if(response.status>=500)throw Error('TikTok returned '+response.status+'. Try again later.');continue}
 const info=await response.json()
 if(typeof info.title==='string'&&info.title.trim())return {text:info.title.trim(),creator:String(info.author_url||'').match(/\/@([\w.-]+)/)?.[1]||''}
 error='No caption'+(info.error_code?' (TikTok '+String(info.error_code).slice(0,10)+')':'')
 }
 return {error}
 }
 return {eligible,apply,local,lookup,topic,matchPage}
})()
