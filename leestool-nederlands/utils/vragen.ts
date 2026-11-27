export type VraagType =
  | "meerkeuze"
  | "open"
  | "juist_fout"
  | "meerdere"
  | "koppelen"
  | "volgorde"
  | "gatentekst"
  | "alinea"
  | "ai_open";

export interface KoppelPaar {
  links: string;
  rechts: string;
}

export interface GatItem {
  opties: string[];
  juist: string;
}

export interface VraagConfig {
  paren?: KoppelPaar[];
  volgorde?: string[];
  gatenTekst?: string;
  gaten?: GatItem[];
  aantalAlineas?: number;
  modelAntwoord?: string;
}

export const VRAAG_TYPE_LABELS: Record<VraagType, string> = {
  meerkeuze: "Meerkeuze",
  open: "Exact overtypen",
  juist_fout: "Juist / Fout / Niet in tekst",
  meerdere: "Meerdere juiste antwoorden",
  koppelen: "Koppelen (Matching)",
  volgorde: "Volgorde bepalen",
  gatentekst: "Gatentekst",
  alinea: "Bewijsalinea aanduiden",
  ai_open: "Vrije open vraag (AI-check)",
};

export function normaliseerTekst(tekst: string): string {
  return tekst
    .trim()
    .replace(/\s+/g, " ")
    .replace(/[.!?]+$/, "")
    .toLowerCase();
}

export function parseVraagConfig(juistAntwoordVeld: string): VraagConfig {
  try {
    const parsed = JSON.parse(juistAntwoordVeld);
    if (parsed && typeof parsed === "object") {
      return parsed as VraagConfig;
    }
  } catch {
    // Geen JSON-config
  }
  return {};
}

export function formatteerLeesbaarAntwoord(
  type: VraagType,
  rawAntwoord: string,
  juistAntwoordVeld?: string,
): string {
  if (!rawAntwoord) return "(Geen antwoord)";

  if (type === "meerdere") {
    try {
      const lijst = JSON.parse(rawAntwoord);
      if (Array.isArray(lijst)) return lijst.join(" • ");
    } catch {
      return rawAntwoord;
    }
  }

  if (type === "koppelen") {
    try {
      const parsed = JSON.parse(rawAntwoord);
      if (Array.isArray(parsed)) {
        return parsed
          .map((p: KoppelPaar) => `${p.links} → ${p.rechts}`)
          .join(" | ");
      }
      if (parsed && typeof parsed === "object") {
        const paren = Array.isArray(parsed.paren) ? parsed.paren : [];
        return paren
          .map((p: KoppelPaar) => `${p.links} → ${p.rechts}`)
          .join(" | ");
      }
    } catch {
      return rawAntwoord;
    }
  }

  if (type === "volgorde") {
    try {
      const parsed = JSON.parse(rawAntwoord);
      if (Array.isArray(parsed)) {
        return parsed.map((stap, i) => `${i + 1}. ${stap}`).join(" → ");
      }
      if (parsed && Array.isArray(parsed.volgorde)) {
        return parsed.volgorde
          .map((stap: string, i: number) => `${i + 1}. ${stap}`)
          .join(" → ");
      }
    } catch {
      return rawAntwoord;
    }
  }

  if (type === "gatentekst") {
    try {
      const parsed = JSON.parse(rawAntwoord);
      if (Array.isArray(parsed)) {
        return parsed.map((woord, i) => `Gat ${i + 1}: ${woord}`).join(" • ");
      }
      if (parsed && Array.isArray(parsed.gaten)) {
        return parsed.gaten
          .map((g: GatItem, i: number) => `Gat ${i + 1}: ${g.juist}`)
          .join(" • ");
      }
    } catch {
      return rawAntwoord;
    }
  }

  if (type === "ai_open" && juistAntwoordVeld) {
    const cfg = parseVraagConfig(juistAntwoordVeld);
    if (cfg.modelAntwoord && rawAntwoord === juistAntwoordVeld) {
      return cfg.modelAntwoord;
    }
  }

  return rawAntwoord;
}

export function controleerAutomatischAntwoord(
  type: VraagType,
  leerlingRaw: string,
  juistRaw: string,
): { isJuist: boolean; leesbaarLeerling: string; leesbaarJuist: string } {
  const leesbaarJuist = formatteerLeesbaarAntwoord(type, juistRaw, juistRaw);
  const leesbaarLeerling = formatteerLeesbaarAntwoord(type, leerlingRaw);

  if (type === "open") {
    return {
      isJuist: normaliseerTekst(leerlingRaw) === normaliseerTekst(juistRaw),
      leesbaarLeerling,
      leesbaarJuist,
    };
  }

  if (type === "meerdere") {
    try {
      const gekozen: string[] = JSON.parse(leerlingRaw);
      const juist: string[] = JSON.parse(juistRaw);
      const setA = new Set(gekozen.map((s) => s.trim()));
      const setB = new Set(juist.map((s) => s.trim()));
      const gelijk =
        setA.size === setB.size && [...setB].every((item) => setA.has(item));
      return { isJuist: gelijk, leesbaarLeerling, leesbaarJuist };
    } catch {
      return { isJuist: false, leesbaarLeerling, leesbaarJuist };
    }
  }

  if (type === "koppelen") {
    try {
      const gekozen: KoppelPaar[] = JSON.parse(leerlingRaw);
      const config = parseVraagConfig(juistRaw);
      const juisteParen = config.paren || [];
      const gelijk =
        juisteParen.length > 0 &&
        juisteParen.every((jp) =>
          gekozen.some(
            (gp) => gp.links === jp.links && gp.rechts === jp.rechts,
          ),
        );
      return { isJuist: gelijk, leesbaarLeerling, leesbaarJuist };
    } catch {
      return { isJuist: false, leesbaarLeerling, leesbaarJuist };
    }
  }

  if (type === "volgorde") {
    try {
      const gekozen: string[] = JSON.parse(leerlingRaw);
      const config = parseVraagConfig(juistRaw);
      const juisteVolgorde = config.volgorde || [];
      const gelijk =
        juisteVolgorde.length > 0 &&
        gekozen.length === juisteVolgorde.length &&
        juisteVolgorde.every((stap, i) => gekozen[i] === stap);
      return { isJuist: gelijk, leesbaarLeerling, leesbaarJuist };
    } catch {
      return { isJuist: false, leesbaarLeerling, leesbaarJuist };
    }
  }

  if (type === "gatentekst") {
    try {
      const gekozen: string[] = JSON.parse(leerlingRaw);
      const config = parseVraagConfig(juistRaw);
      const gaten = config.gaten || [];
      const gelijk =
        gaten.length > 0 &&
        gekozen.length === gaten.length &&
        gaten.every((g, i) => gekozen[i] === g.juist);
      return { isJuist: gelijk, leesbaarLeerling, leesbaarJuist };
    } catch {
      return { isJuist: false, leesbaarLeerling, leesbaarJuist };
    }
  }

  // Standaard voor meerkeuze, juist_fout en alinea
  return {
    isJuist: leerlingRaw.trim() === juistRaw.trim(),
    leesbaarLeerling,
    leesbaarJuist,
  };
}
