import React, { useState, useEffect, useRef, useMemo } from 'react'
import { createRoot } from 'react-dom/client'
import { I, iniciar, leer, ficha, buscar, buscarGtin, buscarMaquinas, maquinaExacta, marcaSola, marca, tipo, nombre, esReemplazo, claveModelo, norm } from './datos.js'
import { Silueta, dibujable } from './silueta.jsx'
import { rosca } from '../motor.mjs'

const LOGOS = { LANSS: 'lanss.png', 'MANN-FILTER': 'mann.svg', WEGA: 'wega.png', AGCO: 'agco.png', Donaldson: 'donaldson.png', Filtroni: 'filtroni.png', Fleetguard: 'fleetguard.png', Cummins: 'cummins.svg', 'John Deere': 'deere.svg' }
const logo = m => LOGOS[m] && (window.CRUCE_LOGOS ? window.CRUCE_LOGOS[LOGOS[m]] : 'marcas/' + LOGOS[m])
const miles = n => n.toLocaleString('es-AR')
const guardado = (k, d) => { try { return JSON.parse(localStorage[k]) ?? d } catch { return d } }
const guardar = (k, v) => { try { localStorage[k] = JSON.stringify(v) } catch {} }
const NOMBRE_TIPO = t => !t ? 'Tipo sin confirmar' : /^(kit|carcasa|separación|secador|toma)/.test(t) ? t[0].toUpperCase() + t.slice(1) : 'Filtro de ' + t
const plural = (n, a, b) => miles(n) + ' ' + (n === 1 ? a : b)

const FORMAS = {
  lupa: 'M10 2a8 8 0 1 0 4.9 14.3l5.4 5.4 1.9-1.9-5.4-5.4A8 8 0 0 0 10 2zm0 2.8a5.2 5.2 0 1 1 0 10.4 5.2 5.2 0 0 1 0-10.4z',
  igual: 'M12 1.5a10.5 10.5 0 1 0 0 21 10.5 10.5 0 0 0 0-21zm-1.6 15.7L5.6 12.4l2-2 2.8 2.8 6-6 2 2z',
  parecido: 'M12 1.5a10.5 10.5 0 1 0 0 21 10.5 10.5 0 0 0 0-21zm-5 6.8h10v2.7H7zm0 4.9h10V16H7z',
  hoja: 'M5 1.5h9l5.5 5.5v15.5H5zM8 11v2h8v-2zm0 4.5v2h8v-2z',
  alerta: 'M12 1.5 23.5 22H.5zM10.7 9v6.5h2.6V9zm0 8.2v2.6h2.6v-2.6z',
  regla: 'M1 7h22v10H1zm3 0v5h1.8V7zm4.5 0v3h1.8V7zM13 7v5h1.8V7zm4.5 0v3h1.8V7z',
  borrar: 'M12 1.5a10.5 10.5 0 1 0 0 21 10.5 10.5 0 0 0 0-21zm4.8 13.3-2 2-2.8-2.8-2.8 2.8-2-2L10 12 7.200 9.200l2-2L12 10l2.800-2.800 2 2L14 12z',
  flecha: 'M8 4l8 8-8 8-2-2 6-6-6-6z', compartir: 'M14 3v5C6 9 3 14 2 20c3-4 6-6 12-6v5l8-8z', copiar: 'M8 2h13v15H8zM3 7h3v12h10v3H3z'
}
const Icono = ({ n }) => <svg className={'ic ic-' + n} viewBox="0 0 24 24" fill="currentColor" fillRule="evenodd" aria-hidden="true"><path d={FORMAS[n]}/></svg>
const Marca = () => <svg viewBox="0 0 46 30" aria-hidden="true"><path fill="currentColor" d="M0 28 17 2h8L8 28zm12 0L29 2h8L20 28zm12 0 7-11h9l-7 11z"/></svg>
const Externo = ({ url, children }) => url ? <a href={url} target="_blank" rel="noreferrer">{children}</a> : null

