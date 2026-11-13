import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { stop } from "@/features/voz/useSpeech";
import { mockAudio, mp3 } from "@/lib/test/audio";
import { RecipeSteps } from "./RecipeSteps";

afterEach(() => {
  stop();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("RecipeSteps", () => {
  it("titles each item of a numbered list «Paso N», with the step's text below", () => {
    render(<RecipeSteps>{"1. Lava el maíz.\n2. Agrega la carne.\n3. Sirve caliente."}</RecipeSteps>);
    expect(screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent)).toEqual([
      "Paso 1",
      "Paso 2",
      "Paso 3",
    ]);
    const items = screen.getAllByRole("listitem");
    expect(items).toHaveLength(3);
    expect(items[1]).toHaveTextContent("Paso 2Agrega la carne.");
  });

  it("titles steps and #### in upright serif (v3) and writes the steps in sans", () => {
    const { container } = render(
      <RecipeSteps>{"#### Marinar\n\n1. Lava el maíz.\n2. Agrega la carne."}</RecipeSteps>,
    );
    const steps = container.firstElementChild!;
    expect(steps).toHaveClass("font-cuenta", "[&_[data-paso]]:not-italic", "[&_section_h4]:not-italic");
    expect(steps.className).not.toMatch(/\[&_\[data-paso\]\]:italic/);
    expect(screen.getByRole("heading", { level: 4, name: "Marinar" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 3, name: "Paso 1" })).toHaveAttribute("data-paso");
    expect(screen.getByText("Lava el maíz.").closest(".font-cuenta")).toBe(steps);
    expect(screen.getAllByRole("listitem")[0]).toHaveClass("md:text-paso");
  });

  it("keeps the ▶ of every «Paso N» and the box of a step with a time (PRD-08/09)", () => {
    render(
      <RecipeSteps audio={{ "step:1": mp3("s1"), "step:2": mp3("s2"), "notice:2": mp3("n2") }}>
        {"1. Lava el maíz.\n2. Hornea 20 minutos."}
      </RecipeSteps>,
    );
    expect(screen.getByRole("button", { name: "Escuchar Paso 1" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Escuchar Paso 2" })).toBeInTheDocument();
    expect(screen.getByRole("checkbox", { name: /Avísame cuando termines este paso/ })).toBeInTheDocument();
  });

  it("counts from where the list starts", () => {
    render(<RecipeSteps>{"4. Retira el ajo.\n5. Extrae la carne."}</RecipeSteps>);
    expect(screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent)).toEqual([
      "Paso 4",
      "Paso 5",
    ]);
  });

  it("shows instructions that are not a numbered list as written", () => {
    render(<RecipeSteps>{"Mezcla todo y hornea.\n\n- sal\n- pimienta"}</RecipeSteps>);
    expect(screen.getByText("Mezcla todo y hornea.")).toBeInTheDocument();
    expect(screen.getAllByRole("listitem")).toHaveLength(2);
    expect(screen.queryByRole("heading")).not.toBeInTheDocument();
  });

  it("has no ▶ nor box without their MP3", () => {
    render(<RecipeSteps>{"#### Marinar\n\n1. Unta la carne.\n2. Hornea 20 min."}</RecipeSteps>);
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
    expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
  });

  it("puts a ▶ on a «Paso N» that has its MP3 (step:<n>, n counting every step of the text)", async () => {
    const audio = mockAudio();
    render(
      <RecipeSteps audio={{ "step:3": mp3("s3") }}>
        {"#### Marinar\n\n1. Unta sal.\n2. Reposa.\n\n#### Cocinar\n\n1. Asa."}
      </RecipeSteps>,
    );
    expect(screen.getAllByRole("button")).toHaveLength(1);
    await userEvent.click(screen.getByRole("button", { name: "Escuchar Paso 1" }));
    expect(audio.played()).toEqual([mp3("s3")]);
    expect(screen.getByRole("button", { name: "Detener" })).toBeInTheDocument();
  });

  it("puts a ▶ on a #### that has its MP3 (h4:instructions:<n>)", async () => {
    const audio = mockAudio();
    render(
      <RecipeSteps audio={{ "h4:instructions:2": mp3("cocinar") }}>
        {"Intro.\n\n#### Marinar\n\nUnta la carne.\n\n#### Cocinar\n\nAsa 20 min."}
      </RecipeSteps>,
    );
    expect(screen.queryByRole("button", { name: "Escuchar Marinar" })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Escuchar Cocinar" }));
    expect(audio.played()).toEqual([mp3("cocinar")]);
  });

  describe("timers", () => {
    const md = "1. Lava el maíz.\n2. Hornea 20 minutos.\n3. Sirve caliente.";

    it("shows the box only on a step with an explicit time and its notice MP3, with that time", () => {
      render(<RecipeSteps audio={{ "notice:2": mp3("n2"), "notice:3": mp3("n3") }}>{md}</RecipeSteps>);
      expect(screen.getAllByRole("checkbox")).toHaveLength(1);
      expect(
        screen.getByRole("checkbox", { name: /^Avísame cuando termines este paso \(20\smin\)$/ }),
      ).toBeInTheDocument();
      expect(screen.getByText(/Avísame/).textContent).toContain("(20\u00a0min)"); // the time never splits
    });

    it("adds up the times of a step, as parseMinutes does", () => {
      render(
        <RecipeSteps audio={{ "notice:1": mp3("n1") }}>{"1. Hierve 1 hora y luego 30 min más."}</RecipeSteps>,
      );
      expect(
        screen.getByRole("checkbox", { name: /^Avísame cuando termines este paso \(1\sh\sy\s30\smin\)$/ }),
      ).toBeInTheDocument();
    });

    it("has no box on a step with a time but no notice MP3", () => {
      render(<RecipeSteps audio={{ "step:2": mp3("s2") }}>{md}</RecipeSteps>);
      expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
    });

    it("at the end of the time plays the notice of that step (notice:<n>, n counting across ####)", () => {
      vi.useFakeTimers();
      const audio = mockAudio();
      render(
        <RecipeSteps audio={{ "notice:3": mp3("n3") }}>
          {"#### Marinar\n\n1. Unta sal.\n1. Reposa.\n\n#### Cocinar\n\n1. Asa 20 min."}
        </RecipeSteps>,
      );
      fireEvent.click(screen.getByRole("checkbox"));
      act(() => vi.advanceTimersByTime(20 * 60_000));
      expect(audio.played()).toEqual([mp3("n3")]);
      expect(screen.getByText("Terminó el último paso. ¡Buen provecho!")).toHaveAttribute(
        "aria-live",
        "polite",
      );
    });
  });
});
