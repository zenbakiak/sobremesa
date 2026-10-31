# ADR-0009 — Tailwind CSS y shadcn/ui en `sobremesa-app`

- Estado: aceptada · 2026-10
- Contexto: `apps/web` usa CSS propio. El diseño de Figma pide una identidad fuerte (paleta talavera, serif itálica,
  script) y componentes accesibles (menús, diálogos, carruseles, formularios) que no conviene escribir a mano.
- Decisión: Tailwind CSS v4 (configuración en CSS con `@theme`) y shadcn/ui (componentes copiados al repo,
  sobre Radix). Los tokens de Figma (colores, tipografías, radios, espaciado) viven una sola vez como variables CSS
  en `app/globals.css` y los consume shadcn (`--primary`, `--background`, …). Íconos con `lucide-react`.
- Reglas:
  - Nada de colores ni tamaños sueltos (`bg-[#E6511B]`): solo tokens. Un valor nuevo se agrega al tema.
  - Variantes con `class-variance-authority`; combinación de clases con `cn()` (`lib/utils.ts`).
  - Antes de crear un componente, busca uno de shadcn (`pnpm dlx shadcn@latest add <nombre>`).
- Consecuencias:
  - (+) Accesibilidad de teclado y lector de pantalla incluida en las primitivas.
  - (+) El código es nuestro: se adapta al diseño sin pelear con una librería.
  - (−) Más dependencias que `apps/web`; las actualizaciones de shadcn se aplican a mano.
