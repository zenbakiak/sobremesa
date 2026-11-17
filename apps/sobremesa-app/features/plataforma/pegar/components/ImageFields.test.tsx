import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { FormProvider, useForm } from "react-hook-form";
import { beforeEach, describe, expect, it, vi } from "vitest";
import es from "@/messages/es.json";
import type { PasteValues } from "../schema";
import { ImageFields } from "./ImageFields";

// jsdom has no canvas: the library is faked and answers, for each photo, the size of its name ("2.5" → 2.5 MB).
const compress = vi.hoisted(() => vi.fn());
vi.mock("browser-image-compression", () => ({ default: compress }));

const MB = 1024 * 1024;
const photo = (name: string) => new File([new Uint8Array(5 * MB)], `${name}.jpg`, { type: "image/jpeg" });

function Harness() {
  const form = useForm<PasteValues>({ defaultValues: { kind: "photo_set", images: [] } });
  return (
    <FormProvider {...form}>
      <ImageFields kind="photo_set" />
    </FormProvider>
  );
}

const input = () => screen.getByLabelText(es["pegarRecuerdo.pickMany"]);
const listed = () => screen.queryAllByRole("listitem");

beforeEach(() => {
  compress.mockReset();
  compress.mockImplementation(
    async (file: File) =>
      new File([new Uint8Array(Number.parseFloat(file.name) * MB)], "x", { type: "image/webp" }),
  );
  URL.createObjectURL = vi.fn(() => "blob:vista");
  URL.revokeObjectURL = vi.fn();
});

describe("ImageFields", () => {
  it("takes a 5 MB photo made smaller to 900 KB and refuses one that still weighs 2.5 MB", async () => {
    render(<Harness />);
    await userEvent.upload(input(), [photo("0.86"), photo("2.5")]);
    await waitFor(() => expect(listed()).toHaveLength(1));
    const alert = screen.getByRole("alert");
    expect(
      within(alert).getByText(es["pegarRecuerdo.imageTooBig"].replace("{name}", "2.5.jpg")),
    ).toBeInTheDocument();
  });

  it("is disabled while the photos are prepared", async () => {
    let done: (f: File) => void = () => {};
    compress.mockReturnValue(new Promise<File>((resolve) => (done = resolve)));
    render(<Harness />);
    await userEvent.upload(input(), photo("0.86"));
    await waitFor(() => expect(input()).toBeDisabled());
    expect(screen.getByText(es["pegarRecuerdo.preparing"])).toBeInTheDocument();
    done(new File([new Uint8Array(900_000)], "x", { type: "image/webp" }));
    await waitFor(() => expect(input()).toBeEnabled());
    expect(listed()).toHaveLength(1);
  });
});
