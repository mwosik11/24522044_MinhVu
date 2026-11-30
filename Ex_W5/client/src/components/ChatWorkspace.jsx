// [LAB5][Sprint 3] Workspace chat realtime — 2 phòng, drawer @container 600px, aria-live, label useId
import { useEffect, useId, useRef, useState } from 'react';
import { Menu, Send } from 'lucide-react';
import { ROOMS } from '../context/appReducer.js';
import { useAppDispatch, useAppState } from '../context/AppProvider.jsx';
import { useRealtimeRoom } from '../hooks/useRealtimeRoom.js';
import { useRoomHistory } from '../hooks/useRoomHistory.js';
import { postChatMessage } from '../lib/chatApi.js';
import styles from './ChatWorkspace.module.css';

const timeFormat = new Intl.DateTimeFormat('vi-VN', { hour: '2-digit', minute: '2-digit' });

export function ChatWorkspace() {
  const { activeRoom, messagesByRoom, user } = useAppState();
  const dispatch = useAppDispatch();
  const inputId = useId();
  const drawerId = useId();
  const listRef = useRef(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [draft, setDraft] = useState('');
  const [send, setSend] = useState({ status: 'IDLE', error: null });

  useRoomHistory(activeRoom);
  useRealtimeRoom(activeRoom);

  const messages = messagesByRoom[activeRoom] ?? [];
  const room = ROOMS.find((r) => r.id === activeRoom) ?? ROOMS[0];

  useEffect(() => {
    const list = listRef.current;
    if (list) list.scrollTop = list.scrollHeight;
  }, [messages.length]);

  const selectRoom = (roomId) => {
    dispatch({ type: 'SET_ROOM', payload: roomId });
    setDrawerOpen(false);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const text = draft.trim();
    if (!text || send.status === 'SUBMITTING') return; // chống double-submit
    setSend({ status: 'SUBMITTING', error: null });
    try {
      const saved = await postChatMessage(activeRoom, text);
      dispatch({ type: 'APPEND_MESSAGE', payload: saved }); // dedupe nếu Pusher tới trước
      setDraft('');
      setSend({ status: 'IDLE', error: null });
    } catch (err) {
      setSend({ status: 'ERROR', error: err.message });
    }
  };

  return (
    <section className={styles.shell} aria-labelledby="chat-title">
      <h2 id="chat-title" className="visually-hidden">Phòng chat thời gian thực</h2>
      <section className={styles.workspace} aria-label="Không gian chat">
        <nav id={drawerId} className={styles.drawer} data-open={drawerOpen} aria-label="Danh sách phòng">
          <ul className={styles.rooms}>
            {ROOMS.map((r) => (
              <li key={r.id}>
                <button
                  type="button"
                  className={`btn ${styles.roomBtn}`}
                  aria-current={r.id === activeRoom ? 'page' : undefined}
                  onClick={() => selectRoom(r.id)}
                >
                  {r.name}
                </button>
              </li>
            ))}
          </ul>
        </nav>

        <article className={styles.thread} aria-labelledby="room-title">
          <header className={styles.threadHeader}>
            <button
              type="button"
              className={`icon-btn ${styles.drawerToggle}`}
              aria-expanded={drawerOpen}
              aria-controls={drawerId}
              aria-label="Mở danh sách phòng"
              onClick={() => setDrawerOpen((o) => !o)}
            >
              <Menu aria-hidden="true" size={20} />
            </button>
            <h3 id="room-title">{room.name}</h3>
          </header>

          <ol ref={listRef} className={styles.messages} aria-live="polite" aria-relevant="additions">
            {messages.length === 0 ? (
              <li className={styles.empty}>Chưa có tin nhắn trong phòng này.</li>
            ) : (
              messages.map((m) => (
                <li key={m._id} className={styles.bubble} data-mine={m.senderUid === user?.uid}>
                  <span className={styles.meta}>
                    {m.senderName}
                    {m.role === 'agent' && ' · gửi qua AI agent'}
                    {' · '}
                    <time dateTime={m.createdAt}>{timeFormat.format(new Date(m.createdAt))}</time>
                  </span>
                  {m.text}
                </li>
              ))
            )}
          </ol>

          <form className={styles.composer} onSubmit={handleSubmit}>
            <label htmlFor={inputId}>Tin nhắn {user ? '' : '(đăng nhập để gửi)'}</label>
            <input
              id={inputId}
              type="text"
              value={draft}
              maxLength={500}
              autoComplete="off"
              disabled={!user}
              aria-invalid={send.status === 'ERROR'}
              aria-describedby={send.error ? `${inputId}-error` : undefined}
              onChange={(e) => setDraft(e.target.value)}
            />
            <button type="submit" className={`btn ${styles.sendBtn}`} disabled={!user || send.status === 'SUBMITTING'}>
              <Send aria-hidden="true" size={18} />
              <span>{send.status === 'SUBMITTING' ? 'Đang gửi…' : 'Gửi'}</span>
            </button>
            {send.error && (
              <p id={`${inputId}-error`} role="alert" className={`error-text ${styles.error}`}>{send.error}</p>
            )}
          </form>
        </article>
      </section>
    </section>
  );
}