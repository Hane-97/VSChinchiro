/**
 * Skill definitions and pool for 3D Chinchiro.
 */

export type SkillId =
  | 'OBSTACLE_CUBE'       // お邪魔立方体 (重複なし・固定)
  | 'VIP_PRIVILEGE'       // VIP特典 (重複可)
  | 'CHANCE_BREAKER'      // チャンスブレイカー (重複可)
  | 'RIGGED_DICE'         // イカサマサイコロ (最大3個まで・出目ランダム)
  | 'BLINDING'            // 目潰し！ (重複可)
  | 'DESTINY_BOND'        // みちづれ (重複可)
  | 'MORE_DICE'           // 多くのサイコロ、多くの可能性。 (重複可)
  | 'EXPELLIARMUS'        // エクスペリアームズ！ (回数制 +1)
  | 'CHANGE_KEEP'         // チェンジ！ (重複なし・固定)
  | 'EMBEZZLEMENT'        // 拾得物横領罪 (重複可)
  | 'HALLUCINOGEN'        // 幻覚剤 (重複可)
  | 'DIRTY_TRICK'         // 完全に卑怯 (重複なし・固定)
  | 'LUCKY_NUMBER'        // ラッキーナンバー (ランダム役)
  | 'STRATEGIC_CHOICE'    // 戦略的選択 (重複可)
  | 'NO_DICE_ABOVE'       // 天はサイコロの上にサイコロを作らず... (ランダム役)
  | 'HOMERUN'             // ホームラン (重複可)
  | 'NANIKAS'             // 何かs (ランダム1~3個獲得)
  | 'SHREDDER'            // シュレッダー (50%で相手スキル1個削除)
  | 'PURE_MALICE'         // 純粋な悪意 (相手にランダムなデバフを1つ付与)
  // --- デバフ系スキル ---
  | 'BOUHATSU'            // 暴発 (役確定時+5%で吹っ飛ぶ・重複可)
  | 'RANBOU'              // 乱暴 (各ダイスのションベン率+5%・重複可)
  | 'MOUMOKU'             // 盲目 (R開始時5%で全ダイス真っ黒・重複可)
  | 'SILENT_DICE'         // 沈黙のサイコロ (自分のランダム役無効化)
  | 'FEVER'               // フィーバー (相手の振直回数2倍・重複可)
  | 'COOL_DICE'           // かっこいいサイコロ (見た目3種変化・スキル1個没収・重複可)
  | 'LIMITED_DICE'         // 限定サイコロ (見た目3種オーラ/エフェクト変化・自身にランダムデバフ・重複可)
  // --- 前提条件付き派生強化スキル ---
  | 'TOFU_EXPLOSION'      // 爆発四散大豆加工製品豆腐 (前提: OBSTACLE_CUBE・重複可)
  | 'PHANTOM_THIEF'       // 大怪盗 (前提: EMBEZZLEMENT・重複なし)
  | 'HOMERUN_BALL'        // ホームランボール (前提: HOMERUN・重複なし)
  | 'PHANTOM_VISION';     // ファントムビジョン (前提: HALLUCINOGEN・デバフがバフに見える確率+20%)

export type SkillType = 'BUFF' | 'DEBUFF' | 'EVOLUTION' | 'SPECIAL';

export interface SkillInstance {
  id: SkillId;
  name: string;
  description: string;
  icon: string;
  tag: string;
  color: string;
  skillType?: SkillType;
  isStackable?: boolean;
  prerequisiteSkillId?: SkillId;
  // Specific parameters randomly baked into instances when offered:
  riggedValue?: number; // 1~6 for RIGGED_DICE
  luckyHandName?: string; // e.g. "4の目", "シゴロ", "ヒフミ", "ピンゾロ"
  selfNullifyHand?: string; // for NO_DICE_ABOVE / SILENT_DICE
  oppNullifyHand?: string; // for NO_DICE_ABOVE
  // For hallucination disguise:
  disguisedAs?: { name: string; description: string; icon: string; tag: string };
}

/**
 * Skills that can stack repeatedly with incremental levels (重複強化系)
 */
