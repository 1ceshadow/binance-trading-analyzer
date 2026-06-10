'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useTradingStore } from '@/lib/store';

const navItems = [
  { href: '/', label: '仪表板', icon: '📊' },
  { href: '/positions', label: '历史仓位', icon: '💼' },
  { href: '/trades', label: '成交记录', icon: '📝' },
  { href: '/performance', label: '绩效分析', icon: '📈' },
  { href: '/riskmanagement', label: '风险管理', icon: '⚠️' },
  { href: '/timedistribution', label: '时间分析', icon: '⏰' },
  { href: '/analytics', label: '深度分析', icon: '🔍' },
  { href: '/calendar', label: '热力图', icon: '📅' },
  { href: '/reconciliation', label: '对账', icon: '💰' },
  { href: '/settings', label: '设置', icon: '⚙️' },
];

export function Navigation() {
  const [currentPath, setCurrentPath] = useState('');

  useEffect(() => {
    setCurrentPath(typeof window !== 'undefined' ? window.location.pathname : '');
  }, []);

  return (
    <header className="bg-slate-900 border-b border-slate-800 sticky top-0 z-40">
      <div className="max-w-7xl mx-auto px-4">
        <div className="flex items-center justify-between h-16">
          <Link href="/" className="flex items-center gap-2">
            <span className="text-2xl">📊</span>
            <span className="text-xl font-bold text-slate-100">交易复盘</span>
          </Link>

          <nav className="flex gap-1">
            {navItems.map((item) => {
              const isActive = currentPath === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors flex items-center gap-2 ${
                    isActive
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  {item.icon} {item.label}
                </Link>
              );
            })}
          </nav>

          <ApiStatus />
        </div>
      </div>
    </header>
  );
}

function ApiStatus() {
  const trades = useTradingStore((state) => state.trades);
  const apiCredentials = useTradingStore((state) => state.apiCredentials);

  if (!apiCredentials) {
    return <div className="text-slate-500 text-sm">未连接</div>;
  }

  if (trades.length === 0) {
    return <div className="text-yellow-400 text-sm">已连接</div>;
  }

  return (
    <div className="text-green-400 text-sm">
      ✓ {trades.length} 条交易
    </div>
  );
}