// --- Rutas: cada pantalla tiene su enlace para compartir ---
const slug = s => encodeURIComponent(s)
export const rutaFiltro = id => '#/filtro/' + slug(marca(id)) + '/' + slug(I.c[id])
const rutaMaquina = i => '#/maquina/' + slug(I.maquinas[i])
const ir = r => { location.hash = r }
const partes = () => location.hash.replace(/^#\/?/, '').split('/').map(x => { try { return decodeURIComponent(x) } catch { return x } })
function useRuta() {
  const [r, set] = useState(partes)
  useEffect(() => { const f = () => { set(partes()); window.scrollTo(0, 0) }; addEventListener('hashchange', f); return () => removeEventListener('hashchange', f) }, [])
  return r
}
const idDe = (m, c) => { const b = I.marcas.indexOf(m); for (let i = 0; i < I.c.length; i++) if (I.b[i] === b && I.c[i] === c) return i; return -1 }

function useFicha(id) {
  const [e, set] = useState({ id: null })
  useEffect(() => {
    if (id == null) return
    let vivo = true
    ficha(id).then(f => vivo && set({ id, f }), () => vivo && set({ id, error: true }))
    return () => { vivo = false }
  }, [id])
  return e.id === id ? e : { id }
}

async function copiar(texto) {
  try { await navigator.clipboard.writeText(texto); return true } catch {
    const t = document.createElement('textarea'); t.value = texto; t.className = 'fuera'; document.body.appendChild(t); t.select()
    try { return document.execCommand('copy') } catch { return false } finally { t.remove() }
  }
}
function Accion({ icono, children, hecho, hacer }) {
  const [ok, set] = useState('')
  return <button className="accion" onClick={async () => { const r = await hacer(); if (r === null) return; set(r ? hecho : 'No se pudo copiar'); setTimeout(() => set(''), 1800) }}><Icono n={ok ? 'igual' : icono}/><span aria-live="polite">{ok || children}</span></button>
}
const Compartir = ({ texto, children }) => <Accion icono="compartir" hecho="Copiado" hacer={async () => {
  const t = texto()
  if (navigator.share && matchMedia('(pointer: coarse)').matches) { try { await navigator.share({ text: t }) } catch {} return null }
  return copiar(t)
}}>{children}</Accion>

// --- Buscador ---
async function resolver(q) {
  q = q.trim(); if (!q) return
  const g = await buscarGtin(q)
  if (g != null) return ir(rutaFiltro(g))
  const { ids, exactos } = buscar(q), m = maquinaExacta(q)
  if (exactos === 1) return ir(rutaFiltro(ids[0]))
  if (m >= 0 && !exactos) return ir(rutaMaquina(m))
  const b = marcaSola(q)
  if (b >= 0 && !exactos) return ir('#/catalogo/' + slug(I.marcas[b]))
  ir('#/buscar/' + slug(q))
}
function Buscador({ grande, valor = '' }) {
  const [q, set] = useState(valor), [abierto, abrir] = useState(false), [pos, mover] = useState(-1)
  const campo = useRef()
  useEffect(() => { set(valor); abrir(false) }, [valor])
  useEffect(() => { if (grande && matchMedia('(pointer: fine)').matches) campo.current.focus() }, [])
  const ops = useMemo(() => !I || q.trim().length < 2 ? [] : [...buscarMaquinas(q, 3).map(i => ({ m: i })), ...buscar(q, 7).ids.map(id => ({ id }))].slice(0, 8), [q, I])
  const elegir = o => { abrir(false); campo.current.blur(); ir(o.m != null ? rutaMaquina(o.m) : rutaFiltro(o.id)) }
  const tecla = e => {
    if (e.key === 'Escape') abrir(false)
    if (!ops.length || !['ArrowDown', 'ArrowUp'].includes(e.key)) return
    e.preventDefault(); abrir(true); mover(p => (p + (e.key === 'ArrowDown' ? 1 : -1) + ops.length + (p < 0 && e.key === 'ArrowUp' ? 1 : 0)) % ops.length)
  }
  return <form className={'buscador' + (grande ? ' grande' : '')} role="search" onKeyDown={tecla} onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) abrir(false) }}
    onSubmit={e => { e.preventDefault(); if (abierto && ops[pos]) return elegir(ops[pos]); abrir(false); resolver(q) }}>
    <Icono n="lupa"/>
    <input ref={campo} value={q} placeholder="Código, marca o máquina" aria-label="Código, marca o máquina" autoComplete="off" autoCapitalize="characters" spellCheck="false" enterKeyHint="search"
      role="combobox" aria-expanded={abierto && ops.length > 0} aria-controls="opciones" aria-activedescendant={abierto && pos >= 0 ? 'op' + pos : undefined}
      onFocus={e => e.target.select()} onChange={e => { set(e.target.value); abrir(true); mover(-1) }}/>
    {q && <button type="button" className="limpiar" aria-label="Borrar" onClick={() => { set(''); campo.current.focus() }}><Icono n="borrar"/></button>}
    <button className="buscar" disabled={!I}>Buscar</button>
    {abierto && ops.length > 0 && <div className="opciones" id="opciones" role="listbox">{ops.map((o, i) => <button type="button" role="option" id={'op' + i} aria-selected={i === pos} key={i} tabIndex={-1} onMouseDown={e => e.preventDefault()} onClick={() => elegir(o)}>
      <span>{o.m != null ? 'John Deere' : marca(o.id)}</span><b>{o.m != null ? I.maquinas[o.m] : I.c[o.id]}</b><small>{o.m != null ? 'Máquina' : NOMBRE_TIPO(tipo(o.id))}</small>
    </button>)}</div>}
  </form>
}

