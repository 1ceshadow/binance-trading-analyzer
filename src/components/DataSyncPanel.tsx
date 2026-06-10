'use client';

import { useState, useEffect } from 'react';
import { useTradingStore } from '@/lib/store';
import { getTradeStorage } from '@/lib/tradeStorage';
import { getSyncStrategy } from '@/lib/syncStrategy';

export function DataSyncPanel() {
  const [syncing, setSyncing] = useState(false);
  const [progress, setProgress] = useState('');
  const [logs, setLogs] = useState<string[]>([]);
  const [syncMode, setSyncMode] = useState<'all' | '30' | '7'>('all');
  const [receivedCount, setReceivedCount] = useState(0);
  const [totalSymbols, setTotalSymbols] = useState(0);
  const [autoSyncMin, setAutoSyncMin] = useState(60); // 自动更新间隔（分钟）

  const apiCredentials = useTradingStore((state) => state.apiCredentials);
  const setTrades = useTradingStore((state) => state.setTrades);
  const setError = useTradingStore((state) => state.setError);
  const trades = useTradingStore((state) => state.trades);
  const cacheInfo = useTradingStore((state) => state.cacheInfo);
  const setCacheInfo = useTradingStore((state) => state.setCacheInfo);
  const updateCacheInfo = useTradingStore((state) => state.updateCacheInfo);
  const loadTradesFromCache = useTradingStore((state) => state.loadTradesFromCache);
  const setAutoSyncInterval = useTradingStore((state) => state.setAutoSyncInterval);

  const addLog = (message: string) => {
    setLogs((prev) => {
      const updated = [...prev, `${new Date().toLocaleTimeString()}: ${message}`];
      return updated.slice(-100);
    });
    setProgress(message);
  };

  /**
   * 手动刷新 — 强制全量同步，忽略缓存
   */
  const handleManualRefresh = async () => {
    addLog('🔄 手动刷新：从 Binance 强制拉取最新数据...');
    await handleStreamSync('all', { forceFullSync: true });
  };

  /**
   * 清空缓存
   */
  const handleClearCache = async () => {
    if (!confirm('确定要清空本地缓存的交易数据吗？此操作不可撤销。')) {
      return;
    }

    try {
      addLog('🗑️ 正在清空缓存...');
      const storage = await getTradeStorage();
      await storage.clearAll();
      setTrades([]);
      setCacheInfo({
        tradeCount: 0,
        earliestDate: null,
        latestDate: null,
        lastSyncTime: null,
      });
      addLog('✅ 缓存已清空');
    } catch (error) {
      const msg = error instanceof Error ? error.message : '未知错误';
      addLog(`❌ 清空缓存失败: ${msg}`);
    }
  };

  /**
   * 处理自动更新间隔变更
   */
  const handleAutoSyncIntervalChange = (minutes: number) => {
    setAutoSyncMin(minutes);
    setAutoSyncInterval(minutes * 60 * 1000);
    addLog(`⏱️ 自动更新间隔已设置为 ${minutes} 分钟`);
  };

  /**
   * 主同步逻辑
   */
  const handleStreamSync = async (
    mode: 'all' | '30' | '7' = syncMode,
    options: { forceFullSync?: boolean } = {}
  ) => {
    if (!apiCredentials) {
      setError('请先输入 API Key 和 Secret');
      return;
    }

    setSyncing(true);
    setLogs([]);
    setReceivedCount(0);
    setTotalSymbols(0);
    setError(null);

    const modeName = mode === 'all' ? '所有历史数据' : mode === '30' ? '最近30天' : '最近7天';
    addLog(`开始分片流式同步: ${modeName}...`);

    if (!apiCredentials.apiKey.trim() || !apiCredentials.apiSecret.trim()) {
      addLog('❌ API Key 和 Secret 不能为空');
      setError('API Key 和 Secret 不能为空');
      setSyncing(false);
      return;
    }

    const startTime = Date.now();
    let allTrades: any[] = [];
    const seenIds = new Set<string>();
    let cachedTrades: any[] = [];
    let newTradeCount = 0;

    try {
      // 步骤 1: 判断是否应该使用缓存
      const storage = await getTradeStorage();
      const strategy = getSyncStrategy();

      if (!options.forceFullSync) {
        const cacheRange = await strategy.getCacheHitRange();

        if (cacheRange.shouldUseCacheOnly) {
          addLog('✅ 缓存数据新鲜，直接从本地加载...');
          cachedTrades = await storage.getTrades({ limit: 100000 });
          allTrades = cachedTrades;
          setTrades(allTrades);
          await updateCacheInfo();
          addLog(`✅ 同步完成！共 ${allTrades.length} 条交易（全部来自缓存）`);
          setSyncing(false);
          return;
        }

        if (cacheRange.cachedUntil !== null && cacheRange.cachedUntil > 0) {
          addLog(`📦 从缓存加载 ${strategy.formatDateRange(cacheRange.cachedUntil, cacheRange.cachedUntil)} 之前的交易...`);
          cachedTrades = await storage.getTrades({
            endTime: cacheRange.cachedUntil,
            limit: 100000,
          });
          addLog(`  已加载 ${cachedTrades.length} 条缓存交易`);

          // 将缓存交易加入已有集合（避免重复）
          for (const trade of cachedTrades) {
            seenIds.add(trade.id);
            allTrades.push(trade);
          }
        }
      }

      // 步骤 2: 从 Binance 拉取新数据
      const daysBack = mode === 'all' ? undefined : parseInt(mode);
      addLog('📡 连接服务器，后端将按 7 天窗口自动分片拉取...');

      const response = await fetch('/api/fetch-trades-stream', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          apiKey: apiCredentials.apiKey,
          apiSecret: apiCredentials.apiSecret,
          daysBack,
        }),
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`HTTP ${response.status}: ${errorText}`);
      }
      if (!response.body) {
        throw new Error('No response body');
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();

        if (value) {
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split('\n');
          buffer = lines[lines.length - 1];

          for (let i = 0; i < lines.length - 1; i++) {
            const line = lines[i].trim();
            if (!line) continue;

            try {
              const data = JSON.parse(line);

              if (data.type === 'progress') {
                addLog(data.message);
              } else if (data.type === 'chunk') {
                if (Array.isArray(data.trades)) {
                  let added = 0;
                  for (const t of data.trades) {
                    if (!seenIds.has(t.id)) {
                      seenIds.add(t.id);
                      allTrades.push(t);
                      added++;
                      newTradeCount++;
                    }
                  }
                  setReceivedCount(data.progress?.current ?? 0);
                  setTotalSymbols(data.progress?.total ?? 0);
                  if (data.count > 0) {
                    addLog(
                      `  ✓ ${data.symbol}: ${data.count} 笔 (新增 ${added}, 累计 ${allTrades.length})`
                    );
                  }
                }
              } else if (data.type === 'complete') {
                addLog('✅ 流式传输完成');
              } else if (data.type === 'error') {
                throw new Error(data.message);
              }
            } catch (e) {
              if (e instanceof Error && e.message && !e.message.includes('JSON')) {
                throw e;
              }
              console.error('解析失败:', line, e);
            }
          }
        }

        if (done) break;
      }

      // 步骤 3: 保存到 IndexedDB
      addLog('💾 正在保存到本地缓存...');
      await storage.saveTrades(allTrades);
      await updateCacheInfo();

      const duration = ((Date.now() - startTime) / 1000).toFixed(1);
      addLog(
        `\n✅ 同步完成！共 ${allTrades.length} 条交易 (缓存 ${cachedTrades.length} + 新增 ${newTradeCount}, 耗时 ${duration}s)`
      );

      if (allTrades.length === 0) {
        addLog('⚠️  未找到任何交易记录');
      }

      setTrades(allTrades);
      setError(null);
      setTimeout(() => setProgress(''), 3000);
    } catch (error) {
      const msg = error instanceof Error ? error.message : '未知错误';
      addLog(`❌ 同步失败: ${msg}`);
      setError(`同步失败: ${msg}`);

      if (msg.includes('Invalid API')) {
        addLog('💡 提示: 请检查 API Key 是否正确');
      } else if (msg.includes('Signature')) {
        addLog('💡 提示: 请检查 API Secret 是否正确');
      } else if (msg.includes('Permission')) {
        addLog('💡 提示: 请确保 API Key 已启用「合约交易」权限');
      } else if (msg.includes('Cannot connect')) {
        addLog('💡 提示: 请检查网络连接');
      } else if (msg.includes('timeout') || msg.includes('aborted')) {
        addLog('💡 提示: 传输中断');
        addLog(`   已接收 ${allTrades.length} 笔交易`);
        if (allTrades.length > 0) {
          addLog('   ℹ️  已接收的数据已保存');
          setTrades(allTrades);
        }
      }

      setProgress('');
    } finally {
      setSyncing(false);
    }
  };

  return (
    <div className="bg-slate-800 border border-slate-700 rounded-lg p-6 space-y-4">
      <h2 className="text-lg font-semibold text-slate-100">🔄 数据同步</h2>

      {/* 缓存信息面板 */}
      {cacheInfo.tradeCount > 0 && (
        <div className="bg-blue-900/20 border border-blue-700/50 rounded-lg p-3 text-xs text-blue-200 space-y-1">
          <div className="font-medium">📊 本地缓存信息</div>
          <div>• 交易总数: {cacheInfo.tradeCount}</div>
          <div>• 数据范围: {cacheInfo.earliestDate} ~ {cacheInfo.latestDate}</div>
          <div>
            • 最后同步: {cacheInfo.lastSyncTime ? new Date(cacheInfo.lastSyncTime).toLocaleString() : 'N/A'}
          </div>
        </div>
      )}

      {/* 同步模式选择 */}
      <div className="space-y-2">
        <p className="text-xs font-semibold text-slate-400 mb-2">选择同步范围:</p>
        <div className="grid grid-cols-3 gap-2">
          {[
            { mode: 'all' as const, label: '全部数据', time: '5分+' },
            { mode: '30' as const, label: '最近30天', time: '2-3分' },
            { mode: '7' as const, label: '最近7天', time: '30秒' },
          ].map((item) => (
            <button
              key={item.mode}
              onClick={() => setSyncMode(item.mode)}
              disabled={syncing}
              className={`text-xs py-2 px-3 rounded border transition-all disabled:opacity-50 ${
                syncMode === item.mode
                  ? 'bg-blue-600 border-blue-500 text-white font-semibold'
                  : 'bg-slate-700 border-slate-600 text-slate-300 hover:border-slate-500'
              }`}
            >
              {item.label}
              <div className="text-[10px] text-slate-400 mt-0.5">{item.time}</div>
            </button>
          ))}
        </div>
      </div>

      {/* 主同步按钮 */}
      <button
        onClick={() => handleStreamSync(syncMode)}
        disabled={!apiCredentials || syncing}
        className="w-full bg-green-600 hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed text-white py-3 rounded-md font-medium transition text-sm"
      >
        {syncing
          ? `⏳ 正在流式同步 (${syncMode === 'all' ? '完整' : syncMode}模式)...`
          : `🔄 开始流式同步 (${syncMode === 'all' ? '完整' : syncMode}模式)`}
      </button>

      {/* 快捷操作按钮 */}
      <div className="grid grid-cols-3 gap-2">
        <button
          onClick={handleManualRefresh}
          disabled={!apiCredentials || syncing}
          className="text-xs py-2 px-2 bg-yellow-600 hover:bg-yellow-700 disabled:opacity-50 text-white rounded border border-yellow-600 transition"
        >
          🔄 手动刷新
        </button>
        <button
          onClick={handleClearCache}
          disabled={syncing || trades.length === 0}
          className="text-xs py-2 px-2 bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white rounded border border-red-600 transition"
        >
          🗑️ 清空缓存
        </button>
        <div className="text-xs py-2 px-2 bg-slate-700 text-slate-300 rounded flex items-center justify-between">
          <span>自动更新</span>
          <select
            value={autoSyncMin}
            onChange={(e) => handleAutoSyncIntervalChange(parseInt(e.target.value))}
            disabled={syncing}
            className="bg-slate-600 text-white rounded text-xs px-1 py-0"
          >
            <option value={30}>30分钟</option>
            <option value={60}>1小时</option>
            <option value={180}>3小时</option>
            <option value={0}>禁用</option>
          </select>
        </div>
      </div>

      {/* 进度条 */}
      {syncing && totalSymbols > 0 && (
        <div className="space-y-2">
          <div className="flex justify-between text-xs text-slate-300">
            <span>交易对进度</span>
            <span>{receivedCount}/{totalSymbols}</span>
          </div>
          <div className="w-full bg-slate-700 rounded-full h-2 overflow-hidden">
            <div
              className="bg-green-500 h-full transition-all duration-300"
              style={{ width: `${totalSymbols > 0 ? (receivedCount / totalSymbols) * 100 : 0}%` }}
            />
          </div>
        </div>
      )}

      {/* 进度提示 */}
      {syncing && progress && (
        <div className="p-3 bg-blue-900/30 border border-blue-600 rounded-md text-xs text-blue-200 animate-pulse">
          ▌ {progress}
        </div>
      )}

      {/* 同步日志 */}
      {logs.length > 0 && (
        <div className="p-3 bg-slate-900 border border-slate-700 rounded-md">
          <p className="text-xs font-semibold text-slate-300 mb-2">📋 同步日志：</p>
          <div className="bg-slate-800 p-2 rounded text-xs text-slate-300 max-h-48 overflow-y-auto font-mono space-y-1">
            {logs.map((log, idx) => (
              <div
                key={idx}
                className={`${
                  log.includes('✅')
                    ? 'text-green-400'
                    : log.includes('❌')
                      ? 'text-red-400'
                      : log.includes('✓')
                        ? 'text-blue-400'
                        : log.includes('⚠')
                          ? 'text-yellow-400'
                          : log.includes('💡')
                            ? 'text-purple-400'
                            : 'text-slate-300'
                }`}
              >
                {log}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 流式传输说明 */}
      <div className="bg-blue-900/20 border border-blue-700/50 rounded-lg p-3 text-xs text-blue-200">
        <p className="font-medium mb-1">🚀 智能缓存同步说明</p>
        <p className="text-blue-300 space-y-1">
          <span className="block">• 首次同步：完整从 Binance 拉取，保存到本地 IndexedDB</span>
          <span className="block">• 后续刷新：7 天内自动增量更新，7 天前用缓存</span>
          <span className="block">• 手动刷新：忽略缓存，强制完整同步</span>
          <span className="block">• 清空缓存：删除本地所有交易数据</span>
          <span className="block">• 自动更新：按设置间隔定期检查新交易（可选）</span>
        </p>
      </div>
    </div>
  );
}
