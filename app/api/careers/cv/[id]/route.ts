import { NextRequest, NextResponse } from "next/server";
import { verifySessionToken } from "@/lib/auth";
import {
  isValidApplicationId,
  readCvFile,
  verifyCvToken,
} from "@/lib/cv-storage";
import { SESSION_COOKIE_NAME } from "@/proxy";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  if (!isValidApplicationId(id)) {
    return NextResponse.json({ error: "Invalid CV reference ID." }, { status: 400 });
  }

  // Authorize via signed expiring URL token (for Teams clicks) OR active site login session
  const { searchParams } = request.nextUrl;
  const hasValidToken = verifyCvToken(
    id,
    searchParams.get("exp"),
    searchParams.get("token")
  );

  let hasValidSession = false;
  if (!hasValidToken) {
    const secret = process.env.SITE_PASSWORD_SECRET?.trim() || "";
    const cookie = request.cookies.get(SESSION_COOKIE_NAME)?.value;
    hasValidSession = await verifySessionToken(cookie, secret);
  }

  if (!hasValidToken && !hasValidSession) {
    return NextResponse.json(
      { error: "Unauthorized or expired CV link." },
      { status: 403 }
    );
  }

  const result = await readCvFile(id);

  if (result.status === "expired") {
    return NextResponse.json(
      { error: "This CV has passed its 30-day retention period and was automatically deleted." },
      { status: 410 }
    );
  }

  if (result.status === "missing") {
    return NextResponse.json({ error: "CV file not found." }, { status: 404 });
  }

  const safeFilename = result.originalName.replace(/[^\x20-\x7E]/g, "_");

  return new NextResponse(new Uint8Array(result.buffer), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${safeFilename}"`,
      "Content-Length": String(result.buffer.length),
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store, max-age=0",
    },
  });
}
