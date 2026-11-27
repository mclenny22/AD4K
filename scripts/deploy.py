"""Build and publish the site to STRATO over SFTP, keeping /ad4k-live clean.

    python3 scripts/deploy.py            # build, show the plan, ask, then deploy
    python3 scripts/deploy.py --dry-run  # only show what would change
    python3 scripts/deploy.py --yes      # deploy without asking

Asks for your STRATO password once; the connection stays open for 2 hours.
Never touches /ad4k-live/uploads/ (all editor media) or private/config.php.
Remote files that are no longer part of the build are deleted.
"""

import argparse
from pathlib import Path
import subprocess
import sys

sys.path.insert(0, str(Path(__file__).resolve().parent))
from build_upload import OUTPUT, build  # noqa: E402

HOST = 'stu865108245@55831560.ssh.w1.strato.hosting'
REMOTE = 'ad4k-live'
SOCKET = '/tmp/ad4k-strato.sock'
# Server-only content: never uploaded over, never deleted.
PROTECTED = ('uploads', 'private/config.php')
IGNORED_NAMES = {'__pycache__', '.DS_Store'}
IMAGE_SUFFIXES = {'.jpg', '.jpeg', '.png', '.webp', '.gif', '.avif'}
SSH_OPTIONS = ['-o', f'ControlPath={SOCKET}', '-o', 'ControlMaster=auto', '-o', 'ControlPersist=2h']


def sftp(commands, check=True):
    result = subprocess.run(['sftp', '-q', *SSH_OPTIONS, '-b', '-', HOST], input='\n'.join(commands) + '\n',
                            capture_output=True, text=True)
    if check and result.returncode:
        raise SystemExit(f'SFTP failed:\n{result.stderr or result.stdout}')
    return result.stdout


def connect():
    if subprocess.run(['ssh', '-o', f'ControlPath={SOCKET}', '-O', 'check', HOST], capture_output=True).returncode:
        print('Connecting to STRATO (enter your SFTP password):')
        subprocess.run(['ssh', '-M', '-S', SOCKET, '-o', 'ControlPersist=2h', '-fN', HOST], check=True)


def protected(path):
    return any(path == item or path.startswith(item + '/') for item in PROTECTED)


def remote_tree():
    """Return {relative file path: size} and the set of directories under REMOTE."""
    files, directories, pending = {}, set(), ['']
    while pending:
        current = pending.pop()
        listing = sftp([f'ls -la "{REMOTE}/{current}"' if current else f'ls -la "{REMOTE}"'])
        for line in listing.splitlines():
            parts = line.split(None, 8)
            if len(parts) < 9 or parts[0].startswith('sftp>'):
                continue
            name = parts[8].rsplit('/', 1)[-1]
            if name in {'.', '..'} or name in IGNORED_NAMES:
                continue
            path = f'{current}/{name}' if current else name
            if protected(path):
                continue
            if parts[0].startswith('d'):
                directories.add(path)
                pending.append(path)
            else:
                files[path] = int(parts[4])
    return files, directories


def local_tree():
    files = {}
    for file in OUTPUT.rglob('*'):
        relative = file.relative_to(OUTPUT)
        if file.is_file() and not IGNORED_NAMES.intersection(relative.parts):
            files[relative.as_posix()] = file.stat().st_size
    return files


def plan():
    local, (remote, remote_dirs) = local_tree(), remote_tree()
    # Seed images never change in place; skip re-uploading them when the size matches.
    upload = [path for path, size in local.items()
              if remote.get(path) != size or Path(path).suffix.lower() not in IMAGE_SUFFIXES]
    # Code the server runs must land before the dispatcher that imports it.
    upload.sort(key=lambda path: (not path.startswith('private/') or path == 'private/dispatch.py', path))
    delete = sorted(path for path in remote if path not in local)
    local_dirs = {parent.as_posix() for path in local for parent in Path(path).parents if parent.as_posix() != '.'}
    stale_dirs = sorted((d for d in remote_dirs if d not in local_dirs), key=lambda d: -d.count('/'))
    new_dirs = sorted(d for d in local_dirs if d not in remote_dirs)
    return upload, delete, stale_dirs, new_dirs


def cache_files(directory):
    """Python bytecode the server wrote into a folder that is about to go away."""
    listing = sftp([f'-ls -1 "{REMOTE}/{directory}/__pycache__"'], check=False)
    return [line.strip().rsplit('/', 1)[-1] for line in listing.splitlines()
            if line.strip().endswith('.pyc') and not line.startswith('sftp>')]


def deploy(upload, delete, stale_dirs, new_dirs):
    commands = [f'-mkdir "{REMOTE}/{d}"' for d in new_dirs]
    # Plain put (no -p) plus explicit modes: local files may be owner-only (600),
    # which Apache cannot read.
    commands += [f'put "{OUTPUT / path}" "{REMOTE}/{path}"' for path in upload]
    commands += [f'chmod 755 "{REMOTE}/{d}"' for d in new_dirs]
    commands += [f'chmod 644 "{REMOTE}/{path}"' for path in upload]
    commands += [f'rm "{REMOTE}/{path}"' for path in delete]
    for directory in stale_dirs:  # deepest first
        pyc = cache_files(directory)
        commands += [f'rm "{REMOTE}/{directory}/__pycache__/{name}"' for name in pyc]
        if pyc:
            commands.append(f'rmdir "{REMOTE}/{directory}/__pycache__"')
        commands.append(f'rmdir "{REMOTE}/{directory}"')
    sftp(commands)


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('--dry-run', action='store_true', help='show the plan without changing the server')
    parser.add_argument('--yes', action='store_true', help='deploy without asking for confirmation')
    arguments = parser.parse_args()

    build()
    connect()
    upload, delete, stale_dirs, new_dirs = plan()
    print(f'\nUpload {len(upload)} file(s) to /{REMOTE}:')
    for path in upload:
        print('  +', path)
    print(f'Delete {len(delete)} stale file(s) and {len(stale_dirs)} folder(s):')
    for path in delete + [d + '/' for d in stale_dirs]:
        print('  -', path)
    print('Untouched: ' + ', '.join(PROTECTED))
    if arguments.dry_run:
        return
    if not arguments.yes and input('\nDeploy now? [y/N] ').strip().lower() != 'y':
        print('Cancelled.')
        return
    deploy(upload, delete, stale_dirs, new_dirs)
    print('Done: https://www.ad4k.studio/')


if __name__ == '__main__':
    main()
