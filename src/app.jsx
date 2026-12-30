import React,{useState as state} from 'react'
import {createRoot} from 'react-dom/client'
import {cercano,comparar,medidas} from '../motor.mjs'
import {propias} from '../fuentes/fotos.js'
import {compatibility,mejorEquivalencia,tono} from './compatibility.js'
import {machineFor,modelKey,fitments,suggestions,attributes,archived,imported,fleetIndex,market,cross,details,assemblies,db,brands,info,matches,source,original,fuel,clean,historical} from '../fuentes/completo.js'
const fmt=n=>n==null?'—':n.toLocaleString('es-AR'), title=r=>r[0]+' '+r[1]
const read=k=>{try{return JSON.parse(localStorage[k]||'[]')}catch{return []}}
function write(k,v){try{localStorage[k]=JSON.stringify(v)}catch{}}
function Icon({name}){
const d={copy:'M9 9H21V21H9ZM6 15H3V3H15V6',find:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6',book:'M3 3h7l2 2 2-2h7v17h-7l-2 1-2-1H3zM12 5v16',clock:'M3 10a9 9 0 1 1 1 6M3 4v6h6M12 7v6l4 2',clear:'M5 5l14 14M19 5L5 19',link:'M5 19 19 5M6 5h13v13',arrow:'M3 12h18m-7-7 7 7-7 7',check:'M4 12l5 5L20 6'}
return <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true"><path d={d[name]}/></svg>}
const marks={LANSS:'lanss.png','MANN-FILTER':'mann.svg',WEGA:'wega.png',AGCO:'agco.png',DONALDSON:'donaldson.png',FILTRONI:'filtroni.png',FLEETGUARD:'fleetguard.png',CUMMINS:'cummins.svg','JOHN DEERE':'deere.svg'}
// Busca la foto propia y, si el fabricante no la publica, la de un equivalente.
const encontradas=new Map()
function buscarFoto(r,evitar){
 const clave=title(r)+'|'+(evitar?title(evitar):'')
 if(!encontradas.has(clave)){
  const m=x=>medidas(attributes.get(x),x[2])
  const parecidos=info(r).choices.filter(x=>x!==evitar&&propias(x).length&&comparar(m(r),m(x)).nivel>0).sort((a,b)=>(a[0]!=='MANN-FILTER')-(b[0]!=='MANN-FILTER')).slice(0,6)
  const opciones=[r,...parecidos].flatMap(x=>propias(x).map(src=>({src,de:x})))
  encontradas.set(clave,(async()=>{
   for(const o of opciones){
    if(await new Promise(ok=>{const i=new Image();i.referrerPolicy='no-referrer';i.onload=()=>ok(i.naturalWidth>40);i.onerror=()=>ok(false);i.src=o.src}))return o
   }
   // Filtroni no siempre nombra la foto igual: se consulta su ficha pública.
   for(const x of [r,...parecidos].filter(x=>x[0]==='Filtroni').slice(0,2)){
    try{
     const src=(await (await fetch(x[3]+'.json')).json()).product.images[0]?.src
     if(src&&!/logo/i.test(src))return {src,de:x}
    }catch{}
   }
   return null
  })())
 }
 return encontradas.get(clave)
}
// Columna de tamaño fijo: encabezado, foto, texto y logo. Cada lugar existe siempre, cargue o no.
// Con «mejor» muestra el equivalente recomendado; «evitar» impide repetir la foto del filtro buscado.
function Brand({r,mejor,evitar,go}){
 const brand=r[0],logo=marks[brand.toUpperCase()]
 const [foto,poner]=state(undefined),dialogo=React.useRef(null)
 React.useEffect(()=>{let vivo=true;poner(undefined);buscarFoto(r,evitar).then(f=>vivo&&poner(f));return ()=>{vivo=false}},[r,evitar])
 const ajena=foto&&foto.de!==r,pie=foto&&(ajena?'Foto del equivalente '+title(foto.de):'Foto de '+brand)
 return <div className={'brand'+(mejor?' best':'')}>
 <div className="head">{mejor&&<><b>{mejor.percent==null?mejor.indirecto?'Cruce indirecto':'Cruce publicado':mejor.percent>50?'Mejor equivalencia':'Más cercana'}</b><span className={'rating '+tono(mejor.percent)}>{mejor.percent==null?'S/D':mejor.percent+' %'}</span></>}</div>
 <div className="shot">{foto?<button type="button" title="Ampliar foto" aria-label={'Ampliar foto de '+title(foto.de)} onClick={()=>dialogo.current.showModal()}><img referrerPolicy="no-referrer" alt={title(foto.de)} src={foto.src}/></button>:foto===null&&<small>Sin foto publicada</small>}</div>
 <div className="caption">{mejor?<><button type="button" className="ref" title={'Ver '+title(r)} onClick={()=>go(r)}>{r[1]}</button>{ajena&&<small className="one" title={pie}>Foto de {foto.de[1]}</small>}</>:ajena&&<small>{pie}</small>}</div>
 <div className="mark">{logo?<img alt={'Logo de '+brand} src={'brands/'+logo}/>:<span>{brand}</span>}</div>
 {foto&&<dialog ref={dialogo} onClick={e=>e.target===e.currentTarget&&e.currentTarget.close()}><div>
 <img referrerPolicy="no-referrer" loading="lazy" alt={title(foto.de)} src={foto.src}/>
 <div className="line"><Link url={foto.de[3]}>{pie}</Link><button type="button" className="ref" onClick={()=>dialogo.current.close()}>Cerrar</button></div>
 </div></dialog>}
 </div>
}
function Link({url,children}){return <a href={url} target="_blank" rel="noreferrer">{children}<Icon name="link"/></a>}
function Results({rows,go}){
const [limit,more]=state(48)
React.useEffect(()=>more(48),[rows.length])
return <><div className="choices">{rows.slice(0,limit).map(r=><button type="button" key={title(r)} onClick={()=>go(r)}>{r[0]} <b>{r[1]}</b> · {info(r).kind}{r[0]!=='John Deere'&&assemblies.has(r)&&" · "+assemblies.get(r).stage}<Icon name="arrow"/></button>)}</div>{rows.length>limit&&<button type="button" className="ref" onClick={()=>more(limit+48)}>Mostrar más ({rows.length-limit} restantes)</button>}</>}
function CopyName({r}){
 const [status,setStatus]=state('')
 async function copy(){
  const text=title(r)
  let ok=false
  try{await navigator.clipboard.writeText(text);ok=true}catch{
   const field=document.createElement('textarea')
   field.value=text;field.style.cssText='position:fixed;left:-9999px;top:0'
   document.body.appendChild(field);field.select()
   try{ok=document.execCommand('copy')}catch{}finally{field.remove()}
  }
  setStatus(ok?'check':'clear');setTimeout(()=>setStatus(''),1800)
 }
 const label=status==='check'?'Copiado':status?'No se pudo copiar':'Copiar marca y código'
 return <button type="button" className={'copy '+status} onClick={copy} title={label} aria-label={label}><Icon name={status||'copy'}/></button>
}
function Equipment({r,go,selected}){
 const [filter,setFilter]=state(''),[expanded,expand]=state(false)
 const models=fitments.get(r)
 if(!models)return r[0]==='John Deere'?<section className="assembly"><h3>Máquinas compatibles</h3><p>Sin modelos verificados en Cruce para esta referencia.</p></section>:null
 const key=modelKey(filter)
 const priority=m=>selected===m?0:['5082E','5090E'].includes(m.model)?1:2
 const rows=[...models.keys()].sort((a,b)=>priority(a)-priority(b)||a.model.localeCompare(b.model,'es',{numeric:true}))
 const visible=rows.filter(m=>modelKey(m.model).startsWith(key))
 const exact=visible.find(m=>modelKey(m.model)===key)
 const url=models.get(rows[0])
 return <section className="assembly fit">
 <div className="line"><h3>Máquinas compatibles <em>{rows.length}</em></h3><Link url={url}>{url.includes('shop.deere.com')?'Shop John Deere':'Guía John Deere'}</Link></div>
 <p>Aplicación general por modelo. Confirmá motor y número de serie antes de comprar. La lista corresponde únicamente a {r[1]}.</p>
 {selected&&models.has(selected)&&<button className="ref back" onClick={()=>go('Modelo '+selected.model)}>← Volver a John Deere {selected.model}</button>}
 <input type="search" placeholder="Buscar modelo, por ejemplo 5090E" aria-label="Buscar modelo compatible" value={filter} onChange={e=>{setFilter(e.target.value);expand(false)}}/>
 <div aria-live="polite">{key&&(exact?<b>John Deere {exact.model} figura en la lista.</b>:<p>Sin coincidencia exacta en los datos cargados.{visible.length?' Otros modelos con ese prefijo aparecen abajo.':''}</p>)}</div>
 <div className="modelGrid">{(expanded?visible:visible.slice(0,12)).map(m=><button className={m===exact||m===selected?'chosen':''} key={m.model} onClick={()=>go('Modelo '+m.model)}>{m.model}<Icon name="arrow"/></button>)}</div>
 {visible.length>12&&<button className="ref" onClick={()=>expand(!expanded)}>{expanded?'Mostrar menos':'Ver los '+visible.length+' modelos'}</button>}
 </section>
}
function MachinePage({machine,go}){
 const [kind,choose]=state('')
 const rows=machine.rows.filter(r=>!kind||info(r).kind===kind)
 const types=[...new Set(machine.rows.map(r=>info(r).kind))].sort()
 return <section className="assembly fit"><div className="line"><h3>John Deere <b>{machine.model}</b></h3><span className="tag">{rows.length} {rows.length===1?'filtro':'filtros'}</span></div>
 <p>Filtros registrados para este modelo. Pueden corresponder a distintas configuraciones. Verificá el motor y el número de serie en la fuente de cada filtro.</p>
 {types.length>1&&<div className="types">{['',...types].map(t=><button key={t} aria-pressed={kind===t} onClick={()=>choose(t)}>{t||'Todos'}</button>)}</div>}
 {rows.map(r=><div className="machineRow" key={title(r)}><button onClick={()=>go(r)}><b>{r[1]}</b> {info(r).kind} <Icon name="arrow"/></button><Link url={fitments.get(r).get(machine)}>Fuente</Link></div>)}
 </section>
}

function SetPanel({r,go,selected}){
 const set=assemblies.get(r)
 if(!set||!set.nuevo&&selected&&!set.aliases.includes(modelKey(selected.model)))return null
 const otro=set.parts.find(p=>p!==r),reemplazos=otro?info(otro).choices.filter(x=>x!==r&&brands.includes(x[0])&&!compatibility(otro,x).different).sort((a,b)=>brands.indexOf(a[0])-brands.indexOf(b[0])):[]
 return <section className="assembly">
 <div className="line"><h3>Conjunto de {info(r).kind}</h3><Link url={set.url}>Ver conjunto</Link></div>
 <p>{set.application}</p>
 {set.aliases.includes('6190J')&&<p className="warn">La etapa indicada en la guía argentina del 6190J difiere de la denominación del Shop de EE. UU. Verificá la posición según el número de serie.</p>}
 <div className="stages">{set.parts.map((part,j)=><div key={part[1]} className={r===part?'current':''}>
 <span>{j?'Secundario':'Primario'}</span>
 {part===r?<strong>{title(part)}</strong>:<button className="ref" onClick={()=>go(part)}>{title(part)} <Icon name="arrow"/></button>}
 </div>)}</div>
 {reemplazos.length>0&&<div className="others"><span>{set.parts[0]===r?'Secundario':'Primario'} en otras marcas</span>{reemplazos.slice(0,10).map(x=><button key={title(x)} className="ref" onClick={()=>go(x)}>{title(x)}</button>)}</div>}
 <p>Se usan juntos y cumplen funciones distintas.{info(r).kind==='combustible'?' Confirmá el motor y el número de serie.':''}{set.aliases.includes('7R')&&set.parts.some(p=>info(p).kind==='combustible')&&' El separador de agua AT365869 es adicional si el equipo lo incluye.'}</p>
 </section>
}
function Specs({r,specs,oilFamily}){
 const items=specs.filter(([,v])=>v!=null).map(([k,v])=>[k,fmt(v)+' mm'])
 items.push(...(details.get(r)?.[1]||[]))
 const stage=assemblies.get(r)?.stage
 if(stage&&r[0]!=='John Deere'&&!items.some(x=>x[0]==='Etapa'))items.push(['Etapa',stage])
 for(const part of (r[4]||'').split(' · ').filter(Boolean)){
  if(stage===part)continue
  const match=part.match(/^(Rosca|Junta|GTIN|Válvula) (.+)/)
  items.push(match?[match[1],match[2]]:['Detalle',part])
 }
 if(oilFamily)items.push(['Ref. John Deere','RE59754'])
 if(r===fuel[0]&&!attributes.has(r))items.push(['Ø interior C','17,5 mm'],['Ø exterior D','87 mm'])
 return <dl className="metrics">{items.map(([k,v],j)=><div key={j}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
}
function Comparison({r,x,score}){
 const {checks,same,historical,unverified,comparable}=score
 const format=(v,k)=>v==null?'—':String(v).replace(/(\d)\.(\d)/g,'$1,$2')+(/^(Altura|Largo|Ancho|Ø )/.test(k)&&!String(v).includes('mm')?' mm':'')
 return <div className="audit">
 <b>{same} de {comparable} datos comparables coinciden</b>
 <p>{score.ref&&title(r[0]===score.ref[0]?x:[r,x].find(v=>!['MANN-FILTER','WEGA','Donaldson','Fleetguard','Filtroni','LANSS'].includes(v[0])))+' no publica todas sus medidas: se usan las de '+title(score.ref)+', que también lo reemplaza. '}{historical?'Una ficha es de un catálogo anterior. ':unverified?'Hay medidas publicadas por distribuidores. ':''}{!score.sameKind?'Falta confirmar que sean del mismo tipo. ':comparable<2?'Se necesitan al menos dos datos comparables. ':''}Una rosca, junta o etapa distinta siempre deja el valor en rojo. El porcentaje no garantiza el reemplazo.</p>
 <table><thead><tr><th>Criterio</th><th>{title(r)}</th><th>{title(x)}</th><th>Resultado</th></tr></thead>
 <tbody>{checks.map(({k,a,b,state})=><tr key={k}><td>{k}</td><td>{format(a,k)}</td><td>{format(b,k)}</td><td className={state==='different'?'warn':state==='same'?'ok':''}>{{different:'Difiere',same:'Coincide',missing:'Sin confirmar'}[state]}</td></tr>)}</tbody></table>
 <p>Verificá el modelo, motor y número de serie. <Link url={r[3]}>{title(r)}</Link> · <Link url={x[3]}>{title(x)}</Link></p>
 </div>
}
function Sheet({r,active,go,reset,selected}){
const [expanded,expand]=state(null)
let [b,c,d,u,t]=r,{i,kind,choices}=info(r),oil=kind==='aceite',h=kind==='aire'&&!attributes.has(r)?'Largo':'Altura'
let rows=choices.filter(x=>!active.length||active.includes(x[0])),missing=(active.length?active:brands.slice(0,4)).filter(a=>a!==b&&!rows.some(x=>x[0]===a))
if(cross.has(r)){
 const priority=x=>{const n=brands.indexOf(x[0]);return n===-1?99:n}
 rows.sort((a,b)=>priority(a)-priority(b))
}
const best=React.useMemo(()=>mejorEquivalencia(r,rows),[r,active])
let specs=[[h,d[0]],['Ø exterior',d[1]],...oil?[]:[['Ø interior',d[2]]]]
return <>
<section className="sheet"><div className="data">
<div className="line"><span className="tag">{kind.startsWith('kit de')||kind.startsWith('catálogo Filtroni')?kind:kind==='carcasa de aire'?'Carcasa de filtro de aire':kind==='catálogo Fleetguard'?'Catálogo Fleetguard':kind==='catálogo MANN'?'Catálogo MANN-FILTER':'Filtro de '+kind}</span><Link url={u}>{fleetIndex.has(r)?'Ficha Fleetguard':market.has(r)?'Ficha MANN':u===historical?'Tabla histórica':'Ver fuente'}</Link></div>
<div className="productName"><h2>{b} <b>{c}</b></h2><CopyName r={r}/></div>
<Specs r={r} specs={specs} oilFamily={i===5}/>
 {fleetIndex.has(r)&&!details.has(r)&&!d.length&&<p>Referencia indexada. Consultá la ficha Fleetguard para verificar medidas y aplicación.</p>}
{fleetIndex.has(r)&&c==='AH19037'&&<p>Verificá la carcasa completa y sus conexiones antes de elegir un reemplazo.</p>}
{fleetIndex.has(r)&&c==='LF3000'&&<p>Para aplicaciones Cummins, Fleetguard indica usar únicamente filtros de su marca.</p>}
{archived.has(r)&&<p className="warn">Ficha histórica · Revisá la vigencia con el fabricante antes de comprar.</p>}
{market.has(r)&&<p>Catálogo MANN-FILTER {market.get(r)==='ar-es'?'Argentina':'internacional'}</p>}
{r[0]==='MANN-FILTER'&&c==='WK 8102'&&<p>Aplicaciones John Deere en las series 5000, 5015, 5020, 6000, 6010, 6020, 7000 y 7020 Small Frame. Verificá modelo, motor y chasis.</p>}
{market.has(r)&&!details.has(r)&&!d.length&&<p>Referencia indexada. Consultá las medidas en la ficha del fabricante.</p>}
{r===fuel[0]&&<details><summary>Aplicaciones y referencias originales</summary><p>Citroën BX, JCB 900, Massey Ferguson 280, 390, 600, 8100 y 8200, New Holland 7000. Verificá la variante de motor.</p><Results rows={original} go={go}/></details>}
</div><Brand r={r}/>{best?<Brand r={best.x} mejor={best} evitar={r} go={go}/>:<div className="brand best none"><small>Sin equivalencias cargadas</small></div>}</section>
<Equipment r={r} go={go} selected={selected}/>
<SetPanel r={r} go={go} selected={selected}/>
<div className="line tablehead"><h3>Equivalencias <em>{rows.length}</em></h3><span>Medidas en mm</span></div>
{!!rows.length&&<p className="method"><b>Compatible</b> indica cuánto coinciden las medidas que publican las dos marcas. Si el original no las publica, se compara con otro de sus reemplazos. Tocá el valor para ver el detalle. S/D: faltan datos.</p>}
{!!rows.length&&<div className="scroll"><table><thead><tr>{['Marca','Referencia','Compatible',h,'Ø exterior',...oil?[]:['Ø interior'],'Comparación','Fuente'].map(k=><th key={k}>{k}</th>)}</tr></thead>
<tbody>{rows.map(x=>{
let reason=cross.get(r)?.get(x)?.caption,[brand,code,m,url]=x,src=source(r,x,i),diff=m.some((v,j)=>v!=null&&d[j]!=null&&!cercano(v,d[j])),equal=!diff&&d.length===3&&m.length===3&&d.every((v,i)=>v!=null&&v===m[i]),delta=m[0]!=null&&d[0]!=null&&!cercano(m[0],d[0])?m[0]-d[0]:0
const score=compatibility(r,x),open=expanded===x
equal=equal&&!score.different&&score.percent!=null
return <React.Fragment key={title(x)}><tr className={best?.x===x?'top '+(best.percent>50?tono(best.percent):''):undefined}><td>{brand}{best?.x===x&&<span className="sr"> (equivalencia destacada)</span>}</td><td><button className="ref" onClick={()=>go(x)}>{code}</button></td><td><button className={'rating '+tono(score.percent)} aria-expanded={open} aria-label={score.percent==null?'Sin datos suficientes, ver detalle':score.percent+' % compatible, ver detalle'} title="Ver detalle" onClick={()=>expand(open?null:x)}>{score.percent==null?'S/D':score.percent+' %'}</button></td>{specs.map(([k],j)=><td key={k}>{fmt(m[j])}</td>)}<td className={diff?'warn':equal?'ok':''}>{diff?(delta?h+' '+(delta>0?'+':'')+fmt(delta)+' mm':'Medidas distintas'):equal?'3 medidas iguales':reason?reason:i===-1?'Cruce histórico':src.includes('p945x')?'Referencia MANN':'Datos incompletos'}{diff&&reason&&<small style={{display:'block'}}>{reason}</small>}</td><td><Link url={url}>Ver</Link>{url!==src&&<Link url={src}>Cruce</Link>}</td></tr>{open&&<tr className="expanded"><td colSpan={oil?7:8}><Comparison r={r} x={x} score={score}/></td></tr>}</React.Fragment>})}</tbody></table></div>}
{!rows.length&&<p>Sin equivalencias cargadas para esta selección. {!!active.length&&!!choices.length&&<button className="ref" onClick={reset}>Ver todas las marcas</button>}</p>}
{!!missing.length&&<p className="missing">Sin confirmar · Buscar en la web {missing.map(a=><Link key={a} url={'https://www.google.com/search?q='+encodeURIComponent('"'+c+'" filtro equivalencia '+a)}>{a}</Link>)}</p>}
<p className="note">{r[0]==='John Deere'?'Las aplicaciones del filtro original no se trasladan automáticamente a otras marcas. ':cross.has(r)?'OE indica un código de equipo original. Un cruce indirecto requiere verificar la aplicación y las medidas. ':assemblies.has(r)||imported.has(r)||(fleetIndex.has(r)||market.has(r))&&!choices.length?null:['AF26085 es secundario y no reemplaza al AF26086.','Referencias de distribuidor.','MANN indica C 24 015/3 como sucesor de C 24 015/2.','AF26086 es primario y no reemplaza al AF26085.','Algunos cruces son indirectos por P 945 x.','Algunos cruces son indirectos por RE59754 o BL-2126. Verificá la rosca, la junta y la válvula bypass.'][i]||'Tabla histórica LANSS, revisión 01-10.'} Confirmá la compatibilidad con el fabricante antes de instalar.</p></>}
function App(){
const [q,set]=state(''),[query,submit]=state(''),[active,update]=state(()=>read('cruceBrands').filter(b=>brands.includes(b))),[suggest,toggle]=state(false),[mode,view]=state(''),[filter,setFilter]=state(''),[history,save]=state(()=>read('cruceRecent'))
const [selected,select]=state(null)
const [withData,showData]=state(false)
const field=React.useRef(null)
function home(){select(null);showData(false);view('');set('');submit('');toggle(false);setFilter('');window.scrollTo(0,0);requestAnimationFrame(()=>field.current?.focus())}
function change(v){update(v);write('cruceBrands',v)}
function go(val){
let s=typeof val==='string'?val.trim():title(val),r=matches(s)
select(typeof val==='string'?null:machineFor(query))
if(r.length===1&&!machineFor(s)){let next=[title(r[0]),...history.filter(x=>x!==title(r[0]))].slice(0,18);save(next);write('cruceRecent',next)}
submit(s);set(s);toggle(false);view('');window.scrollTo(0,0)}
const machine=machineFor(query),models=suggestions(q),found=matches(query),opts=matches(q,true).slice(0,6),all=filter?matches(filter,true):db
const catalog=mode==='Catálogo'&&withData?all.filter(r=>info(r).choices.some(x=>compatibility(r,x).percent!=null)):all
return <><header><nav><button className="logo" title="Volver al inicio" onClick={home}><svg width="46" height="30" viewBox="0 0 46 30" fill="currentColor"><path d="M0 28 17 2h8L8 28zm12 0L29 2h8L20 28zm12 0 7-11h9l-7 11z"/></svg>CRUCE</button>{['Catálogo','Historial'].map((m,j)=><button className={mode===m?'on':''} key={m} onClick={()=>{view(mode===m?'':m);setFilter('');toggle(false)}}><Icon name={j?'clock':'book'}/>{m}</button>)}</nav></header>
<main>{mode?<><div className="line"><h1>{mode}</h1><button className="ref" onClick={()=>view('')}>Volver al buscador</button></div>
{mode==='Catálogo'?<><form onSubmit={e=>{e.preventDefault();if(filter)go(filter)}}><Icon name="find"/><input type="search" placeholder="Filtrar por marca o referencia" value={filter} onChange={e=>setFilter(e.target.value)}/></form><p><label><input type="checkbox" checked={withData} onChange={e=>showData(e.target.checked)}/> Solo filtros con porcentaje calculado</label></p><p>{fmt(catalog.length)} referencias · {withData?'Al menos un cruce con datos comparables':'Incluye códigos de fábrica, repuestos, referencias originales y registros históricos'}</p><Results rows={catalog} go={go}/></>:<><p>Últimas consultas en este navegador</p>{history.length?<><button className="ref" onClick={()=>{save([]);write('cruceRecent',[])}}>Borrar historial</button><Results rows={history.flatMap(x=>matches(x))} go={go}/></>:<p>Todavía no hay búsquedas guardadas.</p>}</>}</>:<>
<div className="line"><h1>Buscador de filtros</h1><span className="count">{db.length.toLocaleString('es-AR')} referencias</span></div>
<form onSubmit={e=>{e.preventDefault();if(q.trim())go(q)}} onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))toggle(false)}} onKeyDown={e=>{if(e.key==='Escape')toggle(false)}}>
<Icon name="find"/><input ref={field} aria-label="Código o marca" placeholder="Código, marca o modelo de equipo" value={q} onFocus={e=>e.target.select()} onChange={e=>{set(e.target.value);toggle(true)}}/>{q&&<button type="button" aria-label="Limpiar" onClick={home}><Icon name="clear"/></button>}<button className="submit">Buscar <Icon name="arrow"/></button>
{suggest&&(opts.length>0||models.length>0)&&<div className="pop"><div className="choices">{models.map(m=><button type="button" key={m.model} onClick={()=>go('Modelo '+m.model)}>John Deere <b>{m.model}</b> · {m.rows.length} {m.rows.length===1?'filtro':'filtros'}<Icon name="arrow"/></button>)}</div>{!machineFor(q)&&<Results rows={opts.slice(0,6-models.length)} go={go}/>}</div>}</form>
<fieldset><legend>Marcas de reemplazo</legend>{['Todas',...brands].map((b,i)=><label key={b}><input type="checkbox" checked={i?active.includes(b):!active.length} onChange={()=>change(!i?[]:active.includes(b)?active.filter(x=>x!==b):[...active,b])}/><span><Icon name="check"/></span>{b}</label>)}</fieldset>
{!query?<section className="start"><h3>{history.length?'Últimas búsquedas':'Ejemplos de búsqueda'}</h3><Results rows={history.length?history.slice(0,6).flatMap(x=>matches(x)):['WK8102','BL-2126','AF26086','RE60021'].flatMap(x=>matches(x))} go={go}/><button className="ref exampleModel" onClick={()=>go('Modelo 5090E')}>Ver filtros del John Deere 5090E <Icon name="arrow"/></button></section>:machine?<MachinePage key={machine.model} machine={machine} go={go}/>:found.length===1?<Sheet selected={selected} key={query} r={found[0]} go={go} active={active} reset={()=>change([])}/>:<><h3>{matches(query,true).length?'Elegí la referencia':'Referencia sin registrar'}</h3><Results rows={matches(query,true)} go={go}/><Link url={'https://www.google.com/search?q='+encodeURIComponent('filtro equivalencia '+clean(query))}>Buscar en la web</Link></>}
</>}</main></>}
createRoot(document.getElementById('root')).render(<App/>)
