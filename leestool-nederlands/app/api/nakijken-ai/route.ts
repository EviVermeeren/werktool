import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      { error: "GEMINI_API_KEY ontbreekt." },
      { status: 500 },
    );
  }

  const { tekst, vraagtekst, modelAntwoord, leerlingAntwoord } =
    await req.json();

  if (!leerlingAntwoord?.trim()) {
    return NextResponse.json({
      isJuist: false,
      feedback: "Geen antwoord ingevuld.",
    });
  }

  const prompt = `Je bent een vriendelijke leerkracht Nederlands en ICT op een Vlaamse middelbare school.
Beoordeel of het antwoord van de leerling inhoudelijk juist is op basis van de leestekst en het modelantwoord.
Kleine spelfouten of andere bewoordingen zijn toegestaan zolang de kern juist en volledig genoeg is.

LEESTEKST:
${tekst}

VRAAG:
${vraagtekst}

MODELANTWOORD VAN DE LEERKRACHT:
${modelAntwoord}

ANTWOORD VAN DE LEERLING:
${leerlingAntwoord}

Antwoord UITSLUITEND met geldig JSON in dit formaat (zonder markdown-blokken):
{"isJuist": true, "feedback": "Korte feedback van 1 zin in het Nederlands."}`;

  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.1,
            responseMimeType: "application/json",
          },
        }),
      },
    );

    const data = await res.json();
    const rawTekst = data?.candidates?.[0]?.content?.parts?.[0]?.text || "{}";
    const cleanJson = rawTekst.replace(/```json|```/g, "").trim();
    const parsed = JSON.parse(cleanJson);

    return NextResponse.json({
      isJuist: Boolean(parsed.isJuist),
      feedback: typeof parsed.feedback === "string" ? parsed.feedback : "",
    });
  } catch {
    return NextResponse.json(
      {
        isJuist: false,
        feedback: "Automatische AI-beoordeling tijdelijk niet beschikbaar.",
      },
      { status: 500 },
    );
  }
}
