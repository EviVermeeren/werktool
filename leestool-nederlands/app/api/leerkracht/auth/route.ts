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

    const vakkenLijst =
      Array.isArray(leerkracht.vakken) && leerkracht.vakken.length > 0
        ? leerkracht.vakken
        : leerkracht.vak
          ? [leerkracht.vak]
          : [];

    return NextResponse.json({
      token: maakLeerkrachtToken(leerkracht.id),
      leerkracht: {
        id: leerkracht.id,
        gebruikersnaam: leerkracht.gebruikersnaam,
        volledige_naam: leerkracht.volledige_naam,
        vakken: vakkenLijst,
        is_admin: Boolean(leerkracht.is_admin),
      },
    });
  }

  // 2. NIEUW LEERKRACHTACCOUNT REGISTREREN (met algemene schoolcode)
  if (body.actie === "registreer") {
    const {
      volledige_naam,
      gebruikersnaam,
      vak,
      vakken,
      wachtwoord,
      schoolcode,
    } = body;

    if (
      !process.env.LEERKRACHT_WACHTWOORD ||
      schoolcode !== process.env.LEERKRACHT_WACHTWOORD
    ) {
      return NextResponse.json(
        { error: "Onjuiste schoolcode. Vraag de algemene leerkrachtcode na." },
        { status: 401 },
      );
    }

    const vakkenLijst: string[] = Array.isArray(vakken)
      ? vakken.map((v: string) => v.trim()).filter(Boolean)
      : typeof vak === "string"
        ? vak
            .split(",")
            .map((v) => v.trim())
            .filter(Boolean)
        : [];

    if (
      !volledige_naam?.trim() ||
      !gebruikersnaam?.trim() ||
      vakkenLijst.length === 0 ||
      !wachtwoord?.trim()
    ) {
      return NextResponse.json(
        { error: "Vul alle velden in (minstens één vak)." },
        { status: 400 },
      );
    }

    const { count: aantalBestaande } = await supabase
      .from("leerkrachten")
      .select("id", { count: "exact", head: true });

    const isEersteAccount = (aantalBestaande ?? 0) === 0;

    const { data: nieuwAccount, error } = await supabase
      .from("leerkrachten")
      .insert([
        {
          volledige_naam: volledige_naam.trim(),
          gebruikersnaam: gebruikersnaam.trim().toLowerCase(),
          vak: vakkenLijst[0],
          vakken: vakkenLijst,
          wachtwoord_hash: hashWachtwoord(wachtwoord.trim()),
          is_admin: isEersteAccount,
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

    if (isEersteAccount) {
      await supabase
        .from("oefeningen")
        .update({ leerkracht_id: nieuwAccount.id, vak: vakkenLijst[0] })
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
        vakken: vakkenLijst,
        is_admin: Boolean(nieuwAccount.is_admin),
      },
    });
  }

  return NextResponse.json({ error: "Ongeldige actie." }, { status: 400 });
}
