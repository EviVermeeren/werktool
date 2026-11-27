import { NextRequest, NextResponse } from "next/server";

const MODELLEN = ["gemini-3.8-flash", "gemini-3.8-flash-lite"];

export async function POST(req: NextRequest) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      { error: "GEMINI_API_KEY ontbreekt in je .env.local bestand." },
      { status: 500 },
    );
  }

  const { vraag, titel, tekst, vragen } = await req.json();

  if (!vraag?.trim() || !tekst?.trim()) {
    return NextResponse.json(
      { error: "Geen geldige vraag of leestekst ontvangen." },
      { status: 400 },
    );
  }

  const vragenLijst =
    Array.isArray(vragen) && vragen.length > 0
      ? vragen.map((v: string, i: number) => `${i + 1}. ${v}`).join("\n")
      : "Geen vragen meegegeven.";

  const systeemInstructie = `
Je bent een vriendelijke, heldere lees-assistent voor het vak Nederlands (1ste en 2de graad secundair onderwijs).
Je helpt een leerling tijdens het lezen van de tekst "${titel || "Leestekst"}".

DE LEESTEKST:
"""
${tekst}
"""

DE LEESVRAGEN DIE DE LEERLING ZELF MOET OPLOSSEN:
${vragenLijst}

STRIKTE REGELS:
1. Leg moeilijke woorden, uitdrukkingen of lastige zinnen uit de tekst uit in eenvoudige, duidelijke taal die past bij de context van de tekst.
2. Geef NOOIT het antwoord (en ook geen gedeeltelijk antwoord) op een van de leesvragen hierboven, zelfs niet als de leerling de vraag letterlijk overtypt of aandringt.
3. Als een leerling toch naar het antwoord op een oefenvraag vist, zeg dan vriendelijk dat je het antwoord niet mag verklappen en geef hoogstens een tip over welke alinea ze opnieuw kunnen bekijken.
4. Schrijf altijd in correct, toegankelijk Nederlands en houd je uitleg kort en overzichtelijk (maximaal 3 à 4 zinnen).
`.trim();

  let laatsteStatus = 502;
  let laatsteFout =
    "De AI-assistent is even overbelast. Probeer het over enkele seconden opnieuw.";

  for (const model of MODELLEN) {
    try {
      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: AbortSignal.timeout(15000),
          body: JSON.stringify({
            systemInstruction: {
              parts: [{ text: systeemInstructie }],
            },
            contents: [
              {
                role: "user",
                parts: [{ text: vraag.trim() }],
              },
            ],
            generationConfig: {
              temperature: 0.4,
              maxOutputTokens: 800,
            },
          }),
        },
      );

      const data = await response.json();

      if (response.ok) {
        const antwoord =
          data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() ||
          "Ik kon hier even geen uitleg bij vinden. Probeer je vraag anders te formuleren.";

        return NextResponse.json({ antwoord });
      }

      laatsteStatus = response.status;
      laatsteFout = data?.error?.message || laatsteFout;
      console.warn(`Model ${model} gaf fout ${response.status}:`, laatsteFout);

      if (response.status === 503 || response.status === 429) {
        await new Promise((resolve) => setTimeout(resolve, 1000));
        continue;
      }
    } catch (err) {
      console.warn(`Time-out of netwerkfout bij model ${model}:`, err);
    }
  }

  const gebruiksvriendelijkeMelding =
    laatsteStatus === 503 || laatsteStatus === 429
      ? "Het is even erg druk op de AI-server. Klik nog eens op Stuur om het opnieuw te proberen."
      : `AI-fout (${laatsteStatus}): ${laatsteFout}`;

  return NextResponse.json(
    { error: gebruiksvriendelijkeMelding },
    { status: 502 },
  );
}
