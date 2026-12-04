// Asli assistant: answers questions from the listings data (MKT) in the browser.
// No outside AI service: it reads the question, works out type, area, filters and sort, then answers from data.
// Needs market-data.js, market-lib.js, guide-lib.js.
const BOT={};
BOT.AREAS=[...new Set(ALL.map(p=>p.a))];
BOT.SYN=[[/dent|teeth|tooth|braces|root canal|implant/,'dent'],[/carpent|furnit|wood|wardrobe|modular|door|window|cupboard/,'carp'],[/pharm|chemist|medic|medicine|drug|tablet/,'med'],[/grocer|kirana|vegetable|fruit|supermarket|organic|ration|provision|atta|dal/,'gro'],[/stall|stand|street|vada|pav|misal|pani ?puri|chaat|momo|chai|bhurji|kulfi|sandwich|juice|snack/,'stall'],[/caf|coffee|restaurant|biryani|dosa|thali|bakery|cake|dessert|chinese|north indian|south indian|pizza|lunch|dinner|breakfast|eat|food|date|family/,'food']];
BOT.NOUN={food:['café or restaurant','cafés and restaurants'],med:['medical store','medical stores'],gro:['grocery store','grocery stores'],dent:['dentist','dentists'],stall:['food stand','food stands'],carp:['carpenter','carpenters']};
// KPI intents: words -> [sector or null, kpi key]
BOT.KPI=[[/fast(est)? deliver|quick deliver|deliver(s|y)? fast/,null,'deliv'],[/on.?time|punctual|deliver(s|ed)? on time/,null,'ontime'],[/short(est)? wait|no wait|quick|less wait|fast service/,null,'wait'],[/clean|hygien/,null,'hyg'],[/painless|pain.?free|no pain|gentle/,'dent','pain'],[/same.?day|urgent|emergency|today/,'dent','same'],[/fee|transparen|hidden charge|honest price/,'dent','fees'],[/fresh/,'gro','fresh'],[/discount|cheap(est)? medicine|offer/,'med','disc'],[/in stock|availab/,null,'stock'],[/helpful|advice|knowledg/,'med','help'],[/quote|estimate|honest/,'carp','quote'],[/respond|reply fast|call back|response/,'carp','resp'],[/finish|quality|neat/,'carp','finish'],[/tast/,'stall','taste'],[/billing|queue|counter/,'gro','bill']];
BOT.parse=raw=>{
 const q=' '+raw.toLowerCase().replace(/[?!.,]/g,' ')+' ';
 const o={q,sec:'',area:'',cat:'',n:5,sort:'score',max:null,kpi:null,names:[]};
 const s=BOT.SYN.find(([re])=>re.test(q));if(s)o.sec=s[1];
 o.area=BOT.AREAS.find(a=>q.includes(a.toLowerCase()))||'';
 const cats=[...new Set(ALL.map(p=>p.c))];const c=cats.find(x=>q.includes(x.toLowerCase()))||cats.find(x=>x.split(/[ (]/)[0].length>=4&&q.includes(' '+x.split(/[ (]/)[0].toLowerCase()));if(c&&!/carpent|dent/.test(q)){o.cat=c;o.sec=ALL.find(p=>p.c===c).sec;}
 if(/24.?hour|open late|night|midnight/.test(q)){o.sec='med';o.cat='24-hour pharmacy';}
 const m=q.match(/(?:top|best|show|list)\s+(\d{1,2})/);if(m)o.n=Math.min(10,Math.max(1,+m[1]));
 const pm=q.match(/(?:under|below|less than|within|upto|up to)\s*(?:rs\.?|₹|inr)?\s*(\d{2,5})/);if(pm)o.max=+pm[1];
 if(/cheap|budget|afford|low price|inexpensive/.test(q))o.sort='cheap';
 if(/rising|trending|improv|getting better|up and coming/.test(q))o.sort='rise';
 if(/worst|avoid|lowest|bad|slipping|falling|declin/.test(q))o.sort='worst';
 if(/most review|popular|famous|busiest/.test(q))o.sort='pop';
 const k=BOT.KPI.find(([re,sec])=>re.test(q)&&(!sec||!o.sec||sec===o.sec));if(k){o.kpi=k[2];if(k[1]&&!o.sec)o.sec=k[1];}
 o.names=ALL.filter(p=>{const n=p.n.toLowerCase();return q.includes(' '+n+' ')||(n.length>8&&q.includes(n.split(' ').slice(0,2).join(' ')))}).sort((a,b)=>b.n.length-a.n.length);
 return o;};
BOT.score=p=>(p.r*p.v+4*60)/(p.v+60)+p.t*1.5; // rating, shrunk toward 4.0 for places with few reviews
BOT.price=p=>p.sec==='food'?p.k.two:p.sec==='stall'?p.k.plate:null;
BOT.card=p=>`<a class="bc" href="guide-place.html#${p.tk}">${G.cover(p)}<div><b>${esc(p.n)}</b><div class="rs">${G.ascore(p)}${star(p.r)}<span class="mut">(${p.v.toLocaleString('en-IN')})</span></div><div class="mut sm">${G.platText(p)}</div><span class="mut sm">${esc(p.c)} · ${esc(p.a)}${BOT.price(p)?` · ₹${BOT.price(p)}${p.sec==='food'?' for two':' a plate'}`:''}</span></div></a>`;
BOT.kpiFor=(sec,key)=>SEC[sec]?.k.find(f=>f[0]===key);
BOT.answer=raw=>{
 const o=BOT.parse(raw),q=o.q;
 if(/^\s*(hi|hello|hey|namaste|hii+)\b/.test(q)&&q.trim().split(' ').length<3)return {t:`heyy, namaste! i'm Asli 👋 ask me stuff like “best dentist in NIBM”, “cheap vada pav in Wanowrie” or “which pharmacy delivers fastest”.`};
 if(/how .*(rating|rank|pick|verify|work)|what is asli|fake review|trust/.test(q))return {t:`sooo the <b>Asli score</b> is our main rating. It combines Google, Zomato and Swiggy ratings, weighted by how many reviews each platform has, and we show each platform's own rating next to it. We remove duplicates, copy-paste reviews and sudden bursts, and recent months count most. Businesses can't pay to rank higher. My picks use the rating, the number of reviews, the 3-month trend and each type's KPIs.`};
 // compare two places
 if(o.names.length>=2&&/compare|vs|versus|or|better/.test(q)){const [a,b]=o.names;const rows=[['Asli score',`<b>${a.r.toFixed(2)}</b>`,`<b>${b.r.toFixed(2)}</b>`],...['google','zomato','swiggy'].filter(k=>G.platforms(a).some(x=>x[0]===k)||G.platforms(b).some(x=>x[0]===k)).map(k=>{const v=p=>{const x=G.platforms(p).find(y=>y[0]===k);return x?(+x[2]).toFixed(1):'–'};return [{google:'Google',zomato:'Zomato',swiggy:'Swiggy'}[k],v(a),v(b)]}),['Reviews',a.v.toLocaleString('en-IN'),b.v.toLocaleString('en-IN')],['3-month trend',chg(a.t),chg(b.t)],['Praised for',esc(a.good),esc(b.good)],['Top complaint',esc(a.bad),esc(b.bad)]];
  if(a.sec===b.sec)SEC[a.sec].k.forEach(f=>rows.push([f[1],f[2](a.k[f[0]]),f[2](b.k[f[0]])]));
  const w=BOT.score(a)>=BOT.score(b)?a:b;
  return {t:`okayy so here's the side-by-side. ngl i'd go with <b>${esc(w.n)}</b>.`,h:`<table class="bt"><thead><tr><th></th><th>${esc(a.n)}</th><th>${esc(b.n)}</th></tr></thead><tbody>${rows.map(r=>`<tr><td>${r[0]}</td><td>${r[1]}</td><td>${r[2]}</td></tr>`).join('')}</tbody></table>`};}
 // one place
 if(o.names.length===1&&!o.sec||o.names.length===1&&/how|good|review|about|worth|tell|rating|complain|like/.test(q)){const p=o.names[0],S=SEC[p.sec],peers=ALL.filter(x=>x.sec===p.sec&&x.a===p.a);
  const k=S.k.map(f=>`${f[1]} ${f[2](p.k[f[0]])}`).join(' · ');
  const top=G.reviews(p,'google').top[0],low=G.reviews(p,'google').low[0];
  return {t:`okayy so <b>${esc(p.n)}</b> has an <b>Asli score of ${p.r.toFixed(2)} ★</b> (${G.platText(p)}) from ${p.v.toLocaleString('en-IN')} verified reviews, #${rankIn(p,peers)} of ${peers.length} ${BOT.NOUN[p.sec][1]} in ${esc(p.a)}, ${p.t>=0?'up':'down'} ${Math.abs(p.t).toFixed(2)} in 3 months. Customers praise the ${esc(p.good.toLowerCase())}; the top complaint is ${esc(p.bad.toLowerCase())}. ${k}.<br><br>Top review: “${esc(top.text)}”<br>Lowest review: “${esc(low.text)}”`,h:BOT.card(p)};}
 if(!o.sec&&!o.cat&&!o.area&&!o.kpi&&o.sort==='score')return {t:`sooo i know ${ALL.length} verified places around Pune, ask away: cafés and restaurants, food stands, medical stores, grocery shops, dentists and carpenters. Try “top 5 cafés in Wanowrie”, “pain-free dentist”, “carpenter who keeps to the quote” or “compare two places by name”.`};
 // list answer
 let L=ALL.filter(p=>(!o.sec||p.sec===o.sec)&&(!o.cat||p.c===o.cat)&&(!o.area||p.a===o.area));
 if(o.max!=null){const before=L.length;L=L.filter(p=>BOT.price(p)!=null&&BOT.price(p)<=o.max);if(!L.length&&before)return {t:`I couldn't find ${o.sec?BOT.NOUN[o.sec][1]:'places'}${o.area?' in '+esc(o.area):''} under ₹${o.max}. maybe stretch the budget a lil?`};}
 const f=o.kpi&&o.sec?BOT.kpiFor(o.sec,o.kpi):null;
 if(o.kpi&&!o.sec){const secs=Object.keys(SEC).filter(s=>BOT.kpiFor(s,o.kpi));if(secs.length===1){o.sec=secs[0];L=L.filter(p=>p.sec===o.sec);}}
 const F=f||(o.kpi&&o.sec?BOT.kpiFor(o.sec,o.kpi):null);
 const sorts={score:(a,b)=>BOT.score(b)-BOT.score(a),cheap:(a,b)=>(BOT.price(a)??1e9)-(BOT.price(b)??1e9)||b.r-a.r,rise:(a,b)=>b.t-a.t,worst:(a,b)=>a.r-b.r,pop:(a,b)=>b.v-a.v};
 if(F)L.sort((a,b)=>F[3]===0?a.k[F[0]]-b.k[F[0]]:b.k[F[0]]-a.k[F[0]]);else L.sort(sorts[o.sort]);
 const R=L.slice(0,o.n);if(!R.length)return {t:`hmm nothing matching${o.area?' in '+esc(o.area):''} yet. try another area or type? and if you know a good one, add it and get ₹50 credit!`};
 const pl=w=>/\s/.test(w)?w:w.endsWith('y')?w.slice(0,-1)+'ies':w+'s';
 const noun=o.cat?pl(o.cat.toLowerCase()):o.sec?BOT.NOUN[o.sec][1]:'places';
 const what=F?`${noun} ranked by ${F[1].toLowerCase()}`:o.sort==='cheap'?`budget ${noun}`:o.sort==='rise'?`${noun} rising fastest`:o.sort==='worst'?`lowest-rated ${noun}`:o.sort==='pop'?`most reviewed ${noun}`:`top ${noun}`;
 const lines=R.map((p,i)=>`${i+1}. <b>${esc(p.n)}</b>, Asli score ${p.r.toFixed(1)} ★ (${G.platText(p)}), ${esc(p.a)}${F?` · ${F[1]} ${F[2](p.k[F[0]])}`:o.sort==='rise'?` · ${chg(p.t)}`:BOT.price(p)&&(o.sort==='cheap'||o.max)?` · ₹${BOT.price(p)}`:''} · ${o.sort==='worst'?'complaint: '+esc(p.bad.toLowerCase()):'praised for '+esc(p.good.toLowerCase())}`).join('<br>');
 return {t:`okayy so here are the ${R.length} ${what}${o.area?' in '+esc(o.area):' in Pune'}${o.max?` under ₹${o.max}`:''}:<br>${lines}${o.sort==='worst'?'<br><br>umm these get the most complaints, tap one to see why.':''}`,h:`<div class="bcs">${R.map(BOT.card).join('')}</div>`};
};
