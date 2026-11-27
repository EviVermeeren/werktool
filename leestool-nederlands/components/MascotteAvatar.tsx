"use client";

interface MascotteAvatarProps {
  dier: string | null;
  actieveItems?: string[];
  grootte?: "klein" | "middel" | "groot";
}

export default function MascotteAvatar({
  dier,
  actieveItems = [],
  grootte = "middel",
}: MascotteAvatarProps) {
  const heeftZonnebril = actieveItems.includes("zonnebril");

  const afmetingKlasse =
    grootte === "klein"
      ? "w-12 h-12"
      : grootte === "groot"
        ? "w-36 h-36"
        : "w-24 h-24";

  const gekozenDier = dier || "hamster";

  return (
    <div
      className={`relative ${afmetingKlasse} rounded-3xl bg-gradient-to-b from-sky-100 to-emerald-100 border-4 border-white shadow-md flex items-center justify-center overflow-hidden shrink-0 select-none`}
    >
      {/* Subtiele grond & zonnetje op de achtergrond */}
      <div className="absolute bottom-0 inset-x-0 h-1/4 bg-emerald-300/60 rounded-b-2xl" />
      <div className="absolute top-2 right-2 w-3 h-3 rounded-full bg-amber-300/80" />

      {/* LAAG 1: Het diertje (placeholder SVG) */}
      <svg viewBox="0 0 200 200" className="relative w-full h-full z-10">
        {gekozenDier === "vos" && (
          <g>
            {/* Oren */}
            <polygon points="45,75 62,25 90,62" fill="#EA580C" />
            <polygon points="54,68 64,37 82,60" fill="#FED7AA" />
            <polygon points="155,75 138,25 110,62" fill="#EA580C" />
            <polygon points="146,68 136,37 118,60" fill="#FED7AA" />
            {/* Lichaam & kop */}
            <ellipse cx="100" cy="158" rx="42" ry="34" fill="#EA580C" />
            <ellipse cx="100" cy="162" rx="22" ry="24" fill="#FFF7ED" />
            <circle cx="100" cy="102" r="52" fill="#F97316" />
            {/* Witte wangen */}
            <path
              d="M48,104 Q72,102 100,120 Q128,102 152,104 Q146,148 100,152 Q54,148 48,104 Z"
              fill="#FFF7ED"
            />
            {/* Ogen, neus & glimlach */}
            <circle cx="78" cy="96" r="7" fill="#1E293B" />
            <circle cx="76" cy="93" r="2.5" fill="#FFFFFF" />
            <circle cx="122" cy="96" r="7" fill="#1E293B" />
            <circle cx="120" cy="93" r="2.5" fill="#FFFFFF" />
            <ellipse cx="100" cy="113" rx="8" ry="6" fill="#1E293B" />
            <path
              d="M90,123 Q100,132 110,123"
              stroke="#1E293B"
              strokeWidth="4"
              strokeLinecap="round"
              fill="none"
            />
          </g>
        )}

        {gekozenDier === "uil" && (
          <g>
            {/* Oorpluimpjes */}
            <polygon points="52,62 64,30 85,55" fill="#6D28D9" />
            <polygon points="148,62 136,30 115,55" fill="#6D28D9" />
            {/* Lichaam & vleugels */}
            <ellipse cx="100" cy="152" rx="46" ry="38" fill="#7C3AED" />
            <ellipse cx="100" cy="156" rx="28" ry="28" fill="#EDE9FE" />
            <ellipse
              cx="52"
              cy="148"
              rx="14"
              ry="26"
              transform="rotate(15 52 148)"
              fill="#5B21B6"
            />
            <ellipse
              cx="148"
              cy="148"
              rx="14"
              ry="26"
              transform="rotate(-15 148 148)"
              fill="#5B21B6"
            />
            {/* Kop & grote oogkringen */}
            <circle cx="100" cy="98" r="50" fill="#8B5CF6" />
            <circle cx="78" cy="96" r="21" fill="#FEF3C7" />
            <circle cx="122" cy="96" r="21" fill="#FEF3C7" />
            {/* Ogen & snavel */}
            <circle cx="78" cy="96" r="8" fill="#1E293B" />
            <circle cx="75" cy="93" r="3" fill="#FFFFFF" />
            <circle cx="122" cy="96" r="8" fill="#1E293B" />
            <circle cx="119" cy="93" r="3" fill="#FFFFFF" />
            <polygon points="93,108 107,108 100,122" fill="#F59E0B" />
          </g>
        )}

        {gekozenDier === "hamster" && (
          <g>
            {/* Oortjes */}
            <circle cx="60" cy="58" r="18" fill="#D97706" />
            <circle cx="60" cy="58" r="10" fill="#FBCFE8" />
            <circle cx="140" cy="58" r="18" fill="#D97706" />
            <circle cx="140" cy="58" r="10" fill="#FBCFE8" />
            {/* Lichaam */}
            <ellipse cx="100" cy="156" rx="44" ry="35" fill="#F59E0B" />
            <ellipse cx="100" cy="160" rx="26" ry="25" fill="#FEF3C7" />
            {/* Bolle hamsterkop & wangetjes */}
            <ellipse cx="100" cy="105" rx="55" ry="48" fill="#FBBF24" />
            <circle cx="66" cy="114" r="13" fill="#F9A8D4" opacity="0.75" />
            <circle cx="134" cy="114" r="13" fill="#F9A8D4" opacity="0.75" />
            {/* Ogen, neusje & snorharen */}
            <circle cx="78" cy="96" r="7.5" fill="#1E293B" />
            <circle cx="75.5" cy="93.5" r="2.5" fill="#FFFFFF" />
            <circle cx="122" cy="96" r="7.5" fill="#1E293B" />
            <circle cx="119.5" cy="93.5" r="2.5" fill="#FFFFFF" />
            <ellipse cx="100" cy="109" rx="6" ry="4.5" fill="#EC4899" />
            <path
              d="M91,118 Q100,126 109,118"
              stroke="#1E293B"
              strokeWidth="3.5"
              strokeLinecap="round"
              fill="none"
            />
          </g>
        )}

        {/* LAAG 2: Coole Zonnebril (verschijnt zodra de leerling hem koopt en opzet) */}
        {heeftZonnebril && (
          <g>
            {/* Montuur & pootjes */}
            <line
              x1="44"
              y1="88"
              x2="56"
              y2="91"
              stroke="#0F172A"
              strokeWidth="5"
              strokeLinecap="round"
            />
            <line
              x1="156"
              y1="88"
              x2="144"
              y2="91"
              stroke="#0F172A"
              strokeWidth="5"
              strokeLinecap="round"
            />
            <rect x="54" y="81" width="40" height="26" rx="7" fill="#0F172A" />
            <rect x="106" y="81" width="40" height="26" rx="7" fill="#0F172A" />
            <rect x="92" y="86" width="16" height="5" rx="2" fill="#0F172A" />
            {/* Glansstreepjes op de glazen */}
            <line
              x1="61"
              y1="87"
              x2="69"
              y2="101"
              stroke="#38BDF8"
              strokeWidth="3"
              strokeLinecap="round"
            />
            <line
              x1="113"
              y1="87"
              x2="121"
              y2="101"
              stroke="#38BDF8"
              strokeWidth="3"
              strokeLinecap="round"
            />
          </g>
        )}
      </svg>
    </div>
  );
}
