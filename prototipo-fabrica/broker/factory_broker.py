#!/usr/bin/python3 -I
"""Broker de credenciais da fábrica: o único processo que usa a chave da GitHub App.

Não confia em quem chama: cada operação é da lista fixa OPS, conferida contra a
política do root. Contrato: openspec/changes/github-app-broker/design.md.
Um arquivo só, biblioteca padrão: é isto que o setup.sh copia para /usr/local/lib.
"""
import base64
import contextlib
import datetime
import fnmatch
import grp
import json
import os
import pwd
import re
import shutil
import socket
import socketserver
import struct
import subprocess
import sys
import tempfile
import threading
import time
import urllib.error
import urllib.parse
import urllib.request

POLICY_PATH = "/etc/factory-broker/policy.json"
KEY_PATH = "/etc/factory-broker/app.pem"
STATE_PATH = "/var/lib/factory-broker"
AUDIT_PATH = "/var/log/factory-broker/audit.jsonl"
API_URL = "https://api.github.com"
GIT_URL = "https://github.com/"

MAX_HEADER = 256 * 1024
MAX_PUSH_PACK = 50 * 1024 * 1024
MAX_BLOB = 10 * 1024 * 1024
MAX_COMMITS = 50
MAX_FILES = 2000
MAX_API_BYTES = 10 * 1024 * 1024
MAX_LOG_BYTES = 50 * 1024 * 1024
LOG_TAIL = 16 * 1024
RENEW_BEFORE = 300
CONN_DEADLINE = 900  # teto de uma conexão inteira, mesmo pingando um byte por vez
PROTOCOL = 1  # suba junto com BROKER_PROTOCOL em scripts/repo.sh quando o contrato mudar
# sempre protegidos, em qualquer nível: CI e instruções que agentes e ferramentas executam
ALWAYS_PROTECTED = (".gitmodules", ".gitattributes", ".mcp.json", "AGENTS.md", "CLAUDE.md",
                    *(p for d in (".github", ".claude", ".codex", ".agents", ".husky", ".githooks", ".canonkit")
                      for p in (d, d + "/**")))
WEAK_GROUPS = ("root", "sudo", "wheel", "admin", "docker", "lxd", "incus-admin", "disk")
BINFMT = "/proc/sys/fs/binfmt_misc"

READ_CONTENTS = {"contents": "read"}
READ_PRS = {"pull_requests": "read"}
READ_PR = {"pull_requests": "read", "checks": "read", "statuses": "read"}
READ_CHECKS = {"checks": "read", "statuses": "read"}
READ_ISSUES = {"issues": "read"}
READ_ACTIONS = {"actions": "read"}
PUSH = {"contents": "write"}
WRITE_PR = {"pull_requests": "write", "contents": "read"}
# o que a App precisa ter (e nada além disso é desejável)
APP_PERMISSIONS = {"contents": "write", "pull_requests": "write", "issues": "read", "actions": "read",
                   "checks": "read", "statuses": "read", "metadata": "read"}

# op: {campo: tipo}; "?" no fim do nome = opcional
OPS = {
    "ping": {},
    "repo": {"repo": str},
    "file": {"repo": str, "path": str, "ref": str},
    "branches": {"repo": str, "name?": str},
    "commits": {"repo": str, "ref": str},
    "issues": {"repo": str},
    "prs": {"repo": str, "head?": str},
    "pr": {"repo": str, "number": int},
    "checks": {"repo": str, "sha": str},
    "job_log": {"repo": str, "job": int},
    "fetch": {"repo": str, "haves": list},
    "push": {"repo": str, "branch": str, "sha": str, "pack_bytes": int},
    "pr_create": {"repo": str, "head": str, "title": str, "body": str, "draft": bool},
    "pr_update": {"repo": str, "number": int, "title?": str, "body?": str, "draft?": bool},
    "pr_comment": {"repo": str, "number": int, "body": str},
}

NAME_RE = re.compile(r"[A-Za-z0-9_.-]{1,100}")
BRANCH_RE = re.compile(r"claude/factory/[A-Za-z0-9][A-Za-z0-9._-]{0,100}")
REF_RE = re.compile(r"[A-Za-z0-9_][A-Za-z0-9._/+-]{0,200}")
SHA_RE = re.compile(r"[0-9a-f]{40}")
SECRET_RE = re.compile(
    r"gh[pousr]_[A-Za-z0-9_.-]{8,}|github_pat_[A-Za-z0-9_]{8,}|sk-[A-Za-z0-9_-]{12,}|AKIA[0-9A-Z]{16}"
    r"|eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}"
    r"|(?i:authorization: *(?:bearer|token|basic) +\S+)"
    r"|-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?(?:-----END [A-Z ]*PRIVATE KEY-----|\Z)")


class BrokerError(Exception):
    code = "error"


class Denied(BrokerError):
    code = "denied"


class NotFound(BrokerError):
    code = "not_found"


class StaleBase(BrokerError):
    """Recusa que se resolve mesclando o branch padrão atual."""
    code = "stale_base"


