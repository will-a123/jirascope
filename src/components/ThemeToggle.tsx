"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";

const KEY = "jirascope.theme";

export function ThemeToggle() {
  const [dark, setDark] = useState(false);

  useEffect(() => {
    const isDark = localStorage.getItem(KEY) === "dark";
    setDark(isDark);
    document.documentElement.classList.toggle("dark", isDark);
  }, []);

  function toggle() {
    const next = !dark;
    setDark(next);
    localStorage.setItem(KEY, next ? "dark" : "light");
    document.documentElement.classList.toggle("dark", next);
  }

  return (
    <Button variant="outline" size="sm" type="button" onClick={toggle} aria-label="Toggle dark mode">
      {dark ? "☀ Light" : "🌙 Dark"}
    </Button>
  );
}
