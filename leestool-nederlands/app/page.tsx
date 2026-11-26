"use client";

import { useState, useEffect } from "react";
import { createClient } from "@/utils/supabase/client";

interface LeerlingAccount {
  id: string;
  gebruikersnaam: string;
  volledige_naam: string;
  klas: string;
}

interface Oefening {
  id: string;
  titel: string;
  tekst: string;
  vak?: string;
  categorie: string;
  ai_toegestaan: boolean;
  aangemaakt_op?: string;
  leerkrachten?: {
    id: string;
    volledige_naam: string;
    vak: string;
  } | null;
}

interface Vraag {
  id: string;
  type?: "meerkeuze" | "open";
  vraagtekst: string;
  opties: string[];
  juist_antwoord: string;
}

interface VoortgangItem {
  oefening_id: string;
  score: number;
  totaal: number;
}

function normaliseerAntwoord(tekst: string): string {
  return tekst
    .trim()
    .replace(/\s+/g, " ")
    .replace(/[.!?]+$/, "")
    .toLowerCase();
}

export default function LeesToolPage() {
  const supabase = createClient();

  // Account & navigatie
  const [leerling, setLeerling] = useState<LeerlingAccount | null>(null);
  const [gebruikersnaamInput, setGebruikersnaamInput] = useState("");
  const [wachtwoordInput, setWachtwoordInput] = useState("");
  const [loginFout, setLoginFout] = useState("");
  const [stap, setStap] = useState<
    "login" | "dashboard" | "oefening" | "resultaat"
  >("login");
  const [laden, setLaden] = useState(false);

  // Dashboard & voortgang
  const [alleOefeningen, setAlleOefeningen] = useState<Oefening[]>([]);
  const [gekozenVak, setGekozenVak] = useState<string>("Alle vakken");
  const [gekozenCategorie, setGekozenCategorie] = useState<string>("Alles");
  const [voortgang, setVoortgang] = useState<VoortgangItem[]>([]);

  // Actieve oefening & vragen
  const [oefening, setOefening] = useState<Oefening | null>(null);
  const [vragen, setVragen] = useState<Vraag[]>([]);
  const [gekozenAntwoorden, setGekozenAntwoorden] = useState<
    Record<string, string>
  >({});

  // Anti-spiek & tab-tracking
  const [tabSwitches, setTabSwitches] = useState(0);
  const [waarschuwingOpen, setWaarschuwingOpen] = useState(false);

  // Resultaat
  const [score, setScore] = useState(0);
  const [opslagStatus, setOpslagStatus] = useState("");

  // AI Pop-up
  const [aiOpen, setAiOpen] = useState(false);
  const [aiVraag, setAiVraag] = useState("");
  const [aiLaden, setAiLaden] = useState(false);
  const [aiBerichten, setAiBerichten] = useState<
    { afzender: string; tekst: string }[]
  >([
    {
      afzender: "Hulp",
      tekst:
        "Begrijp je een moeilijk woord in de tekst? Vraag het mij! Ik geef geen antwoorden op de vragen, maar help je wel met lezen.",
    },
  ]);

  useEffect(() => {
    const opgeslagen = localStorage.getItem("leestool_leerling");
    if (opgeslagen) {
      try {
        const parsed: LeerlingAccount = JSON.parse(opgeslagen);
        setLeerling(parsed);
        laadDashboardVoorLeerling(parsed.id);
      } catch {
        localStorage.removeItem("leestool_leerling");
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (stap !== "oefening") return;

    const registreerWegklik = () => {
      setWaarschuwingOpen((alOpen) => {
        if (!alOpen) {
          setTabSwitches((prev) => prev + 1);
        }
        return true;
      });
    };

    const handleVisibilityChange = () => {
      if (document.hidden) registreerWegklik();
    };

    window.addEventListener("blur", registreerWegklik);
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      window.removeEventListener("blur", registreerWegklik);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [stap]);

  const blokkeerActie = (e: React.SyntheticEvent) => {
    if (stap === "oefening") {
      e.preventDefault();
      alert(
        "Kopiëren, plakken en rechtermuisklik zijn uitgeschakeld tijdens deze oefening.",
      );
    }
  };

  async function laadDashboardVoorLeerling(leerlingId: string) {
    setLaden(true);
    const res = await fetch("/api/leerling", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ actie: "voortgang", leerling_id: leerlingId }),
    });

    if (res.ok) {
      const data = await res.json();
      setAlleOefeningen(data.oefeningen || []);
      setVoortgang(data.resultaten || []);
    }

    setLaden(false);
    setStap("dashboard");
  }

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setLoginFout("");
    setLaden(true);

    const res = await fetch("/api/leerling", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        actie: "login",
        gebruikersnaam: gebruikersnaamInput,
        wachtwoord: wachtwoordInput,
      }),
    });

    const data = await res.json();
    if (!res.ok) {
      setLoginFout(data.error || "Inloggen mislukt.");
      setLaden(false);
      return;
    }

    setLeerling(data.leerling);
    setAlleOefeningen(data.oefeningen || []);
    setVoortgang(data.resultaten || []);
    localStorage.setItem("leestool_leerling", JSON.stringify(data.leerling));

    setWachtwoordInput("");
    setLaden(false);
    setStap("dashboard");
  }

  function handleUitloggen() {
    localStorage.removeItem("leestool_leerling");
    setLeerling(null);
    setAlleOefeningen([]);
    setVoortgang([]);
    setGebruikersnaamInput("");
    setWachtwoordInput("");
    setGekozenVak("Alle vakken");
    setGekozenCategorie("Alles");
    setStap("login");
  }

  async function startOpdracht(gekozenOefening: Oefening) {
    setLaden(true);

    const { data: vragenData, error } = await supabase
      .from("vragen")
      .select("*")
      .eq("oefening_id", gekozenOefening.id);

    if (error || !vragenData) {
      alert("Kon de vragen voor deze opdracht niet laden.");
      setLaden(false);
      return;
    }

    setOefening(gekozenOefening);
    setVragen(vragenData);
    setGekozenAntwoorden({});
    setTabSwitches(0);
    setWaarschuwingOpen(false);
    setAiOpen(false);
    setAiBerichten([
      {
        afzender: "Hulp",
        tekst:
          "Begrijp je een moeilijk woord in de tekst? Vraag het mij! Ik geef geen antwoorden op de vragen, maar help je wel met lezen.",
      },
    ]);

    setLaden(false);
    setStap("oefening");
  }

  async function dienIn() {
    if (!oefening || !leerling) return;

    for (const v of vragen) {
      if (!gekozenAntwoorden[v.id] || !gekozenAntwoorden[v.id].trim()) {
        alert("Beantwoord eerst alle vragen voor je indient.");
        return;
      }
    }

    let behaaldeScore = 0;
    const antwoordenDetail = vragen.map((v) => {
      const gekozen = gekozenAntwoorden[v.id].trim();
      const vraagType = v.type === "open" ? "open" : "meerkeuze";
      const isJuist =
        vraagType === "open"
          ? normaliseerAntwoord(gekozen) ===
            normaliseerAntwoord(v.juist_antwoord)
          : gekozen === v.juist_antwoord;

      if (isJuist) behaaldeScore++;

      return {
        vraag_id: v.id,
        type: vraagType,
        vraagtekst: v.vraagtekst,
        gekozen_antwoord: gekozen,
        juist_antwoord: v.juist_antwoord,
        is_juist: isJuist,
      };
    });

    setScore(behaaldeScore);
    setAiOpen(false);

    const res = await fetch("/api/leerling", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        actie: "opslaan",
        leerling_id: leerling.id,
        oefening_id: oefening.id,
        score: behaaldeScore,
        totaal: vragen.length,
        tab_switches: tabSwitches,
        antwoorden: antwoordenDetail,
      }),
    });

    if (res.ok) {
      setVoortgang((prev) => [
        ...prev,
        {
          oefening_id: oefening.id,
          score: behaaldeScore,
          totaal: vragen.length,
        },
      ]);
    }

    setOpslagStatus(
      !res.ok
        ? "Fout bij het opslaan van je resultaat."
        : `Je resultaat is opgeslagen op jouw account (aantal keer tabblad verlaten: ${tabSwitches}).`,
    );
    setStap("resultaat");
  }

  async function stuurAiVraag() {
    const gesteldeVraag = aiVraag.trim();
    if (!gesteldeVraag || aiLaden || !oefening) return;

    setAiBerichten((prev) => [
      ...prev,
      { afzender: "Jij", tekst: gesteldeVraag },
    ]);
    setAiVraag("");
    setAiLaden(true);

    try {
      const res = await fetch("/api/lees-hulp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          vraag: gesteldeVraag,
          titel: oefening.titel,
          tekst: oefening.tekst,
          vragen: vragen.map((v) => v.vraagtekst),
        }),
      });

      const data = await res.json();
      setAiBerichten((prev) => [
        ...prev,
        {
          afzender: "Hulp",
          tekst: res.ok
            ? data.antwoord
            : data.error || "Er ging even iets mis. Probeer het opnieuw.",
        },
      ]);
    } catch {
      setAiBerichten((prev) => [
        ...prev,
        {
          afzender: "Hulp",
          tekst: "Geen verbinding met de AI-assistent.",
        },
      ]);
    } finally {
      setAiLaden(false);
    }
  }
  const haalOpdrachtVak = (o: Oefening) => o.vak || o.leerkrachten?.vak || "";

  const uniekeVakken = [
    "Alle vakken",
    ...Array.from(
      new Set(alleOefeningen.map((o) => haalOpdrachtVak(o)).filter(Boolean)),
    ),
  ];

  const categorieen = ["Alles", "Les", "Studie", "Uitbreiding"];

  const gefilterdeOefeningen = alleOefeningen.filter((o) => {
    const matchVak =
      gekozenVak === "Alle vakken" || haalOpdrachtVak(o) === gekozenVak;
    const matchCat =
      gekozenCategorie === "Alles" ||
      o.categorie?.toLowerCase() === gekozenCategorie.toLowerCase();
    return matchVak && matchCat;
  });

  const badgeKleur = (cat: string) => {
    switch (cat?.toLowerCase()) {
      case "les":
        return "bg-blue-100 text-blue-700";
      case "studie":
        return "bg-amber-100 text-amber-800";
      case "uitbreiding":
        return "bg-emerald-100 text-emerald-700";
      default:
        return "bg-slate-100 text-slate-700";
    }
  };

  const berekenLeestijd = (tekst: string) => {
    const woorden = tekst.trim().split(/\s+/).length;
    return Math.max(1, Math.round(woorden / 180));
  };

  const besteScoreVoorOpdracht = (oefeningId: string) => {
    const pogingen = voortgang.filter((v) => v.oefening_id === oefeningId);
    if (pogingen.length === 0) return null;
    return pogingen.reduce((beste, huidig) =>
      huidig.score > beste.score ? huidig : beste,
    );
  };

  const alineaLijst = oefening
    ? oefening.tekst
        .split(/\n+/)
        .map((alinea) => alinea.trim())
        .filter(Boolean)
    : [];

  return (
    <main
      onCopy={blokkeerActie}
      onCut={blokkeerActie}
      onPaste={blokkeerActie}
      onContextMenu={blokkeerActie}
      className="min-h-screen bg-slate-100 pt-8 pb-24 px-4 sm:px-6 text-slate-800"
    >
      {/* STAP 1: INLOGGEN MET LEERLINGACCOUNT */}
      {stap === "login" && (
        <div className="max-w-md mx-auto bg-white p-8 rounded-2xl shadow-sm border border-slate-200">
          <h1 className="text-2xl font-bold mb-2">Leestool</h1>
          <p className="text-slate-600 mb-6 text-sm">
            Log in met de gebruikersnaam en het wachtwoord dat je op school
            kreeg.
          </p>

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-sm font-semibold mb-1">
                Gebruikersnaam
              </label>
              <input
                type="text"
                value={gebruikersnaamInput}
                onChange={(e) => setGebruikersnaamInput(e.target.value)}
                placeholder="bv. lotte.peeters"
                autoComplete="username"
                className="w-full p-3 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold mb-1">
                Wachtwoord
              </label>
              <input
                type="password"
                value={wachtwoordInput}
                onChange={(e) => setWachtwoordInput(e.target.value)}
                placeholder="••••••••"
                autoComplete="current-password"
                className="w-full p-3 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            {loginFout && (
              <p className="text-sm text-red-600 font-medium">{loginFout}</p>
            )}

            <button
              type="submit"
              disabled={laden}
              className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold py-3 rounded-lg transition cursor-pointer"
            >
              {laden ? "Inloggen..." : "Inloggen →"}
            </button>
          </form>
        </div>
      )}

      {/* STAP 2: LEERLINGENDASHBOARD */}
      {stap === "dashboard" && leerling && (
        <div className="max-w-4xl mx-auto">
          <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200 mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <h1 className="text-2xl font-bold">
                Hallo, {leerling.volledige_naam}
              </h1>
              <p className="text-slate-500 text-sm">
                Klas <strong>{leerling.klas}</strong> • Gebruikersnaam:{" "}
                <code className="bg-slate-100 px-1.5 py-0.5 rounded">
                  {leerling.gebruikersnaam}
                </code>
              </p>
            </div>
            <button
              onClick={handleUitloggen}
              className="text-sm font-medium text-slate-600 hover:text-red-600 bg-slate-100 hover:bg-red-50 px-4 py-2 rounded-lg transition self-start sm:self-auto cursor-pointer"
            >
              Uitloggen
            </button>
          </div>

          {/* Filter op Vak */}
          {uniekeVakken.length > 2 && (
            <div className="flex flex-wrap gap-2 mb-3">
              {uniekeVakken.map((vak) => (
                <button
                  key={vak}
                  onClick={() => setGekozenVak(vak)}
                  className={`px-4 py-1.5 rounded-full text-xs font-bold transition cursor-pointer ${
                    gekozenVak === vak
                      ? "bg-indigo-600 text-white shadow-sm"
                      : "bg-white text-indigo-800 border border-indigo-200 hover:bg-indigo-50"
                  }`}
                >
                  {vak}
                </button>
              ))}
            </div>
          )}

          {/* Filter op Categorie */}
          <div className="flex flex-wrap gap-2 mb-6">
            {categorieen.map((cat) => (
              <button
                key={cat}
                onClick={() => setGekozenCategorie(cat)}
                className={`px-4 py-2 rounded-full text-sm font-semibold transition cursor-pointer ${
                  gekozenCategorie === cat
                    ? "bg-blue-600 text-white shadow-sm"
                    : "bg-white text-slate-700 border border-slate-200 hover:bg-slate-50"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          {gefilterdeOefeningen.length === 0 ? (
            <div className="bg-white p-8 rounded-2xl border border-slate-200 text-center text-slate-500">
              Er staan nog geen opdrachten klaar voor deze selectie.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {gefilterdeOefeningen.map((item) => {
                const beste = besteScoreVoorOpdracht(item.id);
                return (
                  <div
                    key={item.id}
                    className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200 flex flex-col justify-between hover:border-blue-300 transition"
                  >
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {haalOpdrachtVak(item) && (
                            <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-indigo-100 text-indigo-800">
                              {haalOpdrachtVak(item)}
                            </span>
                          )}
                          <span
                            className={`text-xs font-bold px-2.5 py-1 rounded-full ${badgeKleur(
                              item.categorie,
                            )}`}
                          >
                            {item.categorie}
                          </span>
                        </div>

                        <div className="flex items-center gap-1.5">
                          {item.ai_toegestaan && (
                            <span className="text-xs font-medium bg-violet-100 text-violet-700 px-2.5 py-1 rounded-full">
                              ✨ Lees-hulp
                            </span>
                          )}
                          {beste && (
                            <span className="text-xs font-bold bg-green-100 text-green-700 px-2.5 py-1 rounded-full">
                              ✓ {beste.score}/{beste.totaal}
                            </span>
                          )}
                        </div>
                      </div>

                      <h2 className="text-lg font-bold mb-1">{item.titel}</h2>
                      {item.leerkrachten?.volledige_naam && (
                        <p className="text-xs text-slate-400 mb-2">
                          Door {item.leerkrachten.volledige_naam}
                        </p>
                      )}
                      <p className="text-slate-600 text-sm line-clamp-2 mb-4">
                        {item.tekst}
                      </p>
                    </div>

                    <div className="pt-4 border-t border-slate-100 flex items-center justify-between">
                      <span className="text-xs text-slate-400">
                        ± {berekenLeestijd(item.tekst)} min. leestijd
                      </span>
                      <button
                        onClick={() => startOpdracht(item)}
                        disabled={laden}
                        className="bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold px-4 py-2 rounded-lg transition cursor-pointer"
                      >
                        {beste ? "Opnieuw maken" : "Start opdracht →"}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* STAP 3: OEFENSCHERM (TEKST LINKS IN ALINEA'S, VRAGEN RECHTS) */}
      {stap === "oefening" && oefening && leerling && (
        <div
          className={`max-w-7xl mx-auto select-none transition duration-200 ${
            waarschuwingOpen ? "blur-md pointer-events-none" : ""
          }`}
        >
          <div className="bg-white p-5 sm:p-6 rounded-2xl shadow-sm border border-slate-200 mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <div className="flex flex-wrap items-center gap-2 mb-2">
                {haalOpdrachtVak(oefening) && (
                  <span className="text-xs font-bold px-3 py-1 rounded-full bg-indigo-100 text-indigo-800">
                    {haalOpdrachtVak(oefening)}
                  </span>
                )}
                <span
                  className={`inline-block text-xs font-bold px-3 py-1 rounded-full ${badgeKleur(
                    oefening.categorie,
                  )}`}
                >
                  {oefening.categorie}
                </span>
              </div>
              <h1 className="text-xl sm:text-2xl font-bold">
                {oefening.titel}
              </h1>
            </div>
            <div className="text-xs text-slate-500 sm:text-right shrink-0">
              <p className="font-semibold text-slate-700">
                {leerling.volledige_naam}
              </p>
              <p>
                Klas {leerling.klas} • ± {berekenLeestijd(oefening.tekst)} min.
                leestijd
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
            <section className="bg-white p-6 sm:p-8 rounded-2xl shadow-sm border border-slate-200 lg:sticky lg:top-6 lg:max-h-[calc(100vh-3rem)] lg:overflow-y-auto">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-5">
                <h2 className="text-sm font-bold uppercase tracking-wider text-blue-700">
                  Leestekst
                </h2>
                <span className="text-xs text-slate-400">
                  {alineaLijst.length}{" "}
                  {alineaLijst.length === 1 ? "alinea" : "alinea's"}
                </span>
              </div>

              <div className="bg-slate-50 border-l-4 border-blue-600 p-5 sm:p-6 rounded-r-xl space-y-4 leading-relaxed text-base sm:text-[17px] text-slate-800">
                {alineaLijst.map((alinea, idx) => (
                  <p key={idx}>{alinea}</p>
                ))}
              </div>
            </section>

            <section className="bg-white p-6 sm:p-8 rounded-2xl shadow-sm border border-slate-200">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-5">
                <h2 className="text-sm font-bold uppercase tracking-wider text-slate-700">
                  Vragen ({vragen.length})
                </h2>
                <span className="text-xs text-slate-400">
                  Beantwoord alle vragen
                </span>
              </div>

              <div className="space-y-6 mb-8">
                {vragen.map((v, idx) => (
                  <div
                    key={v.id}
                    className="pb-6 border-b border-slate-200 last:border-b-0 last:pb-0"
                  >
                    <p className="font-semibold mb-3 text-slate-900">
                      Vraag {idx + 1}: {v.vraagtekst}
                    </p>

                    {v.type === "open" ? (
                      <div className="space-y-1.5">
                        <input
                          type="text"
                          value={gekozenAntwoorden[v.id] || ""}
                          onChange={(e) =>
                            setGekozenAntwoorden((prev) => ({
                              ...prev,
                              [v.id]: e.target.value,
                            }))
                          }
                          placeholder="Typ hier het exacte antwoord uit de tekst..."
                          autoComplete="off"
                          spellCheck={false}
                          className="w-full p-3 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 select-text"
                        />
                        <p className="text-xs text-slate-400">
                          Typ het antwoord letterlijk over uit de tekst (plakken
                          is uitgeschakeld).
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {v.opties.map((optie) => (
                          <label
                            key={optie}
                            className={`flex items-start gap-3 p-3 border rounded-lg cursor-pointer transition ${
                              gekozenAntwoorden[v.id] === optie
                                ? "border-blue-500 bg-blue-50/50"
                                : "border-slate-300 hover:bg-slate-50"
                            }`}
                          >
                            <input
                              type="radio"
                              name={`vraag-${v.id}`}
                              value={optie}
                              checked={gekozenAntwoorden[v.id] === optie}
                              onChange={() =>
                                setGekozenAntwoorden((prev) => ({
                                  ...prev,
                                  [v.id]: optie,
                                }))
                              }
                              className="mt-1"
                            />
                            <span className="text-sm sm:text-base">
                              {optie}
                            </span>
                          </label>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>

              <button
                onClick={dienIn}
                className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold px-6 py-3.5 rounded-xl transition cursor-pointer"
              >
                Antwoorden indienen
              </button>
            </section>
          </div>
        </div>
      )}

      {/* STAP 4: RESULTAATSCHERM */}
      {stap === "resultaat" && leerling && (
        <div className="max-w-xl mx-auto bg-white p-8 rounded-2xl shadow-sm border border-slate-200 text-center">
          <h1 className="text-2xl font-bold mb-2">
            Goed gedaan, {leerling.volledige_naam}!
          </h1>
          <p className="text-xl font-semibold text-blue-600 mb-3">
            Je behaalde {score} op {vragen.length}.
          </p>
          <p className="text-slate-600 text-sm mb-6">{opslagStatus}</p>

          <button
            onClick={() => laadDashboardVoorLeerling(leerling.id)}
            className="bg-blue-600 hover:bg-blue-700 text-white font-semibold px-6 py-3 rounded-lg transition cursor-pointer"
          >
            ← Terug naar het opdrachtenoverzicht
          </button>
        </div>
      )}

      {/* WAARSCHUWING OVERLAY BIJ TABBLAD-WISSEL */}
      {waarschuwingOpen && (
        <div className="fixed inset-0 bg-slate-900/80 flex items-center justify-center z-50 p-4">
          <div className="bg-white p-8 rounded-2xl max-w-md text-center border-t-8 border-red-600 shadow-xl">
            <h2 className="text-xl font-bold text-red-600 mb-2">
              ⚠️ Blijf in dit tabblad!
            </h2>
            <p className="text-slate-600 mb-4">
              Je hebt het oefenscherm verlaten. Dit wordt geregistreerd bij je
              resultaat.
            </p>
            <p className="font-bold mb-6">
              Aantal keer weggeklikt: {tabSwitches}
            </p>
            <button
              onClick={() => setWaarschuwingOpen(false)}
              className="bg-blue-600 hover:bg-blue-700 text-white font-semibold px-6 py-2.5 rounded-lg cursor-pointer"
            >
              Terug naar de oefening
            </button>
          </div>
        </div>
      )}

      {/* ZWEVENDE AI LEES-ASSISTENT */}
      {stap === "oefening" && oefening?.ai_toegestaan && (
        <>
          <button
            onClick={() => setAiOpen(!aiOpen)}
            className="fixed bottom-6 right-6 bg-violet-600 hover:bg-violet-700 text-white font-semibold px-5 py-3 rounded-full shadow-lg cursor-pointer z-40"
          >
            ✨ Lees-hulp
          </button>

          {aiOpen && (
            <div className="fixed bottom-20 right-6 w-80 bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden z-40">
              <div className="bg-violet-600 text-white px-4 py-3 font-semibold flex justify-between items-center">
                <span>AI Lees-assistent</span>
                <button
                  onClick={() => setAiOpen(false)}
                  className="cursor-pointer"
                >
                  ✕
                </button>
              </div>

              <div className="p-4 max-h-64 overflow-y-auto space-y-3 text-sm">
                {aiBerichten.map((b, i) => (
                  <p key={i}>
                    <strong>{b.afzender}:</strong> {b.tekst}
                  </p>
                ))}
                {aiLaden && (
                  <p className="text-slate-400 italic">
                    <strong>Hulp:</strong> Even nadenken...
                  </p>
                )}
              </div>

              <div className="flex border-t border-slate-200">
                <input
                  type="text"
                  value={aiVraag}
                  onChange={(e) => setAiVraag(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && stuurAiVraag()}
                  placeholder="Typ een moeilijk woord..."
                  className="flex-1 p-3 text-sm focus:outline-none select-text"
                />
                <button
                  onClick={stuurAiVraag}
                  className="bg-violet-600 text-white px-4 text-sm font-semibold cursor-pointer"
                >
                  Stuur
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </main>
  );
}
