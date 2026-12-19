import assert from "node:assert/strict";
import test from "node:test";
import {
  OAUTH_RETURN_TO_MAX_AGE_SECONDS,
  buildClearedOAuthCookieOptions,
  buildConsentPath,
  buildLoginUrl,
  buildOAuthCookieOptions,
  isSafeOAuthRedirectUrl,
  isSecureRequest,
  isValidAuthorizationId,
  matchesRegisteredRedirectUri,
  resolveAuthCallback,
  resolveMiddlewareDecision,
  resolveOAuthErrorMessage,
  resolvePostAuthDestination,
  sanitizeAuthRedirect,
  validateAndBuildConsentRedirect,
} from "./flow.ts";

const VALID_AUTH_ID = "6f1e4c2a-9a3b-4d5e-8f7a-123456789abc";
const OWNER_USER_ID = "user-owner-123";
const OTHER_USER_ID = "user-attacker-999";

test("logged-in user authorization passes through consent page and keeps dashboard default", () => {
  const consentParams = new URLSearchParams({ authorization_id: VALID_AUTH_ID });
  const consentDecision = resolveMiddlewareDecision({
    pathname: "/oauth/consent",
    searchParams: consentParams,
    isAuthenticated: true,
    hasReturnToCookie: false,
  });
  assert.deepEqual(consentDecision, { action: "next" });

  // Logged-in user visiting normal /login still goes to /dashboard
  const loginDecision = resolveMiddlewareDecision({
    pathname: "/login",
    searchParams: new URLSearchParams(),
    isAuthenticated: true,
    hasReturnToCookie: false,
  });
  assert.deepEqual(loginDecision, {
    action: "redirect",
    destination: "/dashboard",
    cookie: undefined,
  });

  // Logged-in user visiting /login?redirect=/oauth/consent?... resumes consent immediately
  const loginWithRedirect = resolveMiddlewareDecision({
    pathname: "/login",
    searchParams: new URLSearchParams({
      redirect: buildConsentPath(VALID_AUTH_ID),
    }),
    isAuthenticated: true,
    hasReturnToCookie: true,
  });
  assert.deepEqual(loginWithRedirect, {
    action: "redirect",
    destination: `/oauth/consent?authorization_id=${VALID_AUTH_ID}`,
    cookie: { mode: "clear" },
  });
});

test("logged-out user -> login -> callback -> consent preserves authorization_id and clears cookie", async () => {
  const step1 = resolveMiddlewareDecision({
    pathname: "/oauth/consent",
    searchParams: new URLSearchParams({ authorization_id: VALID_AUTH_ID }),
    isAuthenticated: false,
    hasReturnToCookie: false,
  });
  assert.equal(step1.action, "redirect");
  const expectedReturnTo = `/oauth/consent?authorization_id=${VALID_AUTH_ID}`;
  assert.equal(step1.destination, buildLoginUrl({ redirectTo: expectedReturnTo }));
  assert.deepEqual(step1.cookie, { mode: "set", value: expectedReturnTo });

  const parsedLoginUrl = new URL(step1.destination, "https://usecontextdrop.com");
  assert.equal(parsedLoginUrl.pathname, "/login");
  assert.equal(parsedLoginUrl.searchParams.get("redirect"), expectedReturnTo);

  const step2 = resolveMiddlewareDecision({
    pathname: "/login",
    searchParams: parsedLoginUrl.searchParams,
    isAuthenticated: false,
    hasReturnToCookie: false,
  });
  assert.deepEqual(step2, {
    action: "next",
    cookie: { mode: "set", value: expectedReturnTo },
  });

  let analyticsUserId = null;
  const step3 = await resolveAuthCallback({
    code: "supabase-auth-code",
    oauthError: null,
    rawReturnToCookie: step2.cookie?.mode === "set" ? step2.cookie.value : null,
    exchangeCodeForSession: async (code) => {
      assert.equal(code, "supabase-auth-code");
      return {
        user: {
          id: OWNER_USER_ID,
          created_at: "2026-01-01T00:00:00.000Z",
          last_sign_in_at: "2026-12-19T12:00:00.000Z",
        },
        error: null,
      };
    },
    onAuthenticated: async (user) => {
      analyticsUserId = user.id;
    },
  });
  assert.equal(analyticsUserId, OWNER_USER_ID);
  assert.deepEqual(step3, {
    kind: "redirect_success",
    destination: expectedReturnTo,
    clearCookie: true,
  });

  const laterLogin = await resolveAuthCallback({
    code: "later-code",
    oauthError: null,
    rawReturnToCookie: null,
    exchangeCodeForSession: async () => ({
      user: { id: OWNER_USER_ID },
      error: null,
    }),
  });
  assert.deepEqual(laterLogin, {
    kind: "redirect_success",
    destination: "/dashboard",
    clearCookie: true,
  });
});

