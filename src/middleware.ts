import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";

// Keeps the owner's session fresh and sends signed-out visitors to the sign-in page.
// The real permission check (owner + two-step) happens in requireOwner() on every page and action.
export async function middleware(req: NextRequest) {
  let res = NextResponse.next({ request: req });
  const db = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    cookies: {
      getAll: () => req.cookies.getAll(),
      setAll: (list) => {
        list.forEach(({ name, value }) => req.cookies.set(name, value));
        res = NextResponse.next({ request: req });
        list.forEach(({ name, value, options }) => res.cookies.set(name, value, options));
      },
    },
  });
  // Checks the signed token locally instead of asking the server on every tap.
  const { data } = await db.auth.getClaims();
  const user = data?.claims?.sub ? data.claims : null;
  const open = ["/admin/login", "/admin/verify"].some((p) => req.nextUrl.pathname.startsWith(p));
  if (!user && !open) return NextResponse.redirect(new URL("/admin/login", req.url));
  return res;
}

export const config = { matcher: ["/admin/:path*"] };
