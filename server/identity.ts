// Only the authentication provider sees credentials beyond this request.
// A provider must validate its own tokens and reject disabled or revoked users.
export type Identity = {
  uid: string;
  email: string;
  verified: boolean;
  token: string;
  expires: number;
};
export interface Provider {
  create(email: string, password: string): Promise<Identity | null>;
  login(email: string, password: string): Promise<Identity | null>;
  inspect(token: string): Promise<Identity | null>;
  verify(token: string): Promise<void>;
  reset(email: string): Promise<void>;
}
export class RetryLater extends Error {}
// Limit diagnostics to fixed labels and HTTP status. Provider error details can
// contain identifiers, credentials or request URLs and should never be logged.
export class ProviderUnavailable extends Error {
  constructor(
    public reason:
      "config" | "transport" | "timeout" | "response" | "access" | "provider",
    public status = 0,
  ) {
    super("Account service unavailable");
  }
}

type User = {
  localId: string;
  email: string;
  emailVerified?: boolean;
  disabled?: boolean;
  validSince?: string;
};
type Result = { idToken?: string; users?: User[] };
export function firebase(
  project?: string,
  apiKey?: string,
  send: typeof fetch = globalThis.fetch.bind(globalThis),
): Provider {
  async function call(
    action: string,
    data: Record<string, unknown>,
  ): Promise<Result | null> {
    if (!project || !apiKey) throw new ProviderUnavailable("config");
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8500);
    try {
      const response = await send(
        "https://identitytoolkit.googleapis.com/v1/accounts:" +
          action +
          "?key=" +
          encodeURIComponent(apiKey),
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(data),
          redirect: "manual",
          signal: controller.signal,
        },
      );
      if (!response.ok) {
        const code = (await response.json().catch(() => null))?.error?.message;
        if (
          response.status === 429 ||
          code === "TOO_MANY_ATTEMPTS_TRY_LATER" ||
          code === "QUOTA_EXCEEDED"
        )
          throw new RetryLater();
        if (
          response.status === 400 &&
          typeof code === "string" &&
          /^(EMAIL_EXISTS|INVALID_LOGIN_CREDENTIALS|INVALID_PASSWORD|EMAIL_NOT_FOUND|INVALID_EMAIL|INVALID_ID_TOKEN|TOKEN_EXPIRED|USER_DISABLED|USER_NOT_FOUND|WEAK_PASSWORD|PASSWORD_DOES_NOT_MEET_REQUIREMENTS)(?:\s|:|$)/.test(
            code,
          )
        )
          return null;
        throw new ProviderUnavailable(
          response.status === 403 ? "access" : "provider",
          response.status,
        );
      }
      return await response.json().catch(() => {
        throw new ProviderUnavailable("response", response.status);
      });
    } catch (e) {
      if (e instanceof RetryLater || e instanceof ProviderUnavailable) throw e;
      throw new ProviderUnavailable(
        controller.signal.aborted ? "timeout" : "transport",
      );
    } finally {
      clearTimeout(timeout);
    }
  }
  async function inspect(token: string): Promise<Identity | null> {
    // Google validates the signature via accounts:lookup. Check the authenticated
    // claims against our project, the live user record and the revocation time.
    const parts = token.split(".");
    if (parts.length !== 3 || !parts.every((p) => /^[A-Za-z0-9_-]+$/.test(p)))
      return null;
    const user = (await call("lookup", { idToken: token }))?.users?.[0];
    if (!user?.localId || !user.email || user.disabled) return null;
    let claims;
    try {
      const payload = atob(parts[1].replaceAll("-", "+").replaceAll("_", "/"));
      claims = JSON.parse(
        new TextDecoder().decode(
          Uint8Array.from(payload, (c) => c.charCodeAt(0)),
        ),
      );
    } catch {
      return null;
    }
    const now = Date.now() / 1000;
    if (
      claims?.aud !== project ||
      claims?.iss !== "https://securetoken.google.com/" + project ||
      claims?.sub !== user.localId ||
      claims?.email?.toLowerCase() !== user.email.toLowerCase() ||
      !Number.isSafeInteger(claims.exp) ||
      claims.exp <= now ||
      !Number.isSafeInteger(claims.auth_time) ||
      claims.auth_time > now + 30 ||
      claims.auth_time < Number(user.validSince || "0")
    )
      return null;
    return {
      uid: user.localId,
      email: user.email.toLowerCase(),
      verified: user.emailVerified === true,
      token,
      expires: claims.exp * 1000,
    };
  }
  async function credentials(action: string, email: string, password: string) {
    const response = await call(action, {
      email,
      password,
      returnSecureToken: true,
    });
    return response?.idToken ? inspect(response.idToken) : null;
  }
  return {
    create: (email, password) => credentials("signUp", email, password),
    login: (email, password) =>
      credentials("signInWithPassword", email, password),
    inspect,
    async verify(idToken) {
      if (
        !(await call("sendOobCode", { requestType: "VERIFY_EMAIL", idToken }))
      )
        throw Error("Email could not be sent");
    },
    async reset(email) {
      await call("sendOobCode", { requestType: "PASSWORD_RESET", email });
    },
  };
}
