export const WEREWOLF_BOARDS = {
  classic: {
    id: 'classic',
    name: '预女猎经典',
    badge: '经典必玩',
    summary: '狼人 + 预言家 + 女巫 + 猎人 + 村民，最纯粹的逻辑与发言对抗。',
    recommended: '6-12人',
  },
  baichi: {
    id: 'baichi',
    name: '预女猎白',
    badge: '12人标准神板',
    summary: '加入「白痴」：白天被公投放逐时可翻牌免疫出局（之后失去投票权），极大丰富好人站边博弈。',
    recommended: '7-12人',
  },
  guard: {
    id: 'guard',
    name: '预女猎守',
    badge: '高阶烧脑',
    summary: '加入「守卫」：每晚守护一人抵挡狼刀（不可连守同一人），严格还原「同守同救＝奶穿」规则！',
    recommended: '7-12人',
  },
  wolfking: {
    id: 'wolfking',
    name: '狼王守卫',
    badge: '爆裂对抗',
    summary: '狼人阵营迎来「狼王」（被公投/枪杀出局可开枪带走一人），搭配守卫与预女猎展开巅峰对决！',
    recommended: '7-12人',
  },
};

export const MONOPOLY_MAP_LIST = [
  {
    id: 'china',
    name: '经典中国城',
    icon: '🏙️',
    desc: '苏州、杭州、成都、深圳、上海、北京等 16 座中华名城地标',
  },
  {
    id: 'world',
    name: '环游世界',
    icon: '🌍',
    desc: '东京、悉尼、罗马、巴黎、伦敦、纽约等 16 座国际大都市',
  },
  {
    id: 'island',
    name: '梦幻海岛',
    icon: '🏝️',
    desc: '椰林湾、蓝洞秘境、黄金海岸、亚特兰蒂斯等奇幻度假岛屿',
  },
];

