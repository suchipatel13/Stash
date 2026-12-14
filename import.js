const savedName=/(?:^|\/)saved(?:[_ ](?:posts|reels|media|collections))?(?:[_ ]?\d+| \(\d+\))?\.(?:html?|json)$/i
function parseExportText(text,i,name){
 if(!i||!text.trimStart().startsWith('<'))return extract(JSON.parse(text),i,name)
 if(!savedName.test(name)&&name.toLowerCase()!=='saved')return []
 // Read only post anchors. Never render the archive or fetch its resources.
 const items=[]
 for(const match of text.matchAll(/<a\b[^>]*?\shref\s*=\s*["']([^"'<>]+)["'][^>]*>([^<]*)/gi)){
 const href=match[1].replace(/&amp;/gi,'&').split(/[?#]/)[0].replace(/\/$/,'')
 const label=match[2].trim()
 items.push({href,title:/^(?:https?:|saved post|view post|saved reel)/i.test(label)?'':label})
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
 out.push({t,u,c:classify(t+' '+u),a:apps[i]})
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
 const list=await readExport(file,i),seen=new Set((data?.posts||[]).map(p=>p.u?.split(/[?#]/)[0]))
 const fresh=list.filter(p=>{let k=p.u.split(/[?#]/)[0];if(seen.has(k))return false;seen.add(k);return true})
 if(!fresh.length){preview.textContent=list.length?'All these saves are already in Stash.':'No saved posts found. Try the extracted '+(i?'saved_posts.html or saved_posts.json':'TikTok data JSON')+' file.';return}
 preview.innerHTML='<strong>'+fresh.length+' saved post'+(fresh.length===1?'':'s')+'</strong><small>'+fresh.slice(0,3).map(p=>esc(p.t)).join('<br>')+'</small><button class=primary>Import '+fresh.length+' into Stash</button>'
 preview.querySelector('button').onclick=async ev=>{
 ev.target.disabled=true
 if(!data){login(async()=>{
 const existing=new Set(data.posts.map(p=>p.u?.split(/[?#]/)[0]))
 const unique=fresh.filter(p=>!existing.has(p.u.split(/[?#]/)[0]))
 const original=data.posts;data.posts=unique.concat(original)
 try{await save();home()}catch{data.posts=original;alert('Storage full. Import was not saved.');home()}
 });return}
 let old=data.posts;data.posts=fresh.concat(old)
 try{if(key)await save();home()}catch{data.posts=old;preview.textContent='Storage full. No new posts saved.'}
 }
 }catch{preview.textContent=i?'Open the saved folder and choose the HTML or JSON file inside (under 100 MB). You can also try the original ZIP.':'Unable to read this file. Try an extracted JSON export under 100 MB.'}finally{e.target.disabled=false;e.target.value=''}
 }
}
