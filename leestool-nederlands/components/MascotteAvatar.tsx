import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { controleerWachtwoordHash } from "@/utils/wachtwoord";

const WINKEL_PRIJZEN: Record<string, number> = {
  // Brillen & Hoeden
  leesbril: 20,
  zonnebril: 25,
  headset: 40,
  tovenaarshoed: 45,
  kroon: 60,
  // Spulletjes voor erbij
  plantje: 15,
  boek: 20,
  boba: 30,
  controller: 35,
  // Achtergronden
  bg_strand: 30,
  bg_bos: 35,
  bg_bib: 40,
  bg_ruimte: 50,
};

const BRIL_ITEMS = ["zonnebril", "leesbril"];
const HOED_ITEMS = ["kroon", "tovenaarshoed", "headset"];
const VOORWERP_ITEMS = ["boek", "controller", "boba", "plantje"];

function berekenNieuweActieveItems(
  huidigeActieve: string[],
  itemId: string,
  forceerAan: boolean,
): string[] {
  const isAlActief = huidigeActieve.includes(itemId);
  if (!forceerAan && isAlActief) {
    return huidigeActieve.filter((id) => id !== itemId);
  }

  let gefilterd = [...huidigeActieve];

  if (itemId.startsWith("bg_")) {
    gefilterd = gefilterd.filter((id) => !id.startsWith("bg_"));
  } else if (BRIL_ITEMS.includes(itemId)) {
    gefilterd = gefilterd.filter((id) => !BRIL_ITEMS.includes(id));
  } else if (HOED_ITEMS.includes(itemId)) {
    gefilterd = gefilterd.filter((id) => !HOED_ITEMS.includes(id));
  } else if (VOORWERP_ITEMS.includes(itemId)) {
    gefilterd = gefilterd.filter((id) => !VOORWERP_ITEMS.includes(id));
  }

  return gefilterd.includes(itemId) ? gefilterd : [...gefilterd, itemId];
}

function getAdminClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SECRET_KEY!,
    { auth: { persistSession: false } },
  );
}

function formateerLeerlingProfiel(leerling: Record<string, unknown>) {
  return {
    id: leerling.id,
    gebruikersnaam: leerling.gebruikersnaam,
    volledige_naam: leerling.volledige_naam,
    klas: leerling.klas,
    muntjes: typeof leerling.muntjes === "number" ? leerling.muntjes : 0,
    mascotte_dier: (leerling.mascotte_dier as string) || null,
    mascotte_naam: (leerling.mascotte_naam as string) || "",
    gekochte_items: Array.isArray(leerling.gekochte_items)
      ? leerling.gekochte_items
      : [],
    actieve_items: Array.isArray(leerling.actieve_items)
      ? leerling.actieve_items
      : [],
  };
}

function isOefeningVoorLeerling(
  doelgroepen: unknown,
  leerlingKlas: string,
): boolean {
  if (!Array.isArray(doelgroepen) || doelgroepen.length === 0) {
    return true;
  }

  const propereKlas = (leerlingKlas || "").trim().toLowerCase();
  const jaarMatch = propereKlas.match(/^(\d+)/);
  const leerlingJaar = jaarMatch ? jaarMatch[1] : null;

  return doelgroepen.some((doel) => {
    if (typeof doel !== "string") return false;
    if (doel.startsWith("klas:")) {
      return doel.slice(5).trim().toLowerCase() === propereKlas;
    }
    if (doel.startsWith("jaar:")) {
      return leerlingJaar !== null && doel.slice(5).trim() === leerlingJaar;
    }
    return false;
  });
}

async function haalOpdrachtenEnVoortgang(
  supabase: ReturnType<typeof getAdminClient>,
  leerlingId: string,
  leerlingKlas: string,
) {
  const { data: koppelingen } = await supabase
    .from("leerkracht_leerlingen")
    .select("leerkracht_id")
    .eq("leerling_id", leerlingId);

  const leerkrachtIds = (koppelingen || []).map((k) => k.leerkracht_id);

  const oefeningenPromise =
    leerkrachtIds.length > 0
      ? supabase
          .from("oefeningen")
          .select("*, leerkrachten(id, volledige_naam, vak)")
          .in("leerkracht_id", leerkrachtIds)
          .order("aangemaakt_op", { ascending: false })
      : Promise.resolve({ data: [] });

  const resultatenPromise = supabase
    .from("resultaten")
    .select("oefening_id, score, totaal")
    .eq("leerling_id", leerlingId);

  const [{ data: alleOefeningen }, { data: resultaten }] = await Promise.all([
    oefeningenPromise,
    resultatenPromise,
  ]);

  const gefilterdeOefeningen = (alleOefeningen || []).filter((o) =>
    isOefeningVoorLeerling(o.doelgroepen, leerlingKlas),
  );

  return {
    oefeningen: gefilterdeOefeningen,
    resultaten: resultaten || [],
  };
}

