// Helper builders for normalized (0..1) stroke blueprints used by AI Bot painters
function circle(cx, cy, rx, ry = rx, steps = 28, start = 0, end = Math.PI * 2) {
  const pts = [];
  for (let i = 0; i <= steps; i++) {
    const a = start + ((end - start) * i) / steps;
    pts.push([+(cx + Math.cos(a) * rx).toFixed(3), +(cy + Math.sin(a) * ry).toFixed(3)]);
  }
  return pts;
}

function line(x1, y1, x2, y2, steps = 8) {
  const pts = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    pts.push([+(x1 + (x2 - x1) * t).toFixed(3), +(y1 + (y2 - y1) * t).toFixed(3)]);
  }
  return pts;
}

function poly(vertices) {
  const pts = [];
  for (let i = 0; i < vertices.length - 1; i++) {
    const seg = line(vertices[i][0], vertices[i][1], vertices[i + 1][0], vertices[i + 1][1], 5);
    if (i > 0) seg.shift();
    pts.push(...seg);
  }
  return pts;
}

function stroke(color, width, points) {
  return { color, width, points };
}

// 30+ words with genuine procedural stroke blueprints so AI painters actually draw recognizable pictures!
export const DRAW_BLUEPRINTS = [
  {
    word: '太阳',
    category: '自然',
    strokes: [
      stroke('#F59E0B', 7, circle(0.5, 0.5, 0.14, 0.2)),
      stroke('#FBBF24', 6, line(0.5, 0.15, 0.5, 0.24)),
      stroke('#FBBF24', 6, line(0.5, 0.76, 0.5, 0.85)),
      stroke('#FBBF24', 6, line(0.25, 0.5, 0.32, 0.5)),
      stroke('#FBBF24', 6, line(0.68, 0.5, 0.75, 0.5)),
      stroke('#F97316', 6, line(0.32, 0.25, 0.38, 0.33)),
      stroke('#F97316', 6, line(0.68, 0.25, 0.62, 0.33)),
      stroke('#F97316', 6, line(0.32, 0.75, 0.38, 0.67)),
      stroke('#F97316', 6, line(0.68, 0.75, 0.62, 0.67)),
      stroke('#1F2937', 5, circle(0.45, 0.46, 0.015, 0.02)),
      stroke('#1F2937', 5, circle(0.55, 0.46, 0.015, 0.02)),
      stroke('#EF4444', 5, circle(0.5, 0.52, 0.05, 0.05, 14, 0.2, Math.PI - 0.2)),
    ],
  },
  {
    word: '房子',
    category: '建筑',
    strokes: [
      stroke('#DC2626', 7, poly([[0.28, 0.46], [0.5, 0.2], [0.72, 0.46], [0.28, 0.46]])),
      stroke('#92400E', 7, poly([[0.33, 0.46], [0.33, 0.82], [0.67, 0.82], [0.67, 0.46]])),
      stroke('#78350F', 6, poly([[0.45, 0.82], [0.45, 0.6], [0.55, 0.6], [0.55, 0.82]])),
      stroke('#2563EB', 5, poly([[0.37, 0.54], [0.43, 0.54], [0.43, 0.64], [0.37, 0.64], [0.37, 0.54]])),
      stroke('#2563EB', 5, poly([[0.57, 0.54], [0.63, 0.54], [0.63, 0.64], [0.57, 0.64], [0.57, 0.54]])),
      stroke('#7C2D12', 6, poly([[0.6, 0.31], [0.6, 0.18], [0.66, 0.18], [0.66, 0.38]])),
      stroke('#16A34A', 5, line(0.18, 0.82, 0.82, 0.82)),
    ],
  },
  {
    word: '猫咪',
    category: '动物',
    strokes: [
      stroke('#1F2937', 6, circle(0.5, 0.55, 0.18, 0.23)),
      stroke('#1F2937', 6, poly([[0.36, 0.39], [0.34, 0.18], [0.46, 0.33]])),
      stroke('#1F2937', 6, poly([[0.64, 0.39], [0.66, 0.18], [0.54, 0.33]])),
      stroke('#1F2937', 6, circle(0.43, 0.5, 0.02, 0.03)),
      stroke('#1F2937', 6, circle(0.57, 0.5, 0.02, 0.03)),
      stroke('#EC4899', 6, poly([[0.48, 0.57], [0.52, 0.57], [0.5, 0.61], [0.48, 0.57]])),
      stroke('#1F2937', 4, circle(0.47, 0.63, 0.03, 0.03, 12, 0, Math.PI)),
      stroke('#1F2937', 4, circle(0.53, 0.63, 0.03, 0.03, 12, 0, Math.PI)),
      stroke('#6B7280', 4, line(0.24, 0.55, 0.38, 0.57)),
      stroke('#6B7280', 4, line(0.24, 0.62, 0.38, 0.62)),
      stroke('#6B7280', 4, line(0.62, 0.57, 0.76, 0.55)),
      stroke('#6B7280', 4, line(0.62, 0.62, 0.76, 0.62)),
    ],
  },
  {
    word: '西瓜',
    category: '水果',
    strokes: [
      stroke('#16A34A', 9, circle(0.5, 0.42, 0.28, 0.38, 24, 0, Math.PI)),
      stroke('#EF4444', 8, circle(0.5, 0.42, 0.24, 0.32, 24, 0, Math.PI)),
      stroke('#EF4444', 7, line(0.26, 0.42, 0.74, 0.42)),
      stroke('#111827', 7, line(0.4, 0.52, 0.41, 0.56)),
      stroke('#111827', 7, line(0.5, 0.56, 0.5, 0.61)),
      stroke('#111827', 7, line(0.6, 0.52, 0.59, 0.56)),
      stroke('#111827', 7, line(0.45, 0.64, 0.46, 0.68)),
      stroke('#111827', 7, line(0.55, 0.64, 0.54, 0.68)),
    ],
  },
  {
    word: '雨伞',
    category: '物品',
    strokes: [
      stroke('#2563EB', 7, circle(0.5, 0.52, 0.26, 0.32, 24, Math.PI, Math.PI * 2)),
      stroke('#2563EB', 6, line(0.24, 0.52, 0.76, 0.52)),
      stroke('#1D4ED8', 4, line(0.5, 0.2, 0.38, 0.52)),
      stroke('#1D4ED8', 4, line(0.5, 0.2, 0.62, 0.52)),
      stroke('#78350F', 7, line(0.5, 0.2, 0.5, 0.78)),
      stroke('#78350F', 7, circle(0.54, 0.78, 0.04, 0.06, 12, 0, Math.PI)),
      stroke('#38BDF8', 4, line(0.26, 0.2, 0.22, 0.3)),
      stroke('#38BDF8', 4, line(0.75, 0.22, 0.71, 0.32)),
      stroke('#38BDF8', 4, line(0.82, 0.38, 0.78, 0.48)),
    ],
  },
  {
    word: '汽车',
    category: '交通',
    strokes: [
      stroke('#EF4444', 7, poly([[0.2, 0.68], [0.2, 0.5], [0.33, 0.48], [0.4, 0.32], [0.64, 0.32], [0.72, 0.48], [0.82, 0.5], [0.82, 0.68], [0.2, 0.68]])),
      stroke('#38BDF8', 5, poly([[0.42, 0.36], [0.51, 0.36], [0.51, 0.48], [0.37, 0.48], [0.42, 0.36]])),
      stroke('#38BDF8', 5, poly([[0.54, 0.36], [0.63, 0.36], [0.68, 0.48], [0.54, 0.48], [0.54, 0.36]])),
      stroke('#111827', 8, circle(0.34, 0.7, 0.06, 0.09)),
      stroke('#111827', 8, circle(0.68, 0.7, 0.06, 0.09)),
      stroke('#FBBF24', 6, circle(0.8, 0.56, 0.02, 0.03)),
      stroke('#9CA3AF', 4, line(0.12, 0.79, 0.88, 0.79)),
    ],
  },
  {
    word: '火箭',
    category: '交通',
    strokes: [
      stroke('#DC2626', 7, poly([[0.43, 0.36], [0.5, 0.14], [0.57, 0.36]])),
      stroke('#374151', 7, poly([[0.43, 0.36], [0.43, 0.7], [0.57, 0.7], [0.57, 0.36], [0.43, 0.36]])),
      stroke('#2563EB', 6, circle(0.5, 0.48, 0.04, 0.06)),
      stroke('#DC2626', 6, poly([[0.43, 0.58], [0.34, 0.74], [0.43, 0.7]])),
      stroke('#DC2626', 6, poly([[0.57, 0.58], [0.66, 0.74], [0.57, 0.7]])),
      stroke('#F97316', 7, poly([[0.45, 0.72], [0.47, 0.88], [0.5, 0.78], [0.53, 0.88], [0.55, 0.72]])),
      stroke('#FBBF24', 5, line(0.5, 0.73, 0.5, 0.85)),
    ],
  },
  {
    word: '蛋糕',
    category: '美食',
    strokes: [
      stroke('#F472B6', 7, poly([[0.28, 0.54], [0.28, 0.82], [0.72, 0.82], [0.72, 0.54], [0.28, 0.54]])),
      stroke('#FBBF24', 6, poly([[0.35, 0.38], [0.35, 0.54], [0.65, 0.54], [0.65, 0.38], [0.35, 0.38]])),
      stroke('#EC4899', 5, poly([[0.28, 0.62], [0.36, 0.68], [0.44, 0.62], [0.52, 0.68], [0.6, 0.62], [0.68, 0.68], [0.72, 0.62]])),
      stroke('#3B82F6', 6, line(0.43, 0.24, 0.43, 0.38)),
      stroke('#3B82F6', 6, line(0.5, 0.22, 0.5, 0.38)),
      stroke('#3B82F6', 6, line(0.57, 0.24, 0.57, 0.38)),
      stroke('#EF4444', 6, circle(0.43, 0.19, 0.015, 0.03)),
      stroke('#EF4444', 6, circle(0.5, 0.17, 0.015, 0.03)),
      stroke('#EF4444', 6, circle(0.57, 0.19, 0.015, 0.03)),
    ],
  },
  {
    word: '眼镜',
    category: '物品',
    strokes: [
      stroke('#1F2937', 7, circle(0.36, 0.54, 0.11, 0.15)),
      stroke('#1F2937', 7, circle(0.64, 0.54, 0.11, 0.15)),
      stroke('#1F2937', 7, circle(0.5, 0.54, 0.04, 0.05, 10, Math.PI, Math.PI * 2)),
      stroke('#1F2937', 6, poly([[0.25, 0.5], [0.16, 0.4], [0.22, 0.34]])),
      stroke('#1F2937', 6, poly([[0.75, 0.5], [0.84, 0.4], [0.78, 0.34]])),
      stroke('#60A5FA', 4, line(0.31, 0.48, 0.36, 0.44)),
      stroke('#60A5FA', 4, line(0.59, 0.48, 0.64, 0.44)),
    ],
  },
  {
    word: '雪人',
    category: '自然',
    strokes: [
      stroke('#64748B', 6, circle(0.5, 0.7, 0.14, 0.18)),
      stroke('#64748B', 6, circle(0.5, 0.4, 0.1, 0.13)),
      stroke('#111827', 6, poly([[0.38, 0.28], [0.62, 0.28]])),
      stroke('#111827', 7, poly([[0.43, 0.28], [0.43, 0.14], [0.57, 0.14], [0.57, 0.28]])),
      stroke('#111827', 6, circle(0.46, 0.38, 0.012, 0.018)),
      stroke('#111827', 6, circle(0.54, 0.38, 0.012, 0.018)),
      stroke('#F97316', 6, poly([[0.5, 0.42], [0.58, 0.44], [0.5, 0.46]])),
      stroke('#EF4444', 7, line(0.41, 0.52, 0.59, 0.52)),
      stroke('#78350F', 5, line(0.37, 0.64, 0.24, 0.54)),
      stroke('#78350F', 5, line(0.63, 0.64, 0.76, 0.54)),
    ],
  },
  {
    word: '圣诞树',
    category: '自然',
    strokes: [
      stroke('#15803D', 7, poly([[0.5, 0.18], [0.36, 0.42], [0.64, 0.42], [0.5, 0.18]])),
      stroke('#16A34A', 7, poly([[0.5, 0.34], [0.3, 0.62], [0.7, 0.62], [0.5, 0.34]])),
      stroke('#15803D', 7, poly([[0.5, 0.52], [0.24, 0.78], [0.76, 0.78], [0.5, 0.52]])),
      stroke('#78350F', 8, poly([[0.46, 0.78], [0.46, 0.9], [0.54, 0.9], [0.54, 0.78]])),
      stroke('#FACC15', 7, circle(0.5, 0.14, 0.03, 0.04)),
      stroke('#EF4444', 7, circle(0.46, 0.48, 0.018, 0.024)),
      stroke('#F59E0B', 7, circle(0.56, 0.55, 0.018, 0.024)),
      stroke('#3B82F6', 7, circle(0.41, 0.68, 0.018, 0.024)),
      stroke('#EC4899', 7, circle(0.59, 0.7, 0.018, 0.024)),
    ],
  },
  {
    word: '小鱼',
    category: '动物',
    strokes: [
      stroke('#0EA5E9', 7, circle(0.48, 0.5, 0.22, 0.18)),
      stroke('#0284C7', 7, poly([[0.68, 0.5], [0.84, 0.34], [0.84, 0.66], [0.68, 0.5]])),
      stroke('#0284C7', 6, poly([[0.44, 0.32], [0.52, 0.2], [0.58, 0.33]])),
      stroke('#111827', 6, circle(0.35, 0.46, 0.02, 0.028)),
      stroke('#0284C7', 5, circle(0.44, 0.5, 0.05, 0.12, 12, -1.1, 1.1)),
      stroke('#38BDF8', 5, circle(0.22, 0.36, 0.022, 0.03)),
      stroke('#38BDF8', 5, circle(0.18, 0.26, 0.016, 0.022)),
    ],
  },
  {
    word: '时钟',
    category: '物品',
    strokes: [
      stroke('#1F2937', 7, circle(0.5, 0.5, 0.23, 0.32)),
      stroke('#1F2937', 5, line(0.5, 0.21, 0.5, 0.26)),
      stroke('#1F2937', 5, line(0.5, 0.74, 0.5, 0.79)),
      stroke('#1F2937', 5, line(0.29, 0.5, 0.33, 0.5)),
      stroke('#1F2937', 5, line(0.67, 0.5, 0.71, 0.5)),
      stroke('#111827', 7, line(0.5, 0.5, 0.5, 0.32)),
      stroke('#EF4444', 6, line(0.5, 0.5, 0.63, 0.54)),
      stroke('#111827', 8, circle(0.5, 0.5, 0.015, 0.02)),
    ],
  },
  {
    word: '苹果',
    category: '水果',
    strokes: [
      stroke('#DC2626', 8, circle(0.44, 0.56, 0.13, 0.22)),
      stroke('#DC2626', 8, circle(0.56, 0.56, 0.13, 0.22)),
      stroke('#78350F', 7, line(0.5, 0.36, 0.52, 0.2)),
      stroke('#16A34A', 7, poly([[0.51, 0.26], [0.63, 0.22], [0.6, 0.32], [0.51, 0.26]])),
      stroke('#FCA5A5', 5, circle(0.39, 0.5, 0.03, 0.06, 10, 2.2, 4.1)),
    ],
  },
  {
    word: '帆船',
    category: '交通',
    strokes: [
      stroke('#92400E', 7, poly([[0.22, 0.64], [0.78, 0.64], [0.68, 0.78], [0.32, 0.78], [0.22, 0.64]])),
      stroke('#78350F', 6, line(0.5, 0.2, 0.5, 0.64)),
      stroke('#EF4444', 6, poly([[0.5, 0.22], [0.72, 0.58], [0.5, 0.58], [0.5, 0.22]])),
      stroke('#F59E0B', 6, poly([[0.48, 0.3], [0.3, 0.58], [0.48, 0.58], [0.48, 0.3]])),
      stroke('#0EA5E9', 5, poly([[0.12, 0.82], [0.25, 0.78], [0.38, 0.82], [0.5, 0.78], [0.62, 0.82], [0.75, 0.78], [0.88, 0.82]])),
    ],
  },
  {
    word: '冰淇淋',
    category: '美食',
    strokes: [
      stroke('#D97706', 7, poly([[0.38, 0.5], [0.62, 0.5], [0.5, 0.86], [0.38, 0.5]])),
      stroke('#B45309', 4, line(0.43, 0.62, 0.57, 0.62)),
      stroke('#B45309', 4, line(0.46, 0.72, 0.54, 0.72)),
      stroke('#F472B6', 8, circle(0.44, 0.44, 0.08, 0.11)),
      stroke('#FDE047', 8, circle(0.56, 0.44, 0.08, 0.11)),
      stroke('#93C5FD', 8, circle(0.5, 0.32, 0.085, 0.11)),
      stroke('#EF4444', 7, circle(0.5, 0.19, 0.025, 0.035)),
    ],
  },
  {
    word: '蝴蝶',
    category: '动物',
    strokes: [
      stroke('#1F2937', 8, line(0.5, 0.3, 0.5, 0.74)),
      stroke('#EC4899', 7, circle(0.36, 0.42, 0.13, 0.14)),
      stroke('#EC4899', 7, circle(0.64, 0.42, 0.13, 0.14)),
      stroke('#A855F7', 7, circle(0.39, 0.62, 0.1, 0.12)),
      stroke('#A855F7', 7, circle(0.61, 0.62, 0.1, 0.12)),
      stroke('#1F2937', 4, line(0.5, 0.3, 0.43, 0.18)),
      stroke('#1F2937', 4, line(0.5, 0.3, 0.57, 0.18)),
    ],
  },
  {
    word: '皇冠',
    category: '物品',
    strokes: [
      stroke('#EAB308', 8, poly([[0.24, 0.72], [0.22, 0.34], [0.38, 0.52], [0.5, 0.24], [0.62, 0.52], [0.78, 0.34], [0.76, 0.72], [0.24, 0.72]])),
      stroke('#EF4444', 7, circle(0.5, 0.56, 0.03, 0.04)),
      stroke('#3B82F6', 7, circle(0.34, 0.6, 0.022, 0.03)),
      stroke('#3B82F6', 7, circle(0.66, 0.6, 0.022, 0.03)),
      stroke('#F59E0B', 7, circle(0.22, 0.31, 0.02, 0.028)),
      stroke('#F59E0B', 7, circle(0.5, 0.21, 0.025, 0.032)),
      stroke('#F59E0B', 7, circle(0.78, 0.31, 0.02, 0.028)),
    ],
  },
  {
    word: '彩虹',
    category: '自然',
    strokes: [
      stroke('#EF4444', 9, circle(0.5, 0.74, 0.36, 0.48, 28, Math.PI, Math.PI * 2)),
      stroke('#F97316', 9, circle(0.5, 0.74, 0.32, 0.42, 28, Math.PI, Math.PI * 2)),
      stroke('#FACC15', 9, circle(0.5, 0.74, 0.28, 0.36, 28, Math.PI, Math.PI * 2)),
      stroke('#22C55E', 9, circle(0.5, 0.74, 0.24, 0.3, 28, Math.PI, Math.PI * 2)),
      stroke('#3B82F6', 9, circle(0.5, 0.74, 0.2, 0.24, 28, Math.PI, Math.PI * 2)),
      stroke('#8B5CF6', 9, circle(0.5, 0.74, 0.16, 0.18, 28, Math.PI, Math.PI * 2)),
      stroke('#94A3B8', 7, circle(0.2, 0.76, 0.08, 0.07)),
      stroke('#94A3B8', 7, circle(0.8, 0.76, 0.08, 0.07)),
    ],
  },
  {
    word: '花朵',
    category: '自然',
    strokes: [
      stroke('#16A34A', 7, line(0.5, 0.52, 0.5, 0.86)),
      stroke('#16A34A', 6, poly([[0.5, 0.72], [0.38, 0.64], [0.42, 0.76], [0.5, 0.72]])),
      stroke('#16A34A', 6, poly([[0.5, 0.74], [0.62, 0.66], [0.58, 0.78], [0.5, 0.74]])),
      stroke('#EC4899', 8, circle(0.5, 0.28, 0.07, 0.09)),
      stroke('#EC4899', 8, circle(0.4, 0.38, 0.07, 0.09)),
      stroke('#EC4899', 8, circle(0.6, 0.38, 0.07, 0.09)),
      stroke('#EC4899', 8, circle(0.43, 0.5, 0.07, 0.09)),
      stroke('#EC4899', 8, circle(0.57, 0.5, 0.07, 0.09)),
      stroke('#FACC15', 9, circle(0.5, 0.4, 0.06, 0.08)),
    ],
  },
  {
    word: '汉堡',
    category: '美食',
    strokes: [
      stroke('#D97706', 8, circle(0.5, 0.42, 0.24, 0.2, 24, Math.PI, Math.PI * 2)),
      stroke('#D97706', 7, line(0.26, 0.42, 0.74, 0.42)),
      stroke('#22C55E', 7, poly([[0.24, 0.48], [0.32, 0.52], [0.4, 0.48], [0.5, 0.52], [0.6, 0.48], [0.68, 0.52], [0.76, 0.48]])),
      stroke('#EF4444', 7, line(0.27, 0.56, 0.73, 0.56)),
      stroke('#78350F', 11, line(0.26, 0.64, 0.74, 0.64)),
      stroke('#D97706', 8, poly([[0.26, 0.72], [0.74, 0.72], [0.7, 0.82], [0.3, 0.82], [0.26, 0.72]])),
    ],
  },
  {
    word: '电脑',
    category: '物品',
    strokes: [
      stroke('#1F2937', 7, poly([[0.26, 0.22], [0.74, 0.22], [0.74, 0.62], [0.26, 0.62], [0.26, 0.22]])),
      stroke('#3B82F6', 5, poly([[0.3, 0.27], [0.7, 0.27], [0.7, 0.57], [0.3, 0.57], [0.3, 0.27]])),
      stroke('#374151', 7, poly([[0.26, 0.62], [0.16, 0.78], [0.84, 0.78], [0.74, 0.62]])),
      stroke('#6B7280', 4, line(0.28, 0.68, 0.72, 0.68)),
      stroke('#6B7280', 4, line(0.25, 0.73, 0.75, 0.73)),
    ],
  },
  {
    word: '咖啡杯',
    category: '物品',
    strokes: [
      stroke('#78350F', 7, poly([[0.32, 0.42], [0.35, 0.76], [0.63, 0.76], [0.66, 0.42], [0.32, 0.42]])),
      stroke('#78350F', 7, circle(0.66, 0.58, 0.08, 0.1, 16, -Math.PI / 2, Math.PI / 2)),
      stroke('#92400E', 6, line(0.26, 0.8, 0.72, 0.8)),
      stroke('#9CA3AF', 5, poly([[0.42, 0.34], [0.4, 0.26], [0.44, 0.18]])),
      stroke('#9CA3AF', 5, poly([[0.5, 0.34], [0.48, 0.24], [0.52, 0.16]])),
      stroke('#9CA3AF', 5, poly([[0.58, 0.34], [0.56, 0.26], [0.6, 0.18]])),
    ],
  },
  {
    word: '仙人掌',
    category: '自然',
    strokes: [
      stroke('#16A34A', 9, poly([[0.46, 0.7], [0.46, 0.26], [0.5, 0.2], [0.54, 0.26], [0.54, 0.7]])),
      stroke('#16A34A', 8, poly([[0.46, 0.5], [0.34, 0.5], [0.34, 0.36]])),
      stroke('#16A34A', 8, poly([[0.54, 0.44], [0.66, 0.44], [0.66, 0.3]])),
      stroke('#B45309', 7, poly([[0.36, 0.7], [0.64, 0.7], [0.59, 0.86], [0.41, 0.86], [0.36, 0.7]])),
      stroke('#EC4899', 7, circle(0.5, 0.18, 0.025, 0.032)),
    ],
  },
  {
    word: '气球',
    category: '娱乐',
    strokes: [
      stroke('#EF4444', 8, circle(0.42, 0.38, 0.12, 0.18)),
      stroke('#3B82F6', 8, circle(0.58, 0.34, 0.11, 0.16)),
      stroke('#10B981', 8, circle(0.5, 0.46, 0.11, 0.16)),
      stroke('#6B7280', 4, poly([[0.42, 0.56], [0.46, 0.7], [0.49, 0.86]])),
      stroke('#6B7280', 4, poly([[0.58, 0.5], [0.55, 0.7], [0.5, 0.86]])),
      stroke('#6B7280', 4, line(0.5, 0.62, 0.5, 0.88)),
    ],
  },
  {
    word: '机器人',
    category: '科技',
    strokes: [
      stroke('#475569', 7, poly([[0.38, 0.24], [0.62, 0.24], [0.62, 0.44], [0.38, 0.44], [0.38, 0.24]])),
      stroke('#EF4444', 6, line(0.5, 0.24, 0.5, 0.14)),
      stroke('#EF4444', 7, circle(0.5, 0.13, 0.02, 0.025)),
      stroke('#38BDF8', 6, circle(0.44, 0.33, 0.025, 0.03)),
      stroke('#38BDF8', 6, circle(0.56, 0.33, 0.025, 0.03)),
      stroke('#475569', 7, poly([[0.34, 0.48], [0.66, 0.48], [0.66, 0.74], [0.34, 0.74], [0.34, 0.48]])),
      stroke('#64748B', 6, line(0.34, 0.54, 0.22, 0.64)),
      stroke('#64748B', 6, line(0.66, 0.54, 0.78, 0.64)),
      stroke('#64748B', 6, line(0.43, 0.74, 0.43, 0.88)),
      stroke('#64748B', 6, line(0.57, 0.74, 0.57, 0.88)),
    ],
  },
  {
    word: '自行车',
    category: '交通',
    strokes: [
      stroke('#1F2937', 7, circle(0.3, 0.66, 0.11, 0.15)),
      stroke('#1F2937', 7, circle(0.7, 0.66, 0.11, 0.15)),
      stroke('#2563EB', 6, poly([[0.3, 0.66], [0.46, 0.46], [0.64, 0.46], [0.5, 0.66], [0.3, 0.66]])),
      stroke('#2563EB', 6, line(0.62, 0.36, 0.7, 0.66)),
      stroke('#111827', 6, line(0.58, 0.36, 0.68, 0.36)),
      stroke('#111827', 7, line(0.41, 0.42, 0.5, 0.42)),
      stroke('#2563EB', 5, line(0.46, 0.42, 0.5, 0.66)),
    ],
  },
  {
    word: '帐篷',
    category: '建筑',
    strokes: [
      stroke('#EA580C', 7, poly([[0.22, 0.78], [0.5, 0.24], [0.78, 0.78], [0.22, 0.78]])),
      stroke('#7C2D12', 6, poly([[0.42, 0.78], [0.5, 0.5], [0.58, 0.78]])),
      stroke('#16A34A', 5, line(0.14, 0.78, 0.86, 0.78)),
      stroke('#FACC15', 6, circle(0.76, 0.26, 0.05, 0.07)),
    ],
  },
  {
    word: '月亮',
    category: '自然',
    strokes: [
      stroke('#FACC15', 9, circle(0.5, 0.5, 0.2, 0.28, 24, 0.7, Math.PI * 2 - 0.7)),
      stroke('#FACC15', 8, circle(0.58, 0.5, 0.15, 0.22, 20, 1.0, Math.PI * 2 - 1.0)),
      stroke('#F59E0B', 6, poly([[0.7, 0.3], [0.72, 0.36], [0.78, 0.36], [0.73, 0.4], [0.75, 0.46], [0.7, 0.42], [0.65, 0.46], [0.67, 0.4], [0.62, 0.36], [0.68, 0.36], [0.7, 0.3]])),
      stroke('#FDE047', 6, circle(0.28, 0.3, 0.02, 0.028)),
      stroke('#FDE047', 6, circle(0.76, 0.64, 0.02, 0.028)),
    ],
  },
  {
    word: '吉他',
    category: '娱乐',
    strokes: [
      stroke('#B45309', 8, circle(0.45, 0.66, 0.14, 0.18)),
      stroke('#B45309', 8, circle(0.52, 0.48, 0.1, 0.12)),
      stroke('#78350F', 9, line(0.58, 0.38, 0.74, 0.18)),
      stroke('#1F2937', 7, circle(0.48, 0.58, 0.035, 0.048)),
      stroke('#D97706', 4, line(0.44, 0.68, 0.74, 0.18)),
      stroke('#78350F', 6, poly([[0.72, 0.16], [0.78, 0.14], [0.8, 0.2], [0.74, 0.22]])),
    ],
  },
];

