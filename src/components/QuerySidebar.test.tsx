import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { QuerySidebar } from "./QuerySidebar";
import type { SavedQuery } from "@/lib/saved-queries";

const queries: SavedQuery[] = [
  { id: "a", title: "First saved", mode: "jql", value: "project = X", datePreset: "last7", customStart: "", customEnd: "", summarize: false },
  { id: "b", title: "Second saved", mode: "single", value: "PROJ-1", datePreset: "custom", customStart: "2026-06-01", customEnd: "2026-06-10", summarize: true },
];

function noop() {}

describe("QuerySidebar", () => {
  it("collapsed: shows only an expand button and toggles", () => {
    const onToggle = vi.fn();
    render(<QuerySidebar queries={queries} collapsed onToggle={onToggle} onLoad={noop} onDelete={noop} onSave={noop} defaultTitle="JQL: x" />);
    expect(screen.queryByText("First saved")).not.toBeInTheDocument();
    fireEvent.click(screen.getByLabelText("Expand saved queries"));
    expect(onToggle).toHaveBeenCalled();
  });

  it("lists saved query titles", () => {
    render(<QuerySidebar queries={queries} collapsed={false} onToggle={noop} onLoad={noop} onDelete={noop} onSave={noop} defaultTitle="JQL: x" />);
    expect(screen.getByText("First saved")).toBeInTheDocument();
    expect(screen.getByText("Second saved")).toBeInTheDocument();
  });

  it("clicking a query title calls onLoad with that query", () => {
    const onLoad = vi.fn();
    render(<QuerySidebar queries={queries} collapsed={false} onToggle={noop} onLoad={onLoad} onDelete={noop} onSave={noop} defaultTitle="JQL: x" />);
    fireEvent.click(screen.getByText("Second saved"));
    expect(onLoad).toHaveBeenCalledWith(queries[1]);
  });

  it("clicking ✕ calls onDelete with the id", () => {
    const onDelete = vi.fn();
    render(<QuerySidebar queries={queries} collapsed={false} onToggle={noop} onLoad={noop} onDelete={onDelete} onSave={noop} defaultTitle="JQL: x" />);
    fireEvent.click(screen.getByLabelText("Delete First saved"));
    expect(onDelete).toHaveBeenCalledWith("a");
  });

  it("Save with empty input uses the default title", () => {
    const onSave = vi.fn();
    render(<QuerySidebar queries={[]} collapsed={false} onToggle={noop} onLoad={noop} onDelete={noop} onSave={onSave} defaultTitle="JQL: my default" />);
    fireEvent.click(screen.getByText("Save"));
    expect(onSave).toHaveBeenCalledWith("JQL: my default");
  });

  it("Save with a typed title uses that title", () => {
    const onSave = vi.fn();
    render(<QuerySidebar queries={[]} collapsed={false} onToggle={noop} onLoad={noop} onDelete={noop} onSave={onSave} defaultTitle="JQL: my default" />);
    fireEvent.change(screen.getByLabelText("Saved query title"), { target: { value: "Custom name" } });
    fireEvent.click(screen.getByText("Save"));
    expect(onSave).toHaveBeenCalledWith("Custom name");
  });
});
