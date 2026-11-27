"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import {
  VraagType,
  VRAAG_TYPE_LABELS,
  KoppelPaar,
  GatItem,
  parseVraagConfig,
} from "@/utils/vragen";

interface LeerkrachtProfiel {
  id: string;
  gebruikersnaam: string;
  volledige_naam: string;
  vakken: string[];
  is_admin?: boolean;
}

interface NieuweVraag {
  type: VraagType;
  vraagtekst: string;
  opties: string[];
  juistIndex: number;
  juisteIndices: number[];
  openJuistAntwoord: string;
  paren: KoppelPaar[];
  volgorde: string[];
  gatenTekst: string;
  gaten: GatItem[];
  juisteAlinea: number;
  modelAntwoord: string;
}

interface BestaandeVraag {
  id: string;
  type?: string;
  vraagtekst: string;
  opties: string[];
  juist_antwoord: string;
}

interface BestaandeOefening {
  id: string;
  titel: string;
  tekst: string;
  vak?: string;
  categorie: string;
  ai_toegestaan: boolean;
  doelgroepen?: string[];
  aangemaakt_op: string;
  vragen: BestaandeVraag[];
}

interface AntwoordDetail {
  vraag_id?: string;
  type?: string;
  vraagtekst: string;
  gekozen_antwoord: string;
  juist_antwoord: string;
  is_juist: boolean;
  ai_feedback?: string;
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
  oefeningen: {
    titel: string;
    categorie: string;
    vak?: string;
    tekst?: string;
  } | null;
}

interface LeerlingItem {
  id: string;
  gebruikersnaam: string;
  volledige_naam: string;
  klas: string;
  aangemaakt_op: string;
}

const STANDAARD_JAREN = ["1", "2", "3", "4", "5", "6"];

const JUIST_FOUT_OPTIES = ["Juist", "Fout", "Staat niet in de tekst"];

