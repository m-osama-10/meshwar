import { NextResponse, type NextRequest } from "next/server";
import { signOut } from "@/lib/auth";

export async function POST(req: NextRequest) {
  await signOut();
  const url = new URL("/", req.url);
  return NextResponse.redirect(url);
}
export async function GET(req: NextRequest) {
  return POST(req);
}
