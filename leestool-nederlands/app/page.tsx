"use client";

import { useState, useEffect } from "react";
import { createClient } from "@/utils/supabase/client";
import MascotteAvatar from "@/components/MascotteAvatar";
import {
  VraagType,
  KoppelPaar,
  parseVraagConfig,
  controleerAutomatischAntwoord,
} from "@/utils/vragen";

interface LeerlingAccount {
  id: string;
  gebruikersnaam: string;
  volledige_naam: string;
  klas: string;
  muntjes: number;
  mascotte_dier: string | null;
  mascotte_naam: string;
  gekochte_items: string[];
  actieve_items: string[];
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
  type?: string;
  vraagtekst: string;
  opties: string[];
  juist_antwoord: string;
}

interface VoortgangItem {
  oefening_id: string;
  score: number;
  totaal: number;
}

type StarterDierId = "hamster" | "vos" | "uil" | "kat" | "panda" | "kikker";
type WinkelCategorie =
  | "Alles"
  | "Brillen & Hoeden"
  | "Spulletjes"
  | "Achtergronden";

interface WinkelItem {
  id: string;
  naam: string;
  prijs: number;
  categorie: Exclude<WinkelCategorie, "Alles">;
  icoon: string;
  beschrijving: string;
}

const STARTER_DIEREN: {
  id: StarterDierId;
  titel: string;
  omschrijving: string;
}[] = [
  {
    id: "hamster",
    titel: "Snuffel de Hamster",
    omschrijving: "Nieuwsgierig en dol op details in elke tekst.",
  },
  {
    id: "vos",
    titel: "Fenne de Vos",
    omschrijving: "Scherp en slim bij het zoeken naar aanwijzingen.",
  },
  {
    id: "uil",
    titel: "Ollie de Uil",
    omschrijving: "Wijze speurneus die elke moeilijke zin doorziet.",
  },
  {
    id: "kat",
    titel: "Milo de Kat",
    omschrijving: "Kalm, oplettend en altijd op zoek naar verbanden.",
  },
  {
    id: "panda",
    titel: "Pip de Panda",
    omschrijving: "Relaxte lezer die rustig elk hoofdstuk uitpluist.",
  },
  {
    id: "kikker",
    titel: "Kiko de Kikker",
    omschrijving: "Springt vrolijk door elk nieuw onderwerp heen.",
  },
];

const WINKEL_ITEMS: WinkelItem[] = [
  {
    id: "leesbril",
    naam: "Slimme Leesbril",
    prijs: 20,
    categorie: "Brillen & Hoeden",
    icoon: "🤓",
    beschrijving: "Een ronde gouden bril voor echte boekenwurmen.",
  },
  {
    id: "zonnebril",
    naam: "Coole Zonnebril",
    prijs: 25,
    categorie: "Brillen & Hoeden",
    icoon: "🕶️",
    beschrijving: "Een hippe zwarte zonnebril voor jouw leesmaatje.",
  },
  {
    id: "headset",
    naam: "Gaming Headset",
    prijs: 40,
    categorie: "Brillen & Hoeden",
    icoon: "🎧",
    beschrijving: "Stoere koptelefoon met microfoon voor maximale focus.",
  },
  {
    id: "tovenaarshoed",
    naam: "Tovenaarshoed",
    prijs: 45,
    categorie: "Brillen & Hoeden",
    icoon: "🧙",
    beschrijving: "Een magische paarse punthoed met gouden sterren.",
  },
  {
    id: "kroon",
    naam: "Gouden Kroon",
    prijs: 60,
    categorie: "Brillen & Hoeden",
    icoon: "👑",
    beschrijving: "Voor de allergrootste leeskoning of -koningin.",
  },
  {
    id: "plantje",
    naam: "Geluksplantje",
    prijs: 15,
    categorie: "Spulletjes",
    icoon: "🌱",
    beschrijving: "Een vrolijk groen plantje in een terracotta potje.",
  },
  {
    id: "boek",
    naam: "Stapel Boeken",
    prijs: 20,
    categorie: "Spulletjes",
    icoon: "📚",
    beschrijving: "Drie dikke avonturenboeken met gouden bladwijzer.",
  },
  {
    id: "boba",
    naam: "Beker Bubble Tea",
    prijs: 30,
    categorie: "Spulletjes",
    icoon: "🧋",
    beschrijving: "Lekkere melkthee met tapiocaparels en een dik rietje.",
  },
  {
    id: "controller",
    naam: "Gamecontroller",
    prijs: 35,
    categorie: "Spulletjes",
    icoon: "🎮",
    beschrijving: "Voor een welverdiende pauze na een sterke reeks.",
  },
  {
    id: "bg_strand",
    naam: "Zonnig Strand",
    prijs: 30,
    categorie: "Achtergronden",
    icoon: "🏖️",
    beschrijving: "Lezen met zicht op de blauwe zee en warm zand.",
  },
  {
    id: "bg_bos",
    naam: "Gezellig Bos",
    prijs: 35,
    categorie: "Achtergronden",
    icoon: "🌲",
    beschrijving: "Dennenbomen en een rode paddenstoel op de achtergrond.",
  },
  {
    id: "bg_bib",
    naam: "Knusse Bibliotheek",
    prijs: 40,
    categorie: "Achtergronden",
    icoon: "🏛️",
    beschrijving: "Houten boekenkasten vol verhalen achter je maatje.",
  },
  {
    id: "bg_ruimte",
    naam: "Sterrenruimte",
    prijs: 50,
    categorie: "Achtergronden",
    icoon: "🪐",
    beschrijving: "Zweef tussen de sterren en planeten op de maan.",
  },
];

