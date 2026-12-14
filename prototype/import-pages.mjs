// Document pages need more detail than the small, persistable dish thumbnail.
export const maxPages = 4;
export const maxPageChars = 1400000;
const jpegPrefix='data:image/jpeg;base64,';
// Base64 needs four characters per three bytes, plus the data-URL prefix.
const byteBudget=3*Math.floor((maxPageChars-jpegPrefix.length)/4);

export async function preparePage(file) {
  if (!file.size) throw Error('Diese Datei ist leer. Wähle eine andere Aufnahme.');
  if (file.size > 20*1024*1024) throw Error('Die Originaldatei überschreitet 20 MiB. Wähle eine kleinere Aufnahme.');
  const bytes = new Uint8Array(await file.slice(0,32).arrayBuffer());
  const ascii = String.fromCharCode(...bytes);
  const supported = (bytes[0]===255 && bytes[1]===216 && bytes[2]===255)
    || ascii.startsWith('\x89PNG\r\n\x1a\n')
    || (ascii.startsWith('RIFF') && ascii.slice(8,12)==='WEBP')
    || (ascii.slice(4,8)==='ftyp' && /heic|heix|mif1/.test(ascii.slice(8)));
  if (!supported) throw Error('Wähle ein JPEG, PNG, WebP oder ein vom Gerät lesbares HEIC.');
  const url=URL.createObjectURL(file);
  try {
    const img=new Image();
    img.src=url;
    try {await img.decode();} catch {throw Error('Bild nicht lesbar. Exportiere die Seite als JPEG oder PNG.');}
    if(img.naturalWidth*img.naturalHeight>64000000)throw Error('Das Bild hat zu viele Pixel. Bitte schneide die Rezeptseite zu.');
    const longest=Math.max(img.naturalWidth,img.naturalHeight);
    const canvas=document.createElement('canvas');
    let edge=Math.min(2560,longest);
    // Keep small print at the original scale where possible. Below this floor
    // a separate detail photo is preferable to sacrificing further resolution.
    const floor=Math.min(1440,edge);
    while(true){
      canvas.width=Math.max(1,Math.round(img.naturalWidth*edge/longest));
      canvas.height=Math.max(1,Math.round(img.naturalHeight*edge/longest));
      const ctx=canvas.getContext('2d');
      if(!ctx)throw Error('Die Bildverarbeitung ist nicht verfügbar. Versuche es erneut.');
      ctx.fillStyle='white';
      ctx.fillRect(0,0,canvas.width,canvas.height);
      ctx.drawImage(img,0,0,canvas.width,canvas.height);
      let size;
      for(const quality of [.92,.85,.78,.72]){
        const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',quality));
        if(blob?.type!=='image/jpeg')throw Error('Das Bild konnte nicht als JPEG vorbereitet werden.');
        size=blob.size;
        if(size>0 && size<=byteBudget){
          return await new Promise((resolve,reject)=>{
            const reader=new FileReader();
            reader.onload=()=>resolve(reader.result);
            reader.onerror=()=>reject(Error('Die optimierte Seite konnte nicht gelesen werden.'));
            reader.readAsDataURL(blob);
          });
        }
      }
      if(edge===floor)break;
      edge=Math.max(floor,Math.floor(edge*Math.min(.98,Math.sqrt(byteBudget/size))));
    }
    throw Error('Für den Versand müsste die Schrift zu stark verkleinert werden. Fotografiere den Text in zwei Detailaufnahmen.');
  } finally { URL.revokeObjectURL(url); }
}
