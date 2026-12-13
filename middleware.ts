import { NextResponse, type NextRequest } from 'next/server';
import { isDemoMode, isReadOnlyDemoRequest } from './lib/config';

export function middleware(request: NextRequest): NextResponse {
  const { pathname } = request.nextUrl;
  if (isReadOnlyDemoRequest(request.method, pathname, isDemoMode())) {
    return NextResponse.json(
      { message: 'This public demo is read-only. Changes are disabled.' },
      { status: 403 },
    );
  }
  return NextResponse.next();
}

export const config = {
  matcher: '/api/:path*',
};
