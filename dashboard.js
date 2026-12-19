window.Dashboard=(()=>{
const h=React.createElement, use=React.useState
let root,session,route='Home',deleted=[],dark=localStorage.stashTheme==='dark'
function leave(){root?.unmount();root=null;page.id='';mediaObserver?.disconnect()}
function reset(){leave();document.body.classList.remove('night');session=null;deleted=[];showMedia=false}
function persist(){if(key)save().catch(()=>alert('Storage full. Changes could not be saved.'))}
function start(keep){
 Metrics.send('library_opened',{count:data.posts.length})
 if(session!==data){reset();session=data;route='Home'}
 if(keep)route='My Saves'
 TikSort.local(data.posts);leave();persist();$('main').style.display='none';panel.innerHTML='';page.hidden=false
 page.id='desk';page.innerHTML='';document.body.classList.toggle('night',dark)
 root=ReactDOM.createRoot(page);root.render(h(App));window.scrollTo(0,0)
}
const btn=(text,onClick,className='',props={})=>h('button',{onClick,className,...props},text)
const div=(className,...children)=>h('div',{className},...children)
const select=(label,options,value,change)=>h('select',{'aria-label':label,value,onChange:e=>change(e.target.value)},options.map(x=>h('option',{key:x},x)))
const tabs=['Home','My Saves','Collections','Explore Map','Favorites','Settings']
const paths=['M3 10l9-7 9 7v11h-6v-7H9v7H3z','M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z','M2 6q0-2 2-2h5l3 3h8q2 0 2 2v10H2z','M2 5l7-3 6 3 7-3v17l-7 3-6-3-7 3zM9 2v17M15 5v17','M12 21L3 12C-2 5 7 0 12 7C17 0 26 5 21 12Z','M3 6h5m4 0h9M3 18h10m4 0h4M8 6a2 2 0 1 0 4 0 2 2 0 1 0-4 0m5 12a2 2 0 1 0 4 0 2 2 0 1 0-4 0','M5 3h14v18l-7-5-7 5z']
function icon(i,on){return h('svg',{viewBox:'0 0 24 24',width:20,height:20,fill:on?'currentColor':'none',stroke:'currentColor',strokeWidth:1.8,strokeLinejoin:'round','aria-hidden':true},h('path',{d:paths[i]}))}
function SortTik({posts,refresh,visible}){
 const started=React.useRef(false), abort=React.useRef(null)
 const [status,set]=use(''),[running,run]=use(false),[review,R]=use(false),[pos,at]=use(0)
 const eligibleLink=p=>TikSort.eligible(p)&&!p.caption&&/^tt:\d{15,22}$/.test(postId(p))
 const pending=posts.filter(TikSort.eligible),unread=pending.filter(eligibleLink),fresh=unread.filter(p=>!p.scan25)
 const queue=fresh.length?fresh:unread,p=pending[pos%pending.length]
 const total=posts.filter(x=>x.a==='TikTok').length
 const progress=total-fresh.length
 const blocked=data.captionBlocked
 React.useEffect(()=>()=>{abort.current?.abort()},[])
 React.useEffect(()=>{
 if(!fresh.length||started.current||data.autoPaused||blocked||!key||running)return
 start()
 },[fresh.length,running,blocked])
 function pause(){
 localStorage.stashSorting='off';data.autoPaused=true;abort.current?.abort();persist();refresh()
 }
 if(!visible||(!pending.length&&!status))return null
 async function start(){
 if(running||!key)return
 started.current=true
 const library=data,ctrl=new AbortController()
 abort.current=ctrl
 const active=()=>!ctrl.signal.aborted&&data===library&&!!key
 localStorage.stashSorting='on';library.autoPaused=false;delete library.captionBlocked
 run(true);set('')
 let streak=0,count=0
 const wait=ms=>new Promise(resolve=>{
 const done=()=>{clearTimeout(timer);ctrl.signal.removeEventListener('abort',done);resolve()}
 const timer=setTimeout(done,ms)
 ctrl.signal.addEventListener('abort',done,{once:true})
 })
 try{
 for(const item of queue){
 if(!active())break
 if(!eligibleLink(item)||!library.posts.includes(item))continue
 let result
 for(let attempt=0;attempt<4;attempt++){
 const delay=(library.nextCaptionAt||0)-Date.now()
 if(delay>0){
 const when=new Date(library.nextCaptionAt).toLocaleTimeString([],{hour:'numeric',minute:'2-digit',second:'2-digit'})
 set(delay>5000?'Taking a break. Sorting continues at '+when+' while this tab is open.':'')
 await wait(delay)
 }
 if(!active()||!eligibleLink(item)||!library.posts.includes(item))break
 set('Checking public captions. You can keep browsing.')
 result=await captionRequest(postId(item).slice(3))
 if(!active()||!result.stop)break
 if(!result.retry||attempt===3){
 library.captionBlocked=result.retry?'Caption lookup is temporarily unavailable. Try again later.':'TikTok declined access to public captions. Try resuming later.'
 break
 }
 library.nextCaptionAt=Date.now()+[30000,120000,600000][attempt]
 await save()
 }
 if(!active()||library.captionBlocked)break
 if(!result||!eligibleLink(item)||!library.posts.includes(item))continue
 if(result.text){streak=0;TikSort.apply(item,result.text,result.creator)}
 else {item.scan25=true;streak++}
 count++
 library.nextCaptionAt=Date.now()+(count%10===0?60000:3500)
 if(streak>=15)library.captionBlocked='No public captions were available for the last 15 saves. Try again later.'
 refresh()
 await save()
 if(library.captionBlocked)break
 }
 if(active()){await save();set(library.captionBlocked?'':'Finished checking available links.')}
 }catch{if(active())set('Could not save progress. Check your browser storage before resuming.')}
 finally{if(data===library&&abort.current===ctrl){
 const tt=library.posts.filter(x=>x.a==='TikTok')
 Metrics.send('sorting_summary',{total:tt.length,checked:count,categorized:tt.filter(x=>x.c!=='Other').length,outcome:library.captionBlocked?'blocked':ctrl.signal.aborted?'paused':'finished'})
 if(ctrl.signal.aborted)set('');run(false);refresh()}}
 }
 function assign(c){Metrics.send('category_changed',{count:1});p.c=c;p.edited=true;persist();refresh()}
 return div('sortTik',
 h('strong',null,running?'Sorting TikToks automatically':pending.length?pending.length+' TikTok saves in Other':'TikTok sorting complete'),
 h('p',null,(total-pending.length)+' categorized · '+fresh.length+' waiting for captions · '+(pending.length-fresh.length)+' need review'),
 h('p',{role:'status'},status||blocked||(data.autoPaused?'Automatic sorting paused.':'Your saves are up to date.')),
 running&&h('progress',{value:progress,max:total||1,style:{width:'100%'},'aria-label':'Saves processed'}),
 div('shortcuts',running?btn('Pause',pause):queue.length>0&&!review&&btn(!fresh.length?'Retry missing captions':'Resume sorting',start,'primary'),!running&&p&&btn(review?'Close review':'Review videos',()=>R(!review))),
 !running&&pending.length>0&&h('details',{style:{marginTop:14}},
 h('summary',null,'Import labels from a saved page instead'),
 h('p',null,'Select your saved TikTok Favorites HTML or a labels file from the reader. Only matching video IDs are used.'),
 h('input',{type:'file',accept:'.html,.htm', 'aria-label':'Saved TikTok page',onChange:async e=>{
 const file=e.target.files[0];e.target.value=''
 if(!file)return
 if(file.size>50000000)return set('Choose a saved page under 50 MB.')
 try{const html=await file.text();if(session!==data||posts!==data.posts)return
 const msg=TikSort.matchPage(html,posts);await save();set(msg);refresh()}
 catch{set('Could not read the page or save the changes. Check available browser storage.')}
 }})),
 review&&p&&div('review',
 h('p',null,'Play a preview on TikTok’s embedded player or open the post, then choose its category.'),
 h('strong',null,displayTitle(p.t)),p.caption&&h('p',null,p.caption),
 div('shortcuts',h('a',{href:p.u,target:'_blank',rel:'noreferrer'},'Open TikTok ↗'),btn('Skip',()=>at(pos+1))),
 playerURL(p.u)&&h('details',{key:p.u,onToggle:e=>{const slot=e.currentTarget.querySelector('iframe');if(e.currentTarget.open)slot.src=playerURL(p.u);else slot.removeAttribute('src')}},
 h('summary',null,'Load preview from TikTok'),h('iframe',{title:'TikTok preview',referrerPolicy:'no-referrer',style:{width:'100%',maxWidth:320,height:435,border:0}})),
 div('shortcuts',...[...cats,...data.custom||[]].filter(c=>c!=='Other').map(c=>btn(c,()=>assign(c))))))
}

function App(){
 const posts=data.posts, folders=data.folders??=[],categories=[...new Set([...cats,...data.custom||[],...posts.map(p=>p.c)])]
 const [,refresh]=React.useReducer(x=>x+1,0),[q,Q]=use(''),[cat,C]=use(''),[platform,P]=use('All platforms'),[order,O]=use('Recently added'),[folder,F]=use(''),[picked,S]=use(null),[modal,M]=use(null),[layout,L]=use(localStorage.stashLayout||'Grid')
 const change=()=>{persist();refresh()}
 const plans=(n=-1)=>{leave();Plans.open(n)}
 const clear=()=>{Q('');C('');P('All platforms');O('Recently added');F('');S(null)}
 function go(x){Metrics.send('feature_used',{feature:x});if(x==='Explore Map')return plans(1);route=x;clear();refresh();window.scrollTo(0,0)}
 function create(collection){
 const name=prompt(collection?'Collection name':'Category name')?.trim()
 if(!name)return
 const list=collection?folders:categories
 if(list.some(x=>x.toLowerCase()===name.toLowerCase()))return alert('That name is already in use.')
 if(collection){folders.push(name);if(!picked)F(name)}else(data.custom??=[]).push(name)
 change()
 }
 function remove(items){
 deleted.push(items.map(p=>[posts.indexOf(p),p]));data.posts=posts.filter(p=>!items.includes(p));S(null);M(null);change()
 }
 function undo(){deleted.pop().sort((a,b)=>a[0]-b[0]).forEach(([i,p])=>posts.splice(i,0,p));clear();route='My Saves';change()}
 const search=React.useRef(null)
 function recordSearch(){
 const current=search.current
 if(!current||current.sent)return
 current.sent=true
 Metrics.send('search_performed',{search_id:current.id,count:rows.length})
 }
 function view(p,lookup=false){
 if(lookup&&q.trim()&&search.current&&!search.current.opened){
 recordSearch()
 search.current.opened=true
 Metrics.send('search_result_opened',{search_id:search.current.id,elapsed_ms:Math.round(performance.now()-search.current.start)})
 }
 if(lookup)Metrics.send('feature_used',{feature:lookup===true?'open':'play'})
 p.seen=Date.now();change()
 if(!lookup||!key||!TikSort.eligible(p)||data.autoPaused)return
 if(TikSort.apply(p)){change();return}
 // Public requests stay in the paced queue, including during playback.

 }
 function edit(p){if(!picked)view(p);M(picked||[p])}
 function editor(){
 if(!modal)return null
 const single=modal.length===1,p=modal[0]
 function submit(e){
 e.preventDefault();const f=new FormData(e.target)
 const changed=modal.filter(x=>f.get('category')&&f.get('category')!==x.c).length
 if(changed)Metrics.send('category_changed',{count:changed})
 for(const x of modal){
 if(single){x.t=f.get('title').trim()||x.t;x.note=f.get('note').trim();x.tags=f.get('tags').trim();x.edited=true}
 if(f.get('category')){x.c=f.get('category');x.edited=true}
 const set=new Set(x.groups||[])
 folders.forEach((name,i)=>{const action=f.get('f'+i);if(action==='add')set.add(name);if(action==='remove')set.delete(name)})
 x.groups=[...set]
 }
 M(null);S(null);change()
 }
 const field=(label,name,value,type='input')=>h('label',null,label,h(type,{name,defaultValue:value||''}))
 return h('dialog',{ref:d=>{if(d&&!d.open)d.showModal()},onCancel:()=>M(null)},
 h('form',{onSubmit:submit},div('line',h('h2',null,single?'Post details':'Edit '+modal.length+' saves'),btn('Close',()=>M(null),'',{type:'button'})),
 single&&field('Title','title',p.t),single&&field('Personal notes','note',p.note,'textarea'),single&&field('Search keywords','tags',p.tags),
 h('label',null,'Category',h('select',{name:'category',defaultValue:single?p.c:''},!single&&h('option',{value:''},'Keep current'),categories.map(c=>h('option',{key:c},c)))),
 btn('+ New category',()=>create(false),'',{type:'button'}),
 h('h3',null,'Collections'),folders.map((name,i)=>h('label',{key:name},name,h('select',{name:'f'+i,defaultValue:single&&p.groups?.includes(name)?'add':''},h('option',{value:''},single?'No change':'Keep current'),h('option',{value:'add'},'Include'),h('option',{value:'remove'},'Remove')))),
 btn('+ New collection',()=>create(true),'',{type:'button'}),
 h('button',{className:'primary'},'Save changes'),btn('Delete from library',()=>remove(modal),'danger',{type:'button'})))
 }
 const categoryKeys=p=>typeof categoryAliases==='function'?categoryAliases(p):[p.c]
 const all=posts.map((p,i)=>({...p,i}))
 let rows=q.trim()?StashSearch.run(posts.map(p=>({...p,tags:[p.tags,p.note,subtopic(p),...categoryKeys(p)].filter(Boolean).join(' ')})),q,''):all
 rows=rows.filter(p=>(platform==='All platforms'||p.a===platform)&&
 (route!=='Favorites'||p.heart)&&(route!=='Bookmarks'||p.pin)&&(route!=='Recently viewed'||p.seen)&&(!folder||p.groups?.includes(folder)))
 const chips=[...new Set(rows.flatMap(categoryKeys))]
 if(cat)rows=rows.filter(p=>categoryKeys(p).includes(cat))
 if(order==='Oldest first')rows.sort((a,b)=>b.i-a.i)
 if(order==='Title')rows.sort((a,b)=>a.t.localeCompare(b.t))
 if(order==='Recently viewed'||route==='Recently viewed')rows.sort((a,b)=>(b.seen||0)-(a.seen||0))
 React.useEffect(()=>{
 if(!q.trim()){search.current=null;return}
 const current=search.current={id:crypto.randomUUID(),start:performance.now()}
 const timer=setTimeout(()=>{if(current===search.current)recordSearch()},800)
 return ()=>clearTimeout(timer)
 },[q])
 React.useEffect(()=>{loadVisible()})
 function play(p){
 const frame=document.createElement('iframe')
 frame.title='TikTok player'
 frame.referrerPolicy='no-referrer'
 frame.allowFullscreen=true
 frame.style.cssText='width:100%;height:min(60vh,560px);border:0'
 const close=document.createElement('button')
 close.textContent='Close player'
 close.onclick=()=>box.close()
 const link=document.createElement('a')
 link.href=p.u;link.target='_blank';link.rel='noopener noreferrer';link.textContent='Open original TikTok link ↗'
 box.replaceChildren(close,frame,link)
 box.addEventListener('close',()=>frame.remove(),{once:true})
 box.showModal()
 frame.src=playerURL(p.u)
 view(p,'play')
 }
 function card({i,detail}){
 const p=posts[i],j=cats.indexOf(p.c),selected=picked?.includes(p)
 function toggle(k,l,n){return btn(icon(n,p[k]),()=>{p[k]=!p[k];if(p[k])Metrics.send('feature_used',{feature:k==='pin'?'bookmark':'favorite'});change()},'mark',{'aria-label':l+' '+displayTitle(p.t),title:l,'aria-pressed':!!p[k]})}
 const media=renderMedia(p)
 return h('div',{key:i,className:'tile '+(selected?'chosen':'')},
 media?h('div',{dangerouslySetInnerHTML:{__html:media}}):null,
 div('info',div('line',h('span',{className:'byline'},h('i',{className:'logo l'+apps.indexOf(p.a),dangerouslySetInnerHTML:{__html:logos[apps.indexOf(p.a)]}}),p.a),
 picked?btn(selected?'✓ Selected':'Select',()=>S(selected?picked.filter(x=>x!==p):[...picked,p]),selected?'primary':''):div('line',toggle('heart','Favorite',4),toggle('pin','Bookmark',6))),
 h('b',{className:'topic',style:{backgroundColor:colors[j]||'#e5eee4'}},[p.c,subtopic(p)].filter(Boolean).join(' · ')),h('h3',null,displayTitle(p.t)),p.creator&&h('small',null,'@'+p.creator),p.demo&&p.tags&&!detail&&h('small',{className:'context'},p.tags),p.note&&h('p',null,p.note),detail&&h('small',null,detail),
 p.caption&&h('details',{onToggle:e=>{if(e.currentTarget.open)view(p)}},h('summary',null,'Read caption'),p.caption),
 !picked&&div('foot',p.u&&h('a',{href:p.u,target:'_blank',rel:'noopener noreferrer',onClick:()=>view(p,true)},'Open post ↗'),p.a==='TikTok'&&playerURL(p.u)&&btn('Play',()=>play(p),'plain'),btn('Edit details',()=>edit(p),'plain'))))
 }
 const [limit,more]=use(48)
 const grid=list=>list.length?div('results',div('grid '+layout,...list.slice(0,limit).map(card)),list.length>limit&&btn('Show more saves',()=>more(limit+48))):div('blank','No saves here yet. ',btn('View all saves',()=>go('My Saves')))
 const homeView=route==='Home'&&!q.trim(),settings=route==='Settings'
 function block(title,list,destination){return list.length?div('block',div('line',h('h2',null,title),destination&&btn('See all →',()=>go(destination),'plain')),grid(list.slice(0,4))):null}
 const historyRows=all.filter(p=>p.seen).sort((a,b)=>b.seen-a.seen)
 const old=all.slice(4).reverse(),offset=Math.floor(Date.now()/86400000)%Math.max(1,old.length)
 return h(React.Fragment,null,
 div('line mast',h('strong',null,'Stash'),!key&&h('b',null,'DEMO'),btn('Plans →',()=>plans(),'gold'),btn(key?'Lock library':'Exit demo',()=>key?location.reload():exitDemo(),'plain')),
 h('nav',{'aria-label':'Library'},tabs.map((x,i)=>btn(h(React.Fragment,null,icon(i),x),()=>go(x),route===x?'on':'',{key:x}))),
 div('line heading',h('h1',null,homeView?'For you':route==='Home'?'Search results':folder||route),!settings&&key&&btn('+ Add posts',connect,'primary')),
 key&&h(SortTik,{posts,refresh,visible:settings||(['My Saves','Home'].includes(route)&&!q&&platform!=='Instagram'&&(!cat||cat==='Other'))}),
 settings?div('preferences',
 !key&&btn('Test public TikTok caption',async e=>{const b=e.currentTarget;b.disabled=true;b.textContent='Checking TikTok…';const result=await captionRequest('6718335390845095173');b.textContent=result.text?'Caption received · '+result.text.slice(0,70):result.stop||result.error;b.disabled=false}),
 h('h2',null,'Appearance'),btn(dark?'Switch to light mode':'Switch to dark mode',()=>{dark=!dark;localStorage.stashTheme=dark?'dark':'light';document.body.classList.toggle('night',dark);refresh()}),
 h('h2',null,'Imports & categories'),key?btn('Import saves or paste links',connect):btn('Exit demo to import your posts',exitDemo),btn('+ New category',()=>create(false)),
 h('h2',null,'Privacy & library'),
 Metrics.configured&&h('label',null,h('input',{style:{width:'auto'},type:'checkbox',checked:Metrics.enabled(),onChange:e=>{Metrics.choice(e.target.checked);refresh()}}),' Share usage statistics with PostHog'),
 Metrics.configured&&h('p',null,'Optional. Sends a random browser ID, actions, counts and timings. Excludes search text, files and saved content.'),
 h('p',null,key?'Your library is encrypted in this browser. Clearing site data removes it.':'Demo changes disappear when you leave.'),
 key&&h('p',null,'Automatic sorting sends one TikTok video ID at a time to the Stash caption service. You can change this when unlocking your library.'),
 h('p',null,'Previews contact Instagram or TikTok. Maps send the selected place to Google.'),
 btn(showMedia?'Hide previews':'Enable platform previews',()=>{showMedia=!showMedia;refresh()}),btn('Clear viewing history',()=>{posts.forEach(p=>delete p.seen);change() },'',{disabled:!historyRows.length}),
 btn(key?'Lock library':'Exit demo',()=>key?location.reload():exitDemo(),'primary')):
 div('feed',
 div('query',h('input',{type:'search',placeholder:cat?'Search in '+cat:'Describe what you remember…','aria-label':'Search saves',value:q,onChange:e=>{Q(e.target.value);S(null)}}),
 div('line',...['Grid','List'].map(x=>btn(x,()=>{L(x);localStorage.stashLayout=x},layout===x?'on':'',{'aria-pressed':layout===x})))),

 homeView?div('welcome',div('shortcuts',btn('Bookmarks',()=>go('Bookmarks')),btn('Recently viewed',()=>go('Recently viewed')),btn('Try “healthy desserts”',()=>Q('healthy desserts'))),
 block('Recently added',all,'My Saves'),!all.length&&h('p',null,'Add posts to start your library.'),block('Recently viewed',historyRows,'Recently viewed'),block('Rediscover',old.slice(offset).concat(old.slice(0,offset)))):
 div('library',
 route==='Collections'&&div('shortcuts',btn('+ New collection',()=>create(true),'gold'),btn('All saves',()=>{F('');C('');S(null)}),...folders.map(x=>btn(x+' · '+posts.filter(p=>p.groups?.includes(x)).length,()=>{F(x);C('');S(null)},folder===x?'on':''))),
 route==='Collections'&&h('p',null,'Use Select or Edit details to add saves to a collection.'),
 div('chips',...['',...new Set([...chips,...cat?[cat]:[]])].map(x=>btn(x||'All',()=>{C(x);S(null)},cat===x?'on':''))),
 div('shortcuts',h('span',{'role':'status'},rows.length+' saves'),select('Platform',['All platforms',...apps],platform,v=>{P(v);S(null)}),route!=='Recently viewed'&&select('Sort',['Recently added','Oldest first','Recently viewed','Title'],order,O),btn(picked?'Cancel':'Select',()=>S(picked?null:[])),btn('+ Category',()=>create(false))),
 picked&&div('shortcuts bulk',btn('Select all',()=>S(rows.map(r=>posts[r.i]))),btn('Edit '+picked.length,edit,'primary',{disabled:!picked.length}),btn('Favorite',()=>{picked.forEach(p=>p.heart=true);S(null);change()},'',{disabled:!picked.length}),btn('Delete',()=>remove(picked),'danger',{disabled:!picked.length})),
 grid(rows))),
 editor(),deleted.length>0&&div('toast',h('span',{role:'status'},deleted.at(-1).length+' deleted'),btn('Undo',undo,'gold'),btn('Dismiss',()=>{deleted=[];refresh()})))
}
return {start,leave,reset}
})()
