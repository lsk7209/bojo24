import { NextResponse } from "next/server";
import { matchesIndexNowRevision } from "@lib/indexnow-release";
import { POST as submitIndexNow } from "../route";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const token = process.env.INDEXNOW_PING_SECRET;
  const headers = { "Cache-Control": "no-store" };
  if (!token || request.headers.get("authorization") !== `Bearer ${token}`) {
    return NextResponse.json({ ready: false }, { status: 401, headers });
  }
  const expected = request.headers.get("x-bojo24-expected-revision") ?? "";
  const ready = matchesIndexNowRevision(expected);
  return NextResponse.json({ ready }, { status: ready ? 200 : 409, headers });
}

export async function POST(request: Request) {
  const token = process.env.INDEXNOW_PING_SECRET;
  const headers = { "Cache-Control": "no-store" };
  if (!token || request.headers.get("authorization") !== `Bearer ${token}`) {
    return NextResponse.json({ ok: false }, { status: 401, headers });
  }
  const expected = request.headers.get("x-bojo24-expected-revision") ?? "";
  if (!matchesIndexNowRevision(expected)) {
    return NextResponse.json({ ok: false }, { status: 409, headers });
  }
  return submitIndexNow(request);
}
