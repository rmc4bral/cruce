import {db,matches,info,market,details,assemblies} from './fuentes/completo.js'
import assert from 'node:assert/strict'
let bad=[]
for(let r of db){let result=matches(r[0]+' '+r[1]);if(!result.includes(r)||result.length!==1)bad.push([r[0],r[1],result.length]);info(r)}
assert.deepEqual(bad.slice(0,5),[])
console.log('total',db.length,'WK',db.filter(x=>x[0]==='MANN-FILTER'&&x[1].startsWith('WK')).length,'bad',bad.length,bad.slice(0,10))
let wk=matches('Mann WK8102')[0]
for(let q of ['WK 8102','WK-8102','MANN-FILTER WK 8102','wk8102','mann wk8102','WK810/2','4011558954406'])assert.deepEqual(matches(q),[wk])
for(let q of ['RE62419','FCD0188','BR1087P','P551424','FS19839'])assert(info(matches(q)[0]).choices.includes(wk))
for(let q of ['P945/X','AF26086','AT171853','bl-2126','W925'])assert.equal(matches(q).length,1,q)
const fleet=db.filter(r=>r[0]==='Fleetguard')
console.log('Fleetguard',fleet.length)
for(let c of ['LF3000','AH19037','FF5052','FS1280']){
 let r=matches(c)[0]
 assert(r[2][0]&&details.has(r))
 for(let brand of ['','FEETGUARD','Fleetguard','FLEET GUARD','FLETGUARD','fleetgard'])for(let sep of ['',' ','-'])assert.deepEqual(matches(brand+' '+c.slice(0,2)+sep+c.slice(2)),[r])
 const choices=info(r).choices
 assert(choices.some(x=>x[0]==='MANN-FILTER'))
 for(let x of choices)assert(info(x).choices.includes(r))
 console.log(c,choices.map(x=>x[1]))
}
import {compatibility,tono} from './src/compatibility.js'
const byCode=q=>matches(q)[0]
const compare=(a,b)=>compatibility(byCode(a),byCode(b))
const air=compare('AF26086','XA96086')
assert(air.same>=4)
assert(air.percent>=50)
assert(compare('W925','WO-712').percent<25)
assert(compare('W925','WO-712').different>=2)
assert(compare('WK8102','FCD-0188').same>=2)
const pairs=new Set(),scored=new Set()
for(const r of db)for(const x of info(r).choices){
 const key=[r,x].map(z=>z.slice(0,2).join(' ')).sort().join('|')
 pairs.add(key)
 const s=compatibility(r,x)
 if(s.percent==null)continue
 scored.add(key)
 assert(s.comparable>=2&&s.sameKind)
 assert(s.percent>=0&&s.percent<=99)
 assert.equal(s.percent,compatibility(x,r).percent)
 assert(s.percent>=0)
}
console.log(pairs.size,'pares,',scored.size,'con porcentaje')
import {fitments,machines,machineFor,suggestions} from './fuentes/completo.js'
const re=byCode('RE60021')
assert.equal(info(re).kind,'combustible')
for(const q of ['5082E','5090E','tractor John Deere 5090 E','JD 5082-E','Modelo 5090E']){
 const machine=machineFor(q)
 assert(machine&&machine.rows.includes(re),q)
 assert(matches(q).includes(re))
 assert(fitments.get(re).get(machine).endsWith('/p/RE60021'))
}
assert.equal(machineFor('5090E').model,'5090E')
assert.notEqual(machineFor('5090E'),machineFor('5090EH'))
assert.equal(suggestions('5090E')[0].model,'5090E')
assert.equal(machineFor('5090EXXXX'),undefined)
assert(!fitments.has(byCode('MANN WK8118')))
let applications=0
for(const [row,models] of fitments){
 assert.equal(row[0],'John Deere')
 for(const [m,url] of models){
  assert(m.rows.includes(row))
  assert.equal(machineFor('Modelo '+m.model),m)
  assert(/^https:\/\/(shop|www)\.deere\.com/.test(url))
  applications++
 }
}
console.log({modelos:machines.size,filtros:fitments.size,aplicaciones:applications})
// Reemplazos indirectos y tolerancia
const opciones=q=>info(byCode(q)).choices.map(x=>x[1])
for(const [a,...bs] of [['RE504836','W 1023','WO-761','LF16243','P550779'],['RE62419','WK 8102','FS19839']])for(const b of bs)assert(opciones(a).map(x=>x.replace(/\s/g,'')).includes(b.replace(/\s/g,'')),a+' '+b)
{const r=byCode('LF9009'),x=info(r).choices.find(x=>x[1]==='P553000');if(x)assert(/Filtroni|XL1748X/.test((await import('./fuentes/completo.js')).cross.get(r).get(x).caption))}
assert(!opciones('AF26086').includes('XA96085'))
assert.equal(compare('W1023','WO-761').checks.find(c=>c.k==='Altura').state,'same')
console.log('Todo en orden')
// Conjuntos y fotos
import {assemblies as sets,conjuntos} from './fuentes/completo.js'
import {propias} from './fuentes/fotos.js'
const par=q=>sets.get(byCode(q)).parts.map(x=>x[1].replace(/\s/g,''))
assert.deepEqual(par('MANN C27-1340'),['C271340','CF1651']);assert.deepEqual(par('CF 1651'),['C271340','CF1651'])
assert.deepEqual(par('WAP-181'),['WAP-181','WAP-181-S']);assert.deepEqual(par('AF27857'),['AF27857','AF26678'])
assert(conjuntos.filtros>1400)
for(const [r,s] of sets){assert(s.parts.includes(r)&&s.parts[0]!==s.parts[1]&&/^https:/.test(s.url));assert.equal(s.stage,s.parts[0]===r?'Primario':'Secundario')}
const foto=(q,n)=>assert(propias(byCode(q)).some(u=>u.includes(n)),q+' '+propias(byCode(q)))
foto('C27-1340','/C_27_1340?');foto('W950/26','/W_950.26-1?');foto('WK8102','/WK_8102-1?');foto('C 17225/3','/C_17_225.3?');foto('XA9651','/XA9651500x500.jpg')
console.log('Conjuntos y fotos en orden',conjuntos)

