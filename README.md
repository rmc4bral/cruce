# Cruce

Buscador de filtros y equivalencias. Se busca por código, código de barras, máquina John Deere o medidas, y muestra los reemplazos en MANN-FILTER, WEGA, Fleetguard, Donaldson, Filtroni y LANSS.

## Publicar

GitHub Pages sirve la carpeta `docs/`: Settings, Pages, Deploy from a branch, rama `main`, carpeta `/docs`.

## Trabajar en el proyecto

Requiere Node.js 22 o posterior.

```
npm ci
npm run build                    # compila fuentes/ y src/ en docs/
npm test                         # controla los datos y recorre la app
node construir.mjs --archivo     # además genera Cruce.html, un solo archivo sin internet
```

No editar `docs/` a mano: se regenera en cada compilación.

| Carpeta | Contenido |
| --- | --- |
| `fuentes/` | Datos de los catálogos y su integración |
| `motor.mjs` | Reglas para comparar medidas, roscas y juntas |
| `construir.mjs` | Arma las equivalencias y los archivos livianos |
| `src/` | Interfaz (React) |
| `publico/` | Logos, tipografías e ícono |

## Cómo se decide una equivalencia

1. **Publicada**: un catálogo la declara.
2. **Por código en común**: dos filtros reemplazan al mismo código original o figuran cruzados con un mismo filtro. Se descarta si las medidas se contradicen, si el tipo es distinto o si solo la respalda una tabla antigua.
3. **Solo por medidas**: coincide en tamaño, rosca y junta, pero ningún catálogo la cruza. Se muestra aparte.

Tolerancia para considerar iguales dos medidas: 3 mm o 2 %, por el redondeo entre catálogos. En filtros roscados se admite más diferencia de alto. Una rosca, junta o etapa distinta siempre pasa a «revisar».

## Aviso

Los datos provienen de catálogos y distribuidores enlazados en cada ficha. Las marcas y logos pertenecen a sus dueños; Cruce no está afiliado a ellos. Confirmar siempre la aplicación con el fabricante antes de instalar.
