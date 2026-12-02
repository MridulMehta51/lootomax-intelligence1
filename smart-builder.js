(function(){
"use strict";
const $=id=>document.getElementById(id);
const KEY="lmi_portfolios_v1",DEN=133784560;
let lines=[];
const pick=()=>{const a=Array.from({length:52},(_,i)=>i+1);for(let i=0;i<7;i++){const j=i+Math.floor(Math.random()*(52-i));[a[i],a[j]]=[a[j],a[i]]}return a.slice(0,7).sort((x,y)=>x-y)};
const overlap=(a,b)=>a.reduce((n,x)=>n+(b.includes(x)?1:0),0);
const hasRun=a=>{let run=1;for(let i=1;i<a.length;i++){run=a[i]===a[i-1]+1?run+1:1;if(run>=4)return true}const d=a.slice(1).map((n,i)=>n-a[i]);return d.every(x=>x===d[0])};
const escape=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const balls=a=>'<div class="balls">'+a.map(n=>'<span class="ball '+(n>26?'hi':'')+'">'+String(n).padStart(2,"0")+'</span>').join("")+'</div>';
function metrics(){
 const used=new Set(lines.flat()),pairs=new Set();let max=0,total=0,checks=0;
 lines.forEach((a,i)=>{for(let x=0;x<7;x++)for(let y=x+1;y<7;y++)pairs.add(a[x]+"-"+a[y]);for(let j=0;j<i;j++){const o=overlap(a,lines[j]);max=Math.max(max,o);total+=o;checks++}});
 const odds=lines.length?DEN/lines.length:0;
 $("stbMetrics").innerHTML='<div class="stb-stat"><small>DISTINCT LINES</small><b>'+lines.length+'</b><span>Duplicate-free combinations</span></div><div class="stb-stat"><small>NUMBERS USED</small><b>'+used.size+' / 52</b><span>Unique numbers represented</span></div><div class="stb-stat"><small>PAIR COVERAGE</small><b>'+pairs.size.toLocaleString()+'</b><span>Distinct pairs across your lines</span></div><div class="stb-stat"><small>MAX LINE OVERLAP</small><b>'+max+' / 7</b><span>Highest shared-number count</span></div>';
 $("stbOdds").innerHTML='<b>1 in '+Math.round(odds).toLocaleString("en-CA")+'</b><span>Exact jackpot odds for this set of '+lines.length+' distinct lines, assuming the current 7-from-52 format.</span>';
 $("stbExplain").textContent='Your portfolio covers '+lines.length+' different exact combinations. Every individual line has the same 1-in-133,784,560 jackpot chance; distinct lines avoid wasting a line on a duplicate. Overlap and pair coverage describe portfolio structure only.';
}
function render(){
 $("stbLines").innerHTML=lines.length?lines.map((a,i)=>'<div class="stb-line"><div><small>LINE '+String(i+1).padStart(2,"0")+'</small>'+balls(a)+'</div><button type="button" class="stb-remove" data-remove="'+i+'" aria-label="Remove line '+(i+1)+'">×</button></div>').join(""):'<div class="empty">Choose your settings, then build your portfolio.</div>';
 $("stbCount").textContent=lines.length+' lines generated';
 $("stbSave").disabled=!lines.length;$("stbCopy").disabled=!lines.length;$("stbExport").disabled=!lines.length;
 $("stbLines").querySelectorAll("[data-remove]").forEach(b=>b.addEventListener("click",()=>{lines.splice(Number(b.dataset.remove),1);render();if(lines.length)metrics();else $("stbMetrics").innerHTML=""}));
 if(lines.length)metrics();
}
function build(){
 const count=Math.max(1,Math.min(40,Number($("stbCountInput").value)||1)),style=$("stbStyle").value,avoid=$("stbAvoid").checked,spread=$("stbSpread").checked;
 lines=[];const seen=new Set();let tries=0,limit=count*1200;
 while(lines.length<count&&tries++<limit){
  const a=pick(),key=a.join("-");
  if(seen.has(key))continue;
  if(avoid&&hasRun(a))continue;
  if(style==="balanced"){const odd=a.filter(n=>n%2).length,low=a.filter(n=>n<=26).length;if(odd<2||odd>5||low<2||low>5)continue}
  if(spread&&lines.some(x=>overlap(a,x)>(style==="coverage"?2:4)))continue;
  if(style==="coverage"&&lines.length){const candidateScore=lines.reduce((sum,x)=>sum+overlap(a,x),0);if(candidateScore>Math.max(2,lines.length*2))continue}
  seen.add(key);lines.push(a);
 }
 // Relax only the visual constraints if needed; preserve uniqueness and the requested line count.
 while(lines.length<count){const a=pick(),key=a.join("-");if(!seen.has(key)){seen.add(key);lines.push(a)}}
 $("stbResultTitle").textContent=style==="coverage"?"Diversified portfolio":style==="balanced"?"Balanced-looking portfolio":"Pure random portfolio";
 $("stbStatus").textContent='Built '+lines.length+' unique lines · '+(tries-1)+' candidate attempts';
 render();
}
function save(){
 if(!lines.length)return;
 let saved=[];try{saved=JSON.parse(localStorage.getItem(KEY)||"[]")}catch(e){}
 saved.unshift({id:Date.now(),name:"Smart portfolio · "+new Date().toLocaleString(),created:new Date().toISOString(),lines:lines.map(a=>a.slice())});
 localStorage.setItem(KEY,JSON.stringify(saved));
 $("stbStatus").textContent="Saved on this device. Open Portfolio to review it.";
}
async function copy(){if(!lines.length)return;const t=lines.map((a,i)=>"Line "+(i+1)+": "+a.join(", ")).join("\n");try{await navigator.clipboard.writeText(t);$("stbStatus").textContent="Portfolio copied to clipboard."}catch(e){$("stbStatus").textContent="Clipboard unavailable in this browser."}}
function exportCSV(){if(!lines.length)return;const csv="Line,Number 1,Number 2,Number 3,Number 4,Number 5,Number 6,Number 7\n"+lines.map((a,i)=>[i+1,...a].join(",")).join("\n");const blob=new Blob([csv],{type:"text/csv;charset=utf-8"}),url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="lotto-max-portfolio.csv";a.click();URL.revokeObjectURL(url)}
function init(){
 $("stbCountInput").addEventListener("input",()=>{$("stbCountLabel").textContent=$("stbCountInput").value});
 $("stbBuild").addEventListener("click",build);$("stbSave").addEventListener("click",save);$("stbCopy").addEventListener("click",copy);$("stbExport").addEventListener("click",exportCSV);
 $("stbOpenPortfolio").addEventListener("click",()=>{const b=document.querySelector('[data-view="portfolio"]');if(b)b.click()});
}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init);else init();
})();