// Un mismo código original con «V» o ceros adelante comparte sus reemplazos
for(const q of ['AGCO V836339371','V836339371','836339371'])for(const c of ['P945x','FCD-0796','P556287','FF4052A'])assert(info(byCode(q)).choices.some(x=>x[1].replace(/\s/g,'')===c),q+' '+c)
for(const [q,c] of [['3405418M2','FF167A'],['3405418M2','FCD-0296'],['3757038M2','LF16028'],['X220184','V837079718']])assert(info(byCode(q)).choices.some(x=>x[1]===c),q+' '+c)
console.log('Códigos originales unificados')
// Medidas oficiales de AGCO
{const r=byCode('AGCO V836339371');assert.deepEqual(r[2],[110,84]);for(const c of ['P945x','FCD-0796']){const s=compatibility(r,info(r).choices.find(x=>x[1].replace(/\s/g,'')===c));assert(s.percent>0&&s.different===0,c+' '+JSON.stringify(s))}}
console.log('Medidas de AGCO en orden')

// Columna Compatible: color según el porcentaje
assert.deepEqual([null,0,24,25,50,51,75,76,99].map(tono),['','rojo','rojo','naranja','naranja','amarillo','amarillo','verde','verde'])
{const r=byCode('AGCO V836339371');for(const c of ['P945x','FCD-0796','P556287'])assert.equal(compatibility(r,info(r).choices.find(x=>x[1].replace(/\s/g,'')===c)).percent,99,c)}
console.log('Compatibilidad en orden')

// Originales sin medidas: referencia en otro reemplazo, nunca en el mismo
{let con=0;for(const r of db)for(const x of info(r).choices){const s=compatibility(r,x);if(s.ref){con++;assert(s.ref!==r&&s.ref!==x)}}assert(con>3000);console.log('Comparaciones con referencia',con)}
{const s=compare('RE541922','WK8187');assert.equal(s.ref,null);assert.equal(s.percent,99)}
assert(compare('RE504836','W1023').percent>75);assert(compare('T19044','WO-660').percent>75)
// Coherencia física de las medidas cargadas
{let n=0;for(const r of db){const [h,e,i]=r[2]||[];if(e!=null&&i!=null&&i>e&&['Fleetguard','Filtroni','Donaldson'].includes(r[0]))assert.fail('Ø interior mayor que el exterior: '+r[0]+' '+r[1]+' '+r[2]);if(h||e)n++}console.log('Registros con medidas',n)}
assert.equal(compare('C27-1340','AF27857').percent,99);assert.equal(compare('AGCO V836339371','FF4052A').percent>75,true)

// Mejor equivalencia: nunca hay otra de la lista con más porcentaje.
{
 const {mejorEquivalencia,compatibility}=await import('./src/compatibility.js')
 const {db,info}=await import('./fuentes/completo.js')
 let n=0
 const l=db.filter(r=>info(r).choices.length)
 for(let i=0;i<l.length;i+=40){
  const r=l[i],rows=info(r).choices,m=mejorEquivalencia(r,rows),max=Math.max(-1,...rows.map(x=>{const c=compatibility(r,x);return c.ref&&c.percent<=50&&!['MANN-FILTER','WEGA','Donaldson','Fleetguard','Filtroni','LANSS'].includes(x[0])?-1:c.percent??-1}))
  if((m?.percent??-1)!==max)throw Error('Mejor equivalencia incorrecta: '+r[0]+' '+r[1])
  if(!m)throw Error('Sin equivalencia destacada: '+r[0]+' '+r[1])
  n++
 }
 console.log('Mejor equivalencia verificada en',n,'filtros')
}
