// Compila las fuentes en archivos livianos dentro de docs/ (lo que sirve GitHub Pages).
//   node construir.mjs            -> docs/
//   node construir.mjs --archivo  -> además Cruce.html, un solo archivo para abrir sin internet
import fs from 'node:fs'
import { createHash } from 'node:crypto'
import esbuild from 'esbuild'
import { db, info, source, attributes, details, archived, cross, assemblies, fitments, machines, market, fleetIndex } from './fuentes/data.js'
import { medidas, comparar, calcadas, REVISAR } from './motor.mjs'

const VERSION = JSON.parse(fs.readFileSync('package.json')).version
const POR_FICHERO = 400

// --- Marcas: un solo nombre por fabricante -------------------------------------------------
const NOMBRES = {
  'NEW HOLLAND (CNH)': 'New Holland', 'CASE IH': 'Case IH', 'CASE-INTERNATIONAL/CASE-IH': 'Case IH', 'CASE CONSTRUCTION': 'Case Construction',
  'MASSEY-FERGUSON': 'Massey Ferguson', 'VALTRA-VALMET': 'Valtra', 'DEUTZ-FAHR': 'Deutz-Fahr', 'DEUTZ AG / DEUTZ-FAHR (KHD)': 'Deutz-Fahr',
  'AGRALE-DEUTZ': 'Agrale-Deutz', 'CATERPILLAR': 'Caterpillar', 'J.C.BAMFORD': 'JCB', 'GENERAL MOTORS (GM)': 'General Motors',
  'VOLVO (TRUCKS/VCE/VME/PENTA)': 'Volvo', 'INGERSOLL-RAND': 'Ingersoll Rand', 'INGERSOLL-RAND/DOOSAN': 'Ingersoll Rand', 'RENAULT AGRICULTURE': 'Renault Agriculture',
  'FORD USA': 'Ford', 'FIAT-AGRI': 'Fiat-Agri', 'KIA MOTORS': 'Kia', 'HANOMAG-HENSCHEL': 'Hanomag', 'CLARK MICHIGAN': 'Clark Michigan',
  LANSS: 'LANSS', 'MANN-FILTER': 'MANN-FILTER', WEGA: 'WEGA', AGCO: 'AGCO', IVECO: 'Iveco', CBT: 'CBT', JLG: 'JLG', CLAAS: 'Claas', SAME: 'Same'
}
const titulo = s => s.toLowerCase().replace(/(^|[\s/-])\p{L}/gu, x => x.toUpperCase())
const nombre = b => NOMBRES[b] || (b === b.toUpperCase() ? titulo(b) : b)
const REEMPLAZO = ['MANN-FILTER', 'WEGA', 'Fleetguard', 'Donaldson', 'Filtroni', 'LANSS']
// Un mismo grupo industrial usa la misma numeración de repuestos en todas sus marcas.
const GRUPO = { AGCO: 'agco', 'Massey Ferguson': 'agco', Valtra: 'agco', 'New Holland': 'cnh', 'Case IH': 'cnh', 'Case Construction': 'cnh', 'Fiat-Agri': 'cnh', Iveco: 'cnh', Ford: 'cnh' }

const norm = s => s.normalize('NFD').toUpperCase().replace(/[^A-Z0-9]/g, '')
const TIPOS = { 'separador de aire y aceite': 'separación de aire y aceite', 'separación de aire y aceite': 'separación de aire y aceite' }
const tipoDe = r => { const k = info(r).kind; return k.startsWith('catálogo') || k.startsWith('kit de catálogo') ? '' : TIPOS[k] || k }

// --- Nodos: se unifican registros repetidos de la misma marca ------------------------------
const codigoLindo = (m, c) => { c = c.replace(/\s+/g, ' ').trim(); return m === 'MANN-FILTER' ? c.replace(/^([A-Z]+)(?=\d)/, '$1 ') : c }
const nodos = [], nodo = new Map(), clave = new Map()
for (const r of db) {
  const marca = nombre(r[0]), k = marca + '|' + r[1].toUpperCase().replace(/[\s.-]/g, '')
  let n = clave.get(k)
  if (!n) {
    n = { id: nodos.length, marca, codigo: codigoLindo(marca, r[1]), filas: [], vec: new Map() }
    n.alt = REEMPLAZO.includes(marca)
    nodos.push(n); clave.set(k, n)
  }
  n.filas.push(r); nodo.set(r, n)
}
for (const n of nodos) {
  const r = n.filas.find(x => attributes.has(x)) || n.filas[0]
  n.r = r
  n.tipo = n.filas.map(tipoDe).find(Boolean) || ''
  n.m = medidas({ ...attributes.get(r), ...(assemblies.has(r) ? { Etapa: assemblies.get(r).stage } : {}), ...(!attributes.has(r) ? Object.fromEntries(details.get(r)?.[1] || []) : {}) }, r[2])
  n.hist = n.filas.every(x => archived.has(x))
}

