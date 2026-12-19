export const OAUTH_RETURN_TO_COOKIE = "cd_oauth_return_to";
export const OAUTH_RETURN_TO_MAX_AGE_SECONDS = 600;
export const OAUTH_CONSENT_PATH = "/oauth/consent";
export const LOGIN_PATH = "/login";
export const DASHBOARD_PATH = "/dashboard";

const AUTHORIZATION_ID_PATTERN = /^[A-Za-z0-9_-]{1,256}$/;
const URL_SCHEME_PATTERN = /^[a-z][a-z0-9+.-]*:$/i;
const REVERSE_DNS_SCHEME_PATTERN = /^[a-z][a-z0-9-]*(\.[a-z0-9-]+)+:\/(?!\/)/i;
const CONTROL_OR_WHITESPACE_PATTERN = /[\u0000-\u0020\u007f]/;
const INTERNAL_ORIGIN = "https://internal.invalid";

const BLOCKED_REDIRECT_SCHEMES = new Set([
  "javascript:",
  "data:",
  "vbscript:",
  "file:",
  "blob:",
  "about:",
  "filesystem:",
  "mailto:",
  "tel:",
  "sms:",
  "ftp:",
  "ftps:",
  "ws:",
  "wss:",
]);

const ALLOWED_OAUTH_RESPONSE_PARAMS = new Set([
  "code",
  "state",
  "error",
  "error_description",
  "error_uri",
  "iss",
]);

export const AUTH_ERROR_MESSAGES: Record<string, string> = {
  oauth_failed: "Sign-in failed. Please try again.",
  oauth_cancelled: "Sign-in was cancelled. Please try again to continue.",
};

export type OAuthCookieOptions = {
  httpOnly: true;
  sameSite: "lax";
  secure: boolean;
  path: "/";
  maxAge: number;
};

export type AuthorizationDetailsLike =
  | {
      authorization_id: string;
      redirect_uri: string;
      client: { id: string; name: string };
      user?: { id: string; email?: string };
    }
  | {
      redirect_url: string;
    };

export type ConsentDecisionKind = "approve" | "deny";

function hasOwnKey(obj: object, key: string): boolean {
  return Object.prototype.hasOwnProperty.call(obj, key);
}

function hasPathTraversalSegments(raw: string): boolean {
  const withoutQueryOrHash = raw.split(/[?#]/, 1)[0] ?? "";
  const schemeEnd = withoutQueryOrHash.indexOf("://");
  let pathPart = "";

  if (schemeEnd !== -1) {
    const firstSlash = withoutQueryOrHash.indexOf("/", schemeEnd + 3);
    pathPart = firstSlash === -1 ? "" : withoutQueryOrHash.slice(firstSlash);
  } else {
    const colon = withoutQueryOrHash.indexOf(":");
    pathPart = colon === -1 ? "" : withoutQueryOrHash.slice(colon + 1);
  }

  return /(?:^|\/)\.\.?(?:\/|$)/.test(pathPart) || /%2e/i.test(pathPart);
}

function arraysEqual(a: string[], b: string[]): boolean {
  if (a.length !== b.length) {
    return false;
  }
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) {
      return false;
    }
  }
  return true;
}

export function firstSearchParam(
  value: string | string[] | undefined | null,
): string | null {
  if (typeof value === "string") {
    return value;
  }
  if (Array.isArray(value) && value.length === 1 && typeof value[0] === "string") {
    return value[0];
  }
  return null;
}

export function isValidAuthorizationId(
  value: string | null | undefined,
): value is string {
  return typeof value === "string" && AUTHORIZATION_ID_PATTERN.test(value);
}

export function buildConsentPath(authorizationId: string): string {
  if (!isValidAuthorizationId(authorizationId)) {
    throw new Error("Invalid authorization ID.");
  }
  return `${OAUTH_CONSENT_PATH}?authorization_id=${encodeURIComponent(authorizationId)}`;
}

/**
 * Strictly allowlist only canonical internal `/oauth/consent?authorization_id=<id>` continuations.
 * Rejects absolute URLs, protocol-relative URLs, backslashes, encoded variants,
 * extra/duplicate query params, trailing delimiters, and fragments.
 */
