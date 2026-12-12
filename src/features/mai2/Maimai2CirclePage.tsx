import { ActionButton, DismissButton } from '@/components/shared/Actions';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { confirm } from '@/components/shell/ConfirmDialog';
import { api } from '@/lib/api/client';
import { notice } from '@/lib/message';
import { getCurrentUser, loadUser } from '@/lib/user';
import { assetsHost, enableImages } from '@/lib/utils';
import type { Maimai2Music } from './models';
import type {
  ApiResponse,
  Maimai2Circle,
  Maimai2CircleMemberInfo,
  Maimai2RequestJoinCircleUser,
  Maimai2UserCircleInfo,
  PageResponse,
} from './circle-festa-models';
import './Maimai2CirclePage.css';

const PAGE_SIZE = 10;
const emptyCircle = (): Maimai2Circle => ({
  circleId: 0,
  circleClass: 0,
  circleName: '',
  isPlace: false,
  placeId: 0,
  isPublic: false,
  aggrDate: '',
  circleCode: '',
  comment: '',
  isAllowAnyoneJoin: false,
});

function responseOk(response: ApiResponse<unknown>): boolean {
  return response?.status?.code === 92001;
}

function imageFallback(event: React.SyntheticEvent<HTMLImageElement>) {
  const fallback = `${assetsHost}assets/mai2/jacket/UI_Jacket_000000.webp`;
  if (event.currentTarget.src !== fallback) event.currentTarget.src = fallback;
}

function jacketId(input: number): string {
  return String(input ?? 0).slice(-4).padStart(6, '0');
}

function CirclePager({ page, total, onChange }: { page: number; total: number; onChange: (page: number) => void }) {
  const { t } = useTranslation();
  const pages = Math.ceil(total / PAGE_SIZE) || 1;
  return (
    <ul className="pager justify-center flex items-center">
      <li className={`pager-entry${page === 0 ? ' disabled' : ''}`}>
        <button type="button" className="pager-control" aria-label={t('Common.PreviousPage')} disabled={page === 0} onClick={() => onChange(page - 1)}>
          &nbsp;&lt;&nbsp;
        </button>
      </li>
      <li className="pager-entry disabled"><span className="pager-control">{page + 1} / {pages}</span></li>
      <li className={`pager-entry${page + 1 >= pages ? ' disabled' : ''}`}>
        <button type="button" className="pager-control" aria-label={t('Common.NextPage')} disabled={page + 1 >= pages} onClick={() => onChange(page + 1)}>
          &nbsp;&gt;&nbsp;
        </button>
      </li>
    </ul>
  );
}

