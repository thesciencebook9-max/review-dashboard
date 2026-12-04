// Shared helpers for the Market Index pages
const ALL=typeof MKT!=='undefined'?MKT:[];
const $=id=>document.getElementById(id);
const esc=x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pct=v=>v+'%',min=v=>v+' min';
// KPI: key, label, format, higher is better (1/0/null), meaning
const SEC={
 food:{l:'Cafés & restaurants',type:'Cuisine',hash:'cafes',k:[['wait','Avg wait',min,0,'Wait time guests mention in reviews'],['reply','Reply rate',pct,1,'Share of reviews the owner answered'],['two','₹ for two',v=>'₹'+v,null,'Typical bill for two people']]},
 med:{l:'Medical stores',type:'Store type',hash:'medical',k:[['stock','In stock',pct,1,'Reviews that found the medicine they needed'],['deliv','Delivery time',min,0,'Average home delivery time'],['help','Helpful staff',pct,1,'Reviews praising pharmacist advice'],['disc','Discount',pct,1,'Typical discount on MRP']]},
 gro:{l:'Grocery',type:'Store type',hash:'grocery',k:[['fresh','Freshness',pct,1,'Reviews calling produce fresh'],['ontime','On-time delivery',pct,1,'Orders delivered in the promised slot'],['stock','In stock',pct,1,'Orders with no missing items'],['bill','Billing wait',min,0,'Queue time at the counter']]},
 dent:{l:'Dentists',type:'Speciality',hash:'dentists',k:[['wait','Waiting time',min,0,'Time in the waiting room past the appointment'],['pain','Pain-free',pct,1,'Reviews saying treatment was painless'],['fees','Clear fees',pct,1,'Reviews saying costs were explained upfront'],['same','Same-day slots',pct,1,'Patients seen on the day they called']]},
 stall:{l:'Food stands',type:'Stand type',hash:'food-stands',k:[['hyg','Hygiene',pct,1,'Reviews calling the stand clean'],['wait','Wait',min,0,'Typical wait at peak time'],['plate','₹ per plate',v=>'₹'+v,null,'Typical price of one plate'],['taste','Taste',pct,1,'Reviews praising the taste']]},
 carp:{l:'Carpenters',type:'Service',hash:'carpenters',k:[['ontime','On-time finish',pct,1,'Jobs finished by the promised date'],['quote','Quote kept',pct,1,'Final bill matched the quote'],['resp','Response time',v=>v+' hrs',0,'Hours to reply to a new enquiry'],['finish','Finish quality',pct,1,'Reviews praising the finish']]}};
// Size bands by total verified reviews
const BANDS=[['u100','Under 100',0,100],['100','100–200',100,200],['200','200–500',200,500],['500','500–1k',500,1000],['1k','1k–2k',1000,2000],['2k','2k+',2000,1e9]];
const band=v=>BANDS.find(b=>v>=b[2]&&v<b[3]);
const wavg=(L,k)=>L.length?L.reduce((a,p)=>a+p[k]*p.v,0)/L.reduce((a,p)=>a+p.v,0):0;
const kavg=(L,k)=>L.reduce((a,p)=>a+p.k[k],0)/L.length;
const mode=(L,k)=>{const m={};L.forEach(p=>m[p[k]]=(m[p[k]]||0)+1);return Object.entries(m).sort((a,b)=>b[1]-a[1])[0]?.[0]||'–'};
const chg=c=>{c=Math.round(c*100)/100;return c===0?'<span class="mut">• 0.00</span>':`<span class="${c>0?'up':'dn'}">${c>0?'▲ +':'▼ '}${Math.abs(c).toFixed(2)}</span>`};
const fk=(f,v)=>f[2](Math.round(v));
const MONTHS=(()=>{const o=[],d=new Date(2026,10,1);for(let i=11;i>=0;i--){const x=new Date(d.getFullYear(),d.getMonth()-i,1);o.push(x.toLocaleDateString('en-GB',{month:'short',year:'2-digit'}));}return o;})();
const spark=(h,w=80,ht=24)=>{const mn=Math.min(...h),mx=Math.max(...h),rg=mx-mn||1,up=h[h.length-1]>=h[0];return `<svg width="${w}" height="${ht}" viewBox="0 0 ${w} ${ht}" aria-hidden="true" style="display:block;margin-left:auto"><polyline fill="none" stroke="var(--${up?'up':'dn'})" stroke-width="1.6" stroke-linejoin="round" points="${h.map((v,i)=>`${(i*(w-2)/(h.length-1)+1).toFixed(1)},${(ht-2-((v-mn)/rg)*(ht-4)).toFixed(1)}`).join(' ')}"/></svg>`};
const rankIn=(p,L)=>[...L].sort((a,b)=>b.r-a.r||b.v-a.v).findIndex(x=>x.tk===p.tk)+1;
const star=r=>`<span class="stars" style="--r:${r}" role="img" aria-label="${(+r).toFixed(1)} out of 5 stars">★★★★★</span>`;
