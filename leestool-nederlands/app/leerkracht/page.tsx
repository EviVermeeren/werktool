"use client";

import { useState } from "react";
import Link from "next/link";

interface NieuweVraag {
  type: "meerkeuze" | "open";
  vraagtekst: string;
  opties: string[];
  juistIndex: number;
  openJuistAntwoord: string;
}

interface BestaandeVraag {
  id: string;
  type?: "meerkeuze" | "open";
  vraagtekst: string;
  opties: string[];
  juist_antwoord: string;
}

interface BestaandeOefening {
  id: string;
  titel: string;
  tekst: string;
  categorie: string;
  ai_toegestaan: boolean;
  aangemaakt_op: string;
  vragen: BestaandeVraag[];
}

interface AntwoordDetail {
  vraag_id?: string;
  type?: "meerkeuze" | "open";
  vraagtekst: string;
  gekozen_antwoord: string;
  juist_antwoord: string;
  is_juist: boolean;
}

interface ResultaatItem {
  id: string;
  leerling_id: string | null;
  leerling_naam: string;
  klas: string;
  score: number;
  totaal: number;
  tab_switches: number;
  aangemaakt_op: string;
  antwoorden?: AntwoordDetail[];
  oefeningen: { titel: string; categorie: string; tekst?: string } | null;
}

interface LeerlingItem {
  id: string;
  gebruikersnaam: string;
  volledige_naam: string;
  klas: string;
  aangemaakt_op: string;
}

const legeVraag = (): NieuweVraag => ({
  type: "meerkeuze",
  vraagtekst: "",
  opties: ["", "", ""],
  juistIndex: 0,
  openJuistAntwoord: "",
});

function maakGebruikersnaamSuggestie(naam: string): string {
  return naam
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, ".");
}

