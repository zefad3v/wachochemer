"use strict";
import {icon} from './ui-icons.mjs?v=20261225-ui-iteration';
import {cloudEnabled,startAccount} from "./account.mjs?v=20261225-ui-iteration";
import {fetchArchiveData,archiveEntries,filterArchive} from "./catalog.mjs";
import {displayClass,viewForClass,moveDay,swipeDirection} from "./responsive-planner.mjs";
import {addDays,parseDay,mealKey,mealFor,datesBetween,shoppingWindow} from "./planner.mjs?v=20261218-shopping73";
import {householdNeed,portion,assessPlan,updateMeal,cookingTotals} from "../src/domain/planning.mjs?v=20261218-shopping73";
import {parseDecimal,decimalText} from "./locale-number.mjs";
import {loadPlan,storePlan,restorePlan} from "../src/storage/meal-plan.mjs";
import {buildTransferManifest,buildShoppingExportItems,prepareRecipeImport,recipeImportUrl} from "../src/integrations/bring.mjs?v=20261218-shopping73";
import {bindBringTransfer} from "./bring-transfer.mjs";
import {householdRecipe,setRecipeSourceLink} from './household-recipes.mjs?v=20261216-import70';
import {recipeEditor} from './recipe-editor.mjs?v=20261225-ui-iteration';
import {bindStepper} from './stepper.mjs?v=20261225-ui-iteration';
import {backNavigation} from './back-navigation.mjs?v=20261225-ui-iteration';
import {renderNutrition} from './recipe-nutrition.mjs';
import {mealLabels,mealKeyLabel,planDateLabel,unitLabels} from "../locales/format-de-CH.mjs?v=20261203-can";
let publicRecipes=[],publicNames={},editor;
let recipeChoiceLimit=8, recipeChoiceQuery="", lastWeekSwipeAt=0;
let choosingMealRecipe=false;
const weekdays=["Sonntag","Montag","Dienstag","Mittwoch","Donnerstag","Freitag","Samstag"];
const weekdayShort=["SO","MO","DI","MI","DO","FR","SA"];
import {recipeImages,imageFor} from "./recipe-images.mjs?v=20261119-photos";
const archiveImages=recipeImages;

