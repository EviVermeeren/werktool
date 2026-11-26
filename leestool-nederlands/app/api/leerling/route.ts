import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { controleerWachtwoordHash } from "@/utils/wachtwoord";

function getAdminClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SECRET_KEY!,
    { auth: { persistSession: false } },
  );
}

async function haalOpdrachtenEnVoortgang(
  supabase: ReturnType<typeof getAdminClient>,
  leerlingId: string,
) {
  // 1. Zoek alle leerkrachten die aan deze leerling gekoppeld zijn
  const { data: koppelingen } = await supabase
    .from("leerkracht_leerlingen")
    .select("leerkracht_id")
    .eq("leerling_id", leerlingId);

  const leerkrachtIds = (koppelingen || []).map((k) => k.leerkracht_id);

  // 2. Haal enkel de opdrachten van die leerkrachten op (met vak & naam)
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

  const [{ data: oefeningen }, { data: resultaten }] = await Promise.all([
    oefeningenPromise,
    resultatenPromise,
  ]);

  return {
    oefeningen: oefeningen || [],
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
    );

    return NextResponse.json({
      leerling: {
        id: leerling.id,
        gebruikersnaam: leerling.gebruikersnaam,
        volledige_naam: leerling.volledige_naam,
        klas: leerling.klas,
      },
      oefeningen,
      resultaten,
    });
  }

  // 2. DASHBOARD VERNIEUWEN VOOR INGELOGDE LEERLING
  if (body.actie === "voortgang") {
    const { leerling_id } = body;
    if (!leerling_id) {
      return NextResponse.json({ error: "Geen leerling-ID." }, { status: 400 });
    }

    const { oefeningen, resultaten } = await haalOpdrachtenEnVoortgang(
      supabase,
      leerling_id,
    );
    return NextResponse.json({ oefeningen, resultaten });
  }

  // 3. RESULTAAT + INDIVIDUELE ANTWOORDEN OPSLAAN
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
      .select("id, volledige_naam, klas")
      .eq("id", leerling_id)
      .single();

    if (errL || !leerling) {
      return NextResponse.json(
        { error: "Leerlingaccount niet gevonden." },
        { status: 404 },
      );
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

    return NextResponse.json({ success: true });
  }

  return NextResponse.json({ error: "Ongeldige actie." }, { status: 400 });
}
