'use client';

import { Navigation } from '@/components/Navigation';
import { PositionHistory } from '@/components/PositionHistory';

export default function PositionsPage() {
  return (
    <div className="min-h-screen bg-slate-950">
      <Navigation />
      <main className="max-w-7xl mx-auto px-4 py-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-slate-100 mb-2">📈 仓位历史</h1>
          <p className="text-slate-400">查看所有已平仓的仓位，支持按交易对和方向过滤</p>
        </div>
        <PositionHistory />
      </main>
    </div>
  );
}
