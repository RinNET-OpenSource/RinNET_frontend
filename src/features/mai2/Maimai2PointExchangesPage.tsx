import { ActionButton, DismissButton } from '@/components/shared/Actions';
import { Inbox, ListFilter, LockKeyhole, Package, Search, TriangleAlert, X } from 'lucide-react';
import { useEffect, useMemo, useState, type KeyboardEvent } from 'react';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { api } from '@/lib/api/client';
import { notice } from '@/lib/message';
import { getCurrentUser, loadUser } from '@/lib/user';
import { assetsHost, enableImages } from '@/lib/utils';
import {
  MAIMAI2_EXCHANGE_TYPES,
  exchangeTypeKey,
  exchangeTypeLabel,
  type ApiResponse,
  type Maimai2ExchangeItem,
  type Maimai2ExchangeItemList,
  type Maimai2ServerMissionPointData,
  type Maimai2ServerMissionPointInfo,
  type Maimai2UserExchangeInfo,
  type Maimai2UserExchangeItem,
} from './server-mission-models';
import './Maimai2PointExchangesPage.css';

const PAGE_SIZE = 20;
const EMPTY_POINTS: Maimai2ServerMissionPointData = { totalPoints: 0, availablePoints: 0 };

function responseData<T>(response: ApiResponse<T>, failurePrefix: string): T | null {
  if (response?.status?.code === 92001 && response.data) return response.data;
  notice(`${failurePrefix}: [${response?.status?.code}] ${response?.status?.message}`);
  return null;
}

function itemTypeClass(item: Maimai2ExchangeItem): string {
  const key = exchangeTypeKey(item.itemType);
  return key ? `bg-${key === 'KaleidxScopeKey' ? 'kaleidxScopeKey' : key.toLowerCase()}` : 'bg-unknown';
}

function cardSizeClass(item: Maimai2ExchangeItem): string {
  const value = MAIMAI2_EXCHANGE_TYPES.find((entry) => entry.key === exchangeTypeKey(item.itemType))?.value;
  return value ? `col-type-${value}` : 'card-size-default';
}

function exchangeImage(item: Maimai2ExchangeItem): string {
  const key = exchangeTypeKey(item.itemType);
  let prefix = 'UI_Icon_';
  let directory = 'icon';
  let specialPath: string | null = null;

  switch (key) {
    case 'Plate':
      prefix = 'UI_Plate_';
      directory = 'nameplate';
      break;
    case 'Title':
      specialPath = 'assets/mai2/common/UI_CLC_Base_GetUserTitle.webp';
      break;
    case 'Icon':
      break;
    case 'Present':
      specialPath = 'assets/mai2/common/UI_CHR_Icon_Present.webp';
      break;
    case 'Character':
      prefix = 'UI_Chara_';
      directory = 'chara';
      break;
    case 'Partner':
      prefix = 'UI_Partner_';
      directory = 'partner';
      break;
    case 'Frame':
      prefix = 'UI_Frame_';
      directory = 'frame';
      break;
    case 'Ticket':
      specialPath = 'assets/mai2/common/UI_CMN_Tix_LinkTix_L.webp';
      break;
    case 'Mile':
      specialPath = 'assets/mai2/common/UI_CLC_Maimile.webp';
      break;
    case 'KaleidxScopeKey':
      specialPath = `assets/mai2/common/UI_KLD_DiscoverCourseKey_0${item.itemId}.webp`;
      break;
    case 'DXPass':
      specialPath = `assets/mai2/common/dxpass_${item.itemId}.webp`;
      break;
  }

  if (specialPath) return `${assetsHost}${specialPath}`;
  return `${assetsHost}assets/mai2/${directory}/${prefix}${String(item.itemId).padStart(6, '0')}.webp`;
}

