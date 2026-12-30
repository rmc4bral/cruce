# Cruce

Buscador de filtros y equivalencias. Se busca por código, marca, código de barras o modelo John Deere, y muestra los reemplazos en MANN-FILTER, WEGA, Fleetguard, Donaldson, Filtroni y LANSS.

## Publicar

GitHub Pages sirve la carpeta `docs/`: Settings, Pages, Deploy from a branch, rama `main`, carpeta `/docs`.

## Trabajar en el proyecto

Requiere Node.js 22 o posterior.

```
npm ci
npm run build                    # compila fuentes/, src/ y publico/ en docs/
npm test                         # controla los datos y las equivalencias
node construir.mjs --archivo     # además genera Cruce.html, un solo archivo sin internet
```

No editar `docs/` a mano: se regenera en cada compilación.

| Carpeta | Contenido |
| --- | --- |
| `fuentes/` | Datos de los catálogos y su integración |
| `motor.mjs` | Reglas para comparar medidas, roscas y juntas |
| `construir.mjs` | Calcula las equivalencias indirectas y compila la web |
| `src/` | Interfaz (React) |
| `publico/` | Página, estilos, logos y tipografías |

## Cómo se decide una equivalencia

1. **Publicada**: un catálogo la declara.
2. **Indirecta**: dos filtros comparten un código o figuran cruzados con un mismo filtro. Se rotula «Indirecto por» y se descarta si las medidas se contradicen, si el tipo es distinto o si solo la respalda una tabla antigua.

Dos medidas se toman como iguales con hasta 3 mm o 2 % de diferencia, por el redondeo entre catálogos.

## Columna Compatible

`src/compatibility.js` compara las medidas que publican las dos marcas. Una diferencia leve resta poco; una rosca, junta o etapa distinta deja el valor en rojo. Si el original no publica medidas, se usa como referencia otro de sus reemplazos publicados, nunca el que se está comparando.

`fuentes/filtroni-datos.js` reúne lo leído del catálogo público de Filtroni. Las medidas leídas en fichas oficiales se cargan en `fuentes/medidas-oficiales.json`.

## Conjuntos y fotos

`fuentes/conjuntos.js` arma los pares primario y secundario a partir de fichas de MANN-FILTER, kits de Filtroni, los códigos terminados en S de WEGA y los modelos en común de John Deere, y los traslada a las marcas equivalentes.

`fuentes/fotos.js` deduce la dirección de la foto en el sitio del fabricante. Las fotos no se guardan en el repositorio. Si una marca no la ofrece, se muestra la de un equivalente, aclarado al pie.

## Aviso

Los datos provienen de catálogos y distribuidores enlazados en cada ficha. Las marcas, logos y fotos pertenecen a sus dueños; Cruce no está afiliado a ellos. Confirmar siempre la aplicación con el fabricante antes de instalar.
