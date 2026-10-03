# Desarrollo local

Requisitos: Go ≥ 1.27, Node ≥ 24 (recomendado 26), pnpm 10 y make.

```bash
make setup                    # crea .env, instala dependencias y las cuentas locales (ver abajo)

make dev-server               # http://127.0.0.1:8090  (dashboard: /_/)
make dev-worker               # descarga el modelo de embeddings la primera vez (~120 MB)
make dev-web                  # http://127.0.0.1:3000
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
| `make test` | `go vet` + `go test` (servidor) y `node --test` (shared y worker) |
| `make check` | Lo anterior + `tsc` en los tres paquetes + `next build` |

Las pruebas de Go son de lógica pura (`server/logic_test.go`). Para probar API rules y hooks de punta a punta,
sigue el checklist del agente QA (`.claude/agents/qa.md`) contra un servidor con datos temporales.

## Probar el importador sin LLM

```bash
printf '# Machacado con huevo\n\n## Ingredientes\n- 100 g de machacado\n- 4 huevos\n\n## Preparación\n1. Freír.\n' > /tmp/m.md
# súbelo en /mi-cocina/importar; con LLM_PROVIDER=none debe quedar "Listo" y sin la etiqueta "con asistente"
```

## Convenciones

Ver `CLAUDE.md`. En resumen: permisos en el servidor, esquema por migraciones, taxonomía como datos,
textos de UI en `messages/es.json` y LLM solo en `worker/src/llm.ts`.
