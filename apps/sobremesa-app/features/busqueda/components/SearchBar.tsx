import Form from "next/form";
import { SearchIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { t } from "@/lib/i18n";
import type { SearchState } from "../params";

/** The text of /buscar. A GET form (next/form: client navigation, plain form without JavaScript) that keeps the
 *  filters and starts again at page 1. */
export function SearchBar({ state }: { state: SearchState }) {
  return (
    <Form action="/buscar" role="search" className="flex flex-wrap items-end gap-4">
      {state.refs.length > 0 && <input type="hidden" name="terms" value={state.refs.join(",")} />}
      {state.ingredients.length > 0 && (
        <input type="hidden" name="ingredients" value={state.ingredients.join(",")} />
      )}
      {state.difficulty && <input type="hidden" name="difficulty" value={state.difficulty} />}
      <label className="flex min-w-0 flex-1 basis-64 flex-col gap-2 text-lg">
        {t("search.query")}
        <input
          type="search"
          name="q"
          defaultValue={state.q}
          placeholder={t("search.placeholder")}
          className="h-12 rounded-md border border-input bg-background px-4 font-titulo text-xl text-cafe placeholder:text-cafe focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        />
      </label>
      <Button type="submit" variant="secondary" size="lg" className="h-12 text-lg">
        <SearchIcon aria-hidden />
        {t("search.submit")}
      </Button>
    </Form>
  );
}