const legeVraag = (): NieuweVraag => ({
  type: "meerkeuze",
  vraagtekst: "",
  opties: ["", "", ""],
  juistIndex: 0,
  juisteIndices: [0],
  openJuistAntwoord: "",
  paren: [
    { links: "", rechts: "" },
    { links: "", rechts: "" },
    { links: "", rechts: "" },
  ],
  volgorde: ["", "", ""],
  gatenTekst: "",
  gaten: [{ opties: ["", "", ""], juist: "" }],
  juisteAlinea: 1,
  modelAntwoord: "",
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

function haalJaarUitKlas(klas: string): string | null {
  const match = klas.trim().match(/^(\d+)/);
  return match ? match[1] : null;
}

function formatteerJaarLabel(jaarCijfer: string): string {
  return jaarCijfer === "1" || jaarCijfer === "8"
    ? `${jaarCijfer}ste jaar`
    : `${jaarCijfer}de jaar`;
}

function formatteerDoelgroep(code: string): string {
  if (code.startsWith("jaar:")) {
    return `Heel ${formatteerJaarLabel(code.slice(5))}`;
  }
  if (code.startsWith("klas:")) {
    return `Klas ${code.slice(5)}`;
  }
  return code;
}

export default function LeerkrachtPage() {
  // Authenticatie & registratie
  const [authModus, setAuthModus] = useState<"login" | "registreer">("login");
  const [token, setToken] = useState("");
  const [profiel, setProfiel] = useState<LeerkrachtProfiel | null>(null);

  const [loginGebruikersnaam, setLoginGebruikersnaam] = useState("");
  const [loginWachtwoord, setLoginWachtwoord] = useState("");

  const [regNaam, setRegNaam] = useState("");
  const [regGebruikersnaam, setRegGebruikersnaam] = useState("");
  const [regVakkenInput, setRegVakkenInput] = useState("");
  const [regWachtwoord, setRegWachtwoord] = useState("");
  const [regSchoolcode, setRegSchoolcode] = useState("");

  const [loginLaden, setLoginLaden] = useState(false);
  const [loginFout, setLoginFout] = useState("");

  // Vakkenbeheer paneel
  const [vakkenBeheerOpen, setVakkenBeheerOpen] = useState(false);
  const [nieuwVakInput, setNieuwVakInput] = useState("");
  const [vakOpslaanLaden, setVakOpslaanLaden] = useState(false);

  // Navigatie & bewerkmodus
  const [actieveTab, setActieveTab] = useState<
    "nieuw" | "beheer" | "leerlingen"
  >("nieuw");
  const [bewerkId, setBewerkId] = useState<string | null>(null);

  // Formulier opdracht
  const [titel, setTitel] = useState("");
  const [opdrachtVak, setOpdrachtVak] = useState("");
  const [categorie, setCategorie] = useState<"Les" | "Studie" | "Uitbreiding">(
    "Les",
  );
  const [aiToegestaan, setAiToegestaan] = useState(true);
  const [doelgroepen, setDoelgroepen] = useState<string[]>([]);
  const [actiefDoelgroepJaar, setActiefDoelgroepJaar] = useState<string | null>(
    null,
  );
  const [extraKlasDoelgroep, setExtraKlasDoelgroep] = useState("");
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
  const [gekozenVakFilter, setGekozenVakFilter] = useState("Alle vakken");
  const [gekozenJaarFilter, setGekozenJaarFilter] = useState("Alle jaren");
  const [gekozenKlas, setGekozenKlas] = useState("Alle");
  const [gekozenLeerlingFilter, setGekozenLeerlingFilter] = useState("Alle");

  // Detail-modal voor ingevulde opdracht van leerling
  const [geselecteerdResultaat, setGeselecteerdResultaat] =
    useState<ResultaatItem | null>(null);
  const [toonTekstInDetail, setToonTekstInDetail] = useState(false);

  // Leerlingenbeheer
  const [mijnLeerlingen, setMijnLeerlingen] = useState<LeerlingItem[]>([]);
  const [overigeLeerlingen, setOverigeLeerlingen] = useState<LeerlingItem[]>(
    [],
  );
  const [llNaam, setLlNaam] = useState("");
  const [llGebruikersnaam, setLlGebruikersnaam] = useState("");
  const [llKlas, setLlKlas] = useState("");
  const [llWachtwoord, setLlWachtwoord] = useState("");
  const [llMelding, setLlMelding] = useState<{
    type: "ok" | "fout";
    tekst: string;
  } | null>(null);
  const [llOpslaanLaden, setLlOpslaanLaden] = useState(false);
  const [llJaarFilter, setLlJaarFilter] = useState("Alle jaren");
  const [llKlasFilter, setLlKlasFilter] = useState("Alle");
  const [teKoppelenLeerlingId, setTeKoppelenLeerlingId] = useState("");
  const [csvTekst, setCsvTekst] = useState("");
  const [bulkVoortgang, setBulkVoortgang] = useState("");

  useEffect(() => {
    const opgeslagen = localStorage.getItem("leestool_leerkracht");
    if (opgeslagen) {
      try {
        const parsed = JSON.parse(opgeslagen);
        if (parsed.token && parsed.leerkracht) {
          const genormaliseerdProfiel: LeerkrachtProfiel = {
            ...parsed.leerkracht,
            vakken: Array.isArray(parsed.leerkracht.vakken)
              ? parsed.leerkracht.vakken
              : parsed.leerkracht.vak
                ? [parsed.leerkracht.vak]
                : [],
            is_admin: Boolean(parsed.leerkracht.is_admin),
          };
          setToken(parsed.token);
          setProfiel(genormaliseerdProfiel);
          if (genormaliseerdProfiel.vakken.length > 0) {
            setOpdrachtVak(genormaliseerdProfiel.vakken[0]);
          }
          laadGegevens(parsed.token);
        }
      } catch {
        localStorage.removeItem("leestool_leerkracht");
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function laadGegevens(sessieToken: string) {
    const [resOef, resLl] = await Promise.all([
      fetch("/api/leerkracht", {
        headers: { "x-leerkracht-token": sessieToken },
      }),
      fetch("/api/leerkracht/leerlingen", {
        headers: { "x-leerkracht-token": sessieToken },
      }),
    ]);

    if (!resOef.ok) return false;

    const dataOef = await resOef.json();
    setOefeningen(dataOef.oefeningen || []);
    setResultaten(dataOef.resultaten || []);

    if (dataOef.profiel) {
      setProfiel(dataOef.profiel);
      localStorage.setItem(
        "leestool_leerkracht",
        JSON.stringify({ token: sessieToken, leerkracht: dataOef.profiel }),
      );
      setOpdrachtVak((huidig) =>
        huidig && dataOef.profiel.vakken.includes(huidig)
          ? huidig
          : dataOef.profiel.vakken[0] || "",
      );
    }

    if (resLl.ok) {
      const dataLl = await resLl.json();
      setMijnLeerlingen(dataLl.mijnLeerlingen || []);
      setOverigeLeerlingen(dataLl.overigeLeerlingen || []);
    }

    return true;
  }

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setLoginFout("");
    setLoginLaden(true);

    const res = await fetch("/api/leerkracht/auth", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        actie: "login",
        gebruikersnaam: loginGebruikersnaam,
        wachtwoord: loginWachtwoord,
      }),
    });

    const data = await res.json();
    if (!res.ok) {
      setLoginFout(data.error || "Inloggen mislukt.");
      setLoginLaden(false);
      return;
    }

    setToken(data.token);
    setProfiel(data.leerkracht);
    setOpdrachtVak(data.leerkracht.vakken?.[0] || "");
    localStorage.setItem(
      "leestool_leerkracht",
      JSON.stringify({ token: data.token, leerkracht: data.leerkracht }),
    );
    await laadGegevens(data.token);
    setLoginWachtwoord("");
    setLoginLaden(false);
  }

  async function handleRegistreer(e: React.FormEvent) {
    e.preventDefault();
    setLoginFout("");
    setLoginLaden(true);

    const vakkenLijst = regVakkenInput
      .split(",")
      .map((v) => v.trim())
      .filter(Boolean);

    const res = await fetch("/api/leerkracht/auth", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        actie: "registreer",
        volledige_naam: regNaam,
        gebruikersnaam: regGebruikersnaam,
        vakken: vakkenLijst,
        wachtwoord: regWachtwoord,
        schoolcode: regSchoolcode,
      }),
    });

    const data = await res.json();
    if (!res.ok) {
      setLoginFout(data.error || "Registreren mislukt.");
      setLoginLaden(false);
      return;
    }

    setToken(data.token);
    setProfiel(data.leerkracht);
    setOpdrachtVak(data.leerkracht.vakken?.[0] || "");
    localStorage.setItem(
      "leestool_leerkracht",
      JSON.stringify({ token: data.token, leerkracht: data.leerkracht }),
    );
    await laadGegevens(data.token);
    setLoginLaden(false);
  }

  function handleUitloggen() {
    localStorage.removeItem("leestool_leerkracht");
    setToken("");
    setProfiel(null);
    setOefeningen([]);
    setResultaten([]);
    setMijnLeerlingen([]);
    setOverigeLeerlingen([]);
  }

  async function slaNieuweVakkenLijstOp(nieuweLijst: string[]) {
    if (!profiel || nieuweLijst.length === 0) return;
    setVakOpslaanLaden(true);

    const res = await fetch("/api/leerkracht", {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        "x-leerkracht-token": token,
      },
      body: JSON.stringify({
        actie: "update_vakken",
        vakken: nieuweLijst,
      }),
    });

    setVakOpslaanLaden(false);
    if (res.ok) {
      const bijgewerkt = { ...profiel, vakken: nieuweLijst };
      setProfiel(bijgewerkt);
      localStorage.setItem(
        "leestool_leerkracht",
        JSON.stringify({ token, leerkracht: bijgewerkt }),
      );
      if (!nieuweLijst.includes(opdrachtVak)) {
        setOpdrachtVak(nieuweLijst[0]);
      }
    }
  }

  async function handleVakToevoegen(e: React.FormEvent) {
    e.preventDefault();
    if (!profiel) return;
    const nieuw = nieuwVakInput.trim();
    if (!nieuw) return;
    if (profiel.vakken.some((v) => v.toLowerCase() === nieuw.toLowerCase())) {
      setNieuwVakInput("");
      return;
    }
    await slaNieuweVakkenLijstOp([...profiel.vakken, nieuw]);
    setNieuwVakInput("");
  }

  async function handleVakVerwijderen(teVerwijderen: string) {
    if (!profiel) return;
    if (profiel.vakken.length <= 1) {
      alert("Je moet minstens één vak behouden op je profiel.");
      return;
    }
    const nieuweLijst = profiel.vakken.filter((v) => v !== teVerwijderen);
    await slaNieuweVakkenLijstOp(nieuweLijst);
  }

  async function handleSnelOpdrachtVakWijzigen(
    oefeningId: string,
    nieuwVak: string,
  ) {
    const res = await fetch("/api/leerkracht", {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        "x-leerkracht-token": token,
      },
      body: JSON.stringify({
        actie: "wijzig_opdracht_vak",
        oefening_id: oefeningId,
        vak: nieuwVak,
      }),
    });

    if (res.ok) {
      await laadGegevens(token);
    }
  }

  async function handleSnelDoelgroepWijzigen(
    oefeningId: string,
    nieuweDoelgroepCode: string,
  ) {
    const nieuweLijst =
      nieuweDoelgroepCode === "alle" ? [] : [nieuweDoelgroepCode];
    const res = await fetch("/api/leerkracht", {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        "x-leerkracht-token": token,
      },
      body: JSON.stringify({
        actie: "wijzig_opdracht_doelgroepen",
        oefening_id: oefeningId,
        doelgroepen: nieuweLijst,
      }),
    });

    if (res.ok) {
      await laadGegevens(token);
    }
  }

  function toggleHeelJaar(jaar: string) {
    const jaarCode = `jaar:${jaar}`;
    setDoelgroepen((prev) => {
      if (prev.includes(jaarCode)) {
        return prev.filter((item) => item !== jaarCode);
      }
      const zonderLosseKlassenVanJaar = prev.filter(
        (item) =>
          !(
            item.startsWith("klas:") && haalJaarUitKlas(item.slice(5)) === jaar
          ),
      );
      return [...zonderLosseKlassenVanJaar, jaarCode];
    });
  }

  function toggleSpecifiekeKlas(klas: string) {
    const klasCode = `klas:${klas}`;
    const jaarVanKlas = haalJaarUitKlas(klas);
    setDoelgroepen((prev) => {
      const zonderHeelJaar = jaarVanKlas
        ? prev.filter((item) => item !== `jaar:${jaarVanKlas}`)
        : prev;

      if (zonderHeelJaar.includes(klasCode)) {
        return zonderHeelJaar.filter((item) => item !== klasCode);
      }
      return [...zonderHeelJaar, klasCode];
    });
  }

  function voegExtraKlasDoelgroepToe() {
    const propereKlas = extraKlasDoelgroep.trim();
    if (!propereKlas) return;
    const jaarVanKlas = haalJaarUitKlas(propereKlas);
    const code = `klas:${propereKlas}`;

    setDoelgroepen((prev) => {
      const zonderHeelJaar = jaarVanKlas
        ? prev.filter((item) => item !== `jaar:${jaarVanKlas}`)
        : prev;
      if (zonderHeelJaar.includes(code)) return zonderHeelJaar;
      return [...zonderHeelJaar, code];
    });

    if (jaarVanKlas) {
      setActiefDoelgroepJaar(jaarVanKlas);
    }
    setExtraKlasDoelgroep("");
  }

  function resetFormulier() {
    setBewerkId(null);
    setTitel("");
    setTekst("");
    setCategorie("Les");
    setAiToegestaan(true);
    setDoelgroepen([]);
    setActiefDoelgroepJaar(null);
    setExtraKlasDoelgroep("");
    setVragen([legeVraag(), legeVraag()]);
    if (
      profiel &&
      profiel.vakken.length > 0 &&
      !profiel.vakken.includes(opdrachtVak)
    ) {
      setOpdrachtVak(profiel.vakken[0]);
    }
  }

  function startBewerken(o: BestaandeOefening) {
    setBewerkId(o.id);
    setTitel(o.titel);
    setTekst(o.tekst);
    setOpdrachtVak(o.vak || profiel?.vakken?.[0] || "");
    setCategorie((o.categorie as "Les" | "Studie" | "Uitbreiding") || "Les");
    setAiToegestaan(o.ai_toegestaan);

    const bestaandeDg = Array.isArray(o.doelgroepen) ? o.doelgroepen : [];
    setDoelgroepen(bestaandeDg);

    const eersteDoelgroep = bestaandeDg[0];
    if (eersteDoelgroep?.startsWith("jaar:")) {
      setActiefDoelgroepJaar(eersteDoelgroep.slice(5));
    } else if (eersteDoelgroep?.startsWith("klas:")) {
      setActiefDoelgroepJaar(haalJaarUitKlas(eersteDoelgroep.slice(5)));
    } else {
      setActiefDoelgroepJaar(null);
    }

    if (o.vragen && o.vragen.length > 0) {
      setVragen(
        o.vragen.map((v) => {
          const basis = legeVraag();
          const type = (v.type as VraagType) || "meerkeuze";
          const optiesLijst = Array.isArray(v.opties)
            ? v.opties
            : typeof v.opties === "string"
              ? JSON.parse(v.opties)
              : ["", "", ""];
          const cfg = parseVraagConfig(v.juist_antwoord || "");

          if (type === "open") {
            return {
              ...basis,
              type: "open",
              vraagtekst: v.vraagtekst || "",
              openJuistAntwoord: v.juist_antwoord || "",
            };
          }

          if (type === "juist_fout") {
            const idx = JUIST_FOUT_OPTIES.indexOf(v.juist_antwoord);
            return {
              ...basis,
              type: "juist_fout",
              vraagtekst: v.vraagtekst || "",
              opties: [...JUIST_FOUT_OPTIES],
              juistIndex: idx >= 0 ? idx : 0,
            };
          }

          if (type === "meerdere") {
            let juisteTeksten: string[] = [];
            try {
              juisteTeksten = JSON.parse(v.juist_antwoord || "[]");
            } catch {
              juisteTeksten = [];
            }
            const indices = optiesLijst
              .map((opt: string, idx: number) =>
                juisteTeksten.includes(opt) ? idx : -1,
              )
              .filter((idx: number) => idx >= 0);

            return {
              ...basis,
              type: "meerdere",
              vraagtekst: v.vraagtekst || "",
              opties: optiesLijst.length >= 2 ? [...optiesLijst] : ["", "", ""],
              juisteIndices: indices.length > 0 ? indices : [0],
            };
          }

          if (type === "koppelen") {
            return {
              ...basis,
              type: "koppelen",
              vraagtekst: v.vraagtekst || "",
              paren:
                cfg.paren && cfg.paren.length >= 2 ? cfg.paren : basis.paren,
            };
          }

          if (type === "volgorde") {
            return {
              ...basis,
              type: "volgorde",
              vraagtekst: v.vraagtekst || "",
              volgorde:
                cfg.volgorde && cfg.volgorde.length >= 2
                  ? cfg.volgorde
                  : basis.volgorde,
            };
          }

          if (type === "gatentekst") {
            return {
              ...basis,
              type: "gatentekst",
              vraagtekst: v.vraagtekst || "",
              gatenTekst: cfg.gatenTekst || "",
              gaten:
                cfg.gaten && cfg.gaten.length >= 1 ? cfg.gaten : basis.gaten,
            };
          }

          if (type === "alinea") {
            const match = (v.juist_antwoord || "").match(/(\d+)/);
            return {
              ...basis,
              type: "alinea",
              vraagtekst: v.vraagtekst || "",
              juisteAlinea: match ? Number(match[1]) : 1,
            };
          }

          if (type === "ai_open") {
            return {
              ...basis,
              type: "ai_open",
              vraagtekst: v.vraagtekst || "",
              modelAntwoord: cfg.modelAntwoord || v.juist_antwoord || "",
            };
          }

          // Standaard meerkeuze
          const idx = optiesLijst.indexOf(v.juist_antwoord);
          return {
            ...basis,
            type: "meerkeuze",
            vraagtekst: v.vraagtekst || "",
            opties: optiesLijst.length >= 2 ? [...optiesLijst] : ["", "", ""],
            juistIndex: idx >= 0 ? idx : 0,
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
  function updateVraagType(vIdx: number, nieuwType: VraagType) {
    setVragen((prev) =>
      prev.map((v, i) => {
        if (i !== vIdx) return v;
        if (nieuwType === "juist_fout") {
          return {
            ...v,
            type: nieuwType,
            opties: [...JUIST_FOUT_OPTIES],
            juistIndex: 0,
          };
        }
        return { ...v, type: nieuwType };
      }),
    );
  }

  function updateVraag(vIdx: number, patch: Partial<NieuweVraag>) {
    setVragen((prev) =>
      prev.map((v, i) => (i === vIdx ? { ...v, ...patch } : v)),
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
        const nieuweIndices = v.juisteIndices
          .filter((idx) => idx !== oIdx)
          .map((idx) => (idx > oIdx ? idx - 1 : idx));
        return {
          ...v,
          opties: nieuweOpties,
          juistIndex: nieuweJuist,
          juisteIndices: nieuweIndices.length > 0 ? nieuweIndices : [0],
        };
      }),
    );
  }

  function toggleJuisteIndex(vIdx: number, oIdx: number) {
    setVragen((prev) =>
      prev.map((v, i) => {
        if (i !== vIdx) return v;
        const bestaat = v.juisteIndices.includes(oIdx);
        const nieuw = bestaat
          ? v.juisteIndices.filter((idx) => idx !== oIdx)
          : [...v.juisteIndices, oIdx];
        return { ...v, juisteIndices: nieuw };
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

  const aantalAlineasInTekst = Math.max(
    1,
    tekst
      .split(/\n+/)
      .map((a) => a.trim())
      .filter(Boolean).length,
  );

  async function handleOpslaan(e: React.FormEvent) {
    e.preventDefault();
    setMelding(null);

    if (!titel.trim() || !tekst.trim() || !opdrachtVak.trim()) {
      setMelding({
        type: "fout",
        tekst: "Vul een titel, vak en leestekst in.",
      });
      return;
    }

    const geformatteerdeVragen = [];
    for (let i = 0; i < vragen.length; i++) {
      const v = vragen[i];

      if (!v.vraagtekst.trim()) {
        setMelding({
          type: "fout",
          tekst: `Vul de vraagtekst of instructie in bij vraag ${i + 1}.`,
        });
        return;
      }

      if (v.type === "open") {
        if (!v.openJuistAntwoord.trim()) {
          setMelding({
            type: "fout",
            tekst: `Vul het exacte antwoord in bij vraag ${i + 1}.`,
          });
          return;
        }
        geformatteerdeVragen.push({
          type: "open",
          vraagtekst: v.vraagtekst.trim(),
          opties: [],
          juist_antwoord: v.openJuistAntwoord.trim(),
        });
      } else if (v.type === "juist_fout") {
        geformatteerdeVragen.push({
          type: "juist_fout",
          vraagtekst: v.vraagtekst.trim(),
          opties: JUIST_FOUT_OPTIES,
          juist_antwoord: JUIST_FOUT_OPTIES[v.juistIndex] || "Juist",
        });
      } else if (v.type === "meerdere") {
        const ingevuldeOpties = v.opties.map((o) => o.trim()).filter(Boolean);
        const juisteTeksten = v.juisteIndices
          .map((idx) => v.opties[idx]?.trim())
          .filter(Boolean);

        if (ingevuldeOpties.length < 2 || juisteTeksten.length === 0) {
          setMelding({
            type: "fout",
            tekst: `Vraag ${i + 1} heeft minstens 2 opties en 1 aangevinkt juist antwoord nodig.`,
          });
          return;
        }
        geformatteerdeVragen.push({
          type: "meerdere",
          vraagtekst: v.vraagtekst.trim(),
          opties: ingevuldeOpties,
          juist_antwoord: JSON.stringify(juisteTeksten),
        });
      } else if (v.type === "koppelen") {
        const geldigeParen = v.paren
          .map((p) => ({ links: p.links.trim(), rechts: p.rechts.trim() }))
          .filter((p) => p.links && p.rechts);

        if (geldigeParen.length < 2) {
          setMelding({
            type: "fout",
            tekst: `Vul bij vraag ${i + 1} minstens 2 volledige koppelparen in.`,
          });
          return;
        }
        const rechterOpties = geldigeParen.map((p) => p.rechts);
        const geschud = [...rechterOpties].reverse();

        geformatteerdeVragen.push({
          type: "koppelen",
          vraagtekst: v.vraagtekst.trim(),
          opties: geschud,
          juist_antwoord: JSON.stringify({ paren: geldigeParen }),
        });
      } else if (v.type === "volgorde") {
        const stappen = v.volgorde.map((s) => s.trim()).filter(Boolean);
        if (stappen.length < 2) {
          setMelding({
            type: "fout",
            tekst: `Vul bij vraag ${i + 1} minstens 2 stappen in de juiste volgorde in.`,
          });
          return;
        }
        const geschud =
          stappen.length >= 3
            ? [stappen[stappen.length - 1], ...stappen.slice(0, -1)]
            : [...stappen].reverse();

        geformatteerdeVragen.push({
          type: "volgorde",
          vraagtekst: v.vraagtekst.trim(),
          opties: geschud,
          juist_antwoord: JSON.stringify({ volgorde: stappen }),
        });
      } else if (v.type === "gatentekst") {
        if (!v.gatenTekst.trim()) {
          setMelding({
            type: "fout",
            tekst: `Vul de tekst met gaten ([1], [2], ...) in bij vraag ${i + 1}.`,
          });
          return;
        }
        const geformatteerdeGaten: GatItem[] = [];
        for (let gIdx = 0; gIdx < v.gaten.length; gIdx++) {
          const gat = v.gaten[gIdx];
          const opties = gat.opties.map((o) => o.trim()).filter(Boolean);
          const juist = gat.juist.trim() || opties[0] || "";
          if (opties.length < 2 || !juist) {
            setMelding({
              type: "fout",
              tekst: `Vul bij vraag ${i + 1} voor gat [${gIdx + 1}] minstens 2 keuzemogelijkheden in.`,
            });
            return;
          }
          const alleOpties = opties.includes(juist)
            ? opties
            : [juist, ...opties];
          geformatteerdeGaten.push({ opties: alleOpties, juist });
        }

        geformatteerdeVragen.push({
          type: "gatentekst",
          vraagtekst: v.vraagtekst.trim(),
          opties: [],
          juist_antwoord: JSON.stringify({
            gatenTekst: v.gatenTekst.trim(),
            gaten: geformatteerdeGaten,
          }),
        });
      } else if (v.type === "alinea") {
        const totaalAlineas = Math.max(aantalAlineasInTekst, v.juisteAlinea);
        const alineaOpties = Array.from(
          { length: totaalAlineas },
          (_, idx) => `Alinea ${idx + 1}`,
        );
        geformatteerdeVragen.push({
          type: "alinea",
          vraagtekst: v.vraagtekst.trim(),
          opties: alineaOpties,
          juist_antwoord: `Alinea ${v.juisteAlinea}`,
        });
      } else if (v.type === "ai_open") {
        if (!v.modelAntwoord.trim()) {
          setMelding({
            type: "fout",
            tekst: `Vul een modelantwoord in bij vraag ${i + 1} zodat de AI weet waarop ze moet letten.`,
          });
          return;
        }
        geformatteerdeVragen.push({
          type: "ai_open",
          vraagtekst: v.vraagtekst.trim(),
          opties: [],
          juist_antwoord: JSON.stringify({
            modelAntwoord: v.modelAntwoord.trim(),
          }),
        });
      } else {
        // Standaard meerkeuze
        const ingevuldeOpties = v.opties.map((o) => o.trim()).filter(Boolean);
        const juistAntwoord = v.opties[v.juistIndex]?.trim();

        if (ingevuldeOpties.length < 2 || !juistAntwoord) {
          setMelding({
            type: "fout",
            tekst: `Vraag ${i + 1} heeft minstens 2 opties en een aangeduid juist antwoord nodig.`,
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
        "x-leerkracht-token": token,
      },
      body: JSON.stringify({
        id: bewerkId,
        titel,
        tekst,
        vak: opdrachtVak,
        categorie,
        ai_toegestaan: aiToegestaan,
        doelgroepen,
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

    const opgeslagenVak = opdrachtVak;
    resetFormulier();
    setMelding({
      type: "ok",
      tekst: wasBewerking
        ? "Wijzigingen opgeslagen!"
        : `Opdracht opgeslagen onder het vak ${opgeslagenVak}!`,
    });
    await laadGegevens(token);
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
      headers: { "x-leerkracht-token": token },
    });

    if (res.ok) {
      if (bewerkId === id) resetFormulier();
      await laadGegevens(token);
    }
  }

  async function handleVerwijderResultaat(r: ResultaatItem) {
    const opdrachtTitel = r.oefeningen?.titel || "deze opdracht";
    if (
      !confirm(
        `Weet je zeker dat je de inzending van ${r.leerling_naam} voor "${opdrachtTitel}" wilt verwijderen?`,
      )
    ) {
      return;
    }

    const res = await fetch(`/api/leerkracht?resultaat_id=${r.id}`, {
      method: "DELETE",
      headers: { "x-leerkracht-token": token },
    });

    if (res.ok) {
      if (geselecteerdResultaat?.id === r.id) {
        setGeselecteerdResultaat(null);
      }
      await laadGegevens(token);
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
        "x-leerkracht-token": token,
      },
      body: JSON.stringify({
        actie: "nieuw_account",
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
      tekst: `Account aangemaakt en gekoppeld voor ${llNaam.trim()} (${llGebruikersnaam
        .trim()
        .toLowerCase()}).`,
    });
    setLlNaam("");
    setLlGebruikersnaam("");
    setLlWachtwoord("");
    await laadGegevens(token);
  }

  async function verwerkCsvLijst(ruweTekst: string) {
    setLlMelding(null);
    setBulkVoortgang("");

    const regels = ruweTekst
      .split(/\r?\n/)
      .map((r) => r.trim())
      .filter(Boolean);

    const teImporteren: {
      volledige_naam: string;
      gebruikersnaam?: string;
      klas: string;
      wachtwoord: string;
    }[] = [];

    for (const regel of regels) {
      const kolommen = regel
        .split(/[;\t,]/)
        .map((k) => k.trim().replace(/^"|"$/g, ""));
      if (kolommen.length < 3) continue;

      const eersteKolom = kolommen[0].toLowerCase();
      if (
        eersteKolom === "naam" ||
        eersteKolom === "volledige naam" ||
        eersteKolom === "leerling"
      ) {
        continue;
      }

      if (kolommen.length >= 4) {
        teImporteren.push({
          volledige_naam: kolommen[0],
          gebruikersnaam: kolommen[1],
          klas: kolommen[2],
          wachtwoord: kolommen[3],
        });
      } else {
        teImporteren.push({
          volledige_naam: kolommen[0],
          klas: kolommen[1],
          wachtwoord: kolommen[2],
        });
      }
    }

    if (teImporteren.length === 0) {
      setLlMelding({
        type: "fout",
        tekst:
          "Geen geldige regels gevonden. Gebruik per regel: Naam ; Klas ; Wachtwoord",
      });
      return;
    }

    setLlOpslaanLaden(true);
    let totaalNieuw = 0;
    let totaalGekoppeld = 0;
    const batchGrootte = 50;

    for (let i = 0; i < teImporteren.length; i += batchGrootte) {
      const batch = teImporteren.slice(i, i + batchGrootte);
      setBulkVoortgang(
        `Bezig met verwerken: ${Math.min(i + batchGrootte, teImporteren.length)} / ${teImporteren.length} leerlingen...`,
      );

      const res = await fetch("/api/leerkracht/leerlingen", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-leerkracht-token": token,
        },
        body: JSON.stringify({
          actie: "bulk_import",
          leerlingen: batch,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setLlOpslaanLaden(false);
        setBulkVoortgang("");
        setLlMelding({
          type: "fout",
          tekst: data.error || "Fout tijdens bulk-import.",
        });
        return;
      }

      totaalNieuw += data.nieuwAantal || 0;
      totaalGekoppeld += data.gekoppeldAantal || 0;
    }

    setLlOpslaanLaden(false);
    setBulkVoortgang("");
    setCsvTekst("");
    setLlMelding({
      type: "ok",
      tekst: `Klaar! ${totaalGekoppeld} leerlingen gekoppeld aan jouw profiel (${totaalNieuw} nieuwe schoolaccounts aangemaakt, bestaande accounts hergebruikt).`,
    });
    await laadGegevens(token);
  }

  function handleCsvBestandUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const bestand = e.target.files?.[0];
    if (!bestand) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const inhoud = String(ev.target?.result || "");
      setCsvTekst(inhoud);
    };
    reader.readAsText(bestand, "UTF-8");
    e.target.value = "";
  }

  async function handleKoppelEnkeleLeerling() {
    if (!teKoppelenLeerlingId) return;
    setLlMelding(null);
    setLlOpslaanLaden(true);

    const res = await fetch("/api/leerkracht/leerlingen", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-leerkracht-token": token,
      },
      body: JSON.stringify({
        actie: "koppel_leerling",
        leerling_id: teKoppelenLeerlingId,
      }),
    });

    setLlOpslaanLaden(false);
    if (res.ok) {
      setLlMelding({
        type: "ok",
        tekst: "Leerling toegevoegd aan jouw groep.",
      });
      setTeKoppelenLeerlingId("");
      await laadGegevens(token);
    }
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
        "x-leerkracht-token": token,
      },
      body: JSON.stringify({ id: ll.id, nieuw_wachtwoord: nieuw.trim() }),
    });

    if (res.ok) {
      alert(`Wachtwoord voor ${ll.volledige_naam} is aangepast.`);
    }
  }

  async function handleOntkoppelLeerling(ll: LeerlingItem) {
    if (
      !confirm(
        `Wil je ${ll.volledige_naam} ontkoppelen van jouw groep? (Het schoolaccount van de leerling blijft gewoon bestaan.)`,
      )
    ) {
      return;
    }

    const res = await fetch(`/api/leerkracht/leerlingen?id=${ll.id}`, {
      method: "DELETE",
      headers: { "x-leerkracht-token": token },
    });

    if (res.ok) {
      await laadGegevens(token);
    }
  }

  async function handleDefinitiefVerwijderLeerling(ll: LeerlingItem) {
    if (
      !confirm(
        `OPGELET: Wil je het volledige schoolaccount van ${ll.volledige_naam} (${ll.klas}) definitief verwijderen voor alle leerkrachten?`,
      )
    ) {
      return;
    }

    const res = await fetch(
      `/api/leerkracht/leerlingen?id=${ll.id}&definitief=true`,
      {
        method: "DELETE",
        headers: { "x-leerkracht-token": token },
      },
    );

    if (res.ok) {
      await laadGegevens(token);
    }
  }

  function openResultaatDetail(r: ResultaatItem) {
    setGeselecteerdResultaat(r);
    setToonTekstInDetail(false);
  }

  const aantalWoorden = tekst.trim() ? tekst.trim().split(/\s+/).length : 0;

  const klassenUitDoelgroepen = oefeningen.flatMap((o) =>
    (o.doelgroepen || [])
      .filter((d) => d.startsWith("klas:"))
      .map((d) => d.slice(5)),
  );

  const bekendeKlassen = Array.from(
    new Set([
      ...mijnLeerlingen.map((l) => l.klas).filter(Boolean),
      ...klassenUitDoelgroepen,
    ]),
  ).sort();

  const bekendeJaren = Array.from(
    new Set([
      ...STANDAARD_JAREN,
      ...bekendeKlassen
        .map((k) => haalJaarUitKlas(k))
        .filter((j): j is string => Boolean(j)),
      ...doelgroepen
        .map((d) =>
          d.startsWith("jaar:") ? d.slice(5) : haalJaarUitKlas(d.slice(5)),
        )
        .filter((j): j is string => Boolean(j)),
    ]),
  ).sort((a, b) => Number(a) - Number(b));

  const klassenVoorActiefJaar = actiefDoelgroepJaar
    ? Array.from(
        new Set([
          ...bekendeKlassen.filter(
            (k) => haalJaarUitKlas(k) === actiefDoelgroepJaar,
          ),
          ...doelgroepen
            .filter(
              (d) =>
                d.startsWith("klas:") &&
                haalJaarUitKlas(d.slice(5)) === actiefDoelgroepJaar,
            )
            .map((d) => d.slice(5)),
        ]),
      ).sort()
    : [];

  const alleUniekeVakkenInBeheer = [
    "Alle vakken",
    ...Array.from(
      new Set([
        ...(profiel?.vakken || []),
        ...oefeningen.map((o) => o.vak).filter((v): v is string => Boolean(v)),
      ]),
    ),
  ];

  const klassenVoorBeheerFilter = [
    "Alle",
    ...Array.from(
      new Set([...bekendeKlassen, ...resultaten.map((r) => r.klas)]),
    ).filter(
      (k) =>
        gekozenJaarFilter === "Alle jaren" ||
        haalJaarUitKlas(k) === gekozenJaarFilter,
    ),
  ];

  const gefilterdeOefeningen = oefeningen.filter((o) => {
    const matchVak =
      gekozenVakFilter === "Alle vakken" || o.vak === gekozenVakFilter;
    const dg = Array.isArray(o.doelgroepen) ? o.doelgroepen : [];

    const matchJaar =
      gekozenJaarFilter === "Alle jaren" ||
      dg.length === 0 ||
      dg.includes(`jaar:${gekozenJaarFilter}`) ||
      dg.some(
        (d) =>
          d.startsWith("klas:") &&
          haalJaarUitKlas(d.slice(5)) === gekozenJaarFilter,
      );

    const matchKlas =
      gekozenKlas === "Alle" ||
      dg.length === 0 ||
      dg.some((d) => d.toLowerCase() === `klas:${gekozenKlas.toLowerCase()}`) ||
      dg.includes(`jaar:${haalJaarUitKlas(gekozenKlas) || ""}`);

    return matchVak && matchJaar && matchKlas;
  });

  const uniekeNamen = [
    "Alle",
    ...Array.from(new Set(resultaten.map((r) => r.leerling_naam))),
  ];

  const gefilterdeResultaten = resultaten.filter((r) => {
    const matchVak =
      gekozenVakFilter === "Alle vakken" ||
      r.oefeningen?.vak === gekozenVakFilter;
    const matchJaar =
      gekozenJaarFilter === "Alle jaren" ||
      haalJaarUitKlas(r.klas) === gekozenJaarFilter;
    const matchKlas = gekozenKlas === "Alle" || r.klas === gekozenKlas;
    const matchNaam =
      gekozenLeerlingFilter === "Alle" ||
      r.leerling_naam === gekozenLeerlingFilter;
    return matchVak && matchJaar && matchKlas && matchNaam;
  });

  const leerlingKlassen = [
    "Alle",
    ...bekendeKlassen.filter(
      (k) =>
        llJaarFilter === "Alle jaren" || haalJaarUitKlas(k) === llJaarFilter,
    ),
  ];

  const gefilterdeLeerlingen = mijnLeerlingen.filter((l) => {
    const matchJaar =
      llJaarFilter === "Alle jaren" || haalJaarUitKlas(l.klas) === llJaarFilter;
    const matchKlas = llKlasFilter === "Alle" || l.klas === llKlasFilter;
    return matchJaar && matchKlas;
  });

  const beschikbareKlassenOmTeKoppelen = Array.from(
    new Set(overigeLeerlingen.map((l) => l.klas)),
  );

  // LOGIN / REGISTRATIE SCHERM VOOR LEERKRACHTEN
  if (!profiel) {
    return (
      <main className="min-h-screen bg-slate-100 flex items-center justify-center px-4 py-10 text-slate-800">
        <div className="max-w-md w-full bg-white p-8 rounded-2xl shadow-sm border border-slate-200">
          <div className="flex items-center justify-between mb-4">
            <span className="text-xs font-bold uppercase tracking-wider bg-slate-100 text-slate-600 px-3 py-1 rounded-full">
              Leerkrachtenomgeving
            </span>
            <Link href="/" className="text-xs text-blue-600 hover:underline">
              ← Leerlingenscherm
            </Link>
          </div>

          <div className="flex border-b border-slate-200 mb-6">
            <button
              type="button"
              onClick={() => {
                setAuthModus("login");
                setLoginFout("");
              }}
              className={`flex-1 pb-2.5 text-sm font-semibold border-b-2 transition cursor-pointer ${
                authModus === "login"
                  ? "border-blue-600 text-blue-600"
                  : "border-transparent text-slate-500 hover:text-slate-700"
              }`}
            >
              Inloggen
            </button>
            <button
              type="button"
              onClick={() => {
                setAuthModus("registreer");
                setLoginFout("");
              }}
              className={`flex-1 pb-2.5 text-sm font-semibold border-b-2 transition cursor-pointer ${
                authModus === "registreer"
                  ? "border-blue-600 text-blue-600"
                  : "border-transparent text-slate-500 hover:text-slate-700"
              }`}
            >
              Nieuw account maken
            </button>
          </div>

          {authModus === "login" ? (
            <form onSubmit={handleLogin} className="space-y-4">
              <h1 className="text-xl font-bold">Aanmelden als leerkracht</h1>
              <div>
                <label className="block text-sm font-semibold mb-1">
                  Gebruikersnaam
                </label>
                <input
                  type="text"
                  value={loginGebruikersnaam}
                  onChange={(e) => setLoginGebruikersnaam(e.target.value)}
                  placeholder="bv. evi.vermeeren"
                  autoComplete="username"
                  className="w-full p-3 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold mb-1">
                  Persoonlijk wachtwoord
                </label>
                <input
                  type="password"
                  value={loginWachtwoord}
                  onChange={(e) => setLoginWachtwoord(e.target.value)}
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
                disabled={loginLaden}
                className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold py-3 rounded-lg transition cursor-pointer"
              >
                {loginLaden ? "Inloggen..." : "Open mijn dashboard"}
              </button>
            </form>
          ) : (
            <form onSubmit={handleRegistreer} className="space-y-3.5">
              <h1 className="text-xl font-bold">
                Leerkrachtaccount registreren
              </h1>
              <p className="text-xs text-slate-500">
                Maak één persoonlijk profiel aan voor al je vakken met de
                algemene schoolcode.
              </p>

              <div>
                <label className="block text-xs font-semibold mb-1">
                  Naam (zoals leerlingen je zien)
                </label>
                <input
                  type="text"
                  value={regNaam}
                  onChange={(e) => {
                    const val = e.target.value;
                    setRegNaam(val);
                    setRegGebruikersnaam(maakGebruikersnaamSuggestie(val));
                  }}
                  placeholder="bv. Mevrouw Vermeêren"
                  className="w-full p-2.5 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">
                  Jouw vakken (scheid meerdere vakken met een komma)
                </label>
                <input
                  type="text"
                  value={regVakkenInput}
                  onChange={(e) => setRegVakkenInput(e.target.value)}
                  placeholder="bv. Seminarie Taal, Seminarie ICT"
                  className="w-full p-2.5 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">
                  Gebruikersnaam
                </label>
                <input
                  type="text"
                  value={regGebruikersnaam}
                  onChange={(e) => setRegGebruikersnaam(e.target.value)}
                  placeholder="bv. mevrouw.vermeeren"
                  className="w-full p-2.5 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">
                  Kies een persoonlijk wachtwoord
                </label>
                <input
                  type="password"
                  value={regWachtwoord}
                  onChange={(e) => setRegWachtwoord(e.target.value)}
                  placeholder="••••••••"
                  className="w-full p-2.5 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">
                  Algemene schoolcode
                </label>
                <input
                  type="password"
                  value={regSchoolcode}
                  onChange={(e) => setRegSchoolcode(e.target.value)}
                  placeholder="Schoolcode van de beheerder"
                  className="w-full p-2.5 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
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
                {loginLaden
                  ? "Account aanmaken..."
                  : "Account aanmaken & openen"}
              </button>
            </form>
          )}
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-slate-100 py-8 px-4 text-slate-800">
      <div className="max-w-4xl mx-auto">
        {/* Header */}
        <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200 mb-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-2xl font-bold">
                  Welkom, {profiel.volledige_naam}
                </h1>
                {profiel.is_admin && (
                  <span className="text-xs font-bold bg-amber-100 text-amber-900 border border-amber-300 px-2.5 py-0.5 rounded-full">
                    👑 Beheerder
                  </span>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-1.5 mt-2">
                {profiel.vakken.map((v) => (
                  <span
                    key={v}
                    className="text-xs font-bold bg-indigo-100 text-indigo-800 px-2.5 py-0.5 rounded-full"
                  >
                    {v}
                  </span>
                ))}
                <button
                  type="button"
                  onClick={() => setVakkenBeheerOpen(!vakkenBeheerOpen)}
                  className="text-xs font-semibold text-indigo-700 hover:underline px-2 py-0.5 cursor-pointer"
                >
                  {vakkenBeheerOpen ? "Sluiten ✕" : "✏️ Vakken beheren"}
                </button>
              </div>
            </div>

            <div className="flex items-center gap-2 self-start sm:self-auto">
              <Link
                href="/"
                className="bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-semibold px-3.5 py-2 rounded-lg transition"
              >
                Leerlingenscherm
              </Link>
              <button
                onClick={handleUitloggen}
                className="bg-red-50 hover:bg-red-100 text-red-600 text-sm font-semibold px-3.5 py-2 rounded-lg transition cursor-pointer"
              >
                Uitloggen
              </button>
            </div>
          </div>

          {vakkenBeheerOpen && (
            <div className="mt-5 pt-4 border-t border-slate-100 space-y-3">
              <p className="text-xs text-slate-600">
                Beheer hier alle vakken die jij geeft. Voeg eerst je losse
                vakken toe (bijv. <strong>Seminarie Taal</strong> en{" "}
                <strong>Seminarie ICT</strong>) en verwijder daarna eventueel
                een oud gecombineerd label.
              </p>

              <div className="flex flex-wrap gap-2">
                {profiel.vakken.map((v) => (
                  <span
                    key={v}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold bg-slate-100 text-slate-800 px-3 py-1.5 rounded-lg"
                  >
                    {v}
                    {profiel.vakken.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleVakVerwijderen(v)}
                        disabled={vakOpslaanLaden}
                        className="text-slate-400 hover:text-red-600 font-bold cursor-pointer"
                      >
                        ✕
                      </button>
                    )}
                  </span>
                ))}
              </div>

              <form
                onSubmit={handleVakToevoegen}
                className="flex gap-2 max-w-md"
              >
                <input
                  type="text"
                  value={nieuwVakInput}
                  onChange={(e) => setNieuwVakInput(e.target.value)}
                  placeholder="Nieuw vak toevoegen, bv. Seminarie ICT"
                  className="flex-1 p-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
                <button
                  type="submit"
                  disabled={vakOpslaanLaden}
                  className="bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold px-4 py-2 rounded-lg cursor-pointer"
                >
                  + Toevoegen
                </button>
              </form>
            </div>
          )}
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
            Mijn opdrachten & resultaten ({oefeningen.length})
          </button>
          <button
            onClick={() => setActieveTab("leerlingen")}
            className={`px-5 py-2.5 rounded-xl font-semibold text-sm transition cursor-pointer ${
              actieveTab === "leerlingen"
                ? "bg-blue-600 text-white shadow-sm"
                : "bg-white text-slate-700 border border-slate-200 hover:bg-slate-50"
            }`}
          >
            Mijn leerlingen & groepen ({mijnLeerlingen.length})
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

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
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
                <label className="block text-sm font-semibold mb-1">Vak</label>
                <select
                  value={opdrachtVak}
                  onChange={(e) => setOpdrachtVak(e.target.value)}
                  className="w-full p-3 border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  {Array.from(
                    new Set([...profiel.vakken, opdrachtVak].filter(Boolean)),
                  ).map((v) => (
                    <option key={v} value={v}>
                      {v}
                    </option>
                  ))}
                </select>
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

            {/* DOELGROEP KIEZEN */}
            <div className="p-4 sm:p-5 bg-sky-50/70 border border-sky-200 rounded-xl space-y-4">
              <div>
                <label className="block text-sm font-bold text-sky-950">
                  Voor welk leerjaar of welke klas(sen) is deze opdracht?
                </label>
                <p className="text-xs text-sky-800">
                  Klik op een jaar om het volledige jaar of specifieke klassen
                  van dat jaar aan te duiden.
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setDoelgroepen([]);
                    setActiefDoelgroepJaar(null);
                  }}
                  className={`px-3.5 py-2 rounded-lg text-xs font-bold border transition cursor-pointer ${
                    doelgroepen.length === 0
                      ? "bg-sky-600 text-white border-sky-600 shadow-sm"
                      : "bg-white text-slate-700 border-slate-300 hover:bg-slate-50"
                  }`}
                >
                  👥 Alle gekoppelde leerlingen
                </button>

                {bekendeJaren.map((j) => {
                  const isOpen = actiefDoelgroepJaar === j;
                  const heelJaarGekozen = doelgroepen.includes(`jaar:${j}`);
                  const aantalKlassenInJaar = doelgroepen.filter(
                    (d) =>
                      d.startsWith("klas:") &&
                      haalJaarUitKlas(d.slice(5)) === j,
                  ).length;
                  const heeftSelectie =
                    heelJaarGekozen || aantalKlassenInJaar > 0;

                  return (
                    <button
                      key={j}
                      type="button"
                      onClick={() => setActiefDoelgroepJaar(isOpen ? null : j)}
                      className={`px-3.5 py-2 rounded-lg text-xs font-bold border transition cursor-pointer ${
                        isOpen
                          ? "bg-indigo-700 text-white border-indigo-700 shadow-sm"
                          : heeftSelectie
                            ? "bg-indigo-100 text-indigo-900 border-indigo-400"
                            : "bg-white text-slate-700 border-slate-300 hover:bg-indigo-50"
                      }`}
                    >
                      {formatteerJaarLabel(j)}
                      {heelJaarGekozen
                        ? " ✓"
                        : aantalKlassenInJaar > 0
                          ? ` (${aantalKlassenInJaar})`
                          : ""}
                    </button>
                  );
                })}
              </div>

              {actiefDoelgroepJaar && (
                <div className="p-3.5 bg-white rounded-xl border border-indigo-200 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-indigo-950">
                      Opties voor {formatteerJaarLabel(actiefDoelgroepJaar)}:
                    </span>
                    <button
                      type="button"
                      onClick={() => setActiefDoelgroepJaar(null)}
                      className="text-xs text-slate-400 hover:text-slate-700 cursor-pointer"
                    >
                      Sluiten ✕
                    </button>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => toggleHeelJaar(actiefDoelgroepJaar)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition cursor-pointer ${
                        doelgroepen.includes(`jaar:${actiefDoelgroepJaar}`)
                          ? "bg-indigo-600 text-white border-indigo-600"
                          : "bg-indigo-50 text-indigo-800 border-indigo-200 hover:bg-indigo-100"
                      }`}
                    >
                      {doelgroepen.includes(`jaar:${actiefDoelgroepJaar}`)
                        ? "✓ "
                        : ""}
                      Heel {formatteerJaarLabel(actiefDoelgroepJaar)}
                    </button>

                    {klassenVoorActiefJaar.map((k) => {
                      const klasActief =
                        doelgroepen.includes(`klas:${k}`) ||
                        doelgroepen.includes(`jaar:${actiefDoelgroepJaar}`);

                      return (
                        <button
                          key={k}
                          type="button"
                          onClick={() => toggleSpecifiekeKlas(k)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition cursor-pointer ${
                            klasActief
                              ? "bg-emerald-600 text-white border-emerald-600"
                              : "bg-white text-emerald-800 border-emerald-300 hover:bg-emerald-50"
                          }`}
                        >
                          {klasActief ? "✓ " : ""}Klas {k}
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex gap-2 max-w-xs pt-1">
                    <input
                      type="text"
                      value={extraKlasDoelgroep}
                      onChange={(e) => setExtraKlasDoelgroep(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          voegExtraKlasDoelgroepToe();
                        }
                      }}
                      placeholder={`Klas toevoegen (bv. ${actiefDoelgroepJaar}A1)`}
                      className="flex-1 px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                    <button
                      type="button"
                      onClick={voegExtraKlasDoelgroepToe}
                      className="text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-800 px-3 py-1.5 rounded-lg cursor-pointer"
                    >
                      + Klas
                    </button>
                  </div>
                </div>
              )}

              {doelgroepen.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  <span className="text-xs font-semibold text-sky-900 mr-1">
                    🎯 Geselecteerd:
                  </span>
                  {doelgroepen.map((code) => (
                    <span
                      key={code}
                      className="inline-flex items-center gap-1.5 text-xs font-bold bg-white text-sky-900 border border-sky-300 px-2.5 py-1 rounded-full"
                    >
                      {formatteerDoelgroep(code)}
                      <button
                        type="button"
                        onClick={() =>
                          setDoelgroepen((prev) =>
                            prev.filter((item) => item !== code),
                          )
                        }
                        className="text-slate-400 hover:text-red-600 cursor-pointer"
                      >
                        ✕
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div>
              <div className="flex justify-between items-center mb-1">
                <label className="block text-sm font-semibold">
                  Leestekst (gebruik Enter voor alinea&apos;s)
                </label>
                <span className="text-xs text-slate-400">
                  {aantalWoorden} woorden (±{" "}
                  {Math.max(1, Math.round(aantalWoorden / 180))} min. leestijd •{" "}
                  {aantalAlineasInTekst}{" "}
                  {aantalAlineasInTekst === 1 ? "alinea" : "alinea's"})
                </span>
              </div>
              <textarea
                rows={7}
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

            {/* VRAAG-EDITOR VOOR ALLE 9 TYPES */}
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
                      <div className="flex flex-wrap items-center gap-3">
                        <span className="font-bold text-sm text-slate-700">
                          Vraag {vIdx + 1}
                        </span>
                        <select
                          value={v.type}
                          onChange={(e) =>
                            updateVraagType(vIdx, e.target.value as VraagType)
                          }
                          className="p-2 text-xs font-bold bg-white border border-slate-300 rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
                        >
                          {(Object.keys(VRAAG_TYPE_LABELS) as VraagType[]).map(
                            (t) => (
                              <option key={t} value={t}>
                                {VRAAG_TYPE_LABELS[t]}
                              </option>
                            ),
                          )}
                        </select>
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
                      onChange={(e) =>
                        updateVraag(vIdx, { vraagtekst: e.target.value })
                      }
                      placeholder={
                        v.type === "juist_fout"
                          ? "Typ een stelling over de tekst..."
                          : v.type === "koppelen"
                            ? "bv. Verbind elk begrip met de juiste uitleg:"
                            : v.type === "volgorde"
                              ? "bv. Zet deze stappen in de juiste chronologische volgorde:"
                              : v.type === "gatentekst"
                                ? "bv. Vul de ontbrekende woorden in de samenvatting aan:"
                                : v.type === "alinea"
                                  ? "bv. In welke alinea legt de auteur dit verschijnsel uit?"
                                  : "Typ hier de vraag..."
                      }
                      className="w-full p-2.5 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />

                    {/* TYPE 1: MEERKEUZE */}
                    {v.type === "meerkeuze" && (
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
                                  updateVraag(vIdx, { juistIndex: oIdx })
                                }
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

                    {/* TYPE 2: EXACT OVERTYPEN */}
                    {v.type === "open" && (
                      <div className="space-y-1.5">
                        <label className="block text-xs font-semibold text-slate-600">
                          Exact juist antwoord (zoals het letterlijk in de tekst
                          staat):
                        </label>
                        <input
                          type="text"
                          value={v.openJuistAntwoord}
                          onChange={(e) =>
                            updateVraag(vIdx, {
                              openJuistAntwoord: e.target.value,
                            })
                          }
                          placeholder="bv. binnen drie seconden"
                          className="w-full p-2.5 bg-green-50/70 border border-green-400 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-green-500"
                        />
                      </div>
                    )}

                    {/* TYPE 3: JUIST / FOUT / STAAT NIET IN DE TEKST */}
                    {v.type === "juist_fout" && (
                      <div className="space-y-2">
                        <p className="text-xs font-semibold text-slate-500">
                          Duid het juiste antwoord voor deze stelling aan:
                        </p>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                          {JUIST_FOUT_OPTIES.map((label, oIdx) => {
                            const isJuist = v.juistIndex === oIdx;
                            return (
                              <button
                                key={label}
                                type="button"
                                onClick={() =>
                                  updateVraag(vIdx, { juistIndex: oIdx })
                                }
                                className={`p-2.5 rounded-lg border text-xs font-bold transition cursor-pointer ${
                                  isJuist
                                    ? "bg-green-100 border-green-500 text-green-900"
                                    : "bg-white border-slate-300 text-slate-700 hover:bg-slate-50"
                                }`}
                              >
                                {isJuist ? "✓ " : ""}
                                {label}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* TYPE 4: MEERDERE JUISTE ANTWOORDEN */}
                    {v.type === "meerdere" && (
                      <div className="space-y-2">
                        <p className="text-xs font-semibold text-slate-500">
                          Vink ALLE juiste antwoorden aan:
                        </p>
                        {v.opties.map((optie, oIdx) => {
                          const isJuist = v.juisteIndices.includes(oIdx);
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
                                type="checkbox"
                                checked={isJuist}
                                onChange={() => toggleJuisteIndex(vIdx, oIdx)}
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
                          + Extra keuzeoptie
                        </button>
                      </div>
                    )}

                    {/* TYPE 5: KOPPELEN (MATCHING) */}
                    {v.type === "koppelen" && (
                      <div className="space-y-2">
                        <p className="text-xs font-semibold text-slate-500">
                          Zet links het begrip en rechts de bijhorende betekenis
                          (wordt automatisch gehusseld):
                        </p>
                        {v.paren.map((paar, pIdx) => (
                          <div
                            key={pIdx}
                            className="grid grid-cols-1 sm:grid-cols-11 gap-2 items-center"
                          >
                            <input
                              type="text"
                              value={paar.links}
                              onChange={(e) => {
                                const nieuw = v.paren.map((p, idx) =>
                                  idx === pIdx
                                    ? { ...p, links: e.target.value }
                                    : p,
                                );
                                updateVraag(vIdx, { paren: nieuw });
                              }}
                              placeholder={`Item ${pIdx + 1} (links)`}
                              className="sm:col-span-5 p-2 text-sm bg-white border border-slate-300 rounded-lg"
                            />
                            <span className="hidden sm:block sm:col-span-1 text-center font-bold text-slate-400">
                              →
                            </span>
                            <input
                              type="text"
                              value={paar.rechts}
                              onChange={(e) => {
                                const nieuw = v.paren.map((p, idx) =>
                                  idx === pIdx
                                    ? { ...p, rechts: e.target.value }
                                    : p,
                                );
                                updateVraag(vIdx, { paren: nieuw });
                              }}
                              placeholder={`Match ${pIdx + 1} (rechts)`}
                              className="sm:col-span-4 p-2 text-sm bg-green-50/50 border border-green-300 rounded-lg"
                            />
                            {v.paren.length > 2 && (
                              <button
                                type="button"
                                onClick={() =>
                                  updateVraag(vIdx, {
                                    paren: v.paren.filter(
                                      (_, idx) => idx !== pIdx,
                                    ),
                                  })
                                }
                                className="sm:col-span-1 text-xs text-slate-400 hover:text-red-600 cursor-pointer"
                              >
                                ✕
                              </button>
                            )}
                          </div>
                        ))}
                        <button
                          type="button"
                          onClick={() =>
                            updateVraag(vIdx, {
                              paren: [...v.paren, { links: "", rechts: "" }],
                            })
                          }
                          className="text-xs text-blue-600 hover:underline font-medium pt-1 cursor-pointer"
                        >
                          + Extra koppelpaar
                        </button>
                      </div>
                    )}

                    {/* TYPE 6: VOLGORDE BEPALEN */}
                    {v.type === "volgorde" && (
                      <div className="space-y-2">
                        <p className="text-xs font-semibold text-slate-500">
                          Geef de stappen in de JUISTE volgorde op (van 1 naar
                          laatste):
                        </p>
                        {v.volgorde.map((stapTekst, sIdx) => (
                          <div key={sIdx} className="flex items-center gap-2">
                            <span className="w-6 h-6 rounded-full bg-blue-100 text-blue-800 text-xs font-bold flex items-center justify-center shrink-0">
                              {sIdx + 1}
                            </span>
                            <input
                              type="text"
                              value={stapTekst}
                              onChange={(e) => {
                                const nieuw = v.volgorde.map((s, idx) =>
                                  idx === sIdx ? e.target.value : s,
                                );
                                updateVraag(vIdx, { volgorde: nieuw });
                              }}
                              placeholder={`Stap ${sIdx + 1}`}
                              className="flex-1 p-2 text-sm bg-white border border-slate-300 rounded-lg"
                            />
                            {v.volgorde.length > 2 && (
                              <button
                                type="button"
                                onClick={() =>
                                  updateVraag(vIdx, {
                                    volgorde: v.volgorde.filter(
                                      (_, idx) => idx !== sIdx,
                                    ),
                                  })
                                }
                                className="text-xs text-slate-400 hover:text-red-600 px-1 cursor-pointer"
                              >
                                ✕
                              </button>
                            )}
                          </div>
                        ))}
                        <button
                          type="button"
                          onClick={() =>
                            updateVraag(vIdx, {
                              volgorde: [...v.volgorde, ""],
                            })
                          }
                          className="text-xs text-blue-600 hover:underline font-medium pt-1 cursor-pointer"
                        >
                          + Extra stap
                        </button>
                      </div>
                    )}

                    {/* TYPE 7: GATENTEKST */}
                    {v.type === "gatentekst" && (
                      <div className="space-y-3">
                        <div>
                          <label className="block text-xs font-semibold text-slate-600 mb-1">
                            Zinnen met gaten (typ{" "}
                            <code className="bg-white px-1 rounded border">
                              [1]
                            </code>
                            ,{" "}
                            <code className="bg-white px-1 rounded border">
                              [2]
                            </code>
                            , ... op de plek van elk ontbrekend woord):
                          </label>
                          <textarea
                            rows={3}
                            value={v.gatenTekst}
                            onChange={(e) =>
                              updateVraag(vIdx, { gatenTekst: e.target.value })
                            }
                            placeholder="bv. Een goede blog start met een duidelijke [1] en gebruikt tussentitels met de stijl [2]."
                            className="w-full p-2.5 text-sm bg-white border border-slate-300 rounded-lg"
                          />
                        </div>

                        {v.gaten.map((gat, gIdx) => (
                          <div
                            key={gIdx}
                            className="p-3 bg-white border border-slate-200 rounded-lg space-y-2"
                          >
                            <div className="flex items-center justify-between">
                              <span className="text-xs font-bold text-indigo-700">
                                Keuzes voor gat [{gIdx + 1}] (eerste vakje =
                                juiste woord)
                              </span>
                              {v.gaten.length > 1 && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateVraag(vIdx, {
                                      gaten: v.gaten.filter(
                                        (_, idx) => idx !== gIdx,
                                      ),
                                    })
                                  }
                                  className="text-xs text-red-600 hover:underline cursor-pointer"
                                >
                                  Verwijder gat
                                </button>
                              )}
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                              {gat.opties.map((opt, oIdx) => (
                                <input
                                  key={oIdx}
                                  type="text"
                                  value={opt}
                                  onChange={(e) => {
                                    const val = e.target.value;
                                    const nieuweOpties = gat.opties.map(
                                      (o, idx) => (idx === oIdx ? val : o),
                                    );
                                    const nieuweGaten = v.gaten.map((g, idx) =>
                                      idx === gIdx
                                        ? {
                                            opties: nieuweOpties,
                                            juist:
                                              oIdx === 0
                                                ? val
                                                : g.juist || nieuweOpties[0],
                                          }
                                        : g,
                                    );
                                    updateVraag(vIdx, { gaten: nieuweGaten });
                                  }}
                                  placeholder={
                                    oIdx === 0
                                      ? `Juist woord [${gIdx + 1}]`
                                      : `Afleider ${oIdx}`
                                  }
                                  className={`p-2 text-xs rounded-lg border ${
                                    oIdx === 0
                                      ? "bg-green-50 border-green-400 font-semibold"
                                      : "bg-slate-50 border-slate-300"
                                  }`}
                                />
                              ))}
                            </div>
                          </div>
                        ))}

                        <button
                          type="button"
                          onClick={() =>
                            updateVraag(vIdx, {
                              gaten: [
                                ...v.gaten,
                                { opties: ["", "", ""], juist: "" },
                              ],
                            })
                          }
                          className="text-xs text-blue-600 hover:underline font-medium cursor-pointer"
                        >
                          + Gat [{v.gaten.length + 1}] toevoegen
                        </button>
                      </div>
                    )}

                    {/* TYPE 8: BEWIJSALINEA AANDUIDEN */}
                    {v.type === "alinea" && (
                      <div className="space-y-2">
                        <p className="text-xs font-semibold text-slate-500">
                          Welke alinea van de leestekst is het juiste antwoord?
                          (Jouw tekst telt momenteel{" "}
                          <strong>{aantalAlineasInTekst}</strong>{" "}
                          {aantalAlineasInTekst === 1 ? "alinea" : "alinea's"}):
                        </p>
                        <div className="flex flex-wrap gap-2">
                          {Array.from(
                            {
                              length: Math.max(
                                aantalAlineasInTekst,
                                v.juisteAlinea,
                              ),
                            },
                            (_, idx) => idx + 1,
                          ).map((nr) => (
                            <button
                              key={nr}
                              type="button"
                              onClick={() =>
                                updateVraag(vIdx, { juisteAlinea: nr })
                              }
                              className={`px-3.5 py-2 rounded-lg text-xs font-bold border transition cursor-pointer ${
                                v.juisteAlinea === nr
                                  ? "bg-green-600 text-white border-green-600"
                                  : "bg-white text-slate-700 border-slate-300 hover:bg-slate-50"
                              }`}
                            >
                              {v.juisteAlinea === nr ? "✓ " : ""}Alinea {nr}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* TYPE 9: VRIJE OPEN VRAAG MET AI-VERBETERING */}
                    {v.type === "ai_open" && (
                      <div className="space-y-1.5">
                        <label className="block text-xs font-semibold text-violet-900">
                          ✨ Modelantwoord / kernpunten voor de AI-verbeteraar:
                        </label>
                        <textarea
                          rows={2}
                          value={v.modelAntwoord}
                          onChange={(e) =>
                            updateVraag(vIdx, { modelAntwoord: e.target.value })
                          }
                          placeholder="bv. Jongeren gebruiken die woorden om bij een groep te horen en zodat volwassenen hen niet meteen begrijpen."
                          className="w-full p-2.5 bg-violet-50/70 border border-violet-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-violet-500"
                        />
                        <p className="text-[11px] text-slate-500">
                          De leerling mag in eigen woorden antwoorden; Gemini
                          vergelijkt het antwoord inhoudelijk met jouw
                          modelantwoord.
                        </p>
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

        {/* TAB 2: EIGEN OPDRACHTEN & RESULTATEN */}
        {actieveTab === "beheer" && (
          <div className="space-y-8">
            <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
                <h2 className="text-lg font-bold">
                  Mijn opdrachten ({gefilterdeOefeningen.length})
                </h2>

                <div className="flex flex-wrap gap-2">
                  <select
                    value={gekozenVakFilter}
                    onChange={(e) => setGekozenVakFilter(e.target.value)}
                    className="p-2 border border-slate-300 rounded-lg text-sm bg-white"
                  >
                    {alleUniekeVakkenInBeheer.map((v) => (
                      <option key={v} value={v}>
                        {v}
                      </option>
                    ))}
                  </select>

                  <select
                    value={gekozenJaarFilter}
                    onChange={(e) => {
                      setGekozenJaarFilter(e.target.value);
                      setGekozenKlas("Alle");
                    }}
                    className="p-2 border border-slate-300 rounded-lg text-sm bg-white"
                  >
                    <option value="Alle jaren">Alle jaren</option>
                    {bekendeJaren.map((j) => (
                      <option key={j} value={j}>
                        {formatteerJaarLabel(j)}
                      </option>
                    ))}
                  </select>

                  <select
                    value={gekozenKlas}
                    onChange={(e) => setGekozenKlas(e.target.value)}
                    className="p-2 border border-slate-300 rounded-lg text-sm bg-white"
                  >
                    {klassenVoorBeheerFilter.map((k) => (
                      <option key={k} value={k}>
                        {k === "Alle" ? "Alle klassen" : `Klas ${k}`}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {gefilterdeOefeningen.length === 0 ? (
                <p className="text-sm text-slate-500">
                  Geen opdrachten gevonden voor deze filter.
                </p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {gefilterdeOefeningen.map((o) => {
                    const dg = Array.isArray(o.doelgroepen)
                      ? o.doelgroepen
                      : [];
                    const huidigeSnelSelectie =
                      dg.length === 1
                        ? dg[0]
                        : dg.length === 0
                          ? "alle"
                          : "meerdere";

                    return (
                      <div
                        key={o.id}
                        className="py-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
                      >
                        <div>
                          <span className="font-semibold">{o.titel}</span>
                          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mt-1">
                            <span className="font-medium text-blue-700">
                              {o.categorie}
                            </span>
                            <span>•</span>
                            <span>{o.vragen?.length || 0} vragen</span>
                            <span>•</span>
                            <span>
                              {o.ai_toegestaan ? "✨ AI aan" : "Geen AI"}
                            </span>
                            <span>•</span>
                            <span className="font-semibold text-sky-700">
                              {dg.length === 0
                                ? "👥 Alle leerlingen"
                                : `🎯 ${dg.map(formatteerDoelgroep).join(", ")}`}
                            </span>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
                          <select
                            value={o.vak || ""}
                            onChange={(e) =>
                              handleSnelOpdrachtVakWijzigen(
                                o.id,
                                e.target.value,
                              )
                            }
                            title="Vak wijzigen"
                            className="text-xs font-semibold bg-indigo-50 text-indigo-800 border border-indigo-200 px-2.5 py-1.5 rounded-lg cursor-pointer"
                          >
                            {Array.from(
                              new Set(
                                [...profiel.vakken, o.vak].filter(Boolean),
                              ),
                            ).map((v) => (
                              <option key={v} value={v}>
                                {v}
                              </option>
                            ))}
                          </select>

                          <select
                            value={huidigeSnelSelectie}
                            onChange={(e) => {
                              if (e.target.value !== "meerdere") {
                                handleSnelDoelgroepWijzigen(
                                  o.id,
                                  e.target.value,
                                );
                              }
                            }}
                            title="Doelgroep (jaar of klas) wijzigen"
                            className="text-xs font-semibold bg-sky-50 text-sky-800 border border-sky-200 px-2.5 py-1.5 rounded-lg cursor-pointer"
                          >
                            <option value="alle">Alle leerlingen</option>
                            {bekendeJaren.map((j) => (
                              <option key={`jaar:${j}`} value={`jaar:${j}`}>
                                Heel {formatteerJaarLabel(j)}
                              </option>
                            ))}
                            {bekendeKlassen.map((k) => (
                              <option key={`klas:${k}`} value={`klas:${k}`}>
                                Klas {k}
                              </option>
                            ))}
                            {dg.length > 1 && (
                              <option value="meerdere">
                                Meerdere groepen ({dg.length})
                              </option>
                            )}
                          </select>

                          <button
                            onClick={() => startBewerken(o)}
                            className="text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 px-3 py-1.5 rounded-lg cursor-pointer"
                          >
                            Bewerken
                          </button>
                          <button
                            onClick={() =>
                              handleVerwijderOpdracht(o.id, o.titel)
                            }
                            className="text-xs font-semibold text-red-600 hover:bg-red-50 px-3 py-1.5 rounded-lg cursor-pointer"
                          >
                            Verwijderen
                          </button>
                        </div>
                      </div>
                    );
                  })}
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
                    value={gekozenVakFilter}
                    onChange={(e) => setGekozenVakFilter(e.target.value)}
                    className="p-2 border border-slate-300 rounded-lg text-sm bg-white"
                  >
                    {alleUniekeVakkenInBeheer.map((v) => (
                      <option key={v} value={v}>
                        {v}
                      </option>
                    ))}
                  </select>

                  <select
                    value={gekozenJaarFilter}
                    onChange={(e) => {
                      setGekozenJaarFilter(e.target.value);
                      setGekozenKlas("Alle");
                    }}
                    className="p-2 border border-slate-300 rounded-lg text-sm bg-white"
                  >
                    <option value="Alle jaren">Alle jaren</option>
                    {bekendeJaren.map((j) => (
                      <option key={j} value={j}>
                        {formatteerJaarLabel(j)}
                      </option>
                    ))}
                  </select>

                  <select
                    value={gekozenKlas}
                    onChange={(e) => setGekozenKlas(e.target.value)}
                    className="p-2 border border-slate-300 rounded-lg text-sm bg-white"
                  >
                    {klassenVoorBeheerFilter.map((k) => (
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
                        <th className="py-2 pr-4">Vak</th>
                        <th className="py-2 pr-4">Opdracht</th>
                        <th className="py-2 pr-4">Score</th>
                        <th className="py-2 pr-4">Tab-wissels</th>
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
                          <td className="py-2.5 pr-4 text-xs font-semibold text-indigo-700">
                            {r.oefeningen?.vak || "-"}
                          </td>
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

        {/* TAB 3: MIJN LEERLINGEN & GROEPEN */}
        {actieveTab === "leerlingen" && (
          <div className="space-y-8">
            {overigeLeerlingen.length > 0 && (
              <div className="bg-indigo-50/70 p-6 rounded-2xl border border-indigo-200 space-y-4">
                <div>
                  <h2 className="text-lg font-bold text-indigo-950">
                    Schoolklassen aan jouw vakken koppelen (1 klik)
                  </h2>
                  <p className="text-xs text-indigo-800">
                    Klik op een klas om alle leerlingen van die klas meteen aan
                    jouw dashboard te koppelen.
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  {beschikbareKlassenOmTeKoppelen.sort().map((k) => {
                    const aantalInKlas = overigeLeerlingen.filter(
                      (l) => l.klas === k,
                    ).length;
                    return (
                      <button
                        key={k}
                        type="button"
                        disabled={llOpslaanLaden}
                        onClick={async () => {
                          setLlMelding(null);
                          setLlOpslaanLaden(true);
                          const res = await fetch(
                            "/api/leerkracht/leerlingen",
                            {
                              method: "POST",
                              headers: {
                                "Content-Type": "application/json",
                                "x-leerkracht-token": token,
                              },
                              body: JSON.stringify({
                                actie: "koppel_klas",
                                klas: k,
                              }),
                            },
                          );
                          const data = await res.json();
                          setLlOpslaanLaden(false);
                          if (res.ok) {
                            setLlMelding({
                              type: "ok",
                              tekst: `Klas ${k} (${data.aantal} leerlingen) is aan jouw profiel gekoppeld!`,
                            });
                            await laadGegevens(token);
                          }
                        }}
                        className="bg-white hover:bg-indigo-600 hover:text-white text-indigo-900 border border-indigo-300 text-xs font-bold px-3.5 py-2 rounded-xl transition cursor-pointer"
                      >
                        + Klas {k} ({aantalInKlas} lln)
                      </button>
                    );
                  })}
                </div>

                <div className="flex gap-2 max-w-md pt-1">
                  <select
                    value={teKoppelenLeerlingId}
                    onChange={(e) => setTeKoppelenLeerlingId(e.target.value)}
                    className="flex-1 p-2 border border-indigo-300 rounded-lg text-xs bg-white"
                  >
                    <option value="">Of koppel één losse leerling...</option>
                    {overigeLeerlingen.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.volledige_naam} ({l.klas})
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={handleKoppelEnkeleLeerling}
                    disabled={!teKoppelenLeerlingId || llOpslaanLaden}
                    className="bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-semibold px-4 py-2 rounded-lg cursor-pointer"
                  >
                    Koppelen
                  </button>
                </div>
              </div>
            )}

            {profiel.is_admin && (
              <div className="bg-amber-50/50 p-6 rounded-2xl shadow-sm border border-amber-200 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-[11px] font-bold uppercase tracking-wider bg-amber-200 text-amber-950 px-2 py-0.5 rounded-full">
                        👑 Beheerder
                      </span>
                      <h2 className="text-lg font-bold">
                        Hele klas of schoollijst importeren (Excel / CSV)
                      </h2>
                    </div>
                    <p className="text-xs text-slate-600">
                      Kopieer kolommen uit Excel/Smartschool of upload een
                      CSV-bestand met per regel:{" "}
                      <code className="bg-white border border-amber-200 px-1.5 py-0.5 rounded">
                        Volledige naam ; Klas ; Wachtwoord
                      </code>
                    </p>
                  </div>

                  <label className="inline-block bg-white hover:bg-amber-100 text-amber-950 border border-amber-300 text-xs font-semibold px-3.5 py-2 rounded-lg cursor-pointer self-start">
                    📂 Kies .csv bestand
                    <input
                      type="file"
                      accept=".csv,.txt"
                      onChange={handleCsvBestandUpload}
                      className="hidden"
                    />
                  </label>
                </div>

                <textarea
                  rows={5}
                  value={csvTekst}
                  onChange={(e) => setCsvTekst(e.target.value)}
                  placeholder={`Lotte Peeters ; 2A1 ; Lezen2026\nMilan Janssens ; 2A1 ; Lezen2026\nNoor El Idrissi ; 8A1 ; Lezen2026`}
                  className="w-full p-3 bg-white border border-amber-300 rounded-xl text-sm font-mono focus:outline-none focus:ring-2 focus:ring-amber-500"
                />

                {bulkVoortgang && (
                  <p className="text-xs font-bold text-indigo-700">
                    {bulkVoortgang}
                  </p>
                )}

                <button
                  type="button"
                  disabled={!csvTekst.trim() || llOpslaanLaden}
                  onClick={() => verwerkCsvLijst(csvTekst)}
                  className="bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-sm font-semibold px-5 py-2.5 rounded-lg transition cursor-pointer"
                >
                  {llOpslaanLaden
                    ? "Bezig met importeren..."
                    : "Importeer & koppel leerlingen"}
                </button>
              </div>
            )}

            {profiel.is_admin && (
              <form
                onSubmit={handleLeerlingAanmaken}
                className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200 space-y-4"
              >
                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider bg-amber-200 text-amber-950 px-2 py-0.5 rounded-full">
                    👑 Beheerder
                  </span>
                  <h2 className="text-lg font-bold">
                    Nieuw leerlingaccount aanmaken
                  </h2>
                </div>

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
                      placeholder="bv. 8A1"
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

                <button
                  type="submit"
                  disabled={llOpslaanLaden}
                  className="bg-blue-600 hover:bg-blue-700 text-white font-semibold px-5 py-2.5 rounded-lg transition cursor-pointer"
                >
                  {llOpslaanLaden
                    ? "Aanmaken..."
                    : "+ Account aanmaken & koppelen"}
                </button>
              </form>
            )}

            {llMelding && (
              <div
                className={`p-3.5 rounded-xl text-sm font-medium ${
                  llMelding.type === "ok"
                    ? "bg-green-50 text-green-800 border border-green-200"
                    : "bg-red-50 text-red-800 border border-red-200"
                }`}
              >
                {llMelding.tekst}
              </div>
            )}

            <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
                <h2 className="text-lg font-bold">
                  Mijn gekoppelde leerlingen ({gefilterdeLeerlingen.length})
                </h2>
                <div className="flex flex-wrap gap-2">
                  <select
                    value={llJaarFilter}
                    onChange={(e) => {
                      setLlJaarFilter(e.target.value);
                      setLlKlasFilter("Alle");
                    }}
                    className="p-2 border border-slate-300 rounded-lg text-sm bg-white"
                  >
                    <option value="Alle jaren">Alle jaren</option>
                    {bekendeJaren.map((j) => (
                      <option key={j} value={j}>
                        {formatteerJaarLabel(j)}
                      </option>
                    ))}
                  </select>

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
              </div>

              {gefilterdeLeerlingen.length === 0 ? (
                <p className="text-sm text-slate-500">
                  Geen leerlingen gevonden voor deze selectie.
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
                          <td className="py-2.5 text-right whitespace-nowrap space-x-2">
                            {profiel.is_admin && (
                              <button
                                onClick={() => handleWachtwoordReset(ll)}
                                className="text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 px-2.5 py-1 rounded-lg cursor-pointer"
                              >
                                Wachtwoord
                              </button>
                            )}
                            <button
                              onClick={() => handleOntkoppelLeerling(ll)}
                              className="text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 px-2.5 py-1 rounded-lg cursor-pointer"
                            >
                              Ontkoppelen
                            </button>
                            {profiel.is_admin && (
                              <button
                                onClick={() =>
                                  handleDefinitiefVerwijderLeerling(ll)
                                }
                                className="text-xs font-semibold text-red-600 hover:bg-red-50 px-2.5 py-1 rounded-lg cursor-pointer"
                              >
                                Verwijderen
                              </button>
                            )}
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
                <div className="flex flex-wrap items-center gap-2 mb-1">
                  {geselecteerdResultaat.oefeningen?.vak && (
                    <span className="text-xs font-bold bg-indigo-100 text-indigo-800 px-2.5 py-0.5 rounded-full">
                      {geselecteerdResultaat.oefeningen.vak}
                    </span>
                  )}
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
                niet bewaard.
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

                    {item.ai_feedback && (
                      <p className="text-xs text-violet-800 mt-1.5 italic">
                        ✨ AI-feedback: {item.ai_feedback}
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
