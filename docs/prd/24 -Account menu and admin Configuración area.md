# PRD: Account menu and admin Configuración area

Dec 5, 2026 · @jc mercado

## Summary

The account menu splits into contributor actions and administration, and site administration moves into a separate Configuración area that only moderators and administrators can enter.

Today the account panel lists twelve options in one column: Mis recetas, Mis memorias, Guardados, Moderación, Portada, Preguntas frecuentes, Páginas legales, Taxonomía, Correos, Mi perfil, Configuración and Cerrar sesión. The list has grown too long, and it mixes what a person does as a contributor with what staff do to run the site.

Three things change:

- The account menu adopts the new visual design and shows at most seven options, grouped by purpose.
- The menu entry “Configuración” now opens the admin area. Personal account settings (`/cuenta/configuracion`) are reached from Mi perfil through a new “Configurar cuenta” action.
- Portada, Preguntas frecuentes, Páginas legales, Taxonomía and Correos leave the menu and live behind a Configuración index page made of cards.

## Goals and non-goals

Goals:

- A contributor sees only contributor actions in the account menu.
- Staff reach every administration tool from one place, Configuración, with access decided by role.
- No existing page loses its route or its function; only the way to reach it changes.

Non-goals:

- Redesigning the admin pages themselves (Portada, Preguntas frecuentes, Páginas legales, Taxonomía, Correos).
- Changing the role model or how roles are assigned.
- Changing the content of `/cuenta/configuracion`.

## Roles and permissions

Three roles decide what a signed-in person sees. “Contributor” is any signed-in user with no staff role.

| Option | Where it lives | Contributor | Moderator | Administrator |
| --- | --- | --- | --- | --- |
| Mi perfil | Account menu | Yes | Yes | Yes |
| Mis recetas | Account menu | Yes | Yes | Yes |
| Mis memorias | Account menu | Yes | Yes | Yes |
| Guardados | Account menu | Yes | Yes | Yes |
| Configurar cuenta | Inside Mi perfil | Yes | Yes | Yes |
| Cerrar sesión | Account menu | Yes | Yes | Yes |
| Moderación | Account menu | No | Yes | Yes |
| Configuración | Account menu | No | Yes | Yes |
| Portada | Configuración index | No | Yes | Yes |
| Preguntas frecuentes (admin) | Configuración index | No | Yes | Yes |
| Páginas legales | Configuración index | No | No | Yes |
| Taxonomía | Configuración index | No | No | Yes |
| Correos | Configuración index | No | No | Yes |

Moderación keeps the role conditions it has today. The table states the intended result, not a new rule for that page.

## Requirements: account menu

The account panel (AccountSheet) shows two groups and a sign-out action, in this order.

1. Header: the label “Mi cuenta” and the greeting “¡Hola, {first name}!”, both in the handwritten brand face.
2. Contributor group, for every signed-in user: Mi perfil, Mis recetas, Mis memorias, Guardados.
3. Administración group, only for moderators and administrators: Moderación, Configuración. The group and its label are not rendered at all for a contributor.
4. Cerrar sesión, set apart below the groups in the muted accent colour.

Behaviour:

- Each option is one row: icon, label, and a rule under the row.
- Mi perfil`,` Mis recetas, Mis memorias, Guardados and Moderación open the pages they open today.
- Configuración opens the Configuración index, not `/cuenta/configuracion`.
- Portada, Preguntas frecuentes, Páginas legales, Taxonomía and Correos no longer appear in the menu for any role.
- Role checks happen on the server. Hiding a row is not the access control.

## Requirements: Mi perfil and account settings

Mi perfil gains a “Configurar cuenta” action that opens the existing `/cuenta/configuracion` page.

- The action sits in the page header, beside the “Mi perfil” title, as an outline pill with a gear icon.
- It is visible to every signed-in user, whatever their role.
- `/cuenta/configuracion` keeps its route and its content. Its page title should read as account settings so it is not confused with the admin Configuración area.

## Requirements: Configuración admin area

Configuración is a separate layout for staff, entered from the account menu, whose landing page is an index of cards.

Access:

- Only moderators and administrators can enter. A contributor or a signed-out visitor who requests any page in the area gets the same response as for any page they are not allowed to see.
- The same rule covers every page in the area, including direct links to Portada, Preguntas frecuentes, Páginas legales, Taxonomía and Correos.

