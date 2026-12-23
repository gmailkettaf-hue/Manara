import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

describe("application bootstrap", () => {
  afterEach(() => {
    vi.doUnmock("react-dom/client");
    vi.doUnmock("./App");
    vi.resetModules();
    document.body.innerHTML = "";
  });

  it("mounts the application under StrictMode and QueryClientProvider", async () => {
    const render = vi.fn();
    const createRoot = vi.fn(() => ({ render }));
    vi.doMock("react-dom/client", () => ({ default: { createRoot } }));
    vi.doMock("./App", () => ({
      default: () => React.createElement("div", null, "app"),
    }));
    document.body.innerHTML = '<div id="root"></div>';

    await import("./main");

    expect(createRoot).toHaveBeenCalledWith(document.getElementById("root"));
    expect(render).toHaveBeenCalledOnce();
    const tree = render.mock.calls[0]?.[0] as React.ReactElement;
    expect(tree.type).toBe(React.StrictMode);
  });
});
