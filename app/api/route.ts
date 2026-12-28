import { NextRequest, NextResponse } from "next/server";
import { safe, fail, input } from "@/lib/http";
import { current, hosted, ensure } from "@/lib/db";
import { throttle } from "@/lib/guards";
import { perform } from "@/lib/actions";
import { isIP } from "node:net";
export async function POST(r: NextRequest) {
  try {
    safe(r);
    const token = r.cookies.get("eprest")?.value || "";
    const { action, ...values } = await input(r);
    const actor = await current(token);
    if (hosted) {
      // O proxy confiável substitui este cabeçalho. A porta da aplicação é interna.
      const ip = r.headers.get("x-real-ip") || "";
      ensure(isIP(ip), "Verifique a configuração do proxy de entrada.", 503);
      const auth = [
        "googleStart",
        "googleComplete",
        "googleVerify",
        "register",
        "login",
        "recover",
      ].includes(action);
      if (auth || !actor || action === "group")
        await throttle(
          "ip:" + (auth ? "auth:" : "public:") + ip,
          auth ? 80 : 35,
        );
      if (
        actor &&
        ["mailTest", "mailReply", "mailInbox", "mailState"].includes(action)
      )
        await throttle("mail-panel:" + actor.id, 40);
    }
    const {
      token: fresh,
      logout,
      ...result
    } = await perform(action, values, actor, token);
    const res = NextResponse.json(result, {
      headers: { "Cache-Control": "private, no-store" },
    });
    if (fresh) res.headers.set("x-eprest-new-session", "1");
    if (fresh || logout)
      res.cookies.set("eprest", fresh || "", {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        secure: hosted || r.headers.get("origin")?.startsWith("https:"),
        maxAge: logout ? 0 : 43200,
      });
    return res;
  } catch (e) {
    return fail(e);
  }
}
