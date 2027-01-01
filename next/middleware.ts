import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'

import { i18n } from '@/i18n.config'

import { match as matchLocale } from '@formatjs/intl-localematcher'
import Negotiator from 'negotiator'

function getLocale(request: NextRequest): string | undefined {
  const negotiatorHeaders: Record<string, string> = {}
  request.headers.forEach((value, key) => (negotiatorHeaders[key] = value))

  const locales = [...i18n.locales]
  const languages = new Negotiator({ headers: negotiatorHeaders })
    .languages()
    .filter(l => l !== '*')

  const locale = matchLocale(languages, locales, i18n.defaultLocale)
  return locale
}

function getLocaleFromPath(pathname: string): string | null {
  for (const locale of i18n.locales) {
    if (pathname.startsWith(`/${locale}/`) || pathname === `/${locale}`) {
      return locale;
    }
  }
  return null;
}

function isForwardedServerAction(request: NextRequest, pathname: string): boolean {
  return request.method === 'POST'
    && (pathname === '/[locale]' || pathname.startsWith('/[locale]/'))
    && request.headers.get('x-action-forwarded') === '1'
    && request.headers.has('next-action');
}

const publicRoutes = [
  '/login',
  '/register',
  '/forgot-password',
  '/reset-password',
  '/verify-email',
];

const patientRoutes = ['/dashboard/patient', '/complete-profile'];
const clinicianRoutes = ['/dashboard/clinician'];
const adminRoutes = ['/dashboard/admin'];

function isRouteMatch(pathname: string, patterns: string[]): boolean {
  return patterns.some(pattern => pathname.startsWith(pattern));
}

export function middleware(request: NextRequest) {
  const pathname = request.nextUrl.pathname
  if (pathname === '/uploads' || pathname.startsWith('/uploads/')) {
    return new NextResponse(null, {
      status: 404,
      headers: { 'Cache-Control': 'no-store' },
    })
  }
  const pathnameIsMissingLocale = i18n.locales.every(
    locale => !pathname.startsWith(`/${locale}/`) && pathname !== `/${locale}`
  )

  // Forward the active locale to server components so the root layout can set
  // the correct <html lang> during SSR. Clone the incoming headers so existing
  // request headers (auth, cookies, etc.) are preserved.
  const requestHeaders = new Headers(request.headers)

  // Next forwards server actions to a worker route pattern such as
  // /[locale]/dashboard/... . Redirecting that internal POST breaks the
  // forwarded request body, so let it reach the action handler. Each server
  // action enforces its own authorization.
  if (isForwardedServerAction(request, pathname)) {
    return NextResponse.next()
  }

  // Layer 1: i18n (existing logic)
  if (pathnameIsMissingLocale) {
    const locale = getLocale(request)
    const redirectUrl = request.nextUrl.clone()
    redirectUrl.pathname = `/${locale}${pathname.startsWith('/') ? '' : '/'}${pathname}`
    return NextResponse.redirect(redirectUrl)
  }

  // Layer 2: Auth protection — only for routes WITH a locale prefix
  const locale = getLocaleFromPath(pathname);
  if (!locale) {
    return NextResponse.next();
  }

  requestHeaders.set('x-locale', locale)

  // Strip locale to check the actual route
  const pathWithoutLocale = pathname.replace(`/${locale}`, '') || '/';

  // Public routes — always accessible
  if (publicRoutes.some(route => pathWithoutLocale.startsWith(route))) {
    return NextResponse.next({ request: { headers: requestHeaders } });
  }

  // Protected routes — check session cookie existence
  const sessionCookie = request.cookies.get('better-auth.session_token') 
    || request.cookies.get('__Secure-better-auth.session_token')
    || request.cookies.get('__session');

  const isProtectedRoute = patientRoutes.some(r => pathWithoutLocale.startsWith(r))
    || clinicianRoutes.some(r => pathWithoutLocale.startsWith(r))
    || adminRoutes.some(r => pathWithoutLocale.startsWith(r));

  if (isProtectedRoute && !sessionCookie) {
    const loginUrl = new URL(`/${locale}/login`, request.url);
    loginUrl.searchParams.set('redirect', pathname);
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next({ request: { headers: requestHeaders } });
}

export const config = {
  // Legacy public uploads are matched separately so they can be denied before
  // Next serves files from the public directory.
  matcher: [
    '/uploads/:path*',
    '/((?!api|_next/static|_next/image|favicon.ico|icon|apple-icon|manifest.webmanifest|robots.txt|sitemap.xml|images|logo\\.png|og-default\\.png|favicon|.*\\.(?:png|jpe?g|gif|svg|webp|avif|ico|pdf|woff2?|ttf|otf|txt|xml|webmanifest)$).*)',
  ],
}
