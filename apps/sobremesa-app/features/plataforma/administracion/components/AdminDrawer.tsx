"use client";

import { useRef } from "react";
import { XIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
import { t } from "@/lib/i18n";

/** The side panel of the admin tables (shadcn Drawer from the right): full width on a phone, wide on a desktop, and
 *  its body scrolls. Only the close button closes it by hand (dragging would fight the editor's text selection).
 *  `autoFocus`: vaul keeps the focus where it was by default (behind the overlay); this moves it into the panel on
 *  opening. On closing it goes back to whatever opened it: with no DrawerTrigger, Radix would leave it on the page. */
export function AdminDrawer({
  open,
  onClose,
  title,
  description,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  const opener = useRef<HTMLElement | null>(null);
  return (
    // eslint-disable-next-line jsx-a11y/no-autofocus -- a modal panel must take the focus (WAI-ARIA dialog pattern)
    <Drawer direction="right" open={open} onOpenChange={(o) => !o && onClose()} handleOnly autoFocus>
      <DrawerContent
        onOpenAutoFocus={() => {
          opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
        }}
        onCloseAutoFocus={(e) => {
          e.preventDefault();
          opener.current?.focus();
        }}
        className="data-[vaul-drawer-direction=right]:w-full data-[vaul-drawer-direction=right]:sm:max-w-3xl"
      >
        <DrawerHeader className="flex-row items-start justify-between gap-4 border-b border-border">
          <div className="flex flex-col gap-1">
            <DrawerTitle className="font-titulo text-2xl text-cafe italic">{title}</DrawerTitle>
            <DrawerDescription>{description}</DrawerDescription>
          </div>
          <DrawerClose asChild>
            <Button type="button" variant="ghost" size="icon-sm" aria-label={t("admin.close")}>
              <XIcon aria-hidden />
            </Button>
          </DrawerClose>
        </DrawerHeader>
        <div className="flex-1 overflow-y-auto p-4 sm:p-6">{children}</div>
      </DrawerContent>
    </Drawer>
  );
}
