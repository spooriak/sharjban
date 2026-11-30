# SSL / TLS

Let's Encrypt via certbot (webroot keeps the Nginx config under your control):

```bash
sudo mkdir -p /var/www/letsencrypt
```

```bash
sudo certbot certonly --webroot -w /var/www/letsencrypt -d my.yourdomain.com --agree-tos -m admin@yourdomain.com --no-eff-email
```

The certificate paths match `deploy/nginx-building-finance.conf`
(`/etc/letsencrypt/live/my.yourdomain.com/…`). For the very first issuance, temporarily comment out the
443 server block (the certificate does not exist yet), reload Nginx, run certbot, then restore it.

Renewal: the certbot package installs a systemd timer. Reload Nginx after renewals:

```bash
echo -e '#!/bin/sh\nsystemctl reload nginx' | sudo tee /etc/letsencrypt/renewal-hooks/deploy/reload-nginx.sh && sudo chmod +x /etc/letsencrypt/renewal-hooks/deploy/reload-nginx.sh
```

```bash
sudo certbot renew --dry-run
```

Requirements: `Secure` session cookies and PWA installation both require HTTPS; set `APP_URL` with
`https://`. The WordPress site must also use HTTPS (SSO form posts and webhooks are HTTPS-only).
