import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Home,
  Users,
  Ticket,
  Leaf,
  Plus,
  Search,
  CheckCircle2,
  Lock,
  Trophy,
  Sparkles,
  ArrowRight,
  AlertCircle,
  X,
  MapPin,
  Bike,
  Train,
  Crown,
  Flame,
  History,
  Undo2,
  Navigation,
  Copy,
  Pencil,
  Check,
  HelpCircle,
  RotateCcw,
  ChevronDown,
  ChevronUp,
  Clock,
  Route,
  Mountain,
  Trees,
  Compass,
  Coins,
} from 'lucide-react';

type TabType = 'dashboard' | 'team' | 'coupon';
type MoveMode = 'normal' | 'green';
type SimulatorType = 'quick' | 'gps';
type CouponFilter = 'all' | 'available' | 'standard' | 'premium';
type CouponGenre = 'all' | 'gourmet' | 'play' | 'study_life' | 'mobility_health';

interface TeamMember {
  id: string;
  name: string;
  distance: number;
  isMe?: boolean;
}

interface Team {
  id: string;
  name: string;
  area: string;
  targetDistance: number;
  totalDistance: number;
  members: TeamMember[];
}

interface Coupon {
  id: string;
  storeName: string;
  category: string;
  genre: Exclude<CouponGenre, 'all'>;
  benefit: string;
  description: string;
  requiredKm: number;
  isPremium?: boolean;
  estimatedSavingsYen?: number;
}

interface MoveLog {
  id: string;
  timestamp: string;
  mode: MoveMode;
  baseKm: number;
  addedKm: number;
  teamName: string;
  label?: string;
}

interface RoutePreset {
  id: string;
  name: string;
  km: number;
  recommendedMode: MoveMode;
}

interface Spot {
  id: string;
  name: string;
  type: '公園' | '河川敷' | '山頂・展望台';
  area: string;
  lat: number;
  lng: number;
  radiusM: number;
  bonusKm: number;
  description: string;
}

interface AppState {
  nickname: string;
  personalDistance: number;
  currentTeamId: string;
  teams: Team[];
  usedCouponIds: string[];
  celebratedTeamIds: string[];
  isPassActive: boolean;
  moveHistory: MoveLog[];
  routePresets: RoutePreset[];
  spotCheckIns: Record<string, string>;
  spotCompleteBonusDate?: string;
}

interface UndoRecord {
  logId: string;
  teamId: string;
  addedKm: number;
  prevCelebrated: boolean;
  spotId?: string;
  prevSpotDate?: string;
  prevCompleteBonusDate?: string;
}

interface ActiveTicket {
  coupon: Coupon;
  issuedAt: string;
  ticketCode: string;
  remainingSeconds: number;
}

const STORAGE_KEY = 'machitomo_mobility_state_v1';

const INITIAL_TEAMS: Team[] = [
  {
    id: 'team-1',
    name: '青葉高校チャリ通部',
    area: '青葉区・河川敷エリア',
    targetDistance: 100,
    totalDistance: 45,
    members: [
      { id: 'm-1', name: 'あなた', distance: 18, isMe: true },
      { id: 'm-2', name: 'ハルト', distance: 15 },
      { id: 'm-3', name: 'ユイ', distance: 12 },
    ],
  },
  {
    id: 'team-2',
    name: '桜ヶ丘ランニング同好会',
    area: '桜ヶ丘公園・駅周辺',
    targetDistance: 80,
    totalDistance: 62,
    members: [
      { id: 'm-4', name: 'レン', distance: 34 },
      { id: 'm-5', name: 'アオイ', distance: 28 },
    ],
  },
  {
    id: 'team-3',
    name: '商店街食べ歩き隊',
    area: '中央商店街・川沿い',
    targetDistance: 50,
    totalDistance: 25,
    members: [
      { id: 'm-6', name: 'ソラ', distance: 14 },
      { id: 'm-7', name: 'ミオ', distance: 11 },
    ],
  },
];

const INITIAL_PRESETS: RoutePreset[] = [
  { id: 'pre-1', name: '自宅 ⇄ 学校', km: 3, recommendedMode: 'green' },
  { id: 'pre-2', name: '駅前 ⇄ 商店街', km: 1, recommendedMode: 'green' },
  { id: 'pre-3', name: '河川敷コース', km: 5, recommendedMode: 'green' },
];

const SPOTS: Spot[] = [
  {
    id: 'spot-1',
    name: '桜ヶ丘中央公園',
    type: '公園',
    area: '桜ヶ丘エリア',
    lat: 35.6812,
    lng: 139.7671,
    radiusM: 150,
    bonusKm: 3,
    description: '放課後に寄りやすい街中の自然公園（有効範囲 150m）',
  },
  {
    id: 'spot-2',
    name: 'あおば河川敷緑地',
    type: '河川敷',
    area: '青葉川沿い',
    lat: 35.6895,
    lng: 139.6917,
    radiusM: 200,
    bonusKm: 5,
    description: 'サイクリング＆ランニング定番コース（有効範囲 200m）',
  },
  {
    id: 'spot-3',
    name: 'みはらしの丘 展望台',
    type: '山頂・展望台',
    area: '丘陵ルート',
    lat: 35.6586,
    lng: 139.7454,
    radiusM: 120,
    bonusKm: 8,
    description: '街を一望できる坂道の上の展望台（有効範囲 120m）',
  },
  {
    id: 'spot-4',
    name: '大観山 山頂広場',
    type: '山頂・展望台',
    area: '自然ハイキングコース',
    lat: 35.6284,
    lng: 139.7388,
    radiusM: 150,
    bonusKm: 12,
    description: '週末チャレンジにおすすめの山頂スポット（有効範囲 150m）',
  },
];

const COUPONS: Coupon[] = [
  {
    id: 'cp-m1',
    storeName: 'サイクルショップ・風輪',
    category: '自転車・メンテ',
    genre: 'mobility_health',
    benefit: '空気入れ＆簡易点検 無料',
    description: 'ブレーキ・チェーンの安全チェックと空気入れが無料（通学途中にOK）',
    requiredKm: 15,
  },
  {
    id: 'cp-s1',
    storeName: '文具＆書店・あおぞら堂',
    category: '書店・文房具',
    genre: 'study_life',
    benefit: '文房具・ノート 15%OFF',
    description: 'ペン・ノート・ファイルなど学用品全品が15%割引',
    requiredKm: 25,
  },
  {
    id: 'cp-1',
    storeName: 'カフェ・ひだまり',
    category: 'カフェ・スイーツ',
    genre: 'gourmet',
    benefit: 'お会計 20%OFF',
    description: '放課後のドリンク＆スイーツ全品対象（学生証不要）',
    requiredKm: 30,
  },
  {
    id: 'cp-g1',
    storeName: '麺処・あおば',
    category: 'ラーメン・食べ歩き',
    genre: 'gourmet',
    benefit: '麺大盛り or 味玉無料',
    description: 'ラーメン1杯ご注文で、麺大盛りまたは特製味玉1個をサービス',
    requiredKm: 35,
  },
  {
    id: 'cp-p1',
    storeName: 'カフェ・ひだまり',
    category: 'カフェ・スイーツ',
    genre: 'gourmet',
    benefit: '人気スイーツ 1品無料',
    description: 'ドリンク注文で日替わりケーキまたはパフェが無料（約550円相当）',
    requiredKm: 40,
    isPremium: true,
    estimatedSavingsYen: 550,
  },
  {
    id: 'cp-e1',
    storeName: 'ゲームプラザ・アミューズ',
    category: 'プリクラ・ゲーム',
    genre: 'play',
    benefit: 'クレーン＋2プレイ無料',
    description: '受付提示で対象クレーン機2回分＋プリ機100円OFF券をプレゼント',
    requiredKm: 45,
  },
  {
    id: 'cp-2',
    storeName: 'ファミレス・オリーブ亭',
    category: 'ファミリーレストラン',
    genre: 'gourmet',
    benefit: 'ドリンクバー無料',
    description: 'お食事注文でドリンクバーが何杯でも無料',
    requiredKm: 50,
  },
  {
    id: 'cp-s2',
    storeName: '自習カフェ・スタディベース',
    category: '自習室・勉強カフェ',
    genre: 'study_life',
    benefit: '自習席 2時間無料',
    description: 'テスト前の勉強に！Wi-Fi・電源完備の自習席2時間＋1ドリンク付き',
    requiredKm: 55,
  },
  {
    id: 'cp-p2',
    storeName: 'カラオケ館 駅前店',
    category: 'カラオケ・エンタメ',
    genre: 'play',
    benefit: '室料 30%OFF（月1回）',
    description: 'グループ全員の室料が30%割引（フリータイム適用可）',
    requiredKm: 60,
    isPremium: true,
    estimatedSavingsYen: 600,
  },
  {
    id: 'cp-m2',
    storeName: 'まちのりシェアサイクル',
    category: 'シェアサイクル',
    genre: 'mobility_health',
    benefit: '1日利用パス 半額',
    description: '電動アシスト自転車の1日乗り放題パスが50%OFF',
    requiredKm: 65,
  },
  {
    id: 'cp-m3',
    storeName: 'サイクルショップ・風輪',
    category: '自転車・メンテ',
    genre: 'mobility_health',
    benefit: 'ライト・ヘルメット 15%OFF',
    description: '通学用の自転車ライト・鍵・ヘルメット購入が15%割引',
    requiredKm: 70,
  },
  {
    id: 'cp-3',
    storeName: 'カラオケ館 駅前店',
    category: 'カラオケ・エンタメ',
    genre: 'play',
    benefit: '室料 10%OFF',
    description: 'グループ全員の室料が10%割引（フリータイムもOK）',
    requiredKm: 75,
  },
  {
    id: 'cp-e2',
    storeName: 'シネマ・桜座',
    category: '映画館',
    genre: 'play',
    benefit: 'ポップコーンS 無料',
    description: '学生チケットご提示で塩またはキャラメルポップコーンSを1個無料',
    requiredKm: 85,
  },
  {
    id: 'cp-p3',
    storeName: 'クレープ・ルミエール',
    category: 'スイーツ・食べ歩き',
    genre: 'gourmet',
    benefit: 'スペシャルクレープ 半額',
    description: '放課後限定・全メニューから好きなクレープ1個が50%OFF',
    requiredKm: 90,
    isPremium: true,
    estimatedSavingsYen: 380,
  },
  {
    id: 'cp-m4',
    storeName: '桜の湯（スーパー銭湯）',
    category: '銭湯・リフレッシュ',
    genre: 'mobility_health',
    benefit: '入浴料 半額',
    description: '部活帰り・サイクリング後に！入浴料50%OFF＋湯上がりドリンク1本',
    requiredKm: 95,
  },
  {
    id: 'cp-4',
    storeName: 'スタジオ・ビート',
    category: 'カラオケ・エンタメ',
    genre: 'play',
    benefit: 'カラオケ室料 半額',
    description: '平日16時〜20時の利用で室料が50%OFF',
    requiredKm: 100,
  },
  {
    id: 'cp-s3',
    storeName: 'ヘアサロン・リーフ',
    category: '美容室・ヘアサロン',
    genre: 'study_life',
    benefit: '学割カット 20%OFF',
    description: '高校生限定のカット＆スタイリングが通常価格より20%割引',
    requiredKm: 110,
    isPremium: true,
    estimatedSavingsYen: 700,
  },
  {
    id: 'cp-5',
    storeName: 'ベーカリー・麦の穂',
    category: 'ベーカリー',
    genre: 'gourmet',
    benefit: '焼きたてパン 1個無料',
    description: '500円以上のお買い上げで好きなパンを1個プレゼント',
    requiredKm: 120,
  },
  {
    id: 'cp-6',
    storeName: 'ボウリング・スターレーン',
    category: 'スポーツ・レジャー',
    genre: 'play',
    benefit: '1ゲーム無料券',
    description: '貸靴代別・1人1ゲーム無料でプレイ可能',
    requiredKm: 150,
  },
];

const INITIAL_LOGS: MoveLog[] = [
  {
    id: 'log-1',
    timestamp: '今日 16:40',
    mode: 'green',
    baseKm: 3,
    addedKm: 6,
    teamName: '青葉高校チャリ通部',
    label: '自宅 ⇄ 学校',
  },
  {
    id: 'log-2',
    timestamp: '昨日 17:15',
    mode: 'green',
    baseKm: 5,
    addedKm: 10,
    teamName: '青葉高校チャリ通部',
    label: '河川敷コース',
  },
  {
    id: 'log-3',
    timestamp: '3日前 08:10',
    mode: 'normal',
    baseKm: 2,
    addedKm: 2,
    teamName: '青葉高校チャリ通部',
  },
];

function roundKm(val: number): number {
  return Math.round(val * 10) / 10;
}

function getCurrentWeekKey(): string {
  const now = new Date();
  const target = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const dayNum = (target.getDay() + 6) % 7; // 月曜=0 ... 日曜=6
  target.setDate(target.getDate() - dayNum + 3);
  const isoYear = target.getFullYear();
  const firstThursday = new Date(isoYear, 0, 4);
  const firstDayNum = (firstThursday.getDay() + 6) % 7;
  firstThursday.setDate(firstThursday.getDate() - firstDayNum + 3);
  const weekNum =
    1 +
    Math.round(
      (target.getTime() - firstThursday.getTime()) / (7 * 24 * 60 * 60 * 1000)
    );
  return `${isoYear}-W${String(weekNum).padStart(2, '0')}`;
}

