# Menú de cuenta (`357:3947` HamburguerMenuNoOF)

Captura: `../capturas/357-3947-menu-cuenta.png` (644 × 1024). Leído con `get_design_context` el 2026-11-07.

## Estructura

Panel crema `#fcf9e9` de 644 px de ancho (en el diseño es un panel lateral, tipo `Sheet`), texto negro (`#1D1B20` en M3).

1. "Mi cuenta" (Poppins SemiBold 24) arriba, seguido de una línea a todo lo ancho (y=84).
2. "¡Bienvenido de vuelta!" (Poppins Regular 20) y debajo el nombre ("Dayla", Poppins SemiBold 24). Sangría x=69.
3. Opciones (Poppins SemiBold 24, ícono de 32 px en x=72, texto en x=131), separadas por líneas de 600 px (x=22, 1 px gris):
   - Mis eventos (ícono de boleto) — **fuera de alcance, se oculta**
   - Mi perfil (ícono persona, Material `person`)
   - Calendario (ícono calendario) — **fuera de alcance, se oculta**
   - Configuracion (ícono engrane `Settings`) y Cerrar Sesion (ícono `LogOut`) en el mismo bloque, sin línea entre ellos.
4. Separaciones verticales generosas (~65–130 px entre opciones).

Ortografía: el diseño escribe "Configuracion" y "Cerrar Sesion"; en la UI van "Configuración" y "Cerrar sesión".

## Iconos

Del kit "Simple Design System" / Material 3 vía Code Connect (no existen en el repo). Equivalentes en `lucide-react`
(ya instalado): `User`, `Settings`, `LogOut`. No se descargó el ícono de boleto (`image 39`) porque "Mis eventos" está fuera de alcance.

## Código de referencia (resumen)

```tsx
<div className="bg-[#fcf9e9] w-[644px] h-[1024px]">
  <p className="font-['Poppins:SemiBold'] text-[24px]">Mi cuenta</p>          {/* top 45 */}
  <hr />                                                                       {/* top 84, 640 px */}
  <p className="font-['Poppins:Regular'] text-[20px]">¡Bienvenido de vuelta!</p> {/* top 118, left 69 */}
  <p className="font-['Poppins:SemiBold'] text-[24px]">Dayla</p>              {/* top 149 */}
  {/* opciones: icono left 72 (32 px), texto left 131, Poppins SemiBold 24, tracking 0.1px */}
  Mis eventos (233) — hr (277) — Mi perfil (343) — hr (408) — Calendario (475) — hr (541)
  — Configuracion (596) — Cerrar Sesion (666) — hr (727)
</div>
```

## Login (`306:23671` escritorio, `306:23673` móvil)

Leídos el mismo día: **los dos frames están vacíos** (fondo blanco, sin contenido). No hay diseño de login ni de registro;
se construyen con los estilos existentes de la app (crema, Playfair para títulos) hasta que diseño entregue la pantalla.