test("cookie options enforce HttpOnly, SameSite=Lax, Path=/, Secure on HTTPS, and bounded TTL", () => {
  assert.deepEqual(buildOAuthCookieOptions(true), {
    httpOnly: true,
    sameSite: "lax",
    secure: true,
    path: "/",
    maxAge: OAUTH_RETURN_TO_MAX_AGE_SECONDS,
  });
  assert.deepEqual(buildClearedOAuthCookieOptions(true), {
    httpOnly: true,
    sameSite: "lax",
    secure: true,
    path: "/",
    maxAge: 0,
  });
  assert.equal(buildOAuthCookieOptions(false).secure, false);

  assert.equal(
    isSecureRequest(new Request("https://usecontextdrop.com/login")),
    true,
  );
  assert.equal(
    isSecureRequest(
      new Request("http://internal/login", {
        headers: { "x-forwarded-proto": "https, http" },
      }),
    ),
    true,
  );
  assert.equal(
    isSecureRequest(new Request("http://localhost:3000/login")),
    false,
  );
});

test("stale OAuth cookie is cleared on /login whenever no valid redirect param is present", () => {
  assert.deepEqual(
    resolveMiddlewareDecision({
      pathname: "/login",
      searchParams: new URLSearchParams(),
      isAuthenticated: false,
      hasReturnToCookie: true,
    }),
    { action: "next", cookie: { mode: "clear" } },
  );

  // Even when ?error=oauth_failed is present without a valid ?redirect=
  assert.deepEqual(
    resolveMiddlewareDecision({
      pathname: "/login",
      searchParams: new URLSearchParams({ error: "oauth_failed" }),
      isAuthenticated: false,
      hasReturnToCookie: true,
    }),
    { action: "next", cookie: { mode: "clear" } },
  );

  // Duplicate ?redirect= params are rejected and clear any stale cookie
  const dupRedirect = new URLSearchParams();
  dupRedirect.append("redirect", buildConsentPath(VALID_AUTH_ID));
  dupRedirect.append("redirect", "https://evil.com");
  assert.deepEqual(
    resolveMiddlewareDecision({
      pathname: "/login",
      searchParams: dupRedirect,
      isAuthenticated: false,
      hasReturnToCookie: true,
    }),
    { action: "next", cookie: { mode: "clear" } },
  );
});

test("failed or cancelled login redirects back to /login with allowlisted error and preserves pending OAuth flow", async () => {
  const returnTo = buildConsentPath(VALID_AUTH_ID);

  const cancelled = await resolveAuthCallback({
    code: null,
    oauthError: "access_denied",
    rawReturnToCookie: returnTo,
    exchangeCodeForSession: async () => {
      throw new Error("should not be called");
    },
  });
  assert.equal(cancelled.kind, "redirect_error");
  assert.equal(cancelled.preserveCookieValue, returnTo);
  assert.equal(cancelled.clearCookie, false);
  const cancelledUrl = new URL(cancelled.destination, "https://usecontextdrop.com");
  assert.equal(cancelledUrl.pathname, "/login");
  assert.equal(cancelledUrl.searchParams.get("error"), "oauth_cancelled");
  assert.equal(cancelledUrl.searchParams.get("redirect"), returnTo);

  const exchangeFailed = await resolveAuthCallback({
    code: "bad-code",
    oauthError: null,
    rawReturnToCookie: returnTo,
    exchangeCodeForSession: async () => ({
      user: null,
      error: { message: "invalid grant" },
    }),
  });
  assert.equal(exchangeFailed.kind, "redirect_error");
  assert.equal(exchangeFailed.preserveCookieValue, returnTo);
  assert.equal(exchangeFailed.clearCookie, false);

  const missingCode = await resolveAuthCallback({
    code: null,
    oauthError: null,
    rawReturnToCookie: "https://evil.com/phish",
    exchangeCodeForSession: async () => {
      throw new Error("should not be called");
    },
  });
  assert.equal(missingCode.kind, "redirect_error");
  assert.equal(missingCode.preserveCookieValue, null);
  assert.equal(missingCode.clearCookie, true);
  assert.equal(missingCode.destination, "/login?error=oauth_failed");

  // Prototype keys and untrusted error codes never resolve or reflect
  for (const badCode of [
    "toString",
    "constructor",
    "__proto__",
    "valueOf",
    "<script>alert(1)</script>",
  ]) {
    assert.equal(resolveOAuthErrorMessage(badCode), null);
    assert.equal(buildLoginUrl({ errorCode: badCode }), "/login");
  }
});

