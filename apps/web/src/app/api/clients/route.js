import sql from "@/app/api/utils/sql";
import {
  getAuthContext,
  unauthorizedResponse,
} from "@/app/api/utils/auth-context";

function normalizeDomain(domain) {
  if (typeof domain !== "string") {
    return "";
  }

  return domain
    .trim()
    .replace(/^https?:\/\//i, "")
    .replace(/^www\./i, "")
    .replace(/\/.*$/, "")
    .toLowerCase();
}

function normalizeTimezone(timezone) {
  if (typeof timezone !== "string" || timezone.trim().length === 0) {
    return "America/New_York";
  }

  return timezone.trim();
}

export async function GET(request) {
  try {
    const context = await getAuthContext();
    if (!context) {
      return unauthorizedResponse();
    }

    const { searchParams } = new URL(request.url);
    const status = searchParams.get("status");
    const search = searchParams.get("search");

    const values = [context.agency.id];
    const filters = ["agency_id = $1"];

    if (status === "active" || status === "paused") {
      values.push(status);
      filters.push(`status = $${values.length}`);
    }

    if (search && search.trim().length > 0) {
      values.push(`%${search.trim()}%`);
      filters.push(
        `(name ILIKE $${values.length} OR domain ILIKE $${values.length})`,
      );
    }

    const query = `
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
      WHERE ${filters.join(" AND ")}
      ORDER BY clients.created_at DESC
    `;

    const clients = await sql(query, values);
    return Response.json({ clients });
  } catch (error) {
    console.error("GET /api/clients error", error);
    return Response.json({ error: "Could not load clients" }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const context = await getAuthContext();
    if (!context) {
      return unauthorizedResponse();
    }

    const body = await request.json();
    const name = typeof body?.name === "string" ? body.name.trim() : "";
    const domain = normalizeDomain(body?.domain);
    const timezone = normalizeTimezone(body?.timezone);

    if (!name) {
      return Response.json(
        { error: "Client name is required" },
        { status: 400 },
      );
    }

    if (!domain || !domain.includes(".")) {
      return Response.json(
        { error: "A valid domain is required" },
        { status: 400 },
      );
    }

    const countRows = await sql`
      SELECT COUNT(*)::int AS total
      FROM clients
      WHERE agency_id = ${context.agency.id} AND status = 'active'
    `;

    const activeClientCount = countRows?.[0]?.total || 0;
    if (activeClientCount >= context.agency.maxClients) {
      return Response.json(
        {
          error: `This agency is limited to ${context.agency.maxClients} active clients`,
        },
        { status: 403 },
      );
    }

    const rows = await sql`
      INSERT INTO clients (agency_id, name, domain, status, health_score, timezone)
      VALUES (${context.agency.id}, ${name}, ${domain}, 'active', 0, ${timezone})
      RETURNING id, name, domain, status, health_score, timezone, created_at, updated_at
    `;

    return Response.json({ client: rows[0] }, { status: 201 });
  } catch (error) {
    console.error("POST /api/clients error", error);

    if (error?.message?.includes("clients_agency_domain_unique_idx")) {
      return Response.json(
        { error: "That client domain already exists" },
        { status: 409 },
      );
    }

    return Response.json({ error: "Could not create client" }, { status: 500 });
  }
}
