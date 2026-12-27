import { useEffect, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Copy,
  Gamepad2,
  Hash,
  MessageCircle,
  Mic,
  Radio,
  ShieldCheck,
  Users,
  Zap,
} from "lucide-react";

const slides = [
  { eyebrow: "Aloitus", title: "Hyppää suoraan peliin.", accent: "pelin.", description: "IRC-henkinen chat, reaaliaikainen pelipooli ja Discordin äänikanavat. Löydä peliseura ja siirry suoraan aulaan." },
  { eyebrow: "Miksi Matsikannu", title: "Vähemmän säätöä.", accent: "Enemmän peliä.", description: "Sovi peli siellä missä porukka jo juttelee. Avoimet matsit, jäsenet ja kutsulinkit löytyvät samasta paikasta." },
  { eyebrow: "Ominaisuudet", title: "Valitse peli.", accent: "Jaa kutsu.", description: "Valitse peli ja pelimuoto listalta tai lisää oma peli kohdasta Muu. Tarkista Discord-kutsun osoitemuoto ja kopioi linkki." },
  { eyebrow: "Aulanäkymä", title: "Näe, ketkä", accent: "ovat mukana.", description: "Jäsenlista päivittyy reaaliajassa. Oma nimesi erottuu, ja aulan omistaja näkee jäsenet yhdellä silmäyksellä." },
  { eyebrow: "Kanavat", title: "Juttele ensin.", accent: "Pelaa sitten.", description: "Aihekohtaiset kanavat pitävät keskustelun järjestyksessä. Mainitse pelikaveri tai avaa yksityinen viesti." },
  { eyebrow: "Matsipooli", title: "Avoin paikka?", accent: "Löydä tiimi.", description: "Selaa avoimia matseja, näe pelaajamäärä ja liity mukaan. Oman aulan tiedot ja kutsu kulkevat mukana." },
  { eyebrow: "Kutsut", title: "Yksi linkki.", accent: "Oikea porukka.", description: "Jaa kelvollinen Discord-kutsu ja puhekanavan nimi. Linkit tarkistetaan ennen kuin ne näkyvät aulassa." },
  { eyebrow: "Aloita", title: "Porukka kasaan.", accent: "Peli käyntiin.", description: "Avaa Matsikannu, valitse kanava ja löydä seuraava peliporukkasi." },
];

const games = ["Counter-Strike 2", "VALORANT", "Rocket League", "Apex Legends", "Muu"];

function isValidDiscordInvite(value) {
  if (!value.trim()) return false;
  try {
    const url = new URL(value.trim());
    if (url.protocol !== "https:" || url.username || url.password || url.port) return false;
    const host = url.hostname.toLowerCase();
    return (
      (host === "discord.gg" && /^\/[A-Za-z0-9_-]+\/?$/.test(url.pathname)) ||
      ((host === "discord.com" || host === "www.discord.com") &&
        /^\/invite\/[A-Za-z0-9_-]+\/?$/i.test(url.pathname))
    );
  } catch {
    return false;
  }
}

function SectionFrame({ children, page }) {
  return (
    <div className="relative flex min-h-[58vh] flex-col overflow-hidden rounded-xl border border-[#30313e] bg-[#14151f] p-6 sm:min-h-[64vh] sm:p-10 lg:p-12">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-30"
        style={{
          backgroundImage: "radial-gradient(#666477 0.7px, transparent 0.7px)",
          backgroundSize: "18px 18px",
          maskImage: "linear-gradient(to bottom, black, transparent 85%)",
        }}
      />
      <span aria-hidden="true" className="absolute left-4 top-4 text-xs text-[#8b8b9b]">+</span>
      <span aria-hidden="true" className="absolute right-4 top-4 text-xs text-[#8b8b9b]">+</span>
      <div className="relative z-10 flex flex-1 items-center">{children}</div>
      <div className="relative z-10 mt-8 flex justify-between border-t border-white/10 pt-4 font-mono text-[10px] uppercase tracking-[0.18em] text-slate-400">
        <span>Matsikannu · Rautalankamalli</span>
        <span><b className="text-[#ff805e]">{String(page + 1).padStart(2, "0")}</b> / 08</span>
      </div>
    </div>
  );
}

function Eyebrow({ children }) {
  return (
    <span className="inline-flex w-fit items-center gap-2 rounded border border-[#ff805e]/40 bg-[#ff805e]/10 px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.16em] text-[#ff805e]">
      <span className="h-1.5 w-1.5 rounded-full bg-[#ff805e]" />
      {children}
    </span>
  );
}

