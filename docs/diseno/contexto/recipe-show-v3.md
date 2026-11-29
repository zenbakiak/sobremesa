# Detalle de receta, versión 3 ("RecipeDetail-v3")

Fuente: `../capturas/RecipeDetail-v3.png` (1440 × 3532, escritorio), exportada por diseño; sin nodo de Figma, no gasta
lecturas. Reemplaza a `recipe-show-v2.md` como referencia del detalle; lo que no se menciona aquí sigue igual que en v2.
No hay versión móvil. Medidas y colores leídos de la captura (px de 1440); los tamaños de letra son aproximados.

## Qué cambia respecto a v2

### Hero (y 166–788)
- **Proporción**: foto x 0–594, panel x 594–1440 (v2: 670 / 770) → columnas `594fr 846fr`.
- **Panel**: verde salvia `#abb693` (v2 vino `#874d45`), flores de talavera en un tono más claro `#b4bd9e`.
  El texto sigue en papel `#faf6f0`.
- **Título**: igual (serif itálica ~80 px).
- **Resumen**: ~24 px, interlineado ~38 px, **espaciado entre letras amplio** (~0.1em), justificado.
- **"Compartida por"**: ~18 px, peso normal, con el mismo espaciado entre letras.
- **Chips**: peso normal (v2 semibold), ~18 px, con espaciado entre letras; siguen repartidos a lo ancho.
- **Barra de tiempos**: misma estructura; rótulos y valores más ligeros que v2 y con espaciado entre letras.

### Cuerpo (y 788–2308)
- **Fondo**: liso `#feeee2` (durazno claro). En la captura no se ve el mosaico de flores doradas de v2.
- **Ingredientes**: sin cambios (título serif itálica ocre, filas con línea y casilla, grupos en itálica).
- **"Preparación"**: serif **sin itálica**, semibold, ~40 px, ocre `#d3a372`, con su línea inferior.
- **"Paso N"**: serif **sin itálica**, semibold, ~26 px, ocre.
- **Texto de los pasos**: **sans** (Poppins, la de la cuenta), ~22 px, interlineado ~38 px, café `#5f4e3a`.
- **Inconsistencia del mock**: los pasos 4 y 5 conservan el estilo de v2 (encabezado itálico, texto serif ~18 px).
  Se toma como mock a medio actualizar: todos los pasos siguen el estilo de los pasos 1–3 (pregunta abierta en PRD-10).

### Recetas relacionadas (y 2308–≈2950)
- **Banda**: fondo liso `#f7f9f7` (sin azul ni flores), el mismo del pie, así que no hay corte entre las dos.
- **Textos**: casi negro `#181908`. "Recetas relacionadas" serif itálica semibold ~40 px; subtítulo ~24 px, peso normal.
- **Espaciado**: ~100 px de la orilla superior de la banda al título; ~50 px del subtítulo a las tarjetas.
- **Tarjetas**: foto 450 × 234 (v2 450 × 330, aspecto `450 / 234`), 56 px entre tarjetas, empiezan en x 30.
  Título debajo, serif itálica semibold ~28 px, ~15 px bajo la foto.
- **La tercera tarjeta se sale por la derecha** (x 1042–1440, cortada; terminaría en 1491). En v2 pasaba igual.
- **Etiqueta de categoría**: mismos colores de fondo, pero el texto ahora es oscuro `#181908`. En "Postres" (marino
  `#040b39`) queda ilegible.

### Cabecera y pie
Fondos distintos (cabecera `#fef4ec`, pie `#f7f9f7`; en v2 crema). Son compartidos con todo el sitio: fuera del
alcance de PRD-10 salvo que diseño lo confirme.

## Contraste (WCAG)

| Texto / fondo | Ratio | Nivel |
|---|---|---|
| papel `#faf6f0` / salvia `#abb693` (todo el hero) | 1.98 | no pasa ni texto grande (3:1) |
| ocre `#d3a372` / `#feeee2` (títulos del cuerpo) | 2.0 | no pasa |
| café `#5f4e3a` / `#feeee2` (pasos, ingredientes) | 7.0 | AA |
| `#181908` / marino `#040b39` (etiqueta "Postres") | 1.06 | ilegible |
| `#181908` / ladrillo `#983511` (etiqueta "Guisados") | 2.4 | no pasa |
| `#181908` / naranja `#c26901` (etiqueta "Antojitos") | 4.5 | AA justo |
| `#181908` / `#f7f9f7` (relacionadas) | 16.8 | AAA |

## Postal (`PostalAnimada.png`, `PostalAnimada2.png`, 1128 × 716)
- **Frente**: la foto de portada a sangre. Arriba a la derecha, el título en Reenie Beanie (~48 px, `#fcf9e9`, dos
  renglones alineados a la derecha); abajo a la izquierda, "Montemorelos, Nuevo León" en Reenie Beanie (~24 px).
- **Reverso**: papel envejecido (`assets/postal/fondo.png`, 738 × 1086, vertical); timbre arriba a la izquierda
  (`timbre.png`, 300 × 473); "Tarjeta Postal" sans negrita negra `#000` con espaciado amplio (~32 px) y "Carte Postale"
  serif `#2c2a29` (~18 px) arriba al centro; matasellos "MÉXICO" (`sello.png`, 800 × 800) semitransparente a la derecha
  del título. Texto de la memoria en Reenie Beanie azul tinta `#335695` (~34 px), entre comillas, con espaciado entre
  letras muy amplio y justificado; en la captura se corta en el noveno renglón.
