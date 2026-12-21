import { home } from "../lib/public-library";
import { firebase } from "./identity";
import { service, type Database } from "./service";
declare const APP_HTML: string;
const worker = {
  async fetch(
    request: Request,
    env: {
      DB: Database;
      FIREBASE_PROJECT?: string;
      FIREBASE_API_KEY?: string;
      OWNER_SETUP_EMAIL?: string;
    },
  ) {
    const url = new URL(request.url);
    if (url.pathname.startsWith("/api/mandate/")) {
      const origin = new URL(home).origin;
      if (request.method === "OPTIONS")
        return new Response(null, {
          status: 204,
          headers: {
            "Access-Control-Allow-Origin": origin,
            "Access-Control-Allow-Methods": "GET,POST",
            "Access-Control-Allow-Headers": "Content-Type",
            "Access-Control-Max-Age": "600",
          },
        });
      const response = await service(
        request,
        env.DB,
        firebase(env.FIREBASE_PROJECT, env.FIREBASE_API_KEY),
        env.OWNER_SETUP_EMAIL,
      );
      if (request.method === "POST")
        response.headers.set("Access-Control-Allow-Origin", origin);
      return response;
    }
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
