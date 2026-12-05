import { render } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { SearchSync } from "./SearchSync";

const refresh = vi.fn();
let address = new URL("http://x/memorias");
vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh }),
  usePathname: () => address.pathname,
  useSearchParams: () => address.searchParams,
}));

beforeEach(() => refresh.mockClear());

describe("SearchSync", () => {
  it("renders the page again when the address asks for another filter", () => {
    address = new URL("http://x/memorias?tipo=frases");
    render(<SearchSync path="/memorias" rendered={{}} />);
    expect(refresh).toHaveBeenCalledOnce();
  });

  it("leaves the page alone when it was rendered for the address", () => {
    address = new URL("http://x/recetas?terms=region%3Ajalisco&page=2");
    render(<SearchSync path="/recetas" rendered={{ page: "2", terms: "region:jalisco" }} />);
    expect(refresh).not.toHaveBeenCalled();
  });

  it("leaves the page alone at another path: the viewer writes a memory's address over a filtered album", () => {
    address = new URL("http://x/memorias/nota-4");
    render(<SearchSync path="/memorias" rendered={{ tipo: "frases" }} />);
    expect(refresh).not.toHaveBeenCalled();
  });
});
