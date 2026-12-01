import { SkillInstance } from './skills';

export type HandCategory =
  | 'PINZORO'     // ピンゾロ (1-1-1)
  | 'ARASHI'      // アラシ・ゾロ目 (6-6-6, 5-5-5, 4-4-4, 3-3-3, 2-2-2)
  | 'SHIGORO'     // シゴロ (4-5-6)
  | 'REGULAR'     // 通常役 (ペア + 1つの目: 6の目〜1の目)
  | 'MENASHI'     // 目なし (役なし)
  | 'HIFUMI'      // ヒフミ (1-2-3)
  | 'SHONBEN';    // ションベン (ホームランで吹っ飛んだ場合)

export interface HandResult {
  category: HandCategory;
  name: string;
  subTitle: string;
  dice: number[]; // 3 dice (or effective 3 dice)
  allDice?: number[]; // all 4 dice if 4 dice were rolled
  chosenIndices?: number[]; // indices of 3 chosen dice out of allDice
  pointDie: number;
  rankScore: number;
  badgeColor: string;
  isSpecial: boolean;
  originalCategory?: HandCategory;
  originalName?: string;
}

export interface PlayerState {
  id: 'p1' | 'p2';
  name: string;
  rollsRemaining: number;
  rollCount: number;
  maxRolls: number; // default 3, can be 4 (VIP) or 2 (Chance Breaker)
  currentDice: number[] | null;
  currentHand: HandResult | null;
  isLocked: boolean;
  isRolling: boolean;
  matchWins: number;
  // Skill-related states:
  skills: SkillInstance[];
  expelliarmusCharges: number;
  extraDraftChoices: number;
  blindedIndices: number[]; // Indices of dice blinded by 目潰し
  shonbenIndices: number[]; // Indices of dice blasted by ホームラン
  selectedKeepIndices: number[]; // For チェンジ: dice indices chosen to keep
  roundDiceCount?: number; // 3 or 4 dice in current round
  isDestinyBondVictim?: boolean; // Forced into Hifumi by みちづれ
  hasCoolDice?: boolean; // かっこいいサイコロ skin unlocked
  coolDiceStyle?: number; // 0, 1, 2
  hasLimitedDice?: boolean; // 限定サイコロ aura/effect unlocked
  limitedDiceStyle?: number; // 0: 黄金オーラ, 1: 深淵暗黒, 2: 虹光プリズム
  homerunBallCount?: number; // Dice flying over from opponent homerun
}

/**
 * Evaluates 3 standard dice into a hand.
 */
function evaluateThreeDice(dice: [number, number, number]): HandResult {
  const sorted = [...dice].sort((a, b) => a - b) as [number, number, number];
  const [d1, d2, d3] = sorted;

  // 1. ピンゾロ (1-1-1)
  if (d1 === 1 && d2 === 1 && d3 === 1) {
    return {
      category: 'PINZORO',
      name: 'ピンゾロ',
      subTitle: '最強の役',
      dice: sorted,
      pointDie: 1,
      rankScore: 100000,
      badgeColor: 'bg-red-600 text-white',
      isSpecial: true,
    };
  }

  // 2. ゾロ目・アラシ (2-2-2 〜 6-6-6)
  if (d1 === d2 && d2 === d3) {
    const val = d1;
    return {
      category: 'ARASHI',
      name: `${val}のアラシ`,
      subTitle: 'ゾロ目',
      dice: sorted,
      pointDie: val,
      rankScore: 80000 + val * 1000,
      badgeColor: 'bg-purple-600 text-white',
      isSpecial: true,
    };
  }

  // 3. シゴロ (4-5-6)
  if (d1 === 4 && d2 === 5 && d3 === 6) {
    return {
      category: 'SHIGORO',
      name: 'シゴロ',
      subTitle: '4・5・6',
      dice: sorted,
      pointDie: 6,
      rankScore: 70000,
      badgeColor: 'bg-emerald-600 text-white',
      isSpecial: true,
    };
  }

  // 4. ヒフミ (1-2-3)
  if (d1 === 1 && d2 === 2 && d3 === 3) {
    return {
      category: 'HIFUMI',
      name: 'ヒフミ',
      subTitle: '1・2・3 (最弱)',
      dice: sorted,
      pointDie: 0,
      rankScore: -1000,
      badgeColor: 'bg-zinc-800 text-red-400 border border-red-500/40',
      isSpecial: true,
    };
  }

  // 5. 通常役 (ペア + 1つの目)
  let point = 0;
  if (d1 === d2) point = d3;
  else if (d2 === d3) point = d1;
  else if (d1 === d3) point = d2;

  if (point > 0) {
    return {
      category: 'REGULAR',
      name: `${point}の目`,
      subTitle: `通常役`,
      dice: sorted,
      pointDie: point,
      rankScore: 10000 + point * 1000,
      badgeColor: 'bg-blue-600 text-white',
      isSpecial: false,
    };
  }

  // 6. 目なし (役なし)
  return {
    category: 'MENASHI',
    name: '目なし',
    subTitle: '役なし',
    dice: sorted,
    pointDie: 0,
    rankScore: 0,
    badgeColor: 'bg-zinc-700 text-zinc-300',
    isSpecial: false,
  };
}

