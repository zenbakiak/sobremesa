import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Toaster } from "@/components/ui/sonner";
import es from "@/messages/es.json";
import { fakePb } from "../fake-pb";
import { PasteForm } from "./PasteForm";

// jsdom has no EventSource for PocketBase realtime, no canvas to compress photos and no object URLs.
vi.mock("@/lib/live", () => ({ useLive: () => {} }));
const { track } = vi.hoisted(() => ({ track: vi.fn() }));
vi.mock("@/lib/analytics", () => ({ track }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock("@/lib/images", async (actual) => ({
  ...(await actual<typeof import("@/lib/images")>()),
  prepareImage: async (file: File) => file,
}));

const recipe = { id: "r1", slug: "caldo", title: "Caldo de verduras" };
let fake: ReturnType<typeof fakePb> | undefined;

function renderForm() {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <PasteForm recipe={recipe} authorId="u1" />
      <Toaster />
    </QueryClientProvider>,
  );
}

const kind = (name: string) => screen.getByRole("button", { name: new RegExp(`^${name}`) });
const field = (label: string) => screen.getByLabelText(label);
const submit = () => userEvent.click(screen.getByRole("button", { name: es["pegarRecuerdo.submit"] }));

beforeEach(() => {
  URL.createObjectURL = vi.fn(() => "blob:vista");
  URL.revokeObjectURL = vi.fn();
  track.mockClear();
});
afterEach(() => fake?.restore());

describe("PasteForm", () => {
  it("changes the fields with the kind and keeps the title, the body and the signature", async () => {
    renderForm();
    expect(kind(es["pegarRecuerdo.kind.memory"])).toHaveAttribute("aria-pressed", "true");
    expect(field(es["pegarRecuerdo.body.memory"])).toHaveAttribute(
      "placeholder",
      es["pegarRecuerdo.bodyPlaceholder.memory"],
    );
    await userEvent.type(field(es["pegarRecuerdo.titleField"]), "Los domingos");
    await userEvent.type(field(es["pegarRecuerdo.body.memory"]), "Mi abuela hacía caldo.");
    await userEvent.type(field(es["pegarRecuerdo.signature"]), "Lucía");

    await userEvent.click(kind(es["pegarRecuerdo.kind.quote"]));
    expect(kind(es["pegarRecuerdo.kind.quote"])).toHaveAttribute("aria-pressed", "true");
    expect(kind(es["pegarRecuerdo.kind.memory"])).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByRole("heading", { name: es["pegarRecuerdo.heading.quote"] })).toBeInTheDocument();
    expect(screen.queryByLabelText(es["pegarRecuerdo.titleField"])).not.toBeInTheDocument();
    expect(field(es["pegarRecuerdo.body.quote"])).toHaveValue("Mi abuela hacía caldo.");
    expect(field(es["pegarRecuerdo.attribution.quote"])).toBeInTheDocument();

    await userEvent.click(kind(es["pegarRecuerdo.kind.photo_set"]));
    expect(screen.queryByLabelText(es["pegarRecuerdo.body.quote"])).not.toBeInTheDocument();
    expect(field(es["pegarRecuerdo.pickMany"])).toHaveAttribute("type", "file");

    await userEvent.click(kind(es["pegarRecuerdo.kind.video"]));
    expect(field(es["pegarRecuerdo.link"])).toBeInTheDocument();

    await userEvent.click(kind(es["pegarRecuerdo.kind.audio"]));
    expect(field(es["pegarRecuerdo.uploadAudio"])).toHaveAttribute("type", "file");
    expect(field(es["pegarRecuerdo.titleField"])).toHaveValue("Los domingos");
    expect(field(es["pegarRecuerdo.body.audio"])).toHaveValue("Mi abuela hacía caldo.");

    await userEvent.click(kind(es["pegarRecuerdo.kind.memory"]));
    expect(field(es["pegarRecuerdo.titleField"])).toHaveValue("Los domingos");
    expect(field(es["pegarRecuerdo.body.memory"])).toHaveValue("Mi abuela hacía caldo.");
    expect(field(es["pegarRecuerdo.signature"])).toHaveValue("Lucía");
  });

  it("says what is missing before sending anything", async () => {
    fake = fakePb();
    renderForm();
    await submit();
    expect(await screen.findAllByText(es["form.required"])).toHaveLength(2);
    expect(field(es["pegarRecuerdo.titleField"])).toHaveFocus();
    expect(fake.calls).toEqual([]);
  });

  it("pastes a quote: a draft first, then to review, and says it is on its way", async () => {
    fake = fakePb();
    renderForm();
    await userEvent.click(kind(es["pegarRecuerdo.kind.quote"]));
    await userEvent.type(field(es["pegarRecuerdo.body.quote"]), "El caldo no se apura.");
    await userEvent.type(field(es["pegarRecuerdo.attribution.quote"]), "Mi tía Nena");
    await submit();

    const title = await screen.findByRole("heading", { name: es["pegarRecuerdo.sentTitle"] });
    expect(title.closest("[role=status]")).toBeInTheDocument();
    expect(title).toHaveFocus();
    expect(fake.calls).toEqual(["POST notes draft", "PATCH notes n1 in_review"]);
    // The kind only: never what was written.
    expect(track.mock.calls).toEqual([["memory_submitted", { memory_kind: "quote" }]]);
    expect(fake.notes[0]).toMatchObject({
      kind: "quote",
      title: "",
      body: "El caldo no se apura.",
      attribution: "Mi tía Nena",
      recipe: "r1",
      author: "u1",
    });
    expect(screen.getByRole("link", { name: es["pegarRecuerdo.back"] })).toHaveAttribute(
      "href",
      "/recetas/caldo/memorias",
    );

    await userEvent.click(screen.getByRole("button", { name: es["pegarRecuerdo.another"] }));
    expect(kind(es["pegarRecuerdo.kind.quote"])).toHaveAttribute("aria-pressed", "true");
    expect(field(es["pegarRecuerdo.body.quote"])).toHaveValue("");
  });

  it("a failed upload leaves the draft, shows the server's error and can be tried again", async () => {
    fake = fakePb({ failAt: 2 });
    renderForm();
    await userEvent.click(kind(es["pegarRecuerdo.kind.photo_set"]));
    await userEvent.upload(field(es["pegarRecuerdo.pickMany"]), [
      new File(["a"], "a.webp", { type: "image/webp" }),
      new File(["b"], "b.png", { type: "image/png" }),
    ]);
    const alts = await screen.findAllByLabelText(es["pegarRecuerdo.alt"]);
    expect(alts).toHaveLength(2);
    await userEvent.type(alts[0], "Una olla verde");
    await userEvent.type(alts[1], "La mesa puesta");
    await submit();

    expect(await screen.findByText(es["pegarRecuerdo.sendError"])).toBeInTheDocument();
    expect(screen.getByText("El archivo pesa demasiado.")).toBeInTheDocument();
    expect(screen.getByText("Muy pesado.")).toBeInTheDocument();
    expect(fake.calls).toEqual([
      "POST notes draft",
      "POST media a.webp sort=0 alt=Una olla verde",
      "POST media b.png failed",
    ]);
    expect(track).not.toHaveBeenCalled();

    fake.restore();
    fake = fakePb();
    await submit();
    expect(await screen.findByText(es["pegarRecuerdo.sentTitle"])).toBeInTheDocument();
    expect(fake.calls).toEqual([
      "PATCH notes n1 fields",
      "POST media b.png sort=1 alt=La mesa puesta",
      "PATCH notes n1 in_review",
    ]);
    expect(track.mock.calls).toEqual([["memory_submitted", { memory_kind: "photo_set" }]]);
  });

  it("refuses more than five images, and an image without its description", async () => {
    renderForm();
    await userEvent.click(kind(es["pegarRecuerdo.kind.illustration_set"]));
    const six = Array.from({ length: 6 }, (_, i) => new File(["x"], `${i}.jpg`, { type: "image/jpeg" }));
    await userEvent.upload(field(es["pegarRecuerdo.pickMany"]), six);
    expect(await screen.findAllByLabelText(es["pegarRecuerdo.alt"])).toHaveLength(5);
    expect(screen.getByText(es["pegarRecuerdo.tooMany"].replace("{n}", "5"))).toBeInTheDocument();

    await userEvent.click(
      screen.getByRole("button", { name: es["pegarRecuerdo.removeImage"].replace("{n}", "5") }),
    );
    await submit();
    expect(await screen.findAllByText(es["pegarRecuerdo.altRequired"])).toHaveLength(4);
  });
});
