import sql from "@/app/api/utils/sql";
import {
  getAuthContext,
  unauthorizedResponse,
} from "@/app/api/utils/auth-context";

export async function POST(request, { params }) {
  try {
    const context = await getAuthContext();
    if (!context) {
      return unauthorizedResponse();
    }

    const clientRows = await sql`
      SELECT id
      FROM clients
      WHERE id = ${params.id} AND agency_id = ${context.agency.id}
      LIMIT 1
    `;

    if (!clientRows?.[0]) {
      return Response.json({ error: "Client not found" }, { status: 404 });
    }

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
        ${params.id},
        'gsc',
        'disconnected',
        NULL,
        '{}'::jsonb,
        NULL,
        NOW()
      )
      ON CONFLICT (client_id, provider)
      DO UPDATE SET
        status = 'disconnected',
        credentials = NULL,
        metadata = '{}'::jsonb,
        last_error = NULL,
        updated_at = NOW()
    `;

    return Response.json({ ok: true });
  } catch (error) {
    console.error(
      "POST /api/clients/[id]/integrations/gsc/disconnect error",
      error,
    );
    return Response.json(
      { error: "Could not disconnect Google Search Console" },
      { status: 500 },
    );
  }
}
