/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  CalendarHeart,
  Check,
  Copy,
  Download,
  Expand,
  HeartHandshake,
  ImagePlus,
  MessageCircle,
  Plus,
  RotateCcw,
  Save,
  Search,
  Send,
  Share2,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import {
  GREETING_BACKDROPS,
  GREETING_TEMPLATE_PRESETS,
  GreetingCardAspectRatio,
  GreetingCardFontStyle,
  GreetingCardLayoutStyle,
  GreetingCategory,
  UPCOMING_FESTIVAL_REMINDERS,
  formatTaiwanDateStamp,
  getBackdropByKey,
  renderGreetingCardToCanvas,
} from './greetingCardCatalog';
import { FreeMediaAndBlessingSearchPanel } from './FreeMediaAndBlessingSearchPanel';

export type GreetingStudioTabId = 'studio' | 'search' | 'contacts' | 'gallery' | 'plan';
type ContactGroup = '家人長輩' | '摯友同學' | '客戶貴人' | '鄰里社團';

interface SubscriptionState {
  planName: string;
  monthlyPriceNtd: number;
  freeTrialDays: number;
  status: 'trial' | 'active_monthly';
  trialStartedAt: string;
  trialEndsAt: string;
  monthlyActivatedAt: string | null;
  nextBillingDate: string | null;
  subscriberName: string;
  subscriberPhone: string;
  subscriberEmail: string;
  autoRenew: boolean;
  billingHistory: Array<{
    id: string;
    createdAt: string;
    label: string;
    amountNtd: number;
    status: string;
    note: string;
  }>;
}

interface ContactRecord {
  id: string;
  name: string;
  salutation: string;
  group: ContactGroup;
  occasionLabel: string;
  occasionDate: string;
  lineOrPhone: string;
  note: string;
  lastGreetedAt: string | null;
}

interface SavedCardRecord {
  id: string;
  createdAt: string;
  category: string;
  occasion: string;
  backdropKey: string;
  layoutStyle: GreetingCardLayoutStyle;
  aspectRatio: GreetingCardAspectRatio;
  fontStyle: GreetingCardFontStyle;
  salutation: string;
  headline: string;
  message: string;
  signature: string;
  showDateStamp: boolean;
  textColor: string;
  scrimStrength: number;
  thumbnailDataUrl?: string;
  sentCount: number;
}

interface SendLogRecord {
  id: string;
  sentAt: string;
  contactId?: string;
  contactName: string;
  group: string;
  occasion: string;
  cardHeadline: string;
  channel: 'LINE' | '圖片下載' | '系統分享' | '複製祝福文';
  messagePreview: string;
}

interface GreetingStudioServerState {
  updatedAt: string;
  subscription: SubscriptionState;
  contacts: ContactRecord[];
  savedCards: SavedCardRecord[];
  sendLogs: SendLogRecord[];
}

export interface GreetingCardStudioViewProps {
  defaultDisplayName?: string;
  initialTab?: GreetingStudioTabId;
  onExit: () => void;
  exitLabel?: string;
}

const CATEGORIES: GreetingCategory[] = ['平時日常', '傳統節慶', '親友溫馨', '關懷打氣'];
const CONTACT_GROUPS: ContactGroup[] = ['家人長輩', '摯友同學', '客戶貴人', '鄰里社團'];

const LAYOUT_OPTIONS: Array<{ id: GreetingCardLayoutStyle; label: string }> = [
  { id: 'editorial', label: '雜誌光影全幅' },
  { id: 'classic_frame', label: '典雅金線賀框' },
  { id: 'cinema_bar', label: '電影留白底條' },
  { id: 'polaroid', label: '明信片白邊框' },
];

const RATIO_OPTIONS: Array<{ id: GreetingCardAspectRatio; label: string }> = [
  { id: '4:3', label: 'LINE 橫圖 4:3' },
  { id: '1:1', label: '方圖 1:1' },
  { id: '3:4', label: '直式海報 3:4' },
];

const FONT_OPTIONS: Array<{ id: GreetingCardFontStyle; label: string }> = [
  { id: 'serif', label: '典雅明體' },
  { id: 'calligraphy', label: '溫潤楷書' },
  { id: 'sans', label: '現代黑體' },
];

const TEXT_SWATCHES = [
  { color: '#FFFDF7', label: '暖象牙白' },
  { color: '#FEF3C7', label: '吉祥暖金' },
  { color: '#FDE2E4', label: '柔粉櫻花' },
  { color: '#E0F2FE', label: '晴空月白' },
  { color: '#1E293B', label: '深墨石板' },
];

function computeRemainingDays(isoDate: string | null | undefined): number {
  if (!isoDate) return 30;
  const diffMs = new Date(isoDate).getTime() - Date.now();
  return Math.max(0, Math.ceil(diffMs / (1000 * 60 * 60 * 24)));
}

