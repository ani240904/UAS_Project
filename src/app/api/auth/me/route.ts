import { NextResponse } from "next/server";
import { getVerifiedUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getVerifiedUser();
  return NextResponse.json({
    authenticated: Boolean(user),
    user,
  });
}
