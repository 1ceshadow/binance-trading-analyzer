import { create } from 'zustand';
import CryptoJS from 'crypto-js';
import type { BinanceUserTrade } from './binanceClient';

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

interface TradingStore {
  apiCredentials: ApiCredentials | null;
  trades: BinanceUserTrade[];
  loading: boolean;
  error: string | null;
  tradeTags: Map<string, TradeTag>;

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
}

const ENCRYPTION_KEY = 'binance-trading-analyzer-secret'; // TODO: Use from env
const TAGS_STORAGE_KEY = 'binance_trade_tags';

export const useTradingStore = create<TradingStore>((set, get) => ({
  apiCredentials: null,
  trades: [],
  loading: false,
  error: null,
  tradeTags: new Map(),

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
  }
}));
