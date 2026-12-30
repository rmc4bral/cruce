// Controla los datos compilados y recorre la app en un navegador simulado.
import fs from 'node:fs'
import assert from 'node:assert/strict'
import { JSDOM, VirtualConsole } from 'jsdom'
import { rosca, comparar, medidas } from './motor.mjs'

// Motor
for (const v of ['1 1/2"x 16UNF-2B', '1.00 1/2-16 UNF 2B', '1 ½″-16 UN', '1 1/2-16 UN']) assert.equal(rosca(v), '1.5-16', v)
assert.equal(rosca('2.25-12 UNF 2B'), rosca('2 1/4-12 UN-2B')); assert.equal(rosca('M20x1,5-6H'), 'M20x1.5'); assert.equal(rosca('12'), null)
const m = (h, d, r) => medidas({ Rosca: r }, [h, d])
assert.equal(comparar(m(150, 94, '1-16 UN'), m(151, 93, '1x16')).nivel, 3)
assert.equal(comparar(m(150, 94, '1-16 UN'), m(140, 94, '1-16')).nivel, 2)
assert.equal(comparar(m(150, 94, '1-16 UN'), m(150, 94, '1-12')).nivel, 0)
assert.equal(comparar(m(150, 94), m(150, 120)).nivel, 0)

// Datos
const leer = f => JSON.parse(fs.readFileSync('docs/datos/' + f))
const I = leer('indice.json'), N = I.c.length
const fichas = Array.from({ length: Math.ceil(N / I.porFichero) }, (_, i) => leer(`f/${i}.json`)).flat()
assert.equal(fichas.length, N); assert(N > 45000)
const claves = new Set(I.c.map((c, i) => I.b[i] + '|' + c)); assert.equal(claves.size, N, 'códigos repetidos')
const id = (b, c) => { const i = I.c.findIndex((x, i) => x === c && I.marcas[I.b[i]] === b); assert(i >= 0, b + ' ' + c); return i }
const nom = i => I.marcas[I.b[i]] + ' ' + I.c[i]
fichas.forEach((f, i) => {
  const vistos = new Set([i])
  for (const e of f.e || []) {
    assert(e[0] < N && !vistos.has(e[0]), 'repetido en ' + nom(i)); vistos.add(e[0])
    if (e.length > 2) { assert(I.b[e[0]] < I.reemplazo); if (e[1] === 1) assert(e[2] > 0, nom(i)); if (e[1] === 0) assert(/^https:/.test(f.l[e[4]]), nom(i)) }
  }
  if (I.b[i] < I.reemplazo) for (const e of f.e || []) if (e[1] === 1) assert.notEqual(I.b[e[0]], I.b[i])
  if (f.b != null) assert(f.e.some(e => e[0] === f.b))
})
// Un cruce vale en los dos sentidos.
let sinVuelta = 0; fichas.forEach((f, i) => { for (const e of f.e || []) if (e[1] === 0 && !fichas[e[0]].e?.some(x => x[0] === i)) sinVuelta++ }); assert.equal(sinVuelta, 0)
const cruza = (a, b) => assert(fichas[id(...a)].e.some(e => e[0] === id(...b)), a + ' con ' + b)
cruza(['John Deere', 'RE504836'], ['MANN-FILTER', 'W 1023']); cruza(['John Deere', 'RE504836'], ['WEGA', 'WO-761']); cruza(['John Deere', 'RE504836'], ['Fleetguard', 'LF16243'])
cruza(['John Deere', 'RE62419'], ['Fleetguard', 'FS19839']); cruza(['Fleetguard', 'LF3000'], ['Donaldson', 'P553000'])
assert(!fichas[id('Fleetguard', 'LF9009')].e.some(e => nom(e[0]) === 'Donaldson P553000'))
const dosAire = fichas[id('Fleetguard', 'AF26086')].e.map(e => nom(e[0])); assert(!dosAire.includes('Filtroni XA96085'), 'primario y secundario no se cruzan')

