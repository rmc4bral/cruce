// Filtros que trabajan juntos (primario y secundario). Parte de pares publicados y los traslada a las marcas equivalentes.
import {medidas,comparar} from '../motor.mjs'
import {parejasFiltroni} from './filtroni-datos.js'
import extra from './extra.json' with {type:'json'}

// Pares leídos en la ficha del fabricante.
const FICHAS=[
 ['MANN-FILTER','C 271340','CF 1651','https://www.mann-filter.com/ar-es/catalogo/resultados-de-busqueda/producto.html/c271340_mann-filter.html','Ficha MANN-FILTER'],
 ...[['AF26242','AF26678'],['AF25997','AF26211'],['AF1802','AF4523'],['AF1768M','AF1767'],['AF975M','AF976']].map(([p,s])=>['Fleetguard',p,s,'https://www.fleetguard.com/product/'+s,'Ficha Fleetguard'])
]
const norm=s=>s.toUpperCase().replace(/[^A-Z0-9]/g,'')
const ALTERNATIVAS=['MANN-FILTER','WEGA','Fleetguard','Donaldson','Filtroni','LANSS']

export function armarConjuntos({db,info,attributes,assemblies,fitments,archived}){
 const aire=db.filter(r=>info(r).kind==='aire'),porCodigo=new Map()
 for(const r of aire){const k=norm(r[1]);porCodigo.has(k)?porCodigo.get(k).push(r):porCodigo.set(k,[r])}
 const fila=(b,c)=>(porCodigo.get(norm(c))||[]).find(r=>r[0]===b)
 const med=new Map(),M=r=>{if(!med.has(r))med.set(r,medidas(attributes.get(r),r[2]));return med.get(r)}
 const etapa=r=>M(r).etapa||(/^Secund/.test(r[4]||'')?'secundario':/^Primar/.test(r[4]||'')?'primario':null)
 // El secundario va dentro del primario. Se tolera la pestaña del sello.
 const encaja=(p,s,estricto)=>{
  if(etapa(p)==='secundario'||etapa(s)==='primario')return false
  const a=M(p),b=M(s),hueco=Math.max(0,...a.inter)
  if(a.largo||b.largo)return !(a.diam||b.diam)
  if(a.diam&&b.diam&&b.diam>=a.diam)return false
  if(a.alto&&b.alto&&b.alto>a.alto*1.15)return false
  return !(estricto&&hueco>30&&b.diam&&b.diam>hueco*1.06)
 }
 const semillas=[]
 const sumar=(p,s,texto,url,estricto)=>{if(p&&s&&p!==s&&encaja(p,s,estricto))semillas.push({p,s,texto,url})}
 for(const [b,p,s,url,texto] of FICHAS)sumar(fila(b,p),fila(b,s),texto,url)

 // Kits de Filtroni: el enlace nombra los códigos de cada marca, primero el primario.
 for(const [,kit,tipo,url] of extra){
  if(tipo!=='kit de aire')continue
  const partes=url.split('/products/')[1].split('-'),hallados=[]
  for(let i=0;i<partes.length;i++){
   if(!/\d{3}/.test(partes[i])||/^(aa|sp)\d/.test(partes[i]))continue
   const doble=/^\d$/.test(partes[i+1]||'')?porCodigo.get(norm(partes[i]+partes[i+1])):null
   const filas=doble||porCodigo.get(norm(partes[i]))
   if(!filas)continue
   // Un número suelto solo sirve si es un código original largo.
   if(/^\d+$/.test(partes[i])&&partes[i].length<7)continue
   hallados.push({filas,i,fin:doble?++i:i})
  }
  const usadas=new Set()
  for(let j=0;j+1<hallados.length;j++)for(const p of hallados[j].filas){
   if(usadas.has(p[0])||hallados[j+1].i-hallados[j].fin>2)continue
   const s=hallados[j+1].filas.find(x=>x[0]===p[0]&&x!==p)
   if(s){usadas.add(p[0]);sumar(p,s,'Kit Filtroni '+kit,url)}
  }
 }
 for(const par of parejasFiltroni.trim().split(/\s+/)){
  let [p,s]=par.split('+').map(c=>fila('Filtroni',c))
  if(!p||!s)continue
  const da=M(p).diam,db=M(s).diam
  if(etapa(p)==='secundario'||etapa(s)==='primario'||da&&db&&db>da)[p,s]=[s,p]
  else if(!(etapa(p)||etapa(s)||da&&db))continue // no se sabe cuál es cuál
  sumar(p,s,'Indicado por Filtroni',p[3])
 }
 // WEGA identifica el secundario con el mismo código terminado en S.
 for(const s of aire)if(s[0]==='WEGA'&&/[/-]S$/.test(s[1])){
  const p=fila('WEGA',s[1].slice(0,-2))
  sumar(p,s,'Catálogo WEGA',s[3],true)
 }
 // John Deere: un primario y un secundario que figuran en los mismos modelos.
 const jd=aire.filter(r=>fitments.has(r)),afin=(a,b)=>{const x=fitments.get(a),y=fitments.get(b);let n=0;for(const m of x.keys())if(y.has(m))n++;return n<3?0:n/(x.size+y.size-n)}
 const P=jd.filter(r=>etapa(r)!=='secundario'),S=jd.filter(r=>etapa(r)==='secundario')
 const mejor=(r,l)=>l.map(x=>[afin(r,x),x]).sort((a,b)=>b[0]-a[0])[0]||[0]
 for(const s of S){
  const [v,p]=mejor(s,P)
  if(!v||mejor(p,S)[1]!==s)continue
  const seguidos=Math.abs(+s[1].replace(/\D/g,'')-p[1].replace(/\D/g,''))===1
  if(v>=.75||seguidos&&v>=.6)sumar(p,s,'Mismos modelos en John Deere',fitments.get(s).values().next().value)
 }

 // Traslado a las marcas que reemplazan a cada uno.
 const candidatos=new Map()
 const proponer=(r,c)=>{if(!candidatos.has(r))candidatos.set(r,[]);candidatos.get(r).push(c)}
 const ofrecer=(p,s,x,rango,texto)=>{const c={p,s,rango,texto:texto||x.texto,url:x.url};proponer(p,c);proponer(s,c)}
 const pares=r=>[r,...info(r).choices.filter(x=>info(x).kind==='aire'&&!archived.has(x)&&comparar(M(r),M(x)).nivel>0)]
 for(const x of semillas){
  ofrecer(x.p,x.s,x,0)
  const nombre='Equivale a '+x.p[0]+' '+x.p[1]+' con '+x.s[1]
  const ps=pares(x.p),ss=pares(x.s)
  for(const p of ps)for(const s of ss){
   if(p===x.p&&s===x.s||ps.includes(s)||ss.includes(p)||!encaja(p,s,true))continue
   if(p[0]===s[0])ofrecer(p,s,x,1,nombre)
   else if(p===x.p||s===x.s||ALTERNATIVAS.includes(p[0])!==ALTERNATIVAS.includes(s[0]))ofrecer(p,s,x,2,nombre)
  }
 }
 let nuevos=0
 for(const [r,lista] of candidatos){
  if(assemblies.has(r))continue
  // Un mismo filtro no puede ser primario en un conjunto y secundario en otro del mismo peso.
  const rango=Math.min(...lista.map(c=>c.rango)),buenas=lista.filter(c=>c.rango===rango)
  if(buenas.some(c=>c.p===r)&&buenas.some(c=>c.s===r))continue
  const votos=new Map()
  for(const c of buenas){const k=c.p===r?c.s:c.p;votos.set(k,(votos.get(k)||0)+1)}
  const orden=b=>{const i=ALTERNATIVAS.indexOf(b);return i<0?9:i}
  const otro=[...votos].sort((a,b)=>b[1]-a[1]||orden(a[0][0])-orden(b[0][0]))[0][0]
  const c=buenas.find(c=>c.p===otro||c.s===otro)
  assemblies.set(r,{parts:[c.p,c.s],stage:c.p===r?'Primario':'Secundario',application:c.texto,url:c.url,aliases:[],nuevo:true,rango})
  nuevos++
 }
 return {semillas:semillas.length,filtros:nuevos}
}