export const STACKABLE_SKILL_IDS: SkillId[] = [
  'OBSTACLE_CUBE',
  'VIP_PRIVILEGE',
  'CHANCE_BREAKER',
  'BLINDING',
  'DESTINY_BOND',
  'MORE_DICE',
  'EMBEZZLEMENT',
  'HALLUCINOGEN',
  'STRATEGIC_CHOICE',
  'HOMERUN',
  'BOUHATSU',
  'RANBOU',
  'MOUMOKU',
  'FEVER',
  'COOL_DICE',
  'LIMITED_DICE',
  'TOFU_EXPLOSION',
  'PHANTOM_VISION',
];

/**
 * Non-stackable, permanent passive, fixed-text skills that should NEVER reappear once owned.
 * (重複せず、使用回数がなく、ランダムで文章が変わらないタイプ)
 */
export const NON_STACKABLE_FIXED_SKILL_IDS: SkillId[] = [
  'CHANGE_KEEP',    // チェンジ！
  'DIRTY_TRICK',    // 完全に卑怯
  'PHANTOM_THIEF',  // 大怪盗
  'HOMERUN_BALL',   // ホームランボール
];

/**
 * Skills that require another skill to be owned first.
 * If the prerequisite is completely lost (e.g. shredded), the skill is inactive until reacquired.
 */
export const PREREQUISITE_MAP: Partial<Record<SkillId, SkillId>> = {
  TOFU_EXPLOSION: 'OBSTACLE_CUBE',
  PHANTOM_THIEF: 'EMBEZZLEMENT',
  HOMERUN_BALL: 'HOMERUN',
  PHANTOM_VISION: 'HALLUCINOGEN',
};

/**
 * Skills classified as DEBUFF (for 大怪盗 filter and styling)
 */
export const DEBUFF_SKILL_IDS: SkillId[] = [
  'BOUHATSU',
  'RANBOU',
  'MOUMOKU',
  'SILENT_DICE',
  'FEVER',
  'COOL_DICE',
  'LIMITED_DICE',
];

/**
 * Calculates extra or reduced rolls with rollover chance.
 * e.g. 15% -> 15% chance of 1. 115% -> guaranteed 1, plus 15% chance of 2nd.
 */
export function calculateExtraRolls(level: number, percentPerLevel: number = 15): number {
  if (level <= 0) return 0;
  const totalPercent = level * percentPerLevel;
  const guaranteed = Math.floor(totalPercent / 100);
  const remainderPercent = totalPercent % 100;
  const bonus = Math.random() * 100 < remainderPercent ? 1 : 0;
  return guaranteed + bonus;
}

export const POSSIBLE_HAND_NAMES = [
  'ピンゾロ',
  'アラシ',
  'シゴロ',
  '6の目',
  '5の目',
  '4の目',
  '3の目',
  '2の目',
  '1の目',
  'ヒフミ',
];

/**
 * Creates a fresh skill card instance, baking in any random attributes
 */
