import React, { useState, useRef, useEffect } from 'react';
import { Eye, EyeOff, Send, Vote, RotateCcw, Sparkles } from 'lucide-react';
import { Avatar } from '../Avatar.jsx';
import { CountdownBadge } from '../CountdownBadge.jsx';

export function UndercoverGameView({ room, user, sendWs }) {
  const gs = room.gameState;
  const isHost = room.hostId === user.id;
  const [hideWord, setHideWord] = useState(false);
  const [speechText, setSpeechText] = useState('');
  const [selectedVote, setSelectedVote] = useState('');
  const logEndRef = useRef(null);

  const me = gs.players.find((p) => p.id === user.id);
  const isMyTurn = gs.phase === 'speaking' && gs.currentSpeakerId === user.id;
  const canVote = gs.phase === 'voting' && me?.alive && !gs.myVote;

  useEffect(() => {
    logEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [gs.speeches.length, gs.systemLog.length]);

  useEffect(() => {
    if (gs.phase !== 'voting') setSelectedVote('');
  }, [gs.phase]);

  const handleSpeechSubmit = (e) => {
    e.preventDefault();
    if (!speechText.trim()) return;
    sendWs({ type: 'game_action', action: { type: 'speak', text: speechText } });
    setSpeechText('');
  };

  const handleVoteConfirm = () => {
    if (!selectedVote) return;
    sendWs({ type: 'game_action', action: { type: 'vote', targetId: selectedVote } });
  };

  const latestSpeechByPlayer = {};
  for (const s of gs.speeches) {
    if (s.round === gs.round) latestSpeechByPlayer[s.playerId] = s.text;
  }

  const roleBadge = (role) => {
    if (role === 'undercover') return { label: '卧底', bg: '#FEE2E2', color: '#B91C1C' };
    if (role === 'blank') return { label: '白板', bg: '#F3F4F6', color: '#374151' };
    return { label: '平民', bg: '#D1FAE5', color: '#065F46' };
  };

  const currentSpeaker = gs.players.find((p) => p.id === gs.currentSpeakerId);

  return (
    <div className="page-container fade-in" style={{ paddingTop: 14 }}>
      {/* Top Status Banner */}
      <div
        className="card"
        style={{
          padding: '14px 20px',
          marginBottom: 16,
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <span className="tag" style={{ background: 'var(--amber-soft)', color: '#B45309' }}>
            🕵️ 谁是卧底 · 第 {gs.round} 轮
          </span>
          <span style={{ fontSize: 14, fontWeight: 700 }}>
            {gs.phase === 'speaking' && `轮流描述阶段：当前由 ${currentSpeaker?.nickname || ''} 发言`}
            {gs.phase === 'voting' && `公投阶段：已投票 ${gs.votedCount}/${gs.aliveCount} 人`}
            {gs.phase === 'vote_result' && '正在揭晓本轮公投结果…'}
            {gs.phase === 'finished' &&
              (gs.winner === 'civilian' ? '🎉 平民阵营获胜！' : '🕵️ 卧底阵营逆袭获胜！')}
          </span>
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
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {/* Secret Word Card */}
          <div
            className="card"
            style={{
              padding: '16px 20px',
              background: 'linear-gradient(125deg, #FFFBEB 0%, #FEF3C7 100%)',
              borderColor: '#FCD34D',
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 14,
            }}
          >
            <div>
              <div style={{ fontSize: 12.5, fontWeight: 700, color: '#92400E' }}>
                你的秘密词语（分类：{gs.category}）· 切勿直接说出原字！
              </div>
              <div style={{ fontSize: 28, fontWeight: 900, marginTop: 4, letterSpacing: '0.06em' }}>
                {hideWord ? '● ● ● ●' : gs.myWord}
              </div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              {!me?.alive && (
                <span className="tag" style={{ background: '#FEE2E2', color: '#B91C1C' }}>
                  你已出局（观战中）
                </span>
              )}
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setHideWord((v) => !v)}
              >
                {hideWord ? <Eye size={15} /> : <EyeOff size={15} />}
                {hideWord ? '显示词语' : '防偷看隐藏'}
              </button>
            </div>
          </div>

          {/* Action Banner for Speaking / Voting / Results / Finish */}
          {isMyTurn && (
            <div className="card" style={{ padding: 18, borderColor: 'var(--amber)', background: '#FFFDF7' }}>
              <div style={{ fontWeight: 800, fontSize: 15, marginBottom: 10 }}>
                🎤 轮到你发言啦！用一句话巧妙描述「{gs.isBlank ? '你猜测的词' : gs.myWord}」：
              </div>
              <form onSubmit={handleSpeechSubmit} style={{ display: 'flex', gap: 10 }}>
                <input
                  className="input"
                  placeholder="例如：夏天经常吃 / 每天都会用到它…"
                  value={speechText}
                  onChange={(e) => setSpeechText(e.target.value)}
                  maxLength={60}
                  autoFocus
                />
                <button type="submit" className="btn btn-primary">
                  <Send size={15} /> 提交描述
                </button>
              </form>
            </div>
          )}

          {canVote && (
            <div className="card" style={{ padding: 16, borderColor: 'var(--coral)', background: 'var(--coral-soft)' }}>
              <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
                <div>
                  <strong style={{ fontSize: 15 }}>🗳️ 请点击下方一位可疑玩家的头像，然后确认放逐投票！</strong>
                  <div style={{ fontSize: 13, color: 'var(--ink-secondary)', marginTop: 2 }}>
                    {selectedVote
                      ? `已选中：${gs.players.find((p) => p.id === selectedVote)?.nickname}`
                      : '不能投给自己，请根据各人发言判断谁拿了不一样的词。'}
                  </div>
                </div>
                <button
                  type="button"
                  className="btn btn-crimson"
                  disabled={!selectedVote}
                  onClick={handleVoteConfirm}
                >
                  <Vote size={16} /> 确认投票放逐
                </button>
              </div>
            </div>
          )}

          {gs.phase === 'vote_result' && gs.lastVoteResult && (
            <div className="card" style={{ padding: 18, background: '#FFF8F1', borderColor: '#FDBA74' }}>
              <strong style={{ fontSize: 16 }}>
                {gs.lastVoteResult.isTie
                  ? '⚖️ 本轮出现平票，无人出局！'
                  : `⚖️ ${gs.lastVoteResult.eliminatedName} 票数最高被放逐！身份揭晓：【${roleBadge(gs.lastVoteResult.eliminatedRole).label}】`}
              </strong>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
                {Object.entries(gs.lastVoteResult.tally || {}).map(([pid, count]) => {
                  const p = gs.players.find((pl) => pl.id === pid);
                  return (
                    <span key={pid} className="tag" style={{ background: '#FFFFFF', border: '1px solid var(--border-warm)' }}>
                      {p?.nickname}：{count} 票
                    </span>
                  );
                })}
              </div>
            </div>
          )}

          {gs.phase === 'finished' && (
            <div className="card" style={{ padding: 22, background: '#FFFBEB', borderColor: '#F59E0B', textAlign: 'center' }}>
              <div style={{ fontSize: 36 }}>{gs.winner === 'civilian' ? '🎉' : '🕵️'}</div>
              <h2 style={{ margin: '6px 0 8px' }}>
                {gs.winner === 'civilian' ? '平民阵营胜利！' : '卧底阵营逆袭获胜！'}
              </h2>
              {gs.revealedWords && (
                <div style={{ display: 'flex', justifyContent: 'center', gap: 14, flexWrap: 'wrap', marginBottom: 16 }}>
                  <span className="tag" style={{ background: '#D1FAE5', color: '#065F46', fontSize: 14, padding: '6px 14px' }}>
                    平民词：{gs.revealedWords.civilian}
                  </span>
                  <span className="tag" style={{ background: '#FEE2E2', color: '#B91C1C', fontSize: 14, padding: '6px 14px' }}>
                    卧底词：{gs.revealedWords.undercover}
                  </span>
                </div>
              )}
              <button
                type="button"
                className="btn btn-primary btn-lg"
                onClick={() => sendWs({ type: 'return_waiting' })}
              >
                <Sparkles size={17} /> 返回准备区再来一局
              </button>
            </div>
          )}

          {/* Player Seating Grid */}
          <div className="table-grid">
            {gs.players.map((p) => {
              const isSpeaking = gs.phase === 'speaking' && gs.currentSpeakerId === p.id;
              const isSelectable = canVote && p.alive && p.id !== user.id;
              const isSelected = selectedVote === p.id;
              const latestText = latestSpeechByPlayer[p.id];
              const rBadge = p.role ? roleBadge(p.role) : null;

              return (
                <div
                  key={p.id}
                  className={`player-tile ${!p.alive ? 'dead' : ''} ${isSpeaking ? 'speaking' : ''} ${isSelectable ? 'selectable' : ''} ${isSelected ? 'selected' : ''}`}
                  onClick={() => {
                    if (isSelectable) setSelectedVote(p.id);
                  }}
                >
                  <Avatar avatar={p.avatar} size={48} isBot={p.isBot} />
                  <div style={{ fontWeight: 700, fontSize: 14 }}>
                    {p.nickname}
                    {p.id === user.id && <span style={{ color: 'var(--coral)', fontSize: 11.5 }}> (我)</span>}
                  </div>

                  {rBadge && (
                    <span className="tag" style={{ background: rBadge.bg, color: rBadge.color, fontSize: 11.5 }}>
                      {rBadge.label}
                      {p.word && ` · ${p.word}`}
                    </span>
                  )}

                  {!p.alive && !rBadge && (
                    <span className="tag" style={{ background: '#E5E7EB', color: '#4B5563', fontSize: 11 }}>
                      已出局
                    </span>
                  )}

                  {isSpeaking && (
                    <span className="tag" style={{ background: 'var(--amber-soft)', color: '#B45309', fontSize: 11 }}>
                      🎤 正在发言…
                    </span>
                  )}

                  {gs.phase === 'voting' && p.alive && (
                    <span
                      className="tag"
                      style={{
                        background: p.hasVoted ? 'var(--emerald-soft)' : 'var(--bg-soft)',
                        color: p.hasVoted ? '#065F46' : 'var(--ink-muted)',
                        fontSize: 11,
                      }}
                    >
                      {p.hasVoted ? '✓ 已投票' : '思考中'}
                    </span>
                  )}

                  {latestText && (
                    <div
                      style={{
                        marginTop: 4,
                        width: '100%',
                        padding: '6px 8px',
                        borderRadius: 10,
                        background: 'var(--bg-soft)',
                        fontSize: 12,
                        color: 'var(--ink-primary)',
                        lineHeight: 1.45,
                      }}
                    >
                      “{latestText}”
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Right: Speech Chronicle */}
        <div className="card chat-panel" style={{ maxHeight: 620 }}>
          <div style={{ padding: '12px 15px', borderBottom: '1.5px solid var(--border-warm)', fontWeight: 800, fontSize: 14.5 }}>
            📝 发言与局势记录
          </div>
          <div className="chat-messages">
            {gs.systemLog.map((line, i) => (
              <div key={`sys_${i}`} className="chat-msg system">
                {line}
              </div>
            ))}
            {gs.speeches.map((sp) => (
              <div key={sp.id} className="chat-msg">
                <div style={{ fontSize: 11.5, color: 'var(--ink-muted)', marginBottom: 2 }}>
                  第 {sp.round} 轮 · <strong style={{ color: 'var(--ink-primary)' }}>{sp.nickname}</strong>
                </div>
                <div>{sp.text}</div>
              </div>
            ))}
            <div ref={logEndRef} />
          </div>
        </div>
      </div>
    </div>
  );
}
