window.Dashboard=(()=>{
const h=React.createElement, use=React.useState
let root,session,route='Home',deleted=[],dark=localStorage.stashTheme==='dark'
function leave(){root?.unmount();root=null;page.id='';mediaObserver?.disconnect()}
function reset(){leave();document.body.classList.remove('night');session=null;deleted=[];showMedia=false}
function persist(){if(key)save().catch(()=>alert('Storage full. Changes could not be saved.'))}
function start(keep){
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
function readerLookup(item,signal){
 const id=postId(item).slice(3)
 if(!/^\d{15,22}$/.test(id))return Promise.resolve({error:'Unsupported link'})
 const token=crypto.randomUUID()
 return new Promise(resolve=>{
 const stop=()=>finish({stop:'Reader timed out. Reconnect the extension.'})
 const timer=setTimeout(stop,26000)
 function finish(result){
 clearTimeout(timer);window.removeEventListener('message',receive);signal.removeEventListener('abort',stop);resolve(result)
 }
 function receive(e){
 if(e.source!==window||e.origin!==location.origin||e.data?.source!=='stash-reader-2'||e.data.token!==token)return
 const r=e.data.result
 if(typeof r?.text==='string'&&r.text.trim()){
 const creator=/^[\w.-]+$/.test(r.creator||'')?r.creator:''
 if(creator&&['video','photo'].some(k=>r.url==='https://www.tiktok.com/@'+creator+'/'+k+'/'+id)&&TikSort.eligible(item))item.u=r.url
 finish({text:r.text.slice(0,420),creator})
 }else finish(r?.stop?{stop:String(r.stop)}:{error:'No public caption'})
 }
 signal.addEventListener('abort',stop,{once:true})
 window.addEventListener('message',receive)
 window.postMessage({source:'stash-sort-2',id,token},location.origin)
 })
}
function SortTik({posts,refresh,visible}){
 const started=React.useRef(false)
 const [automatic,enable]=use(false)
 const [ready,connectReader]=use(false),[progress,advance]=use(0),total=React.useRef(0)
 React.useEffect(()=>{
 function check(e){if(e.origin===location.origin&&e.source===window&&e.data?.source==='stash-reader-2'&&e.data.ready){connectReader(true);if(e.data.auto){enable(true)}}}
 window.addEventListener('message',check)
 window.postMessage({source:'stash-sort-2',id:'ping'},location.origin)
 return ()=>window.removeEventListener('message',check)
 },[])
 const [status,set]=use(''),[running,run]=use(false),[review,R]=use(false),[pos,at]=use(0)
 const abort=React.useRef(null)
 React.useEffect(()=>()=>{if(abort.current){abort.current.abort();if(session===data&&key)persist()}},[])
 const pending=posts.filter(TikSort.eligible),unread=pending.filter(p=>!p.caption&&/^tt:\d{15,22}$/.test(postId(p))),fresh=unread.filter(p=>!p.scan23),queue=fresh.length?fresh:unread,p=pending[pos%pending.length]
 React.useEffect(()=>{
 if(!automatic||!fresh.length||started.current||data.autoPaused||!key||running)return
 started.current=true
 start()
 },[automatic,fresh.length,running])
 function pause(){data.autoPaused=true;abort.current?.abort();persist()}
 if(!visible||(!pending.length&&!status))return null
 async function start(){
 if(abort.current&&!abort.current.signal.aborted&&running)return
 started.current=true
 data.autoPaused=false
 const ctrl=new AbortController()
 abort.current=ctrl
 total.current=queue.length;advance(0);run(true)
 let checked=0,sorted=0,missing=0,reason='',last='',streak=0
 const report=()=>checked+' of '+queue.length+' checked · '+sorted+' categorized · '+missing+' without captions'+(last?' · '+last:'')
 try{
 for(const item of queue){
 if(ctrl.signal.aborted)break
 if(!TikSort.eligible(item)||!data.posts.includes(item))continue
 set(report())
 const result=await readerLookup(item,ctrl.signal)
 if(ctrl.signal.aborted)break
 if(result.stop){data.autoPaused=true;reason=result.stop;break}
 if(!data.posts.includes(item)||!TikSort.eligible(item))continue
 checked++;advance(checked)
 if(result.text){streak=0;delete item.ttTried;if(TikSort.apply(item,result.text,result.creator))sorted++}
 else {
 missing++;last=result.error
 item.scan23=true
 if(++streak>=15){data.autoPaused=true;reason='Paused after 15 misses. Import a Favorites page below or continue with the next unchecked saves.';break}
 }
 if(checked===1||checked%5===0){await save();refresh()}
 if(checked<queue.length)await new Promise(resolve=>setTimeout(resolve,1400))
 }
 if(session===data&&key)await save()
 }catch(e){reason='Could not save progress. Check browser storage before continuing.'}
 finally{
 if(abort.current===ctrl){set((reason||(ctrl.signal.aborted?'Paused. ':'Finished. '))+' '+report());run(false);refresh()}
 }
 }
 function assign(c){p.c=c;p.edited=true;persist();refresh()}
 return div('sortTik',
 h('strong',null,running?'Sorting TikToks automatically':pending.length?pending.length+' TikTok saves in Other':'TikTok sorting complete'),
 running&&h('p',null,'Checking public captions on TikTok. You can browse your library while this runs.'),
 !running&&queue.length>0&&!automatic&&h('details',{style:{marginTop:10}},
 h('summary',null,'Set up automatic sorting once in Chrome'),
 h('p',null,'Auto Sort sends saved video IDs to TikTok for public captions when you unlock Stash or import saves. No login cookies are sent. You can pause anytime.'),
 h('ol',null,
 h('li',null,h('a',{href:'stash-auto-sort.zip',download:'stash-auto-sort.zip'},'Download Stash Auto Sort'),' and unzip it. Remove earlier Stash readers.'),
 h('li',null,'Open chrome://extensions, enable Developer mode and use Load unpacked to select the unzipped folder.'),
 h('li',null,'Refresh Stash and unlock your library. Sorting starts automatically.'))),
 !running&&automatic&&data.autoPaused&&h('p',null,'Automatic sorting paused. Resume when ready.'),
 status&&h('p',{role:'status'},status),
 running&&h('progress',{value:progress,max:total.current||1,style:{width:'100%'},'aria-label':'Links checked'}),
 div('shortcuts',running?btn('Pause',pause):queue.length>0&&!review&&ready&&btn(!fresh.length?'Retry missing captions':automatic?'Resume sorting':'Sort now',start,'primary'),!running&&p&&btn(review?'Close review':'Review videos',()=>R(!review))),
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
 function go(x){if(x==='Explore Map')return plans(1);route=x;clear();refresh();window.scrollTo(0,0)}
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
 function view(p){p.seen=Date.now();change()}
 function edit(p){if(!picked)view(p);M(picked||[p])}
 function editor(){
 if(!modal)return null
 const single=modal.length===1,p=modal[0]
 function submit(e){
 e.preventDefault();const f=new FormData(e.target)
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
 const all=posts.map((p,i)=>({...p,i}))
 let rows=q.trim()?StashSearch.run(posts.map(p=>({...p,tags:[p.tags,p.note].filter(Boolean).join(' ')})),q,''):all
 rows=rows.filter(p=>(platform==='All platforms'||p.a===platform)&&
 (route!=='Favorites'||p.heart)&&(route!=='Bookmarks'||p.pin)&&(route!=='Recently viewed'||p.seen)&&(!folder||p.groups?.includes(folder)))
 const chips=[...new Set(rows.map(p=>p.c))]
 if(cat)rows=rows.filter(p=>p.c===cat)
 if(order==='Oldest first')rows.sort((a,b)=>b.i-a.i)
 if(order==='Title')rows.sort((a,b)=>a.t.localeCompare(b.t))
 if(order==='Recently viewed'||route==='Recently viewed')rows.sort((a,b)=>(b.seen||0)-(a.seen||0))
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
 view(p)
 }
 function card({i,detail}){
 const p=posts[i],j=cats.indexOf(p.c),selected=picked?.includes(p)
 function toggle(k,l,n){return btn(icon(n,p[k]),()=>{p[k]=!p[k];change()},'mark',{'aria-label':l+' '+displayTitle(p.t),title:l,'aria-pressed':!!p[k]})}
 const media=renderMedia(p)
 return h('div',{key:i,className:'tile '+(selected?'chosen':'')},
 media?h('div',{dangerouslySetInnerHTML:{__html:media}}):null,
 div('info',div('line',h('span',{className:'byline'},h('i',{className:'logo l'+apps.indexOf(p.a),dangerouslySetInnerHTML:{__html:logos[apps.indexOf(p.a)]}}),p.a),
 picked?btn(selected?'✓ Selected':'Select',()=>S(selected?picked.filter(x=>x!==p):[...picked,p]),selected?'primary':''):div('line',toggle('heart','Favorite',4),toggle('pin','Bookmark',6))),
 h('b',{className:'topic',style:{backgroundColor:colors[j]||'#e5eee4'}},p.c),h('h3',null,displayTitle(p.t)),p.creator&&h('small',null,'@'+p.creator),p.demo&&p.tags&&!detail&&h('small',{className:'context'},p.tags),p.note&&h('p',null,p.note),detail&&h('small',null,detail),
 p.caption&&h('details',{onToggle:e=>{if(e.currentTarget.open)view(p)}},h('summary',null,'Read caption'),p.caption),
 !picked&&div('foot',p.u&&h('a',{href:p.u,target:'_blank',rel:'noopener noreferrer',onClick:()=>view(p)},'Open post ↗'),p.a==='TikTok'&&playerURL(p.u)&&btn('Play',()=>play(p),'plain'),btn('Edit details',()=>edit(p),'plain'))))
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
 h('h2',null,'Appearance'),btn(dark?'Switch to light mode':'Switch to dark mode',()=>{dark=!dark;localStorage.stashTheme=dark?'dark':'light';document.body.classList.toggle('night',dark);refresh()}),
 h('h2',null,'Imports & categories'),key?btn('Import saves or paste links',connect):btn('Exit demo to import your posts',exitDemo),btn('+ New category',()=>create(false)),
 h('h2',null,'Privacy & library'),h('p',null,key?'Your library is encrypted in this browser. Clearing site data removes it.':'Demo changes disappear when you leave.'),
 key&&h('p',null,'Stash Auto Sort checks public TikTok captions when connected. Pause above to stop lookups or disable the extension in Chrome.'),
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
