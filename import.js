function savedPath(path){
 const parts=path.split('/')
 return savedName.test(path)&&!parts.includes('__MACOSX')&&(parts.length===1||parts.slice(0,-1).some(x=>/^saved$|^your_instagram_activity$/i.test(x)))
}
async function scanFolder(root,i=1){
 const found=[]
 async function walk(dir,depth){
 if(depth>12)return
 const reader=dir.createReader(),items=[]
 for(;;){
 const batch=await new Promise((ok,no)=>reader.readEntries(ok,no))
 if(!batch.length)break
 items.push(...batch)
 }
 const folders=items.filter(e=>e.isDirectory&&!e.name.startsWith('.')&&e.name!=='__MACOSX')

 if(!i||!depth||/^(saved|your_instagram_activity)$/i.test(dir.name)||/\/saved\//i.test(dir.fullPath||'')){
 for(const entry of items)if(entry.isFile&&(i?savedName.test(entry.name):ttPath(entry.name)))found.push(await new Promise((ok,no)=>entry.file(ok,no)))
 }
 for(const child of folders)await walk(child,depth+1)
 }
 await walk(root,0)
 return found
}
function droppedFiles(dt,i=1){
 const entries=Array.from(dt.items||[],item=>item.webkitGetAsEntry?.()).filter(Boolean)
 if(entries.some(e=>e.isDirectory))return Promise.all(entries.map(e=>e.isDirectory?scanFolder(e,i):new Promise((ok,no)=>e.file(f=>ok([f]),no)))).then(groups=>groups.flat())
 return Array.from(dt.files)
}
function cleanText(raw){
 return raw.replace(/<[^>]*>/g,' ').replace(/&(#x[0-9a-f]+|#\d+|amp|quot|apos|lt|gt|nbsp);/gi,(_,code)=>{
 const n=code[0]==='#'?Number(code.slice(1).replace(/^x/i,'0x')):NaN
 return Number.isInteger(n)&&n>=0&&n<=1114111?String.fromCodePoint(n):({amp:'&',quot:'"',apos:"'",lt:'<',gt:'>',nbsp:' '})[code.toLowerCase()]||' '
 }).replace(/\s+/g,' ').trim()
}
function field(block,key){
 return cleanText(block.match(new RegExp('>'+key+'\\s*</td>\\s*<td[^>]*>([\\s\\S]*?)</td>','i'))?.[1]||'')
}
const postId=p=>p.a==='TikTok'&&/\/(?:video|photo|v)\/(\d+)/.test(p.u)?'tt:'+p.u.match(/\/(?:video|photo|v)\/(\d+)/)[1]:p.u?.split(/[?#]/)[0].replace(/\/$/,'')
function mergeSaves(old,incoming){
 const index=new Map(old.map((p,i)=>[postId(p),i])),updated=old.slice(),added=[]
 let changes=0
 for(const post of incoming){
 const k=postId(post)
 if(!index.has(k)){added.push(post);index.set(k,-1);continue}
 const n=index.get(k)
 if(n<0||!post.caption)continue
 const previous=old[n]
 const next={...previous,caption:post.caption,creator:post.creator}
 if(!previous.edited){
 if(!previous.t||/^Instagram · /.test(previous.t))next.t=post.t
 if(previous.c==='Other')next.c=post.c
 }
 if(JSON.stringify(next)!==JSON.stringify(previous)){updated[n]=next;changes++}
 }
 return {posts:added.concat(updated),added:added.length,changes}
}
const savedName=/(?:^|\/)saved(?:[_ ](?:posts|reels|media|collections))?(?:[_ -]?(?:part[_ -]?)?\d+| \(\d+\))*\.(?:html?|json)$/i
function igLink(value){
 if(typeof value!=='string')return ''
 const m=value.trim().match(/^(?:https?:\/\/(?:(?:www|m)\.)?instagram\.com|(?=\/))\/(?:[\w.]+\/)?(p|reels?|tv|share\/(?:p|reel|r))\/([\w-]+)\/?(?:[?#].*)?$/i)
 return m?'https://www.instagram.com/'+m[1].toLowerCase()+'/'+m[2]:''
}
function instagramRows(json,name,stats){
 const out=[]
 function visit(obj,scope=false,depth=0){
 if(!obj||typeof obj!=='object'||depth>24)return
 if(Array.isArray(obj)){for(const row of obj)visit(row,scope,depth+1);return}
 const map=obj.string_map_data||{}
 const fields=Object.entries(map).filter(([k])=>scope&&norm(k)==="savedon"||/^saved(post|reel|media|video)s?$/.test(norm(k))).map(([,v])=>v)
 if(scope||fields.length){
 const links=[...fields,...(Array.isArray(obj.string_list_data)?obj.string_list_data:[]),obj]
 const urls=new Set(links.map(v=>igLink(v?.href||v?.link||v?.Link||v?.url||v?.value)).filter(Boolean))
 if(!urls.size&&(fields.length||obj.href||obj.string_list_data))stats.skipped++
 for(const href of urls)out.push({href,title:obj.title||obj.Title,caption:obj.caption||map.Caption?.value,creator:obj.creator||map.Username?.value})
 }
 for(const [k,v] of Object.entries(obj)){
 const key=norm(k)
 if(/^(savedsavedmedia|savedposts?|savedmedia|savedreels?|savedcollections?|savedvideos?|saved)$/.test(key))visit(v,true,depth+1)
 else if(/^(yourinstagramactivity|activity|youractivity|instagram)$/.test(key)||scope&&/^(items|posts|media|reels|data|entries|collection|videos|links)$/.test(key))visit(v,scope,depth+1)
 }
 }
 visit(json,Array.isArray(json)&&savedName.test(name))
 return extract({saved_posts:out},1)
}
const ttName=path=>norm(path.split('/').pop().replace(/\.(json|txt)$/i,''))
const ttSection=k=>/^(?:favou?rite|saved|bookmarked)(?:videos?|posts?)(?:list|history)?$/.test(k)
function ttPath(path){
 if(path.split('/').includes('__MACOSX')||path.split('/').pop().startsWith('.'))return false
 const k=ttName(path)
 return /\.(json|txt)$/i.test(path)&&(ttSection(k)||/\.json$/i.test(path)&&/^(?:userdata|tiktok|activity|youractivity|data|export)/.test(k))
}
function ttRead(text,name,stats){
 const out=[]
 stats.files=(stats.files||0)+1
 stats.formats??=new Set()
 function miss(value){
 stats.skipped++
 if(stats.formats.size>=4)return
 const str=String(value)
 const url=str.match(/(?:https?:\/\/)?(?:[\w-]+\.)*(tiktokv?\.com|musical\.ly)\/([^?\s#]*)/i)
 const path=url?.[2].split('/').filter(Boolean).map(x=>/^\d+(?:\.html)?$/.test(x)?'{id}':/^(?:share|video|photo|v|embed|player|item|t|post|aweme|detail)$/i.test(x)?x:'…').join('/')
 stats.formats.add(url?url[1]+'/'+path:typeof value==='object'?'Record fields: '+Object.keys(value||{}).slice(0,6).map(k=>/^(?:date|time|timestamp|link|url|video|id|post|share|item|favorite|aweme|title|description|caption|address|web|data|[_ -])+$/i.test(k)?k:'other').join(', '):/^\d+$/.test(str)?'Numeric value':'No readable TikTok URL')
 }
 function link(value,row={},allowId=false){
 if(typeof value!=='string')return false
 let s=value.replace(/\\\//g,'/').replace(/&amp;/gi,'&').replace(/[\u200b-\u200f\ufeff]/g,'').trim()
 if(/^(?:https?%3a|%68)/i.test(s))try{s=decodeURIComponent(s)}catch{}
 let id=allowId&&/^\d{15,22}$/.test(s)?s:''
 if(!id){
 const raw=s.match(/(?:https?:)?\/\/[^\s<>"']+/i)?.[0]||s
 let url
 try{url=new URL(/^https?:/i.test(raw)?raw:'https://'+raw.replace(/^\/\//,''))}catch{return false}
 if(!/^(?:[\w-]+\.)*(?:tiktokv?\.com|musical\.ly)$/i.test(url.hostname)||url.username||url.password)return false
 let path
 try{path=decodeURIComponent(url.pathname).replace(/\/{2,}/g,'/')}catch{return false}
 id=path.match(/\/(?:videos?|photos?|posts?|v|item|aweme|embed(?:\/v2)?|player\/v1|detail)\/(\d+)(?:\.html)?(?:\/|$|[.,;)])/i)?.[1]
 if(!id)for(const k of ['item_id','video_id','share_item_id','aweme_id','post_id','videoId','itemId']){
 const v=url.searchParams.get(k)
 if(/^\d{15,22}$/.test(v)){id=v;break}
 }
 if(!id&&!/^(?:www\.|vm\.|vt\.|m\.)?tiktok\.com$/i.test(url.hostname))return false
 s='https://'+url.hostname+path
 }
 const u=id?'https://www.tiktok.com/v/'+id+'.html':s
 const found=extract({FavoriteVideos:[{Link:u,Title:row.Title||row.title||row.Description||row.Caption}]},0)
 if(!found.length)return false
 const post=found[0]
 const caption=[row.Caption,row.Description,row.caption,row.description,row.title,row.Title,row.VideoDescription].find(x=>typeof x==='string'&&x.trim())
 if(caption){
 post.caption=caption.slice(0,420)
 post.t=displayTitle(caption).slice(0,95)
 post.c=classify(caption)
 }
 if(id){
 if(/^https:\/\/(?:www\.)?tiktok\.com\/@[\w.-]+\/(?:video|photo)\/\d+\/?$/i.test(s))post.u=s
 else post.u='https://www.tiktokv.com/share/video/'+id+'/'
 if(post.t==='TikTok · '+id+'.html')post.t='TikTok · '+id
 }
 out.push(post)
 return true
 }
 function read(v,depth=0){
 if(depth>20||v==null)return
 if(Array.isArray(v)){for(const r of v)read(r,depth+1);return}
 if(typeof v==='string'){if(!link(v,{},true))miss(v);return}
 if(typeof v!=='object'){miss(v);return}
 let candidate=v,nested=false
 for(const [k,x] of Object.entries(v)){
 const field=norm(k)
 if(ttSection(field)||/^(?:videos?|posts?|items?|list|data|links|videolist|entries|favorites|favourites|videolinklist)$/.test(field)&&typeof x==='object'){
 nested=true;read(x,depth+1);continue
 }
 if(/like|history|message|comment|creator|profile|caption|description|title|music|sound|thumbnail|avatar|author/i.test(field))continue
 if(typeof x==='object'&&x&&/link|url|address/.test(field)){nested=true;read(x,depth+1);continue}
 if(typeof x!=='string')continue
 const direct=/link|url|href|address|^(?:id|video|item|post|aweme)(?:id)?$/.test(field)
 if(direct||/tiktokv?\.com\//i.test(x)){
 candidate=x
 if(link(x,v,direct))return
 }
 }
 if(!nested)miss(candidate)
 }
 function scan(v,depth=0){
 if(!v||typeof v!=='object'||depth>12)return
 for(const [k,x] of Object.entries(v)){
 const field=norm(k)
 if(ttSection(field)){stats.sections++;read(x)}
 else if(/^(?:activity|youractivity|data|tiktok|userdata|userdatatiktok|yourdata|tiktokdata|favorites|favourites|saved|useractivity|activitydata|tiktokuseractivity)$/.test(field))scan(x,depth+1)
 }
 }
 const dedicated=ttSection(ttName(name))
 stats.sections??=0
 if(/\.txt$/i.test(name)){
 if(dedicated){
 stats.sections++
 for(const line of text.split(/\r?\n/)){
 const val=line.replace(/^\s*(?:video\s*id|item\s*id|post\s*id|(?:video\s*)?link|url)\s*[:：]\s*/i,'').trim()
 if(/tiktokv?\.com|https?:|musical\.ly/i.test(val)||/^\d{15,22}$/.test(val)){
 if(!link(val,{},true))miss(val)
 }
 }
 }
 }else{
 const obj=JSON.parse(text.replace(/^\uFEFF/,'').replace(/("(?:video|post|item|aweme)?[_ ]?id"\s*:\s*)(\d{15,22})(?=\s*[,}])/gi,'$1"$2"'))
 if(dedicated){stats.sections++;read(obj)}else scan(obj)
 }
 return out
}
function parseExportText(text,i,name,stats={skipped:0}){
 if(i){
 stats.files=(stats.files||0)+1
 if(!text.trimStart().startsWith('<'))return instagramRows(JSON.parse(text),name,stats)
 }
 if(!i)return ttRead(text,name,stats)
 if(!savedName.test(name)&&name.toLowerCase()!=='saved')return []
 // Read only post anchors. Never render the archive or fetch its resources.
 const items=[]
 for(const match of text.matchAll(/<a\b[^>]*?\shref\s*=\s*["']([^"'<>]+)["'][^>]*>([^<]*)/gi)){
 const href=igLink(cleanText(match[1]))
 if(!href){if(/instagram\.com\/.*(?:p|tv|reels?|share)\//i.test(match[1]))stats.skipped++;continue}
 const end=text.indexOf('<a ',match.index+1)
 const block=text.slice(match.index,end<0?undefined:end)
 const caption=field(block,'Caption').slice(0,3000),creator=field(block,'Username').slice(0,80)
 const short=caption.split(/\s+#|[!?\n]/)[0].trim()
 const label=short.length>65?short.slice(0,65).replace(/\s+\S*$/,'')+'…':short||creator||match[2].trim()
 items.push({href,caption,creator,title:/^(?:https?:|saved post|view post|saved reel)/i.test(label)?'':label})
 }
 return extract({saved_posts:items},1)
}
const norm=x=>x.toLowerCase().replace(/[^a-z]/g,'')
function extract(json,i,file=''){
 const out=[],ig=i===1
 function item(row){
 if(!row||typeof row!=='object')return
 const info=!ig?row:row.string_map_data?.['Saved Post']||row.string_map_data?.['Saved Reels']||row
 let u=info.href||info.Link||info.link||row.string_list_data?.[0]?.href
 if(typeof u!=='string'||!(ig?!!igLink(u):/^https:\/\/(?:(?:www\.|m\.)?tiktok\.com\/(?:@[^/]+\/(?:video|photo)\/\d+|share\/video\/\d+|v\/\d+(?:\.html)?|t\/[\w-]+)|v[tm]\.tiktok\.com\/[\w-]+)\/?(?:[?#].*)?$/i.test(u)))return
 const t=[row.title,row.Title,row.Description].find(v=>typeof v==='string'&&v.trim())?.slice(0,220)||apps[i]+' · '+u.split(/[?#]/)[0].split('/').filter(Boolean).pop()
 const caption=typeof row.caption==='string'?row.caption:'',creator=typeof row.creator==='string'?row.creator:''
 out.push({t,u,c:classify(caption?caption+' '+creator:t+' '+u),a:apps[i],caption,creator})
 }
 const allowed=ig?['savedsavedmedia','savedposts','savedmedia','savedreels']:['favoritevideos','favoritevideolist','favouritevideos','favouritevideolist']
 function walk(obj,depth=0){
 if(!obj||typeof obj!=='object'||depth>4||Array.isArray(obj))return
 for(const [k,v] of Object.entries(obj)){
 if(allowed.includes(norm(k))&&Array.isArray(v))v.forEach(item)
 else if(['activity','youractivity','saved','favorites',...allowed].includes(norm(k)))walk(v,depth+1)
 }}
 if(Array.isArray(json)&&allowed.includes(norm(file.split('/').pop().replace(/\.json$/i,''))))json.forEach(item)
 else walk(json)
 return out
}
async function readExport(file,i,stats={skipped:0}){
 const decode=b=>new TextDecoder().decode(b)
 const limit=100*1024*1024
 if(!/\.zip$/i.test(file.name)){
 if(file.size>limit)throw Error()
 return parseExportText(await file.text(),i,file.name,stats)
 }
 const tail=new DataView(await file.slice(-65557).arrayBuffer())
 let end=tail.byteLength-22
 while(end>=0&&tail.getUint32(end,true)!==0x06054b50)end--
 if(end<0||tail.getUint32(end+12,true)>16000000)throw Error()
 const offset=tail.getUint32(end+16,true)
 const dir=new DataView(await file.slice(offset,offset+tail.getUint32(end+12,true)).arrayBuffer())
 let rows=[],size=0
 for(let p=0;p<dir.byteLength;){
 const n=j=>dir.getUint16(p+j,true),l=j=>dir.getUint32(p+j,true)
 const path=decode(new Uint8Array(dir.buffer,p+46,n(28)))
 if(i?savedPath(path):ttPath(path)){
 if((size+=l(24))>limit||l(20)>limit||![0,8].includes(n(10)))throw Error()
 const pos=l(42),h=new DataView(await file.slice(pos,pos+30).arrayBuffer()),start=pos+30+h.getUint16(26,true)+h.getUint16(28,true)
 const chunk=file.slice(start,start+l(20))
 const stream=n(10)?chunk.stream().pipeThrough(new DecompressionStream('deflate-raw')):chunk.stream()
 let bytes=new Uint8Array(l(24)),cursor=0
 for await(const part of stream){bytes.set(part,cursor);cursor+=part.length}
 rows=rows.concat(parseExportText(decode(bytes),i,path,stats))
 }
 p+=46+n(28)+n(30)+n(32)
 }
 return rows
}
function platform(i){
 let a=apps[i],url=i?'https://accountscenter.instagram.com/info_and_permissions/dyi/':'https://www.tiktok.com/'
 panel.innerHTML='<button class=link onclick="data?connect():landing()">← Back to '+(data?'import options':'home')+'</button><b>'+a.toUpperCase()+' • SAVED ONLY</b><h1>Import saves</h1><p>1. Sign in on '+a+' and request a JSON export. '+(i?'In Accounts Center, choose Export to device, customize your information and select Saved only. Choose All time.':'Choose Favorites if available, or Activity. In the app, go to Settings and privacy → Account → Download your data.')+'</p><a class=external target=_blank rel=noopener href="'+url+'">Open '+a+' ↗</a><p>2. When your download is ready, return here and choose your ZIP or JSON file.</p><input aria-label="Select export" type=file accept=".json,.zip"><small>One-time import. Your file stays in this browser. Only saved post links and available titles or creators are kept. '+(!data?'You’ll unlock or create your library after previewing.':key?'':'Demo changes disappear on refresh.')+'</small><div id=preview role=status></div>'
 if(!i){
 const link=panel.querySelector('a.external')
 link.previousElementSibling.innerHTML='In the <strong>TikTok mobile app</strong>, go to Profile → ☰ → Settings and privacy → Account → Download your data. Choose JSON and request your data.'
 link.remove()
 const step=panel.querySelectorAll('p')[1]
 step.textContent='Include your favorite videos. Drop the export folder or select all ZIP parts together.'
 panel.insertAdjacentHTML('beforeend','<button class=link id=pasteLinks>Paste TikTok links instead</button>')
 $('#pasteLinks').onclick=()=>{const openLinks=()=>{home();add()};if(data)openLinks();else login(openLinks)}
 }
 const preview=$('#preview'),picker=panel.querySelector('input[type=file]')
 let busy=false
 picker.onchange=()=>processFiles(Array.from(picker.files))
 if(i){
 const link=panel.querySelector('a.external')
 link.previousElementSibling.innerHTML='Choose <strong>Saved</strong> and <strong>All time</strong> when requesting your export. Drop the whole folder or select all ZIP parts together.'
 picker.multiple=true
 link.nextElementSibling.remove()
 link.textContent='Request a new export on Instagram ↗'
 link.style.cssText='background:none;color:inherit;text-decoration:underline;font-size:14px'
 panel.append(link)
 }
 {
 picker.multiple=true
 picker.accept=i?'.zip,.html,.htm,.json':'.zip,.json,.txt'
 picker.hidden=true
 picker.nextElementSibling.textContent='Only saved posts are imported. Your files stay in this browser.'
 picker.insertAdjacentHTML('beforebegin',`<div id=dropArea>
 <svg aria-hidden="true" width="52" height="48" viewBox="0 0 52 48" fill="none" stroke="#193b2e" stroke-width="2.3" stroke-linejoin="round" stroke-linecap="round"><path fill="#ffda70" d="M4 36V10Q4 6 8 6H19L25 12H44Q48 12 48 16V36Q48 40 44 40H8Q4 40 4 36Z"/><path d="M26 33V19M19 26L26 19L33 26"/></svg>
 <strong>Drag & drop a ZIP or folder</strong>
 <small>${i?'Saved posts in HTML or JSON work too.':'TikTok JSON or Favorite Videos.txt also works.'}</small>
 <div><button type=button class=primary id=fileButton>Choose files</button><button type=button id=folderButton>Choose folder</button></div></div><input type=file hidden webkitdirectory multiple id=folderPicker>`)
 const area=$('#dropArea'),folder=$('#folderPicker')
 $('#fileButton').onclick=()=>picker.click()
 $('#folderButton').onclick=()=>folder.click()
 if(!('webkitdirectory' in folder))$('#folderButton').hidden=true
 folder.onchange=()=>{processFiles(Array.from(folder.files).filter(f=>i?savedPath(f.webkitRelativePath):ttPath(f.webkitRelativePath)));folder.value=''}
 area.ondragover=e=>{e.preventDefault();e.dataTransfer.dropEffect='copy';area.classList.add('hover')}
 area.ondragleave=e=>{if(!area.contains(e.relatedTarget))area.classList.remove('hover')}
 area.ondrop=e=>{e.preventDefault();area.classList.remove('hover');if(!busy)processFiles(droppedFiles(e.dataTransfer,i))}
 }
 async function processFiles(input){
 if(busy)return
 busy=true
 const startedAt=performance.now(),attempt_id=crypto.randomUUID()
 const track=(event,values={})=>Metrics.send(event,{attempt_id,source:i?'Instagram':'TikTok',elapsed_ms:Math.round(performance.now()-startedAt),...values})
 track('import_started')
 preview.textContent='Looking for saved posts…'
 panel.querySelectorAll('#dropArea button,input').forEach(el=>el.disabled=true)
 try{
 const files=(await input).filter(f=>(i?savedName.test(f.name):/\.(json|txt)$/i.test(f.name))||/\.zip$/i.test(f.name))
 const records=new Map(),stats={files:0,skipped:0,total:0}
 for(const file of files){
 for(const post of await readExport(file,i,stats)){
 stats.total++
 const k=postId(post)
 if(!records.has(k)||post.caption)records.set(k,post)
 }
 }
 if(!preview.isConnected)return
 const list=Array.from(records.values())
 const details=stats.files+' files scanned · '+stats.total+' post links · '+(stats.total-list.length)+' duplicates · '+stats.skipped+' unrecognized entries'+(stats.formats?.size?' · Unread formats (IDs hidden): '+[...stats.formats].join(', '):'')
 if(!list.length){track('import_failed',{outcome:'empty'});preview.textContent=i?details+'. No usable saves found. Select all parts of your Instagram export or request Saved for All time.':details+'. '+(!stats.files?'No TikTok data files detected. Try the extracted folder or the main JSON file.':!stats.sections?'No favorite videos section found. Request a JSON export including your activity or select Favorite Videos.txt. Likes and watch history are excluded.':stats.skipped?'Favorites found. Share only the unread formats above for troubleshooting.':'The favorites section is empty. Check for more export files.');return}
 const counts={}
 for(const post of list)counts[post.c]=(counts[post.c]||0)+1
 const summary=Object.entries(counts).map(([k,v])=>k+' '+v).join(' · ')
 track('import_previewed',{count:list.length,duplicates:stats.total-list.length})
 const report=data?mergeSaves(data.posts,list):null
 if(report&&!report.added&&!report.changes){track('import_completed',{outcome:'unchanged',count:0});preview.textContent=details+'. All posts are up to date.';return}
 preview.innerHTML='<strong>'+list.length+' unique saved posts found</strong>'+(i?'<small>'+details+'</small><small>Missing posts? Check the export date range and include every ZIP part. Stash can only import links in these files.</small>':'<small>'+details+'</small><small>Only favorite videos and posts are included. Likes and watch history are excluded.</small>')+'<small>'+esc(summary)+'</small><small>Matching posts are updated without duplicates. Your edits are kept.</small><button class=primary>'+(report?'Add '+report.added+' · Update '+report.changes:'Import or update saves')+'</button>'
 preview.querySelector('button').onclick=async ev=>{
 ev.target.disabled=true
 const apply=async()=>{
 const result=mergeSaves(data.posts,list),old=data.posts
 data.posts=result.posts
 try{await save()}catch{track('import_failed',{outcome:'storage'});data.posts=old;home();alert('Not enough storage. No changes saved.');return}
 track('import_completed',{outcome:'saved',count:result.added})
 home(true)
 const note=document.createElement('p')
 note.setAttribute('role','status')
 note.textContent=result.added+' added · '+result.changes+' updated · '+(list.length-result.added-result.changes)+' unchanged'
 requestAnimationFrame(()=>{if(data&&page.isConnected&&!page.hidden)(page.querySelector('.heading,.tools')||page.firstElementChild)?.after(note)})
 }
 if(!data)login(apply);else await apply()
 }
 }catch{track('import_failed',{outcome:'invalid'});preview.textContent=i?'Could not read this export. Try Choose folder with the extracted Instagram folder, or select the original ZIP.':'Unable to read this file. Try an extracted JSON export under 100 MB.'}finally{busy=false;picker.value='';panel.querySelectorAll('#dropArea button,input[type=file]').forEach(el=>el.disabled=false)}
 }
}
