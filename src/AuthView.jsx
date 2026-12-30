import { useEffect, useState } from "react";
import {
  ArrowRight,
  Gamepad2,
  KeyRound,
  LogOut,
  ShieldCheck,
  UserRound,
  Zap,
} from "lucide-react";
import { AUTH_API_BASE_URL } from "./lib/auth-api";

const steamErrors = {
  login_required: "Kirjaudu Matsikannu-tilille ja yritä Steam-linkitystä uudelleen.",
  session_expired: "Steam-istunto vanheni. Aloita kirjautuminen uudelleen.",
  invalid_response: "Steam ei vahvistanut linkityspyyntöä.",
  verification_failed: "Steam-vahvistus ei onnistunut. Yritä myöhemmin uudelleen.",
  already_linked: "Tämä Steam-tili on jo liitetty toiseen Matsikannu-tiliin.",
  disabled: "Steam-linkitys ei ole tällä hetkellä käytössä.",
  account_creation_failed: "Steam-tilin luonti ei onnistunut. Yritä myöhemmin uudelleen.",
};

async function readResponse(response) {
  try {
    return await response.json();
  } catch {
    return {};
  }
}

function clearSteamResultFromUrl() {
  const url = new URL(window.location.href);
  url.searchParams.delete("steam");
  url.searchParams.delete("steam_error");
  window.history.replaceState({}, "", `${url.pathname}${url.search}${url.hash}`);
}

