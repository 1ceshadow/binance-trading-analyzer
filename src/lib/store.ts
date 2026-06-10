import { create } from 'zustand';
import CryptoJS from 'crypto-js';
import type { BinanceUserTrade } from './binanceClient';
import { getTradeStorage } from './tradeStorage';

interface ApiCredentials {
  apiKey: string;
  apiSecret: string;
}

export interface TradeTag {
  tradeId: string;
  tags: string[];
  notes: string;
  timestamp: number;
}

export interface CacheInfo {
  lastSyncTime: number | null; // 最后同步时间戳（毫秒）
  tradeCount: number; // 本地缓存交易总数
  earliestDate: string | null; // 数据范围（ISO 字符串）
  latestDate: string | null;
  autoSyncIntervalMs: number; // 自动同步间隔（默认 1 小时）
}

interface TradingStore {
  apiCredentials: ApiCredentials | null;
  trades: BinanceUserTrade[];
  loading: boolean;
  error: string | null;
  tradeTags: Map<string, TradeTag>;
  cacheInfo: CacheInfo; // 新增：缓存信息

  setApiCredentials: (apiKey: string, apiSecret: string) => void;
  clearApiCredentials: () => void;
  setTrades: (trades: BinanceUserTrade[]) => void;
  setLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;
  getStoredCredentials: () => ApiCredentials | null;
  addTagToTrade: (tradeId: string, tag: string) => void;
  removeTagFromTrade: (tradeId: string, tag: string) => void;
  setTradeNotes: (tradeId: string, notes: string) => void;
  getTradeTag: (tradeId: string) => TradeTag | undefined;
  loadTagsFromStorage: () => void;
  saveTagsToStorage: () => void;
  // 新增：缓存相关方法
  loadTradesFromCache: () => Promise<void>;
  setCacheInfo: (info: Partial<CacheInfo>) => void;
  setAutoSyncInterval: (intervalMs: number) => void;
  updateCacheInfo: () => Promise<void>;
}

const ENCRYPTION_KEY = 'binance-trading-analyzer-secret'; // TODO: Use from env
const TAGS_STORAGE_KEY = 'binance_trade_tags';

export const useTradingStore = create<TradingStore>((set, get) => ({
  apiCredentials: null,
  trades: [],
  loading: false,
  error: null,
  tradeTags: new Map(),
  cacheInfo: {
    lastSyncTime: null,
    tradeCount: 0,
    earliestDate: null,
    latestDate: null,
    autoSyncIntervalMs: 3600000, // 默认 1 小时
  },

  setApiCredentials: (apiKey: string, apiSecret: string) => {
    const encrypted = CryptoJS.AES.encrypt(
      JSON.stringify({ apiKey, apiSecret }),
      ENCRYPTION_KEY
    ).toString();

    if (typeof window !== 'undefined') {
      localStorage.setItem('binance_credentials', encrypted);
    }

    set({ apiCredentials: { apiKey, apiSecret } });
  },

  clearApiCredentials: () => {
    if (typeof window !== 'undefined') {
      localStorage.removeItem('binance_credentials');
    }
    set({ apiCredentials: null });
  },

  setTrades: (trades: BinanceUserTrade[]) => set({ trades }),
  setLoading: (loading: boolean) => set({ loading }),
  setError: (error: string | null) => set({ error }),

  getStoredCredentials: () => {
    if (typeof window === 'undefined') return null;

    const encrypted = localStorage.getItem('binance_credentials');
    if (!encrypted) return null;

    try {
      const decrypted = CryptoJS.AES.decrypt(encrypted, ENCRYPTION_KEY).toString(
        CryptoJS.enc.Utf8
      );
      return JSON.parse(decrypted);
    } catch {
      return null;
    }
  },

  addTagToTrade: (tradeId: string, tag: string) => {
    const state = get();
    const currentTag = state.tradeTags.get(tradeId) || { tradeId, tags: [], notes: '', timestamp: Date.now() };

    if (!currentTag.tags.includes(tag)) {
      currentTag.tags.push(tag);
      const newTags = new Map(state.tradeTags);
      newTags.set(tradeId, currentTag);
      set({ tradeTags: newTags });
      get().saveTagsToStorage();
    }
  },

  removeTagFromTrade: (tradeId: string, tag: string) => {
    const state = get();
    const currentTag = state.tradeTags.get(tradeId);

    if (currentTag) {
      currentTag.tags = currentTag.tags.filter(t => t !== tag);
      const newTags = new Map(state.tradeTags);

      if (currentTag.tags.length === 0 && currentTag.notes === '') {
        newTags.delete(tradeId);
      } else {
        newTags.set(tradeId, currentTag);
      }

      set({ tradeTags: newTags });
      get().saveTagsToStorage();
    }
  },

  setTradeNotes: (tradeId: string, notes: string) => {
    const state = get();
    const currentTag = state.tradeTags.get(tradeId) || { tradeId, tags: [], notes: '', timestamp: Date.now() };

    currentTag.notes = notes;
    const newTags = new Map(state.tradeTags);
    newTags.set(tradeId, currentTag);
    set({ tradeTags: newTags });
    get().saveTagsToStorage();
  },

  getTradeTag: (tradeId: string) => {
    return get().tradeTags.get(tradeId);
  },

  loadTagsFromStorage: () => {
    if (typeof window === 'undefined') return;

    try {
      const stored = localStorage.getItem(TAGS_STORAGE_KEY);
      if (stored) {
        const data = JSON.parse(stored);
        const tagsMap = new Map<string, TradeTag>(Object.entries(data));
        set({ tradeTags: tagsMap });
      }
    } catch {
      console.error('Failed to load trade tags from storage');
    }
  },

  saveTagsToStorage: () => {
    if (typeof window === 'undefined') return;

    try {
      const state = get();
      const obj = Object.fromEntries(state.tradeTags);
      localStorage.setItem(TAGS_STORAGE_KEY, JSON.stringify(obj));
    } catch {
      console.error('Failed to save trade tags to storage');
    }
  },

  // 新增：从本地缓存加载交易到内存
  loadTradesFromCache: async () => {
    if (typeof window === 'undefined') return;

    try {
      const storage = await getTradeStorage();
      const trades = await storage.getTrades({ limit: 100000 });
      set({ trades });
      await get().updateCacheInfo();
    } catch (error) {
      console.error('[Store] Failed to load trades from cache:', error);
    }
  },

  // 新增：更新缓存信息（统计信息）
  setCacheInfo: (info: Partial<CacheInfo>) => {
    const state = get();
    set({
      cacheInfo: {
        ...state.cacheInfo,
        ...info,
      },
    });
  },

  // 新增：设置自动同步间隔
  setAutoSyncInterval: (intervalMs: number) => {
    get().setCacheInfo({ autoSyncIntervalMs: intervalMs });
  },

  // 新增：更新缓存信息（从 IndexedDB 读取统计）
  updateCacheInfo: async () => {
    if (typeof window === 'undefined') return;

    try {
      const storage = await getTradeStorage();
      const [tradeCount, dateRange] = await Promise.all([
        storage.getTradeCount(),
        storage.getDateRange(),
      ]);

      const earliestDate = dateRange.earliest
        ? new Date(dateRange.earliest).toISOString().split('T')[0]
        : null;
      const latestDate = dateRange.latest
        ? new Date(dateRange.latest).toISOString().split('T')[0]
        : null;

      get().setCacheInfo({
        tradeCount,
        earliestDate,
        latestDate,
        lastSyncTime: Date.now(),
      });
    } catch (error) {
      console.error('[Store] Failed to update cache info:', error);
    }
  },
}));
