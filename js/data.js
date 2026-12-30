/*
 * Request simulator data for the FluxGateShield project.
 *
 * GATEWAY_CHECKS lists the checks in the order the gateway runs them.
 * Each scenario says at which check (index into GATEWAY_CHECKS) the
 * request gets its answer, and what that answer is.
 */

window.GATEWAY_CHECKS = [
  "Match the route",
  "IP filter and CORS",
  "HTTP method allowed",
  "API key or JWT",
  "Rate limit and quota",
  "Firewall rules",
  "Response cache",
  "Idempotency key",
  "Bulkhead, circuit breaker",
  "SSRF guard",
  "Forward to backend"
];

window.SIMULATOR_SCENARIOS = [
  {
    label: "A normal payment",
    request: "POST /acme/orders\nIdempotency-Key: pay-123",
    stop: 10,
    status: "200 OK",
    ok: true,
    note: "Every check passes, the backend answers, and the answer is saved under pay-123."
  },
  {
    label: "The client retries it",
    request: "POST /acme/orders\nIdempotency-Key: pay-123",
    stop: 7,
    status: "200 Idempotent-Replayed: true",
    ok: true,
    note: "Same key and same body, so the saved answer comes back. The backend is never called again."
  },
  {
    label: "Same key, new amount",
    request: "POST /acme/orders\nIdempotency-Key: pay-123\n{\"amount\": 99}",
    stop: 7,
    status: "422 body does not match",
    ok: false,
    note: "The body hash differs from the first request, so the key cannot be reused for a different payment."
  },
  {
    label: "Too many calls",
    request: "GET /acme/orders/1\n6th call, limit is 5 a minute",
    stop: 4,
    status: "429 RATE_LIMITED",
    ok: false,
    note: "The count lives in Redis, so it holds even when the calls land on different gateways."
  },
  {
    label: "Redis goes down",
    request: "GET /acme/orders/1\nRedis unavailable",
    stop: 4,
    status: "503 POLICY_UNAVAILABLE",
    ok: false,
    note: "The gateway fails closed: if it cannot check the limit, it does not let traffic through."
  },
  {
    label: "Route to an internal host",
    request: "GET /acme/internal\ntarget resolves to a private IP",
    stop: 9,
    status: "403 blocked",
    ok: false,
    note: "The resolved address is checked at call time, not only when the route was saved."
  }
];
