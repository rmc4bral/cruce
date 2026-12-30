import React from 'react'
// Plano a escala: el filtro buscado en línea llena y el reemplazo superpuesto en naranja.
// Dimensiones: [alto, diámetro, interior, largo, ancho] en mm.
export const dibujable = d => !!d && ((d[0] && d[1]) || (d[3] && d[4]))
const caja = d => d[3] ? [d[3], d[4]] : [d[1], d[0]]
const f = n => (+n).toLocaleString('es-AR', { maximumFractionDigits: 1 })
export function Silueta({ a, b, roscado, titulo }) {
  const A = dibujable(a) ? a : null, B = dibujable(b) ? b : null
  if (!A && !B) return null
  const mismo = A && B && !!A[3] === !!B[3]
  const formas = [A, mismo || !A ? B : null].filter(Boolean)
  const W = 300, H = 250, max = [0, 1].map(i => Math.max(...formas.map(d => caja(d)[i])))
  const e = Math.min(W / max[0], H / max[1]), cx = 40 + W / 2, piso = 20 + H
  const rect = d => { const [w, h] = caja(d); return { x: cx - w * e / 2, y: piso - h * e, w: w * e, h: h * e } }
  const base = A || B, r = rect(base), plano = !!base[3]
  const n = Math.max(5, Math.min(26, Math.round(r.w / 11)))
  const pliegues = Array.from({ length: n - 1 }, (_, i) => r.x + r.w * (i + 1) / n)
  const tapa = Math.min(14, r.h * .09), s = B && A && mismo ? rect(B) : null
  const [w, h] = caja(base)
  return <svg className="silueta" viewBox="0 0 400 312" role="img" aria-label={titulo}>
    <g className={A ? 'linea' : 'linea ajena'}>
      {plano ? <><rect x={r.x} y={r.y} width={r.w} height={r.h} rx="3"/><rect x={r.x + 7} y={r.y + 7} width={Math.max(1, r.w - 14)} height={Math.max(1, r.h - 14)}/>{pliegues.map(x => x > r.x + 9 && x < r.x + r.w - 9 && <path key={x} className="fina" d={`M${x} ${r.y + 7}V${r.y + r.h - 7}`}/>)}</>
        : roscado ? <><path d={`M${r.x} ${r.y + r.h - 5}V${r.y + 16}Q${r.x} ${r.y} ${r.x + 16} ${r.y}H${r.x + r.w - 16}Q${r.x + r.w} ${r.y} ${r.x + r.w} ${r.y + 16}V${r.y + r.h - 5}q0 5 -5 5H${r.x + 5}q-5 0 -5 -5z`}/><path className="fina" d={`M${r.x} ${r.y + r.h - 13}H${r.x + r.w}M${r.x} ${r.y + 20}H${r.x + r.w}`}/>{pliegues.filter((_, i) => i % 2).map(x => <path key={x} className="fina" d={`M${x} ${r.y + 20}V${r.y + Math.min(r.h - 13, 20 + r.h * .22)}`}/>)}</>
        : <><rect x={r.x} y={r.y} width={r.w} height={tapa} rx="2"/><rect x={r.x} y={r.y + r.h - tapa} width={r.w} height={tapa} rx="2"/><path d={`M${r.x + 3} ${r.y + tapa}V${r.y + r.h - tapa}M${r.x + r.w - 3} ${r.y + tapa}V${r.y + r.h - tapa}`}/>{pliegues.map(x => <path key={x} className="fina" d={`M${x} ${r.y + tapa}V${r.y + r.h - tapa}`}/>)}</>}
    </g>
    {s && <rect className="otro" x={s.x} y={s.y} width={s.w} height={s.h} rx={roscado ? 12 : 2}/>}
    <g className="cota">
      <path d={`M${r.x} ${piso + 8}V${piso + 18}M${r.x + r.w} ${piso + 8}V${piso + 18}M${r.x} ${piso + 13}H${r.x + r.w}`}/>
      <text x={cx} y={piso + 33} textAnchor="middle">{plano ? '' : 'Ø '}{f(w)}</text>
      <path d={`M${cx + W / 2 + 8} ${r.y}H${cx + W / 2 + 18}M${cx + W / 2 + 8} ${piso}H${cx + W / 2 + 18}M${cx + W / 2 + 13} ${r.y}V${piso}`}/>
      <text x={cx + W / 2 + 21} y={(r.y + piso) / 2 + 5}>{f(h)}</text>
    </g>
  </svg>
}
