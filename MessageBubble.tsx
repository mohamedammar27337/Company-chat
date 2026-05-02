"use client";
import { useState, useRef } from "react";
import { Message } from "@/types";
import { useAuthStore } from "@/store/authStore";
import { useChatStore } from "@/store/chatStore";
import { messagesAPI } from "@/lib/api";
import { formatDistanceToNow } from "date-fns";
import { ar } from "date-fns/locale";
import toast from "react-hot-toast";
import clsx from "clsx";

const QUICK_REACTIONS = ["❤️", "😂", "👍", "🔥", "😮", "👏"];

interface Props {
  message: Message;
  isOwn: boolean;
  showAvatar: boolean;
  groupId: string;
}

export default function MessageBubble({ message, isOwn, showAvatar, groupId }: Props) {
  const { user } = useAuthStore();
  const { updateMessage, deleteMessage, updateReactions } = useChatStore();
  const [showMenu, setShowMenu] = useState(false);
  const [showReactions, setShowReactions] = useState(false);
  const [editing, setEditing] = useState(false);
  const [editText, setEditText] = useState(message.text || "");
  const menuRef = useRef<HTMLDivElement>(null);

  if (message.type === "system") {
    return (
      <div className="flex justify-center my-2">
        <span className="bubble-system px-4 py-1.5">{message.text}</span>
      </div>
    );
  }

  const timeStr = new Date(message.createdAt).toLocaleTimeString("ar-EG", {
    hour: "2-digit", minute: "2-digit",
  });

  // ── React to message ───────────────────────────────────────────────────────
  const handleReact = async (emoji: string) => {
    setShowReactions(false);
    try {
      const { data } = await messagesAPI.react(groupId, message._id, emoji);
      updateReactions(groupId, message._id, data.data.reactions);
    } catch { toast.error("فشل في إضافة الرد"); }
  };

  // ── Edit message ───────────────────────────────────────────────────────────
  const handleEdit = async () => {
    if (!editText.trim() || editText === message.text) { setEditing(false); return; }
    try {
      await messagesAPI.edit(groupId, message._id, editText);
      updateMessage(groupId, message._id, { text: editText, isEdited: true, editedAt: new Date().toISOString() });
      setEditing(false);
    } catch (err: any) {
      toast.error(err.response?.data?.message || "فشل في التعديل");
    }
  };

  // ── Delete message ─────────────────────────────────────────────────────────
  const handleDelete = async () => {
    setShowMenu(false);
    try {
      await messagesAPI.delete(groupId, message._id);
      deleteMessage(groupId, message._id);
    } catch { toast.error("فشل في الحذف"); }
  };

  // ── Pin message ────────────────────────────────────────────────────────────
  const handlePin = async () => {
    setShowMenu(false);
    try {
      await messagesAPI.pin(groupId, message._id);
      toast.success(message.isPinned ? "تم إلغاء التثبيت" : "تم تثبيت الرسالة");
    } catch { toast.error("فشل في التثبيت"); }
  };

  // ── Group reactions ────────────────────────────────────────────────────────
  const groupedReactions = message.reactions?.reduce((acc, r) => {
    acc[r.emoji] = (acc[r.emoji] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);

  const myReaction = message.reactions?.find(
    (r) => (typeof r.user === "string" ? r.user : r.user?.id) === user?.id
  )?.emoji;

  const isAdmin = user?.role === "admin";
  const canEdit = isOwn && !message.isDeleted &&
    new Date().getTime() - new Date(message.createdAt).getTime() < 5 * 60 * 1000;
  const canDelete = (isOwn || isAdmin) && !message.isDeleted;

  return (
    <div
      className={clsx(
        "group flex gap-2 mb-0.5 animate-slide-up",
        isOwn ? "flex-row-reverse" : "flex-row"
      )}
      style={{ animationDuration: "0.2s" }}
    >
      {/* Avatar */}
      <div className="w-8 flex-shrink-0 self-end">
        {showAvatar && !isOwn && (
          message.sender?.profileImage ? (
            <img src={message.sender.profileImage} alt="" className="w-8 h-8 rounded-full object-cover" />
          ) : (
            <div className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold"
              style={{ background: "rgba(106,50,159,0.2)", color: "var(--primary-light)" }}>
              {message.sender?.fullName?.charAt(0)}
            </div>
          )
        )}
      </div>

      {/* Bubble + meta */}
      <div className={clsx("flex flex-col max-w-[75%] md:max-w-[60%]", isOwn ? "items-end" : "items-start")}>
        {/* Sender name (only for received, only when showing avatar) */}
        {!isOwn && showAvatar && (
          <span className="text-xs font-semibold mb-1 px-1"
            style={{ color: "var(--primary-light)" }}>
            {message.sender?.fullName}
          </span>
        )}

        {/* Reply preview */}
        {message.replyTo && (
          <div className="rounded-lg px-3 py-1.5 mb-1 text-xs max-w-full"
            style={{ background: "rgba(106,50,159,0.1)", borderRight: "2px solid var(--primary)", color: "var(--text-secondary)" }}>
            <p className="font-semibold text-xs mb-0.5" style={{ color: "var(--primary-light)" }}>
              {(message.replyTo as any).sender?.fullName || "رسالة"}
            </p>
            <p className="truncate">{(message.replyTo as any).text || "مرفق"}</p>
          </div>
        )}

        {/* Main bubble */}
        <div
          className={clsx("relative", isOwn ? "bubble-sent" : "bubble-received")}
          style={{ padding: message.attachment ? "0" : "10px 14px" }}
          onContextMenu={(e) => { e.preventDefault(); setShowMenu(true); }}
        >
          {/* Deleted message */}
          {message.isDeleted ? (
            <p className="text-xs italic px-4 py-3" style={{ color: "var(--text-muted)" }}>
              🚫 تم حذف هذه الرسالة
            </p>
          ) : (
            <>
              {/* Image */}
              {message.type === "image" && message.attachment && (
                <img
                  src={`${process.env.NEXT_PUBLIC_API_DOMAIN || "http://localhost:5000"}${message.attachment.url}`}
                  alt="صورة"
                  className="rounded-xl max-w-xs max-h-64 object-cover cursor-pointer"
                  style={{ borderRadius: isOwn ? "18px 4px 18px 18px" : "4px 18px 18px 18px" }}
                />
              )}

              {/* Video */}
              {message.type === "video" && message.attachment && (
                <video
                  src={`${process.env.NEXT_PUBLIC_API_DOMAIN || "http://localhost:5000"}${message.attachment.url}`}
                  controls
                  className="rounded-xl max-w-xs"
                  style={{ borderRadius: isOwn ? "18px 4px 18px 18px" : "4px 18px 18px 18px" }}
                />
              )}

              {/* Audio */}
              {message.type === "audio" && message.attachment && (
                <div className="audio-player px-4 py-3">
                  <span className="text-xl">🎙️</span>
                  <audio
                    src={`${process.env.NEXT_PUBLIC_API_DOMAIN || "http://localhost:5000"}${message.attachment.url}`}
                    controls
                    className="h-8"
                    style={{ minWidth: "180px" }}
                  />
                </div>
              )}

              {/* Text (with optional caption for media) */}
              {editing ? (
                <div className="flex flex-col gap-2 p-2">
                  <textarea
                    value={editText}
                    onChange={(e) => setEditText(e.target.value)}
                    className="input-base text-sm resize-none min-h-[60px]"
                    autoFocus
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); handleEdit(); }
                      if (e.key === "Escape") setEditing(false);
                    }}
                  />
                  <div className="flex gap-2 justify-end">
                    <button className="text-xs px-3 py-1 rounded-lg" style={{ color: "var(--text-muted)" }}
                      onClick={() => setEditing(false)}>إلغاء</button>
                    <button className="text-xs px-3 py-1 rounded-lg font-semibold"
                      style={{ background: "rgba(255,255,255,0.15)", color: "#fff" }}
                      onClick={handleEdit}>حفظ</button>
                  </div>
                </div>
              ) : message.text ? (
                <p className="text-sm leading-relaxed whitespace-pre-wrap break-words">
                  {message.text}
                </p>
              ) : null}
            </>
          )}
        </div>

        {/* Meta: time + seen + edited */}
        <div className={clsx("flex items-center gap-1.5 mt-0.5 px-1", isOwn ? "flex-row-reverse" : "")}>
          <span className="text-xs" style={{ color: "var(--text-muted)" }}>{timeStr}</span>
          {message.isEdited && (
            <span className="text-xs" style={{ color: "var(--text-muted)" }}>• معدّل</span>
          )}
          {message.isPinned && <span className="text-xs">📌</span>}
          {/* Seen indicator (own messages) */}
          {isOwn && !message.isDeleted && (
            <span className="text-xs" style={{ color: "var(--text-muted)" }}>
              {message.seenBy?.length > 0 ? "✓✓" : "✓"}
            </span>
          )}
        </div>

        {/* Reactions */}
        {groupedReactions && Object.keys(groupedReactions).length > 0 && (
          <div className="flex flex-wrap gap-1 mt-1 px-1">
            {Object.entries(groupedReactions).map(([emoji, count]) => (
              <button
                key={emoji}
                className={clsx("reaction-pill", myReaction === emoji && "active")}
                onClick={() => handleReact(emoji)}
              >
                <span>{emoji}</span>
                {count > 1 && <span style={{ color: "var(--text-secondary)" }}>{count}</span>}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Quick reaction + actions (show on hover) */}
      <div className={clsx(
        "self-center opacity-0 group-hover:opacity-100 transition-opacity flex gap-1",
        isOwn ? "mr-1" : "ml-1"
      )}>
        <button
          className="w-7 h-7 rounded-lg flex items-center justify-center text-sm transition-all hover:scale-110"
          style={{ background: "var(--bg-tertiary)", border: "1px solid var(--border)" }}
          onClick={() => setShowReactions(!showReactions)}
        >
          😊
        </button>

        {(canEdit || canDelete || isAdmin) && (
          <div className="relative">
            <button
              className="w-7 h-7 rounded-lg flex items-center justify-center text-xs transition-all hover:scale-110"
              style={{ background: "var(--bg-tertiary)", border: "1px solid var(--border)", color: "var(--text-muted)" }}
              onClick={() => setShowMenu(!showMenu)}
            >
              ···
            </button>

            {showMenu && (
              <>
                <div className="fixed inset-0 z-10" onClick={() => setShowMenu(false)} />
                <div
                  ref={menuRef}
                  className={clsx(
                    "absolute top-full mt-1 w-36 rounded-xl py-1 z-20 animate-scale-in",
                    isOwn ? "left-0" : "right-0"
                  )}
                  style={{ background: "var(--bg-secondary)", border: "1px solid var(--border)", boxShadow: "0 8px 24px rgba(0,0,0,0.4)" }}
                >
                  {canEdit && (
                    <MenuItem icon="✏️" label="تعديل" onClick={() => { setEditing(true); setShowMenu(false); }} />
                  )}
                  {isAdmin && (
                    <MenuItem icon="📌" label={message.isPinned ? "إلغاء التثبيت" : "تثبيت"} onClick={handlePin} />
                  )}
                  {canDelete && (
                    <MenuItem icon="🗑️" label="حذف" danger onClick={handleDelete} />
                  )}
                </div>
              </>
            )}
          </div>
        )}
      </div>

      {/* Reaction picker */}
      {showReactions && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => setShowReactions(false)} />
          <div
            className={clsx(
              "absolute z-20 rounded-2xl p-2 flex gap-1 animate-scale-in",
              "top-0"
            )}
            style={{ background: "var(--bg-secondary)", border: "1px solid var(--border)", boxShadow: "0 8px 24px rgba(0,0,0,0.4)" }}
          >
            {QUICK_REACTIONS.map((emoji) => (
              <button key={emoji} className="text-xl hover:scale-125 transition-transform p-1"
                onClick={() => handleReact(emoji)}>
                {emoji}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

function MenuItem({ icon, label, onClick, danger }: {
  icon: string; label: string; onClick: () => void; danger?: boolean;
}) {
  return (
    <button
      className="w-full flex items-center gap-2 px-3 py-2 text-sm text-right transition-colors"
      style={{ color: danger ? "#f87171" : "var(--text-secondary)" }}
      onMouseEnter={(e) => (e.currentTarget.style.background = danger ? "rgba(239,68,68,0.08)" : "var(--bg-hover)")}
      onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}
      onClick={onClick}
    >
      <span>{icon}</span>
      <span>{label}</span>
    </button>
  );
}
