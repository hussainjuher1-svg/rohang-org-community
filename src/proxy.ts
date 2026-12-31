import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import { applySecurityHeaders } from '@/lib/security/headers';

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (pathname.length > 512 || pathname.includes('\0') || pathname.includes('..')) {
    const blocked = NextResponse.json({ error: 'Invalid request path.' }, { status: 400 });
    applySecurityHeaders(blocked.headers, { noStore: true });
    return blocked;
  }

  let response = NextResponse.next({ request });

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (url && key) {
    const supabase = createServerClient(url, key, {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          for (const { name, value } of cookiesToSet) {
            request.cookies.set(name, value);
          }
          response = NextResponse.next({ request });
          for (const { name, value, options } of cookiesToSet) {
            response.cookies.set(name, value, {
              ...options,
              httpOnly: true,
              sameSite: 'lax',
              secure: process.env.NODE_ENV === 'production',
            });
          }
        },
      },
    });
    try {
      await supabase.auth.getUser();
    } catch {
      // Public pages must remain available during an auth-backend outage. Every
      // protected route still calls getUser() itself and rejects on error.
    }
  }

  applySecurityHeaders(response.headers, {
    noStore: pathname.startsWith('/api/'),
  });

  return response;
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
};
