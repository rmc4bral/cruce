const V = new URLSearchParams((document.currentScript?.src || '').split('?')[1]).get('v') || ''
const memoria = new Map()
export function leer(ruta) {
  if (window.CRUCE_DATOS) return Promise.resolve(window.CRUCE_DATOS[ruta])
  if (!memoria.has(ruta)) {
    const p = fetch('datos/' + ruta + (V ? '?v=' + V : '')).then(r => { if (!r.ok) throw new Error(r.status); return r.json() })
    p.catch(() => memoria.delete(ruta))
    memoria.set(ruta, p)
  }
  return memoria.get(ruta)
}
export const norm = s => s.normalize('NFD').toUpperCase().replace(/[^A-Z0-9]/g, '')
export let I = null
let codigos, literales, alias, modelos
const literal = s => s.toUpperCase().replace(/\s/g, '')
export async function iniciar() {
  I = await leer('indice.json')
  codigos = I.c.map(norm); literales = I.c.map(literal); modelos = I.maquinas.map(norm)
  const extra = { 'MANN-FILTER': ['MANN'], 'John Deere': ['DEERE', 'JD'], Caterpillar: ['CAT'], LANSS: ['LANNS', 'LANS'], Fleetguard: ['FEETGUARD', 'FLEETGARD', 'FLETGUARD'], 'New Holland': ['CNH', 'NH'], 'Massey Ferguson': ['MASSEY', 'MF'], 'Case IH': ['CASE'], 'Deutz-Fahr': ['DEUTZ'] }
  alias = I.marcas.flatMap((m, i) => [norm(m), ...(extra[m] || [])].map(a => [a, i])).sort((a, b) => b[0].length - a[0].length)
  return I
}
export const marca = id => I.marcas[I.b[id]]
export const tipo = id => I.tipos[I.t[id]]
export const nombre = id => marca(id) + ' ' + I.c[id]
export const esReemplazo = id => I.b[id] < I.reemplazo
export const ficha = async id => (await leer('f/' + Math.floor(id / I.porFichero) + '.json'))[id % I.porFichero]

const limpiar = q => q.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\b(filtros?|de|del|para|aceite|combustible|aire|gasoil|diesel|hidraulico|primario|secundario|motor|equivalencias?|equivalente)\b/gi, ' ')
export const claveModelo = q => norm(q).replace(/^(?:TRACTOR|COSECHADORA|PULVERIZADORA|MAQUINA|MODELO|JOHNDEERE|JD)+/, '')
export function buscarMaquinas(q, max = 4) {
  const k = claveModelo(q)
  if (k.length < 2) return []
  const out = []
  for (let i = 0; i < modelos.length; i++) if (modelos[i] === k) out.unshift(i); else if (modelos[i].startsWith(k)) out.push(i)
  const exacto = out.length && modelos[out[0]] === k
  return exacto ? out.slice(0, max) : out.sort((a, b) => modelos[a].length - modelos[b].length).slice(0, max)
}
export const maquinaExacta = q => { const k = claveModelo(q); return k ? modelos.indexOf(k) : -1 }
export const marcaSola = q => { const s = norm(q); const a = alias.find(a => a[0] === s); return a ? a[1] : -1 }

// Devuelve ids ordenados: coincidencia exacta, comienzo y luego contenido.
export function buscar(q, max = 300) {
  const s = norm(limpiar(q)) || norm(q)
  if (s.length < 2) return { ids: [], exactos: 0 }
  const lit = literal(limpiar(q))
  const pasar = (s, soloMarca) => {
    const g = [[], [], [], []]
    for (let i = 0; i < codigos.length; i++) {
      if (soloMarca != null && I.b[i] !== soloMarca) continue
      const c = codigos[i]
      if (c === s) g[literales[i] === lit || lit.endsWith(literales[i]) ? 0 : 1].push(i)
      else if (c.startsWith(s)) g[2].push(i)
      else if (s.length > 2 && c.includes(s)) g[3].push(i)
    }
    return g
  }
  let g = pasar(s)
  if (!g[0].length && !g[1].length) for (const [a, m] of alias) {
    const resto = s.startsWith(a) ? s.slice(a.length) : s.endsWith(a) ? s.slice(0, -a.length) : ''
    if (resto.length < 2 || !/\d/.test(resto)) continue
    const h = pasar(resto, m)
    if (h.some(x => x.length)) { g = h; break }
  }
  const orden = (a, b) => (I.n[b] > 0) - (I.n[a] > 0) || I.b[a] - I.b[b] || codigos[a].length - codigos[b].length
  const exactos = g[0].length || g[1].length
  return { ids: g.flatMap(x => x.sort(orden)).slice(0, max), exactos }
}
export async function buscarGtin(q) {
  const d = q.replace(/\D/g, '')
  if (d.length < 12) return null
  return (await leer('gtin.json'))[d] ?? null
}
