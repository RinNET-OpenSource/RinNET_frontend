import { ActionButton, DismissButton } from '@/components/shared/Actions';
import { Eye, EyeOff, Info, SquarePen, SquarePlus, Trash, TriangleAlert } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppDialog } from '@/components/shared/AppDialog';
import { api } from '@/lib/api/client';
import { notice } from '@/lib/message';
import { StatusCode, type Card, type CardExternal } from '@/lib/models';
import { loadUser, userStore } from '@/lib/user';
import { useStore } from '@/lib/store';

/** 等价旧版 Luid：11001111000000000000 掩码 */
class Luid {
  full: string;
  hidden = true;
  static mask = '11001111000000000000';

  constructor(value: string) {
    this.full = value;
  }

  get displayValue(): string {
    if (this.hidden) return this.getMaskedValue();
    return this.full;
  }

  private getMaskedValue(): string {
    let result = '';
    for (let i = 0; i < Luid.mask.length; i++) {
      const char = Luid.mask.at(i);
      if (char === '0') result += '*';
      else if (char === '1') result += this.full.at(i);
      else result += char as string;
    }
    return result;
  }
}

type ModalState =
  | { kind: 'none' }
  | { kind: 'bind' }
  | { kind: 'unbind'; card: Card }
  | { kind: 'change'; card: Card }
  | { kind: 'addAlias'; card: Card }
  | { kind: 'removeAlias'; external: CardExternal };

