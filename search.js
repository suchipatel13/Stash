// Local concept search. Explicit terms outrank suggested associations.
const StashSearch=(()=>{
 const normalize=s=>String(s||'').normalize('NFKD').toLowerCase().replace(/[\u0300-\u036f]/g,'').replace(/[^\p{L}\p{M}\p{N}]+/gu,' ').trim()
 const phrases=s=>normalize(s).replace(/\b(san francisco|sf|sfo)\b/g,'sf').replace(/\b(bay area|bayarea)\b/g,'bayarea').replace(/\bdate nights?\b/g,'datenight').replace(/\bhigh protein\b/g,'highprotein').replace(/\bskin care\b/g,'skincare').replace(/\bhair styles?\b/g,'hairstyle').replace(/\bcoffee shops?\b/g,'cafe')
 const concepts={
 dessert:[/dessert|sweet treat|brownie|cookie|pudding|gelato|ice cream|cake|tiramisu|mousse|fudge|pastry|churro/],
 chocolate:[/chocolate|cocoa|cacao|🍫/,/brownie|mudcake|fudgy/],
 healthy:[/healthy|nutritious|wholesome|low calorie|low sugar|sugar free/,/cottage cheese|greek yogurt|oats|highprotein|protein powder/],
 highprotein:[/highprotein|protein packed|protein rich/,/cottage cheese|greek yogurt|protein powder|whey|protein brownie/],
 restaurant:[/restaurant|eatery|bistro|dining|dine at|food spot|ramen spot|cafe|bakery|izakaya/,/foodie|brunch spot|ramen spot|eats\b|dinner spot|pizzeria|tasting menu/],
 recipe:[/recipe|ingredients|how to make|homemade|meal prep|instructions/,/cooking|stir fry|pasta|rice bowl|brownie|cookies/],
 wedding:[/wedding|bride|bridal|shaadi|mehndi|sangeet|haldi|groom|bridesmaid/],
 indian:[/india|desi|punjab|maharashtr|bollywood|gujarati|kanjeevaram/,/southasian|south asian|mehndi|haldi|sangeet|saree|tikka|naan|paneer/],
 hairstyle:[/hairstyl|hairdo|updo|ponytail|braids?|hair by|bridalhair|hair inspo|hair tutorial|half up|hair bun/,/hairartist|makeup and hair|hair and makeup/],
 hike:[/hike|hiking|trail|trekking|nature walk/],
 waterfall:[/waterfall|cascade|\bfalls\b/],
 datenight:[/datenight|romantic|date idea|couples night/,/dinner|dining|dine at|restaurant|sunset|cocktail|tasting menu|rooftop|jazz|wine bar/],
 sf:[/\bsf\b|sanfrancisco|sffood|sfeats|sfguide|sfdate/],
 cafe:[/coffee|cafe|espresso|latte|matcha bar/],
 easy:[/easy|quick|simple|beginner|one pot|one pan|no bake|effortless/],
 skincare:[/skincare|serum|acne|sunscreen|spf\b|moisturiz/],
 jobs:[/\bjobs?\b|hiring|interview|career|resume|internship/],
 vegetarian:[/vegetarian|veggie|meatless|vegan/],
 travel:[/travel|trip|itinerary|vacation|holiday|tourism/]
 }
 const alias={desserts:'dessert',sweets:'dessert',recipes:'recipe',restaurants:'restaurant',bridal:'wedding',weddings:'wedding',hairstyles:'hairstyle',hiking:'hike',hikes:'hike',trails:'hike',trail:'hike',waterfalls:'waterfall',quick:'easy',simple:'easy',cafes:'cafe',career:'jobs',job:'jobs',vacation:'travel'}
 const skip=new Set('a an the i my we you me show give find want looking remember saved save post posts reel reels video videos that those this these one from for of in near at on and with around by about to was where is it some ideas idea places place how make can please any saw had there'.split(' '))
 function parse(query){
 let limit=null
 const q=phrases(query).replace(/\b(under|less than|within|up to|at most) (\d+) *(?:minutes?|mins?|m)\b/,(_,op,n)=>{limit={n:+n,inclusive:!['under','less than'].includes(op)};return ' '})
 const words=[...new Set(q.split(' ').filter(Boolean).filter(w=>!skip.has(w)).map(w=>alias[w]||w))]
 return {words:words.length||limit?words:normalize(query).split(' ').filter(Boolean),limit}
 }
 function total(p){
 const label=normalize([p.t,p.tags].join(' ')),body=normalize(p.caption)
 const re=/\b(?:ready in|total time|total cook time|total cooking time|takes just|takes only|made in|done in|made within|from start to finish in) (\d+) *(?:minutes?|mins?|m)\b/
 const m=body.match(re)||label.match(re)||label.match(/^(\d+) *(?:minute|min)\b/)||normalize(p.tags).match(/\b(\d+) *(?:minutes?|mins?)$/)
 return m?Number(m[1]):null
 }
 function run(posts,query,source){
 const {words,limit}=parse(query),out=[]
 posts.forEach((p,i)=>{
 if(source&&source!==p.a)return
 if(!words.length&&!limit){out.push({...p,i});return}
 const title=phrases([p.t,p.tags,p.creator,p.c,p.a].join(' ')),body=title+' '+phrases(p.caption)+' '+(p.caption?.includes('🍫')?'🍫':'')
 const link=normalize(p.u)
 let score=0,notes=[],reasons=[],strong=0
 for(const w of words){
 const rule=concepts[w]
 const direct=rule?rule[0].test(body):body.includes(w)||link.includes(w)
 if(direct){strong++;score+=title.includes(w)?9:5;continue}
 if(w==='recipe'&&/brunch spot|restaurant review|restaurant menu/.test(body))return
 if(rule?.[1]?.test(body)){
 score+=2
 const clue=body.match(rule[1])[0]
 notes.push(w==='datenight'?'Date idea':w==='highprotein'?'Protein amount unverified':w==='healthy'?'Related ingredient':w==='chocolate'?'Chocolate unconfirmed':w==='indian'?'Related style or cuisine':'Related match')
 reasons.push(clue);continue
 }
 if(w==='easy'&&words.length>1){notes.push('Difficulty unknown');continue}
 return
 }
 if(limit){
 const n=total(p)
 if(n===null){
 const steps=[...body.matchAll(/\b(\d+) *(minutes?|mins?|hours?|hrs?)\b/g)]
 if(steps.some(m=>{const t=Number(m[1])*(m[2].startsWith('h')?60:1);return limit.inclusive?t>limit.n:t>=limit.n}))return
 if(!words.length)return;notes.push('Total time unknown')}
 else if(limit.inclusive?n>limit.n:n>=limit.n)return
 else{score+=7;reasons.push(n+' min')}
 }
 const detail=[...new Set([...notes,...reasons])].join(' · ')
 out.push({...p,i,score:score+strong*2,related:!!notes.length,detail})
 })
 return out.sort((a,b)=>Number(!!a.related)-Number(!!b.related)||(b.score||0)-(a.score||0)||a.i-b.i)
 }
 return {run}
})()
