// Cloudflare Pages advanced-mode Worker for the Credex frontend (project-router).
//
// The React app calls the backend with relative paths (/api/...), so the
// browser must reach the backend through the frontend's own domain. This
// Worker serves the built frontend and forwards everything else to the
// backend (router-api), passing the visitor's real IP so per-IP rate limits
// and logs work.
//
// Pages environment variables:
//   BACKEND_URL  e.g. https://router-api.credex.rocks
//   PROXY_KEY    shared secret; must equal CREDEX_PROXY_KEY on the EC2 Caddy

const BACKEND_PREFIXES = ['/api/', '/v1/', '/v1beta/', '/pg/', '/mj/']
const PAGE_METHODS = new Set(['GET', 'HEAD'])

function isBackendPath(pathname) {
  return (
    pathname === '/v1' ||
    BACKEND_PREFIXES.some((prefix) => pathname.startsWith(prefix)) ||
    pathname.includes('/mj/')
  )
}

function proxyToBackend(request, env) {
  const incoming = new URL(request.url)
  const backend = new URL(env.BACKEND_URL || 'https://router-api.credex.rocks')
  const target = new URL(incoming.pathname + incoming.search, backend)

  const headers = new Headers(request.headers)
  // Never forward client-supplied proxy headers; Caddy rebuilds them.
  for (const name of ['x-forwarded-for', 'x-real-ip', 'x-credex-client-ip', 'x-credex-proxy-key']) {
    headers.delete(name)
  }
  headers.set('X-Credex-Client-IP', request.headers.get('CF-Connecting-IP') || '')
  if (env.PROXY_KEY) {
    headers.set('X-Credex-Proxy-Key', env.PROXY_KEY)
  }
  headers.set('X-Forwarded-Host', incoming.host)
  headers.set('X-Forwarded-Proto', 'https')

  // Building from the incoming Request carries over method and streamed body.
  const proxied = new Request(target, request)
  return fetch(new Request(proxied, { headers, redirect: 'manual' }))
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url)

    if (isBackendPath(url.pathname) || !PAGE_METHODS.has(request.method)) {
      return proxyToBackend(request, env)
    }

    // Browser page loads: let Pages serve the file or the SPA's index.html.
    const accept = request.headers.get('Accept') || ''
    if (accept.includes('text/html')) {
      return env.ASSETS.fetch(request)
    }

    // Other GETs: a real static file if one exists; otherwise it is an API
    // or plugin route, which the backend handles. (Pages answers unknown
    // paths with index.html, so an HTML response here means "not a file".)
    const asset = await env.ASSETS.fetch(request)
    const contentType = asset.headers.get('Content-Type') || ''
    if (asset.status === 404 || contentType.includes('text/html')) {
      return proxyToBackend(request, env)
    }
    return asset
  },
}