class GitHubError(BrokerError):
    def __init__(self, status, message):
        super().__init__(f"GitHub respondeu {status}: {redact(message)[:300]}")
        self.status = status


def redact(text):
    return SECRET_RE.sub("***", text)


def check_branch(branch):
    if not BRANCH_RE.fullmatch(branch) or ".." in branch or branch.endswith((".", ".lock")):
        raise Denied("branch fora de claude/factory/<id>")


def check_ref(ref):
    if not REF_RE.fullmatch(ref) or ".." in ref:
        raise Denied("ref inválida")


def is_protected(path, patterns):
    """Mesma semântica de path_matches (scripts/guard.sh): * cruza /, vale em qualquer nível."""
    path = path.lower()
    for pattern in (*ALWAYS_PROTECTED, *patterns):
        pattern = pattern.lower()
        if pattern.startswith("**/"):
            pattern = pattern[3:]
        pattern = pattern.replace("**", "*")
        if fnmatch.fnmatchcase(path, pattern) or fnmatch.fnmatchcase(path, "*/" + pattern):
            return True
    return False


def parse_policy(data):
    def need(ok, what):
        if not ok:
            raise BrokerError(f"política inválida: {what}")

    need(isinstance(data, dict) and set(data) == {"app_id", "installation_id", "owner", "dry_run", "repos"}, "chaves")
    need(type(data["app_id"]) is int and type(data["installation_id"]) is int, "ids")
    need(type(data["owner"]) is str and NAME_RE.fullmatch(data["owner"]), "owner")
    need(type(data["dry_run"]) is bool, "dry_run")
    need(type(data["repos"]) is dict, "repos")
    for name, repo in data["repos"].items():
        need(NAME_RE.fullmatch(name) and name not in (".", ".."), f"nome {name!r}")
        need(type(repo) is dict and set(repo) == {"write", "workflows_reviewed", "protected_paths"}, f"{name}: chaves")
        need(type(repo["write"]) is bool and type(repo["workflows_reviewed"]) is bool, f"{name}: booleanos")
        need(type(repo["protected_paths"]) is list and all(type(p) is str and p for p in repo["protected_paths"]),
             f"{name}: protected_paths")
    return data


def merge_policy(config, current, app_id, installation_id, owner):
    """Política nova a partir do config.json, sem nunca afrouxar a existente."""
    policy = current or {"app_id": app_id, "installation_id": installation_id, "owner": owner,
                         "dry_run": True, "repos": {}}
    policy.update(app_id=app_id, installation_id=installation_id, owner=owner)
    for project in config["projects"].values():
        repo_owner, _, name = project["repo"].partition("/")
        if repo_owner != owner:
            continue
        entry = policy["repos"].setdefault(name, {"write": False, "workflows_reviewed": False, "protected_paths": []})
        entry["protected_paths"] = sorted(set(entry["protected_paths"]) | set(project.get("protected_paths", [])))
    return parse_policy(policy)


class _NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None


