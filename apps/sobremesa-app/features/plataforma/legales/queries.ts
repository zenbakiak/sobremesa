// /plataforma/legales (issue #91): the legal pages, read and edited by admins with the SDK. Anyone reads them; the API
// rules let only admins write (docs/api.md). Pages are only edited here: the migration seeds them.

import { queryOptions } from "@tanstack/react-query";
import type { LegalPage } from "@sobremesa/shared";
import { pb } from "@/lib/pb";
import type { LegalValues } from "./schema";

export const LEGAL_KEY = ["legal_pages"] as const;

export const legalPagesQuery = () =>
  queryOptions({
    queryKey: LEGAL_KEY,
    queryFn: () => pb().collection("legal_pages").getFullList<LegalPage>({ sort: "title", requestKey: null }),
  });

export const legalPageQuery = (id: string) =>
  queryOptions({
    queryKey: [...LEGAL_KEY, id],
    queryFn: () => pb().collection("legal_pages").getOne<LegalPage>(id, { requestKey: null }),
  });

export const saveLegalPage = (id: string, values: LegalValues) =>
  pb().collection("legal_pages").update<LegalPage>(id, values);
