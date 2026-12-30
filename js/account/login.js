/* Online accounts: sign up, log in, a new password, and the proof that somebody is logged in.
 *
 * The accounts are kept by Firebase, a service of Google. It is asked directly, without a library. A password goes
 * there over https and is never saved on this device. What is saved is a token that stays valid until
 * the student logs out or changes the password. What an account keeps online is in sync.js.
 */
(function (Isk) {
  'use strict';

  const KEY = 'iskwirrel.account';
  const PEOPLE = 'https://identitytoolkit.googleapis.com/v1/accounts:', TOKENS = 'https://securetoken.googleapis.com/v1/token';

  /** Has the owner of this site put in the keys? */
  Isk.accountsOn = () => Boolean(Isk.KEYS.apiKey && Isk.KEYS.databaseURL);

  /** What Firebase says, in the words that the screens know. "setup" is for the owner of the site. */
  const SAYS = {
    EMAIL_EXISTS: 'taken', INVALID_EMAIL: 'email', MISSING_EMAIL: 'email', WEAK_PASSWORD: 'weak', PASSWORD_DOES_NOT_MEET_REQUIREMENTS: 'weak',
    INVALID_LOGIN_CREDENTIALS: 'wrong', INVALID_PASSWORD: 'wrong', MISSING_PASSWORD: 'wrong', EMAIL_NOT_FOUND: 'wrong', USER_DISABLED: 'closed',
    TOO_MANY_ATTEMPTS_TRY_LATER: 'slow', RESET_PASSWORD_EXCEED_LIMIT: 'slow', QUOTA_EXCEEDED: 'slow', RESOURCE_EXHAUSTED: 'slow',
    TOKEN_EXPIRED: 'login', USER_NOT_FOUND: 'login', INVALID_REFRESH_TOKEN: 'login', INVALID_ID_TOKEN: 'login', CREDENTIAL_TOO_OLD_LOGIN_AGAIN: 'login',
    OPERATION_NOT_ALLOWED: 'setup', PASSWORD_LOGIN_DISABLED: 'setup', ADMIN_ONLY_OPERATION: 'setup', CONFIGURATION_NOT_FOUND: 'setup', PROJECT_NOT_FOUND: 'setup',
  };
  Isk.trouble = (problem, detail = '') => Object.assign(new Error(detail || problem), { problem, detail });

  /** Asks a server. Without internet, or without an answer in half a minute, the problem is "offline". */
  Isk.askServer = async function (address, options) {
    const stop = new AbortController(), timer = setTimeout(() => stop.abort(), 30000);
    try { return await fetch(address, { ...options, signal: stop.signal }); } catch { throw Isk.trouble('offline'); } finally { clearTimeout(timer); }
  };

  async function ask(address, body) {
    const response = await Isk.askServer(`${address}?key=${encodeURIComponent(Isk.KEYS.apiKey)}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const answer = await response.json().catch(() => ({}));
    if (response.ok) return answer;
    // "WEAK_PASSWORD : Password should be at least 6 characters"
    const { message = '', details = [] } = answer.error || {}, code = message.split(' : ')[0].trim();
    if (code in SAYS) throw Isk.trouble(SAYS[code], code);
    throw Isk.trouble(details.some((d) => /^API_KEY|^SERVICE_DISABLED/.test(d.reason)) ? 'setup' : response.status === 429 ? 'slow' : response.status >= 500 ? 'offline' : 'other', message);
  }

  /* ------------------------------------------------------------------ */
  /* Who is logged in                                                    */
  /* ------------------------------------------------------------------ */

  let account = null; // { uid, email, refresh, token, until, lost } and what sync.js remembers: { rev, known, savedAt }

  function read() {
    let a = null;
    try { a = JSON.parse(localStorage.getItem(KEY)); } catch { /* nobody, or nothing that can be read */ }
    return a && [a.uid, a.email, a.refresh].every((v) => typeof v === 'string' && v) ? { known: {}, rev: 0, ...a } : null;
  }

  /** Who is logged in on this device, or null. `lost` means that the password is needed again. */
  Isk.account = () => account;

  /** Changes what is remembered about the account. `null`: nobody is logged in any more. `quietly`: not on the disk yet. */
  Isk.keepAccount = function (change, quietly) {
    account = change && { ...account, ...change };
    if (!quietly) try { if (account) localStorage.setItem(KEY, JSON.stringify(account)); else localStorage.removeItem(KEY); } catch { /* then it lasts until the page is closed */ }
  };

  Isk.loadAccount = () => { account = Isk.accountsOn() ? read() : null; };
  // Logged in or out in another tab.
  addEventListener('storage', (e) => {
    if (e.key !== KEY && e.key !== null) return;
    const who = () => account && [account.uid, account.lost].join(), before = who();
    Isk.loadAccount();
    if (who() === before) return;
    // Logged out in another tab: what this one keeps for a refresh, such as pictures of an upload, goes as well.
    if (!account) try { sessionStorage.clear(); } catch { /* blocked, so nothing is in it */ }
    Isk.render();
    if (Isk.showSaved) Isk.showSaved();
  });

  const visitor = (a) => ({ uid: a.localId, email: a.email, refresh: a.refreshToken, token: a.idToken, until: Date.now() + a.expiresIn * 1000, lost: false });

  /** These two only say who it is. Isk.enter() in sync.js lets them in. */
  Isk.signUp = async (email, password) => visitor(await ask(`${PEOPLE}signUp`, { email, password, returnSecureToken: true }));
  Isk.logIn = async (email, password) => visitor(await ask(`${PEOPLE}signInWithPassword`, { email, password, returnSecureToken: true }));

  /** Sends an email with a link to choose a new password. Whether the address has an account is not told, so nobody can find that out. */
  Isk.forgotPassword = async function (email) {
    try { await ask(`${PEOPLE}sendOobCode`, { requestType: 'PASSWORD_RESET', email }); } catch (error) { if (error.problem !== 'wrong') throw error; }
  };

  /** Removes the account itself. sync.js has removed what it saved before. */
  Isk.removeAccount = (token) => ask(`${PEOPLE}delete`, { idToken: token });

  let asking = null;

  /** The pass for the database. It is valid for an hour, and then a new one is fetched. */
  Isk.pass = async function (fresh) {
    if (!account || account.lost) throw Isk.trouble('login');
    if (!fresh && account.token && account.until - Date.now() > 5 * 60e3 && account.until - Date.now() < 2 * 3600e3) return account.token;
    asking = asking || (async (uid) => {
      try {
        const got = await ask(TOKENS, { grant_type: 'refresh_token', refresh_token: account.refresh });
        if (account && account.uid === uid) Isk.keepAccount({ token: got.id_token, refresh: got.refresh_token, until: Date.now() + got.expires_in * 1000 });
        return got.id_token;
      } catch (error) {
        if (error.detail === 'USER_NOT_FOUND') throw Isk.trouble('gone');
        // The password was changed. What is on this device stays, and waits for the new one.
        if (['login', 'closed'].includes(error.problem) && account && account.uid === uid) { Isk.keepAccount({ lost: true, token: '' }); throw Isk.trouble('login', error.detail); }
        throw error;
      }
    })(account.uid).finally(() => { asking = null; });
    return asking;
  };
})(window.Isk = window.Isk || {});
