"use client";

import { useState } from "react";
import Link from "next/link";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { Role } from "@sobremesa/shared";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button, buttonVariants } from "@/components/ui/button";
import { t } from "@/lib/i18n";
import { errorMessage } from "../errors";
import { RECIPES_BASE, ROLES } from "../params";
import { ADMIN_KEY, type AdminUser, updateUser } from "../queries";
import { AdminDrawer } from "./AdminDrawer";
import { SelectField } from "./SelectField";
import { shortDate } from "./recipe-columns";
import { userName, userStatus } from "./user-columns";

/** A person in the admin's drawer (PRD-25): their account data and counts, links to their profile and to their
 *  recipes in the recipes table, their role, and suspending or reactivating them (confirmed). What the server refuses
 *  (an admin demoting or suspending themself) is shown as it says it. */
export function UserDrawer({ user, onClose }: { user: AdminUser | null; onClose: () => void }) {
  return (
    <AdminDrawer
      open={!!user}
      onClose={onClose}
      title={user ? userName(user) : ""}
      description={t("admin.user.drawerDescription")}
    >
      {user && <UserPanel key={user.id} user={user} />}
    </AdminDrawer>
  );
}

function UserPanel({ user }: { user: AdminUser }) {
  const queryClient = useQueryClient();
  const [role, setRole] = useState<Role>(user.role);
  const save = useMutation({
    mutationFn: updateUser,
    onSuccess: () => toast.success(t("admin.user.saved")),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ADMIN_KEY }),
  });
  const status = userStatus(user);
  const facts: [string, string | number][] = [
    [t("admin.col.email"), user.email],
    [t("admin.col.role"), t(`config.role.${user.role}`)],
    [t("admin.col.state"), t(`admin.userStatus.${status}`)],
    [t("admin.col.verified"), t(user.verified ? "admin.yes" : "admin.no")],
    [t("admin.col.created"), shortDate(user.created)],
    [t("admin.col.recipes"), user.recipes],
    [t("admin.col.memories"), user.memories],
  ];
  const suspend = !user.suspended;
  const link = buttonVariants({ variant: "outline", size: "sm" });
  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap gap-3">
        <Link href={`/perfil/${user.id}`} className={link}>
          {t("admin.user.profile")}
        </Link>
        <Link href={`${RECIPES_BASE}?autor=${user.id}`} className={link}>
          {t("admin.user.recipes")}
        </Link>
      </div>
      <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
        {facts.map(([k, v]) => (
          <div key={k} className="flex flex-col">
            <dt className="text-sm text-muted-foreground">{k}</dt>
            <dd className="break-all">{v}</dd>
          </div>
        ))}
      </dl>
      {save.isError && (
        <p role="alert" className="text-destructive">
          {t("admin.user.error", { error: errorMessage(save.error) })}
        </p>
      )}
      <div className="flex flex-wrap items-end gap-4">
        <SelectField
          label={t("admin.col.role")}
          value={role}
          options={ROLES.map((r) => ({ value: r, label: t(`config.role.${r}`) }))}
          onChange={(r) => setRole(r as Role)}
        />
        <Button
          type="button"
          disabled={role === user.role || save.isPending}
          onClick={() => save.mutate({ id: user.id, patch: { role } })}
        >
          {t("admin.user.saveRole")}
        </Button>
      </div>
      {!user.deleted && (
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button type="button" variant={suspend ? "destructive" : "outline"} className="self-start">
              {t(suspend ? "admin.user.suspend" : "admin.user.unsuspend")}
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>
                {t(suspend ? "admin.user.suspendTitle" : "admin.user.unsuspendTitle", {
                  name: userName(user),
                })}
              </AlertDialogTitle>
              <AlertDialogDescription>
                {t(suspend ? "admin.user.suspendBody" : "admin.user.unsuspendBody")}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>{t("admin.batch.cancel")}</AlertDialogCancel>
              <AlertDialogAction onClick={() => save.mutate({ id: user.id, patch: { suspended: suspend } })}>
                {t(suspend ? "admin.user.suspend" : "admin.user.unsuspend")}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      )}
    </div>
  );
}
