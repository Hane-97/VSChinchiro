import React, { useState, useMemo } from 'react';
import { PlayerState } from '../types/game';
import { STACKABLE_SKILL_IDS, isSkillActive, PREREQUISITE_MAP, SkillId } from '../types/skills';
import { DiceBowlCanvas } from './DiceBowlCanvas';
import { soundManager } from '../utils/audio';
import { Wand2 } from 'lucide-react';

interface PlayerSectionProps {
  player: PlayerState;
  theme: 'red' | 'blue';
  roundNumber?: number;
  rollTrigger: number;
  obstacleTrigger?: number;
  homerunTrigger?: number;
  expelliarmusTrigger?: number;
  destinyBondTrigger?: number;
  tofuExplosionChance?: number;
  onTofuExplosion?: () => void;
  onMovingChange?: (isMoving: boolean) => void;
  onRoll: (keepIndices?: number[]) => void;
  onLockIn: () => void;
  onCastExpelliarmus?: () => void;
  onRollComplete: (dice: number[]) => void;
  onOpenSkillList?: (tab: 'p1' | 'p2') => void;
  isRoundComplete: boolean;
  isWinner?: boolean;
  isDraw?: boolean;
}

export const PlayerSection: React.FC<PlayerSectionProps> = ({
  player,
  theme,
  roundNumber = 1,
  rollTrigger,
  obstacleTrigger = 0,
  homerunTrigger = 0,
  expelliarmusTrigger = 0,
  destinyBondTrigger = 0,
  tofuExplosionChance = 0,
  onTofuExplosion,
  onMovingChange,
  onRoll,
  onLockIn,
  onCastExpelliarmus,
  onRollComplete,
  onOpenSkillList,
  isRoundComplete,
  isWinner,
  isDraw,
}) => {
  const isRed = theme === 'red';

  // For チェンジ！ skill: user can select 1 or 2 dice to keep
  const hasChangeSkill = player.skills.some((s) => s.id === 'CHANGE_KEEP');
  const [selectedKept, setSelectedKept] = useState<number[]>([]);
  const [activeRerollIndices, setActiveRerollIndices] = useState<number[] | null>(null);

  // Rigged dice values (全面その目), prioritized on non-rigged dice, max 3
  const riggedDiceValues = useMemo(() => {
    return player.skills
      .filter((s) => s.id === 'RIGGED_DICE' && s.riggedValue !== undefined)
      .map((s) => s.riggedValue!)
      .slice(0, 3); // 4つ以上取ることはできない (max 3)
  }, [player.skills]);

  // Group stackable skills so they show "Lv.X", e.g. "VIP特典 Lv.2"
  const groupedSkills = useMemo(() => {
    const list: {
      key: string;
      icon: string;
      title: string;
      level?: number;
      desc: string;
      isInactive?: boolean;
    }[] = [];

    const countedStackables: Record<string, number> = {};

    player.skills.forEach((skill) => {
      if (STACKABLE_SKILL_IDS.includes(skill.id)) {
        countedStackables[skill.id] = (countedStackables[skill.id] || 0) + 1;
      } else if (skill.id === 'RIGGED_DICE') {
        // Shown as individual rigged dice
      } else if (skill.id === 'EXPELLIARMUS') {
        // Will be added once with remaining charges
      } else {
        // Other non-stackables (e.g. チェンジ, お邪魔立方体, 完全に卑怯, 天はサイコロ...)
        if (!list.some((item) => item.key === skill.id && !skill.luckyHandName && !skill.selfNullifyHand)) {
          const prereqId = PREREQUISITE_MAP[skill.id];
          const isInactive = Boolean(prereqId) && !isSkillActive(skill.id, player.skills);
          list.push({
            key: skill.id + (skill.luckyHandName || skill.selfNullifyHand || ''),
            icon: skill.icon,
            title: skill.name,
            desc: skill.description,
            isInactive,
          });
        }
      }
    });

    // Add grouped stackables with their levels
    Object.entries(countedStackables).forEach(([id, count]) => {
      const template = player.skills.find((s) => s.id === id);
      if (template) {
        const prereqId = PREREQUISITE_MAP[id as SkillId];
        const isInactive = Boolean(prereqId) && !isSkillActive(id as SkillId, player.skills);
        list.push({
          key: id,
          icon: template.icon,
          title: template.name,
          level: count,
          desc: template.description,
          isInactive,
        });
      }
    });

    // Add rigged dice if any
    riggedDiceValues.forEach((val, idx) => {
      list.push({
        key: `rigged_${idx}`,
        icon: '🎲',
        title: `イカサマ[${val}] #${idx + 1}`,
        desc: `サイコロ#${idx + 1}が全面「${val}」のイカサマサイコロ`,
      });
    });

    // Add expelliarmus if charges exist
    if (player.expelliarmusCharges > 0) {
      list.push({
        key: 'expelliarmus',
        icon: '🪄',
        title: `呪文 (残${player.expelliarmusCharges}回)`,
        desc: '武装解除呪文：相手のサイコロを上空へ吹き飛ばし再判定',
      });
    }

    return list;
  }, [player.skills, player.expelliarmusCharges, riggedDiceValues]);

  const currentDiceCount = player.roundDiceCount || (player.currentDice ? player.currentDice.length : 3);

  // Reset kept selection when round changes or when round is complete
  const prevRoundRef = React.useRef(roundNumber);
  React.useEffect(() => {
    if (roundNumber !== prevRoundRef.current || isRoundComplete) {
      prevRoundRef.current = roundNumber;
      setSelectedKept([]);
      setActiveRerollIndices(null);
    }
  }, [roundNumber, isRoundComplete]);

  const handleRollClick = () => {
    if (player.rollsRemaining > 0 && !player.isRolling && !player.isLocked && !isRoundComplete) {
      soundManager.playButton();
      // Ensure selectedKept doesn't contain any shonben die
      const validKept = selectedKept.filter((i) => !player.shonbenIndices.includes(i));
      if (hasChangeSkill && validKept.length > 0 && validKept.length < currentDiceCount) {
        // The unkept dice will be rerolled while kept dice remain lying on the ground!
        const toReroll = Array.from({ length: currentDiceCount })
          .map((_, i) => i)
          .filter((i) => !validKept.includes(i));
        setActiveRerollIndices(toReroll);
        onRoll(validKept);
      } else {
        setActiveRerollIndices(null);
        setSelectedKept([]);
        onRoll();
      }
    }
  };

  const handleRollCompleteInternal = (dice: number[]) => {
    setActiveRerollIndices(null);
    // If player still has rolls remaining and has CHANGE_KEEP, preserve the kept selection
    // so the next "振直す" continues keeping the selected dice without accidentally doing a full reroll
    if (player.rollsRemaining > 0 && hasChangeSkill) {
      setSelectedKept((prev) => prev.filter((i) => !player.shonbenIndices.includes(i)));
    } else {
      setSelectedKept([]);
    }
    onRollComplete(dice);
  };

  const handleLockInClick = () => {
    if (player.currentHand && !player.isLocked && !player.isRolling && !isRoundComplete) {
      soundManager.playLockIn();
      setSelectedKept([]);
      setActiveRerollIndices(null);
      onLockIn();
    }
  };

  const toggleKeepDie = (idx: number) => {
    if (!hasChangeSkill || player.isRolling || player.isLocked || isRoundComplete) return;
    if (player.shonbenIndices.includes(idx)) return; // Cannot keep a shonben die!
    if (selectedKept.includes(idx)) {
      setSelectedKept(selectedKept.filter((i) => i !== idx));
    } else {
      if (selectedKept.length < Math.min(2, currentDiceCount - 1)) {
        setSelectedKept([...selectedKept, idx]);
      }
    }
  };

  return (
    <div
      className={`relative flex flex-col h-full w-full overflow-hidden transition-all duration-300 ${
        isRed ? 'bg-[#120d0e]' : 'bg-[#0d1017]'
      } ${isWinner ? 'ring-4 ring-amber-400 z-10' : ''}`}
    >
      {/* Top Header */}
      <div className="flex items-center justify-between px-3 py-2 bg-black/50 border-b border-white/5 z-10 shrink-0">
        <div className="flex items-center gap-2">
          <span
            className={`w-5 h-5 rounded flex items-center justify-center font-bold text-xs ${
              isRed ? 'bg-red-600 text-white' : 'bg-blue-600 text-white'
            }`}
          >
            {isRed ? '壱' : '弐'}
          </span>
          <span className="font-bold text-xs sm:text-sm text-slate-100">
            {isRed ? 'プレイヤー1' : 'プレイヤー2'}
          </span>
          <span className="text-xs font-mono font-bold text-amber-400 ml-1">
            {player.matchWins}勝
          </span>
          {isWinner && (
            <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-400 text-black">
              勝者
            </span>
          )}
          {isDraw && isRoundComplete && (
            <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-zinc-700 text-zinc-300">
              引分
            </span>
          )}
        </div>

        {/* Roll Counter: 1/3, 2/3, 3/3 */}
        <div className="flex items-center gap-1.5 text-xs text-zinc-400">
          <span>投数:</span>
          <div className="flex gap-1">
            {Array.from({ length: player.maxRolls }).map((_, slotIdx) => {
              const slot = slotIdx + 1;
              const used = player.rollCount >= slot;
              return (
                <span
                  key={slot}
                  className={`w-4 h-4 rounded-full flex items-center justify-center text-[10px] font-bold ${
                    used
                      ? isRed
                        ? 'bg-red-500 text-white'
                        : 'bg-blue-500 text-white'
                      : 'bg-zinc-800 text-zinc-600'
                  }`}
                >
                  {used ? '✓' : slot}
                </span>
              );
            })}
          </div>
        </div>
      </div>

      {/* Active Skills Bar with Level Indicator & Details Trigger */}
      <div className="px-3 py-1 bg-black/70 border-b border-white/5 flex items-center justify-between gap-1.5 z-10 shrink-0">
        <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none flex-1 py-0.5">
          <span className="text-[10px] text-zinc-500 font-mono shrink-0">スキル:</span>
          {groupedSkills.length === 0 ? (
            <span className="text-[10px] text-zinc-600">所持なし</span>
          ) : (
            groupedSkills.map((item) => (
              <button
                key={item.key}
                onClick={() => onOpenSkillList?.(player.id)}
                className={`px-2 py-0.5 rounded border text-[10px] flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors ${
                  item.isInactive
                    ? 'bg-zinc-950/80 border-red-900/60 text-zinc-500 opacity-60'
                    : 'bg-zinc-900 hover:bg-zinc-800 border-zinc-700/80 text-zinc-200'
                }`}
                title={item.isInactive ? `${item.desc} (⚠️前提スキル未所持のため無効化中・クリックで詳細)` : `${item.desc}（クリックで一覧・詳細を表示）`}
              >
                <span>{item.icon}</span>
                <span className={`font-semibold ${item.isInactive ? 'line-through text-zinc-500' : ''}`}>
                  {item.title}
                </span>
                {item.isInactive && (
                  <span className="px-1 rounded bg-red-950 text-red-400 font-bold text-[8px] border border-red-800/80">
                    無効
                  </span>
                )}
                {item.level && item.level > 1 && !item.isInactive && (
                  <span className="px-1 rounded bg-amber-400/25 text-amber-300 font-mono font-bold text-[9px] border border-amber-400/40">
                    Lv.{item.level}
                  </span>
                )}
              </button>
            ))
          )}
        </div>
        {onOpenSkillList && (
          <button
            onClick={() => onOpenSkillList(player.id)}
            className="px-2 py-0.5 rounded bg-zinc-800 hover:bg-zinc-700 text-[10px] text-amber-300 font-bold border border-zinc-700 shrink-0 flex items-center gap-1 cursor-pointer transition-colors shadow-xs"
            title="所持スキルと効果一覧を開く"
          >
            <span>📜</span>
            <span className="hidden sm:inline">一覧</span>
          </button>
        )}
      </div>

      {/* 3D Flat Arena Canvas */}
      <div className="relative flex-1 min-h-[200px] w-full overflow-hidden">
        {/* 4 Dice Active Indicator */}
        {currentDiceCount === 4 && (
          <div className="absolute top-2.5 left-2.5 z-20 pointer-events-none">
            <span className="px-2.5 py-1 rounded-full bg-cyan-950/90 border border-cyan-400/70 text-cyan-300 font-bold text-[10px] shadow-lg flex items-center gap-1.5 animate-pulse backdrop-blur-xs">
              ✨ 4個投擲発動中 (最良3個で判定)
            </span>
          </div>
        )}

        {/* Destiny Bond Curse Active Indicator */}
        {player.isDestinyBondVictim && (
          <div className="absolute top-2.5 right-2.5 z-20 pointer-events-none">
            <span className="px-2.5 py-1 rounded-full bg-purple-950/90 border border-purple-500/70 text-purple-300 font-bold text-[10px] shadow-lg flex items-center gap-1.5 animate-pulse backdrop-blur-xs">
              👻 道連れ呪縛中 (1-2-3強制)
            </span>
          </div>
        )}

        {/* Limited Dice Aura Indicator */}
        {player.hasLimitedDice && (
          <div className="absolute top-9 left-2.5 z-20 pointer-events-none">
            <span className="px-2.5 py-0.5 rounded-full bg-fuchsia-950/90 border border-fuchsia-400/70 text-fuchsia-200 font-bold text-[9px] shadow-md flex items-center gap-1 backdrop-blur-xs">
              💎 限定サイコロ (
              {player.limitedDiceStyle === 0
                ? '神聖黄金オーラ'
                : player.limitedDiceStyle === 1
                ? '深淵暗黒オーラ'
                : '虹光プリズムオーラ'}
              )
            </span>
          </div>
        )}

        <DiceBowlCanvas
          playerId={player.id}
          theme={theme}
          roundNumber={roundNumber}
          isRolling={player.isRolling}
          rollTrigger={rollTrigger}
          diceCount={currentDiceCount}
          blindedIndices={player.blindedIndices}
          shonbenIndices={player.shonbenIndices}
          riggedDiceValues={riggedDiceValues}
          rerollIndices={activeRerollIndices}
          hasCoolDice={Boolean(player.hasCoolDice)}
          coolDiceStyle={player.coolDiceStyle ?? 0}
          hasLimitedDice={Boolean(player.hasLimitedDice)}
          limitedDiceStyle={player.limitedDiceStyle ?? 0}
          obstacleTrigger={obstacleTrigger}
          homerunBallTrigger={homerunTrigger}
          tofuExplosionChance={tofuExplosionChance}
          onTofuExplosion={onTofuExplosion}
          onMovingChange={onMovingChange}
          expelliarmusTrigger={expelliarmusTrigger}
          destinyBondTrigger={destinyBondTrigger}
          isDestinyBondVictim={Boolean(player.isDestinyBondVictim)}
          onRollComplete={handleRollCompleteInternal}
          onBowlClick={handleRollClick}
          canRoll={player.rollsRemaining > 0 && !player.isLocked && !player.isRolling && !isRoundComplete}
        />

        {player.isRolling && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <span className="px-4 py-1.5 rounded-full bg-black/80 text-xs font-bold text-white tracking-widest border border-white/10 shadow-lg">
              サイコロが転がっています…
            </span>
          </div>
        )}

        {/* Expelliarmus Active Spell Button */}
        {player.expelliarmusCharges > 0 && !isRoundComplete && onCastExpelliarmus && (
          <div className="absolute top-3 right-3 z-20">
            <button
              onClick={onCastExpelliarmus}
              className="px-2.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-black font-black text-xs shadow-lg flex items-center gap-1 active:scale-95 transition-all"
              title="相手のサイコロを上に吹っ飛ばして再判定！"
            >
              <Wand2 className="w-3.5 h-3.5 fill-black" />
              呪文！(残{player.expelliarmusCharges})
            </button>
          </div>
        )}
      </div>

      {/* Bottom Result & Controls */}
      <div className="px-3.5 py-2.5 bg-black/80 border-t border-white/5 z-10 shrink-0 flex flex-col gap-2">
        {/* Current Dice & Hand */}
        <div className="flex items-center justify-between min-h-[36px]">
          <div className="flex items-center gap-2">
            {player.currentDice ? (
              <div className="flex gap-1">
                {player.currentDice.map((val, idx) => {
                  const isBlinded = player.blindedIndices.includes(idx);
                  const isShonben = player.shonbenIndices.includes(idx);
                  const isKept = selectedKept.includes(idx);
                  const isRigged = idx < riggedDiceValues.length;
                  const isRerolling = player.isRolling && activeRerollIndices !== null && activeRerollIndices.includes(idx);
                  const isFourDice = player.currentDice ? player.currentDice.length === 4 : false;
                  const isChosenInHand = Boolean(
                    player.currentHand?.chosenIndices && player.currentHand.chosenIndices.includes(idx)
                  );
                  const isExcludedInHand = isFourDice && Boolean(player.currentHand) && !isChosenInHand;

                  return (
                    <button
                      key={idx}
                      onClick={() => toggleKeepDie(idx)}
                      disabled={!hasChangeSkill || isShonben || player.isRolling || player.isLocked || isRoundComplete}
                      className={`w-7 h-7 rounded flex items-center justify-center font-bold text-sm shadow-xs transition-all relative ${
                        isRerolling
                          ? 'bg-zinc-800 border border-zinc-600 text-zinc-400 animate-pulse'
                          : isShonben
                          ? 'bg-orange-950 border border-orange-500 text-orange-400 text-[10px]'
                          : isBlinded && !isRoundComplete
                          ? 'bg-black border border-zinc-700 text-zinc-500'
                          : isBlinded && isRoundComplete
                          ? 'bg-zinc-900 border border-purple-500 text-purple-300'
                          : val === 1
                          ? 'bg-white text-red-600 font-black'
                          : 'bg-white text-zinc-900'
                      } ${
                        isExcludedInHand
                          ? 'opacity-40 scale-90 ring-1 ring-zinc-700'
                          : isChosenInHand && isFourDice
                          ? 'ring-1.5 ring-cyan-400 shadow-sm shadow-cyan-500/30'
                          : ''
                      } ${
                        isKept
                          ? 'ring-2 ring-emerald-400 scale-105'
                          : hasChangeSkill && !player.isLocked && !isRoundComplete
                          ? 'hover:ring-1 hover:ring-zinc-400 cursor-pointer'
                          : ''
                      }`}
                      title={
                        isExcludedInHand
                          ? '選外ダイス（最良の3個が役に選ばれました）'
                          : isRigged
                          ? `全面${riggedDiceValues[idx]}のイカサマサイコロ`
                          : isBlinded && !isRoundComplete
                          ? '目潰し中（出目が見えません）'
                          : isBlinded && isRoundComplete
                          ? `目潰しされていた出目: ${val}`
                          : hasChangeSkill
                          ? 'タップしてキープ/解除'
                          : ''
                      }
                    >
                      {isRerolling
                        ? '🎲'
                        : isShonben
                        ? '飛'
                        : isBlinded && !isRoundComplete
                        ? '?'
                        : isBlinded && isRoundComplete
                        ? `${val}?`
                        : val}
                      {isRigged && !isShonben && !isBlinded && !isRerolling && (
                        <span className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-rose-500 border border-black" title="イカサマサイコロ" />
                      )}
                    </button>
                  );
                })}
              </div>
            ) : (
              <span className="text-xs text-zinc-500">未投</span>
            )}

            {/* Hand Name: Obscured if blinded and not round complete */}
            {player.currentHand && (
              player.blindedIndices.length > 0 && !isRoundComplete ? (
                <span className="px-2 py-0.5 rounded text-xs font-bold bg-zinc-900 border border-zinc-700 text-zinc-300 animate-pulse flex items-center gap-1 shadow-inner" title="目潰しにより出目と役がわかりません">
                  <span>👁️</span>
                  <span>役：？？？ (目潰し中)</span>
                </span>
              ) : (
                <span
                  className={`px-2 py-0.5 rounded text-xs font-bold ${player.currentHand.badgeColor}`}
                >
                  {player.currentHand.name}
                </span>
              )
            )}
          </div>

          {/* Change skill prompt */}
          {hasChangeSkill && player.currentHand && !player.isLocked && player.rollsRemaining > 0 && !isRoundComplete && (
            <span className="text-[10px] text-emerald-400">
              {selectedKept.length > 0
                ? `${selectedKept.length}個キープ中（残り${currentDiceCount - selectedKept.length}個を振る）`
                : '※出目を1〜2個タップでキープ可能'}
            </span>
          )}
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-2">
          {!player.currentHand && !player.isLocked && !isRoundComplete && (
            <button
              onClick={handleRollClick}
              disabled={player.isRolling}
              className={`flex-1 py-2 px-3 rounded-lg font-bold text-xs sm:text-sm text-white transition-all active:scale-[0.98] ${
                player.isRolling
                  ? 'bg-zinc-800 text-zinc-600 cursor-not-allowed'
                  : isRed
                  ? 'bg-red-600 hover:bg-red-500'
                  : 'bg-blue-600 hover:bg-blue-500'
              }`}
            >
              サイコロを振る
            </button>
          )}

          {player.currentHand && !player.isLocked && !isRoundComplete && (
            <>
              <button
                onClick={handleLockInClick}
                disabled={player.isRolling}
                className="flex-1 py-2 px-3 rounded-lg font-bold text-xs sm:text-sm text-white bg-emerald-600 hover:bg-emerald-500 active:scale-[0.98] transition-all cursor-pointer"
              >
                {player.blindedIndices.length > 0 ? '役不明のまま確定' : 'この役で確定'}
              </button>

              {player.rollsRemaining > 0 && (
                <button
                  onClick={handleRollClick}
                  disabled={player.isRolling}
                  className="flex-1 py-2 px-3 rounded-lg font-bold text-xs sm:text-sm text-zinc-200 bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 active:scale-[0.98] transition-all"
                >
                  {selectedKept.length > 0
                    ? `${currentDiceCount - selectedKept.length}個振直す`
                    : '全振直し'} (残{player.rollsRemaining}回)
                </button>
              )}
            </>
          )}

          {player.isLocked && !isRoundComplete && (
            <div className="flex-1 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-center text-xs text-zinc-400">
              確定済み（相手待ち）
            </div>
          )}

          {isRoundComplete && (
            <div className="flex-1 py-1.5 rounded-lg bg-zinc-900/80 border border-zinc-800 text-center text-xs font-bold text-zinc-300">
              役：{player.currentHand ? player.currentHand.name : '目なし'}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