const Cabecera = ({ r, valor }) => <header className={r[0] ? '' : 'inicio'}>
  <a className="logo" href="#/" aria-label="Cruce, inicio"><Marca/>Cruce</a>
  {r[0] ? <Buscador valor={valor}/> : null}
  <nav>{[['medidas', 'Medidas'], ['maquinas', 'Máquinas'], ['catalogo', 'Catálogo']].map(([k, t]) => <a key={k} href={'#/' + k} aria-current={r[0] === k || (k === 'maquinas' && r[0] === 'maquina') ? 'page' : undefined}>{t}</a>)}</nav>
</header>

// --- Inicio ---
function Inicio() {
  const [historial, set] = useState(() => guardado('cruce.historial', []))
  const ej = I?.ejemplo
  const recientes = I ? historial.map(([m, c]) => idDe(m, c)).filter(i => i >= 0).slice(0, 5) : []
  return <main className="portada">
    <section className="frente">
      <div>
        <h1>Encontrá el reemplazo de cualquier filtro</h1>
        <Buscador grande/>
        <div className="atajos">
          {recientes.length ? <><span>Últimos que viste</span>{recientes.map(i => <a key={i} href={rutaFiltro(i)}>{I.c[i]}</a>)}<button onClick={() => { set([]); guardar('cruce.historial', []) }}>Borrar</button></>
            : <><span>Por ejemplo</span><a href="#/filtro/John%20Deere/RE62419">RE62419</a><a href="#/filtro/Fleetguard/LF16015">LF16015</a><a href="#/maquina/5090E">John Deere 5090E</a></>}
        </div>
      </div>
      {ej && <a className="muestra" href={rutaFiltro(ej.a)} aria-label={'Ver ' + nombre(ej.a)}>
        <Silueta a={ej.da} b={ej.db} roscado titulo={nombre(ej.a) + ' comparado con ' + nombre(ej.b)}/>
        <span className="leyenda"><i/>{nombre(ej.a)}<i className="n"/>{nombre(ej.b)}</span>
      </a>}
    </section>
    <section className="logos" aria-label="Marcas de reemplazo">{['MANN-FILTER', 'WEGA', 'Fleetguard', 'Donaldson', 'Filtroni', 'LANSS'].map(m => <a key={m} href={'#/catalogo/' + slug(m)}><img src={logo(m)} alt={m}/></a>)}</section>
  </main>
}

// --- Ficha de un filtro ---
const NIVELES = {
  3: { t: 'Mismas medidas', to: 'Coinciden en medidas entre sí', i: 'igual' },
  2: { t: 'Medidas similares', i: 'parecido' },
  1: { t: 'Según catálogo, sin medidas para comparar', i: 'hoja' },
  0: { t: 'Con diferencias, revisá antes de comprar', i: 'alerta' }
}
function Tabla({ ida, idb }) {
  const A = useFicha(ida), B = useFicha(idb)
  if (!A.f || !B.f) return <p className="espera">Cargando medidas</p>
  const a = new Map(A.f.a || []), b = new Map(B.f.a || [])
  const ks = [...new Set([...a.keys(), ...b.keys()])]
  if (!ks.length) return <p>Ninguno de los dos publica medidas en los catálogos cargados.</p>
  return <table><thead><tr><th scope="col"><span className="fuera">Dato</span></th><th scope="col">{I.c[ida]}</th><th scope="col">{I.c[idb]}</th></tr></thead>
    <tbody>{ks.map(k => <tr key={k}><th scope="row">{k}</th><td>{a.get(k) ?? 'Sin dato'}</td><td>{b.get(k) ?? 'Sin dato'}</td></tr>)}</tbody></table>
}
function origen(e, f) {
  if (e[1] === 0) return e[5]
  if (e[1] === 1) return e[5] === 'mismo número de repuesto' ? 'Mismo número de repuesto' : 'En común: ' + e[5]
  return 'Solo por medidas'
}
function Fila({ e, f, id, abierta, abrir, apuntar }) {
  const x = e[0], url = useFicha(abierta ? x : null).f?.u
  return <li className={abierta ? 'abierta' : ''} onMouseEnter={() => apuntar(x)} onMouseLeave={() => apuntar(null)}>
    <button className="fila" aria-expanded={abierta} onClick={() => abrir(abierta ? null : x)}>
      <span className="m">{marca(x)}</span><b>{I.c[x]}</b><span className="nota">{e[3] || origen(e, f)}</span><Icono n="flecha"/>
    </button>
    {abierta && <div className="detalle">
      <Tabla ida={f.b != null && f.b !== x ? f.b : id} idb={x}/>
      <p>{e[1] === 0 ? <>Equivalencia publicada: <Externo url={f.l[e[4]]}>{e[5]}</Externo></> : e[1] === 1 ? 'No figuran cruzados entre sí. ' + (e[5] === 'mismo número de repuesto' ? 'Las dos marcas usan el mismo número de repuesto.' : 'Los dos corresponden a ' + e[5] + '.') : 'Coincide en tamaño, pero ningún catálogo lo da como reemplazo. Confirmá válvulas y presión con el fabricante.'}</p>
      <div className="acciones"><a className="principal" href={rutaFiltro(x)}>Ver {I.c[x]}</a><Accion icono="copiar" hecho="Copiado" hacer={() => copiar(nombre(x))}>Copiar código</Accion><Externo url={mercado(x)}>Buscar precio</Externo><Externo url={url}>Ficha de {marca(x)}</Externo></div>
    </div>}
  </li>
}
const mercado = id => 'https://listado.mercadolibre.com.ar/' + encodeURIComponent(('filtro ' + nombre(id)).toLowerCase().replace(/[\s/]+/g, '-'))

