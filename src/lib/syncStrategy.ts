import { getTradeStorage } from './tradeStorage';
import { BinanceUserTrade } from './binanceClient';

export interface CacheHitResult {
  cachedUntil: number | null; // 缓存可用到这个时间戳
  needsSyncFrom: number; // 需要从 Binance 同步的起始时间戳
  shouldUseCacheOnly: boolean; // 是否完全用缓存（无需从 Binance 拉取）
}

/**
 * SyncStrategy — 智能增量同步策略管理
 * 决定何时使用本地缓存，何时需要从 Binance 增量拉取
 */
export class SyncStrategy {
  private readonly sevenDaysMs = 7 * 24 * 60 * 60 * 1000; // 7 天的毫秒数

  /**
   * 判断是否应该进行自动增量同步
   * @param lastSyncTime - 上次同步的时间戳（毫秒）
   * @param intervalMs - 自动同步间隔（毫秒）
   * @returns true 表示应该进行增量同步
   */
  shouldAutoSync(lastSyncTime: number | null, intervalMs: number): boolean {
    if (lastSyncTime === null) {
      return true; // 首次同步，总是需要
    }

    const now = Date.now();
    const timeSinceLastSync = now - lastSyncTime;

    return timeSinceLastSync >= intervalMs;
  }

  /**
   * 获取缓存命中范围 — 决定同步窗口
   * 核心逻辑：
   * - 7 天内的数据从 Binance 增量拉取
   * - 7 天前的数据用本地缓存
   * - 如果缓存为空，返回需要完整同步
   */
  async getCacheHitRange(): Promise<CacheHitResult> {
    const storage = await getTradeStorage();

    try {
      const latestCachedTs = await storage.getLatestTimestamp();
      const now = Date.now();
      const sevenDaysAgoTs = now - this.sevenDaysMs;

      // 没有缓存数据 — 需要完整同步
      if (latestCachedTs === null) {
        return {
          cachedUntil: null,
          needsSyncFrom: now - 30 * 24 * 60 * 60 * 1000, // 默认往回 30 天
          shouldUseCacheOnly: false,
        };
      }

      // 缓存最晚数据早于 7 天前 — 需要增量拉取
      if (latestCachedTs < sevenDaysAgoTs) {
        return {
          cachedUntil: sevenDaysAgoTs,
          needsSyncFrom: sevenDaysAgoTs + 1, // 从 7 天前的下一毫秒开始
          shouldUseCacheOnly: false,
        };
      }

      // 缓存数据新鲜（7 天内有完整数据）— 完全用缓存
      return {
        cachedUntil: now,
        needsSyncFrom: now, // 不需要拉取
        shouldUseCacheOnly: true,
      };
    } catch (error) {
      console.error('[SyncStrategy] 获取缓存范围失败:', error);
      // fallback: 无法访问 IndexedDB，安全起见重新同步
      return {
        cachedUntil: null,
        needsSyncFrom: Date.now() - 7 * 24 * 60 * 60 * 1000,
        shouldUseCacheOnly: false,
      };
    }
  }

  /**
   * 合并新增数据和缓存数据，去重
   * @param newTrades - 从 Binance 新拉取的交易
   * @param cachedTrades - 从本地缓存读取的交易
   * @returns 合并后的全量交易列表（按时间戳升序）
   */
  mergeAndDeduplicate(
    newTrades: BinanceUserTrade[],
    cachedTrades: BinanceUserTrade[]
  ): BinanceUserTrade[] {
    // 用 Map 做去重，key 是 trade id
    const tradeMap = new Map<string, BinanceUserTrade>();

    // 先加缓存数据（作为基准）
    for (const trade of cachedTrades) {
      tradeMap.set(trade.id, trade);
    }

    // 再加新数据（会覆盖同 ID 的旧数据，确保最新）
    for (const trade of newTrades) {
      tradeMap.set(trade.id, trade);
    }

    // 转换为数组并按时间戳排序
    const merged = Array.from(tradeMap.values());
    merged.sort((a, b) => a.timestamp - b.timestamp);

    return merged;
  }

  /**
   * 生成易读的日期范围字符串（用于 UI 显示）
   */
  formatDateRange(startTs: number | null, endTs: number | null): string {
    if (startTs === null || endTs === null) {
      return 'N/A';
    }

    const start = new Date(startTs).toISOString().split('T')[0];
    const end = new Date(endTs).toISOString().split('T')[0];

    return `${start} ~ ${end}`;
  }

  /**
   * 计算距离上次同步已过多久（用于 UI 显示）
   */
  getTimeSinceSync(lastSyncTime: number | null): string {
    if (lastSyncTime === null) {
      return 'Never';
    }

    const now = Date.now();
    const diffMs = now - lastSyncTime;
    const diffSec = Math.floor(diffMs / 1000);
    const diffMin = Math.floor(diffSec / 60);
    const diffHour = Math.floor(diffMin / 60);
    const diffDay = Math.floor(diffHour / 24);

    if (diffDay > 0) return `${diffDay} day${diffDay > 1 ? 's' : ''} ago`;
    if (diffHour > 0) return `${diffHour} hour${diffHour > 1 ? 's' : ''} ago`;
    if (diffMin > 0) return `${diffMin} min${diffMin > 1 ? 's' : ''} ago`;
    return 'just now';
  }
}

// 全局单例实例
let strategyInstance: SyncStrategy | null = null;

/**
 * 获取全局同步策略管理器单例
 */
export function getSyncStrategy(): SyncStrategy {
  if (!strategyInstance) {
    strategyInstance = new SyncStrategy();
  }
  return strategyInstance;
}
