import { NextResponse } from "next/server";

// v1 reads everything from log events; metrics are accepted and dropped so a
// Claude Code install with OTEL_METRICS_EXPORTER=otlp doesn't log export errors.
export function POST() {
  return NextResponse.json({});
}
