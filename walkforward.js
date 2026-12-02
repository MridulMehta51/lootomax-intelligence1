(function(){
"use strict";
const $=id=>document.getElementById(id);
const POOL50="2019-05-14",POOL52="2026-04-14";
const pool=d=>d>=POOL52?52:d>=POOL50?50:49;
let draws=[];
function parseCSV(t){
 const rows=t.trim().split(/\r?\n/).map(x=>x.split(",").map(v=>v.trim().replace(/^"|"$/g,"")));
 const h=rows.shift().map(x=>x.toLowerCase().replace(/[^a-z0-9]/g,""));
 const di=h.indexOf("date"),ni=[1,2,3,4,5,6,7].map(n=>h.findIndex(x=>x==="n"+n||x==="number"+n));
 if(di<0||ni.some(x=>x<0))throw Error("Unexpected draws.csv header");
 return rows.map(r=>{const date=r[di],numbers=ni.map(i=>Number(r[i])),m=pool(date);if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||numbers.some(n=>!Number.isInteger(n)||n<1||n>m)||new Set(numbers).size!==7)return null;return{date,numbers:numbers.sort((a,b)=>a-b),pool:m}}).filter(Boolean);
}
function rng(seed){let a=seed>>>0;return()=>{a+=0x6D2B79F5;let t=a;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return((t^(t>>>14))>>>0)/4294967296}}
function seedFor(s){let h=2166136261;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)}return h>>>0}
function pickTop(scores,m,descending){return Array.from({length:m},(_,i)=>i+1).sort((a,b)=>{const d=scores[b]-scores[a];return (descending?d:-d)||a-b}).slice(0,7)}
function randomLine(m,random){const a=Array.from({length:m},(_,i)=>i+1);for(let i=0;i<7;i++){const j=i+Math.floor(random()*(m-i));[a[i],a[j]]=[a[j],a[i]]}return a.slice(0,7)}
function matches(line,actual){let n=0;for(const x of line)if(actual.includes(x))n++;return n}
function summarize(a){const n=a.length,mean=a.reduce((s,x)=>s+x,0)/Math.max(1,n),variance=a.reduce((s,x)=>s+(x-mean)**2,0)/Math.max(1,n-1),ci=1.96*Math.sqrt(variance/Math.max(1,n));return{n,mean,lo:Math.max(0,mean-ci),hi:mean+ci,three:a.filter(x=>x>=3).length/Math.max(1,n),four:a.filter(x=>x>=4).length/Math.max(1,n),dist:Array.from({length:8},(_,i)=>a.filter(x=>x===i).length)}}
function pct(x){return(x*100).toFixed(2)+"%"}
function run(){
 const trainN=Number($("wfTrain").value),hold=$("wfHoldout").value,trials=Number($("wfTrials").value),current=$("wfCurrent").checked;
 const eligible=draws.filter(d=>!current||d.pool===52).sort((a,b)=>a.date.localeCompare(b.date));
 const testLimit=hold==="all"?eligible.length:Number(hold),first=Math.max(0,eligible.length-testLimit);
 const all={hot:[],cold:[],recent:[],random:[]},randomDrawMeans=[];let evaluated=0,skipped=0;
 for(let i=first;i<eligible.length;i++){
  const target=eligible[i],history=eligible.slice(0,i).filter(d=>d.pool===target.pool).slice(-trainN);
  if(history.length<trainN){skipped++;continue}
  const m=target.pool,freq=Array(m+1).fill(0),last=Array(m+1).fill(-1);
  history.forEach((d,idx)=>d.numbers.forEach(x=>{freq[x]++;last[x]=idx}));
  const hot=pickTop(freq,m,true),cold=pickTop(freq,m,false);
  const recent=Array.from({length:m},(_,j)=>j+1).sort((a,b)=>last[b]-last[a]||a-b).slice(0,7);
  all.hot.push(matches(hot,target.numbers));all.cold.push(matches(cold,target.numbers));all.recent.push(matches(recent,target.numbers));
  const random=rng(seedFor(target.date+"|"+trainN+"|"+trials));
  let randomSum=0;
  for(let t=0;t<trials;t++){const hit=matches(randomLine(m,random),target.numbers);all.random.push(hit);randomSum+=hit}
  randomDrawMeans.push(randomSum/trials);
  evaluated++;
 }
 if(!evaluated){$("wfResults").innerHTML='<p class="empty">Not enough prior draws for this training window. Try a smaller training window or include all eras.</p>';return}
 const labels={hot:"Most frequent (training window)",cold:"Least frequent (training window)",recent:"Most recently seen",random:"Random baseline"};
 const stats=Object.fromEntries(Object.entries(all).map(([k,v])=>[k,summarize(v)]));
 stats.random={...summarize(randomDrawMeans),three:all.random.filter(x=>x>=3).length/all.random.length,four:all.random.filter(x=>x>=4).length/all.random.length,dist:Array.from({length:8},(_,i)=>all.random.filter(x=>x===i).length)};
 const order=["hot","cold","recent","random"];
 $("wfResults").innerHTML='<div class="facts"><div><b>'+evaluated.toLocaleString()+'</b><small>Unseen draws tested</small></div><div><b>'+trainN+'</b><small>Prior same-era training draws</small></div><div><b>'+trials.toLocaleString()+'</b><small>Random lines per test draw</small></div><div><b>'+skipped.toLocaleString()+'</b><small>Skipped (insufficient history)</small></div></div><div style="overflow:auto"><table class="table"><tr><th>Method</th><th>Mean matches</th><th>95% CI</th><th>3+ matches</th><th>4+ matches</th></tr>'+order.map(k=>{const s=stats[k];return'<tr><td>'+labels[k]+'</td><td><b>'+s.mean.toFixed(4)+'</b></td><td>'+s.lo.toFixed(4)+'–'+s.hi.toFixed(4)+'</td><td>'+pct(s.three)+'</td><td>'+pct(s.four)+'</td></tr>'}).join("")+'</table></div><h3>Match-count distribution</h3><div style="overflow:auto"><table class="table"><tr><th>Method</th>'+Array.from({length:8},(_,i)=>'<th>'+i+'</th>').join("")+'</tr>'+order.map(k=>'<tr><td>'+labels[k]+'</td>'+stats[k].dist.map((v,i)=>'<td>'+(k==="random"?pct(v/all.random.length):v.toLocaleString())+'</td>').join("")+'</tr>').join("")+'</table></div><p class="fine">The random row is shown as percentages because it contains '+(evaluated*trials).toLocaleString()+' random lines; other methods make one prediction per held-out draw. The random-baseline confidence interval is calculated across per-draw simulation averages (not by pretending all simulated lines are independent test draws). Intervals are descriptive, not evidence of a predictive edge.</p><p class="fine">Test period: '+eligible[first].date+' to '+eligible[eligible.length-1].date+'. Training is strictly chronological and restricted to the same historical number pool as each test draw.</p>';
 $("wfStatus").textContent="Completed · "+evaluated+" test draws";
}
async function init(){
 try{const r=await fetch("draws.csv",{cache:"no-store"});if(!r.ok)throw Error("HTTP "+r.status);draws=parseCSV(await r.text());const local=JSON.parse(localStorage.getItem("lmi_draws_v1")||"[]");const map=new Map(draws.map(d=>[d.date,d]));local.forEach(d=>{if(d&&d.date&&Array.isArray(d.numbers)&&d.numbers.length===7)map.set(d.date,{date:d.date,numbers:d.numbers.slice().sort((a,b)=>a-b),pool:pool(d.date)})});draws=Array.from(map.values()).sort((a,b)=>a.date.localeCompare(b.date));$("wfStatus").textContent=draws.length.toLocaleString()+" draws loaded";$("runWalkForward").onclick=run;
 }catch(e){$("wfStatus").textContent="Dataset unavailable: "+e.message;$("wfResults").textContent="Could not load the repository draw history."}
}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init);else init();
})();