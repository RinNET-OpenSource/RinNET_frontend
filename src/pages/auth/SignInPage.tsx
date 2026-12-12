import { ActionButton } from '@/components/shared/Actions';
import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import './auth.css';
import { login, loginWithTotp } from '@/lib/auth/auth';
import { tokenTypes, getSignInUrl } from '@/lib/auth/oauth';
import { webauthnLogin, isWebAuthnSupported, isWebAuthnAborted } from '@/lib/auth/webauthn';
import { StatusCode } from '@/lib/models';
import { notice } from '@/lib/message';

const TOTP_PATTERN = /^(\d{6}|[A-Za-z0-9]{5}-[A-Za-z0-9]{5})$/;
const EMAIL_PATTERN = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+$/;

interface AuthNavState {
  token?: string;
  type?: string;
  name?: string;
  username?: string;
  email?: string;
}

/** 等价旧版 sign-in.component */
export function SignInPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const state = (location.state ?? null) as AuthNavState | null;

  const [token] = useState<string | undefined>(() => {
    if (state && tokenTypes.has(state.type ?? '') && state.token?.length === 32) return state.token;
    return undefined;
  });
  const [type] = useState<string | undefined>(token ? state?.type : undefined);
  const [oauthName] = useState(state?.name);
  const [oauthUsername] = useState(state?.username);
  const [oauthEmail] = useState(state?.email);

  const [usernameOrEmail, setUsernameOrEmail] = useState(() => {
    if (!state) return '';
    if (state.email) return state.email;
    if (state.username) return state.username;
    return '';
  });
  const [password, setPassword] = useState('');
  const [touched, setTouched] = useState({ usernameOrEmail: false, password: false, code: false });
  const [totpToken, setTotpToken] = useState<string | null>(null);
  const [totpCode, setTotpCode] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [passkeySigningIn, setPasskeySigningIn] = useState(false);

  const providers = [...tokenTypes.keys()];
  const webAuthnSupported = isWebAuthnSupported();

  // 等价旧版 history.replaceState 清掉 state（避免刷新重复消费）
  useState(() => {
    if (state) window.history.replaceState({}, document.title);
    return null;
  });

  const isEmail = (v: string) => EMAIL_PATTERN.test(v);

  function navigateToSignUp() {
    const navState: AuthNavState = {};
    if (usernameOrEmail) {
      if (isEmail(usernameOrEmail)) {
        navState.email = usernameOrEmail;
        navState.username = oauthUsername;
      } else {
        navState.username = usernameOrEmail;
        navState.email = oauthEmail;
      }
    } else {
      navState.username = oauthUsername;
      navState.email = oauthEmail;
    }
    if (token && type) {
      navState.token = token;
      navState.type = type;
    }
    navState.name = oauthName;
    void navigate('/sign-up', { state: navState });
  }

  function navigateToPasswordReset() {
    const navState: AuthNavState = {};
    if (usernameOrEmail && isEmail(usernameOrEmail)) {
      navState.email = usernameOrEmail;
    }
    if (token && type) {
      navState.token = token;
      navState.type = type;
    }
    navState.username = oauthUsername;
    navState.name = oauthName;
    void navigate('/password-reset', { state: navState });
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!usernameOrEmail || !password) {
      setTouched({ usernameOrEmail: true, password: true, code: false });
      return;
    }
    setSubmitting(true);
    try {
      const resp = await login(usernameOrEmail, password, token);
      if (resp?.status) {
        const statusCode: number = resp.status.code;
        if (statusCode === StatusCode.OK && resp.data) {
          notice(resp.status.message);
          window.location.reload();
        } else if (statusCode === StatusCode.TOTP_REQUIRED && resp.data?.totpToken) {
          setTotpToken(resp.data.totpToken);
        } else if (statusCode === StatusCode.LOGIN_FAILED) {
          notice(t('SignInPage.LoginFailedMessage'), 'danger');
        } else {
          notice(resp.status.message);
        }
      }
    } catch (error) {
      notice(String(error));
      console.warn('login fail', error);
    } finally {
      setSubmitting(false);
    }
  }

  async function onSubmitTotp(e: React.FormEvent) {
    e.preventDefault();
    if (!TOTP_PATTERN.test(totpCode)) {
      setTouched((t) => ({ ...t, code: true }));
      return;
    }
    setSubmitting(true);
    try {
      const resp = await loginWithTotp(totpToken!, totpCode);
      const statusCode = resp?.status?.code;
      if (statusCode === StatusCode.OK && resp.data) {
        notice(resp.status.message);
        window.location.reload();
        return;
      }
      if (statusCode === StatusCode.TOTP_INVALID) {
        notice(t('SignInPage.TotpInvalidMessage'), 'danger');
      } else if (statusCode === StatusCode.TOTP_TOO_MANY_ATTEMPTS) {
        setTotpToken(null);
        notice(t('SignInPage.TotpLockedMessage'), 'danger');
      } else {
        setTotpToken(null);
        notice(resp?.status?.message);
      }
      setTotpCode('');
    } catch (error) {
      notice(String(error));
    } finally {
      setSubmitting(false);
    }
  }

  async function signInWithPasskey() {
    if (passkeySigningIn) return;
    setPasskeySigningIn(true);
    try {
      const resp = await webauthnLogin();
      const statusCode = resp?.status?.code;
      if (statusCode === StatusCode.OK && resp.data) {
        notice(resp.status.message);
        window.location.reload();
        return;
      }
      notice(t('SignInPage.PasskeyFailedMessage'), 'danger');
    } catch (e) {
      if (!isWebAuthnAborted(e)) {
        console.warn('passkey login fail', e);
        notice(t('SignInPage.PasskeyFailedMessage'), 'danger');
      }
    } finally {
      setPasskeySigningIn(false);
    }
  }

  return (
    <div className="flex justify-center">
      <div className="panel authorization-card w-full mb-12">
        <div className="pt-2 min-[62rem]:pt-6 px-4 min-[36rem]:px-12 mb-4">
          <div className="mb-6">
            <div className="text-[clamp(1.75rem,3.4vw,2.5rem)] font-bold">RinNET</div>
            <div className="text-xl font-bold">{t('SignInPage.Title')}</div>
          </div>
          {type && token && (
            <div className="callout callout-info py-4" role="alert">
              {t('SignInPage.BindTip', { type: tokenTypes.get(type) })}
            </div>
          )}
          {totpToken ? (
            <form onSubmit={(e) => void onSubmitTotp(e)}>
              <div className="grid gap-1 fine-print font-bold">
                <p className="font-normal">{t('SignInPage.TotpTip')}</p>
                <div className="relative">
                  <label htmlFor="totpCode" className="field-label fine-print">
                    {t('SignInPage.TotpCode')}
                  </label>
                  <input
                    type="text"
                    className={
                      'field field-compact' +
                      (touched.code && !TOTP_PATTERN.test(totpCode) ? ' has-error' : '')
                    }
                    id="totpCode"
                    autoComplete="one-time-code"
                    maxLength={11}
                    autoFocus
                    value={totpCode}
                    onChange={(e) => setTotpCode(e.target.value)}
                    onBlur={() => setTouched((t) => ({ ...t, code: true }))}
                  />
                </div>
                <ActionButton type="submit" variant="primary" size="sm" className="mb-2" disabled={submitting}>
                  {t('SignInPage.SignIn')}
                </ActionButton>
                <ActionButton
                  type="button"
                  variant="link" size="sm" className="no-underline"
                  onClick={() => {
                    setTotpToken(null);
                    setTotpCode('');
                  }}
                >
                  {t('SignInPage.TotpBack')}
                </ActionButton>
              </div>
            </form>
          ) : (
            <form onSubmit={(e) => void onSubmit(e)}>
              <div className="grid gap-1 fine-print font-bold">
                <div className="relative">
                  <label htmlFor="usernameOrEmail" className="field-label fine-print">
                    {t('SignInPage.UsernameOrEmail')}
                  </label>
                  <input
                    type="text"
                    className={
                      'field field-compact' +
                      (touched.usernameOrEmail && !usernameOrEmail ? ' has-error' : '')
                    }
                    id="usernameOrEmail"
                    value={usernameOrEmail}
                    onChange={(e) => setUsernameOrEmail(e.target.value)}
                    onBlur={() => setTouched((t) => ({ ...t, usernameOrEmail: true }))}
                  />
                </div>
                <div className="relative">
                  <label htmlFor="password" className="field-label fine-print">
                    {t('SignInPage.Password')}
                  </label>
                  <input
                    type="password"
                    className={
                      'field field-compact' + (touched.password && !password ? ' has-error' : '')
                    }
                    id="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    onBlur={() => setTouched((t) => ({ ...t, password: true }))}
                  />
                </div>
                <div className="text-end">
                  <ActionButton
                    type="button"
                    variant="link" size="sm" className="no-underline"
                    onClick={navigateToPasswordReset}
                  >
                    {t('SignInPage.ResetPasswordTip')}
                  </ActionButton>
                </div>
                <ActionButton type="submit" variant="primary" size="sm" className="mb-2" disabled={submitting}>
                  {t('SignInPage.SignIn')}
                </ActionButton>
                <div className="font-normal flex items-center justify-center">
                  {t('SignInPage.SignUpTip')}
                  <ActionButton
                    type="button"
                    variant="link" size="sm" className="no-underline p-0"
                    onClick={navigateToSignUp}
                  >
                    {t('SignInPage.SignUp')}
                  </ActionButton>
                </div>
                {(!type || !token) && (
                  <>
                    <div className="flow-row justify-center items-center m-0 mb-2">
                      <hr className="min-w-0 flex-1 m-0" />
                      <div className="w-auto">{t('SignInPage.Or')}</div>
                      <hr className="min-w-0 flex-1 m-0" />
                    </div>
                    {webAuthnSupported && (
                      <ActionButton
                        type="button"
                        variant="neutral"
                        onClick={() => void signInWithPasskey()}
                        disabled={passkeySigningIn}
                      >
                        <svg className="oauth-icon" viewBox="0 0 16 16">
                          <use href="assets/passkey.svg#icon" />
                        </svg>
                        {t('SignInPage.SignInWithPasskey')}
                      </ActionButton>
                    )}
                    {providers.map((provider) => (
                      <ActionButton
                        type="button"
                        key={provider}
                        variant="neutral"
                        onClick={() => getSignInUrl(provider)}
                      >
                        <svg className="oauth-icon" viewBox="0 0 16 16">
                          <use href={`assets/${provider}.svg#icon`} />
                        </svg>
                        {t('OAuth.ContinueWith', { type: tokenTypes.get(provider) })}
                      </ActionButton>
                    ))}
                  </>
                )}
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
