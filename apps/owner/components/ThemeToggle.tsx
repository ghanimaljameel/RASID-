"use client";

import { useEffect, useState } from "react";

const KEY = "rasid.owner.theme";

/** Class-strategy dark-mode toggle persisted in localStorage (spec §3/M9). */
export function ThemeToggle() {
  const [dark, setDark] = useState(false);

  useEffect(() => {
    const stored = window.localStorage.getItem(KEY) === "dark";
    setDark(stored);
    document.documentElement.classList.toggle("dark", stored);
  }, []);

  function toggle() {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle("dark", next);
    window.localStorage.setItem(KEY, next ? "dark" : "light");
  }

  return (
    <button
      onClick={toggle}
      aria-label={dark ? "الوضع الفاتح" : "الوضع الداكن"}
      className="rounded-full bg-navy/10 px-3 py-1 text-sm text-navy dark:bg-white/10 dark:text-white"
    >
      {dark ? "☀" : "☾"}
    </button>
  );
}
