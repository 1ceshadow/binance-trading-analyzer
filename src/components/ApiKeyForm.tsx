'use client';

import { useState } from 'react';
import { useTradingStore } from '@/lib/store';

export function ApiKeyForm() {
  const [apiKey, setApiKey] = useState('');
  const [apiSecret, setApiSecret] = useState('');
  const [showSecret, setShowSecret] = useState(false);
  const setCredentials = useTradingStore((state) => state.setApiCredentials);
  const clearCredentials = useTradingStore((state) => state.clearApiCredentials);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (apiKey && apiSecret) {
      setCredentials(apiKey, apiSecret);
      setApiKey('');
      setApiSecret('');
    }
  };

  const handleClear = () => {
    clearCredentials();
  };

  return (
    <div className="bg-slate-800 border border-slate-700 rounded-lg p-6 space-y-4">
      <h2 className="text-lg font-semibold text-slate-100">🔑 Binance API 凭证</h2>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-sm font-medium text-slate-300">API Key</label>
          <input
            type="text"
            value={apiKey}
            onChange={(e) => setApiKey(e.target.value)}
            placeholder="输入 API Key"
            className="mt-1 block w-full bg-slate-700 border border-slate-600 rounded-md px-3 py-2 text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          <p className="mt-2 text-xs text-slate-400">
            💡 建议：生成只读权限的 API Key（Read-Only）
          </p>
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-300">API Secret</label>
          <div className="relative">
            <input
              type={showSecret ? 'text' : 'password'}
              value={apiSecret}
              onChange={(e) => setApiSecret(e.target.value)}
              placeholder="输入 API Secret"
              className="mt-1 block w-full bg-slate-700 border border-slate-600 rounded-md px-3 py-2 text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <button
              type="button"
              onClick={() => setShowSecret(!showSecret)}
              className="absolute right-3 top-3 text-slate-400 hover:text-slate-200"
            >
              {showSecret ? '隐藏' : '显示'}
            </button>
          </div>
        </div>

        <div className="flex gap-2">
          <button
            type="submit"
            className="flex-1 bg-blue-600 hover:bg-blue-700 text-white py-2 rounded-md font-medium transition-colors"
          >
            保存凭证
          </button>
          <button
            type="button"
            onClick={handleClear}
            className="flex-1 bg-red-600 hover:bg-red-700 text-white py-2 rounded-md font-medium transition-colors"
          >
            清空凭证
          </button>
        </div>
      </form>

      <div className="p-3 bg-yellow-900 border border-yellow-700 rounded-md text-xs text-yellow-200">
        ⚠️ <strong>安全提示：</strong> 凭证仅存储在你的浏览器中，不会上传到服务器。
      </div>
    </div>
  );
}
