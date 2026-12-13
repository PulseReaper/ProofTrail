"""Local-only test adapter for browser ALTCHA payloads; never deployed."""

import argparse
import json
import sys
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'common/python'))

from prooftrail.captcha import check_solution, issue_challenge

TEST_SECRET = 'browser-regression-test-only'


class Handler(BaseHTTPRequestHandler):
    def send_json(self, status: int, payload: dict) -> None:
        body = json.dumps(payload).encode('utf-8')
        self.send_response(status)
        self.send_header('Content-Type', 'application/json')
        self.send_header('Content-Length', str(len(body)))
        self.send_header('Cache-Control', 'no-store')
        self.send_header('Access-Control-Allow-Origin', '*')
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self) -> None:
        if self.path == '/health':
            self.send_json(200, {'status': 'ok'})
            return
        if self.path == '/auth/captcha/challenge':
            self.send_json(200, issue_challenge(TEST_SECRET).to_dict())
            return
        self.send_json(404, {'error': 'not found'})

    def do_POST(self) -> None:
        if self.path != '/verify':
            self.send_json(404, {'error': 'not found'})
            return
        try:
            length = int(self.headers.get('Content-Length', '0'))
            if not 100 <= length <= 30_000:
                raise ValueError('invalid request size')
            payload = json.loads(self.rfile.read(length))['payload']
            result = check_solution(payload, TEST_SECRET)
            self.send_json(200, {
                'verified': result.verified,
                'expired': result.expired,
                'invalidSignature': result.invalid_signature,
                'invalidSolution': result.invalid_solution,
                'error': result.error,
            })
        except (KeyError, TypeError, ValueError, json.JSONDecodeError):
            self.send_json(400, {'error': 'invalid verification request'})

    def log_message(self, format: str, *args) -> None:
        # Do not log CAPTCHA payloads or challenge material.
        return


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--port', type=int, required=True)
    arguments = parser.parse_args()
    server = ThreadingHTTPServer(('127.0.0.1', arguments.port), Handler)
    try:
        server.serve_forever()
    finally:
        server.server_close()
