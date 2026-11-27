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
IMAGE_SUFFIXES = {'.jpg', '.jpeg', '.png', '.webp', '.gif', '.avif'}


def copy_site(package):
    """Public website, CMS editor assets and the seed images at the web root."""
    for name in WEBSITE_FILES:
        shutil.copy2(WEBSITE / name, package / name)
    shutil.copytree(WEBSITE / 'assets', package / 'assets', ignore=shutil.ignore_patterns('.DS_Store'))
    shutil.copytree(CMS / 'admin', package / 'admin-assets', ignore=shutil.ignore_patterns('.DS_Store'))
    # Seed images keep their original root-level URLs (/name.jpg).
    for image in (CMS / 'seed/images').iterdir():
        if image.suffix.lower() in IMAGE_SUFFIXES:
            shutil.copy2(image, package / image.name)


def copy_runtime(package):
    """PHP entry point, Apache config and the private Python CMS with PyMySQL."""
    for name in ('api.php', '.htaccess', '.user.ini'):
        shutil.copy2(STRATO / name, package / name)
    private = package / 'private'
    (private / 'cms').mkdir(parents=True)
    shutil.copy2(STRATO / 'dispatch.py', private / 'dispatch.py')
    shutil.copy2(CMS / 'server.py', private / 'cms/server.py')
    subprocess.run([
        sys.executable, '-m', 'pip', 'install',
        '--disable-pip-version-check', '--no-deps', '--no-compile',
        '--only-binary=:all:', '--require-hashes', '--target', str(private),
        '-r', str(STRATO / 'requirements.txt'),
    ], check=True)


def build():
    if (OUTPUT / 'private/config.php').exists() or (OUTPUT / 'uploads').exists():
        raise SystemExit(f'Move the live configuration and uploads out of {OUTPUT} before rebuilding.')
    with TemporaryDirectory(dir=ROOT) as temporary:
        package = Path(temporary) / OUTPUT.name
        package.mkdir()
        copy_site(package)
        copy_runtime(package)
        if OUTPUT.exists():
            shutil.rmtree(OUTPUT)
        package.rename(OUTPUT)
    print(OUTPUT)


if __name__ == '__main__':
    build()