export function generateSkill(id: SkillId): SkillInstance {
  switch (id) {
    case 'OBSTACLE_CUBE':
      return {
        id,
        name: 'お邪魔立方体',
        description: '目無しの度、50%(+重複毎に10%)で相手のサイコロの上から純白の邪魔な立方体を高速回転させながら落とす。(重複強化)',
        icon: '🧊',
        tag: '妨害',
        color: 'border-zinc-300 text-zinc-100',
        isStackable: true,
      };

    case 'VIP_PRIVILEGE':
      return {
        id,
        name: 'VIP特典',
        description: 'ラウンド開始時、+15%の確率で振り直し回数+1。100%毎に確定+1、余剰確率でさらに+1。(重複強化)',
        icon: '👑',
        tag: '強化',
        color: 'border-amber-400 text-amber-300',
        skillType: 'BUFF',
        isStackable: true,
      };

    case 'CHANCE_BREAKER':
      return {
        id,
        name: 'チャンスブレイカー',
        description: 'ラウンド開始時、+15%の確率で相手の振り直し回数-1。100%毎に確定-1、余剰確率でさらに-1。(重複強化・最低1回)',
        icon: '⚡',
        tag: '妨害',
        color: 'border-purple-400 text-purple-300',
        skillType: 'BUFF',
        isStackable: true,
      };

    case 'RIGGED_DICE': {
      const val = Math.floor(Math.random() * 6) + 1;
      return {
        id,
        name: `イカサマサイコロ [${val}]`,
        description: `全面が「${val}」のサイコロを1個獲得する。(最大3個まで)`,
        icon: '🎲',
        tag: 'イカサマ',
        color: 'border-rose-500 text-rose-300',
        riggedValue: val,
      };
    }

    case 'BLINDING':
      return {
        id,
        name: '目潰し！',
        description: '相手が振る際、各サイコロが+5%で真っ黒な立方体(目は見えず表示も？)になる。(重複強化)',
        icon: '👁️',
        tag: '妨害',
        color: 'border-zinc-600 text-zinc-300',
        isStackable: true,
      };

    case 'DESTINY_BOND':
      return {
        id,
        name: 'みちづれ',
        description: '自分が「ヒフミ (1-2-3)」で確定した際、30%で相手もヒフミに強制変化して道連れにする。(無効化中も出目が123なら発動・重複強化)',
        icon: '💀',
        tag: '逆転',
        color: 'border-red-500 text-red-300',
        isStackable: true,
      };

    case 'MORE_DICE':
      return {
        id,
        name: '多くのサイコロ、多くの可能性。',
        description: '振る際、+10%でサイコロが4個になる。最も役が高くなる3個で自動判定。(重複強化)',
        icon: '✨',
        tag: '強化',
        color: 'border-cyan-400 text-cyan-300',
        isStackable: true,
      };

    case 'EXPELLIARMUS':
      return {
        id,
        name: 'エクスペリアームズ！',
        description: '+1回分武装解除呪文を獲得！好きなタイミングで発動し、相手のサイコロを上に吹っ飛ばし再判定させる。',
        icon: '🪄',
        tag: 'アクティブ',
        color: 'border-yellow-400 text-yellow-300',
      };

    case 'CHANGE_KEEP':
      return {
        id,
        name: 'チェンジ！',
        description: '振り直す際、サイコロを1個または2個キープして残りを振り直すことが可能になる。(落下衝突に注意)',
        icon: '🔄',
        tag: '技術',
        color: 'border-emerald-400 text-emerald-300',
      };

    case 'EMBEZZLEMENT':
      return {
        id,
        name: '拾得物横領罪',
        description: '相手がスキルを選んだ際、+15%の確率で自分もそのスキルを獲得する。(重複強化)',
        icon: '🕵️',
        tag: '強奪',
        color: 'border-indigo-400 text-indigo-300',
        isStackable: true,
      };

    case 'HALLUCINOGEN':
      return {
        id,
        name: '幻覚剤',
        description: '相手がスキル選択時、+15%で別のスキルに見える偽装を施す。(選択後に判明・重複強化)',
        icon: '🍄',
        tag: '妨害',
        color: 'border-pink-500 text-pink-300',
        isStackable: true,
      };

    case 'DIRTY_TRICK':
      return {
        id,
        name: '完全に卑怯',
        description: '獲得時、相手の勝利数が自分より1勝でも多ければ、相手の勝利数を1減らす。',
        icon: '🔪',
        tag: '卑怯',
        color: 'border-red-600 text-red-400',
      };

    case 'LUCKY_NUMBER': {
      const luckyHand = POSSIBLE_HAND_NAMES[Math.floor(Math.random() * POSSIBLE_HAND_NAMES.length)];
      return {
        id,
        name: `ラッキーナンバー (${luckyHand})`,
        description: `「${luckyHand}」を出して勝利した際、役が無効化されていても勝利数を+2獲得できる。`,
        icon: '🍀',
        tag: 'ボーナス',
        color: 'border-emerald-500 text-emerald-300',
        luckyHandName: luckyHand,
      };
    }

    case 'STRATEGIC_CHOICE':
      return {
        id,
        name: '戦略的選択',
        description: '次回以降のスキル選択肢が+1個増える。(重複強化)',
        icon: '📜',
        tag: '選択',
        color: 'border-blue-400 text-blue-300',
        isStackable: true,
      };

    case 'NO_DICE_ABOVE': {
      const myNull = POSSIBLE_HAND_NAMES[Math.floor(Math.random() * POSSIBLE_HAND_NAMES.length)];
      let oppNull = POSSIBLE_HAND_NAMES[Math.floor(Math.random() * POSSIBLE_HAND_NAMES.length)];
      while (oppNull === myNull) {
        oppNull = POSSIBLE_HAND_NAMES[Math.floor(Math.random() * POSSIBLE_HAND_NAMES.length)];
      }
      return {
        id,
        name: '天はサイコロの上に...',
        description: `自分は「${myNull}」を無効化(目なし化)、相手は「${oppNull}」を無効化する。`,
        icon: '⚖️',
        tag: '無効化',
        color: 'border-amber-500 text-amber-300',
        selfNullifyHand: myNull,
        oppNullifyHand: oppNull,
      };
    }

    case 'HOMERUN':
      return {
        id,
        name: 'ホームラン',
        description: '相手が振る際、各サイコロが+2.5%で場外へ吹っ飛び「ションベン(欠損)」になる。(重複強化)',
        icon: '⚾',
        tag: '場外',
        color: 'border-orange-500 text-orange-300',
        isStackable: true,
      };

    case 'NANIKAS':
      return {
        id,
        name: '何かs',
        description: '獲得時、ランダムなスキルを1~3個手に入れる。(発動後消滅)',
        icon: '🎁',
        tag: 'ガチャ',
        color: 'border-fuchsia-400 text-fuchsia-300',
      };

    case 'SHREDDER':
      return {
        id,
        name: 'シュレッダー',
        description: '今すぐ50%の確率で相手のスキルをランダムに一つ削除する。',
        icon: '✂️',
        tag: '破壊',
        color: 'border-rose-400 text-rose-300',
      };

    case 'PURE_MALICE':
      return {
        id,
        name: '純粋な悪意',
        description: '獲得時、相手にランダムなデバフスキルを1つ強制付与する。(発動後消滅)',
        icon: '😈',
        tag: '妨害',
        color: 'border-purple-600 text-purple-300',
        skillType: 'BUFF',
      };

    // --- 新規スキル: デバフ ---
    case 'BOUHATSU':
      return {
        id,
        name: '暴発',
        description: '役が出て確定した時に+5%の確率で勝手にサイコロが吹っ飛んで再判定される。(重複強化)',
        icon: '💥',
        tag: 'デバフ',
        color: 'border-red-600 text-red-400',
        skillType: 'DEBUFF',
        isStackable: true,
      };

    case 'RANBOU':
      return {
        id,
        name: '乱暴',
        description: '自分の各サイコロのションベン率+5%。(重複強化)',
        icon: '🤬',
        tag: 'デバフ',
        color: 'border-orange-600 text-orange-400',
        skillType: 'DEBUFF',
        isStackable: true,
      };

    case 'MOUMOKU':
      return {
        id,
        name: '盲目',
        description: 'ラウンド開始時、+5%の確率で全てのサイコロが真っ黒になり出目が見えなくなる。(そのラウンド中持続・重複強化)',
        icon: '🕶️',
        tag: 'デバフ',
        color: 'border-zinc-700 text-zinc-400',
        skillType: 'DEBUFF',
        isStackable: true,
      };

    case 'SILENT_DICE': {
      const silentHand = POSSIBLE_HAND_NAMES[Math.floor(Math.random() * POSSIBLE_HAND_NAMES.length)];
      return {
        id,
        name: `沈黙のサイコロ (${silentHand})`,
        description: `自分は「${silentHand}」が無効化(目なし化)される。`,
        icon: '🤐',
        tag: 'デバフ',
        color: 'border-slate-600 text-slate-300',
        skillType: 'DEBUFF',
        selfNullifyHand: silentHand,
      };
    }

    case 'FEVER':
      return {
        id,
        name: 'フィーバー',
        description: '相手はこのラウンドで振り直せる回数が2倍になる。(重複強化)',
        icon: '🎰',
        tag: 'デバフ',
        color: 'border-amber-600 text-amber-400',
        skillType: 'DEBUFF',
        isStackable: true,
      };

    case 'COOL_DICE':
      return {
        id,
        name: 'かっこいいサイコロ',
        description: 'サイコロのデザインが全3種(漆黒金・電脳ネオン・竜血紅)からカッコよく変化する。取得の度デザインが変わり、引き換えに所持スキルをランダムで1つ没収される。(重複可)',
        icon: '✨',
        tag: 'デバフ/装飾',
        color: 'border-amber-500 text-amber-200',
        skillType: 'DEBUFF',
        isStackable: true,
      };

    case 'LIMITED_DICE':
      return {
        id,
        name: '限定サイコロ',
        description: '全3種(神聖黄金オーラ・暗黒深淵エフェクト・虹光プリズム)からサイコロにオーラやエフェクトを纏わせる。取得の度エフェクトが変化し、引き換えに自分にランダムなデバフを1つ付与される。(重複可)',
        icon: '💎',
        tag: 'デバフ/装飾',
        color: 'border-fuchsia-500 text-fuchsia-200',
        skillType: 'DEBUFF',
        isStackable: true,
      };

    // --- 新規スキル: 前提スキル付き派生強化 ---
    case 'TOFU_EXPLOSION':
      return {
        id,
        name: '爆発四散大豆加工製品豆腐',
        description: '相手に落としたお邪魔立方体が静止後に40%(+重複毎に15%)で大爆発し、周囲のサイコロを豪快に吹き飛ばす。(吹き飛んだサイコロは再判定、立方体は誘爆・重複強化)',
        icon: '🧨',
        tag: '派生強化',
        color: 'border-yellow-500 text-yellow-300',
        skillType: 'EVOLUTION',
        isStackable: true,
        prerequisiteSkillId: 'OBSTACLE_CUBE',
      };

    case 'PHANTOM_THIEF':
      return {
        id,
        name: '大怪盗',
        description: '「拾得物横領罪」で盗むスキルにデバフスキルが含まれなくなる。',
        icon: '🎩',
        tag: '派生強化',
        color: 'border-purple-500 text-purple-300',
        skillType: 'EVOLUTION',
        prerequisiteSkillId: 'EMBEZZLEMENT',
      };

    case 'HOMERUN_BALL':
      return {
        id,
        name: 'ホームランボール',
        description: '相手がションベンをした時、そのサイコロがこちらのステージに飛んでくる。(最良の役で自動再判定)',
        icon: '🛸',
        tag: '派生強化',
        color: 'border-cyan-500 text-cyan-300',
        skillType: 'EVOLUTION',
        prerequisiteSkillId: 'HOMERUN',
      };

    case 'PHANTOM_VISION':
      return {
        id,
        name: 'ファントムビジョン',
        description: '幻覚本来の確率とは別に、相手のスキル選択肢に現れたデバフがランダムなバフに見える確率それぞれ+20%。(各選択肢個別判定・重複強化)',
        icon: '👁️‍🗨️',
        tag: '派生強化',
        color: 'border-indigo-500 text-indigo-300',
        skillType: 'EVOLUTION',
        prerequisiteSkillId: 'HALLUCINOGEN',
        isStackable: true,
      };
  }
}

