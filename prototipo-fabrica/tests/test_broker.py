"""Broker: API falsa do GitHub, remotos git locais e chave descartável. Sem rede externa.

Uso: python3 -B -m unittest discover -s tests
"""
import base64
import contextlib
import importlib.machinery
import importlib.util
import io
import json
import os
import pathlib
import shutil
import socket
import subprocess
import sys
import tempfile
import threading
import time
import unittest
import urllib.parse
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from unittest import mock

FACTORY = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(FACTORY / "broker"))
import factory_broker as fb  # noqa: E402

CLIENT = str(FACTORY / "broker" / "factory-gh")
BOT = "canonkit-software-factory[bot]"
BRANCH = "claude/factory/tarefa"
REPO = "erikalira/alpha"
TOKEN = "ghs_tokenDeTeste"


def sh(*args, cwd=None, env=None, check=True, data=None):
    return subprocess.run(args, cwd=cwd, env=env, check=check, capture_output=True, input=data)


def load_script(name):
    loader = importlib.machinery.SourceFileLoader(name.replace("-", "_"), str(FACTORY / "broker" / name))
    module = importlib.util.module_from_spec(importlib.util.spec_from_loader(loader.name, loader))
    loader.exec_module(module)
    return module


class FakeGitHub:
    """Só o que o broker usa. PRs em memória; arquivos e refs vêm do remoto bare."""

    def __init__(self, root, public_key):
        self.root, self.public_key = root, public_key
        self.mints, self.requests, self.prs, self.jwts = [], [], [], []
        self.ttl = 3600
        self.reject_next_token = False
        self.error_message = None
        self.permissions = dict(fb.APP_PERMISSIONS)
        self.extra = {"reviews": [], "comments": [], "check_runs": [], "statuses": []}
        fake = self

        class Handler(BaseHTTPRequestHandler):
            def log_message(self, *args):
                pass

            def do_GET(self):
                fake.serve(self)

            do_POST = do_PATCH = do_GET

        self.server = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
        threading.Thread(target=self.server.serve_forever, daemon=True).start()
        self.url = f"http://127.0.0.1:{self.server.server_port}"

    def close(self):
        self.server.shutdown()
        self.server.server_close()

    def verify_jwt(self, token):
        head, claims, signature = token.split(".")
        unpad = lambda part: base64.urlsafe_b64decode(part + "=" * (-len(part) % 4))
        with tempfile.NamedTemporaryFile() as f:
            f.write(unpad(signature))
            f.flush()
            sh("openssl", "dgst", "-sha256", "-verify", self.public_key, "-signature", f.name,
               data=f"{head}.{claims}".encode())
        self.jwts.append(json.loads(unpad(claims)))

    def git(self, repo, *args):
        return sh("git", f"--git-dir={self.root}/{repo}.git", *args, check=False)

    def pr_json(self, pr):
        sha = self.git(pr["repo"], "rev-parse", f"refs/heads/{pr['head']}").stdout.decode().strip()
        return {"number": pr["number"], "state": pr["state"], "merged_at": pr.get("merged_at"),
                "html_url": f"https://example.invalid/{pr['number']}", "draft": pr["draft"], "node_id": "N1",
                "mergeable": True, "user": {"login": pr["author"]}, "title": pr["title"],
                "head": {"ref": pr["head"], "sha": sha, "repo": {"full_name": pr.get("head_repo", pr["repo"])}}}

    def add_pr(self, head=BRANCH, author=BOT, state="open", **extra):
        pr = {"repo": REPO, "number": len(self.prs) + 1, "head": head, "author": author, "state": state,
              "draft": False, "title": "t", **extra}
        self.prs.append(pr)
        return pr

    def reply(self, handler, status, body, headers=()):
        raw = body if isinstance(body, bytes) else json.dumps(body).encode()
        handler.send_response(status)
        for key, value in headers:
            handler.send_header(key, value)
        handler.send_header("Content-Length", str(len(raw)))
        handler.end_headers()
        handler.wfile.write(raw)

    def serve(self, h):
        url = urllib.parse.urlsplit(h.path)
        path, query = url.path, dict(urllib.parse.parse_qsl(url.query))
        length = int(h.headers.get("Content-Length") or 0)
        body = json.loads(h.rfile.read(length)) if length else None
        auth = h.headers.get("Authorization", "")
        self.requests.append((h.command, path, auth))
        if path == "/blob":
            return self.reply(h, 200, b"erro no passo 3 ghp_0123456789abcdefghij\n")
        if path == "/app" or path.startswith("/app/"):
            self.verify_jwt(auth.removeprefix("Bearer "))
            if path == "/app":
                return self.reply(h, 200, {"slug": "canonkit-software-factory"})
            if h.command == "GET":
                return self.reply(h, 200, {"account": {"login": "erikalira"}, "permissions": self.permissions})
            self.mints.append(body)
            expires = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime(time.time() + self.ttl))
            return self.reply(h, 201, {"token": f"{TOKEN}{len(self.mints):04d}", "expires_at": expires})
        if self.reject_next_token:
            self.reject_next_token = False
            return self.reply(h, 401, {"message": "Bad credentials"})
        if self.error_message:
            return self.reply(h, 422, {"message": self.error_message})
        if path == "/graphql":
            for pr in self.prs:
                pr["draft"] = True
            return self.reply(h, 200, {"data": {}})
        parts = path.split("/")
        repo, rest = "/".join(parts[2:4]), "/".join(parts[4:])
        if not rest:
            return self.reply(h, 200, {"default_branch": "main"})
        if rest == "pulls" and h.command == "POST":
            return self.reply(h, 201, self.pr_json(self.add_pr(head=body["head"], title=body["title"],
                                                               draft=body["draft"], base=body["base"])))
        if rest == "pulls":
            found = [p for p in self.prs if p["repo"] == repo
                     and (query.get("state") == "all" or p["state"] == query.get("state"))
                     and ("head" not in query or query["head"] == f"erikalira:{p['head']}")]
            return self.reply(h, 200, [self.pr_json(p) for p in found])
        if rest.startswith("pulls/") and rest.endswith("/reviews"):
            return self.reply(h, 200, self.extra["reviews"])
        if rest.startswith("issues/") and rest.endswith("/comments"):
            if h.command == "POST":
                self.extra["comments"].append({"user": {"login": BOT}, "body": body["body"], "created_at": "x"})
                return self.reply(h, 201, {})
            return self.reply(h, 200, self.extra["comments"])
        if rest.startswith("pulls/"):
            pr = self.prs[int(rest.split("/")[1]) - 1]
            if h.command == "PATCH":
                pr.update(body)
            return self.reply(h, 200, self.pr_json(pr))
        if rest.endswith("/check-runs"):
            return self.reply(h, 200, {"check_runs": self.extra["check_runs"]})
        if rest.endswith("/statuses"):
            return self.reply(h, 200, self.extra["statuses"])
        if rest.startswith("actions/jobs/"):
            return self.reply(h, 302, b"", [("Location", self.url + "/blob")])
        if rest.startswith("git/ref/heads/"):
            found = self.git(repo, "rev-parse", "--verify", "-q", "refs/heads/" + rest[len("git/ref/heads/"):])
            if found.returncode:
                return self.reply(h, 404, {"message": "Not Found"})
            return self.reply(h, 200, {"object": {"sha": found.stdout.decode().strip()}})
        if rest.startswith("contents/"):
            found = self.git(repo, "cat-file", "blob", f"{query['ref']}:{urllib.parse.unquote(rest[9:])}")
            if found.returncode:
                return self.reply(h, 404, {"message": "Not Found"})
            return self.reply(h, 200, {"encoding": "base64", "content": base64.b64encode(found.stdout).decode()})
        return self.reply(h, 404, {"message": "Not Found"})


