import { useEffect, useRef } from "react";
import MessageLine from "@/components/irc/MessageLine";

export default function MessageLog({ messages }) {
  const bottomRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ block: "end" });
  }, [messages.length]);

  return (
    <div className="irc-scroll min-h-0 flex-1 overflow-y-auto px-3 py-3">
      <div className="flex flex-col gap-[1px]">
        {messages.map((message) => (
          <MessageLine key={message.id} message={message} />
        ))}
      </div>
      <div ref={bottomRef} />
    </div>
  );
}