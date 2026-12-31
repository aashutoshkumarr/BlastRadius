"""
GitHub Service — Sirf GitHub API se baat karega (NO scoring, NO parsing logic).

Endpoints fetched:
  1. GET /repos/{owner}/{repo}/pulls/{pr_number}
  2. GET /repos/{owner}/{repo}/pulls/{pr_number}/files   (full pagination: >100 files supported!)
  3. GET /repos/{owner}/{repo}/pulls/{pr_number}/commits (full pagination up to safety cap)

Features:
  - Reads GITHUB_TOKEN strictly from environment (.env) — never hardcoded, logged, or returned
  - Retries once cleanly on timeout / transient network hiccup
  - Raises GitHubFetchError with plain-language Hinglish messages (no raw error codes)
"""

from __future__ import annotations

import asyncio
from typing import Any

import httpx

from app.config import GITHUB_TOKEN

GITHUB_API_BASE = "https://api.github.com"
REQUEST_TIMEOUT_SEC = 10.0
MAX_FILE_PAGES = 15    # up to 1,500 files per PR (GitHub max is ~3,000)
MAX_COMMIT_PAGES = 5   # up to 500 commits per PR


class GitHubFetchError(Exception):
    """Domain error carrying a safe, human-readable message and HTTP status hint."""

    def __init__(self, message: str, status_code: int = 502) -> None:
        super().__init__(message)
        self.message = message
        self.status_code = status_code


def _build_headers(token: str | None = None) -> dict[str, str]:
    headers = {
        "Accept": "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
        "User-Agent": "BlastRadius-PRFetcher/2.0",
    }
    effective = token or GITHUB_TOKEN
    if effective:
        headers["Authorization"] = f"Bearer {effective}"
    return headers


def _map_http_error(resp: httpx.Response, has_token: bool) -> GitHubFetchError:
    code = resp.status_code
    remaining = resp.headers.get("X-RateLimit-Remaining", "")

    if code == 404:
        if not has_token:
            return GitHubFetchError(
                "Pull Request not found. Verify the URL, or connect GitHub if this is a private repository.",
                status_code=404,
            )
        return GitHubFetchError(
            "Pull Request not found. Please check the URL and repository access.",
            status_code=404,
        )

    if code == 401:
        return GitHubFetchError(
            "GitHub token is invalid or expired. Verify GITHUB_TOKEN in your environment.",
            status_code=401,
        )

    if code == 403:
        if remaining == "0":
            return GitHubFetchError(
                "GitHub API rate limit reached. Please retry in a minute.",
                status_code=429,
            )
        if not has_token:
            return GitHubFetchError(
                "This appears to be a private repository. Connect GitHub to analyze private repos.",
                status_code=403,
            )
        return GitHubFetchError(
            "Access denied by GitHub for this repository. Verify token permissions.",
            status_code=403,
        )

    if code == 429:
        return GitHubFetchError(
            "GitHub API rate limit reached. Please retry in a minute.",
            status_code=429,
        )

    return GitHubFetchError(
        "Unable to fetch Pull Request data from GitHub. Please try again shortly.",
        status_code=502,
    )


async def _get_json(
    client: httpx.AsyncClient,
    path: str,
    params: dict[str, Any] | None = None,
    has_token: bool | None = None,
) -> Any:
    """Perform GET against GitHub API with 1 automatic retry on timeout/network failure."""
    token_present = bool(GITHUB_TOKEN) if has_token is None else has_token
    last_exc: Exception | None = None

    for attempt in range(2):
        try:
            resp = await client.get(f"{GITHUB_API_BASE}{path}", params=params)
            if resp.status_code >= 400:
                raise _map_http_error(resp, token_present)
            return resp.json()
        except GitHubFetchError:
            raise
        except (httpx.TimeoutException, httpx.TransportError) as exc:
            last_exc = exc
            if attempt == 0:
                await asyncio.sleep(1.0)
                continue
            break

    raise GitHubFetchError(
        "GitHub did not respond in time. Please try again shortly.",
        status_code=504,
    ) from last_exc


