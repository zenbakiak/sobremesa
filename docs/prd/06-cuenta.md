# PRD-06 — Cuenta: entrar, perfil, configuración y salir

- Depende de: PRD-01 · Diseño: menú de cuenta `357:3947`, login `306:23671` (escritorio) y `306:23673` (móvil)

## Objetivo
Que una persona entre a su cuenta, vea y edite su perfil, ajuste su configuración y cierre sesión.

## Rutas y componentes
- `/entrar`, `/registro`: `authWithPassword` y `create` de `users` (el servidor fuerza `role = author`). OAuth2 si está configurado.
- Menú de cuenta en la cabecera (`DropdownMenu` en escritorio, `Sheet` en móvil): "¡Bienvenido de vuelta!", nombre,
  Mi perfil, Configuración, Cerrar sesión. Anónimo ve "Entrar".
- `/cuenta/perfil`: nombre, avatar, bio (campos de `users`) y sus recetas/memorias publicadas.
- `/cuenta/configuracion`: correo visible (`emailVisibility`), cambio de contraseña. Sin selector de idioma: las cuentas se crean con `locale = "es"` (hook de `users` en el servidor).
- Cerrar sesión: `pb().authStore.clear()`, invalida la caché de TanStack Query y regresa a `/`.

## Requisitos
- Grupo `(cuenta)` con layout cliente que redirige a `/entrar?next=…` sin sesión, y `robots: { index: false }`.
- Formularios con `react-hook-form` + `zod`; errores del servidor mostrados por campo.
- Un formulario nunca se sobrescribe con datos remotos (aviso + recargar).

## Criterios de aceptación
- Pruebas de los esquemas `zod` y del componente `AccountMenu` (anónimo vs con sesión).
- e2e: entrar con `admin@sobremesa.local` / `sobremesa123` → Mi perfil → editar bio → Cerrar sesión.
- QA: una persona no puede editar el perfil de otra (`curl` con su token → 404/403).
