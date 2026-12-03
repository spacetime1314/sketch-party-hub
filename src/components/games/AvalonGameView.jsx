import React, { useState, useEffect, useRef } from 'react';
import {
  Shield,
  Sword,
  ThumbsUp,
  ThumbsDown,
  CheckCircle2,
  XCircle,
  Send,
  RotateCcw,
  Eye,
  EyeOff,
  Crosshair,
} from 'lucide-react';
import { Avatar } from '../Avatar.jsx';
import { CountdownBadge } from '../CountdownBadge.jsx';

export function AvalonGameView({ room, user, sendWs }) {
  const gs = room.gameState;
  const isHost = room.hostId === user.id;
  const isLeader = gs.leaderId === user.id;
  const isOnTeam = gs.proposedTeam.includes(user.id);
  const isAssassin = gs.assassinId === user.id;
  const isGood = gs.myRole?.team === 'good';

  const [hideRole, setHideRole] = useState(false);
  const [pickedTeam, setPickedTeam] = useState([]);
  const [assassinateTarget, setAssassinateTarget] = useState('');
  const [chatText, setChatText] = useState('');
  const chatEndRef = useRef(null);

  useEffect(() => {
    setPickedTeam([]);
  }, [gs.phase, gs.questIndex, gs.leaderId]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [gs.chatLog?.length]);

  const toggleTeamMember = (id) => {
    if (gs.phase !== 'propose' || !isLeader) return;
    setPickedTeam((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= gs.requiredTeamSize) return prev;
      return [...prev, id];
    });
  };

  const handleChat = (e) => {
    e.preventDefault();
    if (!chatText.trim()) return;
    sendWs({ type: 'game_action', action: { type: 'chat', text: chatText } });
    setChatText('');
  };

  const visionLabel = (tag) => {
    if (tag === 'evil') return { text: '红方坏人', bg: '#FEE2E2', color: '#991B1B' };
    if (tag === 'evil_ally') return { text: '红方同伴', bg: '#FEE2E2', color: '#991B1B' };
    if (tag === 'merlin_or_morgana') return { text: '梅林 / 莫甘娜', bg: '#EDE9FE', color: '#5B21B6' };
    return null;
  };

  const leaderName = gs.players.find((p) => p.id === gs.leaderId)?.nickname;

  return (
    <div className="page-container fade-in" style={{ paddingTop: 14 }}>
      {/* Top Bar */}
      <div
        className="card"
        style={{
          padding: '13px 18px',
          marginBottom: 14,
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <span className="tag" style={{ background: 'var(--royal-soft)', color: 'var(--royal)' }}>
            ⚔️ 阿瓦隆 · 第 {gs.questIndex + 1} 轮任务
          </span>
          <strong style={{ fontSize: 14 }}>
            {gs.phase === 'propose' && `队长 ${leaderName} 正在挑选 ${gs.requiredTeamSize} 名出征队员`}
            {gs.phase === 'vote' && '全员公开表决出征名单！'}
            {gs.phase === 'vote_result' && '正在公示本轮表决票型…'}
            {gs.phase === 'quest' && '出征队员秘密执行任务中…'}
            {gs.phase === 'quest_result' && '任务卷轴已揭晓！'}
            {gs.phase === 'assassinate' && '🗡️ 终局时刻：刺客正在指认梅林！'}
            {gs.phase === 'finished' &&
              (gs.winner === 'good' ? '🛡️ 蓝方亚瑟阵营获胜！' : '🗡️ 红方莫德雷德阵营获胜！')}
          </strong>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          {gs.phase !== 'finished' && <CountdownBadge endAt={gs.phaseEndAt} />}
          {isHost && (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => sendWs({ type: 'return_waiting' })}
            >
              <RotateCcw size={14} /> 返回准备区
            </button>
          )}
        </div>
      </div>

      <div className="board-layout">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 15 }}>
          {/* Camelot Mission Track & Reject Counter */}
          <div className="card" style={{ padding: 16 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, flexWrap: 'wrap', gap: 8 }}>
              <strong style={{ fontSize: 14.5 }}>🏰 卡美洛五轮任务进度（先胜 3 轮占优）</strong>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12.5, color: 'var(--ink-secondary)' }}>
                <span>连续流局次数：</span>
                {[0, 1, 2, 3, 4].map((idx) => (
                  <span
                    key={idx}
                    style={{
                      width: 12,
                      height: 12,
                      borderRadius: 99,
                      display: 'inline-block',
                      background: idx < gs.rejectTrack ? 'var(--crimson)' : 'var(--border-warm)',
                    }}
                  />
                ))}
                <strong>{gs.rejectTrack}/5</strong>
              </div>
            </div>

            <div className="quest-track">
              {gs.questSizes.map((size, idx) => {
                const res = gs.questResults[idx];
                const isCur = idx === gs.questIndex && gs.phase !== 'finished';
                const cls = res ? res.status : isCur ? 'current' : '';
                const needTwo = idx === 3 && gs.twoFailOn4;
                return (
                  <div key={idx} className={`quest-shield ${cls}`}>
                    <span style={{ fontSize: 11.5, fontWeight: 700, opacity: 0.78 }}>
                      任务 {idx + 1}
                    </span>
                    <div style={{ fontSize: 22, fontWeight: 900 }}>
                      {res ? (res.status === 'success' ? '🛡️' : '💥') : `${size}人`}
                    </div>
                    <span style={{ fontSize: 11, fontWeight: 600 }}>
                      {res
                        ? `${res.successes}成 / ${res.fails}败`
                        : needTwo
                        ? '需2败才败'
                        : '1败即败'}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* My Secret Identity Banner */}
          <div
            className="card"
            style={{
              padding: '14px 18px',
              background: isGood
                ? 'linear-gradient(125deg, #EFF6FF 0%, #DBEAFE 100%)'
                : 'linear-gradient(125deg, #FEF2F2 0%, #FEE2E2 100%)',
              borderColor: isGood ? '#93C5FD' : '#FCA5A5',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
              flexWrap: 'wrap',
            }}
          >
            <div style={{ flex: 1, minWidth: 220 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span
                  className="tag"
                  style={{
                    background: isGood ? '#1E40AF' : '#B91C1C',
                    color: '#FFFFFF',
                  }}
                >
                  {hideRole ? '身份已隐藏' : `${isGood ? '蓝方好人' : '红方坏人'} · ${gs.myRole?.name}`}
                </span>
              </div>
              <div style={{ fontSize: 13, color: 'var(--ink-secondary)', marginTop: 6, lineHeight: 1.5 }}>
                {hideRole ? '点击右侧按钮即可查看你的角色与技能说明。' : gs.myRole?.desc}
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

          {/* Interactive Phase Action Panel */}
          {gs.phase === 'propose' && isLeader && (
            <div className="card" style={{ padding: 16, borderColor: 'var(--royal)', background: '#F8FAFF' }}>
              <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
                <div>
                  <strong style={{ fontSize: 15 }}>
                    👑 你是本轮队长！请点击下方玩家选择 {gs.requiredTeamSize} 名出征队员（已选 {pickedTeam.length}/{gs.requiredTeamSize}）
                  </strong>
                  <div style={{ fontSize: 12.5, color: 'var(--ink-secondary)', marginTop: 3 }}>
                    选好后将由全员公开投票决定是否放行发车。
                  </div>
                </div>
                <button
                  type="button"
                  className="btn btn-royal"
                  disabled={pickedTeam.length !== gs.requiredTeamSize}
                  onClick={() =>
                    sendWs({
                      type: 'game_action',
                      action: { type: 'propose_team', teamIds: pickedTeam },
                    })
                  }
                >
                  <Shield size={16} /> 提名出征名单
                </button>
              </div>
            </div>
          )}

          {gs.phase === 'vote' && (
            <div className="card" style={{ padding: 16, borderColor: 'var(--amber)', background: '#FFFDF7' }}>
              <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
                <div>
                  <strong style={{ fontSize: 15 }}>🗳️ 是否赞成本轮出征名单？</strong>
                  <div style={{ fontSize: 13, color: 'var(--ink-secondary)', marginTop: 3 }}>
                    名单：{gs.proposedTeam.map((id) => gs.players.find((p) => p.id === id)?.nickname).join('、')}
                  </div>
                </div>
                {gs.myVote ? (
                  <span className="tag" style={{ background: 'var(--emerald-soft)', color: '#065F46', fontSize: 13, padding: '7px 14px' }}>
                    已表决：{gs.myVote === 'approve' ? '👍 赞成' : '👎 反对'}（等待他人…）
                  </span>
                ) : (
                  <div style={{ display: 'flex', gap: 10 }}>
                    <button
                      type="button"
                      className="btn btn-emerald"
                      onClick={() =>
                        sendWs({ type: 'game_action', action: { type: 'vote_team', vote: 'approve' } })
                      }
                    >
                      <ThumbsUp size={16} /> 赞成发车
                    </button>
                    <button
                      type="button"
                      className="btn btn-crimson"
                      onClick={() =>
                        sendWs({ type: 'game_action', action: { type: 'vote_team', vote: 'reject' } })
                      }
                    >
                      <ThumbsDown size={16} /> 反对重选
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}

          {gs.phase === 'quest' && isOnTeam && (
            <div className="card" style={{ padding: 18, borderColor: 'var(--royal)', background: '#EFF6FF' }}>
              <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
                <div>
                  <strong style={{ fontSize: 15 }}>⚔️ 你已踏上任务征程！请秘密打出一张任务牌：</strong>
                  <div style={{ fontSize: 12.5, color: 'var(--ink-secondary)', marginTop: 3 }}>
                    {isGood
                      ? '作为蓝方正义成员，你只能打出「任务成功」牌。'
                      : '作为红方潜伏者，你可以选择秘密破坏，也可以暂时伪装出成功！'}
                  </div>
                </div>
                {gs.myQuestCard ? (
                  <span className="tag" style={{ background: '#FFFFFF', color: 'var(--royal)', padding: '7px 14px', fontSize: 13 }}>
                    已秘密提交任务牌，等待其他队员…
                  </span>
                ) : (
                  <div style={{ display: 'flex', gap: 10 }}>
                    <button
                      type="button"
                      className="btn btn-royal"
                      onClick={() =>
                        sendWs({ type: 'game_action', action: { type: 'quest_card', card: 'success' } })
                      }
                    >
                      <CheckCircle2 size={16} /> 任务成功
                    </button>
                    <button
                      type="button"
                      className="btn btn-crimson"
                      disabled={isGood}
                      title={isGood ? '蓝方好人不能破坏任务' : '暗中破坏本次任务'}
                      onClick={() =>
                        sendWs({ type: 'game_action', action: { type: 'quest_card', card: 'fail' } })
                      }
                    >
                      <XCircle size={16} /> 任务失败
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}

          {gs.phase === 'quest_result' && gs.lastQuestReveal && (
            <div
              className="card"
              style={{
                padding: 18,
                textAlign: 'center',
                background: gs.lastQuestReveal.status === 'success' ? '#EFF6FF' : '#FEF2F2',
                borderColor: gs.lastQuestReveal.status === 'success' ? '#60A5FA' : '#F87171',
              }}
            >
              <strong style={{ fontSize: 18 }}>
                {gs.lastQuestReveal.status === 'success'
                  ? `🛡️ 第 ${gs.lastQuestReveal.questNumber} 轮任务成功！`
                  : `💥 第 ${gs.lastQuestReveal.questNumber} 轮任务惨遭破坏！`}
              </strong>
              <div style={{ marginTop: 6, fontSize: 14, color: 'var(--ink-secondary)' }}>
                结果洗牌公示：<strong>{gs.lastQuestReveal.successes} 张成功</strong> ·{' '}
                <strong style={{ color: 'var(--crimson)' }}>{gs.lastQuestReveal.fails} 张失败</strong>
              </div>
            </div>
          )}

          {gs.phase === 'assassinate' && (
            <div className="card" style={{ padding: 18, background: '#FEF2F2', borderColor: '#DC2626' }}>
              <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
                <div>
                  <strong style={{ fontSize: 16, color: '#991B1B' }}>
                    🗡️ 最终刺杀时刻！蓝方已完成 3 次任务，但红方刺客还有一击翻盘的机会！
                  </strong>
                  <div style={{ fontSize: 13, color: '#7F1D1D', marginTop: 4 }}>
                    {isAssassin
                      ? '你是刺客！请点击下方你怀疑是「梅林」的蓝方玩家，然后确认刺杀！'
                      : '请等待刺客亮刀指认梅林…'}
                  </div>
                </div>
                {isAssassin && (
                  <button
                    type="button"
                    className="btn btn-crimson"
                    disabled={!assassinateTarget}
                    onClick={() =>
                      sendWs({
                        type: 'game_action',
                        action: { type: 'assassinate', targetId: assassinateTarget },
                      })
                    }
                  >
                    <Crosshair size={16} /> 确认刺杀梅林
                  </button>
                )}
              </div>
            </div>
          )}

          {gs.phase === 'finished' && (
            <div
              className="card"
              style={{
                padding: 22,
                textAlign: 'center',
                background: gs.winner === 'good' ? '#EFF6FF' : '#FEF2F2',
                borderColor: gs.winner === 'good' ? '#2563EB' : '#DC2626',
              }}
            >
              <div style={{ fontSize: 38 }}>{gs.winner === 'good' ? '🛡️' : '🗡️'}</div>
              <h2 style={{ margin: '6px 0 8px' }}>
                {gs.winner === 'good' ? '蓝方正义阵营大获全胜！' : '红方莫德雷德阵营获胜！'}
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

          {/* Round Table Players */}
          <div className="table-grid">
            {gs.players.map((p) => {
              const inPicked = pickedTeam.includes(p.id);
              const isSelectingTeam = gs.phase === 'propose' && isLeader;
              const isSelectingAssassinate =
                gs.phase === 'assassinate' &&
                isAssassin &&
                p.id !== user.id &&
                p.visionTag !== 'evil_ally';
              const isSelected = inPicked || assassinateTarget === p.id;
              const vBadge = !hideRole && p.visionTag ? visionLabel(p.visionTag) : null;

              return (
                <div
                  key={p.id}
                  className={`player-tile ${isSelectingTeam || isSelectingAssassinate ? 'selectable' : ''} ${isSelected ? 'selected' : ''}`}
                  style={{
                    borderColor:
                      p.onProposedTeam && gs.phase !== 'propose' && gs.phase !== 'finished'
                        ? '#2563EB'
                        : undefined,
                  }}
                  onClick={() => {
                    if (isSelectingTeam) toggleTeamMember(p.id);
                    else if (isSelectingAssassinate) setAssassinateTarget(p.id);
                  }}
                >
                  <div style={{ position: 'absolute', top: 7, left: 9, fontSize: 11, fontWeight: 700, color: 'var(--ink-muted)' }}>
                    #{p.seat}
                  </div>
                  <Avatar avatar={p.avatar} size={46} isHost={p.isLeader} isBot={p.isBot} />
                  <div style={{ fontWeight: 700, fontSize: 13.5 }}>
                    {p.nickname}
                    {p.id === user.id && <span style={{ color: 'var(--coral)', fontSize: 11.5 }}> (我)</span>}
                  </div>

                  <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 4 }}>
                    {p.isLeader && (
                      <span className="tag" style={{ background: '#FEF3C7', color: '#92400E', fontSize: 11 }}>
                        👑 队长
                      </span>
                    )}
                    {p.onProposedTeam && gs.phase !== 'propose' && gs.phase !== 'finished' && (
                      <span className="tag" style={{ background: '#DBEAFE', color: '#1E40AF', fontSize: 11 }}>
                        ⚔️ 出征队员
                      </span>
                    )}
                    {vBadge && !p.revealedRole && (
                      <span className="tag" style={{ background: vBadge.bg, color: vBadge.color, fontSize: 11 }}>
                        👁️ {vBadge.text}
                      </span>
                    )}
                    {p.revealedRole && (
                      <span
                        className="tag"
                        style={{
                          background: p.revealedRole.team === 'good' ? '#DBEAFE' : '#FEE2E2',
                          color: p.revealedRole.team === 'good' ? '#1E40AF' : '#991B1B',
                          fontSize: 11.5,
                        }}
                      >
                        {p.revealedRole.name}
                      </span>
                    )}
                    {p.votedChoice && (
                      <span
                        className="tag"
                        style={{
                          background: p.votedChoice === 'approve' ? '#D1FAE5' : '#FEE2E2',
                          color: p.votedChoice === 'approve' ? '#065F46' : '#991B1B',
                          fontSize: 11,
                        }}
                      >
                        {p.votedChoice === 'approve' ? '👍 赞成' : '👎 反对'}
                      </span>
                    )}
                    {gs.phase === 'vote' && !p.votedChoice && (
                      <span className="tag" style={{ background: 'var(--bg-soft)', color: 'var(--ink-muted)', fontSize: 11 }}>
                        {p.hasVoted ? '✓ 已投票' : '思考中'}
                      </span>
                    )}
                    {gs.phase === 'quest' && p.onProposedTeam && (
                      <span className="tag" style={{ background: 'var(--bg-soft)', color: 'var(--ink-secondary)', fontSize: 11 }}>
                        {p.hasSubmittedQuest ? '✓ 已出牌' : '行动中'}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right: Table Debate Chat & Log */}
        <div className="card chat-panel" style={{ maxHeight: 650 }}>
          <div style={{ padding: '12px 15px', borderBottom: '1.5px solid var(--border-warm)', fontWeight: 800, fontSize: 14.5 }}>
            <Sword size={15} style={{ verticalAlign: '-2px', marginRight: 6 }} />
            圆桌辩论与战报
          </div>
          <div className="chat-messages">
            {(gs.chatLog || []).map((m) => (
              <div key={m.id} className={`chat-msg ${m.kind === 'system' ? 'system' : ''}`}>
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
            <div ref={chatEndRef} />
          </div>
          <form className="chat-form" onSubmit={handleChat}>
            <input
              className="input"
              placeholder="发表你的逻辑分析或伪装发言…"
              value={chatText}
              onChange={(e) => setChatText(e.target.value)}
              maxLength={80}
            />
            <button type="submit" className="btn btn-royal btn-sm">
              <Send size={14} />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
