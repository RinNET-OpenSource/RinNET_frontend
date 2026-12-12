import { ActionButton } from '@/components/shared/Actions';
import { useEffect, useState, type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import QRCode from 'qrcode';
import './pages-common.css';
import './auth/auth.css';
import { AppDialog } from '@/components/shared/AppDialog';
import { Card, CardContent } from '@/components/ui/card';
import { api } from '@/lib/api/client';
import { notice } from '@/lib/message';
import { StatusCode } from '@/lib/models';
import { tokenTypes, getSignInUrl } from '@/lib/auth/oauth';
import {
  webauthnList,
  webauthnRegister,
  webauthnRemove,
  isWebAuthnSupported,
  isWebAuthnAborted,
} from '@/lib/auth/webauthn';
import { getAccount, setAccount } from '@/lib/auth/account';
import { loadUser, userStore } from '@/lib/user';
import { useStore } from '@/lib/store';

interface Passkey {
  id: number;
  nick: string;
  credentialId: string;
}

interface ProfileRowProps {
  action?: ReactNode;
  label: ReactNode;
  labelClassName?: string;
  value: ReactNode;
  valueClassName?: string;
}

function ProfileCard({ children }: { children: ReactNode }) {
  return (
    <Card
      className="mb-6 gap-6 overflow-hidden rounded-lg py-6 text-sm shadow-none"
      data-size="default"
    >
      <CardContent className="flex flex-col gap-6 px-6">{children}</CardContent>
    </Card>
  );
}

function ProfileRow({
  action,
  label,
  labelClassName = 'w-28 shrink-0 text-sm',
  value,
  valueClassName = '',
}: ProfileRowProps) {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
      <span className={labelClassName}>{label}</span>
      <span className={`min-w-0 flex-1 text-sm font-bold${valueClassName ? ` ${valueClassName}` : ''}`}>
        {value}
      </span>
      {action}
    </div>
  );
}

