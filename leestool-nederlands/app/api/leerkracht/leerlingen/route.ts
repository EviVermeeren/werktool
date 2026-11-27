import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { hashWachtwoord, verifieerLeerkrachtToken } from "@/utils/wachtwoord";

function getAdminClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SECRET_KEY!,
    { auth: { persistSession: false } },
  );
}

async function isBeheerder(
  supabase: ReturnType<typeof getAdminClient>,
  leerkrachtId: string,
): Promise<boolean> {
  const { data } = await supabase
    .from("leerkrachten")
    .select("is_admin")
    .eq("id", leerkrachtId)
    .single();
  return Boolean(data?.is_admin);
}

function maakGebruikersnaam(naam: string): string {
  return naam
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, ".");
}

interface BulkLeerlingInput {
  volledige_naam: string;
  gebruikersnaam?: string;
  klas: string;
  wachtwoord: string;
}

// GET: Haal gekoppelde leerlingen én overige schoolklassen/leerlingen op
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

  const [{ data: koppelingen }, { data: alleLeerlingen, error }] =
    await Promise.all([
      supabase
        .from("leerkracht_leerlingen")
        .select("leerling_id")
        .eq("leerkracht_id", leerkrachtId),
      supabase
        .from("leerlingen")
        .select("id, gebruikersnaam, volledige_naam, klas, aangemaakt_op")
        .order("klas", { ascending: true })
        .order("volledige_naam", { ascending: true }),
    ]);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const gekoppeldeIds = new Set((koppelingen || []).map((k) => k.leerling_id));
  const mijnLeerlingen = (alleLeerlingen || []).filter((l) =>
    gekoppeldeIds.has(l.id),
  );
  const overigeLeerlingen = (alleLeerlingen || []).filter(
    (l) => !gekoppeldeIds.has(l.id),
  );

  return NextResponse.json({ mijnLeerlingen, overigeLeerlingen });
}

// POST: Bestaande klas koppelen (alle leerkrachten) OF accounts aanmaken/importeren (enkel beheerder)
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
  const supabase = getAdminClient();

  // Optie 1: Bestaande klasgroep in één keer koppelen (toegestaan voor alle collega's)
  if (body.actie === "koppel_klas") {
    const klas = body.klas?.trim();
    if (!klas) {
      return NextResponse.json(
        { error: "Kies een geldige klas." },
        { status: 400 },
      );
    }

    const { data: klasLeerlingen, error: errK } = await supabase
      .from("leerlingen")
      .select("id")
      .eq("klas", klas);

    if (errK || !klasLeerlingen || klasLeerlingen.length === 0) {
      return NextResponse.json(
        { error: "Geen leerlingen gevonden in die klas." },
        { status: 404 },
      );
    }

    const { error: errUpsert } = await supabase
      .from("leerkracht_leerlingen")
      .upsert(
        klasLeerlingen.map((ll) => ({
          leerkracht_id: leerkrachtId,
          leerling_id: ll.id,
        })),
      );

    if (errUpsert) {
      return NextResponse.json({ error: errUpsert.message }, { status: 500 });
    }

    return NextResponse.json({ success: true, aantal: klasLeerlingen.length });
  }

  // Optie 2: Eén bestaande leerling koppelen (toegestaan voor alle collega's)
  if (body.actie === "koppel_leerling") {
    const { leerling_id } = body;
    if (!leerling_id) {
      return NextResponse.json(
        { error: "Geen leerling gekozen." },
        { status: 400 },
      );
    }

    const { error } = await supabase.from("leerkracht_leerlingen").upsert([
      {
        leerkracht_id: leerkrachtId,
        leerling_id,
      },
    ]);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  }

  // Vanaf hier: ENKEL VOOR SUPERACCOUNT (BEHEERDER)
  if (!(await isBeheerder(supabase, leerkrachtId))) {
    return NextResponse.json(
      {
        error:
          "Enkel het beheerdersaccount mag nieuwe leerlingaccounts aanmaken of importeren.",
      },
      { status: 403 },
    );
  }

  // Optie 3: CSV / Excel bulk-import
  if (body.actie === "bulk_import") {
    const invoerLijst: BulkLeerlingInput[] = Array.isArray(body.leerlingen)
      ? body.leerlingen
      : [];
    if (invoerLijst.length === 0) {
      return NextResponse.json(
        { error: "Geen geldige leerlingregels ontvangen." },
        { status: 400 },
      );
    }

    const { data: bestaandeLeerlingen, error: errFetch } = await supabase
      .from("leerlingen")
      .select("id, gebruikersnaam, volledige_naam, klas");

    if (errFetch) {
      return NextResponse.json({ error: errFetch.message }, { status: 500 });
    }

    const bestaandeMap = new Map(
      (bestaandeLeerlingen || []).map((l) => [
        l.gebruikersnaam.toLowerCase(),
        l,
      ]),
    );

    const nieuwToeTeVoegen: {
      volledige_naam: string;
      gebruikersnaam: string;
      klas: string;
      wachtwoord_hash: string;
    }[] = [];
    const teKoppelenIds = new Set<string>();
    const nieuweGebruikersnamenInBatch = new Set<string>();

    for (const rij of invoerLijst) {
      const naam = rij.volledige_naam?.trim();
      const klas = rij.klas?.trim();
      const wachtwoord = rij.wachtwoord?.trim();
      if (!naam || !klas || !wachtwoord) continue;

      let gebruikersnaam = (
        rij.gebruikersnaam?.trim() || maakGebruikersnaam(naam)
      ).toLowerCase();
      if (!gebruikersnaam) continue;

      const bestaande = bestaandeMap.get(gebruikersnaam);
      if (bestaande) {
        teKoppelenIds.add(bestaande.id);
        if (bestaande.klas !== klas) {
          await supabase
            .from("leerlingen")
            .update({ klas })
            .eq("id", bestaande.id);
        }
        continue;
      }

      if (nieuweGebruikersnamenInBatch.has(gebruikersnaam)) {
        gebruikersnaam = `${gebruikersnaam}.${klas.toLowerCase().replace(/[^a-z0-9]/g, "")}`;
      }
      nieuweGebruikersnamenInBatch.add(gebruikersnaam);

      nieuwToeTeVoegen.push({
        volledige_naam: naam,
        gebruikersnaam,
        klas,
        wachtwoord_hash: hashWachtwoord(wachtwoord),
      });
    }

    if (nieuwToeTeVoegen.length > 0) {
      const { data: aangemaakt, error: errIns } = await supabase
        .from("leerlingen")
        .insert(nieuwToeTeVoegen)
        .select("id");

      if (errIns) {
        return NextResponse.json({ error: errIns.message }, { status: 500 });
      }

      for (const l of aangemaakt || []) {
        teKoppelenIds.add(l.id);
      }
    }

    if (teKoppelenIds.size > 0) {
      const koppelingen = Array.from(teKoppelenIds).map((leerling_id) => ({
        leerkracht_id: leerkrachtId,
        leerling_id,
      }));
      const { error: errUpsert } = await supabase
        .from("leerkracht_leerlingen")
        .upsert(koppelingen);

      if (errUpsert) {
        return NextResponse.json({ error: errUpsert.message }, { status: 500 });
      }
    }

    return NextResponse.json({
      success: true,
      nieuwAantal: nieuwToeTeVoegen.length,
      gekoppeldAantal: teKoppelenIds.size,
    });
  }

  // Optie 4: Eén nieuw leerlingaccount aanmaken
  const { volledige_naam, gebruikersnaam, klas, wachtwoord } = body;

  if (
    !volledige_naam?.trim() ||
    !gebruikersnaam?.trim() ||
    !klas?.trim() ||
    !wachtwoord?.trim()
  ) {
    return NextResponse.json({ error: "Vul alle velden in." }, { status: 400 });
  }

  const { data: nieuweLeerling, error } = await supabase
    .from("leerlingen")
    .insert([
      {
        volledige_naam: volledige_naam.trim(),
        gebruikersnaam: gebruikersnaam.trim().toLowerCase(),
        klas: klas.trim(),
        wachtwoord_hash: hashWachtwoord(wachtwoord.trim()),
      },
    ])
    .select("id")
    .single();

  if (error || !nieuweLeerling) {
    if (error?.code === "23505") {
      return NextResponse.json(
        { error: "Deze gebruikersnaam bestaat al op school." },
        { status: 409 },
      );
    }
    return NextResponse.json(
      { error: error?.message || "Kon account niet aanmaken." },
      { status: 500 },
    );
  }

  await supabase.from("leerkracht_leerlingen").insert([
    {
      leerkracht_id: leerkrachtId,
      leerling_id: nieuweLeerling.id,
    },
  ]);

  return NextResponse.json({ success: true });
}

