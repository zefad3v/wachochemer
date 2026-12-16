import {nutritionEditor,renderNutrition} from './recipe-nutrition.mjs';
import {maxPages,preparePage} from './import-pages.mjs?v=20261214-import61';
import {compressRecipeImage,compressRecipePhoto,isRecipePhoto,clipboardPhoto} from './recipe-photo.mjs?v=20261215-gerichtfoto';
import {canonicalSource,parseAmount,parseIngredientLines,recipeDuplicateCandidates,repairImportedDraft,setRecipeSourceLink,unitLabels,validateDraft} from './household-recipes.mjs?v=20261216-import70';

const el=id=>document.getElementById(id);
const blankIngredient=()=>({name:'',quantity:null,unit:'',optional:false});
const blank=()=>({title:'',description:'',baseServings:null,prepMinutes:null,cookMinutes:null,
  source:'',image:'',totalMinutes:null,activeMinutes:null,ingredients:[blankIngredient()],steps:[]});
function dishSelection(value,pages){
  if(!value || !Number.isInteger(value.pageIndex))return null;
  const page=pages[value.pageIndex];
  const {x,y,width,height}=value;
  if(!page || ![x,y,width,height].every(Number.isFinite) || x<0 || y<0 || width<=0 || height<=0 ||
    x+width>1 || y+height>1)return null;
  return {page,x,y,width,height};
}
async function cropDish({page,x,y,width,height}){
  const image=new Image();
  image.src=page.data;
  await image.decode();
  return compressRecipeImage(image,{x:x*image.naturalWidth,y:y*image.naturalHeight,
    width:width*image.naturalWidth,height:height*image.naturalHeight});
}
function recipeImageSource(value=''){
  if(isRecipePhoto(value))return value;
  try{return canonicalSource(value);}catch{return '';}
}
const messages={
  photos:'Wähle bis zu vier lesbare Rezeptseiten.',
  source:'Bitte verwende einen öffentlichen HTTPS-Rezeptlink ohne Anmeldung.',
  no_recipe:'Kein vollständiges Rezept erkannt. Prüfe die Lesbarkeit der Quelle oder füge den Rezepttext ein.',
  page:'Die Rezeptseite konnte nicht gelesen werden. Füge den Rezepttext ein.',
  size:'Die Seite ist zu gross. Füge den Rezepttext ein.',
  ai_setup:'Der KI-Import ist noch nicht eingerichtet. Du kannst das Rezept von Hand erfassen oder einen Rezeptlink importieren.',
  limit:'Dein Haushalt hat das heutige Importlimit erreicht.',
  auth:'Prüfe deine Anmeldung und den ausgewählten Haushalt.',
  ai_busy:'Die KI ist ausgelastet oder das API-Guthaben reicht nicht aus.',
  ai_failed:'Die KI konnte das Rezept nicht lesen. Deine Eingabe bleibt erhalten.',
  '23505':'Ein anderes Rezept mit derselben Quelle ist inzwischen vorhanden. Prüfe die Duplikathinweise oder bearbeite die Quelle. Dein Entwurf bleibt erhalten.'
};
export function recipeEditor({account,household,findRow,householdRows,onSaved}) {
  const dialog=el('house-recipe-editor'),form=el('house-recipe-form'), fields=form.elements;
  const photoStatus=el('house-photo-status'),photoFile=el('house-photo-file');
  const pasteTarget=el('house-paste-target'),pasteField=el('house-photo-clipboard');
  const status=el('house-editor-status'),importStatus=el('house-import-status'),container=el('house-ingredients');
  function feedback(node,text='',error=false){
    node.toggleAttribute('data-error',error);
    node.textContent=text;
  }
  let id,revision,target,preview,photo='',dirty=false,busy=false,generation=0;
  let photoEdited=false;
  let duplicateMatches=[];
  const progress=el('house-import-progress'),progressText=el('house-import-progress-text');
  function showImportProgress(text=''){
    progress.toggleAttribute('data-running',!!text);
    progressText.textContent=text;
  }
  function showDuplicates(matches){
    duplicateMatches=matches;
    el('house-duplicates').hidden=!matches.length;
    list('house-duplicate-recipes',matches.map(match=>match.title+' · '+match.reasons.join(', ')));
    el('house-save').textContent=matches.length?'Als neues Rezept speichern':'Im Haushalt speichern';
  }
  function candidates(draft){
    return recipeDuplicateCandidates(draft,householdRows().filter(row=>row.id!==id));
  }
  let pages=[];
  let mode='photo';
  const nutrition = nutritionEditor(el('house-nutrition'),()=>{
    dirty=true;updatePreviewButton();
  });
  function updatePreviewButton(){
    const button=el('house-open-preview');
    button.hidden=mode!=='manual' || !el('house-preview').hidden;
    button.disabled=true;
    if(button.hidden || busy || !form.checkValidity())return;
    try{read();button.disabled=false;}catch{/* Incomplete draft. */}
  }
  function setMode(next){
    mode=next;
    for(const button of dialog.querySelectorAll('[data-import-mode]'))
      button.setAttribute('aria-pressed',String(button.dataset.importMode===mode));
    form.hidden=mode!=='manual';
    el('import-source').hidden=mode!=='link' && mode!=='text';
    el('house-read-link').hidden=mode!=='link';
    el('import-text-label').hidden=mode!=='text';
    el('import-photo-panel').hidden=mode!=='photo';
    updatePreviewButton();
  }
  for(const button of dialog.querySelectorAll('[data-import-mode]')){
    button.onclick=()=>{feedback(importStatus);setMode(button.dataset.importMode);};
  }
  el('pick-files').onclick=()=>el('import-files').click();
  el('pick-camera').onclick=()=>el('import-camera').click();
  const crop=el('page-crop'),cropPage=el('crop-page'),cropUse=el('crop-use'),cropCanvas=el('crop-preview');
  const cropX=el('crop-x'),cropY=el('crop-y'),cropSize=el('crop-size');
  let cropImage=null,cropControlPage=null,cropRatio=1,suggestedCrop=null,readyPages=[];
  const selectedCropPage=()=>readyPages[cropPage.selectedIndex];
  function initCrop(page,image){
    cropControlPage=page;
    const suggestion=suggestedCrop?.page===page?suggestedCrop:null;
    cropRatio=suggestion?suggestion.width*image.naturalWidth/(suggestion.height*image.naturalHeight):1;
    cropSize.value=suggestion?100*Math.max(suggestion.width,suggestion.height):45;
    cropX.value=suggestion && suggestion.width<1?100*suggestion.x/(1-suggestion.width):50;
    cropY.value=suggestion && suggestion.height<1?100*suggestion.y/(1-suggestion.height):50;
  }
  function drawCrop(){
    const ctx=cropCanvas.getContext('2d');
    cropUse.disabled=!cropImage || !ctx;
    if(cropUse.disabled)return;
    const {naturalWidth:w,naturalHeight:h}=cropImage;
    const width=Math.min(w,h*cropRatio)*cropSize.valueAsNumber/100;
    const height=width/cropRatio;
    const x=(w-width)*cropX.valueAsNumber/100;
    const y=(h-height)*cropY.valueAsNumber/100;
    const scale=Math.min(1,480/Math.max(width,height));
    cropCanvas.width=Math.max(1,Math.round(width*scale));
    cropCanvas.height=Math.max(1,Math.round(height*scale));
    ctx.drawImage(cropImage,x,y,width,height,0,0,cropCanvas.width,cropCanvas.height);
  }
  function loadCrop(){
    const page=selectedCropPage();
    cropImage=null;cropUse.disabled=true;
    if(!page || !crop.open)return;
    cropCanvas.width=480;
    cropCanvas.height=480;
    const img=new Image();
    img.onload=()=>{
      if(selectedCropPage()!==page || !crop.open)return;
      if(cropControlPage!==page)initCrop(page,img);
      cropImage=img;drawCrop();
    };
    img.onerror=()=>{
      if(selectedCropPage()===page && crop.open)feedback(photoStatus,'Die Rezeptseite konnte nicht geöffnet werden.',true);
    };
    img.src=page.data;
  }
  crop.ontoggle=loadCrop;
  cropPage.onchange=loadCrop;
  for(const input of [cropX,cropY,cropSize])input.oninput=drawCrop;
  cropUse.onclick=()=>usePhoto(async()=>{
    const blob=await new Promise(resolve=>cropCanvas.toBlob(resolve,'image/jpeg',.92));
    if(!blob)throw Error('Der Ausschnitt konnte nicht erstellt werden.');
    return blob;
  });
  function renderPages(){
    const selected=selectedCropPage();
    readyPages=pages.filter(page=>page.data);
    crop.hidden=!readyPages.length;
    if(!readyPages.length)crop.open=false;
    cropPage.replaceChildren(...readyPages.map(page=>new Option('Rezeptseite '+(pages.indexOf(page)+1)+' · '+page.name)));
    if(readyPages.includes(selected))cropPage.selectedIndex=readyPages.indexOf(selected);
    loadCrop();
    el('import-count').textContent=pages.length+' von '+maxPages+' Seiten ausgewählt.';
    el('house-read-photo').disabled=busy || !readyPages.length || readyPages.length!==pages.length;
    el('import-page-list').replaceChildren(...pages.map((page,index)=>{
      const li=document.createElement('li'),label=document.createElement('div');
      const name='Rezeptseite '+(index+1);
      if(page.data){
        const thumb=document.createElement('img');thumb.src=page.data;thumb.alt='';
        li.append(thumb);
      }
      const detail=document.createElement('small');
      detail.textContent=page.error || (page.data?'Bereit zum Import':'Wird optimiert …');
      label.append(name,detail);li.append(label);
      if(page.error){
        li.className='import-uncertain';
        const retry=document.createElement('button');
        retry.type='button';retry.textContent='Erneut versuchen';
        retry.onclick=()=>job(active=>optimizePages([page],active),importStatus);
        li.append(retry);
      }
      const remove=document.createElement('button');
      remove.type='button';remove.setAttribute('aria-label',name+' entfernen');
      remove.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7"/></svg>';
      remove.onclick=()=>{pages.splice(index,1);renderPages();feedback(importStatus);};
      li.append(remove);return li;
    }));
  }
  async function optimizePages(selection,active){
    for(const page of selection){
      if(!active())return;
      page.error='';
      const number=pages.indexOf(page)+1;
      showImportProgress('Rezeptseite '+number+' wird optimiert …');
      renderPages();
      try{
        page.data=await preparePage(page.file);
        page.file=null;
      }catch(error){page.error=error.message;}
    }
    if(!active())return;
    renderPages();
    const failed=pages.some(page=>page.error);
    feedback(importStatus,failed?'Prüfe die markierten Seiten. Du kannst sie erneut versuchen oder entfernen.':'',failed);
  }
  function clearPages(){pages=[];suggestedCrop=null;cropControlPage=null;renderPages();cropCanvas.width=480;cropCanvas.height=480;}
  for(const id of ['import-camera','import-files']){
    el(id).onchange=()=>{
      const files=Array.from(el(id).files);
      el(id).value='';
      job(async active=>{
        if(files.length+pages.length>maxPages)throw Error('Höchstens vier Seiten pro Import. Entferne eine Seite oder wähle weniger Fotos.');
        const selection=files.map(file=>({name:file.name,file,data:'',error:''}));
        pages.push(...selection);
        await optimizePages(selection,active);
      },importStatus);
    };
  }
  function showPhoto(value) {
    const thumb=el('house-photo-thumb');
    thumb.hidden=!value;
    el('house-remove-photo').hidden=!value && !fields.image.value;
    if(value)thumb.src=value;else thumb.removeAttribute('src');
  }
  el('house-photo-thumb').addEventListener('error',()=>{
    feedback(photoStatus,'Das gespeicherte Bild konnte nicht geladen werden. Du kannst ein neues Bild auswählen oder den Bildlink prüfen.',true);
    el('house-photo-thumb').hidden=true;
  });
  el('house-preview-image').addEventListener('error',event=>{event.currentTarget.hidden=true;});
  function setPhoto(value='') {
    photo=isRecipePhoto(value)?value:'';
    fields.image.value=photo?'':value;
    showPhoto(recipeImageSource(value));
  }
  function ingredient(row) {
    const wrap=document.createElement('div');
    wrap.className='house-ingredient';
    wrap.innerHTML='<label>Zutat<input class="name" required maxlength="200"></label>'+
      '<div class="ingredient-measure"><label>Menge<input class="quantity" inputmode="text" placeholder="z. B. 2 oder 2–2½"></label>'+
      '<label>Einheit<select class="unit" required><option value="">Bitte wählen</option></select></label></div>'+
      '<div class="ingredient-footer"><label><input class="optional" type="checkbox" role="switch"> Optional</label>'+
      '<button type="button">Entfernen</button></div>';
    const name=wrap.querySelector('.name'),qty=wrap.querySelector('.quantity'),unit=wrap.querySelector('.unit');
    for(const [key,label] of Object.entries(unitLabels))unit.add(new Option(label,key));
    name.value=row.name; qty.value=row.quantityMax!=null?row.quantity+'–'+row.quantityMax:row.quantity??''; unit.value=row.unit;
    wrap.querySelector('.optional').checked=!!row.optional;
    const toggle=()=>{qty.disabled=['to_taste','unspecified'].includes(unit.value);qty.required=!qty.disabled;};
    toggle(); unit.addEventListener('change',toggle);
    wrap.querySelector('button').onclick=()=>{wrap.remove();dirty=true;updatePreviewButton();};
    container.append(wrap);
    return name;
  }
  function edit(d) {
    nutrition.set(d.nutrition);
    fields.title.value=d.title; fields.description.value=d.description;
    fields.servings.value=d.baseServings??''; fields.prep.value=d.prepMinutes??'';
    fields.cook.value=d.cookMinutes??''; fields.total.value=d.totalMinutes??''; fields.active.value=d.activeMinutes??''; setPhoto(d.image??''); fields.steps.value=d.steps.join('\n');
    fields.source.value=d.source;container.replaceChildren();d.ingredients.forEach(ingredient);
    showEditorStage(false);
  }
  function showEditorStage(showPreview) {
    el('house-preview').hidden=!showPreview;
    el('house-editor-input').hidden=showPreview;
    updatePreviewButton();
    el('house-revise').hidden=!showPreview;
    el('house-save').hidden=!showPreview;
  }
  function read() {
    return validateDraft({nutrition:nutrition.read(),title:fields.title.value.trim(),description:fields.description.value.trim(),
      baseServings:fields.servings.valueAsNumber,prepMinutes:fields.prep.value===''?null:fields.prep.valueAsNumber,cookMinutes:fields.cook.value===''?null:fields.cook.valueAsNumber,
      activeMinutes:fields.active.value===''?null:fields.active.valueAsNumber,totalMinutes:fields.total.value===''?null:fields.total.valueAsNumber,image:photo||canonicalSource(fields.image.value),
      source:canonicalSource(fields.source.value),steps:fields.steps.value.split(/\n/).map(x=>x.trim()).filter(Boolean),
      ingredients:Array.from(container.children,wrap=>{
        const unit=wrap.querySelector('.unit').value,qty=wrap.querySelector('.quantity').value.trim().replace(',','.');
        return {name:wrap.querySelector('.name').value.trim(),unit,...(['to_taste','unspecified'].includes(unit)?{quantity:null}:parseAmount(qty)),
          optional:wrap.querySelector('.optional').checked};
      })});
  }
  function open(row=null) {
    showImportProgress();showDuplicates([]);clearPages();generation++;busy=false;dirty=false;target=household();id=row?.id??crypto.randomUUID();revision=row?.revision??0;
    photoEdited=false;
    preview=null;edit(row?repairImportedDraft(row.draft):blank());el('house-import').hidden=!!row;setMode(row?'manual':'photo');
    el('house-import-url').value='';el('house-ai-text').value='';feedback(status);feedback(importStatus);feedback(photoStatus);pasteTarget.hidden=true;pasteField.replaceChildren();
    el('house-reload-recipe').hidden=true;el('house-delete').hidden=!row;
    el('house-editor-title').textContent=row?'Rezept bearbeiten':'Rezept erfassen';
    setBusy(false);if(!dialog.open)dialog.showModal();
    dialog.focus({preventScroll:true});dialog.scrollTop=0;
  }
  function setBusy(value){
    busy=value;
    for(const key of ['house-read-link','house-read-ai','house-reload-recipe','house-delete','house-source-image','house-paste-photo','house-choose-photo','house-remove-photo'])el(key).disabled=value;
    el('house-editor-input').inert=value;
    el('house-read-photo').disabled=value || !pages.length || pages.some(page=>!page.data);
    el('house-save').disabled=value || !preview;
    el('house-revise').disabled=value;
    updatePreviewButton();
  }
  function close(){
    if(!busy && (!dirty||confirm('Entwurf verwerfen?')))dialog.close();
  }
  dialog.addEventListener('cancel',event=>{event.preventDefault();close();});
  dialog.addEventListener('close',()=>{
    showImportProgress();showDuplicates([]);clearPages();generation++;preview=null;edit(blank());
    el('house-preview-image').removeAttribute('src');
    el('house-ai-text').value='';el('house-import-url').value='';
  });
  el('house-editor-close').onclick=close;
  form.addEventListener('input',()=>{dirty=true;updatePreviewButton();});
  form.addEventListener('change',updatePreviewButton);
  el('house-add-ingredient').onclick=()=>{dirty=true;ingredient(blankIngredient()).focus();updatePreviewButton();};
  async function job(action,notice=status) {
    if(busy || !target || target!==household())return;
    const turn=generation;setBusy(true);
    feedback(notice);
    const active=()=>turn===generation && target===household() && dialog.open;
    try{await action(active);}catch(e){
      if(active()){
        feedback(notice,messages[e.code] || e.message,true);
        notice.scrollIntoView({block:'nearest'});
        if(e.code==='40001')el('house-reload-recipe').hidden=false;
      }
    }finally{
      if(active()){
        if(notice===importStatus)showImportProgress();
        setBusy(false);
      }
    }
  }
  function revealPasteField() {
    pasteTarget.hidden=false;
    feedback(photoStatus,'Halte das Feld gedrückt und wähle «Einsetzen».');
  }
  function usePhoto(getPhoto) {
    const wasInPasteField=document.activeElement===pasteField;
    job(async active=>{
      const input=await getPhoto();
      if(!active())return;
      if(!input){revealPasteField();return;}
      feedback(photoStatus,'Bild wird verarbeitet …');
      let value;
      if(typeof input==='string' && /^https:/i.test(input)){
        value=canonicalSource(input);
        if(value.length>2000)throw Error('Der Bildlink ist zu lang.');
      }else{
        const file=typeof input==='string'?await (await fetch(input)).blob():input;
        value=await compressRecipePhoto(file);
      }
      if(!active())return;
      setPhoto(value);photoEdited=true;dirty=true;pasteTarget.hidden=true;pasteField.replaceChildren();
      feedback(photoStatus,'Bild in den Entwurf eingefügt.');
      if(wasInPasteField)dialog.focus({preventScroll:true});
    },photoStatus);
  }
  form.addEventListener('paste',event=>{
    const inPasteField=event.target===pasteField;
    const input=clipboardPhoto(event.clipboardData,inPasteField);
    if(!input)return;
    event.preventDefault();
    if(!busy)usePhoto(()=>input);
  });
  // WebKit may insert into a rich editable region without exposing the image in the paste event.
  pasteField.addEventListener('input',()=>{
    const input=clipboardPhoto(null,true,pasteField);
    pasteField.replaceChildren();
    if(input)usePhoto(()=>input);
    else feedback(photoStatus,'Kein Bild empfangen. Wähle ein Foto oder füge einen Bildlink ein.',true);
  });
  el('house-paste-photo').onclick=()=>{
    if(!navigator.clipboard?.read){revealPasteField();return;}
    usePhoto(async()=>{
      let items;
      try {items=await navigator.clipboard.read();}catch{return null;}
      for(const item of items){
        const type=item.types.find(type=>type.startsWith('image/'));
        if(type){try{return await item.getType(type);}catch{/* Try the HTML representation below. */}}
        if(item.types.includes('text/html')){
          try{
            const html=await (await item.getType('text/html')).text();
            const input=clipboardPhoto({getData:key=>key==='text/html'?html:''},true);
            if(input)return input;
          }catch{/* Native paste remains available. */}
        }
      }
      return null;
    });
  };
  el('house-choose-photo').onclick=()=>photoFile.click();
  photoFile.onchange=()=>{
    const [file]=photoFile.files;
    photoFile.value='';
    if(file)usePhoto(()=>file);
  };
  el('house-remove-photo').onclick=()=>{setPhoto();photoEdited=true;dirty=true;feedback(photoStatus);};
  fields.image.addEventListener('input',()=>{
    photo='';photoEdited=true;
    showPhoto(recipeImageSource(fields.image.value));feedback(photoStatus);
  });
  function fromSource(mode) {
    if(dirty && !confirm('Den Entwurf durch den Import ersetzen?'))return;
    job(async active=>{
      const url=mode==='photo'?'':canonicalSource(el('house-import-url').value), text=el('import-text-label').hidden?'':el('house-ai-text').value.trim();
      if(mode==='photo' && (!pages.length || pages.some(page=>!page.data)))throw Error('Wähle zuerst die Rezeptseiten.');
      if(mode!=='photo' && !url && !(mode==='ai'&&text))throw Error('Füge einen Rezeptlink oder für den KI-Import einen Rezepttext ein.');
      showImportProgress('Rezept wird eingelesen …');
      const sentPages=mode==='photo'?[...pages]:null;
      const result=await account().importRecipe(target,{url,text:mode==='ai'?text:'',mode,...(sentPages?{pages:sentPages.map(page=>page.data)}:{})});
      if(!active())return;
      showImportProgress('Vorschau wird vorbereitet …');
      const d=result.draft;
      const imported={...d,source:canonicalSource(result.source),ingredients:parseIngredientLines(d.lines)};
      let cropFailed=false;
      if(sentPages){
        const selection=dishSelection(d.dishPhoto,sentPages);
        imported.image=photoEdited?(photo||fields.image.value):'';
        if(selection && !photoEdited){
          try {imported.image=await cropDish(selection);}catch{cropFailed=true;}
        }
        if(!active())return;
        suggestedCrop=selection;
        cropControlPage=null;
        if(selection)cropPage.selectedIndex=sentPages.indexOf(selection.page);
        loadCrop();
      }else photoEdited=false;
      edit(imported);
      dirty=true;setMode('manual');feedback(importStatus);
      feedback(photoStatus,cropFailed?'Das Gerichtfoto konnte nicht übernommen werden. Wähle bei Bedarf einen Ausschnitt.':'',cropFailed);
      let correction='';
      try {preview=read();}catch(error){preview=null;correction=error.message;}
      if(mode==='photo'){
        const warnings=[...(d.review||[])];
        if(!d.baseServings)warnings.push('Portionen fehlen.');
        if([d.prepMinutes,d.cookMinutes,d.activeMinutes,d.totalMinutes].every(n=>n==null))warnings.push('Zeitangaben fehlen.');
        correction=[correction,...warnings].filter(Boolean).join(' ');
      }
      showImportProgress();
      showPreview(imported,correction);
      imported.ingredients.forEach((row,i)=>{
        if(!row.unit || (mode==='photo' && row.quantity==null)){
          el('house-preview-ingredients').children[i].classList.add('import-uncertain');
        }
      });
    },importStatus);
  }
  el('house-read-photo').onclick=()=>fromSource('photo');
  el('house-read-link').onclick=()=>fromSource('link');
  el('house-read-ai').onclick=()=>fromSource('ai');
  function list(id,values){
    el(id).replaceChildren(...values.map(text=>{const li=document.createElement('li');li.textContent=text;return li;}));
  }
  function showPreview(draft,correction='') {
    feedback(status);
    showDuplicates(revision?[]:candidates(draft));
    el('house-preview-correction').textContent=correction?'Vor dem Speichern bearbeiten. '+correction:'';
    el('house-preview-name').textContent=draft.title;
    el('house-preview-description').textContent=draft.description;
    el('house-preview-description').hidden=!draft.description;
    el('house-preview-description-title').hidden=!draft.description;
    el('house-preview-meta').textContent=[
      draft.baseServings!=null?draft.baseServings+' Portionen':'',
      draft.activeMinutes!=null?draft.activeMinutes+' Min. aktiv':'',
      draft.prepMinutes!=null?draft.prepMinutes+' Min. Zubereitung':'',
      draft.cookMinutes!=null?draft.cookMinutes+' Min. Kochzeit':'',
      draft.totalMinutes!=null?draft.totalMinutes+' Min. insgesamt':''
    ].filter(Boolean).join(' · ');
    const image=el('house-preview-image'),imageSrc=recipeImageSource(draft.image);
    image.hidden=!imageSrc;
    if(imageSrc)image.src=imageSrc;else image.removeAttribute('src');
    setRecipeSourceLink(el('house-preview-source'),draft.source);
    renderNutrition(el('house-preview-nutrition'),draft.nutrition);
    list('house-preview-ingredients',draft.ingredients.map(r=>[r.quantityMax!=null?r.quantity+'–'+r.quantityMax:r.quantity,unitLabels[r.unit],r.name,r.optional?'(optional)':''].filter(x=>x!=null&&x!=='').join(' ')));
    list('house-preview-steps',draft.steps);
    el('house-editor-title').textContent='Rezept prüfen';showEditorStage(true);
    el('house-save').disabled=busy||!preview;
    dialog.focus({preventScroll:true});dialog.scrollTop=0;
  }
  form.onsubmit=event=>{
    event.preventDefault();if(busy)return;
    try {preview=read();showPreview(preview);}
    catch(e){feedback(status,e.message,true);status.scrollIntoView({block:'nearest'});}
  };
  el('house-revise').onclick=()=>{
    showDuplicates([]);
    el('house-editor-title').textContent='Rezept bearbeiten';showEditorStage(false);preview=null;setMode('manual');feedback(status);fields.title.focus();
  };
  el('house-reload-recipe').onclick=()=>{
    if(!confirm('Deine Änderungen verwerfen und die gespeicherte Version laden?'))return;
    job(async active=>{await account().refresh();if(active()){const row=findRow(id);if(row)open(row);}});
  };
  el('house-save').onclick=()=>job(async active=>{
    if(!preview)return;
    if(!revision){
      await account().refresh();if(!active())return;
      const current=candidates(preview);
      if(current.some(match=>!duplicateMatches.some(previous=>
        previous.id===match.id && previous.title===match.title && previous.reasons.join()===match.reasons.join()))){
        showDuplicates(current);
        feedback(status,'Prüfe die möglichen Duplikate vor dem Speichern.');
        el('house-duplicates').scrollIntoView({block:'nearest'});
        return;
      }
      showDuplicates(current);
    }
    feedback(status,'Rezept wird gespeichert …');
    const confirmedDuplicates=duplicateMatches.filter(match=>match.sameSource).map(match=>match.id);
    const result=await account().saveRecipe(target,id,revision,preview,confirmedDuplicates);
    if(active()){dirty=false;dialog.close();onSaved(id,result?.refreshed!==false);}
  });
  el('house-source-image').onclick=()=>job(async active=>{
    const url=canonicalSource(fields.source.value);
    if(!url)throw Error('Gib zuerst die Rezeptquelle ein.');
    feedback(photoStatus,'Rezeptbild wird geladen …');
    const result=await account().importRecipe(target,{url,text:'',mode:'link'});
    if(active()){
      if(!result.draft.image)throw Error('Die Quelle enthält kein Rezeptbild. Du kannst einen Bildlink eingeben.');
      setPhoto(result.draft.image);photoEdited=true;dirty=true;feedback(photoStatus,'Rezeptbild in den Entwurf übernommen.');
    }
  },photoStatus);
  el('house-delete').onclick=()=>{
    if(busy||!revision||!confirm('Dieses Rezept endgültig aus dem Haushalt löschen?'))return;
    job(async active=>{
      feedback(status,'Rezept wird gelöscht …');
      const result=await account().deleteRecipe(target,id,revision);
      if(active()){dirty=false;dialog.close();onSaved(null,result?.refreshed!==false);}
    });
  };
  return {open};
}