// Additional fun words for human painters (and bot wrong-guess distractions)
export const EXTRA_DRAW_WORDS = [
  { word: '熊猫', category: '动物' },
  { word: '长颈鹿', category: '动物' },
  { word: '恐龙', category: '动物' },
  { word: '章鱼', category: '动物' },
  { word: '企鹅', category: '动物' },
  { word: '大象', category: '动物' },
  { word: '火锅', category: '美食' },
  { word: '披萨', category: '美食' },
  { word: '饺子', category: '美食' },
  { word: '奶茶', category: '美食' },
  { word: '香蕉', category: '水果' },
  { word: '草莓', category: '水果' },
  { word: '飞机', category: '交通' },
  { word: '潜水艇', category: '交通' },
  { word: '热气球', category: '交通' },
  { word: '过山车', category: '娱乐' },
  { word: '足球', category: '娱乐' },
  { word: '篮球', category: '娱乐' },
  { word: '钢琴', category: '娱乐' },
  { word: '摄像头', category: '物品' },
  { word: '耳机', category: '物品' },
  { word: '背包', category: '物品' },
  { word: '钥匙', category: '物品' },
  { word: '剪刀', category: '物品' },
  { word: '牙刷', category: '物品' },
  { word: '灯塔', category: '建筑' },
  { word: '金字塔', category: '建筑' },
  { word: '城堡', category: '建筑' },
  { word: '火山', category: '自然' },
  { word: '闪电', category: '自然' },
];

export const ALL_DRAW_WORDS = [
  ...DRAW_BLUEPRINTS.map(({ word, category }) => ({ word, category, hasBlueprint: true })),
  ...EXTRA_DRAW_WORDS.map((item) => ({ ...item, hasBlueprint: false })),
];

export function getBlueprint(word) {
  return DRAW_BLUEPRINTS.find((b) => b.word === word) || null;
}
