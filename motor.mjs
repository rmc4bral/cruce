// Motor de equivalencias: normaliza las medidas de cada ficha y compara dos filtros.
const numero = v => {
  if (v == null) return null
  const s = String(v).replace(/mm$/i, '').trim().replace(',', '.')
  return /^\d+(\.\d+)?$/.test(s) && +s > 0 ? +s : null
}

// "1 1/2\"x 16UNF-2B", "1.00 1/2-16 UNF 2B" y "1 ½″-16 UN" describen la misma rosca: 1.5-16
export function rosca(v) {
  if (!v) return null
  const s = String(v).toUpperCase().replace(/["″]/g, '').replace(/½/g, ' 1/2').replace(/¼/g, ' 1/4').replace(/¾/g, ' 3/4').replace(/,/g, '.').replace(/×/g, 'X').trim()
  let m = s.match(/^M\s*(\d+(?:\.\d+)?)\s*X\s*(\d+(?:\.\d+)?)/)
  if (m) return `M${+m[1]}x${+m[2]}`
  m = s.match(/^(?:(\d+)(?:\.00)?[\s-]+)?(\d+)\/(\d+)\s*[-X]\s*(\d+)(?![\d.\/])/)
  if (m && +m[4] >= 8 && +m[4] <= 32) return `${+((+(m[1] || 0)) + m[2] / m[3]).toFixed(4)}-${+m[4]}`
  m = s.match(/^(\d+(?:\.\d+)?)\s*[-X]\s*(\d+)(?![\d.\/])/)
  if (m && +m[1] < 6 && +m[2] >= 8 && +m[2] <= 32) return `${+m[1]}-${+m[2]}`
  return null
}

function junta(v) {
  const n = String(v || '').replace(/mm/gi, '').split(/[xX×/]/).map(numero)
  return n.length === 2 && n.every(Boolean) ? [Math.min(...n), Math.max(...n)] : null
}

// La junta rodea a la rosca: si es más chica que ella, el catálogo tiene un error.
export function juntaPosible(j, ro) {
  if (!j || !ro) return true
  const mm = ro[0] === 'M' ? +ro.slice(1).split('x')[0] : +ro.split('-')[0] * 25.4
  return j[1] >= mm
}

// f: diccionario de atributos publicados; m: [alto, Ø exterior, Ø interior]
export function medidas(f = {}, m = []) {
  const largo = numero(f.Largo), ancho = numero(f.Ancho)
  const diametros = [numero(f['Ø exterior']) ?? m[1], numero(f['Ø exterior B'])].filter(Boolean)
  const j = junta(f.Junta) || (numero(f['Ø int. junta']) && numero(f['Ø ext. junta']) ? [numero(f['Ø int. junta']), numero(f['Ø ext. junta'])] : null)
  const plano = largo && ancho
  const ro = rosca(f.Rosca)
  return {
    alto: numero(f.Altura) ?? m[0] ?? null,
    diam: plano || !diametros.length ? null : Math.max(...diametros),
    inter: plano ? [] : [numero(f['Ø interior']) ?? m[2], numero(f['Ø interior C'])].filter(Boolean),
    largo: plano ? Math.max(largo, ancho) : null,
    ancho: plano ? Math.min(largo, ancho) : null,
    rosca: ro,
    junta: juntaPosible(j, ro) ? j : null,
    etapa: /secund/i.test(f.Etapa || '') ? 'secundario' : /primar/i.test(f.Etapa || '') ? 'primario' : null
  }
}

const cerca = (a, b, mm, pct) => Math.abs(a - b) <= Math.max(mm, pct * Math.max(a, b))
export { cerca as tolera }
export const cercano = (a, b) => cerca(a, b, 3, .02)
const signo = n => (n > 0 ? '+' : '−') + Math.abs(+n.toFixed(1)).toLocaleString('es-AR') + ' mm'

export const MISMAS = 3, SIMILARES = 2, CATALOGO = 1, REVISAR = 0

// Compara b (reemplazo) contra a (filtro buscado). Las tolerancias cubren el
// redondeo entre catálogos: 3 mm o 2 % para "igual".
export function comparar(a, b) {
  const criticas = [], leves = []
  let iguales = 0, cuerpo = false
  if (a.etapa && b.etapa && a.etapa !== b.etapa) criticas.push('Es ' + b.etapa + ', no ' + a.etapa)
  if (a.rosca && b.rosca) {
    if (a.rosca === b.rosca) iguales++
    else criticas.push('Rosca distinta')
  }
  if (a.junta && b.junta) {
    if (a.junta.every((v, i) => cerca(v, b.junta[i], 4, .04))) iguales++
    else criticas.push('Junta distinta')
  }
  const medir = (x, y, nombre, critico, mm = 3, pct = .02) => {
    if (!x || !y) return false
    if (cerca(x, y, mm, pct)) { iguales++; return true }
    ;(critico(x, y) ? criticas : leves).push(nombre + ' ' + signo(y - x))
    return true
  }
  const roscado = a.rosca || b.rosca
  // En un filtro roscado el largo del cuerpo puede variar; en un cartucho o panel, no.
  const altoCritico = (x, y) => !cerca(x, y, roscado ? 25 : 6, roscado ? .2 : .04)
  const pasado = (x, y) => !cerca(x, y, 6, .05)
  cuerpo = medir(a.diam, b.diam, 'Diámetro', pasado) || cuerpo
  if (a.largo && b.largo) {
    cuerpo = medir(a.largo, b.largo, 'Largo', pasado)
    medir(a.ancho, b.ancho, 'Ancho', pasado)
  }
  const forma = (a.diam && b.largo) || (a.largo && b.diam)
  if (!forma) {
    const alto = medir(a.alto, b.alto, 'Alto', altoCritico)
    cuerpo = cuerpo && alto
    if (!roscado && a.inter.length && b.inter.length) {
      const [x, y] = a.inter.flatMap(x => b.inter.map(y => [x, y])).sort((p, q) => Math.abs(p[0] - p[1]) - Math.abs(q[0] - q[1]))[0]
      medir(x, y, 'Ø interior', pasado)
    }
  } else cuerpo = false
  const nivel = criticas.length ? REVISAR : !cuerpo ? CATALOGO : leves.length ? SIMILARES : MISMAS
  return { nivel, iguales, notas: [...criticas, ...leves] }
}

// Coincidencia estricta para sugerir filtros que ningún catálogo cruza todavía.
export function calcadas(a, b) {
  const ok = (x, y, mm) => x && y && Math.abs(x - y) <= mm
  if (a.etapa && b.etapa && a.etapa !== b.etapa) return null
  if (!ok(a.alto, b.alto, 2)) return null
  if (a.largo || b.largo) return ok(a.largo, b.largo, 1.5) && ok(a.ancho, b.ancho, 1.5) ? d(a, b, ['alto', 'largo', 'ancho']) : null
  if (!ok(a.diam, b.diam, 2)) return null
  if (a.rosca || b.rosca) {
    if (a.rosca !== b.rosca || !a.junta || !b.junta || !a.junta.every((v, i) => Math.abs(v - b.junta[i]) <= 3)) return null
    return d(a, b, ['alto', 'diam'])
  }
  const inter = Math.min(...a.inter.flatMap(x => b.inter.map(y => Math.abs(x - y))))
  return inter <= 1.5 ? d(a, b, ['alto', 'diam']) + inter : null
}
const d = (a, b, ks) => ks.reduce((s, k) => s + Math.abs(a[k] - b[k]), 0)
