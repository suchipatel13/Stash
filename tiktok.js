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
 function local(posts){for(const p of posts)if(eligible(p))apply(p)}
 async function lookup(p,signal){
 const id=postId(p).match(/^tt:(\d+)$/)?.[1]
 if(!id)return null
 const url=/^https:\/\/(?:www\.)?tiktok\.com\/@[\w.-]+\/(video|photo)\/\d+/.test(p.u)?p.u.split(/[?#]/)[0]:'https://www.tiktok.com/@_/video/'+id
 const response=await fetch('https://www.tiktok.com/oembed?url='+encodeURIComponent(url),{signal,credentials:'omit',referrerPolicy:'no-referrer',redirect:'error'})
 if(response.status===429||response.status===403)throw Error('TikTok paused or denied lookups. Try again later.')
 if(!response.ok)return null
 const info=await response.json()
 if(typeof info.title!=='string'||!info.title.trim())return null
 return {text:info.title.trim(),creator:String(info.author_url||'').match(/\/@([\w.-]+)/)?.[1]||''}
 }
 return {eligible,apply,local,lookup,topic}
})()
