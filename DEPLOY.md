# Going online

Nothing in this folder puts the app online by itself. You need a server that can run a Docker image (or
Node.js 22), a PostgreSQL 17 database, and a web address. Choose an Indian region for both.

## Before you start

- [ ] Get advice on your duties for health records, including India's DPDP Act: consent, how long you keep
      records, and what to do after a leak.
- [ ] Ask your accountant which services are exempt from GST, and set the rates under Treatments.
- [ ] Keep the code in a **private** repository.

## 1. Settings

Set these on the server. Never put them in the code, and never reuse the values from your own computer.

| Name | Value |
|---|---|
| `DATABASE_URL` | From your database provider. Add `?sslmode=require` if the database is on another machine. |
| `SESSION_SECRET` | Run `openssl rand -hex 32`. The app won't start if it's short. Changing it signs everyone out. |
| `BACKUP_KEY` | Run `openssl rand -hex 32` again. **Keep a copy in your password manager.** If you lose it, no backup can be opened. |
| `BACKUP_DIR` | Already `/backups` in the Docker image |
| `LICENSE_PUBLIC_KEY` | Leave out unless you sell licenses |

## 2. Start it

```bash
docker build -t hms .
```

```bash
docker run -d --name hms --restart unless-stopped --env-file live.env -v hms-backups:/backups -p 127.0.0.1:3000:3000 hms
```

It updates the tables, then starts. Keep `live.env` readable only by you, and out of Git.

**Without Docker:** `npm ci`, `npm run build`, then in `apps/web`: `npm run migrate` and `npm run start`.

## 3. HTTPS and the web address

Put a web server such as Caddy or nginx, or your host's load balancer, in front of port 3000. It must:

- [ ] use HTTPS. Sign-in doesn't work without it.
- [ ] pass on the original `Host`
- [ ] add the visitor's address to `X-Forwarded-For`. The app limits wrong PINs per address, using the **last**
      one. If you have two layers, such as Cloudflare and nginx, make nginx send the real visitor's address.
- [ ] be the only way in: port 3000 and the database must not be open to the internet

Caddy does all of this with:

```text
hms.example.com {
    reverse_proxy 127.0.0.1:3000
}
```

## 4. Create your hospital

```bash
docker exec hms npm run -s create-hospital -- "Hospital name" "City"
```

It shows the hospital code and a first PIN, **once**. Sign in, choose your own PIN, fill in Settings, then add
staff, rooms and treatments. A live system never gets demo data or the PIN `1234`.

## 5. Backups

Run this every night, for example with cron:

```bash
docker exec hms npm run -s backup create
```

It keeps the newest 30.

- [ ] Copy the files to **another place**, such as storage with a different provider. A backup on the same
      server is lost with the server.
- [ ] Test one now and every month, on your own computer or a test server, using the live `BACKUP_KEY`:
      `npm run backup check <file>`. It needs a database user that may create databases.
- [ ] Also switch on your database provider's own backups. The nightly file can miss up to a day.

To recover, make an empty database, point `DATABASE_URL` at it, run `npm run migrate`, then
`npm run backup restore <file>`, both in `apps/web`.

## 6. Watching it

- [ ] Point a free uptime checker at `https://your-address/api/health`. It answers `{"ok":true}` when the app
      and its database work.
- [ ] If someone sees "Reference: 1a2b3c4d", find that in `docker logs hms` for the full error.
- [ ] Look through the Activity log every week for refusals and wrong PINs.

## 7. Before real patients

- [ ] Open the site from a phone that isn't on your network. It should ask for the hospital code.
- [ ] Every person has their own profile. Shared ones make the activity log useless.
- [ ] Give each person only what they need under Staff access, and remove people's profiles when they leave.
- [ ] Have someone independent test the security.

## Updating

Run `npm test`, make a backup, build the image again, and restart. `.github/workflows/ci.yml` also runs every
check on GitHub each time you push. It doesn't put anything online.
