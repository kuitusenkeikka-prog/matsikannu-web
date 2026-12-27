import { useRef, useState } from "react";

export default function CommandInput({ nick, onSend, disabled }) {
  const [value, setValue] = useState("");
  const [history, setHistory] = useState([]);
  const [cursor, setCursor] = useState(-1);
  const inputRef = useRef(null);

  const safeNick = (nick || "vieras").trim().split(/\s+/)[0] || "vieras";

  const submit = (event) => {
    event.preventDefault();
    const line = value.trim();
    if (!line) return;
    onSend(line);
    setHistory((prev) => [...prev, line].slice(-100));
    setCursor(-1);
    setValue("");
  };

  const stepHistory = (direction) => {
    if (history.length === 0) return;
    const next =
      cursor === -1
        ? history.length - 1
        : Math.min(history.length - 1, Math.max(0, cursor + direction));
    setCursor(next);
    setValue(history[next]);
  };

  const onKeyDown = (event) => {
    if (event.key === "ArrowUp") {
      event.preventDefault();
      stepHistory(-1);
    } else if (event.key === "ArrowDown") {
      event.preventDefault();
      if (cursor === -1) return;
      stepHistory(1);
    } else if (event.key === "Escape") {
      setCursor(-1);
      setValue("");
    }
  };

  return (
    <form
      onSubmit={submit}
      className="flex h-11 shrink-0 items-center gap-1 border-t border-irc-border bg-irc-panel px-3"
    >
      <span className="shrink-0 text-[13px] text-irc-dim">[{safeNick}]</span>
      <span className="shrink-0 text-[13px] text-irc-dim">&gt;</span>
      {value.length === 0 && !disabled ? (
        <span
          aria-hidden="true"
          className="shrink-0 animate-[irc-blink_1.05s_steps(1,end)_infinite] text-[13px] text-irc-green"
        >
          _
        </span>
      ) : null}
      <input
        ref={inputRef}
        value={value}
        onChange={(event) => {
          setCursor(-1);
          setValue(event.target.value);
        }}
        onKeyDown={onKeyDown}
        disabled={disabled}
        spellCheck={false}
        autoComplete="off"
        autoCapitalize="off"
        aria-label="Viesti"
        className="min-w-0 flex-1 bg-transparent text-[13px] text-irc-text caret-irc-green outline-none placeholder:text-irc-faint disabled:opacity-50"
      />
    </form>
  );
}