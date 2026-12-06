import crypto from "crypto";

/**
 * AES-256-GCM encryption for Facebook tokens and the Meta App Secret.
 * Key comes from ENCRYPTION_KEY (64 hex chars or base64 of 32 bytes).
 * If it is missing we derive a DEV-ONLY key so the MVP runs locally,
 * and flag it so the UI can warn loudly. Never use the dev key in production:
 * anyone with the code could decrypt stored tokens.
 */

let warned = false;

export function encryptionKeyIsDevOnly(): boolean {
  return !process.env.ENCRYPTION_KEY;
}

function getKey(): Buffer {
  const raw = process.env.ENCRYPTION_KEY?.trim();
  if (raw) {
    if (/^[0-9a-fA-F]{64}$/.test(raw)) return Buffer.from(raw, "hex");
    const b64 = Buffer.from(raw, "base64");
    if (b64.length === 32) return b64;
    // Any other string: hash it to 32 bytes so a passphrase still works.
    return crypto.createHash("sha256").update(raw).digest();
  }
  if (!warned) {
    warned = true;
    console.warn(
      "[fb-page-poster] WARNING: ENCRYPTION_KEY is not set. Using a dev-only derived key. " +
        'Generate one: node -e "console.log(require(\'crypto\').randomBytes(32).toString(\'hex\'))"'
    );
  }
  return crypto
    .createHash("sha256")
    .update("fb-page-poster-api-dev-only-key-change-me")
    .digest();
}

export function encrypt(plain: string): string {
  if (!plain) return "";
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", getKey(), iv);
  const enc = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return ["v1", iv.toString("base64"), tag.toString("base64"), enc.toString("base64")].join(":");
}

export function decrypt(payload: string): string {
  if (!payload) return "";
  const parts = payload.split(":");
  if (parts.length !== 4 || parts[0] !== "v1") {
    throw new Error("Stored secret has an unknown format (was ENCRYPTION_KEY changed?)");
  }
  const [, ivB64, tagB64, dataB64] = parts;
  const decipher = crypto.createDecipheriv(
    "aes-256-gcm",
    getKey(),
    Buffer.from(ivB64, "base64")
  );
  decipher.setAuthTag(Buffer.from(tagB64, "base64"));
  return Buffer.concat([
    decipher.update(Buffer.from(dataB64, "base64")),
    decipher.final(),
  ]).toString("utf8");
}

/** HMAC for signing the OAuth state cookie. */
export function signState(value: string): string {
  return crypto.createHmac("sha256", getKey()).update(value).digest("hex");
}

export function newId(prefix: string): string {
  return `${prefix}_${crypto.randomBytes(8).toString("hex")}`;
}