function HeroPreview() {
  return (
    <div className="overflow-hidden rounded-xl border border-[#30313e] bg-[#10111a] shadow-2xl">
      <div className="flex items-center gap-2 border-b border-[#30313e] px-4 py-3">
        <span className="h-2 w-2 rounded-full bg-[#ff805e]" />
        <span className="h-2 w-2 rounded-full bg-slate-600" />
        <span className="h-2 w-2 rounded-full bg-slate-600" />
        <span className="ml-2 font-mono text-[10px] text-slate-400">matsikannu / pelipooli</span>
      </div>
      <div className="grid sm:grid-cols-[1.05fr_1fr]">
        <div className="space-y-2 border-b border-[#30313e] p-4 sm:border-b-0 sm:border-r">
          <div className="mb-3 flex items-center justify-between text-xs font-semibold">
            <span className="flex items-center gap-2"><Gamepad2 className="h-4 w-4 text-[#ff805e]" /> Pelipooli</span>
            <span className="font-mono text-[10px] text-emerald-300">● LIVE</span>
          </div>
          {[
            ["CS", "Counter-Strike 2", "Premier", "3/5"],
            ["V", "VALORANT", "Competitive", "2/5"],
            ["RL", "Rocket League", "Ranked 2v2", "1/2"],
          ].map(([icon, game, mode, count], index) => (
            <div key={game} className={`flex items-center gap-2 rounded-md border p-2 ${index === 0 ? "border-[#ff805e]/50 bg-[#ff805e]/10" : "border-white/10 bg-white/[0.025]"}`}>
              <span className="grid h-8 w-8 place-items-center rounded bg-white/10 font-mono text-[10px] text-[#ff9a7f]">{icon}</span>
              <span className="min-w-0 flex-1"><b className="block truncate text-xs">{game}</b><small className="text-slate-400">{mode}</small></span>
              <b className="font-mono text-[10px] text-[#ff805e]">{count}</b>
            </div>
          ))}
        </div>
        <div className="p-4">
          <div className="mb-4 flex items-center gap-2 text-xs font-semibold"><MessageCircle className="h-4 w-4 text-[#ff805e]" /> # aula</div>
          <p className="text-[11px] leading-5 text-slate-300"><span className="font-mono text-slate-500">21:04</span> &nbsp;kettu<br />Vielä kaksi Premieriin?</p>
          <p className="mt-2 text-[11px] leading-5 text-slate-300"><span className="font-mono text-slate-500">21:05</span> &nbsp;<b className="text-emerald-300">sisu</b><br />Joo, tuun äänikanavalle.</p>
          <div className="mt-3 flex items-center gap-2 rounded-md border border-emerald-400/20 bg-emerald-400/10 px-2.5 py-2 text-[10px] text-emerald-200"><Mic className="h-3.5 w-3.5" /> Discord-äänikanava</div>
        </div>
      </div>
    </div>
  );
}

function FeaturePreview() {
  const [game, setGame] = useState(games[0]);
  const [customGame, setCustomGame] = useState("");
  const [mode, setMode] = useState("Premier");
  const [discordUrl, setDiscordUrl] = useState("https://discord.gg/esimerkki");
  const validInvite = isValidDiscordInvite(discordUrl);

  return (
    <div className="rounded-xl border border-[#30313e] bg-[#11121b] p-5 sm:p-6">
      <p className="mb-4 font-mono text-[10px] uppercase tracking-[0.18em] text-[#ff805e]">Interaktiivinen luonnos</p>
      <label className="mb-3 block text-xs font-semibold">Peli
        <select value={game} onChange={(event) => setGame(event.target.value)} className="mt-2 w-full rounded-md border border-[#414352] bg-[#0d0e17] px-3 py-2.5 text-xs text-slate-100">
          {games.map((item) => <option key={item}>{item}</option>)}
        </select>
      </label>
      {game === "Muu" && (
        <label className="mb-3 block text-xs font-semibold">Oma peli
          <input value={customGame} maxLength={16} onChange={(event) => setCustomGame(event.target.value.slice(0, 16))} placeholder="Pelin nimi (enintään 16)" className="mt-2 w-full rounded-md border border-[#414352] bg-[#0d0e17] px-3 py-2.5 text-xs text-slate-100" />
        </label>
      )}
      <label className="mb-3 block text-xs font-semibold">Pelimuoto
        <select value={mode} onChange={(event) => setMode(event.target.value)} className="mt-2 w-full rounded-md border border-[#414352] bg-[#0d0e17] px-3 py-2.5 text-xs text-slate-100">
          {["Premier", "Competitive", "Ranked 2v2", "Rento peli"].map((item) => <option key={item}>{item}</option>)}
        </select>
      </label>
      <label className="block text-xs font-semibold">Discord-kutsu
        <input value={discordUrl} onChange={(event) => setDiscordUrl(event.target.value)} className="mt-2 w-full rounded-md border border-[#414352] bg-[#0d0e17] px-3 py-2.5 text-xs text-slate-100" />
      </label>
      <div className="mt-3 flex items-center justify-between gap-3">
        <span className={`text-xs ${validInvite ? "text-emerald-300" : "text-rose-300"}`}>
          {validInvite ? "Osoitemuoto kelpaa" : "Tarkista Discord-kutsun muoto"}
        </span>
        <button type="button" disabled={!validInvite} onClick={() => void navigator.clipboard?.writeText(discordUrl)} className="inline-flex items-center gap-2 rounded-md border border-[#414352] px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-white/5 disabled:opacity-40">
          <Copy className="h-3.5 w-3.5" /> Kopioi
        </button>
      </div>
      <p className="mt-4 text-[11px] leading-5 text-slate-400">Tarkistus koskee osoitemuotoa, ei kutsun voimassaoloa.</p>
    </div>
  );
}

