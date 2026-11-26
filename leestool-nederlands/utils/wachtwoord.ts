import { randomBytes, scryptSync, timingSafeEqual, createHmac } from "crypto";

export function hashWachtwoord(wachtwoord: string): string {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(wachtwoord, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

export function controleerWachtwoordHash(
  wachtwoord: string,
  opgeslagen: string,
): boolean {
  const [salt, origineleHash] = opgeslagen.split(":");
  if (!salt || !origineleHash) return false;
  const hashBuffer = scryptSync(wachtwoord, salt, 64);
  const origineelBuffer = Buffer.from(origineleHash, "hex");
  if (hashBuffer.length !== origineelBuffer.length) return false;
  return timingSafeEqual(hashBuffer, origineelBuffer);
}

export function maakLeerkrachtToken(leerkrachtId: string): string {
  const secret = process.env.SUPABASE_SECRET_KEY || "fallback-secret";
  const handtekening = createHmac("sha256", secret)
    .update(leerkrachtId)
    .digest("hex");
  return `${leerkrachtId}.${handtekening}`;
}

export function verifieerLeerkrachtToken(token: string | null): string | null {
  if (!token) return null;
  const [leerkrachtId, handtekening] = token.split(".");
  if (!leerkrachtId || !handtekening) return null;

  const secret = process.env.SUPABASE_SECRET_KEY || "fallback-secret";
  const verwachteHandtekening = createHmac("sha256", secret)
    .update(leerkrachtId)
    .digest("hex");

  const a = Buffer.from(handtekening, "hex");
  const b = Buffer.from(verwachteHandtekening, "hex");
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;

  return leerkrachtId;
}