class Wire:
    """Conexão em memória, para os dois lados do protocolo. O transporte (socket Unix)
    é testado à parte em SocketTests; assim o resto roda mesmo onde AF_UNIX é proibido."""

    def __init__(self, broker, incoming=b""):
        self.broker, self.incoming, self.outgoing = broker, io.BytesIO(incoming), io.BytesIO()
        self.client = False

    def __enter__(self):
        self.client = True
        return self

    def __exit__(self, *exc):
        return False

    def settimeout(self, seconds):
        pass

    def shutdown(self, how):
        pass

    def connect(self, path):
        pass

    def getsockopt(self, *args):
        return fb.struct.pack("3i", 0, os.getuid(), 0)

    def sendall(self, data):
        (self.incoming if self.client else self.outgoing).write(data)

    def sendfile(self, f):
        self.sendall(f.read())

    def makefile(self, mode):
        if not self.client:
            return self.incoming
        server = Wire(self.broker, self.incoming.getvalue())
        self.broker.handle(server)
        return io.BytesIO(server.outgoing.getvalue())


def inprocess_client(argv):
    """O factory-gh de verdade, ligado a um Broker de verdade no mesmo processo."""
    client = load_script("factory-gh")
    broker = fb.Broker(*json.loads(os.environ["TEST_BROKER"]))
    client.socket = mock.Mock(socket=lambda *args: Wire(broker), AF_UNIX=None, SOCK_STREAM=None)
    return client.main(argv)


def unix_sockets_allowed():
    try:
        socket.socket(socket.AF_UNIX, socket.SOCK_STREAM).close()
        return True
    except OSError:
        return False