function LobbyPreview() {
  const members = [
    { nick: "kettu", owner: true },
    { nick: "sisu" },
    { nick: "nolla" },
  ];
  return (
    <div className="overflow-hidden rounded-xl border border-[#30313e] bg-[#11121b]">
      <div className="flex items-center justify-between border-b border-[#30313e] p-5">
        <div><p className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#ff805e]">Esimerkkiaula</p><h3 className="mt-1 text-lg font-semibold">Counter-Strike 2</h3></div>
        <span className="text-xs text-emerald-300">● Avoin</span>
      </div>
      <div className="border-b border-[#30313e] p-5">
        <p className="mb-3 flex items-center gap-2 text-xs text-slate-400"><Users className="h-3.5 w-3.5" /> Jäsenet · 3/5</p>
        <div className="space-y-2">
          {members.map(({ nick, owner }) => (
            <div key={nick} className={`flex items-center gap-3 rounded-md border px-3 py-2 ${owner ? "border-[#ff805e]/50 bg-[#ff805e]/10" : "border-white/10 bg-white/[0.025]"}`}>
              <span className="grid h-7 w-7 place-items-center rounded bg-white/10 font-mono text-xs">{nick[0].toUpperCase()}</span>
              <span className="flex-1 text-xs font-semibold">{nick}</span>
              {owner ? <span className="text-[10px] text-[#ff805e]">Sinä · omistaja</span> : <span className="text-[10px] text-slate-500">Mukana</span>}
            </div>
          ))}
        </div>
      </div>
      <div className="flex flex-wrap gap-3 p-5">
        <span className="rounded-md border border-[#414352] px-3 py-2 text-xs font-semibold">Sulje aula</span>
        <span className="px-3 py-2 text-xs font-semibold text-[#ff805e]">Palauta esimerkki</span>
      </div>
    </div>
  );
}

