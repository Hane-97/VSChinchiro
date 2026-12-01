import React, { useState } from 'react';
import { X, Sparkles, Wand2, Shield, Eye, Flame, Trophy, Info, BookOpen } from 'lucide-react';
import { SkillInstance, SkillId, STACKABLE_SKILL_IDS, isSkillActive, PREREQUISITE_MAP } from '../types/skills';

const PREREQ_DISPLAY_NAMES: Partial<Record<SkillId, string>> = {
  TOFU_EXPLOSION: 'お邪魔立方体',
  PHANTOM_THIEF: '拾得物横領罪',
  HOMERUN_BALL: 'ホームラン',
};

interface SkillListModalProps {
  isOpen: boolean;
  onClose: () => void;
  p1Skills: SkillInstance[];
  p2Skills: SkillInstance[];
  p1Wins: number;
  p2Wins: number;
  p1ExpelliarmusCharges: number;
  p2ExpelliarmusCharges: number;
  targetWins?: number;
  initialTab?: 'p1' | 'p2';
  onOpenAllSkills?: () => void;
}

interface GroupedSkillDetail {
  key: string;
  id: string;
  icon: string;
  name: string;
  tag: string;
  color: string;
  level?: number;
  calcRateText?: string;
  description: string;
  extraInfo?: string;
  isInactive?: boolean;
}

