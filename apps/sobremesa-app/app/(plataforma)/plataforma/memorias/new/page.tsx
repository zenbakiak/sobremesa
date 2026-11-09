import type { Metadata } from "next";
import { AccountPage } from "@/features/cuenta/components/AccountPage";
import { EditorHeading } from "@/features/plataforma/editor/components/EditorHeading";
import { MemoryEditor } from "@/features/plataforma/memorias/components/MemoryEditor";
import { t } from "@/lib/i18n";

export const metadata: Metadata = { title: t("memoryForm.newTitle") };

export default function NewMemoryPage() {
  return (
    <AccountPage title={<EditorHeading messages="memoryForm" />}>
      <MemoryEditor />
    </AccountPage>
  );
}
