# Calidad de código (todas las capas)

Los hooks de `.claude/hooks/` hacen cumplir lo marcado con ⚙; lo demás lo revisa `qa`.

- ⚙ No se termina un turno con `make test` o `pnpm typecheck` en rojo (hook `Stop`).
- ⚙ Migraciones versionadas, `collections.json` y `seed_*.json` no se editan; se agrega una migración nueva.
- ⚙ `.env` y `server/pb_data/` no se editan a mano.
- ⚙ Go se formatea con `gofmt` al guardar; JSON inválido se rechaza al guardar.
- ⚙ Llamadas a proveedores de LLM solo en `worker/src/llm.ts`.
- Diff mínimo: nada de abstracciones para un solo uso, configuración para valores que no cambian ni código "para después".
- Imita el archivo que editas: nombres, idioma de comentarios, densidad de comentarios.
- Errores: no se tragan. En Go se devuelven o se registran con contexto; en TS se lanzan con mensaje útil.
  Datos que llegan de fuera (requests, archivos importados, respuestas del LLM) se validan en la frontera.
- Toda lógica con ramas lleva una prueba que falla si la lógica se rompe. Pruebas que no pueden fallar no cuentan.
- Sin código muerto, sin `console.log`/`fmt.Println` de depuración, sin `TODO` sin explicación.
- Sin secretos ni URLs de producción en el código; van en `.env` (con su entrada en `.env.example`).
