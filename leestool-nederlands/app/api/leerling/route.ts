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

    const { data: resultaten } = await supabase
      .from("resultaten")
      .select("oefening_id, score, totaal")
      .eq("leerling_id", leerling.id);

    return NextResponse.json({
      leerling: {
        id: leerling.id,
        gebruikersnaam: leerling.gebruikersnaam,
        volledige_naam: leerling.volledige_naam,
        klas: leerling.klas,
      },
      resultaten: resultaten || [],
    });
  }

  // 2. VOORTGANG VERNIEUWEN VOOR INGELOGDE LEERLING
  if (body.actie === "voortgang") {
    const { leerling_id } = body;
    if (!leerling_id) {
      return NextResponse.json({ error: "Geen leerling-ID." }, { status: 400 });
    }

    const { data: resultaten } = await supabase
      .from("resultaten")
      .select("oefening_id, score, totaal")
      .eq("leerling_id", leerling_id);

    return NextResponse.json({ resultaten: resultaten || [] });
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
