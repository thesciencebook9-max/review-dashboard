// Verified Guide helpers. Needs market-data.js and market-lib.js first.
// Platform reviews below are GENERATED fictional samples for the draft.
const G={};
G.hash=s=>{let h=2166136261;for(const c of s)h=Math.imul(h^c.charCodeAt(0),16777619);return h>>>0};
G.rng=seed=>{let a=G.hash(seed);return()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}};
G.pick=(r,L)=>L[Math.floor(r()*L.length)];
G.hue=tk=>G.hash(tk)%360;
G.cover=(p,cls='')=>{const h=G.hue(p.tk);return `<div class="cover ${cls}" style="--h:${h}"><span>${esc(p.n.split(' ').map(w=>w[0]).join('').slice(0,2))}</span></div>`};
G.platforms=p=>p.sec==='food'?[['google','Google',p.g],['zomato','Zomato',p.z],['swiggy','Swiggy',p.s]].filter(x=>x[2]):p.sec==='stall'?[['google','Google',p.g],['zomato','Zomato',p.z]]:[['google','Google',p.r]];
G.platCount=(p,key)=>{const P=G.platforms(p);if(P.length===1)return p.v;const w={google:.55,zomato:.3,swiggy:.15},tot=P.reduce((a,x)=>a+w[x[0]],0);return Math.max(5,Math.round(p.v*w[key]/tot))};
G.dist=p=>{const r=p.r,c=[0,0,0,0,0];const w5=Math.max(.05,(r-3.2)/1.8),w1=Math.max(.02,(4.6-r)/8);const raw=[w1,w1*1.2,.12+(4.5-r)*.08,.3,w5*1.4].map(x=>Math.max(.02,x));const s=raw.reduce((a,b)=>a+b,0);return raw.map(x=>Math.round(x/s*p.v))};
const FIRST=["Aarav","Ananya","Rohit","Meera","Vikram","Priya","Siddharth","Neha","Kunal","Isha","Aditya","Sneha","Rahul","Pooja","Arjun","Kavya","Nikhil","Riya","Omkar","Shruti","Yash","Tanvi","Harsh","Divya","Sameer","Aditi","Varun","Gauri","Pranav","Manasi","Farhan","Zoya","Joseph","Sara","Tejas","Mrunal"];
const LAST="ABCDGJKMNPRSTVW";
const POOL={
 food:{pos:["The food was fresh and full of flavour.","Service was quick even on a busy evening.","Great place to sit with friends for hours.","Portions are generous for the price.","Staff remembered our usual order, which was a nice touch.","Clean tables and a calm, comfortable space.","Everything we ordered arrived hot and on time.","Would happily come back again this week."],
  neg:["We waited far too long for a simple order.","The food arrived cold and the packaging leaked.","Felt overpriced for what we got.","Staff seemed uninterested when we raised a problem.","Tables were not cleaned between guests.","The quality has dropped compared to last year.","Order was wrong and nobody apologised.","Too noisy to have a conversation."]},
 med:{pos:["Found every medicine on my prescription in one go.","The pharmacist explained the dosage clearly.","Home delivery came faster than promised.","Genuine products and proper bills every time.","Open late, which saved us during a fever at night.","Good discount on monthly medicines.","Staff checked for a cheaper generic without being asked.","Clean, well organised store."],
  neg:["Two of my medicines were out of stock again.","Had to wait in a long queue for a single item.","Asked for a bill and they said the machine was down.","Delivery came three hours late.","Staff were rude when I asked about a substitute.","Prices are higher than other stores nearby.","They gave a different brand without telling me.","Store closes earlier than the board says."]},
 gro:{pos:["Vegetables were fresh and well sorted.","Delivery arrived in the slot I picked.","Prices are fair compared to the supermarkets.","Has everything from staples to snacks.","The owner is friendly and knows regular customers.","Billing is quick even in the evening rush.","Packed carefully, nothing was damaged.","Good quality atta and dal at a fair price."],
  neg:["Got stale tomatoes and soft onions.","Delivery was an hour late with no update.","Charged more than the printed MRP.","Three items were missing from my order.","Billing queue was 15 minutes long.","Found an expired packet on the shelf.","Store is cramped and hard to move around.","Substituted items without asking me."]},
 dent:{pos:["The doctor explained every step before starting.","Root canal was completely painless.","Clinic is spotless and instruments are sterilised in front of you.","Got an appointment the same evening.","Fees were told upfront, no surprises.","Very patient with my kids.","Follow-up call the next day was a nice touch.","Modern equipment and a calm waiting room."],
  neg:["Waited 45 minutes past my appointment time.","Final bill was much higher than quoted.","Felt rushed, the check-up took five minutes.","Kept pushing an expensive treatment I didn't need.","Hard to get through on the phone.","Chair and tray didn't look clean.","Had to come back three times for one filling.","Receptionist was rude about rescheduling."]},
 stall:{pos:["Best vada pav in the area, hot and crisp.","Chutney is spicy and fresh every time.","Quick even when there's a crowd.","Cheap, filling and tasty.","Uncle keeps the counter clean.","Perfect evening snack stop.","Portion is generous for the price.","Oil looks fresh, no heavy feeling after."],
  neg:["Counter and plates didn't look clean.","Waited 20 minutes in the evening rush.","Too oily this time.","Price went up but the size went down.","Nowhere to stand or sit.","Buns were stale.","Water for pani puri looked doubtful.","Gave the wrong order twice."]},
 carp:{pos:["Finished the wardrobe two days early.","Final bill matched the quote exactly.","Finish is smooth and the joints are solid.","Replied within an hour and came the same day.","Cleaned up all the sawdust before leaving.","Suggested a cheaper wood that works just as well.","Fixed a door three others couldn't.","Brought samples so we could choose the laminate."],
  neg:["Work dragged on for three weeks past the date.","Quote went up halfway through.","Edges are rough and drawers stick.","Didn't turn up on the agreed day.","Left sawdust everywhere.","Used cheaper board than we agreed.","Stopped answering calls after the advance.","Hinges came loose in a month."]}};
