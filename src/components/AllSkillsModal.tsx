import React, { useState, useMemo } from 'react';
import { X, Search, Sparkles, BookOpen, ScrollText, Filter, ArrowUpRight, Zap, ShieldAlert, Shield, Wand2, Skull } from 'lucide-react';
import { SkillId, ALL_SKILL_IDS, STACKABLE_SKILL_IDS, NON_STACKABLE_FIXED_SKILL_IDS, PREREQUISITE_MAP, DEBUFF_SKILL_IDS, generateSkill } from '../types/skills';

interface AllSkillsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenOwnedSkills?: () => void;
}

type SkillCategory = 'all' | 'cheat_special' | 'buff' | 'interference' | 'evolution' | 'debuff' | 'cosmetic';

interface SkillCatalogItem {
  id: SkillId;
  name: string;
  category: SkillCategory;
  categoryLabel: string;
  categoryBadgeColor: string;
  icon: string;
  tag: string;
  typeBadge: string;
  typeBadgeColor: string;
  description: string;
  details: string;
  prerequisiteName?: string;
  isStackable: boolean;
  isSingleUse?: boolean;
}

const CATALOG_DATA: SkillCatalogItem[] = [
  // --- 特殊・イカサマ ---
  {
    id: 'CHANGE_KEEP',
    name: 'チェンジ！',
    category: 'cheat_special',
    categoryLabel: '特殊・技術',
    categoryBadgeColor: 'bg-emerald-950/80 border-emerald-500/50 text-emerald-300',
    icon: '🔄',
    tag: '技術',
    typeBadge: '1枚限定 (永続)',
    typeBadgeColor: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
    description: '振り直す際、サイコロを1個または2個キープして残りを振り直すことが可能になる。(落下衝突に注意)',
    details: '「1と1をキープしてピンゾロを狙う」「4と5をキープしてシゴロを狙う」など、チンチロの確率を大幅に操作できる最強格スキル。キープしたダイスも他のダイスと物理衝突して動く場合があります。',
    isStackable: false,
  },
  {
    id: 'RIGGED_DICE',
    name: 'イカサマサイコロ [1〜6]',
    category: 'cheat_special',
    categoryLabel: 'イカサマ',
    categoryBadgeColor: 'bg-rose-950/80 border-rose-500/50 text-rose-300',
    icon: '🎲',
    tag: 'イカサマ',
    typeBadge: '最大3個まで',
    typeBadgeColor: 'bg-rose-500/20 text-rose-300 border-rose-500/40',
    description: '全面が特定の値(1〜6)になっているサイコロを1個獲得する。(最大3個まで所持可能)',
    details: 'ドラフト時に1〜6のいずれかの目が割り振られます。「1」ならピンゾロ・ヒフミ、「6」なら6の目や高ゾロ目が狙いやすくなります。3個すべて揃えると毎投擲確定役という規格外の威力を発揮します。',
    isStackable: false,
  },
  {
    id: 'EXPELLIARMUS',
    name: 'エクスペリアームズ！',
    category: 'cheat_special',
    categoryLabel: 'アクティブ呪文',
    categoryBadgeColor: 'bg-yellow-950/80 border-yellow-500/50 text-yellow-300',
    icon: '🪄',
    tag: '呪文',
    typeBadge: '回数チャージ制 (+1回)',
    typeBadgeColor: 'bg-yellow-500/20 text-yellow-300 border-yellow-500/40',
    description: '+1回分武装解除呪文を獲得！好きなタイミングで発動し、相手のサイコロを上に吹っ飛ばし再判定させる。',
    details: '相手がピンゾロやシゴロなどの強役を出した直後に発動して、無理やり目なしやションベンへ突き落とせる最強のカウンター呪文。ドラフトで取るたびに使用可能回数がストックされます。',
    isStackable: false,
  },
  {
    id: 'NO_DICE_ABOVE',
    name: '天はサイコロの上にサイコロを作らず...',
    category: 'cheat_special',
    categoryLabel: '特殊・無効化',
    categoryBadgeColor: 'bg-amber-950/80 border-amber-500/50 text-amber-300',
    icon: '⚖️',
    tag: '無効化',
    typeBadge: 'ランダム役相殺',
    typeBadgeColor: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
    description: '自分は特定の役が無効化(目なし化)され、相手も別の特定の役が無効化される。',
    details: '獲得時に自分と相手それぞれ異なる無効化役（ピンゾロ・シゴロ・6の目など）がランダムに決定されます。相手の得意な役を封殺できる一方、自分も役が1つ消える両刃の剣です。',
    isStackable: false,
  },

  // --- 強化・バフ ---
  {
    id: 'VIP_PRIVILEGE',
    name: 'VIP特典',
    category: 'buff',
    categoryLabel: '強化・バフ',
    categoryBadgeColor: 'bg-amber-950/80 border-amber-500/50 text-amber-300',
    icon: '👑',
    tag: '強化',
    typeBadge: '重複強化 (Lv制)',
    typeBadgeColor: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
    description: 'ラウンド開始時、+15%の確率で振り直し回数+1。100%毎に確定+1、余剰確率でさらに+1。(重複強化)',
    details: '通常は各ラウンド3回までの投擲回数を増やし、目なしで終わる事故を防止します。重複するごとに確率が15%ずつ加算され、Lv7(105%)で確定+1回＆5%でさらに+1回となります。',
    isStackable: true,
  },
  {
    id: 'CHANCE_BREAKER',
    name: 'チャンスブレイカー',
    category: 'buff',
    categoryLabel: '強化・妨害',
    categoryBadgeColor: 'bg-purple-950/80 border-purple-500/50 text-purple-300',
    icon: '⚡',
    tag: '妨害',
    typeBadge: '重複強化 (Lv制)',
    typeBadgeColor: 'bg-purple-500/20 text-purple-300 border-purple-500/40',
    description: 'ラウンド開始時、+15%の確率で相手の振り直し回数-1。100%毎に確定-1、余剰確率でさらに-1。(最低1回は保障)',
    details: '相手の手数を直接削り、目なし（0点）でラウンドを終わらせる確率を跳ね上げます。相手がVIP特典を持っていなければ強烈なテンポ有利を握れます。',
    isStackable: true,
  },
  {
    id: 'MORE_DICE',
    name: '多くのサイコロ、多くの可能性。',
    category: 'buff',
    categoryLabel: '強化・バフ',
    categoryBadgeColor: 'bg-cyan-950/80 border-cyan-500/50 text-cyan-300',
    icon: '✨',
    tag: '強化',
    typeBadge: '重複強化 (Lv制)',
    typeBadgeColor: 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40',
    description: '振る際、+10%でサイコロが4個になる。最も役が高くなる3個で自動判定。(重複強化)',
    details: 'サイコロが1個増えて4個で振れるようになります。4個の中から自動的に最も高い役（ピンゾロ・ゾロ目・高出目）となる3個が抽出されて判定されるため、役の成立確率が劇的に向上します。',
    isStackable: true,
  },
  {
    id: 'STRATEGIC_CHOICE',
    name: '戦略的選択',
    category: 'buff',
    categoryLabel: '強化・選択',
    categoryBadgeColor: 'bg-blue-950/80 border-blue-500/50 text-blue-300',
    icon: '📜',
    tag: '選択',
    typeBadge: '重複強化 (Lv制)',
    typeBadgeColor: 'bg-blue-500/20 text-blue-300 border-blue-500/40',
    description: '次回以降のスキル選択肢が+1個増える。(重複強化)',
    details: '通常3枚提示されるスキルドラフトのカードが4枚、5枚と増加します。欲しいキーパーツ（チェンジ、イカサマ、豆腐など）やシナジー前提スキルを引き当てる確率が永続的に上がります。',
    isStackable: true,
  },
  {
    id: 'LUCKY_NUMBER',
    name: 'ラッキーナンバー',
    category: 'buff',
    categoryLabel: '強化・ボーナス',
    categoryBadgeColor: 'bg-emerald-950/80 border-emerald-500/50 text-emerald-300',
    icon: '🍀',
    tag: 'ボーナス',
    typeBadge: '指定役ボーナス',
    typeBadgeColor: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
    description: '指定された役（ピンゾロ、シゴロ、4の目など）を出して勝利した際、勝利数を+2獲得できる。',
    details: '獲得時にランダムで対象の役が決定されます。「チェンジ！」や「イカサマサイコロ」と組み合わせることで狙い撃ちし、1ラウンドで一気にマッチポイントへ王手をかけることができます。',
    isStackable: false,
  },
  {
    id: 'HOMERUN',
    name: 'ホームラン',
    category: 'buff',
    categoryLabel: '強化・妨害',
    categoryBadgeColor: 'bg-orange-950/80 border-orange-500/50 text-orange-300',
    icon: '⚾',
    tag: '場外',
    typeBadge: '重複強化 (Lv制)',
    typeBadgeColor: 'bg-orange-500/20 text-orange-300 border-orange-500/40',
    description: '相手が振る際、各サイコロが+2.5%で場外へ吹っ飛び「ションベン(欠損)」になる。(重複強化)',
    details: '相手のダイスを場外へ吹き飛ばします。チンチロではションベンは即敗北となるため、スタックするほど相手は振るだけで自爆する恐怖を背負うことになります。上位スキル「ホームランボール」の前提スキルです。',
    isStackable: true,
  },

  // --- 妨害・即時 ---
  {
    id: 'OBSTACLE_CUBE',
    name: 'お邪魔立方体',
    category: 'interference',
    categoryLabel: '妨害・ギミック',
    categoryBadgeColor: 'bg-zinc-800 border-zinc-600 text-zinc-200',
    icon: '🧊',
    tag: '妨害',
    typeBadge: '重複強化 (Lv制)',
    typeBadgeColor: 'bg-zinc-700/50 text-zinc-200 border-zinc-500/40',
    description: '目無しの度、50%(+重複毎に10%)で相手のサイコロの上から純白の邪魔な立方体を高速回転させながら落とす。(重複強化)',
    details: '目なしを出した際に相手の丼へ巨大な重い立方体を投下し、相手ダイスの軌道を乱します。Lv6で100%確定投下。さらに上位スキル「爆発四散大豆加工製品豆腐」を取得すると爆弾へと進化します。',
    isStackable: true,
  },
  {
    id: 'EMBEZZLEMENT',
    name: '拾得物横領罪',
    category: 'interference',
    categoryLabel: '妨害・強奪',
    categoryBadgeColor: 'bg-indigo-950/80 border-indigo-500/50 text-indigo-300',
    icon: '🕵️',
    tag: '強奪',
    typeBadge: '重複強化 (Lv制)',
    typeBadgeColor: 'bg-indigo-500/20 text-indigo-300 border-indigo-500/40',
    description: '相手がスキルを選んだ際、+15%の確率で自分もそのスキルを獲得する。(重複強化)',
    details: '相手が獲得した強力なスキルをそのまま横領（コピー）して自分のものにします。重複するごとに横領確率が+15%上昇。上位スキル「大怪盗」を取得するとデバフ横領事故を完全無効化できます。',
    isStackable: true,
  },
  {
    id: 'HALLUCINOGEN',
    name: '幻覚剤',
    category: 'interference',
    categoryLabel: '妨害・心理戦',
    categoryBadgeColor: 'bg-pink-950/80 border-pink-500/50 text-pink-300',
    icon: '🍄',
    tag: '妨害',
    typeBadge: '重複強化 (Lv制)',
    typeBadgeColor: 'bg-pink-500/20 text-pink-300 border-pink-500/40',
    description: '相手がスキル選択時、+15%で別のスキルに見える偽装を施す。(選択後に判明・重複強化)',
    details: '相手のドラフト画面でスキル名・アイコン・説明を別のスキルにすり替えます。選んだ直後に正体が露見し、相手の目論見を大きく狂わせます。上位スキル「ファントムビジョン」の前提スキルです。',
    isStackable: true,
  },
  {
    id: 'DIRTY_TRICK',
    name: '完全に卑怯',
    category: 'interference',
    categoryLabel: '妨害・即時',
    categoryBadgeColor: 'bg-red-950/80 border-red-600/50 text-red-300',
    icon: '🔪',
    tag: '卑怯',
    typeBadge: '1枚限定 (獲得時即時)',
    typeBadgeColor: 'bg-red-500/20 text-red-300 border-red-500/40',
    description: '獲得時、相手の勝利数が自分より1勝でも多ければ、相手の勝利数を1減らす。',
    details: '負けている時の逆転救済スキル。相手のマッチポイントを阻止し、点差を一気に縮めます。自分が同点またはリードしている場合は発動しません。',
    isStackable: false,
  },
  {
    id: 'SHREDDER',
    name: 'シュレッダー',
    category: 'interference',
    categoryLabel: '妨害・破壊',
    categoryBadgeColor: 'bg-rose-950/80 border-rose-500/50 text-rose-300',
    icon: '✂️',
    tag: '破壊',
    typeBadge: '即時判定 (50%)',
    typeBadgeColor: 'bg-rose-500/20 text-rose-300 border-rose-500/40',
    description: '今すぐ50%の確率で相手のスキルをランダムに一つ削除する。',
    details: '獲得した瞬間に判定。相手の「チェンジ！」や「イカサマサイコロ」などの主力スキルを破壊できれば試合を一気に掌握できます。相手の使い切りスキル（純粋な悪意、何かs）は対象外です。',
    isStackable: false,
  },
  {
    id: 'NANIKAS',
    name: '何かs',
    category: 'interference',
    categoryLabel: '特殊・ガチャ',
    categoryBadgeColor: 'bg-fuchsia-950/80 border-fuchsia-500/50 text-fuchsia-300',
    icon: '🎁',
    tag: 'ガチャ',
    typeBadge: '使い切り (発動後消滅)',
    typeBadgeColor: 'bg-fuchsia-500/20 text-fuchsia-300 border-fuchsia-500/40',
    description: '獲得時、ランダムなスキルを1〜3個手に入れる。(発動後消滅)',
    details: '獲得した瞬間にランダムなスキルが1〜3個抽選され、即座にインベントリへ付与されます。「何かs」自身は抽選から除外されており、発動後は手持ちに残らず消滅するため、スキル没収の盾には使えません。',
    isStackable: false,
    isSingleUse: true,
  },
  {
    id: 'PURE_MALICE',
    name: '純粋な悪意',
    category: 'interference',
    categoryLabel: '妨害・即時',
    categoryBadgeColor: 'bg-purple-950/80 border-purple-600/50 text-purple-300',
    icon: '😈',
    tag: '妨害',
    typeBadge: '使い切り (発動後消滅)',
    typeBadgeColor: 'bg-purple-500/20 text-purple-300 border-purple-500/40',
    description: '獲得時、相手にランダムなデバフスキルを1つ強制付与する。(発動後消滅)',
    details: '相手に「乱暴」「暴発」「盲目」「沈黙のサイコロ」「フィーバー」のいずれかを確定で押し付けます。自分にはデメリットがなく、発動後は手持ちに残らず即消滅するため、スキル没収の対象にもなりません。',
    isStackable: false,
    isSingleUse: true,
  },
  {
    id: 'BLINDING',
    name: '目潰し！',
    category: 'interference',
    categoryLabel: '妨害・視界妨害',
    categoryBadgeColor: 'bg-zinc-800 border-zinc-600 text-zinc-300',
    icon: '👁️',
    tag: '妨害',
    typeBadge: '重複強化 (Lv制)',
    typeBadgeColor: 'bg-zinc-700/50 text-zinc-300 border-zinc-500/40',
    description: '相手が振る際、各サイコロが+5%で真っ黒な立方体(全面に白い？マーク)になる。(重複強化)',
    details: '相手のサイコロの表面を真っ黒＆白ハテナに変化させます。内部的な出目はそのままですが、相手は目視で出目が確認できなくなり、キープや役の状況判断に大きな混乱をもたらします。',
    isStackable: true,
  },
  {
    id: 'DESTINY_BOND',
    name: 'みちづれ',
    category: 'interference',
    categoryLabel: '妨害・逆転',
    categoryBadgeColor: 'bg-red-950/80 border-red-500/50 text-red-300',
    icon: '💀',
    tag: '逆転',
    typeBadge: '重複強化 (Lv制)',
    typeBadgeColor: 'bg-red-500/20 text-red-300 border-red-500/40',
    description: '自分が「ヒフミ (1-2-3)」で確定した際、30%で相手もヒフミに強制変化して道連れにする。(重複強化)',
    details: 'チンチロ最弱の役であるヒフミ（2倍払い/即負け）を引いてしまった時の保険スキル。相手も巻き込んでヒフミに書き換えることで、引き分けまたは相殺へと持ち込みます。',
    isStackable: true,
  },

  // --- 派生・進化スキル ---
  {
    id: 'TOFU_EXPLOSION',
    name: '爆発四散大豆加工製品豆腐',
    category: 'evolution',
    categoryLabel: '派生進化',
    categoryBadgeColor: 'bg-amber-950/80 border-yellow-500/50 text-yellow-300',
    icon: '🧨',
    tag: '派生進化',
    typeBadge: '要: お邪魔立方体',
    typeBadgeColor: 'bg-yellow-500/20 text-yellow-300 border-yellow-500/40',
    prerequisiteName: 'お邪魔立方体',
    description: '相手に落としたお邪魔立方体が静止後に40%(+重複毎に15%)で大爆発し、周囲のサイコロを豪快に吹き飛ばす。(重複強化)',
    details: '「お邪魔立方体」を所持している時のみ出現。落下した立方体が静止した瞬間、ド派手な爆風とともに周囲のダイスを吹き飛ばし、出目を強制的に再判定・ションベンに塗り替えます。立方体同士は連鎖誘爆します。',
    isStackable: true,
  },
  {
    id: 'PHANTOM_THIEF',
    name: '大怪盗',
    category: 'evolution',
    categoryLabel: '派生進化',
    categoryBadgeColor: 'bg-purple-950/80 border-purple-500/50 text-purple-300',
    icon: '🎩',
    tag: '派生進化',
    typeBadge: '要: 拾得物横領罪',
    typeBadgeColor: 'bg-purple-500/20 text-purple-300 border-purple-500/40',
    prerequisiteName: '拾得物横領罪',
    description: '「拾得物横領罪」で盗むスキルにデバフスキルが含まれなくなる。',
    details: '「拾得物横領罪」を所持している時のみ出現。相手が選んだスキルがデバフ（乱暴・暴発など）だった場合、横領を自動的に見送り、強力なバフスキルだけをノーリスクで盗み取る泥棒コンボが完成します。',
    isStackable: false,
  },
  {
    id: 'HOMERUN_BALL',
    name: 'ホームランボール',
    category: 'evolution',
    categoryLabel: '派生進化',
    categoryBadgeColor: 'bg-cyan-950/80 border-cyan-500/50 text-cyan-300',
    icon: '🛸',
    tag: '派生進化',
    typeBadge: '要: ホームラン',
    typeBadgeColor: 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40',
    prerequisiteName: 'ホームラン',
    description: '相手がションベンをした時、そのサイコロがこちらのステージに飛んでくる。(最良の役で自動再判定)',
    details: '「ホームラン」を所持している時のみ出現。相手がションベンした球が追加ダイスとして相手側から手元に降ってきます。相手の自爆を誘発しつつ、こちらはダイス数増加で圧倒できる凶悪なシナジーです。',
    isStackable: false,
  },
  {
    id: 'PHANTOM_VISION',
    name: 'ファントムビジョン',
    category: 'evolution',
    categoryLabel: '派生進化',
    categoryBadgeColor: 'bg-indigo-950/80 border-indigo-500/50 text-indigo-300',
    icon: '👁️‍🗨️',
    tag: '派生進化',
    typeBadge: '要: 幻覚剤',
    typeBadgeColor: 'bg-indigo-500/20 text-indigo-300 border-indigo-500/40',
    prerequisiteName: '幻覚剤',
    description: '幻覚本来の確率とは別に、相手のスキル選択肢に現れたデバフがランダムなバフに見える確率それぞれ+20%。(重複強化)',
    details: '「幻覚剤」を所持している時のみ出現。相手のドラフト選択肢に潜む害悪デバフ（乱暴、暴発など）が、あたかも強力なバフスキルであるかのように偽装され、相手に罠を踏ませやすくなります。',
    isStackable: true,
  },

  // --- デバフ系 ---
  {
    id: 'BOUHATSU',
    name: '暴発',
    category: 'debuff',
    categoryLabel: 'デバフ',
    categoryBadgeColor: 'bg-red-950/80 border-red-600/50 text-red-400',
    icon: '💥',
    tag: 'デバフ',
    typeBadge: '重複強化 (Lv制)',
    typeBadgeColor: 'bg-red-600/20 text-red-400 border-red-500/40',
    description: '役が出て確定した時に+5%の確率で勝手にサイコロが吹っ飛んで再判定される。(重複強化)',
    details: 'せっかくピンゾロやシゴロなどの高役が出ても、確定直後にサイコロが突如吹き飛び、目なしやションベンに塗り替えられてしまう危険なデバフです。',
    isStackable: true,
  },
  {
    id: 'RANBOU',
    name: '乱暴',
    category: 'debuff',
    categoryLabel: 'デバフ',
    categoryBadgeColor: 'bg-orange-950/80 border-orange-600/50 text-orange-400',
    icon: '🤬',
    tag: 'デバフ',
    typeBadge: '重複強化 (Lv制)',
    typeBadgeColor: 'bg-orange-600/20 text-orange-400 border-orange-500/40',
    description: '自分の各サイコロのションベン率+5%。(重複強化)',
    details: 'サイコロを振った際に勢い余って丼から飛び出す確率が上昇します。チンチロではションベンは即敗北となるため、非常に致命的なデバフです。',
    isStackable: true,
  },
  {
    id: 'MOUMOKU',
    name: '盲目',
    category: 'debuff',
    categoryLabel: 'デバフ',
    categoryBadgeColor: 'bg-zinc-800 border-zinc-700 text-zinc-400',
    icon: '🕶️',
    tag: 'デバフ',
    typeBadge: '重複強化 (Lv制)',
    typeBadgeColor: 'bg-zinc-700/50 text-zinc-400 border-zinc-600/40',
    description: 'ラウンド開始時、+5%の確率で全てのサイコロが真っ黒(？マーク)になり出目が見えなくなる。(重複強化)',
    details: '自分自身のサイコロが真っ黒になり、出目が確認できなくなります。チェンジ！でのキープ判断や戦況把握が困難になります。',
    isStackable: true,
  },
  {
    id: 'SILENT_DICE',
    name: '沈黙のサイコロ',
    category: 'debuff',
    categoryLabel: 'デバフ',
    categoryBadgeColor: 'bg-slate-900 border-slate-700 text-slate-300',
    icon: '🤐',
    tag: 'デバフ',
    typeBadge: '特定役無効化',
    typeBadgeColor: 'bg-slate-700/50 text-slate-300 border-slate-600/40',
    description: '自分は特定の役が無効化(目なし化)される。',
    details: '付与された瞬間に指定された役（ピンゾロ、アラシ、シゴロなど）が出ても無効化され、「目なし」として扱われてしまいます。',
    isStackable: false,
  },
  {
    id: 'FEVER',
    name: 'フィーバー',
    category: 'debuff',
    categoryLabel: 'デバフ (相手利敵)',
    categoryBadgeColor: 'bg-amber-950/80 border-amber-600/50 text-amber-400',
    icon: '🎰',
    tag: 'デバフ',
    typeBadge: '1R限定 (相手2倍)',
    typeBadgeColor: 'bg-amber-600/20 text-amber-400 border-amber-500/40',
    description: '相手はこのラウンドで振り直せる回数が2倍になる。(重複強化)',
    details: '持っている側ではなく、対戦相手の振り直し可能回数が2倍に跳ね上がる利敵デバフ。相手に高役を粘り出されやすくなります。1ラウンドのみ有効です。',
    isStackable: true,
  },

  // --- 装飾・見た目 ---
  {
    id: 'COOL_DICE',
    name: 'かっこいいサイコロ',
    category: 'cosmetic',
    categoryLabel: '装飾・ロマン',
    categoryBadgeColor: 'bg-amber-950/80 border-amber-500/50 text-amber-200',
    icon: '✨',
    tag: '装飾',
    typeBadge: '見た目3種変化 (代償: スキル1個没収)',
    typeBadgeColor: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
    description: 'サイコロのデザインが全3種(漆黒ゴールド・電脳ネオン・竜血紅)から変化。取得の度にデザインが変わり、代償として手持ちスキルを1つ没収される。',
    details: '美麗なダイステクスチャへと切り替わります。重複取得するたびに未所持のスタイルへランダムに変化します。没収対象として「純粋な悪意」「何かs」は選ばれません。',
    isStackable: true,
  },
  {
    id: 'LIMITED_DICE',
    name: '限定サイコロ',
    category: 'cosmetic',
    categoryLabel: '装飾・ロマン',
    categoryBadgeColor: 'bg-fuchsia-950/80 border-fuchsia-500/50 text-fuchsia-200',
    icon: '💎',
    tag: '装飾',
    typeBadge: 'オーラ3種変化 (代償: デバフ付与)',
    typeBadgeColor: 'bg-fuchsia-500/20 text-fuchsia-300 border-fuchsia-500/40',
    description: '全3種(神聖黄金オーラ・深淵暗黒オーラ・虹光プリズムオーラ)と星屑エフェクトを纏う。代償として自身にランダムなデバフが1つ付与される。',
    details: 'ダイス表面に煌めく光彩と、軌道上に星のエフェクトが散らばる極上エフェクト。重複取得するたびに未所持のエフェクトへランダムに変化します。',
    isStackable: true,
  },
];