export const ALL_SKILL_IDS: SkillId[] = [
  'OBSTACLE_CUBE',
  'VIP_PRIVILEGE',
  'CHANCE_BREAKER',
  'RIGGED_DICE',
  'BLINDING',
  'DESTINY_BOND',
  'MORE_DICE',
  'EXPELLIARMUS',
  'CHANGE_KEEP',
  'EMBEZZLEMENT',
  'HALLUCINOGEN',
  'DIRTY_TRICK',
  'LUCKY_NUMBER',
  'STRATEGIC_CHOICE',
  'NO_DICE_ABOVE',
  'HOMERUN',
  'NANIKAS',
  'SHREDDER',
  'PURE_MALICE',
  'BOUHATSU',
  'RANBOU',
  'MOUMOKU',
  'SILENT_DICE',
  'FEVER',
  'COOL_DICE',
  'LIMITED_DICE',
  'TOFU_EXPLOSION',
  'PHANTOM_THIEF',
  'HOMERUN_BALL',
  'PHANTOM_VISION',
];

/**
 * Checks if a skill is eligible to appear for a specific player based on ownership.
 * Rule:
 * 1. Non-stackable, fixed-text skills cannot appear if already owned.
 * 2. RIGGED_DICE cannot appear if player already has 3 or more rigged dice ("4つ以上取ることはできない").
 * 3. Prerequisite skills must be currently owned to appear in choices.
 * 4. COOL_DICE requires at least 1 other skill to sacrifice.
 */