// --- Cruces publicados -----------------------------------------------------------------------
for (const r of db) for (const x of info(r).choices) {
  const a = nodo.get(r), b = nodo.get(x)
  if (a === b || a.vec.has(b)) continue
  const url = source(r, x, info(r).i), cap = cross.get(r)?.get(x)?.caption || cross.get(x)?.get(r)?.caption || ''
  const quien = cap.match(/(?:Cruce(?: histórico ·)?|OE ·) (WEGA|Filtroni|Donaldson|MANN)/)?.[1]
  const dato = { url, quien: quien ? 'Catálogo ' + (quien === 'MANN' ? 'MANN-FILTER' : quien) : /mann-filter/.test(url) ? 'Catálogo MANN-FILTER' : /scribd/.test(url) ? 'Tabla LANSS' : 'Distribuidor', hist: /hist/i.test(cap) || /scribd/.test(url) }
  a.vec.set(b, dato); if (!b.vec.has(a)) b.vec.set(a, dato)
}
const compatibles = (a, b) => !a.tipo || !b.tipo || a.tipo === b.tipo

// --- Cruces por código en común ---------------------------------------------------------------
const alias = new Map()
for (const n of nodos) if (GRUPO[n.marca] && norm(n.codigo).length >= 6) { const k = GRUPO[n.marca] + norm(n.codigo); alias.has(k) ? alias.get(k).push(n) : alias.set(k, [n]) }
const hermanos = n => (GRUPO[n.marca] && alias.get(GRUPO[n.marca] + norm(n.codigo))) || [n]
const vecinos = n => { const s = new Map(); for (const h of hermanos(n)) for (const v of h.vec.keys()) if (v !== n && !s.has(v)) s.set(v, h); return s }
let indirectos = 0, descartados = 0
for (const a of nodos) {
  a.ind = new Map()
  const directos = vecinos(a)
  if (!directos.size) continue
  for (const h of hermanos(a)) if (h !== a) a.ind.set(h, h)
  for (const [puente] of directos) {
    if (!a.vec.has(puente)) a.ind.set(puente, directos.get(puente))
    for (const [b] of vecinos(puente)) {
      if (b === a || a.vec.has(b) || a.ind.has(b) || !compatibles(a, b)) continue
      if (a.alt && b.alt && a.marca === b.marca) continue
      if (a.alt && !b.alt) continue // los códigos originales de otro reemplazo no se heredan
      if (comparar(a.m, b.m).nivel === REVISAR || comparar(puente.m, b.m).nivel === REVISAR || comparar(a.m, puente.m).nivel === REVISAR) { descartados++; continue }
      // Un puente apoyado en tablas viejas solo vale si las medidas lo confirman.
      const viejo = a.vec.get(puente)?.hist || puente.vec.get(b)?.hist || puente.hist
      if (viejo && b.alt && comparar(a.m, b.m).nivel < 2 && !(!a.alt && comparar(puente.m, b.m).nivel >= 2)) { descartados++; continue }
      a.ind.set(b, puente); indirectos++
    }
  }
}
// El vínculo entre reemplazos vale en los dos sentidos.
for (const a of nodos) if (a.alt) for (const [b, p] of a.ind) if (b.alt && !b.vec.has(a) && !b.ind.has(a)) b.ind.set(a, p)

// --- Coincidencias solo por medidas -------------------------------------------------------------
const cubos = new Map()
for (const n of nodos) if (n.alt && n.tipo && n.m.alto && !n.hist) {
  const k = n.tipo + '|' + (n.m.rosca || (n.m.largo ? 'plano' : 'cartucho'))
  cubos.has(k) ? cubos.get(k).push(n) : cubos.set(k, [n])
}
let porMedida = 0
for (const lista of cubos.values()) {
  lista.sort((a, b) => a.m.alto - b.m.alto)
  for (let i = 0; i < lista.length; i++) for (let j = i + 1; j < lista.length && lista[j].m.alto - lista[i].m.alto <= 2; j++) {
    const a = lista[i], b = lista[j]
    if (a.marca === b.marca || a.vec.has(b) || a.ind.has(b)) continue
    const dif = calcadas(a.m, b.m)
    if (dif == null) continue
    ;(a.med ??= []).push([dif, b]); (b.med ??= []).push([dif, a])
  }
}
for (const n of nodos) if (n.med) { n.med = n.med.sort((a, b) => a[0] - b[0]).slice(0, 6).map(x => x[1]); porMedida += n.med.length }

