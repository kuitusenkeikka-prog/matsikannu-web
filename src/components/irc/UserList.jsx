export default function UserList({ users, unread = {}, open, onClose, onSelectUser }) {
  return (
    <aside
      className={`${
        open ? "flex" : "hidden"
      } w-48 shrink-0 flex-col border-l border-irc-border bg-irc-panel md:flex`}
    >
      <div className="flex items-center justify-between border-b border-irc-border px-2.5 py-1.5 text-[11px] uppercase tracking-wider text-irc-dim">
        <span>Käyttäjät ({users.length})</span>
        {onClose && (
          <button type="button" onClick={onClose} className="md:hidden">
            ×
          </button>
        )}
      </div>

      <ul className="irc-scroll flex-1 overflow-y-auto py-1">
        {users.map((user) => {
          const dmKey = `dm:${String(user.nick || "").toLowerCase()}`;
          const dmCount = unread[dmKey] ?? 0;
          const clickable = Boolean(onSelectUser) && !user.self;

          return (
            <li key={user.nick}>
              <button
                type="button"
                disabled={!clickable}
                onClick={() => clickable && onSelectUser(user.nick)}
                className={`flex w-full items-center justify-between px-2.5 py-1 text-left text-[12px] transition-colors ${
                  user.self
                    ? "cursor-default font-semibold text-irc-green"
                    : clickable
                      ? "text-irc-text hover:bg-white/5 hover:text-irc-green"
                      : "text-irc-dim"
                }`}
              >
                <span className="truncate">
                  {user.role === "op" ? "@" : ""}
                  {user.nick}
                </span>
                {dmCount > 0 && (
                  <span className="ml-1 rounded bg-irc-green/20 px-1 text-[10px] font-semibold text-irc-green">
                    {dmCount}
                  </span>
                )}
              </button>
            </li>
          );
        })}
      </ul>
    </aside>
  );
}