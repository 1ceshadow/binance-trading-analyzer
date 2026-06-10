import { BinanceUserTrade } from './binanceClient';

/**
 * TradeStorageManager — IndexedDB 持久化层
 * 管理交易数据的本地存储、查询、清理
 */
export class TradeStorageManager {
  private db: IDBDatabase | null = null;
  private readonly dbName = 'trading-db';
  private readonly storeName = 'trades';

  /**
   * 初始化 IndexedDB — 打开/创建数据库
   */
  async init(): Promise<void> {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(this.dbName, 1);

      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        this.db = request.result;
        resolve();
      };

      request.onupgradeneeded = (event: IDBVersionChangeEvent) => {
        const db = (event.target as IDBOpenDBRequest).result;

        // 创建 trades object store（key: trade id）
        if (!db.objectStoreNames.contains(this.storeName)) {
          const store = db.createObjectStore(this.storeName, { keyPath: 'id' });

          // 创建索引以支持范围查询
          store.createIndex('timestamp', 'timestamp', { unique: false });
          store.createIndex('symbol', 'symbol', { unique: false });
        }
      };
    });
  }

  /**
   * 批量保存交易 — 插入或更新（upsert）
   * 如果交易 ID 已存在则更新，否则插入新记录
   */
  async saveTrades(trades: BinanceUserTrade[]): Promise<number> {
    if (!this.db) throw new Error('IndexedDB not initialized');

    return new Promise((resolve, reject) => {
      const tx = this.db!.transaction([this.storeName], 'readwrite');
      const store = tx.objectStore(this.storeName);

      let count = 0;

      for (const trade of trades) {
        const request = store.put(trade); // put = upsert
        request.onsuccess = () => {
          count++;
        };
        request.onerror = () => reject(request.error);
      }

      tx.oncomplete = () => resolve(count);
      tx.onerror = () => reject(tx.error);
    });
  }

  /**
   * 按时间范围查询交易
   * @param options.startTime - 开始时间戳（ms）
   * @param options.endTime - 结束时间戳（ms）
   * @param options.limit - 最多返回数量
   * @returns 按时间戳排序的交易数组
   */
  async getTrades(options: {
    startTime?: number;
    endTime?: number;
    limit?: number;
  } = {}): Promise<BinanceUserTrade[]> {
    if (!this.db) throw new Error('IndexedDB not initialized');

    const { startTime, endTime, limit = 10000 } = options;

    return new Promise((resolve, reject) => {
      const tx = this.db!.transaction([this.storeName], 'readonly');
      const store = tx.objectStore(this.storeName);
      const index = store.index('timestamp');

      let range: IDBKeyRange | undefined;
      if (startTime !== undefined && endTime !== undefined) {
        range = IDBKeyRange.bound(startTime, endTime, false, false);
      } else if (startTime !== undefined) {
        range = IDBKeyRange.lowerBound(startTime, false);
      } else if (endTime !== undefined) {
        range = IDBKeyRange.upperBound(endTime, false);
      }

      const request = index.getAll(range, limit);

      request.onsuccess = () => {
        const trades = request.result as BinanceUserTrade[];
        // 按时间戳排序（升序）
        trades.sort((a, b) => a.timestamp - b.timestamp);
        resolve(trades);
      };

      request.onerror = () => reject(request.error);
    });
  }

  /**
   * 获取最后一条交易的时间戳
   * 用于判断缓存是否需要更新
   */
  async getLatestTimestamp(): Promise<number | null> {
    if (!this.db) throw new Error('IndexedDB not initialized');

    return new Promise((resolve, reject) => {
      const tx = this.db!.transaction([this.storeName], 'readonly');
      const store = tx.objectStore(this.storeName);
      const index = store.index('timestamp');

      // 按时间戳降序获取最后一条
      const request = index.openCursor(null, 'prev');

      request.onsuccess = () => {
        const cursor = request.result as IDBCursorWithValue | null;
        if (cursor) {
          const trade = cursor.value as BinanceUserTrade;
          resolve(trade.timestamp);
        } else {
          resolve(null); // 表示数据库为空
        }
      };

      request.onerror = () => reject(request.error);
    });
  }

  /**
   * 获取交易总数
   */
  async getTradeCount(): Promise<number> {
    if (!this.db) throw new Error('IndexedDB not initialized');

    return new Promise((resolve, reject) => {
      const tx = this.db!.transaction([this.storeName], 'readonly');
      const store = tx.objectStore(this.storeName);
      const request = store.count();

      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  /**
   * 获取数据范围（最早和最晚交易时间）
   */
  async getDateRange(): Promise<{ earliest: number | null; latest: number | null }> {
    if (!this.db) throw new Error('IndexedDB not initialized');

    return new Promise((resolve, reject) => {
      const tx = this.db!.transaction([this.storeName], 'readonly');
      const store = tx.objectStore(this.storeName);
      const index = store.index('timestamp');

      // 获取最早（升序，首条）
      const firstRequest = index.openCursor(null, 'next');
      let earliest: number | null = null;

      firstRequest.onsuccess = () => {
        const cursor = firstRequest.result as IDBCursorWithValue | null;
        if (cursor) {
          earliest = (cursor.value as BinanceUserTrade).timestamp;
        }

        // 获取最晚（降序，首条）
        const lastRequest = index.openCursor(null, 'prev');
        let latest: number | null = null;

        lastRequest.onsuccess = () => {
          const cursor = lastRequest.result as IDBCursorWithValue | null;
          if (cursor) {
            latest = (cursor.value as BinanceUserTrade).timestamp;
          }
          resolve({ earliest, latest });
        };

        lastRequest.onerror = () => reject(lastRequest.error);
      };

      firstRequest.onerror = () => reject(firstRequest.error);
    });
  }

  /**
   * 清空所有交易数据
   */
  async clearAll(): Promise<void> {
    if (!this.db) throw new Error('IndexedDB not initialized');

    return new Promise((resolve, reject) => {
      const tx = this.db!.transaction([this.storeName], 'readwrite');
      const store = tx.objectStore(this.storeName);
      const request = store.clear();

      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
      tx.onerror = () => reject(tx.error);
    });
  }

  /**
   * 检查 IndexedDB 是否可用（某些隐私模式下不可用）
   */
  static async isAvailable(): Promise<boolean> {
    try {
      const test = indexedDB.open('__test__');
      return new Promise((resolve) => {
        test.onsuccess = () => {
          indexedDB.deleteDatabase('__test__');
          resolve(true);
        };
        test.onerror = () => resolve(false);
      });
    } catch {
      return false;
    }
  }
}

// 全局单例实例
let storageInstance: TradeStorageManager | null = null;

/**
 * 获取全局存储管理器单例
 */
export async function getTradeStorage(): Promise<TradeStorageManager> {
  if (!storageInstance) {
    storageInstance = new TradeStorageManager();
    await storageInstance.init();
  }
  return storageInstance;
}
