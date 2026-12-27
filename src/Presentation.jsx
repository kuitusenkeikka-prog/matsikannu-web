import {
  ArrowRight,
  Gamepad2,
  MessageCircle,
  Mic,
  ShieldCheck,
  Users,
  Zap,
} from "lucide-react";

const features = [
  {
    icon: MessageCircle,
    title: "Juttele kanavilla",
    description:
      "Sovi pelit tutussa IRC-henkisessä chatissa ja siirry tarvittaessa yksityisviestiin.",
  },
  {
    icon: Gamepad2,
    title: "Löydä peliseura",
    description:
      "Avaa matsi, kerro pelistä ja pelaajamäärästä tai liity suoraan avoimeen aulaan.",
  },
  {
    icon: Mic,
    title: "Siirry ääneen",
    description:
      "Jaa vahvistettu Discord-kutsu ja puhekanavan nimi samalla, kun porukka kokoontuu.",
  },
];

function ProductPreview() {
  return (
    <div className="relative mx-auto w-full max-w-xl">
      <div
        aria-hidden="true"
        className="absolute -inset-8 rounded-[2rem] bg-teal-400/10 blur-3xl"
      />
      <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-[#0c121a] shadow-2xl shadow-black/40">
        <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-teal-300" />
            <span className="text-xs font-semibold text-slate-200">Avoimet matsit</span>
          </div>
          <span className="rounded-full bg-teal-400/10 px-2.5 py-1 text-[10px] font-medium text-teal-200">
            3 aulassa
          </span>
        </div>
        <div className="grid gap-3 p-4 sm:grid-cols-[1.1fr_0.9fr] sm:p-5">
          <article className="rounded-xl border border-teal-300/25 bg-teal-300/[0.06] p-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-teal-200">
                  CS2 · Premier
                </p>
                <h2 className="mt-2 text-base font-semibold text-white">Vielä kaksi mukaan</h2>
              </div>
              <span className="shrink-0 rounded-md bg-white/[0.06] px-2 py-1 font-mono text-xs text-slate-200">
                3/5
              </span>
            </div>
            <p className="mt-2 text-xs leading-5 text-slate-400">
              Ilta-matsi, rento meno. Puhekanava löytyy aulasta.
            </p>
            <div className="mt-4 flex items-center justify-between border-t border-white/10 pt-3">
              <div className="flex -space-x-2" aria-label="Mukana kettu, sisu ja nolla">
                {["K", "S", "N"].map((initial, index) => (
                  <span
                    key={initial}
                    className={`grid h-7 w-7 place-items-center rounded-full border-2 border-[#101720] text-[10px] font-bold ${
                      index === 0
                        ? "bg-teal-300 text-slate-950"
                        : "bg-slate-700 text-slate-100"
                    }`}
                  >
                    {initial}
                  </span>
                ))}
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-lg bg-teal-300 px-3 py-1.5 text-[11px] font-semibold text-slate-950">
                Liity <ArrowRight className="h-3 w-3" />
              </span>
            </div>
          </article>
          <div className="flex flex-col gap-3">
            <article className="flex-1 rounded-xl border border-white/10 bg-white/[0.025] p-4">
              <p className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-400">
                <MessageCircle className="h-3.5 w-3.5 text-teal-200" />
                #matsi
              </p>
              <p className="mt-3 text-xs leading-5 text-slate-200">
                <span className="font-semibold text-teal-200">sisu</span>
                <br />
                Joo, tulen mukaan!
              </p>
            </article>
            <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.025] px-3 py-2.5 text-[11px] text-slate-300">
              <Mic className="h-3.5 w-3.5 text-teal-200" />
              <span>Discord-ääni valmiina</span>
              <span className="ml-auto h-1.5 w-1.5 rounded-full bg-emerald-300" />
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2 border-t border-white/10 px-4 py-3 text-[10px] text-slate-500 sm:px-5">
          <ShieldCheck className="h-3.5 w-3.5 text-teal-300" />
          Kutsu ja aulan tiedot yhdessä paikassa
        </div>
      </div>
    </div>
  );
}