test("missing, malformed, duplicate, expired, replayed, or cross-user transactions fail closed", async () => {
  assert.deepEqual(
    resolveMiddlewareDecision({
      pathname: "/oauth/consent",
      searchParams: new URLSearchParams(),
      isAuthenticated: false,
      hasReturnToCookie: false,
    }),
    { action: "next" },
  );

  const dupParams = new URLSearchParams();
  dupParams.append("authorization_id", VALID_AUTH_ID);
  dupParams.append("authorization_id", "second-id");
  assert.deepEqual(
    resolveMiddlewareDecision({
      pathname: "/oauth/consent",
      searchParams: dupParams,
      isAuthenticated: false,
      hasReturnToCookie: false,
    }),
    { action: "next" },
  );

  for (const badId of [
    "",
    "../admin",
    "abc?next=https://evil.com",
    "abc#frag",
    "abc def",
    "a".repeat(257),
  ]) {
    assert.equal(isValidAuthorizationId(badId), false);
  }

  const expired = await validateAndBuildConsentRedirect({
    decision: "approve",
    authorizationId: VALID_AUTH_ID,
    currentUserId: OWNER_USER_ID,
    getAuthorizationDetails: async () => ({
      data: null,
      error: { message: "Authorization request expired" },
    }),
    performDecision: async () => {
      throw new Error("must not call approve when expired");
    },
  });
  assert.deepEqual(expired, {
    ok: false,
    error: "This authorization request is invalid or has expired.",
  });

  const replayed = await validateAndBuildConsentRedirect({
    decision: "deny",
    authorizationId: VALID_AUTH_ID,
    currentUserId: OWNER_USER_ID,
    getAuthorizationDetails: async () => ({
      data: { redirect_url: "https://claude.ai/api/mcp/auth_callback?code=old" },
      error: null,
    }),
    performDecision: async () => {
      throw new Error("must not call deny on replayed transaction");
    },
  });
  assert.deepEqual(replayed, {
    ok: false,
    error: "This authorization request is invalid or has expired.",
  });

  // Different authenticated user cannot approve or deny another user's transaction
  const crossUser = await validateAndBuildConsentRedirect({
    decision: "approve",
    authorizationId: VALID_AUTH_ID,
    currentUserId: OTHER_USER_ID,
    getAuthorizationDetails: async () => ({
      data: {
        authorization_id: VALID_AUTH_ID,
        redirect_uri: "https://claude.ai/api/mcp/auth_callback",
        client: { id: "client-1", name: "Claude" },
        user: { id: OWNER_USER_ID, email: "owner@example.com" },
      },
      error: null,
    }),
    performDecision: async () => {
      throw new Error("must not execute decision for wrong user");
    },
  });
  assert.deepEqual(crossUser, {
    ok: false,
    error: "This authorization request belongs to a different account.",
  });

  // Missing user.id on authorization details also fails closed
  const missingOwner = await validateAndBuildConsentRedirect({
    decision: "deny",
    authorizationId: VALID_AUTH_ID,
    currentUserId: OWNER_USER_ID,
    getAuthorizationDetails: async () => ({
      data: {
        authorization_id: VALID_AUTH_ID,
        redirect_uri: "https://claude.ai/api/mcp/auth_callback",
        client: { id: "client-1", name: "Claude" },
      },
      error: null,
    }),
    performDecision: async () => {
      throw new Error("must not execute decision without owner id");
    },
  });
  assert.deepEqual(missingOwner, {
    ok: false,
    error: "This authorization request belongs to a different account.",
  });
});

