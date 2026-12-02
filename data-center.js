(function(){
"use strict";
const KEYS=["lmi_draws_v1","lmi_portfolios_v1","lmi_group_play_v1","lmi_last_seen_draw_v1","lmi_draw_alerts_v1","lmi_academy_progress_v1"];
const $=id=>document.getElementById(id);
let pending=null;
function read(k){try{return JSON.parse(localStorage.getItem(k))}catch(e){return null}}
function data(){const out={};KEYS.forEach(k=>{const raw=localStorage.getItem(k);if(raw!==null){try{out[k]=JSON.parse(raw)}catch(e){out[k]=raw}}});return out}
function counts(d){return{draws:Array.isArray(d.lmi_draws_v1)?d.lmi_draws_v1.length:0,portfolios:Array.isArray(d.lmi_portfolios_v1)?d.lmi_portfolios_v1.length:0,groups:Array.isArray(d.lmi_group_play_v1)?d.lmi_group_play_v1.length:0}}
function render(){
 const d=data(),c=counts(d),bytes=KEYS.reduce((n,k)=>n+(localStorage.getItem(k)||"").length*2,0);
 $("myDataSummary").innerHTML='<div class="mydata-stat"><b>'+c.portfolios+'</b><small>Saved portfolios</small></div><div class="mydata-stat"><b>'+c.draws+'</b><small>Local draw records</small></div><div class="mydata-stat"><b>'+c.groups+'</b><small>Saved group plans</small></div><div class="mydata-stat"><b>'+Math.max(1,Math.round(bytes/1024))+' KB</b><small>Approximate local storage</small></div>';
 const labels={"lmi_draws_v1":"Imported draw history","lmi_portfolios_v1":"Saved number portfolios","lmi_group_play_v1":"Group plans & participation","lmi_last_seen_draw_v1":"Last seen draw marker","lmi_draw_alerts_v1":"Draw notification preference","lmi_academy_progress_v1":"Learning academy progress"};
 $("myDataInventory").innerHTML=KEYS.map(k=>'<div class="mydata-row"><b>'+labels[k]+'</b><span>'+(d[k]===undefined?"Not stored":Array.isArray(d[k])?d[k].length+" records":"Saved")+'</span></div>').join("");
}
function download(){
 const backup={app:"Lotto Max Intelligence",format:"lmi-local-backup",version:1,exportedAt:new Date().toISOString(),data:data()};
 const blob=new Blob([JSON.stringify(backup,null,2)],{type:"application/json"}),url=URL.createObjectURL(blob),a=document.createElement("a");
 a.href=url;a.download="lotto-max-intelligence-backup-"+new Date().toISOString().slice(0,10)+".json";document.body.appendChild(a);a.click();a.remove();URL.revokeObjectURL(url);
 $("myDataExportStatus").textContent="Backup created. Keep this file somewhere safe; it contains your saved workspace data.";render();
}
function validate(obj){
 if(!obj||obj.app!=="Lotto Max Intelligence"||obj.format!=="lmi-local-backup"||obj.version!==1||!obj.data||typeof obj.data!=="object"||Array.isArray(obj.data))throw Error("This is not a supported Lotto Max Intelligence backup.");
 const d=obj.data;
 for(const k of Object.keys(d))if(!KEYS.includes(k))throw Error("Backup contains an unsupported data field: "+k);
 for(const k of ["lmi_draws_v1","lmi_portfolios_v1","lmi_group_play_v1"])if(d[k]!==undefined&&!Array.isArray(d[k]))throw Error("Invalid record format for "+k+".");
 if(d.lmi_last_seen_draw_v1!==undefined&&typeof d.lmi_last_seen_draw_v1!=="string")throw Error("Invalid last-seen draw marker.");
 if(d.lmi_academy_progress_v1!==undefined&&(!d.lmi_academy_progress_v1||typeof d.lmi_academy_progress_v1!=="object"||!Array.isArray(d.lmi_academy_progress_v1.completed)||typeof d.lmi_academy_progress_v1.capstone!=="boolean"))throw Error("Invalid learning progress record.");
 if(d.lmi_draw_alerts_v1!==undefined&&!["true","false"].includes(String(d.lmi_draw_alerts_v1)))throw Error("Invalid notification preference.");
 return d;
}
async function selectFile(file){
 pending=null;$("myDataImport").disabled=true;
 if(!file){$("myDataImportStatus").textContent="Choose a JSON backup file.";return}
 try{const obj=JSON.parse(await file.text());pending=validate(obj);const c=counts(pending);$("myDataImportStatus").textContent="Backup validated: "+c.portfolios+" portfolios, "+c.draws+" local draw records and "+c.groups+" group plans. Import will replace matching local categories."; $("myDataImport").disabled=false;}
 catch(e){$("myDataImportStatus").textContent="Could not validate backup: "+e.message;}
}
function restore(){
 if(!pending)return;
 if(!window.confirm("Restore this backup? Existing local data in the included categories will be replaced."))return;
 KEYS.forEach(k=>{if(Object.prototype.hasOwnProperty.call(pending,k))localStorage.setItem(k,typeof pending[k]==="string"&&["lmi_last_seen_draw_v1","lmi_draw_alerts_v1"].includes(k)?pending[k]:JSON.stringify(pending[k]));});
 $("myDataImportStatus").textContent="Backup restored on this device. Reload the page to refresh all workspace views.";pending=null;$("myDataImport").disabled=true;render();
}
function clear(){
 if(!window.confirm("Permanently clear local portfolios, imported draws, group plans and notification preferences from this browser? Download a backup first if you may need them."))return;
 KEYS.forEach(k=>localStorage.removeItem(k));$("myDataClearStatus").textContent="Local workspace data cleared. Reload the page to refresh the workspace.";render();
}
function init(){
 $("myDataExport").addEventListener("click",download);
 $("myDataFile").addEventListener("change",e=>selectFile(e.target.files&&e.target.files[0]));
 $("myDataImport").addEventListener("click",restore);
 $("myDataClear").addEventListener("click",clear);
 render();
}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init);else init();
})();