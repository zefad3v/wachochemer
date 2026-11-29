const maxPhotoLength=96000;
const jpeg=/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/;

export function isRecipePhoto(value) {
  return typeof value==='string' && value.length<=maxPhotoLength &&
    value.startsWith('data:image/jpeg;base64,/9j/') && jpeg.test(value) &&
    (value.length-'data:image/jpeg;base64,'.length)%4===0;
}

export async function compressRecipePhoto(file) {
  if (!file.type.startsWith('image/') || file.type==='image/svg+xml' || file.size>25*1024*1024)
    throw Error('Wähle ein Foto bis 25 MB.');
  const url=URL.createObjectURL(file);
  try {
    const image=new Image();
    image.src=url;
    try {await image.decode();}
    catch {throw Error('Dieses Bildformat konnte nicht geöffnet werden. Verwende ein JPEG oder PNG.');}
    const canvas=document.createElement('canvas');
    const context=canvas.getContext('2d');
    if (!context || !image.naturalWidth || !image.naturalHeight) throw Error('Das Foto konnte nicht verarbeitet werden.');
    for (const [size,quality] of [[720,.83],[640,.74],[480,.72],[320,.7]]) {
      const scale=Math.min(1,size/Math.max(image.naturalWidth,image.naturalHeight));
      canvas.width=Math.max(1,Math.round(image.naturalWidth*scale));
      canvas.height=Math.max(1,Math.round(image.naturalHeight*scale));
      context.fillStyle='#fff';
      context.fillRect(0,0,canvas.width,canvas.height);
      context.drawImage(image,0,0,canvas.width,canvas.height);
      const data=canvas.toDataURL('image/jpeg',quality);
      if (isRecipePhoto(data)) return data;
    }
    throw Error('Das Foto konnte nicht ausreichend verkleinert werden.');
  } finally {
    URL.revokeObjectURL(url);
  }
}