const SWIG={pos:["Delivery was quick and well packed.","Food reached hot and the portion matched the photo."],neg:["Delivery took over an hour.","Packaging leaked and the food was cold."]};
G.reviews=(p,key)=>{
 const r=G.rng(p.tk+key),S=POOL[p.sec],out=[];
 const mk=(stars,good)=>{const L=good?S.pos:S.neg,sw=key==='swiggy'?(good?SWIG.pos:SWIG.neg):null;
  const th=good?p.good.toLowerCase():p.bad.toLowerCase();
  const lead=good?G.pick(r,[`Really impressed by the ${th}.`,`The ${th} stood out for us.`,`${p.good} is why we keep coming back.`,`Five stars for the ${th}.`,null,null]):G.pick(r,[`${p.bad} has become a real problem here.`,`Disappointed with the ${th} this time.`,`My main issue: ${th}.`,`Not happy with the ${th}.`,null]);
  let t=[lead,G.pick(r,L)].filter(Boolean);if(sw)t.push(G.pick(r,sw));else if(r()>.5)t.push(G.pick(r,L));
  t=[...new Set(t)];const d=new Date(2026,10,28);d.setDate(d.getDate()-Math.floor(r()*330));
  return {name:G.pick(r,FIRST)+' '+LAST[Math.floor(r()*LAST.length)]+'.',stars,text:t.join(' '),date:d,helpful:Math.floor(r()*(good?40:25)),src:key,count:1+Math.floor(r()*60)}};
 const top=[5,5,5,5,4].map(s=>mk(s,true)).sort((a,b)=>b.helpful-a.helpful);
 const low=[1,1,2,2,3].map(s=>mk(s,false)).sort((a,b)=>a.stars-b.stars||b.helpful-a.helpful);
 return {top,low};
};
// reviews written on the Guide (saved in this browser for the draft)
G.KEY='ri_guide_reviews';
G.mine=()=>{try{return JSON.parse(localStorage.getItem(G.KEY)||'[]')}catch(e){return[]}};
// Feedback database: set to your Worker's /feedback URL once it is deployed (see db/README.md),
// e.g. 'https://asli.yourname.workers.dev/feedback'. Empty = save in this browser only.
G.DB_API='';
G.SAMPLE_LISTINGS=true; // the listings in market-data.js are made up; reviews of them are flagged as sample
G.send=d=>G.DB_API?fetch(G.DB_API,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(d),keepalive:true}).then(r=>r.json()).catch(()=>null):Promise.resolve(null);
G.sendReview=(tk,stars,text,name)=>{const p=MKT.find(x=>x.tk===tk);if(!p)return Promise.resolve(null);return G.send({kind:'review',place:{tk,name:p.n,type:p.sec,category:p.c,area:p.a,sample:G.SAMPLE_LISTINGS},rating:stars,text,author:name});};
G.saveMine=L=>{try{localStorage.setItem(G.KEY,JSON.stringify(L));return true}catch(e){return false}};
G.forPlace=tk=>G.mine().filter(x=>x.tk===tk).map(x=>({...x,date:new Date(x.date),src:'guide'}));
G.fmtDate=d=>d.toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'});
G.SRC={google:'Google',zomato:'Zomato',swiggy:'Swiggy',guide:'Asli review'};
G.card=(x,area)=>`<article class="rv"><div class="rvh"><span class="av" style="--h:${G.hash(x.name)%360}">${esc(x.name[0])}</span><div><b>${esc(x.name)}</b><div class="mut sm">${esc(area||'Pune')}${x.count?` · ${x.count} reviews`:''}</div></div><span class="src ${x.src}">${G.SRC[x.src]}</span></div><div class="rvs">${star(x.stars)}<span class="mut sm">${G.fmtDate(x.date)}</span></div><p>${esc(x.text)}</p><div class="rvf"><button type="button" class="hb" data-h="${esc(x.name+x.date)}">👍 Helpful <span>${x.helpful||0}</span></button></div></article>`;
G.LABEL=['','Not good','Could have been better','OK','Good','Great'];
// Asli score: the headline rating, Google + Zomato + Swiggy combined (weighted by review counts). Platform ratings shown beside it.
G.PAB={google:'G',zomato:'Z',swiggy:'S'};
G.ascore=(p,big)=>`<span class="asc${big?' big':''}" title="Asli score: ${G.platforms(p).map(x=>x[1]).join(', ').replace(/, ([^,]*)$/,' and $1')} ratings combined"><b>${p.r.toFixed(1)}</b><small>Asli score</small></span>`;
G.plats=p=>`<span class="aplats">${G.platforms(p).map(([k,l,r])=>`<span class="ap ${k}" title="${l} rating">${l} ${(+r).toFixed(1)}</span>`).join('')}</span>`;
G.platText=p=>G.platforms(p).map(([k,l,r])=>`${l} ${(+r).toFixed(1)}`).join(' · ');
