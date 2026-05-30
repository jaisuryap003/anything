import { createHmac, timingSafeEqual } from "crypto";

function getSigningSecret() {
  const secret = process.env.AUTH_SECRET || process.env.APP_ENCRYPTION_KEY;

  if (!secret) {
    throw new Error("AUTH_SECRET is required for OAuth state signing");
  }

  return secret;
}

function encode(value) {
  return Buffer.from(JSON.stringify(value), "utf8").toString("base64url");
}

function sign(payload) {
  return createHmac("sha256", getSigningSecret())
    .update(payload)
    .digest("base64url");
}

export function createOAuthState(payload) {
  const body = encode({
    ...payload,
    expiresAt: Date.now() + 10 * 60 * 1000,
  });
  const signature = sign(body);
  return `${body}.${signature}`;
}

export function verifyOAuthState(state) {
  if (typeof state !== "string" || !state.includes(".")) {
    throw new Error("Invalid OAuth state");
  }

  const [body, providedSignature] = state.split(".");
  const expectedSignature = sign(body);
  const provided = Buffer.from(providedSignature, "base64url");
  const expected = Buffer.from(expectedSignature, "base64url");

  if (
    provided.length !== expected.length ||
    !timingSafeEqual(provided, expected)
  ) {
    throw new Error("OAuth state signature mismatch");
  }

  const payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8"));

  if (!payload.expiresAt || Date.now() > payload.expiresAt) {
    throw new Error("OAuth state expired");
  }

  return payload;
}
