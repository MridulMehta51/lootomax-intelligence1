(function(){
"use strict";
const $=id=>document.getElementById(id);
const P49="2019-05-14",P52="2026-04-14";
let draws=[];
const pool=d=>d>=P52?52:d>=P49?50:49;
const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function parseCSV(t){
 const rows=t.trim().split(/\r?\n/).map(x=>x.split(",").map(v=>v.trim().replace(/^"|"$/g,"")));
 const h=rows.shift().map(x=>x.toLowerCase().replace(/[^a-z0-9]/g,""));
 const di=h.indexOf("date"),ni=[1,2,3,4,5,6,7].map(n=>h.findIndex(x=>x==="n"+n||x==="number"+n));
 if(di<0||ni.some(i=>i<0))throw Error("Unexpected draws.csv format");
 return rows.map(r=>{const date=r[di],numbers=ni.map(i=>Number(r[i])),m=pool(date);if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||numbers.some(n=>!Number.isInteger(n)||n<1||n>m)||new Set(numbers).size!==7)return null;return{date,numbers:numbers.sort((a,b)=>a-b),pool:m}}).filter(Boolean);
}
function selected(){
 let a=draws.slice().sort((x,y)=>x.date.localeCompare(y.date)),v=$("dashWindow").value;
 if(v==="current")a=a.filter(d=>d.pool===52);
 else if(v==="pool50")a=a.filter(d=>d.pool===50);
 else if(v==="pool49")a=a.filter(d=>d.pool===49);
 else if(/^\d+$/.test(v))a=a.slice(-Number(v));
 return a;
}
function combinations(a,k){const out=[];function go(start,c){if(c.length===k){out.push(c.slice());return}for(let i=start;i<=a.length-(k-c.length);i++){c.push(a[i]);go(i+1,c);c.pop()}}go(0,[]);return out}
function avg(a){return a.length?a.reduce((s,x)=>s+x,0)/a.length:0}
function fmt(n,d=2){return Number(n).toFixed(d)}
function svgLine(values,labels){
 if(!values.length)return '<div class="empty">Not enough data for this chart.</div>';
 const w=760,h=220,p=30,min=Math.min(0,...values),max=Math.max(1,...values),x=i=>p+i*(w-2*p)/Math.max(1,values.length-1),y=v=>h-p-(v-min)*(h-2*p)/(max-min);
 const points=values.map((v,i)=>x(i)+","+y(v)).join(" ");
 const circles=values.map((v,i)=>'<circle cx="'+x(i)+'" cy="'+y(v)+'" r="3" fill="#b9f36b"><title>'+esc(labels[i])+': '+fmt(v)+'</title></circle>').join("");
 return '<svg viewBox="0 0 '+w+' '+h+'" role="img" aria-label="Trend chart" style="width:100%;height:auto;overflow:visible"><line x1="'+p+'" y1="'+(h-p)+'" x2="'+(w-p)+'" y2="'+(h-p)+'" stroke="#34465e"/><line x1="'+p+'" y1="'+p+'" x2="'+p+'" y2="'+(h-p)+'" stroke="#34465e"/><polyline points="'+points+'" fill="none" stroke="#b9f36b" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>'+circles+'<text x="'+p+'" y="'+(h-5)+'" fill="#91a1b8" font-size="10">'+esc(labels[0])+'</text><text x="'+(w-p)+'" y="'+(h-5)+'" fill="#91a1b8" font-size="10" text-anchor="end">'+esc(labels[labels.length-1])+'</text></svg>';
}
function bars(items,labelKey,valueKey){
 const max=Math.max(1,...items.map(x=>x[valueKey]));
 return '<div style="display:grid;gap:9px">'+items.map(x=>'<div style="display:grid;grid-template-columns:90px 1fr 42px;gap:9px;align-items:center;font-size:10px"><span style="color:#c5d1e1">'+esc(x[labelKey])+'</span><span style="height:9px;background:#263951;border-radius:10px;overflow:hidden"><span style="display:block;width:'+(100*x[valueKey]/max)+'%;height:100%;background:linear-gradient(90deg,#668f36,#b9f36b);border-radius:10px"></span></span><b style="text-align:right;color:#edf3fb">'+fmt(x[valueKey],x[valueKey]<5?2:0)+'</b></div>').join("")+'</div>';
}
function compute(){
 const a=selected();if(!a.length){$("dashStatus").textContent="No draws in this window";return}
 const counts=Array(53).fill(0),expected=Array(53).fill(0),pairs={},pairExpected={},sums=[],odds=[],lows=[],runs=[],dates=[];
 let adj=0;
 a.forEach((d,i)=>{
  d.numbers.forEach(n=>counts[n]++);
  for(let n=1;n<=d.pool;n++)expected[n]+=7/d.pool;
  const sum=d.numbers.reduce((s,n)=>s+n,0),odd=d.numbers.filter(n=>n%2).length,low=d.numbers.filter(n=>n<=Math.floor(d.pool/2)).length;
  sums.push(sum);odds.push(odd);lows.push(low);
  runs.push(d.numbers.slice(1).filter((n,j)=>n===d.numbers[j]+1).length);
  if(runs[i]>0)adj++;
  combinations(d.numbers,2).forEach(pair=>{const k=pair.join("-");pairs[k]=(pairs[k]||0)+1;pairExpected[k]=(pairExpected[k]||0)+42/(d.pool*(d.pool-1))});
  dates.push(d.date);
 });
 const numbers=Array.from({length:52},(_,i)=>{const n=i+1;return{n,count:counts[n],expected:expected[n],ratio:expected[n]?counts[n]/expected[n]:0}}).filter(x=>x.expected>0);
 const unique=new Set(a.map(d=>d.numbers.join("-"))).size;
 $("dashDraws").textContent=a.length.toLocaleString();$("dashRange").textContent=dates[0]+" → "+dates[dates.length-1];
 $("dashUnique").textContent=unique.toLocaleString();$("dashRepeat").textContent=(a.length-unique).toLocaleString();
 $("dashMeanSum").textContent=fmt(avg(sums),1);$("dashAdjacent").textContent=fmt(100*adj/a.length,1)+"%";
 const freq=$("dashNumber").value||"7",num=Number(freq),chunk=Math.max(10,Math.floor(a.length/12)),series=[],labels=[];
 for(let i=0;i<a.length;i+=chunk){const group=a.slice(i,i+chunk);series.push(group.filter(d=>d.numbers.includes(num)).length/group.length*100);labels.push(group[0].date.slice(0,7));}
 $("dashTrend").innerHTML=svgLine(series,labels);
 const top=numbers.slice().sort((x,y)=>y.ratio-x.ratio).slice(0,10);
 $("dashTopNumbers").innerHTML=bars(top.map(x=>({label:"No. "+x.n,value:x.ratio})).map(x=>({label:x.label,value:x.value})).sort((x,y)=>y.value-x.value),"label","value");
 const distribution=(arr,max)=>Array.from({length:max+1},(_,i)=>({label:String(i),value:arr.filter(x=>x===i).length})).filter(x=>x.value);
 $("dashStructure").innerHTML='<div class="dash-sub"><b>Odd numbers per draw</b>'+bars(distribution(odds,7),"label","value")+'</div><div class="dash-sub"><b>Low numbers per draw</b>'+bars(distribution(lows,7),"label","value")+'</div><div class="dash-sub"><b>Adjacent pairs per draw</b>'+bars(distribution(runs,6),"label","value")+'</div>';
 const sumMin=Math.floor(Math.min(...sums)/25)*25,sumMax=Math.ceil(Math.max(...sums)/25)*25,step=25,hist=[];
 for(let s=sumMin;s<=sumMax;s+=step)hist.push({label:s+"–"+(s+step-1),value:sums.filter(x=>x>=s&&x<s+step).length});
 $("dashSums").innerHTML=bars(hist,"label","value");
 const best=Object.entries(pairs).map(([key,count])=>({key,count,expected:pairExpected[key],ratio:count/pairExpected[key]})).sort((x,y)=>y.count-x.count).slice(0,15);
 $("dashPairs").innerHTML='<table class="table"><thead><tr><th>Pair</th><th>Observed</th><th>Expected</th><th>O/E</th></tr></thead><tbody>'+best.map(x=>'<tr><td>'+x.key+'</td><td>'+x.count+'</td><td>'+fmt(x.expected,2)+'</td><td>'+fmt(x.ratio,2)+'×</td></tr>').join("")+'</tbody></table>';
 renderNumberExplorer(a,numbers);
 renderPortfolio();
 $("dashStatus").textContent=a.length.toLocaleString()+" draws analyzed · "+numbers.length+" eligible numbers";
}
function renderNumberExplorer(a,numbers){
 const n=Number($("dashNumber").value||7),hits={};
 a.forEach(d=>{if(d.numbers.includes(n))d.numbers.filter(x=>x!==n).forEach(x=>hits[x]=(hits[x]||0)+1)});
 const rows=Object.entries(hits).map(([x,c])=>({n:Number(x),count:c,rate:c/Math.max(1,a.filter(d=>d.pool>=Number(x)&&d.pool>=n).length)})).sort((x,y)=>y.count-x.count).slice(0,12);
 $("dashCooccur").innerHTML='<p>When '+n+' appeared, these numbers most often appeared in the same draw. This is co-occurrence, not a predictive relationship.</p><table class="table"><tr><th>Number</th><th>Shared draws</th></tr>'+rows.map(x=>'<tr><td>'+x.n+'</td><td>'+x.count+'</td></tr>').join("")+'</table>';
}
function renderPortfolio(){
 let ps=[];try{ps=JSON.parse(localStorage.getItem("lmi_portfolios_v1")||"[]")}catch(e){}
 const lines=ps.flatMap(p=>(p.lines||[]).filter(l=>Array.isArray(l)&&l.length===7).map(l=>({name:p.name,line:l})));
 const nums=Array(53).fill(0);lines.forEach(x=>x.line.forEach(n=>{if(n>=1&&n<=52)nums[n]++}));
 const used=nums.filter((v,i)=>i>0&&v>0).length,dupes=lines.length?lines.length*7-used:0;
 const overlaps=[];for(let i=0;i<lines.length;i++)for(let j=i+1;j<lines.length;j++){const c=lines[i].line.filter(n=>lines[j].line.includes(n)).length;overlaps.push(c)}
 $("dashPortfolios").innerHTML='<div class="facts"><div><b>'+ps.length+'</b><small>Saved portfolios</small></div><div><b>'+lines.length+'</b><small>Saved lines</small></div><div><b>'+used+'/52</b><small>Numbers represented</small></div><div><b>'+fmt(avg(overlaps),2)+'</b><small>Mean pairwise overlap</small></div></div><p class="fine">'+dupes+' repeated number slots across saved lines. More coverage is not the same as better odds; this view only describes the saved set.</p>'+(lines.length?bars(Array.from({length:52},(_,i)=>({label:String(i+1),value:nums[i+1]})).filter(x=>x.value).sort((x,y)=>y.value-x.value).slice(0,15),"label","value"):'<p class="empty">Save lines in the Portfolio tab to populate this dashboard.</p>');
}
function init(){
 $("dashWindow").onchange=compute;$("dashNumber").onchange=compute;
 document.querySelectorAll("[data-view]").forEach(b=>b.addEventListener("click",()=>{if(b.dataset.view==="dashboards")compute()}));
 $("dashRefresh").onclick=compute;
 fetch("draws.csv",{cache:"no-store"}).then(r=>{if(!r.ok)throw Error("HTTP "+r.status);return r.text()}).then(t=>{
  const base=parseCSV(t),local=JSON.parse(localStorage.getItem("lmi_draws_v1")||"[]"),m=new Map(base.map(d=>[d.date,d]));
  local.forEach(d=>{if(d&&d.date&&Array.isArray(d.numbers)&&d.numbers.length===7)m.set(d.date,{date:d.date,numbers:d.numbers.slice().sort((x,y)=>x-y),pool:pool(d.date)})});
  draws=Array.from(m.values()).sort((x,y)=>x.date.localeCompare(y.date));compute();
 }).catch(e=>{$("dashStatus").textContent="Dataset unavailable: "+e.message});
}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init);else init();
})();