/** 等价旧版 cards.component */
export function CardsPage() {
  const { t } = useTranslation();
  const user = useStore(userStore);
  const [loaded, setLoaded] = useState(false);
  const [luidsHidden, setLuidsHidden] = useState<Record<string, boolean>>({});
  const [modal, setModal] = useState<ModalState>({ kind: 'none' });
  const [accessCode, setAccessCode] = useState('');

  useEffect(() => {
    void loadUser().then(() => setLoaded(true));
  }, []);

  const luids = useMemo(() => {
    const map = new Map<string, Luid>();
    user?.cards?.forEach((card) => {
      map.set(card.luid, new Luid(card.luid));
      card.cardExternalList?.forEach((cardExt) => {
        map.set(cardExt.luid, new Luid(cardExt.luid));
      });
    });
    // 掩码显隐状态由外部 Record 控制
    for (const l of map.values()) {
      l.hidden = luidsHidden[l.full] ?? true;
    }
    return map;
  }, [user, luidsHidden]);

  function toggleLuid(luid: Luid | undefined) {
    if (!luid) return;
    setLuidsHidden((s) => ({ ...s, [luid.full]: !luid.hidden }));
  }

  function reload() {
    void loadUser(true).then(() => setLoaded(true));
  }

  async function setDefault(card: Card) {
    try {
      const resp = await api.post('api/user/setDefaultCard', { extId: card.extId });
      if (resp?.status) {
        if (resp.status.code === StatusCode.OK) {
          reload();
          notice(t('CardsPage.SetDefaultSuccessMessage'), 'success');
        } else {
          notice(resp.status.message);
        }
      } else {
        notice('Set default card failed.');
      }
    } catch (error) {
      notice(String(error));
    }
  }

  async function onUnbindCard(card: Card) {
    try {
      const resp = await api.post('api/user/unbindCard/', { accessCode: card.luid });
      if (resp?.status) {
        if (resp.status.code === StatusCode.OK) reload();
        else notice(resp.status.message);
      } else notice('Unbind card failed.');
    } catch (error) {
      notice(String(error));
    }
    setModal({ kind: 'none' });
  }

  async function onRemoveExternal(external: CardExternal) {
    try {
      const resp = await api.delete('api/user/removeCardExternal', undefined, { accessCode: external.luid });
      if (resp?.status) {
        if (resp.status.code === StatusCode.OK) reload();
        else notice(resp.status.message);
      } else notice('Remove alias failed.');
    } catch (error) {
      notice(String(error));
    }
    setModal({ kind: 'none' });
  }

  async function onBindCard() {
    if (!accessCode) return;
    try {
      const resp = await api.post('api/user/bindCard/', { accessCode });
      if (resp?.status) {
        const statusCode: number = resp.status.code;
        if (statusCode === StatusCode.OK) {
          setAccessCode('');
          reload();
          notice(t('CardsPage.BindSuccessMessage'), 'success');
        } else if (statusCode === StatusCode.CARD_NOT_FOUND) {
          notice(t('CardsPage.CardNotFountMessage'), 'danger');
        } else if (statusCode === StatusCode.CARD_ALREADY_LINKED_BY_YOU) {
          notice(t('CardsPage.AlreadyBoundToSelfMessage'), 'warning');
        } else if (statusCode === StatusCode.CARD_ALREADY_LINKED_BY_OTHERS) {
          notice(t('CardsPage.AlreadyBoundToOthersMessage'), 'danger');
        } else {
          notice(resp.status.message);
        }
      } else notice('Bind card failed.');
    } catch (error) {
      notice(String(error));
    }
    setModal({ kind: 'none' });
  }

  async function onAddAccessCode(extId: number) {
    if (!accessCode) return;
    try {
      const resp = await api.post('api/user/addAccessCode/', { accessCode, extId });
      if (resp?.status) {
        const statusCode: number = resp.status.code;
        if (statusCode === StatusCode.OK) {
          setAccessCode('');
          reload();
        } else if (statusCode === StatusCode.ADD_ACCESS_CODE_ERROR) {
          notice(t('CardsPage.AddAliasErrorMessage'), 'danger');
        } else {
          notice(resp.status.message);
        }
      } else notice('Add alias failed.');
    } catch (error) {
      notice(String(error));
    }
    setModal({ kind: 'none' });
  }

  async function onChangeAccessCode(extId: number) {
    if (!accessCode) return;
    try {
      const resp = await api.post('api/user/changeProfileAccessCode/', { accessCode, extId });
      if (resp?.status) {
        const statusCode: number = resp.status.code;
        if (statusCode === StatusCode.OK) {
          setAccessCode('');
          reload();
          notice(t('CardsPage.ChangeAccessCodeSuccessMessage'), 'success');
        } else if (statusCode === StatusCode.CHANGE_ACCESS_CODE_ERROR) {
          notice(t('CardsPage.ChangeAccessCodeErrorMessage'), 'danger');
        } else {
          notice(resp.status.message);
        }
      } else notice('Change access code failed.');
    } catch (error) {
      notice(String(error));
    }
    setModal({ kind: 'none' });
  }

  const eyeToggle = (luid: Luid | undefined) => (
    <div
      className="ms-2 p-0 select-none cursor-pointer flex items-center"
      onClick={() => toggleLuid(luid)}
    >
      {luid?.hidden ? <Eye size="1em" /> : <EyeOff size="1em" />}
    </div>
  );

  return (
    <div className="content">
      <h1 className="page-heading">{t('CardsPage.Title')}</h1>
      <div className="inline-row notice notice-warning" role="alert">
        <TriangleAlert size="1em" className="me-2" />
        <div>{t('CardsPage.Warning1')}</div>
      </div>
      {loaded && user?.cards && (
        <div className="flow-row px-2 mb-4">
          {[...user.cards].sort((a, b) => a.id - b.id).map((card) => (
            <div className="min-[62rem]:w-1/2 p-1" key={card.id}>
              <div className="panel h-full">
                <div className="panel-header flex items-center justify-between">
                  <div className="float-start">No.{card.id}</div>
                  <div className="float-end">
                    <DismissButton
                      type="button"
                      className="cards-unbind-button"
                      aria-label={t('CardsPage.UnbindCard')}
                      onClick={() => setModal({ kind: 'unbind', card })}
                    />
                  </div>
                </div>
                <div className="panel-body">
                  <div className="mb-2 font-bold">
                    {t('CardsPage.AccessCode')}
                    {t('Common.Colon')}
                  </div>
                  <div className="mb-4 inline-row">
                    <div className="font-mono">{luids.get(card.luid)?.displayValue}</div>
                    {eyeToggle(luids.get(card.luid))}
                    <div
                      className="ms-2 p-0 select-none cursor-pointer flex items-center"
                      onClick={() => {
                        setAccessCode(card.luid);
                        setModal({ kind: 'change', card });
                      }}
                    >
                      <SquarePen size="1em" />
                    </div>
                  </div>
                  <div className="mb-2 font-bold">
                    {t('CardsPage.Aliases')}
                    {t('Common.Colon')}
                  </div>
                  {card.cardExternalList.length === 0 && <div className="mb-2">{t('CardsPage.None')}</div>}
                  {card.cardExternalList.map((item) => (
                    <div className="mb-4 inline-row" key={item.id}>
                      <div className="font-mono align-middle">{luids.get(item.luid)?.displayValue}</div>
                      <div className="ms-2 p-0 align-middle select-none cursor-pointer flex items-center">
                        <span onClick={() => toggleLuid(luids.get(item.luid))}>
                          {luids.get(item.luid)?.hidden ? <Eye size="1em" /> : <EyeOff size="1em" />}
                        </span>
                      </div>
                      <div
                        className="ms-2 p-0 align-middle select-none cursor-pointer flex items-center"
                        onClick={() => setModal({ kind: 'removeAlias', external: item })}
                      >
                        <Trash size="1em" />
                      </div>
                    </div>
                  ))}
                  <div>
                    <a className="text-primary cursor-pointer" onClick={() => setModal({ kind: 'addAlias', card })}>
                      {t('CardsPage.AddAlias')}
                    </a>
                  </div>
                </div>
                <div className="panel-footer">
                  <ActionButton
                    variant="link" className="p-0 disabled:text-subdued" disabled={card.default}
                    onClick={() => !card.default && setDefault(card)}
                  >
                    {t('CardsPage.SetDefault')}
                  </ActionButton>
                </div>
              </div>
            </div>
          ))}
          <div className="min-w-0 flex-1 p-1">
            <div className="panel h-full interactive-panel" onClick={() => setModal({ kind: 'bind' })}>
              <div className="panel-body flex justify-center items-center text-2xl text-subdued select-none">
                <SquarePlus size="1em" className="me-2" />
                <div>{t('CardsPage.BindCard')}</div>
              </div>
            </div>
          </div>
        </div>
      )}
      <div className="inline-row notice notice-info" role="alert">
        <Info size="1em" className="me-2" />
        <div>{t('CardsPage.Warning2')}</div>
      </div>
      <div className="inline-row notice notice-info" role="alert">
        <Info size="1em" className="me-2" />
        <div>{t('CardsPage.Warning3')}</div>
      </div>
      <div className="inline-row notice notice-info" role="alert">
        <Info size="1em" className="me-2" />
        <div>{t('CardsPage.Warning4')}</div>
      </div>

      <AppDialog
        open={modal.kind === 'bind'}
        onClose={() => setModal({ kind: 'none' })}
        title={t('CardsPage.BindCard')}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void onBindCard();
          }}
        >
          <div className="grid">
            <input
              type="text"
              className="field mb-4"
              value={accessCode}
              maxLength={20}
              placeholder={t('CardsPage.AccessCode')}
              onChange={(e) => setAccessCode(e.target.value)}
            />
            <ActionButton type="submit" variant="primary" size="sm">
              {t('Common.OK')}
            </ActionButton>
          </div>
        </form>
      </AppDialog>

      {modal.kind === 'unbind' && (
        <AppDialog open onClose={() => setModal({ kind: 'none' })} title={t('CardsPage.UnbindCard')}>
          <form>
            <div className="grid">
              <p className="mb-4 ms-1">{t('CardsPage.UnbindCardTip')}</p>
              <ActionButton type="button" variant="danger" size="sm" onClick={() => void onUnbindCard(modal.card)}>
                {t('Common.OK')}
              </ActionButton>
            </div>
          </form>
        </AppDialog>
      )}

      {modal.kind === 'change' && (
        <AppDialog open onClose={() => setModal({ kind: 'none' })} title={t('CardsPage.ChangeAccessCode')}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void onChangeAccessCode(modal.card.extId);
            }}
          >
            <div className="grid">
              <input
                type="text"
                className="field mb-4"
                value={accessCode}
                placeholder={t('CardsPage.AccessCode')}
                onChange={(e) => setAccessCode(e.target.value)}
              />
              <ActionButton type="submit" variant="primary" size="sm">
                {t('Common.OK')}
              </ActionButton>
            </div>
          </form>
        </AppDialog>
      )}

      {modal.kind === 'addAlias' && (
        <AppDialog open onClose={() => setModal({ kind: 'none' })} title={t('CardsPage.AddAlias')}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void onAddAccessCode(modal.card.extId);
            }}
          >
            <div className="grid">
              <input
                type="text"
                className="field mb-4"
                value={accessCode}
                maxLength={20}
                placeholder={t('CardsPage.AccessCode')}
                onChange={(e) => setAccessCode(e.target.value)}
              />
              <ActionButton type="submit" variant="primary" size="sm">
                {t('Common.OK')}
              </ActionButton>
            </div>
          </form>
        </AppDialog>
      )}

      {modal.kind === 'removeAlias' && (
        <AppDialog open onClose={() => setModal({ kind: 'none' })} title={t('CardsPage.RemoveAlias')}>
          <form>
            <div className="grid">
              <p className="mb-4 ms-1">{t('CardsPage.RemoveAliasTip')}</p>
              <ActionButton type="button" variant="danger" size="sm" onClick={() => void onRemoveExternal(modal.external)}>
                {t('Common.OK')}
              </ActionButton>
            </div>
          </form>
        </AppDialog>
      )}
    </div>
  );
}