Index page:

- Title “Configuración” with a badge that names the viewer’s role (Administrador or Moderador).
- One card per section the viewer may open. Each card has an icon, the section name, a one-line description and an “Abrir” link; the whole card is the link.
- An administrator sees five cards: Portada, Preguntas frecuentes, Páginas legales, Taxonomía, Correos.
- A moderator sees two cards: Portada and Preguntas frecuentes. The other three are not rendered, and their pages refuse a moderator.
- Cards sit three to a row on desktop and stack to one column on a phone.

Section pages:

- Each section page shows a way back to the Configuración index.
- The pages keep their current content and behaviour.

## Design references

Every change is drawn in the Sobremesa design canvas; the artboards below are the reference for layout, copy and states.

| Element | Artboard | What it shows |
| --- | --- | --- |
| Account menu | [Cabecera, cenefa y pie](https://claude.ai/artifact/JSs63PBs5jrRcthAKQpVWK#artboard-Cabecera), section “Mi cuenta” | The new panel. The Contribuidor / Moderador / Administrador switch above it shows the menu for each role. |
| Configurar cuenta | [Mi perfil (cuenta)](https://claude.ai/artifact/JSs63PBs5jrRcthAKQpVWK#artboard-CuentaPerfil) | The action in the page header. |
| Account settings page | [Configurar cuenta](https://claude.ai/artifact/JSs63PBs5jrRcthAKQpVWK#artboard-CuentaConfiguracion) | The existing `/cuenta/configuracion` page, unchanged. |
| Configuración index, administrator | [Configuración (índice, administrador)](https://claude.ai/artifact/JSs63PBs5jrRcthAKQpVWK#artboard-Configuracion) | Five cards. |
| Configuración index, moderator | [Configuración (índice, moderador)](https://claude.ai/artifact/JSs63PBs5jrRcthAKQpVWK#artboard-ConfiguracionModerador) | Two cards. |
| Portada | [Portada (admin)](https://claude.ai/artifact/JSs63PBs5jrRcthAKQpVWK#artboard-Portada) | Existing page, reached from its card. |
| Preguntas frecuentes | [Preguntas (admin)](https://claude.ai/artifact/JSs63PBs5jrRcthAKQpVWK#artboard-PreguntasAdmin) | Existing page, reached from its card. |
| Moderación | [Moderación](https://claude.ai/artifact/JSs63PBs5jrRcthAKQpVWK#artboard-Moderacion) | Existing page, still reached from the account menu. |

Páginas legales, Taxonomía and Correos have no artboard in the canvas yet; their cards on the index are the only reference. The “way back to the index” on section pages is not drawn yet either.

## Acceptance criteria

- [ ] A contributor’s account menu shows exactly Mi perfil, Mis recetas, Mis memorias, Guardados and Cerrar sesión.
- [ ] A moderator’s and an administrator’s menu add the Administración group with Moderación and Configuración.
- [ ] No role sees Portada, Preguntas frecuentes, Páginas legales, Taxonomía or Correos in the account menu.
- [ ] Mi perfil shows “Configurar cuenta”, and it opens `/cuenta/configuracion`.
- [ ] The menu’s Configuración opens the index of cards, never `/cuenta/configuracion`.
- [ ] An administrator sees five cards on the index; a moderator sees Portada and Preguntas frecuentes only.
- [ ] A moderator who opens the URL of Páginas legales, Taxonomía or Correos directly is refused by the server.
- [ ] A contributor who opens any Configuración URL directly is refused by the server.
- [ ] Every section page offers a way back to the index.
- [ ] Menu rows and cards are reachable by keyboard and show a visible focus ring.

## Open questions

- Route of the admin area: the index and its sections need a path that does not collide with `/cuenta/configuracion`.
- Final name of the account settings page and its action: “Configurar cuenta” is used in both places for now.
- Greeting when the user has no first name on file.
- Whether the faint talavera pattern behind the menu in the source design ships with this change; the canvas draws a plain background.
- Whether Moderación should also appear as a card on the Configuración index, or stay in the menu only.
- What a moderator may do inside Portada and Preguntas frecuentes: the same as an administrator, or less.
