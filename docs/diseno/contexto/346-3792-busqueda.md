# Búsqueda (`346:3792`, "Search") — solo estructura

**Hay captura exportada a mano** (`../capturas/346-3792-busqueda.png`, 1440×444) **pero no contexto de código.** El nodo ya no existe en Figma (consultado el 2026-10-30: "node not found";
lo borraron o lo movieron con otro id). Esto se reconstruyó del `get_metadata` guardado el mismo día, sin gastar lecturas.
Estilos: usar los tokens existentes (Playfair, café, crema) y la cabecera de PRD-01. Si el diseño reaparece, pedir su nuevo `node-id`.

Estructura (1440 × 444 px), panel que se abre al pulsar la lupa de la cabecera:
- Fila superior en (30, 50): ícono flecha izquierda 24 px (`akar-icons:arrow-left`, volver/cerrar) + campo "Buscar"
  (texto de 39 px de alto ≈ 32 px de fuente; ancho 220 px en el diseño, en la web ocupa el ancho disponible).
- Lista en (30, 129), ancho 1380, filas de 29 px de alto separadas 30 px (paso de 59 px), ícono 24 px + texto a 44 px:
  - con ícono de **historial** (`akar-icons:history`): búsquedas recientes ("Pozole rojo de Jalisco", "Chilaquiles verdes");
  - con ícono de **lupa** (`bitcoin-icons:search-filled`): sugerencias ("Pan de muerto casero", "Chiles en nogada tradicionales", "Sopa de fideo").
- Texto de filas ≈ 24 px (29 px de alto de línea).

Interpretación para la web:
- Recientes: guardadas en el navegador (`localStorage`), máx. 5, borrables. No se mandan al servidor.
- Sugerencias: títulos de recetas publicadas que coinciden con lo escrito (o, sin texto, las más recientes); vienen de PocketBase.
- Elegir una fila navega a `/buscar?q=…` (o directo a la receta si es sugerencia de receta).

Observado en la captura exportada:
- Fondo crema; texto color café (`#5f4e3a`, token `cafe`), serif **Playfair** (como los títulos de PRD-02), ~22 px; "Buscar" en semibold.
- Íconos de línea delgada en café: flecha, historial (reloj con flecha) y lupa, ~20 px.
- Sin bordes ni separadores entre filas; mucho aire. No se ve el campo de texto como caja: "Buscar" es el placeholder del campo.
