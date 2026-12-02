(function(){
"use strict";
const KEY="lmi_academy_progress_v1",DEN=133784560,$=id=>document.getElementById(id);
const lessons=[
{eyebrow:"MODULE 01 · FOUNDATIONS",title:"Every exact line starts equally",body:"In a fair 7-from-52 draw, the order of the seven numbers does not matter. There are 133,784,560 possible combinations, and each one has the same probability.",visual:"<b>1 / 133,784,560</b><br>That is the jackpot probability of any one distinct line. A line containing 1, 2, 3, 4, 5, 6, 7 is just as likely as any other exact line.",question:"Which statement is correct for a fair draw?",answers:["A balanced-looking line has better jackpot odds.","Every specific 7-number combination has the same jackpot odds.","Numbers spread across the range are more likely."],correct:1,explain:"A fair draw gives every exact 7-number combination the same probability. Visual balance does not change the odds."},
{eyebrow:"MODULE 02 · HISTORICAL DATA",title:"Hot numbers are history, not a forecast",body:"Historical frequency describes what has happened in a sample. It does not make a number more or less likely in the next independent draw.",visual:"<b>Past frequency ≠ future probability</b><br>A number appearing unusually often or rarely in the past does not acquire momentum or become due.",question:"A number appeared most often over the last 100 draws. What does that tell you about the next draw?",answers:["It is more likely to appear again.","It is less likely because it has been used too much.","By itself, nothing: the next fair draw is independent."],correct:2,explain:"Past results do not alter the probability of a future independent draw. Frequency is descriptive, not predictive."},
{eyebrow:"MODULE 03 · PORTFOLIO THINKING",title:"Distinct lines increase total coverage",body:"A portfolio with multiple distinct lines covers multiple exact combinations. Duplicate lines do not add another combination to the portfolio.",visual:"<b>Portfolio jackpot chance = distinct lines / 133,784,560</b><br>For example, four distinct lines cover four combinations. Each individual line still has the same 1-in-133,784,560 chance.",question:"Your group has four distinct lines. What happens if one line is an exact duplicate of another?",answers:["The group still covers four combinations.","The group covers only three distinct combinations.","The duplicate line makes all four lines more likely."],correct:1,explain:"An exact duplicate does not cover a new outcome. Three distinct combinations provide three times one-line jackpot coverage."},
{eyebrow:"MODULE 04 · RANDOMNESS",title:"A draw has no memory",body:"Independent draws do not remember previous results. A long gap does not create a debt that the lottery must repay.",visual:"<b>Independent means no memory</b><br>Even after a number has been absent for many draws, its chance in the next draw remains governed by the current game rules.",question:"A number has not appeared for 30 draws. Is it now due?",answers:["Yes, its chance has increased.","No, the gap does not change its next-draw probability.","Only if it was previously a hot number."],correct:1,explain:"A long absence does not increase the probability of the next independent draw. This is the gambler's fallacy."},
{eyebrow:"MODULE 05 · SELECTION MYTHS",title:"A random-looking line is not more likely",body:"Avoiding sequences or choosing a mix of low, high, odd and even numbers can make a ticket look less patterned. It does not improve the chance of that exact line being drawn.",visual:"<b>Appearance is not probability</b><br>Pattern filters are personal selection preferences. They do not create a predictive edge in a fair lottery.",question:"Why might someone avoid obvious sequences when choosing a line?",answers:["Because those lines are less likely to be drawn.","It is a style preference; it does not improve the line's odds.","Because past draws eliminate those patterns."],correct:1,explain:"You may prefer a line's appearance, but every exact valid line remains equally likely. Selection style does not predict the draw."}
];
let progress=load(),current=0,answered=false;
function load(){try{const x=JSON.parse(localStorage.getItem(KEY)||"{}");return{completed:Array.isArray(x.completed)?x.completed.filter(n=>Number.isInteger(n)&&n>=0&&n<lessons.length):[],answers:x.answers&&typeof x.answers==="object"?x.answers:{},capstone:!!x.capstone}}catch(e){return{completed:[],answers:{},capstone:false}}}
function save(){localStorage.setItem(KEY,JSON.stringify(progress))}
function renderProgress(){
 const n=progress.completed.length,score=Math.round(n/lessons.length*100);
 $("academyScore").textContent=score+"%";$("academyProgress").style.width=score+"%";$("academyProgressText").textContent=n+" of "+lessons.length+" challenges completed";
 $("academyModules").innerHTML=lessons.map((l,i)=>'<button class="academy-module '+(i===current?"active ":"")+(progress.completed.includes(i)?"done":"")+'" data-module="'+i+'"><span class="academy-num">'+(progress.completed.includes(i)?"✓":String(i+1).padStart(2,"0"))+'</span><span><strong>'+l.title+'</strong><small>'+(progress.completed.includes(i)?"Completed":"Short lesson & quiz")+'</small></span></button>').join("");
 $("academyModules").querySelectorAll("[data-module]").forEach(b=>b.addEventListener("click",()=>{current=Number(b.dataset.module);renderLesson()}));
 const badges=[["First steps",n>=1],["Probability thinker",n>=3],["Portfolio planner",n===5&&progress.capstone]];
 $("academyBadges").innerHTML=badges.map(([name,on])=>'<span class="academy-badge '+(on?"unlocked":"")+'">'+name+(on?" · earned":" · locked")+'</span>').join("");
}
function renderLesson(){
 const l=lessons[current];answered=!!progress.completed.includes(current);
 $("academyLessonEyebrow").textContent=l.eyebrow;$("academyLessonTitle").textContent=l.title;$("academyLessonBody").textContent=l.body;$("academyLessonVisual").innerHTML=l.visual;
 $("academyQuiz").innerHTML='<b>'+l.question+'</b>'+l.answers.map((a,i)=>'<button class="academy-answer" data-answer="'+i+'" '+(answered?"disabled":"")+'><span>'+String.fromCharCode(65+i)+'</span>'+a+'</button>').join("");
 if(answered){const chosen=progress.answers[current];$("academyQuiz").querySelectorAll("[data-answer]").forEach(b=>{const n=Number(b.dataset.answer);if(n===l.correct)b.classList.add("correct");if(n===chosen&&n!==l.correct)b.classList.add("wrong")});$("academyFeedback").textContent=l.explain;$("academyNext").disabled=false;}
 else{$("academyFeedback").textContent="Choose an answer to test your understanding.";$("academyNext").disabled=true;}
 $("academyQuiz").querySelectorAll("[data-answer]").forEach(b=>b.addEventListener("click",()=>answer(Number(b.dataset.answer))));
 $("academyNext").textContent=current===lessons.length-1?"Review your progress →":"Next lesson →";
 renderProgress();
}
function answer(choice){
 if(answered)return;const l=lessons[current];answered=true;progress.answers[current]=choice;
 if(choice===l.correct&&!progress.completed.includes(current))progress.completed.push(current);
 save();$("academyQuiz").querySelectorAll("[data-answer]").forEach(b=>{const n=Number(b.dataset.answer);b.disabled=true;if(n===l.correct)b.classList.add("correct");if(n===choice&&n!==l.correct)b.classList.add("wrong")});
 $("academyFeedback").textContent=(choice===l.correct?"Correct. ":"Not quite. ")+l.explain;
 $("academyNext").disabled=false;renderProgress();
}
function updateOdds(){
 const n=Math.max(1,Math.min(1000,Math.floor(Number($("academyLines").value)||1)));
 $("academyLines").value=n;$("academyOdds").textContent=n+" in "+DEN.toLocaleString("en-CA");
 $("academyOddsPct").textContent="Approximately 1 in "+Math.round(DEN/n).toLocaleString("en-CA")+" · "+(n/DEN*100).toPrecision(4)+"%";
}
function init(){
 $("academyNext").addEventListener("click",()=>{if(!answered)return;if(current<lessons.length-1){current++;renderLesson()}else{$("academyCapstone").scrollIntoView({behavior:"smooth",block:"center"})}});
 $("academyLines").addEventListener("input",updateOdds);
 $("academyFinish").addEventListener("click",()=>{progress.capstone=true;save();renderProgress();$("academyCapstoneFeedback").textContent="Challenge complete. You can control the number of distinct combinations your group holds, not which combination the draw produces.";});
 renderLesson();updateOdds();
}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init);else init();
})();