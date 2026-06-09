import * as ccxt from 'ccxt';

export interface BinanceUserTrade {
  id: string;
  orderId: number;
  timestamp: number;
  datetime: string;
  symbol: string;
  side: 'buy' | 'sell';
  price: number;
  amount: number;
  cost: number;
  commission: number;
  commissionAsset: string;
  realizedPnl?: number;
  marginAsset?: string;
  positionSide?: string;
}

export class BinanceClient {
  private exchange: any;
  private readonly maxRetries = 3;
  private readonly retryDelay = 1000;
  private readonly maxTradesPerSymbol = 1000;
  private timeDifference: number = 0; // 本地时间与服务器时间的差值

  constructor(apiKey: string, apiSecret: string, proxyUrl?: string) {
    try {
      const config: any = {
        apiKey: apiKey.trim(),
        secret: apiSecret.trim(),
        enableRateLimit: true,
        timeout: 120000, // 增加超时到 120 秒
        rateLimit: 50,
        recvWindow: 120000, // 增加到 120 秒（接收窗口越大越容易通过）
        options: {
          defaultType: 'future',
          warnOnFetchOpenOrdersWithoutSymbol: false,
          warnOnFetchOpenPositionsWithoutSymbol: false,
          timeDifference: 0, // 初始化时间差
        },
      };

      // 添加代理配置（仅在服务器端）
      if (proxyUrl && typeof window === 'undefined') {
        try {
          const { HttpsProxyAgent } = require('https-proxy-agent');
          const agent = new HttpsProxyAgent(proxyUrl);
          config.agent = agent;
          config.httpAgent = agent;
          config.httpsAgent = agent;
        } catch (e) {
          console.warn('Failed to set up proxy agent');
        }
      }

      this.exchange = new (ccxt as any).binance(config);
    } catch (error) {
      throw new Error(
        `Failed to initialize Binance client: ${error instanceof Error ? error.message : String(error)}`
      );
    }
  }

