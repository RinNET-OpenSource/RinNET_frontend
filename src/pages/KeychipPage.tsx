import { ActionButton, DismissButton } from '@/components/shared/Actions';
import { Clipboard, Eye, EyeOff, Info, SquarePlus, TriangleAlert } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { SHA256, enc } from 'crypto-js';
import { AppDialog } from '@/components/shared/AppDialog';
import { api } from '@/lib/api/client';
import { notice } from '@/lib/message';
import { StatusCode } from '@/lib/models';
import './KeychipPage.css';

const GAME_VERSION_PATTERN = /^[0-9]+\.[0-9]{2}\.[0-9]{2}$/;
const KEYCHIP_ID_PATTERN = /^A39E-01[A-Z][0-9]{8}$/;

/** 等价旧版 KeychipId（SHA256 → 4 位 ext 校验值） */
export class KeychipId {
  shortValue: string;
  extValue: string;

  constructor(shortValue: string) {
    this.shortValue = shortValue;
    this.extValue = genExtValue(shortValue);
  }

  get fullValue(): string {
    return this.shortValue.substring(0, 4) + '-' + this.shortValue.substring(4, 11) + this.extValue;
  }
}

interface UiKeychip {
  id: number;
  keychipId: KeychipId;
  placeName: string;
  whiteListed: boolean;
  user: { id: number; name: string };
  gameVersions?: KeychipGameVersion[];
}

type GameVersionSource = 'MANUAL' | 'OBSERVED' | 'DEFAULT';

interface GameVersionPair {
  romVersion: string;
  dataVersion: string;
}

interface NullableGameVersionPair {
  romVersion: string | null;
  dataVersion: string | null;
}

interface KeychipGameVersion {
  game: 'CHUSAN' | 'ONGEKI';
  observed: NullableGameVersionPair;
  manual: NullableGameVersionPair;
  effective: GameVersionPair;
  source: { romVersion: GameVersionSource; dataVersion: GameVersionSource };
}

function genExtValue(shortValue: string): string {
  const hashOutput = SHA256(shortValue);
  const hashHex = hashOutput.toString(enc.Hex);
  const hashBigInt = BigInt('0x' + hashHex);
  const modResult = hashBigInt % BigInt(10000);
  return modResult.toString().padStart(4, '0');
}

function checkKeychipIdValid(value: string): boolean {
  if (!KEYCHIP_ID_PATTERN.test(value)) return false;
  const shortValue = value.substring(0, 4) + value.substring(5, 12);
  return value.substring(12) === genExtValue(shortValue);
}

function displayValue(shortValue: string, extValue: string, hidden: boolean): string {
  if (hidden) {
    return shortValue.substring(0, 4) + '-' + shortValue.substring(4, 6) + '*********';
  }
  return shortValue.substring(0, 4) + '-' + shortValue.substring(4, 11) + extValue;
}

