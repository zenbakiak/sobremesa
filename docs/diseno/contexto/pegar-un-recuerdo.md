# Pegar un recuerdo

Fuente: `../capturas/Pegar un recuerdo@1x.png` (1280 × 1097, escritorio) y su exportación de Claude Design
`../assets/Pegar un recuerdo/Pegar un recuerdo-html.zip` (`Agregar.dc.html`: marcado con estilos en línea y la lógica de
la pantalla). Sin nodo de Figma; no gasta lecturas. No hay versión móvil. Los tokens del mock son los de `globals.css`.

## Estructura
- **Cabecera**: logo "Sobremesa" (Reenie Beanie) a la izquierda; "← Volver al álbum" subrayado a la derecha. Debajo,
  la cenefa de azulejos (la misma del sitio).
- **Título**: "Pegar un recuerdo", Playfair itálica negrita ~44 px, café `#5f4e3a`. Subtítulo "En el álbum del
  <receta>", Playfair itálica ~28 px con espaciado entre letras.
- **Dos columnas** (escritorio): izquierda ~320 px "¿Qué quieres pegar?" (Playfair itálica ~20 px) con 7 botones
  apilados; derecha, una tarjeta (`#f8f5ef`, borde `#5f4e3a40`, radio ~16 px) con el formulario del tipo elegido.

## Selector de tipo
Botones con `aria-pressed`, ícono Lucide de 24 px, nombre (~18 px) y pista en itálica (~14 px). Activo: fondo cobalto
`#1e4282`, texto crema `#fcf9e9`; inactivo: transparente, borde `#5f4e3a59`.

| Tipo | Pista | Ícono (Lucide) |
|---|---|---|
| Memoria | Un recuerdo contado con tus palabras | `book-open` |
| Poema | Versos tuyos o de alguien más | `feather` |
| Frase | Un dicho de la casa | `quote` |
| Foto | De la cocina, la mesa o la familia | `image` |
| Ilustración | Un dibujo o un boceto | `pencil` |
| Video | Un momento en movimiento | `video` |
| Audio | Una voz que lo cuenta | `mic` |

## Formulario por tipo (título de la tarjeta, Playfair itálica ~30 px)
| Tipo | Título | Campos |
|---|---|---|
| Memoria | Escribe tu memoria | Título (ej. "Los domingos de caldo"); "Cuéntanos el recuerdo" (textarea 7 filas, ej. "Mi abuela hacía este caldo cuando…") |
| Poema | Escribe el poema | Título; "Los versos" (ej. "Hierve despacio la tarde…"); "¿De quién es el poema?" |
| Frase | Escribe la frase | **sin título**; "La frase, tal como se decía" (ej. "El caldo no se apura: se acompaña."); "¿Quién la decía?" |
| Foto | Sube una foto | Zona de arrastre ("Arrastra tu archivo aquí", botón "Elegir archivo", ayuda "JPG, PNG o WebP"); "Pie, como si lo escribieras a mano" (placeholder en Reenie Beanie, ej. "La olla verde de mi mamá"); "Descríbela para quien no puede verla" |
| Ilustración | Sube una ilustración | Igual que Foto; ayuda "PNG, JPG o SVG; también una foto de tu dibujo" |
| Video | Sube un video | Zona de arrastre (ayuda "MP4 o MOV"); Pie |
| Audio | Graba o sube un audio | Botón redondo de micrófono "Grabar ahora" + "Cuéntalo con tu voz, o pídele a quien te enseñó la receta que lo cuente." + botón "Subir un audio"; Título (ej. "Cuándo va el cilantro"); "Lo que se dice, por escrito" (textarea 4 filas) |

Todos terminan con **Firma** (ej. "Lucía Garza"), una línea divisoria y el pie: "Revisamos cada recuerdo antes de
publicarlo." (itálica ~14 px) · "Cancelar" (enlace) · "Pegar en el álbum" (botón cobalto).

## Después de enviar
La tarjeta cambia a un `role="status"`: "Tu recuerdo ya está en camino al álbum" / "Lo leeremos con calma y muy pronto
podrás verlo pegado junto a los demás." con "Volver al álbum" y "Pegar otro".

## Lo que el mock no resuelve
- Zona de arrastre con un solo archivo; el pedido pide hasta 5 en Foto/Ilustración y un enlace de YouTube/Vimeo en Video.
- Estados de grabación (grabando, tiempo, detener, escuchar, volver a grabar), errores, carga y validación.
- Ilustración acepta SVG en el mock (riesgo de XSS si se sirve tal cual).
- Video acepta MOV en el mock; el pedido dice MP4.
- Móvil: el selector de tipo tendría que pasar arriba (o a una fila desplazable) del formulario.
- "Volver al álbum" apunta al álbum de la receta (`Álbum de la receta@1x.png`), que es otra pantalla.
