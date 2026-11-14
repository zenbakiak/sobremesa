/** Where "Volver al álbum" and "Cancelar" go. */
export const albumHref = (slug: string) => `/recetas/${slug}/memorias`;
/** The form for a new memory in the album of `slug`. */
export const pasteHref = (slug: string) => `/plataforma/recetas/${slug}/memorias/new`;
/** The same form with the memory `id` of the album of `slug` loaded (PRD-11, decision 1). */
export const editMemoryHref = (slug: string, id: string) => `/plataforma/recetas/${slug}/memorias/${id}/edit`;
