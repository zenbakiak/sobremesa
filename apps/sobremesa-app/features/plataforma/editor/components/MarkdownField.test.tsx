import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { FormProvider, useForm } from "react-hook-form";
import { describe, expect, it } from "vitest";
import es from "@/messages/es.json";
import type { RecipeValues } from "../schemas";
import { EMPTY_VALUES } from "../values";
import { MarkdownField, withHeading } from "./MarkdownField";

function Harness({ text }: { text: string }) {
  const form = useForm<RecipeValues>({
    defaultValues: { ...EMPTY_VALUES, ingredients_text: text, memory: text },
  });
  return (
    <FormProvider {...form}>
      <MarkdownField name="ingredients_text" label="Ingredientes" preview={(s) => s} />
      <MarkdownField name="memory" label="Memoria" min={100} max={1000} />
    </FormProvider>
  );
}

describe("withHeading", () => {
  it("puts #### at the start of the cursor's line, once", () => {
    expect(withHeading("1 taza\nSalsa\n2 chiles", 9)).toEqual({
      text: "1 taza\n#### Salsa\n2 chiles",
      cursor: 14,
    });
    expect(withHeading("#### Salsa", 3)).toEqual({ text: "#### Salsa", cursor: 3 });
    expect(withHeading("", 0)).toEqual({ text: "#### ", cursor: 5 });
  });
});

describe("MarkdownField", () => {
  it("adds a title with its button, previews the text and counts characters", async () => {
    render(<Harness text="Masa" />);
    const area = screen.getByLabelText("Ingredientes");
    await userEvent.click(screen.getByRole("button", { name: es["recipeForm.heading"] }));
    expect(area).toHaveValue("#### Masa");
    await userEvent.click(screen.getByRole("button", { name: es["recipeForm.preview"] }));
    expect(screen.getByRole("heading", { level: 4, name: "Masa" })).toBeInTheDocument();
    expect(screen.getByLabelText("Memoria")).toHaveAccessibleDescription("4 caracteres (entre 100 y 1000)");
  });

  it("swaps the textarea for the preview and back, keeping the text", async () => {
    render(<Harness text="#### Masa" />);
    const area = screen.getByLabelText("Ingredientes");
    await userEvent.click(screen.getByRole("button", { name: es["recipeForm.preview"] }));
    expect(area).not.toBeVisible();
    expect(screen.queryByRole("button", { name: es["recipeForm.heading"] })).not.toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Vista previa de «Ingredientes»" })).toBeVisible();
    expect(screen.queryByRole("button", { name: es["recipeForm.preview"] })).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: es["recipeForm.keepWriting"] }));
    expect(area).toBeVisible();
    expect(area).toHaveValue("#### Masa");
    await waitFor(() => expect(area).toHaveFocus());
    expect(screen.queryByRole("region", { name: "Vista previa de «Ingredientes»" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: es["recipeForm.heading"] })).toBeInTheDocument();
  });
});
