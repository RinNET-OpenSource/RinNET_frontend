import { ActionButton } from '@/components/shared/Actions';
import { ArrowRight } from 'lucide-react';
import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

import './HomePage.css';
import { accountStore } from '@/lib/auth/account';
import { useStore } from '@/lib/store';
import { assetsHost } from '@/lib/utils';
import { useTheme } from '@/lib/theme';
import baLogo from '@/assets/ba/rinnet-title.png';
import baDarkLogo from '@/assets/ba/rinnet-title-dark.png';

const avatarHeadData = [
  { id: '06202101', color: ['#f2bfc6', '#ea81b6', '#bf0477'] }, // Akari
  { id: '06202201', color: ['#e8daa9', '#efc75b', '#f48a00'] }, // Yuzu
  { id: '06202301', color: ['#7d7d92', '#2e2f31', '#86a1d7'] }, // Aoi
  { id: '06202901', color: ['#fdfce8', '#66bb66', '#a0d086'] }, // Koboshi
  { id: '06203001', color: ['#fdebdf', '#ced1d9', '#c4e9f4'] }, // Saki
  { id: '06202501', color: ['#fe99e1', '#434343', '#7dc8d6'] }, // Riku
  { id: '06202601', color: ['#90b9b1', '#373737', '#b85366'] }, // Tsubaki
  { id: '06202401', color: ['#9d99bc', '#1d1f1e', '#4c4d4f'] }, // Rio
  { id: '06202801', color: ['#f7c274', '#9161aa', '#554f5b'] }, // Ayaka
  { id: '06202701', color: ['#fcecd3', '#ffffff', '#fad0d1'] }, // Haruna
  { id: '06203101', color: ['#7d7e81', '#4b4b6f', '#ffffff'] }, // Kaede
  { id: '06203201', color: ['#cf4d67', '#535154', '#eecb78'] }, // Akane
  { id: '06203301', color: ['#fdeada', '#aedef8', '#587ebc'] }, // Arisu
  { id: '06203401', color: ['#e9c98b', '#ffffff', '#f5afca'] }, // Mia
  { id: '06203501', color: ['#ed817b', '#e05663', '#f4e683'] }, // Chinatsu
  { id: '06203601', color: ['#f0948f', '#444547', '#4e96a4'] }, // Tsumugi
  { id: '06203701', color: ['#bea9f2', '#444444', '#f8f8f8'] }, // Setsuna
  { id: '06205001', color: ['#f0dae6', '#e07bcd', '#ffd1ff'] }, // Myimu
  { id: 'Custom_00000001', color: ['#ffe0f2', '#422c42', '#e451b5'] }, // Myimu - 古き終焉の奏者
  { id: 'Custom_00000002', color: ['#8ca460', '#605a65', '#454b22'] }, // Miliam
  { id: 'Custom_00000003', color: ['#655e84', '#525152', '#e41075'] },
];

