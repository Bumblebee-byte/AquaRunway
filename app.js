const $=s=>document.querySelector(s),num=n=>n.toLocaleString('en-IN'),rs=n=>'₹'+num(n)
const p={stock:72000,capacity:100000,use:18000,supply:12000,reserve:12000,size:6000,price:900,growth:0,outage:0}
let days=30,result
const fields={stock:'Water now (L)',capacity:'Tank capacity (L)',use:'Daily use (L)',supply:'Daily inflow (L)',reserve:'Target reserve (L)',size:'Tanker load (L)',price:'Price per trip (₹)'}
const scenario={growth:'Demand change (%)',outage:'Days without inflow'}
function inputs(target,labels){
 $(target).innerHTML=Object.entries(labels).map(([k,v])=>`<label>${v}<input type="number" required min="${k==='growth'?-90:['capacity','size','use'].includes(k)?1:0}" max="${k==='growth'?200:k==='outage'?90:k==='price'?100000:100000000}" id="${k}" value="${p[k]}"></label>`).join('')
}
inputs('#scenario',scenario)
const date=i=>{let d=new Date();d.setDate(d.getDate()+i-1);return d.toLocaleDateString('en-GB',{day:'numeric',month:'short'})}
function chart(){
 const w=Math.max(260,$('#chart').clientWidth),h=170,x=i=>48+(w-72)*i/days,y=v=>12+h*(1-v/p.capacity)
 const line=(key,color,dash)=>'<polyline fill="none" stroke="'+color+'" stroke-width="2.5" stroke-dasharray="'+dash+'" points="'+[p.stock,...result.rows.map(r=>r[key])].map((v,i)=>x(i)+','+y(v)).join(' ')+'"/>'
 $('#chart').innerHTML=`<svg width="100%" height="214" role="img" aria-label="Projected closing stock in litres"><g font-size="11" fill="#636870">${[0,.5,1].map(f=>`<text y="${y(f*p.capacity)+4}">${Intl.NumberFormat('en',{notation:'compact'}).format(f*p.capacity)} L</text><path stroke="#e6e9ec" d="M48 ${y(f*p.capacity)}H${w-24}"/>`).join('')}${[0,Math.ceil(days/2),days].map(i=>`<text text-anchor="middle" x="${x(i)}" y="207">${i?date(i):'Start'}</text>`).join('')}</g>${line('level','#0071e3','none')}${line('base','#79818c','5 5')}</svg>`
}
function draw(){
 result=forecast(p,days)
 const {rows,total,cost,empty,demand,short}=result,first=rows.find(r=>r.trips),pct=Math.round(p.stock/p.capacity*100)
 $('#gauge').innerHTML=`<svg viewBox="0 0 200 200" role="img" aria-label="${pct}% full"><circle cx="100" cy="100" r="92" stroke="#e8f2ff" stroke-width="13" fill="#f6faff"/><circle cx="100" cy="100" r="92" stroke="#0071e3" stroke-width="13" fill="none" pathLength="100" stroke-dasharray="${pct} 100" stroke-linecap="round" transform="rotate(-90 100 100)"/><text x="100" y="101" text-anchor="middle" font-weight="600" font-size="43">${pct}%</text><text x="100" y="127" text-anchor="middle" fill="#4c6174" font-size="15">${num(p.stock)} L left</text></svg>`
 $('#run').textContent=empty===null?'Over '+days+' days':empty===0?'Empty now':'Empty by '+date(empty)
 $('#action').textContent=short?'Shortfall of '+num(short)+' L even with deliveries. Review storage and demand.':first?'Arrange '+first.trips+' tanker '+(first.trips===1?'trip':'trips')+' for '+date(first.day)+' to protect your reserve.':'No tanker trips needed in this period.'
 $('#metrics').innerHTML=[['Water needed',num(days*demand)+' L'],['Tanker trips',num(total)],['Estimated cost',rs(cost)]].map(([k,v])=>'<div><small>'+k+'</small><strong>'+v+'</strong></div>').join('')
 chart()
 $('#note').textContent='Full loads of '+num(p.size)+' L at '+rs(p.price)+' each. All dates start today.'
 $('tbody').innerHTML=rows.map(r=>'<tr><td>'+date(r.day)+'</td><td>'+r.trips+'</td><td>'+num(r.level)+' L</td><td>'+rs(r.trips*p.price)+'</td></tr>').join('')
 $('#method').textContent='Starting with '+num(p.stock)+' L of '+num(p.capacity)+' L. Daily inflow of '+num(p.supply)+' L after '+p.outage+' outage days, then full tanker loads that fit, then daily demand of '+num(demand)+' L ('+p.growth+'% adjustment). Target closing reserve is '+num(p.reserve)+' L. Assumes same-day availability. No orders are placed.'
}
$('#period').onclick=e=>{if(e.target.tagName==='BUTTON'){days=parseInt(e.target.textContent);for(const b of $('#period').children)b.setAttribute('aria-pressed',b===e.target);draw()}}
$('#scenario').oninput=()=>{for(const k in scenario)if(!$('#'+k).validity.valid)return;for(const k in scenario)p[k]=Number($('#'+k).value);draw()}
$('#reset').onclick=()=>{p.growth=p.outage=0;inputs('#scenario',scenario);draw()}
$('#edit').onclick=()=>{inputs('#fields',fields);$('#site').value=$('#label').textContent;$('#message').textContent='';$('#file').value='';$('dialog').showModal()}
$('#close').onclick=()=>$('dialog').close()
$('form').onsubmit=e=>{
 e.preventDefault()
 for(const k of ['stock','reserve','size'])if(+$('#'+k).value>+$('#capacity').value)return alert(fields[k]+' exceeds capacity.')
 for(const k in fields)p[k]=+$('#'+k).value
 $('#label').textContent=$('#site').value
 $('dialog').close();draw()
}
$('#print').onclick=()=>window.print()
$('#schedule').onclick=()=>$('#plan').scrollIntoView()
$('#export').onclick=()=>{
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob(['Date,Inflow L,Demand L,Trips,Cost INR,Stock L,Unmet L,Stock without deliveries L\n'+result.rows.map(r=>[date(r.day),r.supply,result.demand,r.trips,r.trips*p.price,r.level,r.gap,r.base].join(',')).join('\n')],{type:'text/csv'}))
 a.download='water-plan.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
}
window.onresize=chart
draw()
