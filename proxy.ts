import { NextRequest, NextResponse } from "next/server";
export function proxy(req: NextRequest) {
  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const dev = process.env.NODE_ENV === "development";
  const deployed = process.env.EPREST_ENV === "production";
  const restricted =
    /^\/(?:apostila|portal|conta|admin|cadastro|entrar|recuperar-senha)(?:\/|$)/.test(
      req.nextUrl.pathname,
    );
  const google = "https://accounts.google.com";
  const policy = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic' ${google}/gsi/client${dev ? " 'unsafe-eval'" : ""}`,
    `style-src 'self' 'unsafe-inline' ${google}/gsi/style`,
    "font-src 'self' data:",
    "img-src 'self' data: blob:",
    "object-src 'none'",
    "media-src 'self' blob:",
    "base-uri 'none'",
    "form-action 'self'",
    `frame-src ${google}/gsi/`,
    `connect-src 'self' ${google}/gsi/ ${dev ? "ws: wss:" : ""}`,
    deployed ? "frame-ancestors 'none'" : "frame-ancestors 'self'",
    ...(deployed ? ["upgrade-insecure-requests"] : []),
  ].join("; ");
  const headers = new Headers(req.headers);
  headers.set("x-nonce", nonce);
  headers.set("Content-Security-Policy", policy);
  const res = NextResponse.next({ request: { headers } });
  res.headers.set("Content-Security-Policy", policy);
  if (req.nextUrl.pathname === "/apostila") {
    res.headers.set("Referrer-Policy", "no-referrer");
    res.headers.set("X-Frame-Options", "DENY");
    res.headers.set(
      "Content-Security-Policy",
      policy.replace(/frame-ancestors '[^']*'/, "frame-ancestors 'none'"),
    );
  }
  res.headers.set("Cache-Control", "private, no-store, max-age=0");
  res.headers.set("Cross-Origin-Opener-Policy", "same-origin-allow-popups");
  if (!deployed || restricted || process.env.EPREST_INDEX !== "1")
    res.headers.set("X-Robots-Tag", "noindex, nofollow");
  return res;
}
export const config = {
  matcher: [
    "/((?!api/|api$|upload|estudio$|leitura$|apostilas$|arquivo/|health|_next/static|_next/image|fotos/|icon.svg|favicon.ico).*)",
  ],
};
