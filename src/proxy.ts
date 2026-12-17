import { NextResponse, type NextRequest } from 'next/server';
import { SESSION_COOKIE, verifySession } from './lib/session-token';

/** First line of defence; every admin page and action also re-checks the role server-side. */
export async function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const claims = await verifySession(req.cookies.get(SESSION_COOKIE)?.value);

  if (pathname.startsWith('/admin')) {
    if (!claims || claims.role !== 'admin') {
      const url = req.nextUrl.clone();
      url.pathname = '/account/login';
      url.search = `?next=${encodeURIComponent(pathname)}`;
      return NextResponse.redirect(url);
    }
  }
  if (pathname === '/account' || pathname.startsWith('/account/orders') || pathname.startsWith('/account/addresses')) {
    if (!claims) {
      const url = req.nextUrl.clone();
      url.pathname = '/account/login';
      url.search = `?next=${encodeURIComponent(pathname)}`;
      return NextResponse.redirect(url);
    }
  }
  return NextResponse.next();
}

export const config = { matcher: ['/admin/:path*', '/account', '/account/orders/:path*', '/account/addresses/:path*'] };
