import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
} from "crypto";

function getEncryptionKey() {
  const secret = process.env.APP_ENCRYPTION_KEY || process.env.AUTH_SECRET;

  if (!secret) {
    throw new Error(
      "APP_ENCRYPTION_KEY or AUTH_SECRET is required for encrypted token storage",
    );
  }

  return createHash("sha256").update(secret).digest();
}

export function encryptJson(value) {
  const key = getEncryptionKey();
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const plaintext = JSON.stringify(value || {});
  const encrypted = Buffer.concat([
    cipher.update(plaintext, "utf8"),
    cipher.final(),
  ]);
  const tag = cipher.getAuthTag();

  return {
    alg: "aes-256-gcm",
    iv: iv.toString("base64url"),
    tag: tag.toString("base64url"),
    value: encrypted.toString("base64url"),
  };
}

export function decryptJson(envelope) {
  if (!envelope?.iv || !envelope?.tag || !envelope?.value) {
    return null;
  }

  const key = getEncryptionKey();
  const decipher = createDecipheriv(
    "aes-256-gcm",
    key,
    Buffer.from(envelope.iv, "base64url"),
  );
  decipher.setAuthTag(Buffer.from(envelope.tag, "base64url"));

  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(envelope.value, "base64url")),
    decipher.final(),
  ]);

  return JSON.parse(decrypted.toString("utf8"));
}