class Broker:
    # api_url e git_url só são trocados pelos testes; main() usa as constantes.
    def __init__(self, policy_path=POLICY_PATH, key_path=KEY_PATH, state_path=STATE_PATH, audit_path=AUDIT_PATH,
                 api_url=API_URL, git_url=GIT_URL, protocols="https"):
        self.policy_path, self.key_path, self.state_path = policy_path, key_path, state_path
        self.audit_path, self.api_url, self.git_url, self.protocols = audit_path, api_url, git_url, protocols
        self.opener = urllib.request.build_opener(urllib.request.ProxyHandler({}), _NoRedirect)
        self.tokens = {}
        self.locks = {}
        self.guard = threading.Lock()
        self._bot = None

    # --- política e auditoria ---
    def policy(self):
        try:
            with open(self.policy_path, encoding="utf-8") as f:
                return parse_policy(json.load(f))
        except (OSError, ValueError) as error:
            raise BrokerError(f"política ilegível: {type(error).__name__}") from None

    def audit(self, **entry):
        entry = {"ts": datetime.datetime.now(datetime.timezone.utc).isoformat(timespec="seconds"), **entry}
        # redige valor a valor: redigir o JSON pronto pode comer uma aspa e quebrar a linha
        line = json.dumps({k: redact(v) if isinstance(v, str) else v for k, v in entry.items()}, ensure_ascii=False)
        with self.guard:
            fd = os.open(self.audit_path, os.O_WRONLY | os.O_APPEND | os.O_CREAT, 0o640)
            try:
                os.write(fd, (line + "\n").encode("utf-8", "replace"))
            finally:
                os.close(fd)

    def repo(self, full):
        """(política, nome, entrada). Só o texto exato "dono/nome" da lista passa."""
        policy = self.policy()
        owner, _, name = full.partition("/")
        if owner != policy["owner"] or name not in policy["repos"]:
            raise Denied("repositório fora da lista permitida")
        return policy, name, policy["repos"][name]

    @staticmethod
    def writable(policy, entry):
        return not policy["dry_run"] and entry["write"] and entry["workflows_reviewed"]

    # --- GitHub ---
    def jwt(self):
        def b64(raw):
            return base64.urlsafe_b64encode(raw).rstrip(b"=")

        now = int(time.time())
        claims = {"iat": now - 60, "exp": now + 480, "iss": str(self.policy()["app_id"])}
        signed = b64(b'{"alg":"RS256","typ":"JWT"}') + b"." + b64(json.dumps(claims).encode())
        # o openssl lê a chave do disco: ela nem passa pela memória deste processo
        result = subprocess.run(["openssl", "dgst", "-sha256", "-sign", self.key_path], input=signed,
                                capture_output=True, timeout=30)
        if result.returncode != 0:
            raise BrokerError("não foi possível assinar o JWT (chave ausente ou inválida)")
        return (signed + b"." + b64(result.stdout)).decode()

    def http(self, method, url, auth=None, body=None):
        headers = {"Accept": "application/vnd.github+json", "User-Agent": "factory-broker",
                   "X-GitHub-Api-Version": "2022-11-28"}
        if auth:
            headers["Authorization"] = f"Bearer {auth}"
        data = None if body is None else json.dumps(body).encode()
        request = urllib.request.Request(url, data=data, headers=headers, method=method)
        try:
            return self.opener.open(request, timeout=60)
        except urllib.error.HTTPError:
            raise  # quem chama trata o status
        except (urllib.error.URLError, OSError) as error:
            raise BrokerError(f"falha de rede com o GitHub: {type(error).__name__}") from None

    @staticmethod
    def http_failure(error):
        if error.code == 404:
            return NotFound("não encontrado no GitHub")
        try:
            message = str(json.loads(error.read(4096)).get("message", ""))
        except (ValueError, AttributeError, OSError):
            message = ""
        return GitHubError(error.code, message)

    def json_call(self, method, path, auth, body=None):
        with self.http(method, self.api_url + path, auth, body) as response:
            raw = response.read(MAX_API_BYTES + 1)
        if len(raw) > MAX_API_BYTES:
            raise BrokerError("resposta do GitHub grande demais")
        return json.loads(raw) if raw else None

    def token(self, name, permissions):
        key = (name, tuple(sorted(permissions.items())))
        with self.guard:
            cached = self.tokens.get(key)
        if cached and cached[1] - time.time() > RENEW_BEFORE:
            return cached[0]
        installation = self.policy()["installation_id"]
        try:
            reply = self.json_call("POST", f"/app/installations/{installation}/access_tokens", self.jwt(),
                                   {"repositories": [name], "permissions": permissions})
        except urllib.error.HTTPError as error:
            raise self.http_failure(error) from None
        expires = datetime.datetime.fromisoformat(reply["expires_at"].replace("Z", "+00:00")).timestamp()
        with self.guard:
            self.tokens[key] = (reply["token"], expires)
        return reply["token"]

    def api(self, method, name, path, permissions, body=None):
        """Chamada com token do repositório; renova uma vez se o GitHub recusar o token."""
        owner = self.policy()["owner"]
        for attempt in (1, 2):
            try:
                url = path if path == "/graphql" else f"/repos/{owner}/{name}{path}"
                return self.json_call(method, url, self.token(name, permissions), body)
            except urllib.error.HTTPError as error:
                if error.code != 401 or attempt == 2:
                    raise self.http_failure(error) from None
                with self.guard:
                    self.tokens.clear()

    def pages(self, name, path, permissions, key=None, pages=5):
        items = []
        for page in range(1, pages + 1):
            join = "&" if "?" in path else "?"
            reply = self.api("GET", name, f"{path}{join}per_page=100&page={page}", permissions)
            chunk = reply[key] if key else reply
            items += chunk
            if len(chunk) < 100:
                break
        return items

    def default_branch(self, name):
        return self.api("GET", name, "", READ_CONTENTS)["default_branch"]

    def bot_login(self):
        if not self._bot:
            try:
                self._bot = self.json_call("GET", "/app", self.jwt())["slug"] + "[bot]"
            except urllib.error.HTTPError as error:
                raise self.http_failure(error) from None
        return self._bot

    # --- git ---
    def git(self, gitdir, *args, token=None, stdin=None, stdin_file=None, stdout=None, ok=(0,)):
        env = {"PATH": "/usr/bin:/bin", "HOME": self.state_path, "LANG": "C.UTF-8", "GIT_CONFIG_NOSYSTEM": "1",
               "GIT_CONFIG_GLOBAL": "/dev/null", "GIT_TERMINAL_PROMPT": "0", "GIT_ALLOW_PROTOCOL": self.protocols,
               "GIT_NO_REPLACE_OBJECTS": "1"}
        if token:  # pelo ambiente, nunca no argv
            basic = base64.b64encode(f"x-access-token:{token}".encode()).decode()
            env.update(GIT_CONFIG_COUNT="1", GIT_CONFIG_KEY_0=f"http.{self.git_url}.extraheader",
                       GIT_CONFIG_VALUE_0=f"Authorization: Basic {basic}")
        command = ["git", "-c", "core.hooksPath=/dev/null", "-c", "core.fsmonitor=false", "-c", "credential.helper=",
                   "-c", "http.followRedirects=false", f"--git-dir={gitdir}", *args]
        streams = {"stdin": stdin_file} if stdin_file else {"input": stdin or b""}
        result = subprocess.run(command, env=env, timeout=900, stdout=stdout or subprocess.PIPE,
                                stderr=subprocess.PIPE, **streams)
        if result.returncode not in ok:
            detail = result.stderr.decode("utf-8", "replace")
            if token:
                detail = detail.replace(token, "***").replace(basic, "***")
            raise BrokerError(f"git {args[0]} falhou ({result.returncode}): {redact(detail)[-400:]}")
        return result

    def lock(self, name):
        with self.guard:
            return self.locks.setdefault(name, threading.Lock())

    def url(self, name):
        return f"{self.git_url}{self.policy()['owner']}/{name}.git"

    def mirror(self, name):
        """Espelho atualizado do repositório. Chame com o lock do repositório."""
        path = os.path.join(self.state_path, "mirrors", f"{name}.git")
        if not os.path.isdir(path):
            os.makedirs(path, mode=0o700)
            self.git(path, "init", "--quiet", "--bare")
        self.git(path, "fetch", "--quiet", "--prune", "--no-tags", self.url(name), "+refs/heads/*:refs/heads/*",
                 token=self.token(name, READ_CONTENTS))
        return path

    def heads(self, mirror):
        out = self.git(mirror, "for-each-ref", "--format=%(objectname) %(refname)", "refs/heads").stdout.decode()
        return {ref[len("refs/heads/"):]: sha for sha, ref in (line.split(" ", 1) for line in out.splitlines())}

    def is_ancestor(self, repo, old, new):
        return self.git(repo, "merge-base", "--is-ancestor", old, new, ok=(0, 1)).returncode == 0

    def protected_state(self, repo, commit, patterns):
        out = self.git(repo, "ls-tree", "-r", "-z", "--full-tree", commit).stdout.decode("utf-8", "surrogateescape")
        state = {}
        for entry in filter(None, out.split("\0")):
            meta, path = entry.split("\t", 1)
            mode, _, oid = meta.split()
            if mode == "160000" or is_protected(path, patterns):
                state[path] = (mode, oid)
        return state

    # --- leituras ---
    def op_ping(self, req):
        policy = self.policy()
        return {"protocol": PROTOCOL, "dry_run": policy["dry_run"], "repos": {f"{policy['owner']}/{name}": {"write": self.writable(policy, entry)}
                                                       for name, entry in policy["repos"].items()}}

    def op_repo(self, req):
        _, name, _ = self.repo(req["repo"])
        return {"default_branch": self.default_branch(name)}

    def op_file(self, req):
        _, name, _ = self.repo(req["repo"])
        check_ref(req["ref"])
        path = req["path"]
        if path.startswith("/") or ".." in path.split("/") or not path.isprintable() or len(path) > 500:
            raise Denied("caminho inválido")
        reply = self.api("GET", name, f"/contents/{urllib.parse.quote(path)}?ref={urllib.parse.quote(req['ref'])}",
                         READ_CONTENTS)
        if not isinstance(reply, dict) or reply.get("encoding") != "base64":
            raise BrokerError("não é um arquivo (ou é grande demais)")
        return {"content": reply["content"]}

    def op_branches(self, req):
        _, name, _ = self.repo(req["repo"])
        if "name" not in req:
            return {"branches": {b["name"]: b["commit"]["sha"] for b in self.pages(name, "/branches", READ_CONTENTS)}}
        check_ref(req["name"])
        try:
            ref = self.api("GET", name, f"/git/ref/heads/{urllib.parse.quote(req['name'])}", READ_CONTENTS)
        except NotFound:
            return {"branches": {}}
        return {"branches": {req["name"]: ref["object"]["sha"]}}

    def op_commits(self, req):
        _, name, _ = self.repo(req["repo"])
        check_ref(req["ref"])
        reply = self.api("GET", name, f"/commits?per_page=30&sha={urllib.parse.quote(req['ref'])}", READ_CONTENTS)
        return {"commits": [{"sha": c["sha"], "message": c["commit"]["message"][:2000],
                             "author": c["commit"]["author"]["name"], "date": c["commit"]["author"]["date"]}
                            for c in reply]}

    def op_issues(self, req):
        _, name, _ = self.repo(req["repo"])
        reply = self.pages(name, "/issues?state=open", READ_ISSUES)
        return {"issues": [{"number": i["number"], "title": i["title"], "author": i["user"]["login"],
                            "body": (i["body"] or "")[:4000]} for i in reply if "pull_request" not in i]}

    @staticmethod
    def shape(pr):
        """Formato que a fábrica já lia do gh."""
        merged = bool(pr.get("merged_at"))
        mergeable = {True: "MERGEABLE", False: "CONFLICTING"}.get(pr.get("mergeable"), "UNKNOWN")
        return {"number": pr["number"], "state": "MERGED" if merged else pr["state"].upper(), "url": pr["html_url"],
                "headRefName": pr["head"]["ref"], "headRefOid": pr["head"]["sha"], "isDraft": bool(pr.get("draft")),
                "mergeable": mergeable}

    def own_repo_pr(self, name, pr):
        return (pr["head"].get("repo") or {}).get("full_name") == f"{self.policy()['owner']}/{name}"

    def list_prs(self, name, head=None, permissions=READ_PRS):
        query = "/pulls?state=open"
        if head is not None:
            query = f"/pulls?state=all&head={self.policy()['owner']}:{urllib.parse.quote(head)}"
        # PR de fork com o mesmo nome de branch não é da fábrica nem conta como duplicata
        return [pr for pr in self.pages(name, query, permissions) if self.own_repo_pr(name, pr)]

    def op_prs(self, req):
        _, name, _ = self.repo(req["repo"])
        if "head" in req:
            check_ref(req["head"])
        return {"prs": [self.shape(pr) for pr in self.list_prs(name, req.get("head"))]}

    def rollup(self, name, sha, permissions):
        runs = self.pages(name, f"/commits/{sha}/check-runs", permissions, key="check_runs")
        statuses = self.pages(name, f"/commits/{sha}/statuses", permissions)
        latest = {}
        for status in statuses:  # vem do mais novo para o mais antigo
            latest.setdefault(status["context"], status)
        return ([{"name": r["name"], "conclusion": (r["conclusion"] or "").upper(), "detailsUrl": r.get("details_url")}
                 for r in runs] +
                [{"context": s["context"], "state": s["state"].upper(), "detailsUrl": s.get("target_url")}
                 for s in latest.values()])

    def op_pr(self, req):
        _, name, _ = self.repo(req["repo"])
        number = req["number"]
        pr = self.api("GET", name, f"/pulls/{number}", READ_PR)
        view = self.shape(pr)
        # a App só altera o que é dela; a fábrica usa isto para não agendar rework que não poderá publicar
        view["ours"] = (self.own_repo_pr(name, pr) and bool(BRANCH_RE.fullmatch(pr["head"]["ref"]))
                        and pr["user"]["login"] == self.bot_login())
        view["statusCheckRollup"] = self.rollup(name, pr["head"]["sha"], READ_PR)
        view["reviews"] = [{"author": {"login": (r.get("user") or {}).get("login")}, "state": r["state"],
                            "body": r.get("body") or "", "submittedAt": r.get("submitted_at") or ""}
                           for r in self.pages(name, f"/pulls/{number}/reviews", READ_PR)]
        view["comments"] = [{"author": {"login": (c.get("user") or {}).get("login")}, "body": c.get("body") or "",
                             "createdAt": c["created_at"]}
                            for c in self.pages(name, f"/issues/{number}/comments", READ_PR)]
        return view

    def op_checks(self, req):
        _, name, _ = self.repo(req["repo"])
        if not SHA_RE.fullmatch(req["sha"]):
            raise Denied("sha inválido")
        return {"checks": self.rollup(name, req["sha"], READ_CHECKS)}

    def op_job_log(self, req):
        _, name, _ = self.repo(req["repo"])
        url = f"{self.api_url}/repos/{self.policy()['owner']}/{name}/actions/jobs/{req['job']}/logs"
        try:
            try:
                response = self.http("GET", url, self.token(name, READ_ACTIONS))
            except urllib.error.HTTPError as error:
                location = error.headers.get("Location") if error.code in (301, 302, 307) else None
                if not location or urllib.parse.urlsplit(location).scheme != urllib.parse.urlsplit(url).scheme:
                    raise
                # URL assinada de outro host: segue uma vez, sem o token
                response = self.http("GET", location)
        except urllib.error.HTTPError as error:
            raise self.http_failure(error) from None
        tail, total = b"", 0
        with response:
            while chunk := response.read(65536):
                total += len(chunk)
                tail = (tail + chunk)[-LOG_TAIL * 2:]
                if total > MAX_LOG_BYTES:
                    break
        return {"log": redact(tail.decode("utf-8", "replace"))[-LOG_TAIL:]}

    def op_fetch(self, req, out):
        _, name, _ = self.repo(req["repo"])
        haves = req["haves"]
        if len(haves) > 2000 or not all(type(h) is str and SHA_RE.fullmatch(h) for h in haves):
            raise Denied("haves inválidos")
        default = self.default_branch(name)
        with self.lock(name):
            mirror = self.mirror(name)
            heads = self.heads(mirror)
            known = self.git(mirror, "cat-file", "--batch-check", stdin="".join(h + "\n" for h in haves).encode())
            have = [line.split()[0] for line in known.stdout.decode().splitlines() if line.split()[1] == "commit"]
            revs = "".join(f"{sha}\n" for sha in heads.values()) + "".join(f"^{sha}\n" for sha in have)
            if heads and self.git(mirror, "rev-list", "-n1", "--stdin", stdin=revs.encode()).stdout:
                self.git(mirror, "pack-objects", "--revs", "--stdout", "--quiet", stdin=revs.encode(), stdout=out)
        return {"refs": heads, "default_branch": default}

    # --- escritas ---
    def op_push(self, req, pack):
        policy, name, entry = self.repo(req["repo"])
        branch, sha = req["branch"], req["sha"]
        check_branch(branch)
        if not SHA_RE.fullmatch(sha):
            raise Denied("sha inválido")
        default = self.default_branch(name)
        if branch == default:
            raise Denied("push no branch padrão")
        bot = self.bot_login()
        if any(pr["state"] == "open" and pr["user"]["login"] != bot for pr in self.list_prs(name, branch)):
            raise Denied("o branch tem PR aberto que não é da App")

        with self.lock(name):
            mirror = self.mirror(name)
            heads = self.heads(mirror)
            # quarentena: o pack só enxerga o espelho e é descartado no fim
            with tempfile.TemporaryDirectory(dir=self.state_path, prefix="push-") as quarantine:
                self.git(quarantine, "init", "--quiet", "--bare")
                with open(os.path.join(quarantine, "objects", "info", "alternates"), "w", encoding="utf-8") as f:
                    f.write(os.path.abspath(os.path.join(mirror, "objects")) + "\n")
                with open(pack, "rb") as f:
                    self.git(quarantine, "index-pack", "--stdin", "--strict", "--fix-thin", stdin_file=f)
                self.check_push(quarantine, heads, default, branch, sha, entry["protected_paths"])
                if heads.get(branch) == sha:
                    return {"sha": sha, "unchanged": True}
                self.check_workflows_current(quarantine, heads[default], sha)
                if not self.writable(policy, entry):
                    return {"sha": sha, "dry_run": True}
                # sem "+" e sem --force: se o remoto andou, o GitHub recusa
                self.git(quarantine, "push", "--quiet", "--no-verify", self.url(name), f"{sha}:refs/heads/{branch}",
                         token=self.token(name, PUSH))
        return {"sha": sha}

    def check_push(self, repo, heads, default, branch, sha, patterns):
        kind = self.git(repo, "cat-file", "-t", sha, ok=(0, 128))
        if kind.stdout.strip() != b"commit":
            raise Denied("o sha enviado não é um commit presente no pack")
        if default not in heads:
            raise BrokerError("branch padrão ausente no espelho")
        old = heads.get(branch)
        if old and not self.is_ancestor(repo, old, sha):
            raise Denied("push não é fast-forward do branch remoto")
        revs = f"{sha}\n" + "".join(f"^{head}\n" for head in heads.values())
        new = self.git(repo, "rev-list", "--stdin", stdin=revs.encode()).stdout.decode().split()
        if len(new) > MAX_COMMITS:
            raise Denied("commits demais em um push")

        objects = self.git(repo, "rev-list", "--objects", "--stdin", stdin=revs.encode()).stdout
        ids = b"".join(line.split()[0] + b"\n" for line in objects.splitlines())
        if ids.count(b"\n") > MAX_FILES * 4:
            raise Denied("objetos demais em um push")
        for line in self.git(repo, "cat-file", "--batch-check", stdin=ids).stdout.decode().splitlines():
            _, object_type, size = line.split()
            if object_type == "blob" and int(size) > MAX_BLOB:
                raise Denied("arquivo grande demais")

        # Cada commit novo (e a ponta) tem de carregar os caminhos protegidos idênticos aos da base
        # revisada (merge-base com o branch padrão). Vale para commit comum, merge e "muda e desfaz".
        states = {}

        def state(commit):
            if commit not in states:
                states[commit] = self.protected_state(repo, commit, patterns)
            return states[commit]

        for commit in dict.fromkeys([sha, *new]):
            found = self.git(repo, "merge-base", "--all", commit, heads[default], ok=(0, 1)).stdout.decode().split()
            if not found:
                raise Denied("histórico sem relação com o branch padrão")
            if all(state(commit) != state(base) for base in found):
                changed = sorted(set(state(commit).items()) ^ set(state(found[0]).items()))
                raise Denied(f"caminho protegido ou submódulo alterado: {changed[0][0][:200]}")

    def check_workflows_current(self, repo, default_tip, sha):
        """O push roda os workflows da ponta: têm de ser os de agora, não uma versão antiga já revisada."""
        def github(commit):
            return {path: entry for path, entry in self.protected_state(repo, commit, []).items()
                    if path.lower() == ".github" or path.lower().startswith(".github/")}

        if github(sha) != github(default_tip):
            raise StaleBase(".github difere do branch padrão atual: mescle o branch padrão e envie de novo")

    def factory_pr(self, name, number):
        pr = self.api("GET", name, f"/pulls/{number}", WRITE_PR)
        check_branch(pr["head"]["ref"])
        if not self.own_repo_pr(name, pr) or pr["user"]["login"] != self.bot_login():
            raise Denied("o PR não foi aberto pela App neste repositório")
        return pr

    @staticmethod
    def check_text(title=None, body=None):
        if title is not None and not (0 < len(title) <= 256):
            raise Denied("título vazio ou longo demais")
        if body is not None and len(body) > 65536:
            raise Denied("texto longo demais")

    def op_pr_create(self, req):
        policy, name, entry = self.repo(req["repo"])
        check_branch(req["head"])
        self.check_text(req["title"], req["body"])
        default = self.default_branch(name)
        for pr in self.list_prs(name, req["head"], WRITE_PR):
            if pr["state"] == "open":
                return {"number": pr["number"], "url": pr["html_url"], "existing": True}
        if not self.writable(policy, entry):
            return {"dry_run": True}
        pr = self.api("POST", name, "/pulls", WRITE_PR,
                      {"title": req["title"], "body": req["body"], "head": req["head"], "base": default,
                       "draft": req["draft"]})
        return {"number": pr["number"], "url": pr["html_url"]}

    def op_pr_update(self, req):
        policy, name, entry = self.repo(req["repo"])
        self.check_text(req.get("title"), req.get("body"))
        if req.get("draft") is False:
            raise Denied("a fábrica não marca PR como pronto")
        pr = self.factory_pr(name, req["number"])
        if not self.writable(policy, entry):
            return {"dry_run": True}
        fields = {key: req[key] for key in ("title", "body") if key in req}
        if fields:
            self.api("PATCH", name, f"/pulls/{req['number']}", WRITE_PR, fields)
        if req.get("draft") and not pr.get("draft"):
            # a API REST não converte para rascunho; mutação fixa, só o id varia
            reply = self.api("POST", name, "/graphql", WRITE_PR, {
                "query": "mutation($id:ID!){convertPullRequestToDraft(input:{pullRequestId:$id}){clientMutationId}}",
                "variables": {"id": pr["node_id"]}})
            if reply.get("errors"):
                raise BrokerError("o GitHub recusou converter o PR em rascunho")
        return {}

    def op_pr_comment(self, req):
        policy, name, entry = self.repo(req["repo"])
        if not req["body"]:
            raise Denied("comentário vazio")
        self.check_text(body=req["body"])
        self.factory_pr(name, req["number"])
        if not self.writable(policy, entry):
            return {"dry_run": True}
        self.api("POST", name, f"/issues/{req['number']}/comments", WRITE_PR, {"body": req["body"]})
        return {}

    # --- protocolo ---
    @staticmethod
    def validate(req):
        if type(req) is not dict or type(req.get("op")) is not str or req["op"] not in OPS:
            raise Denied("operação desconhecida")
        fields = {key.rstrip("?"): (kind, key.endswith("?")) for key, kind in OPS[req["op"]].items()}
        unknown = set(req) - set(fields) - {"op"}
        if unknown:
            raise Denied("campo desconhecido")
        for key, (kind, optional) in fields.items():
            if key not in req:
                if not optional:
                    raise Denied(f"campo ausente: {key}")
            elif type(req[key]) is not kind or (kind is int and req[key] < 0):
                raise Denied(f"tipo inválido: {key}")

    def handle(self, conn):
        # o timeout do socket vale por leitura; este corta a conexão inteira
        deadline = threading.Timer(CONN_DEADLINE, conn.shutdown, [socket.SHUT_RDWR])
        deadline.daemon = True
        deadline.start()
        try:
            self.serve(conn)
        finally:
            deadline.cancel()

    def serve(self, conn):
        conn.settimeout(300)
        uid = struct.unpack("3i", conn.getsockopt(socket.SOL_SOCKET, socket.SO_PEERCRED, 12))[1]
        stream = conn.makefile("rb")
        entry = {"uid": uid, "op": None}
        with tempfile.TemporaryDirectory(dir=self.state_path, prefix="req-") as work:
            out_path = os.path.join(work, "out.pack")
            try:
                line = stream.readline(MAX_HEADER + 1)
                if len(line) > MAX_HEADER or not line.endswith(b"\n"):
                    raise Denied("pedido inválido ou grande demais")
                try:
                    req = json.loads(line)
                except (ValueError, RecursionError):
                    raise Denied("pedido não é JSON") from None
                self.validate(req)
                op = req["op"]
                entry["op"] = op
                entry.update({k: str(req[k])[:200] for k in ("repo", "branch", "head", "sha", "number") if k in req})
                if op in ("push", "pr_create", "pr_update", "pr_comment"):
                    # sem conseguir auditar, não escreve
                    self.audit(**entry, result="attempt")
                if op == "push":
                    reply = self.op_push(req, self.receive(stream, req["pack_bytes"], work))
                elif op == "fetch":
                    with open(out_path, "wb") as out:
                        reply = self.op_fetch(req, out)
                    reply["pack_bytes"] = os.path.getsize(out_path)
                else:
                    reply = getattr(self, "op_" + op)(req)
                reply = {"ok": True, **reply}
                result = "would" if reply.get("dry_run") and op != "ping" else "ok"
                self.audit(**entry, result=result)
            except BrokerError as error:
                reply = {"ok": False, "code": error.code, "error": redact(str(error))}
                self.audit(**entry, result=error.code, error=reply["error"])
            except Exception as error:  # inesperado: só o tipo sai, para não vazar nada
                reply = {"ok": False, "code": "error", "error": f"erro interno: {type(error).__name__}"}
                self.audit(**entry, result="error", error=reply["error"])
            conn.sendall(json.dumps(reply).encode() + b"\n")
            if reply.get("pack_bytes"):
                with open(out_path, "rb") as f:
                    conn.sendfile(f)

    @staticmethod
    def receive(stream, size, work):
        if not 0 < size <= MAX_PUSH_PACK:
            raise Denied("pack vazio ou grande demais")
        path = os.path.join(work, "in.pack")
        with open(path, "wb") as f:
            left = size
            while left:
                chunk = stream.read(min(left, 65536))
                if not chunk:
                    raise Denied("pack incompleto")
                f.write(chunk)
                left -= len(chunk)
        return path


