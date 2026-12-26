import { NextRequest, NextResponse } from "next/server";
import { safe, fail } from "@/lib/http";
import { current, ensure } from "@/lib/db";
import { perform } from "@/lib/actions";
export async function POST(r: NextRequest) {
  try {
    safe(r);
    ensure(
      Number(r.headers.get("content-length")) < 4_000_000,
      "Dados muito extensos.",
      413,
    );
    const token = r.cookies.get("eprest")?.value || "";
    const { action, ...values } = await r.json();
    const {
      token: newToken,
      logout,
      ...result
    } = await perform(action, values, await current(token), token);
    const res = NextResponse.json(result);
    if (newToken || logout)
      res.cookies.set("eprest", newToken || "", {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        secure: r.headers.get("origin")?.startsWith("https:"),
        maxAge: logout ? 0 : 43200,
      });
    return res;
  } catch (e) {
    return fail(e);
  }
}
