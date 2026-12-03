// 24-tile perimeter ring (7x7 outer border) for 3 classic Monopoly maps!
// Groups: 8 color groups x 2 properties each = 16 properties + 8 iconic special tiles.

const GROUP_COLORS = {
  brown: '#92400E',
  sky: '#0284C7',
  pink: '#DB2777',
  orange: '#EA580C',
  red: '#DC2626',
  amber: '#CA8A04',
  emerald: '#059669',
  indigo: '#4338CA',
};

function prop(name, group, price, rentBase, buildCost, icon) {
  return {
    type: 'property',
    name,
    group,
    color: GROUP_COLORS[group],
    price,
    buildCost,
    rents: [rentBase, Math.round(rentBase * 2.4), Math.round(rentBase * 4.5), Math.round(rentBase * 7.5)],
    icon,
  };
}

function buildRing(properties16, specialNames = {}) {
  const [
    p0, p1, p2, p3,
    p4, p5, p6, p7,
    p8, p9, p10, p11,
    p12, p13, p14, p15,
  ] = properties16;

  return [
    { index: 0, type: 'go', name: specialNames.go || '起点', icon: '🏁', desc: '经过领 ¥2,000，落脚领 ¥2,500' },
    { index: 1, ...p0 },
    { index: 2, ...p1 },
    { index: 3, type: 'fate', name: '命运', icon: '🎴', desc: '抽取一张命运事件卡' },
    { index: 4, ...p2 },
    { index: 5, ...p3 },
    { index: 6, type: 'jail', name: '探监 / 监狱', icon: '🏛️', desc: '路过无事；入狱需保释或掷对子' },

    { index: 7, ...p4 },
    { index: 8, ...p5 },
    { index: 9, type: 'tax', name: specialNames.tax || '城市税务', amount: 1200, icon: '💸', desc: '缴纳 ¥1,200 税款注入奖金池' },
    { index: 10, ...p6 },
    { index: 11, ...p7 },

    { index: 12, type: 'parking', name: '免费停车', icon: '🅿️', desc: '一次性领走全部累计奖金池！' },
    { index: 13, ...p8 },
    { index: 14, ...p9 },
    { index: 15, type: 'chance', name: '机会', icon: '✨', desc: '抽取一张机会奇遇卡' },
    { index: 16, ...p10 },
    { index: 17, ...p11 },
    { index: 18, type: 'goto_jail', name: '进监狱', icon: '🚔', desc: '立刻送往监狱，暂不领起点薪水' },

    { index: 19, ...p12 },
    { index: 20, ...p13 },
    { index: 21, type: 'fate', name: '命运', icon: '🎴', desc: '抽取一张命运事件卡' },
    { index: 22, ...p14 },
    { index: 23, ...p15 },
  ];
}

