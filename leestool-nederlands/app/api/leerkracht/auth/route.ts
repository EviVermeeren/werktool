import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import {
  hashWachtwoord,
  controleerWachtwoordHash,
  maakLeerkrachtToken,
} from "@/utils/wachtwoord";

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

  // 1. INLOGGEN ALS LEERKRACHT
  if (body.actie === "login") {
    const gebruikersnaam = body.gebruikersnaam?.trim().toLowerCase();
    const wachtwoord = body.wachtwoord;

    if (!gebruikersnaam || !wachtwoord) {
      return NextResponse.json(
        { error: "Vul je gebruikersnaam en wachtwoord in." },
        { status: 400 },
      );
    }

    const { data: leerkracht, error } = await supabase
      .from("leerkrachten")
      .select("*")
      .eq("gebruikersnaam", gebruikersnaam)
      .single();

    if (
      error ||
      !leerkracht ||
      !controleerWachtwoordHash(wachtwoord, leerkracht.wachtwoord_hash)
    ) {
      return NextResponse.json(
        { error: "Onjuiste gebruikersnaam of wachtwoord." },
        { status: 401 },
      );
    }

    return NextResponse.json({
      token: maakLeerkrachtToken(leerkracht.id),
      leerkracht: {
        id: leerkracht.id,
        gebruikersnaam: leerkracht.gebruikersnaam,
        volledige_naam: leerkracht.volledige_naam,
        vak: leerkracht.vak,
      },
    });
  }

  // 2. NIEUW LEERKRACHTACCOUNT REGISTREREN (met algemene schoolcode)
  if (body.actie === "registreer") {
    const { volledige_naam, gebruikersnaam, vak, wachtwoord, schoolcode } =
      body;

    if (
      !process.env.LEERKRACHT_WACHTWOORD ||
      schoolcode !== process.env.LEERKRACHT_WACHTWOORD
    ) {
      return NextResponse.json(
        { error: "Onjuiste schoolcode. Vraag de algemene leerkrachtcode na." },
        { status: 401 },
      );
    }

    if (
      !volledige_naam?.trim() ||
      !gebruikersnaam?.trim() ||
      !vak?.trim() ||
      !wachtwoord?.trim()
    ) {
      return NextResponse.json(
        { error: "Vul alle velden in." },
        { status: 400 },
      );
    }

    // Controleer of dit de allereerste leerkracht is (voor automatische migratie van bestaande data)
    const { count: aantalBestaande } = await supabase
      .from("leerkrachten")
      .select("id", { count: "exact", head: true });

    const { data: nieuwAccount, error } = await supabase
      .from("leerkrachten")
      .insert([
        {
          volledige_naam: volledige_naam.trim(),
          gebruikersnaam: gebruikersnaam.trim().toLowerCase(),
          vak: vak.trim(),
          wachtwoord_hash: hashWachtwoord(wachtwoord.trim()),
        },
      ])
      .select()
      .single();

    if (error || !nieuwAccount) {
      if (error?.code === "23505") {
        return NextResponse.json(
          { error: "Deze gebruikersnaam is al in gebruik." },
          { status: 409 },
        );
      }
      return NextResponse.json(
        { error: error?.message || "Kon account niet aanmaken." },
        { status: 500 },
      );
    }

    // Koppel bestaande opdrachten zonder eigenaar en bestaande leerlingen aan de eerste leerkracht
    if ((aantalBestaande ?? 0) === 0) {
      await supabase
        .from("oefeningen")
        .update({ leerkracht_id: nieuwAccount.id })
        .is("leerkracht_id", null);

      const { data: alleLeerlingen } = await supabase
        .from("leerlingen")
        .select("id");
      if (alleLeerlingen && alleLeerlingen.length > 0) {
        await supabase.from("leerkracht_leerlingen").upsert(
          alleLeerlingen.map((ll) => ({
            leerkracht_id: nieuwAccount.id,
            leerling_id: ll.id,
          })),
        );
      }
    }

    return NextResponse.json({
      token: maakLeerkrachtToken(nieuwAccount.id),
      leerkracht: {
        id: nieuwAccount.id,
        gebruikersnaam: nieuwAccount.gebruikersnaam,
        volledige_naam: nieuwAccount.volledige_naam,
        vak: nieuwAccount.vak,
      },
    });
  }

  return NextResponse.json({ error: "Ongeldige actie." }, { status: 400 });
}
