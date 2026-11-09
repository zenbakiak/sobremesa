# ADR-0013 — Plataforma del autor en `sobremesa-app`

- Estado: aceptada · 2026-11
- Contexto: PRD-00 dejaba fuera de `sobremesa-app` el editor de recetas y la revisión editorial, que viven en
  `apps/web` ("Mi cocina", `/revision`). PRD-07 pide que las personas escriban recetas y memorias con una guía
  de calidad (stepper, guardado automático) y que editores y admins moderen desde un solo lugar, con campos nuevos
  (quién compartió la receta, su historia, la memoria, fotos) que `apps/web` no conoce. `apps/web` está congelada
  (ADR-0008).
- Decisión:
  - El editor de recetas y de memorias y la moderación pasan a `apps/sobremesa-app`, bajo `/plataforma`
    (`/plataforma/recetas`, `/plataforma/memorias`, `/plataforma/moderacion`).
  - `apps/web` sigue congelada: no se borran sus pantallas de "Mi cocina" ni `/revision`, pero no se adaptan a los
    campos ni a las reglas nuevas. La importación de documentos sigue ahí.
  - Ingredientes: la persona los escribe como texto (`ingredients_text`, títulos `####` = grupos). El parser
    determinista corre **en la web** (TS, `packages/shared`: `parseIngredientLine` y `matchIngredient`) y manda
    `ingredient_lines`; el servidor no lo porta a Go: solo guarda, enlaza los ingredientes que traen las líneas
    y calcula la nutrición (ADR-0007).
  - Las reglas viven en el servidor (`server/recipes.go`, `server/notes.go`): transiciones del autor, solo los
    borradores se editan, `review_note` solo de editores, requisitos para enviar a revisión (400 con los campos
    faltantes) y slug fijo asignado al primer envío.
- Consecuencias:
  - (+) Una sola web nueva para escribir y moderar; el servidor niega lo mismo venga de donde venga.
  - (−) El editor de `apps/web` ya no puede enviar recetas a revisión (le faltan los campos obligatorios nuevos)
    ni editar recetas publicadas sin despublicarlas; quien escriba debe usar `/plataforma`.
  - (−) El parser solo en TS: un cliente que no sea web (móvil, fase 2) debe usar `packages/shared` o mandar las
    líneas ya armadas.