/** 等价旧版 keychip.component */
export function KeychipPage() {
  const { t } = useTranslation();
  const [keychips, setKeychips] = useState<UiKeychip[]>([]);
  const [keychipLoaded, setKeychipLoaded] = useState(false);
  const [trustKeychips, setTrustKeychips] = useState<UiKeychip[]>([]);
  const [trustKeychipLoaded, setTrustKeychipLoaded] = useState(false);
  const [hiddenMap, setHiddenMap] = useState<Record<string, boolean>>({});

  const [trustIdInput, setTrustIdInput] = useState('');
  const [trustModalOpen, setTrustModalOpen] = useState(false);
  const [renaming, setRenaming] = useState<UiKeychip | null>(null);
  const [renameInput, setRenameInput] = useState('');
  const [removing, setRemoving] = useState<UiKeychip | null>(null);
  const [untrusting, setUntrusting] = useState<UiKeychip | null>(null);

  const [editor, setEditor] = useState<{ keychip: UiKeychip; version: KeychipGameVersion } | null>(null);
  const [romVersion, setRomVersion] = useState('');
  const [dataVersion, setDataVersion] = useState('');
  const [versionTouched, setVersionTouched] = useState(false);
  const [mutationPending, setMutationPending] = useState(false);
  const [restoreConfirmationPending, setRestoreConfirmationPending] = useState(false);

  function mapKeychip(keychip: any): UiKeychip {
    return { ...keychip, keychipId: new KeychipId(keychip.keychipId) };
  }

  useEffect(() => {
    void api
      .get('api/user/keychip')
      .then((resp) => {
        if (resp?.status) {
          if (resp.status.code === StatusCode.OK && resp.data) {
            setKeychips(resp.data.map(mapKeychip));
          } else {
            notice(resp.status.message);
          }
        } else {
          notice('Load keychips failed.');
        }
        setKeychipLoaded(true);
      })
      .catch((error) => notice(String(error)));

    void api
      .get('api/user/keychip/trustKeychip')
      .then((resp) => {
        if (resp?.status) {
          if (resp.status.code === StatusCode.OK && resp.data) {
            setTrustKeychips(resp.data.map((d: any) => mapKeychip(d.keychip)));
          } else {
            notice(resp.status.message);
          }
        } else {
          notice('Load keychips failed.');
        }
        setTrustKeychipLoaded(true);
      })
      .catch((error) => notice(String(error)));
  }, []);

  function genKeychip() {
    void api
      .post('api/user/genKeychip')
      .then((resp) => {
        if (resp?.status) {
          if (resp.status.code === StatusCode.OK) {
            setKeychips((list) => [...list, mapKeychip(resp.data)]);
          } else {
            notice(resp.status.message);
          }
        } else {
          notice('Gen keychip failed.');
        }
      })
      .catch((error) => notice(String(error)));
  }

  function onTrustKeychipSubmit() {
    if (!checkKeychipIdValid(trustIdInput)) return;
    const keychipId = trustIdInput.substring(0, 4) + trustIdInput.substring(5, 12);
    void api
      .post('api/user/keychip/trustKeychip', { keychipId })
      .then((resp) => {
        if (resp?.status) {
          if (resp.status.code === StatusCode.OK) {
            setTrustKeychips((list) => [...list, mapKeychip(resp.data.keychip)]);
            setTrustIdInput('');
          } else {
            notice(resp.status.message);
          }
        } else {
          notice('Trust keychip failed.');
        }
      })
      .catch((error) => notice(String(error)));
    setTrustModalOpen(false);
  }

  function onRenameSubmit() {
    if (!renaming || !renameInput || renameInput.length > 20) return;
    const body = { keychipId: renaming.keychipId.shortValue, placeName: renameInput };
    void api
      .post('api/user/modifyKeychip', body)
      .then((resp) => {
        if (resp?.status) {
          if (resp.status.code === StatusCode.OK) {
            setKeychips((list) =>
              list.map((k) => (k.id === renaming.id ? { ...k, placeName: renameInput } : k)),
            );
            notice('Modify place name success.', 'success');
          } else {
            notice(resp.status.message);
          }
        } else {
          notice('Modify place name failed.', 'danger');
        }
      })
      .catch((error) => notice(String(error)));
    setRenaming(null);
  }

  function onRemoveKeychip(keychip: UiKeychip) {
    void api
      .delete('api/user/keychip/' + keychip.id)
      .then((resp) => {
        if (resp?.status) {
          if (resp.status.code === StatusCode.OK) {
            setKeychips((list) => list.filter((k) => k !== keychip));
          } else {
            notice(resp.status.message);
          }
        } else {
          notice('Remove keychip failed.');
        }
      })
      .catch((error) => notice(String(error)));
    setRemoving(null);
  }

  function onUntrustKeychip(keychip: UiKeychip) {
    const body = { keychipId: keychip.keychipId.shortValue };
    void api
      .delete('api/user/keychip/trustKeychip', undefined, body)
      .then((resp) => {
        if (resp?.status) {
          if (resp.status.code === StatusCode.OK) {
            setTrustKeychips((list) => list.filter((k) => k !== keychip));
          } else {
            notice(resp.status.message);
          }
        } else {
          notice('Untrust keychip failed.');
        }
      })
      .catch((error) => notice(String(error)));
    setUntrusting(null);
  }

  function openGameVersionEditor(keychip: UiKeychip, version: KeychipGameVersion) {
    const pair =
      version.manual.romVersion !== null && version.manual.dataVersion !== null
        ? version.manual
        : version.effective;
    const safePair = pair as GameVersionPair;
    setRomVersion(safePair.romVersion);
    setDataVersion(safePair.dataVersion);
    setVersionTouched(false);
    setRestoreConfirmationPending(false);
    setEditor({ keychip, version });
  }

  function gameVersionPath(ed: { keychip: UiKeychip; version: KeychipGameVersion }): string {
    const keychipId = encodeURIComponent(ed.keychip.keychipId.shortValue);
    return `api/user/keychip/${keychipId}/game-version/${ed.version.game.toUpperCase()}`;
  }

  function saveGameVersion() {
    if (!editor || mutationPending) return;
    if (!GAME_VERSION_PATTERN.test(romVersion) || !GAME_VERSION_PATTERN.test(dataVersion)) {
      setVersionTouched(true);
      return;
    }
    setMutationPending(true);
    void api
      .put(gameVersionPath(editor), { romVersion, dataVersion })
      .then((resp) => handleMutationResponse(resp, 'KeychipPage.GameVersions.SaveSuccess', 'KeychipPage.GameVersions.SaveFailed'))
      .catch(() => handleMutationError('KeychipPage.GameVersions.SaveFailed'));
  }

  function requestClearGameVersion() {
    if (mutationPending) return;
    if (!restoreConfirmationPending) {
      setRestoreConfirmationPending(true);
      return;
    }
    setMutationPending(true);
    void api
      .delete(gameVersionPath(editor!))
      .then((resp) => handleMutationResponse(resp, 'KeychipPage.GameVersions.RestoreSuccess', 'KeychipPage.GameVersions.RestoreFailed'))
      .catch(() => handleMutationError('KeychipPage.GameVersions.RestoreFailed'));
  }

  function handleMutationResponse(resp: any, successKey: string, failureKey: string) {
    setMutationPending(false);
    const ed = editor;
    if (
      ed &&
      resp?.status?.code === StatusCode.OK &&
      resp.data &&
      resp.data.game === ed.version.game &&
      GAME_VERSION_PATTERN.test(resp.data.effective?.romVersion ?? '')
    ) {
      setKeychips((list) =>
        list.map((k) => {
          if (k !== ed.keychip || !k.gameVersions) return k;
          return {
            ...k,
            gameVersions: k.gameVersions.map((v) => (v.game === resp.data.game ? resp.data : v)),
          };
        }),
      );
      notice(t(successKey), 'success');
      setEditor(null);
      return;
    }
    notice(t(failureKey), 'danger');
  }

  function handleMutationError(failureKey: string) {
    setMutationPending(false);
    notice(t(failureKey), 'danger');
  }

  function copyKeychip(keychip: UiKeychip) {
    const ok = () => notice('Value has been copied.', 'success');
    const fail = () => notice('Copying failed.', 'danger');
    if (navigator.clipboard) {
      navigator.clipboard.writeText(keychip.keychipId.fullValue).then(ok, fail);
    } else {
      fail();
    }
  }

  const idDisplay = (keychip: UiKeychip) =>
    displayValue(keychip.keychipId.shortValue, keychip.keychipId.extValue, hiddenMap[keychip.id] ?? true);
  const toggleHidden = (keychip: UiKeychip) =>
    setHiddenMap((s) => ({ ...s, [keychip.id]: !(s[keychip.id] ?? true) }));

  const eyeControls = (keychip: UiKeychip) => (
    <>
      <div className="ms-2 p-0 select-none cursor-pointer flex items-center" onClick={() => toggleHidden(keychip)}>
        {hiddenMap[keychip.id] ?? true ? <Eye size="1em" /> : <EyeOff size="1em" />}
      </div>
      <div className="ms-2 p-0 select-none cursor-pointer flex items-center" onClick={() => copyKeychip(keychip)}>
        <Clipboard size="1em" />
      </div>
    </>
  );

  const gameVersionPanel = (keychip: UiKeychip, version: KeychipGameVersion) => (
    <article className="game-version-panel" key={version.game}>
      <div className="game-version-heading">
        <strong>{t('KeychipPage.GameVersions.' + version.game)}</strong>
        <ActionButton
          type="button"
          size="sm" variant="outline-primary" className="game-version-edit"
          onClick={() => openGameVersionEditor(keychip, version)}
        >
          {t('KeychipPage.GameVersions.Edit')}
        </ActionButton>
      </div>
      <div className="game-version-effective-label game-version-label">
        {t('KeychipPage.GameVersions.Effective')}
      </div>
      <div className="game-version-values">
        <div className="game-version-row">
          <span className="game-version-label">{t('KeychipPage.GameVersions.ROM')}</span>
          <span className="game-version-value font-mono">{version.effective.romVersion}</span>
          {version.source.romVersion !== version.source.dataVersion && (
            <span className="game-version-source-per-value">
              {t(sourceKey(version.source.romVersion))}
            </span>
          )}
        </div>
        <div className="game-version-row">
          <span className="game-version-label">{t('KeychipPage.GameVersions.Data')}</span>
          <span className="game-version-value font-mono">{version.effective.dataVersion}</span>
          {version.source.romVersion !== version.source.dataVersion && (
            <span className="game-version-source-per-value">
              {t(sourceKey(version.source.dataVersion))}
            </span>
          )}
        </div>
      </div>
      {version.source.romVersion === version.source.dataVersion && (
        <div className="game-version-source-combined">
          <span className="game-version-label">{t('KeychipPage.GameVersions.Source')}</span>
          <span>{t(sourceKey(version.source.romVersion))}</span>
        </div>
      )}
    </article>
  );

  return (
    <div className="content">
      <h1 className="page-heading">{t('KeychipPage.Title')}</h1>
      <div className="callout callout-info">
        <h5>{t('KeychipPage.Lead')}</h5>
        <p dangerouslySetInnerHTML={{ __html: t('KeychipPage.LeadDesc') }} />
        <pre className="m-0" style={{ textWrap: 'inherit' }}>
          <code data-lang="ini">{'[keychip]\n  id=XXXX-XXXXXXXXXXX'}</code>
        </pre>
      </div>
      <div className="inline-row notice notice-danger" role="alert">
        <TriangleAlert size="1em" className="me-2" />
        <div>{t('KeychipPage.Warning2')}</div>
      </div>
      <div className="inline-row notice notice-info" role="alert">
        <Info size="1em" className="me-2" />
        <div>{t('KeychipPage.Warning1')}</div>
      </div>
      <h2 className="mb-4 mt-6">{t('KeychipPage.MyKeychips')}</h2>
      <div className="inline-row notice notice-warning" role="alert">
        <TriangleAlert size="1em" className="me-2" />
        <div>{t('KeychipPage.Warning3')}</div>
      </div>

      {keychipLoaded && (
        <div className="flow-row px-2 mb-4">
          {keychips.map((keychip) => (
            <div className="min-[62rem]:w-1/2 p-1" key={keychip.id}>
              <div className="panel">
                <div className="panel-header keychip-card-header">
                  <div className="keychip-card-title">
                    <span>
                      {keychip.id}
                      {t('Common.Colon')}
                      {keychip.placeName}
                    </span>
                  </div>
                  {keychip.whiteListed && (
                    <span className="tag tone-primary ms-2">{t('KeychipPage.Whitelisted')}</span>
                  )}
                  <div className="ms-auto">
                    <DismissButton onClick={() => setRemoving(keychip)} />
                  </div>
                </div>
                <div className="panel-body">
                  <div className="mb-2 font-bold">
                    {t('KeychipPage.KeychipId')}
                    {t('Common.Colon')}
                  </div>
                  <div className="inline-row mb-2">
                    <div className="font-mono">{idDisplay(keychip)}</div>
                    {eyeControls(keychip)}
                  </div>
                  <div>
                    <a
                      className="text-primary cursor-pointer"
                      onClick={() => {
                        setRenameInput(keychip.placeName);
                        setRenaming(keychip);
                      }}
                    >
                      {t('KeychipPage.Rename')}
                    </a>
                  </div>
                  {!!keychip.gameVersions?.length && (
                    <section className="game-versions mt-4" aria-label={t('KeychipPage.GameVersions.title')}>
                      <h3 className="game-versions-title">{t('KeychipPage.GameVersions.title')}</h3>
                      <div className="game-version-grid">
                        {keychip.gameVersions.map((version) => gameVersionPanel(keychip, version))}
                      </div>
                    </section>
                  )}
                </div>
              </div>
            </div>
          ))}
          <div className="min-w-0 flex-1 p-1">
            <div className="panel h-full interactive-panel" onClick={genKeychip}>
              <div className="panel-body flex justify-center items-center text-2xl text-subdued select-none">
                <SquarePlus size="1em" className="me-2" />
                <div>{t('KeychipPage.Generate')}</div>
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="callout callout-info">
        <h5>{t('KeychipPage.WhitelistTipHeader')}</h5>
        <p className="m-0" dangerouslySetInnerHTML={{ __html: t('KeychipPage.WhitelistTipContent') }} />
      </div>
      <h2 className="mb-4 mt-6">{t('KeychipPage.TrustedKeychips')}</h2>
      <div className="inline-row notice notice-warning" role="alert">
        <TriangleAlert size="1em" className="me-2" />
        <div>{t('KeychipPage.Warning4')}</div>
      </div>

      {trustKeychipLoaded && (
        <div className="flow-row px-2 mb-4">
          {trustKeychips.map((keychip) => (
            <div className="min-[62rem]:w-1/2 p-1" key={keychip.id}>
              <div className="panel trusted-keychip-card">
                <div className="panel-header keychip-card-header">
                  <div className="keychip-card-title">
                    {keychip.id}
                    {t('Common.Colon')}
                    {keychip.placeName}
                  </div>
                  <div className="ms-auto">
                    <DismissButton onClick={() => setUntrusting(keychip)} />
                  </div>
                </div>
                <div className="panel-body">
                  <div className="mb-2 font-bold">
                    {t('KeychipPage.KeychipId')}
                    {t('Common.Colon')}
                  </div>
                  <div className="mb-4 inline-row">
                    <div className="font-mono align-middle">{idDisplay(keychip)}</div>
                    {eyeControls(keychip)}
                  </div>
                  <div className="mb-2 font-bold">
                    {t('KeychipPage.Owner')}
                    {t('Common.Colon')}
                  </div>
                  <div className="inline-row">
                    <div className="font-mono align-middle">{keychip.user.name}</div>
                  </div>
                </div>
              </div>
            </div>
          ))}
          <div className="min-w-0 flex-1 p-1">
            <div className="panel h-full interactive-panel" onClick={() => setTrustModalOpen(true)}>
              <div className="panel-body flex justify-center items-center text-2xl text-subdued select-none">
                <SquarePlus size="1em" className="me-2" />
                <div>{t('KeychipPage.AddToTrust')}</div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 移除机台 */}
      <AppDialog open={!!removing} onClose={() => setRemoving(null)} title={t('KeychipPage.Remove')}>
        <form>
          <div className="grid">
            <p className="mb-4 ms-1">{t('KeychipPage.RemoveMessage')}</p>
            <ActionButton type="button" variant="danger" size="sm" onClick={() => removing && onRemoveKeychip(removing)}>
              {t('Common.OK')}
            </ActionButton>
          </div>
        </form>
      </AppDialog>

      {/* 重命名 */}
      <AppDialog open={!!renaming} onClose={() => setRenaming(null)} title={t('KeychipPage.Rename')}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onRenameSubmit();
          }}
        >
          <div className="grid">
            <input
              type="text"
              className="field mb-4"
              placeholder="机台名"
              value={renameInput}
              onChange={(e) => setRenameInput(e.target.value)}
            />
            <ActionButton type="submit" variant="primary" size="sm">
              {t('Common.OK')}
            </ActionButton>
          </div>
        </form>
      </AppDialog>

      {/* 取消信任 */}
      <AppDialog open={!!untrusting} onClose={() => setUntrusting(null)} title={t('KeychipPage.Untrust')}>
        <form>
          <div className="grid">
            <p className="mb-4 ms-1">{t('KeychipPage.UntrustMessage')}</p>
            <ActionButton type="button" variant="danger" size="sm" onClick={() => untrusting && onUntrustKeychip(untrusting)}>
              {t('Common.OK')}
            </ActionButton>
          </div>
        </form>
      </AppDialog>

      {/* 添加信任机台 */}
      <AppDialog open={trustModalOpen} onClose={() => setTrustModalOpen(false)} title={t('KeychipPage.AddToTrust')}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onTrustKeychipSubmit();
          }}
        >
          <div className="grid">
            <input
              type="text"
              className="field mb-4"
              placeholder="KeychipId"
              value={trustIdInput}
              onChange={(e) => setTrustIdInput(e.target.value)}
            />
            <ActionButton type="submit" variant="primary" size="sm" disabled={!checkKeychipIdValid(trustIdInput)}>
              {t('Common.OK')}
            </ActionButton>
          </div>
        </form>
      </AppDialog>

      {/* 游戏版本编辑器 */}
      <AppDialog open={!!editor} onClose={() => setEditor(null)}>
        {editor && (
          <div className="game-version-modal">
            <div className="dialog-heading">
              <h4 id="keychipGameVersionModalTitle" className="dialog-caption">
                {t('KeychipPage.GameVersions.' + editor.version.game)} · {t('KeychipPage.GameVersions.title')}
              </h4>
              <DismissButton type="button" aria-label="Close" onClick={() => setEditor(null)} />
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                saveGameVersion();
              }}
            >
              <div className="dialog-body">
                <section className="game-version-observed mb-6">
                  <h5>{t('KeychipPage.GameVersions.Observed')}</h5>
                  <div className="game-version-modal-grid">
                    <div>
                      <div className="game-version-label">{t('KeychipPage.GameVersions.ROM')}</div>
                      <div className="game-version-value observed-rom font-mono">
                        {editor.version.observed.romVersion ?? '—'}
                      </div>
                    </div>
                    <div>
                      <div className="game-version-label">{t('KeychipPage.GameVersions.Data')}</div>
                      <div className="game-version-value observed-data font-mono">
                        {editor.version.observed.dataVersion ?? '—'}
                      </div>
                    </div>
                  </div>
                </section>
                <section className="game-version-manual">
                  <h5>{t('KeychipPage.GameVersions.Manual')}</h5>
                  <div className="game-version-modal-grid">
                    <div>
                      <label className="field-label game-version-label" htmlFor="manualRomVersion">
                        {t('KeychipPage.GameVersions.ROM')}
                      </label>
                      <input
                        id="manualRomVersion"
                        className="field font-mono"
                        type="text"
                        required
                        autoComplete="off"
                        value={romVersion}
                        onChange={(e) => setRomVersion(e.target.value)}
                        onBlur={() => setVersionTouched(true)}
                      />
                      {versionTouched && !GAME_VERSION_PATTERN.test(romVersion) && (
                        <div id="manualRomVersionError" className="field-error block game-version-format-error" role="alert">
                          {t('KeychipPage.GameVersions.VersionFormat')}
                        </div>
                      )}
                    </div>
                    <div>
                      <label className="field-label game-version-label" htmlFor="manualDataVersion">
                        {t('KeychipPage.GameVersions.Data')}
                      </label>
                      <input
                        id="manualDataVersion"
                        className="field font-mono"
                        type="text"
                        required
                        autoComplete="off"
                        value={dataVersion}
                        onChange={(e) => setDataVersion(e.target.value)}
                        onBlur={() => setVersionTouched(true)}
                      />
                      {versionTouched && !GAME_VERSION_PATTERN.test(dataVersion) && (
                        <div id="manualDataVersionError" className="field-error block game-version-format-error" role="alert">
                          {t('KeychipPage.GameVersions.VersionFormat')}
                        </div>
                      )}
                    </div>
                  </div>
                </section>
              </div>
              <div className="dialog-actions game-version-actions">
                {editor.version.manual.romVersion !== null && editor.version.manual.dataVersion !== null && (
                  <ActionButton
                    type="button"
                    variant="danger" className="me-auto game-version-restore"
                    disabled={mutationPending}
                    onClick={requestClearGameVersion}
                  >
                    {t(
                      restoreConfirmationPending
                        ? 'KeychipPage.GameVersions.RestoreConfirm'
                        : 'KeychipPage.GameVersions.RestoreAutomatic',
                    )}
                  </ActionButton>
                )}
                <ActionButton type="button" variant="secondary" onClick={() => setEditor(null)}>
                  {t('KeychipPage.GameVersions.Cancel')}
                </ActionButton>
                <ActionButton type="submit" variant="primary" disabled={mutationPending}>
                  {t('KeychipPage.GameVersions.Save')}
                </ActionButton>
              </div>
            </form>
          </div>
        )}
      </AppDialog>
    </div>
  );
}

function sourceKey(source: GameVersionSource): string {
  switch (source) {
    case 'MANUAL':
      return 'KeychipPage.GameVersions.ManualSource';
    case 'OBSERVED':
      return 'KeychipPage.GameVersions.ObservedSource';
    default:
      return 'KeychipPage.GameVersions.DefaultSource';
  }
}