export function sanitizeAuthRedirect(
  raw: string | null | undefined,
): string | null {
  if (typeof raw !== "string" || raw.length === 0) {
    return null;
  }

  if (
    !raw.startsWith(`${OAUTH_CONSENT_PATH}?authorization_id=`) ||
    raw.includes("\\") ||
    raw.includes("#") ||
    raw.includes("%") ||
    CONTROL_OR_WHITESPACE_PATTERN.test(raw)
  ) {
    return null;
  }

  let parsed: URL;
  try {
    parsed = new URL(raw, INTERNAL_ORIGIN);
  } catch {
    return null;
  }

  if (
    parsed.origin !== INTERNAL_ORIGIN ||
    parsed.pathname !== OAUTH_CONSENT_PATH ||
    parsed.hash !== ""
  ) {
    return null;
  }

  const keys = Array.from(parsed.searchParams.keys());
  if (keys.length !== 1 || keys[0] !== "authorization_id") {
    return null;
  }

  const authorizationId = parsed.searchParams.get("authorization_id");
  if (!isValidAuthorizationId(authorizationId)) {
    return null;
  }

  const canonical = buildConsentPath(authorizationId);
  if (raw !== canonical) {
    return null;
  }

  return canonical;
}

export function buildLoginUrl(options?: {
  redirectTo?: string | null;
  errorCode?: string | null;
}): string {
  const params = new URLSearchParams();
  const safeRedirect = sanitizeAuthRedirect(options?.redirectTo);
  if (safeRedirect) {
    params.set("redirect", safeRedirect);
  }
  if (options?.errorCode && hasOwnKey(AUTH_ERROR_MESSAGES, options.errorCode)) {
    params.set("error", options.errorCode);
  }
  const query = params.toString();
  return query ? `${LOGIN_PATH}?${query}` : LOGIN_PATH;
}

export function resolveOAuthErrorMessage(
  errorCode: string | null | undefined,
): string | null {
  if (!errorCode || !hasOwnKey(AUTH_ERROR_MESSAGES, errorCode)) {
    return null;
  }
  return AUTH_ERROR_MESSAGES[errorCode];
}

export function resolvePostAuthDestination(
  rawReturnTo: string | null | undefined,
): string {
  return sanitizeAuthRedirect(rawReturnTo) ?? DASHBOARD_PATH;
}

export function buildOAuthCookieOptions(isSecure: boolean): OAuthCookieOptions {
  return {
    httpOnly: true,
    sameSite: "lax",
    secure: isSecure,
    path: "/",
    maxAge: OAUTH_RETURN_TO_MAX_AGE_SECONDS,
  };
}

export function buildClearedOAuthCookieOptions(
  isSecure: boolean,
): OAuthCookieOptions {
  return {
    httpOnly: true,
    sameSite: "lax",
    secure: isSecure,
    path: "/",
    maxAge: 0,
  };
}

export function isSecureRequest(request: Request): boolean {
  const forwardedProto = request.headers
    .get("x-forwarded-proto")
    ?.split(",")[0]
    ?.trim()
    .toLowerCase();

  if (forwardedProto === "https") {
    return true;
  }

  try {
    return new URL(request.url).protocol === "https:";
  } catch {
    return false;
  }
}

/**
 * Validates that an OAuth redirect URL is syntactically valid, fragment-free,
 * free of credentials/backslashes/dot-segments, and uses an allowed scheme.
 * Allows https:, http:, custom authority schemes (e.g. cursor://, claude://, vscode://),
 * and RFC 8252 reverse-DNS native app schemes (e.g. com.example.app:/oauth/cb).
 */
export function isSafeOAuthRedirectUrl(
  raw: string | null | undefined,
): raw is string {
  if (
    typeof raw !== "string" ||
    raw.length === 0 ||
    raw.includes("\\") ||
    raw.includes("#") ||
    CONTROL_OR_WHITESPACE_PATTERN.test(raw) ||
    hasPathTraversalSegments(raw)
  ) {
    return false;
  }

  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    return false;
  }

  const scheme = parsed.protocol.toLowerCase();
  if (
    !URL_SCHEME_PATTERN.test(scheme) ||
    BLOCKED_REDIRECT_SCHEMES.has(scheme) ||
    parsed.username !== "" ||
    parsed.password !== "" ||
    parsed.hash !== ""
  ) {
    return false;
  }

  if (scheme === "http:" || scheme === "https:") {
    return Boolean(parsed.hostname) && raw.toLowerCase().startsWith(`${scheme}//`);
  }

  if (raw.toLowerCase().startsWith(`${scheme}//`)) {
    return Boolean(parsed.host);
  }

  return REVERSE_DNS_SCHEME_PATTERN.test(raw);
}

