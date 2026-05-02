"use client";
import { Message } from "@/types";

interface Props {
  message: Message;
  onCancel: () => void;
}

export default function ReplyPreview({ message, onCancel }: Props) {
  const previewText =
    message.isDeleted
      ? "🚫 رسالة محذوفة"
      : message.type === "image"
      ? "📷 صورة"
      : message.type === "video"
      ? "🎥 فيديو"
      : message.type === "audio"
      ? "🎙️ رسالة صوتية"
      : message.text || "";

  return (
    <div
      className="flex items-center gap-3 px-4 py-2 mx-3 mb-1 rounded-xl animate-slide-up"
      style={{
        background: "rgba(106,50,159,0.08)",
        border: "1px solid rgba(106,50,159,0.2)",
      }}
    >
      {/* Reply indicator */}
      <div className="w-0.5 h-full min-h-[32px] rounded-full flex-shrink-0"
        style={{ background: "var(--primary)" }} />

      {/* Content */}
      <div className="flex-1 min-w-0">
        <p className="text-xs font-semibold mb-0.5" style={{ color: "var(--primary-light)" }}>
          رد على {message.sender?.fullName}
        </p>
        <p className="text-xs truncate" style={{ color: "var(--text-secondary)" }}>
          {previewText}
        </p>
      </div>

      {/* Thumbnail if image */}
      {message.type === "image" && message.attachment?.thumbnailUrl && (
        <img
          src={message.attachment.thumbnailUrl}
          alt=""
          className="w-10 h-10 rounded-lg object-cover flex-shrink-0"
        />
      )}

      {/* Cancel */}
      <button
        onClick={onCancel}
        className="w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0 transition-colors"
        style={{ background: "var(--bg-tertiary)", color: "var(--text-muted)" }}
        onMouseEnter={(e) => (e.currentTarget.style.background = "var(--bg-hover)")}
        onMouseLeave={(e) => (e.currentTarget.style.background = "var(--bg-tertiary)")}
      >
        <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5}>
          <path d="M18 6L6 18M6 6l12 12" />
        </svg>
      </button>
    </div>
  );
}