const state={
 tab:"week",current:0,weekOffset:0,startDay:4,activeRecipeId:null,plannedServings:null,recipeViewServings:null,servings:{},
 recipes:{},names:{},archiveEntries:[],archiveStatus:"loading",favorites:new Set(),filter:"all",query:"",sort:"title",duration:"all",
 plan:{version:2,entries:{}},editingDate:null,shopping:null,extras:[],selectedMeal:null
};
function readSaved(key,fallback){try{return JSON.parse(localStorage.getItem(key))??fallback}catch{return fallback}}
function save(key,value){try{localStorage.setItem(key,JSON.stringify(value));return true}catch{return false}}
state.household=cloudEnabled?null:readSaved("wachochemer:household",null);
state.recipeShares=cloudEnabled?{}:readSaved("wachochemer:recipeShares",{});
state.planBlocked=false;
state.startDay=Number(readSaved("wachochemer:weekstart",4));
if(!Number.isInteger(state.startDay)||state.startDay<0||state.startDay>6)state.startDay=4;
state.favorites=new Set(readSaved("wachochemer:favorites",[]));
state.servings=readSaved("wachochemer:recipeServings",{});
const localToday=()=>{const n=new Date();return [n.getFullYear(),String(n.getMonth()+1).padStart(2,"0"),String(n.getDate()).padStart(2,"0")].join("-")};
function safeShoppingRange(value){
 try{datesBetween(value?.from,value?.to);return {from:value.from,to:value.to}}catch{return shoppingWindow(localToday())}
}
state.shopping=safeShoppingRange(readSaved("wachochemer:shoppingRange",null));
const savedExtras=readSaved("wachochemer:shoppingExtras",[]);
state.extras=!cloudEnabled&&Array.isArray(savedExtras)?savedExtras.filter(x=>x&&typeof x.id==="string"&&typeof x.title==="string").slice(0,200):[];
const byId=id=>document.getElementById(id);
const escapeHtml=value=>String(value??"").replace(/[&<>"']/g,ch=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));
const navigation=backNavigation(window,views=>byId("app").classList.toggle("is-subpage",views.some(view=>view.page)));
if("scrollRestoration" in window.history)window.history.scrollRestoration="manual";

function position(){
 return {main:byId("main").scrollTop,document:window.scrollY};
}
function restorePosition(scroll){
 byId("main").scrollTop=scroll.main;
 if(window.scrollY!==scroll.document)window.scrollTo({top:scroll.document,behavior:"instant"});
}
function restoreFocus(origin){
 const visible=element=>element?.isConnected&&!element.closest("[hidden]")&&
  (element.getClientRects().length || !document.documentElement.clientWidth);
 if(visible(origin)){
  origin.focus({preventScroll:true});
  return;
 }
 const attribute=["data-recipe","data-edit-day","data-review-key"].find(name=>origin?.hasAttribute(name));
 const replacement=attribute&&[...document.querySelectorAll("["+attribute+"]")]
  .find(element=>element.getAttribute(attribute)===origin.getAttribute(attribute)&&visible(element));
 const fallback=origin?.id==="prepare-bring"?byId("week-more"):
  state.tab==="archive"?byId("recipe-search"):byId("day-card");
 (replacement||fallback)?.focus({preventScroll:true});
}
function enterView({name,origin,close,canClose,page=true}){
 const scroll=position();
 navigation.open({name,page,canClose,close:restore=>{
  close?.();
  if(restore){restorePosition(scroll);restoreFocus(origin);}
 }});
}
function enterDialog({dialog,origin,page=false,canClose,onClose}){
 enterView({name:dialog.id,origin,page,canClose,close:()=>{
  if(dialog.open)dialog.close();
  onClose?.();
 }});
}
function moneyLike(n){return Number(n).toLocaleString("de-CH",{maximumFractionDigits:2})}
function scaledQuantity(quantity,unit,factor){
 if(quantity===null)return null;
 const scaled=quantity*factor;
 return unit==="g"||unit==="ml" ? Math.round(scaled) : Math.round(scaled*100)/100;
}
function formatIngredient(row,factor=1){
 const name=state.names[row.ingredientId]||row.ingredientId.replaceAll("_"," ");
 const unit=row.unit==="piece"?"":unitLabels[row.unit];
 const quantity=scaledQuantity(row.quantity,row.unit,factor);
 const amount=row.unit==="unspecified"?"":row.quantity===null||row.unit==="to_taste" ? "Etwas" : moneyLike(quantity)+(row.quantityMax!=null?'–'+moneyLike(scaledQuantity(row.quantityMax,row.unit,factor)):'')+(unit?" "+unit:"");
 const plurals={wheat_tortilla_small:"kleine Weizentortillas",toast_bread_slice:"Scheiben Toastbrot"};
 return (amount?amount+" ":"")+(plurals[row.ingredientId]||name)+(row.optional?" (optional)":"");
}
function niceDate(date){return new Intl.DateTimeFormat("de-CH",{day:"numeric",month:"short"}).format(date)}
function leftoverDisplay(entry){
 const origin=mealKeyLabel(entry.sourceKey);
 const source=origin?state.plan.entries[entry.sourceKey]:null;
 const recipe=source?.type==="recipe"?state.archiveEntries.find(item=>item.id===source.recipeId):null;
 const date=origin||planDateLabel(entry.sourceDate);
 return {
  title:recipe?"Resten · "+recipe.title:"Resten",
  description:date?"Vom "+date:"Herkunft klären",
  image:recipe?.image??null,
  imageDemo:recipe?.imageDemo??false,
  imageGenerated:recipe?.imageGenerated??false
 };
}
function baseWeek(){
 const now=new Date();
 const anchor=new Date(now.getFullYear(),now.getMonth(),now.getDate(),12,0,0);
 anchor.setDate(anchor.getDate()-(anchor.getDay()-state.startDay+7)%7+state.weekOffset*7);
 return anchor;
}
function itemForDay(date,requestedMeal=null){
 const iso=localISO(date);
 const dinner=mealFor(state.plan.entries,iso,"dinner");
 const lunch=mealFor(state.plan.entries,iso,"lunch");
 const entry=requestedMeal?(requestedMeal==="lunch"?lunch:dinner):dinner||lunch;
 const mealLabel=mealLabels[requestedMeal||(dinner?"dinner":"lunch")];
 if(!entry){
  return {id:"empty-"+iso,title:"Noch nichts geplant",description:"Wähle ein Rezept, ein eigenes Menü oder Resten.",minutes:0,image:null,real:false,planned:false,mealLabel:""};
 }
 if(entry.type==="recipe"){
  const recipe=state.recipes[entry.recipeId],meta=state.archiveEntries.find(x=>x.id===entry.recipeId);
  return {id:entry.recipeId,title:recipe?.title||"Rezept nicht verfügbar",description:recipe?.description||"",minutes:recipe?.totalMinutes??((recipe?.prepMinutes||0)+(recipe?.cookMinutes||0)),image:meta?.image||null,imageDemo:meta?.imageDemo||false,imageGenerated:meta?.imageGenerated||false,real:!!recipe,planned:true,mealLabel,servings:entry.cookedServings??entry.servings};
 }
 if(entry.type==="manual")return {id:"manual-"+iso,title:entry.title,description:"Eigenes Menü",minutes:0,image:null,real:false,planned:true,mealLabel};
 return {id:"leftover-"+iso,...leftoverDisplay(entry),minutes:0,real:false,planned:true,mealLabel};
}
function weekDays(){
 const start=baseWeek();
 return Array.from({length:7},(_,i)=>{
  const date=new Date(start);date.setDate(date.getDate()+i);
  return {date,day:date.getDay(),item:itemForDay(date)};
 });
}
const mealForTime=()=>new Date().getHours()<14?"lunch":"dinner";
let calendarDay=localToday();
const displayedMeal=()=>{
 if(calendarDay!==localToday()){calendarDay=localToday();state.selectedMeal=null}
 return state.selectedMeal||mealForTime();
};
function showTab(tab,{preserveView=false}={}){
 if(!preserveView)byId("screen-archive").classList.remove("search-hidden");
 state.tab=tab;
 byId("app").dataset.tab=tab;
 byId("week-actions").hidden=tab!=="week";
 byId("week-more").setAttribute("aria-expanded","false");
 byId("mobile-page-title").textContent=({week:"Wochenplan",archive:"Kochbuch",shopping:"Einkauf",settings:"Einstellungen"})[tab];
 document.querySelectorAll(".screen").forEach(el=>el.classList.toggle("active",el.id==="screen-"+tab));
 document.querySelectorAll("button[data-tab]").forEach(el=>{
   const yes=el.dataset.tab===tab;
   el.classList.toggle("active",yes);
   if(yes)el.setAttribute("aria-current","page");else el.removeAttribute("aria-current");
 });
 if(tab==="week"&&!preserveView)renderPlanner();
 if(tab==="archive"&&!preserveView)renderArchive();
 if(tab==="shopping")renderShopping();
 if(!preserveView)restorePosition({main:0,document:0});
}
function openTabPage(tab,origin,canClose){
 const previous=state.tab;
 if(previous===tab)return;
 enterView({name:tab,origin,canClose,close:()=>showTab(previous,{preserveView:true})});
 showTab(tab);
 byId(tab+"-title").focus({preventScroll:true});
}
function weekLabel(){
 const days=weekDays();
 const first=days[0].date,last=days[6].date;
 if(window.matchMedia("(max-width:1039px)").matches){
  const month=date=>new Intl.DateTimeFormat("de-CH",{month:"short"}).format(date);
  if(first.getMonth()===last.getMonth()&&first.getFullYear()===last.getFullYear()){
   return first.getDate()+".–"+last.getDate()+". "+month(last);
  }
  return first.getDate()+". "+month(first)+" – "+last.getDate()+". "+month(last);
 }
 return niceDate(first)+" – "+niceDate(last);
}
const savedViews=readSaved("wachochemer:plannerViews",{});
const viewPreferences=savedViews&&typeof savedViews==="object"&&!Array.isArray(savedViews)?savedViews:{};
let currentClass="",plannerView="day",lastSwipeAt=0;
function updateDisplay(){
 const next=displayClass(document.documentElement.clientWidth);
 if(next===currentClass)return;
 currentClass=next;plannerView=viewForClass(next,viewPreferences);
 renderPlanner();
}
function selectPlannerView(view){
 plannerView=view;
 viewPreferences[currentClass]=view;
 save("wachochemer:plannerViews",viewPreferences);
 renderPlanner();
 const destination=view==="week"?byId("week-range"):byId("week-strip").querySelector('[aria-pressed="true"]');
 destination?.focus({preventScroll:true});
 // The action below the card may have been reached after scrolling.
 if(view==="week"){
  byId("main").scrollTop=0;
  window.scrollTo({top:0,behavior:"instant"});
 }
}
function setWeekOffset(inc){state.weekOffset+=inc;renderPlanner()}
function setDay(idx){
 const next=moveDay(state.current,state.weekOffset,idx-state.current);
 state.current=next.current;state.weekOffset=next.weekOffset;renderPlanner();
}
function mealSummary(date){
 return ["lunch","dinner"].map(meal=>{
  const item=itemForDay(date,meal);
  const detail=item.servings?item.servings+" Portionen":item.planned&&!item.real?item.description:"";
  return '<span>'+escapeHtml(mealLabels[meal]+": "+item.title+(detail?" · "+detail:""))+'</span>';
 }).join("");
}
function localISO(date){return [date.getFullYear(),String(date.getMonth()+1).padStart(2,"0"),String(date.getDate()).padStart(2,"0")].join("-")}
function picture(item,label=false){return item.image?'<img src="'+escapeHtml(item.image)+'" alt="" decoding="async" draggable="false">':'<span class="planner-placeholder" aria-hidden="true"></span>'}
function renderWeekPrint(){
 const days=weekDays();
 const dateFormat=new Intl.DateTimeFormat("de-CH",{day:"2-digit",month:"2-digit",year:"numeric"});
 byId("weekly-print-range").textContent=dateFormat.format(days[0].date)+" bis "+dateFormat.format(days[6].date);
 byId("weekly-print-rows").innerHTML=days.map(({date})=>{
  const cells=["lunch","dinner"].map(meal=>{
   const item=itemForDay(date,meal);
   return "<td>"+(item.planned?escapeHtml(item.title):"")+"</td>";
  }).join("");
  return '<tr><th scope="row">'+weekdays[date.getDay()]+'<small>'+escapeHtml(niceDate(date))+'</small></th>'+cells+'</tr>';
 }).join("");
}
function renderPlanner(){
 const days=weekDays(),selected=days[state.current],meal=displayedMeal(),item=itemForDay(selected.date,meal);
 byId("week-range").textContent=weekLabel();
 byId("print-week").disabled=state.planBlocked;
 if(state.planBlocked)byId("weekly-print-rows").replaceChildren();
 const atmosphere=byId("app");
 if(item.image)atmosphere.style.setProperty("--meal-atmosphere",'url("'+item.image+'")');else atmosphere.style.removeProperty("--meal-atmosphere");
 byId("screen-week").dataset.view=plannerView;
 byId("day-week-actions").hidden=plannerView==="week";
 byId("show-day-view").hidden=plannerView==="day";
 byId("week-strip").innerHTML=days.map(({date,item},i)=>'<button type="button" data-day="'+i+'" aria-pressed="'+(i===state.current)+'" '+(localISO(date)===localToday()?'aria-current="date" ':'')+'aria-label="'+escapeHtml(weekdays[date.getDay()]+', '+niceDate(date)+(item.planned?', Menü geplant':', ungeplant'))+'"><span>'+weekdayShort[date.getDay()]+'</span><strong>'+date.getDate()+'</strong><span class="plan-dot" data-planned="'+item.planned+'" aria-hidden="true"></span></button>').join("");
 byId("week-overview").innerHTML=days.map(({date,item},i)=>'<article class="week-row'+(i===state.current?' selected':'')+'"><button type="button" class="day-select" data-day="'+i+'" '+(localISO(date)===localToday()?'aria-current="date" ':'')+'aria-pressed="'+(i===state.current)+'">'+picture(item)+'<span class="row-content"><strong>'+escapeHtml(weekdays[date.getDay()]+" · "+niceDate(date))+'</strong>'+mealSummary(date)+'</span></button><button type="button" class="row-edit" data-edit-day="'+i+'" aria-label="Menü für '+escapeHtml(weekdays[date.getDay()])+ ' bearbeiten">'+icon('edit')+'</button></article>').join("");
 byId("day-card").innerHTML=picture(item,true)+'<span class="day-card-content"><span>'+escapeHtml(weekdays[selected.date.getDay()]+" · "+niceDate(selected.date))+'</span><strong>'+escapeHtml(item.title)+'</strong><span>'+escapeHtml(item.planned?(item.mealLabel+" · "+(item.real?item.minutes+" Min. · "+item.servings+" Portionen":item.description)):"Ungeplant")+'</span></span>';
 byId("day-card").setAttribute("aria-label",(meal==="lunch"?"Mittagessen: ":"Abendessen: ")+item.title+(item.real?", Rezept ansehen":", Menü bearbeiten"));
 for(const btn of document.querySelectorAll("[data-meal-page]")){
  const active=btn.dataset.mealPage===meal;
  btn.setAttribute("aria-pressed",String(active));
  btn.classList.toggle("active",active);
 }
 byId("day-meals").innerHTML="";
}
function searchThumbnail(item){
 return item.image?'<img class="suggestion-thumb" src="'+escapeHtml(item.image)+'" alt="" width="52" height="52" loading="lazy" decoding="async">':'<span class="suggestion-thumb suggestion-placeholder" aria-hidden="true"></span>';
}
function renderArchive(){
 const grid=byId("recipe-grid");
 grid.classList.remove("search-results");
 if(state.archiveStatus!=="ready"){
  grid.innerHTML='<p role="status">'+(state.archiveStatus==="error"
   ?"Rezepte konnten nicht geladen werden. Prüfe die Verbindung und lade die Seite neu."
   :"Rezepte werden geladen …")+'</p>';
  return;
 }
 const all=filterArchive(state.archiveEntries,{query:state.query,filter:state.filter,favorites:state.favorites,sort:state.sort,duration:state.duration});
 const searching=Boolean(state.query.trim());
 grid.classList.toggle("search-suggestions",searching);
 grid.innerHTML=searching
  ?(all.length?all.map(item=>'<button type="button" class="archive-suggestion" data-recipe="'+escapeHtml(item.id)+'">'+
     searchThumbnail(item)+'<span><strong>'+escapeHtml(item.title)+'</strong><small>'+item.minutes+' Min. · Rezept'+'</small></span></button>').join("")
     :'<p class="empty-message">Keine passenden Rezepte gefunden.</p>')
  :(all.length?all.map(item=>'<button type="button" class="archive-card" data-recipe="'+escapeHtml(item.id)+'">'+
     (item.image?'<img src="'+escapeHtml(item.image)+'" alt="" loading="lazy">':
      '<span class="archive-image-placeholder" aria-hidden="true"><span>Rezeptbild folgt</span></span>')+
     '<span class="archive-caption"><strong>'+escapeHtml(item.title)+'</strong><small>'+item.minutes+' Min. · Rezept'+
     (state.favorites.has(item.id)?' '+icon('favorite-selected'):'')+'</small></span></button>').join(""):'<p>Keine Rezepte gefunden.</p>');
 grid.querySelectorAll("[data-recipe]").forEach(btn=>btn.addEventListener("click",()=>{
  const item=state.archiveEntries.find(recipe=>recipe.id===btn.dataset.recipe);
  if(item)openRecipe(item,btn);
 }));
 document.querySelectorAll(".filter-chip").forEach(btn=>btn.classList.toggle("active",btn.dataset.filter===state.filter));
}
function updatePlanNotice(error=null){
 const details=byId("plan-review"),summary=byId("plan-review-summary"),list=byId("plan-status");
 const issues=error?[]:assessPlan(state.plan,state.recipes).issues;
 details.hidden=!error&&issues.length===0;
 if(details.hidden){details.open=false;list.replaceChildren();return}
 if(error){
  details.open=true;summary.textContent="Der Menüplan konnte nicht geladen werden";
  list.textContent=error;return;
 }
 summary.textContent=issues.length+" ältere oder unvollständige Menüeinträge prüfen";
 list.innerHTML=issues.map(issue=>{
  const key=String(issue.key??""),[date,meal]=key.split("|");
  const canEdit=/^\d{4}-\d{2}-\d{2}$/.test(date)&&["lunch","dinner"].includes(meal);
  const label=canEdit?date.slice(8)+"."+date.slice(5,7)+"."+date.slice(0,4)+" · "+(meal==="lunch"?"Mittagessen":"Abendessen"):key;
  return '<div class="plan-review-row"><span><strong>'+escapeHtml(label)+'</strong> · '+escapeHtml(issue.message)+'</span>'+
   (canEdit?'<button type="button" data-review-key="'+escapeHtml(key)+'">Prüfen</button>':'')+'</div>';
 }).join("");
}
let account;
let householdDirty=false,settingsRevision=null,sessionEpoch=0;
let refreshMealStepper,refreshRecipeStepper;
const mealDrafts=new Map();
let mealDraftKey,mealBaseline;
function mealFormValues(){
 return Object.fromEntries([...byId("meal-form").querySelectorAll("input[id],select[id]")].map(input=>
  [input.id,input.type==="checkbox"?input.checked:input.value]));
}
function mealDraftSnapshot(){
 return {fields:mealFormValues(),advanced:byId("meal-advanced").open,choosing:choosingMealRecipe,
  editingDate:state.editingDate,revisions:state.editorRevisions};
}
function preserveMealDraft(){
 const snapshot=mealDraftSnapshot();
 if(JSON.stringify(snapshot.fields)!==mealBaseline)mealDrafts.set(mealDraftKey,snapshot);
 else mealDrafts.delete(mealDraftKey);
}
function restoreMealDraft(draft){
 for(const [id,value] of Object.entries(draft.fields)){
  const input=byId(id);
  if(input.type==="checkbox")input.checked=value;else input.value=value;
 }
 choosingMealRecipe=draft.choosing;
 byId("meal-advanced").open=draft.advanced;
 state.editingDate=draft.editingDate;
 state.editorRevisions=draft.revisions;
 byId("meal-extra-line").hidden=!byId("meal-extra-enabled").checked;
 const cooked=parseDecimal(byId("meal-servings").value);
 byId("meal-total").textContent=Number.isFinite(cooked)?"Kochmenge: "+decimalText(cooked)+" Portionen":"Bitte gib die Portionszahl ein";
 portionNote();
 refreshMealStepper();
 renderMealRecipeOptions();
 updateMealEditorFields();
}
function disableFormWhileSaving(form){
 const controls=[...form.querySelectorAll("input,select,button")],disabled=controls.map(control=>control.disabled);
 controls.forEach(control=>{control.disabled=true});form.setAttribute("aria-busy","true");
 return ()=>{controls.forEach((control,index)=>{control.disabled=disabled[index]});form.removeAttribute("aria-busy")};
}
async function persistPlan(key){
 if(state.archiveStatus!=="ready")throw Error("Bitte lade zuerst alle Rezepte.");
 if(state.planBlocked)throw Error("Bitte stelle zuerst den ursprünglichen Plan wieder her.");
 if(cloudEnabled) await account.saveMeal(key,state.plan.entries[key]??null,state.editorRevisions?.[key]??"0");
 else storePlan(localStorage,state.plan);
 renderPlanner();
 updatePlanNotice();
 if(state.tab==="shopping")renderShopping();
}
function openMealEditor(date,meal="dinner",recipeId=null,origin=document.activeElement){
 recipeChoiceLimit=8;recipeChoiceQuery="";
 if(cloudEnabled&&state.planBlocked)return;
 state.editorRevisions={...state.revisions};
 const localDate=typeof date==="string"?date:[date.getFullYear(),String(date.getMonth()+1).padStart(2,"0"),String(date.getDate()).padStart(2,"0")].join("-");
 state.editingDate=localDate;
 state.editorRecipeId=recipeId;
 byId("meal-date").value=localDate;
 byId("meal-recipe-search").value="";
 byId("meal-type").value=meal;
 loadMealEditor();
 if(recipeId){byId("meal-kind").value="recipe";byId("meal-recipe").value=recipeId;suggestMealPortions();renderMealRecipeOptions();updateMealEditorFields()}
 mealDraftKey=JSON.stringify([localDate,meal,recipeId]);
 mealBaseline=JSON.stringify(mealFormValues());
 const draft=mealDrafts.get(mealDraftKey);
 if(draft)restoreMealDraft(draft);
 const dialog=byId("meal-editor");
 enterDialog({dialog,origin,canClose:()=>{
  if(state.savingMeal)return false;
  preserveMealDraft();
  return true;
 }});
 dialog.showModal();
 byId("meal-editor-title").focus({preventScroll:true});
}
function loadMealEditor(){
 const entry=mealFor(state.plan.entries,state.editingDate,byId("meal-type").value);
 choosingMealRecipe=false;
 byId("meal-recipe-search").value="";
 byId("meal-kind").value=entry?.type||"recipe";
 byId("meal-recipe").value=entry?.recipeId||"";
 renderMealRecipeOptions();
 let need;
 try{need=householdNeed(state.household,state.recipeShares[entry?.recipeId]||{})}catch{need=state.recipes[entry?.recipeId]?.baseServings||""}
 byId("meal-servings").value=entry?.cookedServings??entry?.servings??need;
 byId("meal-consumed").value=entry?.consumedServings===null?"":entry?.consumedServings??need;
 byId("meal-advanced").open=entry?.consumedServings===null;
 reflectMealPortions();
 byId("meal-leftover-portions").value=entry?.portions??need;
 byId("meal-leftover-source-meal").value=entry?.sourceKey?.split("|")[1]||"";

 byId("meal-manual").value=entry?.type==="manual"?entry.title:"";
 byId("meal-leftover-source").value=entry?.type==="leftover"?(entry.sourceKey?.split("|")[0]||entry.sourceDate||""):addDays(state.editingDate,-1);
 byId("meal-remove").disabled=!entry;
 byId("meal-editor-error").hidden=true;
 byId("meal-reload").hidden=true;
 updateMealEditorFields();
}
function renderMealRecipeOptions(){
 const query=byId("meal-recipe-search").value.trim().toLocaleLowerCase("de-CH");
 const selected=byId("meal-recipe").value;
 const current=state.archiveEntries.find(item=>item.id===selected);
 const showSearch=!current||choosingMealRecipe;
 byId("meal-recipe-summary").hidden=!current;
 byId("meal-recipe-selected").textContent=current?.title||"";
 const changeLabel=showSearch?"Rezeptwechsel abbrechen":"Rezept wechseln";
 byId("meal-recipe-change").setAttribute("aria-label",changeLabel);
 byId("meal-recipe-change").title=changeLabel;
 byId("meal-recipe-change").setAttribute("aria-expanded",String(showSearch));
 byId("meal-recipe-search-panel").hidden=!showSearch;
 if(!showSearch)return;
 if(query!==recipeChoiceQuery){recipeChoiceLimit=8;recipeChoiceQuery=query;}
 const matching=state.archiveEntries.filter(item=>item.title.toLocaleLowerCase("de-CH").includes(query));
 const visible=matching.slice(0,recipeChoiceLimit);
 byId("meal-recipes-more").hidden=visible.length>=matching.length;
 byId("meal-recipe-count").textContent=matching.length?visible.length+" von "+matching.length+" Rezepten":"";
 byId("meal-recipe-options").innerHTML=matching.length?visible.map(item=>
  '<button type="button" aria-pressed="'+(item.id===selected)+'" data-pick-recipe="'+escapeHtml(item.id)+'">'+
  searchThumbnail(item)+'<span class="recipe-choice-label"><strong>'+escapeHtml(item.title)+'</strong>'+
  (item.minutes?'<small>'+item.minutes+' Min.</small>':'')+'</span>'+
  '<span class="recipe-choice-check" aria-hidden="true">'+icon('selected')+'</span></button>').join(""):'<p>Keine Rezepte gefunden</p>';
}
// Presentation adapters only: all writes still pass through updateMeal.
function portionNote(){
 const recipe=state.recipes[byId("meal-recipe").value];
 byId("meal-portion-note").textContent=state.household?"Vorschlag gemäss deinen Haushaltseinstellungen. Du kannst die Menge anpassen.":recipe?"Kein Haushalt erfasst. Vorschlag: "+recipe.baseServings+" Portionen gemäss Rezept. Erfasse deinen Haushalt in den Einstellungen.":"Wähle ein Rezept oder erfasse deinen Haushalt in den Einstellungen.";
}
function suggestMealPortions(){
 const id=byId("meal-recipe").value;
 let need;try{need=householdNeed(state.household,state.recipeShares[id]||{})}catch{need=state.recipes[id]?.baseServings??""}
 byId("meal-consumed").value=need;byId("meal-servings").value=need;reflectMealPortions();
}
function reflectMealPortions(){
 const consumed=parseDecimal(byId("meal-consumed").value),cooked=parseDecimal(byId("meal-servings").value);
 byId("meal-need").value=decimalText(consumed);
 const extra=Number.isFinite(consumed)&&Number.isFinite(cooked)?Math.max(0,cooked-consumed):0;
 byId("meal-extra").value=decimalText(extra);byId("meal-extra-enabled").checked=extra>0;
 byId("meal-extra-line").hidden=extra<=0;
 byId("meal-total").textContent=Number.isFinite(cooked)?"Kochmenge: "+decimalText(cooked)+" Portionen":"Bitte gib die Portionszahl ein";portionNote();
 refreshMealStepper();
}
function syncMealPortions(){
 const need=parseDecimal(byId("meal-need").value),enabled=byId("meal-extra-enabled").checked;
 const extra=enabled?parseDecimal(byId("meal-extra").value):0;
 byId("meal-extra-line").hidden=!enabled;
 byId("meal-consumed").value=decimalText(need);
 const valid=Number.isFinite(need)&&Number.isFinite(extra)&&need>0&&extra>=0;
 byId("meal-servings").value=valid?decimalText(need+extra):"";
 byId("meal-total").textContent=valid?"Kochmenge: "+decimalText(need+extra)+" Portionen":"Bitte gib eine gültige Portionszahl ein";
 refreshMealStepper();
}
function renderSourceChoices(){
 const target=mealKey(state.editingDate,byId("meal-type").value),plan=structuredClone(state.plan);
 delete plan.entries[target]; // Editing a reservation must release its own portions for the picker.
 const {balances,issues}=assessPlan(plan,state.recipes);
 const order=k=>k.slice(0,10)+(k.endsWith("|lunch")?"0":"1");
 const selected=byId("meal-leftover-source").value+"|"+byId("meal-leftover-source-meal").value;
 const sources=Object.entries(balances).filter(([key,b])=>order(key)<order(target)&&b.available>0&&!issues.some(i=>i.key===key));
 byId("meal-source-choice").innerHTML='<option value="">Resten auswählen</option>'+sources.map(([key,b])=>'<option value="'+escapeHtml(key)+'">'+escapeHtml(mealKeyLabel(key)+' · '+state.recipes[plan.entries[key].recipeId].title+' · '+b.available+' frei')+'</option>').join('');
 byId("meal-source-choice").value=sources.some(([key])=>key===selected)?selected:"";
}
function focusRecipeStart(){
 const dialog=byId("recipe-dialog"),scroll=dialog.querySelector(".dialog-scroll");
 const view=navigation.top();
 dialog.focus({preventScroll:true});
 scroll.scrollTop=0;
 // Safari can restore a previous scroll offset during the modal's opening frame.
 requestAnimationFrame(()=>{if(dialog.open&&navigation.top()===view)scroll.scrollTop=0});
}
function setCookingMode(active){
 byId("recipe-dialog").classList.toggle("is-cooking",active);
 byId("cooking-exit").hidden=!active;
 byId("dialog-close").hidden=active;
 byId("dialog-favourite").hidden=active;
 setRecipeActionMenu(false);
 if(active){
  byId("dialog-ingredients-section").open=false;
  focusRecipeStart();
 }
}
function startCooking(){
 const scroll=byId("recipe-dialog").querySelector(".dialog-scroll");
 const offset=scroll.scrollTop;
 const ingredients=byId("dialog-ingredients-section"),ingredientsOpen=ingredients.open;
 navigation.open({name:"cooking",page:true,close:restore=>{
  setCookingMode(false);
  ingredients.open=ingredientsOpen;
  if(restore){
   scroll.scrollTop=offset;
   byId("jump-to-ingredients").focus({preventScroll:true});
  }
 }});
 setCookingMode(true);
}
function renderMealBalance(){
 const kind=byId("meal-kind").value;
 const leftover=kind==="leftover";
 const output=byId(leftover?"meal-balance":"recipe-balance");
 byId("meal-balance").hidden=!leftover;
 if(kind!=="recipe"&&!leftover)return;
 let key;
 try{
  key=leftover?mealKey(byId("meal-leftover-source").value,byId("meal-leftover-source-meal").value):
   mealKey(state.editingDate,byId("meal-type").value);
 }catch{
  output.textContent=leftover?"Wähle das Datum und die Mahlzeit, von der die Resten stammen.":"";
  return;
 }
 const balance=assessPlan(state.plan,state.recipes).balances[key];
 output.textContent=balance?"Gekocht: "+balance.cooked+" · Verzehrt: "+(balance.consumed??"bitte klären")+" · Reserviert: "+balance.reserved+" · Verfügbar: "+(balance.available??"bitte klären"):
  leftover?"Für diese Restenquelle ist keine Kochmenge erfasst.":"";
}
function updateMealEditorFields(){
 const kind=byId("meal-kind").value;
 byId("meal-recipe-line").hidden=kind!=="recipe";
 byId("meal-servings-line").hidden=kind!=="recipe";
 byId("meal-consumed-line").hidden=kind!=="recipe";
 byId("meal-simple-portions").hidden=kind!=="recipe";
 byId("meal-advanced").hidden=kind!=="recipe";
 byId("meal-source-choice-line").hidden=kind!=="leftover";
 byId("meal-source-advanced").hidden=kind!=="leftover";
 renderSourceChoices();
 byId("meal-consumed").disabled=kind!=="recipe";
 byId("meal-servings").disabled=kind!=="recipe";
 byId("meal-leftover-details").hidden=kind!=="leftover";
 byId("meal-manual-line").hidden=kind!=="manual";
 byId("meal-leftover-line").hidden=kind!=="leftover";
 byId("meal-leftover-tip").hidden=kind!=="leftover";
 renderMealBalance();
}
async function saveMealEditor(event){
 event.preventDefault();
 const date=byId("meal-date").value,meal=byId("meal-type").value;
 state.editingDate=date;
 const kind=byId("meal-kind").value;
 if(state.savingMeal)return;
 state.savingMeal=true;
 const epoch=sessionEpoch;
 const enableForm=disableFormWhileSaving(byId("meal-form"));
 const previousPlan=state.plan;
 try{
  const key=mealKey(date,meal);
  if(kind==="none")state.plan=updateMeal(state.plan,key,null,state.recipes);
  else{
   let entry;
   if(kind==="recipe"&&!state.recipes[byId("meal-recipe").value])throw Error("Bitte wähle ein gültiges Rezept.");
   if(kind==="recipe"&&(!Number.isFinite(parseDecimal(byId("meal-servings").value))||!Number.isFinite(parseDecimal(byId("meal-consumed").value))))throw Error("Bitte gib eine gültige Portionszahl ein. Punkt und Komma sind möglich.");
   if(kind==="recipe")entry={type:"recipe",recipeId:byId("meal-recipe").value,cookedServings:parseDecimal(byId("meal-servings").value),consumedServings:parseDecimal(byId("meal-consumed").value)};
   if(kind==="manual")entry={type:"manual",title:byId("meal-manual").value.trim()};
   if(kind==="leftover"){
    const sourceDate=byId("meal-leftover-source").value;
    entry={type:"leftover",sourceKey:mealKey(sourceDate,byId("meal-leftover-source-meal").value),portions:parseDecimal(byId("meal-leftover-portions").value)};
   }
   state.plan=updateMeal(state.plan,key,entry,state.recipes);
  }
  await persistPlan(key);
  if(epoch!==sessionEpoch)return;
  mealDrafts.delete(mealDraftKey);
  navigation.discard("meal-editor");
 }catch(err){
  if(epoch!==sessionEpoch)return;
  state.plan=previousPlan;
  byId("meal-editor-error").hidden=false;
  byId("meal-editor-error").textContent=err.message;
  byId("meal-reload").hidden=!cloudEnabled;
  byId("meal-editor-error").scrollIntoView({block:"nearest"});
 }finally{state.savingMeal=false;enableForm()}
}
const createShoppingExport=(householdId,items,requestId)=>account.createShoppingExport(householdId,items,requestId);
const weekBringTransfer=bindBringTransfer({prepare:byId("shopping-prepare"),open:byId("shopping-open"),
 status:byId("shopping-status"),create:createShoppingExport});
const recipeBringTransfer=bindBringTransfer({prepare:byId("recipe-bring-prepare"),open:byId("recipe-bring-open"),
 status:byId("recipe-bring-status"),create:createShoppingExport});
const shoppingExportAvailable=()=>Boolean(account?.shoppingExportEnabled&&state.householdId&&!state.planBlocked);
function exportSelection(scope,items){
 return {key:JSON.stringify([sessionEpoch,state.householdId,scope,items]),householdId:state.householdId,items};
}
let shoppingRangeValid=true, fallbackScope, fallbackMarkup, fallbackRows=[];
const fallbackSteps=new Map();
function changeShoppingRange(from,to){
 const error=byId("shopping-window-error");
 try{
  datesBetween(from,to);
  state.shopping={from,to};
  save("wachochemer:shoppingRange",state.shopping);
  shoppingRangeValid=true;
  error.hidden=true;
  for(const id of ["shopping-from","shopping-to"])byId(id).removeAttribute("aria-invalid");
 }catch(err){
  shoppingRangeValid=false;
  error.hidden=false;
  error.textContent=err.message;
  for(const id of ["shopping-from","shopping-to"])byId(id).setAttribute("aria-invalid","true");
 }
 renderShopping();
}
function transferManifest(){
 return buildTransferManifest(state.plan,state.recipes,state.shopping.from,state.shopping.to,{
  includeOptional:true,extras:state.extras,publicRecipeUrl:recipeImportUrl
 });
}
function openBringWeek(event){
 const days=weekDays();
 byId("shopping-extra-status").textContent="";
 changeShoppingRange(localISO(days[0].date),localISO(days[6].date));
 openTabPage("shopping",event.currentTarget);
}
function shoppingQuantity(row){
 if(row.unit==="unspecified")return "Ohne Mengenangabe";
 if(row.quantity===null)return "Nach Geschmack";
 return decimalText(row.quantity)+(row.quantityMax!=null?'–'+decimalText(row.quantityMax):'')+
  (unitLabels[row.unit]?" "+unitLabels[row.unit]:"");
}
function renderShoppingItems(items,extras){
 const ingredients=rows=>rows.length?'<ul>'+rows.map(row=>
  '<li class="shopping-row"><span class="shopping-name">'+escapeHtml(row.name)+
  '</span><span class="shopping-amount">'+escapeHtml(shoppingQuantity(row))+'</span></li>').join("")+'</ul>':"";
 const required=ingredients(items.filter(row=>!row.optional)),optional=ingredients(items.filter(row=>row.optional));
 const additional=extras.map(row=>'<li class="shopping-row"><span class="shopping-name">'+escapeHtml(row.title)+'</span>'+
  '<button type="button" class="remove-extra" data-remove-extra="'+escapeHtml(row.id)+'" aria-label="'+escapeHtml(row.title)+' entfernen">'+icon('close')+'</button></li>').join("");
 byId("shopping-items").innerHTML=required+
  (optional?'<section class="shopping-group"><h3>Optional</h3>'+optional+'</section>':'')+
  (!items.length?'<p>Für diesen Zeitraum sind keine Rezeptzutaten eingeplant.</p>':'')+
  (additional?'<section class="shopping-group"><h3>Zusatzartikel</h3><ul>'+additional+'</ul></section>':'');
}
function fallbackKey(row){
 return JSON.stringify([row.mealKey,row.recipeId,row.cookedServings,row.officialImport?.importUrl,
  state.recipes[row.recipeId]?.ingredients]);
}
function renderShoppingFallback(rows,scope){
 if(fallbackScope!==scope){fallbackScope=scope;fallbackSteps.clear()}
 fallbackRows=rows;
 const keys=new Set(rows.map(fallbackKey));
 for(const key of fallbackSteps.keys())if(!keys.has(key))fallbackSteps.delete(key);
 const next=rows.find(row=>row.officialImport&&fallbackSteps.get(fallbackKey(row))?.status!=="confirmed");
 const markup=rows.map((row,index)=>{
  const step=fallbackSteps.get(fallbackKey(row))?.status;
  const title=escapeHtml(row.title);
  const openLabel=step?'Erneut öffnen':'In Bring! öffnen';
  const label=escapeHtml(mealKeyLabel(row.mealKey)+" · "+decimalText(row.cookedServings)+
   (row.cookedServings===1?" Portion":" Portionen"));
  const privateTransfer=shoppingExportAvailable()&&state.recipes[row.recipeId]?.householdRecipe;
  const transfer=row.officialImport?
   '<div class="shopping-step-actions"><a class="bring-action" target="_blank" rel="noopener noreferrer" data-step-open="'+index+
   '" aria-label="'+openLabel+' · '+title+'" href="'+escapeHtml(row.officialImport.importUrl)+'">'+openLabel+'</a>'+
   (step?'<button type="button" class="bring-action" data-step-confirm="'+index+'">'+
   (step==="confirmed"?'Bestätigung zurücknehmen':'Übernahme bestätigen')+'</button>':'')+'</div>':
   privateTransfer?'<p>Den Bring!-Link für dieses private Rezept erstellst du im Rezeptdetail.</p>'+
   '<button type="button" class="bring-action" data-step-recipe="'+index+'">Rezept öffnen</button>':
   '<p>Für dieses Rezept steht kein geprüfter Einzeltransfer zur Verfügung.</p>';
  const status=step==="confirmed"?' · Von dir bestätigt':step==="opened"?' · Link geöffnet':'';
  return '<li class="shopping-step"'+(row===next?' data-next-step':'')+'><h3>'+title+'</h3><p>'+label+status+'</p>'+transfer+'</li>';
 }).join("");
 if(markup!==fallbackMarkup){byId("bring-imports").innerHTML=markup;fallbackMarkup=markup}
 byId("shopping-single").hidden=!rows.length;
 byId("shopping-single-finish").hidden=Boolean(next)||!rows.some(row=>row.officialImport);
}
function renderShopping(){
 const {from,to}=state.shopping;
 if(shoppingRangeValid){
  byId("shopping-from").value=state.shopping.from;
  byId("shopping-to").value=state.shopping.to;
 }
 const dates=new Intl.DateTimeFormat("de-CH",{day:"numeric",month:"short",year:"numeric",timeZone:"UTC"});
 byId("shopping-period-label").textContent=dates.formatRange(parseDay(from),parseDay(to));
 const canPreview=!state.planBlocked&&state.archiveStatus==="ready";
 byId("shopping-layout").hidden=!shoppingRangeValid||!canPreview;
 byId("shopping-unavailable").hidden=canPreview;
 byId("shopping-unavailable").textContent="Die Zutatenübersicht ist zurzeit nicht verfügbar. Lade den Wochenplan und die Rezepte erneut.";
 if(!shoppingRangeValid||!canPreview){weekBringTransfer.select(null);return;}
 const totals=transferManifest();
 const scope=JSON.stringify([sessionEpoch,state.householdId,from,to]);
 const extras=state.extras.filter(row=>row.date>=from&&row.date<=to);
 const items=buildShoppingExportItems(totals,state.names);
 renderShoppingItems(items.slice(0,totals.items.length),extras);
 const {warnings}=totals;
 byId("bring-warnings").innerHTML=warnings.map(row=>'<li>'+escapeHtml((mealKeyLabel(row.key)||state.names[row.key]||row.key)+": "+row.message)+'</li>').join("");
 const warningsPanel=byId("shopping-warnings");
 if(warningsPanel.hidden&&warnings.length)warningsPanel.open=true;
 warningsPanel.hidden=!warnings.length;
 const available=shoppingExportAvailable();
 const hasItems=Boolean(totals.items.length||extras.length);
 byId("shopping-privacy").hidden=!hasItems||!available;
 byId("shopping-transfer-unavailable").hidden=!hasItems||available;
 byId("shopping-transfer-unavailable").textContent=totals.cooking.some(row=>row.officialImport)?
  "Der Sammeltransfer ist derzeit nicht verfügbar. Öffentliche Rezepte kannst du einzeln in Bring! öffnen.":
  "Der Sammeltransfer ist derzeit nicht verfügbar. Du kannst Artikel direkt in Bring! ergänzen.";
 byId("shopping-transfer-title").parentElement.hidden=!hasItems;
 byId("shopping-single-extras").hidden=!extras.length;
 weekBringTransfer.select(hasItems&&available?exportSelection(scope,items):null);
 renderShoppingFallback(totals.cooking,scope);
}
function bindShoppingFallback(){
 const entries=byId("bring-imports"),details=byId("shopping-single");
 entries.addEventListener("click",event=>{
  const action=event.target.closest("[data-step-open],[data-step-confirm],[data-step-recipe]");
  if(!action)return;
  const row=fallbackRows[Number(action.dataset.stepOpen??action.dataset.stepConfirm??action.dataset.stepRecipe)];
  if(row&&action.matches("[data-step-recipe]")){
   const recipe=state.archiveEntries.find(item=>item.id===row.recipeId);
   if(recipe)openRecipe({...recipe,planned:true,servings:row.cookedServings});
   return;
  }
  if(!row?.officialImport)return;
  const key=fallbackKey(row),step=fallbackSteps.get(key);
  if(action.matches("a")){
   if(event.detail>1||Date.now()-(step?.openedAt??-Infinity)<800){event.preventDefault();return;}
   const scope=fallbackScope;
   fallbackSteps.set(key,{status:step?.status??"opened",openedAt:Date.now()});
   setTimeout(()=>{
    if(scope!==fallbackScope)return;
    const hadFocus=document.activeElement===action;
    renderShoppingFallback(fallbackRows,scope);
    if(hadFocus)entries.querySelector('[data-step-confirm="'+action.dataset.stepOpen+'"]')?.focus();
   },0);
   return;
  }
  if(!step)return;
  const confirming=step.status!=="confirmed";
  fallbackSteps.set(key,{...step,status:confirming?"confirmed":"opened"});
  renderShoppingFallback(fallbackRows,fallbackScope);
  if(confirming){(entries.querySelector("[data-next-step] a")||byId("shopping-single-finish")).focus();}
  else entries.querySelector('[data-step-confirm="'+action.dataset.stepConfirm+'"]')?.focus();
 });
 byId("shopping-single-finish").addEventListener("click",()=>{
  fallbackSteps.clear();
  renderShoppingFallback(fallbackRows,fallbackScope);
  details.open=false;
  details.querySelector("summary").focus();
 });
}
let shoppingExtraPending=false;
async function updateShoppingExtras(extras){
 if(shoppingExtraPending)return false;
 const epoch=sessionEpoch,status=byId("shopping-extra-status");
 shoppingExtraPending=true;
 status.textContent="";
 try{
  if(cloudEnabled)await saveSharedSettings({extras});
  else{state.extras=extras;save("wachochemer:shoppingExtras",extras)}
  if(epoch!==sessionEpoch)return false;
  renderShopping();
  return true;
 }catch(err){
  if(epoch===sessionEpoch)status.textContent=err.message;
  return false;
 }finally{shoppingExtraPending=false;}
}
function currentServings(recipe){
 if(state.recipeViewServings!==null)return state.recipeViewServings;
 if(state.plannedServings!==null)return state.plannedServings;
 const value=Number(state.servings[recipe.id]);
 return Number.isFinite(value)&&value>0&&value<=1000?value:recipe.baseServings;
}
function renderRecipePrint(){
 const recipe=state.recipes[state.activeRecipeId];
 if(!byId("recipe-dialog").open||!recipe){
  byId("recipe-print").hidden=true;
  return false;
 }
 const count=currentServings(recipe);
 byId("recipe-print-title").textContent=recipe.title;
 byId("recipe-print-portions").textContent=decimalText(count)+" "+(count===1?"Portion":"Portionen");
 byId("recipe-print-ingredients").innerHTML=recipe.ingredients.map(row=>"<li>"+escapeHtml(formatIngredient(row,count/recipe.baseServings))+"</li>").join("");
 byId("recipe-print-instructions").innerHTML=(recipe.instructions?.["de-CH"]||[]).map(step=>"<li>"+escapeHtml(step)+"</li>").join("");
 byId("recipe-print").hidden=false;
 return true;
}
function renderRecipeBring(recipe,count){
 const source=recipeImportUrl(recipe),link=byId("dialog-bring-link"),notice=byId("dialog-bring-notice");
 const enabled=recipe.householdRecipe&&shoppingExportAvailable();
 link.hidden=!source;
 byId("dialog-bring-web").hidden=Boolean(source)||enabled;
 if(source){
  link.href=prepareRecipeImport(recipe,count,source).importUrl;
  notice.textContent="Bring! liest die Zutaten des öffentlichen Rezepts für die gewählte Portionszahl. Bestätige die Auswahl dort.";
 }else{
  link.removeAttribute("href");
  notice.textContent=enabled?"Beim Öffnen des Links werden die Zutaten für die gewählte Portionszahl an Bring! übermittelt. Bestätige die Auswahl dort.":
   "Für dieses Rezept ist derzeit kein Bring!-Transfer verfügbar. Du kannst die Zutaten direkt in Bring! ergänzen.";
 }
 let selection=null;
 if(enabled){
  const day=localToday(),key=mealKey(day,"dinner");
  const plan={version:2,entries:{[key]:{type:"recipe",recipeId:recipe.id,cookedServings:count,consumedServings:count}}};
  const totals=buildTransferManifest(plan,{[recipe.id]:recipe},day,day,{includeOptional:true});
  const items=buildShoppingExportItems(totals,state.names);
  if(items.length)selection=exportSelection([recipe.id,count],items);
  else notice.textContent="Für dieses Rezept sind keine übertragbaren Zutaten verfügbar.";
 }
 recipeBringTransfer.select(selection);
}
function renderPortions(recipe){
 const count=currentServings(recipe),factor=count/recipe.baseServings;
 renderNutrition(byId("dialog-nutrition"),recipe.nutrition,count);
 refreshRecipeStepper();
 renderRecipeMeta(recipe.totalMinutes??((recipe.prepMinutes||0)+(recipe.cookMinutes||0)), count, recipe.activeMinutes);
 byId("portion-session-note").hidden=state.plannedServings===null||count===state.plannedServings;
 renderRecipeBring(recipe,count);
 const list=byId("dialog-ingredients");
 const checked=new Set([...list.querySelectorAll('input:checked')].map(el=>Number(el.dataset.index)));
 list.innerHTML=recipe.ingredients.map((row,i)=>'<li class="'+(checked.has(i)?'done':'')+'"><input type="checkbox" data-index="'+i+'" aria-label="'+escapeHtml(formatIngredient(row,factor))+'" id="ingredient-check-'+i+'"'+(checked.has(i)?' checked':'')+'><label for="ingredient-check-'+i+'">'+escapeHtml(formatIngredient(row,factor))+'</label></li>').join("");
 list.querySelectorAll('input').forEach(input=>input.addEventListener("change",()=>input.parentElement.classList.toggle("done",input.checked)));
}
function adjustPortions(next){
 const id=state.activeRecipeId,recipe=state.recipes[id];
 if(!recipe)return;
 state.recipeViewServings=next;
 if(state.plannedServings===null){
  state.servings[id]=next;
  save("wachochemer:recipeServings",state.servings);
 }
 renderPortions(recipe);
}
function renderRecipeMeta(minutes,count,activeMinutes){
 byId("dialog-meta").innerHTML='<span>'+icon('duration')+minutes+' Min.</span>'+
  (activeMinutes!=null?'<span>'+activeMinutes+' Min. aktiv</span>':'')+
  '<span>'+icon('portions')+count+' '+(count===1?'Portion':'Portionen')+'</span>';
}
function renderFavorite(id){
 const button=byId("dialog-favourite"),selected=state.favorites.has(id);
 button.setAttribute("aria-pressed",String(selected));
 button.innerHTML=icon(selected?'favorite-selected':'favorite');
}
let recipeDeleteRequest;
function availableRecipeActions(){
 return [...byId("recipe-action-menu").querySelectorAll('[role="menuitem"]:not([hidden]):not(:disabled)')];
}
function setRecipeActionMenu(open,{last=false,returnFocus=false}={}){
 const more=byId("recipe-more");
 byId("recipe-action-menu").hidden=!open;
 more.setAttribute("aria-expanded",String(open));
 if(open){
  const actions=availableRecipeActions();
  (last?actions.at(-1):actions[0])?.focus({preventScroll:true});
 }else if(returnFocus){
  more.focus({preventScroll:true});
 }
}
function bindRecipeActionMenu(){
 const menu=byId("recipe-action-menu"),more=byId("recipe-more"),detail=byId("recipe-dialog");
 const group=byId("recipe-more-actions");
 more.addEventListener("click",()=>setRecipeActionMenu(menu.hidden,{returnFocus:true}));
 more.addEventListener("keydown",event=>{
  if(event.key==="ArrowDown"||event.key==="ArrowUp"){
   event.preventDefault();
   setRecipeActionMenu(true,{last:event.key==="ArrowUp"});
  }
 });
 detail.addEventListener("keydown",event=>{
  if(menu.hidden)return;
  if(event.key==="Escape"){
   event.preventDefault();
   setRecipeActionMenu(false,{returnFocus:true});
  }else if(event.key==="Tab"){
   setRecipeActionMenu(false,{returnFocus:true});
  }else if(menu.contains(event.target)&&["ArrowDown","ArrowUp","Home","End"].includes(event.key)){
   event.preventDefault();
   const actions=availableRecipeActions();
   const current=actions.indexOf(document.activeElement);
   const step=event.key==="ArrowUp"?-1:1;
   const index=event.key==="Home"?0:event.key==="End"?actions.length-1:
    (current+step+actions.length)%actions.length;
   actions[index]?.focus({preventScroll:true});
  }
 });
 // Safari can blur the menu item with no relatedTarget before dispatching a
 // second tap on the trigger. Only dismiss on confirmed outside interaction.
 document.addEventListener("focusin",event=>{
  if(!menu.hidden&&!group.contains(event.target))setRecipeActionMenu(false);
 });
 const dismissOutside=event=>{
  if(!menu.hidden&&!group.contains(event.target)){
   setRecipeActionMenu(false,{returnFocus:menu.contains(document.activeElement)});
  }
 };
 document.addEventListener("pointerdown",dismissOutside);
 document.addEventListener("click",dismissOutside);
 detail.addEventListener("close",()=>setRecipeActionMenu(false));
 byId("dialog-source").addEventListener("click",()=>setRecipeActionMenu(false,{returnFocus:true}));
}
function openRecipeDelete(row,title){
 recipeDeleteRequest={target:state.householdId,id:row.id,revision:row.revision,epoch:sessionEpoch};
 byId("recipe-delete-question").textContent="«"+title+"» endgültig aus dem Haushalt löschen?";
 byId("recipe-delete-status").textContent="";
 byId("recipe-delete-status").removeAttribute("data-error");
 byId("recipe-delete-confirm").hidden=false;
 byId("recipe-delete-reload").hidden=true;
 for(const button of byId("recipe-delete-dialog").querySelectorAll("button"))button.disabled=false;
 setRecipeActionMenu(false);
 const dialog=byId("recipe-delete-dialog");
 enterDialog({dialog,origin:byId("recipe-more"),canClose:()=>!byId("recipe-delete-cancel").disabled,
  onClose:()=>{recipeDeleteRequest=null;}});
 dialog.showModal();
 byId("recipe-delete-cancel").focus();
}
function bindRecipeDeletion(){
 const dialog=byId("recipe-delete-dialog"),cancel=byId("recipe-delete-cancel"),confirmDelete=byId("recipe-delete-confirm"),reload=byId("recipe-delete-reload"),status=byId("recipe-delete-status");
 const close=byId("recipe-delete-close");
 cancel.addEventListener("click",()=>navigation.back());
 close?.addEventListener("click",()=>navigation.back());
 dialog.addEventListener("cancel",event=>{event.preventDefault();navigation.back();});
 async function perform(action,message){
  const request=recipeDeleteRequest;
  if(!request||cancel.disabled||request.target!==state.householdId||request.epoch!==sessionEpoch)return;
  const active=()=>dialog.open&&request===recipeDeleteRequest&&request.epoch===sessionEpoch;
  cancel.disabled=confirmDelete.disabled=reload.disabled=true;
  if(close)close.disabled=true;
  status.removeAttribute("data-error");
  status.textContent=message;
  try{await action(request,active)}catch(error){
   if(!active())return;
   const conflict=error.code==="40001";
   status.setAttribute("data-error","");
   status.textContent=conflict?"Das Rezept wurde inzwischen geändert. Lade die aktuelle Version und prüfe das Rezept erneut.":error.message;
   if(conflict){confirmDelete.hidden=true;reload.hidden=false;}
  }finally{
   if(active()){
    cancel.disabled=confirmDelete.disabled=reload.disabled=false;
    if(close)close.disabled=false;
    (reload.hidden?cancel:reload).focus();
   }
  }
 }
 confirmDelete.addEventListener("click",()=>perform(async ({target,id,revision},active)=>{
  const result=await account.deleteRecipe(target,id,revision);
  if(!active())return;
  navigation.discard("recipe-dialog",false);
  finishRecipeWrite(null,result?.refreshed!==false);
  byId("recipe-search").focus();
 },"Rezept wird gelöscht …"));
 reload.addEventListener("click",()=>perform(async ({id},active)=>{
  await account.refresh();
  if(!active())return;
  const item=state.archiveEntries.find(entry=>entry.id==="haushalt-"+id);
  if(item){
   navigation.discard("recipe-delete-dialog");
   renderRecipeDetail({...item,planned:state.plannedServings!==null,servings:state.plannedServings});
   byId("recipe-more").focus({preventScroll:true});
  }else{
   navigation.discard("recipe-dialog",false);
   showTab("archive");byId("recipe-search").focus();
  }
 },"Aktuelle Version wird geladen …"));
}
function finishRecipeWrite(id,refreshed){
 navigation.discard("house-recipe-editor");
 if(byId("recipe-dialog").open)navigation.discard("recipe-dialog");
 if(state.tab!=="archive")showTab("archive");
 byId("archive-status").textContent=(id?"Rezept gespeichert.":"Rezept gelöscht.")+(refreshed?"":" Lade die Seite neu, um den aktuellen Stand zu sehen.");
}
function openRecipeEditor(row,origin){
 const dialog=byId("house-recipe-editor");
 enterDialog({dialog,origin,page:true,canClose:editor.canClose});
 editor.open(row);
}
function openRecipe(item,origin=document.activeElement){
 if(!item)return;
 const dialog=byId("recipe-dialog");
 enterDialog({dialog,origin,page:true,onClose:resetRecipeSession});
 renderRecipeDetail(item);
 dialog.showModal();
 focusRecipeStart();
}
function renderRecipeDetail(item){
 const recipe=state.recipes[item.id];
 state.activeRecipeId=item.id;
 state.plannedServings=item.planned?item.servings:null;
 state.recipeViewServings=null;
 byId("cooking-exit").hidden=true;
 byId("dialog-close").hidden=false;
 byId("dialog-favourite").hidden=false;
 byId("print-recipe").hidden=!recipe;
 const edit=byId("edit-recipe");
 const row=recipe?.householdRecipe?state.recipeRows?.find(r=>"haushalt-"+r.id===item.id):null;
 edit.hidden=!row;
 edit.onclick=row?()=>{
  setRecipeActionMenu(false,{returnFocus:true});
  openRecipeEditor(row,byId("recipe-more"));
 }:null;
 const canDelete=Boolean(row?.revision&&state.householdId);
 setRecipeActionMenu(false);
 const deleteAction=byId("recipe-delete");
 deleteAction.hidden=!canDelete;
 deleteAction.onclick=canDelete?()=>openRecipeDelete(row,recipe.title):null;
 setRecipeSourceLink(byId("dialog-source"),recipe?.source);
 byId("recipe-more-actions").hidden=availableRecipeActions().length===0;
 byId("dialog-ingredients-section").open=true;
 byId("dialog-nutrition").open=false;
 byId("recipe-dialog").classList.remove("is-cooking");
 const image=byId("dialog-image");
 const imageUrl=recipe?.image||item.image;
 byId("dialog-hero").hidden=!imageUrl;
 if(imageUrl)image.src=imageUrl;
 else image.removeAttribute("src");
 byId("dialog-category").textContent=recipe?(recipe.householdRecipe?"EIGENES REZEPT":(item.imageGenerated?"MITGELIEFERT · KI-BILD":"MITGELIEFERT")):"REZEPT NICHT VERFÜGBAR";
 byId("dialog-title").textContent=recipe?.title||item.title;
 const description=recipe?.description||item.description||"";
 byId("dialog-description").textContent=description;
 byId("dialog-description-section").hidden=!description.trim();
 renderFavorite(item.id);
 byId("dialog-favourite").dataset.id=item.id;
 byId("dialog-actions").hidden=!recipe;
 byId("dialog-unavailable").hidden=Boolean(recipe);
 byId("dialog-bring-options").hidden=true;
 byId("dialog-bring").setAttribute("aria-expanded","false");
 byId("plan-recipe").hidden=item.planned;
 if(recipe){
  byId("dialog-portion-picker").hidden=false;
  byId("ingredients-summary").textContent="Zutaten ("+recipe.ingredients.length+")";
  byId("dialog-ingredients").innerHTML="";
  renderPortions(recipe);
  const steps=recipe.instructions?.["de-CH"]||[];
  byId("dialog-instructions").innerHTML=steps.map(step=>'<li>'+escapeHtml(step)+'</li>').join("");
  byId("dialog-ingredients-section").hidden=false;
  byId("dialog-instructions-section").hidden=false;
 }else{
  byId("dialog-portion-picker").hidden=true;
  byId("portion-session-note").hidden=true;
  renderRecipeMeta(item.minutes,3);
  byId("dialog-unavailable").textContent=item.real
   ?"Dieses Rezept ist zurzeit nicht verfügbar. Bitte lade die Seite neu."
   :"Das vollständige Rezept fehlt noch im Kochbuch.";
  byId("dialog-ingredients-section").hidden=true;
  byId("dialog-nutrition").hidden=true;
  byId("dialog-instructions-section").hidden=true;
 }
}
function resetRecipeSession(){
 setRecipeActionMenu(false);
 recipeBringTransfer.select(null);
 byId("recipe-print").hidden=true;
 state.activeRecipeId=null;
 state.recipeViewServings=null;
 state.plannedServings=null;
}
async function fetchJson(path){
 const response=await fetch(path,{cache:"no-store"});
 if(!response.ok)throw new Error(path+" returned "+response.status);
 return response.json();
}
function setRecipeCatalog(rows){
 const recipes=[...publicRecipes],names={...publicNames};
 for(const row of rows){
  const custom=householdRecipe(row,publicNames);
  recipes.push(custom.recipe);Object.assign(names,custom.names);
 }
 state.names=names;
 state.recipes=Object.fromEntries(recipes.map(recipe=>[recipe.id,recipe]));
 state.archiveEntries=archiveEntries(recipes,archiveImages).map(item=>({...item,...imageFor(item.id),image:item.image||imageFor(item.id).image}));
}
async function loadRecipes(){
 try{
  const {catalog,recipes}=await fetchArchiveData(fetchJson);
  publicNames=Object.fromEntries(catalog.ingredients.map(x=>[x.id,x.names["de-CH"]]));
  publicRecipes=recipes;setRecipeCatalog([]);
  state.archiveStatus="ready";
  const loaded=cloudEnabled?{plan:{version:2,entries:{}},error:null}:loadPlan(localStorage);
  state.planBlocked=cloudEnabled||!!loaded.error;
  if(loaded.plan)state.plan=loaded.plan;
  updatePlanNotice(loaded.error);
  byId("plan-restore").hidden=!loaded.error;

  }catch(err){
  console.warn("Could not load canonical recipe data",err);
  state.archiveStatus="error";
  state.archiveEntries=[];
  state.recipes={};
  state.names={};
 }
 renderPlanner();
 if(state.tab==="shopping")renderShopping();
 if(state.tab==="archive")renderArchive();
}

function lockSharedPlan(){
 sessionEpoch++;
 state.recipeRows=[];setRecipeCatalog([]);
 byId("new-house-recipe").hidden=true;
 byId("recipe-grid").replaceChildren();
 state.planBlocked=true;state.plan={version:2,entries:{}};state.revisions={};
 state.householdId=null;
 state.household=null;state.recipeShares={};state.extras=[];
 householdDirty=false;settingsRevision=null;
 navigation.reset();
 mealDrafts.clear();
 for(const dialog of document.querySelectorAll("dialog[open]"))dialog.close();
 for(const input of byId("household-form").querySelectorAll("input"))input.value="";
 byId("household-total").textContent="";byId("household-status").textContent="";
 byId("shopping-items").replaceChildren();
 byId("bring-warnings").replaceChildren();
 byId("shopping-extra").value="";
 byId("shopping-extra-status").textContent="";
 renderShoppingFallback([],null);
 weekBringTransfer.select(null);
 recipeBringTransfer.select(null);
 if(state.tab==="shopping")renderShopping();
 renderPlanner();
}
function applySharedSnapshot(snapshot){
 Object.assign(state,snapshot);
 setRecipeCatalog(snapshot.recipeRows);
 byId("new-house-recipe").hidden=false;
 if(state.tab==="archive")renderArchive();
 state.planBlocked=false;
 if(!householdDirty){
  byId("household-form").dispatchEvent(new Event("household-refresh"));
  settingsRevision=state.householdRevision;
 }
 renderPlanner();updatePlanNotice();
 if(state.tab==="shopping")renderShopping();
}
async function saveSharedSettings(changes,revision=state.householdRevision){
 const household={...state.household,...changes.household};
 await account.saveSettings({...household,recipeShares:changes.recipeShares??state.recipeShares,extras:changes.extras??state.extras},revision);
}
async function importLocalPlan(shared){
 const loaded=loadPlan(localStorage);
 if(loaded.error)throw Error(loaded.error);
 const issues=assessPlan(loaded.plan,state.recipes).issues;
 if(issues.length)throw Error("Prüfe vor dem Import die offenen Angaben zu Portionen und Resten im lokalen Plan.");
 if(!Object.keys(loaded.plan.entries).length)throw Error("Auf diesem Gerät ist kein lokaler Plan vorhanden.");
 const key="wachochemer:import:"+shared.id;
 let id=localStorage.getItem(key);
 if(!id){id=crypto.randomUUID();localStorage.setItem(key,id)}
 await shared.importPlan(loaded.plan.entries,id);
}

function bindHouseholdForm(){
 const form=byId("household-form"),total=byId("household-total"),status=byId("household-status");
 const groups=["adults","children","babies"];
 const countInput=group=>byId("household-"+group);
 const shareInput=group=>byId("household-"+group+"Share");
 const steppers=[];
 const portionLabel=need=>new Intl.NumberFormat("de-CH",{maximumFractionDigits:12,useGrouping:false}).format(need)+(need===1?" Portion":" Portionen")+" pro Mahlzeit";
 function readForm(){
  const profile={};
  for(const group of groups){
   profile[group]=countInput(group).valueAsNumber;
   profile[group+"Share"]=parseDecimal(shareInput(group).value);
  }
  return profile;
 }
 function showTotal(){
  for(const refresh of steppers)refresh();
  try{total.textContent=portionLabel(householdNeed(readForm()))}
  catch{total.textContent="Bitte gib die Personenzahl und die Portionen an."}
 }
 function onEdit(){
  if(!householdDirty)settingsRevision=state.householdRevision;
  householdDirty=true;status.textContent="";showTotal();
 }
 function fillProfile(){
  for(const group of groups){
   countInput(group).value=state.household?.[group]??0;
   const defaultShare=group==="adults"||(!state.household&&group==="children")?1:0;
   shareInput(group).value=state.household?.[group+"Share"]??defaultShare;
  }
  showTotal();
 }
 form.addEventListener("household-refresh",fillProfile);
 for(const group of groups){
  const share=shareInput(group),count=countInput(group);
  share.addEventListener("blur",()=>{
   const value=parseDecimal(share.value);
   if(Number.isFinite(value))share.value=decimalText(value);
  });
  const [minus,plus]=form.querySelectorAll('[data-count="'+group+'"]');
  steppers.push(bindStepper({minus,plus,value:()=>Math.trunc(count.valueAsNumber||0),min:0,max:100,step:1,
   change:next=>{count.value=next;onEdit();}}));
 }
 form.addEventListener("input",onEdit);
 form.addEventListener("submit",async event=>{
  event.preventDefault();
  if(form.getAttribute("aria-busy")==="true")return;
  const enableForm=disableFormWhileSaving(form);
  const epoch=sessionEpoch;
  try{
   const profile=readForm();
   householdNeed(profile);
   if(cloudEnabled)await saveSharedSettings({household:profile},settingsRevision??state.householdRevision);
   else if(!save("wachochemer:household",profile))throw Error("Speichern fehlgeschlagen.");
   if(epoch!==sessionEpoch)return;
   householdDirty=false;
   state.household={...state.household,...profile};
   settingsRevision=state.householdRevision;
   status.textContent="Gespeichert.";
   byId("household-reload").hidden=true;
  }catch(err){if(epoch===sessionEpoch){status.textContent=err.message;if(err.code==="40001")byId("household-reload").hidden=false}}
  finally{enableForm()}
 });
 fillProfile();
}
function closeSettingsAllowed(){
 const form=byId("household-form");
 if(form.getAttribute("aria-busy")==="true")return false;
 if(!householdDirty)return true;
 if(!confirm("Ungespeicherte Änderungen am Haushalt verwerfen?"))return false;
 householdDirty=false;
 form.dispatchEvent(new Event("household-refresh"));
 byId("household-status").textContent="";
 return true;
}
function init(){
 document.addEventListener("error",event=>{
  const image=event.target;
  if(image.id==="dialog-image"){
   byId("dialog-hero").hidden=true;
  }else if(image.matches?.("img.suggestion-thumb, .archive-card img, .day-card img, .day-select img")){
   const placeholder=document.createElement("span");
   placeholder.className=image.classList.contains("suggestion-thumb")?"suggestion-thumb suggestion-placeholder":
    image.closest(".archive-card")?"archive-image-placeholder":"planner-placeholder";
   placeholder.setAttribute("aria-hidden","true");
   image.replaceWith(placeholder);
  }
 },true);
 editor=recipeEditor({account:()=>account,household:()=>state.householdId,
  findRow:id=>state.recipeRows?.find(r=>r.id===id),
  householdRows:()=>state.recipeRows??[],
  onBack:()=>navigation.back(),
  onSaved:finishRecipeWrite});
 document.addEventListener("close",event=>{
  const dialog=event.target;
  if(!dialog.open&&navigation.top()===dialog.id)navigation.discard(dialog.id);
 },true);
 bindRecipeActionMenu();
 bindRecipeDeletion();
 byId("new-house-recipe").onclick=event=>openRecipeEditor(null,event.currentTarget);
 byId("plan-status").addEventListener("click",event=>{
  const button=event.target.closest("[data-review-key]");
  if(!button)return;
  const [date,meal]=button.dataset.reviewKey.split("|");
  openMealEditor(date,meal,null,button);
 });
 for(const id of ["meal-need","meal-extra","meal-servings","meal-consumed","meal-leftover-portions","recipe-child-share"]){
  byId(id).addEventListener("blur",()=>{
   const value=parseDecimal(byId(id).value);
   if(Number.isFinite(value))byId(id).value=decimalText(value);
  });
 }
 for(const id of ["meal-need","meal-extra","meal-extra-enabled"])byId(id).addEventListener("input",syncMealPortions);
 for(const id of ["meal-servings","meal-consumed"])byId(id).addEventListener("input",reflectMealPortions);
 refreshMealStepper=bindStepper({minus:byId("meal-minus"),plus:byId("meal-plus"),
  value:()=>parseDecimal(byId("meal-need").value)||0,min:0,max:1000,step:0.5,
  change:next=>{byId("meal-need").value=decimalText(next);syncMealPortions();}});
 byId("meal-source-choice").addEventListener("change",e=>{const [date,meal]=e.target.value.split("|");byId("meal-leftover-source").value=date||"";byId("meal-leftover-source-meal").value=meal||"";renderMealBalance()});
 byId("meal-date").addEventListener("change",()=>{if(byId("meal-date").value){state.editingDate=byId("meal-date").value;renderSourceChoices()}});
 byId("cooking-exit").addEventListener("click",()=>navigation.back());
 for(const id of ["meal-leftover-source","meal-leftover-source-meal"])byId(id).addEventListener("change",renderMealBalance);
 bindShoppingFallback();
 byId("plan-restore").addEventListener("click",async()=>{
  if(cloudEnabled)return;
  try{state.plan=restorePlan(localStorage);state.planBlocked=false;await persistPlan();byId("plan-restore").hidden=true}
  catch(err){updatePlanNotice(err.message)}
 });
 bindHouseholdForm();
 byId("household-reload").hidden=true;
 byId("household-reload").addEventListener("click",async()=>{
  if(householdDirty&&!confirm("Ungespeicherte Einstellungen verwerfen und den aktuellen Stand laden?"))return;
  householdDirty=false;
  try{await account.refresh();byId("household-status").textContent="Aktueller Stand geladen.";byId("household-reload").hidden=true}
  catch(err){byId("household-status").textContent=err.message}
 });
 byId("meal-reload").addEventListener("click",async()=>{
  if(!confirm("Diesen Entwurf verwerfen und den aktuellen Stand laden?"))return;
  try{
   await account.refresh();state.editorRevisions={...state.revisions};loadMealEditor();
   mealDrafts.delete(mealDraftKey);mealBaseline=JSON.stringify(mealFormValues());
  }
  catch(err){byId("meal-editor-error").textContent=err.message}
 });
 byId("recipe-share-save").addEventListener("click",async()=>{
  const epoch=sessionEpoch;
  try{
   const id=byId("meal-recipe").value;if(!state.recipes[id])throw Error("Wähle zuerst ein Rezept.");
   const share=parseDecimal(byId("recipe-child-share").value);portion(share,true);
   const next={...state.recipeShares,[id]:{childrenShare:share}};
   if(cloudEnabled)await saveSharedSettings({recipeShares:next});
   else if(!save("wachochemer:recipeShares",next))throw Error("Speichern fehlgeschlagen.");
   if(epoch!==sessionEpoch)return;
   state.recipeShares=next;
   const need=householdNeed(state.household,next[id]);byId("meal-consumed").value=need;byId("meal-servings").value=need;reflectMealPortions();
  }catch(err){if(epoch===sessionEpoch){byId("meal-editor-error").hidden=false;byId("meal-editor-error").textContent=err.message}}
 });

 const days=weekDays();
 const now=new Date();
 const match=days.findIndex(x=>x.date.toDateString()===now.toDateString());
 state.current=match>=0?match:0;
 document.querySelectorAll("button[data-tab]").forEach(btn=>btn.addEventListener("click",()=>{
  const tab=btn.dataset.tab;
  if(tab==="settings"){
   if(!navigation.top())openTabPage(tab,btn,closeSettingsAllowed);
   return;
  }
  if(navigation.top() && ["settings","shopping"].includes(navigation.top())&&!navigation.back())return;
  if(!navigation.top())showTab(tab);
 }));
 byId("week-prev").addEventListener("click",()=>setWeekOffset(-1));
 byId("week-next").addEventListener("click",()=>setWeekOffset(1));
 byId("plan-next-week").addEventListener("click",()=>{
  state.weekOffset++;state.current=0;
  selectPlannerView("week");
 });
 byId("screen-week").addEventListener("click",event=>{
  const day=event.target.closest("[data-day]"),edit=event.target.closest("[data-edit-day]"),view=event.target.closest("button[data-view]");
  if(day&&Date.now()-lastWeekSwipeAt<420)return;
  if(day)setDay(Number(day.dataset.day));
  if(edit){setDay(Number(edit.dataset.editDay));openMealEditor(weekDays()[state.current].date,displayedMeal(),null,edit)}
  if(view)selectPlannerView(view.dataset.view);
 });
 byId("day-card").addEventListener("click",event=>{if(Date.now()-lastSwipeAt<420)return;const date=weekDays()[state.current].date,item=itemForDay(date,displayedMeal());if(item.real)openRecipe(item,event.currentTarget);else openMealEditor(date,displayedMeal(),null,event.currentTarget)});
 byId("day-edit").addEventListener("click",event=>openMealEditor(weekDays()[state.current].date,displayedMeal(),null,event.currentTarget));
 document.querySelectorAll("[data-meal-page]").forEach(btn=>btn.addEventListener("click",()=>{
  state.selectedMeal=btn.dataset.mealPage;renderPlanner();
 }));
 const more=byId("week-more");
 const closeActions=()=>more.setAttribute("aria-expanded","false");
 more.onclick=()=>more.setAttribute("aria-expanded",String(more.getAttribute("aria-expanded")!=="true"));
 byId("week-actions").addEventListener("keydown",event=>{
  if(event.key==="Escape"&&more.getAttribute("aria-expanded")==="true"){closeActions();more.focus();}
 });
 document.addEventListener("click",event=>{if(!more.contains(event.target))closeActions();});
 byId("print-week").addEventListener("click",()=>{
  renderWeekPrint();
  window.print();
 });
 byId("print-recipe").addEventListener("click",()=>{
  setRecipeActionMenu(false,{returnFocus:true});
  if(renderRecipePrint())window.print();
 });
 window.addEventListener("beforeprint",()=>{
  if(!renderRecipePrint()&&!state.planBlocked&&state.tab==="week")renderWeekPrint();
 });
 byId("prepare-bring").addEventListener("click",openBringWeek);
 byId("shopping-back").addEventListener("click",()=>navigation.back());
 byId("settings-back").addEventListener("click",()=>navigation.back());
 byId("meal-recipes-more").addEventListener("click",()=>{recipeChoiceLimit+=8;renderMealRecipeOptions()});
 byId("meal-recipe-search").addEventListener("input",renderMealRecipeOptions);
 byId("meal-recipe-clear").addEventListener("click",()=>{
  byId("meal-recipe").value="";
  byId("meal-recipe-search").value="";
  choosingMealRecipe=false;
  suggestMealPortions();
  renderMealRecipeOptions();
  byId("meal-recipe-search").focus();
 });
 byId("meal-recipe-change").addEventListener("click",()=>{
  choosingMealRecipe=!choosingMealRecipe;
  byId("meal-recipe-search").value="";
  renderMealRecipeOptions();
  if(choosingMealRecipe)byId("meal-recipe-search").focus();
 });
 byId("meal-recipe-options").addEventListener("click",event=>{
  const btn=event.target.closest("[data-pick-recipe]");
  if(!btn)return;
  byId("meal-recipe").value=btn.dataset.pickRecipe;
  suggestMealPortions();
  choosingMealRecipe=false;
  byId("meal-recipe-search").value="";
  renderMealRecipeOptions();
  byId("meal-recipe-change").focus({preventScroll:true});
 });
 byId("meal-date").addEventListener("change",event=>{
  try{parseDay(event.target.value);state.editingDate=event.target.value}
  catch{
   byId("meal-editor-error").hidden=false;
   byId("meal-editor-error").textContent="Bitte wähle ein gültiges Datum.";
  }
 });
 byId("meal-editor-close").addEventListener("click",()=>navigation.back());
 byId("meal-editor").addEventListener("cancel",event=>{event.preventDefault();navigation.back();});
 byId("meal-form").addEventListener("submit",saveMealEditor);
 byId("meal-type").addEventListener("change",()=>{if(!state.editorRecipeId)loadMealEditor()});
 byId("meal-kind").addEventListener("change",updateMealEditorFields);
 byId("meal-remove").addEventListener("click",async()=>{
  if(state.savingMeal)return;state.savingMeal=true;
  const epoch=sessionEpoch;
  const enableForm=disableFormWhileSaving(byId("meal-form"));
  const key=mealKey(state.editingDate,byId("meal-type").value),previous=state.plan.entries[key];
  const oldPlan=state.plan;
  try{
   state.plan=updateMeal(state.plan,key,null,state.recipes);
   await persistPlan(key);
   if(epoch===sessionEpoch){mealDrafts.delete(mealDraftKey);navigation.discard("meal-editor");}
  }
  catch(err){
   if(epoch!==sessionEpoch)return;
   state.plan=oldPlan;
   byId("meal-editor-error").hidden=false;byId("meal-editor-error").textContent=err.message;
   byId("meal-reload").hidden=!cloudEnabled;
  }finally{state.savingMeal=false;enableForm()}
 });
 for(const id of ["shopping-from","shopping-to"]){
  byId(id).addEventListener("change",()=>changeShoppingRange(byId("shopping-from").value,byId("shopping-to").value));
 }
 byId("shopping-seven").addEventListener("click",()=>{const w=shoppingWindow(localToday());changeShoppingRange(w.from,w.to)});
 byId("shopping-following").addEventListener("click",()=>{const from=addDays(state.shopping.to,1);changeShoppingRange(from,addDays(from,6))});
 byId("shopping-plan-week").addEventListener("click",()=>{
  const days=weekDays();
  changeShoppingRange(localISO(days[0].date),localISO(days[6].date));
 });
 byId("shopping-items").addEventListener("click",async event=>{
  const button=event.target.closest("[data-remove-extra]");
  if(!button)return;
  if(await updateShoppingExtras(state.extras.filter(row=>row.id!==button.dataset.removeExtra))&&state.tab==="shopping"){
   byId("shopping-extras-toggle").focus();
  }
 });
 byId("shopping-add-form").addEventListener("submit",async e=>{
  e.preventDefault();
  const input=byId("shopping-extra"),title=input.value.trim();
  if(!title||shoppingExtraPending)return;
  const extras=[...state.extras,{id:crypto.randomUUID(),date:state.shopping.from,title}];
  if(await updateShoppingExtras(extras)&&input.value.trim()===title)input.value="";
 });
 const strip=byId("week-strip");
 let weekTouch=null;
 strip.addEventListener("touchstart",event=>{
  weekTouch=event.touches.length===1?{x:event.touches[0].clientX,y:event.touches[0].clientY}:null;
 },{passive:true});
 strip.addEventListener("touchmove",event=>{if(event.touches.length!==1)weekTouch=null},{passive:true});
 strip.addEventListener("touchcancel",()=>{weekTouch=null},{passive:true});
 strip.addEventListener("touchend",event=>{
  const start=weekTouch;weekTouch=null;if(!start||!event.changedTouches.length)return;
  const touch=event.changedTouches[0],direction=swipeDirection(touch.clientX-start.x,touch.clientY-start.y);
  if(direction){lastWeekSwipeAt=Date.now();setWeekOffset(direction);}
 },{passive:true});
 const main=byId("main"),archive=byId("screen-archive"),search=byId("recipe-search");
 let lastScroll=0,scrollAnchor=0;
 function revealSearch(){
  if(state.tab!=="archive"){lastScroll=0;scrollAnchor=0;return;}
  const position=Math.max(0,main.scrollTop||window.scrollY||0);
  if(position<80||search===document.activeElement){
   archive.classList.remove("search-hidden");scrollAnchor=position;
  }else if(Math.abs(position-scrollAnchor)>14){
   archive.classList.toggle("search-hidden",position>lastScroll);scrollAnchor=position;
  }
  lastScroll=position;
 }
 main.addEventListener("scroll",revealSearch,{passive:true});
 window.addEventListener("scroll",revealSearch,{passive:true});
 search.addEventListener("focus",()=>archive.classList.remove("search-hidden"));
 const shell=byId("day-card");
 let startX=0,startY=0,tracking=false;
 shell.addEventListener("touchstart",e=>{tracking=e.touches.length===1;if(tracking){lastSwipeAt=0;startX=e.touches[0].clientX;startY=e.touches[0].clientY}},{passive:true});
 shell.addEventListener("touchmove",e=>{if(e.touches.length!==1)tracking=false},{passive:true});
 shell.addEventListener("touchend",e=>{
  if(!tracking)return;tracking=false;
  const dx=e.changedTouches[0].clientX-startX,dy=e.changedTouches[0].clientY-startY;
  const direction=swipeDirection(dx,dy);
  if(direction){lastSwipeAt=Date.now();state.selectedMeal=direction>0?"dinner":"lunch";renderPlanner()}
 },{passive:true});
 shell.addEventListener("touchcancel",()=>{tracking=false;lastSwipeAt=0});
 window.addEventListener("keydown",e=>{
  if(state.tab!=="week"||document.querySelector("dialog[open]")||e.target.closest("input,select,textarea,[contenteditable]"))return;
  if(e.key==="ArrowRight"||e.key==="ArrowLeft"){e.preventDefault();setDay(state.current+(e.key==="ArrowRight"?1:-1))}
 });
 window.addEventListener("resize",updateDisplay);
 document.addEventListener("visibilitychange",()=>{
  if(document.hidden)return;
  renderPlanner();
  weekBringTransfer.checkExpiry();recipeBringTransfer.checkExpiry();
 });
 window.addEventListener("pageshow",()=>{weekBringTransfer.checkExpiry();recipeBringTransfer.checkExpiry()});
 let lastClockState=localToday()+":"+displayedMeal();
 setInterval(()=>{
  const next=localToday()+":"+displayedMeal();
  if(next!==lastClockState){lastClockState=next;if(!document.hidden&&state.tab==="week")renderPlanner()}
 },30000);
 updateDisplay();
 for(const [id,key] of [["archive-sort","sort"],["archive-duration","duration"]])byId(id).addEventListener("change",event=>{state[key]=event.target.value;renderArchive()});
 const clearSearch=byId("recipe-search-clear");
 search.addEventListener("input",()=>{
  state.query=search.value;
  clearSearch.hidden=!search.value;
  renderArchive();
 });
 clearSearch.addEventListener("click",()=>{
  search.value="";
  search.focus();
  search.dispatchEvent(new Event("input",{bubbles:true}));
 });
 const filters=[["all","Alle"],["favorites","Favoriten"],["household","Eigene"],["starter","Mitgeliefert"]];
 byId("recipe-filters").innerHTML=filters.map(([id,label])=>'<button type="button" class="filter-chip'+(id===state.filter?' active':'')+'" data-filter="'+id+'">'+label+'</button>').join("");
 byId("recipe-filters").addEventListener("click",e=>{const target=e.target.closest("[data-filter]");if(!target)return;state.filter=target.dataset.filter;renderArchive()});
 byId("start-day").value=String(state.startDay);
 byId("start-day").addEventListener("change",e=>{state.startDay=Number(e.target.value);save("wachochemer:weekstart",state.startDay);state.current=0;state.weekOffset=0;renderPlanner()});
 refreshRecipeStepper=bindStepper({minus:byId("portion-minus"),plus:byId("portion-plus"),min:0.5,max:1000,step:0.5,
  value:()=>state.recipes[state.activeRecipeId]?currentServings(state.recipes[state.activeRecipeId]):0.5,
  change:adjustPortions,output:byId("portion-count"),format:count=>decimalText(count)+(count===1?" Portion":" Portionen")});
 byId("dialog-close").addEventListener("click",()=>navigation.back());
 byId("recipe-dialog").addEventListener("cancel",event=>{
  event.preventDefault();
  if(!byId("recipe-action-menu").hidden)setRecipeActionMenu(false,{returnFocus:true});
  else navigation.back();
 });
 byId("jump-to-ingredients").addEventListener("click",startCooking);
 const bringButton=byId("dialog-bring"),bringOptions=byId("dialog-bring-options");
 bringButton.addEventListener("click",()=>{
  bringOptions.hidden=!bringOptions.hidden;
  bringButton.setAttribute("aria-expanded",String(!bringOptions.hidden));
 });
 byId("plan-recipe").addEventListener("click",()=>{
  const recipeId=state.activeRecipeId;
  openMealEditor(weekDays()[state.current].date,displayedMeal(),recipeId,byId("plan-recipe"));
 });
 byId("dialog-favourite").addEventListener("click",()=>{
  const id=byId("dialog-favourite").dataset.id;
  if(state.favorites.has(id))state.favorites.delete(id);else state.favorites.add(id);
  save("wachochemer:favorites",[...state.favorites]);
  renderFavorite(id);
  if(state.tab==="archive")renderArchive();
 });
 showTab("week");
 loadRecipes().then(async()=>{
  if(cloudEnabled)account=await startAccount({onSnapshot:applySharedSnapshot,onLock:lockSharedPlan,onImport:importLocalPlan,
   onOpenTask:enterView,onBack:()=>navigation.back()});
  else{byId("account-startup").hidden=true;byId("app").hidden=false;}
 });
}
if(cloudEnabled)document.getElementById("app").hidden=true;
init();


// WebKit can retain the document offset after dismissing a modal keyboard.
if (matchMedia("(display-mode: standalone)").matches || navigator.standalone) {
 function restoreDocumentOrigin(){
  requestAnimationFrame(()=>{
   if(document.querySelector("dialog[open]"))return;
   window.scrollTo({top:0,left:0,behavior:"instant"});
  });
 }
 document.querySelectorAll("dialog").forEach(dialog=>dialog.addEventListener("close",restoreDocumentOrigin));
 window.visualViewport?.addEventListener("resize",()=>{
  if(window.visualViewport.scale===1 &&
     Math.abs(window.visualViewport.height-window.innerHeight)<2)restoreDocumentOrigin();
 });
}


// Show installation guidance only while running in the browser.
const installedMode=matchMedia("(display-mode: standalone)");
function updateInstallHelp(){
 byId("install-help").hidden=installedMode.matches || navigator.standalone === true;
}
if (/iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1))
 byId("install-help-text").textContent='Öffne die Seite in Safari. Tippe auf «Teilen», dann auf «Zum Home-Bildschirm» und «Hinzufügen».';
installedMode.addEventListener("change",updateInstallHelp);
updateInstallHelp();

const helpPages=[
 ["Woche planen","Tippe am Mittwoch auf «Nächste Woche planen». Wähle einen Tag und bearbeite das Menü über das Stiftsymbol. Alle im Haushalt sehen den gemeinsamen Plan."],
 ["Mittagessen und Abendessen","Wische auf der Tageskarte nach links zum Abendessen oder nach rechts zum Mittagessen. Du kannst die Mahlzeit auch unten antippen. Den Tag wählst du oben. In der installierten App kommst du aus Untermenüs zurück, indem du vom linken Rand nach rechts wischst."],
 ["Rezept und Kochmodus","Öffne ein Rezept im Kochbuch und tippe auf «Kochmodus». Dort kannst du Portionen anpassen, Zutaten abhaken und die Zubereitung Schritt für Schritt lesen."],
 ["Rezept erfassen","Tippe im Kochbuch auf das Plus neben der Suche. Erfasse dein Rezept von Hand oder importiere einen Link. Für Rezepttext oder Fotos kannst du die KI verwenden. Wähle die Rezeptseiten in Lesereihenfolge aus. Prüfe Zutaten, Portionen und Schritte in der Vorschau. Tippe auf «Im Haushalt speichern», um das Rezept mit deinem Haushalt zu teilen."],
 ["Gemeinsam planen","Unter «Einstellungen» findest du «Mitglieder und Einladungen». Sende eine Einladung oder teile den Link. Die eingeladene Person kann mit ihrem Konto dem Haushalt beitreten. Diese Hilfe findest du jederzeit in den Einstellungen."]
];
let helpPage=0;
function renderHelp(){
 byId("help-title").textContent=helpPages[helpPage][0];
 byId("help-content").textContent=helpPages[helpPage][1];
 byId("help-next").textContent=helpPage===helpPages.length-1?"Los geht’s":"Weiter";
}
function openHelp(){
 helpPage=0;renderHelp();
 const dialog=byId("help-dialog");
 enterDialog({dialog,origin:state.tab==="settings"?byId("open-help"):byId("day-card")});
 dialog.showModal();
 byId("help-title").focus({preventScroll:true});
}
byId("open-help").addEventListener("click",openHelp);
byId("help-close").addEventListener("click",()=>navigation.back());
byId("help-dialog").addEventListener("cancel",event=>{event.preventDefault();navigation.back();});
byId("help-next").addEventListener("click",()=>{
 if(helpPage===helpPages.length-1)navigation.back();
 else{helpPage++;renderHelp();byId("help-title").focus({preventScroll:true});}
});
byId("help-dialog").addEventListener("close",()=>save("wachochemer:introSeen",true));
if(!readSaved("wachochemer:introSeen",false) && !cloudEnabled)openHelp();
const introObserver=new MutationObserver(()=>{
 if(!byId("app").hidden && !readSaved("wachochemer:introSeen",false) && !document.querySelector("dialog[open]"))openHelp();
});
introObserver.observe(byId("app"),{attributes:true,attributeFilter:["hidden"]});

// Installed apps have no Safari toolbar back control.
let backTouch=null;
document.addEventListener("touchstart",event=>{
 const touch=event.touches[0];
 backTouch=(installedMode.matches || navigator.standalone === true) &&
  event.touches.length===1 && touch.clientX<=48 &&
  !event.target.closest("input,select,textarea,button,a") ? {x:touch.clientX,y:touch.clientY} : null;
},{passive:true});
document.addEventListener("touchmove",event=>{if(event.touches.length!==1)backTouch=null},{passive:true});
document.addEventListener("touchcancel",()=>{backTouch=null},{passive:true});
document.addEventListener("touchend",event=>{
 const start=backTouch;backTouch=null;
 if(!start || !event.changedTouches.length)return;
 const touch=event.changedTouches[0],dx=touch.clientX-start.x,dy=touch.clientY-start.y;
 if(dx<70 || dx<Math.abs(dy)*1.5)return;
 if(byId("app").hidden)return;
 if(!byId("recipe-action-menu").hidden)setRecipeActionMenu(false,{returnFocus:true});
 else navigation.back();
},{passive:true});
