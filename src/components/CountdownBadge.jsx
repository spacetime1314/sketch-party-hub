import React, { useEffect, useState } from 'react';
import { Clock } from 'lucide-react';

export function CountdownBadge({ endAt, label = '' }) {
  const [remain, setRemain] = useState(() =>
    endAt ? Math.max(0, Math.ceil((endAt - Date.now()) / 1000)) : 0
  );

  useEffect(() => {
    if (!endAt) {
      setRemain(0);
      return;
    }
    const tick = () => {
      setRemain(Math.max(0, Math.ceil((endAt - Date.now()) / 1000)));
    };
    tick();
    const id = setInterval(tick, 300);
    return () => clearInterval(id);
  }, [endAt]);

  if (!endAt) return null;

  return (
    <div className={`timer-pill ${remain <= 10 ? 'urgent' : ''}`}>
      <Clock size={14} />
      {label && <span>{label}</span>}
      <span>{remain}s</span>
    </div>
  );
}
