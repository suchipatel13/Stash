function cleanText(raw){
 return raw.replace(/<[^>]*>/g,' ').replace(/&(#x[0-9a-f]+|#\d+|amp|quot|apos|lt|gt|nbsp);/gi,(_,code)=>{
 const n=code[0]==='#'?Number(code.slice(1).replace(/^x/i,'0x')):NaN
 return Number.isInteger(n)&&n>=0&&n<=1114111?String.fromCodePoint(n):({amp:'&',quot:'"',apos:"'",lt:'<',gt:'>',nbsp:' '})[code.toLowerCase()]||' '
 }).replace(/\s+/g,' ').trim()
}
function field(block,key){
 return cleanText(block.match(new RegExp('>'+key+'\\s*</td>\\s*<td[^>]*>([\\s\\S]*?)</td>','i'))?.[1]||'')
}
const postId=p=>p.u?.split(/[?#]/)[0].replace(/\/$/,'')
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
const savedName=/(?:^|\/)saved(?:[_ ](?:posts|reels|media|collections))?(?:[_ ]?\d+| \(\d+\))?\.(?:html?|json)$/i
function parseExportText(text,i,name){
 if(!i||!text.trimStart().startsWith('<'))return extract(JSON.parse(text),i,name)
 if(!savedName.test(name)&&name.toLowerCase()!=='saved')return []
 // Read only post anchors. Never render the archive or fetch its resources.
 const items=[]
 for(const match of text.matchAll(/<a\b[^>]*?\shref\s*=\s*["']([^"'<>]+)["'][^>]*>([^<]*)/gi)){
 const href=match[1].replace(/&amp;/gi,'&').split(/[?#]/)[0].replace(/\/$/,'')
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
 if(typeof u!=='string'||!(ig?/^https:\/\/(?:www\.)?instagram\.com\/(?:[^/]+\/)?(?:p|reels?|tv)\/[\w-]+\/?(?:[?#].*)?$/i:/^https:\/\/(?:(?:www\.|m\.)?tiktok\.com\/(?:@[^/]+\/(?:video|photo)\/\d+|share\/video\/\d+|v\/\d+(?:\.html)?|t\/[\w-]+)|v[tm]\.tiktok\.com\/[\w-]+)\/?(?:[?#].*)?$/i).test(u))return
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
async function readExport(file,i){
 const decode=b=>new TextDecoder().decode(b)
 const limit=100*1024*1024
 if(!/\.zip$/i.test(file.name)){
 if(file.size>limit)throw Error()
 return parseExportText(await file.text(),i,file.name)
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
 if((i?savedName:/(^|\/)(?:user_data_tiktok[^/]*|tiktok[_ ]data|activity|your[_ ]activity|favou?rite[_ ]videos)\.json$/i).test(path)){
 if((size+=l(24))>limit||l(20)>limit||![0,8].includes(n(10)))throw Error()
 const pos=l(42),h=new DataView(await file.slice(pos,pos+30).arrayBuffer()),start=pos+30+h.getUint16(26,true)+h.getUint16(28,true)
 const chunk=file.slice(start,start+l(20))
 const stream=n(10)?chunk.stream().pipeThrough(new DecompressionStream('deflate-raw')):chunk.stream()
 let bytes=new Uint8Array(l(24)),cursor=0
 for await(const part of stream){bytes.set(part,cursor);cursor+=part.length}
 rows=rows.concat(parseExportText(decode(bytes),i,path))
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
 step.textContent='Once TikTok prepares the file, download it and select the ZIP or JSON below.'
 step.insertAdjacentHTML('beforebegin','<button class=primary id=pasteLinks>Paste TikTok links instead</button><small>In TikTok, tap Share → Copy link on a video.</small>')
 $('#pasteLinks').onclick=()=>{const openLinks=()=>{home();add()};if(data)openLinks();else login(openLinks)}
 }
 if(i){
 const input=panel.querySelector('input')
 input.accept='.zip,.html,.htm,.json'
 const link=panel.querySelector('a.external')
 link.previousElementSibling.textContent='Choose your original ZIP, or open the saved folder and select the file inside.'
 link.nextElementSibling.innerHTML='<strong>your_instagram_activity → saved</strong><br>Choose saved_posts.html or saved_posts.json.'
 link.textContent='Request a new export on Instagram ↗'
 link.style.cssText='background:none;color:inherit;text-decoration:underline;font-size:14px'
 panel.append(link)
 }
 const preview=$('#preview')
 $('input').onchange=async e=>{
 const file=e.target.files[0];if(!file)return
 preview.textContent='Checking saved posts…'
 e.target.disabled=true
 try{
 if(i&&!file.size){preview.textContent='Open the saved folder and choose saved_posts.html or saved_posts.json inside. You can also choose the original ZIP.';return}
 const list=await readExport(file,i)
 if(!list.length){preview.textContent='No saved posts found. Choose the saved posts file.';return}
 const counts={}
 for(const post of list)counts[post.c]=(counts[post.c]||0)+1
 const summary=Object.entries(counts).map(([k,v])=>k+' '+v).join(' · ')
 const report=data?mergeSaves(data.posts,list):null
 if(report&&!report.added&&!report.changes){preview.textContent='All posts are up to date.';return}
 preview.innerHTML='<strong>'+list.length+' saved posts found</strong><small>'+esc(summary)+'</small><small>Matching posts are updated without duplicates. Your edits are kept.</small><button class=primary>'+(report?'Add '+report.added+' · Update '+report.changes:'Import or update saves')+'</button>'
 preview.querySelector('button').onclick=async ev=>{
 ev.target.disabled=true
 const apply=async()=>{
 const result=mergeSaves(data.posts,list),old=data.posts
 data.posts=result.posts
 try{await save()}catch{data.posts=old;home();alert('Not enough storage. No changes saved.');return}
 home()
 const note=document.createElement('p')
 note.setAttribute('role','status')
 note.textContent=result.added+' added · '+result.changes+' updated · '+(list.length-result.added-result.changes)+' unchanged'
 $('.tools').before(note)
 }
 if(!data)login(apply);else await apply()
 }
 }catch{preview.textContent=i?'Open the saved folder and choose the HTML or JSON file inside (under 100 MB). You can also try the original ZIP.':'Unable to read this file. Try an extracted JSON export under 100 MB.'}finally{e.target.disabled=false;e.target.value=''}
 }
}