export default function LeesToolPage() {
  const supabase = createClient();

  // Account & navigatie
  const [leerling, setLeerling] = useState<LeerlingAccount | null>(null);
  const [gebruikersnaamInput, setGebruikersnaamInput] = useState("");
  const [wachtwoordInput, setWachtwoordInput] = useState("");
  const [loginFout, setLoginFout] = useState("");
  const [stap, setStap] = useState<
    "login" | "starter" | "dashboard" | "oefening" | "resultaat"
  >("login");
  const [laden, setLaden] = useState(false);

  // Starter-keuze
  const [gekozenStarterDier, setGekozenStarterDier] =
    useState<StarterDierId>("hamster");
  const [starterNaamInput, setStarterNaamInput] = useState("");
  const [starterFout, setStarterFout] = useState("");

  // Winkel modal
  const [winkelOpen, setWinkelOpen] = useState(false);
  const [winkelCategorie, setWinkelCategorie] =
    useState<WinkelCategorie>("Alles");
  const [winkelMelding, setWinkelMelding] = useState("");
  const [winkelBezig, setWinkelBezig] = useState(false);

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
  const [indienenBezig, setIndienenBezig] = useState(false);

  // Anti-spiek & tab-tracking
  const [tabSwitches, setTabSwitches] = useState(0);
  const [waarschuwingOpen, setWaarschuwingOpen] = useState(false);

  // Resultaat
  const [score, setScore] = useState(0);
  const [verdiendeMuntjes, setVerdiendeMuntjes] = useState(0);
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
    }
  };

  function bewaarLeerlingSessie(profiel: LeerlingAccount) {
    setLeerling(profiel);
    localStorage.setItem("leestool_leerling", JSON.stringify(profiel));
  }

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

      if (data.leerling) {
        bewaarLeerlingSessie(data.leerling);
        if (!data.leerling.mascotte_dier) {
          setLaden(false);
          setStap("starter");
          return;
        }
      }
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

    bewaarLeerlingSessie(data.leerling);
    setAlleOefeningen(data.oefeningen || []);
    setVoortgang(data.resultaten || []);
    setWachtwoordInput("");
    setLaden(false);

    if (!data.leerling.mascotte_dier) {
      setStap("starter");
    } else {
      setStap("dashboard");
    }
  }

  async function handleStarterOpslaan(e: React.FormEvent) {
    e.preventDefault();
    if (!leerling) return;
    setStarterFout("");

    if (!starterNaamInput.trim()) {
      setStarterFout("Geef je leesmaatje eerst een leuke naam!");
      return;
    }

    setLaden(true);
    const res = await fetch("/api/leerling", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        actie: "kies_mascotte",
        leerling_id: leerling.id,
        mascotte_dier: gekozenStarterDier,
        mascotte_naam: starterNaamInput.trim(),
      }),
    });

    const data = await res.json();
    setLaden(false);

    if (!res.ok) {
      setStarterFout(data.error || "Kon je maatje niet opslaan.");
      return;
    }

    bewaarLeerlingSessie(data.leerling);
    setStap("dashboard");
  }

  async function handleKoopItem(itemId: string) {
    if (!leerling || winkelBezig) return;
    setWinkelMelding("");
    setWinkelBezig(true);

    const res = await fetch("/api/leerling", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        actie: "koop_item",
        leerling_id: leerling.id,
        item_id: itemId,
      }),
    });

    const data = await res.json();
    setWinkelBezig(false);

    if (!res.ok) {
      setWinkelMelding(data.error || "Aankoop mislukt.");
      return;
    }

    bewaarLeerlingSessie(data.leerling);
    setWinkelMelding("🎉 Gekocht! Je maatje gebruikt het meteen.");
  }

  async function handleToggleItem(itemId: string) {
    if (!leerling || winkelBezig) return;
    setWinkelMelding("");
    setWinkelBezig(true);

    const res = await fetch("/api/leerling", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        actie: "toggle_item",
        leerling_id: leerling.id,
        item_id: itemId,
      }),
    });

    const data = await res.json();
    setWinkelBezig(false);

    if (res.ok && data.leerling) {
      bewaarLeerlingSessie(data.leerling);
    }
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

    // Initialiseer standaardwaarden voor volgorde- en gatenvragen
    const beginAntwoorden: Record<string, string> = {};
    for (const v of vragenData) {
      if (v.type === "volgorde" && Array.isArray(v.opties)) {
        beginAntwoorden[v.id] = JSON.stringify(v.opties);
      }
      if (v.type === "gatentekst") {
        const cfg = parseVraagConfig(v.juist_antwoord);
        const aantalGaten = cfg.gaten?.length || 0;
        beginAntwoorden[v.id] = JSON.stringify(Array(aantalGaten).fill(""));
      }
    }

    setOefening(gekozenOefening);
    setVragen(vragenData);
    setGekozenAntwoorden(beginAntwoorden);
    setTabSwitches(0);
    setWaarschuwingOpen(false);
    setAiOpen(false);
    setAiBerichten([
      {
        afzender: "Hulp",
        tekst: `Hoi! Ik ben ${leerling?.mascotte_naam || "je leesmaatje"}. Begrijp je een moeilijk woord? Vraag het mij!`,
      },
    ]);

    setLaden(false);
    setStap("oefening");
  }

  async function dienIn() {
    if (!oefening || !leerling || indienenBezig) return;

    // Validatie per vraagtype
    for (let i = 0; i < vragen.length; i++) {
      const v = vragen[i];
      const type = (v.type as VraagType) || "meerkeuze";
      const raw = gekozenAntwoorden[v.id] || "";

      if (type === "meerdere") {
        const lijst = raw ? JSON.parse(raw) : [];
        if (!Array.isArray(lijst) || lijst.length === 0) {
          alert(`Duid bij vraag ${i + 1} minstens één antwoord aan.`);
          return;
        }
      } else if (type === "koppelen") {
        const cfg = parseVraagConfig(v.juist_antwoord);
        const paren: KoppelPaar[] = raw ? JSON.parse(raw) : [];
        const verwachtAantal = cfg.paren?.length || 0;
        if (paren.length < verwachtAantal || paren.some((p) => !p.rechts)) {
          alert(`Koppel bij vraag ${i + 1} alle items voor je indient.`);
          return;
        }
      } else if (type === "gatentekst") {
        const keuzes: string[] = raw ? JSON.parse(raw) : [];
        if (keuzes.length === 0 || keuzes.some((k) => !k)) {
          alert(`Vul bij vraag ${i + 1} alle gaten in de tekst aan.`);
          return;
        }
      } else if (!raw.trim()) {
        alert(`Beantwoord eerst vraag ${i + 1} voor je indient.`);
        return;
      }
    }

    setIndienenBezig(true);
    let behaaldeScore = 0;
    const antwoordenDetail = [];

    for (const v of vragen) {
      const type = (v.type as VraagType) || "meerkeuze";
      const gekozen = (gekozenAntwoorden[v.id] || "").trim();

      if (type === "ai_open") {
        const cfg = parseVraagConfig(v.juist_antwoord);
        const modelAntwoord = cfg.modelAntwoord || v.juist_antwoord;
        let isJuist = false;
        let aiFeedback = "";

        try {
          const aiRes = await fetch("/api/nakijken-ai", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              tekst: oefening.tekst,
              vraagtekst: v.vraagtekst,
              modelAntwoord,
              leerlingAntwoord: gekozen,
            }),
          });
          if (aiRes.ok) {
            const aiData = await aiRes.json();
            isJuist = Boolean(aiData.isJuist);
            aiFeedback = aiData.feedback || "";
          }
        } catch {
          isJuist = false;
        }

        if (isJuist) behaaldeScore++;

        antwoordenDetail.push({
          vraag_id: v.id,
          type,
          vraagtekst: v.vraagtekst,
          gekozen_antwoord: gekozen,
          juist_antwoord: modelAntwoord,
          is_juist: isJuist,
          ai_feedback: aiFeedback,
        });
      } else {
        const check = controleerAutomatischAntwoord(
          type,
          gekozen,
          v.juist_antwoord,
        );
        if (check.isJuist) behaaldeScore++;

        antwoordenDetail.push({
          vraag_id: v.id,
          type,
          vraagtekst: v.vraagtekst,
          gekozen_antwoord: check.leesbaarLeerling,
          juist_antwoord: check.leesbaarJuist,
          is_juist: check.isJuist,
        });
      }
    }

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

    const data = await res.json();
    setIndienenBezig(false);

    if (res.ok) {
      setVoortgang((prev) => [
        ...prev,
        {
          oefening_id: oefening.id,
          score: behaaldeScore,
          totaal: vragen.length,
        },
      ]);
      setVerdiendeMuntjes(data.verdiende_muntjes || 0);
      if (data.leerling) {
        bewaarLeerlingSessie(data.leerling);
      }
    }

    setOpslagStatus(
      !res.ok
        ? "Fout bij het opslaan van je resultaat."
        : `Opgeslagen op jouw account (tabblad verlaten: ${tabSwitches}x).`,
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
          afzender: leerling?.mascotte_naam || "Hulp",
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

  const winkelCategorieen: WinkelCategorie[] = [
    "Alles",
    "Brillen & Hoeden",
    "Spulletjes",
    "Achtergronden",
  ];

  const gefilterdeWinkelItems =
    winkelCategorie === "Alles"
      ? WINKEL_ITEMS
      : WINKEL_ITEMS.filter((item) => item.categorie === winkelCategorie);

  const badgeKleur = (cat: string) => {
    switch (cat?.toLowerCase()) {
      case "les":
        return "bg-sky-100 text-sky-800 border-sky-200";
      case "studie":
        return "bg-amber-100 text-amber-800 border-amber-200";
      case "uitbreiding":
        return "bg-emerald-100 text-emerald-800 border-emerald-200";
      default:
        return "bg-stone-100 text-stone-700 border-stone-200";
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
      className="min-h-screen bg-[#FDF8EE] pt-8 pb-24 px-4 sm:px-6 text-stone-800"
    >
      {/* STAP 1: INLOGGEN MET LEERLINGACCOUNT */}
      {stap === "login" && (
        <div className="max-w-md mx-auto bg-white p-8 rounded-3xl shadow-md border-2 border-amber-200/80">
          <div className="flex justify-center gap-3 mb-4">
            <MascotteAvatar
              dier="hamster"
              actieveItems={["zonnebril", "bg_strand"]}
              grootte="middel"
            />
            <MascotteAvatar
              dier="panda"
              actieveItems={["kroon", "boba", "bg_bos"]}
              grootte="middel"
            />
          </div>
          <h1 className="text-2xl font-extrabold text-center mb-1">
            Welkom bij de Leestool!
          </h1>
          <p className="text-stone-500 text-center mb-6 text-sm">
            Log in, spaar muntjes met leesopdrachten en kleed je eigen
            leesmaatje aan.
          </p>

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-sm font-bold mb-1">
                Gebruikersnaam
              </label>
              <input
                type="text"
                value={gebruikersnaamInput}
                onChange={(e) => setGebruikersnaamInput(e.target.value)}
                placeholder="bv. lotte.peeters"
                autoComplete="username"
                className="w-full p-3 border-2 border-stone-200 rounded-2xl focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div>
              <label className="block text-sm font-bold mb-1">Wachtwoord</label>
              <input
                type="password"
                value={wachtwoordInput}
                onChange={(e) => setWachtwoordInput(e.target.value)}
                placeholder="••••••••"
                autoComplete="current-password"
                className="w-full p-3 border-2 border-stone-200 rounded-2xl focus:outline-none focus:border-emerald-500"
              />
            </div>

            {loginFout && (
              <p className="text-sm text-red-600 font-bold">{loginFout}</p>
            )}

            <button
              type="submit"
              disabled={laden}
              className="w-full bg-emerald-500 hover:bg-emerald-600 active:translate-y-0.5 text-white font-extrabold py-3.5 rounded-2xl border-b-4 border-emerald-700 transition cursor-pointer"
            >
              {laden ? "Inloggen..." : "Start het avontuur →"}
            </button>
          </form>
        </div>
      )}

      {/* STAP 1B: KIES JE STARTER-DIERTJE */}
      {stap === "starter" && leerling && (
        <div className="max-w-3xl mx-auto bg-white p-6 sm:p-8 rounded-3xl shadow-md border-2 border-amber-200">
          <div className="text-center mb-6">
            <span className="inline-block text-xs font-extrabold uppercase tracking-wider bg-amber-100 text-amber-800 px-3 py-1 rounded-full mb-2">
              Nieuw avontuur
            </span>
            <h1 className="text-2xl sm:text-3xl font-extrabold">
              Hoi {leerling.volledige_naam}, kies je leesmaatje!
            </h1>
            <p className="text-stone-500 text-sm mt-1">
              Kies één van de 6 diertjes en spaar muntjes voor hoedjes,
              spulletjes en achtergronden!
            </p>
          </div>

          <form onSubmit={handleStarterOpslaan} className="space-y-6">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
              {STARTER_DIEREN.map((d) => {
                const geselecteerd = gekozenStarterDier === d.id;
                return (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => setGekozenStarterDier(d.id)}
                    className={`p-4 rounded-3xl border-2 text-center flex flex-col items-center transition cursor-pointer ${
                      geselecteerd
                        ? "bg-emerald-50 border-emerald-500 shadow-sm scale-[1.02]"
                        : "bg-stone-50/70 border-stone-200 hover:border-amber-300"
                    }`}
                  >
                    <MascotteAvatar dier={d.id} grootte="middel" />
                    <span className="font-extrabold text-sm sm:text-base mt-3">
                      {d.titel}
                    </span>
                    <span className="text-xs text-stone-500 mt-1">
                      {d.omschrijving}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="max-w-md mx-auto">
              <label className="block text-sm font-bold mb-1 text-center">
                Geef jouw maatje een naam:
              </label>
              <input
                type="text"
                value={starterNaamInput}
                onChange={(e) => setStarterNaamInput(e.target.value)}
                placeholder="bv. Pluisje, Yoshi of Pip..."
                maxLength={24}
                className="w-full p-3.5 text-center font-bold border-2 border-stone-200 rounded-2xl focus:outline-none focus:border-emerald-500"
              />
            </div>

            {starterFout && (
              <p className="text-sm text-red-600 font-bold text-center">
                {starterFout}
              </p>
            )}

            <button
              type="submit"
              disabled={laden}
              className="w-full bg-emerald-500 hover:bg-emerald-600 active:translate-y-0.5 text-white font-extrabold py-3.5 rounded-2xl border-b-4 border-emerald-700 transition cursor-pointer"
            >
              {laden ? "Even geduld..." : "Samen aan de slag! →"}
            </button>
          </form>
        </div>
      )}

      {/* STAP 2: LEERLINGENDASHBOARD */}
      {stap === "dashboard" && leerling && (
        <div className="max-w-5xl mx-auto">
          <div className="bg-white p-5 sm:p-6 rounded-3xl shadow-sm border-2 border-amber-200/80 mb-6 flex flex-col md:flex-row md:items-center md:justify-between gap-5">
            <div className="flex items-center gap-4">
              <MascotteAvatar
                dier={leerling.mascotte_dier}
                actieveItems={leerling.actieve_items}
                grootte="middel"
              />
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-xl sm:text-2xl font-extrabold">
                    Hallo, {leerling.volledige_naam}!
                  </h1>
                  <span className="text-xs font-bold bg-stone-100 text-stone-600 px-2.5 py-0.5 rounded-full">
                    Klas {leerling.klas}
                  </span>
                </div>
                <p className="text-sm text-stone-600 mt-0.5">
                  Leesmaatje:{" "}
                  <strong>{leerling.mascotte_naam || "Snuffel"}</strong>
                </p>

                <div className="inline-flex items-center gap-2 mt-2 bg-amber-100 border-2 border-amber-300 text-amber-900 font-extrabold text-sm px-3.5 py-1 rounded-full">
                  <span>🪙</span>
                  <span>{leerling.muntjes} muntjes</span>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 self-start md:self-center">
              <button
                onClick={() => {
                  setWinkelMelding("");
                  setWinkelCategorie("Alles");
                  setWinkelOpen(true);
                }}
                className="bg-amber-400 hover:bg-amber-500 active:translate-y-0.5 text-amber-950 font-extrabold text-sm px-5 py-3 rounded-2xl border-b-4 border-amber-600 transition cursor-pointer flex items-center gap-2"
              >
                <span>🛍️</span>
                <span>Winkel ({WINKEL_ITEMS.length})</span>
              </button>

              <button
                onClick={handleUitloggen}
                className="text-sm font-bold text-stone-600 hover:text-red-600 bg-stone-100 hover:bg-red-50 px-4 py-3 rounded-2xl transition cursor-pointer"
              >
                Uitloggen
              </button>
            </div>
          </div>

          {uniekeVakken.length > 1 && (
            <div className="bg-white p-4 rounded-2xl border-2 border-indigo-100 mb-4 flex flex-wrap items-center gap-2">
              <span className="text-xs font-extrabold uppercase tracking-wider text-indigo-900 mr-1">
                📚 Kies les / vak:
              </span>
              {uniekeVakken.map((vak) => {
                const aantalInVak =
                  vak === "Alle vakken"
                    ? alleOefeningen.length
                    : alleOefeningen.filter((o) => haalOpdrachtVak(o) === vak)
                        .length;

                return (
                  <button
                    key={vak}
                    onClick={() => setGekozenVak(vak)}
                    className={`px-4 py-1.5 rounded-full text-xs font-extrabold transition cursor-pointer ${
                      gekozenVak === vak
                        ? "bg-indigo-600 text-white shadow-sm"
                        : "bg-indigo-50 text-indigo-800 hover:bg-indigo-100"
                    }`}
                  >
                    {vak} ({aantalInVak})
                  </button>
                );
              })}
            </div>
          )}

          <div className="flex flex-wrap gap-2 mb-6">
            {categorieen.map((cat) => (
              <button
                key={cat}
                onClick={() => setGekozenCategorie(cat)}
                className={`px-4 py-2 rounded-full text-sm font-extrabold transition cursor-pointer ${
                  gekozenCategorie === cat
                    ? "bg-emerald-500 text-white border-b-2 border-emerald-700 shadow-sm"
                    : "bg-white text-stone-700 border-2 border-stone-200 hover:bg-stone-50"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          {gefilterdeOefeningen.length === 0 ? (
            <div className="bg-white p-8 rounded-3xl border-2 border-stone-200 text-center text-stone-500 font-medium">
              Er staan nog geen opdrachten klaar voor deze selectie.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {gefilterdeOefeningen.map((item) => {
                const beste = besteScoreVoorOpdracht(item.id);
                return (
                  <div
                    key={item.id}
                    className="bg-white p-6 rounded-3xl shadow-sm border-2 border-stone-200/90 flex flex-col justify-between hover:border-emerald-400 transition"
                  >
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {haalOpdrachtVak(item) && (
                            <span className="text-xs font-extrabold px-2.5 py-1 rounded-full bg-indigo-100 text-indigo-800">
                              {haalOpdrachtVak(item)}
                            </span>
                          )}
                          <span
                            className={`text-xs font-extrabold px-2.5 py-1 rounded-full border ${badgeKleur(
                              item.categorie,
                            )}`}
                          >
                            {item.categorie}
                          </span>
                        </div>

                        <div className="flex items-center gap-1.5">
                          {item.ai_toegestaan && (
                            <span className="text-xs font-bold bg-violet-100 text-violet-700 px-2.5 py-1 rounded-full">
                              ✨ Lees-hulp
                            </span>
                          )}
                          {beste ? (
                            <span className="text-xs font-extrabold bg-emerald-100 text-emerald-800 px-2.5 py-1 rounded-full">
                              ✓ {beste.score}/{beste.totaal}
                            </span>
                          ) : (
                            <span className="text-xs font-extrabold bg-amber-100 text-amber-800 px-2.5 py-1 rounded-full">
                              +🪙 Muntjes
                            </span>
                          )}
                        </div>
                      </div>

                      <h2 className="text-lg font-extrabold mb-1">
                        {item.titel}
                      </h2>
                      {item.leerkrachten?.volledige_naam && (
                        <p className="text-xs text-stone-400 mb-2">
                          Door {item.leerkrachten.volledige_naam}
                        </p>
                      )}
                      <p className="text-stone-600 text-sm line-clamp-2 mb-4">
                        {item.tekst}
                      </p>
                    </div>

                    <div className="pt-4 border-t border-stone-100 flex items-center justify-between">
                      <span className="text-xs font-bold text-stone-400">
                        ± {berekenLeestijd(item.tekst)} min. leestijd
                      </span>
                      <button
                        onClick={() => startOpdracht(item)}
                        disabled={laden}
                        className="bg-sky-500 hover:bg-sky-600 active:translate-y-0.5 text-white text-sm font-extrabold px-4 py-2 rounded-xl border-b-4 border-sky-700 transition cursor-pointer"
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

      {/* STAP 3: OEFENSCHERM MET ALLE 9 VRAAGTYPES */}
      {stap === "oefening" && oefening && leerling && (
        <div
          className={`max-w-7xl mx-auto select-none transition duration-200 ${
            waarschuwingOpen ? "blur-md pointer-events-none" : ""
          }`}
        >
          <div className="bg-white p-5 sm:p-6 rounded-3xl shadow-sm border-2 border-stone-200 mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <div className="flex flex-wrap items-center gap-2 mb-2">
                {haalOpdrachtVak(oefening) && (
                  <span className="text-xs font-extrabold px-3 py-1 rounded-full bg-indigo-100 text-indigo-800">
                    {haalOpdrachtVak(oefening)}
                  </span>
                )}
                <span
                  className={`inline-block text-xs font-extrabold px-3 py-1 rounded-full border ${badgeKleur(
                    oefening.categorie,
                  )}`}
                >
                  {oefening.categorie}
                </span>
              </div>
              <h1 className="text-xl sm:text-2xl font-extrabold">
                {oefening.titel}
              </h1>
            </div>
            <div className="text-xs text-stone-500 sm:text-right shrink-0">
              <p className="font-bold text-stone-700">
                {leerling.volledige_naam}
              </p>
              <p>
                Klas {leerling.klas} • ± {berekenLeestijd(oefening.tekst)} min.
                leestijd
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
            {/* LINKERKOLOM: LEESTEKST MET ALINEANUMMERS */}
            <section className="bg-white p-6 sm:p-8 rounded-3xl shadow-sm border-2 border-stone-200 lg:sticky lg:top-6 lg:max-h-[calc(100vh-3rem)] lg:overflow-y-auto">
              <div className="flex items-center justify-between border-b border-stone-100 pb-3 mb-5">
                <h2 className="text-sm font-extrabold uppercase tracking-wider text-sky-700">
                  Leestekst
                </h2>
                <span className="text-xs font-bold text-stone-400">
                  {alineaLijst.length}{" "}
                  {alineaLijst.length === 1 ? "alinea" : "alinea's"}
                </span>
              </div>

              <div className="bg-[#FAF6EE] border-l-4 border-sky-500 p-5 sm:p-6 rounded-r-2xl space-y-5 leading-relaxed text-base sm:text-[17px] text-stone-800">
                {alineaLijst.map((alinea, idx) => (
                  <div key={idx} className="space-y-1">
                    {alineaLijst.length > 1 && (
                      <span className="inline-block text-[10px] font-extrabold uppercase tracking-wider text-sky-700/70">
                        Alinea {idx + 1}
                      </span>
                    )}
                    <p>{alinea}</p>
                  </div>
                ))}
              </div>
            </section>

            {/* RECHTERKOLOM: ALLE 9 VRAAGTYPES */}
            <section className="bg-white p-6 sm:p-8 rounded-3xl shadow-sm border-2 border-stone-200">
              <div className="flex items-center justify-between border-b border-stone-100 pb-3 mb-5">
                <h2 className="text-sm font-extrabold uppercase tracking-wider text-stone-700">
                  Vragen ({vragen.length})
                </h2>
                <span className="text-xs font-bold text-stone-400">
                  Beantwoord alle vragen
                </span>
              </div>

              <div className="space-y-7 mb-8">
                {vragen.map((v, idx) => {
                  const type = (v.type as VraagType) || "meerkeuze";

                  return (
                    <div
                      key={v.id}
                      className="pb-6 border-b border-stone-200 last:border-b-0 last:pb-0"
                    >
                      <p className="font-bold mb-3 text-stone-900">
                        Vraag {idx + 1}: {v.vraagtekst}
                      </p>

                      {/* 1. MEERKEUZE & 3. JUIST / FOUT / STAAT NIET IN DE TEKST */}
                      {(type === "meerkeuze" || type === "juist_fout") && (
                        <div className="space-y-2">
                          {(v.opties || []).map((optie) => (
                            <label
                              key={optie}
                              className={`flex items-start gap-3 p-3.5 border-2 rounded-2xl cursor-pointer transition ${
                                gekozenAntwoorden[v.id] === optie
                                  ? "border-sky-500 bg-sky-50/70"
                                  : "border-stone-200 hover:bg-stone-50"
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
                                className="mt-1 accent-sky-600"
                              />
                              <span className="text-sm sm:text-base">
                                {optie}
                              </span>
                            </label>
                          ))}
                        </div>
                      )}

                      {/* 2. EXACT OVERTYPEN */}
                      {type === "open" && (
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
                            className="w-full p-3 border-2 border-stone-200 rounded-2xl focus:outline-none focus:border-sky-500 select-text"
                          />
                          <p className="text-xs text-stone-400">
                            Typ het antwoord letterlijk over uit de tekst
                            (plakken is uitgeschakeld).
                          </p>
                        </div>
                      )}

                      {/* 4. MEERDERE JUISTE ANTWOORDEN */}
                      {type === "meerdere" && (
                        <div className="space-y-2">
                          <p className="text-xs font-semibold text-sky-700 mb-1">
                            Meerdere antwoorden mogelijk — vink alles aan wat
                            juist is:
                          </p>
                          {(v.opties || []).map((optie) => {
                            const huidigeLijst: string[] = gekozenAntwoorden[
                              v.id
                            ]
                              ? JSON.parse(gekozenAntwoorden[v.id])
                              : [];
                            const aangevinkt = huidigeLijst.includes(optie);

                            return (
                              <label
                                key={optie}
                                className={`flex items-start gap-3 p-3.5 border-2 rounded-2xl cursor-pointer transition ${
                                  aangevinkt
                                    ? "border-sky-500 bg-sky-50/70"
                                    : "border-stone-200 hover:bg-stone-50"
                                }`}
                              >
                                <input
                                  type="checkbox"
                                  checked={aangevinkt}
                                  onChange={() => {
                                    const nieuw = aangevinkt
                                      ? huidigeLijst.filter((x) => x !== optie)
                                      : [...huidigeLijst, optie];
                                    setGekozenAntwoorden((prev) => ({
                                      ...prev,
                                      [v.id]: JSON.stringify(nieuw),
                                    }));
                                  }}
                                  className="mt-1 accent-sky-600"
                                />
                                <span className="text-sm sm:text-base">
                                  {optie}
                                </span>
                              </label>
                            );
                          })}
                        </div>
                      )}

                      {/* 5. KOPPELEN (MATCHING) */}
                      {type === "koppelen" &&
                        (() => {
                          const cfg = parseVraagConfig(v.juist_antwoord);
                          const linkerItems = (cfg.paren || []).map(
                            (p) => p.links,
                          );
                          const rechterOpties = v.opties || [];
                          const huidigeParen: KoppelPaar[] = gekozenAntwoorden[
                            v.id
                          ]
                            ? JSON.parse(gekozenAntwoorden[v.id])
                            : linkerItems.map((links) => ({
                                links,
                                rechts: "",
                              }));

                          return (
                            <div className="space-y-2.5">
                              {linkerItems.map((linksItem, pIdx) => {
                                const gekozenRechts =
                                  huidigeParen.find(
                                    (p) => p.links === linksItem,
                                  )?.rechts || "";

                                return (
                                  <div
                                    key={pIdx}
                                    className="p-3 bg-stone-50 border-2 border-stone-200 rounded-2xl flex flex-col sm:flex-row sm:items-center gap-2.5"
                                  >
                                    <span className="font-bold text-sm text-stone-800 sm:w-2/5">
                                      {linksItem}
                                    </span>
                                    <select
                                      value={gekozenRechts}
                                      onChange={(e) => {
                                        const val = e.target.value;
                                        const nieuw = linkerItems.map((l) => ({
                                          links: l,
                                          rechts:
                                            l === linksItem
                                              ? val
                                              : huidigeParen.find(
                                                  (p) => p.links === l,
                                                )?.rechts || "",
                                        }));
                                        setGekozenAntwoorden((prev) => ({
                                          ...prev,
                                          [v.id]: JSON.stringify(nieuw),
                                        }));
                                      }}
                                      className="flex-1 p-2.5 text-sm bg-white border-2 border-stone-300 rounded-xl focus:outline-none focus:border-sky-500 cursor-pointer"
                                    >
                                      <option value="">
                                        Kies bijhorende match...
                                      </option>
                                      {rechterOpties.map((ro, rIdx) => (
                                        <option key={rIdx} value={ro}>
                                          {ro}
                                        </option>
                                      ))}
                                    </select>
                                  </div>
                                );
                              })}
                            </div>
                          );
                        })()}

                      {/* 6. VOLGORDE BEPALEN */}
                      {type === "volgorde" &&
                        (() => {
                          const stappen: string[] = gekozenAntwoorden[v.id]
                            ? JSON.parse(gekozenAntwoorden[v.id])
                            : v.opties || [];

                          const verplaats = (
                            vanIdx: number,
                            naarIdx: number,
                          ) => {
                            if (naarIdx < 0 || naarIdx >= stappen.length)
                              return;
                            const kopie = [...stappen];
                            const [item] = kopie.splice(vanIdx, 1);
                            kopie.splice(naarIdx, 0, item);
                            setGekozenAntwoorden((prev) => ({
                              ...prev,
                              [v.id]: JSON.stringify(kopie),
                            }));
                          };

                          return (
                            <div className="space-y-2">
                              <p className="text-xs font-semibold text-sky-700 mb-1">
                                Gebruik de pijltjes om de stappen van boven naar
                                onder in de juiste volgorde te zetten:
                              </p>
                              {stappen.map((stapTekst, sIdx) => (
                                <div
                                  key={`${stapTekst}-${sIdx}`}
                                  className="flex items-center justify-between gap-3 p-3 bg-stone-50 border-2 border-stone-200 rounded-2xl"
                                >
                                  <div className="flex items-center gap-3">
                                    <span className="w-7 h-7 rounded-full bg-sky-500 text-white text-xs font-extrabold flex items-center justify-center shrink-0">
                                      {sIdx + 1}
                                    </span>
                                    <span className="text-sm font-medium">
                                      {stapTekst}
                                    </span>
                                  </div>
                                  <div className="flex items-center gap-1 shrink-0">
                                    <button
                                      type="button"
                                      onClick={() => verplaats(sIdx, sIdx - 1)}
                                      disabled={sIdx === 0}
                                      className="px-2.5 py-1 rounded-lg bg-white border border-stone-300 text-xs font-bold disabled:opacity-30 hover:bg-sky-50 cursor-pointer"
                                    >
                                      ▲
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => verplaats(sIdx, sIdx + 1)}
                                      disabled={sIdx === stappen.length - 1}
                                      className="px-2.5 py-1 rounded-lg bg-white border border-stone-300 text-xs font-bold disabled:opacity-30 hover:bg-sky-50 cursor-pointer"
                                    >
                                      ▼
                                    </button>
                                  </div>
                                </div>
                              ))}
                            </div>
                          );
                        })()}

                      {/* 7. GATENTEKST MET WOORDBANK */}
                      {type === "gatentekst" &&
                        (() => {
                          const cfg = parseVraagConfig(v.juist_antwoord);
                          const gaten = cfg.gaten || [];
                          const huidigeKeuzes: string[] = gekozenAntwoorden[
                            v.id
                          ]
                            ? JSON.parse(gekozenAntwoorden[v.id])
                            : Array(gaten.length).fill("");

                          const delen = (cfg.gatenTekst || "").split(
                            /(\[\d+\])/g,
                          );

                          return (
                            <div className="p-4 bg-[#FAF6EE] border-2 border-amber-200 rounded-2xl leading-loose text-sm sm:text-base">
                              {delen.map((deel, dIdx) => {
                                const match = deel.match(/^\[(\d+)\]$/);
                                if (!match) {
                                  return <span key={dIdx}>{deel}</span>;
                                }
                                const gatIdx = Number(match[1]) - 1;
                                const gatConfig = gaten[gatIdx];
                                if (!gatConfig)
                                  return <span key={dIdx}>{deel}</span>;

                                return (
                                  <select
                                    key={dIdx}
                                    value={huidigeKeuzes[gatIdx] || ""}
                                    onChange={(e) => {
                                      const kopie = [...huidigeKeuzes];
                                      kopie[gatIdx] = e.target.value;
                                      setGekozenAntwoorden((prev) => ({
                                        ...prev,
                                        [v.id]: JSON.stringify(kopie),
                                      }));
                                    }}
                                    className="mx-1 px-2.5 py-1 font-bold text-sky-900 bg-white border-2 border-sky-400 rounded-xl focus:outline-none cursor-pointer"
                                  >
                                    <option value="">
                                      [{gatIdx + 1}] Kies...
                                    </option>
                                    {gatConfig.opties.map((opt, oIdx) => (
                                      <option key={oIdx} value={opt}>
                                        {opt}
                                      </option>
                                    ))}
                                  </select>
                                );
                              })}
                            </div>
                          );
                        })()}

                      {/* 8. BEWIJSALINEA AANDUIDEN */}
                      {type === "alinea" && (
                        <div className="flex flex-wrap gap-2">
                          {(v.opties || []).map((optie) => {
                            const actief = gekozenAntwoorden[v.id] === optie;
                            return (
                              <button
                                key={optie}
                                type="button"
                                onClick={() =>
                                  setGekozenAntwoorden((prev) => ({
                                    ...prev,
                                    [v.id]: optie,
                                  }))
                                }
                                className={`px-4 py-2.5 rounded-2xl text-sm font-extrabold border-2 transition cursor-pointer ${
                                  actief
                                    ? "bg-sky-500 text-white border-sky-700 shadow-sm"
                                    : "bg-stone-50 text-stone-700 border-stone-200 hover:border-sky-300"
                                }`}
                              >
                                {optie}
                              </button>
                            );
                          })}
                        </div>
                      )}

                      {/* 9. VRIJE OPEN VRAAG MET AI-VERBETERING */}
                      {type === "ai_open" && (
                        <div className="space-y-1.5">
                          <textarea
                            rows={3}
                            value={gekozenAntwoorden[v.id] || ""}
                            onChange={(e) =>
                              setGekozenAntwoorden((prev) => ({
                                ...prev,
                                [v.id]: e.target.value,
                              }))
                            }
                            placeholder="Formuleer je antwoord in je eigen woorden..."
                            className="w-full p-3 border-2 border-violet-200 rounded-2xl focus:outline-none focus:border-violet-500 select-text text-sm"
                          />
                          <p className="text-xs text-violet-700 font-medium">
                            ✨ Antwoord in je eigen woorden — je antwoord wordt
                            inhoudelijk nagekeken.
                          </p>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              <button
                onClick={dienIn}
                disabled={indienenBezig}
                className="w-full bg-emerald-500 hover:bg-emerald-600 disabled:opacity-60 active:translate-y-0.5 text-white font-extrabold px-6 py-4 rounded-2xl border-b-4 border-emerald-700 transition cursor-pointer"
              >
                {indienenBezig
                  ? "Even nakijken..."
                  : "Antwoorden indienen & muntjes ophalen!"}
              </button>
            </section>
          </div>
        </div>
      )}

      {/* STAP 4: RESULTAATSCHERM */}
      {stap === "resultaat" && leerling && (
        <div className="max-w-xl mx-auto bg-white p-8 rounded-3xl shadow-md border-2 border-amber-200 text-center">
          <div className="flex justify-center mb-4">
            <MascotteAvatar
              dier={leerling.mascotte_dier}
              actieveItems={leerling.actieve_items}
              grootte="groot"
            />
          </div>

          <h1 className="text-2xl font-extrabold mb-1">
            Goed gedaan, {leerling.volledige_naam}!
          </h1>
          <p className="text-xl font-extrabold text-sky-600 mb-4">
            Je behaalde {score} op {vragen.length}.
          </p>

          <div className="bg-amber-50 border-2 border-amber-300 rounded-2xl p-4 mb-5">
            <p className="text-lg font-extrabold text-amber-900">
              🪙 +{verdiendeMuntjes} muntjes verdiend!
            </p>
            <p className="text-xs text-amber-800 mt-1">
              Je hebt nu in totaal <strong>{leerling.muntjes} muntjes</strong>{" "}
              op zak.
            </p>
          </div>

          <p className="text-stone-500 text-xs mb-6">{opslagStatus}</p>

          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <button
              onClick={() => laadDashboardVoorLeerling(leerling.id)}
              className="bg-sky-500 hover:bg-sky-600 active:translate-y-0.5 text-white font-extrabold px-6 py-3 rounded-2xl border-b-4 border-sky-700 transition cursor-pointer"
            >
              ← Terug naar opdrachten
            </button>
            <button
              onClick={() => {
                laadDashboardVoorLeerling(leerling.id);
                setWinkelMelding("");
                setWinkelCategorie("Alles");
                setWinkelOpen(true);
              }}
              className="bg-amber-400 hover:bg-amber-500 active:translate-y-0.5 text-amber-950 font-extrabold px-6 py-3 rounded-2xl border-b-4 border-amber-600 transition cursor-pointer"
            >
              🛍️ Naar de winkel
            </button>
          </div>
        </div>
      )}

      {/* WINKEL-MODAL */}
      {winkelOpen && leerling && (
        <div
          onClick={() => setWinkelOpen(false)}
          className="fixed inset-0 bg-stone-900/70 flex items-center justify-center z-50 p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-[#FDF8EE] rounded-3xl max-w-2xl w-full max-h-[90vh] flex flex-col shadow-2xl border-4 border-amber-300 p-6 sm:p-7"
          >
            <div className="flex items-center justify-between border-b-2 border-amber-200/80 pb-4 mb-4 shrink-0">
              <div>
                <h2 className="text-2xl font-extrabold">🛍️ De Schatkist</h2>
                <p className="text-xs text-stone-500">
                  Kleed <strong>{leerling.mascotte_naam || "je maatje"}</strong>{" "}
                  aan en kies een mooie achtergrond
                </p>
              </div>
              <div className="flex items-center gap-3">
                <span className="bg-amber-100 border-2 border-amber-300 text-amber-900 font-extrabold text-sm px-3.5 py-1 rounded-full">
                  🪙 {leerling.muntjes}
                </span>
                <button
                  onClick={() => setWinkelOpen(false)}
                  className="text-stone-400 hover:text-stone-700 font-extrabold text-lg cursor-pointer"
                >
                  ✕
                </button>
              </div>
            </div>

            <div className="bg-white rounded-3xl p-4 border-2 border-amber-200/80 flex items-center gap-4 mb-4 shrink-0">
              <MascotteAvatar
                dier={leerling.mascotte_dier}
                actieveItems={leerling.actieve_items}
                grootte="middel"
              />
              <div>
                <p className="font-extrabold text-base">
                  {leerling.mascotte_naam}
                </p>
                <p className="text-xs text-stone-500">
                  {leerling.actieve_items.length > 0
                    ? `${leerling.actieve_items.length} ${
                        leerling.actieve_items.length === 1 ? "item" : "items"
                      } actief op je maatje`
                    : "Draagt nog geen accessoires"}
                </p>
                <p className="text-[11px] text-amber-800 mt-1 font-semibold">
                  Je kunt een achtergrond, bril, hoed en voorwerp tegelijk
                  combineren!
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-2 mb-4 shrink-0">
              {winkelCategorieen.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setWinkelCategorie(cat)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-extrabold transition cursor-pointer ${
                    winkelCategorie === cat
                      ? "bg-amber-500 text-amber-950 shadow-sm"
                      : "bg-white text-stone-700 border border-stone-200 hover:bg-amber-50"
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            <div className="overflow-y-auto pr-1 space-y-2.5 mb-4 flex-1">
              {gefilterdeWinkelItems.map((item) => {
                const isGekocht = leerling.gekochte_items.includes(item.id);
                const isActief = leerling.actieve_items.includes(item.id);
                const kanBetalen = leerling.muntjes >= item.prijs;

                return (
                  <div
                    key={item.id}
                    className={`bg-white p-3.5 rounded-2xl border-2 flex items-center justify-between gap-3 transition ${
                      isActief
                        ? "border-emerald-400 bg-emerald-50/30"
                        : "border-stone-200"
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-11 h-11 rounded-2xl bg-sky-50 border border-sky-200 flex items-center justify-center text-2xl shrink-0">
                        {item.icoon}
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <p className="font-extrabold text-sm">{item.naam}</p>
                          <span className="text-[10px] font-bold bg-stone-100 text-stone-500 px-2 py-0.5 rounded-full">
                            {item.categorie}
                          </span>
                        </div>
                        <p className="text-xs text-stone-500">
                          {item.beschrijving}
                        </p>
                      </div>
                    </div>

                    {isGekocht ? (
                      <button
                        type="button"
                        onClick={() => handleToggleItem(item.id)}
                        disabled={winkelBezig}
                        className={`text-xs font-extrabold px-4 py-2 rounded-xl border-b-4 transition cursor-pointer shrink-0 ${
                          isActief
                            ? "bg-stone-200 hover:bg-stone-300 text-stone-800 border-stone-400"
                            : "bg-emerald-500 hover:bg-emerald-600 text-white border-emerald-700"
                        }`}
                      >
                        {isActief ? "Uitdoen" : "Gebruiken"}
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleKoopItem(item.id)}
                        disabled={!kanBetalen || winkelBezig}
                        className="bg-amber-400 hover:bg-amber-500 disabled:opacity-50 text-amber-950 text-xs font-extrabold px-4 py-2 rounded-xl border-b-4 border-amber-600 transition cursor-pointer shrink-0"
                      >
                        🪙 {item.prijs}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>

            {winkelMelding && (
              <p className="text-xs font-bold text-center text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-xl p-2.5 mb-3 shrink-0">
                {winkelMelding}
              </p>
            )}

            <button
              type="button"
              onClick={() => setWinkelOpen(false)}
              className="w-full bg-stone-800 hover:bg-stone-900 text-white font-bold py-3 rounded-2xl cursor-pointer shrink-0"
            >
              Sluiten
            </button>
          </div>
        </div>
      )}

      {/* WAARSCHUWING OVERLAY BIJ TABBLAD-WISSEL */}
      {waarschuwingOpen && (
        <div className="fixed inset-0 bg-stone-900/80 flex items-center justify-center z-50 p-4">
          <div className="bg-white p-8 rounded-3xl max-w-md text-center border-t-8 border-red-500 shadow-xl">
            <h2 className="text-xl font-extrabold text-red-600 mb-2">
              ⚠️ Blijf in dit tabblad!
            </h2>
            <p className="text-stone-600 mb-4 text-sm">
              Je hebt het oefenscherm verlaten. Dit wordt geregistreerd en kost
              je de focusbonus van 10 muntjes.
            </p>
            <p className="font-extrabold mb-6">
              Aantal keer weggeklikt: {tabSwitches}
            </p>
            <button
              onClick={() => setWaarschuwingOpen(false)}
              className="bg-sky-500 hover:bg-sky-600 text-white font-extrabold px-6 py-3 rounded-2xl border-b-4 border-sky-700 cursor-pointer"
            >
              Terug naar de oefening
            </button>
          </div>
        </div>
      )}

      {/* ZWEVENDE AI LEES-ASSISTENT */}
      {stap === "oefening" && oefening?.ai_toegestaan && leerling && (
        <>
          <button
            onClick={() => setAiOpen(!aiOpen)}
            className="fixed bottom-5 right-5 bg-violet-600 hover:bg-violet-700 text-white font-extrabold pl-2 pr-4 py-1.5 rounded-full shadow-lg border-b-4 border-violet-800 flex items-center gap-2.5 cursor-pointer z-40"
          >
            <MascotteAvatar
              dier={leerling.mascotte_dier}
              actieveItems={leerling.actieve_items}
              grootte="klein"
            />
            <span className="text-sm">✨ Vraag hulp</span>
          </button>

          {aiOpen && (
            <div className="fixed bottom-24 right-5 w-80 bg-white rounded-3xl shadow-2xl border-2 border-violet-200 overflow-hidden z-40">
              <div className="bg-violet-600 text-white px-4 py-3 font-extrabold flex justify-between items-center">
                <span>✨ {leerling.mascotte_naam || "Leesmaatje"} helpt</span>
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
                  <p className="text-stone-400 italic">
                    <strong>{leerling.mascotte_naam || "Hulp"}:</strong> Even
                    nadenken...
                  </p>
                )}
              </div>

              <div className="flex border-t border-stone-200">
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
                  className="bg-violet-600 text-white px-4 text-sm font-extrabold cursor-pointer"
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