function CircleEditor({
  circle,
  modify,
  onChange,
  onClose,
  onSubmit,
}: {
  circle: Maimai2Circle | null;
  modify: boolean;
  onChange: (circle: Maimai2Circle) => void;
  onClose: () => void;
  onSubmit: () => void;
}) {
  const { t } = useTranslation();
  return (
    <Dialog open={circle !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        aria-describedby={undefined}
        className="maimai2-circle-dialog block dialog-viewport"
        onInteractOutside={(event) => event.preventDefault()}
        overlayClassName="maimai2-circle-dialog-overlay dialog-shade"
        overlayUnstyled
        showCloseButton={false}
        unstyled
      >
        <div className="dialog-frame">
          <div className="dialog-panel">
            <div className="dialog-heading">
              <DialogTitle asChild unstyled>
                <h4 className="dialog-caption" id="modal-basic-title">
                  {t(modify ? 'Maimai2.CirclePage.EditCircle' : 'Maimai2.CirclePage.CreateCircle')}
                </h4>
              </DialogTitle>
              <DismissButton type="button" aria-label="Close" onClick={onClose} />
            </div>
            {circle && (
              <div className="dialog-body">
                <label htmlFor="circleNameInput" className="field-label">{t('Maimai2.CirclePage.CircleName')}</label>
                <input
                  id="circleNameInput"
                  type="text"
                  className="field"
                  value={circle.circleName}
                  onChange={(event) => onChange({ ...circle, circleName: event.target.value })}
                />
                <label htmlFor="circleCommentInput" className="field-label mt-2">{t('Maimai2.CirclePage.Comment')}</label>
                <textarea
                  id="circleCommentInput"
                  rows={5}
                  className="field multi-line-ellipsis"
                  value={circle.comment}
                  onChange={(event) => onChange({ ...circle, comment: event.target.value })}
                />
                <div className="check-row mt-2">
                  <input
                    id="circlePublicInput"
                    className="check-input"
                    type="checkbox"
                    checked={circle.isPublic}
                    onChange={(event) => onChange({ ...circle, isPublic: event.target.checked })}
                  />
                  <label className="check-label" htmlFor="circlePublicInput">{t('Maimai2.CirclePage.Public')}</label>
                </div>
                <div className="check-row mt-2">
                  <input
                    id="circleJoinInput"
                    className="check-input"
                    type="checkbox"
                    checked={circle.isAllowAnyoneJoin}
                    onChange={(event) => onChange({ ...circle, isAllowAnyoneJoin: event.target.checked })}
                  />
                  <label className="check-label" htmlFor="circleJoinInput">{t('Maimai2.CirclePage.AllowAnyoneJoin')}</label>
                </div>
              </div>
            )}
            <div className="dialog-actions">
              <ActionButton type="button" variant="secondary" onClick={onClose}>{t('Maimai2.CirclePage.Cancel')}</ActionButton>
              <ActionButton type="button" variant="success" onClick={onSubmit}>{t('Maimai2.CirclePage.Submit')}</ActionButton>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/** Equivalent to the legacy Maimai2 circle component. */
export function Maimai2CirclePage() {
  const { t } = useTranslation();
  const [aimeId, setAimeId] = useState('');
  const [userCircleInfo, setUserCircleInfo] = useState<Maimai2UserCircleInfo | null>(null);
  const [challengeMusic, setChallengeMusic] = useState<Maimai2Music | null>(null);
  const [publicCircles, setPublicCircles] = useState<Maimai2Circle[]>([]);
  const [publicTotal, setPublicTotal] = useState(0);
  const [publicPage, setPublicPage] = useState(0);
  const [members, setMembers] = useState<Maimai2CircleMemberInfo[]>([]);
  const [memberTotal, setMemberTotal] = useState(0);
  const [memberPage, setMemberPage] = useState(0);
  const [requests, setRequests] = useState<Maimai2RequestJoinCircleUser[]>([]);
  const [requestTotal, setRequestTotal] = useState(0);
  const [requestPage, setRequestPage] = useState(0);
  const [editorCircle, setEditorCircle] = useState<Maimai2Circle | null>(null);
  const [isModify, setIsModify] = useState(false);

  async function loadPublic(id: string, page: number) {
    const data = (await api.get('api/game/maimai2/circle', { aimeId: id, page })) as PageResponse<Maimai2Circle>;
    setPublicCircles(data.content ?? []);
    setPublicPage(page);
    setPublicTotal(data.totalElements ?? 0);
  }

  async function loadMembers(id: string, page: number) {
    const data = (await api.get('api/game/maimai2/circleMemberUser', { aimeId: id, page })) as PageResponse<Maimai2CircleMemberInfo>;
    setMembers(data.content ?? []);
    setMemberPage(page);
    setMemberTotal(data.totalElements ?? 0);
  }

  async function loadRequests(id: string, page: number) {
    const data = (await api.get('api/game/maimai2/requestJoinCircleList', { aimeId: id, page })) as PageResponse<Maimai2RequestJoinCircleUser>;
    setRequests(data.content ?? []);
    setRequestPage(page);
    setRequestTotal(data.totalElements ?? 0);
  }

  async function loadCircleInfo(id: string) {
    const response = (await api.get('api/game/maimai2/userCircleInfo', { aimeId: id })) as ApiResponse<Maimai2UserCircleInfo>;
    if (!responseOk(response)) {
      notice(`${t('Maimai2.CirclePage.LoadUserCircleInfoFailed')}: [${response?.status?.code}] ${response?.status?.message}`);
      return;
    }
    const info = response.data ?? (response as unknown as Maimai2UserCircleInfo);
    setUserCircleInfo(info);
    const musicId = info?.circleChallenge?.musicId ?? info?.userCircleChallenge?.musicId ?? 0;
    if (!musicId) {
      setChallengeMusic(null);
      return;
    }
    try {
      const musicResponse = await api.get('api/game/maimai2/data/music', { id: musicId });
      const music = musicResponse?.data ?? musicResponse;
      setChallengeMusic(music && typeof music === 'object' ? {
        ...music,
        name: typeof music.name === 'string' ? music.name : '',
        artistName: typeof music.artistName === 'string' ? music.artistName : '',
        details: Array.isArray(music.details) ? music.details : [],
      } as Maimai2Music : null);
    } catch {
      setChallengeMusic(null);
    }
  }

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        await loadUser();
        if (!active) return;
        const id = String(getCurrentUser()?.defaultCard?.extId ?? '');
        setAimeId(id);
        await Promise.all([loadPublic(id, 0), loadCircleInfo(id), loadRequests(id, 0), loadMembers(id, 0)]);
      } catch (error) {
        if (active) notice(String(error));
      }
    })();
    return () => { active = false; };
  }, []);

  const mutate = async (path: string, successKey: string, failureKey: string, params?: Record<string, string | number>, body?: object) => {
    try {
      const response = (await api.post(path, body, { aimeId, ...params })) as ApiResponse<boolean>;
      if (responseOk(response)) {
        notice(t(`Maimai2.CirclePage.${successKey}`), 'success');
        return true;
      }
      notice(`${t(`Maimai2.CirclePage.${failureKey}`)}: [${response?.status?.code}] ${response?.status?.message}`);
    } catch (error) {
      notice(String(error));
    }
    return false;
  };

  const copyCircleCode = async (circle: Maimai2Circle) => {
    try {
      await navigator.clipboard.writeText(circle.circleCode);
      notice(t('Maimai2.CirclePage.CopyCircleCodeSuccess'), 'success');
    } catch (error) {
      notice(String(error));
    }
  };

  const formatBoolean = (value: boolean | null | undefined) => value == null
    ? t('Maimai2.CirclePage.Dash')
    : t(value ? 'Maimai2.CirclePage.Yes' : 'Maimai2.CirclePage.No');
  const formatAchievement = (value: number | null | undefined) => value == null
    ? t('Maimai2.CirclePage.Dash')
    : `${(value / 10_000).toFixed(4)}%`;
  const rewardStatus = (value: boolean | null | undefined) => value == null
    ? t('Maimai2.CirclePage.Dash')
    : t(value ? 'Maimai2.CirclePage.Claimed' : 'Maimai2.CirclePage.Pending');

  const challengeId = userCircleInfo?.circleChallenge?.musicId ?? userCircleInfo?.userCircleChallenge?.musicId ?? 0;
  const levelSummary = challengeMusic?.details
    ?.filter((detail): detail is NonNullable<typeof detail> => Boolean(detail))
    .sort((left, right) => left.diff - right.diff)
    .map((detail) => {
      const labels = ['Basic', 'Advanced', 'Expert', 'Master', 'ReMaster', 'Utage'];
      const label = labels[detail.diff]
        ? t(`Maimai2.CirclePage.${labels[detail.diff]}`)
        : `${t('Maimai2.CirclePage.Diff')} ${detail.diff}`;
      return `${label} ${(detail.levelDecimal / 10).toFixed(1)}`;
    })
    .join(' / ') ?? '';

  async function submitEditor() {
    if (!editorCircle) return;
    const path = isModify ? 'api/game/maimai2/updateCircle' : 'api/game/maimai2/createCircle';
    const ok = await mutate(
      path,
      isModify ? 'UpdateCircleSuccess' : 'CreateCircleSuccess',
      isModify ? 'UpdateCircleFailed' : 'CreateCircleFailed',
      undefined,
      editorCircle,
    );
    setEditorCircle(null);
    if (ok) await loadCircleInfo(aimeId);
  }

  async function kick(member: Maimai2CircleMemberInfo) {
    if (!(await confirm(t('Maimai2.CirclePage.KickUserConfirm', { userName: member.userProfile.userName })))) return;
    if (await mutate('api/game/maimai2/deleteUserToCircle', 'KickUserSuccess', 'KickUserFailed', { userCode: member.userCode })) {
      await loadMembers(aimeId, memberPage);
    }
  }

  async function leaveOrDissolve(dissolve: boolean) {
    const circleName = userCircleInfo?.joinedCircle?.circleName ?? '';
    const confirmKey = dissolve ? 'DissolveCircleConfirm' : 'ExitCircleConfirm';
    if (!(await confirm(t(`Maimai2.CirclePage.${confirmKey}`, { circleName })))) return;
    const ok = await mutate(
      dissolve ? 'api/game/maimai2/dissolveCircle' : 'api/game/maimai2/exitCircle',
      dissolve ? 'DissolveCircleSuccess' : 'ExitCircleSuccess',
      dissolve ? 'DissolveCircleFailed' : 'ExitCircleFailed',
    );
    if (ok) await loadCircleInfo(aimeId);
  }

  return (
    <div className="maimai2-circle-page">
      <h1 className="page-heading">{t('Maimai2.CirclePage.Title')}</h1>

      <h3 className="page-heading">{t('Maimai2.CirclePage.JoinedCircle')}</h3>
      {!userCircleInfo?.joinedCircle && <div className="notice notice-info">{t('Maimai2.CirclePage.JoinedCircleEmpty')}</div>}

      {userCircleInfo?.joinedCircle && (
        <div>
          <div className="panel mb-6">
            <div className="panel-body">
              <div className="overflow-hidden" style={{ textOverflow: 'ellipsis' }}>
                <h3 className="truncate mb-2 font-bold m-0">{userCircleInfo.joinedCircle.circleName}</h3>
                <div className="flex mb-1 items-baseline"><span className="font-bold fs-8 me-2">{t('Maimai2.CirclePage.PlaceCircle')}:</span><span>{formatBoolean(userCircleInfo.joinedCircle.isPlace)}</span></div>
                <div className="flex mb-1 items-baseline"><span className="font-bold fs-8 me-2">{t('Maimai2.CirclePage.CircleClass')}:</span><span>{userCircleInfo.joinedCircle.circleClass}</span></div>
                <div className="flex mb-1 items-baseline"><span className="font-bold fs-8 me-2">{t('Maimai2.CirclePage.Public')}:</span><span>{formatBoolean(userCircleInfo.joinedCircle.isPublic)}</span></div>
                <div className="flex mb-1 items-baseline"><span className="font-bold fs-8 me-2">{t('Maimai2.CirclePage.AllowAnyoneJoin')}:</span><span>{formatBoolean(userCircleInfo.joinedCircle.isAllowAnyoneJoin)}</span></div>
                <div className="flex mb-4 items-baseline"><span className="font-bold fs-8 me-2">{t('Maimai2.CirclePage.PlaceId')}:</span><span>{userCircleInfo.joinedCircle.placeId}</span></div>
                <div className="flex mb-1 items-baseline"><span className="font-bold fs-8 me-2">{t('Maimai2.CirclePage.PointUpdateDate')}:</span><span>{userCircleInfo.userCirclePointData?.aggrDate}</span></div>
                <div className="flex mb-1 items-baseline"><span className="font-bold fs-8 me-2">{t('Maimai2.CirclePage.Point')}:</span><span>{userCircleInfo.userCirclePointData?.point ?? 0}pt ({userCircleInfo.userCirclePointRankingResult?.lastMonthPoint ?? 0}pt {t('Maimai2.CirclePage.LastMonth')})</span></div>
                <div className="flex mb-4 items-baseline"><span className="font-bold fs-8 me-2">{t('Maimai2.CirclePage.LastMonthRank')}:</span><span>{userCircleInfo.userCirclePointRankingResult?.lastMonthCircleRank}</span></div>
                {userCircleInfo.joinedCircle.comment && <div className="panel flex"><div className="panel-body"><span className="comment-text">{userCircleInfo.joinedCircle.comment}</span></div></div>}
              </div>
            </div>
            <div className="panel-footer">
              <div className="flex justify-between">
                <div className="items-center flex">{userCircleInfo.userCircleData?.lastLoginDate}</div>
                <div>
                  <ActionButton variant="primary" size="sm" className="horizon-margin" onClick={() => void copyCircleCode(userCircleInfo.joinedCircle!)}>{t('Maimai2.CirclePage.CopyCircleCode')}</ActionButton>
                  {!userCircleInfo.isCircleOwner && <ActionButton variant="danger" size="sm" className="horizon-margin" onClick={() => void leaveOrDissolve(false)}>{t('Maimai2.CirclePage.ExitCircle')}</ActionButton>}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {(userCircleInfo?.circleChallenge || userCircleInfo?.userCircleChallenge) && (
        <div>
          <h3 className="page-heading">{t('Maimai2.CirclePage.ChallengeSection')}</h3>
          <div className="panel mb-6">
            <div className="panel-body">
              <div className="flow-row [--gutter:1rem] items-start">
                {enableImages && challengeId !== 0 && (
                  <div className="w-full md:w-auto">
                    <img className="challenge-jacket rounded-md" src={`${assetsHost}assets/mai2/jacket/UI_Jacket_${jacketId(challengeId)}.webp`} onError={imageFallback} alt="" />
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  {challengeMusic && (
                    <div className="mb-4">
                      <div className="fine-print text-muted-foreground">{t('Maimai2.CirclePage.ChallengeSong')}</div>
                      <h4 className="mb-1">{challengeMusic.name}</h4>
                      <div className="text-muted-foreground">{challengeMusic.artistName}</div>
                      <div className="challenge-meta mt-2">
                        <div><span className="font-bold me-2">{t('Maimai2.CirclePage.MusicId')}:</span><span>{challengeMusic.musicId}</span></div>
                        {levelSummary && <div><span className="font-bold me-2">{t('Maimai2.CirclePage.Levels')}:</span><span>{levelSummary}</span></div>}
                      </div>
                    </div>
                  )}
                  <div className="flow-row [--gutter:1rem]">
                    {userCircleInfo.circleChallenge && (
                      <div className="w-full min-[75rem]:w-1/2">
                        <div className="challenge-panel h-full">
                          <div className="challenge-meta">
                            <div><span className="font-bold me-2">{t('Maimai2.CirclePage.UpdateDate')}:</span><span>{userCircleInfo.circleChallenge.updateDate || t('Maimai2.CirclePage.Dash')}</span></div>
                            <div><span className="font-bold me-2">{t('Maimai2.CirclePage.RewardStatus')}:</span><span>{rewardStatus(userCircleInfo.circleChallenge.rewardStatus)}</span></div>
                          </div>
                          <div className="challenge-progress mt-auto">
                            <div className="flex justify-between items-center mb-2"><span className="font-bold">{t('Maimai2.CirclePage.TotalAchievement')}</span><span>{formatAchievement(userCircleInfo.circleChallenge.achievement)}</span></div>
                            <div className="meter-track challenge-progress-bar" role="progressbar" aria-valuenow={Math.max(0, Math.min((userCircleInfo.circleChallenge.achievement / 10_000_000) * 100, 100))} aria-valuemin={0} aria-valuemax={100}>
                              <div className="meter-fill" style={{ width: `${Math.max(0, Math.min((userCircleInfo.circleChallenge.achievement / 10_000_000) * 100, 100))}%` }} />
                            </div>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {userCircleInfo?.isCircleOwner && (
        <div>
          <h3 className="page-heading">{t('Maimai2.CirclePage.ManageYourCircle')}</h3>
          <div className="panel mb-6">
            <div className="panel-body">
              <div className="flex mb-2"><div className="items-center flex">
                <ActionButton size="sm" variant="primary" onClick={() => { setIsModify(true); setEditorCircle({ ...userCircleInfo.joinedCircle! }); }}>{t('Maimai2.CirclePage.EditCircle')}</ActionButton>
                <ActionButton variant="danger" size="sm" className="horizon-margin" onClick={() => void leaveOrDissolve(true)}>{t('Maimai2.CirclePage.DissolveCircle')}</ActionButton>
              </div></div>
              {userCircleInfo.joinedCircle && (
                <div>
                  <h5 className="page-heading mt-12">{t('Maimai2.CirclePage.CircleMembers')}</h5>
                  <div className="table-scroll">
                    <table className="data-table striped-rows align-middle">
                      <thead><tr><th>{t('Maimai2.CirclePage.Name')}</th><th>{t('Maimai2.CirclePage.Rating')}</th><th>{t('Maimai2.CirclePage.Point')}</th><th>{t('Maimai2.CirclePage.Achievement')}</th><th>{t('Maimai2.CirclePage.LastLogin')}</th><th>{t('Maimai2.CirclePage.Action')}</th></tr></thead>
                      <tbody>{members.map((member) => (
                        <tr key={member.userCode}>
                          <td>{member.userProfile.userName}</td><td>{member.userProfile.playerRating}</td>
                          <td>{member.userCirclePointData?.point ? `${member.userCirclePointData.point}pt` : null}</td>
                          <td>{member.userCircleChallenge ? <div className="challenge-meta challenge-cell"><div>{formatAchievement(member.userCircleChallenge.achievement)}</div></div> : t('Maimai2.CirclePage.Dash')}</td>
                          <td>{member.userCircleData?.lastLoginDate}</td>
                          <td><ActionButton variant="outline-danger" size="sm" className="horizon-margin" onClick={() => void kick(member)}>{t('Maimai2.CirclePage.Kick')}</ActionButton></td>
                        </tr>
                      ))}</tbody>
                    </table>
                  </div>
                  <CirclePager page={memberPage} total={memberTotal} onChange={(page) => void loadMembers(aimeId, page)} />
                  <h5 className="page-heading mt-12">{t('Maimai2.CirclePage.JoinRequests')}</h5>
                  {requestTotal > 0 ? (
                    <div>
                      <table className="user-table">
                        <thead><tr><th>{t('Maimai2.CirclePage.Name')}</th><th>{t('Maimai2.CirclePage.ClassGrade')}</th><th>{t('Maimai2.CirclePage.Rating')}</th><th>{t('Maimai2.CirclePage.LastPlay')}</th><th>{t('Maimai2.CirclePage.RequestTime')}</th><th>{t('Maimai2.CirclePage.Action')}</th></tr></thead>
                        <tbody>{requests.map((request) => (
                          <tr key={request.userCode}>
                            <td>{request.userProfile.userName}</td><td>{request.userProfile.classRank} / {request.userProfile.gradeRank}</td><td>{request.userProfile.playerRating}</td><td>{request.userProfile.lastPlayDate}</td><td>{request.requestTime}</td>
                            <td>
                              <ActionButton variant="outline-success" size="sm" className="horizon-margin" onClick={async () => { if (await mutate('api/game/maimai2/approveUserJoinCircle', 'ApproveJoinSuccess', 'ApproveJoinFailed', { userCode: request.userCode })) { await Promise.all([loadRequests(aimeId, requestPage), loadMembers(aimeId, memberPage)]); } }}>{t('Maimai2.CirclePage.Approve')}</ActionButton>
                              <ActionButton variant="outline-danger" size="sm" className="horizon-margin" onClick={async () => { if (await mutate('api/game/maimai2/rejectUserJoinCircle', 'RejectJoinSuccess', 'RejectJoinFailed', { userCode: request.userCode })) await loadRequests(aimeId, requestPage); }}>{t('Maimai2.CirclePage.Reject')}</ActionButton>
                            </td>
                          </tr>
                        ))}</tbody>
                      </table>
                      <CirclePager page={requestPage} total={requestTotal} onChange={(page) => void loadRequests(aimeId, page)} />
                    </div>
                  ) : <div className="notice notice-info">{t('Maimai2.CirclePage.NoJoinRequests')}</div>}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      <h3 className="page-heading mt-6">{t('Maimai2.CirclePage.PublicCircles')}</h3>
      <ActionButton size="sm" variant="primary" className="mb-6" onClick={() => { setIsModify(false); setEditorCircle(emptyCircle()); }}>{t('Maimai2.CirclePage.CreateCircle')}</ActionButton>
      {publicTotal > 0 ? (
        <div className="mb-6">
          <div className="flow-row">
            {publicCircles.map((circle) => (
              <div className="md:w-1/2 mb-4" key={circle.circleId}>
                <div className="panel relative h-full">
                  {!userCircleInfo?.joinedCircle && <ActionButton variant="primary" size="sm" className="absolute top-0 end-0 m-2" onClick={() => void mutate('api/game/maimai2/requestJoinCircle', 'JoinCircleSuccess', 'JoinCircleFailed', { circleId: circle.circleId })}>{t('Maimai2.CirclePage.Join')}</ActionButton>}
                  <div className="panel-body">
                    <h5 className="panel-title">{circle.circleName}</h5>
                    <h6 className="panel-subtitle mb-2 text-muted-foreground">{t('Maimai2.CirclePage.PlaceId')}: {circle.placeId}</h6>
                    <h6 className="panel-subtitle mb-2 text-muted-foreground">{t('Maimai2.CirclePage.Class')}: {circle.circleClass}</h6>
                    {circle.comment && <div className="panel"><div className="panel-body"><span className="comment-text">{circle.comment}</span></div></div>}
                  </div>
                </div>
              </div>
            ))}
          </div>
          <CirclePager page={publicPage} total={publicTotal} onChange={(page) => void loadPublic(aimeId, page)} />
        </div>
      ) : <div className="notice notice-info">{t('Maimai2.CirclePage.NoPublicCircles')}</div>}

      <CircleEditor circle={editorCircle} modify={isModify} onChange={setEditorCircle} onClose={() => setEditorCircle(null)} onSubmit={() => void submitEditor()} />
    </div>
  );
}
