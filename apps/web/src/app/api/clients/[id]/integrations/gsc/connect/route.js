import sql from "@/app/api/utils/sql";
import {
  getAuthContext,
  unauthorizedResponse,
} from "@/app/api/utils/auth-context";
import { createOAuthState } from "@/app/api/utils/oauth-state";
import { buildGscAuthorizationUrl } from "@/app/api/utils/gsc-oauth";

async function loadClient(context, clientId) {
  const rows = await sql`
    SELECT id
    FROM clients
    WHERE id = ${clientId} AND agency_id = ${context.agency.id}
    LIMIT 1
  `;

  return rows?.[0] || null;
}

export async function POST(request, { params }) {
  try {
    const context = await getAuthContext();
    if (!context) {
      return unauthorizedResponse();
    }

    const client = await loadClient(context, params.id);
    if (!client) {
      return Response.json({ error: "Client not found" }, { status: 404 });
    }

    const state = createOAuthState({
      provider: "gsc",
      agencyId: context.agency.id,
      userId: context.user.id,
      clientId: params.id,
    });

    const authorizationUrl = buildGscAuthorizationUrl({
      requestUrl: request.url,
      state,
    });

    return Response.json({ authorizationUrl });
  } catch (error) {
    console.error(
      "POST /api/clients/[id]/integrations/gsc/connect error",
      error,
    );
    return Response.json(
      {
        error:
          error.message || "Could not start Google Search Console connection",
      },
      { status: 500 },
    );
  }
}
