import { act, fireEvent, render, screen } from "@testing-library/react";
import { ClientResponseError } from "pocketbase";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import es from "@/messages/es.json";
import { AUTOSAVE_DELAY, AUTOSAVE_TOAST, useAutosave } from "./useAutosave";
import { same } from "./values";

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

type Values = { title: string; summary: string };

function Harness({
  save,
  stored,
}: {
  save: (changed: (keyof Values)[], values: Values) => Promise<void>;
  stored?: Values;
}) {
  const form = useForm<Values>({ defaultValues: { title: "Cabrito", summary: "" } });
  useAutosave({
    form,
    save,
    stored,
    same,
    savable: (field, value) => field !== "title" || String(value).trim() !== "",
    ready: () => true,
    enabled: true,
  });
  return (
    <>
      <label>
        Título
        <input {...form.register("title")} />
      </label>
      <label>
        Resumen
        <input {...form.register("summary")} />
      </label>
      <p role="alert">{form.formState.errors.summary?.message}</p>
    </>
  );
}

const type = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  vi.useRealTimers();
  vi.clearAllMocks();
});

describe("useAutosave", () => {
  it("saves once, only the changed fields, a second after the last change, and confirms with one toast", async () => {
    const save = vi.fn(async () => {});
    render(<Harness save={save} />);
    type("Resumen", "Un");
    await wait(500);
    type("Resumen", "Un cabrito");
    await wait(AUTOSAVE_DELAY - 1);
    expect(save).not.toHaveBeenCalled();
    await wait(1);
    expect(save).toHaveBeenCalledTimes(1);
    expect(save).toHaveBeenCalledWith(["summary"], { title: "Cabrito", summary: "Un cabrito" });
    const [message, options] = vi.mocked(toast.success).mock.calls[0];
    expect(message).toBe(es["recipeForm.saved"]);
    expect(options).toEqual({ id: AUTOSAVE_TOAST, description: undefined });
    // The key itself (toEqual takes a missing key as undefined): without it, the toast that replaces a failed
    // save's would keep that error's message.
    expect(Object.keys(options ?? {}).sort()).toEqual(["description", "id"]);

    // Nothing changed since: no other save.
    await wait(AUTOSAVE_DELAY * 3);
    expect(save).toHaveBeenCalledTimes(1);
  });

  it("also saves a field the form shows differently from what the server holds", async () => {
    const save = vi.fn(async () => {});
    render(<Harness save={save} stored={{ title: "", summary: "" }} />);
    type("Resumen", "Un cabrito");
    await wait(AUTOSAVE_DELAY);
    expect(save).toHaveBeenCalledWith(["title", "summary"], { title: "Cabrito", summary: "Un cabrito" });
  });

  it("does not save a value that can't be saved (an empty title)", async () => {
    const save = vi.fn(async () => {});
    render(<Harness save={save} />);
    type("Título", " ");
    await wait(AUTOSAVE_DELAY);
    expect(save).not.toHaveBeenCalled();
  });

  it("on an error shows the server's message, marks the field unsaved, keeps the value and retries later", async () => {
    const save = vi
      .fn()
      .mockRejectedValueOnce(new Error("Se perdió la conexión."))
      .mockResolvedValue(undefined);
    render(<Harness save={save} />);
    type("Resumen", "Un cabrito");
    await wait(AUTOSAVE_DELAY);
    expect(toast.error).toHaveBeenCalledWith(es["recipeForm.saveError"], {
      id: AUTOSAVE_TOAST,
      description: "Se perdió la conexión.",
    });
    expect(toast.success).not.toHaveBeenCalled();
    expect(screen.getByLabelText("Resumen")).toHaveValue("Un cabrito");
    expect(screen.getByRole("alert")).toHaveTextContent(es["recipeForm.unsaved"]);

    type("Resumen", "Un cabrito asado");
    await wait(AUTOSAVE_DELAY);
    expect(save).toHaveBeenLastCalledWith(["summary"], { title: "Cabrito", summary: "Un cabrito asado" });
    expect(toast.success).toHaveBeenCalledTimes(1);
  });

  it("leaves unsaved only the field the server refuses, with its message, and saves the others", async () => {
    const refused = new ClientResponseError({
      status: 400,
      response: {
        status: 400,
        message: "Failed to update record.",
        data: {
          summary: {
            code: "validation_invalid_embed",
            message: "Enlace no compatible: https://evil.example.com/x",
          },
        },
      },
    });
    const save = vi.fn().mockRejectedValueOnce(refused).mockResolvedValue(undefined);
    render(<Harness save={save} />);
    type("Título", "Cabrito asado");
    type("Resumen", "https://evil.example.com/x");
    await wait(AUTOSAVE_DELAY);
    expect(save.mock.calls.map((c) => c[0])).toEqual([["title", "summary"], ["title"]]);
    expect(toast.error).toHaveBeenCalledWith(es["recipeForm.saveError"], {
      id: AUTOSAVE_TOAST,
      description: "Enlace no compatible: https://evil.example.com/x",
    });
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Sin guardar: Enlace no compatible: https://evil.example.com/x",
    );

    // The title was saved: the next save only tries the summary again.
    type("Resumen", "Un cabrito");
    await wait(AUTOSAVE_DELAY);
    expect(save).toHaveBeenLastCalledWith(["summary"], { title: "Cabrito asado", summary: "Un cabrito" });
  });
});
