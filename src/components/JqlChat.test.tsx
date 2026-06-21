import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { JqlChat } from "./JqlChat";

function mockJson(body: unknown, ok = true, status = 200) {
  return { ok, status, json: async () => body } as Response;
}

beforeEach(() => vi.restoreAllMocks());
afterEach(() => vi.restoreAllMocks());

const noop = () => {};

describe("JqlChat", () => {
  it("applies the JQL and shows the reply when the model returns one", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      mockJson({ reply: "Here's your query.", jql: "project = XMA AND status != Done" }),
    );
    const onApply = vi.fn();
    render(<JqlChat onApply={onApply} onClose={noop} />);

    fireEvent.change(screen.getByLabelText("JQL chat message"), { target: { value: "open XMA tickets" } });
    fireEvent.click(screen.getByText("Send"));

    expect(await screen.findByText("Here's your query.")).toBeInTheDocument();
    await waitFor(() => expect(onApply).toHaveBeenCalledWith("project = XMA AND status != Done"));
  });

  it("asks a clarifying question without applying when jql is null", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      mockJson({ reply: "Which project?", jql: null }),
    );
    const onApply = vi.fn();
    render(<JqlChat onApply={onApply} onClose={noop} />);

    fireEvent.change(screen.getByLabelText("JQL chat message"), { target: { value: "open tickets" } });
    fireEvent.click(screen.getByText("Send"));

    expect(await screen.findByText("Which project?")).toBeInTheDocument();
    expect(onApply).not.toHaveBeenCalled();
  });

  it("shows an error when the request fails", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(mockJson({ error: "boom" }, false, 502));
    render(<JqlChat onApply={noop} onClose={noop} />);
    fireEvent.change(screen.getByLabelText("JQL chat message"), { target: { value: "x" } });
    fireEvent.click(screen.getByText("Send"));
    expect(await screen.findByText("boom")).toBeInTheDocument();
  });
});
