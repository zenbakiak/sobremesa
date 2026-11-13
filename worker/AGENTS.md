# worker/ y packages/ (TypeScript ejecutado por Node, sin build)

Además de `AGENTS.md` de la raíz (⚙ = lo revisa `make verificar`):

- ⚙ Solo sintaxis borrable: sin `enum`, sin `namespace`, sin parameter properties en constructores.
- ⚙ Imports relativos con extensión `.ts`.
- `import type` para importar solo tipos.
- Sin `any` explícito; si un dato externo no tiene forma conocida, `unknown` y se valida.
- Pruebas con `node:test` + `node:assert/strict`, en `*.test.ts` junto al archivo.
- El parser de `packages/shared` es determinista: misma entrada, misma salida, sin red ni reloj.
