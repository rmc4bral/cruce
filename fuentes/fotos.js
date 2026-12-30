// Fotos publicadas por los fabricantes. Se muestran desde sus propios sitios; no se copian al proyecto.
const MANN='https://s7g10.scene7.com/is/image/mannhummel/',FILTRONI='https://cdn.shopify.com/s/files/1/0506/2472/5199/files/'
// «C271340» se publica como C_27_1340 y «W 950/26» como W_950.26
export function nombreMann(codigo){
 const m=codigo.replace(/\s+/g,'').match(/^([A-Za-z]+)(\d+)((?:\/[\d-]+)*)([A-Za-z]*)(.*)$/)
 if(!m||m[5])return null
 const n=m[2].length===5||m[2].length===6?m[2].slice(0,2)+'_'+m[2].slice(2):m[2]
 return m[1].toUpperCase()+'_'+n+m[3].replace(/\//g,'.')+(m[4]?'_'+m[4].toLowerCase():'')
}
export function propias(r){
 if(r[0]==='MANN-FILTER'){
  const n=nombreMann(r[1])
  return n?[n,n+'-1'].map(x=>MANN+x+'?wid=600&hei=600&fit=constrain'):[]
 }
 if(r[0]==='Filtroni')return [FILTRONI+r[1]+'500x500.jpg',FILTRONI+r[1]+'_500x500.jpg']
 return []
}
