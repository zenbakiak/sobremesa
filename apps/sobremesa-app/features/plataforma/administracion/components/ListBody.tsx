import { t } from "@/lib/i18n";

/** Loading, error and empty states of an admin list; its children once there are rows. */
export function ListBody({
  list,
  children,
}: {
  list: { isPending: boolean; isError: boolean; data?: { items: unknown[] } };
  children: React.ReactNode;
}) {
  if (list.isError)
    return (
      <p role="alert" className="text-lg">
        {t("admin.loadError")}
      </p>
    );
  if (list.isPending)
    return (
      <p role="status" className="text-lg">
        {t("admin.loading")}
      </p>
    );
  if (!list.data?.items.length) return <p className="text-lg">{t("admin.empty")}</p>;
  return <div className="flex flex-col gap-4">{children}</div>;
}