export default function AuthView() {
  const searchParams = new URLSearchParams(window.location.search);
  const steamResult = searchParams.get("steam");
  const steamCallbackNotice =
    steamResult === "linked"
      ? "Steam-tili liitettiin Matsikannu-tiliisi."
      : steamResult === "created"
        ? "Steamilla luotiin uusi Matsikannu-tili ja kirjauduit sisään."
        : steamResult === "logged_in"
          ? "Kirjauduit Matsikannu-tilillesi Steamilla."
          : "";
  const steamErrorCode = searchParams.get("steam_error");
  const steamCallbackError = steamErrorCode
    ? steamErrors[steamErrorCode] || "Steam-linkityksessä tapahtui virhe."
    : "";
  const [mode, setMode] = useState("login");
  const [user, setUser] = useState(null);
  const [steamEnabled, setSteamEnabled] = useState(false);
  const [checkingSession, setCheckingSession] = useState(true);
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let active = true;
    fetch(`${AUTH_API_BASE_URL}/api/auth/me`, { credentials: "include" })
      .then(async (response) => {
        const data = await readResponse(response);
        if (!response.ok) throw new Error(data.error || "Tilin tilaa ei voitu tarkistaa.");
        if (active) {
          setUser(data.authenticated ? data.user : null);
          setSteamEnabled(Boolean(data.steamEnabled));
        }
      })
      .catch(() => {
        if (active) {
          setFormError("Tunnistautumispalvelimeen ei saada yhteyttä.");
        }
      })
      .finally(() => {
        if (active) setCheckingSession(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const submit = async (event) => {
    event.preventDefault();
    clearSteamResultFromUrl();
    setFormError("");
    setNotice("");
    setBusy(true);
    try {
      const registering = mode === "register";
      const response = await fetch(
        `${AUTH_API_BASE_URL}/api/auth/${registering ? "register" : "login"}`,
        {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(
            registering
              ? { username, email: email || undefined, password }
              : { identifier, password },
          ),
        },
      );
      const data = await readResponse(response);
      if (!response.ok) throw new Error(data.error || "Kirjautuminen ei onnistunut.");
      setUser(data.user);
      setPassword("");
      setNotice(registering ? "Tili luotiin ja olet kirjautunut sisään." : "Olet kirjautunut sisään.");
    } catch (error) {
      setFormError(
        error instanceof TypeError
          ? "Tunnistautumispalvelimeen ei saada yhteyttä."
          : error.message,
      );
    } finally {
      setBusy(false);
    }
  };

  const logout = async () => {
    clearSteamResultFromUrl();
    setFormError("");
    setNotice("");
    setBusy(true);
    try {
      const response = await fetch(`${AUTH_API_BASE_URL}/api/auth/logout`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: "{}",
      });
      const data = await readResponse(response);
      if (!response.ok) throw new Error(data.error || "Uloskirjautuminen ei onnistunut.");
      setUser(null);
      setMode("login");
      setNotice("Olet kirjautunut ulos.");
    } catch (error) {
      setFormError(
        error instanceof TypeError
          ? "Tunnistautumispalvelimeen ei saada yhteyttä."
          : error.message,
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="relative min-h-dvh overflow-hidden bg-[#080c10] text-slate-100">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[34rem] bg-[radial-gradient(ellipse_at_68%_0%,rgba(20,184,166,0.15),transparent_58%)]"
      />
      <header className="relative mx-auto flex max-w-7xl items-center justify-between gap-4 px-5 py-5 sm:px-8 lg:px-10">
        <a href="/esittely" className="flex items-center gap-2.5 font-semibold text-white">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-teal-300 text-slate-950">
            <Zap className="h-4 w-4" />
          </span>
          Matsikannu
        </a>
        <nav aria-label="Sivunavigaatio" className="flex items-center gap-2">
          <a
            href="/esittely"
            className="rounded-lg px-3 py-2 text-xs text-slate-400 transition hover:bg-white/[0.05] hover:text-white"
          >
            Esittely
          </a>
          <a
            href="/"
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/[0.04] px-3 py-2 text-xs font-medium text-slate-200 transition hover:border-teal-300/40 hover:bg-teal-300/10"
          >
            {user ? "Takaisin chattiin →" : "Jatka vieraana →"}
          </a>
        </nav>
      </header>

      <section className="relative mx-auto grid max-w-7xl items-center gap-10 px-5 pb-12 pt-6 sm:px-8 sm:pb-20 sm:pt-12 lg:grid-cols-[1fr_0.85fr] lg:gap-20 lg:px-10">
        <div className="max-w-xl">
          <p className="inline-flex items-center gap-2 rounded-full border border-teal-300/20 bg-teal-300/[0.06] px-3 py-1.5 text-[11px] font-medium text-teal-200">
            <ShieldCheck className="h-3.5 w-3.5" />
            Tili on vapaaehtoinen
          </p>
          <h1 className="mt-6 text-4xl font-bold leading-tight tracking-[-0.05em] text-white sm:text-5xl">
            Peliseura ensin.
            <span className="block text-teal-300">Oma tili, kun haluat.</span>
          </h1>
          <p className="mt-5 max-w-lg text-sm leading-7 text-slate-300 sm:text-base">
            Voit jatkaa chattia myös vieraana. Tili tuo tunnistettavan nimimerkin
            istuntoon, ja voit halutessasi liittää Steam-profiilin myöhemmin.
          </p>
          <div className="mt-7 flex flex-wrap gap-3 text-xs text-slate-400">
            <span className="inline-flex items-center gap-2 rounded-lg border border-white/10 bg-white/[0.025] px-3 py-2">
              <KeyRound className="h-3.5 w-3.5 text-teal-300" />
              Scrypt-salasanatiiviste
            </span>
            <span className="inline-flex items-center gap-2 rounded-lg border border-white/10 bg-white/[0.025] px-3 py-2">
              <UserRound className="h-3.5 w-3.5 text-teal-300" />
              Steam on valinnainen
            </span>
          </div>
          <section
            aria-label="Pikakatsaus Matsikannuun"
            className="mt-7 rounded-2xl border border-white/10 bg-white/[0.025] p-4"
          >
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-200">
              <Gamepad2 className="h-4 w-4 text-teal-200" />
              Pelikanavat ja matsit odottavat
            </div>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {["#matsi", "#cs2", "#lol", "#retro"].map((channel) => (
                <span
                  key={channel}
                  className="rounded-full border border-teal-300/15 bg-teal-300/[0.05] px-2.5 py-1 font-mono text-[10px] text-teal-100"
                >
                  {channel}
                </span>
              ))}
            </div>
            <p className="mt-3 text-xs leading-5 text-slate-400">
              Avaa chat ja pelipooli suoraan vieraana — tiliä ei tarvita.
            </p>
            <a
              href="/"
              className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-teal-200 hover:text-teal-100"
            >
              Avaa chat vieraana
              <ArrowRight className="h-3.5 w-3.5" />
            </a>
          </section>
        </div>

        <section
          aria-labelledby="account-form-title"
          className="mx-auto w-full max-w-md rounded-2xl border border-white/10 bg-[#0c121a]/95 p-5 shadow-2xl shadow-black/30 sm:p-7"
        >
          {(formError || steamCallbackError) && (
            <p role="alert" className="mb-4 rounded-lg border border-rose-400/20 bg-rose-400/[0.06] px-3 py-2 text-xs text-rose-200">
              {formError || steamCallbackError}
            </p>
          )}
          {(notice || steamCallbackNotice) && (
            <p role="status" className="mb-4 rounded-lg border border-teal-300/20 bg-teal-300/[0.06] px-3 py-2 text-xs text-teal-200">
              {notice || steamCallbackNotice}
            </p>
          )}
          {user ? (
            <div>
              <span className="grid h-11 w-11 place-items-center rounded-xl bg-teal-300/10 text-teal-200">
                <UserRound className="h-5 w-5" />
              </span>
              <p className="mt-5 text-xs font-medium uppercase tracking-[0.16em] text-teal-300">
                Kirjautunut tili
              </p>
              <h2 id="account-form-title" className="mt-2 text-2xl font-semibold text-white">
                {user.username}
              </h2>
              {user.email && <p className="mt-1 text-sm text-slate-400">{user.email}</p>}
              <div className="mt-5 rounded-xl border border-white/10 bg-white/[0.025] p-4 text-sm">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs text-slate-500">Steam-profiili</p>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
                      user.steamId
                        ? "border border-emerald-300/20 bg-emerald-300/[0.07] text-emerald-200"
                        : "border border-white/10 text-slate-400"
                    }`}
                  >
                    {user.steamId ? "Liitetty" : "Ei liitetty"}
                  </span>
                </div>
                <p className="mt-2 break-words text-slate-200">
                  {user.steamPersona ||
                    (user.steamId
                      ? "Steam-tili liitetty"
                      : "Yhdistä Steam-tili halutessasi.")}
                </p>
                {user.steamId && (
                  <p className="mt-1 break-all text-[10px] text-slate-500">
                    SteamID64 · {user.steamId}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={logout}
                disabled={busy}
                className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-lg border border-white/15 px-4 py-2.5 text-sm font-medium text-slate-200 transition hover:bg-white/[0.05] disabled:opacity-50"
              >
                <LogOut className="h-4 w-4" />
                Kirjaudu ulos
              </button>
            </div>
          ) : (
            <>
              <div>
                <p className="text-xs font-medium uppercase tracking-[0.16em] text-teal-300">
                  Matsikannu-tili
                </p>
                <h2 id="account-form-title" className="mt-2 text-2xl font-semibold text-white">
                  {mode === "login" ? "Tervetuloa takaisin" : "Luo oma tili"}
                </h2>
              </div>

              <div
                role="tablist"
                aria-label="Tunnistautumistapa"
                className="mt-6 grid grid-cols-2 rounded-xl border border-white/10 bg-black/20 p-1"
              >
                {[
                  ["login", "Kirjaudu"],
                  ["register", "Luo tili"],
                ].map(([value, label]) => (
                  <button
                    key={value}
                    type="button"
                    role="tab"
                    aria-selected={mode === value}
                    onClick={() => {
                      setMode(value);
                      setFormError("");
                      setNotice("");
                    }}
                    className={`rounded-lg px-3 py-2 text-sm font-medium transition ${
                      mode === value
                        ? "bg-teal-300 text-slate-950"
                        : "text-slate-400 hover:text-white"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <form onSubmit={submit} className="mt-5 space-y-4">
                {mode === "register" ? (
                  <>
                    <label className="block text-xs font-medium text-slate-300">
                      Käyttäjänimi
                      <input
                        autoComplete="username"
                        required
                        minLength={3}
                        maxLength={20}
                        pattern="[A-Za-z0-9_]{3,20}"
                        value={username}
                        onChange={(event) => setUsername(event.target.value)}
                        className="mt-2 w-full rounded-lg border border-white/10 bg-[#080c10] px-3 py-2.5 text-sm text-white outline-none transition placeholder:text-slate-600 focus:border-teal-300/50"
                      />
                    </label>
                    <label className="block text-xs font-medium text-slate-300">
                      Sähköposti <span className="font-normal text-slate-500">(valinnainen)</span>
                      <input
                        type="email"
                        autoComplete="email"
                        maxLength={254}
                        value={email}
                        onChange={(event) => setEmail(event.target.value)}
                        className="mt-2 w-full rounded-lg border border-white/10 bg-[#080c10] px-3 py-2.5 text-sm text-white outline-none transition placeholder:text-slate-600 focus:border-teal-300/50"
                      />
                    </label>
                  </>
                ) : (
                  <label className="block text-xs font-medium text-slate-300">
                    Käyttäjänimi tai sähköposti
                    <input
                      autoComplete="username"
                      required
                      value={identifier}
                      onChange={(event) => setIdentifier(event.target.value)}
                      className="mt-2 w-full rounded-lg border border-white/10 bg-[#080c10] px-3 py-2.5 text-sm text-white outline-none transition placeholder:text-slate-600 focus:border-teal-300/50"
                    />
                  </label>
                )}
                <label className="block text-xs font-medium text-slate-300">
                  Salasana
                  <input
                    type="password"
                    autoComplete={mode === "login" ? "current-password" : "new-password"}
                    required
                    minLength={mode === "register" ? 12 : undefined}
                    maxLength={128}
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    className="mt-2 w-full rounded-lg border border-white/10 bg-[#080c10] px-3 py-2.5 text-sm text-white outline-none transition placeholder:text-slate-600 focus:border-teal-300/50"
                  />
                  {mode === "register" && (
                    <span className="mt-1.5 block text-[11px] text-slate-500">
                      Käytä vähintään 12 merkkiä.
                    </span>
                  )}
                </label>

                <button
                  type="submit"
                  disabled={busy || checkingSession}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-teal-300 px-4 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-teal-200 disabled:cursor-wait disabled:opacity-55"
                >
                  {busy ? "Hetki..." : mode === "login" ? "Kirjaudu" : "Luo tili"}
                  <ArrowRight className="h-4 w-4" />
                </button>
              </form>

              {steamEnabled && (
                <div className="mt-5 border-t border-white/10 pt-5">
                  <a
                    href={`${AUTH_API_BASE_URL}/api/auth/steam`}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-white/15 px-4 py-2.5 text-sm font-medium text-slate-200 transition hover:border-teal-300/35 hover:bg-white/[0.04]"
                  >
                    <Gamepad2 className="h-4 w-4 text-teal-200" />
                    Kirjaudu Steamilla
                  </a>
                  <p className="mt-2 text-center text-[11px] leading-5 text-slate-500">
                    Steamilla voi kirjautua olemassa olevalle tilille tai luoda uuden.
                  </p>
                </div>
              )}
            </>
          )}

          {user && steamEnabled && (
            <div className="mt-5 border-t border-white/10 pt-5">
              <a
                href={`${AUTH_API_BASE_URL}/api/auth/steam`}
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-white/15 px-4 py-2.5 text-sm font-medium text-slate-200 transition hover:border-teal-300/35 hover:bg-white/[0.04]"
              >
                <Gamepad2 className="h-4 w-4 text-teal-200" />
                {user.steamId ? "Päivitä Steam-profiili" : "Liitä Steam-tili"}
              </a>
              <p className="mt-2 text-center text-[11px] leading-5 text-slate-500">
                Steam ei korvaa Matsikannu-tiliäsi eikä rajoita pelivalintoja.
              </p>
            </div>
          )}

          {!user && !checkingSession && (
            <a
              href="/"
              className="mt-4 inline-flex w-full items-center justify-center rounded-lg border border-white/15 bg-white/[0.025] px-4 py-2.5 text-sm font-medium text-slate-300 transition hover:border-teal-300/30 hover:bg-white/[0.05] hover:text-white"
            >
              Jatka vieraana
            </a>
          )}

          {checkingSession && (
            <p className="mt-4 text-center text-[11px] text-slate-500">
              Tarkistetaan istuntoa…
            </p>
          )}
        </section>
      </section>
    </main>
  );
}
