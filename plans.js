const Plans=(()=>{
 const defs=[
 ['🍝','Recipes','Ingredients, prep time & grocery list','Food'],
 ['📍','Restaurant map','Find saved places on a map','Restaurants'],
 ['✈️','Trip planner','Build a day-by-day itinerary','Travel'],
 ['💄','Beauty routines','Sort products by time of day','Beauty','Skincare','Nails'],
 ['💐','Wedding boards','Collect outfits, decor & venues','Weddings'],
 ['💼','Career tracker','Keep resources and application links','Jobs'],
 ['📚','Study collections','Group study notes and summaries','Education'],
 ['👗','Outfit boards','Group looks by occasion','Style','Fashion'],
 ['🏋️','Workouts','Filter by muscle group & equipment','Fitness']]
 const samples=[
 [1,1,'Tomato basil toast','Ingredients: bread, cherry tomatoes, basil, olive oil. Prep time: 10 minutes.','🍅'],
 [0,11,'Ferry Building cafés','Ferry Building, San Francisco, CA','☕'],
 [1,11,'Pike Place Market','Pike Place Market, Seattle, WA','🥐'],
 [1,2,'Pearl bridal manicure','Pearl polish · nail art','💅'],
 [1,6,'Courtyard wedding venue','Outdoor reception · venue','🏛️'],
 [0,6,'Candlelit tables','Floral decor · centerpieces','🕯️'],
 [0,8,'Linen summer outfit','Weekend · linen shirt and trousers','👚'],
 [1,8,'Tailored blazer','Work · neutral office outfit','🧥'],
 [1,12,'Dumbbell squats','Quads · glutes · 3 sets','🏋️'],
 [0,12,'Core circuit','Abs · bodyweight · planks','🧘'],
 [1,3,'Evening skin routine','Products: gentle cleanser, peptide serum, moisturizer.','🌙'],
 [0,4,'Python dictionaries','Python · Store key-value pairs for quick lookups.','📖']]
 const unique=a=>[...new Map(a.filter(Boolean).map(x=>[x.trim().toLowerCase(),x.trim()])).values()]
 const txt=p=>[p.t,p.tags,p.caption].filter(Boolean).join(' · ')
 const items=s=>unique((s||'').split(/[,;\n·]+/).map(s=>s.trim()))
 const summary=s=>s.replace(/https?:\S+|#\S+/g,'').split(/(?<=[.!?])\s+/).slice(0,2).join(' ').slice(0,310).trim()
 const matchAll=(s,re)=>unique(Array.from(s.matchAll(re),m=>m[0]))
 const places=/restaurant|brunch spot|foodie|[📍]|café|cafe|eatery|dining|tasting menu|food tour|best .{0,24} in |ramen spot|san mateo|bayareaeats|bakery|coffee shop|bistro/i
 function restaurant(p){return p.c==='Restaurants'||p.c==='Food'&&places.test(txt(p))}
 function meal(p){return p.c==='Food'&&(!restaurant(p)||/recipe|ingredients|homemade|meal prep/i.test(txt(p)))}
 function eligible(p,n){return n===0?meal(p):n===1?restaurant(p):defs[n].slice(3).includes(p.c)||n===8&&/workout|squats|strength training|deadlift/i.test(txt(p))}
 function ingredients(s){
 const explicit=s.match(/ingredients?\s*[:：]\s*([^.!#]{2,450})/i)
 if(explicit)return items(explicit[1]).join(', ')
 return matchAll(s,/\b(?:(?:\d+(?:[./]\d+)?\s*(?:g|gm|kg|ml|cups?|tsp|tbsp|oz|grams?)\s+(?:of )?)?(?:cottage cheese|cream cheese|greek yogurt|chicken(?: breast| thigh)?|garlic(?: paste)?|ginger|chilli powder|chili powder|cumin(?: powder)?|garam masala|turmeric|paprika|salt|pepper|sugar|all.purpose flour|flour|milk|baking powder|baking soda|brown sugar|maple syrup|cocoa(?: powder)?|chocolate chips|chocolate|butter|eggs?|olive oil|coconut oil|oil|lemon juice|lemon|lime|onions?|tomato(?:es)?(?: paste)?|cream|rice|penne|pasta|noodles|vodka|parmesan|cheese|spinach|mushrooms?|tortillas?|bread|avocado|carrots?|cilantro|basil|banana|mango|oats|yogurt|pancetta|ricotta|honey|vanilla(?: extract)?|paneer))\b/gi).join(', ')
 }
 function products(s){
 const named=s.match(/products?\s*:\s*([^.!#]{2,300})/i)
 if(named)return named[1]
 const lines=s.split(/[•\n|]/).map(v=>v.trim()).filter(x=>x.length<115&&/^@/.test(x)&&/mask|cream|lip|serum|gel|brow|mascara|balm|powder|blush|cleanser|liner|gloss|spray|spf|sunscreen/i.test(x))
 return lines.length?lines.join(', '):matchAll(s,/\b(?:[\w-]+ ){0,2}(?:cleanser|serum|hair mask|moisturizer|toner|sunscreen|spf\s*\d*|lipstick|mascara|polish|conditioner|shampoo|blush|foundation)\b/gi).join(', ')
 }
 function address(p){
 const s=p.caption||p.tags||p.t
 const street=s.match(/\b\d{1,6}\s+[\w.' -]{1,45}?\s(?:street|st|ave(?:nue)?|blvd|boulevard|way|road|rd|drive|dr|plaza|lane|ln|hwy|highway)\b(?:\s*#\s*[\w-]+)?(?:,\s*[a-z ]{2,24})?(?:, [A-Z]{2})?/i)
 return street?.[0]||s.match(/📍\s*([^#📍\n·|]{3,75})/u)?.[1]?.split(/Featured|\s[-–]\s/)[0]|| (p.c==='Restaurants'?p.tags||p.t:'')
 }
 function infer(p,n){
 const s=txt(p),v=p.plan?.[n]
 if(v)return v
 let group='',detail='',extra=''
 switch(n){
 case 0:detail=ingredients(s);extra=s.match(/\b(?:prep(?:aration)?(?: time)?|takes? .{0,4}to prep)\s*[:\-]?\s*(\d+\s*(?:hours?|hrs?|minutes?|mins?))/i)?.[1]||'';break
 case 1:detail=address(p);break
 case 2:detail=p.t;extra=p.tags||'';break
 case 3:group=/evening|night|\bpm\b/i.test(s)?'Evening':/morning|spf|\bam\b/i.test(s)?'Morning':'Anytime';detail=products(s);break
 case 4:group=/venue|courtyard|banquet/i.test(s)?'Venues':/decor|floral|centerpiece|tablescape/i.test(s)?'Decor':/hair|makeup|glam/i.test(s)?'Hair & makeup':/outfit|dress|saree|lehenga|suit|gown/i.test(s)?'Outfits':'Inspiration';break
 case 5:group=/hiring|apply|job opening|vacancy/i.test(s)?'To apply':/interview/i.test(s)?'Interview prep':'Resources';detail=(p.caption||p.tags||'').match(/https?:\/\/[^\s<>"']+/)?.[0]?.replace(/[.,)]+$/,'')||'';break
 case 6:group=s.match(/python|javascript|math|biology|design|finance|marketing|java|history|science|coding/i)?.[0]||'Study skills';detail=summary(p.caption||p.tags||p.t);break
 case 7:group=/work|office|blazer/i.test(s)?'Work':/wedding|formal|party|gown/i.test(s)?'Occasion':/summer|beach|vacation/i.test(s)?'Summer':'Everyday';break
 case 8:group=matchAll(s,/\b(?:quads?|glutes?|abs|core|chest|shoulders?|arms?|back|hamstrings?|biceps|triceps|legs?|full body|upper body|lower body)\b/gi).join(', ')||(/squat|lunge/i.test(s)?'Legs':/plank/i.test(s)?'Core':'Unsorted');detail=matchAll(s,/\b(?:dumbbells?|bodyweight|barbells?|bands?|kettlebells?|cables?|bench|machine|no equipment|mat)\b/gi).join(', ');break
 }
 return {group,detail,extra}
 }
 let n=-1,rows=[],mapIndex=-1
 const click=(label,fn,cls='')=>`<button class="${cls}" onclick="Plans.${fn}">${esc(label)}</button>`
 const ext=(u,label)=>/^https?:\/\//i.test(u||'')?`<a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${label} ↗</a>`:''
 function persist(){if(key)save().catch(()=>alert('Browser storage full. Changes could not be saved.'))}
 function open(which=-1,reset=true){
 if(reset){window.scrollTo(0,0);mapIndex=-1}
 n=which
 mediaObserver?.disconnect()
 page.innerHTML=`<nav class=top><strong>Stash</strong><button onclick="home()">← Back to saves</button></nav><div id=plans></div>`
 const root=$('#plans')
 if(n<0){
 root.innerHTML=`<h1>Plans</h1><p>Turn your saves into lists, boards and day plans. ${key?'Changes stay in this browser.':'Demo changes reset when you leave.'}</p><div class=planGrid>${defs.map(([icon,title,hint],i)=>`<button onclick="Plans.open(${i})"><span style="background:${colors[[1,11,0,7,6,5,4,8,12][i]]}">${icon}</span><strong>${title} →</strong><small>${hint}</small><em>${data.posts.filter(p=>eligible(p,i)).length} saves</em></button>`).join('')}</div>`
 return
 }
 rows=data.posts.map((p,i)=>({p,i,...infer(p,n)})).filter(o=>eligible(o.p,n)||o.p.plan?.[n])
 const [icon,title,hint]=defs[n]
 root.innerHTML=click('← All plans','open()','backHome')+`<h1>${title}</h1><p>${hint}. Suggestions come from saved text. Review and edit them as needed.</p><div id=controls></div><div id=results></div>`
 if(!rows.length){$('#results').innerHTML='<p>No matching posts yet. Edit a save’s category or add a post to this plan.</p>'}
 $('#controls').innerHTML=click('＋ Choose a saved post','choose()')+'<div id=extras></div>'
 if((n===4||n===7)&&rows.some(o=>playerURL(o.p.u)))$('#controls').insertAdjacentHTML('afterbegin',click(showMedia?'Hide previews':'Load platform previews','toggleMedia()')+'<small>Loading previews contacts the original social platform.</small>')
 if(n===0)groceries()
 if(n===1)map()
 if(n===2)trip()
 if(n===8)filters()
 if(n!==1&&n!==2&&rows.length)cards()
 }
 function choose(){
 box.innerHTML='<nav><h2>Choose a save</h2><button onclick="box.close()">Close</button></nav><input type=search placeholder="Filter your saves" aria-label="Filter your saves"><div id=choices></div>'
 const input=box.querySelector('input')
 input.oninput=()=>{$('#choices').innerHTML=data.posts.map((p,i)=>!rows.some(r=>r.i===i)&&txt(p).toLowerCase().includes(input.value.toLowerCase())?click(p.t,'edit('+i+')'):'').join('')||'<p>No more matching saves.</p>'}
 input.oninput();box.showModal()
 }
 function cards(list=rows){
 const groups=Map.groupBy?Map.groupBy(list,r=>r.group||''):list.reduce((m,r)=>m.set(r.group||'',[...(m.get(r.group||'')||[]),r]),new Map())
 $('#results').innerHTML=[...groups].sort(([a],[b])=>n===3?['Morning','Anytime','Evening'].indexOf(a)-['Morning','Anytime','Evening'].indexOf(b):0).map(([g,set])=>`${g?'<h2>'+esc(g)+'</h2>':''}<div class=planGrid>${set.map(card).join('')}</div>`).join('')||'<p>No matching workouts.</p>'
 if(showMedia)loadVisible()
 }
 function card({p,i,detail,extra}){
 const board=n===4||n===7
 return `<div class="tile planCard">${board&&showMedia&&playerURL(p.u)?renderMedia(p):board?'<div class=swatch style="background:'+colors[cats.indexOf(p.c)]+'">'+(p.demo?p.icon:defs[n][0])+'</div>':''}<div class=body><h3>${esc(p.t)}</h3>${p.creator?'<small>@'+esc(p.creator)+'</small>':''}
 ${n===0?'<small>Prep time · '+esc(extra||'Not listed')+'</small>':''}
 ${n===5?ext(detail,'Application or resource')||'<small>No application link listed</small>':'<p>'+esc(detail||({0:'Add ingredients',3:'No products identified',8:'Equipment not listed'}[n]||''))+'</p>'}
 ${p.caption?'<details><summary>Read original caption</summary>'+esc(p.caption)+'</details>':''}
 ${n===0&&detail?click('Add to grocery list','shop('+i+')','primary'):''}
 ${n===3||n===6?'<label><input type=checkbox '+(extra?'checked':'')+' onchange="Plans.done('+i+',this.checked)"> '+(n===3?'Completed':'Studied')+'</label>':''}
 </div><div class=actions>${ext(p.u,'Open post')}${click('Edit','edit('+i+')')}</div></div>`
 }
 const fields=[['','Ingredients, separated by commas','Prep time'],['','Place name, city or address'],['','Destination or activity','Trip notes'],['Routine (Morning, Evening or Anytime)','Products'],['Wedding board','Notes'],['Status or resource group','Application or resource URL'],['Study collection','Summary'],['Outfit board','Notes'],['Muscle groups','Equipment']]
 function edit(i){
 const p=data.posts[i],v=infer(p,n)
 box.innerHTML=`<nav><h2>${defs[n][1]}</h2><button onclick="box.close()">Cancel</button></nav><p>${esc(p.t)}</p><form>${fields[n].map((name,k)=>name?'<label>'+name+'<textarea id="field'+k+'" '+(k===1&&n===1?'required':'')+'>'+esc(v[['group','detail','extra'][k]]||'')+'</textarea></label>':'').join('')}<button class=primary>Save to plan</button></form>`
 box.querySelector('form').onsubmit=e=>{
 e.preventDefault()
 const [group,detail,extra]=['group','detail','extra'].map((f,j)=>$('#field'+j)?.value.trim()??v[f])
 if(n===5&&detail&&!/^https?:\/\//i.test(detail))return alert('Use a full https:// link.')
 if(n===1&&!detail)return
 p.plan??={};p.plan[n]={group,detail,extra};persist();box.close();open(n,false)
 }
 if(!box.open)box.showModal()
 }
 function done(i,val){const p=data.posts[i];p.plan??={};p.plan[n]={...infer(p,n),extra:val};persist()}
 function groceries(){
 data.grocery??=[]
 $('#extras').innerHTML=`<div class=pad><h2>Grocery list · ${data.grocery.length}</h2><form id=gform><input aria-label="Grocery item" placeholder="Add an item" required><button>Add</button></form>${data.grocery.map(({name,checked},i)=>`<div class=grow><label><input type=checkbox ${checked?'checked':''} onchange="Plans.tick(${i},this.checked)"> ${esc(name)}</label>${click('Remove','remove('+i+')')}</div>`).join('')}<div role=status id=notice></div></div>`
 $('#gform').onsubmit=e=>{e.preventDefault();append([e.target.querySelector('input').value.trim()])}
 }
 function append(names){
 let count=0
 for(const name of names)if(name&&!data.grocery.some(x=>x.name.toLowerCase()===name.toLowerCase())){data.grocery.push({name,checked:false});count++}
 persist();groceries();$('#notice').textContent=count+' new items added';$('#extras').scrollIntoView({block:'nearest'})
 }
 function shop(i){append(items(infer(data.posts[i],0).detail))}
 function tick(i,v){data.grocery[i].checked=v;persist()}
 function remove(i){data.grocery.splice(i,1);persist();groceries()}
 function toggleMedia(){showMedia=!showMedia;open(n,false)}
 function map(){
 const chosen=rows.find(o=>o.i===mapIndex)
 $('#extras').innerHTML='<p>Select a location to load Google Maps. Only the selected search text is sent to Google. Check suggested addresses before opening.</p>'+(chosen?`<div class=pad><strong>${esc(chosen.detail)}</strong><iframe title="Selected restaurant map" loading=lazy referrerpolicy="no-referrer" src="https://maps.google.com/maps?q=${encodeURIComponent(chosen.detail)}&output=embed"></iframe>${ext('https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(chosen.detail),'Open Google Maps')}</div>`:'')
 if(rows.length)$('#results').innerHTML='<div class=planGrid>'+rows.map(({i,p,detail})=>`<div class="tile planCard"><div class=body><h3>${esc(p.t)}</h3><p>${esc(detail||'Add a place name or address')}</p>${detail?click('Show on map','locate('+i+')','primary'):''}</div><div class=actions>${ext(p.u,'Open post')}${click(detail?'Edit place':'Add place','edit('+i+')')}</div></div>`).join('')+'</div>'
 }
 function locate(i){mapIndex=i;map();$('#extras').scrollIntoView({block:'start'})}
 function trip(){
 const selected=rows.filter(o=>o.p.stop).sort((a,b)=>a.p.stop-b.p.stop)
 $('#extras').innerHTML=`<div class=pad><h2>Plan your stops</h2><p>Choose stops in visit order. Days follow your selection order and don’t account for travel time.</p><label>Days<input type=number min=1 max=30 value="${data.days||1}" onchange="Plans.days(this.value)"></label>${rows.map(({i,p,detail})=>`<div class=grow><label><input type=checkbox ${p.stop?'checked':''} onchange="Plans.stop(${i},this.checked)"> ${esc(detail||p.t)}</label>${click('Edit','edit('+i+')')}</div>`).join('')}</div>`
 if(!rows.length)return
 const days=Math.min(data.days||1,selected.length)
 $('#results').innerHTML=days?Array.from({length:days},(_,k)=>{
 const set=selected.slice(Math.ceil(k*selected.length/days),Math.ceil((k+1)*selected.length/days))
 return '<h2>Day '+(k+1)+'</h2>'+set.map(({p,detail,extra},j)=>`<div class=pad><b>STOP ${j+1}</b><h3>${esc(detail||p.t)}</h3>${extra?'<p>'+esc(extra)+'</p>':''}${ext(p.u,'Open post')}</div>`).join('')
 }).join(''):'<p>Select your first destination to start the itinerary.</p>'
 }
 function days(v){data.days=Math.max(1,Math.min(30,Math.floor(+v)||1));persist();trip()}
 function stop(i,v){data.posts[i].stop=v?Math.max(0,...rows.map(o=>o.p.stop||0))+1:0;persist();trip()}
 function filters(){
 $('#extras').innerHTML=['group','detail'].map((f,k)=>'<select aria-label="'+(k?'Equipment':'Muscle group')+'" onchange="Plans.filterWorkout()"><option value="">'+(k?'All equipment':'All muscle groups')+'</option>'+unique(rows.flatMap(r=>items(r[f]))).map(s=>'<option>'+esc(s)+'</option>').join('')+'</select>').join('')
 }
 function filterWorkout(){const [m,e]=document.querySelectorAll('#extras select');cards(rows.filter(r=>(!m.value||items(r.group).some(v=>v.toLowerCase()===m.value.toLowerCase()))&&(!e.value||items(r.detail).some(v=>v.toLowerCase()===e.value.toLowerCase()))))}
 return {samples,open,choose,edit,done,shop,tick,remove,toggleMedia,locate,days,stop,filterWorkout,infer,eligible}
})()
