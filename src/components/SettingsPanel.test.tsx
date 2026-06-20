import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { SettingsPanel } from "./SettingsPanel";
import { COLOR_PALETTE } from "./ColorChip";
import type { StatusColor } from "@/lib/settings-store";

const statuses: StatusColor[] = [
  { name: "Done", color: "#36b37e" },
  { name: "QA", color: "#ffab00" },
];

const baseProps = {
  statuses,
  onSetColor: () => {},
  onRename: () => {},
  onAdd: () => {},
  onReorder: () => {},
};

describe("SettingsPanel", () => {
  it("renders a row per status with a color chip and name", () => {
    render(<SettingsPanel {...baseProps} />);
    expect(screen.getByLabelText("Color for QA")).toBeInTheDocument();
    expect(screen.getByLabelText("Status name QA")).toBeInTheDocument();
    expect(screen.getByLabelText("Status name Done")).toBeInTheDocument();
  });

  it("adds a new status with the first palette color", () => {
    const onAdd = vi.fn();
    render(<SettingsPanel {...baseProps} onAdd={onAdd} />);
    fireEvent.change(screen.getByLabelText("New status name"), { target: { value: "Blocked" } });
    fireEvent.click(screen.getByText("Add"));
    expect(onAdd).toHaveBeenCalledWith("Blocked", COLOR_PALETTE[0]);
  });

  it("renames on blur when the value changed", () => {
    const onRename = vi.fn();
    render(<SettingsPanel {...baseProps} onRename={onRename} />);
    const input = screen.getByLabelText("Status name QA");
    fireEvent.change(input, { target: { value: "Quality" } });
    fireEvent.blur(input);
    expect(onRename).toHaveBeenCalledWith("QA", "Quality");
  });

  it("does not rename when the value is unchanged", () => {
    const onRename = vi.fn();
    render(<SettingsPanel {...baseProps} onRename={onRename} />);
    fireEvent.blur(screen.getByLabelText("Status name Done"));
    expect(onRename).not.toHaveBeenCalled();
  });

  it("drag-and-drop reorders via onReorder", () => {
    const onReorder = vi.fn();
    render(<SettingsPanel {...baseProps} onReorder={onReorder} />);
    const first = screen.getByTestId("status-Done");
    const second = screen.getByTestId("status-QA");
    fireEvent.dragStart(first.querySelector("span[draggable]")!);
    fireEvent.dragOver(second);
    fireEvent.drop(second);
    expect(onReorder).toHaveBeenCalledWith([statuses[1], statuses[0]]);
  });

  it("shows an empty hint when there are no statuses", () => {
    render(<SettingsPanel {...baseProps} statuses={[]} />);
    expect(screen.getByText(/run a query/i)).toBeInTheDocument();
  });
});
