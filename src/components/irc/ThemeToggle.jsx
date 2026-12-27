import { Moon, Sun } from "lucide-react";
import useIrcTheme from "@/hooks/useIrcTheme";

export default function ThemeToggle() {
  const { theme, toggle } = useIrcTheme();
  const dark = theme === "dark";

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={dark ? "Vaihda vaaleaan tilaan" : "Vaihda tummaan tilaan"}
      title={dark ? "Vaalea tila" : "Tumma tila"}
      className="flex shrink-0 items-center bg-transparent p-0 text-irc-dim transition-colors hover:text-irc-green"
    >
      {dark ? <Sun size={14} strokeWidth={1.75} /> : <Moon size={14} strokeWidth={1.75} />}
    </button>
  );
}