function ExchangeConfirmDialog({
  item,
  points,
  onCancel,
  onConfirm,
}: {
  item: Maimai2ExchangeItem | null;
  points: number;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <Dialog open={item !== null} onOpenChange={(open) => !open && onCancel()}>
      <DialogContent
        aria-describedby={undefined}
        className="maimai2-point-exchange-confirm-dialog block dialog-viewport"
        onOpenAutoFocus={(event) => event.preventDefault()}
        onInteractOutside={(event) => event.preventDefault()}
        overlayClassName="maimai2-point-exchange-confirm-overlay dialog-shade"
        overlayUnstyled
        showCloseButton={false}
        unstyled
      >
        <div className="dialog-frame wide-frame centered-frame">
          <div className="dialog-panel">
            <div className="dialog-heading bg-dark text-light border-subdued">
              <DialogTitle asChild unstyled>
                <h5 className="dialog-caption">确认兑换</h5>
              </DialogTitle>
              <DismissButton
                aria-label="Close"
                onClick={onCancel}
              />
            </div>
            <div className="dialog-body bg-dark text-light">
              {item && (
                <div className="exchange-confirm">
                  <div className="flex items-center mb-6">
                    <div className="shrink-0 me-4">
                      <div className="placeholder-image flex justify-center items-center bg-dark border-subdued rounded-md">
                        <Package size="1em" className="text-[2rem] text-subdued" />
                      </div>
                    </div>
                    <div className="grow">
                      <h5 className="mb-1">{item.name}</h5>
                      <p className="fine-print text-subdued mb-0">
                        {item.description.split('\n').map((line, index, lines) => (
                          <span key={`${line}-${index}`}>
                            {line}
                            {index < lines.length - 1 && <br />}
                          </span>
                        ))}
                      </p>
                    </div>
                  </div>
                  <div className="info-row flex justify-between mb-2 p-2 bg-dark border-subdued rounded-md">
                    <span>兑换数量:</span>
                    <span className="font-bold">{item.itemCount} 个</span>
                  </div>
                  <div className="info-row flex justify-between mb-2 p-2 bg-dark border-subdued rounded-md">
                    <span>需要点数:</span>
                    <span className="font-bold text-warning">{item.costPoints} 点</span>
                  </div>
                  {item.stockCount >= 0 && (
                    <div className="info-row flex justify-between mb-2 p-2 bg-dark border-subdued rounded-md">
                      <span>库存:</span>
                      <span className="font-bold">{item.exchangedCount} / {item.stockCount}</span>
                    </div>
                  )}
                  <div className="info-row flex justify-between p-2 bg-dark border-subdued rounded-md">
                    <span>兑换后剩余:</span>
                    <span className="font-bold text-destructive">{points - item.costPoints} 点</span>
                  </div>
                  <div className="notice notice-warning mt-4 mb-0" role="alert">
                    <TriangleAlert size="1em" className="me-2" />
                    确认使用 {item.costPoints} 任务点数兑换此物品吗？
                  </div>
                </div>
              )}
            </div>
            <div className="dialog-actions bg-dark border-subdued">
              <ActionButton type="button" variant="outline-secondary" onClick={onCancel}>
                取消
              </ActionButton>
              {item && (
                <ActionButton type="button" variant="success" onClick={onConfirm}>
                  确认兑换
                </ActionButton>
              )}
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function Maimai2PointExchangesPanel({ onClose }: { onClose?: () => void }) {
  const [aimeId, setAimeId] = useState('');
  const [items, setItems] = useState<Maimai2ExchangeItem[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [page, setPage] = useState(0);
  const [filterItemType, setFilterItemType] = useState<number | null>(null);
  const [searchKeyword, setSearchKeyword] = useState('');
  const [onlyEnable, setOnlyEnable] = useState(true);
  const [points, setPoints] = useState<Maimai2ServerMissionPointData>(EMPTY_POINTS);
  const [userExchangeInfo, setUserExchangeInfo] = useState<Map<number, Maimai2UserExchangeItem>>(new Map());
  const [selectedItem, setSelectedItem] = useState<Maimai2ExchangeItem | null>(null);

  async function loadPoints(id: string) {
    try {
      const response = (await api.get('api/game/maimai2/userServerMissionPointInfo', {
        aimeId: id,
        page: 0,
        size: 1,
      })) as ApiResponse<Maimai2ServerMissionPointInfo>;
      const data = responseData(response, '获取玩家任务点数信息失败');
      if (data) setPoints(data.userPointData);
    } catch (error) {
      notice(String(error));
    }
  }

  async function loadUserExchangeInfo(id: string) {
    try {
      const response = (await api.get('api/game/maimai2/userExchangeItemDataInfo', {
        aimeId: id,
      })) as ApiResponse<Maimai2UserExchangeInfo>;
      const data = responseData(response, '获取玩家兑换物品信息失败');
      if (data) {
        setUserExchangeInfo(new Map(data.exchangeItemDataList.map((entry) => [entry.exchangedItemDataId, entry])));
      }
    } catch (error) {
      notice(String(error));
    }
  }

  async function loadItems(
    id: string,
    requestedPage: number,
    options: { type?: number | null; search?: string; enabled?: boolean } = {},
  ) {
    const type = options.type === undefined ? filterItemType : options.type;
    const search = options.search === undefined ? searchKeyword : options.search;
    const enabled = options.enabled === undefined ? onlyEnable : options.enabled;
    try {
      const response = (await api.get('api/game/maimai2/exchangeItemDataList', {
        aimeId: id,
        page: requestedPage,
        size: PAGE_SIZE,
        onlyEnable: enabled,
        filterItemType: type ?? 0,
        searchPattern: search,
      })) as ApiResponse<Maimai2ExchangeItemList>;
      const data = responseData(response, '获取兑换物品列表失败');
      if (data) {
        setItems(data.filterExchangeItemDataList);
        setPage(requestedPage);
        setTotalCount(data.filterListTotalCount);
      }
    } catch (error) {
      notice(String(error));
    }
  }

  async function loadAll(id: string, requestedPage: number) {
    await Promise.all([
      loadItems(id, requestedPage),
      loadUserExchangeInfo(id),
      loadPoints(id),
    ]);
  }

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        await loadUser();
        if (!active) return;
        const id = String(getCurrentUser()?.defaultCard?.extId ?? '');
        setAimeId(id);
        await loadAll(id, 0);
      } catch (error) {
        if (active) notice(String(error));
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const userExchangeCount = (itemId: number) => userExchangeInfo.get(itemId)?.exchangedTotalCount ?? 0;

  function canExchange(item: Maimai2ExchangeItem): boolean {
    if (!item.enable) return false;
    if (item.limitCount >= 0 && userExchangeCount(item.id) >= item.limitCount) return false;
    if (item.stockCount >= 0 && item.exchangedCount >= item.stockCount) return false;
    return points.availablePoints >= item.costPoints;
  }

  function cannotExchangeReason(item: Maimai2ExchangeItem): string {
    if (!item.enable) return '暂未开放';
    if (item.limitCount >= 0 && userExchangeCount(item.id) >= item.limitCount) return '已达兑换上限';
    if (item.stockCount >= 0 && item.exchangedCount >= item.stockCount) return '库存不足';
    if (points.availablePoints < item.costPoints) return '点数不足';
    return '无法兑换';
  }

  const maxPage = Math.ceil(totalCount / PAGE_SIZE) - 1;
  const pageNumbers = useMemo(() => {
    const numbers: number[] = [];
    const start = Math.max(0, page - 2);
    const end = Math.min(maxPage, page + 2);
    for (let value = start; value <= end; value += 1) numbers.push(value);
    return numbers;
  }, [maxPage, page]);

  function applyFilter() {
    void loadItems(aimeId, 0);
  }

  function handleSearchKey(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Enter') applyFilter();
  }

  async function confirmExchange() {
    if (!selectedItem) return;
    const exchanged = selectedItem;
    setSelectedItem(null);
    try {
      const response = (await api.post('api/game/maimai2/exchangeItem', {
        aimeId,
        exchangeId: exchanged.id,
      })) as ApiResponse<boolean>;
      if (response?.status?.code === 92001) {
        notice(`兑换 ${exchanged.name} 成功！`, 'success');
        await loadAll(aimeId, page);
      } else {
        responseData(response, '获取玩家兑换物品信息失败');
      }
    } catch (error) {
      notice(String(error));
    }
  }

  return (
    <div className="maimai2-point-exchanges-page w-full px-3 mt-4">
      <div className="flow-row mb-4">
        <div className="w-full">
          <div className="panel bg-dark border-subdued">
            <div className="panel-header bg-dark text-light border-subdued flex justify-between items-center">
              <h4 className="mb-0">任务点数兑换 - 舞萌DX</h4>
              <ActionButton
                type="button"
                size="sm" variant="outline-danger"
                onClick={() => onClose?.()}
              >
                <X size="1em" /> 关闭
              </ActionButton>
            </div>
            <div className="panel-body">
              <div className="flow-row items-end">
                <div className="md:w-1/2">
                  <label className="field-label text-light font-bold">物品类型筛选</label>
                  <select
                    className="choice-field bg-dark text-light border-subdued"
                    value={filterItemType ?? ''}
                    onChange={(event) => {
                      const type = event.target.value === '' ? null : Number(event.target.value);
                      setFilterItemType(type);
                      void loadItems(aimeId, 0, { type });
                    }}
                  >
                    <option value="">全部类型</option>
                    {MAIMAI2_EXCHANGE_TYPES.map((type) => (
                      <option value={type.value} key={type.value}>{type.label}</option>
                    ))}
                  </select>
                </div>
                <div className="md:w-1/2 text-end text-light">
                  <span className="me-4">我的可用任务点数: <span>{points.availablePoints}</span></span>
                </div>
              </div>
              <div className="flow-row items-end mt-2">
                <div className="md:w-2/3">
                  <label className="field-label text-light font-bold">物品名称/描述搜索</label>
                  <div className="field-group">
                    <span className="field-addon bg-dark text-light border-subdued"><Search size="1em" /></span>
                    <input
                      type="text"
                      className="field bg-dark text-light border-subdued"
                      placeholder="输入物品名称或描述关键字..."
                      value={searchKeyword}
                      onChange={(event) => setSearchKeyword(event.target.value)}
                      onKeyUp={handleSearchKey}
                    />
                  </div>
                </div>
                <div className="md:w-1/3 flex items-end">
                  <div className="check-row switch-row hide-completed-toggle">
                    <input
                      className="check-input"
                      type="checkbox"
                      role="switch"
                      id="onlyEnable"
                      checked={onlyEnable}
                      onChange={(event) => setOnlyEnable(event.target.checked)}
                    />
                    <label className="check-label" htmlFor="onlyEnable">只显示允许兑换的</label>
                  </div>
                  <ActionButton variant="outline-primary" className="w-1/2" onClick={applyFilter}>
                    <ListFilter size="1em" /> 应用筛选
                  </ActionButton>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="flow-row *:w-full min-[36rem]:*:w-1/2 md:*:w-1/3 min-[62rem]:*:w-1/4 min-[75rem]:*:w-1/5 [--gutter:1.5rem] mb-4">
        {items.map((item) => (
          <div className={cardSizeClass(item)} key={item.id}>
            <div className="panel h-full bg-dark text-light border-subdued exchange-card">
              <div
                className="panel-cover flex justify-center items-center p-4 bg-dark"
                style={{ minHeight: 120, height: 140 }}
              >
                {enableImages ? (
                  <img
                    src={exchangeImage(item)}
                    className="max-w-full h-auto exchange-item-img"
                    style={{ maxWidth: '100%', maxHeight: '100%', width: 'auto', height: 'auto', objectFit: 'contain' }}
                    alt={item.name}
                  />
                ) : (
                  <div
                    className="placeholder-image flex justify-center items-center"
                    style={{ maxWidth: '100%', maxHeight: '100%', width: 80, height: 80 }}
                  >
                    <Package size="1em" className="text-[clamp(1.75rem,3.4vw,2.5rem)] text-subdued" />
                  </div>
                )}
              </div>
              <div className="panel-body">
                <div className="flex justify-between items-start mb-2">
                  <h5 className="panel-title truncate mb-0" title={item.name}>{item.name}</h5>
                  <span className={`tag ${itemTypeClass(item)}`}>{exchangeTypeLabel(item.itemType)}</span>
                </div>
                <p className="panel-text fine-print text-subdued-strong text-truncate-2 mb-2" title={item.description}>
                  {item.description || '暂无描述'}
                </p>
                <div className="item-details fine-print">
                  <div className="flex justify-between mb-1"><span>兑换获得:</span><span className="font-bold">{item.itemCount} 个</span></div>
                  <div className="flex justify-between mb-1"><span>所需点数:</span><span className="font-bold text-warning">{item.costPoints} 点</span></div>
                  {item.limitCount >= 0 && (
                    <div className="flex justify-between mb-1">
                      <span>个人已换:</span>
                      <span className="font-bold">{userExchangeCount(item.id)} / {item.limitCount === -1 ? '∞' : item.limitCount}</span>
                    </div>
                  )}
                </div>
              </div>
              <div className="panel-footer bg-transparent border-subdued">
                {canExchange(item) ? (
                  <ActionButton variant="outline-success" className="w-full font-bold" onClick={() => setSelectedItem(item)}>兑换</ActionButton>
                ) : (
                  <ActionButton variant="secondary" className="w-full" disabled>
                    <LockKeyhole size="1em" className="me-2" />{cannotExchangeReason(item)}
                  </ActionButton>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>

      {items.length === 0 && (
        <div className="flow-row mt-12">
          <div className="w-full text-center text-light py-12">
            <Inbox size="1em" className="text-[clamp(1.75rem,3.4vw,2.5rem)] block mb-4" />
            <h5>暂无兑换物品</h5>
            <p className="text-subdued">当前筛选条件下没有可兑换的物品</p>
          </div>
        </div>
      )}

      {totalCount > PAGE_SIZE && (
        <div className="flow-row mt-6">
          <div className="w-full">
            <nav aria-label="兑换物品分页">
              <ul className="pager justify-center">
                <li className={`pager-entry${page === 0 ? ' disabled' : ''}`}>
                  <button type="button" className="pager-control bg-dark text-light border-subdued" aria-label="上一页" disabled={page === 0} onClick={() => void loadItems(aimeId, page - 1)}>
                    <span aria-hidden="true">«</span>
                  </button>
                </li>
                {pageNumbers.map((number) => (
                  <li className={`pager-entry${number === page ? ' active' : ''}`} key={number}>
                    <button
                      type="button"
                      aria-current={number === page ? 'page' : undefined}
                      className={`pager-control ${number === page ? 'bg-primary text-white' : 'bg-dark text-light border-subdued'}`}
                      onClick={() => void loadItems(aimeId, number)}
                    >
                      {number + 1}
                    </button>
                  </li>
                ))}
                <li className={`pager-entry${page >= maxPage ? ' disabled' : ''}`}>
                  <button type="button" className="pager-control bg-dark text-light border-subdued" aria-label="下一页" disabled={page >= maxPage} onClick={() => void loadItems(aimeId, page + 1)}>
                    <span aria-hidden="true">»</span>
                  </button>
                </li>
              </ul>
            </nav>
          </div>
        </div>
      )}

      <ExchangeConfirmDialog
        item={selectedItem}
        points={points.availablePoints}
        onCancel={() => setSelectedItem(null)}
        onConfirm={() => void confirmExchange()}
      />
    </div>
  );
}

export function Maimai2PointExchangesDialog({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  return (
    <Dialog open={open} onOpenChange={(value) => !value && onClose()}>
      <DialogContent
        aria-describedby={undefined}
        className="maimai2-point-exchange-outer-dialog block dialog-viewport"
        onInteractOutside={(event) => event.preventDefault()}
        overlayClassName="maimai2-point-exchange-outer-overlay dialog-shade"
        overlayUnstyled
        showCloseButton={false}
        unstyled
      >
        <DialogTitle className="sr-only">任务点数兑换 - 舞萌DX</DialogTitle>
        <div className="dialog-frame extra-wide-frame centered-frame">
          <div className="dialog-panel">
            <Maimai2PointExchangesPanel onClose={onClose} />
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function Maimai2PointExchangesPage() {
  return <Maimai2PointExchangesPanel />;
}
