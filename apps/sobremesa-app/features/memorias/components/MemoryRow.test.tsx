import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import es from "@/messages/es.json";
import type { MemoryCardData } from "../queries";
import { MemoryRow } from "./MemoryRow";

describe("MemoryRow", () => {
  it("shows the empty state without memories", () => {
    render(<MemoryRow memories={[]} />);
    expect(screen.getByRole("heading", { level: 2, name: es["home.memoriesTitle"] })).toBeInTheDocument();
    expect(screen.getByText(es["home.memoriesEmpty"])).toBeInTheDocument();
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
  });

  it("lists one card per memory", () => {
    const memories = ["a", "b"].map(
      (slug) => ({ id: slug, collectionId: "c", slug, title: slug, cover: "" }) as MemoryCardData,
    );
    render(<MemoryRow memories={memories} />);
    expect(screen.getAllByRole("link").map((a) => a.getAttribute("href"))).toEqual([
      "/memorias/a",
      "/memorias/b",
    ]);
    expect(screen.queryByText(es["home.memoriesEmpty"])).not.toBeInTheDocument();
  });
});