function getDefaultState(): AppState {
  return {
    nickname: 'あなた',
    personalDistance: 18,
    currentTeamId: 'team-1',
    teams: INITIAL_TEAMS,
    usedCouponIds: [],
    celebratedTeamIds: [],
    isPassActive: false,
    moveHistory: INITIAL_LOGS,
    routePresets: INITIAL_PRESETS,
    spotCheckIns: {},
    spotCompleteBonusDate: undefined,
  };
}

function loadInitialState(): AppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<AppState>;
      if (parsed && Array.isArray(parsed.teams) && parsed.teams.length > 0) {
        return {
          nickname:
            typeof parsed.nickname === 'string' && parsed.nickname.trim()
              ? parsed.nickname
              : 'あなた',
          personalDistance: parsed.personalDistance ?? 18,
          currentTeamId: parsed.currentTeamId ?? parsed.teams[0].id,
          teams: parsed.teams,
          usedCouponIds: Array.isArray(parsed.usedCouponIds) ? parsed.usedCouponIds : [],
          celebratedTeamIds: Array.isArray(parsed.celebratedTeamIds)
            ? parsed.celebratedTeamIds
            : [],
          isPassActive: Boolean(parsed.isPassActive),
          moveHistory: Array.isArray(parsed.moveHistory) ? parsed.moveHistory : INITIAL_LOGS,
          routePresets:
            Array.isArray(parsed.routePresets) && parsed.routePresets.length > 0
              ? parsed.routePresets
              : INITIAL_PRESETS,
          spotCheckIns:
            parsed.spotCheckIns && typeof parsed.spotCheckIns === 'object'
              ? parsed.spotCheckIns
              : {},
          spotCompleteBonusDate: parsed.spotCompleteBonusDate,
        };
      }
    }
  } catch {
    // Fallback to default state if storage is corrupted
  }
  return getDefaultState();
}

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

const POINTS_PER_KM = 10;

function kmToPoints(km: number): number {
  return Math.round(km * POINTS_PER_KM);
}

function formatPoints(points: number): string {
  return points.toLocaleString('ja-JP');
}

const COUNTUP_DEMO_SEEN_KEY = 'machitomo_countup_once_demo_v1';