/**
 * Evaluates any array of dice (handles 3 or 4 dice, and Shonben missing dice).
 * If 4 dice are passed (from 「多くのサイコロ」), picks the combination of 3 with highest rankScore!
 */
export function evaluateDice(
  dice: number[],
  shonbenIndices: number[] = [],
  nullifiedHandNames: string[] = []
): HandResult {
  // If dice were lost to Shonben (e.g. less than 3 remaining)
  const validDice = dice.filter((_, idx) => !shonbenIndices.includes(idx));
  if (validDice.length < 3) {
    return {
      category: 'SHONBEN',
      name: 'ションベン',
      subTitle: 'サイコロ場外欠損',
      dice: validDice,
      pointDie: 0,
      rankScore: -2000,
      badgeColor: 'bg-orange-700 text-white',
      isSpecial: true,
    };
  }

  let bestHand: HandResult;

  if (validDice.length === 3) {
    bestHand = evaluateThreeDice(validDice as [number, number, number]);
  } else {
    // Arbitrary number of dice (4, 5, 6...): test all combinations of 3 dice
    const combinations: { combo: [number, number, number]; indices: number[] }[] = [];
    const n = validDice.length;
    for (let i = 0; i < n - 2; i++) {
      for (let j = i + 1; j < n - 1; j++) {
        for (let k = j + 1; k < n; k++) {
          combinations.push({
            combo: [validDice[i], validDice[j], validDice[k]],
            indices: [i, j, k],
          });
        }
      }
    }

    let maxScore = -Infinity;
    let chosenIndices = [0, 1, 2];
    let candidate = evaluateThreeDice(combinations[0].combo);

    for (const item of combinations) {
      const res = evaluateThreeDice(item.combo);
      if (res.rankScore > maxScore) {
        maxScore = res.rankScore;
        candidate = res;
        chosenIndices = item.indices;
      }
    }

    bestHand = {
      ...candidate,
      allDice: validDice,
      chosenIndices,
    };
  }

  // Check if hand was nullified by 「天はサイコロの上にサイコロを作らず...」
  if (nullifiedHandNames.includes(bestHand.name)) {
    return {
      category: 'MENASHI',
      name: '目なし (無効化)',
      subTitle: `「${bestHand.name}」が無効化されました`,
      dice: bestHand.dice,
      allDice: bestHand.allDice,
      pointDie: 0,
      rankScore: 0,
      badgeColor: 'bg-zinc-700 text-zinc-300',
      isSpecial: false,
      originalCategory: bestHand.category,
      originalName: bestHand.name,
    };
  }

  return bestHand;
}

/**
 * Checks if a hand was rolled as Hifumi (1-2-3), even if nullified by 天はサイコロの上に...
 */
export function isHifumiHand(hand: HandResult): boolean {
  if (hand.category === 'HIFUMI') return true;
  if (hand.originalCategory === 'HIFUMI') return true;
  if (hand.subTitle && hand.subTitle.includes('ヒフミ')) return true;
  if (hand.dice && hand.dice.length === 3) {
    const sorted = [...hand.dice].sort((a, b) => a - b);
    if (sorted[0] === 1 && sorted[1] === 2 && sorted[2] === 3) return true;
  }
  return false;
}

export type ShowdownWinner = 'p1' | 'p2' | 'draw';

export interface ShowdownResult {
  winner: ShowdownWinner;
  p1Hand: HandResult;
  p2Hand: HandResult;
  p1WinsAdded: number;
  p2WinsAdded: number;
  reason: string;
  destinyBondVictim?: 'p1' | 'p2' | 'both' | null;
}

/**
 * Determines winner, considering 「みちづれ」 and 「ラッキーナンバー」
 */
