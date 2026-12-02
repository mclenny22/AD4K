# Deployment record

## Live site: STRATO (since 26 November 2026)

- Website: https://www.ad4k.studio/ (the apex domain serves it too)
- Editor: https://www.ad4k.studio/admin
- Hosting: STRATO Hosting Starter. STRATO manages DNS for both addresses, maps
  the domain to the webspace folder `/ad4k-live` and provides the certificate.
- Database: STRATO MariaDB 11.8, labeled AD4K (`dbs16388751`), managed through
  phpMyAdmin under Datenbanken.
- Uploaded media: webspace folder `/ad4k-live/uploads/`.
- Git pushes do **not** update the live site. Uploads over SFTP do.

### What is on the webspace

`python3 scripts/build_upload.py` generates `upload-to-webspace/` with:

- the public website files and `assets/` (from `website/`)
- `admin-assets/` (from `cms/admin/`, the React editor build; `build_upload.py` rebuilds it from `cms/admin-app/` first when npm is installed)
- `api.php`, `.htaccess` and `.user.ini` (from `cms/strato/`)
- `private/`: `.htaccess` (deny all), `dispatch.py`, the CMS code in `private/cms/server.py`, and PyMySQL

Only on the server, never in the upload folder or Git:

- `/ad4k-live/uploads/`: all media uploaded through the editor
- `/ad4k-live/private/config.php`: database credentials, password hash and session secret

### Routine update

Run `python3 scripts/deploy.py`. It builds, opens an SSH control connection
(`/tmp/ad4k-strato.sock`, you type the password), lists `/ad4k-live` over SFTP
(STRATO allows no shell), then uploads new/changed files, sets files to 644 and
folders to 755, and deletes remote files that are no longer in the build.
`uploads/` and `private/config.php` are excluded from both uploading and
deletion.

Uploaded files must be world-readable: an owner-only (600) file returns 403.
This happened briefly on 27 November 2026 when permissions were copied from
local files, and is why the script sets modes explicitly.

On 27 November 2026 the first clean deploy removed the old `private/backend/`
folder, six unused SVGs and the migration health check `readiness.php`,
and added `private/.htaccess` (from `cms/strato/private.htaccess`) to the build.
The 23 original starter photos were then removed from the build and the
server; all live media is in `uploads/`. In the repo they were replaced with
small coloured sample images for local testing.

### How it runs

`.htaccess` redirects HTTP to HTTPS, serves `/admin` as
`admin-assets/admin.html` and routes `/api/*` to `api.php`, which starts
`private/dispatch.py` for each request. That runs the same handler as local
development (`cms/server.py`), with a MariaDB connection in place of SQLite.
The entry point forwards raw multipart bodies and also handles POST uploads
that PHP has already parsed into temporary files. `.htaccess` denies all access
to `private/`. Session cookies are always Secure.

### Migration and checks (26 November 2026)

The authenticated CMS content was copied from the former Turso database into
MariaDB: 6 projects, 89 media records, 7 tags, 7 settings, 190 image-tag links
and 85 image-project links. 87 former Blob files were copied to
`/ad4k-live/uploads/`, and all 89 uploaded copies matched their source SHA-256.
Two seed images keep root-relative URLs. After DNS cutover, the public API
returned all six published projects and 88 published media items in the
original order. MP4 byte-range requests returned 206, and the authenticated
bootstrap endpoint rejected unsigned requests. A signed-in upload persisted
after reload, and its served file matched the original byte for byte.

### Backups

Back up the MariaDB database (phpMyAdmin export) and `/ad4k-live/uploads/`
together. A Git checkout contains neither. No automatic backup is configured.

## Retired: Vercel, Turso and Blob (5 October – 26 November 2026)

The site ran on Vercel before the STRATO move. The Vercel code was removed from
this repository on 27 November 2026. It can be recovered from Git history
before that date (e.g. commit `416e7a5`).

These resources still exist and hold a **pre-migration** copy of the content:

- Vercel team `lennis-projects-3ef951fe`, project `jddl`. `jddl.vercel.app`
  has a domain-level 307 redirect to https://www.ad4k.studio, keeping paths.
  Disconnect the Git repository in the Vercel project settings so pushes stop
  triggering builds that now fail. The redirect does not depend on builds.
- Turso database `jddl-database` (Starter plan, Ireland), via the Vercel Storage integration.
- Vercel Blob store `jddl-images` (`store_BQzt7yXLJj4uhzO5`, public, about 47 MB).

Delete Turso and Blob only once you no longer want that copy as a fallback.