function useAnimatedNumber(
  target: number,
  durationMs = 950,
  replaySignal = 0
): number {
  const [displayValue, setDisplayValue] = useState<number>(target);
  const displayRef = useRef<number>(target);
  const prevReplayRef = useRef<number>(replaySignal);

  useEffect(() => {
    displayRef.current = displayValue;
  }, [displayValue]);

  useEffect(() => {
    const isReplay = replaySignal !== prevReplayRef.current;
    prevReplayRef.current = replaySignal;

    if (
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      setDisplayValue(target);
      return;
    }

    const startValue = isReplay ? 0 : displayRef.current;
    if (!isReplay && startValue === target) return;

    let rafId = 0;
    const startTime = performance.now();

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / durationMs);
      const eased = 1 - Math.pow(1 - progress, 3);
      const nextVal = Math.round(startValue + (target - startValue) * eased);
      displayRef.current = nextVal;
      setDisplayValue(nextVal);
      if (progress < 1) {
        rafId = requestAnimationFrame(tick);
      } else {
        displayRef.current = target;
        setDisplayValue(target);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [target, durationMs, replaySignal]);

  return displayValue;
}

function formatTeamInviteCode(teamId: string): string {
  const suffix = teamId.replace(/^team-/, '').slice(-6).toUpperCase();
  return `MT-${suffix}`;
}

export default function App() {
  const [state, setState] = useState<AppState>(loadInitialState);
  const [activeTab, setActiveTab] = useState<TabType>('dashboard');
  const [moveMode, setMoveMode] = useState<MoveMode>('green');
  const [simulatorType, setSimulatorType] = useState<SimulatorType>('quick');
  const [couponFilter, setCouponFilter] = useState<CouponFilter>('all');
  const [couponGenre, setCouponGenre] = useState<CouponGenre>('all');

  // Toast & Undo state
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [undoRecord, setUndoRecord] = useState<UndoRecord | null>(null);

  // Preset creation UI
  const [showAddPreset, setShowAddPreset] = useState(false);
  const [newPresetName, setNewPresetName] = useState('');
  const [newPresetKm, setNewPresetKm] = useState('2');

  // GPS tracking state
  const [gpsActive, setGpsActive] = useState(false);
  const [gpsElapsedSec, setGpsElapsedSec] = useState(0);
  const [gpsDistanceKm, setGpsDistanceKm] = useState(0);
  const [gpsStatusText, setGpsStatusText] = useState('位置情報を取得準備中');
  const gpsWatchIdRef = useRef<number | null>(null);
  const lastCoordsRef = useRef<{ lat: number; lng: number } | null>(null);

  // Spot check-in GPS location state
  const [userLocation, setUserLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [isLocatingSpots, setIsLocatingSpots] = useState(false);

  // Collapsible log on mobile/dashboard
  const [showLogDetail, setShowLogDetail] = useState(false);

  // Nickname editing state
  const [editingNickname, setEditingNickname] = useState(false);
  const [nicknameInput, setNicknameInput] = useState(state.nickname);

  // Team creation form state
  const [newTeamName, setNewTeamName] = useState('');
  const [newTeamArea, setNewTeamArea] = useState('');
  const [newTeamTarget, setNewTeamTarget] = useState('100');
  const [teamFormError, setTeamFormError] = useState<string | null>(null);

  // Team search state
  const [searchQuery, setSearchQuery] = useState('');

  // Modals
  const [goalCelebrationModal, setGoalCelebrationModal] = useState<{
    teamName: string;
    targetDistance: number;
    newlyUnlockedCount: number;
  } | null>(null);

  const [couponConfirmModal, setCouponConfirmModal] = useState<Coupon | null>(null);
  const [activeTicketModal, setActiveTicketModal] = useState<ActiveTicket | null>(null);
  const [passModalOpen, setPassModalOpen] = useState(false);
  const [helpModalOpen, setHelpModalOpen] = useState(false);
  const [pointDetailModalOpen, setPointDetailModalOpen] = useState(false);
  const [confirmResetStep, setConfirmResetStep] = useState(false);
  const [pointGainFlash, setPointGainFlash] = useState<{ points: number; key: number } | null>(
    null
  );
  const [countUpReplayKey, setCountUpReplayKey] = useState(0);
  const [isDemoToast, setIsDemoToast] = useState(false);

  // Persist to LocalStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }, [state]);

  // Auto-clear floating +pt animation badge
  useEffect(() => {
    if (!pointGainFlash) return;
    const timer = setTimeout(() => {
      setPointGainFlash(null);
    }, 1850);
    return () => clearTimeout(timer);
  }, [pointGainFlash]);

  // Auto-hide toast
  useEffect(() => {
    if (!toastMessage) return;
    const duration = undoRecord || isDemoToast ? 6000 : 3200;
    const timer = setTimeout(() => {
      setToastMessage(null);
      setUndoRecord(null);
      setIsDemoToast(false);
    }, duration);
    return () => clearTimeout(timer);
  }, [toastMessage, undoRecord, isDemoToast]);

  // GPS timer
  useEffect(() => {
    if (!gpsActive) return;
    const interval = setInterval(() => {
      setGpsElapsedSec((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(interval);
  }, [gpsActive]);

  // Cleanup GPS watch on unmount
  useEffect(() => {
    return () => {
      if (gpsWatchIdRef.current !== null && navigator.geolocation) {
        navigator.geolocation.clearWatch(gpsWatchIdRef.current);
      }
    };
  }, []);

  // Countdown for active store display ticket
  useEffect(() => {
    if (!activeTicketModal || activeTicketModal.remainingSeconds <= 0) return;
    const timer = setInterval(() => {
      setActiveTicketModal((prev) =>
        prev ? { ...prev, remainingSeconds: Math.max(0, prev.remainingSeconds - 1) } : null
      );
    }, 1000);
    return () => clearInterval(timer);
  }, [activeTicketModal]);

  const currentTeam = useMemo(() => {
    return state.teams.find((t) => t.id === state.currentTeamId) || state.teams[0];
  }, [state.teams, state.currentTeamId]);

  const personalPoints = useMemo(() => kmToPoints(state.personalDistance), [state.personalDistance]);
  const teamPoints = useMemo(
    () => kmToPoints(currentTeam.totalDistance),
    [currentTeam.totalDistance]
  );
  const animatedPersonalPoints = useAnimatedNumber(personalPoints, 1000, countUpReplayKey);
  const animatedTeamPoints = useAnimatedNumber(teamPoints, 1000, countUpReplayKey);

  const playCountUpDemo = (showToastNotice = true) => {
    setCountUpReplayKey((prev) => prev + 1);
    if (personalPoints > 0) {
      setPointGainFlash({ points: personalPoints, key: Date.now() });
    }
    if (showToastNotice) {
      setUndoRecord(null);
      setIsDemoToast(true);
      setToastMessage(`カウントアップ演出を再生中（0 → ${formatPoints(personalPoints)}pt）`);
    }
  };

  useEffect(() => {
    try {
      if (localStorage.getItem(COUNTUP_DEMO_SEEN_KEY)) return;
    } catch {
      return;
    }

    const timer = setTimeout(() => {
      try {
        localStorage.setItem(COUNTUP_DEMO_SEEN_KEY, '1');
      } catch {
        // Ignore storage errors
      }
      setCountUpReplayKey((prev) => prev + 1);
      if (personalPoints > 0) {
        setPointGainFlash({ points: personalPoints, key: Date.now() });
      }
      setUndoRecord(null);
      setIsDemoToast(true);
      setToastMessage(`カウントアップ演出を再生しました（0 → ${formatPoints(personalPoints)}pt）`);
    }, 750);

    return () => clearTimeout(timer);
    // Intentionally run once on mount to demonstrate count-up one time
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const pointBreakdown = useMemo(() => {
    const spotKmInLogs = state.moveHistory
      .filter((log) => log.label?.startsWith('スポット:'))
      .reduce((sum, log) => sum + log.addedKm, 0);
    const spotPoints = Math.min(personalPoints, kmToPoints(spotKmInLogs));
    const movePoints = Math.max(0, personalPoints - spotPoints);

    const nextLockedCoupon = COUPONS.filter(
      (c) => !state.usedCouponIds.includes(c.id) && currentTeam.totalDistance < c.requiredKm
    ).sort((a, b) => a.requiredKm - b.requiredKm)[0];

    const nextCouponRemainingKm = nextLockedCoupon
      ? roundKm(Math.max(0, nextLockedCoupon.requiredKm - currentTeam.totalDistance))
      : 0;

    return {
      spotPoints,
      movePoints,
      nextLockedCoupon,
      nextCouponRemainingKm,
      nextCouponRemainingPoints: kmToPoints(nextCouponRemainingKm),
    };
  }, [state.moveHistory, state.usedCouponIds, personalPoints, currentTeam.totalDistance]);

  const triggerPointGain = (addedKm: number) => {
    const gainedPoints = kmToPoints(addedKm);
    if (gainedPoints > 0) {
      setPointGainFlash({ points: gainedPoints, key: Date.now() });
    }
  };

  const progressPercent = useMemo(() => {
    if (!currentTeam || currentTeam.targetDistance <= 0) return 0;
    return Math.min(100, Math.round((currentTeam.totalDistance / currentTeam.targetDistance) * 100));
  }, [currentTeam]);

  const maxMemberDistance = useMemo(() => {
    return Math.max(1, ...currentTeam.members.map((m) => m.distance));
  }, [currentTeam.members]);

  const filteredTeams = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return state.teams;
    return state.teams.filter(
      (t) =>
        t.name.toLowerCase().includes(q) ||
        t.area.toLowerCase().includes(q) ||
        formatTeamInviteCode(t.id).toLowerCase().includes(q)
    );
  }, [state.teams, searchQuery]);

  const ecoStats = useMemo(() => {
    const co2Kg = roundKm(state.personalDistance * 0.17);
    const kcal = Math.round(state.personalDistance * 38);
    return { co2Kg, kcal };
  }, [state.personalDistance]);

  const isCouponEligible = (coupon: Coupon, teamDistance: number) =>
    teamDistance >= coupon.requiredKm && (!coupon.isPremium || state.isPassActive);

  const availableCouponsCount = useMemo(() => {
    return COUPONS.filter(
      (c) => !state.usedCouponIds.includes(c.id) && isCouponEligible(c, currentTeam.totalDistance)
    ).length;
  }, [state.usedCouponIds, currentTeam.totalDistance, state.isPassActive]);

  const dashboardCoupons = useMemo(() => {
    const unused = COUPONS.filter((c) => !state.usedCouponIds.includes(c.id));
    const available = unused.filter((c) => isCouponEligible(c, currentTeam.totalDistance));
    const locked = unused
      .filter((c) => !isCouponEligible(c, currentTeam.totalDistance))
      .sort((a, b) => a.requiredKm - b.requiredKm);
    const combined = [...available, ...locked];
    return combined.length > 0 ? combined.slice(0, 3) : COUPONS.slice(0, 3);
  }, [state.usedCouponIds, currentTeam.totalDistance, state.isPassActive]);

  const filteredCoupons = useMemo(() => {
    return COUPONS.filter((c) => {
      if (couponGenre !== 'all' && c.genre !== couponGenre) return false;
      if (couponFilter === 'available') {
        return !state.usedCouponIds.includes(c.id) && isCouponEligible(c, currentTeam.totalDistance);
      }
      if (couponFilter === 'standard') return !c.isPremium;
      if (couponFilter === 'premium') return Boolean(c.isPremium);
      return true;
    });
  }, [couponFilter, couponGenre, state.usedCouponIds, currentTeam.totalDistance, state.isPassActive]);

  const handleAddDistance = (baseKm: number, label?: string) => {
    if (baseKm <= 0) return;
    const normalMultiplier = state.isPassActive ? 1.5 : 1;
    const multiplier = moveMode === 'green' ? 2 : normalMultiplier;
    const addedKm = roundKm(baseKm * multiplier);

    const prevTotal = currentTeam.totalDistance;
    const newTotal = roundKm(prevTotal + addedKm);

    const unlockedBefore = COUPONS.filter((c) => isCouponEligible(c, prevTotal)).length;
    const unlockedAfter = COUPONS.filter((c) => isCouponEligible(c, newTotal)).length;
    const newlyUnlockedCount = Math.max(0, unlockedAfter - unlockedBefore);

    const prevCelebrated = state.celebratedTeamIds.includes(currentTeam.id);
    const reachedGoalNow =
      prevTotal < currentTeam.targetDistance &&
      newTotal >= currentTeam.targetDistance &&
      !prevCelebrated;

    const now = new Date();
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    const logId = `log-${Date.now()}`;
    const newLog: MoveLog = {
      id: logId,
      timestamp: `今日 ${hh}:${mm}`,
      mode: moveMode,
      baseKm,
      addedKm,
      teamName: currentTeam.name,
      label,
    };

    setState((prev) => {
      const updatedTeams = prev.teams.map((team) => {
        if (team.id !== currentTeam.id) return team;
        const hasMe = team.members.some((m) => m.isMe);
        const updatedMembers = hasMe
          ? team.members.map((m) =>
              m.isMe ? { ...m, distance: roundKm(m.distance + addedKm) } : m
            )
          : [...team.members, { id: 'm-me', name: prev.nickname, distance: addedKm, isMe: true }];

        return {
          ...team,
          totalDistance: roundKm(team.totalDistance + addedKm),
          members: updatedMembers,
        };
      });

      return {
        ...prev,
        personalDistance: roundKm(prev.personalDistance + addedKm),
        teams: updatedTeams,
        celebratedTeamIds: reachedGoalNow
          ? [...prev.celebratedTeamIds, currentTeam.id]
          : prev.celebratedTeamIds,
        moveHistory: [newLog, ...prev.moveHistory].slice(0, 20),
      };
    });

    setUndoRecord({
      logId,
      teamId: currentTeam.id,
      addedKm,
      prevCelebrated,
    });
    setIsDemoToast(false);
    triggerPointGain(addedKm);

    const addedPt = formatPoints(kmToPoints(addedKm));
    const prefix = label ? `「${label}」` : '';
    if (moveMode === 'green') {
      setToastMessage(`${prefix}グリーン移動 +${addedPt}pt（+${addedKm}km / 2倍）を記録`);
    } else if (state.isPassActive) {
      setToastMessage(`${prefix}パス救済 +${addedPt}pt（+${addedKm}km / 1.5倍）を記録`);
    } else {
      setToastMessage(`${prefix}通常移動 +${addedPt}pt（+${addedKm}km）を記録`);
    }

    if (reachedGoalNow) {
      setGoalCelebrationModal({
        teamName: currentTeam.name,
        targetDistance: currentTeam.targetDistance,
        newlyUnlockedCount,
      });
    }
  };

  const handleUndoLastMove = () => {
    if (!undoRecord) return;
    const {
      logId,
      teamId,
      addedKm,
      prevCelebrated,
      spotId,
      prevSpotDate,
      prevCompleteBonusDate,
    } = undoRecord;

    setState((prev) => {
      const updatedTeams = prev.teams.map((team) => {
        if (team.id !== teamId) return team;
        return {
          ...team,
          totalDistance: Math.max(0, roundKm(team.totalDistance - addedKm)),
          members: team.members.map((m) =>
            m.isMe ? { ...m, distance: Math.max(0, roundKm(m.distance - addedKm)) } : m
          ),
        };
      });

      let updatedSpotCheckIns = prev.spotCheckIns;
      if (spotId) {
        updatedSpotCheckIns = { ...prev.spotCheckIns };
        if (prevSpotDate) {
          updatedSpotCheckIns[spotId] = prevSpotDate;
        } else {
          delete updatedSpotCheckIns[spotId];
        }
      }

      return {
        ...prev,
        personalDistance: Math.max(0, roundKm(prev.personalDistance - addedKm)),
        teams: updatedTeams,
        moveHistory: prev.moveHistory.filter((l) => l.id !== logId),
        celebratedTeamIds: prevCelebrated
          ? prev.celebratedTeamIds
          : prev.celebratedTeamIds.filter((id) => id !== teamId),
        spotCheckIns: updatedSpotCheckIns,
        spotCompleteBonusDate: spotId ? prevCompleteBonusDate : prev.spotCompleteBonusDate,
      };
    });

    setPointGainFlash(null);
    setUndoRecord(null);
    setToastMessage(
      `直前の記録（+${formatPoints(kmToPoints(addedKm))}pt / +${addedKm}km）を取り消しました`
    );
  };

  const currentWeekKey = getCurrentWeekKey();
  const checkedInSpotsThisWeekCount = useMemo(() => {
    return SPOTS.filter((s) => state.spotCheckIns[s.id] === currentWeekKey).length;
  }, [state.spotCheckIns, currentWeekKey]);

  const handleLocateSpots = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setUndoRecord(null);
      setToastMessage('この環境ではGPS測位が利用できません。「到着テスト」で試せます');
      return;
    }
    setIsLocatingSpots(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setIsLocatingSpots(false);
        setUndoRecord(null);
        setToastMessage('現在地を取得し、各スポットまでの距離を更新しました');
      },
      () => {
        setIsLocatingSpots(false);
        setUndoRecord(null);
        setToastMessage('位置情報の取得が許可されていません。「到着テスト」で試せます');
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const handleSpotCheckIn = (spot: Spot, requireGeofence: boolean) => {
    if (state.spotCheckIns[spot.id] === currentWeekKey) {
      setUndoRecord(null);
      setToastMessage(`「${spot.name}」は今週チェックイン済みです（週1回まで）`);
      return;
    }

    if (requireGeofence) {
      if (!userLocation) {
        setUndoRecord(null);
        setToastMessage('先に「現在地で距離を測る」を押してください');
        return;
      }
      const distMeters = haversineKm(userLocation.lat, userLocation.lng, spot.lat, spot.lng) * 1000;
      if (distMeters > spot.radiusM) {
        setUndoRecord(null);
        setToastMessage(
          `エリア外です（あと約 ${Math.round(distMeters - spot.radiusM)}m 近づくと有効になります）`
        );
        return;
      }
    }

    const nextCheckIns = { ...state.spotCheckIns, [spot.id]: currentWeekKey };
    const allCompletedNow =
      SPOTS.every((s) => nextCheckIns[s.id] === currentWeekKey) &&
      state.spotCompleteBonusDate !== currentWeekKey;
    const completeBonusKm = allCompletedNow ? 10 : 0;
    const totalAddedKm = roundKm(spot.bonusKm + completeBonusKm);

    const prevTotal = currentTeam.totalDistance;
    const newTotal = roundKm(prevTotal + totalAddedKm);

    const unlockedBefore = COUPONS.filter((c) => isCouponEligible(c, prevTotal)).length;
    const unlockedAfter = COUPONS.filter((c) => isCouponEligible(c, newTotal)).length;
    const newlyUnlockedCount = Math.max(0, unlockedAfter - unlockedBefore);

    const prevCelebrated = state.celebratedTeamIds.includes(currentTeam.id);
    const reachedGoalNow =
      prevTotal < currentTeam.targetDistance &&
      newTotal >= currentTeam.targetDistance &&
      !prevCelebrated;

    const now = new Date();
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    const logId = `log-${Date.now()}`;
    const newLog: MoveLog = {
      id: logId,
      timestamp: `今日 ${hh}:${mm}`,
      mode: 'green',
      baseKm: spot.bonusKm,
      addedKm: totalAddedKm,
      teamName: currentTeam.name,
      label: allCompletedNow
        ? `スポット: ${spot.name}（全制覇ボーナス+10km）`
        : `スポット: ${spot.name}`,
    };

    const prevSpotDate = state.spotCheckIns[spot.id];
    const prevCompleteBonusDate = state.spotCompleteBonusDate;

    setState((prev) => {
      const updatedTeams = prev.teams.map((team) => {
        if (team.id !== currentTeam.id) return team;
        const hasMe = team.members.some((m) => m.isMe);
        const updatedMembers = hasMe
          ? team.members.map((m) =>
              m.isMe ? { ...m, distance: roundKm(m.distance + totalAddedKm) } : m
            )
          : [
              ...team.members,
              { id: 'm-me', name: prev.nickname, distance: totalAddedKm, isMe: true },
            ];

        return {
          ...team,
          totalDistance: roundKm(team.totalDistance + totalAddedKm),
          members: updatedMembers,
        };
      });

      return {
        ...prev,
        personalDistance: roundKm(prev.personalDistance + totalAddedKm),
        teams: updatedTeams,
        celebratedTeamIds: reachedGoalNow
          ? [...prev.celebratedTeamIds, currentTeam.id]
          : prev.celebratedTeamIds,
        moveHistory: [newLog, ...prev.moveHistory].slice(0, 20),
        spotCheckIns: { ...prev.spotCheckIns, [spot.id]: currentWeekKey },
        spotCompleteBonusDate: allCompletedNow ? currentWeekKey : prev.spotCompleteBonusDate,
      };
    });

    setUndoRecord({
      logId,
      teamId: currentTeam.id,
      addedKm: totalAddedKm,
      prevCelebrated,
      spotId: spot.id,
      prevSpotDate,
      prevCompleteBonusDate,
    });
    setIsDemoToast(false);
    triggerPointGain(totalAddedKm);

    if (allCompletedNow) {
      setToastMessage(
        `「${spot.name}」チェックイン！全制覇ボーナス込み +${formatPoints(
          kmToPoints(totalAddedKm)
        )}pt（+${totalAddedKm}km）`
      );
    } else {
      setToastMessage(
        `「${spot.name}」チェックイン！ +${formatPoints(kmToPoints(spot.bonusKm))}pt（+${
          spot.bonusKm
        }km）獲得`
      );
    }

    if (reachedGoalNow) {
      setGoalCelebrationModal({
        teamName: currentTeam.name,
        targetDistance: currentTeam.targetDistance,
        newlyUnlockedCount,
      });
    }
  };

  const handleStartGps = () => {
    setGpsElapsedSec(0);
    setGpsDistanceKm(0);
    lastCoordsRef.current = null;
    setGpsActive(true);

    if (typeof navigator !== 'undefined' && navigator.geolocation) {
      setGpsStatusText('GPS測位中（移動を検知しています）');
      const watchId = navigator.geolocation.watchPosition(
        (pos) => {
          const { latitude, longitude } = pos.coords;
          if (lastCoordsRef.current) {
            const delta = haversineKm(
              lastCoordsRef.current.lat,
              lastCoordsRef.current.lng,
              latitude,
              longitude
            );
            if (delta > 0.015 && delta < 2) {
              setGpsDistanceKm((prev) => roundKm(prev + delta));
            }
          }
          lastCoordsRef.current = { lat: latitude, lng: longitude };
        },
        () => {
          setGpsStatusText('屋内・位置情報オフ中（テスト移動ボタンで試せます）');
        },
        { enableHighAccuracy: true, maximumAge: 5000, timeout: 10000 }
      );
      gpsWatchIdRef.current = watchId;
    } else {
      setGpsStatusText('GPS非対応環境（テスト移動ボタンで試せます）');
    }
  };

  const handleStopAndSaveGps = () => {
    if (gpsWatchIdRef.current !== null && navigator.geolocation) {
      navigator.geolocation.clearWatch(gpsWatchIdRef.current);
      gpsWatchIdRef.current = null;
    }
    setGpsActive(false);

    if (gpsDistanceKm > 0) {
      handleAddDistance(gpsDistanceKm, 'GPS計測');
    } else {
      setToastMessage('移動距離が0kmのため記録をキャンセルしました');
    }
    setGpsDistanceKm(0);
    setGpsElapsedSec(0);
  };

  const handleAddPreset = (e: React.FormEvent) => {
    e.preventDefault();
    const name = newPresetName.trim();
    const km = roundKm(Number(newPresetKm));
    if (!name || !Number.isFinite(km) || km < 0.5 || km > 50) {
      setToastMessage('ルート名と距離（0.5〜50km）を正しく入力してください');
      return;
    }
    const newPreset: RoutePreset = {
      id: `pre-${Date.now()}`,
      name,
      km,
      recommendedMode: moveMode,
    };
    setState((prev) => ({
      ...prev,
      routePresets: [...prev.routePresets, newPreset].slice(0, 6),
    }));
    setNewPresetName('');
    setNewPresetKm('2');
    setShowAddPreset(false);
    setToastMessage(`よく使うルート「${name}」を追加しました`);
  };

  const handleTogglePass = () => {
    setState((prev) => {
      const nextActive = !prev.isPassActive;
      setUndoRecord(null);
      setToastMessage(
        nextActive
          ? 'マチトモ・パスに加入しました！限定クーポンと1.5倍ボーナスが有効です'
          : 'マチトモ・パスを解約し、無料プランへ戻しました'
      );
      return {
        ...prev,
        isPassActive: nextActive,
      };
    });
    setPassModalOpen(false);
  };

  const handleSaveNickname = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = nicknameInput.trim();
    if (!trimmed || trimmed.length > 16) {
      setToastMessage('ニックネームは1〜16文字で入力してください');
      return;
    }
    setState((prev) => ({
      ...prev,
      nickname: trimmed,
      teams: prev.teams.map((team) => ({
        ...team,
        members: team.members.map((m) => (m.isMe ? { ...m, name: trimmed } : m)),
      })),
    }));
    setEditingNickname(false);
    setUndoRecord(null);
    setToastMessage(`ニックネームを「${trimmed}」に変更しました`);
  };

  const handleCopyInvite = async () => {
    const code = formatTeamInviteCode(currentTeam.id);
    const shareText = `「マチトモ・モビリティ」でチーム『${currentTeam.name}』に一緒に参加しよう！招待コード: ${code}`;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(shareText);
      }
      setUndoRecord(null);
      setToastMessage(`招待コード「${code}」をコピーしました！`);
    } catch {
      setUndoRecord(null);
      setToastMessage(`招待コード: ${code}（コピーして友達に送ろう）`);
    }
  };

  const handleNextGoalMilestone = () => {
    const nextTarget = currentTeam.targetDistance + 50;
    setState((prev) => ({
      ...prev,
      teams: prev.teams.map((t) =>
        t.id === currentTeam.id ? { ...t, targetDistance: nextTarget } : t
      ),
      celebratedTeamIds: prev.celebratedTeamIds.filter((id) => id !== currentTeam.id),
    }));
    setUndoRecord(null);
    setToastMessage(
      `次の目標を ${formatPoints(kmToPoints(nextTarget))}pt（${nextTarget}km）に設定しました！`
    );
  };

  const handleCreateTeam = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = newTeamName.trim();
    const trimmedArea = newTeamArea.trim() || '市内全域エリア';
    const targetNum = Number(newTeamTarget);

    if (!trimmedName) {
      setTeamFormError('チーム名を入力してください。');
      return;
    }
    if (trimmedName.length > 24) {
      setTeamFormError('チーム名は24文字以内で入力してください。');
      return;
    }
    if (state.teams.some((t) => t.name === trimmedName)) {
      setTeamFormError('同じ名前のチームがすでに存在します。');
      return;
    }
    if (!Number.isFinite(targetNum) || targetNum < 10 || targetNum > 1000) {
      setTeamFormError('目標距離は 10km 〜 1000km の間で設定してください。');
      return;
    }

    const newTeam: Team = {
      id: `team-${Date.now()}`,
      name: trimmedName,
      area: trimmedArea,
      targetDistance: Math.round(targetNum),
      totalDistance: 0,
      members: [{ id: `m-${Date.now()}`, name: state.nickname, distance: 0, isMe: true }],
    };

    setState((prev) => ({
      ...prev,
      teams: [newTeam, ...prev.teams],
      currentTeamId: newTeam.id,
    }));

    setNewTeamName('');
    setNewTeamArea('');
    setNewTeamTarget('100');
    setTeamFormError(null);
    setUndoRecord(null);
    setToastMessage(`チーム「${newTeam.name}」を作成し、所属を切り替えました！`);
  };

  const handleSwitchTeam = (team: Team) => {
    if (team.id === currentTeam.id) return;
    setState((prev) => {
      const updatedTeams = prev.teams.map((t) => {
        if (t.id !== team.id) return t;
        const hasMe = t.members.some((m) => m.isMe);
        if (hasMe) return t;
        return {
          ...t,
          members: [
            { id: `m-${Date.now()}`, name: prev.nickname, distance: 0, isMe: true },
            ...t.members,
          ],
        };
      });
      return {
        ...prev,
        teams: updatedTeams,
        currentTeamId: team.id,
      };
    });
    setUndoRecord(null);
    setToastMessage(`「${team.name}」に所属を切り替えました`);
  };

  const handleConfirmUseCoupon = () => {
    if (!couponConfirmModal) return;
    const targetCoupon = couponConfirmModal;
    if (state.usedCouponIds.includes(targetCoupon.id)) {
      setCouponConfirmModal(null);
      return;
    }
    setState((prev) => ({
      ...prev,
      usedCouponIds: [...prev.usedCouponIds, targetCoupon.id],
    }));

    const now = new Date();
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    const code = `${targetCoupon.id.toUpperCase()}-${String(now.getTime()).slice(-4)}`;

    setCouponConfirmModal(null);
    setActiveTicketModal({
      coupon: targetCoupon,
      issuedAt: `${now.getMonth() + 1}/${now.getDate()} ${hh}:${mm}`,
      ticketCode: code,
      remainingSeconds: 300,
    });
  };

  const handleResetDemoData = () => {
    const fresh = getDefaultState();
    setState(fresh);
    setNicknameInput(fresh.nickname);
    setConfirmResetStep(false);
    setHelpModalOpen(false);
    setPointDetailModalOpen(false);
    setPointGainFlash(null);
    setUndoRecord(null);
    setToastMessage('アプリデータを初期状態にリセットしました');
  };

  const formatTimer = (sec: number) => {
    const m = String(Math.floor(sec / 60)).padStart(2, '0');
    const s = String(sec % 60).padStart(2, '0');
    return `${m}:${s}`;
  };

  const currentMultiplier = moveMode === 'green' ? 2 : state.isPassActive ? 1.5 : 1;

  return (
    <div className="min-h-screen bg-[#F5F7F9] text-slate-900 pb-24 md:pb-14">
      {/* Top Navigation Bar */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200/80">
        <div className="max-w-5xl mx-auto px-3 sm:px-6 h-15 flex items-center justify-between gap-2 sm:gap-4">
          <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
              <Bike className="w-4 h-4" />
            </div>
            <span className="font-extrabold text-sm sm:text-lg tracking-tight text-slate-900 truncate">
              マチトモ・モビリティ
            </span>
          </div>

          {/* Desktop Navigation */}
          <nav className="hidden md:flex items-center gap-1" aria-label="メインナビゲーション">
            <button
              type="button"
              onClick={() => setActiveTab('dashboard')}
              className={`px-4 py-2 rounded-xl text-sm font-bold transition-colors whitespace-nowrap shrink-0 flex items-center gap-2 ${
                activeTab === 'dashboard'
                  ? 'bg-emerald-50 text-emerald-700'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              <Home className="w-4 h-4" />
              ホーム
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('team')}
              className={`px-4 py-2 rounded-xl text-sm font-bold transition-colors whitespace-nowrap shrink-0 flex items-center gap-2 ${
                activeTab === 'team'
                  ? 'bg-emerald-50 text-emerald-700'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              <Users className="w-4 h-4" />
              チーム
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('coupon')}
              className={`px-4 py-2 rounded-xl text-sm font-bold transition-colors whitespace-nowrap shrink-0 flex items-center gap-2 ${
                activeTab === 'coupon'
                  ? 'bg-emerald-50 text-emerald-700'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              <Ticket className="w-4 h-4" />
              <span>クーポン</span>
              {availableCouponsCount > 0 && (
                <span className="font-mono-num text-xs font-extrabold text-emerald-700">
                  ({availableCouponsCount})
                </span>
              )}
            </button>
          </nav>

          {/* Header Actions: Persistent Point Balance + Pass + Help */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <div className="relative">
              <button
                type="button"
                onClick={() => setPointDetailModalOpen(true)}
                aria-label="保有ポイントの内訳を見る"
                className={`min-h-[38px] px-2.5 sm:px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all duration-200 flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                  pointGainFlash
                    ? 'bg-emerald-600 text-white scale-105 shadow-sm'
                    : 'bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                }`}
              >
                <Coins
                  className={`w-3.5 h-3.5 shrink-0 ${
                    pointGainFlash ? 'text-amber-300' : 'text-emerald-600'
                  }`}
                />
                <span className="font-mono-num text-sm font-black">
                  {formatPoints(animatedPersonalPoints)}
                </span>
                <span className="text-[11px] font-bold">pt</span>
              </button>

              {pointGainFlash && (
                <div
                  key={pointGainFlash.key}
                  aria-hidden="true"
                  className="animate-point-pop pointer-events-none absolute -bottom-7 right-0 px-2 py-0.5 rounded-lg bg-amber-500 text-white font-mono-num text-xs font-black shadow-sm whitespace-nowrap"
                >
                  +{formatPoints(pointGainFlash.points)} pt!
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => setPassModalOpen(true)}
              className={`min-h-[38px] px-2.5 sm:px-3.5 py-1.5 rounded-xl text-xs font-bold transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                state.isPassActive
                  ? 'bg-amber-100 text-amber-800 hover:bg-amber-200/80'
                  : 'bg-slate-900 text-white hover:bg-slate-800'
              }`}
            >
              <Crown className="w-3.5 h-3.5" />
              {state.isPassActive ? 'パス加入中' : 'パス'}
            </button>
            <button
              type="button"
              onClick={() => {
                setConfirmResetStep(false);
                setHelpModalOpen(true);
              }}
              aria-label="使い方と設定"
              className="min-h-[38px] min-w-[38px] rounded-xl text-slate-500 hover:text-slate-900 hover:bg-slate-100 flex items-center justify-center transition-colors"
            >
              <HelpCircle className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Toast Notification with Undo */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed top-18 left-1/2 -translate-x-1/2 z-50 w-[calc(100%-2rem)] max-w-md bg-slate-900 text-white px-4 py-3 rounded-2xl shadow-lg flex items-center justify-between gap-2 text-sm font-medium"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span className="truncate">{toastMessage}</span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {undoRecord && (
              <button
                type="button"
                onClick={handleUndoLastMove}
                className="px-2.5 py-1 rounded-lg bg-white/15 hover:bg-white/25 text-amber-300 text-xs font-bold flex items-center gap-1 transition-colors whitespace-nowrap"
              >
                <Undo2 className="w-3.5 h-3.5" />
                取り消す
              </button>
            )}
            {isDemoToast && !undoRecord && (
              <button
                type="button"
                onClick={() => playCountUpDemo(true)}
                className="px-2.5 py-1 rounded-lg bg-white/15 hover:bg-white/25 text-emerald-300 text-xs font-bold flex items-center gap-1 transition-colors whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                もう一度
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setToastMessage(null);
                setUndoRecord(null);
                setIsDemoToast(false);
              }}
              className="text-slate-400 hover:text-white p-1"
              aria-label="通知を閉じる"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="max-w-5xl mx-auto px-4 sm:px-6 pt-6 sm:pt-8">
        {/* ==================== SCREEN 1: DASHBOARD ==================== */}
        {activeTab === 'dashboard' && (
          <div className="space-y-6">
            {/* Hero / Team Progress Card — Clean 2-column summary without nested border clutter */}
            <section className="bg-white rounded-3xl border border-slate-200/80 p-6 sm:p-8 shadow-xs">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div>
                  <div className="text-xs font-semibold text-slate-500">
                    {currentTeam.area} · メンバー {currentTeam.members.length}人
                  </div>
                  <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 mt-1 tracking-tight">
                    {currentTeam.name}
                  </h1>
                </div>

                <div className="flex flex-wrap items-start gap-6 sm:text-right">
                  <div>
                    <button
                      type="button"
                      onClick={() => setPointDetailModalOpen(true)}
                      className="text-xs font-semibold text-slate-500 hover:text-emerald-700 transition-colors"
                    >
                      {state.nickname}の保有ポイント
                    </button>
                    <div className="flex items-baseline sm:justify-end gap-1.5 mt-0.5">
                      <span
                        className={`font-mono-num text-2xl font-black transition-colors duration-300 ${
                          pointGainFlash ? 'text-emerald-600' : 'text-slate-900'
                        }`}
                      >
                        {formatPoints(animatedPersonalPoints)}
                      </span>
                      <span className="text-xs font-bold text-slate-600">pt</span>
                      {pointGainFlash && (
                        <span
                          key={`hero-${pointGainFlash.key}`}
                          className="font-mono-num text-xs font-black text-emerald-600"
                        >
                          +{formatPoints(pointGainFlash.points)}
                        </span>
                      )}
                    </div>
                    <div className="font-mono-num text-xs text-slate-500">
                      {state.personalDistance} km 相当
                    </div>
                  </div>
                  <div>
                    <div className="text-xs font-semibold text-slate-500">
                      チーム目標（クーポン解放）
                    </div>
                    <div className="font-mono-num text-2xl font-black text-emerald-700 mt-0.5">
                      {formatPoints(animatedTeamPoints)}
                      <span className="text-slate-400 mx-1 text-base font-bold">/</span>
                      <span className="text-slate-800 text-base font-extrabold">
                        {formatPoints(kmToPoints(currentTeam.targetDistance))} pt
                      </span>
                    </div>
                    <div className="font-mono-num text-xs text-slate-500">
                      {currentTeam.totalDistance} / {currentTeam.targetDistance} km
                    </div>
                  </div>
                </div>
              </div>

              {/* Clean Progress Bar */}
              <div className="mt-6">
                <div
                  className="w-full h-3.5 bg-slate-100 rounded-full overflow-hidden"
                  role="progressbar"
                  aria-valuenow={progressPercent}
                  aria-valuemin={0}
                  aria-valuemax={100}
                >
                  <div
                    className="h-full bg-emerald-600 rounded-full transition-all duration-300"
                    style={{ width: `${progressPercent}%` }}
                  />
                </div>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-sm">
                  {currentTeam.totalDistance >= currentTeam.targetDistance ? (
                    <div className="flex flex-wrap items-center gap-3">
                      <span className="font-bold text-emerald-700 flex items-center gap-1.5">
                        <Trophy className="w-4 h-4 text-amber-500" />
                        目標達成！（{progressPercent}%）
                      </span>
                      <button
                        type="button"
                        onClick={handleNextGoalMilestone}
                        className="px-3 py-1.5 rounded-xl bg-amber-100 text-amber-900 text-xs font-bold hover:bg-amber-200 transition-colors"
                      >
                        次の目標（{formatPoints(kmToPoints(currentTeam.targetDistance + 50))}pt /{' '}
                        {currentTeam.targetDistance + 50}km）へ
                      </button>
                    </div>
                  ) : (
                    <span className="text-xs sm:text-sm text-slate-600">
                      達成率 <strong className="font-mono-num text-slate-900">{progressPercent}%</strong>
                      <span className="mx-2 text-slate-300">|</span>
                      目標まであと{' '}
                      <strong className="font-mono-num text-emerald-700">
                        {formatPoints(
                          kmToPoints(roundKm(currentTeam.targetDistance - currentTeam.totalDistance))
                        )}{' '}
                        pt
                      </strong>{' '}
                      <span className="font-mono-num text-slate-500">
                        ({roundKm(currentTeam.targetDistance - currentTeam.totalDistance)}km)
                      </span>
                    </span>
                  )}

                  {availableCouponsCount > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setCouponFilter('available');
                        setActiveTab('coupon');
                      }}
                      className="text-xs sm:text-sm font-bold text-emerald-700 hover:underline flex items-center gap-1"
                    >
                      今すぐ使えるクーポン {availableCouponsCount}件
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            </section>

            {/* Main 2-Column Workspace */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Left: Movement Recorder (7 cols) */}
              <section className="lg:col-span-7 bg-white rounded-3xl border border-slate-200/80 p-6 sm:p-7 shadow-xs space-y-6">
                <div className="flex items-center justify-between gap-3">
                  <h2 className="text-lg font-extrabold text-slate-900">
                    移動を記録する
                  </h2>

                  {/* Quick vs GPS Segmented Toggle */}
                  <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-xl">
                    <button
                      type="button"
                      onClick={() => setSimulatorType('quick')}
                      className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
                        simulatorType === 'quick'
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      クイック
                    </button>
                    <button
                      type="button"
                      onClick={() => setSimulatorType('gps')}
                      className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-bold transition-colors whitespace-nowrap flex items-center gap-1 ${
                        simulatorType === 'gps'
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      <Navigation className="w-3.5 h-3.5" />
                      GPS計測
                    </button>
                  </div>
                </div>

                {/* Step 1: Clean 2-Option Mode Switch */}
                <div>
                  <div className="text-xs font-bold text-slate-500 mb-2">
                    1. 移動手段を選ぶ
                  </div>
                  <div className="grid grid-cols-2 gap-2.5 p-1.5 bg-slate-100 rounded-2xl">
                    <button
                      type="button"
                      onClick={() => setMoveMode('green')}
                      className={`min-h-[52px] px-3.5 py-2 rounded-xl text-left transition-all flex items-center gap-2.5 ${
                        moveMode === 'green'
                          ? 'bg-emerald-600 text-white shadow-xs font-bold'
                          : 'text-slate-600 hover:text-slate-900 font-medium'
                      }`}
                    >
                      <Leaf
                        className={`w-5 h-5 shrink-0 ${
                          moveMode === 'green' ? 'text-emerald-100' : 'text-emerald-600'
                        }`}
                      />
                      <div className="min-w-0">
                        <div className="text-sm leading-tight truncate">徒歩・自転車</div>
                        <div
                          className={`text-xs font-semibold mt-0.5 ${
                            moveMode === 'green' ? 'text-emerald-100' : 'text-emerald-700'
                          }`}
                        >
                          2倍 · 1km = 20pt
                        </div>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => setMoveMode('normal')}
                      className={`min-h-[52px] px-3.5 py-2 rounded-xl text-left transition-all flex items-center gap-2.5 ${
                        moveMode === 'normal'
                          ? 'bg-white text-slate-900 shadow-xs font-bold'
                          : 'text-slate-600 hover:text-slate-900 font-medium'
                      }`}
                    >
                      <Train className="w-5 h-5 text-slate-500 shrink-0" />
                      <div className="min-w-0">
                        <div className="text-sm leading-tight truncate">バス・電車</div>
                        <div
                          className={`text-xs mt-0.5 ${
                            state.isPassActive ? 'text-amber-700 font-semibold' : 'text-slate-500'
                          }`}
                        >
                          {state.isPassActive ? 'パス 1.5倍 · 15pt/km' : '通常 1倍 · 10pt/km'}
                        </div>
                      </div>
                    </button>
                  </div>
                </div>

                {/* Step 2: Action Area */}
                {simulatorType === 'quick' ? (
                  <div className="space-y-5">
                    <div>
                      <div className="text-xs font-bold text-slate-500 mb-2">
                        2. 距離をタップしてポイント獲得
                      </div>
                      <div className="grid grid-cols-3 gap-3">
                        {[1, 3, 5].map((km) => {
                          const effectiveKm = roundKm(km * currentMultiplier);
                          const effectivePt = kmToPoints(effectiveKm);
                          return (
                            <button
                              key={km}
                              type="button"
                              onClick={() => handleAddDistance(km)}
                              className={`min-h-[82px] rounded-2xl p-3 flex flex-col items-center justify-center transition-transform active:scale-[0.97] ${
                                moveMode === 'green'
                                  ? 'bg-emerald-50 hover:bg-emerald-100/80 text-emerald-950'
                                  : state.isPassActive
                                  ? 'bg-amber-50 hover:bg-amber-100/80 text-slate-900'
                                  : 'bg-slate-100/80 hover:bg-slate-200/70 text-slate-900'
                              }`}
                            >
                              <div className="flex items-center gap-0.5 font-mono-num text-xl font-extrabold">
                                <Plus className="w-4 h-4" />
                                <span>{km}km</span>
                              </div>
                              <span
                                className={`text-xs font-extrabold mt-1 font-mono-num ${
                                  moveMode === 'green'
                                    ? 'text-emerald-700'
                                    : state.isPassActive
                                    ? 'text-amber-700'
                                    : 'text-slate-700'
                                }`}
                              >
                                +{effectivePt}pt
                              </span>
                              <span className="text-[11px] font-medium text-slate-500 font-mono-num">
                                (+{effectiveKm}km)
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Clean Hairline-Separated Preset Routes */}
                    <div className="pt-4 border-t border-slate-100">
                      <div className="flex items-center justify-between mb-2.5">
                        <span className="text-xs font-bold text-slate-500 flex items-center gap-1.5">
                          <Route className="w-3.5 h-3.5 text-emerald-600" />
                          いつものルートから記録
                        </span>
                        <button
                          type="button"
                          onClick={() => setShowAddPreset((prev) => !prev)}
                          className="text-xs font-bold text-emerald-700 hover:underline"
                        >
                          {showAddPreset ? '閉じる' : '+ ルート追加'}
                        </button>
                      </div>

                      {showAddPreset && (
                        <form
                          onSubmit={handleAddPreset}
                          className="mb-3 p-3 rounded-2xl bg-slate-50 flex flex-col sm:flex-row gap-2"
                        >
                          <input
                            type="text"
                            value={newPresetName}
                            onChange={(e) => setNewPresetName(e.target.value)}
                            placeholder="例: 部活帰り・塾まで"
                            className="flex-1 min-h-[40px] px-3 rounded-xl border border-slate-200 bg-white text-xs"
                          />
                          <div className="flex items-center gap-2">
                            <input
                              type="number"
                              step="0.5"
                              min="0.5"
                              max="50"
                              value={newPresetKm}
                              onChange={(e) => setNewPresetKm(e.target.value)}
                              className="w-20 min-h-[40px] px-2.5 rounded-xl border border-slate-200 bg-white text-xs font-mono-num"
                            />
                            <span className="text-xs text-slate-500">km</span>
                            <button
                              type="submit"
                              className="min-h-[40px] px-3.5 rounded-xl bg-slate-900 text-white text-xs font-bold whitespace-nowrap"
                            >
                              追加
                            </button>
                          </div>
                        </form>
                      )}

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        {state.routePresets.map((preset) => {
                          const effectiveKm = roundKm(preset.km * currentMultiplier);
                          const effectivePt = kmToPoints(effectiveKm);
                          return (
                            <button
                              key={preset.id}
                              type="button"
                              onClick={() => handleAddDistance(preset.km, preset.name)}
                              className="min-h-[46px] px-3.5 py-2 rounded-xl bg-slate-50 hover:bg-slate-100 text-left transition-colors flex items-center justify-between gap-2"
                            >
                              <span className="text-xs font-bold text-slate-800 truncate">
                                {preset.name}
                              </span>
                              <span className="font-mono-num text-xs font-extrabold text-emerald-700 shrink-0">
                                +{effectivePt}pt
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                ) : (
                  /* GPS Measurement Mode */
                  <div className="p-5 rounded-2xl bg-slate-50 space-y-4">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-600">
                        {gpsActive ? gpsStatusText : '移動しながらリアルタイムに計測'}
                      </span>
                      <span className="font-mono-num text-xs font-bold text-slate-500">
                        {formatTimer(gpsElapsedSec)}
                      </span>
                    </div>

                    <div className="text-center py-2">
                      <div className="font-mono-num text-4xl font-black text-slate-900">
                        {gpsDistanceKm.toFixed(1)} <span className="text-base font-bold">km</span>
                      </div>
                      <div className="text-xs text-emerald-700 font-bold mt-1 font-mono-num">
                        獲得予定: +{formatPoints(kmToPoints(roundKm(gpsDistanceKm * currentMultiplier)))}{' '}
                        pt (+{roundKm(gpsDistanceKm * currentMultiplier)} km)
                      </div>
                    </div>

                    {gpsActive ? (
                      <div className="space-y-2.5">
                        <button
                          type="button"
                          onClick={() => setGpsDistanceKm((prev) => roundKm(prev + 0.5))}
                          className="w-full min-h-[42px] rounded-xl bg-white border border-slate-200 text-slate-700 text-xs font-bold hover:bg-slate-100 transition-colors"
                        >
                          +0.5km テスト移動（屋内デモ用）
                        </button>
                        <button
                          type="button"
                          onClick={handleStopAndSaveGps}
                          className="w-full min-h-[48px] rounded-xl bg-emerald-600 text-white text-sm font-bold hover:bg-emerald-700 transition-colors"
                        >
                          計測を終了して記録する
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={handleStartGps}
                        className="w-full min-h-[48px] rounded-xl bg-slate-900 text-white text-sm font-bold hover:bg-slate-800 transition-colors flex items-center justify-center gap-2"
                      >
                        <Navigation className="w-4 h-4" />
                        GPS計測をスタート
                      </button>
                    )}
                  </div>
                )}
              </section>

              {/* Right Column: Coupons + Pass Card (5 cols) */}
              <div className="lg:col-span-5 space-y-6">
                <section className="bg-white rounded-3xl border border-slate-200/80 p-6 sm:p-7 shadow-xs">
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <h2 className="text-lg font-extrabold text-slate-900">
                      注目のクーポン
                    </h2>
                    <button
                      type="button"
                      onClick={() => setActiveTab('coupon')}
                      className="text-xs font-bold text-emerald-700 hover:underline flex items-center gap-1"
                    >
                      すべて見る
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <p className="text-xs text-slate-500">
                    いま使える特典・次に近い目標を優先表示
                  </p>

                  <div className="mt-4 divide-y divide-slate-100">
                    {dashboardCoupons.map((coupon) => {
                      const isUsed = state.usedCouponIds.includes(coupon.id);
                      const isUnlocked = isCouponEligible(coupon, currentTeam.totalDistance);
                      const remaining = roundKm(
                        Math.max(0, coupon.requiredKm - currentTeam.totalDistance)
                      );

                      return (
                        <div
                          key={coupon.id}
                          className="py-3.5 flex items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <div className="text-sm font-bold text-slate-900 truncate">
                              {coupon.storeName}
                            </div>
                            <div className="text-xs text-slate-600 mt-0.5 truncate">
                              <span className="font-bold text-amber-700">{coupon.benefit}</span>
                              {coupon.isPremium && ' · パス限定'}
                            </div>
                          </div>
                          <div className="shrink-0 text-xs font-bold">
                            {isUsed ? (
                              <span className="text-slate-400">使用済み</span>
                            ) : isUnlocked ? (
                              <button
                                type="button"
                                onClick={() => setCouponConfirmModal(coupon)}
                                className="px-3.5 py-2 rounded-xl bg-emerald-600 text-white hover:bg-emerald-700 transition-colors"
                              >
                                使う
                              </button>
                            ) : coupon.isPremium && !state.isPassActive ? (
                              <button
                                type="button"
                                onClick={() => setPassModalOpen(true)}
                                className="text-amber-700 hover:underline"
                              >
                                パスで解放
                              </button>
                            ) : (
                              <span className="text-slate-500 font-mono-num">
                                あと {formatPoints(kmToPoints(remaining))}pt
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>

                {/* Subtle, Clean Pass Summary Card */}
                <section className="bg-amber-50/70 rounded-3xl border border-amber-200/80 p-5 sm:p-6 flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-2xl bg-amber-500 text-white flex items-center justify-center shrink-0">
                      <Crown className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-extrabold text-slate-900 truncate">
                        {state.isPassActive ? 'マチトモ・パス加入中' : 'マチトモ・パス（月額380円）'}
                      </div>
                      <p className="text-xs text-slate-600 mt-0.5 truncate">
                        {state.isPassActive
                          ? 'スイーツ無料＆通常移動1.5倍が有効'
                          : '1回使えば元が取れる限定クーポン'}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPassModalOpen(true)}
                    className="min-h-[40px] px-4 py-2 rounded-xl bg-amber-600 text-white text-xs font-bold hover:bg-amber-700 transition-colors shrink-0"
                  >
                    {state.isPassActive ? '確認' : '詳しく'}
                  </button>
                </section>
              </div>
            </div>

            {/* Natural Spot Check-In Section (Geofence Bonus) */}
            <section className="bg-white rounded-3xl border border-slate-200/80 p-6 sm:p-7 shadow-xs">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-100">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-lg font-extrabold text-slate-900">
                      自然スポット・チェックイン
                    </h2>
                    <span className="font-mono-num text-xs font-bold text-emerald-700">
                      今週 {checkedInSpotsThisWeekCount} / {SPOTS.length} 達成
                    </span>
                  </div>
                  <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
                    公園や山頂のエリアに着くと追加ポイントをゲット！全制覇でさらに +100pt（各スポット週1回・毎週月曜リセット）
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleLocateSpots}
                  disabled={isLocatingSpots}
                  className="min-h-[42px] px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold hover:bg-slate-800 disabled:opacity-60 transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0"
                >
                  <Compass className="w-4 h-4" />
                  {isLocatingSpots ? '現在地を取得中...' : '現在地で距離を測る'}
                </button>
              </div>

              <div className="mt-5 grid grid-cols-1 md:grid-cols-2 gap-4">
                {SPOTS.map((spot) => {
                  const isCheckedThisWeek = state.spotCheckIns[spot.id] === currentWeekKey;
                  const distanceM = userLocation
                    ? Math.round(
                        haversineKm(userLocation.lat, userLocation.lng, spot.lat, spot.lng) * 1000
                      )
                    : null;
                  const isWithinRadius = distanceM !== null && distanceM <= spot.radiusM;

                  return (
                    <div
                      key={spot.id}
                      className={`rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-4 border transition-colors ${
                        isCheckedThisWeek
                          ? 'bg-emerald-50/40 border-emerald-200'
                          : 'bg-slate-50/70 border-slate-200/70'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-3 min-w-0">
                          <div
                            className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                              spot.type === '山頂・展望台'
                                ? 'bg-amber-100 text-amber-700'
                                : 'bg-emerald-100 text-emerald-700'
                            }`}
                          >
                            {spot.type === '山頂・展望台' ? (
                              <Mountain className="w-5 h-5" />
                            ) : (
                              <Trees className="w-5 h-5" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <div className="text-xs font-medium text-slate-500">
                              {spot.type} · {spot.area}
                            </div>
                            <h3 className="text-base font-extrabold text-slate-900 truncate">
                              {spot.name}
                            </h3>
                            <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                              {spot.description}
                            </p>
                          </div>
                        </div>

                        <div className="text-right shrink-0">
                          <div className="font-mono-num text-base font-black text-emerald-700">
                            +{formatPoints(kmToPoints(spot.bonusKm))}pt
                          </div>
                          <div className="font-mono-num text-[11px] font-semibold text-slate-500">
                            +{spot.bonusKm}km
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-3 pt-3 border-t border-slate-200/60">
                        <span className="text-xs font-semibold text-slate-500 font-mono-num">
                          {isCheckedThisWeek
                            ? '今週獲得済み'
                            : distanceM === null
                            ? `有効半径 ${spot.radiusM}m`
                            : isWithinRadius
                            ? `エリア内（${distanceM}m）`
                            : distanceM >= 1000
                            ? `現在地から ${(distanceM / 1000).toFixed(1)}km`
                            : `現在地から ${distanceM}m`}
                        </span>

                        {isCheckedThisWeek ? (
                          <span className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-emerald-100 text-emerald-800 text-xs font-bold flex items-center gap-1">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            チェックイン済
                          </span>
                        ) : isWithinRadius ? (
                          <button
                            type="button"
                            onClick={() => handleSpotCheckIn(spot, true)}
                            className="min-h-[38px] px-4 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 transition-colors"
                          >
                            GPSチェックイン
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleSpotCheckIn(spot, false)}
                            className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-white border border-slate-200 text-slate-700 text-xs font-bold hover:bg-slate-100 transition-colors"
                          >
                            到着テスト (+{kmToPoints(spot.bonusKm)}pt)
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Collapsible Movement Log & Eco Report */}
            <section className="bg-white rounded-3xl border border-slate-200/80 px-6 py-4 shadow-xs">
              <div className="flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => setShowLogDetail((prev) => !prev)}
                  className="flex items-center gap-2.5 text-left min-h-[44px] flex-1"
                >
                  <History className="w-4 h-4 text-slate-500 shrink-0" />
                  <span className="text-sm sm:text-base font-extrabold text-slate-900">
                    移動履歴・エコ実績レポート
                  </span>
                  <span className="text-xs font-bold text-amber-700">· パス限定</span>
                  {showLogDetail ? (
                    <ChevronUp className="w-4 h-4 text-slate-400 ml-auto" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-slate-400 ml-auto" />
                  )}
                </button>
              </div>

              {showLogDetail && (
                <div className="mt-4 pt-4 border-t border-slate-100">
                  {state.isPassActive ? (
                    <div className="space-y-5">
                      <div className="grid grid-cols-2 gap-3">
                        <div className="p-4 rounded-2xl bg-emerald-50/70">
                          <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-800">
                            <Leaf className="w-4 h-4" />
                            推定CO2削減量
                          </div>
                          <div className="font-mono-num text-xl font-extrabold text-emerald-950 mt-1">
                            {ecoStats.co2Kg} <span className="text-xs font-semibold">kg</span>
                          </div>
                        </div>
                        <div className="p-4 rounded-2xl bg-amber-50/70">
                          <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-800">
                            <Flame className="w-4 h-4" />
                            推定消費カロリー
                          </div>
                          <div className="font-mono-num text-xl font-extrabold text-amber-950 mt-1">
                            {ecoStats.kcal} <span className="text-xs font-semibold">kcal</span>
                          </div>
                        </div>
                      </div>

                      <div className="divide-y divide-slate-100">
                        {state.moveHistory.slice(0, 6).map((log) => (
                          <div
                            key={log.id}
                            className="py-3 flex items-center justify-between gap-3"
                          >
                            <div className="min-w-0">
                              <div className="text-sm font-bold text-slate-900 truncate">
                                {log.label ? `${log.label} · ` : ''}
                                {log.mode === 'green'
                                  ? '徒歩・自転車（2倍）'
                                  : 'バス・電車'}
                              </div>
                              <div className="text-xs text-slate-500 mt-0.5 truncate">
                                {log.timestamp} · {log.teamName}
                              </div>
                            </div>
                            <div className="text-right shrink-0">
                              <div className="font-mono-num text-sm font-extrabold text-emerald-700">
                                +{formatPoints(kmToPoints(log.addedKm))} pt
                              </div>
                              <div className="font-mono-num text-[11px] text-slate-500">
                                +{log.addedKm} km
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <div className="p-4 rounded-2xl bg-slate-50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <span className="text-xs text-slate-600 leading-relaxed">
                        マチトモ・パスに加入すると、過去ログ全件とCO2削減量・消費カロリーレポートが見られます。
                      </span>
                      <button
                        type="button"
                        onClick={() => setPassModalOpen(true)}
                        className="min-h-[38px] px-4 py-1.5 rounded-xl bg-amber-600 text-white text-xs font-bold hover:bg-amber-700 transition-colors shrink-0 self-start sm:self-auto"
                      >
                        パスで解放
                      </button>
                    </div>
                  )}
                </div>
              )}
            </section>
          </div>
        )}

        {/* ==================== SCREEN 2: TEAM ==================== */}
        {activeTab === 'team' && (
          <div className="space-y-6">
            {/* Current Team Detail with Visual Contribution Bars */}
            <section className="bg-white rounded-3xl border border-slate-200/80 p-6 sm:p-8 shadow-xs">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-100">
                <div>
                  <div className="text-xs font-semibold text-emerald-700">
                    現在所属中のチーム
                  </div>
                  <h1 className="text-2xl font-extrabold text-slate-900 mt-0.5">
                    {currentTeam.name}
                  </h1>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mt-1">
                    <MapPin className="w-3.5 h-3.5" />
                    <span>{currentTeam.area}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-num">
                      招待コード: {formatTeamInviteCode(currentTeam.id)}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={handleCopyInvite}
                    className="min-h-[44px] px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold hover:bg-slate-800 transition-colors flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    友達を招待
                  </button>

                  <div className="px-4 py-2 rounded-2xl bg-emerald-50">
                    <div className="text-xs text-emerald-800 font-medium">チームポイント</div>
                    <div className="font-mono-num text-lg font-extrabold text-emerald-900">
                      {formatPoints(animatedTeamPoints)} /{' '}
                      {formatPoints(kmToPoints(currentTeam.targetDistance))} pt
                    </div>
                    <div className="font-mono-num text-[11px] text-emerald-700">
                      {currentTeam.totalDistance} / {currentTeam.targetDistance} km
                    </div>
                  </div>
                </div>
              </div>

              {/* Member List with Contribution Ratio Bars */}
              <div className="mt-5">
                <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                  <h2 className="text-sm font-bold text-slate-700">
                    メンバー貢献度（{currentTeam.members.length}人）
                  </h2>

                  {editingNickname ? (
                    <form onSubmit={handleSaveNickname} className="flex items-center gap-2">
                      <input
                        type="text"
                        value={nicknameInput}
                        onChange={(e) => setNicknameInput(e.target.value)}
                        maxLength={16}
                        placeholder="ニックネーム"
                        aria-label="ニックネームを入力"
                        className="min-h-[38px] px-3 py-1 rounded-xl border border-slate-300 text-xs font-semibold w-36 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                      />
                      <button
                        type="submit"
                        className="min-h-[38px] px-3.5 py-1 rounded-xl bg-emerald-600 text-white text-xs font-bold flex items-center gap-1"
                      >
                        <Check className="w-3.5 h-3.5" />
                        保存
                      </button>
                    </form>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setNicknameInput(state.nickname);
                        setEditingNickname(true);
                      }}
                      className="text-xs font-bold text-emerald-700 hover:underline flex items-center gap-1"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      自分の名前を変更（{state.nickname}）
                    </button>
                  )}
                </div>

                <div className="space-y-3.5">
                  {currentTeam.members.map((member) => {
                    const ratio = Math.max(4, Math.round((member.distance / maxMemberDistance) * 100));
                    return (
                      <div key={member.id} className="flex items-center gap-3">
                        <div
                          className={`w-9 h-9 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${
                            member.isMe
                              ? 'bg-emerald-600 text-white'
                              : 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          {member.name.slice(0, 1)}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2 mb-1">
                            <span className="text-sm font-bold text-slate-900 truncate">
                              {member.name}
                              {member.isMe && (
                                <span className="ml-1.5 text-xs font-medium text-emerald-700">
                                  (自分)
                                </span>
                              )}
                            </span>
                            <span className="font-mono-num text-sm font-extrabold text-slate-800 shrink-0">
                              {formatPoints(kmToPoints(member.distance))} pt{' '}
                              <span className="text-xs font-medium text-slate-500">
                                ({member.distance}km)
                              </span>
                            </span>
                          </div>
                          <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                            <div
                              className={`h-full rounded-full ${
                                member.isMe ? 'bg-emerald-600' : 'bg-slate-300'
                              }`}
                              style={{ width: `${ratio}%` }}
                            />
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </section>

            {/* Search Teams & Create Team */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Find & Join Team (7 cols) */}
              <section className="lg:col-span-7 bg-white rounded-3xl border border-slate-200/80 p-6 sm:p-7 shadow-xs">
                <h2 className="text-lg font-extrabold text-slate-900">
                  チームを探す・参加する
                </h2>
                <p className="text-xs text-slate-500 mt-0.5 mb-4">
                  チーム名・エリア・招待コードで検索して切り替えられます
                </p>

                <div className="relative mb-4">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="チーム名・エリア・招待コードで検索..."
                    aria-label="チームを検索"
                    className="w-full min-h-[44px] pl-10 pr-4 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:border-transparent"
                  />
                </div>

                <div className="divide-y divide-slate-100">
                  {filteredTeams.length === 0 ? (
                    <div className="py-8 text-center text-sm text-slate-500">
                      条件に一致するチームが見つかりませんでした。
                    </div>
                  ) : (
                    filteredTeams.map((team) => {
                      const isCurrent = team.id === currentTeam.id;
                      return (
                        <div
                          key={team.id}
                          className="py-3.5 flex items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <div className="text-sm font-bold text-slate-900 truncate">
                              {team.name}
                            </div>
                            <div className="text-xs text-slate-500 mt-0.5 flex items-center gap-2">
                              <span className="truncate">{team.area}</span>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono-num shrink-0">
                                {formatPoints(kmToPoints(team.totalDistance))} /{' '}
                                {formatPoints(kmToPoints(team.targetDistance))} pt ({team.totalDistance}{' '}
                                km)
                              </span>
                            </div>
                          </div>

                          <button
                            type="button"
                            disabled={isCurrent}
                            onClick={() => handleSwitchTeam(team)}
                            className={`min-h-[40px] px-4 py-2 rounded-xl text-xs font-bold shrink-0 transition-colors ${
                              isCurrent
                                ? 'bg-emerald-50 text-emerald-700 cursor-default'
                                : 'bg-slate-900 text-white hover:bg-slate-800'
                            }`}
                          >
                            {isCurrent ? '所属中' : '参加・切替'}
                          </button>
                        </div>
                      );
                    })
                  )}
                </div>
              </section>

              {/* Create New Team Form (5 cols) */}
              <section className="lg:col-span-5 bg-white rounded-3xl border border-slate-200/80 p-6 sm:p-7 shadow-xs">
                <h2 className="text-lg font-extrabold text-slate-900">
                  チームを新しく作る
                </h2>
                <p className="text-xs text-slate-500 mt-0.5 mb-4">
                  作成すると自動的にそのチームへ切り替わります
                </p>

                <form onSubmit={handleCreateTeam} className="space-y-4" noValidate>
                  <div>
                    <label
                      htmlFor="team-name-input"
                      className="block text-xs font-bold text-slate-700 mb-1.5"
                    >
                      チーム名 <span className="text-rose-600">*</span>
                    </label>
                    <input
                      id="team-name-input"
                      type="text"
                      value={newTeamName}
                      onChange={(e) => {
                        setNewTeamName(e.target.value);
                        if (teamFormError) setTeamFormError(null);
                      }}
                      placeholder="例: 放課後サイクリング部"
                      className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:border-transparent"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="team-area-input"
                      className="block text-xs font-bold text-slate-700 mb-1.5"
                    >
                      活動エリア（任意）
                    </label>
                    <input
                      id="team-area-input"
                      type="text"
                      value={newTeamArea}
                      onChange={(e) => setNewTeamArea(e.target.value)}
                      placeholder="例: 中央公園・駅前エリア"
                      className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:border-transparent"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="team-target-input"
                      className="block text-xs font-bold text-slate-700 mb-1.5"
                    >
                      目標距離 (km) <span className="text-rose-600">*</span>
                    </label>
                    <input
                      id="team-target-input"
                      type="number"
                      min={10}
                      max={1000}
                      value={newTeamTarget}
                      onChange={(e) => {
                        setNewTeamTarget(e.target.value);
                        if (teamFormError) setTeamFormError(null);
                      }}
                      className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 text-sm font-mono-num focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:border-transparent"
                    />
                  </div>

                  {teamFormError && (
                    <div
                      role="alert"
                      className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-700 flex items-center gap-2"
                    >
                      <AlertCircle className="w-4 h-4 shrink-0" />
                      <span>{teamFormError}</span>
                    </div>
                  )}

                  <button
                    type="submit"
                    className="w-full min-h-[44px] rounded-xl bg-emerald-600 text-white text-sm font-bold hover:bg-emerald-700 transition-colors"
                  >
                    チームを作成して参加
                  </button>
                </form>
              </section>
            </div>
          </div>
        )}

        {/* ==================== SCREEN 3: COUPON ==================== */}
        {activeTab === 'coupon' && (
          <div className="space-y-6">
            <section className="bg-white rounded-3xl border border-slate-200/80 p-6 sm:p-7 shadow-xs space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h1 className="text-2xl font-extrabold text-slate-900">
                    地域店舗クーポン
                  </h1>
                  <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
                    チーム「{currentTeam.name}」の合計ポイントに応じて特典が解放されます
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => setPointDetailModalOpen(true)}
                    className="px-3.5 py-2 rounded-2xl bg-slate-100 hover:bg-slate-200/80 text-left transition-colors"
                  >
                    <div className="text-[11px] text-slate-600 font-medium">あなたの保有</div>
                    <div className="font-mono-num text-base font-extrabold text-slate-900">
                      {formatPoints(animatedPersonalPoints)} pt
                    </div>
                  </button>
                  <div className="px-4 py-2 rounded-2xl bg-emerald-50">
                    <div className="text-[11px] text-emerald-800 font-medium">チームポイント</div>
                    <div className="font-mono-num text-lg font-extrabold text-emerald-700">
                      {formatPoints(animatedTeamPoints)} pt{' '}
                      <span className="text-xs font-semibold text-emerald-800/80">
                        ({currentTeam.totalDistance}km)
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Status & Genre Filter Tabs */}
              <div className="space-y-3 pt-3 border-t border-slate-100">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-xl self-start">
                    {[
                      { id: 'all', label: 'すべて' },
                      { id: 'available', label: `今すぐ使える (${availableCouponsCount})` },
                      { id: 'standard', label: '通常' },
                      { id: 'premium', label: 'パス限定' },
                    ].map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setCouponFilter(tab.id as CouponFilter)}
                        className={`min-h-[36px] px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
                          couponFilter === tab.id
                            ? 'bg-white text-slate-900 shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>

                  {!state.isPassActive && (
                    <button
                      type="button"
                      onClick={() => setPassModalOpen(true)}
                      className="text-xs font-bold text-amber-700 hover:underline flex items-center gap-1.5 self-start sm:self-auto"
                    >
                      <Crown className="w-3.5 h-3.5" />
                      パス加入で限定特典を解放（月額380円）
                    </button>
                  )}
                </div>

                {/* Genre Filter Bar */}
                <div className="flex flex-wrap items-center gap-2">
                  {[
                    { id: 'all', label: '全ジャンル' },
                    { id: 'gourmet', label: 'グルメ・カフェ' },
                    { id: 'play', label: '遊び・エンタメ' },
                    { id: 'study_life', label: '勉強・身だしなみ' },
                    { id: 'mobility_health', label: '自転車・温泉' },
                  ].map((genre) => (
                    <button
                      key={genre.id}
                      type="button"
                      onClick={() => setCouponGenre(genre.id as CouponGenre)}
                      className={`min-h-[34px] px-3 py-1 rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
                        couponGenre === genre.id
                          ? 'bg-emerald-600 text-white'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70'
                      }`}
                    >
                      {genre.label}
                    </button>
                  ))}
                </div>
              </div>
            </section>

            {/* Coupon Cards Grid */}
            {filteredCoupons.length === 0 ? (
              <div className="bg-white rounded-3xl border border-slate-200/80 p-10 text-center">
                <p className="text-base font-bold text-slate-800">
                  該当するクーポンが見つかりませんでした
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  フィルター条件を変えるか、ホーム画面で移動を記録してチーム距離を増やそう！
                </p>
                <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
                  {(couponFilter !== 'all' || couponGenre !== 'all') && (
                    <button
                      type="button"
                      onClick={() => {
                        setCouponFilter('all');
                        setCouponGenre('all');
                      }}
                      className="min-h-[44px] px-5 py-2 rounded-xl bg-slate-100 text-slate-700 text-sm font-bold hover:bg-slate-200 transition-colors"
                    >
                      フィルターを解除
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setActiveTab('dashboard')}
                    className="min-h-[44px] px-6 py-2 rounded-xl bg-emerald-600 text-white text-sm font-bold hover:bg-emerald-700 transition-colors"
                  >
                    ホームで移動を記録する
                  </button>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {filteredCoupons.map((coupon) => {
                  const isUsed = state.usedCouponIds.includes(coupon.id);
                  const distanceReached = currentTeam.totalDistance >= coupon.requiredKm;
                  const passSatisfied = !coupon.isPremium || state.isPassActive;
                  const isUnlocked = distanceReached && passSatisfied;
                  const remainingKm = roundKm(
                    Math.max(0, coupon.requiredKm - currentTeam.totalDistance)
                  );
                  const couponProgress = Math.min(
                    100,
                    Math.round((currentTeam.totalDistance / coupon.requiredKm) * 100)
                  );

                  return (
                    <article
                      key={coupon.id}
                      className={`rounded-3xl border p-6 flex flex-col justify-between transition-colors ${
                        isUsed
                          ? 'bg-slate-100/80 border-slate-200/80 opacity-75'
                          : isUnlocked
                          ? coupon.isPremium
                            ? 'bg-white border-amber-300 shadow-xs'
                            : 'bg-white border-emerald-300 shadow-xs'
                          : 'bg-white border-slate-200/80'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2 text-xs mb-3">
                          <span className="text-slate-500 font-medium truncate">
                            {coupon.category}
                            {coupon.isPremium && ' · パス限定'}
                          </span>
                          {isUsed ? (
                            <span className="font-bold text-slate-500 flex items-center gap-1 shrink-0">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              使用済み
                            </span>
                          ) : isUnlocked ? (
                            <span className="font-bold text-emerald-700 flex items-center gap-1 shrink-0">
                              <Sparkles className="w-3.5 h-3.5" />
                              利用可能
                            </span>
                          ) : coupon.isPremium && !state.isPassActive ? (
                            <span className="font-bold text-amber-700 flex items-center gap-1 shrink-0">
                              <Crown className="w-3.5 h-3.5" />
                              パス専用
                            </span>
                          ) : (
                            <span className="font-bold text-slate-400 flex items-center gap-1 shrink-0">
                              <Lock className="w-3.5 h-3.5" />
                              未解放
                            </span>
                          )}
                        </div>

                        <h2 className="text-base font-extrabold text-slate-900">
                          {coupon.storeName}
                        </h2>
                        <div className="text-2xl font-black text-amber-600 mt-1 tracking-tight">
                          {coupon.benefit}
                        </div>
                        <p className="text-xs text-slate-600 mt-2.5 leading-relaxed">
                          {coupon.description}
                        </p>
                      </div>

                      <div className="mt-6 pt-4 border-t border-slate-100 space-y-3">
                        <div>
                          <div className="flex items-center justify-between text-xs text-slate-500 mb-1.5 font-medium">
                            <span>
                              必要: {formatPoints(kmToPoints(coupon.requiredKm))} pt ({coupon.requiredKm}
                              km)
                            </span>
                            <span className="font-mono-num font-bold text-slate-700">
                              {formatPoints(
                                kmToPoints(Math.min(currentTeam.totalDistance, coupon.requiredKm))
                              )}{' '}
                              / {formatPoints(kmToPoints(coupon.requiredKm))} pt
                            </span>
                          </div>
                          <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                            <div
                              className={`h-full rounded-full ${
                                distanceReached ? 'bg-emerald-600' : 'bg-slate-400'
                              }`}
                              style={{ width: `${couponProgress}%` }}
                            />
                          </div>
                        </div>

                        {isUsed ? (
                          <button
                            type="button"
                            disabled
                            className="w-full min-h-[44px] rounded-xl bg-slate-200 text-slate-500 text-xs font-bold cursor-not-allowed"
                          >
                            使用済み
                          </button>
                        ) : isUnlocked ? (
                          <button
                            type="button"
                            onClick={() => setCouponConfirmModal(coupon)}
                            className={`w-full min-h-[44px] rounded-xl text-white text-sm font-bold transition-colors ${
                              coupon.isPremium
                                ? 'bg-amber-600 hover:bg-amber-700'
                                : 'bg-emerald-600 hover:bg-emerald-700'
                            }`}
                          >
                            クーポンを使う
                          </button>
                        ) : coupon.isPremium && !state.isPassActive ? (
                          <button
                            type="button"
                            onClick={() => setPassModalOpen(true)}
                            className="w-full min-h-[44px] rounded-xl bg-amber-100 text-amber-900 text-xs font-bold hover:bg-amber-200 transition-colors flex items-center justify-center gap-1.5"
                          >
                            <Crown className="w-3.5 h-3.5" />
                            {distanceReached
                              ? 'パス加入で今すぐ使う'
                              : `パス加入で利用可能（あと${formatPoints(
                                  kmToPoints(remainingKm)
                                )}pt）`}
                          </button>
                        ) : (
                          <div className="w-full min-h-[44px] rounded-xl bg-slate-100 text-slate-600 text-xs font-bold flex items-center justify-center font-mono-num">
                            あと {formatPoints(kmToPoints(remainingKm))}pt ({remainingKm}km) で解放
                          </div>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </main>

      {/* Mobile Bottom Tab Bar */}
      <nav
        aria-label="モバイルナビゲーション"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200"
      >
        <div className="grid grid-cols-3 h-16">
          <button
            type="button"
            onClick={() => setActiveTab('dashboard')}
            className={`flex flex-col items-center justify-center min-h-[44px] ${
              activeTab === 'dashboard' ? 'text-emerald-600' : 'text-slate-500'
            }`}
          >
            <Home className="w-5 h-5" />
            <span className="text-[11px] font-bold mt-1">ホーム</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('team')}
            className={`flex flex-col items-center justify-center min-h-[44px] ${
              activeTab === 'team' ? 'text-emerald-600' : 'text-slate-500'
            }`}
          >
            <Users className="w-5 h-5" />
            <span className="text-[11px] font-bold mt-1">チーム</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('coupon')}
            className={`relative flex flex-col items-center justify-center min-h-[44px] ${
              activeTab === 'coupon' ? 'text-emerald-600' : 'text-slate-500'
            }`}
          >
            <Ticket className="w-5 h-5" />
            <span className="text-[11px] font-bold mt-1">
              クーポン
              {availableCouponsCount > 0 ? ` (${availableCouponsCount})` : ''}
            </span>
          </button>
        </div>
      </nav>

      {/* Goal Celebration Modal */}
      {goalCelebrationModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="celebration-title"
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="bg-white rounded-3xl max-w-sm w-full p-6 text-center shadow-xl">
            <div className="w-14 h-14 rounded-2xl bg-amber-100 text-amber-600 flex items-center justify-center mx-auto mb-4">
              <Trophy className="w-8 h-8" />
            </div>
            <h2 id="celebration-title" className="text-xl font-extrabold text-slate-900">
              チーム目標達成！
            </h2>
            <p className="text-sm text-slate-600 mt-2 leading-relaxed">
              「{goalCelebrationModal.teamName}」が目標の{' '}
              <strong className="font-mono-num text-slate-900">
                {formatPoints(kmToPoints(goalCelebrationModal.targetDistance))}pt（
                {goalCelebrationModal.targetDistance}km）
              </strong>{' '}
              を達成しました！
              {goalCelebrationModal.newlyUnlockedCount > 0 && (
                <span className="block mt-1 text-emerald-700 font-bold">
                  新しく {goalCelebrationModal.newlyUnlockedCount}件 のクーポンが解放されました！
                </span>
              )}
            </p>
            <div className="mt-6 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setGoalCelebrationModal(null);
                  setCouponFilter('available');
                  setActiveTab('coupon');
                }}
                className="w-full min-h-[44px] rounded-xl bg-emerald-600 text-white text-sm font-bold hover:bg-emerald-700 transition-colors"
              >
                使えるクーポンを見る
              </button>
              <button
                type="button"
                onClick={() => setGoalCelebrationModal(null)}
                className="w-full min-h-[44px] rounded-xl bg-slate-100 text-slate-700 text-sm font-bold hover:bg-slate-200 transition-colors"
              >
                閉じる
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Coupon Use Confirmation Modal */}
      {couponConfirmModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="coupon-confirm-title"
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="bg-white rounded-3xl max-w-sm w-full p-6 shadow-xl">
            <h2 id="coupon-confirm-title" className="text-lg font-extrabold text-slate-900">
              クーポンを使用しますか？
            </h2>
            <div className="mt-3 p-4 rounded-2xl bg-slate-50">
              <div className="text-xs text-slate-500 font-medium">
                {couponConfirmModal.storeName}
              </div>
              <div className="text-xl font-black text-amber-600 mt-0.5">
                {couponConfirmModal.benefit}
              </div>
            </div>
            <p className="text-xs text-slate-500 mt-3 leading-relaxed">
              レジ・受付のスタッフに画面をお見せください。確定すると提示用チケット画面が開き、再利用できなくなります。
            </p>
            <div className="mt-6 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setCouponConfirmModal(null)}
                className="min-h-[44px] rounded-xl bg-slate-100 text-slate-700 text-sm font-bold hover:bg-slate-200 transition-colors"
              >
                キャンセル
              </button>
              <button
                type="button"
                onClick={handleConfirmUseCoupon}
                className="min-h-[44px] rounded-xl bg-emerald-600 text-white text-sm font-bold hover:bg-emerald-700 transition-colors"
              >
                提示画面へ進む
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Store Staff Presentation Ticket Modal */}
      {activeTicketModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="ticket-title"
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="bg-white rounded-3xl max-w-sm w-full overflow-hidden shadow-2xl">
            <div className="bg-emerald-600 text-white p-5 text-center">
              <div className="text-xs font-bold text-emerald-100">
                店舗スタッフ提示用チケット
              </div>
              <h2 id="ticket-title" className="text-xl font-extrabold mt-1">
                {activeTicketModal.coupon.storeName}
              </h2>
            </div>

            <div className="p-6 text-center space-y-4">
              <div className="p-4 rounded-2xl bg-amber-50">
                <div className="text-2xl font-black text-amber-600">
                  {activeTicketModal.coupon.benefit}
                </div>
                <p className="text-xs text-slate-600 mt-1">
                  {activeTicketModal.coupon.description}
                </p>
              </div>

              <div className="flex items-center justify-center gap-2 text-sm font-bold text-emerald-700">
                <Clock className="w-4 h-4" />
                <span>有効時間:</span>
                <span className="font-mono-num text-lg">
                  {formatTimer(activeTicketModal.remainingSeconds)}
                </span>
              </div>

              <div className="text-xs text-slate-500 space-y-1 pt-3 border-t border-slate-100 font-mono-num">
                <div>利用者: {state.nickname}（{currentTeam.name}）</div>
                <div>発行: {activeTicketModal.issuedAt} · ID: {activeTicketModal.ticketCode}</div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setActiveTicketModal(null);
                  setToastMessage('クーポンを使用済みにしました！');
                }}
                className="w-full min-h-[48px] rounded-xl bg-slate-900 text-white text-sm font-bold hover:bg-slate-800 transition-colors"
              >
                提示を完了して閉じる
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Machitomo Pass Subscription Modal */}
      {passModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="pass-modal-title"
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-xl">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-amber-100 text-amber-600 flex items-center justify-center shrink-0">
                  <Crown className="w-6 h-6" />
                </div>
                <div>
                  <h2 id="pass-modal-title" className="text-lg font-extrabold text-slate-900">
                    マチトモ・パス
                  </h2>
                  <p className="text-xs font-bold text-amber-700">
                    月額 380円 · 1回使えば元が取れる！
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPassModalOpen(false)}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100"
                aria-label="閉じる"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="mt-5 space-y-3">
              <div className="p-3.5 rounded-2xl bg-amber-50/70">
                <div className="text-sm font-bold text-slate-900">
                  1. パス限定・高還元クーポン解放
                </div>
                <p className="text-xs text-slate-600 mt-0.5">
                  人気スイーツ無料（約550円相当）やカラオケ室料30%OFFなど、月額以上の特典が使えます。
                </p>
              </div>
              <div className="p-3.5 rounded-2xl bg-emerald-50/70">
                <div className="text-sm font-bold text-slate-900">
                  2. 雨の日救済・通常移動1.5倍ボーナス
                </div>
                <p className="text-xs text-slate-600 mt-0.5">
                  自転車に乗れない雨の日でも、バス・電車の通常移動が1.5倍でカウントされます。
                </p>
              </div>
              <div className="p-3.5 rounded-2xl bg-slate-50">
                <div className="text-sm font-bold text-slate-900">
                  3. 詳細レポート＆移動履歴ログ
                </div>
                <p className="text-xs text-slate-600 mt-0.5">
                  推定CO2削減量・消費カロリー・過去の移動ログをいつでも振り返れます。
                </p>
              </div>
            </div>

            <div className="mt-6 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={handleTogglePass}
                className={`w-full min-h-[48px] rounded-xl text-sm font-bold transition-colors ${
                  state.isPassActive
                    ? 'bg-slate-200 text-slate-800 hover:bg-slate-300'
                    : 'bg-amber-600 text-white hover:bg-amber-700'
                }`}
              >
                {state.isPassActive
                  ? '無料プランに戻す（デモ解約）'
                  : '月額380円で加入する（デモ体験）'}
              </button>
              <button
                type="button"
                onClick={() => setPassModalOpen(false)}
                className="w-full min-h-[44px] rounded-xl bg-slate-100 text-slate-600 text-xs font-bold hover:bg-slate-200 transition-colors"
              >
                あとで決める
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Help & Settings / Reset Modal */}
      {helpModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="help-modal-title"
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-xl">
            <div className="flex items-center justify-between gap-3">
              <h2 id="help-modal-title" className="text-lg font-extrabold text-slate-900">
                マチトモ・モビリティの使い方
              </h2>
              <button
                type="button"
                onClick={() => setHelpModalOpen(false)}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100"
                aria-label="閉じる"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="mt-4 space-y-3 text-xs text-slate-600 leading-relaxed">
              <div className="p-3.5 rounded-2xl bg-slate-50">
                <div className="font-bold text-slate-900 mb-0.5">
                  ステップ1: 移動してポイントを貯める（1km = 10pt）
                </div>
                徒歩や自転車なら距離・ポイントが2倍（1km = 20pt）！自然スポットのチェックインでも追加ポイントがもらえます。
              </div>
              <div className="p-3.5 rounded-2xl bg-slate-50">
                <div className="font-bold text-slate-900 mb-0.5">
                  ステップ2: チームで協力する
                </div>
                友達を招待してチームポイントを増やすと、よりお得なクーポンや次のチャレンジへ進めます。
              </div>
              <div className="p-3.5 rounded-2xl bg-slate-50">
                <div className="font-bold text-slate-900 mb-0.5">
                  ステップ3: お店でクーポンを使う
                </div>
                解放されたクーポンを選んで店員さんにチケット画面を見せよう！
              </div>
            </div>

            <div className="mt-6 pt-4 border-t border-slate-100 space-y-2.5">
              {confirmResetStep ? (
                <div className="p-3 rounded-2xl bg-rose-50 space-y-2">
                  <p className="text-xs font-bold text-rose-800">
                    記録したポイント・距離や作成したチームをすべて初期状態に戻しますか？
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setConfirmResetStep(false)}
                      className="min-h-[40px] rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-700"
                    >
                      やめる
                    </button>
                    <button
                      type="button"
                      onClick={handleResetDemoData}
                      className="min-h-[40px] rounded-xl bg-rose-600 text-white text-xs font-bold hover:bg-rose-700"
                    >
                      リセットを実行
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmResetStep(true)}
                  className="w-full min-h-[44px] rounded-xl border border-slate-200 text-slate-600 text-xs font-bold hover:bg-slate-50 transition-colors flex items-center justify-center gap-1.5"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  デモデータを初期状態に戻す
                </button>
              )}

              <button
                type="button"
                onClick={() => setHelpModalOpen(false)}
                className="w-full min-h-[44px] rounded-xl bg-slate-900 text-white text-sm font-bold hover:bg-slate-800 transition-colors"
              >
                閉じる
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Point Balance & Breakdown Modal */}
      {pointDetailModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="point-detail-title"
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-xl">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                  <Coins className="w-6 h-6" />
                </div>
                <div>
                  <h2 id="point-detail-title" className="text-lg font-extrabold text-slate-900">
                    保有ポイント・内訳
                  </h2>
                  <p className="text-xs text-slate-500">
                    1km 移動 ＝ 10pt 換算でいつでも確認できます
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPointDetailModalOpen(false)}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100"
                aria-label="閉じる"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="mt-5 p-5 rounded-2xl bg-emerald-50/70 text-center">
              <div className="text-xs font-bold text-emerald-800">
                {state.nickname}の保有ポイント
              </div>
              <div className="mt-1 flex items-baseline justify-center gap-1.5">
                <span className="font-mono-num text-4xl font-black text-emerald-950">
                  {formatPoints(animatedPersonalPoints)}
                </span>
                <span className="text-sm font-extrabold text-emerald-800">pt</span>
              </div>
              <div className="font-mono-num text-xs text-emerald-700 mt-1">
                累計移動距離 {state.personalDistance} km
              </div>
              <button
                type="button"
                onClick={() => playCountUpDemo(false)}
                className="mt-2.5 inline-flex items-center gap-1 text-xs font-bold text-emerald-700 hover:underline"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                カウントアップ演出を再生する
              </button>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3">
              <div className="p-3.5 rounded-2xl bg-slate-50">
                <div className="text-xs font-medium text-slate-500">移動で獲得</div>
                <div className="font-mono-num text-lg font-extrabold text-slate-900 mt-0.5">
                  {formatPoints(pointBreakdown.movePoints)} <span className="text-xs">pt</span>
                </div>
              </div>
              <div className="p-3.5 rounded-2xl bg-slate-50">
                <div className="text-xs font-medium text-slate-500">スポットボーナス</div>
                <div className="font-mono-num text-lg font-extrabold text-emerald-700 mt-0.5">
                  {formatPoints(pointBreakdown.spotPoints)} <span className="text-xs">pt</span>
                </div>
              </div>
            </div>

            <div className="mt-4 p-4 rounded-2xl border border-slate-200/80 space-y-2">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-bold text-slate-700">
                  チーム合計（{currentTeam.name}）
                </span>
                <span className="font-mono-num font-extrabold text-emerald-700">
                  {formatPoints(animatedTeamPoints)} pt ({currentTeam.totalDistance}km)
                </span>
              </div>
              {pointBreakdown.nextLockedCoupon ? (
                <p className="text-xs text-slate-600 leading-relaxed">
                  次の特典「<strong className="text-slate-900">{pointBreakdown.nextLockedCoupon.storeName}</strong>」まであと{' '}
                  <strong className="font-mono-num text-emerald-700">
                    {formatPoints(pointBreakdown.nextCouponRemainingPoints)} pt
                  </strong>{' '}
                  <span className="font-mono-num text-slate-500">
                    ({pointBreakdown.nextCouponRemainingKm}km)
                  </span>
                </p>
              ) : (
                <p className="text-xs font-bold text-emerald-700">
                  すべてのクーポンのポイント条件を達成しています！
                </p>
              )}
            </div>

            <div className="mt-4 text-xs text-slate-500 space-y-1">
              <div className="font-bold text-slate-700">ポイントの貯め方</div>
              <div>・徒歩・自転車（2倍）: 1km = 20pt</div>
              <div>
                ・バス・電車: 1km = {state.isPassActive ? '15pt（パス特典中）' : '10pt'}
              </div>
              <div>・自然スポット到着: +30〜120pt（全制覇で+100pt）</div>
            </div>

            <div className="mt-5 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setPointDetailModalOpen(false);
                  setActiveTab('coupon');
                }}
                className="min-h-[44px] rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 transition-colors"
              >
                クーポンを見る
              </button>
              <button
                type="button"
                onClick={() => setPointDetailModalOpen(false)}
                className="min-h-[44px] rounded-xl bg-slate-100 text-slate-700 text-xs font-bold hover:bg-slate-200 transition-colors"
              >
                閉じる
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