/**
 * Validates that the redirect_url returned by Supabase Auth matches the registered
 * redirect_uri per OAuth 2.1 rules:
 * - exact protocol, host, and pathname match (no fragments, credentials, backslashes, or dot-segments)
 * - exact match (including order and multiplicity) for every query parameter registered on redirect_uri
 * - any additional query parameters must be single-valued standard OAuth 2.1 response params
 * - optional decision check ensures `code` on approve and `error=access_denied` on deny
 */
export function matchesRegisteredRedirectUri(
  redirectUrl: string | null | undefined,
  registeredRedirectUri: string | null | undefined,
  options?: { decision?: ConsentDecisionKind },
): boolean {
  if (
    !isSafeOAuthRedirectUrl(redirectUrl) ||
    !isSafeOAuthRedirectUrl(registeredRedirectUri)
  ) {
    return false;
  }

  let target: URL;
  let registered: URL;
  try {
    target = new URL(redirectUrl);
    registered = new URL(registeredRedirectUri);
  } catch {
    return false;
  }

  if (
    target.protocol.toLowerCase() !== registered.protocol.toLowerCase() ||
    target.host.toLowerCase() !== registered.host.toLowerCase() ||
    target.pathname !== registered.pathname
  ) {
    return false;
  }

  const registeredKeys = new Set<string>();
  for (const key of registered.searchParams.keys()) {
    registeredKeys.add(key);
  }

  for (const key of registeredKeys) {
    const expectedValues = registered.searchParams.getAll(key);
    const actualValues = target.searchParams.getAll(key);
    if (!arraysEqual(actualValues, expectedValues)) {
      return false;
    }
  }

  const addedKeys = new Set<string>();
  for (const key of target.searchParams.keys()) {
    if (registeredKeys.has(key)) {
      continue;
    }
    if (!ALLOWED_OAUTH_RESPONSE_PARAMS.has(key)) {
      return false;
    }
    if (addedKeys.has(key)) {
      return false;
    }
    addedKeys.add(key);
  }

  const hasAddedCode = addedKeys.has("code");
  const hasAddedError = addedKeys.has("error");
  if (hasAddedCode && hasAddedError) {
    return false;
  }

  if (options?.decision === "approve") {
    const code = target.searchParams.get("code");
    if (!hasAddedCode || !code || hasAddedError) {
      return false;
    }
  } else if (options?.decision === "deny") {
    const error = target.searchParams.get("error");
    if (!hasAddedError || error !== "access_denied" || hasAddedCode) {
      return false;
    }
  }

  return true;
}

export type CallbackResolution =
  | {
      kind: "redirect_success";
      destination: string;
      clearCookie: true;
    }
  | {
      kind: "redirect_error";
      destination: string;
      preserveCookieValue: string | null;
      clearCookie: boolean;
    };

export async function resolveAuthCallback(params: {
  code: string | null;
  oauthError: string | null;
  rawReturnToCookie: string | null | undefined;
  exchangeCodeForSession: (code: string) => Promise<{
    user: { id: string; created_at?: string; last_sign_in_at?: string } | null;
    error: unknown;
  }>;
  onAuthenticated?: (user: {
    id: string;
    created_at?: string;
    last_sign_in_at?: string;
  }) => Promise<void>;
}): Promise<CallbackResolution> {
  const safeReturnTo = sanitizeAuthRedirect(params.rawReturnToCookie);

  if (params.oauthError || !params.code) {
    const errorCode =
      params.oauthError === "access_denied" ? "oauth_cancelled" : "oauth_failed";
    return {
      kind: "redirect_error",
      destination: buildLoginUrl({ redirectTo: safeReturnTo, errorCode }),
      preserveCookieValue: safeReturnTo,
      clearCookie: !safeReturnTo,
    };
  }

  const { user, error } = await params.exchangeCodeForSession(params.code);
  if (error || !user?.id) {
    return {
      kind: "redirect_error",
      destination: buildLoginUrl({
        redirectTo: safeReturnTo,
        errorCode: "oauth_failed",
      }),
      preserveCookieValue: safeReturnTo,
      clearCookie: !safeReturnTo,
    };
  }

  if (params.onAuthenticated) {
    await params.onAuthenticated(user);
  }

  return {
    kind: "redirect_success",
    destination: resolvePostAuthDestination(safeReturnTo),
    clearCookie: true,
  };
}

