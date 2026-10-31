# "Sabores que cuentan historias" (`247:115816`, "CardRecipe")

Captura: `../capturas/247-115816-carrusel-recetas.png`. Fotos de ejemplo no guardadas: en la web vienen de `recipes.cover`.
Leído con `get_design_context` el 2026-10-30.

- Sección fondo crema `#fcf9e9`, `pt-[60px] pb-[80px]`, `gap-[30px]`, texto `#5f4e3a` centrado.
- Título: **Playfair Bold Italic** 48 px. Subtítulo: **Playfair Italic** 32 px, `leading-[40px]`.
- Carrusel tipo "coverflow" de 5 tarjetas visibles, la central al frente y más grande; las laterales se superponen
  (`mr-[-140.75px]`) y bajan de tamaño:
  - central: 433.57 × 682.64, radio 27.67 px, z 3;
  - segunda: 367.51 × 578.64, radio 23.46 px, velo negro 20 %, z 2;
  - tercera: 317.61 × 500.06, radio 23.46 px, velo negro 30 %, z 1.
- Tarjeta: foto `object-cover`, al pie una banda `p-[20px]`, `gap-[12px]` con degradado translúcido
  (central: ámbar `rgba(226,157,50,.4)` → `rgba(124,86,27,.4)`; laterales: verde gris `rgba(69,75,66,.34)` → `rgba(163,177,156,.34)`).
  - Título de receta: Playfair Medium Italic 24 px blanco.
  - Autor: Playfair Medium Italic 16 px blanco.
  - Metadatos en fila con separador punto de 3 px y `gap-[5px]`: Playfair Italic 12 px blanco
    (en el diseño: "Receta familiar · Pollo · Recuerdos · Monterrey" = términos de taxonomía de la receta).
- Interacción esperada (no está en Figma, inferida): flechas/arrastre para rotar; la tarjeta central enlaza a la receta.

## Desviaciones (decididas en PRD-02)
- **Velo oscuro bajo la banda** (también en las tarjetas de "El origen del sazón", `247:115827`). Con solo el degradado
  de Figma (ámbar al 40 %, verde gris al 34 %), el texto blanco no llega a WCAG AA sobre fotos claras. Medido sobre los
  píxeles reales del fondo, con el texto oculto, en la tarjeta "Chiles en Nogada": autor 16 px con mediana 3.71:1
  (64 % de píxeles bajo 4.5) y metadatos 12 px con mediana 2.86:1 (82 % bajo 4.5); en la memoria, autor con mediana 4.03:1.
  Se conservan los tonos del diseño, pero la banda descansa sobre un velo negro al 70 % (token `--color-banda-velo` en
  `app/globals.css`). Resultado con el mismo método: Chiles en Nogada con título 10.85 (mín. 5.82), autor 8.72 (mín. 5.73)
  y metadatos 8.21 (mín. 5.29); memoria con título 9.97 y autor 9.98 (mín. 7.56); 0 % de píxeles bajo el umbral.
  Por cálculo, incluso sobre una foto blanca pura el contraste es 4.88:1 bajo el ámbar y 5.2:1 bajo el verde gris.
  La banda se ve más oscura que en Figma.
- **Controles del carrusel**: botones anterior/siguiente redondos (a los lados desde 1024 px, debajo en móvil). Figma no los dibuja.
