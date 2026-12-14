import {maxPages,preparePage} from './import-pages.mjs';
import {compressRecipePhoto,isRecipePhoto,clipboardPhoto} from './recipe-photo.mjs?v=20261203-recipe-editor';
import {canonicalSource,parseAmount,parseIngredientLines,repairImportedDraft,setRecipeSourceLink,unitLabels,validateDraft} from './household-recipes.mjs?v=20261214-foto';

const el=id=>document.getElementById(id);
const blankIngredient=()=>({name:'',quantity:null,unit:'',optional:false});
const blank=()=>({title:'',description:'',baseServings:null,prepMinutes:null,cookMinutes:null,
  source:'',image:'',totalMinutes:null,activeMinutes:null,ingredients:[blankIngredient()],steps:[]});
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
  ai_failed:'Die KI konnte das Rezept nicht lesen. Deine Eingabe bleibt erhalten.'
};
export function recipeEditor({account,household,findRow,findSource,onSaved}) {
  const dialog=el('house-recipe-editor'),form=el('house-recipe-form'), fields=form.elements;
  const photoStatus=el('house-photo-status'),photoFile=el('house-photo-file');
  const pasteTarget=el('house-paste-target'),pasteField=el('house-photo-clipboard');
  const status=el('house-editor-status'),importStatus=el('house-import-status'),container=el('house-ingredients');
  function feedback(node,text='',error=false){
    node.toggleAttribute('data-error',error);
    node.textContent=text;
  }
  let id,revision,target,preview,photo='',dirty=false,busy=false,generation=0;
  let pages=[];
  let cropImage=null;
  function drawCrop(){
    if(!cropImage)return;
    const {naturalWidth:w,naturalHeight:h}=cropImage;
    const side=Math.min(w,h)*el('crop-size').valueAsNumber/100;
    const x=(w-side)*el('crop-x').valueAsNumber/100;
    const y=(h-side)*el('crop-y').valueAsNumber/100;
    const canvas=el('crop-preview');
    canvas.getContext('2d').drawImage(cropImage,x,y,side,side,0,0,canvas.width,canvas.height);
  }
  function loadCrop(){
    const page=pages[el('crop-page').selectedIndex];
    cropImage=null;el('crop-use').disabled=true;
    if(!page || !el('page-crop').open)return;
    const img=new Image();
    img.onload=()=>{
      if(pages[el('crop-page').selectedIndex]!==page || !el('page-crop').open)return;
      cropImage=img;drawCrop();el('crop-use').disabled=false;
    };
    img.src=page.data;
  }
  el('page-crop').ontoggle=loadCrop;
  el('crop-page').onchange=loadCrop;
  for(const id of ['crop-x','crop-y','crop-size'])el(id).oninput=drawCrop;
  el('crop-use').onclick=()=>usePhoto(async()=>{
    const blob=await new Promise(resolve=>el('crop-preview').toBlob(resolve,'image/jpeg',.92));
    if(!blob)throw Error('Der Ausschnitt konnte nicht erstellt werden.');
    return blob;
  });
  function renderPages(){
    el('page-crop').hidden=!pages.length;
    if(!pages.length){
      el('page-crop').open=false;
      el('crop-preview').width=480;
    }
    el('crop-page').replaceChildren(...pages.map(page=>new Option(page.name)));
    loadCrop();
    el('import-page-list').replaceChildren(...pages.map((page,index)=>{
      const li=document.createElement('li'),remove=document.createElement('button');
      li.append(page.name);
      remove.type='button';remove.textContent='Entfernen';
      remove.onclick=()=>{pages.splice(index,1);renderPages();};
      li.append(remove);return li;
    }));
  }
  function clearPages(){pages=[];renderPages();}
  for(const id of ['import-camera','import-files']){
    el(id).onchange=()=>{
      const files=Array.from(el(id).files);
      el(id).value='';
      job(async active=>{
        if(files.length+pages.length>maxPages)throw Error('Wähle höchstens vier Seiten.');
        const added=[];
        for(const file of files)added.push({name:file.name,data:await preparePage(file)});
        if(active()){pages.push(...added);renderPages();feedback(importStatus);}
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
    showPhoto(value);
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
    wrap.querySelector('button').onclick=()=>{wrap.remove();dirty=true;};
    container.append(wrap);
    return name;
  }
  function edit(d) {
    fields.title.value=d.title; fields.description.value=d.description;
    fields.servings.value=d.baseServings??''; fields.prep.value=d.prepMinutes??'';
    fields.cook.value=d.cookMinutes??''; fields.total.value=d.totalMinutes??''; fields.active.value=d.activeMinutes??''; setPhoto(d.image??''); fields.steps.value=d.steps.join('\n');
    fields.source.value=d.source;container.replaceChildren();d.ingredients.forEach(ingredient);
    showEditorStage(false);
  }
  function showEditorStage(showPreview) {
    el('house-preview').hidden=!showPreview;
    el('house-editor-input').hidden=showPreview;
    el('house-open-preview').hidden=showPreview;
    el('house-revise').hidden=!showPreview;
    el('house-save').hidden=!showPreview;
  }
  function read() {
    return validateDraft({title:fields.title.value.trim(),description:fields.description.value.trim(),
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
    clearPages();generation++;busy=false;dirty=false;target=household();id=row?.id??crypto.randomUUID();revision=row?.revision??0;
    preview=null;edit(row?repairImportedDraft(row.draft):blank());el('house-import').hidden=!!row;el('house-import').open=false;
    el('house-import-url').value='';el('house-ai-text').value='';feedback(status);feedback(importStatus);feedback(photoStatus);pasteTarget.hidden=true;pasteField.replaceChildren();
    el('house-reload-recipe').hidden=true;el('house-delete').hidden=!row;
    el('house-editor-title').textContent=row?'Rezept bearbeiten':'Rezept erfassen';
    setBusy(false);if(!dialog.open)dialog.showModal();
    dialog.focus({preventScroll:true});dialog.scrollTop=0;
  }
  function setBusy(value){
    busy=value;
    for(const key of ['house-read-link','house-read-ai','house-reload-recipe','house-delete','house-source-image','house-paste-photo','house-choose-photo','house-remove-photo'])el(key).disabled=value;
    el('house-save').disabled=value||!preview;el('house-editor-input').inert=value;el('house-open-preview').disabled=value;el('house-revise').disabled=value;
  }
  function close(){
    if(!busy && (!dirty||confirm('Entwurf verwerfen?')))dialog.close();
  }
  dialog.addEventListener('cancel',event=>{event.preventDefault();close();});
  dialog.addEventListener('close',()=>{clearPages();generation++;preview=null;edit(blank());el('house-ai-text').value='';el('house-import-url').value='';});
  el('house-editor-close').onclick=close;
  form.addEventListener('input',()=>{dirty=true;});
  el('house-add-ingredient').onclick=()=>{dirty=true;ingredient(blankIngredient()).focus();};
  async function job(action,notice=status) {
    if(busy || !target || target!==household())return;
    const turn=generation;setBusy(true);
    const active=()=>turn===generation && target===household() && dialog.open;
    try{await action(active);}catch(e){
      if(active()){
        feedback(notice,messages[e.code] || (e.code==='23505'?'Dieser Link ist bereits gespeichert. Bitte bearbeite das bestehende Rezept.':e.message),true);
        notice.scrollIntoView({block:'nearest'});
        if(e.code==='40001')el('house-reload-recipe').hidden=false;
      }
    }finally{if(active())setBusy(false);}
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
      setPhoto(value);dirty=true;pasteTarget.hidden=true;pasteField.replaceChildren();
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
  el('house-remove-photo').onclick=()=>{setPhoto();dirty=true;feedback(photoStatus);};
  fields.image.addEventListener('input',()=>{
    photo='';
    let value='';
    try {value=canonicalSource(fields.image.value);}catch{}
    showPhoto(value);feedback(photoStatus);
  });
  function fromSource(mode) {
    if(dirty && !confirm('Den Entwurf durch den Import ersetzen?'))return;
    job(async active=>{
      const url=mode==='photo'?'':canonicalSource(el('house-import-url').value), text=el('house-ai-text').value.trim();
      if(mode==='photo' && !pages.length)throw Error('Wähle zuerst die Rezeptseiten.');
      if(mode!=='photo' && !url && !(mode==='ai'&&text))throw Error('Füge einen Rezeptlink oder für den KI-Import einen Rezepttext ein.');
      feedback(importStatus,'Rezept wird eingelesen …');
      const result=await account().importRecipe(target,{url,text:mode==='ai'?text:'',mode,...(mode==='photo'?{pages:pages.map(page=>page.data)}:{})});
      if(!active())return;
      const d=result.draft;
      const imported={...d,source:canonicalSource(result.source),ingredients:parseIngredientLines(d.lines)};
      edit(imported);
      dirty=true;el('house-import').open=false;feedback(importStatus);
      let correction='';
      try {preview=read();}catch(error){preview=null;correction=error.message;}
      if(mode==='photo'){
        const warnings=[...(d.review||[])];
        if(!d.baseServings)warnings.push('Portionen fehlen.');
        if([d.prepMinutes,d.cookMinutes,d.activeMinutes,d.totalMinutes].every(n=>n==null))warnings.push('Zeitangaben fehlen.');
        correction=[correction,...warnings].filter(Boolean).join(' ');
      }
      showPreview(imported,correction);
      if(mode==='photo'){
        imported.ingredients.forEach((row,i)=>{
          if(row.quantity==null)el('house-preview-ingredients').children[i].classList.add('import-uncertain');
        });
      }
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
    el('house-preview-correction').textContent=correction?'Vor dem Speichern bearbeiten. '+correction:'';
    el('house-preview-name').textContent=draft.title;
    el('house-preview-description').textContent=draft.description;
    el('house-preview-meta').textContent=[
      draft.baseServings!=null?draft.baseServings+' Portionen':'',
      draft.activeMinutes!=null?draft.activeMinutes+' Min. aktiv':'',
      draft.prepMinutes!=null?draft.prepMinutes+' Min. Zubereitung':'',
      draft.cookMinutes!=null?draft.cookMinutes+' Min. Kochzeit':'',
      draft.totalMinutes!=null?draft.totalMinutes+' Min. insgesamt':''
    ].filter(Boolean).join(' · ');
    const image=el('house-preview-image');
    image.hidden=!draft.image;
    if(draft.image)image.src=draft.image;else image.removeAttribute('src');
    setRecipeSourceLink(el('house-preview-source'),draft.source);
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
    el('house-editor-title').textContent='Rezept bearbeiten';showEditorStage(false);preview=null;feedback(status);fields.title.focus();
  };
  el('house-reload-recipe').onclick=()=>{
    if(!confirm('Deine Änderungen verwerfen und die gespeicherte Version laden?'))return;
    job(async active=>{await account().refresh();if(active()){const row=findRow(id);if(row)open(row);}});
  };
  el('house-save').onclick=()=>job(async active=>{
    if(!preview)return;
    feedback(status,'Rezept wird gespeichert …');
    if(!revision && preview.source){
      await account().refresh();if(!active())return;
      const existing=findSource(preview.source);
      if(existing){
        if(!confirm('Dieser Link ist bereits gespeichert. Das bestehende Rezept mit diesem Entwurf aktualisieren?')){status.textContent='Der Entwurf ist noch offen. Du kannst ihn weiter bearbeiten.';return;}
        id=existing.id;revision=existing.revision;
      }
    }
    const result=await account().saveRecipe(target,id,revision,preview);
    if(active()){dirty=false;dialog.close();onSaved(id,result?.refreshed!==false);}
  });
  el('house-source-image').onclick=()=>job(async active=>{
    const url=canonicalSource(fields.source.value);
    if(!url)throw Error('Gib zuerst die Rezeptquelle ein.');
    feedback(photoStatus,'Rezeptbild wird geladen …');
    const result=await account().importRecipe(target,{url,text:'',mode:'link'});
    if(active()){
      if(!result.draft.image)throw Error('Die Quelle enthält kein Rezeptbild. Du kannst einen Bildlink eingeben.');
      setPhoto(result.draft.image);dirty=true;feedback(photoStatus,'Rezeptbild in den Entwurf übernommen.');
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
