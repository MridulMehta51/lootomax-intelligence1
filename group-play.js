(function(){
"use strict";
const $=id=>document.getElementById(id),STORE="lmi_group_play_v1",DEN=133784560;
let members=[{name:"Member 1",share:34,status:"pending"},{name:"Member 2",share:33,status:"pending"},{name:"Member 3",share:33,status:"pending"}],lines=[],inviteId="";
const money=n=>Number(n||0).toLocaleString("en-CA",{style:"currency",currency:"CAD"});
const escapeHTML=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const pick=()=>{const a=Array.from({length:52},(_,i)=>i+1);for(let i=0;i<7;i++){const j=i+Math.floor(Math.random()*(52-i));[a[i],a[j]]=[a[j],a[i]]}return a.slice(0,7).sort((x,y)=>x-y)};
const overlap=(a,b)=>a.filter(x=>b.includes(x)).length;
const balls=a=>'<div class="balls">'+a.map(n=>'<span class="ball '+(n>26?'hi':'')+'">'+String(n).padStart(2,"0")+'</span>').join("")+'</div>';
const makeId=()=>Date.now().toString(36)+"-"+Math.random().toString(36).slice(2,10);
const encode=o=>btoa(unescape(encodeURIComponent(JSON.stringify(o)))).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
const decode=s=>JSON.parse(decodeURIComponent(escape(atob(s.replace(/-/g,"+").replace(/_/g,"/")))));
function calc(){const count=Math.max(0,Math.floor(Number($("gpLines").value)||0)),price=Math.max(0,Number($("gpPrice").value)||0),prize=Math.max(0,Number($("gpPrize").value)||0);return{count,price,prize,cost:count*price,shareTotal:members.reduce((s,m)=>s+m.share,0)}}
function sharesValid(){return members.length&&members.every(m=>m.share>=0)&&Math.abs(members.reduce((s,m)=>s+m.share,0)-100)<.11}
function renderParticipation(){
 $("gpParticipation").innerHTML=members.map((m,i)=>'<div class="gp-part-row"><div><b>'+escapeHTML(m.name||"Unnamed member")+'</b><br><small>'+m.share.toFixed(1)+'% share · '+money(calc().cost*m.share/100)+'</small></div><span class="gp-state '+(m.status==="confirmed"?"confirmed":"")+'">'+(m.status==="confirmed"?"RESPONSE RECORDED":"PENDING")+'</span><button class="gp-invite-btn" type="button" data-invite="'+i+'">Copy invite link</button></div>').join("");
 $("gpParticipation").querySelectorAll("[data-invite]").forEach(b=>b.addEventListener("click",()=>inviteMember(Number(b.dataset.invite))));
}
function renderMembers(){
 $("gpMembers").innerHTML=members.map((m,i)=>'<div class="gp-member"><span class="gp-avatar">'+String(i+1).padStart(2,"0")+'</span><input aria-label="Member '+(i+1)+' name" data-name="'+i+'" maxlength="48" value="'+escapeHTML(m.name)+'"><label><input type="number" min="0" max="100" step=".1" data-share="'+i+'" value="'+m.share+'"> %</label><button type="button" data-remove="'+i+'" aria-label="Remove member">×</button></div>').join("");
 $("gpMembers").querySelectorAll("[data-name]").forEach(x=>x.addEventListener("input",()=>{members[Number(x.dataset.name)].name=x.value;renderParticipation();renderSummary()}));
 $("gpMembers").querySelectorAll("[data-share]").forEach(x=>x.addEventListener("input",()=>{members[Number(x.dataset.share)].share=Math.max(0,Number(x.value)||0);renderSummary();renderParticipation()}));
 $("gpMembers").querySelectorAll("[data-remove]").forEach(x=>x.addEventListener("click",()=>{if(members.length<=1){$("gpStatus").textContent="A group needs at least one member.";return}members.splice(Number(x.dataset.remove),1);renderMembers();renderSummary()}));
 renderSummary();renderParticipation();
}
function renderSummary(){
 const c=calc(),valid=sharesValid();
 $("gpShareTotal").textContent=c.shareTotal.toFixed(1)+"%";$("gpShareTotal").classList.toggle("gp-invalid",!valid);
 $("gpSummary").innerHTML='<div class="gp-summary-stat"><small>GROUP TICKET COST</small><b>'+money(c.cost)+'</b><span>'+c.count+' lines × '+money(c.price)+'</span></div><div class="gp-summary-stat"><small>AVERAGE CONTRIBUTION</small><b>'+(valid?money(c.cost/Math.max(1,members.length)):"Check shares")+'</b><span>'+(valid?"Equal member split illustration":"Shares must total 100%")+'</span></div><div class="gp-summary-stat"><small>JACKPOT ODDS</small><b>'+(lines.length?"1 in "+Math.round(DEN/lines.length).toLocaleString("en-CA"):"—")+'</b><span>Based on distinct lines</span></div>';
 $("gpBreakdown").innerHTML=members.map(m=>'<div class="gp-break-row"><span>'+escapeHTML(m.name||"Unnamed member")+'</span><b>'+m.share.toFixed(1)+'%</b><span>'+money(c.cost*m.share/100)+' contribution</span><strong>'+money(c.prize*m.share/100)+' hypothetical prize share</strong></div>').join("");
}
function build(){
 const c=calc();if(!c.count||!c.price){$("gpStatus").textContent="Enter a line count and actual cost per line before building.";return}
 lines=[];const seen=new Set();while(lines.length<c.count){const a=pick(),k=a.join("-");if(!seen.has(k)){seen.add(k);lines.push(a)}}
 $("gpLinesOut").innerHTML=lines.map((a,i)=>'<div class="gp-line"><small>GROUP LINE '+String(i+1).padStart(2,"0")+'</small>'+balls(a)+'</div>').join("");
 const unique=new Set(lines.flat()).size;let max=0;for(let i=0;i<lines.length;i++)for(let j=0;j<i;j++)max=Math.max(max,overlap(lines[i],lines[j]));
 $("gpCoverage").innerHTML='<div><b>'+lines.length+'</b><small>Distinct lines</small></div><div><b>'+unique+'/52</b><small>Unique numbers</small></div><div><b>'+max+'/7</b><small>Max overlap</small></div>';
 $("gpStatus").textContent="Generated "+lines.length+" unique group lines. Review and agree before purchasing.";
 $("gpSave").disabled=false;$("gpExport").disabled=false;renderSummary();renderParticipation();
}
function snapshot(){return{name:$("gpName").value.trim()||"Friends Lotto Max Pool",created:new Date().toISOString(),lines:lines.map(x=>x.slice()),members:members.map(x=>({...x})),lineCost:calc().price,totalCost:calc().cost,prize:calc().prize,inviteId:inviteId||makeId()}}
function save(){if(!lines.length||!sharesValid()){$("gpStatus").textContent="Generate lines and make sure member shares total 100% before saving.";return}const snap=snapshot();inviteId=snap.inviteId;let groups=[];try{groups=JSON.parse(localStorage.getItem(STORE)||"[]")}catch(e){}groups.unshift(snap);localStorage.setItem(STORE,JSON.stringify(groups));$("gpStatus").textContent="Group plan saved on this device.";renderParticipation()}
function inviteMember(i){
 if(!lines.length||!sharesValid()){$("gpConfirmStatus").textContent="Generate lines and validate 100% shares before inviting.";return}
 const snap=snapshot();inviteId=snap.inviteId;const payload={type:"lmi-group-invite",version:1,inviteId,memberIndex:i,group:snap};
 const url=location.origin+location.pathname+"#gp-invite="+encode(payload);
 const textMsg="You're invited to "+snap.name+". Your proposed share is "+snap.members[i].share+"%. Review the group plan and confirm here: "+url;
 if(navigator.share){navigator.share({title:"Lotto Max group invitation",text:textMsg,url}).catch(()=>copyText(url))}
 else copyText(url);
 $("gpConfirmStatus").textContent="Invitation link prepared for "+(members[i].name||"member "+(i+1))+". Share the link privately.";
}
function copyText(t){if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(t).then(()=>{$("gpConfirmStatus").textContent="Copied invitation link to clipboard."}).catch(()=>fallbackCopy(t));else fallbackCopy(t)}
function fallbackCopy(t){const x=document.createElement("textarea");x.value=t;document.body.appendChild(x);x.select();try{document.execCommand("copy");$("gpConfirmStatus").textContent="Copied invitation link."}catch(e){$("gpConfirmStatus").textContent="Copy unavailable. Link: "+t}x.remove()}
function showInvite(token){
 let p;try{p=decode(token)}catch(e){$("gpInviteDetails").innerHTML='<p class="fine">This invitation link is invalid or incomplete.</p>';return}
 const validLines=Array.isArray(p&&p.group&&p.group.lines)&&p.group.lines.length>0&&p.group.lines.length<=1000&&p.group.lines.every(line=>Array.isArray(line)&&line.length===7&&line.every(n=>Number.isInteger(n)&&n>=1&&n<=52)&&new Set(line).size===7);
 const validMembers=Array.isArray(p&&p.group&&p.group.members)&&p.group.members.length>0&&p.group.members.length<=30&&p.group.members.every(m=>m&&typeof m.name==="string"&&Number.isFinite(Number(m.share))&&Number(m.share)>=0&&Number(m.share)<=100);
 const validIndex=Number.isInteger(p&&p.memberIndex)&&p.memberIndex>=0&&validMembers&&p.memberIndex<p.group.members.length;
 const validTotals=p&&p.group&&Number.isFinite(Number(p.group.totalCost))&&Number(p.group.totalCost)>=0&&Number.isFinite(Number(p.group.lineCost))&&Number(p.group.lineCost)>0;
 if(p.type!=="lmi-group-invite"||!p.group||!validLines||!validMembers||!validIndex||!validTotals||typeof p.inviteId!=="string"||p.inviteId.length>80||typeof p.group.name!=="string"||p.group.name.length>80){$("gpInviteDetails").innerHTML='<p class="fine">This invitation is malformed or contains unsupported data. Ask the organizer for a new link.</p>';return}
 const m=p.group.members[p.memberIndex];window.__lmiInvite=p;
 $("gpInviteDetails").innerHTML='<div class="gp-invite-card"><div class="eyebrow">GROUP INVITATION</div><h2>'+escapeHTML(p.group.name)+'</h2><div class="gp-invite-member">Invited member: '+escapeHTML(m.name)+' · '+m.share+'% proposed share</div><div class="gp-coverage"><div><b>'+p.group.lines.length+'</b><small>Distinct lines</small></div><div><b>'+money(p.group.totalCost*m.share/100)+'</b><small>Your contribution</small></div><div><b>'+m.share+'%</b><small>Proposed prize share</small></div></div><h3>Shared ticket combinations</h3><div class="gp-invite-lines">'+p.group.lines.map((a,i)=>'<div class="gp-line"><small>LINE '+(i+1)+'</small>'+balls(a)+'</div>').join("")+'</div><p class="fine">The plan is a snapshot from when the invitation was created. Confirm the final terms with the organizer before contributing.</p></div>';
}
function acceptInvite(){
 const p=window.__lmiInvite;if(!p){$("gpInviteResponse").textContent="No valid invitation is loaded.";return}
 const m=p.group.members[p.memberIndex],response={type:"lmi-group-confirmation",version:1,inviteId:p.inviteId,memberIndex:p.memberIndex,memberName:m.name,share:m.share,confirmedAt:new Date().toISOString(),statement:"I confirm my participation in this group plan, subject to the group's final written agreement."};
 const code=encode(response);$("gpInviteResponse").innerHTML='<p class="fine">Your confirmation code is ready. Send it to the organizer so they can record your response.</p><textarea readonly id="gpResponseCode">'+code+'</textarea><button class="btn secondary" id="gpCopyResponse">Copy confirmation code</button>';
 $("gpCopyResponse").addEventListener("click",()=>{const t=$("gpResponseCode").value;if(navigator.clipboard)navigator.clipboard.writeText(t).then(()=>{$("gpCopyResponse").textContent="Copied"}).catch(()=>{$("gpResponseCode").select();document.execCommand("copy")});else{$("gpResponseCode").select();document.execCommand("copy")}});
}
function applyConfirmation(){
 let p;try{p=decode($("gpConfirmCode").value.trim())}catch(e){$("gpConfirmStatus").textContent="That code could not be read.";return}
 if(p.type!=="lmi-group-confirmation"||!inviteId||p.inviteId!==inviteId||!members[p.memberIndex]||members[p.memberIndex].name!==p.memberName||Number(members[p.memberIndex].share)!==Number(p.share)){$("gpConfirmStatus").textContent="This confirmation does not match the current saved group plan. Use the original plan and invitation.";return}
 members[p.memberIndex].status="confirmed";save();renderMembers();$("gpConfirmStatus").textContent="Response recorded for "+p.memberName+". This manual code does not verify identity, signature or payment.";
}
function exportCSV(){if(!lines.length)return;const rows=[["Group",$("gpName").value],["Member","Share %","Status","Contribution CAD","Hypothetical prize share CAD"],...members.map(m=>[m.name,m.share,m.status,(calc().cost*m.share/100).toFixed(2),(calc().prize*m.share/100).toFixed(2)]),[],["Line","N1","N2","N3","N4","N5","N6","N7"],...lines.map((a,i)=>[i+1,...a])];const csv=rows.map(r=>r.map(v=>'"'+String(v??"").replace(/"/g,'""')+'"').join(",")).join("\n"),blob=new Blob([csv],{type:"text/csv;charset=utf-8"}),url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="lotto-max-group-play.csv";a.click();URL.revokeObjectURL(url)}
function init(){
 $("gpAdd").addEventListener("click",()=>{if(members.length>=30){$("gpStatus").textContent="Maximum 30 members in this planner.";return}members.push({name:"Member "+(members.length+1),share:0,status:"pending"});renderMembers()});
 $("gpEqual").addEventListener("click",()=>{const base=Math.floor(1000/members.length)/10;members.forEach((m,i)=>m.share=i===members.length-1?Number((100-base*(members.length-1)).toFixed(1)):base);renderMembers()});
 ["gpLines","gpPrice","gpPrize","gpName"].forEach(id=>$(id).addEventListener("input",()=>{renderSummary();renderParticipation()}));
 $("gpBuild").addEventListener("click",build);$("gpSave").addEventListener("click",save);$("gpExport").addEventListener("click",exportCSV);$("gpApplyConfirm").addEventListener("click",applyConfirmation);$("gpInviteAccept").addEventListener("click",acceptInvite);
 try{
  const saved=JSON.parse(localStorage.getItem(STORE)||"[]");
  if(saved.length&&saved[0].inviteId){
   const last=saved[0];inviteId=last.inviteId;
   members=Array.isArray(last.members)?last.members:members;
   lines=Array.isArray(last.lines)?last.lines:[];
   $("gpName").value=last.name||$("gpName").value;
   $("gpLines").value=lines.length||$("gpLines").value;
   if(last.lineCost)$("gpPrice").value=last.lineCost;
   if(last.prize)$("gpPrize").value=last.prize;
   if(lines.length){
    $("gpLinesOut").innerHTML=lines.map((a,i)=>'<div class="gp-line"><small>GROUP LINE '+String(i+1).padStart(2,"0")+'</small>'+balls(a)+'</div>').join("");
    $("gpSave").disabled=false;$("gpExport").disabled=false;
   }
  }
 }catch(e){}
 renderMembers();const match=location.hash.match(/(?:^#|&)gp-invite=([^&]+)/);if(match){document.querySelectorAll(".view").forEach(v=>v.classList.remove("active"));$("groupinvite").classList.add("active");showInvite(match[1]);}
}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init);else init();
})();