// PUT: Wachtwoord van een leerling wijzigen (enkel beheerder)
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

  const supabase = getAdminClient();
  if (!(await isBeheerder(supabase, leerkrachtId))) {
    return NextResponse.json(
      { error: "Enkel het beheerdersaccount mag wachtwoorden wijzigen." },
      { status: 403 },
    );
  }

  const { id, nieuw_wachtwoord } = await req.json();
  if (!id || !nieuw_wachtwoord?.trim()) {
    return NextResponse.json(
      { error: "Geef een nieuw wachtwoord op." },
      { status: 400 },
    );
  }

  const { error } = await supabase
    .from("leerlingen")
    .update({ wachtwoord_hash: hashWachtwoord(nieuw_wachtwoord.trim()) })
    .eq("id", id);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ success: true });
}

// DELETE: Leerling ontkoppelen van deze leerkracht OF definitief verwijderen (enkel beheerder)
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

  const id = req.nextUrl.searchParams.get("id");
  const definitief = req.nextUrl.searchParams.get("definitief") === "true";
  if (!id) {
    return NextResponse.json(
      { error: "Geen leerling-ID opgegeven." },
      { status: 400 },
    );
  }

  const supabase = getAdminClient();

  if (definitief) {
    if (!(await isBeheerder(supabase, leerkrachtId))) {
      return NextResponse.json(
        {
          error:
            "Enkel het beheerdersaccount mag leerlingaccounts definitief verwijderen.",
        },
        { status: 403 },
      );
    }

    const { error } = await supabase.from("leerlingen").delete().eq("id", id);
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    return NextResponse.json({ success: true });
  }

  // Normaal ontkoppelen: haal de leerling enkel weg uit de groep van deze leerkracht
  const { error } = await supabase
    .from("leerkracht_leerlingen")
    .delete()
    .eq("leerkracht_id", leerkrachtId)
    .eq("leerling_id", id);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ success: true });
}
