"use client";

import { useState } from "react";
import type { MemoryItem } from "@sobremesa/shared";
import { MemoryEntry } from "@/components/memory/MemoryEntry";
import { MemoryViewer } from "@/components/memory/MemoryViewer";
import { t } from "@/lib/i18n";
import type { SectionPage } from "../queries";
import { ProfilePagination } from "./ProfilePagination";

/** A page of the person's memories in the album's own formats (MemoryEntry), each saying which album it comes from;
 *  opening one shows it big in the viewer, which goes through this page's memories. Then the pages. */
export function ProfileMemories({ id, list }: { id: string; list: SectionPage<MemoryItem> }) {
  const [openId, setOpenId] = useState<string | null>(null);
  const items = list.items;
  const at = openId ? items.findIndex((m) => m.id === openId) : -1;

  return (
    <>
      {items.length === 0 && list.totalItems === 0 && (
        <p className="text-xl text-cafe italic">{t("perfil.empty.memories")}</p>
      )}
      <ul className="grid items-start gap-x-8 gap-y-11 pt-4 md:grid-cols-2 lg:grid-cols-3">
        {items.map((item) => (
          <li key={item.id}>
            <MemoryEntry item={item} showAlbum onOpen={(memory) => setOpenId(memory.id)} />
          </li>
        ))}
      </ul>
      <MemoryViewer
        item={at >= 0 ? items[at] : null}
        onClose={() => setOpenId(null)}
        onPrev={at > 0 ? () => setOpenId(items[at - 1].id) : undefined}
        onNext={at >= 0 && at < items.length - 1 ? () => setOpenId(items[at + 1].id) : undefined}
        showAlbum
      />
      <ProfilePagination id={id} section="memories" page={list.page} totalPages={list.totalPages} />
    </>
  );
}
