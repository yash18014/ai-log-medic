const NORMAL_LOGS = [
  { level: 'INFO', service: 'api-gateway', message: 'GET /api/v2/health 200 OK - latency=14ms upstream=node-worker-1' },
  { level: 'INFO', service: 'auth-service', message: 'JWT token verified for session_id=usr_9482a latency=6ms' },
  { level: 'INFO', service: 'postgres-primary', message: 'Connection pool status: active=18/100 idle=82 waiting=0' },
  { level: 'INFO', service: 'nginx-ingress', message: 'TLSv1.3 handshake completed client=103.24.88.12 cipher=TLS_AES_256_GCM_SHA384' },
  { level: 'WARN', service: 'redis-cache', message: 'Memory usage reached 74% (1.48GB / 2.00GB) - LRU eviction active' },
  { level: 'INFO', service: 'worker-queue', message: 'Processed batch job #4491 (42 events) in 118ms' },
  { level: 'INFO', service: 'cloud-backup', message: 'Incremental snapshot synced to object storage (checksum verified)' },
  { level: 'WARN', service: 'node-backend', message: 'Event loop lag spike detected: 38ms during report aggregation' },
];

export const INCIDENT_SCENARIOS = {
  ssl_expiry: {
    service: 'nginx-ingress',
    level: 'CRITICAL',
    message: `CRITICAL [nginx-ingress] SSL_ERROR_EXPIRED_CERT_ALERT: TLS handshake failed for api.production.internal
  at TLSSocket.onConnectSecure (node:_tls_wrap:1674:34)
  Error: certificate has expired (notAfter=Nov 23 00:00:00 2026 GMT) | HTTP 526 Origin SSL Validation Failed`,
  },
  db_pool: {
    service: 'postgres-primary',
    level: 'CRITICAL',
    message: `CRITICAL [postgres-primary] SequelizeConnectionAcquireTimeoutError: TimeoutError: ResourceRequest timed out
  FATAL: remaining connection slots are reserved for non-replication superuser connections (active=100/100, waiting=47)
  at ConnectionManager.getConnection (/app/node_modules/sequelize/lib/dialects/postgres/connection-manager.js:142:24)`,
  },
  node_oom: {
    service: 'node-backend-worker',
    level: 'CRITICAL',
    message: `CRITICAL [node-backend-worker] FATAL ERROR: Ineffective mark-compacts near heap limit Allocation failed - JavaScript heap out of memory
  1: 0xb9c310 node::Abort() [/usr/local/bin/node]
  2: 0xa9e8b4 v8::Utils::ReportOOMFailure(v8::internal::Isolate*, char const*, bool)
  Process exited with SIGKILL (Exit Code 137 - OOMKiller invoked)`,
  },
  nginx_502: {
    service: 'nginx-reverse-proxy',
    level: 'CRITICAL',
    message: `CRITICAL [nginx-reverse-proxy] *89214 connect() failed (111: Connection refused) while connecting to upstream
  client: 49.36.112.88, server: app.domain.com, request: "POST /api/v1/orders HTTP/2.0", upstream: "http://127.0.0.1:8000/api/v1/orders"
  HTTP/2.0 502 Bad Gateway - Upstream service unreachable`,
  },
};

export function createLogEntry({ level = 'INFO', service = 'system', message }) {
  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    timestamp: new Date().toISOString(),
    level,
    service,
    message,
  };
}

export function getRandomTelemetryLog() {
  const sample = NORMAL_LOGS[Math.floor(Math.random() * NORMAL_LOGS.length)];
  return createLogEntry(sample);
}
