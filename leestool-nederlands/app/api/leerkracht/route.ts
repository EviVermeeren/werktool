import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { verifieerLeerkrachtToken } from "@/utils/wachtwoord";

function getAdminClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SECRET_KEY!,
    { auth: { persistSession: false } },
  );
}

interface VraagPayload {
  type?: "meerkeuze" | "open";
  vraagtekst: string;
  opties?: string[];
  juist_antwoord: string;
}

// GET: Haal enkel de opdrachten en resultaten van de ingelogde leerkracht op
export async function GET(req: NextRequest) {
  const leerkrachtId = verifieerLeerkrachtToken(
    req.headers.get("x-leerkracht-token"),
  );
  if (!leerkrachtId) {
    return NextResponse.json(
      { error: "Niet aangemeld als leerkracht." },
      { status: 401 },
    );
  }

  const supabase = getAdminClient();

  const [{ data: oefeningen, error: err1 }, { data: resultaten, error: err2 }] =
    await Promise.all([
      supabase
        .from("oefeningen")
        .select("*, vragen(*)")
        .eq("leerkracht_id", leerkrachtId)
        .order("aangemaakt_op", { ascending: false }),
      supabase
        .from("resultaten")
        .select("*, oefeningen!inner(titel, categorie, tekst, leerkracht_id)")
        .eq("oefeningen.leerkracht_id", leerkrachtId)
        .order("aangemaakt_op", { ascending: false }),
    ]);

  if (err1 || err2) {
    return NextResponse.json(
      {
        error:
          err1?.message || err2?.message || "Fout bij ophalen van gegevens.",
      },
      { status: 500 },
    );
  }

  return NextResponse.json({ oefeningen, resultaten });
}

// POST: Nieuwe leesoefening aanmaken op naam van deze leerkracht
export async function POST(req: NextRequest) {
  const leerkrachtId = verifieerLeerkrachtToken(
    req.headers.get("x-leerkracht-token"),
  );
  if (!leerkrachtId) {
    return NextResponse.json(
      { error: "Niet aangemeld als leerkracht." },
      { status: 401 },
    );
  }

  const body = await req.json();
  const { titel, tekst, categorie, ai_toegestaan, vragen } = body;

  if (
    !titel?.trim() ||
    !tekst?.trim() ||
    !Array.isArray(vragen) ||
    vragen.length === 0
  ) {
    return NextResponse.json(
      { error: "Vul een titel, leestekst en minstens één vraag in." },
      { status: 400 },
    );
  }

  const supabase = getAdminClient();

  const { data: nieuweOefening, error: err1 } = await supabase
    .from("oefeningen")
    .insert([
      {
        leerkracht_id: leerkrachtId,
        titel: titel.trim(),
        tekst: tekst.trim(),
        categorie: categorie || "Les",
        ai_toegestaan: Boolean(ai_toegestaan),
      },
    ])
    .select()
    .single();

  if (err1 || !nieuweOefening) {
    return NextResponse.json(
      { error: err1?.message || "Kon de opdracht niet opslaan." },
      { status: 500 },
    );
  }

  const vragenRows = (vragen as VraagPayload[]).map((v) => {
    const vraagType = v.type === "open" ? "open" : "meerkeuze";
    return {
      oefening_id: nieuweOefening.id,
      type: vraagType,
      vraagtekst: v.vraagtekst.trim(),
      opties: vraagType === "open" ? [] : (v.opties || []).map((o) => o.trim()),
      juist_antwoord: v.juist_antwoord.trim(),
    };
  });

  const { error: err2 } = await supabase.from("vragen").insert(vragenRows);

  if (err2) {
    await supabase.from("oefeningen").delete().eq("id", nieuweOefening.id);
    return NextResponse.json({ error: err2.message }, { status: 500 });
  }

  return NextResponse.json({ success: true, oefening: nieuweOefening });
}

// PUT: Eigen opdracht bijwerken
export async function PUT(req: NextRequest) {
  const leerkrachtId = verifieerLeerkrachtToken(
    req.headers.get("x-leerkracht-token"),
  );
  if (!leerkrachtId) {
    return NextResponse.json(
      { error: "Niet aangemeld als leerkracht." },
      { status: 401 },
    );
  }

  const body = await req.json();
  const { id, titel, tekst, categorie, ai_toegestaan, vragen } = body;

  if (
    !id ||
    !titel?.trim() ||
    !tekst?.trim() ||
    !Array.isArray(vragen) ||
    vragen.length === 0
  ) {
    return NextResponse.json(
      { error: "Vul een titel, leestekst en minstens één vraag in." },
      { status: 400 },
    );
  }

  const supabase = getAdminClient();

  const { error: err1 } = await supabase
    .from("oefeningen")
    .update({
      titel: titel.trim(),
      tekst: tekst.trim(),
      categorie: categorie || "Les",
      ai_toegestaan: Boolean(ai_toegestaan),
    })
    .eq("id", id)
    .eq("leerkracht_id", leerkrachtId);

  if (err1) {
    return NextResponse.json({ error: err1.message }, { status: 500 });
  }

  const { error: errDel } = await supabase
    .from("vragen")
    .delete()
    .eq("oefening_id", id);
  if (errDel) {
    return NextResponse.json({ error: errDel.message }, { status: 500 });
  }

  const vragenRows = (vragen as VraagPayload[]).map((v) => {
    const vraagType = v.type === "open" ? "open" : "meerkeuze";
    return {
      oefening_id: id,
      type: vraagType,
      vraagtekst: v.vraagtekst.trim(),
      opties: vraagType === "open" ? [] : (v.opties || []).map((o) => o.trim()),
      juist_antwoord: v.juist_antwoord.trim(),
    };
  });

  const { error: errIns } = await supabase.from("vragen").insert(vragenRows);
  if (errIns) {
    return NextResponse.json({ error: errIns.message }, { status: 500 });
  }

  return NextResponse.json({ success: true });
}

// DELETE: Eigen opdracht of een inzending op een eigen opdracht verwijderen
export async function DELETE(req: NextRequest) {
  const leerkrachtId = verifieerLeerkrachtToken(
    req.headers.get("x-leerkracht-token"),
  );
  if (!leerkrachtId) {
    return NextResponse.json(
      { error: "Niet aangemeld als leerkracht." },
      { status: 401 },
    );
  }

  const resultaatId = req.nextUrl.searchParams.get("resultaat_id");
  const opdrachtId = req.nextUrl.searchParams.get("id");
  const supabase = getAdminClient();

  if (resultaatId) {
    const { data: resItem } = await supabase
      .from("resultaten")
      .select("id, oefeningen!inner(leerkracht_id)")
      .eq("id", resultaatId)
      .eq("oefeningen.leerkracht_id", leerkrachtId)
      .single();

    if (!resItem) {
      return NextResponse.json(
        { error: "Inzending niet gevonden." },
        { status: 404 },
      );
    }

    const { error } = await supabase
      .from("resultaten")
      .delete()
      .eq("id", resultaatId);
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    return NextResponse.json({ success: true });
  }

  if (opdrachtId) {
    const { error } = await supabase
      .from("oefeningen")
      .delete()
      .eq("id", opdrachtId)
      .eq("leerkracht_id", leerkrachtId);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    return NextResponse.json({ success: true });
  }

  return NextResponse.json({ error: "Geen ID opgegeven." }, { status: 400 });
}