export default function LeerkrachtPage() {
  // Authenticatie
  const [wachtwoord, setWachtwoord] = useState("");
  const [ingelogd, setIngelogd] = useState(false);
  const [loginLaden, setLoginLaden] = useState(false);
  const [loginFout, setLoginFout] = useState("");

  // Navigatie & bewerkmodus
  const [actieveTab, setActieveTab] = useState<
    "nieuw" | "beheer" | "leerlingen"
  >("nieuw");
  const [bewerkId, setBewerkId] = useState<string | null>(null);

  // Formulier opdracht
  const [titel, setTitel] = useState("");
  const [categorie, setCategorie] = useState<"Les" | "Studie" | "Uitbreiding">(
    "Les",
  );
  const [aiToegestaan, setAiToegestaan] = useState(true);
  const [tekst, setTekst] = useState("");
  const [vragen, setVragen] = useState<NieuweVraag[]>([
    legeVraag(),
    legeVraag(),
  ]);
  const [opslaanLaden, setOpslaanLaden] = useState(false);
  const [melding, setMelding] = useState<{
    type: "ok" | "fout";
    tekst: string;
  } | null>(null);

  // Bestaande opdrachten & resultaten
  const [oefeningen, setOefeningen] = useState<BestaandeOefening[]>([]);
  const [resultaten, setResultaten] = useState<ResultaatItem[]>([]);
  const [gekozenKlas, setGekozenKlas] = useState("Alle");
  const [gekozenLeerlingFilter, setGekozenLeerlingFilter] = useState("Alle");

  // Detail-modal voor ingevulde opdracht van leerling
  const [geselecteerdResultaat, setGeselecteerdResultaat] =
    useState<ResultaatItem | null>(null);
  const [toonTekstInDetail, setToonTekstInDetail] = useState(false);

  // Leerlingenbeheer
  const [leerlingen, setLeerlingen] = useState<LeerlingItem[]>([]);
  const [llNaam, setLlNaam] = useState("");
  const [llGebruikersnaam, setLlGebruikersnaam] = useState("");
  const [llKlas, setLlKlas] = useState("");
  const [llWachtwoord, setLlWachtwoord] = useState("");
  const [llMelding, setLlMelding] = useState<{
    type: "ok" | "fout";
    tekst: string;
  } | null>(null);
  const [llOpslaanLaden, setLlOpslaanLaden] = useState(false);
  const [llKlasFilter, setLlKlasFilter] = useState("Alle");

  async function laadGegevens(pw: string) {
    const [resOef, resLl] = await Promise.all([
      fetch("/api/leerkracht", { headers: { "x-leerkracht-wachtwoord": pw } }),
      fetch("/api/leerkracht/leerlingen", {
        headers: { "x-leerkracht-wachtwoord": pw },
      }),
    ]);

    if (!resOef.ok) return false;

    const dataOef = await resOef.json();
    setOefeningen(dataOef.oefeningen || []);
    setResultaten(dataOef.resultaten || []);

    if (resLl.ok) {
      const dataLl = await resLl.json();
      setLeerlingen(dataLl.leerlingen || []);
    }

    return true;
  }

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setLoginFout("");
    setLoginLaden(true);

    const gelukt = await laadGegevens(wachtwoord);
    setLoginLaden(false);

    if (gelukt) {
      setIngelogd(true);
    } else {
      setLoginFout(
        "Onjuist wachtwoord. Controleer LEERKRACHT_WACHTWOORD in je .env.local bestand.",
      );
    }
  }

  function resetFormulier() {
    setBewerkId(null);
    setTitel("");
    setTekst("");
    setCategorie("Les");
    setAiToegestaan(true);
    setVragen([legeVraag(), legeVraag()]);
  }

  function startBewerken(o: BestaandeOefening) {
    setBewerkId(o.id);
    setTitel(o.titel);
    setTekst(o.tekst);
    setCategorie((o.categorie as "Les" | "Studie" | "Uitbreiding") || "Les");
    setAiToegestaan(o.ai_toegestaan);

    if (o.vragen && o.vragen.length > 0) {
      setVragen(
        o.vragen.map((v) => {
          const vraagType = v.type === "open" ? "open" : "meerkeuze";
          if (vraagType === "open") {
            return {
              type: "open",
              vraagtekst: v.vraagtekst || "",
              opties: ["", "", ""],
              juistIndex: 0,
              openJuistAntwoord: v.juist_antwoord || "",
            };
          }

          const optiesLijst = Array.isArray(v.opties)
            ? v.opties
            : typeof v.opties === "string"
              ? JSON.parse(v.opties)
              : ["", "", ""];
          const idx = optiesLijst.indexOf(v.juist_antwoord);
          return {
            type: "meerkeuze",
            vraagtekst: v.vraagtekst || "",
            opties: optiesLijst.length >= 2 ? [...optiesLijst] : ["", "", ""],
            juistIndex: idx >= 0 ? idx : 0,
            openJuistAntwoord: "",
          };
        }),
      );
    } else {
      setVragen([legeVraag()]);
    }

    setMelding(null);
    setActieveTab("nieuw");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  // Vragen-helpers
  function updateVraagType(vIdx: number, nieuwType: "meerkeuze" | "open") {
    setVragen((prev) =>
      prev.map((v, i) => (i === vIdx ? { ...v, type: nieuwType } : v)),
    );
  }

  function updateVraagTekst(vIdx: number, waarde: string) {
    setVragen((prev) =>
      prev.map((v, i) => (i === vIdx ? { ...v, vraagtekst: waarde } : v)),
    );
  }

  function updateOpenAntwoord(vIdx: number, waarde: string) {
    setVragen((prev) =>
      prev.map((v, i) =>
        i === vIdx ? { ...v, openJuistAntwoord: waarde } : v,
      ),
    );
  }

  function updateOptie(vIdx: number, oIdx: number, waarde: string) {
    setVragen((prev) =>
      prev.map((v, i) =>
        i === vIdx
          ? { ...v, opties: v.opties.map((o, j) => (j === oIdx ? waarde : o)) }
          : v,
      ),
    );
  }

  function voegOptieToe(vIdx: number) {
    setVragen((prev) =>
      prev.map((v, i) =>
        i === vIdx ? { ...v, opties: [...v.opties, ""] } : v,
      ),
    );
  }

  function verwijderOptie(vIdx: number, oIdx: number) {
    setVragen((prev) =>
      prev.map((v, i) => {
        if (i !== vIdx || v.opties.length <= 2) return v;
        const nieuweOpties = v.opties.filter((_, j) => j !== oIdx);
        const nieuweJuist =
          v.juistIndex === oIdx
            ? 0
            : v.juistIndex > oIdx
              ? v.juistIndex - 1
              : v.juistIndex;
        return { ...v, opties: nieuweOpties, juistIndex: nieuweJuist };
      }),
    );
  }

  function voegVraagToe() {
    setVragen((prev) => [...prev, legeVraag()]);
  }

  function verwijderVraag(vIdx: number) {
    if (vragen.length <= 1) return;
    setVragen((prev) => prev.filter((_, i) => i !== vIdx));
  }

  async function handleOpslaan(e: React.FormEvent) {
    e.preventDefault();
    setMelding(null);

    if (!titel.trim() || !tekst.trim()) {
      setMelding({ type: "fout", tekst: "Vul een titel en een leestekst in." });
      return;
    }

    const geformatteerdeVragen = [];
    for (let i = 0; i < vragen.length; i++) {
      const v = vragen[i];

      if (!v.vraagtekst.trim()) {
        setMelding({
          type: "fout",
          tekst: `Vul de vraagtekst in bij vraag ${i + 1}.`,
        });
        return;
      }

      if (v.type === "open") {
        if (!v.openJuistAntwoord.trim()) {
          setMelding({
            type: "fout",
            tekst: `Vul het exacte juiste antwoord in bij open vraag ${i + 1}.`,
          });
          return;
        }

        geformatteerdeVragen.push({
          type: "open",
          vraagtekst: v.vraagtekst.trim(),
          opties: [],
          juist_antwoord: v.openJuistAntwoord.trim(),
        });
      } else {
        const ingevuldeOpties = v.opties.map((o) => o.trim()).filter(Boolean);
        const juistAntwoord = v.opties[v.juistIndex]?.trim();

        if (ingevuldeOpties.length < 2) {
          setMelding({
            type: "fout",
            tekst: `Vraag ${i + 1} heeft minstens 2 antwoordopties nodig.`,
          });
          return;
        }
        if (!juistAntwoord) {
          setMelding({
            type: "fout",
            tekst: `Duid bij vraag ${i + 1} een ingevulde optie aan als juist antwoord.`,
          });
          return;
        }

        geformatteerdeVragen.push({
          type: "meerkeuze",
          vraagtekst: v.vraagtekst.trim(),
          opties: ingevuldeOpties,
          juist_antwoord: juistAntwoord,
        });
      }
    }

    setOpslaanLaden(true);
    const wasBewerking = Boolean(bewerkId);

    const res = await fetch("/api/leerkracht", {
      method: wasBewerking ? "PUT" : "POST",
      headers: {
        "Content-Type": "application/json",
        "x-leerkracht-wachtwoord": wachtwoord,
      },
      body: JSON.stringify({
        id: bewerkId,
        titel,
        tekst,
        categorie,
        ai_toegestaan: aiToegestaan,
        vragen: geformatteerdeVragen,
      }),
    });

    const data = await res.json();
    setOpslaanLaden(false);

    if (!res.ok) {
      setMelding({
        type: "fout",
        tekst: data.error || "Fout bij het opslaan.",
      });
      return;
    }

    resetFormulier();
    setMelding({
      type: "ok",
      tekst: wasBewerking
        ? "Wijzigingen opgeslagen! De opdracht is meteen bijgewerkt voor je leerlingen."
        : "Opdracht opgeslagen! Ze staat nu meteen klaar op het leerlingendashboard.",
    });
    await laadGegevens(wachtwoord);
  }

  async function handleVerwijderOpdracht(id: string, opdrachtTitel: string) {
    if (
      !confirm(
        `Weet je zeker dat je "${opdrachtTitel}" (inclusief vragen en resultaten) wilt verwijderen?`,
      )
    ) {
      return;
    }

    const res = await fetch(`/api/leerkracht?id=${id}`, {
      method: "DELETE",
      headers: { "x-leerkracht-wachtwoord": wachtwoord },
    });

    if (res.ok) {
      if (bewerkId === id) resetFormulier();
      await laadGegevens(wachtwoord);
    }
  }

  async function handleVerwijderResultaat(r: ResultaatItem) {
    const opdrachtTitel = r.oefeningen?.titel || "deze opdracht";
    if (
      !confirm(
        `Weet je zeker dat je de inzending van ${r.leerling_naam} voor "${opdrachtTitel}" wilt verwijderen? De opdracht komt bij deze leerling weer op 'niet gemaakt' te staan.`,
      )
    ) {
      return;
    }

    const res = await fetch(`/api/leerkracht?resultaat_id=${r.id}`, {
      method: "DELETE",
      headers: { "x-leerkracht-wachtwoord": wachtwoord },
    });

    if (res.ok) {
      if (geselecteerdResultaat?.id === r.id) {
        setGeselecteerdResultaat(null);
      }
      await laadGegevens(wachtwoord);
    } else {
      alert("Kon de inzending niet verwijderen.");
    }
  }

  async function handleLeerlingAanmaken(e: React.FormEvent) {
    e.preventDefault();
    setLlMelding(null);

    if (
      !llNaam.trim() ||
      !llGebruikersnaam.trim() ||
      !llKlas.trim() ||
      !llWachtwoord.trim()
    ) {
      setLlMelding({
        type: "fout",
        tekst: "Vul naam, gebruikersnaam, klas en wachtwoord in.",
      });
      return;
    }

    setLlOpslaanLaden(true);
    const res = await fetch("/api/leerkracht/leerlingen", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-leerkracht-wachtwoord": wachtwoord,
      },
      body: JSON.stringify({
        volledige_naam: llNaam,
        gebruikersnaam: llGebruikersnaam,
        klas: llKlas,
        wachtwoord: llWachtwoord,
      }),
    });

    const data = await res.json();
    setLlOpslaanLaden(false);

    if (!res.ok) {
      setLlMelding({
        type: "fout",
        tekst: data.error || "Kon account niet aanmaken.",
      });
      return;
    }

    setLlMelding({
      type: "ok",
      tekst: `Account aangemaakt voor ${llNaam.trim()} (${llGebruikersnaam.trim().toLowerCase()}).`,
    });
    setLlNaam("");
    setLlGebruikersnaam("");
    setLlWachtwoord("");
    await laadGegevens(wachtwoord);
  }

  async function handleWachtwoordReset(ll: LeerlingItem) {
    const nieuw = prompt(
      `Geef een nieuw wachtwoord in voor ${ll.volledige_naam}:`,
    );
    if (!nieuw || !nieuw.trim()) return;

    const res = await fetch("/api/leerkracht/leerlingen", {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        "x-leerkracht-wachtwoord": wachtwoord,
      },
      body: JSON.stringify({ id: ll.id, nieuw_wachtwoord: nieuw.trim() }),
    });

    if (res.ok) {
      alert(`Wachtwoord voor ${ll.volledige_naam} is aangepast.`);
    }
  }

  async function handleVerwijderLeerling(ll: LeerlingItem) {
    if (
      !confirm(
        `Weet je zeker dat je het account van ${ll.volledige_naam} (en al diens resultaten) wilt verwijderen?`,
      )
    ) {
      return;
    }

    const res = await fetch(`/api/leerkracht/leerlingen?id=${ll.id}`, {
      method: "DELETE",
      headers: { "x-leerkracht-wachtwoord": wachtwoord },
    });

    if (res.ok) {
      await laadGegevens(wachtwoord);
    }
  }

  function openResultaatDetail(r: ResultaatItem) {
    setGeselecteerdResultaat(r);
    setToonTekstInDetail(false);
  }

  const aantalWoorden = tekst.trim() ? tekst.trim().split(/\s+/).length : 0;
  const uniekeKlassen = [
    "Alle",
    ...Array.from(new Set(resultaten.map((r) => r.klas))),
  ];
  const uniekeNamen = [
    "Alle",
    ...Array.from(new Set(resultaten.map((r) => r.leerling_naam))),
  ];

  const gefilterdeResultaten = resultaten.filter((r) => {
    const matchKlas = gekozenKlas === "Alle" || r.klas === gekozenKlas;
    const matchNaam =
      gekozenLeerlingFilter === "Alle" ||
      r.leerling_naam === gekozenLeerlingFilter;
    return matchKlas && matchNaam;
  });

  const leerlingKlassen = [
    "Alle",
    ...Array.from(new Set(leerlingen.map((l) => l.klas))),
  ];
  const gefilterdeLeerlingen =
    llKlasFilter === "Alle"
      ? leerlingen
      : leerlingen.filter((l) => l.klas === llKlasFilter);

  if (!ingelogd) {
    return (
      <main className="min-h-screen bg-slate-100 flex items-center justify-center px-4 text-slate-800">
        <div className="max-w-md w-full bg-white p-8 rounded-2xl shadow-sm border border-slate-200">
          <div className="flex items-center justify-between mb-4">
            <span className="text-xs font-bold uppercase tracking-wider bg-slate-100 text-slate-600 px-3 py-1 rounded-full">
              Leerkrachtenomgeving
            </span>
            <Link href="/" className="text-xs text-blue-600 hover:underline">
              ← Leerlingenscherm
            </Link>
          </div>

          <h1 className="text-2xl font-bold mb-2">Inloggen als leerkracht</h1>
          <p className="text-slate-600 text-sm mb-6">
            Voer het leerkrachtwachtwoord in om opdrachten, leerlingaccounts en
            resultaten te beheren.
          </p>

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-sm font-semibold mb-1">
                Wachtwoord
              </label>
              <input
                type="password"
                value={wachtwoord}
                onChange={(e) => setWachtwoord(e.target.value)}
                placeholder="••••••••"
                className="w-full p-3 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            {loginFout && (
              <p className="text-sm text-red-600 font-medium">{loginFout}</p>
            )}

            <button
              type="submit"
              disabled={loginLaden}
              className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold py-3 rounded-lg transition cursor-pointer"
            >
              {loginLaden ? "Controleren..." : "Open dashboard"}
            </button>
          </form>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-slate-100 py-8 px-4 text-slate-800">
      <div className="max-w-4xl mx-auto">
        {/* Header */}
        <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200 mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold">Leerkrachtendashboard</h1>
            <p className="text-slate-500 text-sm">
              Beheer opdrachten, leerlingaccounts en resultaten per klas
            </p>
          </div>
          <Link
            href="/"
            className="inline-block bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-semibold px-4 py-2 rounded-lg transition self-start sm:self-auto"
          >
            ← Bekijk leerlingenscherm
          </Link>
        </div>

        {/* Tabs */}
        <div className="flex flex-wrap gap-2 mb-6">
          <button
            onClick={() => {
              setActieveTab("nieuw");
              setMelding(null);
            }}
            className={`px-5 py-2.5 rounded-xl font-semibold text-sm transition cursor-pointer ${
              actieveTab === "nieuw"
                ? "bg-blue-600 text-white shadow-sm"
                : "bg-white text-slate-700 border border-slate-200 hover:bg-slate-50"
            }`}
          >
            {bewerkId ? "✏️ Opdracht bewerken" : "+ Nieuwe opdracht maken"}
          </button>
          <button
            onClick={() => setActieveTab("beheer")}
            className={`px-5 py-2.5 rounded-xl font-semibold text-sm transition cursor-pointer ${
              actieveTab === "beheer"
                ? "bg-blue-600 text-white shadow-sm"
                : "bg-white text-slate-700 border border-slate-200 hover:bg-slate-50"
            }`}
          >
            Opdrachten & resultaten ({oefeningen.length})
          </button>
          <button
            onClick={() => setActieveTab("leerlingen")}
            className={`px-5 py-2.5 rounded-xl font-semibold text-sm transition cursor-pointer ${
              actieveTab === "leerlingen"
                ? "bg-blue-600 text-white shadow-sm"
                : "bg-white text-slate-700 border border-slate-200 hover:bg-slate-50"
            }`}
          >
            Leerlingen & accounts ({leerlingen.length})
          </button>
        </div>

        {/* TAB 1: NIEUWE OPDRACHT AANMAKEN OF BEWERKEN */}
        {actieveTab === "nieuw" && (
          <form
            onSubmit={handleOpslaan}
            className="bg-white p-6 sm:p-8 rounded-2xl shadow-sm border border-slate-200 space-y-6"
          >
            {bewerkId && (
              <div className="flex items-center justify-between bg-amber-50 border border-amber-200 text-amber-900 px-4 py-3 rounded-xl text-sm">
                <span>
                  Je bewerkt momenteel: <strong>{titel}</strong>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    resetFormulier();
                    setMelding(null);
                  }}
                  className="font-semibold underline hover:text-amber-700 cursor-pointer"
                >
                  Annuleren (nieuwe maken)
                </button>
              </div>
            )}

            <h2 className="text-xl font-bold border-b border-slate-100 pb-3">
              1. Leestekst & instellingen
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-sm font-semibold mb-1">
                  Titel van de opdracht
                </label>
                <input
                  type="text"
                  value={titel}
                  onChange={(e) => setTitel(e.target.value)}
                  placeholder="bv. Waarom AI steeds vaker teksten schrijft"
                  className="w-full p-3 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold mb-1">
                  Categorie
                </label>
                <select
                  value={categorie}
                  onChange={(e) =>
                    setCategorie(
                      e.target.value as "Les" | "Studie" | "Uitbreiding",
                    )
                  }
                  className="w-full p-3 border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="Les">Les</option>
                  <option value="Studie">Studie</option>
                  <option value="Uitbreiding">Uitbreiding</option>
                </select>
              </div>
            </div>

            <div>
              <div className="flex justify-between items-center mb-1">
                <label className="block text-sm font-semibold">Leestekst</label>
                <span className="text-xs text-slate-400">
                  {aantalWoorden} woorden (±{" "}
                  {Math.max(1, Math.round(aantalWoorden / 180))} min. leestijd)
                </span>
              </div>
              <textarea
                rows={6}
                value={tekst}
                onChange={(e) => setTekst(e.target.value)}
                placeholder="Plak of typ hier de volledige leestekst voor de leerlingen..."
                className="w-full p-3 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 leading-relaxed"
              />
            </div>

            <label className="flex items-center gap-3 p-4 bg-violet-50 border border-violet-200 rounded-xl cursor-pointer">
              <input
                type="checkbox"
                checked={aiToegestaan}
                onChange={(e) => setAiToegestaan(e.target.checked)}
                className="w-4 h-4 accent-violet-600"
              />
              <div>
                <span className="font-semibold text-sm text-violet-900">
                  ✨ AI Lees-assistent toestaan bij deze opdracht
                </span>
                <p className="text-xs text-violet-700">
                  Leerlingen kunnen moeilijke woorden laten uitleggen (zonder
                  dat de AI antwoorden verklapt).
                </p>
              </div>
            </label>

            <div className="pt-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-4">
                <h2 className="text-xl font-bold">
                  2. Leesvragen ({vragen.length})
                </h2>
                <button
                  type="button"
                  onClick={voegVraagToe}
                  className="text-sm font-semibold bg-blue-50 text-blue-700 hover:bg-blue-100 px-3 py-1.5 rounded-lg cursor-pointer"
                >
                  + Vraag toevoegen
                </button>
              </div>

              <div className="space-y-6">
                {vragen.map((v, vIdx) => (
                  <div
                    key={vIdx}
                    className="p-5 bg-slate-50 border border-slate-200 rounded-xl space-y-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-3">
                        <span className="font-bold text-sm text-slate-700">
                          Vraag {vIdx + 1}
                        </span>
                        <div className="inline-flex rounded-lg border border-slate-300 bg-white p-0.5 text-xs font-semibold">
                          <button
                            type="button"
                            onClick={() => updateVraagType(vIdx, "meerkeuze")}
                            className={`px-2.5 py-1 rounded-md transition cursor-pointer ${
                              v.type === "meerkeuze"
                                ? "bg-blue-600 text-white"
                                : "text-slate-600 hover:text-slate-900"
                            }`}
                          >
                            Meerkeuze
                          </button>
                          <button
                            type="button"
                            onClick={() => updateVraagType(vIdx, "open")}
                            className={`px-2.5 py-1 rounded-md transition cursor-pointer ${
                              v.type === "open"
                                ? "bg-blue-600 text-white"
                                : "text-slate-600 hover:text-slate-900"
                            }`}
                          >
                            Open vraag
                          </button>
                        </div>
                      </div>

                      {vragen.length > 1 && (
                        <button
                          type="button"
                          onClick={() => verwijderVraag(vIdx)}
                          className="text-xs text-red-600 hover:underline cursor-pointer"
                        >
                          Vraag verwijderen
                        </button>
                      )}
                    </div>

                    <input
                      type="text"
                      value={v.vraagtekst}
                      onChange={(e) => updateVraagTekst(vIdx, e.target.value)}
                      placeholder="Typ hier de vraag..."
                      className="w-full p-2.5 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />

                    {v.type === "open" ? (
                      <div className="space-y-1.5">
                        <label className="block text-xs font-semibold text-slate-600">
                          Exact juist antwoord (zoals het in de tekst staat):
                        </label>
                        <input
                          type="text"
                          value={v.openJuistAntwoord}
                          onChange={(e) =>
                            updateOpenAntwoord(vIdx, e.target.value)
                          }
                          placeholder="bv. binnen drie seconden"
                          className="w-full p-2.5 bg-green-50/70 border border-green-400 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-green-500"
                        />
                        <p className="text-xs text-slate-500">
                          De leerling moet dit exact overtypen. Hoofdletters,
                          dubbele spaties en een punt op het einde worden
                          automatisch genegeerd bij het nakijken.
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        <p className="text-xs font-semibold text-slate-500">
                          Antwoordmogelijkheden (vink het juiste antwoord aan):
                        </p>
                        {v.opties.map((optie, oIdx) => {
                          const isJuist = v.juistIndex === oIdx;
                          return (
                            <div
                              key={oIdx}
                              className={`flex items-center gap-2 p-2 rounded-lg border ${
                                isJuist
                                  ? "bg-green-50 border-green-400"
                                  : "bg-white border-slate-200"
                              }`}
                            >
                              <input
                                type="radio"
                                name={`juist-${vIdx}`}
                                checked={isJuist}
                                onChange={() =>
                                  setVragen((prev) =>
                                    prev.map((item, idx) =>
                                      idx === vIdx
                                        ? { ...item, juistIndex: oIdx }
                                        : item,
                                    ),
                                  )
                                }
                                title="Duid aan als juist antwoord"
                                className="w-4 h-4 accent-green-600 cursor-pointer"
                              />
                              <input
                                type="text"
                                value={optie}
                                onChange={(e) =>
                                  updateOptie(vIdx, oIdx, e.target.value)
                                }
                                placeholder={`Optie ${oIdx + 1}`}
                                className="flex-1 text-sm bg-transparent focus:outline-none"
                              />
                              {isJuist && (
                                <span className="text-xs font-bold text-green-700 px-2">
                                  ✓ Juist
                                </span>
                              )}
                              {v.opties.length > 2 && (
                                <button
                                  type="button"
                                  onClick={() => verwijderOptie(vIdx, oIdx)}
                                  className="text-xs text-slate-400 hover:text-red-600 px-1 cursor-pointer"
                                  title="Optie verwijderen"
                                >
                                  ✕
                                </button>
                              )}
                            </div>
                          );
                        })}

                        <button
                          type="button"
                          onClick={() => voegOptieToe(vIdx)}
                          className="text-xs text-blue-600 hover:underline font-medium pt-1 cursor-pointer"
                        >
                          + Extra antwoordoptie
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {melding && (
              <div
                className={`p-4 rounded-xl text-sm font-medium ${
                  melding.type === "ok"
                    ? "bg-green-50 text-green-800 border border-green-200"
                    : "bg-red-50 text-red-800 border border-red-200"
                }`}
              >
                {melding.tekst}
              </div>
            )}

            <button
              type="submit"
              disabled={opslaanLaden}
              className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold py-3.5 rounded-xl transition cursor-pointer"
            >
              {opslaanLaden
                ? "Bezig met opslaan..."
                : bewerkId
                  ? "Wijzigingen opslaan"
                  : "Opdracht opslaan & publiceren"}
            </button>
          </form>
        )}

        {/* TAB 2: OVERZICHT OPDRACHTEN & RESULTATEN */}
        {actieveTab === "beheer" && (
          <div className="space-y-8">
            <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200">
              <h2 className="text-lg font-bold mb-4">
                Gepubliceerde opdrachten
              </h2>
              {oefeningen.length === 0 ? (
                <p className="text-sm text-slate-500">
                  Nog geen opdrachten gevonden.
                </p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {oefeningen.map((o) => (
                    <div
                      key={o.id}
                      className="py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2"
                    >
                      <div>
                        <span className="font-semibold">{o.titel}</span>
                        <div className="flex items-center gap-2 text-xs text-slate-500 mt-0.5">
                          <span className="font-medium text-blue-700">
                            {o.categorie}
                          </span>
                          <span>•</span>
                          <span>{o.vragen?.length || 0} vragen</span>
                          <span>•</span>
                          <span>
                            {o.ai_toegestaan ? "✨ AI aan" : "Geen AI"}
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 self-start sm:self-auto">
                        <button
                          onClick={() => startBewerken(o)}
                          className="text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 px-3 py-1.5 rounded-lg cursor-pointer"
                        >
                          Bewerken
                        </button>
                        <button
                          onClick={() => handleVerwijderOpdracht(o.id, o.titel)}
                          className="text-xs font-semibold text-red-600 hover:bg-red-50 px-3 py-1.5 rounded-lg cursor-pointer"
                        >
                          Verwijderen
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
                <h2 className="text-lg font-bold">
                  Resultaten leerlingen ({gefilterdeResultaten.length})
                </h2>
                <div className="flex flex-wrap gap-2">
                  <select
                    value={gekozenKlas}
                    onChange={(e) => setGekozenKlas(e.target.value)}
                    className="p-2 border border-slate-300 rounded-lg text-sm bg-white"
                  >
                    {uniekeKlassen.map((k) => (
                      <option key={k} value={k}>
                        {k === "Alle" ? "Alle klassen" : `Klas ${k}`}
                      </option>
                    ))}
                  </select>

                  <select
                    value={gekozenLeerlingFilter}
                    onChange={(e) => setGekozenLeerlingFilter(e.target.value)}
                    className="p-2 border border-slate-300 rounded-lg text-sm bg-white"
                  >
                    {uniekeNamen.map((n) => (
                      <option key={n} value={n}>
                        {n === "Alle" ? "Alle leerlingen" : n}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {gefilterdeResultaten.length === 0 ? (
                <p className="text-sm text-slate-500">
                  Nog geen resultaten gevonden.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-500">
                        <th className="py-2 pr-4">Leerling</th>
                        <th className="py-2 pr-4">Klas</th>
                        <th className="py-2 pr-4">Opdracht</th>
                        <th className="py-2 pr-4">Score</th>
                        <th className="py-2 pr-4">Tab-wissels</th>
                        <th className="py-2 pr-4">Datum</th>
                        <th className="py-2 text-right">Acties</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {gefilterdeResultaten.map((r) => (
                        <tr
                          key={r.id}
                          onClick={() => openResultaatDetail(r)}
                          className="hover:bg-slate-50 cursor-pointer transition"
                        >
                          <td className="py-2.5 pr-4 font-medium">
                            {r.leerling_naam}
                          </td>
                          <td className="py-2.5 pr-4">{r.klas}</td>
                          <td className="py-2.5 pr-4">
                            {r.oefeningen?.titel || "Verwijderd"}
                          </td>
                          <td className="py-2.5 pr-4 font-semibold">
                            {r.score} / {r.totaal}
                          </td>
                          <td className="py-2.5 pr-4">
                            <span
                              className={`px-2 py-0.5 rounded-full text-xs font-bold ${
                                r.tab_switches > 0
                                  ? "bg-red-100 text-red-700"
                                  : "bg-green-100 text-green-700"
                              }`}
                            >
                              {r.tab_switches}x
                            </span>
                          </td>
                          <td className="py-2.5 pr-4 text-xs text-slate-400">
                            {new Date(r.aangemaakt_op).toLocaleString("nl-BE", {
                              day: "2-digit",
                              month: "2-digit",
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </td>
                          <td className="py-2.5 text-right whitespace-nowrap space-x-1.5">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                openResultaatDetail(r);
                              }}
                              className="text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 px-2.5 py-1 rounded-lg cursor-pointer"
                            >
                              Bekijken
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleVerwijderResultaat(r);
                              }}
                              className="text-xs font-semibold text-red-600 hover:bg-red-50 px-2.5 py-1 rounded-lg cursor-pointer"
                              title="Verwijder inzending zodat de leerling opnieuw kan starten"
                            >
                              Verwijderen
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 3: LEERLINGEN & ACCOUNTS */}
        {actieveTab === "leerlingen" && (
          <div className="space-y-8">
            <form
              onSubmit={handleLeerlingAanmaken}
              className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200 space-y-4"
            >
              <h2 className="text-lg font-bold">
                Nieuw leerlingaccount aanmaken
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-semibold mb-1">
                    Volledige naam
                  </label>
                  <input
                    type="text"
                    value={llNaam}
                    onChange={(e) => {
                      const val = e.target.value;
                      setLlNaam(val);
                      setLlGebruikersnaam(maakGebruikersnaamSuggestie(val));
                    }}
                    placeholder="bv. Lotte Peeters"
                    className="w-full p-2.5 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-sm font-semibold mb-1">
                    Gebruikersnaam (login)
                  </label>
                  <input
                    type="text"
                    value={llGebruikersnaam}
                    onChange={(e) => setLlGebruikersnaam(e.target.value)}
                    placeholder="bv. lotte.peeters"
                    className="w-full p-2.5 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-sm font-semibold mb-1">
                    Klas
                  </label>
                  <input
                    type="text"
                    value={llKlas}
                    onChange={(e) => setLlKlas(e.target.value)}
                    placeholder="bv. 2A"
                    className="w-full p-2.5 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-sm font-semibold mb-1">
                    Wachtwoord
                  </label>
                  <input
                    type="text"
                    value={llWachtwoord}
                    onChange={(e) => setLlWachtwoord(e.target.value)}
                    placeholder="bv. Lezen2026"
                    className="w-full p-2.5 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              {llMelding && (
                <div
                  className={`p-3 rounded-xl text-sm font-medium ${
                    llMelding.type === "ok"
                      ? "bg-green-50 text-green-800 border border-green-200"
                      : "bg-red-50 text-red-800 border border-red-200"
                  }`}
                >
                  {llMelding.tekst}
                </div>
              )}

              <button
                type="submit"
                disabled={llOpslaanLaden}
                className="bg-blue-600 hover:bg-blue-700 text-white font-semibold px-5 py-2.5 rounded-lg transition cursor-pointer"
              >
                {llOpslaanLaden ? "Aanmaken..." : "+ Account aanmaken"}
              </button>
            </form>

            <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
                <h2 className="text-lg font-bold">
                  Bestaande leerlingaccounts ({gefilterdeLeerlingen.length})
                </h2>
                <select
                  value={llKlasFilter}
                  onChange={(e) => setLlKlasFilter(e.target.value)}
                  className="p-2 border border-slate-300 rounded-lg text-sm bg-white"
                >
                  {leerlingKlassen.map((k) => (
                    <option key={k} value={k}>
                      {k === "Alle" ? "Alle klassen" : `Klas ${k}`}
                    </option>
                  ))}
                </select>
              </div>

              {gefilterdeLeerlingen.length === 0 ? (
                <p className="text-sm text-slate-500">
                  Nog geen leerlingaccounts aangemaakt. Maak hierboven je eerste
                  testaccount aan!
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-500">
                        <th className="py-2 pr-4">Naam</th>
                        <th className="py-2 pr-4">Gebruikersnaam</th>
                        <th className="py-2 pr-4">Klas</th>
                        <th className="py-2 text-right">Acties</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {gefilterdeLeerlingen.map((ll) => (
                        <tr key={ll.id}>
                          <td className="py-2.5 pr-4 font-medium">
                            {ll.volledige_naam}
                          </td>
                          <td className="py-2.5 pr-4">
                            <code className="bg-slate-100 px-2 py-0.5 rounded text-xs">
                              {ll.gebruikersnaam}
                            </code>
                          </td>
                          <td className="py-2.5 pr-4">{ll.klas}</td>
                          <td className="py-2.5 text-right space-x-2">
                            <button
                              onClick={() => handleWachtwoordReset(ll)}
                              className="text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 px-2.5 py-1 rounded-lg cursor-pointer"
                            >
                              Wachtwoord
                            </button>
                            <button
                              onClick={() => handleVerwijderLeerling(ll)}
                              className="text-xs font-semibold text-red-600 hover:bg-red-50 px-2.5 py-1 rounded-lg cursor-pointer"
                            >
                              Verwijderen
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* DETAIL-MODAL: INGEVULDE OPDRACHT VAN LEERLING */}
      {geselecteerdResultaat && (
        <div
          onClick={() => setGeselecteerdResultaat(null)}
          className="fixed inset-0 bg-slate-900/70 flex items-center justify-center z-50 p-4 overflow-y-auto"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto shadow-2xl border border-slate-200 p-6 sm:p-8"
          >
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4 mb-5">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <span className="text-xs font-bold bg-blue-100 text-blue-700 px-2.5 py-0.5 rounded-full">
                    {geselecteerdResultaat.oefeningen?.categorie || "Opdracht"}
                  </span>
                  <span className="text-xs text-slate-400">
                    {new Date(
                      geselecteerdResultaat.aangemaakt_op,
                    ).toLocaleString("nl-BE", {
                      day: "2-digit",
                      month: "2-digit",
                      year: "numeric",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>
                </div>
                <h2 className="text-xl font-bold">
                  {geselecteerdResultaat.leerling_naam} (
                  {geselecteerdResultaat.klas})
                </h2>
                <p className="text-sm text-slate-600">
                  {geselecteerdResultaat.oefeningen?.titel ||
                    "Verwijderde opdracht"}
                </p>
              </div>

              <button
                onClick={() => setGeselecteerdResultaat(null)}
                className="text-slate-400 hover:text-slate-700 text-lg font-bold px-2 cursor-pointer"
                title="Sluiten"
              >
                ✕
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 mb-5">
              <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200">
                <span className="block text-xs text-slate-500">
                  Behaalde score
                </span>
                <span className="text-lg font-bold text-blue-700">
                  {geselecteerdResultaat.score} / {geselecteerdResultaat.totaal}
                </span>
              </div>

              <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200">
                <span className="block text-xs text-slate-500">
                  Tabblad verlaten
                </span>
                <span
                  className={`text-lg font-bold ${
                    geselecteerdResultaat.tab_switches > 0
                      ? "text-red-600"
                      : "text-green-700"
                  }`}
                >
                  {geselecteerdResultaat.tab_switches} keer
                </span>
              </div>
            </div>

            {geselecteerdResultaat.oefeningen?.tekst && (
              <div className="mb-6">
                <button
                  type="button"
                  onClick={() => setToonTekstInDetail(!toonTekstInDetail)}
                  className="text-xs font-semibold text-blue-600 hover:underline cursor-pointer"
                >
                  {toonTekstInDetail
                    ? "▲ Verberg leestekst"
                    : "▼ Toon bijhorende leestekst"}
                </button>
                {toonTekstInDetail && (
                  <div className="mt-2 p-4 bg-slate-50 border-l-4 border-blue-600 rounded-r-lg text-sm leading-relaxed text-slate-700">
                    {geselecteerdResultaat.oefeningen.tekst}
                  </div>
                )}
              </div>
            )}

            <h3 className="font-bold text-base mb-3">
              Ingevulde antwoorden per vraag
            </h3>

            {!geselecteerdResultaat.antwoorden ||
            geselecteerdResultaat.antwoorden.length === 0 ? (
              <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl text-sm text-amber-900">
                Voor deze oudere inzending werden de individuele antwoorden nog
                niet bewaard (enkel de totaalscore). Nieuwe inzendingen tonen
                hier elk antwoord afzonderlijk.
              </div>
            ) : (
              <div className="space-y-4">
                {geselecteerdResultaat.antwoorden.map((item, idx) => (
                  <div
                    key={idx}
                    className={`p-4 rounded-xl border ${
                      item.is_juist
                        ? "bg-green-50/70 border-green-200"
                        : "bg-red-50/70 border-red-200"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2 mb-2">
                      <p className="font-semibold text-sm">
                        Vraag {idx + 1}: {item.vraagtekst}
                        {item.type === "open" && (
                          <span className="ml-2 text-xs font-normal text-slate-500">
                            (Open vraag)
                          </span>
                        )}
                      </p>
                      <span
                        className={`text-xs font-bold px-2.5 py-0.5 rounded-full shrink-0 ${
                          item.is_juist
                            ? "bg-green-100 text-green-800"
                            : "bg-red-100 text-red-800"
                        }`}
                      >
                        {item.is_juist ? "✓ Juist" : "✕ Fout"}
                      </span>
                    </div>

                    <p className="text-sm text-slate-700">
                      <strong>Ingevuld antwoord:</strong>{" "}
                      {item.gekozen_antwoord}
                    </p>

                    {!item.is_juist && (
                      <p className="text-sm text-green-800 mt-1">
                        <strong>Juist antwoord:</strong> {item.juist_antwoord}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}

            <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => handleVerwijderResultaat(geselecteerdResultaat)}
                className="text-sm font-semibold text-red-600 bg-red-50 hover:bg-red-100 px-4 py-2.5 rounded-lg cursor-pointer"
              >
                Inzending verwijderen
              </button>
              <button
                type="button"
                onClick={() => setGeselecteerdResultaat(null)}
                className="bg-slate-800 hover:bg-slate-900 text-white text-sm font-semibold px-5 py-2.5 rounded-lg cursor-pointer"
              >
                Sluiten
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
