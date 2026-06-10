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
  private readonly retryDelay = 500;
  private readonly maxTradesPerSymbol = 1000;
  private readonly queryDelay = 30;

  constructor(apiKey: string, apiSecret: string, proxyUrl?: string) {
    try {
      const config: any = {
        apiKey: apiKey.trim(),
        secret: apiSecret.trim(),
        enableRateLimit: true,
        timeout: 30000,
        rateLimit: 20,
        options: {
          defaultType: 'future',
          warnOnFetchOpenOrdersWithoutSymbol: false,
          warnOnFetchOpenPositionsWithoutSymbol: false,
          // 关键：让 CCXT 在 load_markets 时自动校准时间差。
          // CCXT 约定 timeDifference = 本地 - 服务器（本地快则为正），
          // nonce = 本地 - timeDifference ≈ 服务器时间。
          // 正确应对 VPN 导致的本地时钟快进（实测本地快约 12 秒）。
          adjustForTimeDifference: true,
          // 跳过 spot 端点 sapi/v1/capital/config/getall（fetchCurrencies）：
          // 合约分析用不到，且该端点慢、对地区/权限敏感，是同步失败的元凶之一。
          fetchCurrencies: false,
          recvWindow: 10000,
        },
      };

      // 添加代理配置（仅在服务器端）。VPN 环境下币安需经代理访问。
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

        // 检测时间戳快的错误 (-1021)：重新校准时间差后立即重试。
        // adjustForTimeDifference 已在 load_markets 时校准过一次，
        // 但若连接期间时钟继续漂移仍可能触发，这里再校准一次兜底。
        if (
          errorMsg.includes('-1021') &&
          attempt < this.maxRetries
        ) {
          try {
            await this.exchange.loadTimeDifference();
            console.warn(
              `⏱️ -1021 detected, recalibrated timeDifference=${this.exchange.options.timeDifference}ms. Retrying...`
            );
            continue; // 立即重试，不等待
          } catch (calErr) {
            console.warn('Failed to recalibrate time difference:', calErr);
          }
        }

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

  async fetchAllUsdmTrades(options?: {
    daysBack?: number; // 只查询最近 N 天（7/30/all）
    onProgress?: (message: string) => void;
  }): Promise<BinanceUserTrade[]> {
    const progressCallback = options?.onProgress || console.log;

    try {
      progressCallback('Starting to fetch all USDM futures trades...');

      // Step 1: Load markets（adjustForTimeDifference 会在此自动校准时间差）
      progressCallback('Loading markets and calibrating server time...');
      await this.retryWithBackoff(
        () => this.exchange.load_markets(true),
        'Load markets'
      );
      progressCallback(
        `Time calibrated: ${this.exchange.options.timeDifference}ms`
      );

      // Step 2: 发现交易过的交易对（支持分页）
      let tradedSymbols: string[] = [];
      const startTime = options?.daysBack
        ? Date.now() - (options.daysBack * 24 * 60 * 60 * 1000)
        : undefined;

      try {
        progressCallback('Discovering traded symbols via income history...');
        const symbolSet = new Set<string>();
        let hasMore = true;
        let allIncomeData: any[] = [];
        let fromId = undefined;

        // 分页获取所有收入历史以发现所有交易对
        while (hasMore) {
          const params: any = {
            incomeType: 'REALIZED_PNL',
            limit: 1000, // CCXT max limit
          };

          if (startTime) {
            params.startTime = startTime;
          }
          if (fromId) {
            params.fromId = fromId;
          }

          const incomeData = await this.retryWithBackoff(
            () => this.exchange.fapiPrivateGetIncome(params),
            'Fetch income history'
          );

          if (Array.isArray(incomeData) && incomeData.length > 0) {
            allIncomeData.push(...incomeData);
            for (const item of incomeData) {
              if (item.symbol) {
                symbolSet.add(item.symbol);
              }
            }

            // 继续分页
            if (incomeData.length < 1000) {
              hasMore = false;
            } else {
              // CCXT 返回的最后一个 item 有 id，用于下一次分页
              fromId = incomeData[incomeData.length - 1].id;
              progressCallback(`Fetched ${allIncomeData.length} income records...`);
            }
          } else {
            hasMore = false;
          }

          await this.delay(this.queryDelay); // Rate limit
        }

        tradedSymbols = [...symbolSet];
        if (tradedSymbols.length > 0) {
          progressCallback(`Found ${tradedSymbols.length} traded symbols from ${allIncomeData.length} income records`);

          // 不再限制交易对数量，支持更多交易对
          if (tradedSymbols.length > 100) {
            progressCallback(`Processing ${tradedSymbols.length} symbols (may take longer)...`);
          }
        }
      } catch (error) {
        progressCallback(
          `Income history unavailable: ${error instanceof Error ? error.message : String(error)}`
        );
      }

      // Step 3: 分批拉取交易
      const allTrades: BinanceUserTrade[] = [];

      if (tradedSymbols.length > 0) {
        // Convert raw Binance symbols (e.g. "BTCUSDT" or "BTCUSDC") to CCXT format ("BTC/USDT:USDT" or "BTC/USDC:USDC")
        const ccxtSymbols = tradedSymbols.map((s) => {
          // 检测引用货币（支持 USDC、USDT）
          const isUsdc = s.endsWith('USDC');
          const quote = isUsdc ? 'USDC' : 'USDT';
          const base = s.slice(0, -quote.length);
          return `${base}/${quote}:${quote}`;
        });

        progressCallback(`Fetching trades for ${ccxtSymbols.length} symbols...`);

        for (let i = 0; i < ccxtSymbols.length; i++) {
          const symbol = ccxtSymbols[i];
          try {
            progressCallback(`[${i + 1}/${ccxtSymbols.length}] Fetching ${symbol}...`);

            const trades = await this.retryWithBackoff(
              () =>
                this.exchange.fetchMyTrades(
                  symbol,
                  startTime, // 支持时间范围过滤
                  this.maxTradesPerSymbol
                ),
              `Fetch trades for ${symbol}`
            );

            if (Array.isArray(trades) && trades.length > 0) {
              const transformedTrades = this.transformTrades(trades);
              allTrades.push(...transformedTrades);
              progressCallback(`  ✓ ${symbol}: ${trades.length} trades (total: ${allTrades.length})`);

              // 防止内存溢出
              if (allTrades.length > 20000) {
                progressCallback(`Reached 20000 trades limit. Returning...`);
                return allTrades.sort((a, b) => a.timestamp - b.timestamp);
              }
            }
          } catch (error) {
            const msg = error instanceof Error ? error.message : String(error);
            progressCallback(`  ⚠ Skipped ${symbol}: ${msg}`);
          }

          // Rate limiting - 减少延迟以加快查询
          await this.delay(this.queryDelay);
        }

        progressCallback(`✅ Successfully fetched ${allTrades.length} total trades`);
      } else {
        // Fallback: try common symbols
        progressCallback('No income history found, trying common symbols...');
        const fallbackSymbols = this.getCommonFuturesSymbols().slice(0, 10);

        for (const symbol of fallbackSymbols) {
          try {
            const trades = await this.retryWithBackoff(
              () =>
                this.exchange.fetchMyTrades(
                  symbol,
                  startTime,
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

  async fetchFundingIncomeStats(options?: {
    startTime?: number;
    onProgress?: (message: string) => void;
  }): Promise<{
    totalFundingFee: number;
    fundingCount: number;
    avgFundingRate: number;
    dailyStats: Array<{ date: string; fee: number; count: number }>;
  }> {
    const progressCallback = options?.onProgress || console.log;

    try {
      progressCallback('Fetching funding fee history...');

      const incomeData = await this.retryWithBackoff(
        () =>
          this.exchange.fapiPrivateGetIncome({
            incomeType: 'FUNDING_FEE',
            limit: 500,
            startTime: options?.startTime,
          }),
        'Fetch funding fee history'
      );

      if (!Array.isArray(incomeData)) {
        return {
          totalFundingFee: 0,
          fundingCount: 0,
          avgFundingRate: 0,
          dailyStats: [],
        };
      }

      let totalFundingFee = 0;
      const dailyMap = new Map<string, { fee: number; count: number }>();

      for (const item of incomeData) {
        if (item.income !== undefined) {
          const fee = Number(item.income);
          totalFundingFee += fee;

          const date = new Date(Number(item.time)).toISOString().split('T')[0];
          const existing = dailyMap.get(date) || { fee: 0, count: 0 };
          dailyMap.set(date, {
            fee: existing.fee + fee,
            count: existing.count + 1,
          });
        }
      }

      const dailyStats = Array.from(dailyMap.entries()).map(([date, data]) => ({
        date,
        ...data,
      }));

      progressCallback(
        `Fetched ${incomeData.length} funding records, total fee: ${totalFundingFee.toFixed(2)} USDT`
      );

      return {
        totalFundingFee,
        fundingCount: incomeData.length,
        avgFundingRate: incomeData.length > 0 ? totalFundingFee / incomeData.length : 0,
        dailyStats,
      };
    } catch (error) {
      progressCallback(
        `Failed to fetch funding fee: ${error instanceof Error ? error.message : String(error)}`
      );
      return {
        totalFundingFee: 0,
        fundingCount: 0,
        avgFundingRate: 0,
        dailyStats: [],
      };
    }
  }

  async fetchIncomeStats(options?: {
    startTime?: number;
    onProgress?: (message: string) => void;
  }): Promise<{
    totalRealizedPnl: number;
    totalCommission: number;
    totalFundingFee: number;
    netPnl: number;
    incomeTypes: Record<string, { amount: number; count: number }>;
  }> {
    const progressCallback = options?.onProgress || console.log;

    try {
      progressCallback('Fetching income statistics...');

      const incomeData = await this.retryWithBackoff(
        () =>
          this.exchange.fapiPrivateGetIncome({
            limit: 500,
            startTime: options?.startTime,
          }),
        'Fetch income history'
      );

      if (!Array.isArray(incomeData)) {
        return {
          totalRealizedPnl: 0,
          totalCommission: 0,
          totalFundingFee: 0,
          netPnl: 0,
          incomeTypes: {},
        };
      }

      let totalRealizedPnl = 0;
      let totalCommission = 0;
      let totalFundingFee = 0;
      const incomeTypes: Record<string, { amount: number; count: number }> = {};

      for (const item of incomeData) {
        const amount = Number(item.income || 0);
        const type = String(item.incomeType || 'UNKNOWN');

        if (!incomeTypes[type]) {
          incomeTypes[type] = { amount: 0, count: 0 };
        }

        incomeTypes[type].amount += amount;
        incomeTypes[type].count += 1;

        if (type === 'REALIZED_PNL') {
          totalRealizedPnl += amount;
        } else if (type === 'COMMISSION') {
          totalCommission += amount;
        } else if (type === 'FUNDING_FEE') {
          totalFundingFee += amount;
        }
      }

      const netPnl = totalRealizedPnl - totalCommission - totalFundingFee;

      progressCallback(
        `Income stats: PnL=${totalRealizedPnl.toFixed(2)}, Commission=${totalCommission.toFixed(2)}, Funding=${totalFundingFee.toFixed(2)}`
      );

      return {
        totalRealizedPnl,
        totalCommission,
        totalFundingFee,
        netPnl,
        incomeTypes,
      };
    } catch (error) {
      progressCallback(
        `Failed to fetch income stats: ${error instanceof Error ? error.message : String(error)}`
      );
      return {
        totalRealizedPnl: 0,
        totalCommission: 0,
        totalFundingFee: 0,
        netPnl: 0,
        incomeTypes: {},
      };
    }
  }

  // Binance 限制：单次查询时间区间最大 7 天。用略小于 7 天的窗口分片。
  private static readonly CHUNK_MS = 7 * 24 * 60 * 60 * 1000 - 1000;

  /**
   * 按 ≤7 天的时间窗口分片拉取单个交易对的成交记录。
   * 每个窗口内按时间游标翻页（startTime 推进），直到该窗口返回不足 limit。
   */
  private async fetchSymbolTradesChunked(
    ccxtSymbol: string,
    startTime: number,
    endTime: number,
    progressCallback: (message: string) => void
  ): Promise<BinanceUserTrade[]> {
    const all: BinanceUserTrade[] = [];
    const seen = new Set<string>();
    let winStart = startTime;

    while (winStart < endTime) {
      const winEnd = Math.min(winStart + BinanceClient.CHUNK_MS, endTime);
      let cursor = winStart;
      let guard = 0;

      // 窗口内翻页：按时间游标推进
      while (guard++ < 100) {
        const params: any = { startTime: cursor, endTime: winEnd };
        const raw = await this.retryWithBackoff(
          () =>
            this.exchange.fetchMyTrades(
              ccxtSymbol,
              undefined,
              this.maxTradesPerSymbol,
              params
            ),
          `Fetch ${ccxtSymbol} window`
        );

        if (!Array.isArray(raw) || raw.length === 0) break;

        const transformed = this.transformTrades(raw);
        for (const t of transformed) {
          if (!seen.has(t.id)) {
            seen.add(t.id);
            all.push(t);
          }
        }

        if (raw.length < this.maxTradesPerSymbol) break;

        // 推进游标到最后一笔成交时间之后
        const lastTs = Number(raw[raw.length - 1].timestamp);
        if (!lastTs || lastTs <= cursor) break; // 防止死循环
        cursor = lastTs + 1;
        await this.delay(this.queryDelay);
      }

      winStart = winEnd + 1;
      await this.delay(this.queryDelay);
    }

    return all.sort((a, b) => a.timestamp - b.timestamp);
  }

  /**
   * 按 ≤7 天窗口回溯收入历史，发现所有交易过的交易对。
   * 返回每个交易对的活跃时间范围（最早/最晚收入时间），用于精确分片，
   * 避免对无活动的窗口做无效查询。
   * 不限制 incomeType（COMMISSION 在每笔成交时产生，可发现全部交易对）。
   */
  private async discoverSymbolsChunked(
    hardStart: number,
    isAllMode: boolean,
    progressCallback: (message: string) => void
  ): Promise<{ ranges: Map<string, { earliest: number; latest: number }> }> {
    const now = Date.now();
    const ranges = new Map<string, { earliest: number; latest: number }>();
    let winEnd = now;
    let consecutiveEmpty = 0;
    let totalRecords = 0;

    while (winEnd > hardStart) {
      const winStart = Math.max(winEnd - BinanceClient.CHUNK_MS, hardStart);
      let page = 1;
      let windowHas = false;

      while (page <= 20) {
        const params: any = {
          startTime: winStart,
          endTime: winEnd,
          limit: 1000,
          page,
        };
        const income = await this.retryWithBackoff(
          () => this.exchange.fapiPrivateGetIncome(params),
          'Fetch income window'
        );

        if (!Array.isArray(income) || income.length === 0) break;

        windowHas = true;
        totalRecords += income.length;
        for (const item of income) {
          if (!item.symbol) continue;
          const t = Number(item.time);
          const r = ranges.get(item.symbol);
          if (!r) {
            ranges.set(item.symbol, { earliest: t, latest: t });
          } else {
            if (t < r.earliest) r.earliest = t;
            if (t > r.latest) r.latest = t;
          }
        }

        if (income.length < 1000) break;
        page++;
        await this.delay(this.queryDelay);
      }

      if (windowHas) {
        consecutiveEmpty = 0;
        progressCallback(
          `发现 ${ranges.size} 个交易对 (${totalRecords} 条收入, 回溯至 ${new Date(winStart).toISOString().slice(0, 10)})`
        );
      } else {
        consecutiveEmpty++;
      }

      // 全部模式：连续 8 个空窗口（约 56 天无活动）后提前停止
      if (isAllMode && consecutiveEmpty >= 8) {
        progressCallback('连续多个空窗口，停止回溯');
        break;
      }

      winEnd = winStart - 1;
      await this.delay(this.queryDelay);
    }

    return { ranges };
  }

  async fetchAllUsdmTradesStream(options?: {
    daysBack?: number;
    onProgress?: (message: string) => void;
  }, onChunk?: (trades: BinanceUserTrade[], symbolIndex: number, totalSymbols: number) => void): Promise<void> {
    const progressCallback = options?.onProgress || console.log;
    const chunkCallback = onChunk || (() => {});

    try {
      progressCallback('Starting streaming fetch of USDM futures trades...');

      // Step 1: Load markets（adjustForTimeDifference 会在此自动校准时间差）
      progressCallback('Loading markets and calibrating server time...');
      await this.retryWithBackoff(
        () => this.exchange.load_markets(true),
        'Load markets'
      );

      // Step 2: 发现交易对（按 7 天窗口回溯收入历史）
      const now = Date.now();
      const isAllMode = !options?.daysBack;
      // 全部模式回溯上限 2 年；指定天数则用对应窗口
      const hardStart = isAllMode
        ? now - 730 * 24 * 60 * 60 * 1000
        : now - options!.daysBack! * 24 * 60 * 60 * 1000;

      let tradedSymbols: string[] = [];
      let symbolRanges = new Map<string, { earliest: number; latest: number }>();

      try {
        progressCallback('发现交易过的交易对（按 7 天窗口扫描）...');
        const { ranges } = await this.discoverSymbolsChunked(
          hardStart,
          isAllMode,
          progressCallback
        );
        symbolRanges = ranges;
        tradedSymbols = [...ranges.keys()];
        progressCallback(`共发现 ${tradedSymbols.length} 个交易对`);
      } catch (error) {
        progressCallback(
          `Income history unavailable: ${error instanceof Error ? error.message : String(error)}`
        );
      }

      // Step 3: 流式拉取交易 - 逐个交易对，仅在其活跃时间范围内分片
      if (tradedSymbols.length > 0) {
        progressCallback(`开始分片拉取 ${tradedSymbols.length} 个交易对...`);

        for (let i = 0; i < tradedSymbols.length; i++) {
          const raw = tradedSymbols[i];
          // 检测引用货币（支持 USDC、USDT）
          const isUsdc = raw.endsWith('USDC');
          const quote = isUsdc ? 'USDC' : 'USDT';
          const base = raw.slice(0, -quote.length);
          const symbol = `${base}/${quote}:${quote}`;
          const range = symbolRanges.get(raw)!;
          // 在活跃范围两侧各留 1 小时缓冲，确保覆盖开/平仓成交
          const symStart = Math.max(range.earliest - 3600000, hardStart);
          const symEnd = Math.min(range.latest + 3600000, now);

          try {
            progressCallback(`[${i + 1}/${tradedSymbols.length}] 拉取 ${symbol}...`);

            const trades = await this.fetchSymbolTradesChunked(
              symbol,
              symStart,
              symEnd,
              progressCallback
            );

            if (trades.length > 0) {
              progressCallback(`  ✓ ${symbol}: ${trades.length} 笔`);
              chunkCallback(trades, i + 1, tradedSymbols.length);
            } else {
              progressCallback(`  - ${symbol}: 无成交`);
              chunkCallback([], i + 1, tradedSymbols.length);
            }
          } catch (error) {
            const msg = error instanceof Error ? error.message : String(error);
            progressCallback(`  ⚠ 跳过 ${symbol}: ${msg}`);
            chunkCallback([], i + 1, tradedSymbols.length);
          }

          await this.delay(this.queryDelay);
        }

        progressCallback(`✅ 完成 ${tradedSymbols.length} 个交易对的分片拉取`);
      }
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      console.error('Error fetching trades stream:', msg);
      throw new Error(`Failed to fetch trades stream from Binance: ${msg}`);
    }
  }
}
