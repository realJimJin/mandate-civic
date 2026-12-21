import { firebase } from "./identity";
import { service, type Database } from "./service";
declare const APP_HTML: string;
const worker = {
  async fetch(
    request: Request,
    env: { DB: Database; FIREBASE_PROJECT?: string; FIREBASE_API_KEY?: string },
  ) {
    const url = new URL(request.url);
    if (url.pathname.startsWith("/api/mandate/"))
      return service(
        request,
        env.DB,
        firebase(env.FIREBASE_PROJECT, env.FIREBASE_API_KEY),
      );
    if (url.pathname !== "/" && url.pathname !== "/index.html")
      return new Response("Not found", { status: 404 });
    if (!["HEAD", "GET"].includes(request.method))
      return new Response(null, { status: 405 });
    return new Response(request.method === "HEAD" ? null : APP_HTML, {
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "no-cache",
        "Content-Security-Policy":
          "frame-ancestors 'none'; base-uri 'none'; object-src 'none'",
        "Referrer-Policy": "no-referrer",
        "X-Content-Type-Options": "nosniff",
        "X-Frame-Options": "DENY",
      },
    });
  },
};

export default worker;
