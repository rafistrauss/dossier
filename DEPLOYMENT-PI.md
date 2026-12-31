# Raspberry Pi deployment

Integration branch: `integration/pi-all-open-work`. It merges all three remote work branches, including PR #1. Conflicts with the original 1.9.2 salary snapshot retain the 1.14.0 port, which also supports FreeHire and experience filtering. `Dockerfile.local` is retained for history; this deployment uses the current production Dockerfile so migrations, PWA assets and Chromium match the application.

Run from `/home/pi/dossier`:

```sh
docker/pi/load-image.sh
docker compose -p dossier -f compose.pi.yml up -d --no-build --pull never
docker compose -p dossier -f compose.pi.yml ps
docker compose -p dossier -f compose.pi.yml logs --tail=100
curl -f http://127.0.0.1:3080/api/health
```

The application is bound to loopback port 3080; Caddy provides HTTPS at `dossier.rafistrauss.com`. DNS should be a DNS-only CNAME to `rafistrauss.duckdns.org`, matching the other Pi services. Existing router forwards for ports 80 and 443 serve Caddy.

SQLite, nightly backups and exports persist in the Docker volume `dossier_data`. Do not remove that volume when upgrading. Secrets live in the ignored `.env` file. The generated sign-in password is stored in `/home/pi/.config/dossier/login-password` with owner-only access. To change it, pipe a new password to `docker run --rm -i dossier:pi-integration hash-password`, replace DOSSIER_PASSWORD in `.env`, and recreate the container. Preserve DOSSIER_SECRET because it encrypts saved keys.

AI provider and job-search settings can be configured after sign-in. No provider credentials are preconfigured.

## Deploy from Settings

Merge the desired upstream release into the integration branch, review it and push it to origin. Wait for the Pi image workflow to succeed before deploying. GitHub Actions builds the production image on ARM64, tests startup against a disposable database and publishes a prerelease named for the commit. The image and checksum are public. Keep credentials in the ignored .env file.

The worker fast-forwards a clean checkout to the published branch. It downloads the archive for that exact commit, verifies its checksum, architecture and revision, and takes a SQLite backup in the persistent volume at /data/deployment-backups before replacing the running app. A missing image leaves the current app running. After startup the worker checks the app version and database health before recording the revision in .git/dossier-deployed.

Enable the worker as the Pi user with Docker access. Take a backup of the live app before the first deployment.

```sh
cd /home/pi/dossier
install -d -m 700 "$HOME/.local/state/dossier-update"
install -d "$HOME/.config/systemd/user"
install -m 644 docker/pi/dossier-update.{service,timer} "$HOME/.config/systemd/user/"
systemctl --user daemon-reload
systemctl --user enable --now dossier-update.timer
loginctl enable-linger "$USER"
docker/pi/load-image.sh
docker compose -p dossier -f compose.pi.yml -f docker/pi/compose.update.yml up -d --no-build --pull never --wait
```

Open **Settings → About → Deploy update** while signed in. The card shows whether the request is pending, succeeded, or failed. Check `journalctl --user -u dossier-update.service` for deployment output. Keep using both Compose files for subsequent manual deployments so the updater stays connected.
