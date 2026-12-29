# Going online

There are two ways: **on Vercel**, below, or on [your own server](#on-your-own-server). Do the
[checks before real patients](#before-real-patients) either way.

## Before you start

- [ ] Get advice on your duties for health records, including India's DPDP Act: consent, how long you keep
      records, and what to do after a leak.
- [ ] Ask your accountant which services are exempt from GST, and set the rates under Treatments.
- [ ] Keep the code in a **private** repository.

## On Vercel

### 1. Change the database password

If it was ever pasted in a chat, email or document, reset it in Aiven first. Put the new address in
`apps/web/.env` on your computer.

### 2. Create your real hospital

Run these on your computer, in the project folder. They work on the database in `apps/web/.env`.

```bash
npm run create-hospital -- "Hospital name" "City"
```

It shows the hospital code and a first PIN, **once**. Write both down. Then delete the demo hospital:

```bash
npm run remove-demo
```

It shows what will be deleted and asks first. If you skip this, demo staff still can't sign in on the live site:
it refuses the PIN `1234` and any other PIN that's easy to guess.

### 3. Set up the project in Vercel

| Setting | Value |
|---|---|
| Repository | your private GitHub repository |
| **Root Directory** | `apps/web` |
| Framework | Next.js. Leave the build settings as they are. |

Add these under **Environment Variables**, for **Production only**. With them, a preview of unfinished code
would work on your live data.

| Name | Value |
|---|---|
| `DATABASE_URL` | The Aiven address, ending in `?sslmode=require`. Leave out `connection_limit`: the app sets it. |
| `SESSION_SECRET` | A new value from `openssl rand -hex 32`, not the one on your computer |

Vercel's free plan is for personal, non-commercial use, so a hospital needs a paid one. Check their current terms.

### 4. Deploy

Each push to `main` updates the live site. The database's tables are updated first; if that fails, the old
version stays online. Vercel doesn't run the tests, so run `npm test` before you push.

Open the site and sign in with the hospital code, "Hospital Facility Admin" and the first PIN.

### 5. Keep your computer off the live data

Once real patients are in it, switch `DATABASE_URL` in your own `apps/web/.env` back to the local database. Keep
the live address in a separate file, `apps/web/.env.live`, which Git also ignores.

### 6. Backups

Vercel can't keep files, so run this every day on a computer you control:

```bash
npm run backup:live
```

It reads `apps/web/.env.live`, which needs `DATABASE_URL` and `BACKUP_KEY`. Copy the files in
`apps/web/backups` somewhere else too, and keep `BACKUP_KEY` in a password manager. Also check which backups
your Aiven plan makes itself.

### Good to know

- **Region:** `apps/web/vercel.json` runs the app in Sydney (`syd1`), because the database is there. The two must
  be close together. If you move the database to India, change it to Mumbai, `bom1`. That's better for speed and
  keeps health records in the country.
- **Connections:** the Aiven plan allows 20 in all. Each running copy of the app takes 2.
- **Who can connect:** Vercel has no fixed addresses on ordinary plans, so the database must accept connections
  from anywhere. That makes a strong, secret password essential.

## On your own server

You need a server that can run a Docker image (or Node.js 22), a PostgreSQL 17 or newer database, and a web
address. Choose an Indian region for both.

### 1. Settings

Set these on the server. Never put them in the code, and never reuse the values from your own computer.

| Name | Value |
|---|---|
| `DATABASE_URL` | From your database provider. Add `?sslmode=require` if the database is on another machine. |
| `SESSION_SECRET` | Run `openssl rand -hex 32`. The app won't start if it's short. Changing it signs everyone out. |
| `BACKUP_KEY` | Run `openssl rand -hex 32` again. **Keep a copy in your password manager.** If you lose it, no backup can be opened. |
| `BACKUP_DIR` | Already `/backups` in the Docker image |
| `LICENSE_PUBLIC_KEY` | Leave out unless you sell licenses |

### 2. Start it

```bash
docker build -t hms .
```

```bash
docker run -d --name hms --restart unless-stopped --env-file live.env -v hms-backups:/backups -p 127.0.0.1:3000:3000 hms
```

It updates the tables, then starts. Keep `live.env` readable only by you, and out of Git.

**Without Docker:** `npm ci`, `npm run build`, then in `apps/web`: `npm run migrate` and `npm run start`.

### 3. HTTPS and the web address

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

### 4. Create your hospital

```bash
docker exec hms npm run -s create-hospital -- "Hospital name" "City"
```

It shows the hospital code and a first PIN, **once**. Sign in, choose your own PIN, fill in Settings, then add
staff, rooms and treatments. A live system never gets demo data or the PIN `1234`.

### 5. Backups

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

### 6. Watching it

- [ ] Point a free uptime checker at `https://your-address/api/health`. It answers `{"ok":true}` when the app
      and its database work.
- [ ] If someone sees "Reference: 1a2b3c4d", find that in `docker logs hms` for the full error.
- [ ] Look through the Activity log every week for refusals and wrong PINs.

## Before real patients

- [ ] Open the site from a phone that isn't on your network. It should ask for the hospital code.
- [ ] Every person has their own profile. Shared ones make the activity log useless.
- [ ] Give each person only what they need under Staff access, and remove people's profiles when they leave.
- [ ] Have someone independent test the security.

### Updating your own server

Run `npm test`, make a backup, build the image again, and restart. Nothing runs the tests
for you when you push, so run them first.
