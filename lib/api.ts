import { NextResponse, type NextRequest } from 'next/server';
import { connectDB } from './db';
import { HttpError } from './helpers';

export interface RouteContext<T = Record<string, never>> {
  params: Promise<T>;
}

type RouteHandler<T> = (req: NextRequest, ctx: RouteContext<T>) => Promise<Response>;

export const json = <T>(data: T, status = 200): NextResponse => NextResponse.json(data, { status });

export async function readJson<T = Record<string, unknown>>(req: NextRequest): Promise<T> {
  try {
    return (await req.json()) as T;
  } catch {
    return {} as T;
  }
}

function errorResponse(error: unknown): NextResponse {
  if (error instanceof HttpError) {
    return NextResponse.json({ message: error.message }, { status: error.status });
  }

  const err = error as {
    code?: number;
    name?: string;
    status?: number;
    message?: string;
    errors?: Record<string, { message: string }>;
  };

  if (err.code === 11000) {
    return NextResponse.json({ message: 'That email address is already in use' }, { status: 409 });
  }
  if (err.name === 'ValidationError' && err.errors) {
    return NextResponse.json(
      { message: Object.values(err.errors).map((e) => e.message).join(', ') },
      { status: 400 },
    );
  }
  if (err.name === 'CastError') {
    return NextResponse.json({ message: 'Invalid ID' }, { status: 400 });
  }
  if (err.status) {
    return NextResponse.json({ message: err.message || 'Request failed' }, { status: err.status });
  }

  const configurationError =
    err.message &&
    /^(JWT_SECRET|MONGO_URI|DEMO_MONGO_URI|DEMO_MODE|Set INITIAL_ADMIN|Could not validate)/.test(err.message);

  console.error(`${configurationError ? 'API configuration' : 'API'} failed:`, error);
  if (configurationError) {
    return NextResponse.json(
      { message: 'API is not ready. Check the server environment configuration.' },
      { status: 503 },
    );
  }
  return NextResponse.json({ message: 'Something went wrong on the server' }, { status: 500 });
}

/**
 * Wraps a route handler with database connection, startup checks and
 * consistent JSON error handling.
 */
export function route<T = Record<string, never>>(handler: RouteHandler<T>) {
  return async (req: NextRequest, ctx: RouteContext<T>): Promise<Response> => {
    try {
      await connectDB();
      return await handler(req, ctx);
    } catch (error) {
      return errorResponse(error);
    }
  };
}
