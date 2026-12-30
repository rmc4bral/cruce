// Calcula las equivalencias indirectas y deja la web en docs/ (lo que sirve GitHub Pages).
//   node construir.mjs            -> docs/
//   node construir.mjs --archivo  -> además Cruce.html, un solo archivo para abrir sin internet
import fs from 'node:fs'
import { createHash } from 'node:crypto'
import esbuild from 'esbuild'
import { db, info, source, attributes, details, archived, cross, assemblies } from './fuentes/data.js'
import { medidas, comparar, REVISAR } from './motor.mjs'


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
// El mismo repuesto aparece con «V» o con ceros adelante según el catálogo: V836339371 = 836339371.
const claveOriginal = n => {
  if (n.alt) return null
  const grupo = GRUPO[n.marca] || n.marca
  let c = norm(n.codigo)
  if (grupo === 'agco') c = c.replace(/^V(?=\d{7,}$)/, '')
  c = c.replace(/^0+/, '')
  return c.length >= 6 ? grupo + '|' + c : null
}
const alias = new Map()
for (const n of nodos) { const k = claveOriginal(n); if (k) alias.has(k) ? alias.get(k).push(n) : alias.set(k, [n]) }
const hermanos = n => alias.get(claveOriginal(n)) || [n]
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

// --- fuentes/indirectos.json: [fila, reemplazo, puente, url del cruce] por posición en db -------------
const fila = new Map(db.map((r, i) => [r, i]))
const medido = n => n.m.alto && (n.m.diam || n.m.largo)
const urls = [], indiceUrl = new Map(), filas = []
const url = u => { if (!indiceUrl.has(u)) indiceUrl.set(u, urls.push(u) - 1); return indiceUrl.get(u) }
for (const n of nodos) {
  const base = n.alt || medido(n) ? n : [...n.vec.keys()].find(b => b.alt && medido(b)) || n
  for (const [b, p] of n.ind) {
    if (!b.alt || comparar(base.m, b.m).nivel === REVISAR) continue
    const d = p.vec.get(b) || hermanos(p).map(h => h.vec.get(b)).find(Boolean)
    if (d) filas.push([fila.get(n.r), fila.get(b.r), fila.get(p.r), url(d.url)])
  }
}
fs.writeFileSync('fuentes/indirectos.json', JSON.stringify([urls, filas]))

// --- Web -------------------------------------------------------------------------------------------------
fs.rmSync('docs', { recursive: true, force: true })
fs.cpSync('publico', 'docs', { recursive: true })
const compilar = extra => esbuild.buildSync({ entryPoints: ['src/app.jsx'], bundle: true, minify: true, write: false, define: { 'process.env.NODE_ENV': '"production"' }, ...extra }).outputFiles[0].text
const js = compilar(), css = fs.readFileSync('publico/style.css', 'utf8'), html = fs.readFileSync('publico/index.html', 'utf8')
const huella = createHash('sha1').update(js).update(css).digest('hex').slice(0, 10)
fs.writeFileSync('docs/app.js', js)
fs.writeFileSync('docs/index.html', html.replaceAll('{{V}}', huella))
fs.writeFileSync('docs/.nojekyll', '')

if (process.argv.includes('--archivo')) {
  const b64 = f => fs.readFileSync('publico/' + f).toString('base64')
  let suelto = js
  for (const f of fs.readdirSync('publico/brands')) suelto = suelto.replaceAll('"' + f + '"', () => `"data:image/${f.endsWith('svg') ? 'svg+xml' : 'png'};base64,${b64('brands/' + f)}"`)
  suelto = suelto.replace('"brands/"+', '""+').replace(/<\//g, '<\\/')
  const estilo = css.replace(/url\(([^)]+woff2)\)/g, (_, f) => `url(data:font/woff2;base64,${b64(f)})`)
  fs.writeFileSync('Cruce.html', html.replace(/<link rel="stylesheet"[^>]*>/, () => `<style>${estilo}</style>`).replace(/<script[^>]*><\/script>/, '').replace('</body>', () => `<script>${suelto}</script></body>`))
}
console.log({ referencias: db.length, reemplazosIndirectos: filas.length })
