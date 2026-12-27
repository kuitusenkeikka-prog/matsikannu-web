import { nickColor } from "@/lib/irc";

export default function MessageLine({ message }) {
  const { kind, nick, prefix, text, time } = message;
  const stamp = time ? <span className="text-irc-stamp">[{time}] </span> : null;

  if (kind === "msg") {
    return (
      <div className="whitespace-pre-wrap break-words leading-[1.55]">
        {stamp}
        <span className="text-irc-dim">{"<"}</span>
        {prefix ? <span className="text-irc-dim">{prefix}</span> : null}
        <span style={{ color: nickColor(nick) }}>{nick}</span>
        <span className="text-irc-dim">{">"}</span> <span className="text-irc-text">{text}</span>
      </div>
    );
  }

  if (kind === "bot") {
    return (
      <div className="whitespace-pre-wrap break-words leading-[1.55]">
        {stamp}
        <span className="text-irc-yellow">*** MatsiBot:</span>{" "}
        <span className="text-irc-green">{text}</span>
      </div>
    );
  }

  if (kind === "error") {
    return (
      <div className="whitespace-pre-wrap break-words leading-[1.55]">
        {stamp}
        <span className="text-irc-red">-!- {text}</span>
      </div>
    );
  }

  if (kind === "hint") {
    return (
      <div className="whitespace-pre-wrap break-words leading-[1.55]">
        {stamp}
        <span className="text-irc-cyan">{text}</span>
      </div>
    );
  }

  return (
    <div className="whitespace-pre-wrap break-words leading-[1.55]">
      {stamp}
      <span className="text-irc-green">-!- {text}</span>
    </div>
  );
}