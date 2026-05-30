import {
  getAuthContext,
  unauthorizedResponse,
} from "@/app/api/utils/auth-context";

export async function GET() {
  try {
    const context = await getAuthContext();
    if (!context) {
      return unauthorizedResponse();
    }

    return Response.json({
      user: context.user,
      agency: context.agency,
    });
  } catch (error) {
    console.error("GET /api/me error", error);
    return Response.json(
      { error: "Could not load your account" },
      { status: 500 },
    );
  }
}
