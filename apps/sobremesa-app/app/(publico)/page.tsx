import { t } from "@/lib/i18n";

export default function HomePage() {
  return <h1 className="p-8 text-4xl italic">{t("home.title")}</h1>;
}
