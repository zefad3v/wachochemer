// Document pages need more detail than the small, persistable dish thumbnail.
export const maxPages = 4;
export const maxPageChars = 1400000;
export async function preparePage(file) {
  if (!file.size || file.size > 20*1024*1024) throw Error('Pro Seite sind bis zu 20 MB möglich.');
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
    const scale=Math.min(1,2560/Math.max(img.naturalWidth,img.naturalHeight));
    const canvas=document.createElement('canvas');
    canvas.width=Math.max(1,Math.round(img.naturalWidth*scale));
    canvas.height=Math.max(1,Math.round(img.naturalHeight*scale));
    const ctx=canvas.getContext('2d');
    ctx.fillStyle='white';
    ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.drawImage(img,0,0,canvas.width,canvas.height);
    for (const quality of [.92,.85,.78]) {
      const page=canvas.toDataURL('image/jpeg',quality);
      if(page.startsWith('data:image/jpeg;base64,') && page.length<=maxPageChars)return page;
    }
    throw Error('Die Seite ist zu gross. Schneide Ränder ab und versuche es erneut.');
  } finally { URL.revokeObjectURL(url); }
}