test("Allow and Deny enforce decision response invariants and preserve PKCE-bound code, access_denied, and state", async () => {
  const registeredRedirect = "https://claude.ai/api/mcp/auth_callback";
  const oauthState = "csrf_state_token_9f8e7d6c_with-PKCE";
  const authCode = "cd_auth_code_pkce_bound_12345";

  const allowResult = await validateAndBuildConsentRedirect({
    decision: "approve",
    authorizationId: VALID_AUTH_ID,
    currentUserId: OWNER_USER_ID,
    getAuthorizationDetails: async () => ({
      data: {
        authorization_id: VALID_AUTH_ID,
        redirect_uri: registeredRedirect,
        client: { id: "client-1", name: "Claude" },
        user: { id: OWNER_USER_ID },
      },
      error: null,
    }),
    performDecision: async () => ({
      data: {
        redirect_url: `${registeredRedirect}?code=${encodeURIComponent(authCode)}&state=${encodeURIComponent(oauthState)}`,
      },
      error: null,
    }),
  });
  assert.equal(allowResult.ok, true);
  if (allowResult.ok) {
    const url = new URL(allowResult.redirect_url);
    assert.equal(url.origin + url.pathname, registeredRedirect);
    assert.equal(url.searchParams.get("code"), authCode);
    assert.equal(url.searchParams.get("state"), oauthState);
  }

  const denyResult = await validateAndBuildConsentRedirect({
    decision: "deny",
    authorizationId: VALID_AUTH_ID,
    currentUserId: OWNER_USER_ID,
    getAuthorizationDetails: async () => ({
      data: {
        authorization_id: VALID_AUTH_ID,
        redirect_uri: registeredRedirect,
        client: { id: "client-1", name: "Claude" },
        user: { id: OWNER_USER_ID },
      },
      error: null,
    }),
    performDecision: async () => ({
      data: {
        redirect_url: `${registeredRedirect}?error=access_denied&state=${encodeURIComponent(oauthState)}`,
      },
      error: null,
    }),
  });
  assert.equal(denyResult.ok, true);
  if (denyResult.ok) {
    const url = new URL(denyResult.redirect_url);
    assert.equal(url.origin + url.pathname, registeredRedirect);
    assert.equal(url.searchParams.get("error"), "access_denied");
    assert.equal(url.searchParams.get("state"), oauthState);
  }

  // Wrong error code on deny rejected
  assert.equal(
    matchesRegisteredRedirectUri(
      `${registeredRedirect}?error=server_error&state=${encodeURIComponent(oauthState)}`,
      registeredRedirect,
      { decision: "deny" },
    ),
    false,
  );
  // Code on deny rejected
  assert.equal(
    matchesRegisteredRedirectUri(
      `${registeredRedirect}?code=${authCode}&state=${encodeURIComponent(oauthState)}`,
      registeredRedirect,
      { decision: "deny" },
    ),
    false,
  );
  // Error on approve rejected
  assert.equal(
    matchesRegisteredRedirectUri(
      `${registeredRedirect}?error=access_denied&state=${encodeURIComponent(oauthState)}`,
      registeredRedirect,
      { decision: "approve" },
    ),
    false,
  );
  // Both code and error rejected
  assert.equal(
    matchesRegisteredRedirectUri(
      `${registeredRedirect}?code=${authCode}&error=access_denied`,
      registeredRedirect,
    ),
    false,
  );

  // Registered native, reverse-DNS, loopback, and HTTPS MCP callbacks supported
  for (const redirectUri of [
    "cursor://anysphere.cursor-deeplink/mcp/callback",
    "claude://oauth/callback",
    "vscode://vscode.github/callback",
    "com.example.app:/oauth/callback",
    "http://localhost:3334/oauth/callback",
    "http://127.0.0.1:8787/callback",
    "https://chatgpt.com/connector_platform_oauth_redirect",
  ]) {
    assert.equal(isSafeOAuthRedirectUrl(`${redirectUri}?code=abc&state=xyz`), true);
    assert.equal(
      matchesRegisteredRedirectUri(
        `${redirectUri}?code=abc&state=xyz`,
        redirectUri,
        { decision: "approve" },
      ),
      true,
    );
  }
});

