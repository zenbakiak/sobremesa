# Álbum de la receta, todos los álbumes, tarjeta "Entrada" y visor

Fuentes (Claude Design, sin nodo de Figma; no gastan lecturas). Capturas en `../capturas/`, exportaciones HTML en
`../assets/<pantalla>/*.zip`. Los valores exactos están en los `style="…"` del HTML; aquí va lo que hay que saber.

| Pantalla | Captura | HTML |
|---|---|---|
| Álbum (escritorio, 1440) | `Álbum de la receta@1x.png` | `Álbum de la receta/…zip` → `Main.dc.html` |
| Álbum (teléfono, 390) | `Álbum en teléfono@1x.png` | `Álbum en teléfono/…zip` → `Movil.dc.html` |
| Todos los álbumes | `Memorias, todos los álbumes@1x.png` | `Memorias, todos los álbumes/…zip` → `Memorias.dc.html` |
| Tarjeta | `Entrada (componente)@1x.png` | `Entrada (componente)/…zip` → `Entrada.dc.html` |
| Visor | `Visor de recuerdo, escritorio@1x.png`, `…teléfono@1x.png` | `Visor de recuerdo, escritorio/…zip` → `Visor.dc.html` |

## Página (álbum y todos los álbumes)
- Cabecera y cenefa del sitio (sin cambios); pie `#f7f9f7` con logo y lema (el del sitio).
- `main`: máx. 1440, padding `48px clamp(20px, 4.2vw, 60px) 80px`, columnas con `gap: 40px`.
- Encabezado: "← Volver a la receta" (18/28, café, subrayado, solo en el álbum); h1 Playfair itálica 700 café
  `#5f4e3a` ("El álbum del <receta>" / "Memorias"); subtítulo Playfair itálica 400; intro Source Serif ~18/30.
- Álbum: a la derecha, botón cobalto "+ Pegar un recuerdo" y debajo "7 recuerdos de 5 personas" (itálica pequeña).
  En el teléfono el botón pasa a una barra fija abajo, a todo el ancho.
- Filtros: pastillas (`border-radius: 9999px`, borde `rgba(95,78,58,.35)`, 16 px); la activa cobalto con texto crema.
  `nav aria-label="Tipo de recuerdo"`, enlaces con `aria-current`. En el teléfono, fila con desplazamiento horizontal.
- Tablero: blanco, borde `rgba(95,78,58,.25)`, radio 16, padding `46px clamp(16px, 3.4vw, 48px) 32px`. Columnas
  `flex: 1 1 260px` con `gap: 40px` y 44 px entre tarjetas (mampostería por columnas, las tarjetas se reparten en orden).
- Al final del tablero: "Buscando recuerdos anteriores…" (`role="status"`, itálica 18/28 centrada).
- Todos los álbumes: debajo del tablero, "Para pegar un recuerdo, entra al álbum de su receta."

## Tarjeta "Entrada"
- `article` con borde `rgba(95,78,58,.25)` y sombra de papel en tres capas; padding 16 (32 en el visor); giro de
  −1.5° a 1.4° según la posición.
- **Cinta**: 96 × 26, centrada arriba (`top: -13px`), `rotate(-3deg)`. Azul `rgba(99,146,212,.55)`; naranja
  `rgba(230,81,27,.4)` en memoria y poema.
- **Fondo por tipo**: memoria `#fcf9e9`, poema `#feeee2`, frase cobalto `#1e4282` (texto crema), el resto `#faf6f0`.
- Fecha arriba: itálica 14/20.
- Foto: imagen 4:3 `object-fit: cover`. Ilustración: igual, sobre crema. Pie de ambas en Reenie Beanie tinta `#335695`.
- Video: cuadro 16:9 café `#5f4e3a`, círculo ▶ de 64 px con borde crema, duración en pastilla negra abajo a la
  derecha (Poppins 13, blanco).
- Audio: ▶ cobalto relleno, 12 barras decorativas (las primeras cobalto = avance, las demás café 45 %), duración en
  Poppins 14. Título y texto debajo.
- Frase: comillas, la frase en Playfair itálica 500 grande, origen en itálica ("Lo decía mi tía Nena").
- Poema: título y versos centrados, `white-space: pre-line`.
- Memoria: título Playfair itálica 700, texto Source Serif 1.65.
- Pie: línea superior, "Del álbum de <receta>" (enlace cobalto, solo en todos los álbumes), ícono del tipo + firma en
  itálica, y a la derecha ♥ y marcador. ♥ activo `#e6511b`, marcador activo `#1e4282`, inactivos `#7d766d`; en la frase,
  todo crema. ♥ muestra un globo (`role="tooltip"`) con el número al pasar o enfocar.
- Toda la tarjeta es un botón que abre el visor (`cursor: zoom-in`, `aria-label="Abrir <tipo> de <firma>"`); ♥,
  marcador y el enlace al álbum quedan por encima (`z-index: 1`).

## Visor
- Capa fija `rgba(0,0,0,.8)`, `role="dialog"`, `aria-modal`, `aria-label="Recuerdo del álbum"`.
- Columna de `min(720px, 100%)`: "× Cerrar" arriba a la derecha (botón con borde crema 60 %), la tarjeta en grande
  con desplazamiento interno, y abajo "← Más reciente" / "Anterior en el tiempo →".
- Foco visible crema dentro del visor. La fecha incluye el año ("10 de noviembre de 2026").
