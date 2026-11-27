# Database access

Hosting details and backups are in [DEPLOYMENT.md](DEPLOYMENT.md).

## Public content: no credentials required

```sh
curl --fail https://www.ad4k.studio/api/public
```

Locally, start `python3 server.py` and use `http://127.0.0.1:4174/api/public`.
The JSON contains `projects`, `images`, `tags` and `settings`. It excludes
unpublished/archived images and private configuration. See
[PUBLIC_API.md](PUBLIC_API.md) for fields and examples. Use `/admin` for
ordinary content edits.

## Production: STRATO MariaDB

The live content database is the STRATO MariaDB 11.8 database labeled AD4K
(`dbs16388751`). Use its phpMyAdmin link under Datenbanken in the AD4K hosting
package for authorized database operations. Its credentials live only in
`/ad4k-live/private/config.php` on the webspace. Never copy them into this
repository, docs or chat.

Tables: `projects`, `settings`, `images`, `tags`, `image_tags` and
`image_projects`. An image can have many tags and many projects; the
`(image_id, project_id)` primary key prevents duplicate links. Production
uploads live in the webspace directory `/ad4k-live/uploads/`. Do not modify
live data for tests.

## Local: two SQLite files

Use read-only connections for inspection so a missing file is not silently
created. Run from the repository root:

```python
import sqlite3
from pathlib import Path

for filename in ("projects.db", "images.db"):
    uri = (Path("data") / filename).resolve().as_uri() + "?mode=ro"
    connection = sqlite3.connect(uri, uri=True)
    try:
        print(filename, connection.execute(
            "SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name"
        ).fetchall())
    finally:
        connection.close()
```

`data/projects.db` holds projects and studio settings; `data/images.db` holds
images, tags and image relationships. The schema is created in
`cms/server.py` (`initialize`). `JDDL_DATA_DIR` and `JDDL_UPLOADS_DIR` override
the local storage paths. These files are ignored by Git and do not synchronize
with production. Use SQLite backup APIs when copying them.