// --- Fichas ----------------------------------------------------------------------------------------
const red = v => v == null ? 0 : +(+v).toFixed(1)
const dib = m => m.largo ? [red(m.alto), 0, 0, red(m.largo), red(m.ancho)] : [red(m.alto), red(m.diam), red(m.inter[0]), 0, 0]
const NOTAS = {
  'Fleetguard LF3000': 'Para motores Cummins, Fleetguard indica usar únicamente filtros de su marca.',
  'Fleetguard AH19037': 'Es una carcasa completa. Verificá las conexiones antes de reemplazarla.',
  'MANN-FILTER C 24 015/2': 'MANN-FILTER indica C 24 015/3 como sucesor.',
  'MANN-FILTER WK 8102': 'Se usa en John Deere series 5000, 5015, 5020, 6000, 6010, 6020, 7000 y 7020 Small Frame.',
  'MANN-FILTER P 945 x': 'Citroën BX, JCB 900, Massey Ferguson 280, 390, 600, 8100 y 8200, New Holland 7000.'
}
const legible = v => String(v).replace(/(\d)\.(\d)/g, '$1,$2')
function atributos(n) {
  const r = n.r, plano = n.m.largo, out = []
  if (!attributes.has(r)) ['Altura', 'Ø exterior', 'Ø interior'].forEach((k, i) => { if (r[2][i] != null) out.push([k, legible(r[2][i]) + ' mm']) })
  const f = attributes.get(r) || Object.fromEntries(details.get(r)?.[1] || [])
  for (const [k, v] of Object.entries(f)) {
    if (k === 'GTIN' || k === 'Etapa' && r[0] === 'John Deere') continue
    const esMedida = /^(Altura|Largo|Ancho|Ø|Diámetro|Junta)/.test(k)
    out.push([k === 'Thread size 2' ? 'Rosca 2' : k, esMedida && !/mm$/.test(v) ? legible(v).replace(/\s*x\s*/i, ' × ') + ' mm' : k === 'Tipo' ? v[0].toUpperCase() + v.slice(1).replace('non wowen', 'no tejido').replace('nonwowen', 'no tejido') : legible(v)])
  }
  for (const p of (r[4] || '').split(' · ')) { const m = p.match(/^(Rosca|Junta|Válvula) (.+)/); if (m && !out.some(o => o[0] === m[1])) out.push([m[1], m[2]]) }
  return out.map(([k, v]) => [k === 'Altura' ? 'Alto' : k, v])
}
const RANGO = Object.fromEntries(REEMPLAZO.map((b, i) => [b, i]))
function equivalencias(n) {
  const urls = [], u = x => { let i = urls.indexOf(x); if (i < 0) i = urls.push(x) - 1; return i }
  const todas = []
  // Los códigos originales casi nunca publican medidas: se comparan contra el primer reemplazo medido.
  const medido = b => b.m.alto && (b.m.diam || b.m.largo)
  const base = !n.alt && !medido(n) ? [...n.vec.keys()].filter(b => b.alt && medido(b)).sort((x, y) => RANGO[x.marca] - RANGO[y.marca] || x.hist - y.hist)[0] : null
  const m = base ? base.m : n.m
  // origen: 0 publicado, 1 por código en común, 2 solo por medidas
  for (const [b, d] of n.vec) { const c = comparar(m, b.m); todas.push({ b, o: 0, c, v: u(d.url), q: d.quien + (d.hist ? ' (histórico)' : '') }) }
  for (const [b, p] of n.ind) { const c = comparar(m, b.m); todas.push({ b, o: 1, c, v: -1, q: p === b ? 'mismo número de repuesto' : p.marca + ' ' + p.codigo }) }
  for (const b of n.med || []) todas.push({ b, o: 2, c: comparar(n.m, b.m), v: -1, q: '' })
  for (let i = todas.length; i--;) if (todas[i].o === 1 && todas[i].b.alt && todas[i].c.nivel === REVISAR) todas.splice(i, 1)
  if (base) {
    const e = todas.find(e => e.b === base)
    e.c = { nivel: todas.some(o => o !== e && o.b.alt && o.c.nivel >= 2) ? 3 : 1, iguales: 9, notas: [] }
  }
  const puntos = e => e.c.nivel * 10 + (e.o === 0 ? 5 : 0) + Math.min(e.c.iguales, 4) - (e.b.hist ? 4 : 0)
  todas.sort((x, y) => y.b.alt - x.b.alt || puntos(y) - puntos(x) || (RANGO[x.b.marca] ?? 99) - (RANGO[y.b.marca] ?? 99) || x.b.codigo.localeCompare(y.b.codigo))
  return { urls, lista: todas.map(e => e.b.alt ? [e.b.id, e.o, e.c.nivel, e.c.notas.join(', '), e.v, e.q, dib(e.b.m)] : [e.b.id, e.o]), todas, base }
}

