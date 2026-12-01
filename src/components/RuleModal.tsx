import React from 'react';
import { X } from 'lucide-react';

interface RuleModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const RuleModal: React.FC<RuleModalProps> = ({ isOpen, onClose }) => {
  if (!isOpen) return null;

  const hands = [
    {
      name: 'ピンゾロ',
      dice: [1, 1, 1],
      desc: '1の目が3つ。最強の役。',
      rank: '最強 1位',
    },
    {
      name: 'アラシ (ゾロ目)',
      dice: [6, 6, 6],
      desc: '同じ目が3つ。数字が大きい方が強い (666 > 555 > ... > 222)。',
      rank: '2位',
    },
    {
      name: 'シゴロ',
      dice: [4, 5, 6],
      desc: '4・5・6の連番。',
      rank: '3位',
    },
    {
      name: '通常役 (6の目〜1の目)',
      dice: [3, 3, 5],
      desc: '2個が同じ目で、残りの1個が役。6の目 > 5の目 > ... > 1の目。',
      rank: '4位',
    },
    {
      name: '目なし',
      dice: [1, 3, 5],
      desc: '役が何も揃っていない状態。',
      rank: '5位',
    },
    {
      name: 'ヒフミ',
      dice: [1, 2, 3],
      desc: '1・2・3の連番。最弱の役。',
      rank: '最弱 6位',
    },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-xs">
      <div className="relative w-full max-w-lg bg-zinc-900 border border-zinc-800 rounded-xl p-5 text-slate-100 shadow-2xl">
        <div className="flex items-center justify-between pb-3 border-b border-zinc-800">
          <h2 className="font-bold text-sm tracking-wide">チンチロ役の強さ・ルール</h2>
          <button
            onClick={onClose}
            className="p-1 rounded text-zinc-400 hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="py-3 text-xs text-zinc-300 space-y-2 border-b border-zinc-800">
          <p>・画面半々でプレイヤー1とプレイヤー2が対戦します（親子なし・ションベンなし）。</p>
          <p>・各プレイヤーは<strong>好きなタイミングで最大3回まで</strong>サイコロを振れます。</p>
          <p className="text-amber-400">
            ・<strong>役ができても振り直せますが、振り直すと直前の役は破棄されます。</strong>
          </p>
          <p>・両者が確定したら役の強さで勝敗を判定します。</p>
        </div>

        <div className="py-3 space-y-2 max-h-[50vh] overflow-y-auto">
          {hands.map((h, i) => (
            <div
              key={i}
              className="flex items-center justify-between p-2.5 rounded bg-zinc-950/60 border border-zinc-800/80 text-xs"
            >
              <div className="flex items-center gap-2.5">
                <div className="flex gap-1">
                  {h.dice.map((d, di) => (
                    <span
                      key={di}
                      className={`w-5 h-5 rounded flex items-center justify-center font-bold text-[11px] ${
                        d === 1 ? 'bg-white text-red-600' : 'bg-white text-zinc-900'
                      }`}
                    >
                      {d}
                    </span>
                  ))}
                </div>
                <div>
                  <span className="font-bold text-slate-200">{h.name}</span>
                  <div className="text-[11px] text-zinc-400">{h.desc}</div>
                </div>
              </div>
              <span className="text-[11px] font-mono font-bold text-zinc-400 shrink-0">
                {h.rank}
              </span>
            </div>
          ))}
        </div>

        <div className="pt-3 flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded bg-zinc-800 hover:bg-zinc-700 text-xs font-bold text-white transition-colors"
          >
            閉じる
          </button>
        </div>
      </div>
    </div>
  );
};