function SlideContent({ page }) {
  if (page === 0) {
    return (
      <div className="grid w-full items-center gap-10 lg:grid-cols-[0.95fr_1.05fr]">
        <div>
          <Eyebrow>IRC-henkinen peliaula</Eyebrow>
          <h1 className="mt-6 text-5xl font-bold leading-[0.98] tracking-[-0.06em] text-[#f4f0e9] sm:text-7xl xl:text-8xl">Hyppää<br />suoraan<br /><span className="text-[#ff805e]">peliin.</span></h1>
          <p className="mt-5 max-w-md text-sm leading-7 text-slate-300 sm:text-base">{slides[page].description}</p>
          <div className="mt-6 flex flex-wrap gap-3">
            <a href="/" className="inline-flex items-center gap-2 rounded-md bg-[#ff805e] px-4 py-3 text-xs font-bold text-[#1b1415] hover:bg-[#ff967b]">Avaa Matsikannu <ArrowRight className="h-4 w-4" /></a>
            <a href="#esittely" onClick={(event) => { event.preventDefault(); window.dispatchEvent(new CustomEvent("presentation-slide", { detail: 5 })); }} className="inline-flex items-center gap-2 rounded-md border border-[#414352] px-4 py-3 text-xs font-semibold text-slate-200 hover:bg-white/5">Katso pelipooli <ArrowRight className="h-4 w-4" /></a>
          </div>
        </div>
        <div>
          <p className="mb-3 font-mono text-[10px] uppercase tracking-[0.18em] text-slate-400">Käyttöliittymäluonnos <span className="float-right text-[#ff805e]">FIG. 01</span></p>
          <HeroPreview />
          <p className="mt-3 flex justify-between font-mono text-[10px] uppercase tracking-[0.15em] text-slate-400"><span>Pelipooli + IRC-henkinen chat</span><span className="text-[#ff805e]">[ 01 ]</span></p>
        </div>
      </div>
    );
  }

  if (page === 2) {
    return (
      <div className="grid w-full items-center gap-10 lg:grid-cols-[0.9fr_1.1fr]">
        <div><Eyebrow>{slides[page].eyebrow}</Eyebrow><h2 className="mt-6 text-5xl font-bold leading-[0.98] tracking-[-0.06em] sm:text-7xl">{slides[page].title}<br /><span className="text-[#ff805e]">{slides[page].accent}</span></h2><p className="mt-5 max-w-md text-sm leading-7 text-slate-300">{slides[page].description}</p></div>
        <FeaturePreview />
      </div>
    );
  }

  if (page === 3) {
    return (
      <div className="grid w-full items-center gap-10 lg:grid-cols-[0.95fr_1.05fr]">
        <div><Eyebrow>{slides[page].eyebrow}</Eyebrow><h2 className="mt-6 text-5xl font-bold leading-[0.98] tracking-[-0.06em] sm:text-7xl">{slides[page].title}<br /><span className="text-[#ff805e]">{slides[page].accent}</span></h2><p className="mt-5 max-w-md text-sm leading-7 text-slate-300">{slides[page].description}</p></div>
        <LobbyPreview />
      </div>
    );
  }

  const cards = {
    1: [
      [MessageCircle, "IRC-henkinen chat", "Kanavat, aiheet ja yksityisviestit yhdessä näkymässä."],
      [Gamepad2, "Reaaliaikainen pelipooli", "Näe avoimet pelit ja vapaat paikat yhdellä silmäyksellä."],
      [Mic, "Ääniaula lähellä", "Jaa Discord-kutsu ja kerro, mistä puhekanavan löytää."],
    ],
    4: [
      [Hash, "#matsi", "Yhteinen olohuone sopimiseen ja kuulumisiin."],
      [MessageCircle, "Yksityisviestit", "Sovi yksityiskohdat pelikaverin kanssa."],
      [Radio, "Aihe ja läsnäolijat", "Näe kanavan aihe ja ketkä ovat linjoilla."],
    ],
    5: [
      [Users, "Jäsenet näkyvissä", "Näe montako pelaajaa on jo mukana."],
      [Gamepad2, "Liity tai luo", "Tee oma matsi tai liity avoimeen porukkaan."],
      [Zap, "Nopea sopia", "Pelitiedot ja kutsu pysyvät samassa aulassa."],
    ],
    6: [
      [ShieldCheck, "Linkin muoto tarkistetaan", "Vain HTTPS Discord-kutsun osoitemuoto hyväksytään."],
      [Mic, "Puhekanava mukaan", "Lisää enintään 40 merkin kanavan nimi."],
      [Copy, "Helppo jakaa", "Kopioi kutsu tai postaa yhteenveto kanavalle."],
    ],
    7: [
      [Users, "Löydä peliseura", "Valitse pelikanava ja katso avoimet aulat."],
      [MessageCircle, "Tervehdi porukkaa", "Kirjoita kanavalle tai avaa DM."],
      [Gamepad2, "Liity peliin", "Hyppää mukaan ja siirtykää ääneen."],
    ],
  }[page] || [];

  return (
    <div className="grid w-full items-center gap-10 lg:grid-cols-[0.9fr_1.1fr]">
      <div>
        <Eyebrow>{slides[page].eyebrow}</Eyebrow>
        <h2 className="mt-6 text-5xl font-bold leading-[0.98] tracking-[-0.06em] sm:text-7xl">{slides[page].title}<br /><span className="text-[#ff805e]">{slides[page].accent}</span></h2>
        <p className="mt-5 max-w-md text-sm leading-7 text-slate-300">{slides[page].description}</p>
        {page === 7 && <a href="/" className="mt-6 inline-flex items-center gap-2 rounded-md bg-[#ff805e] px-4 py-3 text-xs font-bold text-[#1b1415] hover:bg-[#ff967b]">Avaa Matsikannu <ArrowRight className="h-4 w-4" /></a>}
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {cards.map(([Icon, title, description]) => (
          <article key={title} className="rounded-lg border border-[#30313e] bg-[#11121b] p-5">
            <Icon className="h-5 w-5 text-[#ff805e]" />
            <h3 className="mt-4 text-sm font-semibold text-slate-100">{title}</h3>
            <p className="mt-2 text-xs leading-5 text-slate-400">{description}</p>
            {page === 7 && <Check className="mt-4 h-4 w-4 text-emerald-300" />}
          </article>
        ))}
      </div>
    </div>
  );
}

