(function(){
"use strict";
const $=id=>document.getElementById(id);
const POOL50="2019-05-14",POOL52="2026-04-14";
const maxFor=d=>d>=POOL52?52:d>=POOL50?50:49;
const combinations=(a,k)=>{const out=[];function walk(start,chosen){if(chosen.length===k){out.push(chosen.slice());return}for(let i=start;i<=a.length-(k-chosen.length);i++){chosen.push(a[i]);walk(i+1,chosen);chosen.pop()}}walk(0,[]);return out};
let allDraws=[];
function parseCSV(t){const rows=t.trim().split(/\r?\n/).map(x=>x.split(",").map(v=>v.trim().replace(/^"|"$/g,"")));const h=rows.shift().map(x=>x.toLowerCase());return rows.map(r=>{const d=r[0],nums=r.slice(1,8).map(Number),bonus=r[8]===""?null:Number(r[8]),m=maxFor(d);if(!/^\d{4}-\d{2}-\d{2}$/.test(d)||nums.length!==7||nums.some(n=>!Number.isInteger(n)||n<1||n>m)||new Set(nums).size!==7||(bonus!==null&&(!Number.isInteger(bonus)||bonus<1||bonus>m||nums.includes(bonus))))return null;return{date:d,numbers:nums.sort((a,b)=>a-b),bonus}}).filter(Boolean)}
function sample(){let a=allDraws.slice().sort((x,y)=>y.date.localeCompare(x.date)),w=$("anaWindow").value;if(w==="current")a=a.filter(d=>d.date>=POOL52);else if(w==="pool50")a=a.filter(d=>d.date>=POOL50&&d.date<POOL52);else if(w==="pool49")a=a.filter(d=>d.date<POOL50);else if(/^\d+$/.test(w))a=a.slice(0,Number(w));return a}
function renderResearch(){
 const a=sample();if(!a.length){$("researchStatus").textContent="No matching records";return}
 const count=Array(53).fill(0),expected=Array(53).fill(0),pairs={},pairExp={},triples={},last=Array(53).fill(-1);
 let odd=0,low=0,adjacent=0,overlapSum=0,overlapN=0,prev=null;
 a.forEach((d,idx)=>{const m=maxFor(d.date),n=d.numbers;n.forEach(x=>{count[x]++;last[x]=idx});for(let x=1;x<=m;x++)expected[x]+=7/m;odd+=n.filter(x=>x%2).length;low+=n.filter(x=>x<=Math.floor(m/2)).length;if(n.slice(1).some((x,i)=>x===n[i]+1))adjacent++;if(prev){overlapSum+=n.filter(x=>prev.includes(x)).length;overlapN++}prev=n;combinations(n,2).forEach(c=>{const k=c.join("-");pairs[k]=(pairs[k]||0)+1;pairExp[k]=(pairExp[k]||0)+42/(m*(m-1))});combinations(n,3).forEach(c=>{const k=c.join("-");triples[k]=(triples[k]||0)+1})});
 const nums=Array.from({length:52},(_,i)=>{const n=i+1;return{n,c:count[n],e:expected[n],ratio:expected[n]?count[n]/expected[n]:0,gap:last[n]<0?a.length:last[n]}}).filter(x=>x.e>0);
 let chi=0;nums.forEach(x=>chi+=(x.c-x.e)**2/x.e);
 $("anaDraws").textContent=a.length.toLocaleString();$("anaEvents").textContent=(7*a.length).toLocaleString();$("anaOdd").textContent=(odd/a.length).toFixed(2);$("anaLow").textContent=(low/a.length).toFixed(2);
 $("anaChi").textContent=chi.toFixed(1);$("anaDf").textContent=Math.max(0,nums.length-1);$("anaTop").textContent=nums.slice().sort((x,y)=>y.c-x.c)[0].n;$("anaCold").textContent=nums.slice().sort((x,y)=>x.c-y.c)[0].n;
 const metric=$("anaMetric").value,rank=nums.slice().sort((x,y)=>metric==="gap"?y.gap-x.gap:metric==="ratio"?y.ratio-x.ratio:y.c-x.c),val=x=>metric==="gap"?x.gap:metric==="ratio"?x.ratio:x.c,mx=Math.max(1,...rank.map(val));
 $("anaFrequency").innerHTML=rank.map(x=>'<div class="barcol" title="Number '+x.n+' · observed '+x.c+' · expected '+x.e.toFixed(2)+' · gap '+x.gap+'"><div class="bar" style="height:'+Math.max(2,val(x)/mx*100)+'%"></div><small>'+x.n+'</small></div>').join("");
 const top=nums.slice().sort((x,y)=>y.c-x.c).slice(0,10),cold=nums.slice().sort((x,y)=>x.c-y.c).slice(0,5);
 $("anaFreqTable").innerHTML='<table class="table"><tr><th>Number</th><th>Observed</th><th>Expected</th><th>O/E</th></tr>'+top.map(x=>'<tr><td>'+x.n+'</td><td>'+x.c+'</td><td>'+x.e.toFixed(1)+'</td><td>'+x.ratio.toFixed(2)+'×</td></tr>').join("")+'</table><p class="fine">Lowest counts: '+cold.map(x=>x.n+" ("+x.c+")").join(" · ")+". Descriptive only.</p>";
 $("anaInterpretation").innerHTML="<p>Chi-square = "+chi.toFixed(2)+" across "+Math.max(0,nums.length-1)+" degrees of freedom. This descriptive statistic is not a calibrated significance test; changing windows and inspecting many numbers creates multiple-comparison risk.</p>";
 const pr=Object.entries(pairs).map(([k,c])=>({k,c,e:pairExp[k]})).sort((x,y)=>y.c-x.c).slice(0,12);
 $("anaPairs").innerHTML='<table class="table"><tr><th>Pair</th><th>Observed</th><th>Expected</th><th>O/E</th></tr>'+pr.map(x=>'<tr><td>'+x.k+'</td><td>'+x.c+'</td><td>'+x.e.toFixed(2)+'</td><td>'+(x.c/x.e).toFixed(2)+'×</td></tr>').join("")+'</table>';
 const tr=Object.entries(triples).sort((x,y)=>y[1]-x[1]).slice(0,12);
 $("anaTriplets").innerHTML='<table class="table"><tr><th>Triplet</th><th>Observed draws</th></tr>'+tr.map(x=>'<tr><td>'+x[0]+'</td><td>'+x[1]+'</td></tr>').join("")+'</table>';
 const gaps=nums.slice().sort((x,y)=>y.gap-x.gap).slice(0,12);
 $("anaGaps").innerHTML='<table class="table"><tr><th>Number</th><th>Draws since seen</th><th>Appearances</th></tr>'+gaps.map(x=>'<tr><td>'+x.n+'</td><td>'+x.gap+'</td><td>'+x.c+'</td></tr>').join("")+'</table>';
 $("anaStructure").innerHTML='<div class="facts"><div><b>'+(odd/a.length).toFixed(2)+'</b><small>Mean odd / draw</small></div><div><b>'+(low/a.length).toFixed(2)+'</b><small>Mean low / draw</small></div><div><b>'+(100*adjacent/a.length).toFixed(1)+'%</b><small>Draws with adjacent pair</small></div><div><b>'+(overlapN?(overlapSum/overlapN).toFixed(2):"—")+'</b><small>Mean overlap with previous</small></div></div><p class="fine">Low half is relative to each draw number pool. Adjacent means at least one consecutive pair.</p>';
 $("researchStatus").textContent=a.length+" draws · "+a[a.length-1].date+" to "+a[0].date;
}
function randomBelow(m){const limit=Math.floor(4294967296/m)*m;let x;do{x=crypto.getRandomValues(new Uint32Array(1))[0]}while(x>=limit);return x%m}
function randomLine(){const a=Array.from({length:52},(_,i)=>i+1);for(let i=a.length-1;i>0;i--){const j=randomBelow(i+1);[a[i],a[j]]=[a[j],a[i]]}return a.slice(0,7)}
function runMonteCarlo(){
 const saved=JSON.parse(localStorage.getItem("lmi_portfolios_v1")||"[]"),p=saved.find(x=>x.id===Number($("mcPortfolio").value));if(!p){$("mcDetail").innerHTML="<p>Select a saved portfolio first.</p>";return}
 const lines=(p.lines||[]).filter(l=>l.length===7&&new Set(l).size===7&&l.every(n=>n>=1&&n<=52));if(!lines.length){$("mcDetail").innerHTML="<p>No valid 1–52 lines in this portfolio.</p>";return}
 const N=10000,od=Array(8).fill(0),rd=Array(8).fill(0);let ob=0,rb=0;
 for(let t=0;t<N;t++){const d=randomLine(),a=lines.map(l=>l.filter(n=>d.includes(n)).length),b=lines.map(()=>randomLine().filter(n=>d.includes(n)).length);a.forEach(x=>od[x]++);b.forEach(x=>rd[x]++);ob+=Math.max(...a);rb+=Math.max(...b)}
 const oa=od.slice(3).reduce((x,y)=>x+y,0)/(N*lines.length),ra=rd.slice(3).reduce((x,y)=>x+y,0)/(N*lines.length);
 $("mcResults").innerHTML='<div><b>'+(oa*100).toFixed(3)+'%</b><small>Saved line 3+ match rate</small></div><div><b>'+(ra*100).toFixed(3)+'%</b><small>Random line 3+ match rate</small></div><div><b>'+N.toLocaleString()+'</b><small>Simulated draws</small></div><div><b>'+lines.length+'</b><small>Lines tested</small></div>';
 $("mcDetail").innerHTML="<p>Average best line per draw: saved portfolio "+(ob/N).toFixed(3)+" matches; random portfolio "+(rb/N).toFixed(3)+" matches.</p>"+'<table class="table"><tr><th>Main matches</th><th>Saved lines</th><th>Random lines</th></tr>'+od.map((x,i)=>'<tr><td>'+i+'</td><td>'+x.toLocaleString()+'</td><td>'+rd[i].toLocaleString()+'</td></tr>').join("")+'</table><p class="fine">Monte Carlo variation is noise, not an edge. Every valid line has the same probability of matching a fair draw.</p>';
}
function refreshPortfolioOptions(){const ps=JSON.parse(localStorage.getItem("lmi_portfolios_v1")||"[]");$("mcPortfolio").innerHTML='<option value="">Select a saved portfolio</option>'+ps.map(p=>'<option value="'+p.id+'">'+String(p.name).replace(/[&<>"]/g,"")+'</option>').join("")}
function init(){
 $("refreshResearch").onclick=renderResearch;$("anaWindow").onchange=renderResearch;$("anaMetric").onchange=renderResearch;$("runMonteCarlo").onclick=runMonteCarlo;
 document.querySelectorAll("[data-view]").forEach(b=>b.addEventListener("click",()=>{if(b.dataset.view==="analytics"){renderResearch();refreshPortfolioOptions()}}));
 $("refreshResearch").click();
 fetch("draws.csv",{cache:"no-store"}).then(r=>{if(!r.ok)throw Error("HTTP "+r.status);return r.text()}).then(t=>{allDraws=parseCSV(t);const local=JSON.parse(localStorage.getItem("lmi_draws_v1")||"[]");const m=new Map(allDraws.map(d=>[d.date,d]));local.forEach(d=>m.set(d.date,d));allDraws=Array.from(m.values()).sort((a,b)=>b.date.localeCompare(a.date));renderResearch();$("researchStatus").textContent=allDraws.length.toLocaleString()+" verified-format records loaded"}).catch(e=>{$("researchStatus").textContent="Dataset unavailable: "+e.message});
 refreshPortfolioOptions();
}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init);else init();
})();