"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { t, tn } from "@/lib/i18n";
import { ROLES } from "../params";
import { batchUsers, type BatchResult, type UserAction } from "../queries";
import { BatchRun } from "./BatchRun";
import { SelectField } from "./SelectField";

const ACTIONS: UserAction[] = ["role", "suspend", "unsuspend"];

/** The batch bar of the people table, shown while some are selected: change their role, suspend or reactivate them. */
export function UserBatchBar({
  ids,
  onClear,
  onDone,
}: {
  ids: string[];
  onClear: () => void;
  onDone: (result: BatchResult) => void;
}) {
  const [action, setAction] = useState<UserAction>("role");
  const [role, setRole] = useState("");
  const needsRole = action === "role";
  return (
    <section
      aria-label={t("admin.batch.label")}
      className="flex flex-wrap items-end gap-4 rounded-lg border border-border bg-muted p-4"
    >
      <p className="self-center font-medium">{tn("admin.batch.selected", ids.length)}</p>
      <SelectField
        label={t("admin.batch.action")}
        value={action}
        options={ACTIONS.map((a) => ({ value: a, label: t(`admin.batch.${a}`) }))}
        onChange={(a) => setAction(a as UserAction)}
      />
      {needsRole && (
        <SelectField
          label={t("admin.col.role")}
          value={role}
          empty={t("admin.batch.choose")}
          options={ROLES.map((r) => ({ value: r, label: t(`config.role.${r}`) }))}
          onChange={setRole}
        />
      )}
      <BatchRun
        count={ids.length}
        action={t(`admin.batch.${action}`)}
        value={needsRole && role ? t(`config.role.${role}`) : t(`admin.batch.${action}`)}
        disabled={needsRole && !role}
        run={() => batchUsers({ ids, action, value: needsRole ? role : undefined })}
        onDone={onDone}
      />
      <Button type="button" variant="ghost" onClick={onClear}>
        {t("admin.batch.clear")}
      </Button>
    </section>
  );
}
