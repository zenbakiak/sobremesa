# Tipografías (`346:3267`)

Captura: `../capturas/346-3267-tipografias.png`. Leído con `get_design_context` el 2026-10-30.

La página es una **exploración** de ocho fuentes para el logotipo: Pinyon Script, Playfair Display, Playfair (opsz 12),
Playfair Italic, Italianno, Caveat, Reenie Beanie y Monsieur La Doulaise.

**Las que usa el diseño vigente** (HomeLarge, cabecera y pie):
- **Reenie Beanie** (Google Fonts): logotipo "Sobremesa".
- **Playfair Display** (Google Fonts): navegación (Medium Italic), títulos de sección (itálica), cuerpo del pie (Regular/SemiBold).
- Menú de cuenta (`357:3947`): sans geométrica tipo **Poppins**; confirmar al leer ese nodo (PRD-06).

Cargar con `next/font/google` como variables CSS (`--font-logo`, `--font-serif`) y exponerlas como tokens de Tailwind.
