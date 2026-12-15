/* Run against a local static server. Optional private fixtures never leave localhost. */
const {chromium}=require('playwright'),assert=require('node:assert/strict')
async function test(browser){
 const page=await browser.newPage({viewport:{width:390,height:844}})
 page.setDefaultTimeout(4500)
 const errors=[],requests=[]
 page.on('pageerror',e=>errors.push(e.message))
 await page.route('**/*',r=>{
 const req=r.request()
 if(req.url().startsWith('http://127.0.0.1:8181/'))return r.continue()
 if(req.url().endsWith('/caption')){requests.push(req.postData());return r.fulfill({json:{text:'Easy pasta recipe',creator:'example'},headers:{'Access-Control-Allow-Origin':'*'}})}
 return r.abort()
 })
 const home=()=>page.goto('http://127.0.0.1:8181/')
 const click=name=>page.getByRole('button',{name,exact:true}).first().click()
 const see=text=>page.getByText(text).first().waitFor()
 const upload=async(platform,file)=>{
 await home();await click('Import from '+platform)
 await page.locator('input[type=file]:not([webkitdirectory])').first().setInputFiles(file)
 await page.waitForFunction(()=>document.querySelector('#preview')?.innerText.length>5)
 return page.locator('#preview').innerText()
 }
 const fixture=(name,data)=>({name,mimeType:'application/json',buffer:Buffer.from(data)})
 try{
 await home();await click('Try the demo');await click('My Saves')
 const search=page.getByRole('searchbox')
 await search.fill('healthy desserts');await see(/cottage cheese/i)
 await search.fill('zzzzqqq');await see('No saves here yet')
 await click('Exit demo');await see('Try the demo')
 console.log('Demo, contextual search, empty results, exit passed')
 const labels=[['Quick pasta recipe','Food'],['Weekend in Kyoto itinerary','Travel'],['French tips','Nails'],['SPF serum','Skincare'],['Gym cardio','Fitness'],['Job interview','Jobs'],['Python study plan','Education'],['Bridal makeup','Weddings'],['Concealer','Beauty'],['Autumn outfit','Style'],['Hormone health','Wellness'],['Home decor','Lifestyle'],['Chair workout','Fitness'],['Office chair','Other'],['Thumbnail tutorial','Education'],['Technical interview tutorial','Jobs']]
 const actual=await page.evaluate(rows=>rows.map(([text])=>TikSort.topic(text)),labels)
 const misses=labels.filter((row,i)=>row[1]!==actual[i]);console.log('Synthetic labels',labels.length-misses.length,labels.length,misses)
 if(process.env.IG)assert.match(await upload('Instagram',process.env.IG),/76 unique/)
 if(process.env.TT)assert.match(await upload('TikTok',process.env.TT),/1270 unique/)
 console.log('Private previews checked',!!process.env.IG,!!process.env.TT)
 assert.equal(requests.length,0)
 assert.match(await upload('TikTok',fixture('bad.json','{')),/Unable|No |Could not/)
 const ig=fixture('saved_posts.json',JSON.stringify({saved_saved_media:[{title:'chef',string_map_data:{'Saved on':{href:'https://www.instagram.com/p/Example123/'}}}],likes:[{href:'https://www.instagram.com/p/IgnoreMe/'}]}))
 assert.match(await upload('Instagram',ig),/1 unique/)
 await click('Import or update saves');await page.uncheck('#sortConsent');for(const field of ['secret','repeat'])await page.fill('#'+field,'Pass8765');await page.locator('form button[type=submit]').click();await see('1 saves');await page.evaluate(()=>localStorage.clear())
 const rows=Array.from({length:1270},(_,i)=>({Link:'https://www.tiktokv.com/share/video/'+(7710000000000000000n+BigInt(i))+'/'}))
 const tt=list=>fixture('user_data.json',JSON.stringify({Activity:{'Favorite Videos':{FavoriteVideoList:list},'Like List':[rows[8]]}}))
 assert.match(await upload('TikTok',tt([...rows,rows[0]])),/1270 unique[\s\S]*1 duplicates/)
 console.log('Invalid file, Instagram, large TikTok preview and deduplication passed')
 assert.match(await upload('TikTok',tt([rows[0]])),/1 unique/)
 await click('Import or update saves')
 for(const field of ['secret','repeat'])await page.fill('#'+field,'Pass8765')
 await page.locator('form button[type=submit]').click()
 await see(/Easy pasta recipe/i)
 assert.deepEqual(requests,[rows[0].Link.split('/').at(-2)])
 await click('Lock library');await click('Unlock existing library')
 await page.fill('#secret','Pass8765');await page.locator('form button[type=submit]').click()
 await see(/Easy pasta recipe/i);assert.equal(requests.length,1)
 console.log('Automatic sorting with mocked caption and encrypted reload passed')
 assert.deepEqual(misses,[]);assert.deepEqual(errors,[])
 }finally{console.log('Page errors',errors);await page.close()}
}
;(async()=>{const b=await chromium.launch({executablePath:process.env.CHROMIUM||undefined});try{await test(b)}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1})
