(function(){
"use strict";
const $=id=>document.getElementById(id);
const POOL=52,DEN=133784560;
let lastReport=null;
function rng(seed){let a=seed>>>0;return()=>{a+=0x6D2B79F5;let t=a;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return((t^(t>>>14))>>>0)/4294967296}}
function shufflePick(random){const a=Array.from({length:POOL},(_,i)=>i+1);for(let i=0;i<7;i++){const j=i+Math.floor(random()*(POOL-i));[a[i],a[j]]=[a[j],a[i]]}return a.slice(0,7).sort((x,y)=>x-y)}
const key=a=>a.join("-");
const overlap=(a,b)=>a.reduce((n,x)=>n+(b.includes(x)?1:0),0);
function pattern(a){let run=1;for(let i=1;i<7;i++){run=a[i]===a[i-1]+1?run+1:1;if(run>=4)return true}const d=a.slice(1).map((n,i)=>n-a[i]);return d.every(x=>x===d[0])}
function build(name,count,seed){
 const random=rng(seed),out=[],seen=new Set();let attempts=0,limit=count*1800;
 while(out.length<count&&attempts++<limit){
  const a=shufflePick(random),k=key(a);if(seen.has(k))continue;
  if(name==="balanced"){const odd=a.filter(n=>n%2).length,low=a.filter(n=>n<=26).length;if(odd<2||odd>5||low<2||low>5||pattern(a))continue}
  if(name==="pattern"){if(pattern(a))continue}
  if(name==="diverse"&&out.some(x=>overlap(x,a)>2))continue;
  seen.add(k);out.push(a);
 }
 while(out.length<count){const a=shufflePick(random),k=key(a);if(!seen.has(k)){seen.add(k);out.push(a)}}
 return out;
}
function match(a,b){let n=0;for(const x of a)if(b.includes(x))n++;return n}
function simulate(lines,draws){
 const best=Array(8).fill(0);let three=0,four=0,any=0,sum=0;
 for(const d of draws){let m=0;for(const l of lines)m=Math.max(m,match(l,d));best[m]++;sum+=m;if(m>=3)three++;if(m>=4)four++;if(m===7)any++}
 return{best,three:three/draws.length,four:four/draws.length,jackpot:any/draws.length,mean:sum/draws.length};
}
function pct(x){return(x*100).toFixed(3)+"%"}
function render(){
 const count=Math.max(1,Math.min(40,Number($("baLines").value)||4)),trials=Math.max(1000,Math.min(50000,Number($("baTrials").value)||10000)),seed=Number($("baSeed").value)||20261202;
 $("baRun").disabled=true;$("baStatus").textContent="Building four portfolios and testing identical simulated draws…";
 setTimeout(()=>{
  const specs=[["pure","Pure random"],["balanced","Balanced-looking"],["diverse","Diversified"],["pattern","Pattern-filtered"]];
  const portfolios=Object.fromEntries(specs.map(([k],i)=>[k,build(k,count,seed+101+i*997)]));
  const random=rng(seed+987654),draws=Array.from({length:trials},()=>shufflePick(random));
  const results=Object.fromEntries(specs.map(([k])=>[k,simulate(portfolios[k],draws)]));
  lastReport={count,trials,seed,results,portfolios};
  const rows=specs.map(([k,label])=>{const r=results[k];return'<tr><td><b>'+label+'</b></td><td>'+r.mean.toFixed(4)+'</td><td>'+pct(r.three)+'</td><td>'+pct(r.four)+'</td><td>'+pct(r.jackpot)+'</td></tr>'}).join("");
  $("baResults").innerHTML='<div class="ba-statgrid"><div class="ba-stat"><small>LINES PER STRATEGY</small><b>'+count+'</b><span>All portfolios have the same line count</span></div><div class="ba-stat"><small>SIMULATED DRAWS</small><b>'+trials.toLocaleString()+'</b><span>Identical draw sequence for all strategies</span></div><div class="ba-stat"><small>RANDOM SEED</small><b>'+seed+'</b><span>Repeatable experiment</span></div><div class="ba-stat"><small>THEORETICAL JACKPOT ODDS</small><b>1 in '+Math.round(DEN/count).toLocaleString("en-CA")+'</b><span>Exactly equal for every strategy</span></div></div><div class="ba-tablewrap"><table class="table ba-table"><tr><th>Strategy</th><th>Mean best matches</th><th>3+ matches / draw</th><th>4+ matches / draw</th><th>7 matches / draw</th></tr>'+rows+'</table></div><div class="ba-bars"><div class="eyebrow">BEST-MATCH DISTRIBUTION · SAME TEST DRAWS</div>'+specs.map(([k,label])=>{const r=results[k];return'<div class="ba-dist"><b>'+label+'</b><div class="ba-stack">'+r.best.map((v,i)=>'<span title="'+i+' matches: '+v.toLocaleString()+'" style="width:'+(v/trials*100)+'%"></span>').join("")+'</div><small>0–7 matches</small></div>'}).join("")+'</div><p class="fine">Monte Carlo results fluctuate because the portfolios contain different random lines. Small differences are sampling noise—not evidence that one strategy predicts better. The theoretical jackpot probability is identical because each portfolio contains '+count+' distinct valid lines.</p>';
  $("baTheory").innerHTML='<b>Same mathematical chance.</b><span>Each strategy holds '+count+' distinct lines, so each has exactly '+count+' / 133,784,560 = 1 in '+Math.round(DEN/count).toLocaleString("en-CA")+' jackpot odds in a fair 7-from-52 draw. Structure changes the look and overlap of the portfolio, not the draw probability.</span>';
  $("baStatus").textContent="Experiment complete · "+trials.toLocaleString()+" shared draws";
  $("baExport").disabled=false;
  $("baRun").disabled=false;
 },20);
}
function exportReport(){
 if(!lastReport)return;
 const lines=["Strategy,Line,Numbers",...Object.entries(lastReport.portfolios).flatMap(([k,ls])=>ls.map((a,i)=>[k,i+1,a.join(" ")].join(",")))];
 const blob=new Blob([lines.join("\n")],{type:"text/csv;charset=utf-8"}),url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="strategy-battle-portfolios.csv";a.click();URL.revokeObjectURL(url);
}
function init(){
 $("baLines").addEventListener("input",()=>{$("baLinesLabel").textContent=$("baLines").value});
 $("baRun").addEventListener("click",render);$("baExport").addEventListener("click",exportReport);
}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init);else init();
})();