import React from 'react';

export function Avatar({
  avatar = { emoji: '🦊', bg: '#FFE8D6' },
  size = 44,
  isHost = false,
  isBot = false,
  online = true,
}) {
  return (
    <div
      className="avatar"
      style={{
        width: size,
        height: size,
        backgroundColor: avatar?.bg || '#FFE8D6',
        fontSize: Math.round(size * 0.52),
        opacity: online === false ? 0.5 : 1,
      }}
    >
      {isHost && <span className="avatar-crown" title="房主">👑</span>}
      <span>{avatar?.emoji || '🦊'}</span>
      {isBot && (
        <span
          className="avatar-badge"
          style={{ background: '#1F1B18', color: '#FFFFFF' }}
        >
          AI
        </span>
      )}
    </div>
  );
}
