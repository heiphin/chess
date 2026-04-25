import { type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/middleware";

export async function proxy(request: NextRequest) {
  return await updateSession(request);
}

export const config = {
  matcher: [
    /*
     * Match all request paths except:
     * - _next/static, _next/image (asset optimization)
     * - favicon.ico, *.svg, *.png, *.jpg, *.jpeg, *.gif, *.webp (static assets)
     * - stockfish.js (web worker)
     */
    "/((?!_next/static|_next/image|favicon.ico|stockfish.js|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
