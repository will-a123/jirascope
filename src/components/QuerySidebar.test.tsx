import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { QuerySidebar } from "./QuerySidebar";
import type { SavedQuery } from "@/lib/saved-queries";

const queries: SavedQuery[] = [
  { id: "a", title: "First saved", mode: "jql", value: "project = X", datePreset: "last7", customStart: "", customEnd: "", summarize: false },
  { id: "b", title: "Second saved", mode: "single", value: "PROJ-1", datePreset: "custom", customStart: "2026-06-01", customEnd: "2026-06-10", summarize: true },
];

function noop() {}

const baseProps = {
  queries,
  collapsed: false,
  onToggle: noop,
  onLoad: noop,
  onDelete: noop,
  onRename: noop,
  onReorder: noop,
  onSave: noop,
  defaultTitle: "JQL: x",
};

describe("QuerySidebar", () => {
  it("collapsed: shows only an expand button and toggles", () => {
    const onToggle = vi.fn();
    render(<QuerySidebar {...baseProps} collapsed onToggle={onToggle} />);
    expect(screen.queryByText("First saved")).not.toBeInTheDocument();
    fireEvent.click(screen.getByLabelText("Expand saved queries"));
    expect(onToggle).toHaveBeenCalled();
  });

  it("lists saved query titles", () => {
    render(<QuerySidebar {...baseProps} />);
    expect(screen.getByText("First saved")).toBeInTheDocument();
    expect(screen.getByText("Second saved")).toBeInTheDocument();
  });

  it("clicking a query title calls onLoad with that query", () => {
    const onLoad = vi.fn();
    render(<QuerySidebar {...baseProps} onLoad={onLoad} />);
    fireEvent.click(screen.getByText("Second saved"));
    expect(onLoad).toHaveBeenCalledWith(queries[1]);
  });

  it("clicking ✕ calls onDelete with the id", () => {
    const onDelete = vi.fn();
    render(<QuerySidebar {...baseProps} onDelete={onDelete} />);
    fireEvent.click(screen.getByLabelText("Delete First saved"));
    expect(onDelete).toHaveBeenCalledWith("a");
  });

  it("Save with empty input uses the default title", () => {
    const onSave = vi.fn();
    render(<QuerySidebar {...baseProps} queries={[]} onSave={onSave} defaultTitle="JQL: my default" />);
    fireEvent.click(screen.getByText("Save"));
    expect(onSave).toHaveBeenCalledWith("JQL: my default");
  });

  it("Save with a typed title uses that title", () => {
    const onSave = vi.fn();
    render(<QuerySidebar {...baseProps} queries={[]} onSave={onSave} defaultTitle="JQL: my default" />);
    fireEvent.change(screen.getByLabelText("Saved query title"), { target: { value: "Custom name" } });
    fireEvent.click(screen.getByText("Save"));
    expect(onSave).toHaveBeenCalledWith("Custom name");
  });

  it("renaming: ✎ opens an input, Enter commits onRename", () => {
    const onRename = vi.fn();
    render(<QuerySidebar {...baseProps} onRename={onRename} />);
    fireEvent.click(screen.getByLabelText("Rename First saved"));
    const input = screen.getByLabelText("Rename First saved");
    fireEvent.change(input, { target: { value: "New name" } });
    fireEvent.keyDown(input, { key: "Enter" });
    expect(onRename).toHaveBeenCalledWith("a", "New name");
  });

  it("drag-and-drop reorders via onReorder", () => {
    const onReorder = vi.fn();
    render(<QuerySidebar {...baseProps} onReorder={onReorder} />);
    const first = screen.getByTestId("query-a");
    const second = screen.getByTestId("query-b");
    fireEvent.dragStart(first);
    fireEvent.dragOver(second);
    fireEvent.drop(second);
    expect(onReorder).toHaveBeenCalledWith([queries[1], queries[0]]);
  });
});