export function isSkillAvailableForPlayer(skillId: SkillId, ownedSkills: SkillInstance[]): boolean {
  if (NON_STACKABLE_FIXED_SKILL_IDS.includes(skillId) && ownedSkills.some((s) => s.id === skillId)) {
    return false;
  }

  if (skillId === 'RIGGED_DICE') {
    const riggedCount = ownedSkills.filter((s) => s.id === 'RIGGED_DICE').length;
    if (riggedCount >= 3) {
      return false;
    }
  }

  // Check prerequisite requirement
  const prereq = PREREQUISITE_MAP[skillId];
  if (prereq && !ownedSkills.some((s) => s.id === prereq)) {
    return false;
  }

  // COOL_DICE requires at least 1 valid skill to confiscate (excluding COOL_DICE, PURE_MALICE, and NANIKAS)
  if (skillId === 'COOL_DICE') {
    const confiscateCandidates = ownedSkills.filter(
      (s) => s.id !== 'COOL_DICE' && s.id !== 'PURE_MALICE' && s.id !== 'NANIKAS'
    );
    if (confiscateCandidates.length === 0) {
      return false;
    }
  }

  return true;
}

/**
 * Checks if a skill is functionally active:
 * 1. The player MUST actually own this skill (`ownedSkills.some(s => s.id === skillId)`).
 * 2. If it has a prerequisite skill, that prerequisite MUST also be currently owned.
 * If prerequisite skill is lost (e.g. shredded or sacrificed), the evolution skill becomes inactive.
 */