export const GAME_CATALOG = {
  draw: {
    id: 'draw',
    name: '你画我猜',
    englishName: 'Draw & Guess',
    tagline: '灵魂画手大乱斗，脑洞全开猜词狂欢',
    description:
      '轮流担任画师，在画板上挥洒创意，其余玩家实时抢答！支持画笔、橡皮、油漆桶填充与撤销，AI 机器人也能亲自提笔作画。',
    minPlayers: 2,
    recommendedMin: 5,
    maxPlayers: 12,
    idealPlayers: 6,
    duration: '5-10 分钟',
    accent: '#FF6B4A',
    accentSoft: '#FFF0EC',
    badge: '招牌主推 · 推荐5人+',
    icon: '🎨',
    featured: true,
    rules: [
      '每轮每位玩家依次担任画师，从 3 个候选词中选择 1 个进行绘画。',
      '其他玩家根据实时笔迹输入答案猜词，越早猜中得分越高！',
      '猜中玩家的聊天将被自动屏蔽，不会向未猜中玩家剧透。',
      '画师会根据猜中自己画作的人数获得额外创作奖励分。',
    ],
  },
  monopoly: {
    id: 'monopoly',
    name: '大富翁',
    englishName: 'Rich Party · Monopoly',
    tagline: '掷骰买地建地标，三大经典地图地产争霸',
    description:
      '老少皆宜的多人财富大乱斗！包含「经典中国城」「环游世界」「梦幻海岛」三大地图，支持双骰连掷、集齐同色垄断翻倍收租、机会命运卡与免费停车奖金池！',
    minPlayers: 2,
    recommendedMin: 5,
    maxPlayers: 8,
    idealPlayers: 5,
    duration: '12-25 分钟',
    accent: '#059669',
    accentSoft: '#D1FAE5',
    badge: '2-8人 · 3大经典地图',
    icon: '🎲',
    rules: [
      '每位玩家初始持有 ¥15,000 启动资金，轮流掷两颗骰子前进，经过起点领取 ¥2,000 薪水。',
      '踩中无主地产可选择购买；再次踩中自己地产可加盖房屋/酒店（最高 3 级），集齐同色街区租金翻倍！',
      '税务与罚款会自动累积到「免费停车」奖金池，踩中免费停车即可一次性独吞全部奖池！',
      '掷出对子可获得额外一次行动（连续 3 次对子将进监狱）；资产归零破产出局，回合结束时总资产最高者胜出！',
    ],
  },
  undercover: {
    id: 'undercover',
    name: '谁是卧底',
    englishName: 'Who is the Undercover',
    tagline: '真假词条暗中博弈，一句话暴露身份',
    description:
      '超人气 5-12 人聚会推理桌游！平民与卧底拿到极为相似的词条，轮流用一句话描述自己的词语，既要让同伴认出又不能让卧底猜透，最后投票揪出潜伏者。',
    minPlayers: 5,
    recommendedMin: 5,
    maxPlayers: 12,
    idealPlayers: 6,
    duration: '8-15 分钟',
    accent: '#D97706',
    accentSoft: '#FEF3C7',
    badge: '5-12人 · 破冰神器',
    icon: '🕵️',
    rules: [
      '开局每人获得一个秘密词语：大多数人是平民（相同词），少数人是卧底（相近词），可选加入「白板」。',
      '每轮存活玩家依次用一句话描述自己的词语，不能直接说出词中的字。',
      '发言结束后全员投票放逐最可疑的人，票数最高者出局。',
      '所有卧底出局则平民胜；若卧底存活至剩余人数与平民持平（或仅剩2人）则卧底逆袭获胜！',
    ],
  },
  avalon: {
    id: 'avalon',
    name: '阿瓦隆',
    englishName: 'The Resistance: Avalon',
    tagline: '5-10人封神阵营博弈，全程无淘汰的烧脑巅峰',
    description:
      '桌游界公认最适合 5-10 人的纯推理神作！亚瑟王忠臣与莫德雷德爪牙围绕五轮任务展开智斗。梅林洞察全局却必须深藏不露，小心刺客最后一刻的致命一击！',
    minPlayers: 5,
    recommendedMin: 5,
    maxPlayers: 10,
    idealPlayers: 6,
    duration: '15-25 分钟',
    accent: '#1E40AF',
    accentSoft: '#DBEAFE',
    badge: '5-10人 · 烧脑天花板',
    icon: '⚔️',
    rules: [
      '玩家分为蓝方（梅林、派西维尔、忠臣）与红方（莫甘娜、刺客、爪牙等）。',
      '每轮队长挑选固定人数执行任务，全员公开投票赞成/反对；过半赞成即出发，连续 5 次流局红方直接获胜。',
      '出征队员秘密打出「成功」或「失败」牌（好人只能出成功）。蓝方先胜 3 轮触发「刺杀梅林」环节！',
      '若刺客准确指认梅林，红方反败为胜；否则蓝方赢得荣耀胜利！',
    ],
  },
  werewolf: {
    id: 'werewolf',
    name: '狼人杀',
    englishName: 'Werewolf Village',
    tagline: '天黑请闭眼，四大中国主流板子巅峰逻辑对决',
    description:
      '最经典的 6-12 人语言推理桌游！内置「预女猎经典」「预女猎白」「预女猎守」「狼王守卫」四大中国主流板子，完整支持白痴翻牌、守卫同守同救奶穿、狼王开枪等核心机制。',
    minPlayers: 6,
    recommendedMin: 6,
    maxPlayers: 12,
    idealPlayers: 8,
    duration: '15-30 分钟',
    accent: '#6D28D9',
    accentSoft: '#EDE9FE',
    badge: '6-12人 · 4大主流板子',
    icon: '🐺',
    rules: [
      '支持四大主流板子：预女猎经典、预女猎白（白痴免放逐）、预女猎守（守卫奶穿）、狼王守卫（狼王带人）。',
      '黑夜阶段：狼人密谋刀人，预言家查验身份，守卫守护目标，女巫可使用解药或毒药。',
      '天亮后公布昨夜出局信息并自由发言推理，随后全员公投放逐一名怀疑对象。',
      '放逐全部狼人则好人胜；狼人数量达到或超过存活好人则狼人胜！',
    ],
  },
};

export const BOT_PROFILES = [
  { nickname: '小狐狸AI', avatar: { emoji: '🦊', bg: '#FFE8D6' } },
  { nickname: '胖达侦探', avatar: { emoji: '🐼', bg: '#E5E7EB' } },
  { nickname: '橘猫画圣', avatar: { emoji: '🐱', bg: '#FEF3C7' } },
  { nickname: '柯基特工', avatar: { emoji: '🐶', bg: '#FDE68A' } },
  { nickname: '狮王队长', avatar: { emoji: '🦁', bg: '#FED7AA' } },
  { nickname: '呱呱预言家', avatar: { emoji: '🐸', bg: '#D1FAE5' } },
  { nickname: '独角兽学者', avatar: { emoji: '🦄', bg: '#F3E8FF' } },
  { nickname: '章鱼保罗', avatar: { emoji: '🐙', bg: '#FCE7F3' } },
  { nickname: '猫头鹰夜影', avatar: { emoji: '🦉', bg: '#E0E7FF' } },
  { nickname: '企鹅绅士', avatar: { emoji: '🐧', bg: '#DBEAFE' } },
  { nickname: '棕熊守卫', avatar: { emoji: '🐻', bg: '#F5E6D3' } },
  { nickname: '兔兔女巫', avatar: { emoji: '🐰', bg: '#FFE4E6' } },
];

export function shuffle(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function pickRandom(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}