export async function POST(req: NextRequest) {
  const body = await req.json();
  const supabase = getAdminClient();

  // 1. INLOGGEN ALS LEERLING
  if (body.actie === "login") {
    const gebruikersnaam = body.gebruikersnaam?.trim().toLowerCase();
    const wachtwoord = body.wachtwoord;

    if (!gebruikersnaam || !wachtwoord) {
      return NextResponse.json(
        { error: "Vul je gebruikersnaam en wachtwoord in." },
        { status: 400 },
      );
    }

    const { data: leerling, error } = await supabase
      .from("leerlingen")
      .select("*")
      .eq("gebruikersnaam", gebruikersnaam)
      .single();

    if (
      error ||
      !leerling ||
      !controleerWachtwoordHash(wachtwoord, leerling.wachtwoord_hash)
    ) {
      return NextResponse.json(
        { error: "Onjuiste gebruikersnaam of wachtwoord." },
        { status: 401 },
      );
    }

    const { oefeningen, resultaten } = await haalOpdrachtenEnVoortgang(
      supabase,
      leerling.id,
      leerling.klas || "",
    );

    return NextResponse.json({
      leerling: formateerLeerlingProfiel(leerling),
      oefeningen,
      resultaten,
    });
  }

  // 2. DASHBOARD & MUNTJES VERNIEUWEN VOOR INGELOGDE LEERLING
  if (body.actie === "voortgang") {
    const { leerling_id } = body;
    if (!leerling_id) {
      return NextResponse.json({ error: "Geen leerling-ID." }, { status: 400 });
    }

    const { data: leerling } = await supabase
      .from("leerlingen")
      .select("*")
      .eq("id", leerling_id)
      .single();

    const { oefeningen, resultaten } = await haalOpdrachtenEnVoortgang(
      supabase,
      leerling_id,
      leerling?.klas || "",
    );

    return NextResponse.json({
      leerling: leerling ? formateerLeerlingProfiel(leerling) : null,
      oefeningen,
      resultaten,
    });
  }

  // 3. STARTER-MASCOTTE KIEZEN
  if (body.actie === "kies_mascotte") {
    const { leerling_id, mascotte_dier, mascotte_naam } = body;
    const geldigeDieren = ["hamster", "vos", "uil", "kat", "panda", "kikker"];

    if (
      !leerling_id ||
      !geldigeDieren.includes(mascotte_dier) ||
      !mascotte_naam?.trim()
    ) {
      return NextResponse.json(
        { error: "Kies een diertje en geef het een leuke naam." },
        { status: 400 },
      );
    }

    const { data: bijgewerkt, error } = await supabase
      .from("leerlingen")
      .update({
        mascotte_dier,
        mascotte_naam: mascotte_naam.trim().slice(0, 24),
      })
      .eq("id", leerling_id)
      .select("*")
      .single();

    if (error || !bijgewerkt) {
      return NextResponse.json(
        { error: "Kon mascotte niet opslaan." },
        { status: 500 },
      );
    }

    return NextResponse.json({
      leerling: formateerLeerlingProfiel(bijgewerkt),
    });
  }

  // 4. ITEM KOPEN IN DE WINKEL
  if (body.actie === "koop_item") {
    const { leerling_id, item_id } = body;
    const prijs = WINKEL_PRIJZEN[item_id];

    if (!leerling_id || prijs === undefined) {
      return NextResponse.json(
        { error: "Ongeldig winkelitem." },
        { status: 400 },
      );
    }

    const { data: leerling, error: errL } = await supabase
      .from("leerlingen")
      .select("*")
      .eq("id", leerling_id)
      .single();

    if (errL || !leerling) {
      return NextResponse.json(
        { error: "Leerling niet gevonden." },
        { status: 404 },
      );
    }

    const huidigeMuntjes =
      typeof leerling.muntjes === "number" ? leerling.muntjes : 0;
    const gekochte: string[] = Array.isArray(leerling.gekochte_items)
      ? leerling.gekochte_items
      : [];
    const actieve: string[] = Array.isArray(leerling.actieve_items)
      ? leerling.actieve_items
      : [];

    if (gekochte.includes(item_id)) {
      return NextResponse.json(
        { error: "Je hebt dit item al gekocht!" },
        { status: 400 },
      );
    }

    if (huidigeMuntjes < prijs) {
      return NextResponse.json(
        { error: `Je hebt nog ${prijs - huidigeMuntjes} muntjes extra nodig.` },
        { status: 400 },
      );
    }

    const nieuweGekochte = [...gekochte, item_id];
    const nieuweActieve = berekenNieuweActieveItems(actieve, item_id, true);
    const nieuweMuntjes = huidigeMuntjes - prijs;

    const { data: bijgewerkt, error: errUpd } = await supabase
      .from("leerlingen")
      .update({
        muntjes: nieuweMuntjes,
        gekochte_items: nieuweGekochte,
        actieve_items: nieuweActieve,
      })
      .eq("id", leerling_id)
      .select("*")
      .single();

    if (errUpd || !bijgewerkt) {
      return NextResponse.json({ error: "Aankoop mislukt." }, { status: 500 });
    }

    return NextResponse.json({
      leerling: formateerLeerlingProfiel(bijgewerkt),
    });
  }

  // 5. GEKOCHT ITEM AAN- OF UITZETTEN
  if (body.actie === "toggle_item") {
    const { leerling_id, item_id } = body;

    const { data: leerling, error: errL } = await supabase
      .from("leerlingen")
      .select("*")
      .eq("id", leerling_id)
      .single();

    if (errL || !leerling) {
      return NextResponse.json(
        { error: "Leerling niet gevonden." },
        { status: 404 },
      );
    }

    const gekochte: string[] = Array.isArray(leerling.gekochte_items)
      ? leerling.gekochte_items
      : [];
    if (!gekochte.includes(item_id)) {
      return NextResponse.json(
        { error: "Je bezit dit item nog niet." },
        { status: 400 },
      );
    }

    const actieve: string[] = Array.isArray(leerling.actieve_items)
      ? leerling.actieve_items
      : [];
    const nieuweActieve = berekenNieuweActieveItems(actieve, item_id, false);

    const { data: bijgewerkt, error: errUpd } = await supabase
      .from("leerlingen")
      .update({ actieve_items: nieuweActieve })
      .eq("id", leerling_id)
      .select("*")
      .single();

    if (errUpd || !bijgewerkt) {
      return NextResponse.json(
        { error: "Kon outfit niet aanpassen." },
        { status: 500 },
      );
    }

    return NextResponse.json({
      leerling: formateerLeerlingProfiel(bijgewerkt),
    });
  }

  // 6. RESULTAAT OPSLAAN + MUNTJES BEREKENEN
  if (body.actie === "opslaan") {
    const {
      leerling_id,
      oefening_id,
      score,
      totaal,
      tab_switches,
      antwoorden,
    } = body;

    const { data: leerling, error: errL } = await supabase
      .from("leerlingen")
      .select("*")
      .eq("id", leerling_id)
      .single();

    if (errL || !leerling) {
      return NextResponse.json(
        { error: "Leerlingaccount niet gevonden." },
        { status: 404 },
      );
    }

    const { data: eerderePogingen } = await supabase
      .from("resultaten")
      .select("score")
      .eq("leerling_id", leerling_id)
      .eq("oefening_id", oefening_id);

    let verdiendeMuntjes = 0;
    if (!eerderePogingen || eerderePogingen.length === 0) {
      const focusBonus = tab_switches === 0 ? 10 : 0;
      verdiendeMuntjes = 15 + score * 5 + focusBonus;
    } else {
      const vorigeBeste = Math.max(...eerderePogingen.map((p) => p.score));
      if (score > vorigeBeste) {
        verdiendeMuntjes = (score - vorigeBeste) * 5;
      }
    }

    const { error: errIns } = await supabase.from("resultaten").insert([
      {
        leerling_id: leerling.id,
        leerling_naam: leerling.volledige_naam,
        klas: leerling.klas,
        oefening_id,
        score,
        totaal,
        tab_switches,
        antwoorden: Array.isArray(antwoorden) ? antwoorden : [],
      },
    ]);

    if (errIns) {
      return NextResponse.json({ error: errIns.message }, { status: 500 });
    }

    const huidigeMuntjes =
      typeof leerling.muntjes === "number" ? leerling.muntjes : 0;
    const nieuweMuntjes = huidigeMuntjes + verdiendeMuntjes;

    const { data: bijgewerkt } = await supabase
      .from("leerlingen")
      .update({ muntjes: nieuweMuntjes })
      .eq("id", leerling.id)
      .select("*")
      .single();

    return NextResponse.json({
      success: true,
      verdiende_muntjes: verdiendeMuntjes,
      leerling: bijgewerkt
        ? formateerLeerlingProfiel(bijgewerkt)
        : formateerLeerlingProfiel(leerling),
    });
  }

  return NextResponse.json({ error: "Ongeldige actie." }, { status: 400 });
}
