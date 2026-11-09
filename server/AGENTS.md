# server/ (Go + PocketBase v0.40)

Además de `AGENTS.md` de la raíz:

- Hooks con `app.OnRecord...(...).BindFunc(func(e) error { ...; return e.Next() })`; nunca olvides `e.Next()`.
- Errores al cliente con los helpers del evento (`e.BadRequestError`, `e.NotFoundError`, `e.InternalServerError`)
  o `apis.NewForbiddenError` en hooks de registro; no `errors.New` crudo que termina en 500 sin mensaje.
- Consultas con parámetros (`dbx.Params`), nunca concatenando entrada del usuario en SQL o en filtros.
- Rutas propias: `/api/sobremesa/*`, registradas en `main.go`, con entrada en `docs/api.md`. Las que no son públicas
  revisan `e.Auth` / el rol (ver el helper de rol en `recipes.go`) o usan `.Bind(apis.RequireAuth())`.
- Las rutas públicas solo devuelven lo que un anónimo puede leer por API rules (recetas `published`).
- Pruebas de API con `newEnv(t)` de `harness_test.go`; para permisos, agrega el caso a la matriz de `permissions_test.go`.
- `go vet ./...` limpio (lo corre `make test`).