export type MiddlewareDecision =
  | {
      action: "redirect";
      destination: string;
      cookie?: { mode: "set"; value: string } | { mode: "clear" };
    }
  | {
      action: "next";
      cookie?: { mode: "set"; value: string } | { mode: "clear" };
    };

export function resolveMiddlewareDecision(params: {
  pathname: string;
  searchParams: URLSearchParams;
  isAuthenticated: boolean;
  hasReturnToCookie: boolean;
}): MiddlewareDecision {
  const isAuthPage = params.pathname === LOGIN_PATH;
  const isDashboardPage = params.pathname.startsWith(DASHBOARD_PATH);
  const isConsentPage = params.pathname === OAUTH_CONSENT_PATH;

  if (isDashboardPage && !params.isAuthenticated) {
    return { action: "redirect", destination: LOGIN_PATH };
  }

  if (isConsentPage && !params.isAuthenticated) {
    const authIds = params.searchParams.getAll("authorization_id");
    if (authIds.length === 1 && isValidAuthorizationId(authIds[0])) {
      const returnTo = buildConsentPath(authIds[0]);
      return {
        action: "redirect",
        destination: buildLoginUrl({ redirectTo: returnTo }),
        cookie: { mode: "set", value: returnTo },
      };
    }
    return { action: "next" };
  }

  if (isAuthPage) {
    const redirectValues = params.searchParams.getAll("redirect");
    const safeRedirect =
      redirectValues.length === 1
        ? sanitizeAuthRedirect(redirectValues[0])
        : null;

    if (params.isAuthenticated) {
      return {
        action: "redirect",
        destination: resolvePostAuthDestination(safeRedirect),
        cookie: params.hasReturnToCookie ? { mode: "clear" } : undefined,
      };
    }

    if (safeRedirect) {
      return {
        action: "next",
        cookie: { mode: "set", value: safeRedirect },
      };
    }

    if (params.hasReturnToCookie) {
      return { action: "next", cookie: { mode: "clear" } };
    }
  }

  return { action: "next" };
}

export async function validateAndBuildConsentRedirect(params: {
  decision: ConsentDecisionKind;
  authorizationId: string;
  currentUserId: string;
  getAuthorizationDetails: (id: string) => Promise<{
    data: AuthorizationDetailsLike | null;
    error: unknown;
  }>;
  performDecision: (id: string) => Promise<{
    data: { redirect_url?: string } | null;
    error: unknown;
  }>;
}): Promise<
  | {
      ok: true;
      redirect_url: string;
      authorization: Extract<
        AuthorizationDetailsLike,
        { authorization_id: string }
      >;
    }
  | { ok: false; error: string }
> {
  if (!isValidAuthorizationId(params.authorizationId)) {
    return { ok: false, error: "Invalid authorization request." };
  }

  const { data: authorization, error: authorizationError } =
    await params.getAuthorizationDetails(params.authorizationId);

  if (
    authorizationError ||
    !authorization ||
    !("authorization_id" in authorization)
  ) {
    return {
      ok: false,
      error: "This authorization request is invalid or has expired.",
    };
  }

  if (
    !params.currentUserId ||
    authorization.user?.id !== params.currentUserId
  ) {
    return {
      ok: false,
      error: "This authorization request belongs to a different account.",
    };
  }

  const { data, error } = await params.performDecision(params.authorizationId);
  if (error) {
    return {
      ok: false,
      error:
        params.decision === "approve"
          ? "Unable to approve authorization request."
          : "Unable to deny authorization request.",
    };
  }

  if (
    !data?.redirect_url ||
    !matchesRegisteredRedirectUri(data.redirect_url, authorization.redirect_uri, {
      decision: params.decision,
    })
  ) {
    return {
      ok: false,
      error: "Invalid OAuth redirect URI.",
    };
  }

  return {
    ok: true,
    redirect_url: data.redirect_url,
    authorization,
  };
}