function Originales({ lista }) {
  const [todo, ver] = useState(false)
  const g = new Map(); for (const [x] of lista) { const m = marca(x); g.has(m) ? g.get(m).push(x) : g.set(m, [x]) }
  const filas = [...g], vis = todo ? filas : filas.slice(0, 6)
  return <section className="originales"><h2>Códigos originales</h2><dl>{vis.map(([m, xs]) => <div key={m}><dt>{m}</dt><dd>{xs.map(x => <a key={x} href={rutaFiltro(x)}>{I.c[x]}</a>)}</dd></div>)}</dl>
    {filas.length > 6 && <button className="mas" onClick={() => ver(!todo)}>{todo ? 'Ver menos' : 'Ver las ' + filas.length + ' marcas'}</button>}</section>
}
function Modelos({ f }) {
  const [q, set] = useState(''), [todo, ver] = useState(false)
  const k = claveModelo(q), ms = f.m.filter(m => norm(m).startsWith(k)), vis = todo || k ? ms : ms.slice(0, 24)
  return <section className="maquinas"><h2>Máquinas John Deere que lo usan</h2>
    {f.m.length > 24 && <label className="campo"><span>Buscar modelo</span><input value={q} onChange={e => set(e.target.value)} placeholder="5090E"/></label>}
    <div className="modelos">{vis.map(m => <a key={m} href={'#/maquina/' + slug(m)}>{m}</a>)}</div>
    {!ms.length && <p>Ese modelo no figura en la lista de este filtro.</p>}
    {!k && ms.length > 24 && <button className="mas" onClick={() => ver(!todo)}>{todo ? 'Ver menos' : 'Ver los ' + ms.length + ' modelos'}</button>}
    <p>Confirmá motor y número de serie. <Externo url={f.mu}>Lista de John Deere</Externo></p></section>
}
function Filtro({ id }) {
  const { f, error } = useFicha(id)
  const [abierta, abrir] = useState(null), [apuntado, apuntar] = useState(null), [solo, filtrar] = useState('')
  useEffect(() => {
    abrir(null); apuntar(null); filtrar('')
    const par = [marca(id), I.c[id]]
    guardar('cruce.historial', [par, ...guardado('cruce.historial', []).filter(p => p[0] !== par[0] || p[1] !== par[1])].slice(0, 20))
    document.title = nombre(id) + ' y sus equivalencias | Cruce'
  }, [id])
  if (error) return <Aviso titulo="No se pudo cargar la ficha">Revisá la conexión y volvé a intentar.</Aviso>
  const todas = f?.e || [], reemp = todas.filter(e => e.length > 2), orig = todas.filter(e => e.length === 2)
  const marcas = [...new Set(reemp.map(e => marca(e[0])))]
  const vis = solo ? reemp.filter(e => marca(e[0]) === solo) : reemp
  const medidas = f?.b != null ? reemp.find(e => e[0] === f.b)?.[6] : f?.d
  const elegido = vis.find(e => e[0] === (apuntado ?? abierta)) || vis.find(e => e[0] !== f?.b && dibujable(e[6]))
  const seccion = (n, o2) => vis.filter(e => o2 ? e[1] === 2 : e[1] < 2 && e[2] === n)
  const grupos = [3, 2, 1, 0].map(n => ({ n, ...NIVELES[n], es: seccion(n) }))
  grupos.push({ n: 'm', t: 'Mismas medidas, sin cruce publicado', i: 'regla', es: seccion(0, true) })
  const roscado = !!(f?.r || (f?.a || []).some(([k]) => k === 'Rosca'))
  const rosc = roscado || /aceite/.test(tipo(id)) && f?.b != null && !medidas?.[2]
  const dib = f && (dibujable(medidas) || dibujable(elegido?.[6]))
  const texto = () => {
    const l = reemp.filter(e => e[1] < 2 && e[2] > 0).slice(0, 12)
    return [NOMBRE_TIPO(tipo(id)) + ' ' + nombre(id), ...(l.length ? ['Equivalencias:', ...l.map(e => nombre(e[0]))] : []), ...(location.protocol.startsWith('http') ? [location.href] : [])].join('\n')
  }
  return <main className="partida">
    <aside className="plano">
      <div className="ident">
        <p>{NOMBRE_TIPO(tipo(id))}</p>
        <h1><span>{marca(id)}</span>{I.c[id]}</h1>
      </div>
      {dib ? <figure><Silueta a={medidas} b={elegido?.[6]} roscado={rosc} titulo={'Plano a escala de ' + nombre(id)}/>
        <figcaption className="leyenda">{dibujable(medidas) && <><i/>{f.b != null ? nombre(f.b) : I.c[id]}</>}{elegido && dibujable(elegido[6]) && elegido[0] !== f.b && <><i className="n"/>{nombre(elegido[0])}</>}</figcaption></figure>
        : <div className="figura" />}
      {f?.a && <dl className="datos">{f.a.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>}
      {f && !f.a && <p>{f.b != null ? marca(id) + ' no publica medidas. El plano usa las de ' + nombre(f.b) + ', que lo reemplaza.' : 'Sin medidas publicadas en los catálogos cargados.'}</p>}
      {f?.n && <p>{f.n}</p>}
      {f?.h && <p className="ojo"><Icono n="alerta"/>Ficha de un catálogo anterior. Confirmá que siga vigente.</p>}
      <div className="acciones"><Compartir texto={texto}>Compartir</Compartir><Externo url={f?.u}>Ver fuente</Externo><Externo url={mercado(id)}>Buscar precio</Externo></div>
    </aside>
    <div className="lista">
      {!f ? <p className="espera">Cargando equivalencias</p> : <>
        {f.s && <p className="conjunto">Trabaja en conjunto con {f.s.p.filter(p => p !== id).map(p => <a key={p} href={rutaFiltro(p)}>{nombre(p)}</a>)}, que cumple otra función. <Externo url={f.s.u}>{f.s.t}</Externo></p>}
        <div className="titulo"><h2>{reemp.length ? plural(reemp.length, 'equivalencia', 'equivalencias') : 'Sin equivalencias cargadas'}</h2>
          {marcas.length > 1 && <div className="filtro" role="group" aria-label="Filtrar por marca">{['', ...marcas].map(m => <button key={m} aria-pressed={solo === m} onClick={() => filtrar(m)}>{m || 'Todas'}</button>)}</div>}</div>
        {!reemp.length && <p>{dibujable(f.d) ? <>Ningún catálogo cargado lo cruza con otra marca. <a href={'#/medidas/' + f.d.join('_') + '/' + slug(f.r || '')}>Buscar por sus medidas</a></> : <>Ningún catálogo cargado lo cruza con otra marca. <Externo url={'https://www.google.com/search?q=' + slug('"' + I.c[id] + '" filtro equivalencia')}>Buscar en la web</Externo></>}</p>}
        {grupos.map(g => g.es.length > 0 && <section key={g.n} className={'grupo g' + g.n}><h3><Icono n={g.i}/>{f.b != null && g.to || g.t}</h3>
          <ul>{g.es.map(e => <Fila key={e[0]} e={e} f={f} id={id} abierta={abierta === e[0]} abrir={abrir} apuntar={apuntar}/>)}</ul></section>)}
        {orig.length > 0 && <Originales key={id} lista={orig}/>}
        {f.m && <Modelos key={'m' + id} f={f}/>}
        {reemp.length > 0 && <p className="pie">Antes de instalar, confirmá la aplicación con el fabricante o tu proveedor.</p>}
      </>}
    </div>
  </main>
}

// --- Listas de resultados ---
function Listado({ ids, paso = 60 }) {
  const [n, mas] = useState(paso)
  useEffect(() => mas(paso), [ids])
  return <><ul className="resultados">{ids.slice(0, n).map(i => <li key={i}><a href={rutaFiltro(i)}><span className="m">{marca(i)}</span><b>{I.c[i]}</b><span className="nota">{NOMBRE_TIPO(tipo(i))}</span><span className="cant">{I.n[i] ? plural(I.n[i], 'cruce', 'cruces') : ''}</span></a></li>)}</ul>
    {ids.length > n && <button className="mas" onClick={() => mas(n + paso)}>Mostrar más, quedan {miles(ids.length - n)}</button>}</>
}
const Aviso = ({ titulo, children }) => <main className="simple"><h1>{titulo}</h1><p>{children}</p></main>
function Busqueda({ q }) {
  const { ids } = useMemo(() => buscar(q), [q]), ms = useMemo(() => buscarMaquinas(q, 6), [q])
  useEffect(() => { document.title = q + ' | Cruce' }, [q])
  if (!ids.length && !ms.length) return <main className="simple"><h1>No encontramos «{q}»</h1><p>Revisá si hay una letra O en lugar de un cero, o probá solo con la parte numérica.</p><div className="acciones"><a className="principal" href="#/medidas">Buscar por medidas</a><Externo url={'https://www.google.com/search?q=' + slug(q + ' filtro equivalencia')}>Buscar en la web</Externo></div></main>
  return <main className="simple"><h1>{ids.length ? plural(ids.length, 'filtro', 'filtros') + (ids.length === 300 ? ' o más' : '') : 'Máquinas'} para «{q}»</h1>
    {ms.length > 0 && <p className="modelos">{ms.map(i => <a key={i} href={rutaMaquina(i)}>John Deere {I.maquinas[i]}</a>)}</p>}
    <Listado ids={ids}/></main>
}
function Catalogo({ m }) {
  const [t, elegir] = useState(-1), [todos, ver] = useState(false)
  const b = Math.max(0, I.marcas.indexOf(m || 'MANN-FILTER'))
  useEffect(() => { elegir(-1); document.title = 'Catálogo ' + I.marcas[b] + ' | Cruce' }, [b])
  const deMarca = useMemo(() => I.c.map((_, i) => i).filter(i => I.b[i] === b), [b])
  const tipos = useMemo(() => { const c = {}; for (const i of deMarca) if (I.t[i]) c[I.t[i]] = (c[I.t[i]] || 0) + 1; return Object.keys(c).map(Number).sort((x, y) => c[y] - c[x]).slice(0, 8) }, [deMarca])
  const ids = useMemo(() => deMarca.filter(i => (t < 0 || I.t[i] === t) && (todos || I.n[i])).sort((x, y) => I.c[x].localeCompare(I.c[y], 'es', { numeric: true })), [deMarca, t, todos])
  const [mas, abrir] = useState(b >= 9)
  return <main className="simple"><h1>Catálogo</h1>
    <div className="filtro" role="group" aria-label="Marca">{I.marcas.slice(0, mas ? undefined : 9).map((x, i) => <a key={x} href={'#/catalogo/' + slug(x)} aria-current={i === b ? 'true' : undefined}>{x}</a>)}<button onClick={() => abrir(!mas)}>{mas ? 'Menos marcas' : 'Más marcas'}</button></div>
    {tipos.length > 1 && <div className="filtro tipos" role="group" aria-label="Tipo">{[-1, ...tipos].map(x => <button key={x} aria-pressed={t === x} onClick={() => elegir(x)}>{x < 0 ? 'Todos' : I.tipos[x][0].toUpperCase() + I.tipos[x].slice(1)}</button>)}</div>}
    <div className="titulo"><h2>{plural(ids.length, 'filtro', 'filtros')}{todos ? '' : ' con equivalencias'}</h2><button className="mas" onClick={() => ver(!todos)}>{todos ? 'Ver solo con equivalencias' : 'Incluir los ' + miles(deMarca.length) + ' del catálogo'}</button></div>
    <Listado ids={ids}/></main>
}

// --- Máquinas ---
function Maquinas() {
  const [q, set] = useState('')
  useEffect(() => { document.title = 'Buscar por máquina | Cruce' }, [])
  const k = claveModelo(q), ms = I.maquinas.map((m, i) => i).filter(i => norm(I.maquinas[i]).startsWith(k))
  return <main className="simple"><h1>Máquinas John Deere</h1>
    <label className="campo"><span>Modelo</span><input autoFocus={matchMedia('(pointer: fine)').matches} value={q} onChange={e => set(e.target.value)} placeholder="5090E, 6190J, S670"/></label>
    <div className="modelos">{ms.slice(0, 180).map(i => <a key={i} href={rutaMaquina(i)}>{I.maquinas[i]}</a>)}</div>
    {ms.length > 180 && <p>Escribí el modelo para acotar los {miles(ms.length)} resultados.</p>}
    {!ms.length && <p>Ese modelo no está cargado. Probá buscando el código del filtro que tiene puesto.</p>}</main>
}
function Maquina({ i }) {
  const [d, set] = useState(null)
  useEffect(() => { set(null); let v = true; leer('maquinas.json').then(x => v && set(x[i])); document.title = 'Filtros John Deere ' + I.maquinas[i] + ' | Cruce'; return () => { v = false } }, [i])
  const g = new Map(); for (const f of d || []) { const t = tipo(f[0]); g.has(t) ? g.get(t).push(f) : g.set(t, [f]) }
  const texto = () => ['Filtros para John Deere ' + I.maquinas[i], ...[...g].flatMap(([t, fs]) => ['', NOMBRE_TIPO(t), ...fs.map(([o, ...r]) => I.c[o] + (r.length ? ': ' + r.map(nombre).join(', ') : ''))])].join('\n')
  return <main className="partida">
    <aside className="plano"><div className="ident"><p>Máquina</p><h1><span>John Deere</span>{I.maquinas[i]}</h1></div>
      {d && <dl className="datos">{[...g].map(([t, fs]) => <div key={t}><dt>{NOMBRE_TIPO(t)}</dt><dd>{fs.length}</dd></div>)}</dl>}
      <p>Un mismo modelo puede llevar distintos filtros según motor y número de serie. Compará con el que tenés puesto.</p>
      <div className="acciones"><Compartir texto={texto}>Compartir la lista</Compartir></div></aside>
    <div className="lista">{!d ? <p className="espera">Cargando filtros</p> : [...g].map(([t, fs]) => <section key={t} className="grupo"><h2>{NOMBRE_TIPO(t)}</h2>
      <ul className="juego">{fs.map(([o, ...r]) => <li key={o}><a className="oe" href={rutaFiltro(o)}>{I.c[o]}</a>{r.length ? <div>{r.map(x => <a key={x} href={rutaFiltro(x)}><span>{marca(x)}</span>{I.c[x]}</a>)}</div> : <p>Sin reemplazo cargado</p>}</li>)}</ul></section>)}</div>
  </main>
}

// --- Por medidas ---
const TIPOS_MEDIDA = ['aceite', 'combustible', 'aire', 'habitáculo', 'hidráulico', 'refrigerante']
function Medidas({ ini, ros }) {
  const p = (ini || '').split('_').map(Number), pl = !!p[3]
  const [panel, setPanel] = useState(pl), [t, setT] = useState(''), [tol, setTol] = useState(3), [base, setBase] = useState(null)
  const [v, set] = useState({ alto: p[0] || '', diam: p[1] || '', inter: '', largo: p[3] || '', ancho: p[4] || '', rosca: (ros || '').replace(/^1\.5-/, '1 1/2-').replace(/^0?\.75-/, '3/4-').replace(/^0\.8125-/, '13/16-') })
  useEffect(() => { document.title = 'Buscar por medidas | Cruce'; leer('medidas.json').then(setBase) }, [])
  const num = s => { const n = +String(s).replace(',', '.'); return n > 0 ? n : 0 }
  const claves = panel ? [['largo', 'Largo', 4], ['ancho', 'Ancho', 5], ['alto', 'Alto', 1]] : [['diam', 'Diámetro exterior', 2], ['alto', 'Alto', 1], ['inter', 'Diámetro interior', 3]]
  const ros2 = panel ? null : rosca(v.rosca), malaRosca = !panel && v.rosca && !ros2
  const dadas = claves.map(([k, , i]) => [num(v[k]), i]).filter(x => x[0])
  if (panel && num(v.ancho) > num(v.largo) && num(v.largo)) { const l = dadas.find(x => x[1] === 4), a = dadas.find(x => x[1] === 5); [l[0], a[0]] = [a[0], l[0]] }
  const lista = !!base && dadas.length + (ros2 ? 1 : 0) >= 2
  const res = useMemo(() => !lista ? [] : base.filter(r => (!t || tipo(r[0]) === t) && (panel ? r[4] : r[2] || r[1]) && (!ros2 || r[6] === ros2) && dadas.every(([x, i]) => r[i] && Math.abs(r[i] - x) <= tol))
    .map(r => [dadas.reduce((s, [x, i]) => s + Math.abs(r[i] - x), 0), r]).sort((a, b) => a[0] - b[0] || I.b[a[1][0]] - I.b[b[1][0]]).slice(0, 80), [base, JSON.stringify(v), t, tol, panel])
  const d = [num(v.alto), panel ? 0 : num(v.diam), num(v.inter), panel ? Math.max(num(v.largo), num(v.ancho)) : 0, panel ? Math.min(num(v.largo), num(v.ancho)) : 0]
  return <main className="partida medir">
    <aside className="plano"><div className="ident"><h1>Buscar por medidas</h1><p>Para cuando el código ya no se lee.</p></div>
      <div className="filtro" role="group" aria-label="Forma"><button aria-pressed={!panel} onClick={() => setPanel(false)}>Redondo</button><button aria-pressed={panel} onClick={() => setPanel(true)}>Panel</button></div>
      <div className="campos">{claves.map(([k, n]) => <label className="campo" key={k}><span>{n} en mm</span><input inputMode="decimal" value={v[k]} onChange={e => set({ ...v, [k]: e.target.value.replace(/[^\d.,]/g, '') })}/></label>)}
        {!panel && <label className="campo"><span>Rosca</span><input value={v.rosca} placeholder="3/4-16 o M20x1,5" onChange={e => set({ ...v, rosca: e.target.value })} aria-invalid={!!malaRosca}/></label>}
        <div className="campo"><span>Tolerancia</span><div className="paso"><button aria-label="Menos tolerancia" disabled={tol <= 1} onClick={() => setTol(tol - 1)}>−</button><output>{tol} mm</output><button aria-label="Más tolerancia" disabled={tol >= 15} onClick={() => setTol(tol + 1)}>+</button></div></div></div>
      {malaRosca && <p className="ojo"><Icono n="alerta"/>Escribila como 3/4-16 o M20x1,5.</p>}
      {dibujable(d) ? <figure><Silueta a={d} roscado={!!ros2} titulo="Plano con las medidas ingresadas"/></figure> : <div className="figura"/>}
    </aside>
    <div className="lista">
      <div className="titulo"><h2>{lista ? plural(res.length, 'filtro coincide', 'filtros coinciden') + (res.length === 80 ? ' o más' : '') : 'Ingresá al menos dos medidas'}</h2>
        <div className="filtro" role="group" aria-label="Tipo">{['', ...TIPOS_MEDIDA].map(x => <button key={x} aria-pressed={t === x} onClick={() => setT(x)}>{x ? x[0].toUpperCase() + x.slice(1) : 'Todos'}</button>)}</div></div>
      {!lista && base && <p>Hay {miles(base.length)} filtros con medidas publicadas para comparar.</p>}
      {lista && !res.length && <p>Nada con esas medidas. Subí la tolerancia o dejá solo las dos medidas más seguras.</p>}
      <ul className="resultados">{res.map(([, r]) => <li key={r[0]}><a href={rutaFiltro(r[0])}><span className="m">{marca(r[0])}</span><b>{I.c[r[0]]}</b><span className="nota">{(panel ? [r[4], r[5], r[1]] : [r[2] ? 'Ø ' + r[2] : 0, r[1]]).filter(Boolean).join(' × ').replace(/\./g, ',')} mm</span><span className="cant">{tipo(r[0])}</span></a></li>)}</ul>
    </div></main>
}

function App() {
  const r = useRuta(), [estado, set] = useState(I ? 'listo' : 'cargando')
  useEffect(() => { iniciar().then(() => set('listo'), () => set('error')) }, [])
  useEffect(() => { if (!r[0]) document.title = 'Cruce, buscador de filtros y equivalencias' }, [r])
  let vista, valor = ''
  if (!r[0]) vista = <Inicio/>
  else if (estado === 'error') vista = <Aviso titulo="No se pudo cargar el catálogo">Revisá la conexión y recargá la página.</Aviso>
  else if (estado !== 'listo') vista = <main className="simple"><p className="espera">Cargando catálogo</p></main>
  else if (r[0] === 'filtro') {
    const id = idDe(r[1], r[2])
    valor = id < 0 ? r[2] : I.c[id]
    vista = id < 0 ? <Busqueda q={r[2] || ''}/> : <Filtro id={id} key={id}/>
  } else if (r[0] === 'buscar') { valor = r[1]; vista = <Busqueda q={r[1] || ''}/> }
  else if (r[0] === 'maquinas') vista = <Maquinas/>
  else if (r[0] === 'maquina') { const i = maquinaExacta(r[1] || ''); vista = i < 0 ? <Maquinas/> : <Maquina i={i} key={i}/>; valor = i < 0 ? '' : I.maquinas[i] }
  else if (r[0] === 'medidas') vista = <Medidas ini={r[1]} ros={r[2]} key={r[1] || ''}/>
  else if (r[0] === 'catalogo') vista = <Catalogo m={r[1]}/>
  else vista = <Aviso titulo="Esa página no existe"><a href="#/">Ir al buscador</a></Aviso>
  return <><Cabecera r={r} valor={valor}/>{vista}</>
}
createRoot(document.getElementById('root')).render(<App/>)
if ('serviceWorker' in navigator && location.protocol === 'https:') addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}))
