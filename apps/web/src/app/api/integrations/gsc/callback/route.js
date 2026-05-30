import sql from "@/app/api/utils/sql";
import {
  getAuthContext,
  unauthorizedResponse,
} from "@/app/api/utils/auth-context";
import { encryptJson } from "@/app/api/utils/encryption";
import { verifyOAuthState } from "@/app/api/utils/oauth-state";
import {
  exchangeGscCode,
  fetchGscSites,
  findMatchingGscSite,
} from "@/app/api/utils/gsc-oauth";

function redirectToClient(requestUrl, clientId, status, message) {
  const url = new URL(requestUrl);
  url.pathname = `/clients/${clientId}`;
  url.search = "";
  url.searchParams.set("gsc", status);

  if (message) {
    url.searchParams.set("message", message);
  }

  return Response.redirect(url.toString(), 302);
}

async function markIntegrationError({
  context,
  clientId,
  credentials,
  metadata,
  error,
}) {
  const credentialsJson = credentials ? JSON.stringify(credentials) : null;
  const metadataJson = JSON.stringify(metadata || {});

  await sql`
    INSERT INTO integrations (
      agency_id,
      client_id,
      provider,
      status,
      credentials,
      metadata,
      last_error,
      updated_at
    )
    VALUES (
      ${context.agency.id},
      ${clientId},
      'gsc',
      'error',
      ${credentialsJson}::jsonb,
      ${metadataJson}::jsonb,
      ${error},
      NOW()
    )
    ON CONFLICT (client_id, provider)
    DO UPDATE SET
      status = 'error',
      credentials = EXCLUDED.credentials,
      metadata = EXCLUDED.metadata,
      last_error = EXCLUDED.last_error,
      updated_at = NOW()
  `;
}

export async function GET(request) {
  const requestUrl = request.url;
  const url = new URL(requestUrl);
  let clientId = null;

  try {
    const context = await getAuthContext();
    if (!context) {
      return unauthorizedResponse();
    }

    const code = url.searchParams.get("code");
    const error = url.searchParams.get("error");
    const state = url.searchParams.get("state");

    if (!state) {
      return Response.json({ error: "Missing OAuth state" }, { status: 400 });
    }

    const statePayload = verifyOAuthState(state);
    clientId = statePayload.clientId;

    if (
      statePayload.provider !== "gsc" ||
      statePayload.agencyId !== context.agency.id ||
      statePayload.userId !== context.user.id
    ) {
      return Response.json(
        { error: "OAuth state does not match your session" },
        { status: 403 },
      );
    }

    if (error) {
      return redirectToClient(requestUrl, clientId, "error", error);
    }

    if (!code) {
      return Response.json({ error: "Missing OAuth code" }, { status: 400 });
    }

    const clientRows = await sql`
      SELECT id, domain
      FROM clients
      WHERE id = ${clientId} AND agency_id = ${context.agency.id}
      LIMIT 1
    `;
    const client = clientRows?.[0] || null;

    if (!client) {
      return Response.json({ error: "Client not found" }, { status: 404 });
    }

    const tokenSet = await exchangeGscCode({ code, requestUrl });
    const sites = await fetchGscSites(tokenSet.accessToken);
    const matchedSite = findMatchingGscSite(sites, client.domain);
    const encryptedCredentials = encryptJson(tokenSet);
    const safeSites = sites.slice(0, 50).map((site) => ({
      siteUrl: site.siteUrl,
      permissionLevel: site.permissionLevel,
    }));
    const metadata = {
      connectedAt: new Date().toISOString(),
      siteCount: sites.length,
      matchedSiteUrl: matchedSite?.siteUrl || null,
      sites: safeSites,
    };
    const credentialsJson = JSON.stringify(encryptedCredentials);
    const metadataJson = JSON.stringify(metadata);

    if (!matchedSite) {
      await markIntegrationError({
        context,
        clientId,
        credentials: encryptedCredentials,
        metadata,
        error:
          "Google account connected, but no Search Console property matched this client domain.",
      });
      return redirectToClient(
        requestUrl,
        clientId,
        "error",
        "No matching Search Console property found for this client domain.",
      );
    }

    await sql`
      INSERT INTO integrations (
        agency_id,
        client_id,
        provider,
        status,
        credentials,
        metadata,
        last_synced_at,
        last_error,
        updated_at
      )
      VALUES (
        ${context.agency.id},
        ${clientId},
        'gsc',
        'connected',
        ${credentialsJson}::jsonb,
        ${metadataJson}::jsonb,
        NOW(),
        NULL,
        NOW()
      )
      ON CONFLICT (client_id, provider)
      DO UPDATE SET
        status = 'connected',
        credentials = EXCLUDED.credentials,
        metadata = EXCLUDED.metadata,
        last_synced_at = EXCLUDED.last_synced_at,
        last_error = NULL,
        updated_at = NOW()
    `;

    return redirectToClient(requestUrl, clientId, "connected", null);
  } catch (error) {
    console.error("GET /api/integrations/gsc/callback error", error);

    if (clientId) {
      return redirectToClient(
        requestUrl,
        clientId,
        "error",
        error.message || "Google Search Console connection failed.",
      );
    }

    return Response.json(
      { error: "Google Search Console connection failed" },
      { status: 500 },
    );
  }
}