export default function Presentation() {
  return (
    <main className="relative min-h-dvh overflow-hidden bg-[#080c10] text-slate-100">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[34rem] bg-[radial-gradient(ellipse_at_72%_8%,rgba(20,184,166,0.16),transparent_58%)]"
      />
      <header className="relative mx-auto flex max-w-7xl items-center justify-between gap-4 px-5 py-5 sm:px-8 lg:px-10">
        <a href="/esittely" className="flex items-center gap-2.5 font-semibold text-white">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-teal-300 text-slate-950">
            <Zap className="h-4 w-4" />
          </span>
          Matsikannu
        </a>
        <nav className="hidden items-center gap-7 text-xs text-slate-400 sm:flex">
          <a href="#ominaisuudet" className="transition hover:text-white">
            Ominaisuudet
          </a>
          <a href="#aloita" className="transition hover:text-white">
            Näin aloitat
          </a>
        </nav>
        <a
          href="/"
          className="inline-flex items-center gap-2 rounded-lg border border-white/15 bg-white/[0.04] px-3 py-2 text-xs font-medium text-slate-200 transition hover:border-teal-300/40 hover:bg-teal-300/10"
        >
          Takaisin sovellukseen
          <ArrowRight className="h-3.5 w-3.5" />
        </a>
      </header>

      <section className="relative mx-auto grid max-w-7xl items-center gap-12 px-5 pb-16 pt-8 sm:px-8 sm:pb-20 sm:pt-12 lg:grid-cols-[0.9fr_1.1fr] lg:gap-16 lg:px-10 lg:pb-28 lg:pt-16">
        <div className="max-w-2xl">
          <p className="inline-flex items-center gap-2 rounded-full border border-teal-300/20 bg-teal-300/[0.06] px-3 py-1.5 text-[11px] font-medium text-teal-200">
            <span className="h-1.5 w-1.5 rounded-full bg-teal-300" />
            Peliseuraa, ilman turhaa säätöä
          </p>
          <h1
            aria-label="Sovitaan peli. Löydetään porukka."
            className="mt-6 text-5xl font-bold leading-[1.02] tracking-[-0.055em] text-white sm:text-6xl lg:text-7xl"
          >
            Sovitaan peli.
            <span className="mt-1 block text-teal-300">Löydetään porukka.</span>
          </h1>
          <p className="mt-6 max-w-xl text-sm leading-7 text-slate-300 sm:text-base sm:leading-8">
            Matsikannu yhdistää kanavachatit ja reaaliaikaiset peliaulat. Näet avoimet
            paikat, liityt mukaan ja siirryt äänelle saman porukan kanssa.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <a
              href="/"
              className="inline-flex items-center gap-2 rounded-lg bg-teal-300 px-5 py-3 text-sm font-semibold text-slate-950 transition hover:bg-teal-200"
            >
              Avaa Matsikannu
              <ArrowRight className="h-4 w-4" />
            </a>
            <a
              href="#ominaisuudet"
              className="rounded-lg border border-white/15 px-5 py-3 text-sm font-medium text-slate-200 transition hover:bg-white/[0.05]"
            >
              Tutustu ominaisuuksiin
            </a>
          </div>
          <div className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-2 text-[11px] text-slate-500">
            <span className="inline-flex items-center gap-1.5">
              <Users className="h-3.5 w-3.5 text-teal-300" />
              Aulat päivittyvät livenä
            </span>
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="h-3.5 w-3.5 text-teal-300" />
              Kutsulinkit tarkistetaan
            </span>
          </div>
        </div>
        <ProductPreview />
      </section>

      <section
        id="ominaisuudet"
        className="relative border-y border-white/[0.07] bg-white/[0.015]"
      >
        <div className="mx-auto max-w-7xl px-5 py-16 sm:px-8 sm:py-20 lg:px-10">
          <div className="max-w-2xl">
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-teal-300">
              Kaikki peliporukan ympärillä
            </p>
            <h2 className="mt-3 text-3xl font-semibold tracking-tight text-white sm:text-4xl">
              Vähemmän etsimistä, enemmän pelaamista.
            </h2>
          </div>
          <div className="mt-9 grid gap-4 md:grid-cols-3">
            {features.map(({ icon: Icon, title, description }, index) => (
              <article
                key={title}
                className="rounded-2xl border border-white/10 bg-[#0c121a] p-5 transition hover:-translate-y-0.5 hover:border-teal-300/25 sm:p-6"
              >
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-teal-300/10 text-teal-200">
                  <Icon className="h-5 w-5" />
                </span>
                <p className="mt-5 font-mono text-[10px] text-slate-600">
                  0{index + 1}
                </p>
                <h3 className="mt-1 text-base font-semibold text-white">{title}</h3>
                <p className="mt-2 text-sm leading-6 text-slate-400">{description}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section
        id="aloita"
        className="relative mx-auto flex max-w-7xl flex-col gap-6 px-5 py-14 sm:px-8 sm:py-16 md:flex-row md:items-center md:justify-between lg:px-10"
      >
        <div className="max-w-2xl">
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-teal-300">
            Seuraava matsi alkaa tästä
          </p>
          <h2 className="mt-3 text-2xl font-semibold tracking-tight text-white sm:text-3xl">
            Avaa kanava ja kokoa joukkue.
          </h2>
          <p className="mt-2 text-sm leading-6 text-slate-400">
            Valitse pelikanava, katso avoimet aulat tai luo oma matsi.
          </p>
        </div>
        <a
          href="/"
          className="inline-flex w-fit shrink-0 items-center gap-2 rounded-lg bg-teal-300 px-5 py-3 text-sm font-semibold text-slate-950 transition hover:bg-teal-200"
        >
          Takaisin sovellukseen
          <ArrowRight className="h-4 w-4" />
        </a>
      </section>
    </main>
  );
}
