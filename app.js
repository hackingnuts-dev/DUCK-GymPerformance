"use strict";
const $=id=>document.getElementById(id), app=$("app"), nav=$("nav");
function readStore(store,key){try{return JSON.parse(store.getItem(key)||"{}")}catch{return {}}}
const cfg=Object.freeze({client:"419003213746-ulfjt7nblf6ohtigpaqp0i6l5tssdu25.apps.googleusercontent.com",sheet:"1ylzapo76BdOz5_W_NFqbyqOSZv4ti_goKLL1-8nmRfk"});
if(location.hash.startsWith("#client="))history.replaceState(null,"",location.pathname+location.search);
const saved=readStore(sessionStorage,"duck-session");
let token=saved.client===cfg.client&&saved.sheet===cfg.sheet&&saved.expires>Date.now()?saved.token:null,expires=token?saved.expires:0,model=null,page="Home",busy=false,dirty=false;
const edited=new Set(),unlockedProgress=new Set();let lastSync=null;let authPending=false;let writes=0;let revision=0;function guarded(){return busy||writes>0}
function mark(key){edited.add(key);dirty=true;revision++}
function clearEdits(){edited.clear();dirty=false}
function forgetSession(){token=null;expires=0;sessionStorage.removeItem("duck-session")}
function shareLink(){return location.origin+location.pathname}
function nowSerial(){const p=Object.fromEntries(new Intl.DateTimeFormat("en-US",{timeZone:"America/New_York",year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",second:"2-digit",hourCycle:"h23"}).formatToParts(new Date()).filter(x=>x.type!=="literal").map(x=>[x.type,x.value]));return daySerial(p.year+"-"+p.month+"-"+p.day)+(Number(p.hour)*3600+Number(p.minute)*60+Number(p.second))/86400}
const tabs=["Workout Log","Coach Plan","Dashboard","Target vs Actual","Recovery & Schedule"];
const ranges=["'Workout Log'!A4:AB500","'Coach Plan'!A4:Q500","Dashboard!A1:H29","'Target vs Actual'!A4:Y500","'Recovery & Schedule'!A4:F33","'Recovery & Schedule'!G4:J733","'Session Completion'!A4:F800"];
const el=(tag,txt,cls)=>{const n=document.createElement(tag);if(txt!==undefined)n.textContent=txt;if(cls)n.className=cls;return n};
function add(parent,...children){children.forEach(c=>parent.append(c));return parent}
function button(txt,fn,cls=""){const b=el("button",txt,cls);b.onclick=fn;return b}
function field(parent,label,node){add(parent,el("label",label),node);return node}
function input(type,value="",placeholder=""){const n=el("input");n.type=type;n.value=value??"";n.placeholder=placeholder;return n}
function select(values,value){const n=el("select");values.forEach(([v,t])=>{const o=el("option",t);o.value=v;n.append(o)});n.value=String(value??"");return n}
function card(title){const n=el("section",undefined,"card");if(title)n.append(el("h2",title));return n}
function toast(s){$("toast").textContent=s;$("toast").style.display="block";clearTimeout(toast.t);toast.t=setTimeout(()=>$("toast").style.display="none",5000)}
function daySerial(d){return (Date.parse(d+"T00:00:00Z")-Date.UTC(1899,11,30))/86400000}
function dateStr(n){if(typeof n!=="number")return "On hold";return new Date(Date.UTC(1899,11,30)+n*86400000).toISOString().slice(0,10)}
function session(n){if(typeof n!=="number")return "On hold";const d=new Date(Date.UTC(1899,11,30)+n*86400000);return d.toLocaleDateString("en-US",{weekday:"short",month:"short",day:"numeric",timeZone:"UTC"})+" · "+(d.getUTCHours()<12?"Morning":"Evening")}
function today(){return new Intl.DateTimeFormat("en-CA",{timeZone:"America/New_York",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date())}
function num(v){return typeof v==="number"&&Number.isFinite(v)}
function rows(v){return (v||[]).map((a,i)=>({r:i+4,a})).filter(x=>x.a[2])}
async function api(path,options={}){if(!token||Date.now()>expires)throw Error("Reconnect Google to continue.");const r=await fetch("https://sheets.googleapis.com/v4/spreadsheets/"+encodeURIComponent(cfg.sheet)+path,{...options,headers:{"Authorization":"Bearer "+token,"Content-Type":"application/json",...(options.headers||{})}});if(!r.ok){const j=await r.json().catch(()=>({}));if(r.status===401){forgetSession();$("refresh").textContent="Reconnect";}throw Error(r.status===401?"Google session expired. Tap Reconnect; your configuration is saved.":j.error?.message||"Google Sheets error "+r.status)}return r.json()}
async function load(){if(busy||writes)return;busy=true;const rev=revision;try{const query=new URLSearchParams({valueRenderOption:"UNFORMATTED_VALUE"});ranges.forEach(r=>query.append("ranges",r));const j=await api("/values:batchGet?"+query);const v=j.valueRanges.map(x=>x.values||[]);if(rev!==revision||dirty||writes)return;model={work:rows(v[0]),coach:rows(v[1]),dashboard:v[2],compare:rows(v[3]),recovery:v[4],calendar:v[5],completion:v[6]};lastSync=new Date();clearEdits();$("refresh").textContent="Refresh";render()}catch(e){toast(e.message);if(!model)setup()}finally{busy=false}}
async function getRange(range){return (await api("/values/"+encodeURIComponent(range)+"?valueRenderOption=UNFORMATTED_VALUE")).values||[]}
async function write(range,values){return api("/values/"+encodeURIComponent(range)+"?valueInputOption=RAW",{method:"PUT",body:JSON.stringify({range,majorDimension:"ROWS",values:[values]})})}
function connect(){if(authPending)return;if(!cfg.client||!cfg.sheet)return setup();if(!window.google?.accounts?.oauth2)return toast("Google sign-in is loading. Try again.");authPending=true;google.accounts.oauth2.initTokenClient({client_id:cfg.client,scope:"https://www.googleapis.com/auth/spreadsheets",callback:r=>{authPending=false;if(r.error)return toast(r.error_description||r.error);token=r.access_token;expires=Date.now()+r.expires_in*1000-30000;sessionStorage.setItem("duck-session",JSON.stringify({token,expires,client:cfg.client,sheet:cfg.sheet}));if(dirty){toast("Reconnected. Your edits are still here; tap Save again.");$("refresh").textContent="Refresh"}else load()},error_callback:e=>{authPending=false;toast(e.message||"Sign-in closed")}}).requestAccessToken({prompt:""})}
function setup(){app.replaceChildren();nav.replaceChildren();nav.hidden=true;const c=card("Welcome to DUCK GYM");c.classList.add("hero");add(c,el("p","Your training workbook is ready. Sign in with your authorized Google account."),button("Continue with Google",connect,"primary full"),el("p","No setup required. Your workout records remain private in Google Sheets.","note"));app.append(c)}
function change(p){if(writes)return toast("Saving — please try again after it finishes.");if(dirty&&!confirm("Discard unsaved edits?"))return;clearEdits();page=p;render()}
let lastVisualPage="";function render(){if(!model)return setup();const animate=lastVisualPage!==page;lastVisualPage=page;nav.hidden=false;app.dataset.page=page;app.replaceChildren();nav.replaceChildren();for(const [p,i] of [["Home","⌂"],["Workout","▤"],["Progress","↗"],["Coach","◎"],["Recovery","◷"]]){const b=button("",()=>change(p),p===page?"active":"");add(b,el("span",i),document.createTextNode(p));nav.append(b)}if(page==="Home")home();else if(page==="Workout"||page==="Coach")training(page==="Coach");else if(page==="Recovery")recovery();else progress();decoratePanels(animate)}
function completionKey(d,g){return Number(d).toFixed(6)+":"+g}
function completionIndex(entries){const map=new Map();for(const row of entries||[]){if(!num(row[0])||!["A","B","C"].includes(row[1]))continue;const key=completionKey(row[0],row[1]);if(row[3]==="Complete")map.set(key,row);else if(row[3]==="Reopened")map.delete(key)}return map}
function reopenedSession(entries,dates){const last=new Map();for(const row of entries||[])if(num(row[0])&&["A","B","C"].includes(row[1])&&["Complete","Reopened"].includes(row[3]))last.set(completionKey(row[0],row[1]),row);return dates.find(z=>last.get(completionKey(z[0],z[1]))?.[3]==="Reopened")}
function recoveryLabel(d){if(!num(d))return "";return new Date(Date.UTC(1899,11,30)+d*86400000).toLocaleString("en-US",{weekday:"short",month:"short",day:"numeric",hour:"numeric",minute:"2-digit",timeZone:"UTC"})+" ET"}
function rotationState(data,now,day,utc=Date.now()){
 const dates=scheduleDates(data.calendar||[]).slice().sort((a,b)=>a[0]-b[0]),done=completionIndex(data.completion),todayRows=dates.filter(z=>dateStr(z[0])===day);
 const latestDone=dates.filter(z=>done.has(completionKey(z[0],z[1]))).at(-1);
 const isDone=z=>done.has(completionKey(z[0],z[1]));
 const latestCalendar=(data.calendar||[]).filter(z=>num(z[0])&&z[0]<=now).sort((a,b)=>a[0]-b[0]).at(-1);
 const manualHold=latestCalendar?.[1]==="REST"&&Number(latestCalendar[2])>0;
 let active,next,restUntil=null;const reopened=reopenedSession(data.completion,dates);
 if(!reopened&&latestDone&&latestDone[1]==="C"){const row=done.get(completionKey(latestDone[0],latestDone[1])),following=dates.find(z=>z[0]>latestDone[0]&&!isDone(z));const elapsed=Date.parse(row[5]||"");const actualRest=num(row[2])?row[2]+1:latestDone[0]+1;const waiting=Number.isFinite(elapsed)?utc<elapsed+86400000:now<actualRest;const scheduledWait=following&&now<following[0];if(waiting||scheduledWait){restUntil=Math.max(actualRest,following?.[0]??actualRest)}}
 if(manualHold){next=dates.find(z=>z[0]>now&&!isDone(z));return {dates,done,active:undefined,next,todayRows,restUntil,manualHold,latestDone}}
 if(restUntil!==null){next=dates.find(z=>z[0]>latestDone[0]&&!isDone(z));return {dates,done,active:undefined,next,todayRows,restUntil,manualHold,latestDone}}
 if(reopened){active=reopened;}else if(latestDone){active=dates.find(z=>z[0]>latestDone[0]&&!isDone(z));}
 else {const started=todayRows.filter(z=>z[0]<=now||data.work.some(x=>x.a[0]===z[0]&&occupied(x.a)));active=started.at(-1)??todayRows[0];if(!active&&latestCalendar?.[1]!=="REST")active=dates.find(z=>z[0]>=now&&!isDone(z))}
 next=dates.find(z=>!isDone(z)&&(active?z[0]>active[0]:z[0]>now));
 return {dates,done,active,next,todayRows,restUntil,manualHold,latestDone}
}
async function finishWorkout(d,g){
 if(guarded())return toast("Sync or save in progress. Try again.");if(dirty)return toast("Save exercise changes before finishing the workout.");if(!token||Date.now()>=expires){connect();return}
 const state=rotationState(model,nowSerial(),today());if(state.active?.[0]!==d||state.active?.[1]!==g)return toast("Only the current workout can be finished.");
 const m=sessionState(model,nowSerial(),today()).metrics(d);const pending=m.exercises.filter(x=>x.logged<x.target).length;
 if(!confirm("Finish Workout "+g+"? "+(pending?pending+" exercise(s) below the planned set count. Your saved performance and reasons will remain unchanged. ":"")+(g==="C"?"Start the 24-hour recovery period.":"Move to the next workout.")))return;
 writes++;try{
 const [completion,calendar,work]=await Promise.all([getRange("'Session Completion'!A4:F800"),getRange("'Recovery & Schedule'!G4:J733"),getRange("'Workout Log'!A4:AB500")]);
 const live=rotationState({...model,completion,calendar,work:rows(work)},nowSerial(),today());
 if(live.done.has(completionKey(d,g)))throw Error("Workout already finished. Refreshing.");
 if(live.active?.[0]!==d||live.active?.[1]!==g)throw Error("Current workout changed. Refresh and review.");
 const stamp=nowSerial(),iso=new Date().toISOString();
 await api("/values/"+encodeURIComponent("'Session Completion'!A3:F800")+":append?valueInputOption=RAW&insertDataOption=INSERT_ROWS",{method:"POST",body:JSON.stringify({values:[[d,g,stamp,"Complete",pending?"Finished with incomplete or modified exercises":"Finished workout",iso]]})});
 revision++;chosen.work=undefined;chosen.coach=undefined;toast(g==="C"?"Workout finished. Recovery started.":"Workout finished. Next workout is now current.");
 }catch(e){toast(e.message)}finally{writes--;await load()}
}
async function reopenWorkout(d,g){
 if(guarded())return toast("Sync or save in progress. Try again.");if(dirty)return toast("Save or discard your edits first.");if(!token||Date.now()>=expires){connect();return}
 const current=rotationState(model,nowSerial(),today());if(!current.done.has(completionKey(d,g)))return toast("This workout is already open.");
 if(!confirm("Reopen Workout "+g+"? Saved exercise results remain unchanged. "+(g==="C"?"Recovery will restart when you finish C again.":"The workout will return to the active queue.")))return;
 writes++;try{
 const [completion,calendar,work]=await Promise.all([getRange("'Session Completion'!A4:F800"),getRange("'Recovery & Schedule'!G4:J733"),getRange("'Workout Log'!A4:AB500")]);
 const live=rotationState({...model,completion,calendar,work:rows(work)},nowSerial(),today());
 if(!live.done.has(completionKey(d,g)))throw Error("Workout already reopened.");
 if(live.latestDone?.[0]!==d||live.latestDone?.[1]!==g)throw Error("Only the most recently finished workout can be reopened. Earlier results can still be reviewed.");
 const later=rows(work).some(x=>x.a[0]>d&&occupied(x.a));
 if(later)throw Error("A later workout already has saved results. Reopening would disrupt the sequence.");
 await api("/values/"+encodeURIComponent("'Session Completion'!A3:F800")+":append?valueInputOption=RAW&insertDataOption=INSERT_ROWS",{method:"POST",body:JSON.stringify({values:[[d,g,nowSerial(),"Reopened","Completion reversed by user",new Date().toISOString()]]})});
 revision++;chosen.work=d;chosen.coach=d;toast("Workout "+g+" reopened. Saved results retained.");
 }catch(e){toast(e.message)}finally{writes--;await load()}
}
function restNotice(state,coach=false){
 const resting=state.restUntil!==null||state.manualHold,afterC=state.active?.[1]==="C";if(!resting&&!afterC)return null;
 const c=card();c.classList.add("rotation-recovery");
 add(c,el("small",resting?"RECOVERY IN PROGRESS":"NEXT · RECOVERY"),el("h2",state.manualHold?"Coach recovery hold":"24-hour rest"),el("p",resting?(state.restUntil!==null?"Training resumes no earlier than "+recoveryLabel(state.restUntil):"Follow your coach's recovery schedule."):"Starts when you finish Workout C. The next training session follows at least 24 hours later.","muted"));
 if(state.next)add(c,el("strong","After recovery: Workout "+state.next[1]),el("small",resting&&state.restUntil!==null?recoveryLabel(Math.max(state.restUntil,state.next[0])):"Scheduled "+session(state.next[0])));
 return c
}
function sessionState(data,now,day){
 const rotation=rotationState(data,now,day);
 const metrics=d=>{const plan=data.coach.filter(x=>x.a[0]===d),work=data.work.filter(x=>x.a[0]===d);const names=[...new Set([...plan,...work].map(x=>x.a[2]))];const exercises=names.map(name=>{const p=plan.find(x=>x.a[2]===name)?.a||[],w=work.find(x=>x.a[2]===name)?.a||[],target=Number(p[3])||Number(w[3])||3,logged=Number(w[24])||0;const status=data.compare.find(x=>x.a[0]===d&&x.a[2]===name)?.a[23]||"No target";return{name,target,logged,status}});return{exercises,target:exercises.reduce((n,x)=>n+x.target,0),logged:exercises.reduce((n,x)=>n+Math.min(x.logged,x.target),0),complete:exercises.filter(x=>x.logged>=x.target).length,met:exercises.filter(x=>x.status==="Met").length}};
 return {...rotation,metrics};
}
function home(){
 const state=sessionState(model,nowSerial(),today()),active=state.active,next=state.next;
 const dateLabel=new Intl.DateTimeFormat("en-US",{weekday:"long",month:"long",day:"numeric",timeZone:"America/New_York"}).format(new Date());
 const title=el("div",undefined,"dash-title");add(title,el("small",dateLabel),el("h1","Training dashboard"));app.append(title);
 const hero=card();hero.classList.add("hero","dash-hero");
 const m=active?state.metrics(active[0]):null;
 const complete=false;
 add(hero,el("small",active?"CURRENT WORKOUT":state.manualHold?"COACH RECOVERY HOLD":state.restUntil!==null?"24-HOUR RECOVERY":"RECOVERY / NO SESSION TODAY"),el("h1",active?"Workout "+active[1]:"Rest day"),el("p",active?session(active[0])+" · Eastern time":state.restUntil!==null?"Recovery until "+recoveryLabel(state.restUntil):"Follow your scheduled recovery","muted"));
 if(m){const track=el("div",undefined,"dash-track"),fill=el("div");fill.style.width=(m.target?Math.min(100,m.logged/m.target*100):0)+"%";track.append(fill);add(hero,el("p",m.logged+" of "+m.target+" planned sets logged","dash-hero-count"),track,button("Open current workout",()=>{chosen.work=active[0];change("Workout")},"primary"))}else if(next)add(hero,button("View next workout",()=>{chosen.work=next[0];change("Workout")},"primary"));
 app.append(hero);
 const rest=restNotice(state);if(rest)app.append(rest);const up=card("Up next");up.classList.add("dash-next");if(next){const nm=state.metrics(next[0]);const r=el("div",undefined,"row");add(r,el("h1","Workout "+next[1]),button("View plan",()=>{chosen.work=next[0];change("Workout")},"quiet"));add(up,r,el("p",session(next[0])+" · Eastern time","muted"),el("small",nm.exercises.length+" exercises · "+nm.target+" planned sets"));}else add(up,el("p","No upcoming session in the current schedule.","muted"));if(!rest)app.append(up);
 const day=card("Today's training");if(!state.todayRows.length)add(day,el("p","No training scheduled today.","muted"));for(const z of state.todayRows){const v=state.metrics(z[0]),row=el("div",undefined,"dash-session-row"),left=el("div"),right=el("div");add(left,el("strong","Workout "+z[1]),el("small",session(z[0])));add(right,el("strong",v.logged+" / "+v.target+" sets",v.target&&v.logged>=v.target?"good":""),el("small",state.done.has(completionKey(z[0],z[1]))?"Workout completed":v.complete+"/"+v.exercises.length+" exercises finished"));add(row,left,right);day.append(row)}app.append(day);
 if(m){const x=card("Current exercise progress");for(const e of m.exercises){const r=el("div",undefined,"dash-exercise"),head=el("div",undefined,"row"),name=el("strong",e.name),track=el("div",undefined,"dash-track"),f=el("div");name.style.color=exerciseAccent(e.name);const stateLabel=e.status==="Met"?"Target met":e.status==="Below"?"Below target":e.status==="No target"?"No coach target":"Pending";add(head,name,el("small",e.logged+"/"+e.target+" · "+stateLabel,e.status==="Met"?"good":e.status==="Below"?"bad":"muted"));f.style.width=Math.min(100,e.logged/e.target*100)+"%";f.style.background=e.status==="Below"?"#f18a95":exerciseAccent(e.name);track.append(f);add(r,head,track);x.append(r)}if(!m.exercises.length)add(x,el("p","No exercises assigned yet.","muted"));app.append(x)}
 const c2=fold("Connection & sharing","home-connection","#a5b7cb",lastSync?"Synced "+lastSync.toLocaleTimeString():"Google Sheets",false);add(c2.body,el("p","Live Google Sheets · updates every 15 seconds while connected.","note"),button("Copy app link for coach",async()=>{try{await navigator.clipboard.writeText(shareLink());toast("Link copied.")}catch{const f=input("text",shareLink());c2.body.append(f);f.select()}}),button("Disconnect",()=>{forgetSession();model=null;setup()}));app.append(c2.root);
}
let chosen={};
function currentSession(){const dates=(model.calendar||[]).filter(a=>num(a[0])&&a[0]<=nowSerial()&&["A","B","C","REST"].includes(a[1]));return dates.sort((a,b)=>b[0]-a[0])[0]?.[0]??null}
const isPlateExercise=name=>/^(hip flexor|lat pulldown|triceps? extension)$/i.test(String(name||"").trim());
const accents={"Squat":"#80b8ff","Bench Press":"#ffb38a","Barbell Rows":"#70e1bc","Hip Flexor":"#c5a1ff","Deadlift":"#f7cb70","Lat Pulldown":"#70d6ef","Chinup":"#f3a6d6","Bicep EZ Barbell curl":"#b4de83","Shoulder Front Military Press":"#9baaff","Upright Rows":"#ff9fa9","Clean and Jerk":"#80e6dc"};
const foldState=new Map();
function foldKey(kind,a){return kind+":"+a[0]+":"+a[1]+":"+a[2]}
function fold(title,key,accent="#74f0cf",subtitle="",initial=false){
 const root=el("details",undefined,"fold"),head=el("summary",undefined,"fold-head"),words=el("div",undefined,"fold-words"),name=el("strong",title,"fold-name"),sub=el("small",subtitle,"fold-sub"),body=el("div",undefined,"fold-body"),arrow=el("span","⌄","fold-arrow");
 root.dataset.foldKey=key;root.style.setProperty("--exercise-accent",accent);root.open=foldState.has(key)?foldState.get(key):initial;
 add(words,name,sub);add(head,words,arrow);add(root,head,body);
 root.addEventListener("toggle",()=>{foldState.set(key,root.open)});
 return {root,body,sub}
}
function foldTools(parent,roots){if(!roots.length)return;const bar=el("div",undefined,"fold-toolbar");add(bar,button("Expand all",()=>roots.forEach(n=>{n.open=true;foldState.set(n.dataset.foldKey,true)}),"quiet"),button("Collapse all",()=>roots.forEach(n=>{n.open=false;foldState.set(n.dataset.foldKey,false)}),"quiet"));parent.append(bar)}
function exerciseAccent(name){return accents[name]||"#74f0cf"}
function coachCurrent(active,activeGroup){
const section=fold("Current workout","current:"+active,"#74f0cf","Live coach monitoring",true),box=section.body;section.root.classList.add("current-workout");
if(!num(active)){add(box,el("p","No training session today. Check Recovery for the next workout.","muted"));app.append(section.root);return}
const list=model.coach.filter(x=>x.a[0]===active);if(!activeGroup){add(box,el("p","No current workout scheduled.","muted"));app.append(section.root);return}
const actuals=model.work.filter(x=>x.a[0]===active);
const complete=list.filter(x=>model.compare.some(y=>y.a[0]===active&&y.a[1]===x.a[1]&&y.a[2]===x.a[2]&&y.a[23]==="Met")).length;
section.sub.textContent="Workout "+activeGroup+" · "+complete+"/"+list.length+" exercises met";add(box,el("p",session(active),"muted"));const liveList=el("div");const liveRoots=[];
for(const x of list){const a=x.a,actual=actuals.find(y=>y.a[1]===a[1]&&y.a[2]===a[2])?.a||[],comp=model.compare.find(y=>y.a[0]===active&&y.a[1]===a[1]&&y.a[2]===a[2])?.a||[],unit=isPlateExercise(a[2])?"plates":"lbs";
const st=comp[23]||"Pending",f=fold(a[2],foldKey("live",a),exerciseAccent(a[2]),(Number(comp[4])||0)+"/"+(a[3]||0)+" sets · "+st),c=f.body;f.root.classList.add("live-fold");f.sub.classList.add(st==="Met"?"good":st==="Below"?"bad":"muted");liveRoots.push(f.root);
const count=Math.min(6,Math.max(Number(a[3])||0,Number(actual[3])||0));const completed=Number(comp[4])||0;
add(c,el("p",completed+" completed / "+(a[3]||0)+" prescribed sets","note"));
const grid=el("div",undefined,"current-grid");for(const label of ["Set","Coach target","Actual"])grid.append(el("small",label));
function pair(row,i){const r=row[4+2*i],w=row[5+2*i];return (num(r)?r+" reps":"—")+(num(w)?" · "+w+" "+unit:"")}
for(let i=0;i<count;i++){const state=comp[7+3*i],cl=state==="Met"?"good":state==="Below"?"bad":"";add(grid,el("strong",String(i+1)),el("span",i<Number(a[3]||0)?pair(a,i):"Extra set"),el("span",i<Number(actual[3]||0)&&num(actual[4+2*i])&&num(actual[5+2*i])?pair(actual,i):"Not logged",cl))}
c.append(grid);if(a[16])add(c,el("p","Coach note: "+a[16],"note"));liveList.append(f.root)}
foldTools(box,liveRoots);box.append(liveList);const edit=fold("Edit current prescriptions","current-edit:"+active,"#74f0cf","Adjust sets, reps, loads and exercises",false);rosterControls(edit.body,activeGroup,active,list,true);const editList=el("div"),editRoots=[];list.forEach(x=>editRoots.push(exercise(x,true,editList)));foldTools(edit.body,editRoots);edit.body.append(editList);add(edit.body,el("small","Changes affect coach targets, not previously saved actual sets."));box.append(edit.root);app.append(section.root)}
const groupLimits={A:19,B:18,C:18};
function scheduleDates(calendar){const seen={A:0,B:0,C:0};return calendar.filter(z=>num(z[0])&&Object.hasOwn(groupLimits,z[1])&&++seen[z[1]]<=groupLimits[z[1]])}
function rowCells(values){return {values:values.map(v=>v===""||v===null||v===undefined?{}:{userEnteredValue:typeof v==="number"?{numberValue:v}:v&&typeof v==="object"?v:{stringValue:String(v)}})}}
function updateRow(sheetId,r,start,values){return {updateCells:{start:{sheetId,rowIndex:r-1,columnIndex:start},rows:[rowCells(values)],fields:"userEnteredValue"}}}
function copyRow(sheetId,r,from,to,template=4){return {copyPaste:{source:{sheetId,startRowIndex:template-1,endRowIndex:template,startColumnIndex:from,endColumnIndex:to},destination:{sheetId,startRowIndex:r-1,endRowIndex:r,startColumnIndex:from,endColumnIndex:to},pasteType:"PASTE_NORMAL",pasteOrientation:"NORMAL"}}}
const sameName=(a,b)=>String(a||"").trim().toLocaleLowerCase()===String(b||"").trim().toLocaleLowerCase();
const ids={work:67848353,coach:106,compare:107};
function occupied(a){return a?.slice(3,16).some(v=>v!==""&&v!==null&&v!==undefined)}
function planRoster(w,c,calendar,group,start,name,remove,recurring){
 const all=scheduleDates(calendar),groupDates=all.filter(z=>z[1]===group).map(z=>z[0]);if(!groupDates.includes(start))throw Error("Selected workout changed. Refresh first.");
 const dates=groupDates.filter(d=>d>=start&&(recurring||d===start));
 const candidates=dates.map(d=>({d,k:groupDates.indexOf(d)+1}));const req=[];let changed=0,protectedCount=0;const free=[];
 for(let i=0;i<497;i++)if(!w[i]?.[2]&&!c[i]?.[2]&&!occupied(w[i])&&!c[i]?.slice(3,17).some(v=>v!==""&&v!==null&&v!==undefined))free.push(i+4);
 for(const {d,k} of candidates){const wi=w.findIndex(z=>z[0]===d&&z[1]===group&&sameName(z[2],name)),ci=c.findIndex(z=>z[0]===d&&z[1]===group&&sameName(z[2],name));
 if(wi!==ci)throw Error("Workbook rows are not aligned. Refresh or contact support.");
 if(remove){if(ci<0)continue;if(occupied(w[wi])){protectedCount++;continue}const r=ci+4;req.push(updateRow(ids.work,r,0,Array(16).fill("")),updateRow(ids.coach,r,0,Array(17).fill("")),updateRow(ids.compare,r,0,Array(26).fill("")));changed++;continue}
 if(ci>=0)continue;const r=free.shift();if(!r)throw Error("Workbook capacity reached (497 exercise entries). No changes were saved.");
 const date={formulaValue:"=IFERROR(INDEX(FILTER('Recovery & Schedule'!$G$4:$G$733,'Recovery & Schedule'!$H$4:$H$733=B"+r+"),"+k+"),\"\")"};
 req.push(copyRow(ids.work,r,0,27,isPlateExercise(name)?7:4),copyRow(ids.coach,r,0,17,isPlateExercise(name)?7:4),copyRow(ids.compare,r,0,26),updateRow(ids.work,r,0,[date,group,name,...Array(13).fill("")]),updateRow(ids.coach,r,0,[date,group,name,3,...Array(13).fill("")]));
 // Machine plate validation must not inherit from an unrelated exercise.
 if(isPlateExercise(name))for(const sheetId of [ids.work,ids.coach])for(const col of [5,7,9,11,13,15])req.push({setDataValidation:{range:{sheetId,startRowIndex:r-1,endRowIndex:r,startColumnIndex:col,endColumnIndex:col+1},rule:{condition:{type:"ONE_OF_LIST",values:Array.from({length:17},(_,i)=>({userEnteredValue:String(i+1)}))},strict:true,showCustomUi:true}}});
 changed++}
 return {req,changed,protectedCount}}
async function rosterChange(group,start,name,remove,recurring,isCurrent=false){
 if(guarded())return toast("Sync or save in progress. Try again.");if(dirty)return toast("Save or discard your other edits first.");name=name.trim();if(!name||name.length>100)return toast("Enter an exercise name (1–100 characters).");
 if(!token||Date.now()>=expires){connect();return}if(!isCurrent&&start<=nowSerial())return toast("Choose a current or future workout.");
 if(!confirm((remove?"Remove ":"Add ")+name+" in Workout "+group+(recurring?" for the selected and remaining scheduled sessions?":" for this session only?")+(remove?" Logged sets will be preserved. Unperformed prescriptions for this exercise will be removed.":"")))return;
 writes++;try{const [w,c,calendar]=await Promise.all([getRange("'Workout Log'!A4:P500"),getRange("'Coach Plan'!A4:Q500"),getRange("'Recovery & Schedule'!G4:J733")]);if(isCurrent){const completion=await getRange("'Session Completion'!A4:F800");const active=rotationState({...model,calendar,completion,work:rows(w)},nowSerial(),today()).active;if(!active||active[0]!==start||active[1]!==group)throw Error("Current session changed. Refresh first.")}const result=planRoster(w,c,calendar,group,start,name,remove,recurring);if(!result.changed){toast(result.protectedCount?"Logged workouts are protected.":"No changes needed.");return}
 await api(":batchUpdate",{method:"POST",body:JSON.stringify({requests:result.req})});revision++;toast(result.changed+" session(s) updated"+(result.protectedCount?" · "+result.protectedCount+" logged sessions preserved":""));
 }catch(e){toast(e.message)}finally{writes--;await load()}}
function rosterControls(parent,group,start,exercises,isCurrent=false){
 const f=fold("Manage exercises","roster:"+group+":"+start,"#74f0cf","Add or remove exercises",false);const name=input("text","","Exercise name, e.g. Hammer Curl");name.maxLength=100;field(f.body,"New exercise",name);name.oninput=()=>mark("roster-input");const scope=select([["recurring","Selected and all future "+group+" sessions"],["single","Selected session only"]],isCurrent?"single":"recurring");field(f.body,"Apply changes to",scope);
 const go=(n,remove)=>{if(dirty&&!(edited.size===1&&edited.has("roster-input")))return toast("Save other edits before changing the roster.");if(edited.has("roster-input")){edited.delete("roster-input");dirty=edited.size>0;}rosterChange(group,start,n,remove,scope.value==="recurring",isCurrent)};
 add(f.body,button("+ Add exercise",()=>go(name.value,false),"primary full"));for(const x of exercises){const row=el("div",undefined,"roster-row");add(row,el("strong",x.a[2]),button("Remove",()=>go(x.a[2],true),"danger-outline"));f.body.append(row)}add(f.body,el("p","Current and future unlogged exercises can change. Recorded workout history is protected.","note"));parent.append(f.root)}
function training(coach){
 const source=coach?model.coach:model.work,scheduled=scheduleDates(model.calendar||[]),now=nowSerial(),groupFor=d=>scheduled.find(z=>z[0]===d)?.[1]||source.find(x=>x.a[0]===d)?.a[1]||"";
 const allDates=[...new Set([...source.map(x=>x.a[0]).filter(num),...scheduled.map(z=>z[0])])].sort((a,b)=>a-b);
 const state=rotationState(model,now,today()),active=state.active?.[0],next=state.next?.[0];
 const key=coach?"coach":"work",defaults=coach?(active??next):(active??next??allDates.filter(d=>d<=now).at(-1));
 const valid=coach?allDates.filter(d=>d===active||d>now):allDates;
 if(!valid.includes(chosen[key]))chosen[key]=defaults;
 add(app,el("h1",coach?"Coach":"Workout log"));
 if(defaults===undefined){app.append(card("No training scheduled"));return}
 function jump(d){if(writes)return toast("Save in progress");if(dirty&&!confirm("Discard unsaved edits?"))return;clearEdits();chosen[key]=d;render()}
 const switcher=el("div",undefined,"session-switch");
 if(active!==undefined){const b=button("Current · "+groupFor(active),()=>jump(active),"next-"+groupFor(active).toLowerCase()+(chosen[key]===active?" selected-session":""));switcher.append(b)}
 if(next!==undefined){const b=button((state.active?.[1]==="C"||state.restUntil!==null||state.manualHold?"After rest · ":"Next · ")+groupFor(next),()=>jump(next),"next-"+groupFor(next).toLowerCase()+(chosen[key]===next?" selected-session":""));switcher.append(b)}
 if(switcher.children.length)app.append(switcher);const rest=restNotice(state,coach);if(rest)app.append(rest);if(!coach&&state.latestDone){const z=state.latestDone,undo=card();undo.classList.add("reopen-card");const r=el("div",undefined,"row"),info=el("div");add(info,el("small","LAST FINISHED"),el("strong","Workout "+z[1]+" · "+session(z[0])));add(r,info,button("↶ Reopen",()=>reopenWorkout(z[0],z[1]),"quiet"));undo.append(r);app.append(undo)}
 if(active===undefined&&!rest)add(app,el("p","Recovery day · next scheduled session below.","muted"));
 const picker=fold(coach?"Other upcoming sessions":"Workout history","session-picker:"+key,"#a5b7cb",coach?"Optional planning":"Previous workouts",false);
 const extra=coach?valid.filter(d=>d!==active&&d!==next):allDates.filter(d=>d< (active??now));
 if(extra.length){const sel=select([["","Select session"],...extra.map(d=>[d,session(d)+" · "+groupFor(d)])],extra.includes(chosen[key])?chosen[key]:"");sel.onchange=()=>{if(sel.value)jump(Number(sel.value))};picker.body.append(sel);app.append(picker.root)}
 const d=chosen[key];if(d===undefined)return;const groupName=groupFor(d),selected=source.filter(x=>x.a[0]===d),isCurrent=d===active;
 const panel=card();panel.classList.add("session-banner");add(panel,el("small",isCurrent?"CURRENT WORKOUT":d===next?"NEXT WORKOUT":"SELECTED WORKOUT"),el("h1","Workout "+groupName),el("p",session(d),"muted"));app.append(panel);
 const list=el("div"),roots=[];
 if(!coach&&d!==active&&!state.done.has(completionKey(d,groupName))&&d>now){for(const x of selected){const preview=card(x.a[2]);const target=model.coach.find(y=>y.a[0]===d&&y.a[2]===x.a[2])?.a;add(preview,el("p","Planned sets: "+(target?.[3]??"Not assigned"),"muted"));for(let i=0;i<Math.min(6,Number(target?.[3])||0);i++)if(num(target[4+i*2])||num(target[5+i*2]))add(preview,el("small","Set "+(i+1)+": "+(target[4+i*2]??"—")+" reps · "+(target[5+i*2]??"—")+" "+(isPlateExercise(x.a[2])?"plates":"lbs")));list.append(preview)}app.append(list);return}
 if(coach){rosterControls(app,groupName,d,selected,isCurrent)}
 selected.forEach(x=>roots.push(exercise(x,coach,list)));if(!selected.length)list.append(el("p","No exercises assigned to this session.","muted"));
 foldTools(app,roots);app.append(list);if(!coach&&isCurrent){const finish=card("Finish workout");add(finish,el("p","Save your exercise results first. Finishing moves the app to the next session, even if some targets were missed.","note"),button("✓ Finish Workout "+groupName,()=>finishWorkout(d,groupName),"primary full"));app.append(finish)}
}
function deviationItems(actual,plan){
 const out=[],pc=Number(plan?.[3])||0,ac=typeof actual?.[3]==="number"?actual[3]:pc;
 if(pc&&ac!==pc)out.push({key:"count",label:"Prescribed "+pc+" set"+(pc===1?"":"s")+", but recorded "+ac});
 for(let i=0;i<Math.min(6,ac);i++){const r=actual?.[4+2*i],w=actual?.[5+2*i],pr=plan?.[4+2*i],pw=plan?.[5+2*i];if(!num(r)||!num(w))continue;const changes=[];if(num(pr)&&r!==pr)changes.push(pr+" reps prescribed, but performed "+r+" reps");else if(r===0)changes.push("performed 0 reps");if(num(pw)&&w!==pw){const unit=isPlateExercise(actual?.[2]||plan?.[2])?"plates":"lbs";changes.push(pw+" "+unit+" prescribed, but used "+w+" "+unit)}if(i>=pc&&pc)changes.push("extra set performed");if(changes.length)out.push({key:"set"+(i+1),label:"Set "+(i+1)+": "+changes.join("; ")})}
 return out
}
function reasonMap(raw){const t=String(raw||"");if(!t)return {};const out={};for(const line of t.split("\n")){const m=line.match(/^\[(count|set[1-6]|general)\]\s*(.*)$/);if(m)out[m[1]]=m[2];else if(line.trim())out.general=(out.general?out.general+"\n":"")+line}return out}
function exerciseCompletionSummary(actual,plan){
 const pc=Number(plan?.[3])||0,ac=num(actual?.[3])?actual[3]:pc;
 const completed=[],failed=[],unlogged=[],omitted=[];
 for(let i=0;i<Math.min(6,Math.max(pc,ac));i++){const r=actual?.[4+2*i],w=actual?.[5+2*i];if(i>=ac){omitted.push(i+1);continue}if(num(r)&&num(w)&&r>=0){(r>0?completed:failed).push(i+1)}else unlogged.push(i+1)}
 const list=xs=>xs.length===1?"Set "+xs[0]:"Sets "+xs.join(", ");
 const parts=[completed.length+" of "+(pc||ac)+" "+(pc?"prescribed":"planned")+" sets performed with at least one rep."];
 if(completed.length)parts.push(list(completed)+" performed.");
 if(failed.length)parts.push(list(failed)+" recorded with 0 reps.");
 if(omitted.length)parts.push(list(omitted)+" omitted from actual set count.");
 if(unlogged.length)parts.push(list(unlogged)+" not yet recorded.");
 return parts.join(" ")
}
function reasonText(raw,actual,plan){const m=reasonMap(raw),items=deviationItems(actual,plan);const lines=[];for(const it of items){const r=m[it.key]||(items.length===1?m.general:"");if(r)lines.push(it.label+" — "+r)}for(const [k,v] of Object.entries(m)){if(k==="general"){if(items.length!==1)lines.push("Exercise reason (set not specified): "+v)}else if(!items.some(it=>it.key===k))lines.push((k==="count"?"Set count":"Set "+k.slice(3))+" — "+v)}return lines}
function exercise(x,coach,parent=app){
const a=x.a,hip=isPlateExercise(a[2]),unit=hip?"plates":"lbs",editKey=(coach?"coach":"work")+x.r,f=fold(a[2],foldKey(coach?"plan":"work",a),exerciseAccent(a[2])),c=f.body;
const other=(coach?model.work:model.coach).find(y=>y.a[0]===a[0]&&y.a[2]===a[2]),comp=model.compare.find(y=>y.a[0]===a[0]&&y.a[2]===a[2]);
const planned=Math.min(6,Math.max(1,Number(coach?a[3]||3:(other?.a[3]||a[3]||3)))),hasPlan=!coach&&!!other&&Array.from({length:planned},(_,i)=>num(other.a[4+i*2])&&num(other.a[5+i*2])).every(Boolean);
const present=v=>v!==null&&v!==undefined&&v!=="";
const initialCount=coach?Number(a[3]||3):(num(a[3])?a[3]:planned);
function targetValue(i,k){const v=other?.a[4+2*i+k];return i<planned&&present(v)?v:""}
let vals=Array.from({length:6},(_,i)=>[0,1].map(k=>{const v=a[4+2*i+k];return present(v)?v:coach?"":targetValue(i,k)}));
let done=Array.from({length:6},(_,i)=>num(a[4+2*i])&&num(a[5+2*i])&&a[4+2*i]>=0&&a[5+2*i]>=0&&i<Number(a[3]||0));
let override=Array.from({length:6},(_,i)=>!coach&&done[i]&&(!other||a[4+2*i]!==other.a[4+2*i]||a[5+2*i]!==other.a[5+2*i]));
let countOverride=initialCount!==planned;const reasons=reasonMap(a[27]);let reasonBox,coachEditor;const persisted=!coach&&(done.some(Boolean)||(num(a[3])&&a[3]===0&&!!a[27]));let locked=persisted&&!unlockedProgress.has(editKey),changed=false,saving=false,save,unlock;function touch(){if(coach){mark(editKey);if(coachEditor)foldState.set(coachEditor.root.dataset.foldKey,true);return}if(locked||saving)return;changed=true;mark(editKey);syncSave()}function syncSave(){if(!save||coach)return;save.disabled=locked||!changed||saving;save.textContent=saving?"Saving…":locked?"✓ Progress saved":"Save progress";unlock.hidden=!locked;f.root.classList.toggle("saved-locked",locked)}function applyLock(){if(coach)return;for(const ctl of c.querySelectorAll("input,select,textarea,button")){if(ctl===save||ctl===unlock)continue;if(locked){if(!ctl.hasAttribute("data-before-lock"))ctl.setAttribute("data-before-lock",String(ctl.disabled));ctl.disabled=true}else if(ctl.hasAttribute("data-before-lock")){ctl.disabled=ctl.getAttribute("data-before-lock")==="true";ctl.removeAttribute("data-before-lock")}}syncSave()}
const validPair=(r,w)=>r!==""&&w!==""&&Number.isInteger(Number(r))&&Number(r)>=(coach?1:0)&&Number.isFinite(Number(w))&&Number(w)>=0&&(!hip||(Number.isInteger(Number(w))&&Number(w)>=1&&Number(w)<=17));
const status=el("span",comp?.a[23]||"Pending","tag");const meter=el("div",undefined,"exercise-meter"),fill=el("div");meter.append(fill);if(!coach)c.append(meter);if(coach){
 const actual=other?.a||[],ac=typeof actual[3]==="number"?actual[3]:null;
 const recorded=Array.from({length:6},(_,i)=>i<(ac??0)&&num(actual[4+2*i])&&num(actual[5+2*i]));
 const actualCount=recorded.filter((v,i)=>v&&actual[4+2*i]>0).length;
 const skipped=ac===0,failed=recorded.some((v,i)=>v&&actual[4+2*i]===0),state=skipped||failed?"Below":comp?.a[23]||"Pending";
 const stateLabel=skipped?"Exercise skipped":failed?"Target not achieved":state==="Met"?"Target met":state==="Below"?"Below target":state==="No target"?"Target incomplete":"Awaiting workout";
 f.sub.textContent=actualCount+"/"+planned+" sets · "+stateLabel;f.sub.className="fold-sub "+(state==="Met"?"good":state==="Below"?"bad":"muted");
 const panel=el("section",undefined,"coach-result"),head=el("div",undefined,"coach-result-head"),title=el("div");add(title,el("small","ATHLETE PERFORMANCE"),el("strong",stateLabel,state==="Below"?"bad":state==="Met"?"good":""));add(head,title,el("strong",actualCount+"/"+planned,"coach-result-count"));panel.append(head);
 const bar=el("div",undefined,"coach-result-meter"),barFill=el("div");barFill.style.width=Math.min(100,actualCount/planned*100)+"%";barFill.style.background=state==="Below"?"#f18a95":"#74f0cf";bar.append(barFill);panel.append(bar);
 const descriptions=reasonText(actual[27],actual,a);if(skipped)add(panel,el("p","Prescribed "+planned+" set"+(planned===1?"":"s")+" · Athlete recorded 0 sets.","note"));
 else {const grid=el("div",undefined,"coach-result-grid");add(grid,el("small","Set"),el("small","Actual"),el("small","Target"));const pair=(row,i)=>num(row[4+2*i])?row[4+2*i]+" reps"+(num(row[5+2*i])?" · "+row[5+2*i]+" "+unit:" · load unassigned"):"—";for(let i=0;i<Math.min(6,Math.max(planned,ac??0));i++){const actualLabel=recorded[i]?pair(actual,i):"Not logged";const cl=recorded[i]?(actual[4+2*i]===0||comp?.a[7+3*i]==="Below"?"bad":comp?.a[7+3*i]==="Met"?"good":""):"muted";add(grid,el("strong",String(i+1)),el("span",actualLabel,"coach-actual-cell "+cl),el("span",i<planned?pair(a,i):"Extra set","coach-target-cell"))}panel.append(grid)}
 
 if(descriptions.length){const reasons=el("div",undefined,"coach-deviations");reasons.append(el("small","ATHLETE EXPLANATION"),el("p",exerciseCompletionSummary(actual,a),"deviation-summary"));for(const line of descriptions){const split=line.indexOf(" — "),box=el("div",undefined,"coach-deviation");if(split>=0){add(box,el("strong",line.slice(0,split)),el("small","Reason"),el("p",line.slice(split+3)))}else add(box,el("p",line));reasons.append(box)}panel.append(reasons)}
 c.append(panel);coachEditor=fold("Edit prescription",foldKey("coach-editor",a),"#74f0cf","Change sets, reps or resistance",false);coachEditor.root.classList.add("coach-editor");c.append(coachEditor.root)
}
const n=select(Array.from({length:coach?6:7},(_,i)=>[i+(coach?1:0),i+(coach?1:0)]),Math.min(6,Math.max(coach?1:0,initialCount)));const countRow=el("div",undefined,"count-row");if(coach){const bar=el("div",undefined,"coach-count"),label=el("label","Sets"),minus=button("−",()=>{if(Number(n.value)>1){n.value=String(Number(n.value)-1);n.onchange()}},"quiet"),plus=button("+",()=>{if(Number(n.value)<6){n.value=String(Number(n.value)+1);n.onchange()}},"quiet");minus.setAttribute("aria-label","Decrease sets");plus.setAttribute("aria-label","Increase sets");n.setAttribute("aria-label","Number of prescribed sets");add(bar,label,minus,n,plus);coachEditor.body.append(bar)}else{const countText=el("div",undefined,"count-label");add(countText,el("small","Planned sets"),n);countRow.append(countText);c.append(countRow)}
function action(label,active,fn,cls=""){const b=button(label,fn,"set-action "+cls);b.setAttribute("aria-pressed",String(active));return b}
if(!coach){n.disabled=!!other&&!countOverride;if(other){const b=action(countOverride?"Use coach set count":"Edit set count",countOverride,()=>{const v=!countOverride;if(!v&&Number(n.value)>planned&&done.slice(planned).some(Boolean)&&!confirm("Return to coach set count? Extra sets will be excluded from the next save."))return;countOverride=v;if(!v)n.value=String(planned);n.disabled=!v;b.textContent=v?"Use coach set count":"Edit set count";b.setAttribute("aria-pressed",String(v));touch();draw()},"edit-action");countRow.append(b)}}
const block=el("div");(coach?coachEditor.body:c).append(block);
function draftActual(){const d=[a[0],a[1],a[2],Number(n.value)];for(let i=0;i<6;i++)d.push(...(i<Number(n.value)&&done[i]&&validPair(...vals[i])?vals[i].map(Number):["",""]));return d}
function updateReasons(){if(coach||!reasonBox)return;reasonBox.replaceChildren();const items=deviationItems(draftActual(),other?.a);reasonBox.hidden=!items.length;if(!items.length)return;reasonBox.append(el("strong","Reasons for deviations"),el("p",exerciseCompletionSummary(draftActual(),other?.a),"deviation-summary"));for(const it of items){const r=el("textarea");r.value=reasons[it.key]||(items.length===1?reasons.general||"":"");r.placeholder="Explain this change";r.setAttribute("aria-label",it.label+" reason");r.oninput=()=>{reasons[it.key]=r.value;touch()};field(reasonBox,it.label,r)}}
function updateStatus(){if(coach)return;const count=Number(n.value),recorded=done.slice(0,count).filter((v,i)=>v&&validPair(...vals[i])).length,completed=done.slice(0,count).filter((v,i)=>v&&validPair(...vals[i])&&Number(vals[i][0])>0).length;let state="Pending";if(recorded||count===0){state=hasPlan?(completed>=planned&&Array.from({length:planned},(_,i)=>i<count&&done[i]&&validPair(...vals[i])&&Number(vals[i][0])>=other.a[4+2*i]&&Number(vals[i][1])>=other.a[5+2*i]).every(Boolean)?"Met":"Below"):"No target"}fill.style.width=Math.min(100,completed/Math.max(1,hasPlan?planned:count)*100)+"%";meter.dataset.state=state;status.textContent=completed+" / "+(hasPlan?planned:count)+" sets · "+state;status.className="tag "+(state==="Met"?"good":state==="Below"?"bad":"");f.sub.textContent=status.textContent;f.sub.className="fold-sub "+(state==="Met"?"good":state==="Below"?"bad":"muted");}
function drawCoach(){block.replaceChildren();const table=el("div",undefined,"coach-table");const head=el("div",undefined,"coach-table-row coach-table-head");add(head,el("span","Set"),el("span","Reps"),el("span",hip?"Plates":"Load (lb)"));table.append(head);
for(let i=0;i<Number(n.value);i++){const row=el("div",undefined,"coach-table-row"),r=input("number",vals[i][0],"—"),w=hip?select([["","—"],...Array.from({length:17},(_,j)=>[j+1,String(j+1)])],vals[i][1]):input("number",vals[i][1],"—");r.min=1;r.step=1;r.inputMode="numeric";r.setAttribute("aria-label","Set "+(i+1)+" reps");w.setAttribute("aria-label","Set "+(i+1)+" "+unit);if(!hip){w.min=0;w.step="any";w.inputMode="decimal"}r.oninput=()=>{vals[i][0]=r.value;mark(editKey)};w.oninput=w.onchange=()=>{vals[i][1]=w.value;mark(editKey)};add(row,el("strong",String(i+1)),r,w);table.append(row);
}
block.append(table);if(Number(n.value)>1){const copy=button("Copy set 1 to all",()=>{if(!validPair(...vals[0]))return toast("Enter valid reps and load for set 1 first.");if(vals.slice(1,Number(n.value)).some(v=>v.some((x,j)=>x!==""&&String(x)!==String(vals[0][j])))){if(!confirm("Replace the other prescribed sets with set 1?"))return}for(let i=1;i<Number(n.value);i++)vals[i]=[...vals[0]];touch();drawCoach()},"coach-copy");block.append(copy)}}
function draw(){if(coach){drawCoach();return}block.replaceChildren();for(let i=0;i<Number(n.value);i++){
const sf=fold("Set "+(i+1),foldKey(coach?"plan":"work",a)+":set:"+i,exerciseAccent(a[2]),(vals[i][0]!==""?vals[i][0]+" reps":"Reps —")+" · "+(vals[i][1]!==""?vals[i][1]+" "+unit:"Load —")+(!coach&&done[i]?(Number(vals[i][0])===0?" · 0 reps recorded":" · Done"):""),!coach&&!done[i]&&done.slice(0,i).every(Boolean));const z=sf.body;sf.root.classList.add("set-fold");if(!coach&&done[i])sf.root.classList.add(Number(vals[i][0])===0?"failed-set":"done-set");function setSummary(){sf.sub.textContent=(vals[i][0]!==""?vals[i][0]+" reps":"Reps —")+" · "+(vals[i][1]!==""?vals[i][1]+" "+unit:"Load —")+(!coach&&done[i]?(Number(vals[i][0])===0?" · 0 reps recorded":" · Done"):"")}
const prescribedRep=!coach&&present(targetValue(i,0)),prescribedLoad=!coach&&present(targetValue(i,1)),prescribed=prescribedRep||prescribedLoad;
if((coach||override[i]||!prescribedRep||!prescribedLoad)&&other&&(present(other.a[4+2*i])||present(other.a[5+2*i])))add(z,el("small",(coach?"Actual: ":"Coach: ")+(present(other.a[5+2*i])?other.a[5+2*i]+" "+unit:"Load not assigned")+" × "+(present(other.a[4+2*i])?other.a[4+2*i]+" reps":"Reps not assigned")));
const g=el("div",undefined,"grid"),left=el("div"),right=el("div"),rep=input("number",vals[i][0],"Reps");rep.min=0;rep.step=1;rep.inputMode="numeric";
const load=hip?select([["","Select plates"],...Array.from({length:17},(_,j)=>[j+1,(j+1)+" plates"])],vals[i][1]):input("number",vals[i][1],"Weight");if(!hip){load.min=0;load.step="any";load.inputMode="decimal"}
rep.disabled=prescribedRep&&!override[i];load.disabled=prescribedLoad&&!override[i];
rep.oninput=()=>{vals[i][0]=rep.value;touch();setSummary();updateStatus()};load.oninput=load.onchange=()=>{vals[i][1]=load.value;touch();setSummary();updateStatus()};
if(!coach&&prescribedRep&&prescribedLoad&&!override[i]){g.classList.add("readout-grid");add(left,el("small","REPS"),el("strong",String(vals[i][0]),"readout-value"));add(right,el("small",hip?"PLATES":"WEIGHT · LB"),el("strong",String(vals[i][1]),"readout-value"))}else{field(left,"Reps",rep);field(right,hip?"Machine plates":"Weight (lbs)",load)}add(g,left,right);add(z,g);
if(!coach){const actions=el("div",undefined,"set-actions");if(prescribed){actions.append(action(override[i]?"Reset to coach":"Edit",override[i],()=>{const v=!override[i];if(!v&&done[i]&&!confirm("Reset this set to the coach prescription and mark it pending?"))return;override[i]=v;if(!v){vals[i]=[targetValue(i,0),targetValue(i,1)];done[i]=false}touch();foldState.set(sf.root.dataset.foldKey,true);draw()},"edit-action"))}
actions.append(action(done[i]?(Number(vals[i][0])===0?"0 reps · Undo":"✓ Completed · Undo"):"Record set",done[i],()=>{if(!done[i]&&!validPair(...vals[i]))return toast("Enter valid reps and resistance first.");done[i]=!done[i];touch();const base=foldKey("work",a)+":set:";foldState.set(base+i,!done[i]);if(done[i]){const next=done.slice(0,Number(n.value)).findIndex((v,j)=>j>i&&!v);if(next>=0)foldState.set(base+next,true)}draw()},done[i]?(Number(vals[i][0])===0?"complete-action failed-action":"complete-action completed"):"complete-action"));z.append(actions)}
block.append(sf.root)}updateStatus();updateReasons();applyLock()}
n.onchange=()=>{touch();draw()};draw();
let note;if(!coach){reasonBox=el("div",undefined,"deviation-reason");c.append(reasonBox);updateReasons()}if(coach){const notes=el("details",undefined,"coach-notes");notes.append(el("summary","Coach notes (optional)"));note=el("textarea");note.placeholder="Add instructions…";note.setAttribute("aria-label","Coach notes");note.value=a[16]||"";notes.open=!!note.value;note.oninput=()=>touch();notes.append(note);coachEditor.body.append(notes)}else if(a[20])add(c,el("p","Next: "+a[20],"good"),el("p",a[21]||"","note"));
save=button(coach?"Save prescription":"Save progress",async()=>{if(!coach&&(locked||!changed||saving))return;
if(guarded())return toast("Another operation is running. Try again.");if(!token||Date.now()>expires){connect();return}
writes++;saving=true;save.disabled=true;const controls=[...c.querySelectorAll("input,select,textarea,button")];const disabled=controls.map(e=>e.disabled);controls.forEach(e=>e.disabled=true);
try{const count=Number(n.value),data=[coach?count:count];let completed=0;
for(let i=0;i<6;i++){if(i>=count||(!coach&&!done[i])){data.push("","");continue}const [r,w]=vals[i];if(coach&&(r===""||w==="")){if(r!==""&&(!Number.isInteger(Number(r))||Number(r)<1))throw Error("Check reps for set "+(i+1));if(w!==""&&(!Number.isFinite(Number(w))||Number(w)<0||(hip&&(!Number.isInteger(Number(w))||Number(w)<1||Number(w)>17))))throw Error("Check resistance for set "+(i+1));data.push(r===""?"":Number(r),w===""?"":Number(w));continue}if(!validPair(r,w))throw Error("Enter valid reps and resistance for set "+(i+1)+".");data.push(Number(r),Number(w));completed++}
if(!coach&&!completed&&count>0){if(!a.slice(4,16).some(v=>num(v)))throw Error("Record at least one set (zero reps is allowed).");if(!confirm("Clear the previously recorded sets for this exercise?"))return}let savedReason="";if(!coach){const items=deviationItems(draftActual(),other?.a);for(const it of items){const r=(reasons[it.key]??(items.length===1?reasons.general:"")??"").trim();if(!r)throw Error("Enter a reason for "+it.label);savedReason+="["+it.key+"] "+r.replace(/\s*\n\s*/g," ")+"\n"}savedReason=savedReason.trim()}
if(coach)data.push(note.value);const tab=coach?"Coach Plan":"Workout Log";
const live=(await getRange("'"+tab+"'!A"+x.r+":"+(coach?"Q":"P")+x.r))[0]||[];const norm=v=>v??"";
if(Array.from({length:coach?17:16},(_,i)=>i).some(i=>norm(live[i])!==norm(a[i])))throw Error("This row changed in Google Sheets. Refresh and review before saving.");
if(!coach&&other){const p=(await getRange("'Coach Plan'!A"+other.r+":P"+other.r))[0]||[];if(Array.from({length:16},(_,i)=>i).some(i=>norm(p[i])!==norm(other.a[i])))throw Error("Coach prescription changed. Refresh and review before saving.")}
if(coach){await write("'"+tab+"'!D"+x.r+":Q"+x.r,data)}else{const liveReason=(await getRange("'Workout Log'!AB"+x.r))[0]?.[0]??"";if(liveReason!==(a[27]??""))throw Error("Reason changed in Google Sheets. Refresh first.");await api("/values:batchUpdate",{method:"POST",body:JSON.stringify({valueInputOption:"RAW",data:[{range:"'Workout Log'!D"+x.r+":P"+x.r,values:[data]},{range:"'Workout Log'!AB"+x.r,values:[[savedReason]]}]})});a[27]=savedReason}for(let i=0;i<data.length;i++)a[i+3]=data[i];edited.delete(editKey);dirty=edited.size>0;revision++;toast(coach?"Prescription saved":"Saved "+completed+" / "+count+" sets");save.textContent="Saved ✓";if(coach){foldState.set(coachEditor.root.dataset.foldKey,false);coachEditor.root.open=false}if(!coach){unlockedProgress.delete(editKey);locked=true;changed=false;}
}catch(e){toast(e.message)}finally{writes--;saving=false;controls.forEach((e,i)=>e.disabled=disabled[i]);if(coach)save.disabled=false;else applyLock();if(!dirty)await load()}
},"primary full");if(coach)coachEditor.body.append(save);else{const actions=el("div",undefined,"save-lock-row");unlock=button("✎",()=>{if(saving)return;unlockedProgress.add(editKey);locked=false;changed=false;applyLock();toast("Editing unlocked. Make changes, then save progress.")},"quiet unlock-progress");unlock.setAttribute("aria-label","Edit saved workout progress");unlock.title="Edit saved progress";add(actions,save,unlock);c.append(actions);applyLock()}parent.append(f.root);return f.root}
function recovery(){add(app,el("h1","Rest & restart"));const c=card("New recovery period");const a=field(c,"Rest from",input("date",today()));const b=field(c,"Rest through (blank = indefinite)",input("date"));const g=field(c,"Restart workout",select([["","Choose A/B/C"],["A","A"],["B","B"],["C","C"]],""));const out=el("p","","note");function preview(){out.textContent=b.value&&a.value?((daySerial(b.value)-daySerial(a.value)+1)+" rest days · resume next morning"):"Training on hold"}a.onchange=b.onchange=()=>{mark("recovery-new");preview()};g.onchange=()=>mark("recovery-new");preview();c.append(out);c.append(button("Save recovery",async()=>{try{if(!a.value||a.value<today()||b.value&&b.value<a.value||b.value&&!g.value)throw Error("Use valid future/current dates and choose restart workout.");const v=await getRange("'Recovery & Schedule'!A4:C33");if(v.some(z=>num(z[0])&&daySerial(a.value)<=(num(z[1])?z[1]:Infinity)&&(!b.value||daySerial(b.value)>=z[0])))throw Error("Overlapping recovery period. Edit the existing hold instead.");let i=Array.from({length:30},(_,j)=>j).find(j=>!v[j]?.[0]);if(i===undefined)throw Error("Recovery log is full.");await write("'Recovery & Schedule'!A"+(i+4)+":C"+(i+4),[daySerial(a.value),b.value?daySerial(b.value):"",g.value]);clearEdits();toast("Recovery saved");await load()}catch(e){toast(e.message)}},"primary full"));app.append(c);for(const [i,z] of model.recovery.entries()){if(!num(z[0]))continue;const q=card(dateStr(z[0])+" → "+(num(z[1])?dateStr(z[1]):"On hold"));add(q,el("p","Restart: "+(z[2]||"Not selected")+" · "+(z[5]||"")));if(!num(z[1])||z[1]>=daySerial(today())){const e=field(q,"Rest through",input("date",num(z[1])?dateStr(z[1]):""));const r=field(q,"Restart with",select([["","Choose"],["A","A"],["B","B"],["C","C"]],z[2]||""));e.onchange=r.onchange=()=>mark("recovery-"+i);q.append(button("Update recovery",async()=>{try{if(e.value&&(daySerial(e.value)<z[0]||!r.value))throw Error("Check end date and restart group.");const live=(await getRange("'Recovery & Schedule'!A"+(i+4)+":C"+(i+4)))[0]||[];if([0,1,2].some(k=>(live[k]??"")!==(z[k]??"")))throw Error("Recovery changed. Refresh first.");await write("'Recovery & Schedule'!B"+(i+4)+":C"+(i+4),[e.value?daySerial(e.value):"",r.value]);clearEdits();await load();toast("Updated")}catch(err){toast(err.message)}}))}app.append(q)}}
const historyPrefs={group:"All",period:"all",from:"",to:"",search:"",limit:12};
function historyGroups(logged,prefs,day){
 const todayNumber=daySerial(day),term=prefs.search.trim().toLowerCase();
 const filtered=logged.filter(a=>{
 const d=dateStr(a[0]),serial=daySerial(d);
 if(prefs.group!=="All"&&a[1]!==prefs.group)return false;
 if(prefs.period==="7"||prefs.period==="30"){if(serial<todayNumber-Number(prefs.period)+1||serial>todayNumber)return false}
 if(prefs.period==="custom"&&((prefs.from&&d<prefs.from)||(prefs.to&&d>prefs.to)))return false;
 return !term||String(a[2]).toLowerCase().includes(term);
 });
 const groups=new Map();for(const a of filtered){const k=a[0]+":"+a[1];if(!groups.has(k))groups.set(k,{date:a[0],group:a[1],rows:[]});groups.get(k).rows.push(a)}
 return [...groups.values()].sort((a,b)=>b.date-a.date||String(a.group).localeCompare(String(b.group)));
}
function historyBrowser(logged){
 const prefs=historyPrefs,fmt=v=>Number(v).toLocaleString("en-US",{maximumFractionDigits:1});
 const panel=card();panel.classList.add("progress-history","history-browser");
 const title=el("div",undefined,"row");add(title,el("h2","Session history"),el("small","Newest first"));panel.append(title);
 const groupBar=el("div",undefined,"history-group-bar");
 for(const g of ["All","A","B","C"]){const b=button(g==="All"?"All":g,()=>{prefs.group=g;prefs.limit=12;update()},"history-filter "+(g==="All"?"": "next-"+g.toLowerCase()));b.dataset.group=g;groupBar.append(b)}
 panel.append(groupBar);
 const filters=el("div",undefined,"history-filters"),search=input("search",prefs.search,"Search exercise…");search.setAttribute("aria-label","Search history by exercise");search.oninput=()=>{prefs.search=search.value;prefs.limit=12;update()};
 const period=select([["all","All dates"],["7","Last 7 days"],["30","Last 30 days"],["custom","Custom dates"]],prefs.period);period.setAttribute("aria-label","History date range");period.onchange=()=>{prefs.period=period.value;prefs.limit=12;update()};
 add(filters,search,period);panel.append(filters);
 const custom=el("div",undefined,"grid history-custom"),from=input("date",prefs.from),to=input("date",prefs.to),fl=el("div"),tl=el("div");field(fl,"From",from);field(tl,"To",to);from.setAttribute("aria-label","History start date");to.setAttribute("aria-label","History end date");from.onchange=()=>{prefs.from=from.value;prefs.limit=12;update()};to.onchange=()=>{prefs.to=to.value;prefs.limit=12;update()};add(custom,fl,tl);panel.append(custom);
 const resultHead=el("div",undefined,"row history-result"),resultText=el("small"),reset=button("Clear filters",()=>{Object.assign(prefs,{group:"All",period:"all",from:"",to:"",search:"",limit:12});search.value="";period.value="all";from.value="";to.value="";update()},"quiet");add(resultHead,resultText,reset);panel.append(resultHead);
 const list=el("div",undefined,"history-list");panel.append(list);app.append(panel);
 function update(){
 custom.hidden=prefs.period!=="custom";groupBar.querySelectorAll("button").forEach(b=>{const on=b.dataset.group===prefs.group;b.classList.toggle("selected-session",on);b.setAttribute("aria-pressed",String(on))});
 list.replaceChildren();if(prefs.period==="custom"&&prefs.from&&prefs.to&&prefs.from>prefs.to){resultText.textContent="Invalid date range";list.append(el("p","Start date must be before or equal to end date.","bad"));return}
 const groups=historyGroups(logged,prefs,today());resultText.textContent=groups.length+" matching workout"+(groups.length===1?"":"s");
 if(!groups.length){list.append(el("p",logged.length?"No recorded workouts match these filters.":"Your saved workouts will appear here.","muted"));return}
 for(const [index,g] of groups.slice(0,prefs.limit).entries()){
 const key="history:"+g.date+":"+g.group,accent=({A:"#80b8ff",B:"#74f0cf",C:"#f7cb70"})[g.group]||"#a5b7cb";
 const loggedSets=g.rows.reduce((n,a)=>n+Number(a[24]||0),0);
 const f=fold("Workout "+g.group,key,accent,session(g.date)+" · "+g.rows.length+" exercises · "+loggedSets+" sets",index===0);f.root.classList.add("history-workout");
 const fullDate=new Date(Date.UTC(1899,11,30)+g.date*86400000).toLocaleDateString("en-US",{year:"numeric",month:"long",day:"numeric",timeZone:"UTC"});f.body.append(el("small",fullDate+" · Eastern time"));
 for(const [ei,a] of g.rows.entries()){
 const name=a[2],unit=isPlateExercise(name)?"plates":"lbs",p=model.coach.find(x=>x.a[0]===g.date&&x.a[1]===g.group&&x.a[2]===name)?.a||[],comp=model.compare.find(x=>x.a[0]===g.date&&x.a[1]===g.group&&x.a[2]===name)?.a||[],targetCount=Number(p[3])||0,actualCount=Number(a[3])||0,loggedCount=Number(a[24])||0;
 const st=comp[23]||"No target",ex=fold(name,key+":"+name,exerciseAccent(name),loggedCount+"/"+(targetCount||actualCount)+" sets · "+(num(a[16])?fmt(a[16])+" "+unit+" avg":"No average"),ei===0);ex.root.classList.add("history-exercise");
 const tag=el("span",st==="Met"?"Target met":st==="Below"?"Below target":st==="No target"?"No coach target":st,"tag "+(st==="Met"?"good":st==="Below"?"bad":""));ex.body.append(tag);
 const t=el("div",undefined,"history-compare");add(t,el("small","Set"),el("small","Coach target"),el("small","Actual"));
 function pair(row,i,count){const r=row[4+2*i],w=row[5+2*i];return i<count&&num(r)&&r>=0&&num(w)?fmt(r)+" × "+fmt(w)+" "+unit:"—"}
 for(let i=0;i<Math.min(6,Math.max(actualCount,targetCount));i++){const actual=pair(a,i,actualCount),target=pair(p,i,targetCount),result=comp[7+3*i];add(t,el("span",String(i+1),"history-set-number"),el("span",target),el("span",actual,actual==="—"?"muted":result==="Met"?"good":result==="Below"?"bad":""))}
 ex.body.append(t);const foot=el("div",undefined,"history-footer");add(foot,el("small","Total reps"),el("strong",String(a[18]??0)),el("small","Average "+(unit==="plates"?"plates":"load")),el("strong",num(a[16])?fmt(a[16])+" "+unit:"—"));ex.body.append(foot);if(a[27]){const reasons=el("div",undefined,"coach-deviations");add(reasons,el("small","ATHLETE EXPLANATION"),el("p",exerciseCompletionSummary(a,p),"deviation-summary"));for(const line of reasonText(a[27],a,p)){const box=el("div",undefined,"coach-deviation"),split=line.indexOf(" — ");if(split>=0)add(box,el("strong",line.slice(0,split)),el("small","Reason"),el("p",line.slice(split+3)));else box.append(el("p",line));reasons.append(box)}ex.body.append(reasons)}if(p[16])ex.body.append(el("p","Coach note: "+p[16],"note"));f.body.append(ex.root)
 }list.append(f.root)}
 if(groups.length>prefs.limit)list.append(button("Show more workouts ("+(groups.length-prefs.limit)+" remaining)",()=>{prefs.limit+=12;update()},"quiet full"))
 }update()
}
function progress(){
 const logged=model.work.map(x=>x.a).filter(a=>num(a[0])&&(Number(a[24])>0||a.slice(4,16).some((v,i)=>i%2===0&&num(v)&&v===0)||num(a[3])&&a[3]===0&&a[27])).sort((a,b)=>a[0]-b[0]);
 const names=[...new Set([...logged.map(a=>a[2]),...model.work.map(x=>x.a[2])])];
 add(app,el("h1","Training progress"));historyBrowser(logged);add(app,el("h2","Exercise analytics"),el("p","Optional: compare your performance over time.","muted"));
 const summary=card("Training overview"),g=el("div",undefined,"grid");
 const totalSets=logged.reduce((n,a)=>n+Number(a[24]),0),days=new Set(logged.map(a=>dateStr(a[0]))).size;
 for(const [label,value] of [["Workout sessions",new Set(logged.map(a=>a[0])).size],["Sets logged",totalSets],["Exercises trained",new Set(logged.map(a=>a[2])).size],["Training days",days]]){const m=el("div",undefined,"metric");add(m,el("small",label),el("strong",String(value)));g.append(m)}summary.append(g);
 const pick=select(names.map(n=>[n,n]),names.includes(chosen.exercise)?chosen.exercise:names[0]);field(app,"Choose exercise",pick);const area=el("div");app.append(area);const overview=fold("Overall training totals","progress:overview","#a5b7cb","All recorded workouts",false);overview.body.append(g);app.append(overview.root);
 const fmt=n=>Number(n).toLocaleString("en-US",{maximumFractionDigits:1});
 function chart(data,metric,unit,accent){const ns="http://www.w3.org/2000/svg",svg=document.createElementNS(ns,"svg");svg.setAttribute("viewBox","0 0 340 180");svg.setAttribute("class","chart progress-chart");svg.setAttribute("role","img");svg.setAttribute("aria-label",data.map(a=>dateStr(a[0])+": "+fmt(a[metric])+" "+unit).join("; "));
 function node(tag,attrs,txt){const n=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);if(txt!==undefined)n.textContent=txt;svg.append(n);return n}
 const vals=data.map(a=>a[metric]),low=Math.min(...vals),high=Math.max(...vals),pad=Math.max((high-low)*.15,unit==="plates"?.5:2),lo=Math.max(0,low-pad),hi=high+pad;
 const x=i=>48+i*272/(data.length-1),y=v=>140-(v-lo)/(hi-lo)*115;
 for(let i=0;i<=3;i++){const v=lo+(hi-lo)*i/3,yy=y(v);node("line",{x1:48,y1:yy,x2:320,y2:yy,stroke:"#50677a","stroke-opacity":.45});node("text",{x:43,y:yy+4,"text-anchor":"end",fill:"#b1c1d1","font-size":10},fmt(v))}
 node("polyline",{points:vals.map((v,i)=>x(i)+","+y(v)).join(" "),fill:"none",stroke:accent,"stroke-width":2.5,"stroke-linejoin":"round"});
 vals.forEach((v,i)=>{if(data.length<=20||i===0||i===data.length-1){const dot=node("circle",{cx:x(i),cy:y(v),r:3.5,fill:accent});const tip=document.createElementNS(ns,"title");tip.textContent=dateStr(data[i][0])+": "+fmt(v)+" "+unit;dot.append(tip)}});
 for(const i of [...new Set([0,Math.floor((data.length-1)/2),data.length-1])])node("text",{x:x(i),y:160,"text-anchor":i===0?"start":i===data.length-1?"end":"middle",fill:"#b1c1d1","font-size":10},dateStr(data[i][0]).slice(5));return svg}
 function draw(){chosen.exercise=pick.value;area.replaceChildren();const name=pick.value,hip=isPlateExercise(name),unit=hip?"plates":"lbs",accent=exerciseAccent(name);
 const rows=logged.filter(a=>a[2]===name),full=rows.filter(a=>a[24]===a[3]),c=card();const heading=el("h2",name);heading.style.color=accent;c.append(heading);
 if(!rows.length){add(c,el("p","No sets logged for this exercise yet.","muted"));area.append(c);return}
 const last=rows.at(-1),first=full[0],latest=full.at(-1),pairs=a=>Array.from({length:6},(_,i)=>[a[4+i*2],a[5+i*2]]).filter((v,i)=>i<Number(a[3])&&num(v[0])&&num(v[1])&&v[0]>0);

 const allPairs=rows.flatMap(pairs),best=Math.max(0,...allPairs.map(v=>v[1])),lastPairs=pairs(last);add(c,el("small","LATEST SESSION · "+session(last[0])),el("h1",(num(last[16])?fmt(last[16])+" "+unit:"No completed reps")),el("p","Average load across "+last[24]+" logged sets","muted"));
 const metrics=el("div",undefined,"grid");for(const [label,value] of [["Highest load logged",fmt(best)+" "+unit],["Latest total reps",String(last[18]??lastPairs.reduce((n,v)=>n+v[0],0))],["Sessions logged",String(rows.length)],["Sets in latest session",last[24]+"/"+last[3]]]){const m=el("div",undefined,"metric");add(m,el("small",label),el("strong",value));metrics.append(m)}c.append(metrics);const analytics=fold("Exercise statistics","progress:stats:"+name,accent,"Latest performance and personal best",false);analytics.body.append(c);area.append(analytics.root);
 const trend=card("Performance trend");if(full.length<2){add(trend,el("h2",full.length?"Baseline established":"Baseline in progress"),el("p",full.length?"Complete one more session to see how your performance changes.":"Finish your planned sets to establish a comparable baseline.","muted"));if(first)add(trend,el("p","First complete session: "+fmt(first[16])+" "+unit+" average."));}else{const diff=latest[16]-first[16],repDiff=Number(latest[22])-Number(first[22]);add(trend,el("h2",(diff>0?"+":"")+fmt(diff)+" "+unit+" average load",diff>0?"good":diff<0?"bad":""),el("p","First to latest completed session · "+full.length+" comparable sessions","muted"),chart(full,16,unit,accent));if(num(latest[22])&&num(first[22]))add(trend,el("p","Average reps per set: "+fmt(first[22])+" → "+fmt(latest[22])+(repDiff>0?" (+"+fmt(repDiff)+")":""),"note"));add(trend,el("small","Load alone does not prove strength gain; compare repetitions and technique too."))}
 if(!hip&&num(last[26])&&last[26]>0)add(trend,el("p","Estimated 1-rep maximum: "+fmt(last[26])+" lbs (not a tested maximum).","note"));const performance=fold("Performance trend","progress:trend:"+name,accent,full.length<2?"Baseline · more sessions needed":full.length+" completed sessions",false);performance.body.append(trend);area.append(performance.root);
 if(last[20]){const target=card("Next-session guidance");add(target,el("strong",String(last[20])),el("p",String(last[21]||"Follow your coach's prescription."),"note"));const guidance=fold("Next-session guidance","progress:guidance:"+name,accent,"Suggested target",false);guidance.body.append(target);area.append(guidance.root)}
 }

 pick.onchange=draw;draw()
}
$("refresh").onclick=()=>{if(!token||Date.now()>=expires){connect();return}if(writes)return;if(dirty&&!confirm("Discard unsaved edits?"))return;clearEdits();load()};window.addEventListener("beforeunload",e=>{if(dirty){e.preventDefault();e.returnValue=""}});document.addEventListener("visibilitychange",()=>{if(!document.hidden&&model&&!dirty&&!busy&&Date.now()<expires)load()});setInterval(()=>{if(model&&!dirty&&!busy&&Date.now()<expires&&!document.hidden&&!(page==="Progress"&&app.contains(document.activeElement)&&["INPUT","SELECT"].includes(document.activeElement.tagName)))load();else if(model&&Date.now()>=expires)$("refresh").textContent="Reconnect"},15000);const reduceMotion=matchMedia("(prefers-reduced-motion: reduce)");
function decoratePanels(animate){
 if(!["Home","Workout","Coach","Progress"].includes(page))return;
 const targets=[...app.querySelectorAll(".fold-head,.quick-actions button,.session-switch button,.dash-next,.dash-session-row")];
 targets.forEach((node,i)=>{
 node.classList.add("depth-panel");node.style.setProperty("--entry-delay",Math.min(i*38,240)+"ms");
 if(animate&&!reduceMotion.matches)node.classList.add("panel-enter");
 node.addEventListener("pointermove",e=>{if(reduceMotion.matches||e.pointerType==="touch")return;const r=node.getBoundingClientRect();const x=(e.clientX-r.left)/r.width,y=(e.clientY-r.top)/r.height;node.style.setProperty("--panel-x",x*100+"%");node.style.setProperty("--panel-y",y*100+"%");node.style.setProperty("--tilt-x",(0.5-y)*7+"deg");node.style.setProperty("--tilt-y",(x-0.5)*9+"deg");node.classList.add("panel-hover")},{passive:true});
 node.addEventListener("pointerleave",()=>node.classList.remove("panel-hover"));
 });
}

const layers=[...document.querySelectorAll("[data-depth]")];let mx=0,my=0,queued=false;
function motion(){if(queued)return;queued=true;requestAnimationFrame(()=>{queued=false;const y=window.scrollY||document.documentElement.scrollTop||0;for(const layer of layers){const depth=Number(layer.dataset.depth);const offset=reduceMotion.matches?0:Math.sin(y/700)*140*depth;layer.style.transform="translate3d("+(reduceMotion.matches?0:mx*depth)+"px,"+(reduceMotion.matches?0:offset+my*depth)+"px,0)"}document.documentElement.style.setProperty("--light-x",(50+(reduceMotion.matches?0:mx/5))+"%");document.documentElement.style.setProperty("--light-y",(35+(reduceMotion.matches?0:my/5))+"%")})}
window.addEventListener("scroll",motion,{passive:true});window.addEventListener("pointermove",e=>{if(e.pointerType==="touch")return;mx=(e.clientX/innerWidth-.5)*190;my=(e.clientY/innerHeight-.5)*140;motion()},{passive:true});document.addEventListener("pointerleave",()=>{mx=my=0;motion()});window.addEventListener("resize",motion,{passive:true});if(reduceMotion.addEventListener)reduceMotion.addEventListener("change",motion);motion();
if("serviceWorker" in navigator)navigator.serviceWorker.register("./sw.js",{updateViaCache:"none"}).then(r=>r.update()).catch(()=>{});if(token)load();else setup();