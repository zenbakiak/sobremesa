import { cva } from "class-variance-authority";

// The pills of Nuestras recetas 2 (docs/diseno/contexto/recetas-2/): the row, the panel of "Otros", the tags of each
// recipe and the empty states' links. `on` is the pressed one (and every recipe tag); `off` has only its edge.
export const pill = cva(
  "inline-flex items-center gap-2 rounded-full border font-cuenta font-medium text-recetario-tinta transition-shadow hover:shadow-recetario-realce motion-reduce:transition-none",
  {
    variants: {
      tone: {
        on: "border-recetario-durazno bg-recetario-durazno",
        off: "border-recetario-pildora",
        outline: "border-recetario-texto",
      },
      size: {
        lg: "h-12 px-5 text-lg md:h-14 md:px-6.25 md:text-xl",
        md: "h-11 px-4.5 text-base",
      },
    },
    defaultVariants: { tone: "off", size: "lg" },
  },
);
