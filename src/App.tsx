import React, { useState } from 'react';
import { PlayerState, HandResult, evaluateDice, judgeShowdown, ShowdownResult, isHifumiHand } from './types/game';
import {
  SkillInstance,
  SkillId,
  drawRandomSkillsForPlayer,
  ALL_SKILL_IDS,
  generateSkill,
  isSkillAvailableForPlayer,
  calculateExtraRolls,
  isSkillActive,
  getTofuExplosionChance,
  DEBUFF_SKILL_IDS,
} from './types/skills';
import { PlayerSection } from './components/PlayerSection';
import { SkillDraft } from './components/SkillDraft';
import { RuleModal } from './components/RuleModal';
import { SkillListModal } from './components/SkillListModal';
import { AllSkillsModal } from './components/AllSkillsModal';
import { soundManager } from './utils/audio';
import { Volume2, VolumeX, HelpCircle, ArrowRight, RotateCcw, Trophy, BookOpen, ScrollText } from 'lucide-react';

export default function App() {
  // Load initial state from localStorage if available to prevent skill reloading on page refresh
  const loadSavedState = () => {
    try {
      const saved = localStorage.getItem('chinchiro_v1_saved_match');
      if (saved) {
        return JSON.parse(saved);
      }
    } catch {
      // ignore
    }
    return null;
  };

  const savedData = loadSavedState();

  const [targetWins, setTargetWins] = useState<number>(() => {
    const savedWins = savedData?.targetWins;
    if (typeof savedWins === 'number' && savedWins >= 1 && savedWins <= 10) return savedWins;
    return 5;
  });
  const [roundNumber, setRoundNumber] = useState<number>(savedData?.roundNumber ?? 1);
  const [gameState, setGameState] = useState<'DRAFT' | 'BATTLE' | 'MATCH_OVER'>(savedData?.gameState ?? 'DRAFT');
  const [isRuleModalOpen, setIsRuleModalOpen] = useState<boolean>(false);
  const [isSkillModalOpen, setIsSkillModalOpen] = useState<boolean>(false);
  const [isAllSkillsModalOpen, setIsAllSkillsModalOpen] = useState<boolean>(false);
  const [skillModalInitialTab, setSkillModalInitialTab] = useState<'p1' | 'p2'>('p1');
  const [isResetConfirmOpen, setIsResetConfirmOpen] = useState<boolean>(false);
  const [isMuted, setIsMuted] = useState<boolean>(soundManager.getMuted());

  // Player 1 State
  const [p1State, setP1State] = useState<PlayerState>(
    savedData?.p1State ?? {
      id: 'p1',
      name: 'プレイヤー1',
      rollsRemaining: 3,
      rollCount: 0,
      maxRolls: 3,
      currentDice: null,
      currentHand: null,
      isLocked: false,
      isRolling: false,
      matchWins: 0,
      skills: [],
      expelliarmusCharges: 0,
      extraDraftChoices: 0,
      blindedIndices: [],
      shonbenIndices: [],
      selectedKeepIndices: [],
    }
  );

  // Player 2 State
  const [p2State, setP2State] = useState<PlayerState>(
    savedData?.p2State ?? {
      id: 'p2',
      name: 'プレイヤー2',
      rollsRemaining: 3,
      rollCount: 0,
      maxRolls: 3,
      currentDice: null,
      currentHand: null,
      isLocked: false,
      isRolling: false,
      matchWins: 0,
      skills: [],
      expelliarmusCharges: 0,
      extraDraftChoices: 0,
      blindedIndices: [],
      shonbenIndices: [],
      selectedKeepIndices: [],
    }
  );

  // 3D canvas triggers
  const [p1RollTrigger, setP1RollTrigger] = useState<number>(0);
  const [p2RollTrigger, setP2RollTrigger] = useState<number>(0);
  const [p1ObstacleTrigger, setP1ObstacleTrigger] = useState<number>(0);
  const [p2ObstacleTrigger, setP2ObstacleTrigger] = useState<number>(0);
  const [p1HomerunTrigger, setP1HomerunTrigger] = useState<number>(0);
  const [p2HomerunTrigger, setP2HomerunTrigger] = useState<number>(0);
  const [p1ExpelliarmusTrigger, setP1ExpelliarmusTrigger] = useState<number>(0);
  const [p2ExpelliarmusTrigger, setP2ExpelliarmusTrigger] = useState<number>(0);
  const [p1DestinyBondTrigger, setP1DestinyBondTrigger] = useState<number>(0);
  const [p2DestinyBondTrigger, setP2DestinyBondTrigger] = useState<number>(0);

  // Real-time canvas physics moving state (prevents advancing while dice bounce or re-evaluation is possible)
  const [p1DiceMoving, setP1DiceMoving] = useState<boolean>(false);
  const [p2DiceMoving, setP2DiceMoving] = useState<boolean>(false);
  const isAnyDiceMoving = p1State.isRolling || p2State.isRolling || p1DiceMoving || p2DiceMoving;

  // Fail-safe settling timeout after showdown: ensures user can always advance after 1.8 seconds even if canvas physics micro-vibrates
  const [showdownSettlePassed, setShowdownSettlePassed] = useState<boolean>(false);
  const isAdvanceBlocked = isAnyDiceMoving && !showdownSettlePassed;

  // Draft choices - strictly preserved across reloads!
  const [p1Choices, setP1Choices] = useState<SkillInstance[]>(
    () => savedData?.p1Choices ?? drawRandomSkillsForPlayer(3, savedData?.p1State?.skills ?? [])
  );
  const [p2Choices, setP2Choices] = useState<SkillInstance[]>(
    () => savedData?.p2Choices ?? drawRandomSkillsForPlayer(3, savedData?.p2State?.skills ?? [])
  );

  // Showdown result
  const [showdownResult, setShowdownResult] = useState<ShowdownResult | null>(savedData?.showdownResult ?? null);
  const [matchWinner, setMatchWinner] = useState<'p1' | 'p2' | null>(savedData?.matchWinner ?? null);
  const [draftNotice, setDraftNotice] = useState<string | null>(null);
  const [roundAwardedWins, setRoundAwardedWins] = useState<{ p1: number; p2: number }>({ p1: 0, p2: 0 });

  // Settle timer: 1.8s after showdown, always unblock Next Round even if micro-vibrations occur
  React.useEffect(() => {
    if (showdownResult && gameState === 'BATTLE') {
      const timer = setTimeout(() => {
        setShowdownSettlePassed(true);
      }, 1800);
      return () => clearTimeout(timer);
    } else {
      setShowdownSettlePassed(false);
    }
  }, [showdownResult, gameState]);

  // Save state to localStorage whenever meaningful state changes
  React.useEffect(() => {
    try {
      const stateToSave = {
        targetWins,
        roundNumber,
        gameState,
        p1State,
        p2State,
        p1Choices,
        p2Choices,
        showdownResult,
        matchWinner,
      };
      localStorage.setItem('chinchiro_v1_saved_match', JSON.stringify(stateToSave));
    } catch {
      // ignore
    }
  }, [targetWins, roundNumber, gameState, p1State, p2State, p1Choices, p2Choices, showdownResult, matchWinner]);

  const handleToggleSound = () => {
    const muted = soundManager.toggleMute();
    setIsMuted(muted);
  };

  // --- Draft Completion Handler ---
  const handleDraftComplete = (p1Picked: SkillInstance, p2Picked: SkillInstance) => {
    // 1. Check 「幻覚剤」 (reveals true identity if disguised)
    const actualP1Picked = p1Picked.disguisedAs ? generateSkill(p1Picked.id) : p1Picked;
    const actualP2Picked = p2Picked.disguisedAs ? generateSkill(p2Picked.id) : p2Picked;

    let p1Skills = [...p1State.skills];
    let p2Skills = [...p2State.skills];
    let p1Wins = p1State.matchWins;
    let p2Wins = p2State.matchWins;

    let p1CoolStyle = p1State.coolDiceStyle ?? -1;
    let p2CoolStyle = p2State.coolDiceStyle ?? -1;
    let p1HasCool = p1State.hasCoolDice || false;
    let p2HasCool = p2State.hasCoolDice || false;

    let p1LimitedStyle = p1State.limitedDiceStyle ?? -1;
    let p2LimitedStyle = p2State.limitedDiceStyle ?? -1;
    let p1HasLimited = p1State.hasLimitedDice || false;
    let p2HasLimited = p2State.hasLimitedDice || false;

    let p1ExpelliarmusGained = 0;
    let p2ExpelliarmusGained = 0;
    let p1ExtraChoicesGained = 0;
    let p2ExtraChoicesGained = 0;

    const notices: string[] = [];

    const debuffPool: SkillId[] = ['BOUHATSU', 'RANBOU', 'MOUMOKU', 'SILENT_DICE', 'FEVER'];
    const coolStyleNames = ['漆黒ゴールド', '電脳ネオン', '竜血紅'];
    const limitedAuraNames = ['神聖黄金オーラ', '深淵暗黒オーラ', '虹光プリズムオーラ'];

    const p1Queue: SkillInstance[] = [actualP1Picked];
    const p2Queue: SkillInstance[] = [actualP2Picked];

    // Check 「拾得物横領罪」 (15% per copy to steal opponent's chosen skill, doubled from 7.5%)
    // 大怪盗 (PHANTOM_THIEF): 拾得物横領罪で盗むスキルにデバフが含まれなくなる
    const p1EmbezzleCount = p1Skills.filter((s) => s.id === 'EMBEZZLEMENT').length;
    const p2EmbezzleCount = p2Skills.filter((s) => s.id === 'EMBEZZLEMENT').length;
    const p1HasPhantom = isSkillActive('PHANTOM_THIEF', p1Skills);
    const p2HasPhantom = isSkillActive('PHANTOM_THIEF', p2Skills);

    if (p1EmbezzleCount > 0 && Math.random() < p1EmbezzleCount * 0.15) {
      const isOppDebuff = DEBUFF_SKILL_IDS.includes(actualP2Picked.id);
      if (p1HasPhantom && isOppDebuff) {
        notices.push(`🕵️ P1【大怪盗】発動！相手の『${actualP2Picked.name}』はデバフのため横領を見送った！`);
      } else {
        p1Queue.push(generateSkill(actualP2Picked.id));
        notices.push(`🕵️ P1【拾得物横領罪】発動！相手の『${actualP2Picked.name}』を横領し自分のものにした！`);
      }
    }

    if (p2EmbezzleCount > 0 && Math.random() < p2EmbezzleCount * 0.15) {
      const isOppDebuff = DEBUFF_SKILL_IDS.includes(actualP1Picked.id);
      if (p2HasPhantom && isOppDebuff) {
        notices.push(`🕵️ P2【大怪盗】発動！相手の『${actualP1Picked.name}』はデバフのため横領を見送った！`);
      } else {
        p2Queue.push(generateSkill(actualP1Picked.id));
        notices.push(`🕵️ P2【拾得物横領罪】発動！相手の『${actualP1Picked.name}』を横領し自分のものにした！`);
      }
    }

    // Process all skills gained by P1
    const processP1Skill = (skill: SkillInstance) => {
      // 純粋な悪意: 獲得時即座に相手にランダムなデバフを付与し、自身は手持ちに残らず消滅する
      if (skill.id === 'PURE_MALICE') {
        const randDebuffId = debuffPool[Math.floor(Math.random() * debuffPool.length)];
        const debuffSkill = generateSkill(randDebuffId);
        p2Skills.push(debuffSkill);
        notices.push(`😈 P1「純粋な悪意」発動！相手にデバフ『${debuffSkill.name}』を押し付けた！(使い切り消滅)`);
        return;
      }

      // 何かs: 獲得時即座にランダムなスキルを1~3個獲得し、自身は手持ちに残らず消滅する
      if (skill.id === 'NANIKAS') {
        const count = Math.floor(Math.random() * 3) + 1;
        // Strictly exclude NANIKAS from drawing pool!
        const eligible = ALL_SKILL_IDS.filter(
          (id) => id !== 'NANIKAS' && isSkillAvailableForPlayer(id, p1Skills)
        );
        const drawnIds = [...eligible].sort(() => Math.random() - 0.5).slice(0, count);
        const drawn = drawnIds.map((id) => generateSkill(id));
        notices.push(`🎁 P1「何かs」発動！${count}個のスキル（${drawn.map((s) => s.name).join('・')}）を獲得！(使い切り消滅)`);
        drawn.forEach((s) => processP1Skill(s));
        return;
      }

      p1Skills.push(skill);

      if (skill.id === 'EXPELLIARMUS') {
        p1ExpelliarmusGained += 1;
      }
      if (skill.id === 'STRATEGIC_CHOICE') {
        p1ExtraChoicesGained += 1;
      }
      if (skill.id === 'COOL_DICE') {
        p1HasCool = true;
        const availableCoolStyles = [0, 1, 2].filter((s) => s !== p1CoolStyle);
        p1CoolStyle = availableCoolStyles[Math.floor(Math.random() * availableCoolStyles.length)];
        // Confiscate 1 random skill from inventory other than COOL_DICE, PURE_MALICE, and NANIKAS
        const availableToLose = p1Skills.filter((s) => s.id !== 'COOL_DICE' && s.id !== 'PURE_MALICE' && s.id !== 'NANIKAS');
        if (availableToLose.length > 0) {
          const lostIdx = Math.floor(Math.random() * availableToLose.length);
          const lostSkill = availableToLose[lostIdx];
          const realIdx = p1Skills.indexOf(lostSkill);
          if (realIdx !== -1) p1Skills.splice(realIdx, 1);
          notices.push(`✨ P1「かっこいいサイコロ」獲得！デザインが【${coolStyleNames[p1CoolStyle]}】に変化！代償としてスキル『${lostSkill.name}』を没収された！`);
        } else {
          notices.push(`✨ P1「かっこいいサイコロ」獲得！デザインが【${coolStyleNames[p1CoolStyle]}】に変化！`);
        }
      }
      if (skill.id === 'LIMITED_DICE') {
        p1HasLimited = true;
        const availableLimitedStyles = [0, 1, 2].filter((s) => s !== p1LimitedStyle);
        p1LimitedStyle = availableLimitedStyles[Math.floor(Math.random() * availableLimitedStyles.length)];
        // Inflict 1 random debuff from pool
        const randDebuffId = debuffPool[Math.floor(Math.random() * debuffPool.length)];
        const debuffSkill = generateSkill(randDebuffId);
        p1Skills.push(debuffSkill);
        notices.push(`💎 P1「限定サイコロ」獲得！オーラが【${limitedAuraNames[p1LimitedStyle]}】に変化！代償としてデバフ『${debuffSkill.name}』を自身に付与された！`);
      }
      if (skill.id === 'DIRTY_TRICK') {
        if (p2Wins > p1Wins) {
          p2Wins = Math.max(0, p2Wins - 1);
          notices.push(`🔪 P1「完全に卑怯」発動！相手の勝利数を1減らし【${p2Wins}勝】にした！`);
        }
      }
      if (skill.id === 'SHREDDER') {
        const targetable = p2Skills.filter((s) => s.id !== 'PURE_MALICE' && s.id !== 'NANIKAS');
        if (Math.random() < 0.5 && targetable.length > 0) {
          const delIdx = Math.floor(Math.random() * targetable.length);
          const shredded = targetable[delIdx];
          const realIdx = p2Skills.indexOf(shredded);
          if (realIdx !== -1) p2Skills.splice(realIdx, 1);
          notices.push(`✂️ P1「シュレッダー」発動！相手のスキル『${shredded.name}』を削除！`);
        } else {
          notices.push(`✂️ P1「シュレッダー」不発 (50%失敗)`);
        }
      }
    };

    while (p1Queue.length > 0) {
      const s = p1Queue.shift()!;
      processP1Skill(s);
    }

    // Process all skills gained by P2
    const processP2Skill = (skill: SkillInstance) => {
      // 純粋な悪意: 獲得時即座に相手にランダムなデバフを付与し、自身は手持ちに残らず消滅する
      if (skill.id === 'PURE_MALICE') {
        const randDebuffId = debuffPool[Math.floor(Math.random() * debuffPool.length)];
        const debuffSkill = generateSkill(randDebuffId);
        p1Skills.push(debuffSkill);
        notices.push(`😈 P2「純粋な悪意」発動！相手にデバフ『${debuffSkill.name}』を押し付けた！(使い切り消滅)`);
        return;
      }

      // 何かs: 獲得時即座にランダムなスキルを1~3個獲得し、自身は手持ちに残らず消滅する
      if (skill.id === 'NANIKAS') {
        const count = Math.floor(Math.random() * 3) + 1;
        // Strictly exclude NANIKAS from drawing pool!
        const eligible = ALL_SKILL_IDS.filter(
          (id) => id !== 'NANIKAS' && isSkillAvailableForPlayer(id, p2Skills)
        );
        const drawnIds = [...eligible].sort(() => Math.random() - 0.5).slice(0, count);
        const drawn = drawnIds.map((id) => generateSkill(id));
        notices.push(`🎁 P2「何かs」発動！${count}個のスキル（${drawn.map((s) => s.name).join('・')}）を獲得！(使い切り消滅)`);
        drawn.forEach((s) => processP2Skill(s));
        return;
      }

      p2Skills.push(skill);

      if (skill.id === 'EXPELLIARMUS') {
        p2ExpelliarmusGained += 1;
      }
      if (skill.id === 'STRATEGIC_CHOICE') {
        p2ExtraChoicesGained += 1;
      }
      if (skill.id === 'COOL_DICE') {
        p2HasCool = true;
        const availableCoolStyles = [0, 1, 2].filter((s) => s !== p2CoolStyle);
        p2CoolStyle = availableCoolStyles[Math.floor(Math.random() * availableCoolStyles.length)];
        // Confiscate 1 random skill from inventory other than COOL_DICE, PURE_MALICE, and NANIKAS
        const availableToLose = p2Skills.filter((s) => s.id !== 'COOL_DICE' && s.id !== 'PURE_MALICE' && s.id !== 'NANIKAS');
        if (availableToLose.length > 0) {
          const lostIdx = Math.floor(Math.random() * availableToLose.length);
          const lostSkill = availableToLose[lostIdx];
          const realIdx = p2Skills.indexOf(lostSkill);
          if (realIdx !== -1) p2Skills.splice(realIdx, 1);
          notices.push(`✨ P2「かっこいいサイコロ」獲得！デザインが【${coolStyleNames[p2CoolStyle]}】に変化！代償としてスキル『${lostSkill.name}』を没収された！`);
        } else {
          notices.push(`✨ P2「かっこいいサイコロ」獲得！デザインが【${coolStyleNames[p2CoolStyle]}】に変化！`);
        }
      }
      if (skill.id === 'LIMITED_DICE') {
        p2HasLimited = true;
        const availableLimitedStyles = [0, 1, 2].filter((s) => s !== p2LimitedStyle);
        p2LimitedStyle = availableLimitedStyles[Math.floor(Math.random() * availableLimitedStyles.length)];
        // Inflict 1 random debuff from pool
        const randDebuffId = debuffPool[Math.floor(Math.random() * debuffPool.length)];
        const debuffSkill = generateSkill(randDebuffId);
        p2Skills.push(debuffSkill);
        notices.push(`💎 P2「限定サイコロ」獲得！オーラが【${limitedAuraNames[p2LimitedStyle]}】に変化！代償としてデバフ『${debuffSkill.name}』を自身に付与された！`);
      }
      if (skill.id === 'DIRTY_TRICK') {
        if (p1Wins > p2Wins) {
          p1Wins = Math.max(0, p1Wins - 1);
          notices.push(`🔪 P2「完全に卑怯」発動！相手の勝利数を1減らし【${p1Wins}勝】にした！`);
        }
      }
      if (skill.id === 'SHREDDER') {
        const targetable = p1Skills.filter((s) => s.id !== 'PURE_MALICE' && s.id !== 'NANIKAS');
        if (Math.random() < 0.5 && targetable.length > 0) {
          const delIdx = Math.floor(Math.random() * targetable.length);
          const shredded = targetable[delIdx];
          const realIdx = p1Skills.indexOf(shredded);
          if (realIdx !== -1) p1Skills.splice(realIdx, 1);
          notices.push(`✂️ P2「シュレッダー」発動！相手のスキル『${shredded.name}』を削除！`);
        } else {
          notices.push(`✂️ P2「シュレッダー」不発 (50%失敗)`);
        }
      }
    };

    while (p2Queue.length > 0) {
      const s = p2Queue.shift()!;
      processP2Skill(s);
    }

    // Clear triggers
    setP1ObstacleTrigger(0);
    setP2ObstacleTrigger(0);
    setP1HomerunTrigger(0);
    setP2HomerunTrigger(0);

    // 盲目 (MOUMOKU): ラウンド開始時、+5%で全てのサイコロが真っ黒になり出目が見えなくなる
    const p1MoumokuLevel = p1Skills.filter((s) => s.id === 'MOUMOKU').length;
    const p2MoumokuLevel = p2Skills.filter((s) => s.id === 'MOUMOKU').length;
    const p1IsMoumoku = p1MoumokuLevel > 0 && Math.random() < p1MoumokuLevel * 0.05;
    const p2IsMoumoku = p2MoumokuLevel > 0 && Math.random() < p2MoumokuLevel * 0.05;

    if (p1IsMoumoku) {
      notices.push(`🕶️ P1【盲目】発動！全てのサイコロが真っ黒になり出目が見えなくなった！(確率: ${p1MoumokuLevel * 5}%)`);
    }
    if (p2IsMoumoku) {
      notices.push(`🕶️ P2【盲目】発動！全てのサイコロが真っ黒になり出目が見えなくなった！(確率: ${p2MoumokuLevel * 5}%)`);
    }

    if (notices.length > 0) {
      setDraftNotice(notices.join('\n'));
      soundManager.playSpecialFanfare(2.0);
    } else {
      setDraftNotice(null);
    }

    // Calculate round parameters for battle
    // VIP特典: 15%で+1。100%毎に確定+1、余剰確率でさらに+1判定
    const p1VipLevel = p1Skills.filter((s) => s.id === 'VIP_PRIVILEGE').length;
    const p2VipLevel = p2Skills.filter((s) => s.id === 'VIP_PRIVILEGE').length;
    let p1MaxRolls = 3 + calculateExtraRolls(p1VipLevel, 15);
    let p2MaxRolls = 3 + calculateExtraRolls(p2VipLevel, 15);

    // チャンスブレイカー: 15%で相手の振り直し回数-1。100%毎に確定-1、余剰確率でさらに-1判定 (最低1回)
    const p1BreakerLevel = p1Skills.filter((s) => s.id === 'CHANCE_BREAKER').length;
    const p2BreakerLevel = p2Skills.filter((s) => s.id === 'CHANCE_BREAKER').length;
    const p2RollReduction = calculateExtraRolls(p1BreakerLevel, 15);
    const p1RollReduction = calculateExtraRolls(p2BreakerLevel, 15);
    p2MaxRolls = Math.max(1, p2MaxRolls - p2RollReduction);
    p1MaxRolls = Math.max(1, p1MaxRolls - p1RollReduction);

    // フィーバー (FEVER): 相手はこのラウンドで振り直せる回数2倍
    const p1FeverCount = p1Skills.filter((s) => s.id === 'FEVER').length;
    const p2FeverCount = p2Skills.filter((s) => s.id === 'FEVER').length;
    if (p1FeverCount > 0) {
      p2MaxRolls *= Math.pow(2, p1FeverCount);
    }
    if (p2FeverCount > 0) {
      p1MaxRolls *= Math.pow(2, p2FeverCount);
    }

    // 多くのサイコロ、多くの可能性: +10% per copy to roll 4 dice
    const p1MoreDice = Math.random() < p1Skills.filter((s) => s.id === 'MORE_DICE').length * 0.1;
    const p2MoreDice = Math.random() < p2Skills.filter((s) => s.id === 'MORE_DICE').length * 0.1;
    const p1DiceTotal = p1MoreDice ? 4 : 3;
    const p2DiceTotal = p2MoreDice ? 4 : 3;

    // Update Player States
    setP1State((prev) => ({
      ...prev,
      skills: p1Skills,
      matchWins: p1Wins,
      maxRolls: p1MaxRolls,
      rollsRemaining: p1MaxRolls,
      rollCount: 0,
      currentDice: null,
      currentHand: null,
      isLocked: false,
      isRolling: false,
      hasCoolDice: p1HasCool,
      coolDiceStyle: p1CoolStyle >= 0 ? p1CoolStyle : 0,
      hasLimitedDice: p1HasLimited,
      limitedDiceStyle: p1LimitedStyle >= 0 ? p1LimitedStyle : 0,
      homerunBallCount: 0,
      expelliarmusCharges: prev.expelliarmusCharges + p1ExpelliarmusGained,
      extraDraftChoices: prev.extraDraftChoices + p1ExtraChoicesGained,
      blindedIndices: p1IsMoumoku ? [0, 1, 2, 3, 4, 5] : [],
      shonbenIndices: [],
      selectedKeepIndices: [],
      roundDiceCount: p1DiceTotal,
      isDestinyBondVictim: false,
    }));

    setP2State((prev) => ({
      ...prev,
      skills: p2Skills,
      matchWins: p2Wins,
      maxRolls: p2MaxRolls,
      rollsRemaining: p2MaxRolls,
      rollCount: 0,
      currentDice: null,
      currentHand: null,
      isLocked: false,
      isRolling: false,
      hasCoolDice: p2HasCool,
      coolDiceStyle: p2CoolStyle >= 0 ? p2CoolStyle : 0,
      hasLimitedDice: p2HasLimited,
      limitedDiceStyle: p2LimitedStyle >= 0 ? p2LimitedStyle : 0,
      homerunBallCount: 0,
      expelliarmusCharges: prev.expelliarmusCharges + p2ExpelliarmusGained,
      extraDraftChoices: prev.extraDraftChoices + p2ExtraChoicesGained,
      blindedIndices: p2IsMoumoku ? [0, 1, 2, 3, 4, 5] : [],
      shonbenIndices: [],
      selectedKeepIndices: [],
      roundDiceCount: p2DiceTotal,
      isDestinyBondVictim: false,
    }));

    setP1DestinyBondTrigger(0);
    setP2DestinyBondTrigger(0);
    setShowdownResult(null);
    setRoundAwardedWins({ p1: 0, p2: 0 });
    setGameState('BATTLE');
  };

  // --- Roll Handlers ---
  const handleP1Roll = (keepIndices?: number[]) => {
    if (p1State.rollsRemaining <= 0 || p1State.isRolling || p1State.isLocked || showdownResult !== null) return;

    // Check 「多くのサイコロ、多くの可能性。」 (+10% per copy to roll 4 dice when rolling)
    let p1DiceTotal = 3;
    const isKeepingDice = Boolean(keepIndices && keepIndices.length > 0 && keepIndices.length < (p1State.roundDiceCount || 3));
    if (isKeepingDice) {
      p1DiceTotal = p1State.roundDiceCount || (p1State.currentDice ? p1State.currentDice.length : 3);
    } else {
      const moreDiceCount = p1State.skills.filter((s) => s.id === 'MORE_DICE').length;
      const moreDiceChance = moreDiceCount * 0.1;
      const alreadyFour = (p1State.roundDiceCount || 3) >= 4;
      const procsMoreDice = alreadyFour || (moreDiceCount > 0 && Math.random() < moreDiceChance);
      p1DiceTotal = procsMoreDice ? Math.max(4, p1State.roundDiceCount || 4) : 3;
    }

    // Homerun (opponent HOMERUN: 2.5% per copy) + 乱暴 (RANBOU: self shonben +5% per copy)
    const p2HomerunLevel = p2State.skills.filter((s) => s.id === 'HOMERUN').length;
    const p1RanbouLevel = p1State.skills.filter((s) => s.id === 'RANBOU').length;
    const homerunChance = p2HomerunLevel * 0.025 + p1RanbouLevel * 0.05;

    // Blinding (opponent BLINDING: 5% per copy)
    const p2BlindLevel = p2State.skills.filter((s) => s.id === 'BLINDING').length;
    const blindChance = p2BlindLevel * 0.05;

    const newShonben: number[] = [];
    const newBlinded: number[] = [];

    // Keep existing blindness from 盲目 (MOUMOKU) or previous rolls
    const existingBlinded = p1State.blindedIndices || [];

    for (let i = 0; i < p1DiceTotal; i++) {
      if (isKeepingDice && keepIndices!.includes(i)) {
        // Kept dice are chosen by the player: NEVER shonben!
        if (existingBlinded.includes(i)) newBlinded.push(i);
      } else {
        // Rolled die: newly tested!
        if (Math.random() < homerunChance) newShonben.push(i);
        if (existingBlinded.includes(i) || Math.random() < blindChance) newBlinded.push(i);
      }
    }

    setP1State((prev) => ({
      ...prev,
      isRolling: true,
      rollsRemaining: prev.rollsRemaining - 1,
      rollCount: prev.rollCount + 1,
      currentHand: null,
      currentDice: isKeepingDice ? prev.currentDice : null,
      shonbenIndices: newShonben,
      blindedIndices: newBlinded,
      selectedKeepIndices: keepIndices || [],
      roundDiceCount: p1DiceTotal,
    }));
    setP1RollTrigger((c) => c + 1);
  };

  const handleP1RollComplete = (dice: number[]) => {
    // Check nullified hands from 天はサイコロの上に... and 沈黙のサイコロ (SILENT_DICE)
    const nullified = [
      ...p1State.skills.filter((s) => s.id === 'NO_DICE_ABOVE' && s.selfNullifyHand).map((s) => s.selfNullifyHand!),
      ...p2State.skills.filter((s) => s.id === 'NO_DICE_ABOVE' && s.oppNullifyHand).map((s) => s.oppNullifyHand!),
      ...p1State.skills.filter((s) => s.id === 'SILENT_DICE' && s.selfNullifyHand).map((s) => s.selfNullifyHand!),
    ];

    // Ensure kept dice are NEVER counted in shonben
    const effectiveShonben = p1State.shonbenIndices.filter(
      (idx) => !p1State.selectedKeepIndices.includes(idx)
    );

    const hand = evaluateDice(dice, effectiveShonben, nullified);

    // ホームランボール (HOMERUN_BALL): 相手がションベンをした時、追加で相手の方から落ちてくる
    if (effectiveShonben.length > 0 && isSkillActive('HOMERUN_BALL', p2State.skills)) {
      const flyCount = effectiveShonben.length;
      setP2HomerunTrigger((c) => c + flyCount);
      setDraftNotice(`⚾ P2【ホームランボール】発動！相手がションベンしたサイコロ(${flyCount}個)が追加で飛んできた！`);
    }

    // お邪魔立方体: 初期50%、重複毎に+10%
    const obstacleCount = p1State.skills.filter((s) => s.id === 'OBSTACLE_CUBE').length;
    const isNoHand = hand.category === 'MENASHI' || hand.category === 'SHONBEN' || hand.name.includes('目なし');
    if (isNoHand && obstacleCount > 0) {
      const dropChance = 0.5 + (obstacleCount - 1) * 0.1;
      if (Math.random() < dropChance) {
        setP2ObstacleTrigger((c) => c + 1);
        setDraftNotice('🧊 P1【お邪魔立方体】発動！相手の陣地へ邪魔な立方体を投下！');
      }
    }

    // Check 暴発 (BOUHATSU): 自分の役が出て確定した時に+5%で勝手にサイコロが吹っ飛んで再判定される
    // Only applies if a hand actually appeared (not MENASHI / SHONBEN) and player would auto-lock
    const p1BouhatsuLevel = p1State.skills.filter((s) => s.id === 'BOUHATSU').length;
    const bouhatsuChance = p1BouhatsuLevel * 0.05;
    const hasHandScore = hand.category !== 'MENASHI' && hand.category !== 'SHONBEN';
    const shouldAutoLock = p1State.rollsRemaining <= 0;

    if (shouldAutoLock && hasHandScore && p1BouhatsuLevel > 0 && Math.random() < bouhatsuChance) {
      // 暴発 procs! Blast dice upwards and force re-roll without consuming additional roll
      soundManager.playTaikoBoom(1.0, 0.5);
      setDraftNotice('💥 P1【暴発】発動！役が出た瞬間にサイコロが勝手に吹っ飛んだ！');
      setP1ExpelliarmusTrigger((c) => c + 1);
      setP1State((prev) => ({
        ...prev,
        isRolling: true,
        currentHand: null,
      }));
      return;
    }

    setP1State((prev) => {
      const isNowLocked = prev.isLocked || shouldAutoLock;
      const updated = {
        ...prev,
        isRolling: false,
        currentDice: dice,
        currentHand: hand,
        isLocked: isNowLocked,
      };

      if (isNowLocked) {
        // If P1 confirmed with Hifumi, check Destiny Bond!
        const p1DestinyCount = prev.skills.filter((s) => s.id === 'DESTINY_BOND').length;
        if (isHifumiHand(hand) && p1DestinyCount > 0 && Math.random() < Math.min(1.0, p1DestinyCount * 0.3)) {
          setP2State((p2Prev) => ({
            ...p2Prev,
            isDestinyBondVictim: true,
            currentDice: p2Prev.currentDice ? [1, 2, 3] : null,
            currentHand: p2Prev.currentHand
              ? {
                  category: 'HIFUMI',
                  name: 'ヒフミ (道連れ)',
                  subTitle: '相手のみちづれで強制変化',
                  dice: [1, 2, 3],
                  pointDie: 0,
                  rankScore: -1000,
                  badgeColor: 'bg-zinc-800 text-red-400 border border-red-500/40',
                  isSpecial: true,
                }
              : null,
          }));
          setP2DestinyBondTrigger((c) => c + 1);
        }

        // If P1 was cursed by Destiny Bond, trigger hop when locked in
        if (prev.isDestinyBondVictim) {
          setP1DestinyBondTrigger((c) => c + 1);
        }

        if (p2State.isLocked && p2State.currentHand) {
          resolveShowdown(hand, p2State.currentHand, showdownResult !== null);
        }
      }

      return updated;
    });
  };

  const handleP1LockIn = () => {
    if (!p1State.currentHand || p1State.isLocked || showdownResult !== null) return;

    // Check 暴発 (BOUHATSU) when manually locking in
    const p1BouhatsuLevel = p1State.skills.filter((s) => s.id === 'BOUHATSU').length;
    const bouhatsuChance = p1BouhatsuLevel * 0.05;
    const hasHandScore = p1State.currentHand.category !== 'MENASHI' && p1State.currentHand.category !== 'SHONBEN';
    if (hasHandScore && p1BouhatsuLevel > 0 && Math.random() < bouhatsuChance) {
      soundManager.playTaikoBoom(1.0, 0.5);
      setDraftNotice('💥 P1【暴発】発動！役を確定した瞬間にサイコロが勝手に吹っ飛んだ！');
      setP1ExpelliarmusTrigger((c) => c + 1);
      setP1State((prev) => ({
        ...prev,
        isRolling: true,
        currentHand: null,
      }));
      return;
    }

    // Check Destiny Bond when locking in with Hifumi
    const p1DestinyCount = p1State.skills.filter((s) => s.id === 'DESTINY_BOND').length;
    if (isHifumiHand(p1State.currentHand) && p1DestinyCount > 0 && Math.random() < Math.min(1.0, p1DestinyCount * 0.3)) {
      setP2State((p2Prev) => ({
        ...p2Prev,
        isDestinyBondVictim: true,
        currentDice: p2Prev.currentDice ? [1, 2, 3] : null,
        currentHand: p2Prev.currentHand
          ? {
              category: 'HIFUMI',
              name: 'ヒフミ (道連れ)',
              subTitle: '相手のみちづれで強制変化',
              dice: [1, 2, 3],
              pointDie: 0,
              rankScore: -1000,
              badgeColor: 'bg-zinc-800 text-red-400 border border-red-500/40',
              isSpecial: true,
            }
          : null,
      }));
      setP2DestinyBondTrigger((c) => c + 1);
    }

    // If P1 was cursed by Destiny Bond, trigger hop on lock in
    if (p1State.isDestinyBondVictim) {
      setP1DestinyBondTrigger((c) => c + 1);
    }

    setP1State((prev) => ({
      ...prev,
      isLocked: true,
    }));

    if (p2State.isLocked && p2State.currentHand) {
      resolveShowdown(p1State.currentHand, p2State.currentHand);
    }
  };

  const handleP2Roll = (keepIndices?: number[]) => {
    if (p2State.rollsRemaining <= 0 || p2State.isRolling || p2State.isLocked || showdownResult !== null) return;

    // Check 「多くのサイコロ、多くの可能性。」 (+10% per copy to roll 4 dice when rolling)
    let p2DiceTotal = 3;
    const isKeepingDice = Boolean(keepIndices && keepIndices.length > 0 && keepIndices.length < (p2State.roundDiceCount || 3));
    if (isKeepingDice) {
      p2DiceTotal = p2State.roundDiceCount || (p2State.currentDice ? p2State.currentDice.length : 3);
    } else {
      const moreDiceCount = p2State.skills.filter((s) => s.id === 'MORE_DICE').length;
      const moreDiceChance = moreDiceCount * 0.1;
      const alreadyFour = (p2State.roundDiceCount || 3) >= 4;
      const procsMoreDice = alreadyFour || (moreDiceCount > 0 && Math.random() < moreDiceChance);
      p2DiceTotal = procsMoreDice ? Math.max(4, p2State.roundDiceCount || 4) : 3;
    }

    // Homerun (opponent HOMERUN: 2.5% per copy) + 乱暴 (RANBOU: self shonben +5% per copy)
    const p1HomerunLevel = p1State.skills.filter((s) => s.id === 'HOMERUN').length;
    const p2RanbouLevel = p2State.skills.filter((s) => s.id === 'RANBOU').length;
    const homerunChance = p1HomerunLevel * 0.025 + p2RanbouLevel * 0.05;

    // Blinding (opponent BLINDING: 5% per copy)
    const p1BlindLevel = p1State.skills.filter((s) => s.id === 'BLINDING').length;
    const blindChance = p1BlindLevel * 0.05;

    const newShonben: number[] = [];
    const newBlinded: number[] = [];
    const existingBlinded = p2State.blindedIndices || [];

    for (let i = 0; i < p2DiceTotal; i++) {
      if (isKeepingDice && keepIndices!.includes(i)) {
        // Kept dice are chosen by the player: NEVER shonben!
        if (existingBlinded.includes(i)) newBlinded.push(i);
      } else {
        // Rolled die: newly tested!
        if (Math.random() < homerunChance) newShonben.push(i);
        if (existingBlinded.includes(i) || Math.random() < blindChance) newBlinded.push(i);
      }
    }

    setP2State((prev) => ({
      ...prev,
      isRolling: true,
      rollsRemaining: prev.rollsRemaining - 1,
      rollCount: prev.rollCount + 1,
      currentHand: null,
      currentDice: isKeepingDice ? prev.currentDice : null,
      shonbenIndices: newShonben,
      blindedIndices: newBlinded,
      selectedKeepIndices: keepIndices || [],
      roundDiceCount: p2DiceTotal,
    }));
    setP2RollTrigger((c) => c + 1);
  };

  const handleP2RollComplete = (dice: number[]) => {
    // Check nullified hands from 天はサイコロの上に... and 沈黙のサイコロ (SILENT_DICE)
    const nullified = [
      ...p2State.skills.filter((s) => s.id === 'NO_DICE_ABOVE' && s.selfNullifyHand).map((s) => s.selfNullifyHand!),
      ...p1State.skills.filter((s) => s.id === 'NO_DICE_ABOVE' && s.oppNullifyHand).map((s) => s.oppNullifyHand!),
      ...p2State.skills.filter((s) => s.id === 'SILENT_DICE' && s.selfNullifyHand).map((s) => s.selfNullifyHand!),
    ];

    // Ensure kept dice are NEVER counted in shonben
    const effectiveShonben = p2State.shonbenIndices.filter(
      (idx) => !p2State.selectedKeepIndices.includes(idx)
    );

    const hand = evaluateDice(dice, effectiveShonben, nullified);

    // ホームランボール (HOMERUN_BALL): 相手がションベンをした時、追加で相手の方から落ちてくる
    if (effectiveShonben.length > 0 && isSkillActive('HOMERUN_BALL', p1State.skills)) {
      const flyCount = effectiveShonben.length;
      setP1HomerunTrigger((c) => c + flyCount);
      setDraftNotice(`⚾ P1【ホームランボール】発動！相手がションベンしたサイコロ(${flyCount}個)が追加で飛んできた！`);
    }

    // お邪魔立方体: 初期50%、重複毎に+10%
    const obstacleCount = p2State.skills.filter((s) => s.id === 'OBSTACLE_CUBE').length;
    const isNoHand = hand.category === 'MENASHI' || hand.category === 'SHONBEN' || hand.name.includes('目なし');
    if (isNoHand && obstacleCount > 0) {
      const dropChance = 0.5 + (obstacleCount - 1) * 0.1;
      if (Math.random() < dropChance) {
        setP1ObstacleTrigger((c) => c + 1);
        setDraftNotice('🧊 P2【お邪魔立方体】発動！相手の陣地へ邪魔な立方体を投下！');
      }
    }

    // Check 暴発 (BOUHATSU)
    const p2BouhatsuLevel = p2State.skills.filter((s) => s.id === 'BOUHATSU').length;
    const bouhatsuChance = p2BouhatsuLevel * 0.05;
    const hasHandScore = hand.category !== 'MENASHI' && hand.category !== 'SHONBEN';
    const shouldAutoLock = p2State.rollsRemaining <= 0;

    if (shouldAutoLock && hasHandScore && p2BouhatsuLevel > 0 && Math.random() < bouhatsuChance) {
      soundManager.playTaikoBoom(1.0, 0.5);
      setDraftNotice('💥 P2【暴発】発動！役が出た瞬間にサイコロが勝手に吹っ飛んだ！');
      setP2ExpelliarmusTrigger((c) => c + 1);
      setP2State((prev) => ({
        ...prev,
        isRolling: true,
        currentHand: null,
      }));
      return;
    }

    setP2State((prev) => {
      const isNowLocked = prev.isLocked || shouldAutoLock;
      const updated = {
        ...prev,
        isRolling: false,
        currentDice: dice,
        currentHand: hand,
        isLocked: isNowLocked,
      };

      if (isNowLocked) {
        // If P2 confirmed with Hifumi, check Destiny Bond!
        const p2DestinyCount = prev.skills.filter((s) => s.id === 'DESTINY_BOND').length;
        if (isHifumiHand(hand) && p2DestinyCount > 0 && Math.random() < Math.min(1.0, p2DestinyCount * 0.3)) {
          setP1State((p1Prev) => ({
            ...p1Prev,
            isDestinyBondVictim: true,
            currentDice: p1Prev.currentDice ? [1, 2, 3] : null,
            currentHand: p1Prev.currentHand
              ? {
                  category: 'HIFUMI',
                  name: 'ヒフミ (道連れ)',
                  subTitle: '相手のみちづれで強制変化',
                  dice: [1, 2, 3],
                  pointDie: 0,
                  rankScore: -1000,
                  badgeColor: 'bg-zinc-800 text-red-400 border border-red-500/40',
                  isSpecial: true,
                }
              : null,
          }));
          setP1DestinyBondTrigger((c) => c + 1);
        }

        // If P2 was cursed by Destiny Bond, trigger hop when locked in
        if (prev.isDestinyBondVictim) {
          setP2DestinyBondTrigger((c) => c + 1);
        }

        if (p1State.isLocked && p1State.currentHand) {
          resolveShowdown(p1State.currentHand, hand, showdownResult !== null);
        }
      }

      return updated;
    });
  };

  const handleP2LockIn = () => {
    if (!p2State.currentHand || p2State.isLocked || showdownResult !== null) return;

    // Check 暴発 (BOUHATSU) when manually locking in
    const p2BouhatsuLevel = p2State.skills.filter((s) => s.id === 'BOUHATSU').length;
    const bouhatsuChance = p2BouhatsuLevel * 0.05;
    const hasHandScore = p2State.currentHand.category !== 'MENASHI' && p2State.currentHand.category !== 'SHONBEN';
    if (hasHandScore && p2BouhatsuLevel > 0 && Math.random() < bouhatsuChance) {
      soundManager.playTaikoBoom(1.0, 0.5);
      setDraftNotice('💥 P2【暴発】発動！役を確定した瞬間にサイコロが勝手に吹っ飛んだ！');
      setP2ExpelliarmusTrigger((c) => c + 1);
      setP2State((prev) => ({
        ...prev,
        isRolling: true,
        currentHand: null,
      }));
      return;
    }

    // Check Destiny Bond when locking in with Hifumi
    const p2DestinyCount = p2State.skills.filter((s) => s.id === 'DESTINY_BOND').length;
    if (isHifumiHand(p2State.currentHand) && p2DestinyCount > 0 && Math.random() < Math.min(1.0, p2DestinyCount * 0.3)) {
      setP1State((p1Prev) => ({
        ...p1Prev,
        isDestinyBondVictim: true,
        currentDice: p1Prev.currentDice ? [1, 2, 3] : null,
        currentHand: p1Prev.currentHand
          ? {
              category: 'HIFUMI',
              name: 'ヒフミ (道連れ)',
              subTitle: '相手のみちづれで強制変化',
              dice: [1, 2, 3],
              pointDie: 0,
              rankScore: -1000,
              badgeColor: 'bg-zinc-800 text-red-400 border border-red-500/40',
              isSpecial: true,
            }
          : null,
      }));
      setP1DestinyBondTrigger((c) => c + 1);
    }

    // If P2 was cursed by Destiny Bond, trigger hop on lock in
    if (p2State.isDestinyBondVictim) {
      setP2DestinyBondTrigger((c) => c + 1);
    }

    setP2State((prev) => ({
      ...prev,
      isLocked: true,
    }));

    if (p1State.isLocked && p1State.currentHand) {
      resolveShowdown(p1State.currentHand, p2State.currentHand);
    }
  };

  // --- Active Spell Casts (エクスペリアームズ！) ---
  const handleP1CastExpelliarmus = () => {
    if (p1State.expelliarmusCharges <= 0 || p2State.isRolling) return;
    setP1State((prev) => ({ ...prev, expelliarmusCharges: prev.expelliarmusCharges - 1 }));
    // Blast opponent P2's dice upwards!
    setP2ExpelliarmusTrigger((c) => c + 1);
  };

  const handleP2CastExpelliarmus = () => {
    if (p2State.expelliarmusCharges <= 0 || p1State.isRolling) return;
    setP2State((prev) => ({ ...prev, expelliarmusCharges: prev.expelliarmusCharges - 1 }));
    // Blast opponent P1's dice upwards!
    setP1ExpelliarmusTrigger((c) => c + 1);
  };

  // --- Showdown & Match Resolution ---
  const resolveShowdown = (p1Hand: HandResult, p2Hand: HandResult, isReEvaluation = false) => {
    const result = judgeShowdown(
      p1Hand,
      p2Hand,
      p1State.skills,
      p2State.skills,
      p1State.isDestinyBondVictim,
      p2State.isDestinyBondVictim
    );
    setShowdownResult(result);

    // If Destiny Bond triggered, force dice hop and update dice/hand to 1-2-3
    if (result.destinyBondVictim === 'p1' || result.destinyBondVictim === 'both') {
      setP1DestinyBondTrigger((c) => c + 1);
      setP1State((prev) => ({
        ...prev,
        isDestinyBondVictim: true,
        currentDice: [1, 2, 3],
        currentHand: result.p1Hand,
      }));
    }
    if (result.destinyBondVictim === 'p2' || result.destinyBondVictim === 'both') {
      setP2DestinyBondTrigger((c) => c + 1);
      setP2State((prev) => ({
        ...prev,
        isDestinyBondVictim: true,
        currentDice: [1, 2, 3],
        currentHand: result.p2Hand,
      }));
    }

    // Deduct previously awarded wins for this active round to avoid duplicate or lost wins on re-eval
    const baseP1Wins = p1State.matchWins - roundAwardedWins.p1;
    const baseP2Wins = p2State.matchWins - roundAwardedWins.p2;
    const newP1Wins = Math.max(0, baseP1Wins + result.p1WinsAdded);
    const newP2Wins = Math.max(0, baseP2Wins + result.p2WinsAdded);

    setRoundAwardedWins({ p1: result.p1WinsAdded, p2: result.p2WinsAdded });
    setP1State((prev) => ({ ...prev, matchWins: newP1Wins }));
    setP2State((prev) => ({ ...prev, matchWins: newP2Wins }));

    if (isReEvaluation) {
      soundManager.playTaikoBoom(1.0, 0.4);
    } else if (result.winner === 'p1' || result.winner === 'p2') {
      soundManager.playVictory();
    } else {
      soundManager.playLockIn();
    }

    // Check if match won (先にtargetWins勝)
    if (newP1Wins >= targetWins) {
      setMatchWinner('p1');
      setGameState('MATCH_OVER');
    } else if (newP2Wins >= targetWins) {
      setMatchWinner('p2');
      setGameState('MATCH_OVER');
    } else {
      setMatchWinner(null);
    }
  };

  // Advance to Next Round Skill Draft
  const handleNextRoundDraft = () => {
    if (isAdvanceBlocked) return;
    soundManager.playButton();
    setP1DiceMoving(false);
    setP2DiceMoving(false);
    setShowdownSettlePassed(false);
    setRoundNumber((r) => r + 1);
    setP1ObstacleTrigger(0);
    setP2ObstacleTrigger(0);
    setP1HomerunTrigger(0);
    setP2HomerunTrigger(0);
    setP1DestinyBondTrigger(0);
    setP2DestinyBondTrigger(0);
    setRoundAwardedWins({ p1: 0, p2: 0 });
    setDraftNotice(null);

    // Remove single-round FEVER skills upon completing round!
    const cleanP1Skills = p1State.skills.filter((s) => s.id !== 'FEVER');
    const cleanP2Skills = p2State.skills.filter((s) => s.id !== 'FEVER');

    setP1State((prev) => ({ ...prev, skills: cleanP1Skills }));
    setP2State((prev) => ({ ...prev, skills: cleanP2Skills }));

    // Draw choices for next round (with extra options from 戦略的選択)
    const p1Count = 3 + p1State.extraDraftChoices;
    const p2Count = 3 + p2State.extraDraftChoices;
    let nextP1Choices = drawRandomSkillsForPlayer(p1Count, cleanP1Skills);
    let nextP2Choices = drawRandomSkillsForPlayer(p2Count, cleanP2Skills);

    // Check 幻覚剤 (Hallucinogen): 15% per copy to disguise options
    const p2Hallucinate = cleanP2Skills.filter((s) => s.id === 'HALLUCINOGEN').length * 0.15;
    const p1Hallucinate = cleanP1Skills.filter((s) => s.id === 'HALLUCINOGEN').length * 0.15;

    // Check ファントムビジョン (Phantom Vision): 前提スキル「幻覚剤」所持時、デバフ選択肢がバフに見える確率各+20% (重複強化)
    const p2HasPhantomVision = isSkillActive('PHANTOM_VISION', cleanP2Skills);
    const p1HasPhantomVision = isSkillActive('PHANTOM_VISION', cleanP1Skills);
    const p2PhantomVisionRate = p2HasPhantomVision
      ? cleanP2Skills.filter((s) => s.id === 'PHANTOM_VISION').length * 0.2
      : 0;
    const p1PhantomVisionRate = p1HasPhantomVision
      ? cleanP1Skills.filter((s) => s.id === 'PHANTOM_VISION').length * 0.2
      : 0;

    const buffPool = ALL_SKILL_IDS.filter(
      (id) => !DEBUFF_SKILL_IDS.includes(id) && id !== 'NANIKAS'
    );

    nextP1Choices = nextP1Choices.map((c) => {
      const isDebuff = DEBUFF_SKILL_IDS.includes(c.id);
      // 1. Standard 幻覚剤 check
      if (Math.random() < p2Hallucinate) {
        const fake = generateSkill(ALL_SKILL_IDS[Math.floor(Math.random() * ALL_SKILL_IDS.length)]);
        return {
          ...c,
          disguisedAs: { name: fake.name, description: fake.description, icon: fake.icon, tag: fake.tag },
        };
      }
      // 2. ファントムビジョン: 幻覚本来の確率とは別に、デバフ選択肢がランダムなバフに見える
      if (isDebuff && p2PhantomVisionRate > 0 && Math.random() < p2PhantomVisionRate) {
        const fake = generateSkill(buffPool[Math.floor(Math.random() * buffPool.length)]);
        return {
          ...c,
          disguisedAs: { name: fake.name, description: fake.description, icon: fake.icon, tag: fake.tag },
        };
      }
      return c;
    });

    nextP2Choices = nextP2Choices.map((c) => {
      const isDebuff = DEBUFF_SKILL_IDS.includes(c.id);
      // 1. Standard 幻覚剤 check
      if (Math.random() < p1Hallucinate) {
        const fake = generateSkill(ALL_SKILL_IDS[Math.floor(Math.random() * ALL_SKILL_IDS.length)]);
        return {
          ...c,
          disguisedAs: { name: fake.name, description: fake.description, icon: fake.icon, tag: fake.tag },
        };
      }
      // 2. ファントムビジョン: 幻覚本来の確率とは別に、デバフ選択肢がランダムなバフに見える
      if (isDebuff && p1PhantomVisionRate > 0 && Math.random() < p1PhantomVisionRate) {
        const fake = generateSkill(buffPool[Math.floor(Math.random() * buffPool.length)]);
        return {
          ...c,
          disguisedAs: { name: fake.name, description: fake.description, icon: fake.icon, tag: fake.tag },
        };
      }
      return c;
    });

    setP1Choices(nextP1Choices);
    setP2Choices(nextP2Choices);
    setGameState('DRAFT');
  };

  // Full Match Reset
  const handleFullReset = () => {
    soundManager.playButton();
    try {
      localStorage.removeItem('chinchiro_v1_saved_match');
    } catch {
      // ignore
    }
    setRoundNumber(1);
    setMatchWinner(null);
    setShowdownResult(null);
    setRoundAwardedWins({ p1: 0, p2: 0 });
    setP1ObstacleTrigger(0);
    setP2ObstacleTrigger(0);
    setP1HomerunTrigger(0);
    setP2HomerunTrigger(0);
    setP1DestinyBondTrigger(0);
    setP2DestinyBondTrigger(0);
    setDraftNotice(null);
    setP1DiceMoving(false);
    setP2DiceMoving(false);
    setShowdownSettlePassed(false);

    setP1State({
      id: 'p1',
      name: 'プレイヤー1',
      rollsRemaining: 3,
      rollCount: 0,
      maxRolls: 3,
      currentDice: null,
      currentHand: null,
      isLocked: false,
      isRolling: false,
      matchWins: 0,
      skills: [],
      expelliarmusCharges: 0,
      extraDraftChoices: 0,
      blindedIndices: [],
      shonbenIndices: [],
      selectedKeepIndices: [],
      roundDiceCount: 3,
      isDestinyBondVictim: false,
      hasCoolDice: false,
      coolDiceStyle: 0,
      hasLimitedDice: false,
      limitedDiceStyle: 0,
      homerunBallCount: 0,
    });

    setP2State({
      id: 'p2',
      name: 'プレイヤー2',
      rollsRemaining: 3,
      rollCount: 0,
      maxRolls: 3,
      currentDice: null,
      currentHand: null,
      isLocked: false,
      isRolling: false,
      matchWins: 0,
      skills: [],
      expelliarmusCharges: 0,
      extraDraftChoices: 0,
      blindedIndices: [],
      shonbenIndices: [],
      selectedKeepIndices: [],
      roundDiceCount: 3,
      isDestinyBondVictim: false,
      hasCoolDice: false,
      coolDiceStyle: 0,
      hasLimitedDice: false,
      limitedDiceStyle: 0,
      homerunBallCount: 0,
    });

    setP1Choices(drawRandomSkillsForPlayer(3, []));
    setP2Choices(drawRandomSkillsForPlayer(3, []));
    setGameState('DRAFT');
  };

  return (
    <div className="flex flex-col h-screen w-screen bg-[#090b10] text-slate-100 overflow-hidden select-none font-sans">
      {/* Top Header */}
      <header className="h-12 bg-black/70 border-b border-white/10 px-4 flex items-center justify-between z-30 shrink-0">
        <div className="flex items-center gap-3">
          <span className="font-black text-sm tracking-wide text-white">
            VS チンチロリン 3D
          </span>
          <span className="text-xs text-zinc-400 font-mono">
            R{roundNumber}
          </span>
          <div className="flex items-center gap-1.5 text-xs font-mono font-bold bg-zinc-900 px-2 py-0.5 rounded border border-zinc-800">
            <span className="text-red-400">{p1State.matchWins}</span>
            <span className="text-zinc-600">-</span>
            <span className="text-blue-400">{p2State.matchWins}</span>
            <label className="text-[10px] text-zinc-400 font-normal ml-1 flex items-center gap-1">
              <span>(</span>
              <select
                value={targetWins}
                disabled={
                  gameState !== 'MATCH_OVER' &&
                  (roundNumber > 1 || p1State.matchWins > 0 || p2State.matchWins > 0 || gameState === 'BATTLE')
                }
                onChange={(e) => {
                  const val = Number(e.target.value);
                  setTargetWins(val);
                }}
                className={`bg-black text-amber-300 font-bold border border-zinc-700 rounded px-1 py-0.2 focus:outline-hidden ${
                  gameState !== 'MATCH_OVER' &&
                  (roundNumber > 1 || p1State.matchWins > 0 || p2State.matchWins > 0 || gameState === 'BATTLE')
                    ? 'opacity-40 cursor-not-allowed'
                    : 'cursor-pointer hover:border-amber-400'
                }`}
                title={
                  gameState !== 'MATCH_OVER' &&
                  (roundNumber > 1 || p1State.matchWins > 0 || p2State.matchWins > 0 || gameState === 'BATTLE')
                    ? '試合進行中は変更できません（リセット後または全勝敗決定後に変更可能）'
                    : '勝利条件（1〜10勝先取）'
                }
              >
                {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((num) => (
                  <option key={num} value={num}>
                    {num}
                  </option>
                ))}
              </select>
              <span>勝先取)</span>
            </label>
          </div>
        </div>

        {/* Center: Inline Showdown Outcome Banner */}
        <div className="flex items-center gap-2">
          {showdownResult && gameState === 'BATTLE' && (
            <div className="flex items-center gap-2 px-3 py-1 rounded-full bg-zinc-800 border border-zinc-700 animate-in fade-in">
              <span className="text-xs font-bold text-amber-300">
                {showdownResult.winner === 'p1' && '【勝負】プレイヤー1の勝利！'}
                {showdownResult.winner === 'p2' && '【勝負】プレイヤー2の勝利！'}
                {showdownResult.winner === 'draw' && '【勝負】引き分け！'}
              </span>
              <button
                onClick={handleNextRoundDraft}
                disabled={isAdvanceBlocked}
                className={`px-2.5 py-0.5 rounded text-xs font-bold flex items-center gap-1 transition-all ${
                  isAdvanceBlocked
                    ? 'bg-zinc-700 text-zinc-400 cursor-not-allowed opacity-60'
                    : 'bg-amber-400 hover:bg-amber-300 text-black active:scale-95 cursor-pointer'
                }`}
                title={isAdvanceBlocked ? 'ダイスが静止するまで待機中' : '次のラウンドへ進む'}
              >
                {isAdvanceBlocked ? (
                  <span>⏳ サイコロ静止待ち…</span>
                ) : (
                  <>
                    <span>次ラウンド（スキル選択）</span>
                    <ArrowRight className="w-3 h-3" />
                  </>
                )}
              </button>
            </div>
          )}
        </div>

        {/* Right Tools: All Skills, Owned Skills, Reset, Rules & Audio */}
        <div className="flex items-center gap-1.5">
          {/* All Skills Catalog Button */}
          <button
            onClick={() => setIsAllSkillsModalOpen(true)}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-xs font-bold text-amber-300 hover:text-amber-200 border border-zinc-700/80 transition-all shadow-xs cursor-pointer active:scale-95"
            title="全スキル図鑑・効果一覧"
          >
            <BookOpen className="w-3.5 h-3.5 text-amber-400" />
            <span className="hidden sm:inline">全スキル一覧</span>
          </button>

          {/* Owned Skills Button */}
          <button
            onClick={() => {
              setSkillModalInitialTab('p1');
              setIsSkillModalOpen(true);
            }}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-xs font-bold text-zinc-200 border border-zinc-700/80 transition-all shadow-xs cursor-pointer active:scale-95"
            title="所持スキル・効果一覧"
          >
            <ScrollText className="w-3.5 h-3.5 text-blue-400" />
            <span className="hidden sm:inline">所持スキル</span>
            {(p1State.skills.length > 0 || p2State.skills.length > 0) && (
              <span className="px-1.5 rounded-full bg-amber-400 text-black text-[10px] font-mono font-bold">
                {p1State.skills.length + p2State.skills.length}
              </span>
            )}
          </button>

          <button
            onClick={() => setIsResetConfirmOpen(true)}
            className="p-1.5 rounded text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors"
            title="試合リセット"
          >
            <RotateCcw className="w-4 h-4" />
          </button>

          <button
            onClick={() => setIsRuleModalOpen(true)}
            className="p-1.5 rounded text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors"
            title="役一覧"
          >
            <HelpCircle className="w-4 h-4" />
          </button>

          <button
            onClick={handleToggleSound}
            className="p-1.5 rounded text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors"
            title={isMuted ? 'サウンドON' : 'ミュート'}
          >
            {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
        </div>
      </header>

      {/* Main Split Screen Area */}
      <main className="relative flex-1 flex flex-col md:flex-row w-full h-[calc(100vh-3rem)] overflow-hidden">
        {/* Special Draft Notice Banner with Multiline Support */}
        {draftNotice && (
          <div className="absolute top-2 left-1/2 -translate-x-1/2 z-30 max-w-xl w-[92%] px-3.5 py-2.5 rounded-xl bg-amber-950/95 border border-amber-400 text-amber-200 text-xs font-bold shadow-2xl backdrop-blur-md animate-in fade-in slide-in-from-top-2 duration-300">
            <div className="flex items-start gap-2.5 w-full">
              <span className="text-base shrink-0 mt-0.5">📢</span>
              <div className="whitespace-pre-line break-words max-h-48 overflow-y-auto pr-1 text-xs leading-relaxed flex-1 font-sans">
                {draftNotice}
              </div>
              <button
                onClick={() => setDraftNotice(null)}
                className="ml-1 text-amber-400 hover:text-white text-xs px-2 py-0.5 rounded bg-amber-900/60 hover:bg-amber-800 transition-colors shrink-0 cursor-pointer border border-amber-500/30"
              >
                ✕
              </button>
            </div>
          </div>
        )}

        {/* Left / Top: Player 1 */}
        <div className="w-full md:w-1/2 h-1/2 md:h-full relative overflow-hidden">
          <PlayerSection
            player={p1State}
            theme="red"
            roundNumber={roundNumber}
            rollTrigger={p1RollTrigger}
            obstacleTrigger={p1ObstacleTrigger}
            homerunTrigger={p1HomerunTrigger}
            tofuExplosionChance={getTofuExplosionChance(p2State.skills)}
            onTofuExplosion={() => {
              setDraftNotice('💥【爆発四散大豆加工製品豆腐】が大爆発！周囲のサイコロを豪快に吹き飛ばした！');
              soundManager.playTaikoBoom(1.0, 0.45);
            }}
            expelliarmusTrigger={p1ExpelliarmusTrigger}
            destinyBondTrigger={p1DestinyBondTrigger}
            onMovingChange={setP1DiceMoving}
            onRoll={handleP1Roll}
            onLockIn={handleP1LockIn}
            onCastExpelliarmus={handleP1CastExpelliarmus}
            onRollComplete={handleP1RollComplete}
            onOpenSkillList={(tab) => {
              setSkillModalInitialTab(tab);
              setIsSkillModalOpen(true);
            }}
            isRoundComplete={showdownResult !== null}
            isWinner={showdownResult?.winner === 'p1'}
            isDraw={showdownResult?.winner === 'draw'}
          />
        </div>

        {/* Center Divider VS Mark */}
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-20 pointer-events-none">
          <div className="w-8 h-8 rounded-full bg-black/90 border border-zinc-700 text-[10px] font-black text-zinc-400 flex items-center justify-center shadow-lg">
            VS
          </div>
        </div>

        {/* Right / Bottom: Player 2 */}
        <div className="w-full md:w-1/2 h-1/2 md:h-full relative overflow-hidden border-t md:border-t-0 md:border-l border-white/5">
          <PlayerSection
            player={p2State}
            theme="blue"
            roundNumber={roundNumber}
            rollTrigger={p2RollTrigger}
            obstacleTrigger={p2ObstacleTrigger}
            homerunTrigger={p2HomerunTrigger}
            tofuExplosionChance={getTofuExplosionChance(p1State.skills)}
            onTofuExplosion={() => {
              setDraftNotice('💥【爆発四散大豆加工製品豆腐】が大爆発！周囲のサイコロを豪快に吹き飛ばした！');
              soundManager.playTaikoBoom(1.0, 0.45);
            }}
            expelliarmusTrigger={p2ExpelliarmusTrigger}
            destinyBondTrigger={p2DestinyBondTrigger}
            onMovingChange={setP2DiceMoving}
            onRoll={handleP2Roll}
            onLockIn={handleP2LockIn}
            onCastExpelliarmus={handleP2CastExpelliarmus}
            onRollComplete={handleP2RollComplete}
            onOpenSkillList={(tab) => {
              setSkillModalInitialTab(tab);
              setIsSkillModalOpen(true);
            }}
            isRoundComplete={showdownResult !== null}
            isWinner={showdownResult?.winner === 'p2'}
            isDraw={showdownResult?.winner === 'draw'}
          />
        </div>

        {/* Skill Draft Overlay Phase */}
        {gameState === 'DRAFT' && (
          <SkillDraft
            roundNumber={roundNumber}
            p1Wins={p1State.matchWins}
            p2Wins={p2State.matchWins}
            p1Choices={p1Choices}
            p2Choices={p2Choices}
            p1OwnedSkills={p1State.skills}
            p2OwnedSkills={p2State.skills}
            onDraftComplete={handleDraftComplete}
            onOpenAllSkills={() => setIsAllSkillsModalOpen(true)}
          />
        )}

        {/* Match Over Banner */}
        {gameState === 'MATCH_OVER' && matchWinner && (
          <div className="absolute inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-300">
            <div className="p-6 rounded-3xl bg-zinc-900 border border-amber-400 max-w-md w-full text-center flex flex-col items-center shadow-2xl">
              <Trophy className="w-12 h-12 text-amber-400 mb-2 animate-bounce" />
              <h2 className="text-2xl font-black text-transparent bg-clip-text bg-gradient-to-r from-amber-200 to-yellow-400">
                {matchWinner === 'p1' ? 'プレイヤー1 (壱)' : 'プレイヤー2 (弐)'} の完全勝利！
              </h2>
              <p className="text-xs text-zinc-400 mt-2">
                先に{targetWins}勝を達成し、チンチロリンマッチを制しました！
              </p>
              <div className="flex gap-4 my-4 font-mono font-bold text-sm">
                <span className="text-red-400">P1: {p1State.matchWins}勝</span>
                <span className="text-zinc-600">vs</span>
                <span className="text-blue-400">P2: {p2State.matchWins}勝</span>
              </div>
              <button
                onClick={handleFullReset}
                className="w-full py-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-black font-bold text-sm shadow-lg active:scale-95 transition-all flex items-center justify-center gap-1.5"
              >
                <RotateCcw className="w-4 h-4" />
                もう一度最初から遊ぶ
              </button>
            </div>
          </div>
        )}
      </main>

      {/* Rules Modal */}
      <RuleModal isOpen={isRuleModalOpen} onClose={() => setIsRuleModalOpen(false)} />

      {/* Skill List Modal (Owned Skills) */}
      <SkillListModal
        isOpen={isSkillModalOpen}
        onClose={() => setIsSkillModalOpen(false)}
        p1Skills={p1State.skills}
        p2Skills={p2State.skills}
        p1Wins={p1State.matchWins}
        p2Wins={p2State.matchWins}
        p1ExpelliarmusCharges={p1State.expelliarmusCharges}
        p2ExpelliarmusCharges={p2State.expelliarmusCharges}
        targetWins={targetWins}
        initialTab={skillModalInitialTab}
        onOpenAllSkills={() => setIsAllSkillsModalOpen(true)}
      />

      {/* All Skills Catalog Modal */}
      <AllSkillsModal
        isOpen={isAllSkillsModalOpen}
        onClose={() => setIsAllSkillsModalOpen(false)}
        onOpenOwnedSkills={() => {
          setSkillModalInitialTab('p1');
          setIsSkillModalOpen(true);
        }}
      />

      {/* In-app Reset Confirmation Modal (Reliable in iframe without window.confirm) */}
      {isResetConfirmOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="w-full max-w-sm rounded-2xl bg-zinc-900 border border-zinc-700 p-5 shadow-2xl text-center flex flex-col items-center">
            <div className="w-10 h-10 rounded-full bg-red-950/80 border border-red-500/40 text-red-400 flex items-center justify-center mb-3">
              <RotateCcw className="w-5 h-5" />
            </div>
            <h3 className="font-bold text-base text-white mb-1">試合をリセットしますか？</h3>
            <p className="text-xs text-zinc-400 mb-5 leading-relaxed">
              現在の勝敗スコア（{p1State.matchWins}勝 - {p2State.matchWins}勝）および獲得したスキルはすべて破棄され、第1ラウンドからやり直します。
            </p>
            <div className="flex gap-2 w-full">
              <button
                onClick={() => setIsResetConfirmOpen(false)}
                className="flex-1 py-2 px-3 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-xs font-bold text-zinc-300 transition-all cursor-pointer"
              >
                キャンセル
              </button>
              <button
                onClick={() => {
                  setIsResetConfirmOpen(false);
                  handleFullReset();
                }}
                className="flex-1 py-2 px-3 rounded-lg bg-red-600 hover:bg-red-500 text-xs font-bold text-white transition-all shadow-md shadow-red-950/50 cursor-pointer"
              >
                リセット実行
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
