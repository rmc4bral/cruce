// Suma a los cruces publicados los indirectos que calcula construir.mjs.
import {db,cross,info,attributes,assemblies,fitments,archived} from './data.js'
import {armarConjuntos} from './conjuntos.js'
import indirectos from './indirectos.json' with {type:'json'}
const cifras=s=>s.toUpperCase().replace(/[^A-Z0-9]/g,'').replace(/^V?0*/,'')
const [urls,filas]=indirectos
for(const [a,b,p,u] of filas){
 const r=db[a],x=db[b],puente=db[p]
 if(r[0]===x[0]||info(r).choices.includes(x))continue
 if(!cross.has(r))cross.set(r,new Map())
 cross.get(r).set(x,{url:urls[u],caption:cifras(puente[1])===cifras(r[1])?'Mismo número en '+puente[0]:'Indirecto por '+puente[1]})
}
export const conjuntos=armarConjuntos({db,info,attributes,assemblies,fitments,archived})
export * from './data.js'