const CATEGORY_TABS: { id: SkillCategory; label: string; count: number }[] = [
  { id: 'all', label: 'すべて', count: CATALOG_DATA.length },
  { id: 'cheat_special', label: '👑 特殊・イカサマ', count: CATALOG_DATA.filter((s) => s.category === 'cheat_special').length },
  { id: 'buff', label: '⚡ 強化・バフ', count: CATALOG_DATA.filter((s) => s.category === 'buff').length },
  { id: 'interference', label: '⚔️ 妨害・即時', count: CATALOG_DATA.filter((s) => s.category === 'interference').length },
  { id: 'evolution', label: '🧬 派生・進化', count: CATALOG_DATA.filter((s) => s.category === 'evolution').length },
  { id: 'debuff', label: '⚠️ デバフ', count: CATALOG_DATA.filter((s) => s.category === 'debuff').length },
  { id: 'cosmetic', label: '💎 装飾・ロマン', count: CATALOG_DATA.filter((s) => s.category === 'cosmetic').length },
];

export const AllSkillsModal: React.FC<AllSkillsModalProps> = ({
  isOpen,
  onClose,
  onOpenOwnedSkills,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<SkillCategory>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  const filteredSkills = useMemo(() => {
    return CATALOG_DATA.filter((skill) => {
      // Category filter
      if (selectedCategory !== 'all' && skill.category !== selectedCategory) {
        return false;
      }
      // Search query filter
      if (searchQuery.trim()) {
        const query = searchQuery.trim().toLowerCase();
        const matchesName = skill.name.toLowerCase().includes(query);
        const matchesDesc = skill.description.toLowerCase().includes(query);
        const matchesDetails = skill.details.toLowerCase().includes(query);
        const matchesTag = skill.tag.toLowerCase().includes(query);
        const matchesPrereq = skill.prerequisiteName?.toLowerCase().includes(query) ?? false;
        return matchesName || matchesDesc || matchesDetails || matchesTag || matchesPrereq;
      }
      return true;
    });
  }, [selectedCategory, searchQuery]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/85 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="relative w-full max-w-4xl bg-[#0d0f14] border border-zinc-700/80 rounded-2xl flex flex-col max-h-[92vh] shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 bg-black/60 border-b border-zinc-800 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-amber-400/10 border border-amber-400/30 flex items-center justify-center text-amber-400 shadow-xs">
              <BookOpen className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="font-black text-base sm:text-lg text-white tracking-wide">
                  全スキル図鑑・効果一覧
                </h2>
                <span className="px-2 py-0.5 rounded-full bg-amber-400/20 text-amber-300 border border-amber-400/40 text-[11px] font-mono font-bold">
                  全{CATALOG_DATA.length}種
                </span>
              </div>
              <p className="text-[11px] text-zinc-400">
                ゲーム内に登場する全スキルの仕様・重複強化・前提条件・確率の詳細
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {onOpenOwnedSkills && (
              <button
                onClick={() => {
                  onClose();
                  onOpenOwnedSkills();
                }}
                className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-xs font-bold text-zinc-200 border border-zinc-700 transition-all cursor-pointer"
                title="現在の所持スキルを確認する"
              >
                <ScrollText className="w-3.5 h-3.5 text-blue-400" />
                <span>所持スキル一覧へ</span>
              </button>
            )}
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Search & Category Filter Toolbar */}
        <div className="p-3 sm:px-5 sm:py-3 bg-zinc-950/80 border-b border-zinc-800/80 flex flex-col gap-2.5 shrink-0">
          {/* Search Bar */}
          <div className="relative w-full">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="スキル名、効果、キーワード（例: ションベン、ピンゾロ、前提、爆発...）で検索"
              className="w-full pl-9 pr-9 py-2 bg-zinc-900 border border-zinc-700/80 rounded-xl text-xs sm:text-sm text-white placeholder-zinc-500 focus:outline-hidden focus:border-amber-400/80 focus:ring-1 focus:ring-amber-400/40 transition-all"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-white text-xs p-1"
              >
                ✕
              </button>
            )}
          </div>

          {/* Category Tabs */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs scrollbar-none">
            {CATEGORY_TABS.map((tab) => {
              const isActive = selectedCategory === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setSelectedCategory(tab.id)}
                  className={`px-3 py-1.5 rounded-lg font-bold whitespace-nowrap transition-all flex items-center gap-1.5 cursor-pointer ${
                    isActive
                      ? 'bg-amber-400 text-black shadow-md shadow-amber-400/20 font-black'
                      : 'bg-zinc-900 text-zinc-300 hover:bg-zinc-800 hover:text-white border border-zinc-800'
                  }`}
                >
                  <span>{tab.label}</span>
                  <span
                    className={`px-1.5 py-0.2 rounded-full text-[10px] font-mono ${
                      isActive ? 'bg-black/30 text-black font-bold' : 'bg-black/50 text-zinc-400'
                    }`}
                  >
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Skills Grid List */}
        <div className="flex-1 overflow-y-auto p-3 sm:p-5 space-y-3">
          {filteredSkills.length === 0 ? (
            <div className="py-16 text-center flex flex-col items-center justify-center gap-2">
              <span className="text-3xl opacity-40">🔍</span>
              <p className="text-sm font-bold text-zinc-400">該当するスキルが見つかりません</p>
              <p className="text-xs text-zinc-500">
                検索キーワードまたは選択中のカテゴリを変更してください。
              </p>
              <button
                onClick={() => {
                  setSelectedCategory('all');
                  setSearchQuery('');
                }}
                className="mt-2 px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-xs text-amber-300 font-bold"
              >
                すべてのスキルを表示
              </button>
            </div>
          ) : (
            filteredSkills.map((skill) => (
              <div
                key={skill.id}
                className="p-3.5 sm:p-4 rounded-xl bg-zinc-900/70 border border-zinc-800 hover:border-zinc-700 transition-all flex flex-col gap-2.5 shadow-sm group"
              >
                {/* Header row */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className="text-2xl drop-shadow-sm">{skill.icon}</span>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="font-black text-sm sm:text-base text-white group-hover:text-amber-200 transition-colors">
                        {skill.name}
                      </h3>
                      <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold border ${skill.categoryBadgeColor}`}>
                        {skill.categoryLabel}
                      </span>
                    </div>
                  </div>

                  {/* Badges */}
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold font-mono border ${skill.typeBadgeColor}`}>
                      {skill.typeBadge}
                    </span>
                  </div>
                </div>

                {/* Main Description */}
                <p className="text-xs sm:text-sm text-zinc-200 leading-relaxed font-medium pl-1">
                  {skill.description}
                </p>

                {/* Deep Details & Mechanics */}
                <div className="p-2.5 rounded-lg bg-black/40 border border-white/5 text-[11px] sm:text-xs text-zinc-400 space-y-1.5">
                  <p className="leading-relaxed">
                    <span className="text-zinc-300 font-bold">💡 仕様詳細: </span>
                    {skill.details}
                  </p>

                  {/* Prerequisite banner */}
                  {skill.prerequisiteName && (
                    <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-purple-950/60 border border-purple-500/40 text-purple-300 text-[11px] font-bold">
                      <ArrowUpRight className="w-3 h-3 text-purple-400" />
                      <span>出現条件: 前提スキル『{skill.prerequisiteName}』を所持している場合にのみドラフト候補に出現</span>
                    </div>
                  )}
                </div>
              </div>
            ))
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 bg-black/70 border-t border-zinc-800 flex items-center justify-between shrink-0">
          <div className="text-xs text-zinc-400 font-mono">
            表示中: <span className="font-bold text-amber-400">{filteredSkills.length}</span> / {CATALOG_DATA.length} 種
          </div>
          <div className="flex items-center gap-2">
            {onOpenOwnedSkills && (
              <button
                onClick={() => {
                  onClose();
                  onOpenOwnedSkills();
                }}
                className="sm:hidden px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-xs font-bold text-zinc-200 border border-zinc-700 transition-all cursor-pointer"
              >
                所持スキル一覧
              </button>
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
    </div>
  );
};