class Server(socketserver.ThreadingMixIn, socketserver.UnixStreamServer):
    daemon_threads = True

    def __init__(self, broker, path=None, fd=None):
        self.broker = broker
        self.slots = threading.BoundedSemaphore(8)
        super().__init__(path or "", None, bind_and_activate=fd is None)
        if fd is not None:
            self.socket.close()
            self.socket = socket.socket(fileno=fd)

    def finish_request(self, request, client_address):
        with self.slots:
            try:
                self.broker.handle(request)
            except OSError:
                pass  # cliente desconectou


def check_app(broker):
    """Confere chave, instalação e permissões da App (chamada real ao GitHub)."""
    policy = broker.policy()
    try:
        app = broker.json_call("GET", "/app", broker.jwt())
        installation = broker.json_call("GET", f"/app/installations/{policy['installation_id']}", broker.jwt())
    except urllib.error.HTTPError as error:
        raise broker.http_failure(error) from None
    granted = installation["permissions"]
    levels = {"read": 1, "write": 2, "admin": 3}
    missing = [f"{k}:{v}" for k, v in APP_PERMISSIONS.items() if levels.get(granted.get(k), 0) < levels[v]]
    extra = [f"{k}:{v}" for k, v in granted.items() if levels.get(v, 3) > levels.get(APP_PERMISSIONS.get(k), 0)]
    print(f"App: {app['slug']} (dono {installation['account']['login']})")
    if missing:
        print("FALTAM permissões na App: " + ", ".join(sorted(missing)))
    if extra:
        print("Permissões A MAIS na App (remova): " + ", ".join(sorted(extra)))
    if installation["account"]["login"] != policy["owner"]:
        print("A instalação é de outro dono!")
        return 1
    return 1 if missing or extra else 0


