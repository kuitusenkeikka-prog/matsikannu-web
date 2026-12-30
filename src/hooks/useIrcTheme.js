import { useCallback, useEffect, useState } from "react";

const KEY = "matsikannu-theme";

function systemTheme() {
  if (typeof window === "undefined" || !window.matchMedia) return "dark";
  return window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";
}

function apply(theme) {
  document.documentElement.classList.toggle("light", theme === "light");
}

function initialTheme() {
  if (typeof window === "undefined") return "dark";
  try {
    const stored = localStorage.getItem(KEY);
    return stored === "light" || stored === "dark" ? stored : systemTheme();
  } catch {
    return systemTheme();
  }
}

export default function useIrcTheme() {
  const [theme, setTheme] = useState(initialTheme);

  useEffect(() => {
    apply(theme);
  }, [theme]);

  // Järjestelmän teeman muutos vaikuttaa vain, jos omaa valintaa ei ole tehty.
  useEffect(() => {
    const media = window.matchMedia("(prefers-color-scheme: light)");
    const onChange = (event) => {
      if (localStorage.getItem(KEY)) return;
      const next = event.matches ? "light" : "dark";
      setTheme(next);
      apply(next);
    };
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, []);

  const toggle = useCallback(() => {
    setTheme((current) => {
      const next = current === "dark" ? "light" : "dark";
      localStorage.setItem(KEY, next);
      apply(next);
      return next;
    });
  }, []);

  return { theme, toggle };
}