function formatShortDate(isoDate: string | null | undefined): string {
  if (!isoDate) return '尚未問候';
  const d = new Date(isoDate);
  if (Number.isNaN(d.getTime())) return '—';
  return `${d.getFullYear()}/${String(d.getMonth() + 1).padStart(2, '0')}/${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

export const GreetingCardStudioView: React.FC<GreetingCardStudioViewProps> = ({
  defaultDisplayName = '',
  initialTab = 'studio',
  onExit,
  exitLabel = '返回主系統',
}) => {
  const [activeTab, setActiveTab] = useState<GreetingStudioTabId>(initialTab);
  const [studioState, setStudioState] = useState<GreetingStudioServerState | null>(null);
  const [loadingState, setLoadingState] = useState<boolean>(true);
  const [notice, setNotice] = useState<string | null>(null);
  const [savingAction, setSavingAction] = useState<boolean>(false);

  // Editor state
  const [selectedCategory, setSelectedCategory] = useState<GreetingCategory>('平時日常');
  const [occasion, setOccasion] = useState<string>('早安平安');
  const [backdropKey, setBackdropKey] = useState<string>('morning_sunlight');
  const [customPhotoUrl, setCustomPhotoUrl] = useState<string | null>(null);
  const [customPhotoName, setCustomPhotoName] = useState<string>('');
  const [layoutStyle, setLayoutStyle] = useState<GreetingCardLayoutStyle>('editorial');
  const [aspectRatio, setAspectRatio] = useState<GreetingCardAspectRatio>('4:3');
  const [fontStyle, setFontStyle] = useState<GreetingCardFontStyle>('serif');
  const [salutation, setSalutation] = useState<string>('親愛的家人與好朋友');
  const [headline, setHeadline] = useState<string>('早安平安・順心如意');
  const [message, setMessage] = useState<string>(
    '晨光微暖，沏一壺好茶。願您今天心情舒朗、諸事順遂，健康與微笑常伴左右。'
  );
  const [signature, setSignature] = useState<string>(
    defaultDisplayName && defaultDisplayName !== '現場貴賓'
      ? `${defaultDisplayName} 敬祝`
      : '摯友 敬祝'
  );
  const [showDateStamp, setShowDateStamp] = useState<boolean>(true);
  const [textColor, setTextColor] = useState<string>('#FFFDF7');
  const [scrimStrength, setScrimStrength] = useState<number>(48);
  const [photoZoom, setPhotoZoom] = useState<number>(1);
  const [photoOffsetY, setPhotoOffsetY] = useState<number>(0);
  const [fontScale, setFontScale] = useState<number>(1);
  const [selectedContactId, setSelectedContactId] = useState<string>('');
  const [lightboxOpen, setLightboxOpen] = useState<boolean>(false);
  const [lightboxDataUrl, setLightboxDataUrl] = useState<string>('');

  // Contact form state
  const [contactFilterGroup, setContactFilterGroup] = useState<'全部' | ContactGroup>('全部');
  const [newContactName, setNewContactName] = useState<string>('');
  const [newContactSalutation, setNewContactSalutation] = useState<string>('');
  const [newContactGroup, setNewContactGroup] = useState<ContactGroup>('家人長輩');
  const [newContactOccasion, setNewContactOccasion] = useState<string>('');
  const [newContactDate, setNewContactDate] = useState<string>('');
  const [newContactLine, setNewContactLine] = useState<string>('');
  const [newContactNote, setNewContactNote] = useState<string>('');

  // Subscription form state
  const [subName, setSubName] = useState<string>(
    defaultDisplayName && defaultDisplayName !== '現場貴賓' ? defaultDisplayName : ''
  );
  const [subPhone, setSubPhone] = useState<string>('');
  const [subEmail, setSubEmail] = useState<string>('');
  const [subAutoRenew, setSubAutoRenew] = useState<boolean>(true);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const loadedImageRef = useRef<HTMLImageElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const showToast = useCallback((msg: string) => {
    setNotice(msg);
    window.setTimeout(() => {
      setNotice((prev) => (prev === msg ? null : prev));
    }, 3600);
  }, []);

  const fetchState = useCallback(async () => {
    try {
      const resp = await fetch('/api/greeting-cards/state', { cache: 'no-store' });
      const data = (await resp.json()) as { ok?: boolean; state?: GreetingStudioServerState };
      if (data?.ok && data.state) {
        setStudioState(data.state);
        setSubName((prev) => prev || data.state!.subscription.subscriberName || '');
        setSubPhone((prev) => prev || data.state!.subscription.subscriberPhone || '');
        setSubEmail((prev) => prev || data.state!.subscription.subscriberEmail || '');
      }
    } catch {
      showToast('暫時無法連線至雲端圖卡庫，您仍可離線製作與下載高畫質圖卡。');
    } finally {
      setLoadingState(false);
    }
  }, [showToast]);

  useEffect(() => {
    fetchState();
  }, [fetchState]);

  const activeBackdrop = useMemo(() => getBackdropByKey(backdropKey), [backdropKey]);
  const activeImageSrc = customPhotoUrl || activeBackdrop.imageUrl;

  const redrawCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    renderGreetingCardToCanvas(
      canvas,
      {
        aspectRatio,
        layoutStyle,
        fontStyle,
        salutation,
        headline,
        message,
        signature,
        occasion,
        showDateStamp,
        textColor,
        scrimStrength,
        photoZoom,
        photoOffsetY,
        fontScale,
      },
      loadedImageRef.current
    );
  }, [
    aspectRatio,
    layoutStyle,
    fontStyle,
    salutation,
    headline,
    message,
    signature,
    occasion,
    showDateStamp,
    textColor,
    scrimStrength,
    photoZoom,
    photoOffsetY,
    fontScale,
  ]);

  useEffect(() => {
    let cancelled = false;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (cancelled) return;
      loadedImageRef.current = img;
      redrawCanvas();
    };
    img.onerror = () => {
      if (cancelled) return;
      loadedImageRef.current = null;
      redrawCanvas();
    };
    img.src = activeImageSrc;
    return () => {
      cancelled = true;
    };
  }, [activeImageSrc, redrawCanvas]);

  useEffect(() => {
    redrawCanvas();
  }, [redrawCanvas]);

  useEffect(() => {
    if (!lightboxOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lightboxOpen]);

  const handleUploadCustomPhoto = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setCustomPhotoUrl(reader.result);
        setCustomPhotoName(file.name);
        setPhotoZoom(1);
        setPhotoOffsetY(0);
        showToast(`已套用您的專屬照片「${file.name}」，可自由微調縮放與排版。`);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const applyPreset = (presetId: string) => {
    const preset = GREETING_TEMPLATE_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setSelectedCategory(preset.category);
    setOccasion(preset.occasion);
    if (!customPhotoUrl) {
      setBackdropKey(preset.backdropKey);
    } else {
      setBackdropKey(preset.backdropKey);
    }
    setLayoutStyle(preset.layoutStyle);
    setFontStyle(preset.fontStyle);
    setHeadline(preset.headline);
    setMessage(preset.message);
    if (!defaultDisplayName || defaultDisplayName === '現場貴賓') {
      setSignature(preset.signatureHint);
    }
    setTextColor(preset.textColor);
    setScrimStrength(preset.scrimStrength);
    setActiveTab('studio');
    showToast(`已套用「${preset.occasion}」專業問候圖卡模板。`);
  };

  const handleSelectContactForCard = (contact: ContactRecord) => {
    setSelectedContactId(contact.id);
    setSalutation(contact.salutation || `親愛的${contact.name}`);
    setActiveTab('studio');
    showToast(`已帶入「${contact.name}」的專屬稱呼，完成後可直接下載或傳送 LINE。`);
  };

  const logDelivery = async (channel: 'LINE' | '圖片下載' | '系統分享' | '複製祝福文') => {
    const targetContact = studioState?.contacts.find((c) => c.id === selectedContactId);
    try {
      const resp = await fetch('/api/greeting-cards/send-log', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contactId: targetContact?.id,
          contactName: targetContact?.name || salutation || '親朋好友',
          group: targetContact?.group || '親友群組',
          occasion,
          cardHeadline: headline,
          channel,
          messagePreview: `${salutation}：${message}`.slice(0, 120),
        }),
      });
      const data = (await resp.json()) as { ok?: boolean; state?: GreetingStudioServerState };
      if (data?.ok && data.state) {
        setStudioState(data.state);
      }
    } catch {
      // ignore offline log failure
    }
  };

  const handleDownloadPng = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    redrawCanvas();
    try {
      const dataUrl = canvas.toDataURL('image/png', 1.0);
      const link = document.createElement('a');
      const safeTitle = (headline || '暖心問候圖卡').replace(/[^\u4e00-\u9fa5a-zA-Z0-9_-]/g, '_');
      link.download = `${safeTitle}_${new Date().toISOString().slice(0, 10)}.png`;
      link.href = dataUrl;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      await logDelivery('圖片下載');
      showToast('已下載高畫質無浮水印照片圖卡（PNG），可直接傳送到 LINE 好友或家族群組。');
    } catch {
      showToast('圖片下載失敗，請再試一次。');
    }
  };

  const buildGreetingShareText = () => {
    const dateLine = showDateStamp ? `\n（${formatTaiwanDateStamp()}）` : '';
    return `${salutation}：\n【${headline}】\n${message}\n—— ${signature}${dateLine}`;
  };

  const handleCopyGreetingText = async () => {
    const text = buildGreetingShareText();
    try {
      await navigator.clipboard.writeText(text);
      await logDelivery('複製祝福文');
      showToast('已複製完整問候祝福訊息，可直接貼上到 LINE、簡訊或社群。');
    } catch {
      showToast('請手動複製下方問候內容。');
    }
  };

  const handleNativeShareCard = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    redrawCanvas();
    const shareText = buildGreetingShareText();

    try {
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob((b) => resolve(b), 'image/png', 0.96)
      );
      if (blob && typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
        const file = new File([blob], 'greeting-card.png', { type: 'image/png' });
        const navWithCanShare = navigator as Navigator & {
          canShare?: (data: ShareData) => boolean;
        };
        if (navWithCanShare.canShare && navWithCanShare.canShare({ files: [file] })) {
          await navigator.share({
            title: headline,
            text: shareText,
            files: [file],
          });
          await logDelivery('系統分享');
          showToast('已透過系統分享傳送照片圖卡給親友。');
          return;
        }
        await navigator.share({ title: headline, text: shareText });
        await logDelivery('系統分享');
        showToast('已開啟系統分享視窗。');
        return;
      }
      // Fallback: download PNG + copy text cleanly
      await handleDownloadPng();
      try {
        await navigator.clipboard.writeText(shareText);
      } catch {
        // ignore clipboard fallback
      }
      showToast('已為您下載高畫質圖卡並複製祝福文字，請至 LINE 選取相片傳送。');
    } catch {
      // User cancelled native share
    }
  };

  const handleOpenLineShare = async () => {
    const text = buildGreetingShareText();
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // ignore
    }
    await logDelivery('LINE');
    const encoded = encodeURIComponent(text);
    const link = document.createElement('a');
    link.href = `https://line.me/R/msg/text/?${encoded}`;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast('已開啟 LINE 傳送祝福文並完成紀錄，建議同步下載高畫質圖卡一併發送。');
  };

  const handleSaveCardToCloud = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    redrawCanvas();
    setSavingAction(true);
    try {
      // Create compact JPEG thumbnail for cloud gallery
      const thumbCanvas = document.createElement('canvas');
      const targetW = 480;
      const targetH = Math.round((canvas.height / canvas.width) * targetW);
      thumbCanvas.width = targetW;
      thumbCanvas.height = targetH;
      const tCtx = thumbCanvas.getContext('2d');
      if (tCtx) {
        tCtx.drawImage(canvas, 0, 0, targetW, targetH);
      }
      const thumbnailDataUrl = thumbCanvas.toDataURL('image/jpeg', 0.72);

      const resp = await fetch('/api/greeting-cards/cards', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          category: selectedCategory,
          occasion,
          backdropKey,
          layoutStyle,
          aspectRatio,
          fontStyle,
          salutation,
          headline,
          message,
          signature,
          showDateStamp,
          textColor,
          scrimStrength,
          thumbnailDataUrl,
        }),
      });
      const data = (await resp.json()) as { ok?: boolean; state?: GreetingStudioServerState };
      if (data?.ok && data.state) {
        setStudioState(data.state);
        showToast('已儲存至「雲端圖卡庫」，日後可隨時重新載入編輯或再次發送。');
      }
    } catch {
      showToast('儲存失敗，請稍後再試。');
    } finally {
      setSavingAction(false);
    }
  };

  const handleLoadSavedCard = (card: SavedCardRecord) => {
    setSelectedCategory(
      (CATEGORIES.includes(card.category as GreetingCategory)
        ? card.category
        : '平時日常') as GreetingCategory
    );
    setOccasion(card.occasion);
    setBackdropKey(card.backdropKey);
    setCustomPhotoUrl(null);
    setCustomPhotoName('');
    setLayoutStyle(card.layoutStyle);
    setAspectRatio(card.aspectRatio);
    setFontStyle(card.fontStyle);
    setSalutation(card.salutation);
    setHeadline(card.headline);
    setMessage(card.message);
    setSignature(card.signature);
    setShowDateStamp(card.showDateStamp);
    setTextColor(card.textColor);
    setScrimStrength(card.scrimStrength);
    setActiveTab('studio');
    showToast(`已載入作品「${card.headline}」，可直接微調稱呼或下載分享。`);
  };

  const handleDeleteSavedCard = async (cardId: string) => {
    try {
      const resp = await fetch(`/api/greeting-cards/cards/${encodeURIComponent(cardId)}`, {
        method: 'DELETE',
      });
      const data = (await resp.json()) as { ok?: boolean; state?: GreetingStudioServerState };
      if (data?.ok && data.state) {
        setStudioState(data.state);
        showToast('已從雲端圖卡庫移除該作品。');
      }
    } catch {
      showToast('刪除失敗，請稍後再試。');
    }
  };

  const handleAddContact = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newContactName.trim()) {
      showToast('請輸入親友姓名或群組名稱。');
      return;
    }
    setSavingAction(true);
    try {
      const resp = await fetch('/api/greeting-cards/contacts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: newContactName.trim(),
          salutation: newContactSalutation.trim() || `親愛的${newContactName.trim()}`,
          group: newContactGroup,
          occasionLabel: newContactOccasion.trim() || '平時問候與節慶祝福',
          occasionDate: newContactDate.trim() || '平時與佳節',
          lineOrPhone: newContactLine.trim() || 'LINE 好友',
          note: newContactNote.trim(),
        }),
      });
      const data = (await resp.json()) as { ok?: boolean; state?: GreetingStudioServerState };
      if (data?.ok && data.state) {
        setStudioState(data.state);
        setNewContactName('');
        setNewContactSalutation('');
        setNewContactOccasion('');
        setNewContactDate('');
        setNewContactLine('');
        setNewContactNote('');
        showToast('已新增親友至關懷名單。');
      }
    } catch {
      showToast('新增親友失敗，請稍後再試。');
    } finally {
      setSavingAction(false);
    }
  };

  const handleDeleteContact = async (contactId: string) => {
    try {
      const resp = await fetch(`/api/greeting-cards/contacts/${encodeURIComponent(contactId)}`, {
        method: 'DELETE',
      });
      const data = (await resp.json()) as { ok?: boolean; state?: GreetingStudioServerState };
      if (data?.ok && data.state) {
        setStudioState(data.state);
        if (selectedContactId === contactId) setSelectedContactId('');
        showToast('已移除該筆親友資料。');
      }
    } catch {
      showToast('刪除失敗，請稍後再試。');
    }
  };

  const handleActivateTrial = async () => {
    setSavingAction(true);
    try {
      const resp = await fetch('/api/greeting-cards/subscription/activate-trial', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subscriberName: subName.trim() || '體驗會員',
          subscriberPhone: subPhone.trim(),
          subscriberEmail: subEmail.trim(),
        }),
      });
      const data = (await resp.json()) as { ok?: boolean; state?: GreetingStudioServerState };
      if (data?.ok && data.state) {
        setStudioState(data.state);
        showToast('已啟用 30 天全功能免費體驗！期滿可選擇月租 NT$100 續用。');
      }
    } catch {
      showToast('體驗開通暫時失敗，請稍後再試。');
    } finally {
      setSavingAction(false);
    }
  };

  const handleSubscribeMonthly = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingAction(true);
    try {
      const resp = await fetch('/api/greeting-cards/subscription/subscribe-monthly', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subscriberName: subName.trim() || '月租正式會員',
          subscriberPhone: subPhone.trim(),
          subscriberEmail: subEmail.trim(),
          autoRenew: subAutoRenew,
        }),
      });
      const data = (await resp.json()) as { ok?: boolean; state?: GreetingStudioServerState };
      if (data?.ok && data.state) {
        setStudioState(data.state);
        showToast('已完成月租 NT$100／月正式方案登記，享有全年度無限製作與雲端保存！');
      }
    } catch {
      showToast('方案開通失敗，請稍後再試。');
    } finally {
      setSavingAction(false);
    }
  };

  const openLightboxPreview = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    redrawCanvas();
    try {
      setLightboxDataUrl(canvas.toDataURL('image/png', 1.0));
      setLightboxOpen(true);
    } catch {
      showToast('無法開啟全螢幕預覽。');
    }
  };

  const filteredPresets = useMemo(
    () => GREETING_TEMPLATE_PRESETS.filter((p) => p.category === selectedCategory),
    [selectedCategory]
  );

  const filteredContacts = useMemo(() => {
    const list = studioState?.contacts || [];
    if (contactFilterGroup === '全部') return list;
    return list.filter((c) => c.group === contactFilterGroup);
  }, [studioState, contactFilterGroup]);

  const subscription = studioState?.subscription;
  const trialRemainingDays = computeRemainingDays(subscription?.trialEndsAt);
  const isMonthlyActive = subscription?.status === 'active_monthly';

  return (
    <div className="min-h-screen bg-[#0D0E11] text-[#F5F2EB] flex flex-col">
      {/* Clean 3-Zone Top Navigation Bar */}
      <header className="sticky top-0 z-30 bg-[#0D0E11]/95 backdrop-blur-md border-b border-white/10">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          <div className="text-lg font-bold tracking-tight text-[#FAF7F0] whitespace-nowrap shrink-0">
            暖心光影圖卡館
          </div>

          <nav
            aria-label="主功能分頁"
            className="flex items-center gap-5 sm:gap-7 overflow-x-auto no-scrollbar text-sm font-medium"
          >
            {(
              [
                { id: 'studio', label: '圖卡製作台' },
                { id: 'search', label: '免費照片與祝賀詞搜尋' },
                { id: 'contacts', label: '親友關懷名單' },
                { id: 'gallery', label: '雲端圖卡庫' },
                { id: 'plan', label: '免費體驗與月租' },
              ] as const
            ).map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`py-2 whitespace-nowrap shrink-0 border-b-2 transition-colors cursor-pointer ${
                    active
                      ? 'border-[#E5B85B] text-[#FAF7F0] font-semibold'
                      : 'border-transparent text-zinc-400 hover:text-[#FAF7F0]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={onExit}
              className="px-4 py-2 text-xs font-semibold text-[#111215] bg-[#E5B85B] hover:bg-[#F0C875] rounded-lg transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>{exitLabel}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Quiet Inline Notice Toast */}
      {notice && (
        <div className="fixed bottom-5 right-5 z-50 max-w-md bg-[#1B1D24] border border-[#E5B85B]/50 text-[#FAF7F0] px-4 py-3 rounded-xl shadow-2xl text-sm flex items-start gap-2.5">
          <Check className="w-4 h-4 text-[#E5B85B] shrink-0 mt-0.5" />
          <span>{notice}</span>
        </div>
      )}

      {/* Main Content Container */}
      <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-8">
        {/* Compact Editorial Intro & Transparent Trial/Pricing Strip */}
        <section className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-6 border-b border-white/10">
          <div className="space-y-2 max-w-3xl">
            <p className="text-xs text-[#E5B85B] tracking-wide">
              親朋好友平時節慶關懷問候傳達訊息專業照片圖卡系統 · 免費體驗 30 天 · 期滿月租 NT$100
            </p>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#FAF7F0] text-balance">
              把思念與祝福，做成親朋好友捨不得刪的專業照片圖卡
            </h1>
            <p className="text-sm text-zinc-400 leading-relaxed">
              支援平時早安晚安、天冷叮嚀、生日祝福與各大傳統節慶，可套用精選實拍攝影或上傳自己的全家福與旅遊照，自動排版成高畫質無浮水印圖卡，一鍵傳送給 LINE 親友與長輩。
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-zinc-300 tabular-nums shrink-0">
            <div>
              <span className="text-zinc-500">目前方案：</span>
              <span className="text-[#FAF7F0] font-semibold">
                {isMonthlyActive
                  ? '正式月租會員（NT$100／月）'
                  : `30 天免費體驗中（剩餘 ${trialRemainingDays} 天）`}
              </span>
            </div>
            <span aria-hidden="true" className="text-zinc-700">
              ·
            </span>
            <div>
              <span className="text-zinc-500">已存圖卡：</span>
              <span className="text-[#FAF7F0] font-semibold">
                {studioState?.savedCards.length ?? 0} 張
              </span>
            </div>
            <span aria-hidden="true" className="text-zinc-700">
              ·
            </span>
            <div>
              <span className="text-zinc-500">親友名單：</span>
              <span className="text-[#FAF7F0] font-semibold">
                {studioState?.contacts.length ?? 0} 位
              </span>
            </div>
            <button
              type="button"
              onClick={() => setActiveTab('plan')}
              className="text-[#E5B85B] hover:text-[#F4D084] underline underline-offset-4 font-semibold cursor-pointer whitespace-nowrap"
            >
              查看 30 天免費體驗／月租 100 元
            </button>
          </div>
        </section>

        {/* TAB: FREE PHOTOS, ARTICLES & BLESSING SEARCH HUB */}
        {activeTab === 'search' && (
          <FreeMediaAndBlessingSearchPanel
            onNotify={showToast}
            onApplyPhotoToStudio={({ imageUrl, title, backdropKey: matchedKey }) => {
              if (matchedKey) {
                setCustomPhotoUrl(null);
                setCustomPhotoName('');
                setBackdropKey(matchedKey);
              } else {
                setCustomPhotoUrl(imageUrl);
                setCustomPhotoName(title);
              }
              setPhotoZoom(1);
              setPhotoOffsetY(0);
              setActiveTab('studio');
              showToast(`已將免費照片「${title}」套用到圖卡背景，您可直接調整文字並下載！`);
            }}
            onApplyArticleToStudio={({
              occasion: nextOccasion,
              headline: nextHeadline,
              message: nextMessage,
              signatureHint,
              backdropKey: nextBackdropKey,
              layoutStyle: nextLayoutStyle,
            }) => {
              setOccasion(nextOccasion);
              setHeadline(nextHeadline);
              setMessage(nextMessage);
              if (signatureHint && (!defaultDisplayName || defaultDisplayName === '現場貴賓')) {
                setSignature(signatureHint);
              }
              if (nextBackdropKey && !customPhotoUrl) {
                setBackdropKey(nextBackdropKey);
              }
              if (nextLayoutStyle) {
                setLayoutStyle(nextLayoutStyle);
              }
              setActiveTab('studio');
              showToast(`已套用「${nextHeadline}」至圖卡製作台，可直接下載高畫質圖卡或傳送 LINE！`);
            }}
          />
        )}

        {/* TAB 1: LIVE PHOTO CARD STUDIO */}
        {activeTab === 'studio' && (
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-8 items-start">
            {/* Left Dominant Anchor: Live High-Resolution Canvas Stage */}
            <div className="xl:col-span-7 space-y-5 xl:sticky xl:top-24">
              {/* Ratio & Layout Quick Switch Bar */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-1 p-1 bg-[#17191F] rounded-lg border border-white/10">
                  {RATIO_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setAspectRatio(opt.id)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                        aspectRatio === opt.id
                          ? 'bg-[#FAF7F0] text-[#111215]'
                          : 'text-zinc-400 hover:text-zinc-100'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={openLightboxPreview}
                  className="px-3 py-1.5 text-xs font-medium text-zinc-200 hover:text-white bg-[#17191F] hover:bg-[#22252E] border border-white/10 rounded-lg flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Expand className="w-3.5 h-3.5" />
                  <span>全螢幕檢視原圖</span>
                </button>
              </div>

              {/* Luminous Photo Card Stage */}
              <div className="bg-[#14161B] border border-white/10 rounded-2xl p-4 sm:p-6 flex items-center justify-center">
                <canvas
                  ref={canvasRef}
                  className="max-w-full max-h-[62vh] w-auto h-auto rounded-xl shadow-2xl border border-white/10"
                />
              </div>

              {/* Primary Export & Delivery Actions */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <button
                  type="button"
                  onClick={handleDownloadPng}
                  className="min-h-[44px] px-4 py-2.5 bg-[#E5B85B] hover:bg-[#F0C875] text-[#111215] font-semibold text-xs rounded-xl flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Download className="w-4 h-4 shrink-0" />
                  <span>下載高畫質圖卡</span>
                </button>

                <button
                  type="button"
                  onClick={handleNativeShareCard}
                  className="min-h-[44px] px-4 py-2.5 bg-[#1C2029] hover:bg-[#262B37] text-[#FAF7F0] border border-white/15 font-semibold text-xs rounded-xl flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Share2 className="w-4 h-4 shrink-0 text-[#E5B85B]" />
                  <span>直接分享傳送</span>
                </button>

                <button
                  type="button"
                  onClick={handleOpenLineShare}
                  className="min-h-[44px] px-4 py-2.5 bg-[#123624] hover:bg-[#194A32] text-emerald-100 border border-emerald-500/35 font-semibold text-xs rounded-xl flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <MessageCircle className="w-4 h-4 shrink-0 text-emerald-400" />
                  <span>LINE 傳送祝福</span>
                </button>

                <button
                  type="button"
                  disabled={savingAction}
                  onClick={handleSaveCardToCloud}
                  className="min-h-[44px] px-4 py-2.5 bg-[#1C2029] hover:bg-[#262B37] text-zinc-100 border border-white/15 font-semibold text-xs rounded-xl flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60"
                >
                  <Save className="w-4 h-4 shrink-0 text-zinc-300" />
                  <span>存至雲端圖卡庫</span>
                </button>
              </div>

              {/* Greeting Text Copy Helper */}
              <div className="bg-[#14161B] border border-white/10 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="text-xs text-zinc-300 leading-relaxed">
                  <span className="text-zinc-500">同步搭配祝福文字：</span>
                  {salutation}：{headline} — {message}
                </div>
                <button
                  type="button"
                  onClick={handleCopyGreetingText}
                  className="px-3.5 py-2 bg-[#1F232D] hover:bg-[#2A2F3D] border border-white/10 text-zinc-100 text-xs font-medium rounded-lg flex items-center gap-1.5 shrink-0 cursor-pointer whitespace-nowrap"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>複製文字</span>
                </button>
              </div>
            </div>

            {/* Right Structured Studio Inspector */}
            <div className="xl:col-span-5 space-y-6">
              {/* Block 1: Photography Backdrop & Personal Photo Upload */}
              <section className="bg-[#14161B] border border-white/10 rounded-2xl p-5 space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h2 className="text-base font-semibold text-[#FAF7F0]">
                      01. 選擇專業攝影底圖或上傳個人照片
                    </h2>
                    <p className="text-xs text-zinc-400 mt-0.5">
                      12 款免費高清實拍底圖、支援網路免費圖庫搜尋或上傳個人相片
                    </p>
                  </div>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleUploadCustomPhoto}
                    className="hidden"
                  />
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setActiveTab('search')}
                      className="px-3 py-2 bg-[#1C2029] hover:bg-[#262B37] border border-white/15 text-zinc-100 text-xs font-semibold rounded-lg flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                    >
                      <Search className="w-3.5 h-3.5 text-[#E5B85B]" />
                      <span>搜尋免費圖庫</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="px-3 py-2 bg-[#E5B85B]/15 hover:bg-[#E5B85B]/25 border border-[#E5B85B]/50 text-[#F4D084] text-xs font-semibold rounded-lg flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                    >
                      <ImagePlus className="w-4 h-4" />
                      <span>上傳照片</span>
                    </button>
                  </div>
                </div>

                {customPhotoUrl && (
                  <div className="flex items-center justify-between gap-3 px-3 py-2 bg-[#1B1F27] border border-[#E5B85B]/40 rounded-lg text-xs">
                    <span className="text-[#F4D084] truncate">
                      目前使用個人照片：{customPhotoName || '已上傳照片'}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setCustomPhotoUrl(null);
                        setCustomPhotoName('');
                      }}
                      className="text-zinc-300 hover:text-white flex items-center gap-1 shrink-0 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>換回精選底圖</span>
                    </button>
                  </div>
                )}

                <div className="grid grid-cols-3 gap-2.5">
                  {GREETING_BACKDROPS.map((item) => {
                    const selected = !customPhotoUrl && backdropKey === item.key;
                    return (
                      <button
                        key={item.key}
                        type="button"
                        onClick={() => {
                          setCustomPhotoUrl(null);
                          setCustomPhotoName('');
                          setBackdropKey(item.key);
                          setScrimStrength(item.recommendedScrim);
                        }}
                        className={`group text-left rounded-xl overflow-hidden border transition-all cursor-pointer ${
                          selected
                            ? 'border-[#E5B85B] ring-1 ring-[#E5B85B]'
                            : 'border-white/10 hover:border-white/30'
                        }`}
                      >
                        <div
                          className="aspect-[4/3] w-full overflow-hidden relative"
                          style={{ background: item.fallbackGradient }}
                        >
                          <img
                            src={item.imageUrl}
                            alt={item.label}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                          />
                        </div>
                        <div className="p-2 bg-[#111318]">
                          <div className="text-xs font-semibold text-[#FAF7F0] truncate">
                            {item.label}
                          </div>
                          <div className="text-[11px] text-zinc-400 truncate">{item.mood}</div>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Photo Zoom & Framing Sliders */}
                <div className="grid grid-cols-2 gap-4 pt-2 border-t border-white/10">
                  <label className="space-y-1 text-xs text-zinc-300">
                    <div className="flex justify-between">
                      <span>照片縮放</span>
                      <span className="tabular-nums text-zinc-400">{Math.round(photoZoom * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min={1}
                      max={1.6}
                      step={0.05}
                      value={photoZoom}
                      onChange={(e) => setPhotoZoom(Number(e.target.value))}
                      className="w-full accent-[#E5B85B] cursor-pointer"
                    />
                  </label>
                  <label className="space-y-1 text-xs text-zinc-300">
                    <div className="flex justify-between">
                      <span>畫面柔光遮罩</span>
                      <span className="tabular-nums text-zinc-400">{scrimStrength}%</span>
                    </div>
                    <input
                      type="range"
                      min={15}
                      max={80}
                      step={2}
                      value={scrimStrength}
                      onChange={(e) => setScrimStrength(Number(e.target.value))}
                      className="w-full accent-[#E5B85B] cursor-pointer"
                    />
                  </label>
                </div>
              </section>

              {/* Block 2: Quick Festival & Daily Greeting Templates */}
              <section className="bg-[#14161B] border border-white/10 rounded-2xl p-5 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="text-base font-semibold text-[#FAF7F0]">
                      02. 一鍵套用平時關懷與節慶賀詞
                    </h2>
                    <p className="text-xs text-zinc-400 mt-0.5">
                      涵蓋早安晚安、天冷加衣、各大節慶、生日與感恩打氣
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab('search')}
                    className="text-xs text-[#E5B85B] hover:underline font-semibold shrink-0 cursor-pointer whitespace-nowrap pt-0.5"
                  >
                    搜尋更多文章與祝賀詞
                  </button>
                </div>

                <div className="flex items-center gap-1 p-1 bg-[#1B1D24] rounded-lg border border-white/10 overflow-x-auto">
                  {CATEGORIES.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setSelectedCategory(cat)}
                      className={`flex-1 px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                        selectedCategory === cat
                          ? 'bg-[#E5B85B] text-[#111215] font-semibold'
                          : 'text-zinc-400 hover:text-zinc-100'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-2 gap-2">
                  {filteredPresets.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => applyPreset(preset.id)}
                      className={`p-3 rounded-xl text-left border transition-colors cursor-pointer ${
                        occasion === preset.occasion && headline === preset.headline
                          ? 'bg-[#222019] border-[#E5B85B]/70 text-[#FAF7F0]'
                          : 'bg-[#191B22] hover:bg-[#20232C] border-white/10 text-zinc-200'
                      }`}
                    >
                      <div className="text-xs font-semibold text-[#F4D084]">{preset.occasion}</div>
                      <div className="text-xs text-zinc-300 truncate mt-0.5">{preset.headline}</div>
                    </button>
                  ))}
                </div>
              </section>

              {/* Block 3: Personalized Copy, Contact Binding & Typography */}
              <section className="bg-[#14161B] border border-white/10 rounded-2xl p-5 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-base font-semibold text-[#FAF7F0]">
                    03. 專屬稱呼、祝福內容與版面微調
                  </h2>
                  <button
                    type="button"
                    onClick={() => setActiveTab('contacts')}
                    className="text-xs text-[#E5B85B] hover:underline cursor-pointer whitespace-nowrap"
                  >
                    管理親友名單
                  </button>
                </div>

                {/* Quick Contact Selector */}
                <label className="block space-y-1">
                  <span className="text-xs text-zinc-400">快速帶入親友專屬稱呼（選填）</span>
                  <select
                    value={selectedContactId}
                    onChange={(e) => {
                      const cid = e.target.value;
                      setSelectedContactId(cid);
                      const found = studioState?.contacts.find((c) => c.id === cid);
                      if (found) {
                        setSalutation(found.salutation || `親愛的${found.name}`);
                      }
                    }}
                    className="w-full min-h-[42px] px-3 py-2 rounded-lg bg-white text-black text-sm font-medium border border-zinc-300 focus:outline-none focus:ring-2 focus:ring-[#E5B85B]"
                  >
                    <option value="">自訂稱呼（不綁定特定親友）</option>
                    {(studioState?.contacts || []).map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}（{c.group} · 稱呼：{c.salutation}）
                      </option>
                    ))}
                  </select>
                </label>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="block space-y-1">
                    <span className="text-xs text-zinc-400">收件親友稱呼</span>
                    <input
                      type="text"
                      value={salutation}
                      onChange={(e) => setSalutation(e.target.value)}
                      placeholder="例如：親愛的媽媽、王大哥"
                      className="w-full min-h-[40px] px-3 py-2 rounded-lg bg-white text-black text-sm border border-zinc-300 focus:outline-none focus:ring-2 focus:ring-[#E5B85B]"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs text-zinc-400">節慶／問候主題</span>
                    <input
                      type="text"
                      value={occasion}
                      onChange={(e) => setOccasion(e.target.value)}
                      placeholder="例如：早安平安、中秋團圓"
                      className="w-full min-h-[40px] px-3 py-2 rounded-lg bg-white text-black text-sm border border-zinc-300 focus:outline-none focus:ring-2 focus:ring-[#E5B85B]"
                    />
                  </label>
                </div>

                <label className="block space-y-1">
                  <span className="text-xs text-zinc-400">圖卡大標題</span>
                  <input
                    type="text"
                    value={headline}
                    onChange={(e) => setHeadline(e.target.value)}
                    placeholder="輸入醒目暖心的問候標題"
                    className="w-full min-h-[42px] px-3 py-2 rounded-lg bg-white text-black text-sm font-semibold border border-zinc-300 focus:outline-none focus:ring-2 focus:ring-[#E5B85B]"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-xs text-zinc-400">關懷祝福內文</span>
                  <textarea
                    rows={3}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="寫下想對親朋好友傳達的暖心關懷..."
                    className="w-full px-3 py-2 rounded-lg bg-white text-black text-sm border border-zinc-300 focus:outline-none focus:ring-2 focus:ring-[#E5B85B]"
                  />
                </label>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
                  <label className="block space-y-1">
                    <span className="text-xs text-zinc-400">落款署名</span>
                    <input
                      type="text"
                      value={signature}
                      onChange={(e) => setSignature(e.target.value)}
                      placeholder="例如：王小明 敬祝"
                      className="w-full min-h-[40px] px-3 py-2 rounded-lg bg-white text-black text-sm border border-zinc-300 focus:outline-none focus:ring-2 focus:ring-[#E5B85B]"
                    />
                  </label>
                  <label className="flex items-center gap-2 min-h-[40px] px-3 bg-[#1B1D24] border border-white/10 rounded-lg text-xs text-zinc-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={showDateStamp}
                      onChange={(e) => setShowDateStamp(e.target.checked)}
                      className="w-4 h-4 accent-[#E5B85B]"
                    />
                    <span>自動加上今日日期戳記</span>
                  </label>
                </div>

                {/* Layout Style & Typography */}
                <div className="space-y-3 pt-2 border-t border-white/10">
                  <div className="space-y-1.5">
                    <span className="text-xs text-zinc-400">版面風格</span>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {LAYOUT_OPTIONS.map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setLayoutStyle(opt.id)}
                          className={`py-2 px-2.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${
                            layoutStyle === opt.id
                              ? 'bg-[#FAF7F0] text-[#111215] border-[#FAF7F0] font-semibold'
                              : 'bg-[#191B22] text-zinc-300 border-white/10 hover:border-white/25'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
                    <div className="space-y-1.5">
                      <span className="text-xs text-zinc-400">字體風格</span>
                      <div className="grid grid-cols-3 gap-1.5">
                        {FONT_OPTIONS.map((f) => (
                          <button
                            key={f.id}
                            type="button"
                            onClick={() => setFontStyle(f.id)}
                            className={`py-1.5 px-2 text-xs font-medium rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${
                              fontStyle === f.id
                                ? 'bg-[#E5B85B] text-[#111215] border-[#E5B85B] font-semibold'
                                : 'bg-[#191B22] text-zinc-300 border-white/10 hover:border-white/25'
                            }`}
                          >
                            {f.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <span className="text-xs text-zinc-400">主標文字色彩</span>
                      <div className="flex items-center gap-2">
                        {TEXT_SWATCHES.map((sw) => (
                          <button
                            key={sw.color}
                            type="button"
                            title={sw.label}
                            onClick={() => setTextColor(sw.color)}
                            className={`w-7 h-7 rounded-full border-2 transition-transform cursor-pointer ${
                              textColor === sw.color
                                ? 'border-[#E5B85B] scale-110'
                                : 'border-white/25'
                            }`}
                            style={{ backgroundColor: sw.color }}
                          />
                        ))}
                      </div>
                    </div>
                  </div>

                  <label className="block space-y-1 text-xs text-zinc-300">
                    <div className="flex justify-between">
                      <span>字體放大比例（長輩友善閱讀）</span>
                      <span className="tabular-nums text-zinc-400">{Math.round(fontScale * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min={0.85}
                      max={1.25}
                      step={0.05}
                      value={fontScale}
                      onChange={(e) => setFontScale(Number(e.target.value))}
                      className="w-full accent-[#E5B85B] cursor-pointer"
                    />
                  </label>
                </div>
              </section>
            </div>
          </div>
        )}

        {/* TAB 2: CONTACTS & FESTIVAL CARE LOGS */}
        {activeTab === 'contacts' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Left: Contact Directory */}
            <div className="lg:col-span-7 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-xl font-bold text-[#FAF7F0]">親朋好友關懷通訊錄</h2>
                  <p className="text-xs text-zinc-400 mt-0.5">
                    點選任一位親友即可自動帶入專屬稱呼製作圖卡，系統同步記錄上次問候日期
                  </p>
                </div>

                <div className="flex items-center gap-1 p-1 bg-[#14161B] border border-white/10 rounded-lg overflow-x-auto">
                  {(['全部', ...CONTACT_GROUPS] as const).map((g) => (
                    <button
                      key={g}
                      type="button"
                      onClick={() => setContactFilterGroup(g)}
                      className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                        contactFilterGroup === g
                          ? 'bg-[#FAF7F0] text-[#111215] font-semibold'
                          : 'text-zinc-400 hover:text-zinc-100'
                      }`}
                    >
                      {g}
                    </button>
                  ))}
                </div>
              </div>

              {loadingState ? (
                <div className="p-8 text-center text-sm text-zinc-400 bg-[#14161B] border border-white/10 rounded-2xl">
                  正在載入親友關懷名單...
                </div>
              ) : filteredContacts.length === 0 ? (
                <div className="p-8 text-center text-sm text-zinc-400 bg-[#14161B] border border-white/10 rounded-2xl">
                  此分組尚無親友名單，請從右側表單新增第一位重要親友。
                </div>
              ) : (
                <div className="divide-y divide-white/10 bg-[#14161B] border border-white/10 rounded-2xl overflow-hidden">
                  {filteredContacts.map((contact) => (
                    <div
                      key={contact.id}
                      className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-white/[0.02] transition-colors"
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-400">
                          <span className="text-base font-semibold text-[#FAF7F0]">
                            {contact.name}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="text-[#E5B85B]">{contact.group}</span>
                          <span aria-hidden="true">·</span>
                          <span>稱呼：{contact.salutation}</span>
                        </div>
                        <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-400 tabular-nums">
                          <span>提醒：{contact.occasionLabel}（{contact.occasionDate}）</span>
                          <span aria-hidden="true">·</span>
                          <span>聯絡：{contact.lineOrPhone}</span>
                          <span aria-hidden="true">·</span>
                          <span>上次問候：{formatShortDate(contact.lastGreetedAt)}</span>
                        </div>
                        {contact.note && (
                          <p className="text-xs text-zinc-500 truncate">{contact.note}</p>
                        )}
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleSelectContactForCard(contact)}
                          className="px-3.5 py-2 bg-[#E5B85B] hover:bg-[#F0C875] text-[#111215] text-xs font-semibold rounded-lg flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                        >
                          <Send className="w-3.5 h-3.5" />
                          <span>製作專屬圖卡</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteContact(contact.id)}
                          aria-label={`刪除 ${contact.name}`}
                          className="p-2 text-zinc-400 hover:text-rose-400 hover:bg-rose-500/10 rounded-lg transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Delivery History */}
              <div className="bg-[#14161B] border border-white/10 rounded-2xl p-5 space-y-4">
                <h3 className="text-base font-semibold text-[#FAF7F0]">最近問候傳送紀錄</h3>
                {(studioState?.sendLogs || []).length === 0 ? (
                  <p className="text-xs text-zinc-400">尚無發送紀錄，完成圖卡下載或 LINE 分享後會自動記錄於此。</p>
                ) : (
                  <div className="divide-y divide-white/10">
                    {(studioState?.sendLogs || []).slice(0, 8).map((log) => (
                      <div key={log.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                        <div className="space-y-0.5 min-w-0">
                          <div className="text-zinc-200 font-medium">
                            {log.contactName} · {log.occasion} · {log.cardHeadline}
                          </div>
                          <div className="text-zinc-500 truncate">{log.messagePreview}</div>
                        </div>
                        <div className="text-zinc-400 tabular-nums shrink-0 whitespace-nowrap">
                          {log.channel} · {formatShortDate(log.sentAt)}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Right: Add Contact Form & Upcoming Festival Reminders */}
            <div className="lg:col-span-5 space-y-6">
              <form
                onSubmit={handleAddContact}
                className="bg-[#14161B] border border-white/10 rounded-2xl p-5 space-y-4"
              >
                <div className="flex items-center gap-2">
                  <Users className="w-4 h-4 text-[#E5B85B]" />
                  <h3 className="text-base font-semibold text-[#FAF7F0]">新增關懷親友或群組</h3>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="block space-y-1">
                    <span className="text-xs text-zinc-400">親友姓名或群組名稱 *</span>
                    <input
                      type="text"
                      required
                      value={newContactName}
                      onChange={(e) => setNewContactName(e.target.value)}
                      placeholder="例如：陳叔叔、家族群組"
                      className="w-full min-h-[40px] px-3 py-2 rounded-lg bg-white text-black text-sm border border-zinc-300"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs text-zinc-400">圖卡專屬稱呼</span>
                    <input
                      type="text"
                      value={newContactSalutation}
                      onChange={(e) => setNewContactSalutation(e.target.value)}
                      placeholder="例如：敬愛的陳叔叔"
                      className="w-full min-h-[40px] px-3 py-2 rounded-lg bg-white text-black text-sm border border-zinc-300"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="block space-y-1">
                    <span className="text-xs text-zinc-400">關係分組</span>
                    <select
                      value={newContactGroup}
                      onChange={(e) => setNewContactGroup(e.target.value as ContactGroup)}
                      className="w-full min-h-[40px] px-3 py-2 rounded-lg bg-white text-black text-sm border border-zinc-300"
                    >
                      {CONTACT_GROUPS.map((g) => (
                        <option key={g} value={g}>
                          {g}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs text-zinc-400">LINE 暱稱或電話</span>
                    <input
                      type="text"
                      value={newContactLine}
                      onChange={(e) => setNewContactLine(e.target.value)}
                      placeholder="LINE 群組或手機號碼"
                      className="w-full min-h-[40px] px-3 py-2 rounded-lg bg-white text-black text-sm border border-zinc-300"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="block space-y-1">
                    <span className="text-xs text-zinc-400">重要日子／提醒事項</span>
                    <input
                      type="text"
                      value={newContactOccasion}
                      onChange={(e) => setNewContactOccasion(e.target.value)}
                      placeholder="例如：生日、農曆年節"
                      className="w-full min-h-[40px] px-3 py-2 rounded-lg bg-white text-black text-sm border border-zinc-300"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs text-zinc-400">提醒日期</span>
                    <input
                      type="text"
                      value={newContactDate}
                      onChange={(e) => setNewContactDate(e.target.value)}
                      placeholder="例如：10 月 12 日、每週日"
                      className="w-full min-h-[40px] px-3 py-2 rounded-lg bg-white text-black text-sm border border-zinc-300"
                    />
                  </label>
                </div>

                <label className="block space-y-1">
                  <span className="text-xs text-zinc-400">偏好備註（選填）</span>
                  <input
                    type="text"
                    value={newContactNote}
                    onChange={(e) => setNewContactNote(e.target.value)}
                    placeholder="例如：喜歡大字清晰、花卉或茶席照片"
                    className="w-full min-h-[40px] px-3 py-2 rounded-lg bg-white text-black text-sm border border-zinc-300"
                  />
                </label>

                <button
                  type="submit"
                  disabled={savingAction}
                  className="w-full min-h-[44px] py-2.5 px-4 bg-[#E5B85B] hover:bg-[#F0C875] text-[#111215] font-semibold text-sm rounded-xl flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
                >
                  <Plus className="w-4 h-4" />
                  <span>加入親友關懷名單</span>
                </button>
              </form>

              {/* Festival Reminder Calendar */}
              <div className="bg-[#14161B] border border-white/10 rounded-2xl p-5 space-y-4">
                <div className="flex items-center gap-2">
                  <CalendarHeart className="w-4 h-4 text-[#E5B85B]" />
                  <h3 className="text-base font-semibold text-[#FAF7F0]">近期節慶與關懷提醒</h3>
                </div>
                <div className="divide-y divide-white/10">
                  {UPCOMING_FESTIVAL_REMINDERS.map((item) => (
                    <div key={item.id} className="py-3.5 first:pt-0 last:pb-0 space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="text-sm font-semibold text-[#FAF7F0]">
                          {item.title}
                          <span className="text-xs font-normal text-zinc-400 ml-2">
                            · {item.timingLabel}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => applyPreset(item.presetId)}
                          className="text-xs font-semibold text-[#E5B85B] hover:text-[#F4D084] cursor-pointer whitespace-nowrap"
                        >
                          立即套用
                        </button>
                      </div>
                      <p className="text-xs text-zinc-400 leading-relaxed">{item.suggestion}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: CLOUD SAVED GALLERY */}
        {activeTab === 'gallery' && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-xl font-bold text-[#FAF7F0]">我的雲端照片圖卡庫</h2>
                <p className="text-xs text-zinc-400 mt-0.5">
                  已儲存的問候圖卡隨時可重新載入替換親友稱呼，免重頭排版
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveTab('studio')}
                className="px-4 py-2 bg-[#E5B85B] hover:bg-[#F0C875] text-[#111215] text-xs font-semibold rounded-lg cursor-pointer whitespace-nowrap"
              >
                製作新圖卡
              </button>
            </div>

            {(studioState?.savedCards || []).length === 0 ? (
              <div className="p-12 text-center bg-[#14161B] border border-white/10 rounded-2xl space-y-3">
                <p className="text-sm text-zinc-300">目前雲端圖卡庫尚未有作品。</p>
                <button
                  type="button"
                  onClick={() => setActiveTab('studio')}
                  className="px-4 py-2 bg-[#E5B85B] text-[#111215] text-xs font-semibold rounded-lg cursor-pointer"
                >
                  前往製作第一張照片圖卡
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {(studioState?.savedCards || []).map((card) => {
                  const bd = getBackdropByKey(card.backdropKey);
                  return (
                    <article
                      key={card.id}
                      className="bg-[#14161B] border border-white/10 rounded-2xl overflow-hidden flex flex-col"
                    >
                      <div
                        className="aspect-[4/3] w-full relative overflow-hidden"
                        style={{ background: bd.fallbackGradient }}
                      >
                        <img
                          src={card.thumbnailDataUrl || bd.imageUrl}
                          alt={card.headline}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                        {!card.thumbnailDataUrl && (
                          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent p-4 flex flex-col justify-end">
                            <div className="text-xs text-[#F4D084]">{card.salutation}</div>
                            <div className="text-lg font-bold text-white">{card.headline}</div>
                          </div>
                        )}
                      </div>

                      <div className="p-4 flex-1 flex flex-col justify-between gap-4">
                        <div className="space-y-1.5">
                          <div className="text-xs text-zinc-400">
                            {card.category} · {card.occasion} · {formatShortDate(card.createdAt)}
                          </div>
                          <h3 className="text-base font-semibold text-[#FAF7F0]">{card.headline}</h3>
                          <p className="text-xs text-zinc-400 line-clamp-2 leading-relaxed">
                            {card.message}
                          </p>
                        </div>

                        <div className="flex items-center justify-between gap-2 pt-3 border-t border-white/10">
                          <button
                            type="button"
                            onClick={() => handleLoadSavedCard(card)}
                            className="flex-1 py-2 px-3 bg-[#1E222B] hover:bg-[#292F3B] text-[#FAF7F0] text-xs font-semibold rounded-lg transition-colors cursor-pointer"
                          >
                            載入編輯與分享
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteSavedCard(card.id)}
                            aria-label={`刪除 ${card.headline}`}
                            className="p-2 text-zinc-400 hover:text-rose-400 hover:bg-rose-500/10 rounded-lg transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* TAB 4: 30-DAY FREE TRIAL & NT$100/MONTH SUBSCRIPTION */}
        {activeTab === 'plan' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-7 space-y-6">
              {/* Plan Comparison Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div className="bg-[#14161B] border border-white/15 rounded-2xl p-6 space-y-4">
                  <div className="text-xs text-zinc-400">新朋友立即試用</div>
                  <h2 className="text-xl font-bold text-[#FAF7F0]">30 天全功能免費體驗</h2>
                  <div className="flex items-baseline gap-1.5 tabular-nums">
                    <span className="text-3xl font-bold text-[#FAF7F0]">NT$0</span>
                    <span className="text-xs text-zinc-400">／ 前 30 天完全免費</span>
                  </div>
                  <ul className="space-y-2.5 text-sm text-zinc-300 pt-2 border-t border-white/10">
                    <li>無浮水印高畫質照片圖卡無限製作與下載</li>
                    <li>自由上傳個人手機相片、家人合照與旅遊風景</li>
                    <li>內建平時問候與傳統節慶 16 大專業文案範本</li>
                    <li>體驗期間可建立親友關懷通訊錄與發送紀錄</li>
                  </ul>
                  <button
                    type="button"
                    disabled={savingAction}
                    onClick={handleActivateTrial}
                    className="w-full min-h-[44px] py-2.5 px-4 bg-[#222630] hover:bg-[#2D323F] border border-white/15 text-[#FAF7F0] text-sm font-semibold rounded-xl transition-colors cursor-pointer disabled:opacity-60"
                  >
                    {isMonthlyActive ? '您已是正式月租會員' : '重新確認／啟用 30 天免費體驗'}
                  </button>
                </div>

                <div className="bg-[#191713] border border-[#E5B85B]/70 rounded-2xl p-6 space-y-4">
                  <div className="text-xs text-[#E5B85B] font-semibold">
                    體驗滿意再訂閱 · 每天不到 3.5 元
                  </div>
                  <h2 className="text-xl font-bold text-[#FAF7F0]">平時節慶關懷月租方案</h2>
                  <div className="flex items-baseline gap-1.5 tabular-nums">
                    <span className="text-3xl font-bold text-[#E5B85B]">NT$100</span>
                    <span className="text-xs text-zinc-300">／ 每月（隨時可取消）</span>
                  </div>
                  <ul className="space-y-2.5 text-sm text-zinc-200 pt-2 border-t border-[#E5B85B]/25">
                    <li>全年度 24 節氣、農曆大節與日常高清攝影圖庫</li>
                    <li>專屬雲端圖卡庫永久保存，隨時替換親友稱呼再發</li>
                    <li>無限親友分組通訊錄、生日與節慶到期暖心提醒</li>
                    <li>支援 4:3 LINE 橫圖、1:1 方圖與 3:4 直式高畫質海報</li>
                  </ul>
                  <div className="text-xs text-zinc-400 tabular-nums pt-1">
                    {isMonthlyActive
                      ? `目前已開通正式月租 · 下次計費日：${formatShortDate(subscription?.nextBillingDate)}`
                      : `目前免費體驗剩餘 ${trialRemainingDays} 天 · 到期日：${formatShortDate(subscription?.trialEndsAt)}`}
                  </div>
                </div>
              </div>

              {/* Billing & Activation History */}
              <div className="bg-[#14161B] border border-white/10 rounded-2xl p-5 space-y-4">
                <h3 className="text-base font-semibold text-[#FAF7F0]">體驗與月租開通紀錄</h3>
                <div className="divide-y divide-white/10">
                  {(subscription?.billingHistory || []).map((item) => (
                    <div
                      key={item.id}
                      className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                    >
                      <div className="space-y-0.5">
                        <div className="text-zinc-100 font-semibold">
                          {item.label} · {item.status}
                        </div>
                        <div className="text-zinc-400">{item.note}</div>
                      </div>
                      <div className="text-zinc-300 tabular-nums shrink-0 whitespace-nowrap font-semibold">
                        NT${item.amountNtd} · {formatShortDate(item.createdAt)}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Right: Monthly Subscription Enrollment Form */}
            <form
              onSubmit={handleSubscribeMonthly}
              className="lg:col-span-5 bg-[#14161B] border border-white/10 rounded-2xl p-6 space-y-4"
            >
              <div className="flex items-center gap-2">
                <HeartHandshake className="w-5 h-5 text-[#E5B85B]" />
                <h3 className="text-lg font-bold text-[#FAF7F0]">
                  登記開通月租 NT$100 正式會員
                </h3>
              </div>
              <p className="text-xs text-zinc-400 leading-relaxed">
                先享 30 天免費完整體驗；期滿若滿意，每月僅需 NT$100，即可持續為親朋好友製作專屬節慶與日常關懷照片圖卡。
              </p>

              <label className="block space-y-1">
                <span className="text-xs text-zinc-400">會員姓名／稱呼 *</span>
                <input
                  type="text"
                  required
                  value={subName}
                  onChange={(e) => setSubName(e.target.value)}
                  placeholder="例如：林淑芬"
                  className="w-full min-h-[42px] px-3 py-2 rounded-lg bg-white text-black text-sm border border-zinc-300"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs text-zinc-400">聯絡手機（用於節慶提醒與帳務通知）</span>
                <input
                  type="tel"
                  value={subPhone}
                  onChange={(e) => setSubPhone(e.target.value)}
                  placeholder="0912-345-678"
                  className="w-full min-h-[42px] px-3 py-2 rounded-lg bg-white text-black text-sm border border-zinc-300"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs text-zinc-400">電子信箱（接收月租明細，選填）</span>
                <input
                  type="email"
                  value={subEmail}
                  onChange={(e) => setSubEmail(e.target.value)}
                  placeholder="example@email.com"
                  className="w-full min-h-[42px] px-3 py-2 rounded-lg bg-white text-black text-sm border border-zinc-300"
                />
              </label>

              <label className="flex items-center gap-2.5 p-3 bg-[#1B1D24] border border-white/10 rounded-xl text-xs text-zinc-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={subAutoRenew}
                  onChange={(e) => setSubAutoRenew(e.target.checked)}
                  className="w-4 h-4 accent-[#E5B85B]"
                />
                <span>體驗期滿後自動銜接月租 NT$100／月（可隨時於本頁停止續約）</span>
              </label>

              <button
                type="submit"
                disabled={savingAction}
                className="w-full min-h-[46px] py-3 px-4 bg-[#E5B85B] hover:bg-[#F0C875] text-[#111215] font-bold text-sm rounded-xl transition-colors cursor-pointer disabled:opacity-60"
              >
                確認登記月租 NT$100／月方案
              </button>
            </form>
          </div>
        )}
      </main>

      {/* Fullscreen Lightbox Preview Modal */}
      {lightboxOpen && lightboxDataUrl && (
        <div
          className="fixed inset-0 z-50 bg-black/92 backdrop-blur-sm flex items-center justify-center p-4 sm:p-8"
          onClick={() => setLightboxOpen(false)}
        >
          <div
            className="relative max-w-5xl w-full flex flex-col items-center gap-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-full flex items-center justify-between text-sm text-zinc-200">
              <span>
                {headline} · {salutation} · {occasion}
              </span>
              <button
                type="button"
                onClick={() => setLightboxOpen(false)}
                className="p-2 bg-white/10 hover:bg-white/20 rounded-lg text-white cursor-pointer"
                aria-label="關閉全螢幕預覽"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <img
              src={lightboxDataUrl}
              alt={headline}
              className="max-h-[80vh] w-auto rounded-xl shadow-2xl border border-white/15"
            />
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={handleDownloadPng}
                className="px-5 py-2.5 bg-[#E5B85B] hover:bg-[#F0C875] text-[#111215] text-xs font-semibold rounded-lg flex items-center gap-2 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>下載這張高畫質圖卡</span>
              </button>
              <button
                type="button"
                onClick={handleOpenLineShare}
                className="px-5 py-2.5 bg-[#123624] hover:bg-[#194A32] text-emerald-100 border border-emerald-500/40 text-xs font-semibold rounded-lg flex items-center gap-2 cursor-pointer"
              >
                <MessageCircle className="w-4 h-4" />
                <span>傳送 LINE 祝福</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
