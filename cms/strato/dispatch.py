"""Run the existing CMS handler for one request from the STRATO PHP entry point."""
import datetime
import email.message
import hashlib
import hmac
import json
import os
from pathlib import Path
import re
import sqlite3
import sys

import pymysql
from pymysql.constants import CLIENT

from cms import server

PRIVATE = Path(__file__).resolve().parent
# The PHP exit guard also prevents disclosure if Apache overrides are disabled.
config = json.loads((PRIVATE / 'config.php').read_text().split('\n', 1)[1])
server.UPLOADS = PRIVATE.parent / 'uploads'
os.environ['COOKIE_SECURE'] = '1'


class Row(dict):
    def __getitem__(self, key):
        return list(self.values())[key] if isinstance(key, int) else super().__getitem__(key)


class Result:
    """Wrap a PyMySQL cursor so it behaves like the sqlite3 results the CMS expects."""

    def __init__(self, cursor):
        self.rowcount = cursor.rowcount
        columns = [column[0] for column in cursor.description or ()]
        self.rows = iter(Row(zip(columns, row)) for row in (cursor.fetchall() or []))

    def __iter__(self):
        return self.rows

    def fetchone(self):
        return next(self.rows, None)

    def fetchall(self):
        return list(self.rows)


class Connection:
    def __init__(self):
        self.db = pymysql.connect(host=config['host'], user=config['user'],
                                  password=config['database_password'], database=config['database'],
                                  charset='utf8mb4', client_flag=CLIENT.FOUND_ROWS)

    def execute(self, sql, params=()):
        if sql == 'BEGIN IMMEDIATE':
            sql = 'START TRANSACTION'
        elif 'ON CONFLICT(id)' in sql:
            # Keep SQLite semantics when a different project owns the slug.
            with self.db.cursor() as cursor:
                cursor.execute('SELECT id FROM projects WHERE id=%s FOR UPDATE', (params[0],))
                if cursor.fetchone():
                    sql = 'UPDATE projects SET slug=?,title=?,client=?,description=?,published=?,sort_order=?,updated_at=CURRENT_TIMESTAMP WHERE id=?'
                    params = (*params[1:], params[0])
                else:
                    sql = sql.split('ON CONFLICT')[0]
        sql = sql.replace('ON CONFLICT(key) DO UPDATE SET value=excluded.value',
                          'ON DUPLICATE KEY UPDATE value=VALUES(value)')
        sql = re.sub(r'\bkey\b', '`key`', sql)
        sql = sql.replace('INSERT OR IGNORE', 'INSERT IGNORE').replace('COLLATE NOCASE', 'COLLATE utf8mb4_unicode_ci')
        if sql.startswith('SELECT value FROM settings WHERE'):
            sql += ' FOR UPDATE'
        try:
            with self.db.cursor() as cursor:
                cursor.execute(sql.replace('?', '%s'), params)
                result = Result(cursor)
                return result
        except pymysql.IntegrityError as error:
            raise sqlite3.IntegrityError('Ein Eintrag mit diesen Daten existiert bereits oder fehlt.') from error

    def executemany(self, sql, rows):
        for values in rows:
            self.execute(sql, values)

    def __enter__(self):
        return self

    def __exit__(self, error, value, trace):
        try:
            self.db.rollback() if error else self.db.commit()
        finally:
            self.db.close()


class Request(server.Handler):
    def __init__(self, context):
        self.path = context['path']
        self.command = context['method']
        self.headers = email.message.Message()
        for key, value in context['headers'].items():
            self.headers[key] = value
        self.rfile = sys.stdin.buffer
        self.wfile = sys.stdout.buffer
        self.response_headers = []

    def send_response(self, code, message=None):
        self.status = code

    def send_header(self, name, value):
        self.response_headers.append((name, str(value)))

    def end_headers(self):
        self.wfile.write(json.dumps(dict(status=self.status, headers=self.response_headers)).encode() + b'\n')

    def send_error(self, code, *args):
        self.json_response({'error': 'Anfrage fehlgeschlagen'}, code)

    def log_message(self, fmt, *args):
        print(fmt % args, file=sys.stderr)


def password_matches(supplied):
    digest = hashlib.pbkdf2_hmac('sha256', supplied.encode(), bytes.fromhex(config['studio_salt']), config['rounds'])
    return hmac.compare_digest(digest.hex(), config['studio_hash'])


def main():
    # Return date columns as the same timestamp strings used by SQLite.
    from pymysql import converters
    from pymysql.constants import FIELD_TYPE
    converters.conversions[FIELD_TYPE.DATETIME] = lambda value: value
    server.connect = lambda path: Connection()
    server.get_secret = lambda: bytes.fromhex(config['session_secret'])
    server.password_matches = password_matches
    request = Request(json.loads(sys.stdin.buffer.readline()))
    handler = getattr(request, 'do_' + request.command, None)
    if handler and request.command in ('GET', 'HEAD', 'OPTIONS', 'POST', 'PUT', 'DELETE'):
        handler()
    else:
        request.send_error(405)


if __name__ == '__main__':
    main()
