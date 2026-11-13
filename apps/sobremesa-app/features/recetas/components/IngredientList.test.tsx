import { render, screen } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { stop } from "@/features/voz/useSpeech";
import { mockAudio, mp3 } from "@/lib/test/audio";
import es from "@/messages/es.json";
import { checkedLinesKey } from "../useCheckedLines";
import { IngredientList } from "./IngredientList";

afterEach(() => {
  localStorage.clear();
  stop();
  vi.restoreAllMocks();
});

describe("IngredientList", () => {
  it("does not repeat a note the text already has (parser and editor keep it inside the text)", () => {
    render(
      <IngredientList
        recipeId="r1"
        lines={[
          { group: "Para decorar", text: "Perejil al gusto", note: "al gusto" },
          { text: "4 chiles guajillo y 2 anchos, desvenados", note: "desvenados" },
          { text: "6 chiles poblanos escalfados (sin piel y desvenados).", note: "sin piel y desvenados)." },
        ]}
      />,
    );
    expect(screen.getAllByRole("listitem").map((li) => li.textContent)).toEqual([
      "4 chiles guajillo y 2 anchos, desvenados",
      "6 chiles poblanos escalfados (sin piel y desvenados).",
      "Perejil al gusto",
    ]);
  });

  it("shows a note the text lacks (the importer leaves it out of the text)", () => {
    render(
      <IngredientList recipeId="r1" lines={[{ text: "2 chiles poblanos", note: "asados y pelados" }]} />,
    );
    expect(screen.getByRole("listitem")).toHaveTextContent("2 chiles poblanos (asados y pelados)");
  });

  it("titles each group and renders nothing without lines", () => {
    const { container, rerender } = render(
      <IngredientList recipeId="r1" lines={[{ group: "Masa", text: "500 g de harina" }]} />,
    );
    expect(screen.getByRole("heading", { level: 2, name: es["recipe.ingredients"] })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 3, name: "Masa" })).toBeInTheDocument();
    rerender(<IngredientList recipeId="r1" lines={null} servings={4} />);
    expect(container).toBeEmptyDOMElement();
  });

  it("says how many people it serves and what it yields, only when the recipe has them", () => {
    const lines = [{ text: "500 g de harina" }];
    const { rerender } = render(
      <IngredientList recipeId="r1" lines={lines} servings={6} yield="12 gorditas" />,
    );
    expect(screen.getByText("6 personas")).toBeInTheDocument();
    expect(screen.getByText("Rinde 12 gorditas")).toBeInTheDocument();
    rerender(<IngredientList recipeId="r1" lines={lines} servings={1} />);
    expect(screen.getByText("1 persona")).toBeInTheDocument();
    expect(screen.queryByText(/Rinde/)).not.toBeInTheDocument();
    rerender(<IngredientList recipeId="r1" lines={lines} />);
    expect(screen.queryByText(/persona/)).not.toBeInTheDocument();
  });

  const lines = [
    { text: "500 g de pulpa de cerdo" },
    { group: "Para la salsa", text: "3 chiles anchos" },
    { group: "Para la salsa", text: "Sal" },
  ];

  it("ticks a line by its label and remembers it per recipe in this browser", async () => {
    const { unmount } = render(<IngredientList recipeId="r1" lines={lines} />);
    const anchos = screen.getByRole("checkbox", { name: "3 chiles anchos" });
    expect(anchos).not.toBeChecked();
    await userEvent.click(screen.getByText("3 chiles anchos"));
    expect(anchos).toBeChecked();
    expect(JSON.parse(localStorage.getItem(checkedLinesKey("r1")) ?? "[]")).toEqual(["1.0"]);
    unmount();

    render(<IngredientList recipeId="r1" lines={lines} />);
    expect(screen.getByRole("checkbox", { name: "3 chiles anchos" })).toBeChecked();
    expect(screen.getByRole("checkbox", { name: "Sal" })).not.toBeChecked();
    await userEvent.click(screen.getByRole("checkbox", { name: "3 chiles anchos" }));
    expect(localStorage.getItem(checkedLinesKey("r1"))).toBe("[]");
  });

  it("keeps each recipe's ticks apart and ignores a malformed saved value", () => {
    localStorage.setItem(checkedLinesKey("r1"), JSON.stringify(["0.0"]));
    localStorage.setItem(checkedLinesKey("r2"), "{not json");
    const { unmount } = render(<IngredientList recipeId="r2" lines={lines} />);
    expect(screen.getAllByRole("checkbox").filter((c) => (c as HTMLInputElement).checked)).toHaveLength(0);
    unmount();
    render(<IngredientList recipeId="r1" lines={lines} />);
    expect(screen.getByRole("checkbox", { name: "500 g de pulpa de cerdo" })).toBeChecked();
  });

  it("renders every line unticked on the server, whatever this browser saved", () => {
    localStorage.setItem(checkedLinesKey("r1"), JSON.stringify(["0.0", "1.0"]));
    const html = renderToString(<IngredientList recipeId="r1" lines={lines} />);
    expect(html).toContain('type="checkbox"');
    expect(html).not.toMatch(/checked=""/);
  });

  describe("listen", () => {
    const groups = [
      { group: "Para la masa", text: "500 g de harina" },
      { group: "Para el relleno", text: "½ kg de queso" },
    ];

    it("has no ▶ without MP3s", () => {
      render(<IngredientList recipeId="r1" lines={groups} servings={4} />);
      expect(screen.queryByRole("button")).not.toBeInTheDocument();
    });

    it("▶ by Ingredientes and by each group play their own MP3; a group without one has no ▶", async () => {
      const audio = mockAudio();
      render(
        <IngredientList
          recipeId="r1"
          lines={groups}
          audio={{ ingredients: mp3("todo"), "ingredients:Para la masa": mp3("masa") }}
        />,
      );
      expect(screen.getByRole("heading", { level: 3, name: "Para el relleno" })).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "Escuchar Para el relleno" })).not.toBeInTheDocument();
      await userEvent.click(screen.getByRole("button", { name: "Escuchar Ingredientes" }));
      await userEvent.click(screen.getByRole("button", { name: "Escuchar Para la masa" }));
      expect(audio.played()).toEqual([mp3("todo"), mp3("masa")]);
      expect(screen.getByRole("button", { name: "Escuchar Ingredientes" })).toHaveAttribute(
        "aria-pressed",
        "false",
      );
    });
  });
});
