"use client";

import { createContext } from "react";

/** True inside an album board while its list, rendered on the server without the visitor, is being read again in
 *  the browser: that read brings each card's ♥ and Guardar (album-queries.ts), so the cards don't ask one by one
 *  meanwhile (PRD-11 §3). A card outside a board (/memorias/[slug]) asks for itself. */
export const ListPending = createContext(false);
