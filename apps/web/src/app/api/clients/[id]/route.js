import sql from "@/app/api/utils/sql";
import {
  getAuthContext,
  unauthorizedResponse,
} from "@/app/api/utils/auth-context";

function normalizeDomain(domain) {
  if (typeof domain !== "string") {
    return null;
  }

  const cleaned = domain
    .trim()
    .replace(/^https?:\/\//i, "")
    .replace(/^www\./i, "")
    .replace(/\/.*$/, "")
    .toLowerCase();

  return cleaned || null;
}

export async function GET(request, { params }) {
  try {
    const context = await getAuthContext();
    if (!context) {
      return unauthorizedResponse();
    }

    const rows = await sql`
      SELECT
        clients.id,
        clients.name,
        clients.domain,
        clients.status,
        clients.health_score,
        clients.timezone,
        clients.created_at,
        clients.updated_at,
        COALESCE(
          (
            SELECT jsonb_object_agg(integrations.provider, integrations.status)
            FROM integrations
            WHERE integrations.client_id = clients.id
          ),
          '{}'::jsonb
        ) AS integration_statuses
      FROM clients
      WHERE clients.id = ${params.id} AND clients.agency_id = ${context.agency.id}
      LIMIT 1
    `;

    const client = rows?.[0] || null;
    if (!client) {
      return Response.json({ error: "Client not found" }, { status: 404 });
    }

    return Response.json({ client });
  } catch (error) {
    console.error("GET /api/clients/[id] error", error);
    return Response.json({ error: "Could not load client" }, { status: 500 });
  }
}

export async function PATCH(request, { params }) {
  try {
    const context = await getAuthContext();
    if (!context) {
      return unauthorizedResponse();
    }

    const body = await request.json();
    const setClauses = [];
    const values = [];

    if (typeof body?.name === "string") {
      const name = body.name.trim();
      if (!name) {
        return Response.json(
          { error: "Client name cannot be empty" },
          { status: 400 },
        );
      }
      values.push(name);
      setClauses.push(`name = $${values.length}`);
    }

    if (typeof body?.domain === "string") {
      const domain = normalizeDomain(body.domain);
      if (!domain || !domain.includes(".")) {
        return Response.json(
          { error: "A valid domain is required" },
          { status: 400 },
        );
      }
      values.push(domain);
      setClauses.push(`domain = $${values.length}`);
    }

    if (body?.status === "active" || body?.status === "paused") {
      values.push(body.status);
      setClauses.push(`status = $${values.length}`);
    }

    if (typeof body?.timezone === "string" && body.timezone.trim().length > 0) {
      values.push(body.timezone.trim());
      setClauses.push(`timezone = $${values.length}`);
    }

    if (setClauses.length === 0) {
      return Response.json(
        { error: "No valid client fields provided" },
        { status: 400 },
      );
    }

    setClauses.push("updated_at = NOW()");
    values.push(params.id);
    const clientIdParam = values.length;
    values.push(context.agency.id);
    const agencyIdParam = values.length;

    const query = `
      UPDATE clients
      SET ${setClauses.join(", ")}
      WHERE id = $${clientIdParam} AND agency_id = $${agencyIdParam}
      RETURNING id, name, domain, status, health_score, timezone, created_at, updated_at
    `;

    const rows = await sql(query, values);
    const client = rows?.[0] || null;
    if (!client) {
      return Response.json({ error: "Client not found" }, { status: 404 });
    }

    return Response.json({ client });
  } catch (error) {
    console.error("PATCH /api/clients/[id] error", error);

    if (error?.message?.includes("clients_agency_domain_unique_idx")) {
      return Response.json(
        { error: "That client domain already exists" },
        { status: 409 },
      );
    }

    return Response.json({ error: "Could not update client" }, { status: 500 });
  }
}

export async function DELETE(request, { params }) {
  try {
    const context = await getAuthContext();
    if (!context) {
      return unauthorizedResponse();
    }

    const rows = await sql`
      UPDATE clients
      SET status = 'paused', updated_at = NOW()
      WHERE id = ${params.id} AND agency_id = ${context.agency.id}
      RETURNING id, name, domain, status, health_score, timezone, created_at, updated_at
    `;

    const client = rows?.[0] || null;
    if (!client) {
      return Response.json({ error: "Client not found" }, { status: 404 });
    }

    return Response.json({ client });
  } catch (error) {
    console.error("DELETE /api/clients/[id] error", error);
    return Response.json({ error: "Could not pause client" }, { status: 500 });
  }
}
