import { existsSync, readFileSync } from 'fs';

/**
 * Escapes HTML special characters to prevent reflected or stored XSS in server-rendered pages.
 */
export function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Applies defensive HTTP security headers and disables framework fingerprinting.
 */
export function applySecurityHeaders(app) {
  app.disable('x-powered-by');
  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'no-referrer');
    next();
  });
}

/**
 * Attaches SIGTERM/SIGINT handlers that drain connections cleanly and enforce a hard timeout fallback.
 */
export function attachGracefulShutdown(server, { serviceName = 'cia3-service', onShutdown, timeoutMs = 10000 } = {}) {
  let shuttingDown = false;

  const shutdown = (signal) => {
    if (shuttingDown) {
      return;
    }
    shuttingDown = true;

    if (typeof onShutdown === 'function') {
      onShutdown(signal);
    }

    console.log(`[${serviceName}] Received ${signal}; draining HTTP connections...`);

    const forceTimer = setTimeout(() => {
      console.error(`[${serviceName}] Shutdown drain exceeded ${timeoutMs}ms; forcing exit.`);
      process.exit(1);
    }, timeoutMs);
    forceTimer.unref();

    server.close((err) => {
      clearTimeout(forceTimer);
      if (err) {
        console.error(`[${serviceName}] Error closing HTTP server:`, err.message);
        process.exit(1);
      }
      process.exit(0);
    });

    server.closeIdleConnections?.();
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
  return shutdown;
}

/**
 * Returns true when semantic version is >= 1.1 (used to differentiate rollout themes visually).
 */
export function isElevatedVersion(version) {
  const cleaned = String(version ?? '').trim().replace(/^v/i, '');
  const [majorPart = '1', minorPart = '0'] = cleaned.split('.');
  const major = Number.parseInt(majorPart, 10);
  const minor = Number.parseInt(minorPart, 10);
  if (!Number.isFinite(major) || !Number.isFinite(minor)) {
    return false;
  }
  return major > 1 || (major === 1 && minor >= 1);
}

/**
 * Reads and parses a JSON file safely, returning an empty object if missing or malformed.
 */
export function readJsonSafe(filePath) {
  if (!filePath || !existsSync(filePath)) {
    return {};
  }
  try {
    const parsed = JSON.parse(readFileSync(filePath, 'utf8'));
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

/**
 * Returns the first non-empty string value from candidates.
 */
export function pickNonEmpty(...candidates) {
  for (const candidate of candidates) {
    if (candidate !== undefined && candidate !== null && String(candidate).trim() !== '') {
      return String(candidate);
    }
  }
  return '';
}

/**
 * Parses and clamps the simulated workload delay in milliseconds.
 */
export function parseDelayMs(rawValue, { defaultMs = 45, minMs = 0, maxMs = 1500 } = {}) {
  if (rawValue === undefined || rawValue === null || String(rawValue).trim() === '') {
    return defaultMs;
  }
  const parsed = Number(rawValue);
  if (!Number.isFinite(parsed)) {
    return defaultMs;
  }
  return Math.round(Math.min(Math.max(parsed, minMs), maxMs));
}