class Base(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.keys = tempfile.mkdtemp()
        cls.key, cls.public = f"{cls.keys}/k", f"{cls.keys}/k.pub"
        sh("openssl", "genrsa", "-out", cls.key, "2048")
        sh("openssl", "rsa", "-in", cls.key, "-pubout", "-out", cls.public)

    @classmethod
    def tearDownClass(cls):
        shutil.rmtree(cls.keys)

    def setUp(self):
        self.tmp = pathlib.Path(tempfile.mkdtemp())
        self.addCleanup(shutil.rmtree, self.tmp, True)
        home = self.tmp / "home"
        home.mkdir()
        env = mock.patch.dict(os.environ, {"HOME": str(home), "GIT_CONFIG_NOSYSTEM": "1"})
        env.start()
        self.addCleanup(env.stop)
        for key, value in [("user.name", "Teste"), ("user.email", "t@example.invalid"), ("init.defaultBranch", "main"),
                           ("protocol.file.allow", "always")]:
            sh("git", "config", "--global", key, value)
        self.remotes = self.tmp / "remotes"
        self.bare = self.remotes / f"{REPO}.git"
        self.seed = self.tmp / "seed"
        sh("git", "init", "-q", "--bare", "-b", "main", str(self.bare))
        sh("git", "init", "-q", "-b", "main", str(self.seed))
        self.write("src/app.txt", "base\n")
        self.write(".github/workflows/ci.yml", "on: push\n")
        self.write("BACKLOG.md", "# Backlog\n\n- [ ] Melhorar o app\n")
        self.commit("base")
        sh("git", "remote", "add", "o", str(self.bare), cwd=self.seed)
        sh("git", "push", "-q", "o", "main", cwd=self.seed)

        self.github = FakeGitHub(str(self.remotes), self.public)
        self.addCleanup(self.github.close)
        self.policy = {"app_id": 6456636, "installation_id": 199175138, "owner": "erikalira", "dry_run": False,
                       "repos": {"alpha": {"write": True, "workflows_reviewed": True, "protected_paths": ["deploy/**"]}}}
        self.save_policy()
        (self.tmp / "state").mkdir()
        self.broker_args = [str(self.tmp / "policy.json"), self.key, str(self.tmp / "state"),
                            str(self.tmp / "audit.jsonl"), self.github.url, f"{self.remotes}/", "file"]
        self.broker = fb.Broker(*self.broker_args)

    # --- apoio ---
    def save_policy(self):
        (self.tmp / "policy.json").write_text(json.dumps(self.policy))

    def write(self, path, content):
        target = self.seed / path
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_text(content)

    def commit(self, message):
        sh("git", "add", "-A", cwd=self.seed)
        sh("git", "commit", "-qm", message, cwd=self.seed)
        return self.rev("HEAD")

    def rev(self, ref, git_dir=None):
        args = ["git", f"--git-dir={git_dir or self.seed / '.git'}", "rev-parse", "-q", "--verify", ref]
        return sh(*args, check=False).stdout.decode().strip()

    def git(self, *args):
        return sh("git", *args, cwd=self.seed).stdout.decode().strip()

    def task(self, path="src/app.txt", content="mudou\n"):
        self.git("checkout", "-qB", BRANCH, "main")
        self.write(path, content)
        return self.commit("tarefa")

    def request(self, request, payload=b""):
        raw = request if isinstance(request, bytes) else json.dumps(request).encode() + b"\n"
        wire = Wire(self.broker, raw + payload)
        self.broker.handle(wire)
        return json.loads(wire.outgoing.getvalue().split(b"\n", 1)[0])

    def push(self, sha=None, branch=BRANCH, repo=REPO, haves=None):
        sha = sha or self.rev("HEAD")
        haves = haves if haves is not None else [self.rev("refs/heads/main", self.bare)]
        revs = f"{sha}\n" + "".join(f"^{h}\n" for h in haves)
        pack = sh("git", "pack-objects", "--revs", "--thin", "--stdout", "-q", cwd=self.seed, data=revs.encode()).stdout
        return self.request({"op": "push", "repo": repo, "branch": branch, "sha": sha, "pack_bytes": len(pack)}, pack)

    def remote(self, branch=BRANCH):
        return self.rev(f"refs/heads/{branch}", self.bare)

    def audit(self):
        return [json.loads(line) for line in (self.tmp / "audit.jsonl").read_text().splitlines()]

    def denied(self, reply, text=""):
        self.assertFalse(reply["ok"], reply)
        self.assertEqual(reply["code"], "denied", reply)
        self.assertIn(text, reply["error"])


class TokenTests(Base):
    def test_jwt_scope_cache_and_renewal(self):
        self.assertTrue(self.request({"op": "repo", "repo": REPO})["ok"])
        self.assertTrue(self.request({"op": "repo", "repo": REPO})["ok"])
        self.assertEqual(self.github.mints, [{"repositories": ["alpha"], "permissions": {"contents": "read"}}])
        claims = self.github.jwts[0]
        self.assertEqual(claims["iss"], "6456636")
        self.assertLessEqual(claims["exp"] - time.time(), 540)
        self.assertLess(claims["iat"], time.time() - 30)
        self.github.ttl = 200  # dentro dos 5 minutos: o próximo uso renova
        self.broker.tokens.clear()
        self.request({"op": "repo", "repo": REPO})
        self.request({"op": "repo", "repo": REPO})
        self.assertEqual(len(self.github.mints), 3)

    def test_retries_once_on_401(self):
        self.request({"op": "repo", "repo": REPO})
        self.github.reject_next_token = True
        self.assertTrue(self.request({"op": "repo", "repo": REPO})["ok"])
        self.assertEqual(len(self.github.mints), 2)

    def test_push_uses_minimum_permissions_and_keeps_token_out_of_argv(self):
        self.task()
        calls, real = [], subprocess.run

        def spy(command, *args, **kwargs):
            if command[0] == "git" and "push" in command and kwargs.get("env"):
                calls.append((command, kwargs["env"]))
            return real(command, *args, **kwargs)

        with mock.patch.object(fb.subprocess, "run", spy):
            self.assertTrue(self.push()["ok"])
        command, env = calls[0]
        self.assertNotIn(TOKEN, " ".join(command))
        self.assertTrue(env["GIT_CONFIG_VALUE_0"].startswith("Authorization: Basic "))
        for mint in self.github.mints:
            self.assertEqual(mint["repositories"], ["alpha"])
            self.assertTrue(set(mint["permissions"]) <= {"contents", "pull_requests"}, mint)
        self.assertEqual([m for m in self.github.mints if m["permissions"].get("contents") == "write"],
                         [{"repositories": ["alpha"], "permissions": {"contents": "write"}}])

    def test_secrets_never_leave(self):
        jwt_like = "eyJ" + "a" * 20 + ".eyJ" + "b" * 20 + "." + "c" * 20
        self.github.error_message = f"falha {TOKEN}0001 {jwt_like}"
        reply = self.request({"op": "repo", "repo": REPO})
        self.assertIn("422", reply["error"])
        self.github.error_message = None
        self.task()
        # o remoto recusa o push (vale também como root) e devolve segredos no stderr do git
        hook = self.bare / "hooks" / "pre-receive"
        hook.parent.mkdir(exist_ok=True)
        hook.write_bytes(f"#!/bin/sh\necho 'recusado {TOKEN}0002 {jwt_like}' >&2\nexit 1\n".encode())
        hook.chmod(0o755)
        failed = self.push()
        self.assertFalse(failed["ok"])
        self.assertIn("git push falhou", failed["error"])
        self.assertIn("recusado *** ***", failed["error"])
        everything = json.dumps([reply, failed]) + (self.tmp / "audit.jsonl").read_text()
        key_line = pathlib.Path(self.key).read_text().splitlines()[1]
        for secret in (TOKEN, jwt_like, "PRIVATE KEY", key_line, "Authorization"):
            self.assertNotIn(secret, everything)


class AllowListTests(Base):
    def test_unlisted_or_respelled_repository(self):
        spellings = ["erikalira/beta", "outro/alpha", "Erikalira/alpha", "erikalira/Alpha", "erikalira/alpha/",
                     "erikalira/alpha.git", "erikalira/../erikalira/alpha", "erikalira//alpha", "alpha",
                     "erikalira/alpha\n", "erikalira/alpha?x", ""]
        for name in spellings:
            for op in ({"op": "repo"}, {"op": "fetch", "haves": []}, {"op": "pr_comment", "number": 1, "body": "x"}):
                self.denied(self.request({**op, "repo": name}), "lista")
        self.denied(self.push(sha=self.task(), repo="erikalira/beta"), "lista")
        self.assertEqual(self.github.mints, [])
        self.assertIn("denied", {entry["result"] for entry in self.audit()})

    def test_protocol_is_strict(self):
        bad = [{"op": "merge", "repo": REPO}, {"op": "delete_branch", "repo": REPO}, {"op": "api", "path": "/"},
               {"op": "repo", "repo": REPO, "extra": 1}, {"op": "repo", "repo": 1}, {"op": "repo"},
               {"op": "pr", "repo": REPO, "number": True}, {"op": "pr", "repo": REPO, "number": "1"},
               {"op": "pr", "repo": REPO, "number": -1}, ["ping"], {"op": ["ping"]},
               b"nada\n", b'{"op":"ping","x":"' + b"a" * fb.MAX_HEADER + b'"}\n',
               {"op": "push", "repo": REPO, "branch": BRANCH, "sha": "0" * 40, "pack_bytes": fb.MAX_PUSH_PACK + 1}]
        for request in bad:
            self.denied(self.request(request))
        self.assertEqual(self.github.mints, [])

    def test_file_path_and_ref_cannot_escape(self):
        for path, ref in [("../x", "main"), ("/etc/passwd", "main"), ("a/../../b", "main"), ("a", "main..x"),
                          ("a", "-x"), ("a\nb", "main")]:
            self.denied(self.request({"op": "file", "repo": REPO, "path": path, "ref": ref}))

    def test_invalid_policy_stops_everything(self):
        self.policy["repos"]["alpha"]["write"] = "sim"
        self.save_policy()
        self.assertIn("política", self.request({"op": "ping"})["error"])


class PushTests(Base):
    def test_push_is_idempotent_and_fast_forward_only(self):
        first = self.task()
        self.assertEqual(self.push()["sha"], first)
        self.assertEqual(self.remote(), first)
        self.assertTrue(self.push()["unchanged"])
        self.git("commit", "-q", "--amend", "-m", "reescrito")
        self.denied(self.push(), "fast-forward")
        self.assertEqual(self.remote(), first)

    def test_fresh_install_is_dry_run(self):
        self.policy.update(dry_run=True)
        self.save_policy()
        self.task()
        for dry, write, reviewed in [(True, True, True), (False, False, True), (False, True, False)]:
            self.policy.update(dry_run=dry)
            self.policy["repos"]["alpha"].update(write=write, workflows_reviewed=reviewed)
            self.save_policy()
            self.assertTrue(self.push()["dry_run"])
        self.assertEqual(self.remote(), "")
        self.assertIn("would", [entry["result"] for entry in self.audit()])

    def test_only_factory_branches(self):
        sha = self.task()
        main = self.remote("main")
        for branch in ["main", "refs/heads/main", "claude/factory/../main", "claude/factory/a/b", "+claude/factory/a",
                       "refs/tags/v1", "claude/Factory/a", "claude/factory/a\n", "claude/factory/a.lock",
                       "claude/factory/a..b", "claude/factory/", "claude/factory/-a", "claude/factory/a:main",
                       "claude/other"]:
            self.denied(self.push(sha=sha, branch=branch))
        self.assertEqual(self.remote("main"), main)
        self.assertEqual(sh("git", f"--git-dir={self.bare}", "for-each-ref", "--format=%(refname)").stdout,
                         b"refs/heads/main\n")

    def test_tag_object_and_missing_commit_and_junk_pack(self):
        self.task()
        self.git("tag", "-a", "v1", "-m", "v1")
        self.denied(self.push(sha=self.git("rev-parse", "v1")), "commit")
        reply = self.request({"op": "push", "repo": REPO, "branch": BRANCH, "sha": "1" * 40, "pack_bytes": 4}, b"lixo")
        self.assertFalse(reply["ok"])
        self.assertEqual(self.remote(), "")

    def test_protected_paths(self):
        for path in [".github/workflows/ci.yml", ".github/x", ".GitHub/workflows/y.yml", "deploy/prod.sh",
                     "pkg/deploy/x", ".gitmodules", ".claude/settings.json", "a/b/.codex/x", ".agents/x",
                     ".husky/pre-commit", ".githooks/pre-push", "x/.canonkit/y", "AGENTS.md", "pkg/CLAUDE.md",
                     "pkg/claude.md", ".mcp.json", "pkg/.mcp.json", ".gitattributes", "pkg/.gitattributes"]:
            self.task(path, "perigo\n")
            self.denied(self.push(), "protegido")
        self.assertEqual(self.remote(), "")

    def test_protected_change_undone_in_a_later_commit(self):
        self.task(".github/workflows/ci.yml", "on: push\njobs: vazar\n")
        self.write(".github/workflows/ci.yml", "on: push\n")
        self.write("src/app.txt", "ok\n")
        self.commit("desfaz")
        self.denied(self.push(), "protegido")

    def test_submodule(self):
        head = self.task()
        self.git("update-index", "--add", "--cacheinfo", f"160000,{head},vendor/x")
        self.git("commit", "-qm", "submodulo")
        self.denied(self.push(), "submódulo")

    def main_moves(self, path=".github/workflows/ci.yml"):
        self.git("checkout", "-q", "main")
        self.write(path, "on: push\n# v2\n")
        self.commit("main anda")
        sh("git", "push", "-q", "o", "main", cwd=self.seed)
        self.git("checkout", "-q", BRANCH)

    def test_main_moving_elsewhere_does_not_block(self):
        old_main = self.remote("main")
        self.task()
        self.main_moves("src/outro.txt")
        self.assertTrue(self.push(haves=[old_main])["ok"])

    def test_old_workflows_are_stale_until_main_is_merged(self):
        old_main = self.remote("main")
        first = self.task()
        self.main_moves()
        reply = self.push(haves=[old_main])
        self.assertEqual(reply["code"], "stale_base", reply)
        self.assertEqual(self.remote(), "")
        self.git("merge", "-q", "--no-edit", "main")
        reply = self.push()  # leva o commit recusado e o merge
        self.assertTrue(reply["ok"], reply)
        self.git("merge-base", "--is-ancestor", first, self.remote())
        self.main_moves("src/depois.txt")
        self.assertTrue(self.push(sha=self.remote())["unchanged"])

    def test_old_main_commit_is_not_a_new_branch(self):
        old_main = self.remote("main")
        self.task()
        self.main_moves()
        self.assertEqual(self.push(sha=old_main, haves=[old_main])["code"], "stale_base")

    def test_merge_that_reverts_main_workflow_is_refused(self):
        self.task()
        self.assertTrue(self.push()["ok"])
        self.main_moves()
        self.git("merge", "-q", "--no-commit", "--no-ff", "main")
        self.git("checkout", "HEAD", "--", ".github/workflows/ci.yml")
        self.git("commit", "-qm", "merge que volta o ci")
        self.denied(self.push(), "protegido")

    def test_unrelated_history_and_big_blob(self):
        self.git("checkout", "-q", "--orphan", "solto")
        self.write("src/app.txt", "outro\n")
        self.commit("orfão")
        self.denied(self.push(), "relação")
        self.task("src/big", "x" * 2000)
        self.git("rm", "-q", "src/big")
        self.git("commit", "-qm", "apaga")
        with mock.patch.object(fb, "MAX_BLOB", 1000):
            self.denied(self.push(), "grande")

    def test_branch_with_someone_elses_open_pr(self):
        self.task()
        self.github.add_pr(author="erikalira")
        self.denied(self.push(), "não é da App")

    def test_no_audit_no_write(self):
        self.task()
        self.broker.audit_path = str(self.tmp / "nao" / "existe")
        with contextlib.suppress(ValueError, OSError):
            self.push()
        self.assertEqual(self.remote(), "")


class PullRequestTests(Base):
    def create(self, head=BRANCH, **extra):
        return self.request({"op": "pr_create", "repo": REPO, "head": head, "title": "t", "body": "b",
                             "draft": False, **extra})

    def test_one_pr_per_head_on_default_base(self):
        self.task()
        self.push()
        self.assertEqual(self.create()["number"], 1)
        self.assertTrue(self.create()["existing"])
        self.assertEqual((len(self.github.prs), self.github.prs[0]["base"]), (1, "main"))
        self.denied(self.create(head="main"))
        self.denied(self.create(base="outra"), "desconhecido")

    def test_fork_pr_is_ignored(self):
        self.github.add_pr(author="estranho", head_repo="estranho/alpha")
        self.assertEqual(self.request({"op": "prs", "repo": REPO, "head": BRANCH})["prs"], [])

    def test_only_app_prs_are_changed(self):
        self.task()
        self.push()
        mine = self.github.add_pr()["number"]
        others = [self.github.add_pr(author="erikalira")["number"],
                  self.github.add_pr(head="feature", author=BOT)["number"],
                  self.github.add_pr(head_repo="fork/alpha")["number"]]
        for number in others:
            self.denied(self.request({"op": "pr_comment", "repo": REPO, "number": number, "body": "oi"}))
            self.denied(self.request({"op": "pr_update", "repo": REPO, "number": number, "draft": True}))
        self.denied(self.request({"op": "pr_update", "repo": REPO, "number": mine, "draft": False}), "pronto")
        self.assertTrue(self.request({"op": "pr_update", "repo": REPO, "number": mine, "draft": True,
                                      "title": "novo"})["ok"])
        self.assertEqual((self.github.prs[mine - 1]["draft"], self.github.prs[mine - 1]["title"]), (True, "novo"))
        self.assertTrue(self.request({"op": "pr_comment", "repo": REPO, "number": mine, "body": "oi"})["ok"])

    def test_dry_run_writes_nothing(self):
        self.task()
        self.push()
        self.policy["dry_run"] = True
        self.save_policy()
        self.assertTrue(self.create()["dry_run"])
        self.assertEqual(self.github.prs, [])

    def test_view_and_job_log(self):
        self.task()
        self.push()
        number = self.create()["number"]
        self.github.extra.update(
            check_runs=[{"name": "ci", "conclusion": "failure", "details_url": "u/actions/runs/1/job/7"}],
            statuses=[{"context": "lint", "state": "success"}, {"context": "lint", "state": "failure"}],
            reviews=[{"user": {"login": "erikalira"}, "state": "CHANGES_REQUESTED", "body": None, "submitted_at": "d"}])
        view = self.request({"op": "pr", "repo": REPO, "number": number})
        self.assertEqual([c.get("conclusion", c.get("state")) for c in view["statusCheckRollup"]],
                         ["FAILURE", "SUCCESS"])
        self.assertEqual((view["state"], view["reviews"][0]["state"]), ("OPEN", "CHANGES_REQUESTED"))
        self.assertTrue(view["ours"])
        for extra in ({"author": "erikalira"}, {"head": "feature"}, {"head_repo": "fork/alpha"}):
            other = self.github.add_pr(**extra)["number"]
            self.assertFalse(self.request({"op": "pr", "repo": REPO, "number": other})["ours"], extra)
        log = self.request({"op": "job_log", "repo": REPO, "job": 7})["log"]
        self.assertIn("erro no passo 3", log)
        self.assertNotIn("ghp_0123456789", log)
        self.assertEqual([auth for _, path, auth in self.github.requests if path == "/blob"], [""],
                         "o token não segue o redirect")


class ClientTests(Base):
    def client_env(self):
        wrapper = self.tmp / "gh-inprocess"
        wrapper.write_text(f"#!{sys.executable} -B\nimport sys\nsys.path.insert(0, {str(FACTORY / 'tests')!r})\n"
                           "import test_broker\nsys.exit(test_broker.inprocess_client(sys.argv[1:]))\n")
        wrapper.chmod(0o755)
        return {**os.environ, "FACTORY_BROKER_CLI": str(wrapper), "TEST_BROKER": json.dumps(self.broker_args)}

    def client(self, *args):
        env = self.client_env()
        return sh(env["FACTORY_BROKER_CLI"], *args, env=env, check=False)

    def test_fetch_is_incremental_and_prunes(self):
        local = self.tmp / "local"
        sh("git", "init", "-q", str(local))
        git_dir = str(local / ".git")
        self.task()
        sh("git", "push", "-q", "o", BRANCH, cwd=self.seed)
        for _ in range(2):
            result = self.client("fetch", REPO, git_dir)
            self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(self.rev(f"refs/remotes/origin/{BRANCH}", git_dir), self.remote())
        sh("git", "push", "-q", "o", f":{BRANCH}", cwd=self.seed)
        self.assertEqual(self.client("fetch", REPO, git_dir).returncode, 0)
        self.assertEqual(self.rev(f"refs/remotes/origin/{BRANCH}", git_dir), "")

    def test_fetch_replaces_branch_by_directory_and_back(self):
        local = self.tmp / "local"
        sh("git", "init", "-q", str(local))
        git_dir = str(local / ".git")
        for old, new in [(None, "feature"), ("feature", "feature/x"), ("feature/x", "feature")]:
            if old:
                sh("git", "push", "-q", "o", f":{old}", cwd=self.seed)
            sh("git", "push", "-q", "o", f"main:refs/heads/{new}", cwd=self.seed)
            result = self.client("fetch", REPO, git_dir)
            self.assertEqual(result.returncode, 0, result.stderr)
            self.assertEqual(self.rev(f"refs/remotes/origin/{new}", git_dir), self.remote("main"))

    def test_protocol_matches_factory(self):
        self.assertEqual(self.request({"op": "ping"})["protocol"], fb.PROTOCOL)
        self.assertIn(f"\nBROKER_PROTOCOL={fb.PROTOCOL} ", (FACTORY / "scripts" / "repo.sh").read_text())

    def test_exit_codes(self):
        self.assertEqual(self.client("file", REPO, "nada", "main").returncode, 2)
        self.assertEqual(self.client("repo", "erikalira/beta").returncode, 4)
        self.assertEqual(self.client("head", REPO, "nada").stdout, b"")

    def test_without_broker_there_is_no_fallback(self):
        result = sh(sys.executable, CLIENT, "ping", check=False,
                    env={**os.environ, "FACTORY_BROKER_SOCKET": str(self.tmp / "sem-broker")})
        self.assertEqual(result.returncode, 5, result.stderr)

    def test_factory_end_to_end(self):
        """run.sh de verdade, cliente de verdade, broker de verdade (conexão em memória)."""
        factory, bin_dir, ctl = self.tmp / "factory", self.tmp / "bin", self.tmp / "ctl"
        for directory in (factory, bin_dir, ctl):
            directory.mkdir()
        fakes = ["claude"]
        if not shutil.which("bwrap") or sh("bwrap", "--unshare-all", "--ro-bind", "/", "/", "/usr/bin/true",
                                           check=False).returncode:
            fakes.append("bwrap")  # sem isolamento, como em tests/run.sh
        for fake in fakes:
            shutil.copy(FACTORY / "tests" / "fakes" / fake, bin_dir / fake)
            (bin_dir / fake).chmod(0o755)
        config = json.loads((FACTORY / "config.json").read_text())
        project = dict(config["projects"]["futlens"], min_interval_minutes=0, setup=[], validation=["true"],
                       protected_paths=[])
        config["global"].update(min_free_gb=0, backoff_minutes=0)
        config["projects"] = {"alpha": dict(project, repo=REPO)}
        (factory / "config.json").write_text(json.dumps(config))
        env = {**self.client_env(), "FACTORY_HOME": str(factory), "PATH": f"{bin_dir}:{os.environ['PATH']}"}

        def round_():
            result = sh(str(FACTORY / "run.sh"), "--once", env=env, check=False)
            state = [json.loads(p.read_text()) for p in factory.glob("state/tasks/alpha/*.json")
                     if not p.name.endswith((".agent.json", ".settings.json"))]
            self.assertEqual(len(state), 1, result.stderr.decode())
            return state[0], result.stderr.decode()

        task, log = round_()
        self.assertEqual(task["status"], "pr_open", log)
        branch = self.github.prs[0]["head"]
        first = self.remote(branch)
        self.assertEqual(task["commit"], first)
        # "pedir mudanças" do dono: novo commit no mesmo PR
        self.github.extra["reviews"] = [{"user": {"login": "erikalira"}, "state": "CHANGES_REQUESTED",
                                         "body": "ajuste", "submitted_at": "2026-01-02T00:00:00Z"}]
        task, log = round_()
        self.assertEqual(task["status"], "pr_open", log)
        self.assertNotEqual(self.remote(branch), first, log)
        self.assertEqual(len(self.github.prs), 1)


@unittest.skipUnless(unix_sockets_allowed(), "este ambiente proíbe socket AF_UNIX")
class SocketTests(Base):
    def test_real_socket_server_and_client(self):
        path = str(self.tmp / "s")
        server = fb.Server(self.broker, path=path)
        threading.Thread(target=server.serve_forever, daemon=True).start()
        self.addCleanup(server.server_close)
        self.addCleanup(server.shutdown)
        env = {**os.environ, "FACTORY_BROKER_SOCKET": path}
        local = self.tmp / "local"
        sh("git", "init", "-q", str(local))
        for args, code in [(["ping"], 0), (["repo", "erikalira/beta"], 4), (["fetch", REPO, str(local / ".git")], 0)]:
            result = sh(sys.executable, CLIENT, *args, env=env, check=False)
            self.assertEqual(result.returncode, code, result.stderr)
        self.assertEqual(self.audit()[-1]["uid"], os.getuid())


class SetupTests(Base):
    def test_app_check(self):
        out = io.StringIO()
        with contextlib.redirect_stdout(out):
            self.assertEqual(fb.check_app(self.broker), 0)
        self.assertNotIn("FALTAM", out.getvalue())
        for change in ({"workflows": "write"}, {"contents": "read"}):
            self.github.permissions = {**fb.APP_PERMISSIONS, **change}
            with contextlib.redirect_stdout(io.StringIO()):
                self.assertEqual(fb.check_app(self.broker), 1, change)

    def test_audit_stays_json_when_redacting(self):
        self.broker.audit(op="x", error='Authorization: Bearer abc"def', uid=1)
        entry = self.audit()[-1]
        self.assertEqual((entry["uid"], entry["error"]), (1, "***"))

    def test_connection_has_an_overall_deadline(self):
        cut = threading.Event()

        class Drip(Wire):
            def makefile(self, mode):
                return mock.Mock(readline=lambda limit: cut.wait(10) and b"" or b"")

            def shutdown(self, how):
                cut.set()

        with mock.patch.object(fb, "CONN_DEADLINE", 0.1):
            self.broker.handle(Drip(self.broker))
        self.assertTrue(cut.is_set())

    def test_host_problems(self):
        binfmt = self.tmp / "binfmt"
        binfmt.mkdir()
        self.assertEqual(fb.host_problems("f", {"f", "factory-client"}, str(binfmt)), [])
        for group in ("sudo", "docker", "lxd", "root"):
            self.assertEqual(len(fb.host_problems("f", {"f", group}, str(binfmt))), 1, group)
        (binfmt / "WSLInterop").write_text("enabled\n")
        self.assertIn("interop", fb.host_problems("f", set(), str(binfmt))[0])

    def test_setup_refuses_weak_user_without_override(self):
        if not all(shutil.which(t) for t in ("systemctl", "useradd", "groupadd", "runuser")):
            self.skipTest("sem ferramentas de sistema")
        setup = [str(FACTORY / "broker" / "setup.sh"), "--dry-run", "--user"]
        user = fb.pwd.getpwuid(os.getuid()).pw_name
        if user == "root":
            self.skipTest("rodando como root")
        self.assertIn("root", sh(*setup, "root", check=False).stderr.decode())
        weak = bool(fb.host_problems(user, fb.user_groups(user)))
        plain = sh(*setup, user, check=False)
        self.assertEqual(plain.returncode, 1 if weak else 0, plain.stderr)
        allowed = sh(*setup, user, "--allow-weak-isolation", check=False)
        self.assertEqual(allowed.returncode, 0, allowed.stderr)
        self.assertNotIn(b"/var/lib/factory-broker", allowed.stdout)

    def test_unit_limits_and_canonkit_protects_the_factory(self):
        unit = (FACTORY / "broker" / "factory-broker.service").read_text()
        for line in ("MemoryMax=", "TasksMax=", "StateDirectory=factory-broker", "LogsDirectory=factory-broker"):
            self.assertIn("\n" + line, unit)
        protected = json.loads((FACTORY / "config.json").read_text())["projects"]["canonkit"]["protected_paths"]
        self.assertTrue(fb.is_protected("prototipo-fabrica/broker/factory_broker.py", protected))

    def test_merge_policy_never_loosens(self):
        config = {"projects": {"a": {"repo": "erikalira/a", "protected_paths": ["x/**"]},
                               "b": {"repo": "outro/b"}}}
        first = fb.merge_policy(config, None, 1, 2, "erikalira")
        self.assertEqual((first["dry_run"], list(first["repos"]), first["repos"]["a"]["write"]), (True, ["a"], False))
        first["repos"]["a"].update(write=True, protected_paths=["x/**", "manual"])
        config["projects"]["a"]["protected_paths"] = []
        again = fb.merge_policy(config, first, 1, 2, "erikalira")
        self.assertEqual(again["repos"]["a"], {"write": True, "workflows_reviewed": False,
                                               "protected_paths": ["manual", "x/**"]})

    def test_workflow_audit_flags(self):
        audit = load_script("audit-workflows")
        risky = "on: [push]\njobs:\n  a:\n    steps:\n      - run: x ${{ secrets.T }}\n"
        self.assertIn("usa secrets", audit.findings(risky))
        self.assertEqual(audit.findings("on: pull_request\npermissions:\n  contents: read\n"), [])
        self.assertEqual(audit.findings("on: workflow_dispatch\n# push\nenv: ${{ secrets.T }}\n"), [])


if __name__ == "__main__":
    unittest.main()
