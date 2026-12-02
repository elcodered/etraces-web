# React + Vite

## Backend connection per environment

The frontend requests `/api` on its own origin. During `npm run dev`, Vite proxies
these requests to `ETRACES_API_TARGET` (default: `http://127.0.0.1:8000`).
Keep machine-specific settings in `.env.local`, which Git already ignores, rather
than editing `vite.config.js`.

For a development backend listening on port 8001, create `.env.local` with:

```dotenv
ETRACES_API_TARGET=http://127.0.0.1:8001
```

Start your development backend on port 8001 separately, then restart Vite after
changing the environment file. A temporary override also works:

```sh
ETRACES_API_TARGET=http://127.0.0.1:8001 npm run dev
```

Production builds contain static files and do not use Vite's development proxy.
Configure the production web server to forward `/api` to the production backend
(for example `http://127.0.0.1:8000`). Separate backend instances also need their
own database and other environment settings if development data should be isolated.

If an earlier local edit to `vite.config.js` blocks `git pull`, first preserve it:

```sh
git stash push -m "Save local Vite backend configuration" -- vite.config.js
git pull
```

After pulling this configuration change, put the desired backend URL in
`.env.local`. The original configuration remains available in `git stash list`;
there is no need to reapply the old hardcoded proxy edit.

This template provides a minimal setup to get React working in Vite with HMR and some Oxlint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the Oxlint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and Oxlint's TypeScript related rules in your project.


## GitHub Actions deployment

`.github/workflows/deploy.yml` tests pushes and pull requests involving development/main. Pushes to main, including merged development changes, deploy only after tests pass and the repository variable `AUTO_DEPLOY_ENABLED` is set to `true`. Leave it unset while reviewing setup. Main is the release branch; protect it with required pull requests and the `test` check. A manual workflow run deploys only when main is selected.

The API and web have separate workflows. Merge/deploy backward-compatible API changes before frontend changes that depend on them; the pair is not an atomic release. GitHub-hosted runners connect through Tailscale and ordinary SSH. No persistent runner is installed on production.

### GitHub configuration in each repository

Create a `production` Environment restricted to main. For automatic deployment, do not require a manual Environment review. Set Environment variables `DEPLOY_HOST=100.117.86.68` and `DEPLOY_USER=law`. Add Environment secrets:

- `TS_OAUTH_CLIENT_ID` and `TS_OAUTH_SECRET`: a Tailscale OAuth client permitted to create ephemeral devices with `tag:ci`. Define that tag and restrict it to the production server on TCP 22. Configure Tailscale SSH policy too if that feature is enabled.
- `DEPLOY_SSH_KEY`: a dedicated private SSH key whose public key is authorized for the production account.
- `DEPLOY_KNOWN_HOSTS`: the verified SSH host key entry for the production address. Verify its fingerprint through a trusted server session.

See https://tailscale.com/docs/integrations/github/github-action for OAuth setup. Environment settings alone do not enable deployment: the repository-level `AUTO_DEPLOY_ENABLED=true` switch is also required.

### One-time server cutover (review before executing)

The existing server `/home/law/Documents/etraces` is an older combined Git repository. Do not reset, clean, or overwrite it. Reconcile its local-only code into development first. Prepare NEW separate main-branch clones at `/home/law/etraces-production/etraces-api` and `/home/law/etraces-production/etraces-web`. Configure read-only GitHub authentication for server-side `git fetch`. It is separate from the GitHub Actions SSH key.

Install `.github/production.env.example` as `~/.config/etraces/deploy.env` with mode 600, adjusting tool paths. Configure the same file for both workflows. Keep backups outside either clone. For MySQL backups create `~/.config/etraces/mysql-backup.cnf` with mode 600:

```ini
[client]
host=127.0.0.1
port=3306
user=YOUR_BACKUP_USER
password=YOUR_BACKUP_PASSWORD
```

The configured database name and credentials must match Laravel's resolved production database. The backup account must be able to dump tables, routines, triggers, and events. Verify a backup and restoration to a separate database before enabling automation. Arrange off-server copies and backup retention.

Install locked dependencies in both new clones. Preserve the existing production `.env` and APP_KEY, uploaded files and Laravel storage; copy them into the new API clone during a maintenance window with writers stopped so files cannot be missed. Preserve any frontend environment configuration too. Do not use a development `.env` or regenerate APP_KEY. Preserve the original checkout and service definitions for recovery.

The API repository includes `.github/install-production-services.sh`. Running it as `law` after dependencies, environment, storage, and configuration are prepared switches the three existing systemd user services to the new clones, saves their previous unit files, and restarts them. Run it only as the final reviewed cutover step. It keeps ports 8001/5174 and sets `ETRACES_API_TARGET=http://127.0.0.1:8001` for the frontend. Ensure the user's systemd manager remains available after logout. Apply pending API migrations with a verified database backup during that cutover. Smoke-test login and payment orders before setting `AUTO_DEPLOY_ENABLED=true` in both repositories.

### Routine deployment and recovery

The deploy script checks the correct separate Git clone, clean main branch and matching origin. It refuses local changes or unpushed commits and skips superseded main commits. A server-side lock serializes API and web deployments across the two repositories. Only the exact tested commit is deployed using a fast-forward merge.

API deployment enters maintenance, stops the three services, backs up MySQL and records the previous commit, installs Composer production dependencies, clears framework caches, applies pending migrations and restarts services. Web deployment stops only the frontend, records its previous commit, installs npm dependencies, builds assets and restarts the frontend. Both check API health and the login CSRF endpoint through the proxy.

There is downtime during deployment. Hosting retains the existing Artisan/Vite systemd arrangement; the frontend build is checked, while the existing Vite service continues to serve the app. Web-server/PHP-FPM hosting is a separate change.

Failures after deployment starts leave affected services stopped; API maintenance mode stays enabled. Inspect Actions and server logs, repair the issue, then rerun the main workflow. Never restore a database backup without reviewing newer writes. Database migrations are not automatically rolled back. There is no `migrate:fresh`, seeding, `.env` replacement, or destructive Git reset in this pipeline.

Frontend tests use the committed `src/lib/fixtures/butuan-travel-demand.json` snapshot so CI does not need access to the API repository. Refresh that snapshot from the API dataset when intentionally updating expected travel-demand results. The development API target remains port 8000; the production service overrides it to 8001.