export default function Presentation() {
  const [page, setPage] = useState(0);

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === "ArrowRight") setPage((current) => Math.min(slides.length - 1, current + 1));
      if (event.key === "ArrowLeft") setPage((current) => Math.max(0, current - 1));
    };
    const handleSlideRequest = (event) => {
      setPage(Math.max(0, Math.min(slides.length - 1, event.detail)));
    };
    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("presentation-slide", handleSlideRequest);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("presentation-slide", handleSlideRequest);
    };
  }, []);

  const current = slides[page];

  return (
    <main className="min-h-dvh bg-[#0c0d14] px-4 py-4 text-[#f4f0e9] sm:px-7 sm:py-6 lg:px-10">
      <header className="mx-auto flex max-w-[1600px] items-center justify-between border-b border-white/10 pb-4">
        <a href="/esittely" className="flex items-center gap-3 text-sm font-bold text-white">
          <span className="grid h-8 w-8 place-items-center rounded-md bg-[#ff805e] text-[#211617]"><Zap className="h-4 w-4" /></span>
          <span>Matsikannu</span>
          <span className="hidden border-l border-white/15 pl-3 font-mono text-[9px] font-normal uppercase tracking-[0.2em] text-slate-400 sm:inline">Rautalankamalli</span>
        </a>
        <span className="font-mono text-[9px] uppercase tracking-[0.18em] text-slate-400"><span className="mr-2 text-[#ff805e]">●</span>Landing page / 08 diaa</span>
      </header>

      <div className="mx-auto mt-6 flex max-w-[1600px] items-center justify-between font-mono text-[10px] uppercase tracking-[0.18em] text-slate-400">
        <span><b className="text-[#ff805e]">{String(page + 1).padStart(2, "0")}</b><span className="mx-2 text-slate-600">—</span>{current.eyebrow}</span>
        <a href="/" className="hover:text-[#ff805e]">Matsikannu / Esitys</a>
      </div>

      <div id="esittely" className="mx-auto mt-3 max-w-[1600px]">
        <SectionFrame page={page}><SlideContent page={page} /></SectionFrame>
      </div>

      <nav aria-label="Esittelyn sivut" className="mx-auto mt-5 flex max-w-[1600px] items-center justify-between gap-4">
        <div className="flex items-center gap-1.5">
          {slides.map((slide, index) => (
            <button key={slide.eyebrow} type="button" aria-label={`Siirry diaan ${index + 1}: ${slide.eyebrow}`} aria-current={page === index ? "step" : undefined} onClick={() => setPage(index)} className={`h-2 rounded-full transition-all ${page === index ? "w-7 bg-[#ff805e]" : "w-2 bg-slate-700 hover:bg-slate-500"}`} />
          ))}
        </div>
        <div className="flex items-center gap-2">
          <button type="button" disabled={page === 0} onClick={() => setPage((currentPage) => currentPage - 1)} aria-label="Edellinen dia" className="grid h-10 w-10 place-items-center rounded-md border border-[#30313e] text-slate-300 hover:bg-white/5 disabled:opacity-40"><ArrowLeft className="h-4 w-4" /></button>
          <button type="button" disabled={page === slides.length - 1} onClick={() => setPage((currentPage) => currentPage + 1)} aria-label="Seuraava dia" className="grid h-10 w-10 place-items-center rounded-md border border-[#30313e] text-slate-300 hover:bg-white/5 disabled:opacity-40"><ArrowRight className="h-4 w-4" /></button>
        </div>
      </nav>
      <p className="mx-auto mt-2 max-w-[1600px] text-right font-mono text-[9px] uppercase tracking-[0.16em] text-slate-500">Selaa nuolinäppäimillä</p>
    </main>
  );
}
