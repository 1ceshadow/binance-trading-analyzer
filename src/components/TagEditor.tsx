'use client';

import { useState, useRef, useEffect } from 'react';
import { useTradingStore } from '@/lib/store';

const COMMON_TAGS = [
  '突破', '反弹', '网格', '跟风', '反向',
  '支撑位', '阻力位', '均线', '趋势', '震荡',
  '利好', '利空', '假突破', '止损', '止盈'
];

interface TagEditorProps {
  tradeId: string;
  onClose: () => void;
}

export function TagEditor({ tradeId, onClose }: TagEditorProps) {
  const { getTradeTag, addTagToTrade, removeTagFromTrade, setTradeNotes } = useTradingStore();
  const [input, setInput] = useState('');
  const [notes, setNotes] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  const tradeTag = getTradeTag(tradeId);
  const currentTags = tradeTag?.tags || [];

  useEffect(() => {
    setNotes(tradeTag?.notes || '');
    inputRef.current?.focus();
  }, [tradeTag]);

  const handleAddTag = (tag: string) => {
    addTagToTrade(tradeId, tag);
    setInput('');
  };

  const handleRemoveTag = (tag: string) => {
    removeTagFromTrade(tradeId, tag);
  };

  const handleInputKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && input.trim()) {
      handleAddTag(input.trim());
    }
  };

  const handleSaveNotes = () => {
    setTradeNotes(tradeId, notes);
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-slate-900 rounded-lg p-6 w-full max-w-md max-h-[90vh] overflow-y-auto border border-slate-700 shadow-xl">
        <h3 className="text-lg font-semibold text-white mb-4">编辑交易信息</h3>

        {/* 标签部分 */}
        <div className="mb-6">
          <label className="block text-sm font-medium text-slate-300 mb-3">标签</label>

          {/* 当前标签 */}
          {currentTags.length > 0 && (
            <div className="flex flex-wrap gap-2 mb-3">
              {currentTags.map(tag => (
                <div key={tag} className="flex items-center gap-1 bg-blue-900/50 text-blue-200 px-3 py-1 rounded-full text-sm">
                  <span>{tag}</span>
                  <button
                    onClick={() => handleRemoveTag(tag)}
                    className="ml-1 hover:text-blue-100 cursor-pointer"
                  >
                    ✕
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* 输入框 */}
          <div className="flex gap-2 mb-3">
            <input
              ref={inputRef}
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleInputKeyDown}
              placeholder="输入标签或从下方选择"
              className="flex-1 bg-slate-800 border border-slate-600 rounded px-3 py-2 text-white placeholder-slate-400 text-sm"
            />
            {input.trim() && (
              <button
                onClick={() => handleAddTag(input.trim())}
                className="bg-blue-600 hover:bg-blue-700 text-white px-3 py-2 rounded text-sm"
              >
                添加
              </button>
            )}
          </div>

          {/* 常用标签 */}
          <div className="grid grid-cols-2 gap-2">
            {COMMON_TAGS.map(tag => (
              <button
                key={tag}
                onClick={() => handleAddTag(tag)}
                disabled={currentTags.includes(tag)}
                className={`text-sm px-3 py-1.5 rounded border transition-all ${
                  currentTags.includes(tag)
                    ? 'bg-slate-700 text-slate-500 border-slate-600 cursor-not-allowed'
                    : 'bg-slate-800 text-slate-300 border-slate-600 hover:border-slate-500 hover:text-slate-200 cursor-pointer'
                }`}
              >
                {tag}
              </button>
            ))}
          </div>
        </div>

        {/* 笔记部分 */}
        <div className="mb-6">
          <label className="block text-sm font-medium text-slate-300 mb-2">交易笔记</label>
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="记录进场理由、市场分析等..."
            className="w-full bg-slate-800 border border-slate-600 rounded px-3 py-2 text-white placeholder-slate-400 text-sm resize-none"
            rows={4}
          />
          <button
            onClick={handleSaveNotes}
            className="mt-2 bg-green-600 hover:bg-green-700 text-white px-3 py-1 rounded text-sm w-full"
          >
            保存笔记
          </button>
        </div>

        {/* 操作按钮 */}
        <div className="flex gap-2">
          <button
            onClick={onClose}
            className="flex-1 bg-slate-700 hover:bg-slate-600 text-white px-4 py-2 rounded"
          >
            关闭
          </button>
        </div>
      </div>
    </div>
  );
}
