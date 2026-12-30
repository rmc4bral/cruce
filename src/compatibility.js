import {attributes,details,info,assemblies,archived,cross} from '../fuentes/completo.js'
import {propias} from '../fuentes/fotos.js'
import {cercano,tolera,rosca,comparar,medidas,juntaPosible,REVISAR} from '../motor.mjs'

// Hosts de los fabricantes: sirven para avisar cuándo un dato viene de terceros.
const hosts={'MANN-FILTER':'mann-filter.com',Fleetguard:'fleetguard.com',WEGA:'wega.com.ar',Filtroni:'filtroni.com',Donaldson:'donaldson.com','John Deere':'deere.com.ar',AGCO:'parts.agcocorp.com'}
function official(r){
 const host=r[3]?.match(/^https:\/\/(?:www\.)?([^/]+)\//)?.[1]
 return !!host&&(host===hosts[r[0]]||r[0]==='John Deere'&&/(^|\.)deere\.com$/.test(host))
}
const isMeasure=/^(Altura|Largo|Ancho|Ø )/
function fields(r){
 const raw=attributes.get(r)
 const data=raw?{...raw}:Object.fromEntries(details.get(r)?.[1]||[])
 if(!raw){
  ;['Altura','Ø exterior','Ø interior'].forEach((k,i)=>{if(r[2][i]!=null)data[k]=String(r[2][i])})
  for(const v of (r[4]||'').split(' · ')){
   if(v.startsWith('Rosca '))data.Rosca=v.slice(6)
   if(v.startsWith('Sello '))data.Sello=v.slice(6)
  }
 }
 if(assemblies.has(r)&&!assemblies.get(r).nuevo)data.Etapa=assemblies.get(r).stage
 if(data.Rosca){
  // Separate the nominal diameter and pitch from the standard and fit.
  const t=data.Rosca.toUpperCase().replace(/["″]/g,'').replace('½',' 1/2').replace('¼',' 1/4').replace(',','.').replace('×','X').trim()
  const parts=t.match(/^((?:M?\d+(?:\.\d+)? +)?(?:M?\d+(?:\.\d+)?(?:\/\d+)?)) *[-X] *(\d+(?:\.\d+)?)(?: *-? *((?:UN[FS]?|6H).*?))?$/)
  if(parts){
   data.Rosca=parts[1].replace(/\.00 /,' ').replace(/ +/g,' ')+' × '+parts[2]
   if(parts[3])data['Norma y clase de rosca']=parts[3]
  }else if(!/\d/.test(t))delete data.Rosca
 }
 if(data.Junta){
  const vals=data.Junta.replace(/mm/gi,'').split(/[xX×]/).map(v=>Number(v.trim().replace(',','.')))
  if(vals.length===2&&vals.every(x=>x>0)&&!juntaPosible([Math.min(...vals),Math.max(...vals)],rosca(data.Rosca||raw?.Rosca)))delete data.Junta
  else if(vals.length===2&&vals.every(x=>x>0)){
   data['Ø int. junta']=String(Math.min(...vals));data['Ø ext. junta']=String(Math.max(...vals))
  }
 }
 return data
}
function value(k,s){
 if(s==null||s==='')return null
 if(k==='Rosca')return s
 if(k==='Norma y clase de rosca')return s.replace(/[- ]/g,'')
 if(isMeasure.test(k)){
  const clean=String(s).replace(/mm$/i,'').trim().replace(',','.')
  return /^\d+(\.\d+)?$/.test(clean)&&+clean>0?String(+clean):null
 }
 return String(s).toUpperCase().replace(/\s/g,'').replaceAll(',','.').replaceAll('×','X')
}
// Los catálogos redondean distinto: 3 mm o 2 % cuentan como la misma medida.
function igual(k,a,b){
 if(a===b)return true
 if(/junta/.test(k))return tolera(+a,+b,4,.04)
 if(isMeasure.test(k))return cercano(+a,+b)
 return /^Rosca/.test(k)&&rosca(a)!=null&&rosca(a)===rosca(b)
}
const REEMPLAZOS=['MANN-FILTER','WEGA','Donaldson','Fleetguard','Filtroni','LANSS']
const DEL_CUERPO=['Altura','Ø exterior','Ø interior','Largo','Ancho','Rosca','Ø int. junta','Ø ext. junta','Etapa']
const medido=f=>!!((f.Altura&&f['Ø exterior'])||(f.Largo&&f.Ancho))
// Un original sin medidas se representa con otro reemplazo publicado, distinto del que se compara.
function referencia(original,otro){
 return info(original).choices.filter(x=>x!==otro&&REEMPLAZOS.includes(x[0])&&info(x).kind===info(original).kind&&!/^Indirecto/.test(cross.get(original)?.get(x)?.caption||'')&&medido(fields(x)))
  .sort((p,q)=>archived.has(p)-archived.has(q)||REEMPLAZOS.indexOf(p[0])-REEMPLAZOS.indexOf(q[0])||p[1].localeCompare(q[1]))[0]
}
export function compatibility(a,b){
 let x=fields(a),y=fields(b),ref=null
 const oa=!REEMPLAZOS.includes(a[0]),ob=!REEMPLAZOS.includes(b[0])
 if(oa!==ob&&!medido(oa?x:y)){
  ref=referencia(oa?a:b,oa?b:a)||null
  if(ref){
   const f=Object.fromEntries(Object.entries(fields(ref)).filter(([k])=>DEL_CUERPO.includes(k)))
   if(oa)x={...f,...x};else y={...f,...y}
  }
 }
 const kind=info(a).kind
 const panel=(x.Largo&&x.Ancho)||(y.Largo&&y.Ancho)
 const threaded=x.Rosca||y.Rosca||x['Rosca de salida']||y['Rosca de salida']
 const keys=panel?['Largo','Ancho','Altura']:['Altura','Ø exterior']
 if(!panel&&!threaded)keys.push('Ø interior')
 if(threaded)keys.push('Rosca','Norma y clase de rosca','Ø int. junta','Ø ext. junta')
 for(const k of ['Ø exterior B','Ø interior C','Ø interior','Etapa','Rosca de salida','Rosca de entrada','Entrada','Salida','Ø interior 2','Ø exterior 2','Ø int. extremo mayor','Separación de agua emulsionada']){
  if((x[k]||y[k])&&!keys.includes(k))keys.push(k)
 }
 if(!threaded)keys.push('Sello')
 if(kind==='aceite'||info(b).kind==='aceite')keys.push('Válvula bypass')
 keys.push('Eficiencia','Caudal nominal','Aplicación confirmada')
 const checks=keys.map(k=>{
  const left=value(k,x[k]),right=value(k,y[k])
  const known=left!=null&&right!=null
  return {k,a:x[k],b:y[k],state:!known?'missing':igual(k,left,right)?'same':'different'}
 })
 // La norma de la rosca (UN, UNF) se muestra, pero no puntúa: es la misma rosca.
 const puntua=checks.filter(c=>c.k!=='Norma y clase de rosca')
 const same=puntua.filter(c=>c.state==='same').length
 const different=puntua.filter(c=>c.state==='different').length
 const comparable=same+different
 const sameKind=kind===info(b).kind&&!kind.startsWith('catálogo')
 let percent=null
 if(comparable>=2&&sameKind){
  // Sobre los datos que publican las dos marcas. Nunca 100 %: siempre queda algo por confirmar.
  const mx=medidas(x),my=medidas(y),roscado=mx.rosca||my.rosca
  // Una diferencia leve (el reborde, o el alto en un filtro roscado) resta poco.
  const leve=c=>isMeasure.test(c.k)&&!/junta/.test(c.k)&&(c.k==='Altura'&&roscado?tolera(+value(c.k,c.a),+value(c.k,c.b),25,.2):tolera(+value(c.k,c.a),+value(c.k,c.b),6,.04))
  const puntos=puntua.reduce((n,c)=>n+(c.state==='same'?1:c.state==='different'&&leve(c)?.75:0),0)
  percent=Math.min(99,Math.round(100*puntos/comparable))
  if(puntua.some(c=>c.state==='different'&&/^(Rosca|Etapa|Ø (int|ext)\. junta)/.test(c.k)))percent=Math.min(percent,24)
  else if(comparar(mx,my).nivel===REVISAR)percent=Math.min(percent,50)
 }
 return {ref,checks,sameKind,percent,same,different,comparable,total:puntua.length,historical:archived.has(a)||archived.has(b),unverified:!official(a)||!official(b)}
}

// El de mayor porcentaje. Si empatan: medidas propias, más datos coincidentes, foto publicada y orden de marcas.
// Si ninguno tiene porcentaje, el cruce publicado con menos dudas, que se muestra como S/D.
// Un original comparado con medidas prestadas y 50 % o menos no se recomienda: esa diferencia es de otro filtro.
export function mejorEquivalencia(r,rows){
 const lista=rows.map((x,orden)=>{
  const c=compatibility(r,x),marca=REEMPLAZOS.includes(x[0])
  return {x,percent:c.ref&&!marca&&c.percent<=50?null:c.percent,propio:!c.ref,same:c.same,different:c.different,marca,foto:propias(x).length>0,orden,
   indirecto:/^Indirecto/.test(cross.get(r)?.get(x)?.caption||'')}
 })
 const medidos=lista.filter(m=>m.percent!=null)
 if(medidos.length)return medidos.sort((a,b)=>b.percent-a.percent||b.propio-a.propio||b.same-a.same||b.foto-a.foto||a.orden-b.orden)[0]
 return lista.sort((a,b)=>a.different-b.different||a.indirecto-b.indirecto||b.same-a.same||b.marca-a.marca||b.foto-a.foto||a.orden-b.orden)[0]||null
}

export const tono=p=>p==null?'':p<25?'rojo':p<=50?'naranja':p<=75?'amarillo':'verde'
