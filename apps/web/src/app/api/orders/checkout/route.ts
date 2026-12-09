import { NextResponse } from 'next/server';
import { config } from '@/lib/config';
import { getOrCreateCartId } from '@/lib/cart';
import { trace, SpanStatusCode } from '@opentelemetry/api';

export async function POST(req: Request) {
  const { cartId } = await getOrCreateCartId();
  const body = await req.json();

  try {
    const res = await fetch(`${config.apiUrl}/orders/checkout`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-user-id': cartId,
      },
      body: JSON.stringify(body),
    });

    const data = await res.json();

    if (!res.ok) {
      // 👇 Record the failed response status in the trace
      const span = trace.getActiveSpan();
      if (span) {
        span.setStatus({
          code: SpanStatusCode.ERROR,
          message: `Orders API returned ${res.status}`,
        });
      }
      return NextResponse.json(data, { status: res.status });
    }

    return NextResponse.json(data);
  } catch (error) {
    // 👇 Record the network exception in the trace
    const span = trace.getActiveSpan();
    if (span) {
      span.recordException(error as Error);
      span.setStatus({ code: SpanStatusCode.ERROR, message: 'Network failure to Orders API' });
    }

    return NextResponse.json({ message: 'Failed to connect to Orders Service' }, { status: 500 });
  }
}
