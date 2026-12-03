import React, { useState, useEffect, useRef } from 'react';
import {
  Moon,
  Sun,
  Send,
  RotateCcw,
  Eye,
  EyeOff,
  Skull,
  FlaskConical,
  Crosshair,
  Vote,
  FastForward,
  Shield,
} from 'lucide-react';
import { Avatar } from '../Avatar.jsx';
import { CountdownBadge } from '../CountdownBadge.jsx';

const DEATH_LABEL = {
  wolf: '🐺 夜晚倒牌',
  milk_pierce: '💥 夜晚倒牌',
  poison: '🧪 毒发倒牌',
  vote: '⚖️ 公投放逐',
  hunter: '🔫 猎人带走',
  wolfking: '👑🐺 狼王带走',
};

export function WerewolfGameView({ room, user, sendWs }) {
  const gs = room.gameState;
  const isHost = room.hostId === user.id;
  const isWolf = gs.myRole?.team === 'wolf';
  const isSeer = gs.myRole?.key === 'seer';
  const isWitch = gs.myRole?.key === 'witch';
  const isGuard = gs.myRole?.key === 'guard';
  const isPendingShooter = gs.phase === 'revenge_shot' && gs.pendingShooterId === user.id;

  const [hideRole, setHideRole] = useState(false);
  const [selectedTarget, setSelectedTarget] = useState('');
  const [dayText, setDayText] = useState('');
  const [wolfText, setWolfText] = useState('');
  const logEndRef = useRef(null);

  useEffect(() => {
    setSelectedTarget('');
  }, [gs.phase, gs.day]);

  useEffect(() => {
    logEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [gs.publicLog?.length]);

  const canWolfAct = gs.phase === 'night_action' && isWolf && gs.isAlive && !gs.myWolfTarget;
  const canSeerAct = gs.phase === 'night_action' && isSeer && gs.isAlive && !gs.seerDone;
  const canGuardAct =
    gs.phase === 'night_action' && isGuard && gs.isAlive && !gs.guardState?.guardDone;
  const canWitchAct = gs.phase === 'night_witch' && isWitch && gs.isAlive;
  const canDayVote = gs.phase === 'day_vote' && gs.canVoteToday && !gs.myVote;

  const isTargetSelectable = (p) => {
    if (!p.alive) return false;
    if (canWolfAct) return !p.isFellowWolf;
    if (canSeerAct) return p.id !== user.id;
    if (canGuardAct) return p.id !== gs.guardState?.lastGuardTargetId;
    if (canWitchAct && gs.witchState?.poisonLeft) return p.id !== user.id;
    if (isPendingShooter) return p.id !== user.id;
    if (canDayVote) return p.id !== user.id;
    return false;
  };

  const handleDayChat = (e) => {
    e.preventDefault();
    if (!dayText.trim()) return;
    sendWs({ type: 'game_action', action: { type: 'day_chat', text: dayText } });
    setDayText('');
  };

  const handleWolfChat = (e) => {
    e.preventDefault();
    if (!wolfText.trim()) return;
    sendWs({ type: 'game_action', action: { type: 'wolf_chat', text: wolfText } });
    setWolfText('');
  };

  const phaseTitle = () => {
    if (gs.phase === 'night_action') return `🌙 第 ${gs.day} 夜 · 天黑请闭眼（狼人/预言家/守卫行动中）`;
    if (gs.phase === 'night_witch') return `🧪 第 ${gs.day} 夜 · 女巫睁眼阶段`;
    if (gs.phase === 'dawn') return `☀️ 第 ${gs.day} 天 · 天亮播报`;
    if (gs.phase === 'revenge_shot') {
      return gs.pendingShooterRole === 'wolfking'
        ? `👑🐺 狼王临终反扑开枪阶段`
        : `🔫 猎人临终开枪阶段`;
    }
    if (gs.phase === 'day_discuss') return `💬 第 ${gs.day} 天 · 村庄自由辩论`;
    if (gs.phase === 'day_vote') return `🗳️ 第 ${gs.day} 天 · 公投放逐投票`;
    if (gs.phase === 'vote_result') return `⚖️ 第 ${gs.day} 天 · 放逐结果公示`;
    return gs.winner === 'good' ? '☀️ 好人阵营大获全胜！' : '🐺 狼人阵营统治村庄！';
  };

  return (
    <div className="page-container fade-in" style={{ paddingTop: 14 }}>
      <div className={gs.isNight ? 'werewolf-night' : ''}>
        {/* Top Banner */}
        <div
          className="card"
          style={{
            padding: '13px 18px',
            marginBottom: 15,
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <span
              className="tag"
              style={{
                background: gs.isNight ? '#312E81' : '#EDE9FE',
                color: gs.isNight ? '#E0E7FF' : '#6D28D9',
              }}
            >
              {gs.isNight ? <Moon size={13} /> : <Sun size={13} />} 狼人杀 · {gs.boardName || '经典局'} · 第 {gs.day} 天
            </span>
            <strong style={{ fontSize: 14.5 }}>{phaseTitle()}</strong>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            {gs.phase !== 'finished' && <CountdownBadge endAt={gs.phaseEndAt} />}
            {isHost && (
              <button
                type="button"
                className="btn btn-soft btn-sm"
                onClick={() => sendWs({ type: 'return_waiting' })}
              >
                <RotateCcw size={14} /> 返回准备区
              </button>
            )}
          </div>
        </div>

        <div className="board-layout">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 15 }}>
            {/* Role Identity Card */}
            <div
              className="card"
              style={{
                padding: '14px 18px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 12,
                flexWrap: 'wrap',
                borderColor: isWolf ? '#EF4444' : '#8B5CF6',
              }}
            >
              <div style={{ flex: 1, minWidth: 220 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <span
                    className="tag"
                    style={{
                      background: isWolf ? '#B91C1C' : '#6D28D9',
                      color: '#FFFFFF',
                    }}
                  >
                    {hideRole
                      ? '身份已隐藏'
                      : `${gs.myRole?.icon} 你的身份：${gs.myRole?.name}（${isWolf ? '狼人阵营' : '好人阵营'}）`}
                  </span>
                  {!gs.isAlive && (
                    <span className="tag" style={{ background: '#4B5563', color: '#FFFFFF' }}>
                      <Skull size={12} /> 你已出局（观战中）
                    </span>
                  )}
                  {gs.isAlive && !gs.canVoteToday && (
                    <span className="tag" style={{ background: '#FEF3C7', color: '#92400E' }}>
                      🃏 已翻牌白痴（免疫放逐 · 无投票权）
                    </span>
                  )}
                </div>
                <div style={{ fontSize: 13, opacity: 0.85, marginTop: 6, lineHeight: 1.5 }}>
                  {hideRole ? '点击右侧按钮查看身份与技能。' : gs.myRole?.desc}
                </div>
              </div>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setHideRole((v) => !v)}
              >
                {hideRole ? <Eye size={14} /> : <EyeOff size={14} />}
                {hideRole ? '显示身份' : '隐藏身份'}
              </button>
            </div>

            {/* Seer Check History */}
            {isSeer && gs.seerChecks.length > 0 && (
              <div className="card" style={{ padding: 14, borderColor: '#38BDF8' }}>
                <strong style={{ fontSize: 13.5, display: 'block', marginBottom: 8 }}>
                  🔮 你的预言家查验记录：
                </strong>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  {gs.seerChecks.map((c, idx) => (
                    <span
                      key={idx}
                      className="tag"
                      style={{
                        background: c.isWolf ? '#FEE2E2' : '#D1FAE5',
                        color: c.isWolf ? '#991B1B' : '#065F46',
                      }}
                    >
                      第{c.night}夜 · {c.targetName} → {c.isWolf ? '🐺 狼人' : '✅ 好人'}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Wolf Night Action */}
            {canWolfAct && (
              <div className="card" style={{ padding: 16, borderColor: '#EF4444' }}>
                <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
                  <div>
                    <strong style={{ fontSize: 15, color: '#FCA5A5' }}>
                      🐺 狼人行动：点击下方一名好人玩家并确认今晚袭击目标！
                    </strong>
                    <div style={{ fontSize: 12.5, opacity: 0.8, marginTop: 2 }}>
                      {selectedTarget
                        ? `已锁定目标：${gs.players.find((p) => p.id === selectedTarget)?.nickname}`
                        : '带有「🐺 同伴」标记的是你的狼队友，可在下方狼人频道密聊。'}
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn btn-crimson"
                    disabled={!selectedTarget}
                    onClick={() =>
                      sendWs({
                        type: 'game_action',
                        action: { type: 'wolf_kill', targetId: selectedTarget },
                      })
                    }
                  >
                    确认袭击
                  </button>
                </div>
              </div>
            )}

            {/* Seer Night Action */}
            {canSeerAct && (
              <div className="card" style={{ padding: 16, borderColor: '#38BDF8' }}>
                <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
                  <div>
                    <strong style={{ fontSize: 15, color: '#93C5FD' }}>
                      🔮 预言家查验：点击下方一名存活玩家查验其真实阵营！
                    </strong>
                    <div style={{ fontSize: 12.5, opacity: 0.8, marginTop: 2 }}>
                      {selectedTarget
                        ? `将查验：${gs.players.find((p) => p.id === selectedTarget)?.nickname}`
                        : '查验结果会立刻显示在你的专属查验记录中。'}
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn btn-violet"
                    disabled={!selectedTarget}
                    onClick={() =>
                      sendWs({
                        type: 'game_action',
                        action: { type: 'seer_check', targetId: selectedTarget },
                      })
                    }
                  >
                    查验身份
                  </button>
                </div>
              </div>
            )}

            {/* Guard Night Action */}
            {canGuardAct && (
              <div className="card" style={{ padding: 16, borderColor: '#10B981' }}>
                <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
                  <div>
                    <strong style={{ fontSize: 15, color: '#6EE7B7' }}>
                      <Shield size={15} style={{ verticalAlign: '-2px', marginRight: 5 }} />
                      守卫守护：点击下方任意存活玩家（含自己）抵挡狼刀！
                    </strong>
                    <div style={{ fontSize: 12.5, opacity: 0.85, marginTop: 2 }}>
                      {gs.guardState?.lastGuardTargetName
                        ? `昨晚已守护【${gs.guardState.lastGuardTargetName}】，今晚不能连守同一人（注意防同守同救奶穿）。`
                        : '可选择守护某位玩家，或选择今晚空守（防止第一夜与女巫同守同救奶穿）。'}
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button
                      type="button"
                      className="btn btn-emerald"
                      disabled={!selectedTarget}
                      onClick={() =>
                        sendWs({
                          type: 'game_action',
                          action: { type: 'guard_protect', targetId: selectedTarget },
                        })
                      }
                    >
                      守护 {selectedTarget ? gs.players.find((p) => p.id === selectedTarget)?.nickname : '目标'}
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary"
                      onClick={() =>
                        sendWs({
                          type: 'game_action',
                          action: { type: 'guard_protect', targetId: null },
                        })
                      }
                    >
                      今晚空守
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Witch Night Action */}
            {canWitchAct && gs.witchState && (
              <div className="card" style={{ padding: 16, borderColor: '#A855F7' }}>
                <strong style={{ fontSize: 15, color: '#D8B4FE', display: 'block', marginBottom: 6 }}>
                  <FlaskConical size={15} style={{ verticalAlign: '-2px', marginRight: 6 }} />
                  女巫行动阶段（解药：{gs.witchState.antidoteLeft ? '剩余1瓶' : '已用'} · 毒药：{gs.witchState.poisonLeft ? '剩余1瓶' : '已用'}）
                </strong>
                <p style={{ fontSize: 13.5, margin: '0 0 12px', opacity: 0.9 }}>
                  {gs.witchState.antidoteLeft && gs.witchState.attackedName
                    ? `昨晚被狼人袭击的是【${gs.witchState.attackedName}】。是否使用解药救活，或点击下方某位玩家使用毒药？`
                    : '你可以选择点击下方一名玩家使用毒药，或直接跳过本夜。'}
                </p>
                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                  {gs.witchState.antidoteLeft && gs.witchState.attackedId && (
                    <button
                      type="button"
                      className="btn btn-emerald"
                      disabled={gs.witchState.attackedId === user.id && !gs.witchState.canSaveSelf}
                      onClick={() =>
                        sendWs({
                          type: 'game_action',
                          action: { type: 'witch_action', decision: 'save' },
                        })
                      }
                    >
                      🧪 使用解药救活 {gs.witchState.attackedName}
                    </button>
                  )}
                  {gs.witchState.poisonLeft && (
                    <button
                      type="button"
                      className="btn btn-crimson"
                      disabled={!selectedTarget}
                      onClick={() =>
                        sendWs({
                          type: 'game_action',
                          action: {
                            type: 'witch_action',
                            decision: 'poison',
                            targetId: selectedTarget,
                          },
                        })
                      }
                    >
                      ☠️ 毒杀 {selectedTarget ? gs.players.find((p) => p.id === selectedTarget)?.nickname : '（请先点选目标）'}
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() =>
                      sendWs({
                        type: 'game_action',
                        action: { type: 'witch_action', decision: 'skip' },
                      })
                    }
                  >
                    暂不用药
                  </button>
                </div>
              </div>
            )}

            {gs.isNight && !canWolfAct && !canSeerAct && !canGuardAct && !canWitchAct && (
              <div className="card" style={{ padding: 15, textAlign: 'center', opacity: 0.9 }}>
                🌙 夜深人静，请耐心等待其他神职与狼人完成夜晚行动…
              </div>
            )}

            {/* Hunter OR Wolf King Revenge Shot */}
            {isPendingShooter && (
              <div className="card" style={{ padding: 16, borderColor: '#F59E0B', background: '#FFFBEB', color: '#1F1B18' }}>
                <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
                  <div>
                    <strong style={{ fontSize: 15 }}>
                      {gs.pendingShooterRole === 'wolfking'
                        ? '👑🐺 狼王技能触发！你可以临终开枪带走一名存活玩家！'
                        : '🔫 猎人技能触发！你可以开枪带走一名存活玩家！'}
                    </strong>
                    <div style={{ fontSize: 13, color: 'var(--ink-secondary)', marginTop: 2 }}>
                      点击下方玩家头像选中目标，或选择压枪不开火。
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button
                      type="button"
                      className="btn btn-crimson"
                      disabled={!selectedTarget}
                      onClick={() =>
                        sendWs({
                          type: 'game_action',
                          action: { type: 'revenge_shot', targetId: selectedTarget },
                        })
                      }
                    >
                      <Crosshair size={15} /> 开枪带走
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary"
                      onClick={() =>
                        sendWs({
                          type: 'game_action',
                          action: { type: 'revenge_shot', targetId: null },
                        })
                      }
                    >
                      不开枪
                    </button>
                  </div>
                </div>
              </div>
            )}

            {gs.phase === 'day_discuss' && gs.isAlive && (
              <div className="card" style={{ padding: 14, display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                <span style={{ fontSize: 13.5 }}>
                  💬 可在右侧发言区发表推论。聊完后可提前进入放逐投票（{gs.readyToVoteCount}/{gs.aliveHumanCount} 真人已就绪）
                </span>
                <button
                  type="button"
                  className="btn btn-violet btn-sm"
                  disabled={gs.readyToVote}
                  onClick={() => sendWs({ type: 'game_action', action: { type: 'ready_vote' } })}
                >
                  <FastForward size={14} /> {gs.readyToVote ? '已申请进入投票…' : '聊完了，立刻投票'}
                </button>
              </div>
            )}

            {gs.phase === 'day_vote' && gs.isAlive && !gs.canVoteToday && (
              <div className="card" style={{ padding: 14, background: '#FEF3C7', borderColor: '#F59E0B', color: '#92400E' }}>
                🃏 你已翻牌为明牌白痴，本轮不参与放逐投票，请等待其他存活玩家投票结束…
              </div>
            )}

            {canDayVote && (
              <div className="card" style={{ padding: 16, borderColor: 'var(--coral)', background: 'var(--coral-soft)' }}>
                <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
                  <div>
                    <strong style={{ fontSize: 15 }}>🗳️ 白天公投：点击下方你怀疑是狼人的玩家头像！</strong>
                    <div style={{ fontSize: 13, color: 'var(--ink-secondary)', marginTop: 2 }}>
                      {selectedTarget
                        ? `将投票放逐：${gs.players.find((p) => p.id === selectedTarget)?.nickname}`
                        : '也可以选择弃票。'}
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button
                      type="button"
                      className="btn btn-crimson"
                      disabled={!selectedTarget}
                      onClick={() =>
                        sendWs({
                          type: 'game_action',
                          action: { type: 'day_vote', targetId: selectedTarget },
                        })
                      }
                    >
                      <Vote size={15} /> 确认放逐投票
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary"
                      onClick={() =>
                        sendWs({
                          type: 'game_action',
                          action: { type: 'day_vote', targetId: 'abstain' },
                        })
                      }
                    >
                      弃票
                    </button>
                  </div>
                </div>
              </div>
            )}

            {gs.phase === 'finished' && (
              <div
                className="card"
                style={{
                  padding: 22,
                  textAlign: 'center',
                  background: gs.winner === 'good' ? '#ECFDF5' : '#FEF2F2',
                  borderColor: gs.winner === 'good' ? '#10B981' : '#EF4444',
                }}
              >
                <div style={{ fontSize: 38 }}>{gs.winner === 'good' ? '☀️' : '🐺'}</div>
                <h2 style={{ margin: '6px 0 8px' }}>
                  {gs.winner === 'good' ? '村庄迎来黎明，好人阵营获胜！' : '黑夜吞噬村庄，狼人阵营获胜！'}
                </h2>
                <p style={{ margin: '0 0 16px', fontSize: 14.5, color: 'var(--ink-secondary)' }}>
                  {gs.winReason}
                </p>
                <button
                  type="button"
                  className="btn btn-primary btn-lg"
                  onClick={() => sendWs({ type: 'return_waiting' })}
                >
                  <RotateCcw size={17} /> 返回准备区再来一局
                </button>
              </div>
            )}

            {/* Village Players Grid */}
            <div className="table-grid">
              {gs.players.map((p) => {
                const selectable = isTargetSelectable(p);
                const selected = selectedTarget === p.id;
                const blockedByGuardRepeat =
                  canGuardAct && p.id === gs.guardState?.lastGuardTargetId;
                return (
                  <div
                    key={p.id}
                    className={`player-tile ${!p.alive ? 'dead' : ''} ${selectable ? 'selectable' : ''} ${selected ? 'selected' : ''}`}
                    onClick={() => {
                      if (selectable) setSelectedTarget(p.id);
                    }}
                  >
                    <div style={{ position: 'absolute', top: 7, left: 9, fontSize: 11, fontWeight: 700, opacity: 0.65 }}>
                      {p.seat}号
                    </div>
                    <Avatar avatar={p.avatar} size={46} isBot={p.isBot} />
                    <div style={{ fontWeight: 700, fontSize: 13.5 }}>
                      {p.nickname}
                      {p.id === user.id && <span style={{ color: 'var(--coral)', fontSize: 11.5 }}> (我)</span>}
                    </div>

                    <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 4 }}>
                      {!p.alive && (
                        <span className="tag" style={{ background: '#374151', color: '#F9FAFB', fontSize: 11 }}>
                          {DEATH_LABEL[p.deathCause] || '已出局'}
                        </span>
                      )}
                      {blockedByGuardRepeat && (
                        <span className="tag" style={{ background: '#4B5563', color: '#E5E7EB', fontSize: 10.5 }}>
                          昨晚已守
                        </span>
                      )}
                      {p.isFlippedIdiot && !gs.winner && (
                        <span className="tag" style={{ background: '#FEF3C7', color: '#92400E', fontSize: 11 }}>
                          🃏 明牌白痴
                        </span>
                      )}
                      {p.isFellowWolf && !hideRole && !p.revealedRole && (
                        <span className="tag" style={{ background: '#FEE2E2', color: '#991B1B', fontSize: 11 }}>
                          {p.fellowWolfRole === 'wolfking' ? '👑 狼王同伴' : '🐺 狼队友'}
                        </span>
                      )}
                      {p.revealedRole && (!p.isFlippedIdiot || gs.phase === 'finished') && (
                        <span
                          className="tag"
                          style={{
                            background: p.revealedRole.team === 'wolf' ? '#FEE2E2' : '#EDE9FE',
                            color: p.revealedRole.team === 'wolf' ? '#991B1B' : '#5B21B6',
                            fontSize: 11.5,
                          }}
                        >
                          {p.revealedRole.icon} {p.revealedRole.name}
                        </span>
                      )}
                      {gs.phase === 'day_vote' && p.alive && !p.isFlippedIdiot && (
                        <span
                          className="tag"
                          style={{
                            background: p.hasVoted ? '#D1FAE5' : 'rgba(148,163,184,0.2)',
                            color: p.hasVoted ? '#065F46' : 'inherit',
                            fontSize: 11,
                          }}
                        >
                          {p.hasVoted ? '✓ 已投票' : '思考中'}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Private Wolf Chat Box */}
            {isWolf && gs.isAlive && gs.phase !== 'finished' && (
              <div className="card" style={{ padding: 14, borderColor: '#DC2626' }}>
                <strong style={{ fontSize: 13.5, color: '#F87171', display: 'block', marginBottom: 8 }}>
                  🐺 狼人专属密聊频道（好人完全不可见）
                </strong>
                <div style={{ maxHeight: 110, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 6, marginBottom: 8 }}>
                  {gs.wolfChat.length === 0 ? (
                    <span style={{ fontSize: 12.5, opacity: 0.7 }}>和狼队友商量一下今晚刀谁或明天怎么悍跳吧…</span>
                  ) : (
                    gs.wolfChat.map((wc) => (
                      <div key={wc.id} className="chat-msg" style={{ fontSize: 12.5 }}>
                        <strong style={{ marginRight: 6 }}>{wc.nickname}:</strong>
                        {wc.text}
                      </div>
                    ))
                  )}
                </div>
                <form onSubmit={handleWolfChat} style={{ display: 'flex', gap: 8 }}>
                  <input
                    className="input"
                    placeholder="发送狼队私密消息…"
                    value={wolfText}
                    onChange={(e) => setWolfText(e.target.value)}
                    maxLength={80}
                  />
                  <button type="submit" className="btn btn-crimson btn-sm">
                    <Send size={14} />
                  </button>
                </form>
              </div>
            )}
          </div>

          {/* Right: Village Event & Speech Chronicle */}
          <div className="card chat-panel" style={{ maxHeight: 650 }}>
            <div style={{ padding: '12px 15px', borderBottom: '1px solid rgba(148,163,184,0.25)', fontWeight: 800, fontSize: 14.5 }}>
              📜 村庄动态与白日发言
            </div>
            <div className="chat-messages">
              {(gs.publicLog || []).map((m) => (
                <div key={m.id} className={`chat-msg ${m.kind !== 'chat' ? 'system' : ''}`}>
                  {m.kind === 'chat' ? (
                    <>
                      <strong style={{ marginRight: 6 }}>{m.nickname}:</strong>
                      <span>{m.text}</span>
                    </>
                  ) : (
                    m.text
                  )}
                </div>
              ))}
              <div ref={logEndRef} />
            </div>
            <form className="chat-form" onSubmit={handleDayChat}>
              <input
                className="input"
                placeholder={
                  gs.isNight
                    ? '天黑请闭眼，天亮后可发言…'
                    : !gs.isAlive
                    ? '你已出局，无法发言…'
                    : '发表你的推理与站边…'
                }
                disabled={gs.isNight || !gs.isAlive || gs.phase === 'finished'}
                value={dayText}
                onChange={(e) => setDayText(e.target.value)}
                maxLength={100}
              />
              <button
                type="submit"
                className="btn btn-violet btn-sm"
                disabled={gs.isNight || !gs.isAlive || gs.phase === 'finished'}
              >
                <Send size={14} />
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