/** 等价旧版 home.component（乌龟故障彩蛋 + 游戏支持列表） */
export function HomePage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const account = useStore(accountStore);
  const theme = useTheme();
  const isBa = theme.family === 'ba';
  const brandLogo = theme.resolvedColorTheme === 'dark' ? baDarkLogo : baLogo;
  const turtleSrc = isBa ? '/assets/turtle.svg' : assetsHost + 'assets/turtle.svg';
  const [logoIsShow, setLogoIsShow] = useState(true);
  const [avatarHead] = useState(() => avatarHeadData[Math.floor(Math.random() * avatarHeadData.length)]);
  const logoRefs = useRef<Array<HTMLElement | null>>([]);
  const faultTimer = useRef<ReturnType<typeof setInterval> | null>(null);

  function fault() {
    if (faultTimer.current) clearInterval(faultTimer.current);
    if (!logoIsShow) return;
    faultTimer.current = setInterval(() => {
      for (const el of logoRefs.current) {
        if (!el) continue;
        el.style.transform = `translate(${Math.random() * 60 - 30}%, ${Math.random() * 60 - 30}%)`;
        el.classList.add('logo-img_fault');
        const x = Math.random() * 100;
        const y = Math.random() * 100;
        const h = Math.random() * 50 + 50;
        const w = Math.random() * 40 + 10;
        el.style.clipPath = `polygon(${x}% ${y}%, ${x + w}% ${y}%, ${x + w}% ${y + h}%, ${x}% ${y + h}%)`;
      }
    }, 30);
    setTimeout(() => faultStop(), 3000);
  }

  function faultStop() {
    if (faultTimer.current) clearInterval(faultTimer.current);
    for (const el of logoRefs.current) {
      if (!el) continue;
      el.classList.remove('logo-img_fault');
      el.style.transform = '';
      el.style.clipPath = '';
    }
    setLogoIsShow(false);
  }

  return (
    <div className="home-page shell-width p-0">
      <div className="pt-4 px-0 min-[36rem]:px-4">
        <div className="home-hero flow-row min-[36rem]:flex-row-reverse justify-center">
          <div className="logo-container min-[36rem]:flex-1 relative">
            <div
              ref={(el) => {
                logoRefs.current[0] = el;
              }}
              className={'logo-box' + (logoIsShow ? ' logo-bg' : '')}
              onClick={fault}
            >
              {logoIsShow && <img className="logo cannot-drag" src={turtleSrc} alt="" />}
              {!logoIsShow && (
                <svg className="logo" viewBox="0 0 128 128">
                  <g style={{ fill: avatarHead.color[0] }}>
                    <use href="assets/turtle.svg#body" />
                  </g>
                  <g style={{ fill: avatarHead.color[1] }}>
                    <use href="assets/turtle.svg#shell" />
                  </g>
                  <g style={{ fill: avatarHead.color[2] }}>
                    <use href="assets/turtle.svg#lines" />
                  </g>
                  <use href="assets/turtle.svg#face" />
                </svg>
              )}
              {!logoIsShow && (
                <img
                  className="ongekiHead cannot-drag"
                  src={assetsHost + `assets/chuni/avatar/CHU_UI_Avatar_Tex_${avatarHead.id}.webp`}
                  alt=""
                />
              )}
            </div>
            <div
              ref={(el) => {
                logoRefs.current[1] = el;
              }}
              className="h-full w-full absolute"
            >
              {logoIsShow && (
                <img
                  className="logo cannot-drag"
                  src={turtleSrc}
                  alt="turtle"
                  onClick={fault}
                />
              )}
            </div>
          </div>
          <div className="home-intro w-full min-[36rem]:w-1/2">
            <div className="text-center min-[36rem]:text-start mb-0">
              <h1 className="hero-display font-semibold">
                {isBa ? <img className="ba-home-logo" src={brandLogo} alt="RinNET" width="334" height="199" /> : 'RinNET'}
              </h1>
            </div>
            <div className="text-center min-[36rem]:text-start mb-4">
              <h2 className="intro-copy text-subdued">{t('HomePage.Description')}</h2>
            </div>
            <div className="text-center min-[36rem]:text-start mb-4">
              {account ? (
                <ActionButton variant="primary" className="home-action w-full min-[36rem]:w-auto" onClick={() => navigate('/dashboard')}>
                  {t('HomePage.Dashboard')}
                  {isBa && <ArrowRight size="1em" aria-hidden="true" />}
                </ActionButton>
              ) : (
                <ActionButton variant="primary" className="home-action w-full min-[36rem]:w-auto" onClick={() => navigate('/sign-in')}>
                  {t('HomePage.SignIn')}
                  {isBa && <ArrowRight size="1em" aria-hidden="true" />}
                </ActionButton>
              )}
            </div>
          </div>
        </div>
        <hr />
        <div className="home-connect mb-12">
          <h2 className="mb-4 ps-0 font-bold">{t('HomePage.Connect')}</h2>
          <p dangerouslySetInnerHTML={{ __html: t('HomePage.EditSegatools') }} />
          <div className={'panel align-middle' + (isBa ? '' : ' bg-muted')}>
            <div className="panel-body">
              <pre className="m-0" style={{ textWrap: 'inherit' }}>
                <code data-lang="ini">{'[DNS]\n            default = aqua.naominet.live'}</code>
              </pre>
            </div>
          </div>
        </div>
        <h2 className="mb-4 ps-0 font-bold">{t('HomePage.SupportedGames')}</h2>
        <p>{t('HomePage.SupportedGamesDesc')}</p>
        <ul className="home-support flow-row mb-12 px-4">
          <div className="w-full min-[62rem]:w-1/2">
            <li className="mb-4 ps-0 font-bold">{t('HomePage.FullSupport')}</li>
            <p>{t('HomePage.FullSupportDesc')}</p>
            <ul className="item-list inset-list mb-4">
              <li className="list-entry game-item">
                O.N.G.E.K.I.
                <span className="tag bg-primary rounded-full">Re:Fresh</span>
              </li>
              <li className="list-entry game-item">
                CHUNITHM NEW
                <span className="tag bg-primary rounded-full">Verse</span>
              </li>
              <li className="list-entry game-item">
                Maimai DX
                <span className="tag bg-primary rounded-full">Prism Plus</span>
              </li>
            </ul>
          </div>
          <div className="w-full min-[62rem]:w-1/2">
            <li className="mb-4 ps-0 font-bold">{t('HomePage.LimitedSupport')}</li>
            <p>{t('HomePage.LimitedSupportDesc')}</p>
            <ul className="item-list inset-list mb-4">
              <li className="list-entry game-item">
                Card Maker
                <span className="tag bg-primary rounded-full">1.39</span>
              </li>
              <li className="list-entry game-item">
                CHUNITHM
                <span className="tag bg-primary rounded-full">Paradise Lost</span>
              </li>
              <li className="list-entry game-item">
                Project DIVA Arcade
                <span className="tag bg-primary rounded-full">Future Tone</span>
              </li>
            </ul>
          </div>
        </ul>
      </div>
    </div>
  );
}