def host_problems(user, groups, binfmt=BINFMT):
    """O que deixa quem roda como `user` virar root e ler a chave."""
    found = [f"{user} é root ou está no grupo '{group}'" for group in WEAK_GROUPS if group in groups]
    try:
        interop = [n for n in os.listdir(binfmt) if n.startswith("WSLInterop")]
    except OSError:
        interop = []
    if interop:
        found.append("interop do Windows ativo ('wsl.exe -u root' não pede senha): em /etc/wsl.conf, "
                     "[interop] enabled=false e appendWindowsPath=false; depois wsl --shutdown")
    return found


def user_groups(user):
    account = pwd.getpwnam(user)
    names = set()
    for gid in os.getgrouplist(user, account.pw_gid):
        with contextlib.suppress(KeyError):
            names.add(grp.getgrgid(gid).gr_name)
    if account.pw_uid == 0:
        names.add("root")
    return names


def main(argv):
    if argv[:1] == ["host-check"]:
        found = host_problems(argv[1], user_groups(argv[1]))
        for problem in found:
            print(f"isolamento fraco: {problem}", file=sys.stderr)
        return 1 if found else 0
    if argv[:1] == ["merge-policy"]:
        config_path, policy_path, app_id, installation_id, owner = argv[1:]
        with open(config_path, encoding="utf-8") as f:
            config = json.load(f)
        current = None
        if os.path.exists(policy_path):
            with open(policy_path, encoding="utf-8") as f:
                current = parse_policy(json.load(f))
        policy = merge_policy(config, current, int(app_id), int(installation_id), owner)
        with open(policy_path + ".new", "w", encoding="utf-8") as f:
            json.dump(policy, f, indent=2)
            f.write("\n")
        os.chmod(policy_path + ".new", 0o644)
        os.replace(policy_path + ".new", policy_path)
        return 0
    broker = Broker()
    if argv == ["check"]:
        try:
            return check_app(broker)
        except BrokerError as error:
            print(f"erro: {error}", file=sys.stderr)
            return 1
    if argv:
        print("uso: factory_broker.py [check | merge-policy ...]", file=sys.stderr)
        return 2
    if os.environ.get("LISTEN_PID") != str(os.getpid()) or os.environ.get("LISTEN_FDS") != "1":
        print("erro: inicie pelo factory-broker.socket (systemd)", file=sys.stderr)
        return 2
    # sobras de um processo interrompido
    for name in os.listdir(broker.state_path):
        if name.startswith(("req-", "push-")):
            shutil.rmtree(os.path.join(broker.state_path, name), ignore_errors=True)
    Server(broker, fd=3).serve_forever()
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
