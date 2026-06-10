'use client';

import { useEffect, useState } from 'react';
import { useTradingStore } from '@/lib/store';
import { Navigation } from '@/components/Navigation';
import { format } from 'date-fns';

export default function SettingsPage() {
  const {
    apiCredentials,
    setApiCredentials,
    clearApiCredentials,
    trades,
    getStoredCredentials,
  } = useTradingStore();

  const [apiKey, setApiKey] = useState('');
  const [apiSecret, setApiSecret] = useState('');
  const [showSecret, setShowSecret] = useState(false);
  const [saved, setSaved] = useState(false);
  const [syncPreference, setSyncPreference] = useState<'all' | '30' | '7'>('30');

  useEffect(() => {
    const stored = getStoredCredentials();
    if (stored) {
      // 只显示前几个字符
      setApiKey(stored.apiKey.substring(0, 8) + '****' + stored.apiKey.slice(-4));
      setApiSecret('****' + stored.apiSecret.slice(-4));
    }
  }, [getStoredCredentials]);

  const handleSaveCredentials = (e: React.FormEvent) => {
    e.preventDefault();

    if (!apiKey.trim() || !apiSecret.trim()) {
      alert('请填写完整的 API Key 和 Secret');
      return;
    }

    // 如果是部分隐藏的凭证，提示用户需要输入完整的
    if (apiKey.includes('****')) {
      alert('请重新输入完整的 API Key（上次保存的凭证已隐藏）');
      return;
    }

    setApiCredentials(apiKey.trim(), apiSecret.trim());
    setSaved(true);
    setTimeout(() => setSaved(false), 3000);
  };

  const handleClearCredentials = () => {
    if (
      confirm(
        '确定要删除保存的 API 凭证吗？这将清空已保存的所有交易数据。'
      )
    ) {
      clearApiCredentials();
      setApiKey('');
      setApiSecret('');
    }
  };

  return (
    <div className="min-h-screen bg-slate-950">
      <Navigation />

      <main className="max-w-4xl mx-auto px-4 py-8">
        <div className="space-y-6">
          {/* 页面标题 */}
          <div className="border-b border-slate-700 pb-6">
            <h1 className="text-3xl font-bold text-white">⚙️ 设置</h1>
            <p className="text-slate-400 mt-2">管理 API 凭证和应用配置</p>
          </div>

          {/* 成功提示 */}
          {saved && (
            <div className="p-4 bg-green-900/30 border border-green-600 text-green-200 rounded-lg">
              ✓ 凭证已保存！
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* 左侧菜单 */}
            <div className="lg:col-span-1">
              <div className="bg-slate-800 border border-slate-700 rounded-lg p-4">
                <nav className="space-y-2">
                  {[
                    { id: 'api', label: '🔑 API 凭证', icon: '→' },
                    { id: 'sync', label: '🔄 同步设置', icon: '→' },
                    { id: 'display', label: '🎨 显示设置', icon: '→' },
                    { id: 'about', label: 'ℹ️ 关于应用', icon: '→' },
                  ].map((item) => (
                    <button
                      key={item.id}
                      className="w-full text-left px-4 py-2 rounded text-sm font-medium transition-colors text-slate-300 hover:bg-slate-700 hover:text-white"
                    >
                      {item.label}
                    </button>
                  ))}
                </nav>
              </div>
            </div>

            {/* 右侧内容 */}
            <div className="lg:col-span-2 space-y-6">
              {/* API 凭证设置 */}
              <div className="bg-slate-800 border border-slate-700 rounded-lg p-6">
                <h2 className="text-xl font-semibold text-white mb-6 flex items-center gap-2">
                  🔑 API 凭证管理
                </h2>

                <form onSubmit={handleSaveCredentials} className="space-y-4">
                  {/* API Key */}
                  <div>
                    <label className="block text-sm font-medium text-slate-300 mb-2">
                      Binance API Key
                    </label>
                    <input
                      type="text"
                      value={apiKey}
                      onChange={(e) => setApiKey(e.target.value)}
                      placeholder="输入你的 API Key"
                      className="w-full bg-slate-700 border border-slate-600 rounded px-4 py-2 text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                    <p className="text-xs text-slate-400 mt-1">
                      💡 从 Binance 账户设置 → API 管理获取
                    </p>
                  </div>

                  {/* API Secret */}
                  <div>
                    <label className="block text-sm font-medium text-slate-300 mb-2">
                      Binance API Secret
                    </label>
                    <div className="relative">
                      <input
                        type={showSecret ? 'text' : 'password'}
                        value={apiSecret}
                        onChange={(e) => setApiSecret(e.target.value)}
                        placeholder="输入你的 API Secret"
                        className="w-full bg-slate-700 border border-slate-600 rounded px-4 py-2 text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500 pr-10"
                      />
                      <button
                        type="button"
                        onClick={() => setShowSecret(!showSecret)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-300 text-sm"
                      >
                        {showSecret ? '隐藏' : '显示'}
                      </button>
                    </div>
                    <p className="text-xs text-slate-400 mt-1">
                      💡 API Secret 只会在第一次保存时显示，之后将被加密存储
                    </p>
                  </div>

                  {/* 权限提示 */}
                  <div className="p-3 bg-blue-900/20 border border-blue-700 rounded text-xs text-blue-200">
                    <strong>✓ 推荐权限设置:</strong>
                    <ul className="list-disc list-inside mt-1 space-y-0.5">
                      <li>启用: 合约交易（读取）</li>
                      <li>禁用: 现货交易、提现等写入权限</li>
                      <li>添加 IP 白名单（可选但推荐）</li>
                    </ul>
                  </div>

                  {/* 按钮 */}
                  <div className="flex gap-3 pt-4">
                    <button
                      type="submit"
                      className="flex-1 bg-blue-600 hover:bg-blue-700 text-white py-2 rounded font-medium transition"
                    >
                      💾 保存凭证
                    </button>
                    {apiCredentials && (
                      <button
                        type="button"
                        onClick={handleClearCredentials}
                        className="flex-1 bg-red-600 hover:bg-red-700 text-white py-2 rounded font-medium transition"
                      >
                        🗑️ 清空凭证
                      </button>
                    )}
                  </div>
                </form>

                {/* 安全提示 */}
                <div className="mt-6 p-4 bg-yellow-900/20 border border-yellow-700 rounded text-xs text-yellow-200">
                  <strong>🔒 安全说明:</strong>
                  <ul className="list-disc list-inside mt-2 space-y-0.5">
                    <li>凭证仅存储在你的浏览器本地（使用 AES-256 加密）</li>
                    <li>永远不会上传到任何服务器</li>
                    <li>建议设置只读 API 权限</li>
                    <li>如泄露，立即在 Binance 后台删除该 API Key</li>
                  </ul>
                </div>
              </div>

              {/* 同步设置 */}
              <div className="bg-slate-800 border border-slate-700 rounded-lg p-6">
                <h2 className="text-xl font-semibold text-white mb-4">🔄 同步设置</h2>

                <div className="space-y-3">
                  <div>
                    <label className="block text-sm font-medium text-slate-300 mb-3">
                      默认同步范围
                    </label>
                    <div className="grid grid-cols-3 gap-2">
                      {[
                        { value: 'all' as const, label: '全部数据' },
                        { value: '30' as const, label: '最近30天' },
                        { value: '7' as const, label: '最近7天' },
                      ].map((opt) => (
                        <button
                          key={opt.value}
                          onClick={() => setSyncPreference(opt.value)}
                          className={`text-sm py-2 px-3 rounded border transition ${
                            syncPreference === opt.value
                              ? 'bg-green-600 border-green-500 text-white'
                              : 'bg-slate-700 border-slate-600 text-slate-300'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                    <p className="text-xs text-slate-400 mt-2">
                      设置后，打开"数据同步"时将默认使用此选项
                    </p>
                  </div>

                  <div className="p-3 bg-slate-700 rounded">
                    <p className="text-xs text-slate-400">
                      <strong>同步时间参考:</strong> 全部 (~3分) · 30天 (~1分) · 7天
                      (~10秒)
                    </p>
                  </div>
                </div>
              </div>

              {/* 数据统计 */}
              {trades.length > 0 && (
                <div className="bg-slate-800 border border-slate-700 rounded-lg p-6">
                  <h2 className="text-xl font-semibold text-white mb-4">📊 数据统计</h2>

                  <div className="grid grid-cols-2 gap-4 text-sm">
                    <div className="p-3 bg-slate-700 rounded">
                      <p className="text-slate-400">已加载交易数</p>
                      <p className="text-2xl font-bold text-white">{trades.length}</p>
                    </div>

                    <div className="p-3 bg-slate-700 rounded">
                      <p className="text-slate-400">数据跨度</p>
                      <p className="text-sm font-semibold text-white mt-1">
                        {format(new Date(trades[0].timestamp), 'yyyy-MM-dd')} ~{' '}
                        {format(new Date(trades[trades.length - 1].timestamp), 'yyyy-MM-dd')}
                      </p>
                    </div>

                    <div className="col-span-2 p-3 bg-slate-700 rounded">
                      <p className="text-slate-400 text-xs">本地存储大小</p>
                      <p className="text-lg font-semibold text-white mt-1">
                        {(JSON.stringify(trades).length / 1024).toFixed(1)} KB
                      </p>
                      <p className="text-xs text-slate-400 mt-1">
                        浏览器本地存储限额: 5-10 MB（取决于浏览器）
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* 关于应用 */}
              <div className="bg-slate-800 border border-slate-700 rounded-lg p-6">
                <h2 className="text-xl font-semibold text-white mb-4">ℹ️ 关于应用</h2>

                <div className="space-y-3 text-sm">
                  <div>
                    <p className="text-slate-400">应用名称</p>
                    <p className="text-white font-semibold">Binance 交易复盘工具</p>
                  </div>

                  <div>
                    <p className="text-slate-400">版本</p>
                    <p className="text-white font-semibold">v2.0.0 (Enhanced)</p>
                  </div>

                  <div>
                    <p className="text-slate-400">功能</p>
                    <ul className="list-disc list-inside text-slate-300 mt-1 space-y-0.5">
                      <li>交易标签系统</li>
                      <li>风险管理分析</li>
                      <li>时间热力图</li>
                      <li>数据导出</li>
                    </ul>
                  </div>

                  <div className="p-3 bg-slate-700 rounded text-xs text-slate-400">
                    <strong>开源项目</strong> · 完全运行在你的浏览器中 ·
                    数据永不上传
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
