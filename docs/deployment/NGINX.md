# Nginx

A complete server block is provided in `deploy/nginx-building-finance.conf`.

```bash
sudo cp deploy/nginx-building-finance.conf /etc/nginx/sites-available/building-finance
```

```bash
sudo sed -i 's/my.yourdomain.com/my.REAL-DOMAIN.com/g' /etc/nginx/sites-available/building-finance
```

```bash
sudo ln -s /etc/nginx/sites-available/building-finance /etc/nginx/sites-enabled/ && sudo nginx -t && sudo systemctl reload nginx
```

What it does:

* HTTP → HTTPS redirect (except the ACME challenge path).
* TLS termination, HSTS, HTTP/2.
* Proxies to the private `127.0.0.1:3000` (the Node port is never exposed; keep it closed in the firewall:
  `sudo ufw allow 'Nginx Full' && sudo ufw deny 3000`).
* Proxy headers: `Host`, `X-Real-IP`, `X-Forwarded-For`, `X-Forwarded-Proto`, `X-Forwarded-Host` (the app
  uses them for client IPs in audit logs/rate limiting and same-origin checks).
* `client_max_body_size 12m` (uploads are limited to `MAX_UPLOAD_MB=10` by the app), 64 KB for webhooks.
* Rate limits: auth endpoints 10 req/min/IP, WordPress endpoints 5 req/s, API 20 req/s (bursts allowed).
* `proxy_buffering off` for `/api/` so exports/streamed responses are not delayed.
* Long-cache headers for immutable `/_next/static/*`; `no-store` for `/sw.js`.
* Custom log format logs `$uri` (path without query string).

The WordPress site keeps its own server block/domain; the two sites share nothing (no shared cookies, no
shared service worker scope).
