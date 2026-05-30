import { auth } from "@/auth";
import sql from "@/app/api/utils/sql";

export function unauthorizedResponse() {
  return Response.json({ error: "Unauthorized" }, { status: 401 });
}

export function forbiddenResponse() {
  return Response.json({ error: "Forbidden" }, { status: 403 });
}

function buildDefaultAgencyName(user) {
  const name = typeof user?.name === "string" ? user.name.trim() : "";
  if (name) {
    return `${name}'s Agency`;
  }

  const email = typeof user?.email === "string" ? user.email.trim() : "";
  if (email) {
    return `${email.split("@")[0]}'s Agency`;
  }

  return "ScaleMore Agency";
}

async function fetchContextForAuthUser(authUserId) {
  const rows = await sql`
    SELECT
      users.id AS user_id,
      users.auth_user_id,
      users.email,
      users.name,
      users.role,
      agencies.id AS agency_id,
      agencies.name AS agency_name,
      agencies.plan,
      agencies.max_clients
    FROM users
    INNER JOIN agencies ON agencies.id = users.agency_id
    WHERE users.auth_user_id = ${authUserId}
    LIMIT 1
  `;

  return rows?.[0] || null;
}

async function ensureAgencyUser(sessionUser) {
  const authUserId = sessionUser?.id;
  const email = typeof sessionUser?.email === "string" ? sessionUser.email : "";
  const name = typeof sessionUser?.name === "string" ? sessionUser.name : null;

  const existing = await fetchContextForAuthUser(authUserId);
  if (existing) {
    if (existing.email !== email || existing.name !== name) {
      await sql`
        UPDATE users
        SET email = ${email}, name = ${name}
        WHERE auth_user_id = ${authUserId}
      `;
      return fetchContextForAuthUser(authUserId);
    }
    return existing;
  }

  const agencyName = buildDefaultAgencyName(sessionUser);
  const agencyRows = await sql`
    INSERT INTO agencies (name, plan, max_clients)
    VALUES (${agencyName}, 'starter', 50)
    RETURNING id
  `;
  const agencyId = agencyRows[0].id;

  await sql`
    INSERT INTO users (agency_id, auth_user_id, email, name, role)
    VALUES (${agencyId}, ${authUserId}, ${email}, ${name}, 'admin')
    ON CONFLICT (auth_user_id) DO UPDATE
    SET email = EXCLUDED.email, name = EXCLUDED.name
  `;

  return fetchContextForAuthUser(authUserId);
}

export async function getAuthContext() {
  const session = await auth();

  if (!session?.user?.id) {
    return null;
  }

  const appUser = await ensureAgencyUser(session.user);
  if (!appUser) {
    return null;
  }

  return {
    session,
    user: {
      id: appUser.user_id,
      authUserId: appUser.auth_user_id,
      email: appUser.email,
      name: appUser.name,
      role: appUser.role,
    },
    agency: {
      id: appUser.agency_id,
      name: appUser.agency_name,
      plan: appUser.plan,
      maxClients: appUser.max_clients,
    },
  };
}

export function requireAdmin(context) {
  return context?.user?.role === "admin";
}
