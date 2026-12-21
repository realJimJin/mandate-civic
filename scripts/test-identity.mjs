// Local fake for the Firebase REST boundary. In memory, fictional users only.
// Never imported by the deployed Worker. No mail or network calls.
import {
  randomUUID,
  randomBytes,
  scryptSync,
  timingSafeEqual,
} from "node:crypto";
export function testIdentity(autoVerify = false) {
  const users = new Map(),
    sessions = new Map(),
    mail = [];
  const project = "mandate-local";
  function verify(email) {
    const account = users.get(email);
    if (account) account.emailVerified = true;
  }
  function changePassword(email, password) {
    const current = users.get(email);
    if (!current) return;
    current.verifier = scryptSync(password, current.salt, 32);
    for (const [token, owner] of sessions)
      if (owner === current) sessions.delete(token);
  }
  async function send(url, init) {
    if (
      !String(url).startsWith(
        "https://identitytoolkit.googleapis.com/v1/accounts:",
      )
    )
      throw Error("Test network disabled");
    const action = new URL(url).pathname.split(":")[1];
    const { email, password, idToken, requestType } = JSON.parse(init.body);
    const fail = (message) =>
      Response.json({ error: { message } }, { status: 400 });
    const current = sessions.get(idToken);
    if (action === "lookup") {
      if (!current) return fail("INVALID_ID_TOKEN");
      const { localId, email, emailVerified, validSince } = current;
      return Response.json({
        users: [{ localId, email, emailVerified, validSince }],
      });
    }
    if (action === "sendOobCode") {
      if (requestType === "VERIFY_EMAIL" && !current)
        return fail("INVALID_ID_TOKEN");
      if (users.has(email) || current)
        mail.push({ email: email || current.email, requestType });
      return Response.json({});
    }
    if (action === "signUp") {
      if (users.has(email)) return fail("EMAIL_EXISTS");
      const salt = randomBytes(16);
      users.set(email, {
        localId: randomUUID(),
        salt,
        verifier: scryptSync(password, salt, 32),
        email,
        emailVerified: autoVerify,
      });
    } else if (action !== "signInWithPassword")
      throw Error("Unknown authentication action");
    const user = users.get(email);
    if (
      !user ||
      !timingSafeEqual(scryptSync(password, user.salt, 32), user.verifier)
    )
      return fail("INVALID_LOGIN_CREDENTIALS");
    const now = Math.floor(Date.now() / 1000);
    const payload = Buffer.from(
      JSON.stringify({
        aud: project,
        iss: "https://securetoken.google.com/" + project,
        sub: user.localId,
        email,
        auth_time: now,
        exp: now + 3600,
      }),
    ).toString("base64url");
    const token = "test." + payload + "." + randomUUID();
    sessions.set(token, user);
    return Response.json({ idToken: token });
  }
  return { users, sessions, project, mail, send, verify, changePassword };
}
