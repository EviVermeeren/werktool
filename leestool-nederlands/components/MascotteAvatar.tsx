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
  const gekozenDier = dier || "hamster";

  // Actieve achtergrond bepalen
  const actieveAchtergrond =
    actieveItems.find((item) => item.startsWith("bg_")) || "bg_standaard";

  // Actieve brillen & hoofddeksels
  const heeftZonnebril = actieveItems.includes("zonnebril");
  const heeftLeesbril = actieveItems.includes("leesbril");
  const heeftHeadset = actieveItems.includes("headset");
  const heeftKroon = actieveItems.includes("kroon");
  const heeftTovenaarshoed = actieveItems.includes("tovenaarshoed");

  // Actief voorwerp rechtsonder
  const heeftBoek = actieveItems.includes("boek");
  const heeftController = actieveItems.includes("controller");
  const heeftBoba = actieveItems.includes("boba");
  const heeftPlantje = actieveItems.includes("plantje");

  const afmetingKlasse =
    grootte === "klein"
      ? "w-12 h-12"
      : grootte === "groot"
        ? "w-36 h-36"
        : "w-24 h-24";

  const achtergrondKlasse =
    actieveAchtergrond === "bg_ruimte"
      ? "from-slate-900 via-indigo-950 to-purple-950"
      : actieveAchtergrond === "bg_strand"
        ? "from-sky-200 via-sky-100 to-amber-100"
        : actieveAchtergrond === "bg_bos"
          ? "from-emerald-100 via-teal-50 to-green-100"
          : actieveAchtergrond === "bg_bib"
            ? "from-amber-100 via-orange-50 to-amber-200"
            : "from-sky-100 to-emerald-100";

  return (
    <div
      className={`relative ${afmetingKlasse} rounded-3xl bg-gradient-to-b ${achtergrondKlasse} border-4 border-white shadow-md flex items-center justify-center overflow-hidden shrink-0 select-none`}
    >
      <svg viewBox="0 0 200 200" className="relative w-full h-full z-10">
        {/* ==================== LAAG 0: ACHTERGRONDEN ==================== */}
        {actieveAchtergrond === "bg_standaard" && (
          <g>
            <circle cx="164" cy="34" r="14" fill="#FDE047" opacity="0.85" />
            <ellipse
              cx="100"
              cy="184"
              rx="120"
              ry="34"
              fill="#6EE7B7"
              opacity="0.75"
            />
          </g>
        )}

        {actieveAchtergrond === "bg_strand" && (
          <g>
            {/* Zon & wolkje */}
            <circle cx="164" cy="34" r="16" fill="#FACC15" />
            <circle cx="38" cy="38" r="10" fill="#FFFFFF" opacity="0.85" />
            <circle cx="50" cy="36" r="12" fill="#FFFFFF" opacity="0.85" />
            <circle cx="62" cy="40" r="9" fill="#FFFFFF" opacity="0.85" />
            {/* Zee & golfjes */}
            <rect x="0" y="124" width="200" height="32" fill="#0EA5E9" />
            <path
              d="M15,134 Q30,129 45,134 T75,134 M125,138 Q140,133 155,138 T185,138"
              stroke="#BAE6FD"
              strokeWidth="3"
              strokeLinecap="round"
              fill="none"
            />
            {/* Zandstrand */}
            <ellipse cx="100" cy="182" rx="125" ry="36" fill="#FDE047" />
          </g>
        )}

        {actieveAchtergrond === "bg_bos" && (
          <g>
            {/* Dennenbomen op de achtergrond */}
            <polygon points="28,72 8,122 48,122" fill="#15803D" />
            <polygon points="28,96 4,148 52,148" fill="#166534" />
            <polygon points="172,76 152,126 192,126" fill="#15803D" />
            <polygon points="172,100 148,150 196,150" fill="#166534" />
            {/* Bosgrond */}
            <ellipse cx="100" cy="182" rx="125" ry="36" fill="#22C55E" />
            {/* Rode paddenstoel links */}
            <rect x="23" y="156" width="8" height="14" rx="3" fill="#FEF3C7" />
            <path d="M13,157 Q27,139 41,157 Z" fill="#EF4444" />
            <circle cx="22" cy="151" r="2" fill="#FFFFFF" />
            <circle cx="31" cy="152" r="2" fill="#FFFFFF" />
          </g>
        )}

        {actieveAchtergrond === "bg_ruimte" && (
          <g>
            {/* Sterren */}
            <circle cx="28" cy="28" r="2.5" fill="#FEF08A" />
            <circle cx="64" cy="20" r="1.8" fill="#FFFFFF" />
            <circle cx="142" cy="24" r="2.2" fill="#FEF08A" />
            <circle cx="176" cy="46" r="2.5" fill="#FFFFFF" />
            <circle cx="22" cy="84" r="2" fill="#FFFFFF" />
            <circle cx="178" cy="96" r="1.8" fill="#FEF08A" />
            {/* Planeet met ring linksboven */}
            <circle cx="38" cy="46" r="13" fill="#F97316" />
            <ellipse
              cx="38"
              cy="46"
              rx="22"
              ry="5"
              transform="rotate(-20 38 46)"
              stroke="#FDE047"
              strokeWidth="3"
              fill="none"
            />
            {/* Maanoppervlak */}
            <ellipse cx="100" cy="184" rx="125" ry="36" fill="#64748B" />
            <ellipse cx="34" cy="172" rx="11" ry="4" fill="#475569" />
            <ellipse cx="164" cy="176" rx="13" ry="5" fill="#475569" />
          </g>
        )}

        {actieveAchtergrond === "bg_bib" && (
          <g>
            {/* Boekenkasten links en rechts */}
            <rect x="6" y="24" width="44" height="134" rx="4" fill="#92400E" />
            <rect
              x="150"
              y="24"
              width="44"
              height="134"
              rx="4"
              fill="#92400E"
            />
            {/* Planken */}
            <rect x="10" y="64" width="36" height="4" fill="#78350F" />
            <rect x="10" y="108" width="36" height="4" fill="#78350F" />
            <rect x="154" y="64" width="36" height="4" fill="#78350F" />
            <rect x="154" y="108" width="36" height="4" fill="#78350F" />
            {/* Gekleurde boeken op de planken */}
            <rect x="13" y="42" width="7" height="22" rx="1" fill="#EF4444" />
            <rect x="22" y="45" width="6" height="19" rx="1" fill="#3B82F6" />
            <rect x="30" y="40" width="8" height="24" rx="1" fill="#10B981" />
            <rect x="15" y="84" width="8" height="24" rx="1" fill="#F59E0B" />
            <rect x="25" y="87" width="7" height="21" rx="1" fill="#8B5CF6" />
            <rect x="158" y="42" width="7" height="22" rx="1" fill="#06B6D4" />
            <rect x="167" y="44" width="8" height="20" rx="1" fill="#EC4899" />
            <rect x="160" y="85" width="7" height="23" rx="1" fill="#EF4444" />
            <rect x="170" y="83" width="8" height="25" rx="1" fill="#22C55E" />
            {/* Houten vloer */}
            <rect x="0" y="154" width="200" height="46" fill="#B45309" />
          </g>
        )}

        {/* ==================== LAAG 1: DE 6 DIERTJES ==================== */}
        {gekozenDier === "vos" && (
          <g>
            <polygon points="45,75 62,25 90,62" fill="#EA580C" />
            <polygon points="54,68 64,37 82,60" fill="#FED7AA" />
            <polygon points="155,75 138,25 110,62" fill="#EA580C" />
            <polygon points="146,68 136,37 118,60" fill="#FED7AA" />
            <ellipse cx="100" cy="158" rx="42" ry="34" fill="#EA580C" />
            <ellipse cx="100" cy="162" rx="22" ry="24" fill="#FFF7ED" />
            <circle cx="100" cy="102" r="52" fill="#F97316" />
            <path
              d="M48,104 Q72,102 100,120 Q128,102 152,104 Q146,148 100,152 Q54,148 48,104 Z"
              fill="#FFF7ED"
            />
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
            <polygon points="52,62 64,30 85,55" fill="#6D28D9" />
            <polygon points="148,62 136,30 115,55" fill="#6D28D9" />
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
            <circle cx="100" cy="98" r="50" fill="#8B5CF6" />
            <circle cx="78" cy="96" r="21" fill="#FEF3C7" />
            <circle cx="122" cy="96" r="21" fill="#FEF3C7" />
            <circle cx="78" cy="96" r="8" fill="#1E293B" />
            <circle cx="75" cy="93" r="3" fill="#FFFFFF" />
            <circle cx="122" cy="96" r="8" fill="#1E293B" />
            <circle cx="119" cy="93" r="3" fill="#FFFFFF" />
            <polygon points="93,108 107,108 100,122" fill="#F59E0B" />
          </g>
        )}

        {gekozenDier === "hamster" && (
          <g>
            <circle cx="60" cy="58" r="18" fill="#D97706" />
            <circle cx="60" cy="58" r="10" fill="#FBCFE8" />
            <circle cx="140" cy="58" r="18" fill="#D97706" />
            <circle cx="140" cy="58" r="10" fill="#FBCFE8" />
            <ellipse cx="100" cy="156" rx="44" ry="35" fill="#F59E0B" />
            <ellipse cx="100" cy="160" rx="26" ry="25" fill="#FEF3C7" />
            <ellipse cx="100" cy="105" rx="55" ry="48" fill="#FBBF24" />
            <circle cx="66" cy="114" r="13" fill="#F9A8D4" opacity="0.75" />
            <circle cx="134" cy="114" r="13" fill="#F9A8D4" opacity="0.75" />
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

        {gekozenDier === "kat" && (
          <g>
            {/* Puntige kattenoren */}
            <polygon points="48,78 58,28 88,62" fill="#64748B" />
            <polygon points="55,71 61,39 81,61" fill="#FBCFE8" />
            <polygon points="152,78 142,28 112,62" fill="#64748B" />
            <polygon points="145,71 139,39 119,61" fill="#FBCFE8" />
            {/* Lichaam & kop */}
            <ellipse cx="100" cy="158" rx="42" ry="34" fill="#64748B" />
            <ellipse cx="100" cy="162" rx="22" ry="24" fill="#F8FAFC" />
            <circle cx="100" cy="102" r="51" fill="#94A3B8" />
            {/* Streepjes op voorhoofd */}
            <rect x="97" y="54" width="6" height="14" rx="3" fill="#475569" />
            <rect x="86" y="57" width="5" height="11" rx="2.5" fill="#475569" />
            <rect
              x="109"
              y="57"
              width="5"
              height="11"
              rx="2.5"
              fill="#475569"
            />
            {/* Wangetjes & ogen */}
            <circle cx="64" cy="112" r="10" fill="#F9A8D4" opacity="0.65" />
            <circle cx="136" cy="112" r="10" fill="#F9A8D4" opacity="0.65" />
            <circle cx="78" cy="96" r="7.5" fill="#1E293B" />
            <circle cx="75.5" cy="93.5" r="2.5" fill="#FFFFFF" />
            <circle cx="122" cy="96" r="7.5" fill="#1E293B" />
            <circle cx="119.5" cy="93.5" r="2.5" fill="#FFFFFF" />
            {/* Roze neusje, mondje & snorharen */}
            <polygon points="94,108 106,108 100,115" fill="#F472B6" />
            <path
              d="M88,120 Q94,126 100,119 Q106,126 112,120"
              stroke="#1E293B"
              strokeWidth="3.5"
              strokeLinecap="round"
              fill="none"
            />
            <line
              x1="42"
              y1="108"
              x2="62"
              y2="111"
              stroke="#475569"
              strokeWidth="2.5"
              strokeLinecap="round"
            />
            <line
              x1="42"
              y1="117"
              x2="62"
              y2="116"
              stroke="#475569"
              strokeWidth="2.5"
              strokeLinecap="round"
            />
            <line
              x1="158"
              y1="108"
              x2="138"
              y2="111"
              stroke="#475569"
              strokeWidth="2.5"
              strokeLinecap="round"
            />
            <line
              x1="158"
              y1="117"
              x2="138"
              y2="116"
              stroke="#475569"
              strokeWidth="2.5"
              strokeLinecap="round"
            />
          </g>
        )}

        {gekozenDier === "panda" && (
          <g>
            {/* Zwarte ronde oren */}
            <circle cx="58" cy="56" r="18" fill="#1E293B" />
            <circle cx="142" cy="56" r="18" fill="#1E293B" />
            {/* Lichaam & witte kop */}
            <ellipse cx="100" cy="158" rx="44" ry="34" fill="#1E293B" />
            <ellipse cx="100" cy="161" rx="26" ry="24" fill="#FFFFFF" />
            <circle
              cx="100"
              cy="102"
              r="52"
              fill="#FFFFFF"
              stroke="#E2E8F0"
              strokeWidth="2"
            />
            {/* Zwarte oogvlekken */}
            <ellipse
              cx="77"
              cy="97"
              rx="15"
              ry="12"
              transform="rotate(-15 77 97)"
              fill="#1E293B"
            />
            <ellipse
              cx="123"
              cy="97"
              rx="15"
              ry="12"
              transform="rotate(15 123 97)"
              fill="#1E293B"
            />
            {/* Ogen met lichte iris */}
            <circle cx="78" cy="96" r="6.5" fill="#FFFFFF" />
            <circle cx="78" cy="96" r="3.5" fill="#0F172A" />
            <circle cx="122" cy="96" r="6.5" fill="#FFFFFF" />
            <circle cx="122" cy="96" r="3.5" fill="#0F172A" />
            {/* Roze wangetjes, neus & glimlach */}
            <circle cx="63" cy="115" r="10" fill="#F9A8D4" opacity="0.7" />
            <circle cx="137" cy="115" r="10" fill="#F9A8D4" opacity="0.7" />
            <ellipse cx="100" cy="112" rx="7.5" ry="5.5" fill="#1E293B" />
            <path
              d="M90,122 Q100,130 110,122"
              stroke="#1E293B"
              strokeWidth="3.5"
              strokeLinecap="round"
              fill="none"
            />
          </g>
        )}

        {gekozenDier === "kikker" && (
          <g>
            {/* Oogbobbels bovenop de kop */}
            <circle cx="74" cy="58" r="17" fill="#22C55E" />
            <circle cx="126" cy="58" r="17" fill="#22C55E" />
            {/* Lichaam & brede kikkerkop */}
            <ellipse cx="100" cy="158" rx="44" ry="34" fill="#16A34A" />
            <ellipse cx="100" cy="162" rx="26" ry="24" fill="#DCFCE7" />
            <ellipse cx="100" cy="105" rx="54" ry="44" fill="#4ADE80" />
            {/* Ogen op standaard ooghoogte (zodat alle brillen perfect passen) */}
            <circle cx="78" cy="94" r="10" fill="#FFFFFF" />
            <circle cx="78" cy="94" r="6" fill="#1E293B" />
            <circle cx="76" cy="91.5" r="2.2" fill="#FFFFFF" />
            <circle cx="122" cy="94" r="10" fill="#FFFFFF" />
            <circle cx="122" cy="94" r="6" fill="#1E293B" />
            <circle cx="120" cy="91.5" r="2.2" fill="#FFFFFF" />
            {/* Wangetjes, neusgaatjes & brede glimlach */}
            <circle cx="62" cy="110" r="11" fill="#F9A8D4" opacity="0.75" />
            <circle cx="138" cy="110" r="11" fill="#F9A8D4" opacity="0.75" />
            <circle cx="94" cy="108" r="2" fill="#15803D" />
            <circle cx="106" cy="108" r="2" fill="#15803D" />
            <path
              d="M82,118 Q100,132 118,118"
              stroke="#14532D"
              strokeWidth="4"
              strokeLinecap="round"
              fill="none"
            />
          </g>
        )}

        {/* ==================== LAAG 2: HOEDJES, HEADSET & BRILLEN ==================== */}
        {heeftHeadset && (
          <g>
            {/* Hoofdband */}
            <path
              d="M44,96 C44,34 156,34 156,96"
              stroke="#1E293B"
              strokeWidth="9"
              strokeLinecap="round"
              fill="none"
            />
            <path
              d="M66,46 Q100,36 134,46"
              stroke="#38BDF8"
              strokeWidth="4"
              strokeLinecap="round"
              fill="none"
            />
            {/* Oorschelpen */}
            <rect x="34" y="80" width="16" height="34" rx="8" fill="#0F172A" />
            <rect x="37" y="86" width="6" height="22" rx="3" fill="#38BDF8" />
            <rect x="150" y="80" width="16" height="34" rx="8" fill="#0F172A" />
            <rect x="157" y="86" width="6" height="22" rx="3" fill="#38BDF8" />
            {/* Microfoontje */}
            <path
              d="M42,110 Q48,128 74,126"
              stroke="#334155"
              strokeWidth="3.5"
              strokeLinecap="round"
              fill="none"
            />
            <circle cx="76" cy="126" r="4.5" fill="#38BDF8" />
          </g>
        )}

        {heeftKroon && (
          <g>
            <polygon
              points="68,54 68,26 84,42 100,20 116,42 132,26 132,54"
              fill="#FACC15"
              stroke="#CA8A04"
              strokeWidth="3"
              strokeLinejoin="round"
            />
            <circle cx="82" cy="46" r="3.5" fill="#EF4444" />
            <circle cx="100" cy="44" r="4" fill="#3B82F6" />
            <circle cx="118" cy="46" r="3.5" fill="#10B981" />
          </g>
        )}

        {heeftTovenaarshoed && (
          <g>
            {/* Brede rand */}
            <ellipse cx="100" cy="54" rx="48" ry="10" fill="#581C87" />
            {/* Punthoed */}
            <polygon points="66,53 104,10 134,53" fill="#7E22CE" />
            {/* Gouden band & sterretjes */}
            <path
              d="M70,48 Q100,53 130,48"
              stroke="#FACC15"
              strokeWidth="5"
              fill="none"
            />
            <circle cx="96" cy="30" r="2.5" fill="#FEF08A" />
            <circle cx="111" cy="38" r="2" fill="#FEF08A" />
            <circle cx="88" cy="40" r="2" fill="#FEF08A" />
          </g>
        )}

        {heeftLeesbril && (
          <g>
            <line
              x1="46"
              y1="90"
              x2="61"
              y2="93"
              stroke="#B45309"
              strokeWidth="3.5"
              strokeLinecap="round"
            />
            <line
              x1="154"
              y1="90"
              x2="139"
              y2="93"
              stroke="#B45309"
              strokeWidth="3.5"
              strokeLinecap="round"
            />
            <circle
              cx="78"
              cy="95"
              r="17"
              fill="#E0F2FE"
              fillOpacity="0.35"
              stroke="#D97706"
              strokeWidth="4"
            />
            <circle
              cx="122"
              cy="95"
              r="17"
              fill="#E0F2FE"
              fillOpacity="0.35"
              stroke="#D97706"
              strokeWidth="4"
            />
            <path
              d="M95,94 Q100,90 105,94"
              stroke="#D97706"
              strokeWidth="4"
              fill="none"
            />
          </g>
        )}

        {heeftZonnebril && (
          <g>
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

        {/* ==================== LAAG 3: SPULLETJES VOOR ERBIJ ==================== */}
        {heeftBoek && (
          <g>
            {/* Onderste blauwe boek */}
            <rect
              x="136"
              y="172"
              width="52"
              height="13"
              rx="3"
              fill="#2563EB"
              stroke="#FFFFFF"
              strokeWidth="2"
            />
            <rect x="141" y="175" width="42" height="6" rx="1" fill="#F8FAFC" />
            {/* Middelste gele boek */}
            <rect
              x="138"
              y="159"
              width="48"
              height="13"
              rx="3"
              fill="#F59E0B"
              stroke="#FFFFFF"
              strokeWidth="2"
            />
            <rect x="143" y="162" width="38" height="6" rx="1" fill="#F8FAFC" />
            {/* Bovenste rode boek met bladwijzer */}
            <rect
              x="140"
              y="146"
              width="44"
              height="13"
              rx="3"
              fill="#EF4444"
              stroke="#FFFFFF"
              strokeWidth="2"
            />
            <polygon
              points="172,155 178,155 178,167 175,163 172,167"
              fill="#FACC15"
            />
          </g>
        )}

        {heeftController && (
          <g>
            <rect
              x="134"
              y="150"
              width="56"
              height="32"
              rx="14"
              fill="#1E293B"
              stroke="#FFFFFF"
              strokeWidth="2.5"
            />
            {/* Linker D-pad */}
            <rect x="146" y="159" width="4" height="14" rx="1" fill="#94A3B8" />
            <rect x="141" y="164" width="14" height="4" rx="1" fill="#94A3B8" />
            {/* Rechter gekleurde knopjes */}
            <circle cx="176" cy="161" r="3" fill="#38BDF8" />
            <circle cx="182" cy="166" r="3" fill="#F43F5E" />
            <circle cx="170" cy="166" r="3" fill="#FACC15" />
            <circle cx="176" cy="171" r="3" fill="#22C55E" />
          </g>
        )}

        {heeftBoba && (
          <g>
            {/* Dik rietje */}
            <rect
              x="164"
              y="124"
              width="6"
              height="24"
              rx="2"
              transform="rotate(12 164 124)"
              fill="#7C3AED"
            />
            {/* Deksel & beker */}
            <polygon
              points="146,144 182,144 177,186 151,186"
              fill="#FDE68A"
              stroke="#FFFFFF"
              strokeWidth="2.5"
              strokeLinejoin="round"
            />
            <rect x="143" y="140" width="42" height="6" rx="3" fill="#F472B6" />
            {/* Tapiocaparels onderin */}
            <circle cx="157" cy="179" r="3" fill="#1E293B" />
            <circle cx="164" cy="180" r="3" fill="#1E293B" />
            <circle cx="171" cy="179" r="3" fill="#1E293B" />
            <circle cx="160" cy="173" r="2.8" fill="#1E293B" />
            <circle cx="168" cy="173" r="2.8" fill="#1E293B" />
          </g>
        )}

        {heeftPlantje && (
          <g>
            {/* Blaadjes */}
            <ellipse
              cx="155"
              cy="144"
              rx="11"
              ry="6"
              transform="rotate(-30 155 144)"
              fill="#22C55E"
            />
            <ellipse
              cx="173"
              cy="144"
              rx="11"
              ry="6"
              transform="rotate(30 173 144)"
              fill="#16A34A"
            />
            <rect x="162" y="144" width="4" height="14" fill="#15803D" />
            {/* Terracotta bloempotje */}
            <polygon
              points="148,158 180,158 175,186 153,186"
              fill="#EA580C"
              stroke="#FFFFFF"
              strokeWidth="2"
              strokeLinejoin="round"
            />
            <rect x="145" y="154" width="38" height="6" rx="2" fill="#F97316" />
          </g>
        )}
      </svg>
    </div>
  );
}
