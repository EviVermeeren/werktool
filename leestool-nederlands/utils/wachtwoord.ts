import { randomBytes, scryptSync, timingSafeEqual } from "crypto";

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
