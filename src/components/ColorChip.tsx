"use client";

import { Popover, PopoverTrigger, PopoverContent } from "@/components/ui/popover";

// Distinct palette offered when picking a status color.
export const COLOR_PALETTE = [
  "#5e6c84", "#00b8d9", "#2684ff", "#8777d9", "#6554c0", "#403294", "#172b4d",
  "#ffab00", "#ff8b00", "#ff5630", "#bf2600", "#e91e63", "#36b37e", "#00875a",
];

interface Props {
  color: string;
  label: string;
  onChange: (color: string) => void;
}

export function ColorChip({ color, label, onChange }: Props) {
  return (
    <Popover>
      <PopoverTrigger
        render={
          <button
            type="button"
            aria-label={`Color for ${label}`}
            className="size-4 shrink-0 rounded-sm border"
            style={{ background: color }}
          />
        }
      />
      <PopoverContent className="w-auto p-2">
        <div className="grid grid-cols-7 gap-1">
          {COLOR_PALETTE.map((c) => (
            <button
              key={c}
              type="button"
              aria-label={`Set ${label} to ${c}`}
              onClick={() => onChange(c)}
              className="size-5 rounded-sm border"
              style={{ background: c }}
            />
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
}
