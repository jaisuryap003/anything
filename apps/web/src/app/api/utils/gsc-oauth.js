const GSC_SCOPE = "https://www.googleapis.com/auth/webmasters.readonly";

function getGoogleOAuthConfig() {
  const clientId = process.env.GOOGLE_OAUTH_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_OAUTH_CLIENT_SECRET;

  if (!clientId || !clientSecret) {
    throw new Error(
      "GOOGLE_OAUTH_CLIENT_ID and GOOGLE_OAUTH_CLIENT_SECRET are required",
    );
  }

  return { clientId, clientSecret };
}

export function getGscRedirectUri(requestUrl) {
  const url = new URL(requestUrl);
  return `${url.origin}/api/integrations/gsc/callback`;
}

export function buildGscAuthorizationUrl({ requestUrl, state }) {
  const { clientId } = getGoogleOAuthConfig();
  const redirectUri = getGscRedirectUri(requestUrl);
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");

  url.searchParams.set("client_id", clientId);
  url.searchParams.set("redirect_uri", redirectUri);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", GSC_SCOPE);
  url.searchParams.set("access_type", "offline");
  url.searchParams.set("prompt", "consent");
  url.searchParams.set("state", state);

  return url.toString();
}

export async function exchangeGscCode({ code, requestUrl }) {
  const { clientId, clientSecret } = getGoogleOAuthConfig();
  const redirectUri = getGscRedirectUri(requestUrl);
  const body = new URLSearchParams();

  body.set("code", code);
  body.set("client_id", clientId);
  body.set("client_secret", clientSecret);
  body.set("redirect_uri", redirectUri);
  body.set("grant_type", "authorization_code");

  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
  });
  const data = await response.json();

  if (!response.ok) {
    throw new Error(
      data.error_description || data.error || "Google OAuth failed",
    );
  }

  const expiresIn = Number(data.expires_in || 0);
  return {
    accessToken: data.access_token,
    refreshToken: data.refresh_token,
    scope: data.scope,
    tokenType: data.token_type,
    expiresAt: expiresIn
      ? new Date(Date.now() + expiresIn * 1000).toISOString()
      : null,
  };
}

export async function fetchGscSites(accessToken) {
  const response = await fetch(
    "https://www.googleapis.com/webmasters/v3/sites",
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    },
  );
  const data = await response.json();

  if (!response.ok) {
    throw new Error(
      data.error?.message || "Could not verify Search Console access",
    );
  }

  return Array.isArray(data.siteEntry) ? data.siteEntry : [];
}

export function findMatchingGscSite(sites, domain) {
  const normalizedDomain = String(domain || "")
    .replace(/^www\./i, "")
    .toLowerCase();

  return sites.find((site) => {
    const siteUrl = String(site.siteUrl || "").toLowerCase();
    const normalizedSite = siteUrl
      .replace(/^sc-domain:/, "")
      .replace(/^https?:\/\//, "")
      .replace(/^www\./, "")
      .replace(/\/$/, "");

    return (
      normalizedSite === normalizedDomain ||
      normalizedSite.endsWith(`.${normalizedDomain}`)
    );
  });
}
