import { Activity } from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { SearchField } from "./SearchField";

// The admin tables' search (PRD-25). Next keeps a page it leaves mounted but hidden (Activity), where the URL it sees
// is the other page's: only what the person types may reach the URL.
const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));

function renderField(value: string) {
  const onSearch = vi.fn();
  const tree = (v: string, hidden = false) => (
    <Activity mode={hidden ? "hidden" : "visible"}>
      <SearchField label="Buscar" value={v} onSearch={onSearch} />
    </Activity>
  );
  const { rerender } = render(tree(value));
  return { onSearch, at: (v: string, hidden = false) => rerender(tree(v, hidden)) };
}

describe("SearchField", () => {
  it("hands on what is typed once typing stops", async () => {
    const { onSearch } = renderField("");
    await userEvent.type(screen.getByLabelText("Buscar"), "Beto");
    expect(onSearch).not.toHaveBeenCalled();
    await vi.waitFor(() => expect(onSearch).toHaveBeenCalledWith("Beto"));
    expect(onSearch).toHaveBeenCalledTimes(1);
  });

  it("keeps the search of a page that was hidden and comes back, and doesn't write the URL", async () => {
    const { onSearch, at } = renderField("Beto");
    at("", true); // another page: the hidden one sees its URL
    await pause(500);
    at("Beto"); // back
    expect(screen.getByLabelText("Buscar")).toHaveValue("Beto");
    await pause(500);
    expect(onSearch).not.toHaveBeenCalled();
  });

  it("comes back to another search than the one it left without handing on the old one", async () => {
    const { onSearch, at } = renderField("Ana");
    at("", true);
    await pause(500);
    at("Beto"); // back to another entry of the history
    expect(screen.getByLabelText("Buscar")).toHaveValue("Beto");
    await pause(500);
    expect(onSearch).not.toHaveBeenCalled();
  });

  it("shows a search the URL gets from elsewhere without handing it back", async () => {
    const { onSearch, at } = renderField("Beto");
    at("");
    expect(screen.getByLabelText("Buscar")).toHaveValue("");
    await pause(500);
    expect(onSearch).not.toHaveBeenCalled();
  });

  it("doesn't overwrite what is still being typed when the URL catches up with the earlier text", async () => {
    const user = userEvent.setup();
    const { onSearch, at } = renderField("");
    await user.type(screen.getByLabelText("Buscar"), "cab");
    await vi.waitFor(() => expect(onSearch).toHaveBeenCalledWith("cab"));
    await user.type(screen.getByLabelText("Buscar"), "r");
    at("cab");
    expect(screen.getByLabelText("Buscar")).toHaveValue("cabr");
    await vi.waitFor(() => expect(onSearch).toHaveBeenLastCalledWith("cabr"));
  });
});