export function isSkillActive(skillId: SkillId, ownedSkills: SkillInstance[]): boolean {
  const hasSkill = ownedSkills.some((s) => s.id === skillId);
  if (!hasSkill) return false;
  const prereq = PREREQUISITE_MAP[skillId];
  if (!prereq) return true;
  return ownedSkills.some((s) => s.id === prereq);
}

/**
 * Calculates the active explosion chance for 爆発四散大豆加工製品豆腐 (TOFU_EXPLOSION).
 * Returns 0 if the player does not have TOFU_EXPLOSION, or if its prerequisite (OBSTACLE_CUBE) is lost.
 */
export function getTofuExplosionChance(ownedSkills: SkillInstance[]): number {
  if (!isSkillActive('TOFU_EXPLOSION', ownedSkills)) return 0;
  const count = ownedSkills.filter((s) => s.id === 'TOFU_EXPLOSION').length;
  if (count <= 0) return 0;
  return Math.min(1.0, 0.4 + (count - 1) * 0.15);
}

/**
 * Draws N unique skills from the pool tailored for a player's current owned skills.
 */
export function drawRandomSkillsForPlayer(count: number, ownedSkills: SkillInstance[]): SkillInstance[] {
  const eligibleIds = ALL_SKILL_IDS.filter((id) => isSkillAvailableForPlayer(id, ownedSkills));
  const shuffled = [...eligibleIds].sort(() => Math.random() - 0.5);
  const pickedIds = shuffled.slice(0, count);
  return pickedIds.map((id) => generateSkill(id));
}

/**
 * Returns current stack level of a skill for a player.
 */
export function getSkillLevel(skillId: SkillId, ownedSkills: SkillInstance[]): number {
  return ownedSkills.filter((s) => s.id === skillId).length;
}