async def fetch_pr_raw(
    owner: str,
    repo: str,
    pr_number: int,
    token: str | None = None,
) -> dict[str, Any]:
    """
    Fetch raw PR metadata, ALL changed files (paginated), and commits from GitHub.
    """
    base_path = f"/repos/{owner}/{repo}/pulls/{pr_number}"
    has_tok = bool(token or GITHUB_TOKEN)

    async with httpx.AsyncClient(timeout=REQUEST_TIMEOUT_SEC, headers=_build_headers(token)) as client:
        # 1. PR metadata (includes head.sha for PR+commit cache key!)
        pr_data = await _get_json(client, base_path, has_token=has_tok)

        # 2. ALL changed files (paginate 100 at a time until a page has < 100 items)
        all_files: list[dict[str, Any]] = []
        files_truncated = False
        for page in range(1, MAX_FILE_PAGES + 1):
            batch = await _get_json(
                client,
                f"{base_path}/files",
                params={"per_page": 100, "page": page},
                has_token=has_tok,
            )
            if not isinstance(batch, list) or not batch:
                break
            all_files.extend(batch)
            if len(batch) < 100:
                break
            if page == MAX_FILE_PAGES:
                files_truncated = True

        # 3. Commits list (for author history & commit count)
        all_commits: list[dict[str, Any]] = []
        for page in range(1, MAX_COMMIT_PAGES + 1):
            batch = await _get_json(
                client,
                f"{base_path}/commits",
                params={"per_page": 100, "page": page},
                has_token=has_tok,
            )
            if not isinstance(batch, list) or not batch:
                break
            all_commits.extend(batch)
            if len(batch) < 100:
                break

    return {
        "pr": pr_data,
        "files": all_files,
        "commits": all_commits,
        "files_truncated": files_truncated,
    }


async def fetch_file_commits(
    owner: str,
    repo: str,
    filename: str,
    since_iso: str,
) -> list[dict[str, Any]] | None:
    """
    Fetch last 60 days of commits for a single file:
      GET /repos/{owner}/{repo}/commits?path={filename}&since={since_iso}
    Returns None if GitHub fails/rate-limits so History Analyzer degrades gracefully
    without crashing the whole PR analysis.
    """
    try:
        async with httpx.AsyncClient(timeout=REQUEST_TIMEOUT_SEC, headers=_build_headers()) as client:
            data = await _get_json(
                client,
                f"/repos/{owner}/{repo}/commits",
                params={"path": filename, "since": since_iso, "per_page": 100},
            )
            return data if isinstance(data, list) else []
    except Exception:
        return None