export const MONOPOLY_MAPS = {
  china: {
    id: 'china',
    name: '经典中国城',
    icon: '🏙️',
    subtitle: '纵横神州 16 座名城，打造你的商业帝国',
    themeBg: 'linear-gradient(135deg, #FFF7ED 0%, #FEF3C7 100%)',
    tiles: buildRing(
      [
        prop('苏州', 'brown', 1000, 220, 600, '🏮'),
        prop('杭州', 'brown', 1200, 260, 600, '🪷'),
        prop('厦门', 'sky', 1400, 320, 800, '🌊'),
        prop('青岛', 'sky', 1600, 360, 800, '⛵'),
        prop('成都', 'pink', 1800, 420, 1000, '🐼'),
        prop('重庆', 'pink', 2000, 480, 1000, '🌶️'),
        prop('西安', 'orange', 2200, 540, 1200, '🏯'),
        prop('南京', 'orange', 2400, 600, 1200, '🍁'),
        prop('武汉', 'red', 2600, 680, 1400, '🌸'),
        prop('长沙', 'red', 2800, 740, 1400, '🎆'),
        prop('广州', 'amber', 3200, 850, 1600, '🗼'),
        prop('深圳', 'amber', 3400, 920, 1600, '🚀'),
        prop('香港', 'emerald', 3800, 1050, 1800, '🌃'),
        prop('澳门', 'emerald', 4000, 1120, 1800, '🎰'),
        prop('上海', 'indigo', 4600, 1320, 2200, '🌆'),
        prop('北京', 'indigo', 5000, 1500, 2200, '🏛️'),
      ],
      { go: '起点·发薪', tax: '房产税务' }
    ),
  },
  world: {
    id: 'world',
    name: '环游世界',
    icon: '🌍',
    subtitle: '横跨五大洲 16 座国际地标，称霸全球地产',
    themeBg: 'linear-gradient(135deg, #EFF6FF 0%, #E0E7FF 100%)',
    tiles: buildRing(
      [
        prop('曼谷', 'brown', 1000, 220, 600, '🛕'),
        prop('新加坡', 'brown', 1300, 290, 600, '🦁'),
        prop('首尔', 'sky', 1500, 340, 800, '🏯'),
        prop('东京', 'sky', 1800, 420, 800, '🗼'),
        prop('悉尼', 'pink', 2000, 480, 1000, '🎭'),
        prop('墨尔本', 'pink', 2100, 510, 1000, '☕'),
        prop('开罗', 'orange', 2300, 560, 1200, '🐪'),
        prop('雅典', 'orange', 2500, 620, 1200, '🏛️'),
        prop('罗马', 'red', 2700, 700, 1400, '🏟️'),
        prop('威尼斯', 'red', 2900, 760, 1400, '🚤'),
        prop('柏林', 'amber', 3200, 850, 1600, '🥨'),
        prop('巴黎', 'amber', 3500, 950, 1600, '🥐'),
        prop('苏黎世', 'emerald', 3800, 1060, 1800, '🏔️'),
        prop('伦敦', 'emerald', 4100, 1180, 1800, '🎡'),
        prop('洛杉矶', 'indigo', 4600, 1340, 2200, '🎬'),
        prop('纽约', 'indigo', 5000, 1520, 2200, '🗽'),
      ],
      { go: '国际机场', tax: '关税中心' }
    ),
  },
  island: {
    id: 'island',
    name: '梦幻海岛',
    icon: '🏝️',
    subtitle: '探索碧海蓝天与失落遗迹，独占顶级度假胜地',
    themeBg: 'linear-gradient(135deg, #ECFDF5 0%, #CFFAFE 100%)',
    tiles: buildRing(
      [
        prop('椰林湾', 'brown', 1000, 220, 600, '🥥'),
        prop('贝壳滩', 'brown', 1200, 270, 600, '🐚'),
        prop('珊瑚礁', 'sky', 1400, 330, 800, '🪸'),
        prop('冲浪角', 'sky', 1600, 380, 800, '🏄'),
        prop('蓝洞秘境', 'pink', 1900, 450, 1000, '💎'),
        prop('火山温泉', 'pink', 2100, 500, 1000, '🌋'),
        prop('沉船遗迹', 'orange', 2300, 560, 1200, '⚓'),
        prop('珍珠港', 'orange', 2500, 620, 1200, '🦪'),
        prop('彩虹瀑布', 'red', 2700, 700, 1400, '🌈'),
        prop('星光灯塔', 'red', 2900, 760, 1400, '🗼'),
        prop('翡翠泻湖', 'amber', 3200, 860, 1600, '🐢'),
        prop('黄金海岸', 'amber', 3500, 960, 1600, '🏖️'),
        prop('空中花园', 'emerald', 3900, 1080, 1800, '🌺'),
        prop('亚特兰蒂斯', 'emerald', 4200, 1200, 1800, '🔱'),
        prop('龙脊半岛', 'indigo', 4600, 1340, 2200, '🐉'),
        prop('太阳神殿', 'indigo', 5000, 1520, 2200, '☀️'),
      ],
      { go: '港口起点', tax: '海岛环保税' }
    ),
  },
};

export const CHANCE_CARDS = [
  { id: 'c1', title: '股市牛市爆发！', desc: '你的投资翻倍，立刻获得 ¥1,800 分红！', effect: 'gain', amount: 1800 },
  { id: 'c2', title: '搭上顺风直通车', desc: '直接前进到起点，并额外领取 ¥2,000 薪水！', effect: 'goto_go' },
  { id: 'c3', title: '生日派对收红包', desc: '每位存活玩家向你送上 ¥350 祝福红包！', effect: 'collect_all', amount: 350 },
  { id: 'c4', title: '免费豪华装修券', desc: '如果你拥有地产，随机一处地产免费升 1 级（否则获 ¥800 补贴）！', effect: 'free_upgrade', fallback: 800 },
  { id: 'c5', title: '获得保释免罪卡', desc: '收到一张「免入狱保释卡」，未来入狱可免费立即离开！', effect: 'jail_card' },
  { id: 'c6', title: '旅游旺季补贴', desc: '名下每处地产获得 ¥400 观光补贴（至少 ¥600）！', effect: 'per_property', amount: 400, min: 600 },
  { id: 'c7', title: '天降惊喜宝箱', desc: '捡到一张中奖彩票，直接获得 ¥1,200！', effect: 'gain', amount: 1200 },
];

export const FATE_CARDS = [
  { id: 'f1', title: '意外交通罚单', desc: '超速行驶被拍，缴纳 ¥800 罚款（注入免费停车奖金池）！', effect: 'pay_pot', amount: 800 },
  { id: 'f2', title: '豪气请客喝奶茶', desc: '请场上每位存活玩家喝下午茶，每人发 ¥250！', effect: 'pay_all', amount: 250 },
  { id: 'f3', title: '房产维护大检修', desc: '按每栋房屋支付 ¥350 维修费（注入奖金池，无房产则免缴）！', effect: 'house_repair', amount: 350 },
  { id: 'f4', title: '迷路倒退 3 步', desc: '导航失灵，无奈向后退 3 格！', effect: 'move_back', steps: 3 },
  { id: 'f5', title: '税务稽查风波', desc: '被请去喝茶，直接前往监狱！', effect: 'goto_jail' },
  { id: 'f6', title: '遗产远房亲戚赠予', desc: '意外收到远房表叔汇款 ¥1,500！', effect: 'gain', amount: 1500 },
  { id: 'f7', title: '公益慈善晚宴', desc: '捐出 ¥1,000 善款注入免费停车奖金池，收获全场掌声！', effect: 'pay_pot', amount: 1000 },
];
