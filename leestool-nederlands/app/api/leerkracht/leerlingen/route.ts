import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { hashWachtwoord } from "@/utils/wachtwoord";

function getAdminClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SECRET_KEY!,
    { auth: { persistSession: false } },
  );
}

function controleerWachtwoord(req: NextRequest) {
  const ingevoerd = req.headers.get("x-leerkracht-wachtwoord");
  const verwacht = process.env.LEERKRACHT_WACHTWOORD;
  return Boolean(verwacht && ingevoerd === verwacht);
}

// GET: Alle leerlingen ophalen
export async function GET(req: NextRequest) {
  if (!controleerWachtwoord(req)) {
    return NextResponse.json(
      { error: "Onjuist leerkrachtwachtwoord." },
      { status: 401 },
    );
  }

  const supabase = getAdminClient();
  const { data, error } = await supabase
    .from("leerlingen")
    .select("id, gebruikersnaam, volledige_naam, klas, aangemaakt_op")
    .order("klas", { ascending: true })
    .order("volledige_naam", { ascending: true });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ leerlingen: data });
}

// POST: Nieuw leerlingaccount aanmaken
export async function POST(req: NextRequest) {
  if (!controleerWachtwoord(req)) {
    return NextResponse.json(
      { error: "Onjuist leerkrachtwachtwoord." },
      { status: 401 },
    );
  }

  const { volledige_naam, gebruikersnaam, klas, wachtwoord } = await req.json();

  if (
    !volledige_naam?.trim() ||
    !gebruikersnaam?.trim() ||
    !klas?.trim() ||
    !wachtwoord?.trim()
  ) {
    return NextResponse.json({ error: "Vul alle velden in." }, { status: 400 });
  }

  const supabase = getAdminClient();
  const { error } = await supabase.from("leerlingen").insert([
    {
      volledige_naam: volledige_naam.trim(),
      gebruikersnaam: gebruikersnaam.trim().toLowerCase(),
      klas: klas.trim(),
      wachtwoord_hash: hashWachtwoord(wachtwoord.trim()),
    },
  ]);

  if (error) {
    if (error.code === "23505") {
      return NextResponse.json(
        { error: "Deze gebruikersnaam bestaat al. Kies een andere." },
        { status: 409 },
      );
    }
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ success: true });
}

// PUT: Wachtwoord van een leerling wijzigen
export async function PUT(req: NextRequest) {
  if (!controleerWachtwoord(req)) {
    return NextResponse.json(
      { error: "Onjuist leerkrachtwachtwoord." },
      { status: 401 },
    );
  }

  const { id, nieuw_wachtwoord } = await req.json();
  if (!id || !nieuw_wachtwoord?.trim()) {
    return NextResponse.json(
      { error: "Geef een nieuw wachtwoord op." },
      { status: 400 },
    );
  }

  const supabase = getAdminClient();
  const { error } = await supabase
    .from("leerlingen")
    .update({ wachtwoord_hash: hashWachtwoord(nieuw_wachtwoord.trim()) })
    .eq("id", id);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ success: true });
}

// DELETE: Leerlingaccount verwijderen
export async function DELETE(req: NextRequest) {
  if (!controleerWachtwoord(req)) {
    return NextResponse.json(
      { error: "Onjuist leerkrachtwachtwoord." },
      { status: 401 },
    );
  }

  const id = req.nextUrl.searchParams.get("id");
  if (!id) {
    return NextResponse.json(
      { error: "Geen leerling-ID opgegeven." },
      { status: 400 },
    );
  }

  const supabase = getAdminClient();
  const { error } = await supabase.from("leerlingen").delete().eq("id", id);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ success: true });
}