export function judgeShowdown(
  p1Hand: HandResult,
  p2Hand: HandResult,
  p1Skills: SkillInstance[] = [],
  p2Skills: SkillInstance[] = [],
  p1AlreadyVictim: boolean = false,
  p2AlreadyVictim: boolean = false
): ShowdownResult {
  let effectiveP1Hand = p1Hand;
  let effectiveP2Hand = p2Hand;
  let destinyBondVictim: 'p1' | 'p2' | 'both' | null = null;

  // If already marked as victim earlier in the round
  if (p1AlreadyVictim) {
    effectiveP1Hand = {
      category: 'HIFUMI',
      name: 'ヒフミ (道連れ)',
      subTitle: '相手のみちづれで強制変化',
      dice: [1, 2, 3],
      pointDie: 0,
      rankScore: -1000,
      badgeColor: 'bg-zinc-800 text-red-400 border border-red-500/40',
      isSpecial: true,
    };
    destinyBondVictim = 'p1';
  }

  if (p2AlreadyVictim) {
    effectiveP2Hand = {
      category: 'HIFUMI',
      name: 'ヒフミ (道連れ)',
      subTitle: '相手のみちづれで強制変化',
      dice: [1, 2, 3],
      pointDie: 0,
      rankScore: -1000,
      badgeColor: 'bg-zinc-800 text-red-400 border border-red-500/40',
      isSpecial: true,
    };
    destinyBondVictim = destinyBondVictim === 'p1' ? 'both' : 'p2';
  }

  const p1NaturallyHifumi = isHifumiHand(p1Hand);
  const p2NaturallyHifumi = isHifumiHand(p2Hand);

  // Check 「みちづれ」 (30% per copy)
  // If P1 got Hifumi (even if nullified into 目なし) and has DESTINY_BOND -> force P2 into Hifumi
  const p1DestinyCount = p1Skills.filter((s) => s.id === 'DESTINY_BOND').length;
  if (!p2AlreadyVictim && p1NaturallyHifumi && p1DestinyCount > 0) {
    const chance = Math.min(1.0, p1DestinyCount * 0.3);
    if (Math.random() < chance) {
      effectiveP2Hand = {
        category: 'HIFUMI',
        name: 'ヒフミ (道連れ)',
        subTitle: '相手のみちづれで強制変化',
        dice: [1, 2, 3],
        pointDie: 0,
        rankScore: -1000,
        badgeColor: 'bg-zinc-800 text-red-400 border border-red-500/40',
        isSpecial: true,
      };
      destinyBondVictim = destinyBondVictim === 'p1' ? 'both' : 'p2';
    }
  }

  // If P2 got Hifumi (even if nullified into 目なし) and has DESTINY_BOND -> force P1 into Hifumi
  const p2DestinyCount = p2Skills.filter((s) => s.id === 'DESTINY_BOND').length;
  if (!p1AlreadyVictim && p2NaturallyHifumi && p2DestinyCount > 0) {
    const chance = Math.min(1.0, p2DestinyCount * 0.3);
    if (Math.random() < chance) {
      effectiveP1Hand = {
        category: 'HIFUMI',
        name: 'ヒフミ (道連れ)',
        subTitle: '相手のみちづれで強制変化',
        dice: [1, 2, 3],
        pointDie: 0,
        rankScore: -1000,
        badgeColor: 'bg-zinc-800 text-red-400 border border-red-500/40',
        isSpecial: true,
      };
      destinyBondVictim = destinyBondVictim === 'p2' ? 'both' : 'p1';
    }
  }

  // Judge rank score
  if (effectiveP1Hand.rankScore === effectiveP2Hand.rankScore) {
    return {
      winner: 'draw',
      p1Hand: effectiveP1Hand,
      p2Hand: effectiveP2Hand,
      p1WinsAdded: 0,
      p2WinsAdded: 0,
      reason: `両者同じ役（${effectiveP1Hand.name}）で引き分け！`,
      destinyBondVictim,
    };
  }

  const p1Wins = effectiveP1Hand.rankScore > effectiveP2Hand.rankScore;

  if (p1Wins) {
    // Check Lucky Number for P1 (発動条件: 役の無効化の有無に関わらず勝てたら発動)
    let winsAdded = 1;
    const luckyCards = p1Skills.filter((s) => s.id === 'LUCKY_NUMBER');
    for (const card of luckyCards) {
      const target = card.luckyHandName;
      if (
        target &&
        (effectiveP1Hand.name.includes(target) ||
          (effectiveP1Hand.originalName && effectiveP1Hand.originalName.includes(target)) ||
          effectiveP1Hand.subTitle?.includes(target))
      ) {
        winsAdded = 2; // Lucky Number grants 2 wins!
        break;
      }
    }

    return {
      winner: 'p1',
      p1Hand: effectiveP1Hand,
      p2Hand: effectiveP2Hand,
      p1WinsAdded: winsAdded,
      p2WinsAdded: 0,
      reason: `プレイヤー1の「${effectiveP1Hand.name}」が「${effectiveP2Hand.name}」に勝利！${
        winsAdded > 1 ? ' (ラッキーナンバー発動！勝利数+2)' : ''
      }`,
      destinyBondVictim,
    };
  } else {
    // Check Lucky Number for P2 (発動条件: 役の無効化の有無に関わらず勝てたら発動)
    let winsAdded = 1;
    const luckyCards = p2Skills.filter((s) => s.id === 'LUCKY_NUMBER');
    for (const card of luckyCards) {
      const target = card.luckyHandName;
      if (
        target &&
        (effectiveP2Hand.name.includes(target) ||
          (effectiveP2Hand.originalName && effectiveP2Hand.originalName.includes(target)) ||
          effectiveP2Hand.subTitle?.includes(target))
      ) {
        winsAdded = 2;
        break;
      }
    }

    return {
      winner: 'p2',
      p1Hand: effectiveP1Hand,
      p2Hand: effectiveP2Hand,
      p1WinsAdded: 0,
      p2WinsAdded: winsAdded,
      reason: `プレイヤー2の「${effectiveP2Hand.name}」が「${effectiveP1Hand.name}」に勝利！${
        winsAdded > 1 ? ' (ラッキーナンバー発動！勝利数+2)' : ''
      }`,
      destinyBondVictim,
    };
  }
}
