'use client';

import { useMemo, useState } from 'react';
import { useTradingStore } from '@/lib/store';
import { AnalyticsEngine } from '@/lib/analytics';

export function CalendarHeatmap() {
  const trades = useTradingStore((state) => state.trades);
  const [hoveredDay, setHoveredDay] = useState<string | null>(null);
  const [selectedMonth, setSelectedMonth] = useState<Date>(new Date());

  const dailyStats = useMemo(() => {
    if (trades.length === 0) return new Map();
    const engine = new AnalyticsEngine(trades);
    const dailyPnL = engine.getDailyPnL();

    const statsMap = new Map<string, { pnl: number; trades: number }>();
    dailyPnL.forEach((item) => {
      statsMap.set(item.date, { pnl: item.pnl, trades: item.trades });
    });
    return statsMap;
  }, [trades]);

  // 获取指定月份的所有日期
  const monthData = useMemo(() => {
    const year = selectedMonth.getFullYear();
    const month = selectedMonth.getMonth();
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    const startDate = new Date(firstDay);
    startDate.setDate(startDate.getDate() - firstDay.getDay()); // 从周一开始

    const weeks = [];
    let currentWeek = [];
    let currentDate = new Date(startDate);

    while (currentDate <= lastDay || currentWeek.length > 0) {
      const dateStr = currentDate.toISOString().split('T')[0];
      const isCurrentMonth = currentDate.getMonth() === month;
      const stats = dailyStats.get(dateStr);

      currentWeek.push({
        date: dateStr,
        day: currentDate.getDate(),
        isCurrentMonth,
        pnl: stats?.pnl ?? 0,
        trades: stats?.trades ?? 0,
      });

      if (currentWeek.length === 7) {
        weeks.push(currentWeek);
        currentWeek = [];
      }

      currentDate.setDate(currentDate.getDate() + 1);
    }

    return weeks;
  }, [selectedMonth, dailyStats]);

  // 计算颜色（绿盈红亏）
  const getColor = (pnl: number) => {
    if (pnl === 0) return 'bg-slate-700';
    if (pnl > 0) {
      // 绿色系，根据收益大小调整透明度
      const intensity = Math.min(pnl / 100, 1); // 归一化到 0-1
      if (intensity > 0.8) return 'bg-green-600';
      if (intensity > 0.5) return 'bg-green-500';
      if (intensity > 0.2) return 'bg-green-400';
      return 'bg-green-300';
    } else {
      // 红色系
      const intensity = Math.min(Math.abs(pnl) / 100, 1);
      if (intensity > 0.8) return 'bg-red-600';
      if (intensity > 0.5) return 'bg-red-500';
      if (intensity > 0.2) return 'bg-red-400';
      return 'bg-red-300';
    }
  };

  const prevMonth = () => {
    const prev = new Date(selectedMonth);
    prev.setMonth(prev.getMonth() - 1);
    setSelectedMonth(prev);
  };

  const nextMonth = () => {
    const next = new Date(selectedMonth);
    next.setMonth(next.getMonth() + 1);
    setSelectedMonth(next);
  };

  const monthName = selectedMonth.toLocaleString('zh-CN', { month: 'long', year: 'numeric' });

  if (trades.length === 0) {
    return (
      <div className="bg-slate-800 border border-slate-700 rounded-lg p-6 text-center text-slate-400">
        <p>没有数据</p>
      </div>
    );
  }

  return (
    <div className="bg-slate-800 border border-slate-700 rounded-lg p-6">
      <div className="flex items-center justify-between mb-6">
        <h3 className="text-lg font-semibold text-white">📅 收益热力图</h3>
        <div className="flex gap-4 items-center">
          <button
            onClick={prevMonth}
            className="text-slate-400 hover:text-slate-200 transition text-sm px-2 py-1 rounded hover:bg-slate-700"
          >
            ← 上月
          </button>
          <span className="text-slate-200 font-medium min-w-[100px] text-center">{monthName}</span>
          <button
            onClick={nextMonth}
            className="text-slate-400 hover:text-slate-200 transition text-sm px-2 py-1 rounded hover:bg-slate-700"
          >
            下月 →
          </button>
        </div>
      </div>

      {/* 星期标头 */}
      <div className="grid grid-cols-7 gap-1 mb-2">
        {['周一', '周二', '周三', '周四', '周五', '周六', '周日'].map((day) => (
          <div key={day} className="text-center text-xs text-slate-400 py-2">
            {day}
          </div>
        ))}
      </div>

      {/* 日期网格 */}
      <div className="space-y-1">
        {monthData.map((week, weekIdx) => (
          <div key={weekIdx} className="grid grid-cols-7 gap-1">
            {week.map((dayData) => (
              <div
                key={dayData.date}
                className="relative group cursor-pointer"
                onMouseEnter={() => setHoveredDay(dayData.date)}
                onMouseLeave={() => setHoveredDay(null)}
              >
                <div
                  className={`
                    w-full aspect-square rounded flex items-center justify-center text-xs font-medium
                    transition-all border border-slate-600
                    ${getColor(dayData.pnl)}
                    ${!dayData.isCurrentMonth ? 'opacity-30' : ''}
                    ${dayData.pnl === 0 && dayData.isCurrentMonth ? 'cursor-default' : 'hover:border-blue-400 hover:scale-105'}
                  `}
                >
                  {dayData.isCurrentMonth && (
                    <span className={dayData.pnl === 0 ? 'text-slate-500' : 'text-white'}>
                      {dayData.day}
                    </span>
                  )}
                </div>

                {/* 悬停提示 */}
                {hoveredDay === dayData.date && dayData.isCurrentMonth && (
                  <div className="absolute bottom-full left-1/2 transform -translate-x-1/2 mb-2 bg-slate-900 border border-slate-600 rounded px-3 py-2 text-xs text-slate-100 whitespace-nowrap z-10 shadow-lg">
                    <div className="font-semibold">{dayData.date}</div>
                    <div className="text-slate-300">
                      {dayData.trades === 0 ? '无交易' : `${dayData.trades} 笔交易`}
                    </div>
                    <div className={dayData.pnl >= 0 ? 'text-green-400' : 'text-red-400'}>
                      {dayData.pnl >= 0 ? '+' : ''}{dayData.pnl.toFixed(2)} USDT
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        ))}
      </div>

      {/* 图例 */}
      <div className="mt-6 pt-4 border-t border-slate-700">
        <div className="flex items-center gap-4 text-xs text-slate-400">
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded bg-slate-700"></div>
            <span>无交易</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded bg-green-400"></div>
            <span>盈利</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded bg-red-400"></div>
            <span>亏损</span>
          </div>
          <div className="ml-auto text-slate-500">
            颜色深度表示盈亏幅度
          </div>
        </div>
      </div>
    </div>
  );
}