# ── Curated Demo PR Fixtures (kept cleanly for offline UI examples) ───────────
DEMO_PRS: dict[str, dict[str, Any]] = {
    "login-api": {
        "id": "login-api",
        "url": "https://github.com/acme-pay/auth-service/pull/418",
        "head_sha": "a91f4c2b8e11",
        "repo": "acme-pay/auth-service",
        "prNumber": "#418",
        "base_branch": "main",
        "author": "@rohit-k",
        "bug_fixes_60d": 3,
        "author_prior_prs": 0,
        "title": {"hi": "Login ke jawab me chhota sa change", "en": "Small cleanup in login API response"},
        "surfaceSummary": {"hi": "1 file · 8 lines badli", "en": "1 file · 8 lines changed"},
        "impactSummary": {"hi": "3 services tootengi · 1 breaking API", "en": "3 breaking services · 1 contract break"},
        "preset_reason": {
            "hi": "API ke jawab ka naam badal gaya hai (<code>userId</code> → <code>user_id</code>). Is API ko <strong>Payment</strong> aur <strong>Profile</strong>, dono use karte hain — dono tootenge. Test ek bhi nahi badla gaya.",
            "en": "An API response field was renamed (<code>userId</code> → <code>user_id</code>). Both <strong>Payment</strong> and <strong>Profile</strong> read this field and will break. Zero tests were updated.",
        },
        "explicit_override": {
            "contract_break": 30,
            "blast_radius": 20,
            "missing_tests": 15,
            "bug_history": 12,
            "change_size": 2,
            "author_familiarity": 5,
        },
        "files": [
            {
                "filename": "src/auth/loginResponse.ts",
                "additions": 4,
                "deletions": 4,
                "patch": "@@ -41,7 +41,7 @@ export function formatLogin(user, token) {\n   return {\n     accessToken: token,\n-    userId: user.id,\n+    user_id: user.id,\n     email: user.email,\n     expiresIn: 3600\n   };\n",
            }
        ],
        "nodes": [
            {"id": "core", "x": 410, "y": 230, "w": 176, "h": 64, "role": "core", "tier": "core", "label": "loginResponse.ts", "sub": "auth-service · 8 lines", "path": "auth-service/src/auth/loginResponse.ts:41-47", "team": "Auth Core", "traffic": "1.4M req/day", "impactLabel": {"hi": "Root Change", "en": "Root Change"}, "desc": {"hi": "Yahan POST /api/v2/auth/login ka JSON response banta hai. `userId` ko `user_id` karne se purane saare callers toot rahe hain.", "en": "Builds the JSON payload for POST /api/v2/auth/login. Renaming `userId` to `user_id` breaks downstream consumers."}, "snippet": "return { accessToken: token, user_id: user.id };"},
            {"id": "api", "x": 410, "y": 96, "w": 164, "h": 54, "role": "service", "tier": "high", "label": "POST /auth/login", "sub": "v2 Public API", "path": "openapi/auth-v2.yaml:114", "team": "Platform API", "traffic": "1.4M req/day", "impactLabel": {"hi": "Schema mismatch", "en": "Schema mismatch"}, "desc": {"hi": "OpenAPI contract abhi bhi `userId: string` required maanta hai.", "en": "Published OpenAPI v2 schema still requires `userId: string`."}, "snippet": "required: [accessToken, userId]"},
            {"id": "payment", "x": 145, "y": 120, "w": 168, "h": 58, "role": "service", "tier": "high", "label": "Payment", "sub": "checkout flow", "path": "payment-svc/src/checkout/authClient.ts:88", "team": "Payments", "traffic": "420k req/day", "impactLabel": {"hi": "Checkout 500", "en": "Checkout 500"}, "desc": {"hi": "Order create karne se pehle `session.userId` padhta hai — ye `undefined` milega.", "en": "Reads `session.userId` before charging — receives `undefined` and throws 500."}, "snippet": "const { userId } = await auth.login(creds);\nif (!userId) throw new AuthError('Missing userId');"},
            {"id": "profile", "x": 145, "y": 340, "w": 168, "h": 58, "role": "service", "tier": "high", "label": "Profile", "sub": "user dashboard", "path": "profile-svc/src/api/hydrateUser.ts:34", "team": "Identity", "traffic": "680k req/day", "impactLabel": {"hi": "Blank profile", "en": "Blank profile"}, "desc": {"hi": "Login ke turant baad `/users/${res.userId}` fetch karta hai — ab `/users/undefined` call hoga.", "en": "Fetches `/users/${res.userId}` right after login — calls `/users/undefined`."}, "snippet": "return api.get(`/users/${loginRes.userId}`);"},
            {"id": "mobile", "x": 675, "y": 120, "w": 168, "h": 58, "role": "service", "tier": "high", "label": "Mobile App", "sub": "iOS & Android", "path": "mobile-app/src/auth/LoginModel.kt:52", "team": "Mobile", "traffic": "310k users/day", "impactLabel": {"hi": "Login crash", "en": "Login crash"}, "desc": {"hi": "Purane app versions `userId` ko non-null expect karte hain.", "en": "Shipped mobile builds deserialize `userId` as non-null."}, "snippet": "val userId: String // non-null!"},
            {"id": "analytics", "x": 675, "y": 255, "w": 168, "h": 56, "role": "service", "tier": "medium", "label": "Analytics", "sub": "event tracker", "path": "analytics-worker/src/events/loginHook.ts:19", "team": "Data", "traffic": "1.4M events/day", "impactLabel": {"hi": "Null metrics", "en": "Null metrics"}, "desc": {"hi": "Crash nahi hoga, par dashboards me user id `anonymous` banke save hogi.", "en": "Won't crash, but drops attribution to `anonymous`."}, "snippet": "uid: payload.userId ?? 'anonymous'"},
            {"id": "notify", "x": 645, "y": 375, "w": 164, "h": 54, "role": "service", "tier": "low", "label": "Notify Worker", "sub": "email alerts", "path": "notify-svc/src/jobs/loginAlert.ts:27", "team": "Messaging", "traffic": "95k emails/day", "impactLabel": {"hi": "No impact", "en": "No impact"}, "desc": {"hi": "Sirf `email` field padhta hai jo unchanged hai.", "en": "Only reads `email`, which was untouched."}, "snippet": "await mailer.send({ to: payload.email });"},
        ],
        "edges": [
            {"from": "core", "to": "api", "tier": "high"},
            {"from": "api", "to": "payment", "tier": "high"},
            {"from": "api", "to": "mobile", "tier": "high"},
            {"from": "core", "to": "payment", "tier": "high"},
            {"from": "core", "to": "profile", "tier": "high"},
            {"from": "core", "to": "analytics", "tier": "medium"},
            {"from": "core", "to": "notify", "tier": "low"},
        ],
        "breaks": [
            {"nodeId": "payment", "tier": "high", "title": {"hi": "Payment", "en": "Payment"}, "desc": {"hi": "API ka jawab badla — `session.userId` undefined milega.", "en": "API response changed — `session.userId` is undefined."}},
            {"nodeId": "profile", "tier": "high", "title": {"hi": "Profile", "en": "Profile"}, "desc": {"hi": "Wahi API use karta hai — `/users/undefined` call hoga.", "en": "Uses the same API — calls `/users/undefined`."}},
            {"nodeId": "mobile", "tier": "high", "title": {"hi": "Mobile App", "en": "Mobile App"}, "desc": {"hi": "Purane app versions me non-null `userId` missing hai.", "en": "Shipped app versions require non-null `userId`."}},
            {"nodeId": "analytics", "tier": "medium", "title": {"hi": "Analytics", "en": "Analytics"}, "desc": {"hi": "Test nahi badla — metrics `anonymous` save hongi.", "en": "No test updated — metrics fall back to `anonymous`."}},
        ],
        "tests": [
            {"id": "t1", "name": {"hi": "Payment checkout auth check", "en": "Payment checkout auth check"}, "file": "tests/integration/payment_auth_test.py", "missing": True},
            {"id": "t2", "name": {"hi": "Profile session hydration", "en": "Profile session hydration"}, "file": "tests/e2e/profile_hydration_test.py", "missing": True},
            {"id": "t3", "name": {"hi": "Login v2 contract schema test", "en": "Login v2 contract schema test"}, "file": "tests/contract/auth_v2_schema_test.py", "missing": True},
        ],
        "testCmd": "pytest tests/integration/payment_auth_test.py tests/e2e/profile_hydration_test.py tests/contract/auth_v2_schema_test.py",
        "reviewers": [
            {"initials": "PN", "name": "Priya Nair", "handle": "@priya-nair", "why": {"hi": "Is file ke pichhle 12 change me se 8 isne kiye hain.", "en": "Made 8 of the last 12 changes to this file."}},
            {"initials": "AM", "name": "Arjun Mehta", "handle": "@arjun-m", "why": {"hi": "Payment asar me hai — Payments ka owner hai.", "en": "Owns the impacted Payment service."}},
        ],
    },
    "large-refactor": {
        "id": "large-refactor",
        "url": "https://github.com/acme-pay/payment-service/pull/421",
        "head_sha": "c48b201e7f09",
        "repo": "acme-pay/payment-service",
        "prNumber": "#421",
        "base_branch": "main",
        "author": "@priya-nair",
        "bug_fixes_60d": 2,
        "author_prior_prs": 9,
        "title": {"hi": "Order & retry module ka bada refactor (tests ke saath)", "en": "Large refactor of order & retry module (with tests)"},
        "surfaceSummary": {"hi": "6 files · 800 logic lines", "en": "6 files · 800 logic lines"},
        "impactSummary": {"hi": "Contract safe · Tests updated", "en": "Contract intact · Tests updated"},
        "preset_reason": {
            "hi": "<strong>800 logic lines</strong> badli hain, isliye change bada hai. Lekin <strong>koi API contract nahi toota</strong> aur <strong>test saath me update hue hain</strong> — isiliye High Risk nahi, <strong>Dhyaan do</strong> score aaya hai.",
            "en": "<strong>800 logic lines</strong> changed, making this a large refactor. However, <strong>no API contracts broke</strong> and <strong>tests were updated alongside</strong> — so it scores <strong>Caution</strong>, not High Risk.",
        },
        "explicit_override": {
            "contract_break": 0,
            "blast_radius": 15,
            "missing_tests": 2,
            "bug_history": 8,
            "change_size": 10,
            "author_familiarity": 0,
        },
        "files": [
            {
                "filename": "src/gateway/retryPolicy.ts",
                "additions": 420,
                "deletions": 380,
                "patch": "@@ -12,5 +12,5 @@ export function runWithRetry(fn, opts) {\n-  const wait = opts.backoff;\n+  const wait = computeJitterBackoff(opts.backoff, opts.attempt);\n   return sleep(wait).then(fn);\n }\n",
            },
            {
                "filename": "tests/unit/retryPolicy.test.ts",
                "additions": 260,
                "deletions": 90,
                "patch": "@@ -1,3 +1,3 @@\n+assert computeJitterBackoff(200, 2) >= 200\n",
            },
        ],
        "nodes": [
            {"id": "core", "x": 410, "y": 230, "w": 176, "h": 64, "role": "core", "tier": "core", "label": "retryPolicy.ts", "sub": "payment-service · 800 lines", "path": "payment-service/src/gateway/retryPolicy.ts", "team": "Payments", "traffic": "420k req/day", "impactLabel": {"hi": "Large refactor", "en": "Large refactor"}, "desc": {"hi": "Internal structure saaf kiya gaya hai; public interface same hai.", "en": "Internal structure cleaned up; public interface unchanged."}, "snippet": "computeJitterBackoff(opts.backoff, opts.attempt)"},
            {"id": "gateway", "x": 165, "y": 140, "w": 168, "h": 56, "role": "service", "tier": "medium", "label": "Gateway Client", "sub": "charge flow", "path": "payment-service/src/gateway/charge.ts:61", "team": "Payments", "traffic": "420k req/day", "impactLabel": {"hi": "Watch latency", "en": "Watch latency"}, "desc": {"hi": "Backoff timing thoda badla hai — p99 latency verify kar lena.", "en": "Backoff timing adjusted slightly — confirm p99 latency."}, "snippet": "return runWithRetry(() => pg.charge(payload), opts);"},
            {"id": "webhook", "x": 655, "y": 140, "w": 168, "h": 56, "role": "service", "tier": "medium", "label": "Webhook Handler", "sub": "idempotency", "path": "payment-service/src/webhooks/confirm.ts:44", "team": "Payments", "traffic": "380k events/day", "impactLabel": {"hi": "Watch dedup", "en": "Watch dedup"}, "desc": {"hi": "Duplicate callback retry window review kar lena.", "en": "Verify duplicate callback retention window."}, "snippet": "const seen = await dedup.exists(event.id);"},
            {"id": "orders", "x": 185, "y": 345, "w": 164, "h": 54, "role": "service", "tier": "low", "label": "Order Service", "sub": "status polling", "path": "order-svc/src/sync/paymentPoll.ts:30", "team": "Commerce", "traffic": "410k req/day", "impactLabel": {"hi": "Safe", "en": "Safe"}, "desc": {"hi": "Async polling window safely handles refactor.", "en": "Async polling window safely accommodates the refactor."}, "snippet": "waitForStatus(orderId, { timeoutMs: 15000 });"},
            {"id": "receipts", "x": 640, "y": 345, "w": 164, "h": 54, "role": "service", "tier": "low", "label": "Receipt Mailer", "sub": "async queue", "path": "notify-svc/src/jobs/receipt.ts:14", "team": "Messaging", "traffic": "290k emails/day", "impactLabel": {"hi": "Safe", "en": "Safe"}, "desc": {"hi": "Sirf final settlement event pe trigger hota hai.", "en": "Triggers only after settlement completes."}, "snippet": "queue.on('payment.settled', sendReceipt);"},
        ],
        "edges": [
            {"from": "core", "to": "gateway", "tier": "medium"},
            {"from": "core", "to": "webhook", "tier": "medium"},
            {"from": "core", "to": "orders", "tier": "low"},
            {"from": "core", "to": "receipts", "tier": "low"},
        ],
        "breaks": [
            {"nodeId": "gateway", "tier": "medium", "title": {"hi": "Gateway Client", "en": "Gateway Client"}, "desc": {"hi": "Bada refactor hai — latency regression check karo.", "en": "Large refactor — check for latency regression."}},
            {"nodeId": "webhook", "tier": "medium", "title": {"hi": "Webhook Handler", "en": "Webhook Handler"}, "desc": {"hi": "Retry jitter ke saath dedup test chalao.", "en": "Verify dedup behavior with jittered retries."}},
        ],
        "tests": [
            {"id": "r1", "name": {"hi": "Gateway retry bounds suite", "en": "Gateway retry bounds suite"}, "file": "tests/integration/gateway_retry_test.py", "missing": False},
            {"id": "r2", "name": {"hi": "Webhook idempotency check", "en": "Webhook idempotency check"}, "file": "tests/integration/webhook_dedup_test.py", "missing": True},
        ],
        "testCmd": "pytest tests/integration/gateway_retry_test.py tests/integration/webhook_dedup_test.py",
        "reviewers": [
            {"initials": "VS", "name": "Vikram Shah", "handle": "@vikram-s", "why": {"hi": "Checkout retry aur SLA ke pichhle 10 me se 7 change iske hain.", "en": "Made 7 of the last 10 changes to checkout retries."}},
        ],
    },
    "safe-change": {
        "id": "safe-change",
        "url": "https://github.com/acme-pay/auth-service/pull/425",
        "head_sha": "f7d09c4a1203",
        "repo": "acme-pay/auth-service",
        "prNumber": "#425",
        "base_branch": "main",
        "author": "@sana-d",
        "bug_fixes_60d": 1,
        "author_prior_prs": 3,
        "title": {"hi": "Chhota safe helper change (test ke saath)", "en": "Small safe helper change (with tests)"},
        "surfaceSummary": {"hi": "2 files · 10 logic lines", "en": "2 files · 10 logic lines"},
        "impactSummary": {"hi": "Contract safe · Merge ready", "en": "Contract intact · Safe to merge"},
        "preset_reason": {
            "hi": "Sirf <strong>10 logic lines</strong> badli hain, <strong>test saath me update hai</strong> aur koi API contract nahi toota. Sirf 2 jagah asar hai — bilkul safe hai.",
            "en": "Only <strong>10 logic lines</strong> changed with <strong>tests updated</strong> and zero contract breaks. Blast radius is limited to 2 internal nodes — safe to merge.",
        },
        "explicit_override": {
            "contract_break": 0,
            "blast_radius": 4,
            "missing_tests": 0,
            "bug_history": 4,
            "change_size": 2,
            "author_familiarity": 2,
        },
        "files": [
            {
                "filename": "src/utils/formatError.ts",
                "additions": 6,
                "deletions": 4,
                "patch": "@@ -10,4 +10,4 @@ export function formatExpiry(sec) {\n-  return `${sec}s`;\n+  return `${Math.max(0, sec)}s`;\n }\n",
            },
            {
                "filename": "tests/unit/formatError.test.ts",
                "additions": 14,
                "deletions": 0,
                "patch": "@@ -1,2 +1,2 @@\n+expect(formatExpiry(-5)).toBe('0s');\n",
            },
        ],
        "nodes": [
            {"id": "core", "x": 410, "y": 230, "w": 176, "h": 64, "role": "core", "tier": "core", "label": "formatError.ts", "sub": "auth-service · 10 lines", "path": "auth-service/src/utils/formatError.ts:10", "team": "Auth Core", "traffic": "120k req/day", "impactLabel": {"hi": "Safe clamp", "en": "Safe clamp"}, "desc": {"hi": "Negative expiry value ko 0s pe clamp karta hai.", "en": "Clamps negative expiry seconds safely to 0s."}, "snippet": "return `${Math.max(0, sec)}s`;"},
            {"id": "logger", "x": 185, "y": 230, "w": 164, "h": 56, "role": "service", "tier": "low", "label": "Logger", "sub": "debug output", "path": "auth-service/src/lib/logger.ts:12", "team": "Observability", "traffic": "120k logs/day", "impactLabel": {"hi": "No impact", "en": "No impact"}, "desc": {"hi": "Sirf formatted display string milta hai.", "en": "Receives the formatted display string."}, "snippet": "logger.debug(formatExpiry(ttl));"},
            {"id": "banner", "x": 635, "y": 230, "w": 164, "h": 56, "role": "service", "tier": "low", "label": "Auth UI Banner", "sub": "expiry text", "path": "web-app/src/auth/ExpiryHint.jsx:19", "team": "Web", "traffic": "85k views/day", "impactLabel": {"hi": "No impact", "en": "No impact"}, "desc": {"hi": "Ab kabhi `-1s` nahi dikhega.", "en": "Prevents displaying negative expiry strings."}, "snippet": "<span>{msg}</span>"},
        ],
        "edges": [
            {"from": "core", "to": "logger", "tier": "low"},
            {"from": "core", "to": "banner", "tier": "low"},
        ],
        "breaks": [
            {"nodeId": "logger", "tier": "low", "title": {"hi": "Kuch nahi toot raha", "en": "Nothing at risk"}, "desc": {"hi": "Sirf 10 lines, test ke saath — merge ke liye safe.", "en": "10 lines with matching unit tests — safe to merge."}},
        ],
        "tests": [
            {"id": "s1", "name": {"hi": "formatExpiry unit test", "en": "formatExpiry unit test"}, "file": "tests/unit/format_error_test.py", "missing": False},
        ],
        "testCmd": "pytest tests/unit/format_error_test.py",
        "reviewers": [
            {"initials": "PN", "name": "Priya Nair", "handle": "@priya-nair", "why": {"hi": "Is file ke pichhle 8 change me se 5 isne review kiye hain.", "en": "Reviewed 5 of the last 8 changes to this file."}},
        ],
    },
}


def find_demo_by_url(url: str) -> dict[str, Any] | None:
    low = (url or "").strip().lower()
    for demo in DEMO_PRS.values():
        if low == demo["url"].lower():
            return demo
    return None