export const SkillListModal: React.FC<SkillListModalProps> = ({
  isOpen,
  onClose,
  p1Skills,
  p2Skills,
  p1Wins,
  p2Wins,
  p1ExpelliarmusCharges,
  p2ExpelliarmusCharges,
  targetWins = 5,
  initialTab = 'p1',
  onOpenAllSkills,
}) => {
  const [activeTab, setActiveTab] = useState<'p1' | 'p2'>(initialTab);

  if (!isOpen) return null;

  const currentSkills = activeTab === 'p1' ? p1Skills : p2Skills;
  const currentCharges = activeTab === 'p1' ? p1ExpelliarmusCharges : p2ExpelliarmusCharges;
  const currentWins = activeTab === 'p1' ? p1Wins : p2Wins;
  const isRed = activeTab === 'p1';

  // Group skills and calculate exact real-time percentages/effects
  const groupedList: GroupedSkillDetail[] = [];
  const countedStackables: Record<string, number> = {};

  currentSkills.forEach((skill) => {
    if (STACKABLE_SKILL_IDS.includes(skill.id)) {
      countedStackables[skill.id] = (countedStackables[skill.id] || 0) + 1;
    } else if (skill.id === 'RIGGED_DICE') {
      groupedList.push({
        key: `rigged_${skill.riggedValue}_${Math.random()}`,
        id: skill.id,
        icon: '🎲',
        name: `イカサマサイコロ [${skill.riggedValue}]`,
        tag: 'イカサマ',
        color: 'border-rose-500/50 bg-rose-950/20 text-rose-300',
        calcRateText: `全面「${skill.riggedValue}」確定`,
        description: `サイコロ1個の全6面がすべて「${skill.riggedValue}」になっています。振っても常に${skill.riggedValue}が出ます。`,
      });
    } else if (skill.id === 'EXPELLIARMUS') {
      // Grouped once below with charges
    } else {
      const prereqId = PREREQUISITE_MAP[skill.id as SkillId];
      const isInactive = Boolean(prereqId) && !isSkillActive(skill.id as SkillId, currentSkills);
      const prereqName = PREREQ_DISPLAY_NAMES[skill.id as SkillId];

      groupedList.push({
        key: skill.id + (skill.luckyHandName || skill.selfNullifyHand || ''),
        id: skill.id,
        icon: skill.icon,
        name: skill.name,
        tag: isInactive ? `${skill.tag} (無効)` : skill.tag,
        color: isInactive ? 'border-red-900/60 bg-red-950/20 text-zinc-400' : 'border-zinc-700 bg-zinc-900/60 text-zinc-200',
        calcRateText: isInactive && prereqName
          ? `⚠️ 前提「${prereqName}」未所持 (無効化中)`
          : skill.id === 'CHANGE_KEEP'
          ? '出目1〜2個キープ可能'
          : skill.id === 'OBSTACLE_CUBE'
          ? '目なし時 50% で相手に落とす'
          : skill.id === 'DIRTY_TRICK'
          ? '獲得時発動済み'
          : skill.id === 'NANIKAS'
          ? '1〜3個ランダム付与済み'
          : skill.id === 'SHREDDER'
          ? '相手スキル50%破壊判定済み'
          : skill.id === 'COOL_DICE'
          ? '漆黒ゴールドダイス適用済み'
          : skill.id === 'PHANTOM_THIEF'
          ? '強奪時デバフ完全除外'
          : skill.id === 'HOMERUN_BALL'
          ? '相手ションベン球を自動回収'
          : skill.id === 'SILENT_DICE'
          ? `自「${skill.selfNullifyHand}」常時無効化`
          : skill.luckyHandName
          ? `「${skill.luckyHandName}」勝利時 勝ち数+2`
          : skill.selfNullifyHand
          ? `自「${skill.selfNullifyHand}」無効 / 敵「${skill.oppNullifyHand}」無効`
          : undefined,
        extraInfo: isInactive && prereqName
          ? `【無効化中】前提スキル『${prereqName}』を所持していないため、再取得するまで効果は発動しません。`
          : undefined,
        description: skill.description,
        isInactive,
      });
    }
  });

  // Stackables with calculated stats
  Object.entries(countedStackables).forEach(([id, count]) => {
    const template = currentSkills.find((s) => s.id === id);
    if (!template) return;

    let calcRateText = `Lv.${count}`;
    let extraInfo = '';

    const prereqId = PREREQUISITE_MAP[id as SkillId];
    const isInactive = Boolean(prereqId) && !isSkillActive(id as SkillId, currentSkills);
    const prereqName = PREREQ_DISPLAY_NAMES[id as SkillId];

    if (id === 'VIP_PRIVILEGE') {
      const totalRate = count * 15;
      const guaranteed = Math.floor(totalRate / 100);
      const remainder = totalRate % 100;
      calcRateText = `Lv.${count} (合計${totalRate}%)`;
      extraInfo = `ラウンド開始時、確定+${guaranteed}回、さらに${remainder}%で+1回振り直し回数が増加します。`;
    } else if (id === 'CHANCE_BREAKER') {
      const totalRate = count * 15;
      const guaranteed = Math.floor(totalRate / 100);
      const remainder = totalRate % 100;
      calcRateText = `Lv.${count} (合計${totalRate}%)`;
      extraInfo = `ラウンド開始時、相手の振り直し回数を確定-${guaranteed}回、さらに${remainder}%で-1回減少させます (最低1回)。`;
    } else if (id === 'BLINDING') {
      const rate = count * 5;
      calcRateText = `Lv.${count} (確率: 各${rate}%)`;
      extraInfo = `相手がサイコロを振る際、各サイコロが${rate}%で真っ黒な立方体（出目・役が？？？になる）になります。`;
    } else if (id === 'HOMERUN') {
      const rate = (count * 2.5).toFixed(1);
      calcRateText = `Lv.${count} (確率: 各${rate}%)`;
      extraInfo = `相手がサイコロを振る際、各サイコロが${rate}%の確率で場外へ吹っ飛び「ションベン(欠損)」になります。`;
    } else if (id === 'MORE_DICE') {
      const rate = count * 10;
      calcRateText = `Lv.${count} (発動率: ${rate}%)`;
      extraInfo = `サイコロを振る際、${rate}%の確率でサイコロが4個になり、最良の役となる3個で自動判定されます。`;
    } else if (id === 'DESTINY_BOND') {
      const rate = Math.min(100, count * 30);
      calcRateText = `Lv.${count} (発動率: ${rate}%)`;
      extraInfo = `自分が「ヒフミ (1-2-3)」で役を確定した際、${rate}%の確率で相手も強制的にヒフミにして引き分けに持ち込みます。`;
    } else if (id === 'OBSTACLE_CUBE') {
      const rate = 50 + (count - 1) * 10;
      calcRateText = `Lv.${count} (落下率: ${rate}%)`;
      extraInfo = `目なし時、${rate}%の確率で相手のサイコロの上に邪魔な立方体を落とします。(初期50%、重複毎に+10%)`;
    } else if (id === 'COOL_DICE') {
      calcRateText = `獲得数: ${count}回`;
      extraInfo = 'サイコロのデザインが変化。取得の度に未装備のデザインにランダム変化し、所持スキルをランダムで1つ没収されます。';
    } else if (id === 'LIMITED_DICE') {
      calcRateText = `獲得数: ${count}回`;
      extraInfo = 'サイコロのオーラ・キラキラエフェクトが変化。取得の度に未装備のエフェクトにランダム変化し、自身にランダムなデバフが1つ付与されます。';
    } else if (id === 'EMBEZZLEMENT') {
      const rate = count * 15;
      calcRateText = `Lv.${count} (強奪率: ${rate}%)`;
      extraInfo = `相手がスキル選択した際、${rate}%の確率でそのスキルを横領して自分のものにします。`;
    } else if (id === 'HALLUCINOGEN') {
      const rate = count * 15;
      calcRateText = `Lv.${count} (偽装率: ${rate}%)`;
      extraInfo = `相手がスキル選択時、${rate}%の確率で選択肢が別のスキルに見える幻覚を施します。(各スキル+15%)`;
    } else if (id === 'STRATEGIC_CHOICE') {
      calcRateText = `Lv.${count} (選択肢 +${count}個)`;
      extraInfo = `次回以降のスキルドラフト選択肢が${3 + count}個に増えます。`;
    } else if (id === 'BOUHATSU') {
      const rate = count * 5;
      calcRateText = `Lv.${count} (暴発率: ${rate}%)`;
      extraInfo = `役が出て確定した瞬間に、${rate}%の確率でサイコロが勝手に吹っ飛んで強制再判定されます。`;
    } else if (id === 'RANBOU') {
      const rate = count * 5;
      calcRateText = `Lv.${count} (ションベン率: +${rate}%)`;
      extraInfo = `自分がサイコロを振る際、各サイコロのションベン率が+${rate}%上昇します。`;
    } else if (id === 'MOUMOKU') {
      const rate = count * 5;
      calcRateText = `Lv.${count} (発動率: ${rate}%)`;
      extraInfo = `ラウンド開始時、${rate}%の確率で全てのサイコロが真っ黒になり、そのラウンド中出目が見えなくなります。`;
    } else if (id === 'FEVER') {
      const mult = Math.pow(2, count);
      calcRateText = `Lv.${count} (相手投数 ${mult}倍)`;
      extraInfo = `相手はこのラウンドで振り直せる回数が${mult}倍になります。(このラウンド限定)`;
    } else if (id === 'TOFU_EXPLOSION') {
      const rate = 40 + (count - 1) * 15;
      if (isInactive && prereqName) {
        calcRateText = `Lv.${count} (⚠️無効化中)`;
        extraInfo = `【無効化中】前提スキル『${prereqName}』を所持していないため、再取得するまで爆発効果は発動しません。(所持時の爆発率: ${rate}%)`;
      } else {
        calcRateText = `Lv.${count} (爆発率: ${rate}%)`;
        extraInfo = `相手に落としたお邪魔立方体が静止後、${rate}%の確率で爆発四散し、周囲のサイコロを吹き飛ばして再判定させます。(初期40%、重複毎に+15%)`;
      }
    } else if (id === 'PURE_MALICE') {
      calcRateText = `獲得時発動 (発動後消滅)`;
      extraInfo = `獲得時、相手にランダムなデバフスキルを1つ強制的に付与して消滅します。手持ちに残らないため、スキル没収の対象になりません。`;
    } else if (id === 'PHANTOM_VISION') {
      const rate = count * 20;
      if (isInactive && prereqName) {
        calcRateText = `Lv.${count} (⚠️無効化中)`;
        extraInfo = `【無効化中】前提スキル『${prereqName}』を所持していないため、再取得するまで効果は発動しません。(所持時の偽装率: ${rate}%)`;
      } else {
        calcRateText = `Lv.${count} (デバフ偽装率: +${rate}%)`;
        extraInfo = `幻覚本来の確率とは別に、相手のスキル選択肢に現れたデバフがランダムなバフに見える確率が各選択肢+${rate}%上昇します。(重複強化)`;
      }
    }

    groupedList.push({
      key: id,
      id,
      icon: template.icon,
      name: template.name,
      tag: isInactive ? `${template.tag} (無効)` : template.tag,
      color: isInactive ? 'border-red-900/60 bg-red-950/20 text-zinc-400' : 'border-amber-500/50 bg-amber-950/20 text-amber-200',
      level: count,
      calcRateText,
      description: template.description,
      extraInfo,
      isInactive,
    });
  });

  // Add Expelliarmus if charges exist
  if (currentCharges > 0) {
    groupedList.push({
      key: 'expelliarmus',
      id: 'EXPELLIARMUS',
      icon: '🪄',
      name: 'エクスペリアームズ！',
      tag: '呪文',
      color: 'border-purple-500/50 bg-purple-950/20 text-purple-200',
      calcRateText: `残り ${currentCharges} 回使用可能`,
      description: '好きなタイミングで武装解除呪文を唱え、相手のサイコロを上空へ吹き飛ばして再判定させます。',
    });
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="relative w-full max-w-xl bg-zinc-900 border border-zinc-700 rounded-2xl flex flex-col max-h-[88vh] shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 bg-black/50 border-b border-zinc-800 shrink-0">
          <div className="flex items-center gap-2">
            <span className="text-lg">📜</span>
            <h2 className="font-bold text-sm sm:text-base text-slate-100">
              所持スキル・効果一覧
            </h2>
          </div>
          <div className="flex items-center gap-2">
            {onOpenAllSkills && (
              <button
                onClick={() => {
                  onClose();
                  onOpenAllSkills();
                }}
                className="px-2.5 py-1 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 hover:text-white border border-zinc-700 text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer shadow-xs"
                title="全スキル図鑑・効果一覧を見る"
              >
                <BookOpen className="w-3.5 h-3.5 text-amber-400" />
                <span className="hidden sm:inline">全スキル図鑑</span>
              </button>
            )}
            <button
              onClick={onClose}
              className="p-1 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Player Tabs */}
        <div className="flex border-b border-zinc-800 bg-black/30 p-1.5 gap-1.5 shrink-0">
          <button
            onClick={() => setActiveTab('p1')}
            className={`flex-1 py-1.5 px-3 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-2 ${
              activeTab === 'p1'
                ? 'bg-red-600 text-white shadow-md'
                : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800/60'
            }`}
          >
            <span className="w-4 h-4 rounded bg-black/40 flex items-center justify-center text-[10px]">壱</span>
            <span>プレイヤー1</span>
            <span className="px-1.5 py-0.2 rounded bg-black/40 text-[10px] font-mono">
              {p1Skills.length}個
            </span>
          </button>

          <button
            onClick={() => setActiveTab('p2')}
            className={`flex-1 py-1.5 px-3 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-2 ${
              activeTab === 'p2'
                ? 'bg-blue-600 text-white shadow-md'
                : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800/60'
            }`}
          >
            <span className="w-4 h-4 rounded bg-black/40 flex items-center justify-center text-[10px]">弐</span>
            <span>プレイヤー2</span>
            <span className="px-1.5 py-0.2 rounded bg-black/40 text-[10px] font-mono">
              {p2Skills.length}個
            </span>
          </button>
        </div>

        {/* Player Status Overview */}
        <div className="px-4 py-2 bg-zinc-950/60 border-b border-zinc-800/80 flex items-center justify-between text-xs text-zinc-400 shrink-0">
          <div className="flex items-center gap-2 font-mono">
            <span>現在の勝数:</span>
            <span className={`font-bold ${isRed ? 'text-red-400' : 'text-blue-400'}`}>
              {currentWins} 勝
            </span>
            <span className="text-zinc-600">/ {targetWins}勝先取</span>
          </div>
          <div className="text-[11px] text-zinc-400">
            有効スキル: <span className="text-amber-300 font-bold font-mono">{groupedList.length}</span> 種
          </div>
        </div>

        {/* Skills Scrollable List */}
        <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
          {groupedList.length === 0 ? (
            <div className="py-12 px-4 text-center flex flex-col items-center justify-center gap-2">
              <span className="text-3xl opacity-40">🎲</span>
              <p className="text-sm font-bold text-zinc-400">所持スキルはありません</p>
              <p className="text-xs text-zinc-500 max-w-xs">
                ラウンド終了後のスキルドラフトで様々な能力・イカサマ・妨害スキルを獲得できます。
              </p>
              {onOpenAllSkills && (
                <button
                  onClick={() => {
                    onClose();
                    onOpenAllSkills();
                  }}
                  className="mt-3 px-3.5 py-1.5 rounded-lg bg-amber-400/15 hover:bg-amber-400/25 text-amber-300 border border-amber-400/40 text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer shadow-xs"
                >
                  <BookOpen className="w-3.5 h-3.5" />
                  <span>全スキル図鑑・一覧を見る</span>
                </button>
              )}
            </div>
          ) : (
            groupedList.map((skill) => (
              <div
                key={skill.key}
                className={`p-3 rounded-xl border transition-all flex flex-col gap-1.5 shadow-xs ${
                  skill.isInactive
                    ? 'bg-zinc-950/40 border-red-950/70 opacity-80'
                    : 'bg-zinc-950/70 border-zinc-800 hover:border-zinc-700'
                }`}
              >
                {/* Header row */}
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="text-lg">{skill.icon}</span>
                    <span className={`font-bold text-sm ${skill.isInactive ? 'text-zinc-400 line-through' : 'text-slate-100'}`}>
                      {skill.name}
                    </span>
                    <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold border ${
                      skill.isInactive
                        ? 'bg-red-950/80 text-red-400 border-red-800/80'
                        : 'bg-zinc-800 text-zinc-400 border-zinc-700/60'
                    }`}>
                      {skill.tag}
                    </span>
                  </div>

                  {/* Rate / Level Badge */}
                  {skill.calcRateText && (
                    <span className={`px-2 py-0.5 rounded-md font-mono font-bold text-xs ${
                      skill.isInactive
                        ? 'bg-red-950/80 border border-red-500/40 text-red-300'
                        : 'bg-amber-400/15 border border-amber-400/30 text-amber-300'
                    }`}>
                      {skill.calcRateText}
                    </span>
                  )}
                </div>

                {/* Description */}
                <p className="text-xs text-zinc-300 leading-relaxed pl-7">
                  {skill.description}
                </p>

                {/* Extra active calculation info if applicable */}
                {skill.extraInfo && (
                  <div className="ml-7 mt-0.5 px-2 py-1 rounded bg-black/40 border border-white/5 text-[11px] text-amber-200/90 flex items-start gap-1.5 font-mono">
                    <Info className="w-3.5 h-3.5 shrink-0 mt-0.5 text-amber-400" />
                    <span>{skill.extraInfo}</span>
                  </div>
                )}
              </div>
            ))
          )}
        </div>

        {/* Footer */}
        <div className="px-4 py-3 bg-black/60 border-t border-zinc-800 flex items-center justify-between shrink-0">
          {onOpenAllSkills ? (
            <button
              onClick={() => {
                onClose();
                onOpenAllSkills();
              }}
              className="text-xs text-amber-400 hover:text-amber-300 font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>全30種のスキル図鑑を見る →</span>
            </button>
          ) : (
            <div />
          )}
          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-white font-bold text-xs transition-colors cursor-pointer"
          >
            閉じる
          </button>
        </div>
      </div>
    </div>
  );
};
