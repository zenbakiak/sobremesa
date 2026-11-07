# Desarrollo local

Requisitos: Go ≥ 1.27, Node ≥ 24 (recomendado 26), pnpm 10 y make.

```bash
make setup                    # crea .env, instala dependencias y las cuentas locales (ver abajo)

make dev-server               # http://127.0.0.1:8090  (dashboard: /_/)
make dev-worker               # descarga el modelo de embeddings la primera vez (~120 MB)
make dev-web                  # http://127.0.0.1:3000
make dev-app                  # http://127.0.0.1:3001  (nueva web, ver docs/guia-sobremesa-app.md)
```

El worker lee el `.env` de la raíz. La web (`NEXT_PUBLIC_PB_URL`) y el worker (`PB_URL`) apuntan por defecto a
`http://127.0.0.1:8090`, así que en desarrollo no hace falta configurarlos.

## Cuentas locales

PocketBase tiene **dos tipos de cuenta** y no son intercambiables:

| Dónde entras | Tipo | Cuenta creada por `make setup` |
|---|---|---|
| Dashboard <http://127.0.0.1:8090/_/> | superusuario (`_superusers`) | `admin@sobremesa.local` / `sobremesa123` |
| Web <http://127.0.0.1:3000/entrar> | usuario de la app (`users`, `role = admin`) | `admin@sobremesa.local` / `sobremesa123` |
| (el worker, sin interfaz) | superusuario | `PB_SUPERUSER_EMAIL` / `PB_SUPERUSER_PASSWORD` de `.env` |

Más admins de la web: `cd server && go run . admin upsert correo@ejemplo.mx contraseña`
(crea o actualiza la cuenta en `users` con `role = admin`). Para promover a una persona ya registrada, cambia su `role` en el dashboard.

## Pruebas

| Comando | Qué corre |
|---|---|
| `make test` | `go vet` + `go test -cover` (servidor) y `node --test` (shared, worker y lógica de la web) |
| `make check` | Lo anterior + `tsc` en los tres paquetes + `next build` (lo que corre CI) |

| Dónde | Qué cubre |
|---|---|
| `server/harness_test.go` | Arnés: un servidor Sobremesa real en memoria (todas las migraciones, hooks y rutas), un usuario por rol y `e.do(rol, método, url, body)` |
| `server/permissions_test.go` | La matriz de permisos: registro, roles, visibilidad por estado, flujo editorial, borrado, taxonomía, catálogo, notas, importaciones y archivos protegidos |
| `server/search_api_test.go` | Búsqueda (texto sin acentos, filtros AND, paginación, reindexado, semántica con un worker falso y respaldo sin worker), grafo y campos derivados |
| `server/nutrition_api_test.go` | Catálogo USDA sembrado, cálculo al guardar, ajuste manual, recálculo y propagación desde ingredientes |
| `server/logic_test.go`, `server/nutrition/*_test.go` | Lógica pura: transiciones, slug, RRF, vectores, conversión de unidades, matcher |
| `packages/shared/src/*.test.ts` | Parser de cantidades, unidades, tiempos y recetas; enlace con el catálogo |
| `worker/src/*.test.ts` | Lectura de MD/TXT/DOCX/PDF reales (generados en `fixtures.ts`), `processImport` completo con un PocketBase falso, proveedores LLM con `fetch` simulado |
| `apps/web/lib/forms.test.ts` | Conversión del formulario del editor (ingredientes, nutrición) y equivalencias del catálogo |

Una prueba de API se escribe así:

```go
func TestAlgo(t *testing.T) {
	e := newEnv(t)                                         // servidor limpio por prueba
	r := e.recipe("author", map[string]any{"title": "X"})  // atajo sin reglas de API
	e.must(e.do("author2", "GET", "/api/collections/recipes/records/"+r.Id, nil), 404)
}
```

No se prueban los componentes React ni el tiempo real en navegador; esos se verifican a mano o con el agente QA.

## Probar el importador sin LLM

```bash
printf '# Machacado con huevo\n\n## Ingredientes\n- 100 g de machacado\n- 4 huevos\n\n## Preparación\n1. Freír.\n' > /tmp/m.md
# súbelo en /mi-cocina/importar; con LLM_PROVIDER=none debe quedar "Listo" y sin la etiqueta "con asistente"
```

## Convenciones

Ver `AGENTS.md`. En resumen: permisos en el servidor, esquema por migraciones, taxonomía como datos,
textos de UI en `messages/es.json` y LLM solo en `worker/src/llm.ts`.