// Interfaz
const errores = []
const consola = new VirtualConsole(); consola.on('jsdomError', e => errores.push(e.message)); consola.on('error', e => errores.push(String(e)))
const dom = new JSDOM(fs.readFileSync('docs/index.html', 'utf8').replace(/<script.*<\/script>/, ''), { url: 'http://localhost/', runScripts: 'outside-only', pretendToBeVisual: true, virtualConsole: consola })
const w = dom.window
w.matchMedia = () => ({ matches: false }); w.scrollTo = () => {}; w.fetch = async u => { const p = 'docs/' + String(u).split('?')[0]; return { ok: fs.existsSync(p), json: async () => JSON.parse(fs.readFileSync(p)) } }
w.eval(fs.readFileSync('docs/app.js', 'utf8'))
const $ = s => w.document.querySelector(s), $$ = s => [...w.document.querySelectorAll(s)]
const hasta = async (f, q) => { for (let i = 0; i < 200; i++) { if (f()) return; await new Promise(r => setTimeout(r, 15)) } assert.fail('No apareció: ' + q + ' | ' + $('main')?.textContent.slice(0, 200)) }
const escribir = (el, v) => { Object.getOwnPropertyDescriptor(w.HTMLInputElement.prototype, 'value').set.call(el, v); el.dispatchEvent(new w.Event('input', { bubbles: true })) }
const enviar = async (q, espera) => { const c = $('.buscador input'); escribir(c, q); await new Promise(r => setTimeout(r, 30)); $('.buscador').dispatchEvent(new w.Event('submit', { bubbles: true, cancelable: true })); await hasta(() => espera(decodeURIComponent(w.location.hash)), q + ' -> ' + w.location.hash) }
await hasta(() => $('.muestra svg'), 'portada')
for (const [q, r] of [['re62419', '#/filtro/John Deere/RE62419'], ['Mann wk8102', '#/filtro/MANN-FILTER/WK 8102'], ['WK 810/2', '#/filtro/MANN-FILTER/WK 8102'], ['filtro de aceite lf 3000', '#/filtro/Fleetguard/LF3000'], ['fletguard lf-3000', '#/filtro/Fleetguard/LF3000'], ['4011558954406', '#/filtro/MANN-FILTER/WK 8102'], ['tractor John Deere 5090 E', '#/maquina/5090E'], ['jd re504836', '#/filtro/John Deere/RE504836'], ['wega', '#/catalogo/WEGA'], ['W95', '#/buscar/W95'], ['zzzz999', '#/buscar/zzzz999']])
  await enviar(q, h => h === r)
await hasta(() => /No encontramos/.test($('h1').textContent), 'sin resultados')
await enviar('RE504836', h => h.includes('RE504836')); await hasta(() => $$('.fila').length >= 6, 'equivalencias')
assert(/WO-761/.test($('.g3').textContent)); assert($('.silueta .linea'))
$$('.fila')[1].click(); await hasta(() => $('.detalle table'), 'comparación')
assert(/Rosca/.test($('.detalle table').textContent)); assert($('.silueta .otro'), 'reemplazo superpuesto')
w.location.hash = '#/maquina/5090E'; await hasta(() => $('.juego li'), 'máquina')
w.location.hash = '#/medidas/151_94_0_0_0'; await hasta(() => $$('.resultados li').length > 3, 'medidas'); assert(/WO-761|W 1022/.test($('.resultados').textContent))
w.location.hash = '#/catalogo/Donaldson'; await hasta(() => $$('.resultados li').length === 60, 'catálogo')
w.location.hash = '#/maquinas'; await hasta(() => $('.modelos a'), 'máquinas')
w.location.hash = '#/'; await hasta(() => /RE504836/.test($('.atajos')?.textContent || ''), 'historial')
assert.deepEqual(errores, [])
console.log('Todo en orden:', N, 'referencias controladas y', 18, 'recorridos de la app')
process.exit(0)
