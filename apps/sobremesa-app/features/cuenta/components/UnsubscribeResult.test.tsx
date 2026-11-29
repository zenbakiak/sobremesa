import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import es from "@/messages/es.json";
import { UnsubscribeResult } from "./UnsubscribeResult";

describe("UnsubscribeResult", () => {
  it("confirms the notification mails are off", () => {
    render(<UnsubscribeResult ok />);
    expect(screen.getByRole("status")).toHaveTextContent(es["unsubscribe.ok"]);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("says when the link was not valid", () => {
    render(<UnsubscribeResult ok={false} />);
    expect(screen.getByRole("alert")).toHaveTextContent(es["unsubscribe.invalid"]);
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("leads to the settings either way", () => {
    render(<UnsubscribeResult ok={false} />);
    expect(screen.getByRole("link", { name: es["unsubscribe.settings"] })).toHaveAttribute(
      "href",
      "/cuenta/configuracion",
    );
  });
});
