# p0ntus

My personal profile site that functions like a tiny MySpace-like platform. Users can publish their own profile, browse members, and leave comments.

## Stack

- [Bun](https://bun.sh/) 1.4
- TanStack Start and TanStack Router with React 19
- Better Auth with the Drizzle adapter, email and password sessions, and Cloudflare Turnstile
- PostgreSQL 17 with Drizzle ORM and committed SQL migrations
- Sharp for administrator avatar uploads
- Nitro with the Bun preset
- Docker Compose for the production shape

## Development

### Requirements

- [Bun](https://bun.sh/) 1.4 or newer
- Docker (for PostgreSQL)
- Cloudflare Turnstile key pair.

### Getting Started

```bash
cp .env.example .env
# Set environment variables in .env
# Generate secrets with: openssl rand -hex 32
bun install

# Start a local PostgreSQL on 127.0.0.1:5432 for development.
docker run --rm -d --name p0ntus-dev-db \
  -e POSTGRES_USER=p0ntus \
  -e POSTGRES_PASSWORD=p0ntus \
  -e POSTGRES_DB=p0ntus \
  -p 127.0.0.1:5432:5432 \
  postgres:17-alpine

bun run db:migrate
bun run dev
```

Open `http://localhost:3000`. Until an administrator exists, ordinary registration is closed. Open `/setup`, enter the value of `BOOTSTRAP_SECRET`, and create the first account. The username must equal `HOME_USERNAME` (`p0ntus` in the example environment). That account becomes the administrator and owns the home profile. The setup marker is written in the same transaction as the profile, so the form can safely retry after a failure. Once the marker exists, `/setup` is closed even if the environment secret remains set.

`HOME_USERNAME` selects which existing profile is shown at `/`. It is protected from renaming and deletion. An empty value renders a configuration notice instead of inventing a profile.

### Design Guidelines

For humans and AI agents:

Read [DESIGN.md](./DESIGN.md) before changing UI. It is the durable authority for palette, type, layout, component states, profile presets, reflow, focus, touch targets, motion, and content rules. The antislop skills in `AGENTS.md` are the filter; the design file is the direction.

### Environment

| Variable | Purpose |
|---|---|
| `APP_ORIGIN` | Public origin, no trailing slash. Better Auth trusted origin and cookie security derive from it. |
| `DATABASE_URL` | PostgreSQL connection string used by the app and migrations. |
| `BETTER_AUTH_SECRET` | Signing secret, 32 characters or more. |
| `BOOTSTRAP_SECRET` | One-time setup secret, 16 characters or more. Never logged. |
| `HOME_USERNAME` | Username of the profile at `/`. |
| `TURNSTILE_SITE_KEY` | Public Turnstile site key, sent to login, signup, and setup pages. |
| `TURNSTILE_SECRET_KEY` | Server-only Turnstile secret. Never sent to the browser. |
| `UPLOAD_DIR` | Directory for administrator-uploaded avatars. `/data/uploads` in Docker. |
| `POSTGRES_PASSWORD` | Compose only: password for the bundled database. |

Startup validation rejects missing or malformed values. Production requires an HTTPS `APP_ORIGIN` and real Turnstile keys.

## Docker

```bash
cp .env.example .env
# Fill in production secrets and keys, and set POSTGRES_PASSWORD.
docker compose up --build
```

Compose starts PostgreSQL and the app, waits for the database health check, runs the committed Drizzle migrations, and only then starts the server. A failed migration stops startup.

**No port is published.** Both services listen only on the compose network; a reverse proxy on the same external `p0ntus` network is what faces the internet. Publishing `5432` would expose the database, because Docker writes its own nat chain that a host firewall never evaluates — so the port stays closed in the compose file rather than relying on firewall rules.

```bash
docker compose logs -f p0ntus
docker compose down
docker compose up -d
```

The container runs as a non-root user. Uploaded files live in `./uploads`; database files live in `./db`. Both are bind mounts, so they can be inspected and dumped without going through Docker.

### Backup and restore

Keep backups outside the repository and Docker build context. Use a directory
accessible only to the deployment user. Database dumps contain private account
data and password hashes.

```bash
# From the Compose directory. Use an absolute path outside the checkout.
backup_dir="$HOME/p0ntus-backups"
umask 077
mkdir -p "$backup_dir"

# Database
docker compose exec -T p0ntus-db pg_dump -U p0ntus -Fc p0ntus > "$backup_dir/p0ntus.dump"
docker compose exec -T p0ntus-db pg_restore -U p0ntus -d p0ntus --clean --if-exists < "$backup_dir/p0ntus.dump"

# Uploaded avatars - a bind mount, so tar reads it directly
tar czf "$backup_dir/uploads.tgz" -C ./uploads .
tar xzf "$backup_dir/uploads.tgz" -C ./uploads
```

The Dockerfile copies only its named inputs. Do not store backups inside
`src/`, `public/`, `drizzle/`, or `scripts/`.

Because both are bind mounts under the compose directory, a filesystem-level backup of `./db` and `./uploads` is also a complete backup — stop the stack first so PostgreSQL's files are consistent.

## Commands

| Command | What it does |
|---|---|
| `bun run dev` | Vite development server on port 3000. |
| `bun run build` | Production build into `.output`. |
| `bun run start` | Starts the built Bun server. |
| `bun run typecheck` | TypeScript check with no emit. |
| `bun run db:generate` | Generates a SQL migration from the Drizzle schema. |
| `bun run db:migrate` | Applies committed migrations. |
| `bun run test` | Runs the Vitest suite. Database tests run when `TEST_DATABASE_URL` is set. |

Database persistence tests need a disposable database:

```bash
docker exec p0ntus-dev-db createdb -U p0ntus p0ntus_test
TEST_DATABASE_URL=postgres://p0ntus:p0ntus@127.0.0.1:5432/p0ntus_test bun run test
```

The tests truncate tables in that database. Do not point `TEST_DATABASE_URL` at a database you want to keep.

## Credits

MSN emoticons are from [bernzrdo/msn-emoticons](https://github.com/bernzrdo/msn-emoticons).