const fichas = [], conEquiv = []
for (const n of nodos) {
  const { urls, lista, todas, base } = equivalencias(n)
  n.reemplazos = todas.filter(e => e.b.alt && e.o < 2 && e.c.nivel !== REVISAR)
  const modelos = [...new Set(n.filas.flatMap(r => [...(fitments.get(r)?.keys() || [])]))].sort((a, b) => a.model.localeCompare(b.model, 'es', { numeric: true }))
  const set = n.filas.map(r => assemblies.get(r)).find(Boolean)
  const url = n.r[3] || ''
  const f = { u: url }
  const at = atributos(n); if (at.length) f.a = at
  if (n.m.alto || n.m.largo) f.d = dib(n.m)
  if (base) f.b = base.id
  if (n.m.rosca) f.r = n.m.rosca
  if (lista.length) { f.e = lista; f.l = urls }
  if (modelos.length) { f.m = modelos.map(m => m.model); f.mu = fitments.get(n.filas.find(r => fitments.has(r))).values().next().value }
  if (set) f.s = { p: set.parts.map(p => nodo.get(p).id), t: set.application, u: set.url }
  if (n.hist) f.h = 1
  const nota = NOTAS[n.marca + ' ' + n.codigo]; if (nota) f.n = nota
  n.cuenta = lista.length
  fichas.push(f)
}

// --- Índices ---------------------------------------------------------------------------------------
const cuentaMarca = {}; for (const n of nodos) cuentaMarca[n.marca] = (cuentaMarca[n.marca] || 0) + 1
const marcas = Object.keys(cuentaMarca).sort((a, b) => (RANGO[a] ?? 99) - (RANGO[b] ?? 99) || cuentaMarca[b] - cuentaMarca[a])
const tipos = ['', ...new Set(nodos.map(n => n.tipo).filter(Boolean))]
const im = new Map(marcas.map((m, i) => [m, i])), it = new Map(tipos.map((m, i) => [m, i]))
const maquinas = [...machines.values()].filter(m => m.rows.length).sort((a, b) => a.model.localeCompare(b.model, 'es', { numeric: true }))
const indice = {
  v: VERSION, marcas, tipos, reemplazo: REEMPLAZO.length, porFichero: POR_FICHERO,
  c: nodos.map(n => n.codigo), b: nodos.map(n => im.get(n.marca)), t: nodos.map(n => it.get(n.tipo)), n: nodos.map(n => n.cuenta),
  maquinas: maquinas.map(m => m.model)
}
const buscarNodo = (m, c) => nodos.find(n => n.marca === m && norm(n.codigo) === norm(c))
const [ea, eb] = [buscarNodo('MANN-FILTER', 'W 1023'), buscarNodo('WEGA', 'WO-761')]
if (ea && eb) indice.ejemplo = { a: ea.id, b: eb.id, da: dib(ea.m), db: dib(eb.m) }
const porMaquina = maquinas.map(m => [...new Set(m.rows.map(r => nodo.get(r)))].map(n => {
  const uno = new Map(); for (const e of n.reemplazos) if (!uno.has(e.b.marca)) uno.set(e.b.marca, e.b.id)
  return [n.id, ...uno.values()]
}))
const tablaMedidas = nodos.filter(n => n.alt && (n.m.alto || n.m.largo) && !n.hist).map(n => [n.id, ...dib(n.m), n.m.rosca || 0])
const gtin = {}; for (const n of nodos) for (const r of n.filas) { const g = details.get(r)?.[3] || attributes.get(r)?.GTIN; if (g) gtin[g] = n.id }
Object.assign(gtin, Object.fromEntries([['4011558736200', 'W 925'], ['4011558552909', 'P 945 x']].map(([g, c]) => [g, nodos.find(n => n.marca === 'MANN-FILTER' && norm(n.codigo) === norm(c)).id])))