test("matchesRegisteredRedirectUri enforces OAuth 2.1 exact query parameter, fragment, and path matching", () => {
  const registeredWithQuery = "https://example.com/cb?tenant=acme&mode=v1";

  // Preserves registered query params and appends OAuth response params
  assert.equal(
    matchesRegisteredRedirectUri(
      "https://example.com/cb?tenant=acme&mode=v1&code=abc&state=xyz",
      registeredWithQuery,
      { decision: "approve" },
    ),
    true,
  );

  // Missing registered param rejected
  assert.equal(
    matchesRegisteredRedirectUri(
      "https://example.com/cb?tenant=acme&code=abc&state=xyz",
      registeredWithQuery,
    ),
    false,
  );

  // Modified registered param value rejected
  assert.equal(
    matchesRegisteredRedirectUri(
      "https://example.com/cb?tenant=evil&mode=v1&code=abc&state=xyz",
      registeredWithQuery,
    ),
    false,
  );

  // Duplicated registered param rejected (HPP)
  assert.equal(
    matchesRegisteredRedirectUri(
      "https://example.com/cb?tenant=acme&tenant=evil&mode=v1&code=abc",
      registeredWithQuery,
    ),
    false,
  );

  // Reordered registered param values rejected
  assert.equal(
    matchesRegisteredRedirectUri(
      "https://example.com/cb?tag=b&tag=a&code=abc",
      "https://example.com/cb?tag=a&tag=b",
    ),
    false,
  );

  // Unexpected non-OAuth extra query param rejected
  assert.equal(
    matchesRegisteredRedirectUri(
      "https://example.com/cb?tenant=acme&mode=v1&code=abc&next=https://evil.com",
      registeredWithQuery,
    ),
    false,
  );

  // Duplicate OAuth response param rejected
  assert.equal(
    matchesRegisteredRedirectUri(
      "https://example.com/cb?tenant=acme&mode=v1&state=one&state=two&code=abc",
      registeredWithQuery,
    ),
    false,
  );

  // Fragments, backslashes, and dot-segments rejected
  for (const badTarget of [
    "https://example.com/cb?tenant=acme&mode=v1&code=abc#frag",
    "https://example.com/cb?tenant=acme&mode=v1&code=abc#",
    "https://example.com/a/../cb?tenant=acme&mode=v1&code=abc",
    "https://example.com/./cb?tenant=acme&mode=v1&code=abc",
    "https://example.com/cb/%2e%2e/cb?tenant=acme&mode=v1&code=abc",
    "https://example.com\\@evil.com/cb?tenant=acme&mode=v1&code=abc",
    "https://evil.example/cb?tenant=acme&mode=v1&code=abc",
    "https://example.com/other?tenant=acme&mode=v1&code=abc",
  ]) {
    assert.equal(
      matchesRegisteredRedirectUri(badTarget, registeredWithQuery),
      false,
      `should reject: ${badTarget}`,
    );
  }
});

test("sanitizeAuthRedirect and isSafeOAuthRedirectUrl reject encoded, duplicated, malformed, and dangerous inputs", () => {
  for (const evil of [
    "https://evil.com/steal",
    "http://evil.com/oauth/consent?authorization_id=" + VALID_AUTH_ID,
    "//evil.com/oauth/consent?authorization_id=" + VALID_AUTH_ID,
    "/\\evil.com",
    "/dashboard",
    "/oauth/consent",
    `/oauth/consent?%61uthorization_id=${VALID_AUTH_ID}`,
    `/oauth/consent?authorization_id=%61bc`,
    `/oauth/consent?authorization_id=${VALID_AUTH_ID}&`,
    `/oauth/consent?authorization_id=${VALID_AUTH_ID}#`,
    `/oauth/consent?authorization_id=${VALID_AUTH_ID}#frag`,
    `/oauth/consent?authorization_id=${VALID_AUTH_ID}&next=https://evil.com`,
    `/oauth/consent?authorization_id=${VALID_AUTH_ID}&authorization_id=other`,
    `%2Foauth%2Fconsent%3Fauthorization_id%3D${VALID_AUTH_ID}`,
    "javascript:alert(1)",
  ]) {
    assert.equal(sanitizeAuthRedirect(evil), null, `should reject: ${evil}`);
    assert.equal(resolvePostAuthDestination(evil), "/dashboard");
  }

  for (const unsafeUrl of [
    "javascript:alert(1)",
    "data:text/html,<script>alert(1)</script>",
    "vbscript:msgbox(1)",
    "file:///etc/passwd",
    "mailto:victim@example.com",
    "tel:+1234567890",
    "ftp://example.com/file",
    "ws://example.com/socket",
    "wss://example.com/socket",
    "https://user:pass@example.com/callback",
    "https://example.com/callback#fragment",
    "https://example.com/callback#",
    "https://example.com/a/../callback",
    "customscheme:opaque-without-authority",
    "not-a-url",
    "",
  ]) {
    assert.equal(
      isSafeOAuthRedirectUrl(unsafeUrl),
      false,
      `should reject unsafe URL: ${unsafeUrl}`,
    );
  }
});