/** 等价旧版 profile.component（个人信息 / OAuth 绑定 / TOTP / Passkey） */
export function ProfilePage() {
  const { t } = useTranslation();
  const location = useLocation();
  const user = useStore(userStore);
  const providers = [...tokenTypes.keys()];
  const webAuthnSupported = isWebAuthnSupported();

  // OAuth link（回调携带 state）
  const [linkToken, setLinkToken] = useState<string | undefined>();
  const [linkType, setLinkType] = useState<string | undefined>();
  const [linkEmail, setLinkEmail] = useState<string | undefined>();
  const [linkModalOpen, setLinkModalOpen] = useState(false);
  const [linkTotpCode, setLinkTotpCode] = useState('');

  // passkeys
  const [passkeys, setPasskeys] = useState<Passkey[]>([]);
  const [passkeysLoaded, setPasskeysLoaded] = useState(false);
  const [addingPasskey, setAddingPasskey] = useState(false);
  const [addPasskeyOpen, setAddPasskeyOpen] = useState(false);
  const [passkeyNick, setPasskeyNick] = useState('');
  const [passkeyTotp, setPasskeyTotp] = useState('');
  const [removingPasskey, setRemovingPasskey] = useState<Passkey | null>(null);

  // TOTP
  const [totpEnabled, setTotpEnabled] = useState(false);
  const [totpSecret, setTotpSecret] = useState<string | null>(null);
  const [totpQr, setTotpQr] = useState<string | null>(null);
  const [totpBusy, setTotpBusy] = useState(false);
  const [totpRecoveryRemaining, setTotpRecoveryRemaining] = useState(0);
  const [recoveryCodes, setRecoveryCodes] = useState<string[] | null>(null);
  const [passwordModalOpen, setPasswordModalOpen] = useState(false);
  const [setupModalOpen, setSetupModalOpen] = useState(false);
  const [disableModalOpen, setDisableModalOpen] = useState(false);
  const [regenModalOpen, setRegenModalOpen] = useState(false);
  const [totpPassword, setTotpPassword] = useState('');
  const [enableCode, setEnableCode] = useState('');
  const [disableCode, setDisableCode] = useState('');
  const [regenCode, setRegenCode] = useState('');

  // unlink
  const [unlinking, setUnlinking] = useState<number | null>(null);

  useEffect(() => {
    const state = location.state as { token?: string; type?: string; email?: string } | null;
    if (state) {
      if (tokenTypes.has(state.type ?? '') && state.token?.length === 32) {
        setLinkToken(state.token);
        setLinkType(state.type);
        setLinkEmail(state.email);
      }
      window.history.replaceState({}, document.title);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    void loadUser();
    loadPasskeys();
    loadTotpStatus();
    if (linkToken && linkType && linkEmail) {
      setLinkModalOpen(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [linkToken]);

  function findOAuth(provider: string) {
    return user?.oauth2s?.find((oauth) => oauth.provider === provider);
  }

  function doLink(code?: string) {
    const params: any = { token: linkToken };
    if (code) params.code = code;
    void api
      .post('api/user/oauth2', params)
      .then((resp) => {
        if (resp?.status) {
          const statusCode: number = resp.status.code;
          if (statusCode === StatusCode.OK) {
            void loadUser(true);
            setLinkModalOpen(false);
          } else if (
            statusCode === StatusCode.TOTP_REQUIRED ||
            statusCode === StatusCode.TOTP_INVALID ||
            statusCode === StatusCode.TOTP_TOO_MANY_ATTEMPTS
          ) {
            notifyTotpCodeError(resp);
          } else {
            notice(resp.status.message);
            setLinkModalOpen(false);
          }
        } else {
          notice('Link failed.');
          setLinkModalOpen(false);
        }
      })
      .catch((error) => {
        notice(String(error));
        setLinkModalOpen(false);
      });
  }

  function onUnlink(id: number) {
    void api
      .delete(`api/user/oauth2/${id}`)
      .then((resp) => {
        if (resp?.status) {
          if (resp.status.code === StatusCode.OK) {
            void loadUser(true);
          } else {
            notice(resp.status.message);
          }
        } else {
          notice('Unlink failed.');
        }
      })
      .catch((error) => notice(String(error)));
  }

  function loadPasskeys() {
    void webauthnList()
      .then((resp) => {
        if (resp?.status?.code === StatusCode.OK) {
          setPasskeys(resp.data ?? []);
        }
        setPasskeysLoaded(true);
      })
      .catch((error) => {
        setPasskeysLoaded(true);
        console.warn('load passkeys fail', error);
      });
  }

  async function onAddPasskey() {
    if (addingPasskey) return;
    setAddingPasskey(true);
    try {
      const nick = passkeyNick.trim() ? passkeyNick.trim() : 'Passkey';
      const resp = await webauthnRegister(nick, totpEnabled ? passkeyTotp : undefined);
      if (
        resp?.status?.code === StatusCode.TOTP_REQUIRED ||
        resp?.status?.code === StatusCode.TOTP_INVALID ||
        resp?.status?.code === StatusCode.TOTP_TOO_MANY_ATTEMPTS
      ) {
        notifyTotpCodeError(resp);
        return;
      }
      if (resp?.status?.code === StatusCode.OK) {
        setAddPasskeyOpen(false);
        notice(t('ProfilePage.PasskeyAddedMessage'));
        loadPasskeys();
      } else {
        notifyPasskeyError();
      }
    } catch (e) {
      if (!isWebAuthnAborted(e)) {
        console.warn('add passkey fail', e);
        notifyPasskeyError();
      }
    } finally {
      setAddingPasskey(false);
    }
  }

  function onRemovePasskey(id: number) {
    void webauthnRemove(id)
      .then((resp) => {
        if (resp?.status?.code === StatusCode.OK) {
          loadPasskeys();
        } else {
          notice(resp?.status?.message);
        }
      })
      .catch((error) => notice(String(error)));
  }

  function notifyPasskeyError() {
    notice(t('ProfilePage.PasskeyErrorMessage'), 'danger');
  }

  function loadTotpStatus() {
    void api
      .get('api/user/totp')
      .then((resp) => {
        if (resp?.status?.code === StatusCode.OK) {
          setTotpEnabled(!!resp.data?.enabled);
          setTotpRecoveryRemaining(resp.data?.recoveryCodesRemaining ?? 0);
        }
      })
      .catch((error) => console.warn('load totp status fail', error));
  }

  function startTotpSetup() {
    setTotpBusy(true);
    void api
      .post('api/user/totp/setup', { password: totpPassword })
      .then((resp) => {
        setTotpBusy(false);
        if (resp?.status?.code === StatusCode.PASSWORD_INCORRECT) {
          notice(t('ProfilePage.TotpPasswordIncorrect'), 'danger');
          return;
        }
        if (resp?.status?.code !== StatusCode.OK || !resp.data) {
          notice(resp?.status?.message);
          setPasswordModalOpen(false);
          return;
        }
        setPasswordModalOpen(false);
        setTotpSecret(resp.data.secret);
        QRCode.toDataURL(resp.data.uri, { margin: 1, width: 220 })
          .then((url) => {
            setTotpQr(url);
            setSetupModalOpen(true);
          })
          .catch((err) => {
            console.warn('qr render fail', err);
            setTotpQr(null);
            setSetupModalOpen(true);
          });
      })
      .catch((error) => {
        setTotpBusy(false);
        notice(String(error));
      });
  }

  function enableTotp() {
    setTotpBusy(true);
    void api
      .post('api/user/totp/enable', { code: enableCode })
      .then((resp) => {
        setTotpBusy(false);
        if (resp?.status?.code === StatusCode.OK) {
          setTotpEnabled(true);
          setTotpSecret(null);
          setTotpQr(null);
          adoptRotatedTokens(resp.data?.tokens);
          setSetupModalOpen(false);
          notice(t('ProfilePage.TotpEnabledMessage'));
          showRecoveryCodes(resp.data?.recoveryCodes);
        } else {
          notifyTotpCodeError(resp);
        }
      })
      .catch((error) => {
        setTotpBusy(false);
        notice(String(error));
      });
  }

  function regenerateRecoveryCodes() {
    setTotpBusy(true);
    void api
      .post('api/user/totp/recoveryCodes', { code: regenCode })
      .then((resp) => {
        setTotpBusy(false);
        if (resp?.status?.code === StatusCode.OK) {
          setRegenModalOpen(false);
          showRecoveryCodes(resp.data?.recoveryCodes);
        } else {
          notifyTotpCodeError(resp);
        }
      })
      .catch((error) => {
        setTotpBusy(false);
        notice(String(error));
      });
  }

  function adoptRotatedTokens(tokens: any) {
    if (tokens?.accessToken && tokens?.refreshToken) {
      const current = getAccount();
      if (current) {
        setAccount({
          ...current,
          accessToken: tokens.accessToken,
          refreshToken: tokens.refreshToken,
        });
      }
    }
  }

  function showRecoveryCodes(codes: string[] | null | undefined) {
    if (!codes?.length) {
      loadTotpStatus();
      return;
    }
    setRecoveryCodes(codes);
    setTotpRecoveryRemaining(codes.length);
  }

  function copyRecoveryCodes() {
    navigator.clipboard
      ?.writeText((recoveryCodes ?? []).join('\n'))
      .then(
        () => notice(t('ProfilePage.TotpRecoveryCopied')),
        () => {},
      );
  }

  function disableTotp() {
    setTotpBusy(true);
    void api
      .post('api/user/totp/disable', { code: disableCode })
      .then((resp) => {
        setTotpBusy(false);
        if (resp?.status?.code === StatusCode.OK) {
          setTotpEnabled(false);
          setTotpRecoveryRemaining(0);
          adoptRotatedTokens(resp.data?.tokens);
          setDisableModalOpen(false);
          notice(t('ProfilePage.TotpDisabledMessage'));
        } else {
          notifyTotpCodeError(resp);
        }
      })
      .catch((error) => {
        setTotpBusy(false);
        notice(String(error));
      });
  }

  function notifyTotpCodeError(resp: any) {
    const key =
      resp?.status?.code === StatusCode.TOTP_INVALID
        ? 'ProfilePage.TotpInvalidMessage'
        : resp?.status?.code === StatusCode.TOTP_TOO_MANY_ATTEMPTS
          ? 'ProfilePage.TotpLockedMessage'
          : resp?.status?.code === StatusCode.TOTP_REQUIRED
            ? 'ProfilePage.TotpCodeRequired'
            : null;
    if (key) {
      notice(t(key), 'danger');
    } else {
      notice(resp?.status?.message);
    }
  }

  return (
    <div className="content profile-page">
      <h1 className="page-heading">{t('ProfilePage.Title')}</h1>
      <h2 className="mb-4 mt-6">{t('ProfilePage.PersonalInformation')}</h2>
      {user && (
        <ProfileCard>
          <ProfileRow label={t('ProfilePage.Nickname')} value={user.name} />
          <ProfileRow label={t('ProfilePage.Username')} value={user.username} />
          <ProfileRow
            label={t('ProfilePage.Email')}
            value={user.email}
            valueClassName="wrap-anywhere"
          />
          <ProfileRow label={t('ProfilePage.Password')} value="********" />
        </ProfileCard>
      )}

      <h2 className="mb-4">{t('ProfilePage.LinkedAccounts')}</h2>
      {user && (
        <ProfileCard>
          {providers.map((provider) => {
            const oauth = findOAuth(provider);
            return (
              <ProfileRow
                action={
                  oauth ? (
                    <a className="col-action" onClick={() => setUnlinking(oauth.id)}>
                      {t('ProfilePage.Unlink')}
                    </a>
                  ) : (
                    <a className="col-action" onClick={() => getSignInUrl(provider)}>
                      {t('ProfilePage.Link')}
                    </a>
                  )
                }
                key={provider}
                label={
                  <>
                    <svg className="oauth-icon" viewBox="0 0 16 16">
                      <use href={`assets/${provider}.svg#icon`} />
                    </svg>
                    {tokenTypes.get(provider)}
                  </>
                }
                labelClassName="flex w-28 shrink-0 items-center gap-2 text-sm"
                value={oauth?.email ?? t('ProfilePage.NotLinked')}
              />
            );
          })}
        </ProfileCard>
      )}

      <h2 className="mb-4">{t('ProfilePage.TwoFactor')}</h2>
      <ProfileCard>
        <ProfileRow
          action={
            !totpEnabled ? (
              <a
                className="col-action"
                onClick={() => {
                  setTotpPassword('');
                  setPasswordModalOpen(true);
                }}
              >
                {t('ProfilePage.TotpEnable')}
              </a>
            ) : (
              <a
                className="col-action"
                onClick={() => {
                  setDisableCode('');
                  setDisableModalOpen(true);
                }}
              >
                {t('ProfilePage.TotpDisable')}
              </a>
            )
          }
          label={t('ProfilePage.Totp')}
          value={t(totpEnabled ? 'ProfilePage.TotpOn' : 'ProfilePage.TotpOff')}
        />
        {totpEnabled && (
          <ProfileRow
            action={
              <a
                className="col-action"
                onClick={() => {
                  setRegenCode('');
                  setRegenModalOpen(true);
                }}
              >
                {t('ProfilePage.TotpRecoveryRegenerate')}
              </a>
            }
            label={t('ProfilePage.TotpRecovery')}
            value={t('ProfilePage.TotpRecoveryRemaining', { count: totpRecoveryRemaining })}
          />
        )}
        <p className="text-xs text-muted-foreground">{t('ProfilePage.TotpTip')}</p>
      </ProfileCard>

      <h2 className="mb-4">{t('ProfilePage.Passkeys')}</h2>
      <ProfileCard>
        {passkeysLoaded && passkeys.length === 0 && (
          <div className="text-sm text-muted-foreground">{t('ProfilePage.NoPasskeys')}</div>
        )}
        {passkeys.map((passkey) => (
          <ProfileRow
            action={
              <a className="col-action" onClick={() => setRemovingPasskey(passkey)}>
                {t('ProfilePage.RemovePasskey')}
              </a>
            }
            key={passkey.id}
            label={passkey.nick}
            value={passkey.credentialId}
          />
        ))}
        {webAuthnSupported && (
          <div>
            <ActionButton
              variant="primary" size="sm" disabled={addingPasskey}
              onClick={() => {
                setPasskeyNick('');
                setPasskeyTotp('');
                setAddPasskeyOpen(true);
              }}
            >
              {t('ProfilePage.AddPasskey')}
            </ActionButton>
          </div>
        )}
      </ProfileCard>

      {/* 恢复码（唯一一次明文展示） */}
      <AppDialog open={!!recoveryCodes} onClose={() => {}} title={t('ProfilePage.TotpRecovery')}>
        <div className="grid">
          <p className="mb-4 ms-1 text-error-strong">{t('ProfilePage.TotpRecoveryWarning')}</p>
          <pre className="bg-secondary rounded-md p-4 mb-4 select-all">
            {recoveryCodes?.join('\n')}
          </pre>
          <ActionButton variant="outline-primary" size="sm" className="mb-2" onClick={copyRecoveryCodes}>
            {t('ProfilePage.TotpRecoveryCopy')}
          </ActionButton>
          <ActionButton
            variant="primary" size="sm"
            onClick={() => {
              setRecoveryCodes(null);
              loadTotpStatus();
            }}
          >
            {t('ProfilePage.TotpRecoverySaved')}
          </ActionButton>
        </div>
      </AppDialog>

      {/* 重新生成恢复码 */}
      <AppDialog open={regenModalOpen} onClose={() => setRegenModalOpen(false)} title={t('ProfilePage.TotpRecoveryRegenerate')}>
        <div className="grid">
          <p className="mb-4 ms-1">{t('ProfilePage.TotpRecoveryRegenerateTip')}</p>
          <input
            type="text"
            className="field field-compact mb-4"
            autoComplete="one-time-code"
            maxLength={11}
            placeholder={t('ProfilePage.TotpCode')}
            value={regenCode}
            onChange={(e) => setRegenCode(e.target.value)}
          />
          <ActionButton variant="primary" size="sm" disabled={totpBusy} onClick={regenerateRecoveryCodes}>
            {t('Common.OK')}
          </ActionButton>
        </div>
      </AppDialog>

      {/* 启用 TOTP：输入密码 */}
      <AppDialog open={passwordModalOpen} onClose={() => setPasswordModalOpen(false)} title={t('ProfilePage.TotpEnable')}>
        <div className="grid">
          <p className="mb-4 ms-1">{t('ProfilePage.TotpPasswordTip')}</p>
          <input
            type="password"
            className="field field-compact mb-4"
            autoComplete="current-password"
            placeholder={t('ProfilePage.Password')}
            value={totpPassword}
            onChange={(e) => setTotpPassword(e.target.value)}
          />
          <ActionButton variant="primary" size="sm" disabled={totpBusy} onClick={startTotpSetup}>
            {t('Common.OK')}
          </ActionButton>
        </div>
      </AppDialog>

      {/* 启用 TOTP：扫码验证 */}
      <AppDialog open={setupModalOpen} onClose={() => setSetupModalOpen(false)} title={t('ProfilePage.TotpEnable')}>
        <div className="grid text-center">
          <p className="mb-2 fine-print">{t('ProfilePage.TotpScanTip')}</p>
          {totpQr && <img src={totpQr} alt="TOTP QR" className="mx-auto mb-2" style={{ maxWidth: 220 }} />}
          <p className="mb-1 fine-print text-subdued">{t('ProfilePage.TotpSecret')}</p>
          <p className="mb-4 font-mono select-all wrap-anywhere">{totpSecret}</p>
          <label htmlFor="totp-enable-code" className="field-label fine-print text-start">
            {t('ProfilePage.TotpCode')}
          </label>
          <input
            type="text"
            className="field field-compact mb-4"
            id="totp-enable-code"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            value={enableCode}
            onChange={(e) => setEnableCode(e.target.value)}
          />
          <ActionButton variant="primary" size="sm" disabled={totpBusy} onClick={enableTotp}>
            {t('Common.OK')}
          </ActionButton>
        </div>
      </AppDialog>

      {/* 关闭 TOTP */}
      <AppDialog open={disableModalOpen} onClose={() => setDisableModalOpen(false)} title={t('ProfilePage.TotpDisable')}>
        <div className="grid">
          <p className="mb-4 ms-1">{t('ProfilePage.TotpDisableTip')}</p>
          <input
            type="text"
            className="field field-compact mb-4"
            autoComplete="one-time-code"
            maxLength={11}
            placeholder={t('ProfilePage.TotpCode')}
            value={disableCode}
            onChange={(e) => setDisableCode(e.target.value)}
          />
          <ActionButton variant="danger" size="sm" disabled={totpBusy} onClick={disableTotp}>
            {t('Common.OK')}
          </ActionButton>
        </div>
      </AppDialog>

      {/* 添加 passkey */}
      <AppDialog open={addPasskeyOpen} onClose={() => setAddPasskeyOpen(false)} title={t('ProfilePage.AddPasskey')}>
        <form>
          <div className="grid">
            <label htmlFor="passkey-nick" className="field-label fine-print">
              {t('ProfilePage.PasskeyNick')}
            </label>
            <input
              type="text"
              className="field field-compact mb-4"
              id="passkey-nick"
              maxLength={32}
              value={passkeyNick}
              onChange={(e) => setPasskeyNick(e.target.value)}
            />
            <div hidden={!totpEnabled}>
              <label htmlFor="passkey-totp" className="field-label fine-print">
                {t('ProfilePage.TotpCode')}
              </label>
              <input
                type="text"
                className="field field-compact mb-4 w-full"
                id="passkey-totp"
                autoComplete="one-time-code"
                maxLength={11}
                value={passkeyTotp}
                onChange={(e) => setPasskeyTotp(e.target.value)}
              />
            </div>
            <ActionButton
              type="button"
              variant="primary" size="sm" disabled={addingPasskey}
              onClick={() => void onAddPasskey()}
            >
              {t('Common.OK')}
            </ActionButton>
          </div>
        </form>
      </AppDialog>

      {/* 移除 passkey */}
      <AppDialog open={!!removingPasskey} onClose={() => setRemovingPasskey(null)} title={t('ProfilePage.RemovePasskey')}>
        <form>
          <div className="grid">
            <p className="mb-4 ms-1">{t('ProfilePage.RemovePasskeyTip')}</p>
            <ActionButton
              type="button"
              variant="danger" size="sm"
              onClick={() => {
                if (removingPasskey) onRemovePasskey(removingPasskey.id);
                setRemovingPasskey(null);
              }}
            >
              {t('Common.OK')}
            </ActionButton>
          </div>
        </form>
      </AppDialog>

      {/* 解绑 OAuth */}
      <AppDialog open={unlinking !== null} onClose={() => setUnlinking(null)} title={t('ProfilePage.Unlink')}>
        <form>
          <div className="grid">
            <p className="mb-4 ms-1">{t('ProfilePage.UnlinkTip')}</p>
            <ActionButton
              type="button"
              variant="danger" size="sm"
              onClick={() => {
                if (unlinking !== null) onUnlink(unlinking);
                setUnlinking(null);
              }}
            >
              {t('Common.OK')}
            </ActionButton>
          </div>
        </form>
      </AppDialog>

      {/* OAuth 绑定（回调进入） */}
      <AppDialog open={linkModalOpen} onClose={() => setLinkModalOpen(false)} title={t('ProfilePage.Link')}>
        <form>
          <div className="grid">
            <p
              className="mb-4 ms-1"
              dangerouslySetInnerHTML={{
                __html: t('ProfilePage.LinkTip', {
                  type: linkType ? tokenTypes.get(linkType) : '',
                  email: linkEmail,
                }),
              }}
            />
            <div hidden={!totpEnabled}>
              <label htmlFor="link-totp" className="field-label fine-print">
                {t('ProfilePage.TotpCode')}
              </label>
              <input
                type="text"
                className="field field-compact mb-4 w-full"
                id="link-totp"
                autoComplete="one-time-code"
                maxLength={11}
                value={linkTotpCode}
                onChange={(e) => setLinkTotpCode(e.target.value)}
              />
            </div>
            <ActionButton
              type="button"
              variant="primary" size="sm"
              onClick={() => doLink(totpEnabled ? linkTotpCode : undefined)}
            >
              {t('Common.OK')}
            </ActionButton>
          </div>
        </form>
      </AppDialog>
    </div>
  );
}