// --- Escritura ---------------------------------------------------------------------------------------
fs.rmSync('docs', { recursive: true, force: true })
fs.mkdirSync('docs/datos/f', { recursive: true })
fs.cpSync('publico', 'docs', { recursive: true })
const datos = { 'indice.json': indice, 'maquinas.json': porMaquina, 'medidas.json': tablaMedidas, 'gtin.json': gtin }
for (let i = 0; i * POR_FICHERO < fichas.length; i++) datos[`f/${i}.json`] = fichas.slice(i * POR_FICHERO, (i + 1) * POR_FICHERO)
for (const [k, v] of Object.entries(datos)) fs.writeFileSync('docs/datos/' + k, JSON.stringify(v))
const js = esbuild.buildSync({ entryPoints: ['src/app.jsx'], bundle: true, minify: true, write: false, define: { 'process.env.NODE_ENV': '"production"' }, jsxFactory: 'React.createElement', jsxFragment: 'React.Fragment', target: 'es2020' }).outputFiles[0].text
const css = esbuild.transformSync(fs.readFileSync('src/estilo.css', 'utf8'), { loader: 'css', minify: true }).code
fs.writeFileSync('docs/app.js', js); fs.writeFileSync('docs/estilo.css', css); fs.writeFileSync('docs/.nojekyll', '')
const huella = createHash('sha1').update(js).update(css).update(JSON.stringify(datos)).digest('hex').slice(0, 10)
const html = fs.readFileSync('src/index.html', 'utf8').replaceAll('{{V}}', huella)
fs.writeFileSync('docs/index.html', html)
const archivos = Object.keys(datos).map(k => 'datos/' + k + '?v=' + huella)
const estaticos = ['./', 'app.js?v=' + huella, 'estilo.css?v=' + huella, ...fs.readdirSync('publico/letras').filter(f => f.endsWith('woff2')).map(f => 'letras/' + f), ...fs.readdirSync('publico/marcas').map(f => 'marcas/' + f), 'icono.svg', 'manifest.webmanifest']
fs.writeFileSync('docs/sw.js', fs.readFileSync('src/sw.js', 'utf8').replace('{{V}}', huella).replace('"{{ARCHIVOS}}"', JSON.stringify([...estaticos, ...archivos])))

if (process.argv.includes('--archivo')) {
  const mime = { svg: 'image/svg+xml', png: 'image/png' }
  const b64 = f => fs.readFileSync(f).toString('base64')
  const logos = Object.fromEntries(fs.readdirSync('publico/marcas').map(f => [f, `data:${mime[f.split('.').pop()]};base64,` + b64('publico/marcas/' + f)]))
  const seguro = s => s.replace(/<\//g, '<\\/')
  const estilo = css.replace(/url\("?(letras\/[^")]+)"?\)/g, (_, f) => `url(data:font/woff2;base64,${b64('publico/' + f)})`)
  let uno = html.replace(/<link rel="(manifest|icon)[^>]*>/g, '')
  uno = uno.replace(/<link rel="stylesheet"[^>]*>/, () => `<style>${estilo}</style>`)
  uno = uno.replace(/<script[^>]*><\/script>/, () => `<script>window.CRUCE_DATOS=${seguro(JSON.stringify(datos))};window.CRUCE_LOGOS=${JSON.stringify(logos)}</script><script>${seguro(js)}</script>`)
  fs.writeFileSync('Cruce.html', uno)
}

const directos = nodos.reduce((s, n) => s + n.vec.size, 0) / 2
export const resumen = {
  referencias: nodos.length, crucesPublicados: directos, porCodigoComun: indirectos, descartadosPorMedida: descartados, porMedida: porMedida / 2,
  reemplazosConEquivalencia: nodos.filter(n => n.alt && n.cuenta).length, originalesConReemplazo: nodos.filter(n => !n.alt && n.reemplazos.length).length, originales: nodos.filter(n => !n.alt).length, maquinas: maquinas.length, conMedidas: tablaMedidas.length
}
console.table(resumen)