  private async delay(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  private async retryWithBackoff<T>(
    fn: () => Promise<T>,
    operation: string
  ): Promise<T> {
    let lastError: any;

    for (let attempt = 1; attempt <= this.maxRetries; attempt++) {
      try {
        return await fn();
      } catch (error) {
        lastError = error;
        const errorMsg =
          error instanceof Error ? error.message : String(error);

        console.warn(
          `${operation} failed (attempt ${attempt}/${this.maxRetries}): ${errorMsg}`
        );

        if (attempt < this.maxRetries) {
          const backoffTime = this.retryDelay * Math.pow(2, attempt - 1);
          await this.delay(backoffTime);
        }
      }
    }

    throw lastError;
  }

  async fetchAllUsdmTrades(): Promise<BinanceUserTrade[]> {
    try {
      console.log('Starting to fetch all USDM futures trades...');

      // Step 0: 同步时间差 - 这是最关键的一步
      console.log('Calculating time difference with Binance server...');
      try {
        const serverTime = await this.retryWithBackoff(
          () => this.exchange.fetchTime(),
          'Fetch server time'
        );
        const localTime = Date.now();
        this.timeDifference = Number(serverTime) - localTime;
        console.log(`Time difference: ${this.timeDifference}ms (local is ${this.timeDifference > 0 ? 'behind' : 'ahead'})`);

        // 关键：设置 exchange 的时间偏移，使其在所有请求中使用
        this.exchange.options = this.exchange.options || {};
        this.exchange.options.timeDifference = this.timeDifference;

        // 同时直接设置 headers 中的时间戳（某些版本的 CCXT 需要这样）
        if (this.exchange.headers) {
          this.exchange.headers['X-MBX-CLIENT-SEND-TIME'] = Date.now() + this.timeDifference;
        }
      } catch (error) {
        console.warn('Failed to sync time:', error instanceof Error ? error.message : String(error));
        // 即使时间同步失败，也用 recvWindow 来补偿
        this.exchange.options = this.exchange.options || {};
        this.exchange.options.timeDifference = 0;
      }

      // Step 1: Load markets
      console.log('Loading markets...');
      await this.retryWithBackoff(
        () => this.exchange.load_markets(true),
        'Load markets'
      );

      // Step 2: Try to discover which symbols user has traded via income history
      // 限制只查询最近的 100 条记录以避免内存溢出
      let tradedSymbols: string[] = [];

      try {
        console.log('Discovering traded symbols via income history...');
        const incomeData = await this.retryWithBackoff(
          () =>
            this.exchange.fapiPrivateGetIncome({
              incomeType: 'REALIZED_PNL',
              limit: 100, // 降低限制避免内存溢出
            }),
          'Fetch income history'
        );

        if (Array.isArray(incomeData) && incomeData.length > 0) {
          const symbolSet = new Set<string>();
          for (const item of incomeData) {
            if (item.symbol) {
              symbolSet.add(item.symbol);
            }
          }
          tradedSymbols = [...symbolSet];
          console.log(`Found ${tradedSymbols.length} traded symbols: ${tradedSymbols.join(', ')}`);

          // 限制最多查询 50 个交易对
          if (tradedSymbols.length > 50) {
            console.log(`Limiting to first 50 symbols (found ${tradedSymbols.length})`);
            tradedSymbols = tradedSymbols.slice(0, 50);
          }
        }
      } catch (error) {
        console.warn(
          `Income history unavailable: ${error instanceof Error ? error.message : String(error)}`
        );
      }

      // Step 3: Fetch trades
      const allTrades: BinanceUserTrade[] = [];

      if (tradedSymbols.length > 0) {
        // Convert raw Binance symbols (e.g. "BTCUSDT") to CCXT format ("BTC/USDT:USDT")
        const ccxtSymbols = tradedSymbols.map((s) => {
          // 使用正则表达式避免重复替换 USDT
          const base = s.replace(/USDT$/, '');
          return `${base}/USDT:USDT`;
        });

        console.log(`Fetching trades for ${ccxtSymbols.length} symbols...`);

        for (const symbol of ccxtSymbols) {
          try {
            const trades = await this.retryWithBackoff(
              () =>
                this.exchange.fetchMyTrades(
                  symbol,
                  undefined,
                  this.maxTradesPerSymbol // 限制返回的交易数量
                ),
              `Fetch trades for ${symbol}`
            );

            if (Array.isArray(trades) && trades.length > 0) {
              const transformedTrades = this.transformTrades(trades);
              allTrades.push(...transformedTrades);
              console.log(`✓ ${symbol}: ${trades.length} trades`);

              // 防止内存溢出：如果已获取超过 10000 条交易，立即返回
              if (allTrades.length > 10000) {
                console.warn(
                  `Reached 10000 trades limit. Stopping fetch to prevent memory overflow.`
                );
                return allTrades.sort((a, b) => a.timestamp - b.timestamp);
              }
            }
          } catch (error) {
            const msg = error instanceof Error ? error.message : String(error);
            console.warn(`Skipped ${symbol}: ${msg}`);
          }

          await this.delay(100);
        }
      } else {
        // Fallback: try common symbols
        console.log('No income history found, trying common symbols...');
        const fallbackSymbols = this.getCommonFuturesSymbols().slice(0, 10); // 只尝试前 10 个

        for (const symbol of fallbackSymbols) {
          try {
            const trades = await this.retryWithBackoff(
              () =>
                this.exchange.fetchMyTrades(
                  symbol,
                  undefined,
                  this.maxTradesPerSymbol
                ),
              `Fetch trades for ${symbol}`
            );

            if (Array.isArray(trades) && trades.length > 0) {
              const transformedTrades = this.transformTrades(trades);
              allTrades.push(...transformedTrades);
              console.log(`✓ ${symbol}: ${trades.length} trades`);
            }
          } catch (error) {
            // Silently skip - most symbols won't have trades
          }

          await this.delay(100);
        }
      }

      console.log(`Total trades fetched: ${allTrades.length}`);
      return allTrades.sort((a, b) => a.timestamp - b.timestamp);
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      console.error('Error fetching all trades:', msg);
      throw new Error(`Failed to fetch trades from Binance: ${msg}`);
    }
  }

  private getCommonFuturesSymbols(): string[] {
    return [
      'BTC/USDT:USDT',
      'ETH/USDT:USDT',
      'BNB/USDT:USDT',
      'XRP/USDT:USDT',
      'SOL/USDT:USDT',
      'ADA/USDT:USDT',
      'DOGE/USDT:USDT',
      'AVAX/USDT:USDT',
      'LINK/USDT:USDT',
      'LTC/USDT:USDT',
      'ATOM/USDT:USDT',
      'UNI/USDT:USDT',
      'ARB/USDT:USDT',
      'OP/USDT:USDT',
      'APT/USDT:USDT',
      'FIL/USDT:USDT',
      'NEAR/USDT:USDT',
      'TRX/USDT:USDT',
      'ETC/USDT:USDT',
      'BCH/USDT:USDT',
    ];
  }

  private transformTrades(trades: any[]): BinanceUserTrade[] {
    return trades
      .filter((trade) => trade && trade.id)
      .map((trade) => {
        try {
          return {
            id: String(trade.id || ''),
            orderId: Number(trade.info?.orderId || trade.orderId || 0),
            timestamp: Number(trade.timestamp || 0),
            datetime: String(trade.datetime || ''),
            symbol: String(trade.symbol || ''),
            side: (String(trade.side || 'buy').toLowerCase() as 'buy' | 'sell'),
            price: Number(trade.price || 0),
            amount: Number(trade.amount || 0),
            cost: Number(trade.cost || 0),
            commission: Number(
              trade.fee?.cost || trade.info?.commission || 0
            ),
            commissionAsset: String(
              trade.fee?.currency || trade.info?.commissionAsset || 'USDT'
            ),
            realizedPnl: trade.info?.realizedPnl
              ? Number(trade.info.realizedPnl)
              : undefined,
            marginAsset: String(trade.info?.marginAsset || 'USDT'),
            positionSide: String(trade.info?.positionSide || 'BOTH'),
          };
        } catch (err) {
          console.warn(`Failed to transform trade ${trade.id}:`, err);
          return null as any;
        }
      })
      .filter((trade) => trade !== null);
  }
}
