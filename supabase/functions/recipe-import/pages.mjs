const prefix='data:image/jpeg;base64,';
export function validPage(page) {
  if(typeof page!=='string' || page.length>1400000 || !page.startsWith(prefix))return false;
  const encoded=page.slice(prefix.length);
  if(encoded.length%4 || !/^[A-Za-z0-9+/]+={0,2}$/.test(encoded))return false;
  const bytes=atob(encoded), byte=i=>bytes.charCodeAt(i);
  if(byte(0)!==255 || byte(1)!==216 || byte(bytes.length-2)!==255 || byte(bytes.length-1)!==217)return false;
  let dimensions=false;
  for(let offset=2;offset+4<bytes.length;) {
    if(byte(offset)!==255)return false;
    const marker=byte(offset+1), length=byte(offset+2)*256+byte(offset+3);
    if(length<2 || offset+2+length>bytes.length-2)return false;
    if(marker===192 || marker===194){
      const height=byte(offset+5)*256+byte(offset+6), width=byte(offset+7)*256+byte(offset+8);
      dimensions=length>=8 && height>0 && width>0 && Math.max(height,width)<=2560;
    }
    if(marker===218)return dimensions;
    offset+=2+length;
  }
  return false;
}
