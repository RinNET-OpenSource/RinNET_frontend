import { ActionButton } from '@/components/shared/Actions';
import { Info } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppDialog } from '@/components/shared/AppDialog';
import { api } from '@/lib/api/client';
import { notice } from '@/lib/message';
import { getCurrentUser } from '@/lib/user';
import type { DisplayOngekiProfile } from './models';

const VERSION_PATTERN = /^([0-9]+)\.([0-9]+)(\.([0-9]+))?$/;

function canMakeVersion(src: string): boolean {
  const match = src.match(VERSION_PATTERN);
  if (!match) return false;
  try {
    const major = parseInt(match[1]);
    const minor = parseInt(match[2]);
    let patch = 0;
    if (match[4]) patch = parseInt(match[4]);
    return major <= 0xffff && minor < 0xff && patch < 0xff;
  } catch {
    return false;
  }
}

function toFullWidthInput(input: string): string {
  return input.replace(/[\u0020-\u007E]/g, (char) => String.fromCharCode(char.charCodeAt(0) + 0xfee0));
}

type ModalKind = 'none' | 'userName' | 'romVersion' | 'dataVersion';

/** 等价旧版 ongeki-setting.component */
export function OngekiSettingPage() {
  const { t } = useTranslation();
  const [profile, setProfile] = useState<DisplayOngekiProfile | null>(null);
  const [modal, setModal] = useState<ModalKind>('none');
  const [userName, setUserName] = useState('');
  const [romVersion, setRomVersion] = useState('');
  const [dataVersion, setDataVersion] = useState('');
  const aimeId = String(getCurrentUser()?.defaultCard?.extId ?? '');

  useEffect(() => {
    void api
      .get('api/game/ongeki/profile')
      .then((data) => setProfile(data as DisplayOngekiProfile))
      .catch((error) => notice(String(error)));
  }, []);

  function onUserNameInput(value: string) {
    const full = toFullWidthInput(value).substring(0, 8);
    setUserName(full);
  }

  async function downloadFile() {
    notice(t('Ongeki.SettingsPage.DownloadingProfile'));
    try {
      const blob = await api.blob('api/game/ongeki/export');
      const objectUrl = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = objectUrl;
      a.download = `ongeki_${aimeId}_exported.json`;
      a.click();
      document.body.appendChild(a);
      document.body.removeChild(a);
      window.URL.revokeObjectURL(objectUrl);
    } catch (error) {
      notice(String(error));
    }
  }

  function onChangeUserName() {
    if (!userName || userName.length > 8) return;
    void api
      .post('api/game/ongeki/profile/userName', { userName })
      .then((resp) => {
        if (resp?.userName === userName) {
          setUserName('');
          setProfile(resp);
          setModal('none');
        } else {
          notice(t('Ongeki.SettingsPage.ChangeUserNameFailed'), 'warning');
        }
      })
      .catch((error) => notice(String(error)));
  }

  function onChangeRomVersion() {
    if (!romVersion || !canMakeVersion(romVersion)) return;
    void api
      .put('api/game/ongeki/profile/romversion', { romVersion })
      .then((resp) => {
        if (resp?.lastRomVersion === romVersion) {
          setRomVersion('');
          setProfile(resp);
          setModal('none');
        } else {
          notice(t('Ongeki.SettingsPage.ModifyRomVersionFailed'), 'warning');
        }
      })
      .catch((error) => notice(String(error)));
  }

  function onChangeDataVersion() {
    if (!dataVersion || !canMakeVersion(dataVersion)) return;
    void api
      .put('api/game/ongeki/profile/dataversion', { dataVersion })
      .then((resp) => {
        if (resp?.lastDataVersion === dataVersion) {
          setDataVersion('');
          setProfile(resp);
          setModal('none');
        } else {
          notice(t('Ongeki.SettingsPage.ModifyDataVersionFailed'), 'warning');
        }
      })
      .catch((error) => notice(String(error)));
  }

  if (!profile) return null;

  return (
    <div className="content">
      <h1 className="page-heading">{t('Ongeki.SettingsPage.Title')}</h1>
      <h2 className="mb-4">{t('Ongeki.SettingsPage.Profile')}</h2>
      <div className="panel mb-4">
        <div className="panel-body">
          <div className="flex justify-between">
            <div>
              <span>{t('Ongeki.SettingsPage.UserName')}</span>
              {t('Common.Colon')}
              <span>{profile.userName}</span>
            </div>
            <a
              className="text-primary cursor-pointer"
              onClick={() => {
                onUserNameInput(profile.userName);
                setModal('userName');
              }}
            >
              {t('Ongeki.SettingsPage.Edit')}
            </a>
          </div>
        </div>
      </div>
      <div className="inline-row notice notice-info" role="alert">
        <Info size="1em" className="me-2" />
        {t('Ongeki.SettingsPage.Message1')}
      </div>
      <div className="panel mb-4">
        <div className="panel-body">
          <div className="flex justify-between">
            <div>
              <span>{t('Ongeki.SettingsPage.RomVersion')}</span>
              {t('Common.Colon')}
              <span>{profile.lastRomVersion}</span>
            </div>
            <a
              className="text-primary cursor-pointer"
              onClick={() => {
                setRomVersion(profile.lastRomVersion);
                setModal('romVersion');
              }}
            >
              {t('Ongeki.SettingsPage.Edit')}
            </a>
          </div>
          <div className="flex justify-between">
            <div>
              <span>{t('Ongeki.SettingsPage.DataVersion')}</span>
              {t('Common.Colon')}
              <span>{profile.lastDataVersion}</span>
            </div>
            <a
              className="text-primary cursor-pointer"
              onClick={() => {
                setDataVersion(profile.lastDataVersion);
                setModal('dataVersion');
              }}
            >
              {t('Ongeki.SettingsPage.Edit')}
            </a>
          </div>
        </div>
      </div>
      <ActionButton variant="primary" className="w-full cursor-pointer" onClick={() => void downloadFile()}>
        {t('Ongeki.SettingsPage.Export')}
      </ActionButton>

      <AppDialog open={modal === 'userName'} onClose={() => setModal('none')} title={t('Ongeki.SettingsPage.ChangeUserName')}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onChangeUserName();
          }}
        >
          <div className="grid">
            <input
              type="text"
              className={'field mb-4' + (userName.length > 8 ? ' has-error' : '')}
              placeholder={t('Ongeki.SettingsPage.UserName')}
              value={userName}
              onChange={(e) => onUserNameInput(e.target.value)}
            />
            <ActionButton type="submit" variant="primary" size="sm">
              {t('Common.OK')}
            </ActionButton>
          </div>
        </form>
      </AppDialog>

      <AppDialog open={modal === 'romVersion'} onClose={() => setModal('none')} title={t('Ongeki.SettingsPage.ModifyRomVersion')}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onChangeRomVersion();
          }}
        >
          <div className="grid">
            <input
              type="text"
              className={'field mb-4' + (romVersion && !canMakeVersion(romVersion) ? ' has-error' : '')}
              placeholder={t('Ongeki.SettingsPage.RomVersion')}
              value={romVersion}
              onChange={(e) => setRomVersion(e.target.value)}
            />
            <ActionButton type="submit" variant="primary" size="sm">
              {t('Common.OK')}
            </ActionButton>
          </div>
        </form>
      </AppDialog>

      <AppDialog open={modal === 'dataVersion'} onClose={() => setModal('none')} title={t('Ongeki.SettingsPage.ModifyDataVersion')}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onChangeDataVersion();
          }}
        >
          <div className="grid">
            <input
              type="text"
              className={'field mb-4' + (dataVersion && !canMakeVersion(dataVersion) ? ' has-error' : '')}
              placeholder={t('Ongeki.SettingsPage.ModifyDataVersion')}
              value={dataVersion}
              onChange={(e) => setDataVersion(e.target.value)}
            />
            <ActionButton type="submit" variant="primary" size="sm">
              {t('Common.OK')}
            </ActionButton>
          </div>
        </form>
      </AppDialog>
    </div>
  );
}
