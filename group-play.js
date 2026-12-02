(function(){
"use strict";
const $=id=>document.getElementById(id),STORE="lmi_group_play_v1",DEN=133784560;
let members=[{name:"Member 1",share:34},{name:"Member 2",share:33},{name:"Member 3",share:33}],lines=[];
const money=n=>Number(n||0).toLocaleString("en-CA",{style:"currency",currency:"CAD"});
const fmt=n=>Number(n||0).toLocaleString("en-CA",{maximumFractionDigits:2});
const pick=()=>{const a=Array.from({length:52},(_,i)=>i+1);for(let i=0;i<7;i++){const j=i+Math.floor(Math.random()*(52-i));[a[i],a[j]]=[a[j],a[i]]}return a.slice(0,7).sort((x,y)=>x-y)};
const overlap=(a,b)=>a.filter(x=>b.includes(x)).length;
const balls=a=>'<div class="balls">'+a.map(n=>'<span class="ball '+(n>26?'hi':'')+'">'+String(n).padStart(2,"0")+'</span>').join("")+'</div>';
function renderMembers(){
 $("gpMembers").innerHTML=members.map((m,i)=>'<div class="gp-member"><span class="gp-avatar">'+String(i+1).padStart(2,"0")+'</span><input aria-label="Member '+(i+1)+' name" data-name="'+i+'" maxlength="48" value="'+String(m.name).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))+'"><label><input type="number" min="0" max="100" step=".1" data-share="'+i+'" value="'+m.share+'"> %</label><button type="button" data-remove="'+i+'" aria-label="Remove member">×</button></div>').join("");
 $("gpMembers").querySelectorAll("[data-name]").forEach(x=>x.addEventListener("input",()=>members[Number(x.dataset.name)].name=x.value));
 $("gpMembers").querySelectorAll("[data-share]").forEach(x=>x.addEventListener("input",()=>{members[Number(x.dataset.share)].share=Math.max(0,Number(x.value)||0);renderSummary()}));
 $("gpMembers").querySelectorAll("[data-remove]").forEach(x=>x.addEventListener("click",()=>{if(members.length<=1){$("gpStatus").textContent="A group needs at least one member.";return}members.splice(Number(x.dataset.remove),1);renderMembers();renderSummary()}));
 renderSummary();
}
function sharesValid(){return members.length&&members.every(m=>m.share>=0)&&Math.abs(members.reduce((s,m)=>s+m.share,0)-100)<.11}
function calc(){const count=Math.max(0,Math.floor(Number($("gpLines").value)||0)),price=Math.max(0,Number($("gpPrice").value)||0),prize=Math.max(0,Number($("gpPrize").value)||0);return{count,price,prize,cost:count*price,shareTotal:members.reduce((s,m)=>s+m.share,0)}}
function renderSummary(){
 const c=calc(),valid=sharesValid();
 $("gpShareTotal").textContent=c.shareTotal.toFixed(1)+"%";
 $("gpShareTotal").classList.toggle("gp-invalid",!valid);
 $("gpSummary").innerHTML='<div class="gp-summary-stat"><small>GROUP TICKET COST</small><b>'+money(c.cost)+'</b><span>'+c.count+' lines × '+money(c.price)+'</span></div><div class="gp-summary-stat"><small>MEMBER CONTRIBUTION</small><b>'+(valid?money(c.cost/Math.max(1,members.length)):"Check shares")+'</b><span>'+(valid?"Equal split illustration":"Shares must total 100%")+'</span></div><div class="gp-summary-stat"><small>JACKPOT ODDS</small><b>'+(lines.length? "1 in "+Math.round(DEN/lines.length).toLocaleString("en-CA"):"—")+'</b><span>Based on distinct lines</span></div>';
 $("gpBreakdown").innerHTML=members.map(m=>'<div class="gp-break-row"><span>'+String(m.name||"Unnamed member").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))+'</span><b>'+m.share.toFixed(1)+'%</b><span>'+money(c.cost*m.share/100)+' contribution</span><strong>'+money(c.prize*m.share/100)+' hypothetical prize share</strong></div>').join("");
}
function build(){
 const c=calc();if(!c.count||!c.price){$("gpStatus").textContent="Enter a line count and the actual cost per line before building.";return}
 lines=[];const seen=new Set();while(lines.length<c.count){const a=pick(),k=a.join("-");if(!seen.has(k)){seen.add(k);lines.push(a)}}
 $("gpLinesOut").innerHTML=lines.map((a,i)=>'<div class="gp-line"><small>GROUP LINE '+String(i+1).padStart(2,"0")+'</small>'+balls(a)+'</div>').join("");
 const unique=new Set(lines.flat()).size;let max=0;for(let i=0;i<lines.length;i++)for(let j=0;j<i;j++)max=Math.max(max,overlap(lines[i],lines[j]));
 $("gpCoverage").innerHTML='<div><b>'+lines.length+'</b><small>Distinct lines</small></div><div><b>'+unique+'/52</b><small>Unique numbers</small></div><div><b>'+max+'/7</b><small>Max overlap</small></div>';
 $("gpStatus").textContent="Generated "+lines.length+" unique group lines. Review and agree before purchasing.";
 $("gpSave").disabled=false;$("gpExport").disabled=false;renderSummary();
}
function snapshot(){return{name:$("gpName").value.trim()||"Friends Lotto Max Pool",created:new Date().toISOString(),lines:lines.map(x=>x.slice()),members:members.map(x=>({...x})),lineCost:calc().price,totalCost:calc().cost,prize:calc().prize}}
function save(){if(!lines.length||!sharesValid()){$("gpStatus").textContent="Generate lines and make sure member shares total 100% before saving.";return}
 let groups=[];try{groups=JSON.parse(localStorage.getItem(STORE)||"[]")}catch(e){}groups.unshift(snapshot());localStorage.setItem(STORE,JSON.stringify(groups));$("gpStatus").textContent="Group plan saved on this device."; }
function exportCSV(){if(!lines.length)return;const rows=[["Group",snapshot().name],["Member","Share %","Contribution CAD","Hypothetical prize share CAD"],...members.map(m=>[m.name,m.share,(calc().cost*m.share/100).toFixed(2),(calc().prize*m.share/100).toFixed(2)]),[],["Line","N1","N2","N3","N4","N5","N6","N7"],...lines.map((a,i)=>[i+1,...a])];const csv=rows.map(r=>r.map(v=>'"'+String(v??"").replace(/"/g,'""')+'"').join(",")).join("\n"),blob=new Blob([csv],{type:"text/csv;charset=utf-8"}),url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="lotto-max-group-play.csv";a.click();URL.revokeObjectURL(url)}
function init(){
 $("gpAdd").addEventListener("click",()=>{if(members.length>=30){$("gpStatus").textContent="Maximum 30 members in this planner.";return}members.push({name:"Member "+(members.length+1),share:0});renderMembers()});
 $("gpEqual").addEventListener("click",()=>{const base=Math.floor(1000/members.length)/10;members.forEach((m,i)=>m.share=i===members.length-1?Number((100-base*(members.length-1)).toFixed(1)):base);renderMembers()});
 ["gpLines","gpPrice","gpPrize","gpName"].forEach(id=>$(id).addEventListener("input",renderSummary));
 $("gpBuild").addEventListener("click",build);$("gpSave").addEventListener("click",save);$("gpExport").addEventListener("click",exportCSV);
}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init);else init();
})();