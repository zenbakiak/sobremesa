import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { FormProvider, useForm, useWatch } from "react-hook-form";
import { beforeEach, describe, expect, it, vi } from "vitest";
import es from "@/messages/es.json";
import type { Photo } from "../schemas";
import { PhotoField } from "./PhotoField";

// jsdom has no canvas: the library is faked and answers a file of the size each test sets.
const compress = vi.hoisted(() => vi.fn());
vi.mock("browser-image-compression", () => ({ default: compress }));

const MB = 1024 * 1024;
const photo = (bytes: number) => new File([new Uint8Array(bytes)], "platillo.jpg", { type: "image/jpeg" });
const webp = (bytes: number) => new File([new Uint8Array(bytes)], "x", { type: "image/webp" });

function Harness() {
  const form = useForm<{ cover: Photo }>({ defaultValues: { cover: "" } });
  const cover = useWatch({ control: form.control, name: "cover" });
  return (
    <FormProvider {...form}>
      <PhotoField
        name="cover"
        label={es["recipeForm.cover"]}
        hint={es["recipeForm.coverHint"]}
        owner={undefined}
      />
      <output>{typeof cover === "string" ? "" : `${cover.name} ${cover.size}`}</output>
    </FormProvider>
  );
}

const input = () => screen.getByLabelText(es["recipeForm.cover"]);

beforeEach(() => {
  compress.mockReset();
  URL.createObjectURL = vi.fn(() => "blob:vista");
  URL.revokeObjectURL = vi.fn();
});

describe("PhotoField", () => {
  it("takes a 5 MB photo once it is made smaller, and is disabled while it is prepared", async () => {
    let done: (f: File) => void = () => {};
    compress.mockReturnValue(new Promise<File>((resolve) => (done = resolve)));
    render(<Harness />);
    await userEvent.upload(input(), photo(5 * MB));
    await waitFor(() => expect(input()).toBeDisabled());
    expect(screen.getByText(es["recipeForm.photoBusy"])).toBeInTheDocument();
    expect(input().closest("[aria-busy]")).toHaveAttribute("aria-busy", "true");

    done(webp(900_000));
    await waitFor(() => expect(input()).toBeEnabled());
    expect(screen.getByRole("status")).toHaveTextContent("platillo.webp 900000");
    expect(screen.getByRole("img")).toHaveAttribute("src", "blob:vista");
    expect(screen.queryByText(es["recipeForm.photoTooBig"])).not.toBeInTheDocument();
  });

  it("refuses a photo that still weighs more than 2 MB once made smaller", async () => {
    compress.mockResolvedValue(webp(2.5 * MB));
    render(<Harness />);
    await userEvent.upload(input(), photo(5 * MB));
    expect(await screen.findByText(es["recipeForm.photoTooBig"])).toBeInTheDocument();
    expect(screen.getByRole("status")).toBeEmptyDOMElement();
  });

  it("refuses a GIF without preparing it", async () => {
    render(<Harness />);
    const gif = new File(["x"], "baile.gif", { type: "image/gif" });
    await userEvent.upload(input(), gif, { applyAccept: false });
    expect(await screen.findByText(es["images.type"])).toBeInTheDocument();
    expect(compress).not.toHaveBeenCalled();
  });
});
