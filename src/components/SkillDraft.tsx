import React, { useState } from 'react';
import { SkillInstance, STACKABLE_SKILL_IDS, getSkillLevel } from '../types/skills';
import { soundManager } from '../utils/audio';
import { Sparkles, Check, BookOpen } from 'lucide-react';

interface SkillDraftProps {
  roundNumber: number;
  p1Wins: number;
  p2Wins: number;
  p1Choices: SkillInstance[];
  p2Choices: SkillInstance[];
  p1OwnedSkills: SkillInstance[];
  p2OwnedSkills: SkillInstance[];
  onDraftComplete: (p1Picked: SkillInstance, p2Picked: SkillInstance) => void;
  onOpenAllSkills?: () => void;
}

export const SkillDraft: React.FC<SkillDraftProps> = ({
  roundNumber,
  p1Wins,
  p2Wins,
  p1Choices,
  p2Choices,
  p1OwnedSkills,
  p2OwnedSkills,
  onDraftComplete,
  onOpenAllSkills,
}) => {
  const [p1Deck, setP1Deck] = useState<SkillInstance[]>(p1Choices);
  const [p2Deck, setP2Deck] = useState<SkillInstance[]>(p2Choices);

  const [p1Selected, setP1Selected] = useState<SkillInstance | null>(null);
  const [p2Selected, setP2Selected] = useState<SkillInstance | null>(null);

  const [p1RevealedIndex, setP1RevealedIndex] = useState<number | null>(null);
  const [p2RevealedIndex, setP2RevealedIndex] = useState<number | null>(null);

  const p1WasDisguisedRef = React.useRef(false);
  const p2WasDisguisedRef = React.useRef(false);
  const p1RevealTimeRef = React.useRef<number | null>(null);
  const p2RevealTimeRef = React.useRef<number | null>(null);

  const handleP1Select = (idx: number) => {
    if (p1Selected) return;
    const card = p1Deck[idx];
    const wasDisguised = Boolean(card.disguisedAs);

    let actualSkill = card;
    if (wasDisguised) {
      soundManager.playSpecialFanfare(1.8);
      actualSkill = { ...card, disguisedAs: undefined };
      setP1Deck((prev) => prev.map((s, i) => (i === idx ? actualSkill : s)));
      setP1RevealedIndex(idx);
      p1WasDisguisedRef.current = true;
      p1RevealTimeRef.current = Date.now();
    } else {
      soundManager.playLockIn();
    }

    setP1Selected(actualSkill);

    if (p2Selected) {
      let waitTime = 400;
      if (wasDisguised) {
        waitTime = 2500;
      } else if (p2WasDisguisedRef.current && p2RevealTimeRef.current) {
        const elapsed = Date.now() - p2RevealTimeRef.current;
        waitTime = Math.max(400, 2500 - elapsed);
      }
      setTimeout(() => onDraftComplete(actualSkill, p2Selected), waitTime);
    }
  };

  const handleP2Select = (idx: number) => {
    if (p2Selected) return;
    const card = p2Deck[idx];
    const wasDisguised = Boolean(card.disguisedAs);

    let actualSkill = card;
    if (wasDisguised) {
      soundManager.playSpecialFanfare(1.8);
      actualSkill = { ...card, disguisedAs: undefined };
      setP2Deck((prev) => prev.map((s, i) => (i === idx ? actualSkill : s)));
      setP2RevealedIndex(idx);
      p2WasDisguisedRef.current = true;
      p2RevealTimeRef.current = Date.now();
    } else {
      soundManager.playLockIn();
    }

    setP2Selected(actualSkill);

    if (p1Selected) {
      let waitTime = 400;
      if (wasDisguised) {
        waitTime = 2500;
      } else if (p1WasDisguisedRef.current && p1RevealTimeRef.current) {
        const elapsed = Date.now() - p1RevealTimeRef.current;
        waitTime = Math.max(400, 2500 - elapsed);
      }
      setTimeout(() => onDraftComplete(p1Selected, actualSkill), waitTime);
    }
  };

  const renderSkillLevelBadge = (skill: SkillInstance, ownedSkills: SkillInstance[]) => {
    const isStackable = STACKABLE_SKILL_IDS.includes(skill.id);
    if (isStackable) {
      const currentLv = getSkillLevel(skill.id, ownedSkills);
      return (
        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-400/20 text-amber-300 border border-amber-400/40">
          {currentLv > 0 ? `所持: Lv.${currentLv} → Lv.${currentLv + 1}` : '新規獲得 (Lv.1)'}
        </span>
      );
    }

    if (skill.id === 'RIGGED_DICE') {
      const currentRiggedCount = ownedSkills.filter((s) => s.id === 'RIGGED_DICE').length;
      return (
        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300 border border-rose-500/40">
          {currentRiggedCount + 1}個目をイカサマ化 (最大3個)
        </span>
      );
    }

    if (skill.id === 'EXPELLIARMUS') {
      return (
        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-yellow-500/20 text-yellow-300 border border-yellow-500/40">
          呪文使用回数 +1
        </span>
      );
    }

    if (skill.id === 'NANIKAS') {
      return (
        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-fuchsia-500/20 text-fuchsia-300 border border-fuchsia-500/40">
          即時発動・発動後消滅 (1〜3個ランダム付与)
        </span>
      );
    }

    if (skill.id === 'PURE_MALICE') {
      return (
        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-purple-500/20 text-purple-300 border border-purple-500/40">
          即時発動・発動後消滅 (相手にデバフ付与)
        </span>
      );
    }

    if (skill.id === 'SHREDDER') {
      return (
        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300 border border-rose-500/40">
          即時発動 (50%で相手スキル破壊)
        </span>
      );
    }

    return null;
  };

  return (
    <div className="absolute inset-0 z-40 bg-[#090b10]/95 backdrop-blur-xs flex flex-col p-4 sm:p-6 overflow-y-auto animate-in fade-in duration-300">
      {/* Header Info */}
      <div className="relative text-center mb-5 shrink-0">
        {onOpenAllSkills && (
          <div className="flex justify-center sm:block sm:absolute sm:right-0 sm:top-0 mb-2 sm:mb-0">
            <button
              onClick={onOpenAllSkills}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-xs font-bold text-amber-300 border border-zinc-700 transition-all cursor-pointer shadow-xs active:scale-95"
              title="全スキル図鑑・効果一覧を見る"
            >
              <BookOpen className="w-3.5 h-3.5 text-amber-400" />
              <span>全スキル一覧</span>
            </button>
          </div>
        )}
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-zinc-800 text-xs font-mono text-zinc-300 border border-zinc-700 mb-1">
          <Sparkles className="w-3.5 h-3.5 text-amber-400" />
          ラウンド {roundNumber} - スキル獲得フェーズ
        </div>
        <h2 className="text-xl sm:text-2xl font-black text-white tracking-wide">
          スキルを1枚選択してください
        </h2>
        <p className="text-xs text-zinc-400 mt-1">
          重複強化系スキルは重複レベル(Lv)が上昇！先に5勝したプレイヤーが勝利！
        </p>
        <div className="flex justify-center gap-6 text-xs font-bold mt-2">
          <span className="text-red-400">プレイヤー1: {p1Wins}勝</span>
          <span className="text-zinc-600">|</span>
          <span className="text-blue-400">プレイヤー2: {p2Wins}勝</span>
        </div>
      </div>

      {/* Split Deck Selection (Left: P1, Right: P2) */}
      <div className="flex-1 grid grid-cols-1 md:grid-cols-2 gap-4 max-w-5xl mx-auto w-full">
        {/* Player 1 Card Choices */}
        <div className="flex flex-col p-4 rounded-2xl bg-zinc-950/80 border border-red-900/40">
          <div className="flex items-center justify-between mb-3 pb-2 border-b border-red-950/60">
            <div className="flex items-center gap-2">
              <span className="w-6 h-6 rounded bg-red-600 text-white font-black text-xs flex items-center justify-center">
                壱
              </span>
              <span className="font-bold text-sm text-red-200">プレイヤー1 の選択</span>
            </div>
            {p1Selected && (
              <span className="text-xs font-bold text-emerald-400 flex items-center gap-1">
                <Check className="w-3.5 h-3.5" /> 選択完了
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 flex-1">
            {p1Deck.map((skill, idx) => {
              const isSelected = p1Selected?.id === skill.id;
              const isRevealed = p1RevealedIndex === idx;
              const displayName = skill.disguisedAs ? skill.disguisedAs.name : skill.name;
              const displayDesc = skill.disguisedAs ? skill.disguisedAs.description : skill.description;
              const displayIcon = skill.disguisedAs ? skill.disguisedAs.icon : skill.icon;
              const displayTag = skill.disguisedAs ? skill.disguisedAs.tag : skill.tag;

              return (
                <button
                  key={idx}
                  onClick={() => handleP1Select(idx)}
                  disabled={p1Selected !== null}
                  className={`p-3 rounded-xl border text-left flex flex-col justify-between transition-all duration-300 relative overflow-hidden ${
                    isRevealed
                      ? 'bg-pink-950/90 border-pink-400 ring-2 ring-pink-400 scale-[1.03] animate-pulse'
                      : isSelected
                      ? 'bg-red-950/80 border-amber-400 ring-2 ring-amber-400/50 scale-[1.02]'
                      : p1Selected
                      ? 'bg-zinc-900/40 border-zinc-800 opacity-40 cursor-not-allowed'
                      : 'bg-zinc-900/80 border-zinc-800 hover:border-red-500 hover:bg-zinc-900 active:scale-95 cursor-pointer'
                  }`}
                >
                  {isRevealed && (
                    <div className="mb-1.5 px-2 py-0.5 rounded bg-pink-900/80 border border-pink-400/60 text-pink-200 text-[10px] font-black flex items-center gap-1">
                      <span>🍄</span>
                      <span>幻覚が解けた！(真の姿)</span>
                    </div>
                  )}

                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-2xl">{displayIcon}</span>
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-zinc-800 text-zinc-300">
                        {displayTag}
                      </span>
                    </div>
                    <h3 className="font-bold text-xs text-white leading-tight mb-1">
                      {displayName}
                    </h3>
                    <p className="text-[11px] text-zinc-400 leading-snug line-clamp-4">
                      {displayDesc}
                    </p>
                  </div>

                  <div className="mt-3 pt-2 border-t border-white/5 flex flex-col gap-1.5">
                    {!skill.disguisedAs && renderSkillLevelBadge(skill, p1OwnedSkills)}
                    <div className="flex justify-end">
                      <span className="text-[10px] font-bold text-red-400">
                        {isSelected ? '✓ 選択中' : '選択する →'}
                      </span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Player 2 Card Choices */}
        <div className="flex flex-col p-4 rounded-2xl bg-zinc-950/80 border border-blue-900/40">
          <div className="flex items-center justify-between mb-3 pb-2 border-b border-blue-950/60">
            <div className="flex items-center gap-2">
              <span className="w-6 h-6 rounded bg-blue-600 text-white font-black text-xs flex items-center justify-center">
                弐
              </span>
              <span className="font-bold text-sm text-blue-200">プレイヤー2 の選択</span>
            </div>
            {p2Selected && (
              <span className="text-xs font-bold text-emerald-400 flex items-center gap-1">
                <Check className="w-3.5 h-3.5" /> 選択完了
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 flex-1">
            {p2Deck.map((skill, idx) => {
              const isSelected = p2Selected?.id === skill.id;
              const isRevealed = p2RevealedIndex === idx;
              const displayName = skill.disguisedAs ? skill.disguisedAs.name : skill.name;
              const displayDesc = skill.disguisedAs ? skill.disguisedAs.description : skill.description;
              const displayIcon = skill.disguisedAs ? skill.disguisedAs.icon : skill.icon;
              const displayTag = skill.disguisedAs ? skill.disguisedAs.tag : skill.tag;

              return (
                <button
                  key={idx}
                  onClick={() => handleP2Select(idx)}
                  disabled={p2Selected !== null}
                  className={`p-3 rounded-xl border text-left flex flex-col justify-between transition-all duration-300 relative overflow-hidden ${
                    isRevealed
                      ? 'bg-pink-950/90 border-pink-400 ring-2 ring-pink-400 scale-[1.03] animate-pulse'
                      : isSelected
                      ? 'bg-blue-950/80 border-amber-400 ring-2 ring-amber-400/50 scale-[1.02]'
                      : p2Selected
                      ? 'bg-zinc-900/40 border-zinc-800 opacity-40 cursor-not-allowed'
                      : 'bg-zinc-900/80 border-zinc-800 hover:border-blue-500 hover:bg-zinc-900 active:scale-95 cursor-pointer'
                  }`}
                >
                  {isRevealed && (
                    <div className="mb-1.5 px-2 py-0.5 rounded bg-pink-900/80 border border-pink-400/60 text-pink-200 text-[10px] font-black flex items-center gap-1">
                      <span>🍄</span>
                      <span>幻覚が解けた！(真の姿)</span>
                    </div>
                  )}

                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-2xl">{displayIcon}</span>
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-zinc-800 text-zinc-300">
                        {displayTag}
                      </span>
                    </div>
                    <h3 className="font-bold text-xs text-white leading-tight mb-1">
                      {displayName}
                    </h3>
                    <p className="text-[11px] text-zinc-400 leading-snug line-clamp-4">
                      {displayDesc}
                    </p>
                  </div>

                  <div className="mt-3 pt-2 border-t border-white/5 flex flex-col gap-1.5">
                    {!skill.disguisedAs && renderSkillLevelBadge(skill, p2OwnedSkills)}
                    <div className="flex justify-end">
                      <span className="text-[10px] font-bold text-blue-400">
                        {isSelected ? '✓ 選択中' : '選択する →'}
                      </span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
