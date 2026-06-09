'use client';

import { useState } from 'react';
import { useTradingStore } from '@/lib/store';

export function DataSyncPanel() {
  const [syncing, setSyncing] = useState(false);
  const [progress, setProgress] = useState('');
  const [logs, setLogs] = useState<string[]>([]);
  const apiCredentials = useTradingStore((state) => state.apiCredentials);
  const setTrades = useTradingStore((state) => state.setTrades);
  const setError = useTradingStore((state) => state.setError);
  const trades = useTradingStore((state) => state.trades);

  const addLog = (message: string) => {
    setLogs((prev) => {
      const updated = [...prev, `${new Date().toLocaleTimeString()}: ${message}`];
      // 限制日志数量，防止内存溢出（保留最后 50 条）
      return updated.slice(-50);
    });
    setProgress(message);
  };

  const handleSync = async () => {
    if (!apiCredentials) {
      setError('请先输入 API Key 和 Secret');
      return;
    }

    setSyncing(true);
    setLogs([]);
    setError(null);
    addLog('正在连接 Binance...');

    try {
      addLog('验证 API 凭证...');
      if (!apiCredentials.apiKey.trim() || !apiCredentials.apiSecret.trim()) {
        throw new Error('API Key 和 Secret 不能为空');
      }

      addLog('发送请求到服务器...');
      const response = await fetch('/api/fetch-trades', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          apiKey: apiCredentials.apiKey,
          apiSecret: apiCredentials.apiSecret,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        const errorMessage = errorData.details || errorData.error || '请求失败';
        throw new Error(errorMessage);
      }

      const data = await response.json();
      addLog(`✅ 成功拉取 ${data.trades.length} 条交易记录`);

      if (data.trades.length === 0) {
        addLog('⚠️  未找到任何交易记录');
        addLog('这可能是正常的，如果您的账户确实没有交易历史');
      }

      setTrades(data.trades);
      setError(null);

      setTimeout(() => setProgress(''), 3000);
    } catch (error) {
      const msg = error instanceof Error ? error.message : '未知错误';
      addLog(`❌ 同步失败: ${msg}`);
      setError(`同步失败: ${msg}`);

      // Provide helpful troubleshooting
      if (msg.includes('Invalid API')) {
        addLog('💡 提示: 请检查 API Key 是否正确');
      } else if (msg.includes('Signature')) {
        addLog('💡 提示: 请检查 API Secret 是否正确');
      } else if (msg.includes('Permission')) {
        addLog('💡 提示: 请确保 API Key 已启用「合约交易」权限');
      } else if (msg.includes('Cannot connect')) {
        addLog('💡 提示: 请检查网络连接');
      } else if (msg.includes('Timestamp') || msg.includes('ahead')) {
        addLog('💡 提示: 系统时间与服务器不同步');
        addLog('   请检查你的电脑系统时间是否正确');
        addLog('   建议: 手动同步系统时间或重启同步');
      } else if (msg.includes('1021')) {
        addLog('💡 提示: 时间戳错误 - 正在重试时间同步...');
        addLog('   如多次失败，请检查系统时间设置');
      }

      setProgress('');
    } finally {
      setSyncing(false);
    }
  };

  return (
    <div className="bg-slate-800 border border-slate-700 rounded-lg p-6 space-y-4">
      <h2 className="text-lg font-semibold text-slate-100">🔄 数据同步</h2>

      <div className="p-3 bg-yellow-900 border border-yellow-700 rounded-md text-xs text-yellow-200">
        ⏱️ 首次同步可能需要 30-60 秒（国内网络）。请耐心等待...
      </div>

      <button
        onClick={handleSync}
        disabled={!apiCredentials || syncing}
        className="w-full bg-green-600 hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed text-white py-2 rounded-md font-medium transition"
      >
        {syncing ? '⏳ 正在同步...' : '🔄 同步交易数据'}
      </button>

      {logs.length > 0 && (
        <div className="p-3 bg-slate-900 border border-slate-700 rounded-md">
          <p className="text-xs font-semibold text-slate-300 mb-2">📋 同步日志：</p>
          <div className="bg-slate-800 p-2 rounded text-xs text-slate-300 max-h-40 overflow-y-auto font-mono space-y-1">
            {logs.map((log, idx) => (
              <div key={idx} className="py-1 border-b border-slate-700 last:border-0">
                {log}
              </div>
            ))}
          </div>
        </div>
      )}

      {trades.length > 0 && (
        <div className="p-3 bg-green-900 border border-green-700 rounded-md text-sm text-green-200">
          ✓ 已加载 <strong>{trades.length}</strong> 条交易记录
        </div>
      )}
    </div>
  );
}
