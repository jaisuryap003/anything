import sql from "@/app/api/utils/sql";
import {
  getAuthContext,
  unauthorizedResponse,
} from "@/app/api/utils/auth-context";

const PROVIDERS = [
  { provider: "gsc", name: "Google Search Console", phase: "Phase 1B" },
  { provider: "ga4", name: "Google Analytics 4", phase: "Later" },
  { provider: "wordpress", name: "WordPress", phase: "Later" },
  { provider: "slack", name: "Slack", phase: "Later" },
  { provider: "gmail", name: "Gmail", phase: "Later" },
];

async function loadClient(context, clientId) {
  const rows = await sql`
    SELECT id, name, domain
    FROM clients
    WHERE id = ${clientId} AND agency_id = ${context.agency.id}
    LIMIT 1
  `;

  return rows?.[0] || null;
}

function publicIntegration(row, providerInfo) {
  const metadata = row?.metadata || {};
  return {
    provider: providerInfo.provider,
    name: providerInfo.name,
    phase: providerInfo.phase,
    status: row?.status || "disconnected",
    lastSyncedAt: row?.last_synced_at || null,
    lastError: row?.last_error || null,
    updatedAt: row?.updated_at || null,
    metadata: {
      matchedSiteUrl: metadata.matchedSiteUrl || null,
      siteCount: metadata.siteCount || 0,
      connectedAt: metadata.connectedAt || null,
    },
  };
}

export async function GET(request, { params }) {
  try {
    const context = await getAuthContext();
    if (!context) {
      return unauthorizedResponse();
    }

    const client = await loadClient(context, params.id);
    if (!client) {
      return Response.json({ error: "Client not found" }, { status: 404 });
    }

    const rows = await sql`
      SELECT provider, status, metadata, last_synced_at, last_error, updated_at
      FROM integrations
      WHERE agency_id = ${context.agency.id} AND client_id = ${params.id}
    `;

    const rowsByProvider = new Map(rows.map((row) => [row.provider, row]));
    const integrations = PROVIDERS.map((providerInfo) =>
      publicIntegration(
        rowsByProvider.get(providerInfo.provider),
        providerInfo,
      ),
    );

    return Response.json({ client, integrations });
  } catch (error) {
    console.error("GET /api/clients/[id]/integrations error", error);
    return Response.json(
      { error: "Could not load integrations" },
      { status: 500 },
    );
  }
}
