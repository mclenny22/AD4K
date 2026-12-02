"""Build upload-to-webspace/: everything that belongs in STRATO's /ad4k-live folder.

Run from anywhere:  python3 scripts/build_upload.py
Then upload the *contents* of upload-to-webspace/ into /ad4k-live over SFTP,
including the hidden .htaccess and .user.ini files. Never delete the server's
/ad4k-live/uploads/ folder or /ad4k-live/private/config.php.
"""

from pathlib import Path
import shutil
import subprocess
import sys
from tempfile import TemporaryDirectory


ROOT = Path(__file__).resolve().parents[1]
WEBSITE = ROOT / 'website'
CMS = ROOT / 'cms'
STRATO = CMS / 'strato'
OUTPUT = ROOT / 'upload-to-webspace'

WEBSITE_FILES = (
    'index.html', 'imprint.html', 'styles.css', 'app.js', 'projects.js',
    'orbit.js', 'project-view.js', 'media.js', 'text-scramble.js',
)


def build_admin():
    """Rebuild the React editor into cms/admin/ when Node is available.

    cms/admin/ is committed, so a machine without Node still deploys the last build.
    """
    app = CMS / 'admin-app'
    if not shutil.which('npm'):
        print('npm not found: deploying the committed editor build in cms/admin/.')
    elif not (app / 'node_modules').exists():
        subprocess.run(['npm', 'ci', '--no-fund', '--no-audit'], cwd=app, check=True)
    if shutil.which('npm'):
        subprocess.run(['npm', 'run', 'build'], cwd=app, check=True)
    if not (CMS / 'admin' / 'admin.html').is_file():
        raise SystemExit('cms/admin/admin.html is missing. Run `npm run build` in cms/admin-app.')


def copy_site(package):
    """Public website and CMS editor assets. Media lives only in the server's uploads/."""
    for name in WEBSITE_FILES:
        shutil.copy2(WEBSITE / name, package / name)
    shutil.copytree(WEBSITE / 'assets', package / 'assets', ignore=shutil.ignore_patterns('.DS_Store'))
    # Unlisted, noindex test page at /lab/.
    shutil.copytree(WEBSITE / 'lab', package / 'lab', ignore=shutil.ignore_patterns('.DS_Store'))
    shutil.copytree(CMS / 'admin', package / 'admin-assets', ignore=shutil.ignore_patterns('.DS_Store'))


def copy_runtime(package):
    """PHP entry point, Apache config and the private Python CMS with PyMySQL."""
    for name in ('api.php', '.htaccess', '.user.ini'):
        shutil.copy2(STRATO / name, package / name)
    private = package / 'private'
    (private / 'cms').mkdir(parents=True)
    shutil.copy2(STRATO / 'dispatch.py', private / 'dispatch.py')
    # Second lock on private/, in case the root .htaccess rule is ever bypassed.
    shutil.copy2(STRATO / 'private.htaccess', private / '.htaccess')
    shutil.copy2(CMS / 'server.py', private / 'cms/server.py')
    subprocess.run([
        sys.executable, '-m', 'pip', 'install',
        '--disable-pip-version-check', '--no-deps', '--no-compile',
        '--only-binary=:all:', '--require-hashes', '--target', str(private),
        '-r', str(STRATO / 'requirements.txt'),
    ], check=True)
    for metadata in private.glob('*.dist-info'):
        shutil.rmtree(metadata)  # pip bookkeeping, not needed at runtime


def build():
    if (OUTPUT / 'private/config.php').exists() or (OUTPUT / 'uploads').exists():
        raise SystemExit(f'Move the live configuration and uploads out of {OUTPUT} before rebuilding.')
    # Assemble in the system temp folder, outside iCloud Drive, then update
    # OUTPUT in place: only changed files are written and the folder itself is
    # never deleted or renamed, so iCloud leaves no "tmp…" or "… 2" copies.
    build_admin()
    with TemporaryDirectory() as temporary:
        package = Path(temporary) / OUTPUT.name
        package.mkdir()
        copy_site(package)
        copy_runtime(package)
        OUTPUT.mkdir(exist_ok=True)
        subprocess.run([
            'rsync', '--recursive', '--checksum', '--perms', '--delete',
            '--exclude', '__pycache__', '--exclude', '.DS_Store',
            f'{package}/', f'{OUTPUT}/',
        ], check=True)
    print(OUTPUT)


if __name__ == '__main__':
    build()
