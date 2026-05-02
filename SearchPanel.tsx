"use client";
import { useState, useCallback, useRef } from "react";
import { messagesAPI } from "@/lib/api";
import { Message } from "@/types";
import { useAuthStore } from "@/store/authStore";
import { formatDistanceToNow } from "date-fns";
import { ar } from "date-fns/locale";
import toast from "react-hot-toast";

interface Props {
  groupId: string;
  onClose: () => void;
  onMessageClick: (messageId: string) => void;
}

export default function SearchPanel({ groupId, onClose, onMessageClick }: Props) {
  const { user } = useAuthStore();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Message[]>([]);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const debounceRef = useRef<NodeJS.Timeout | null>(null);

  const handleSearch = useCallback(async (q: string) => {
    if (!q.trim() || q.trim().length < 2) {
      setResults([]);
      setSearched(false);
      return;
    }
    setLoading(true);
    try {
      const { data } = await messagesAPI.search(groupId, q.trim());
      setResults(data.data.messages);
      setSearched(true);
    } catch {
      toast.error("فشل في البحث");
    } finally {
      setLoading(false);
    }
  }, [groupId]);

  const handleInput = (val: string) => {
    setQuery(val);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => handleSearch(val), 400);
  };

  return (
    <div
      className="flex flex-col h-full animate-slide-in-left"
      style={{ background: "var(--bg-secondary)", borderLeft: "1px solid var(--border)", width: "100%", maxWidth: 360 }}
    >
      {/* Header */}
      <div className="flex items-center gap-3 px-4 py-3 flex-shrink-0"
        style={{ borderBottom: "1px solid var(--border)" }}>
        <button onClick={onClose} className="btn-ghost p-1.5">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
            <path d="M18 6L6 18M6 6l12 12" />
          </svg>
        </button>
        <h3 className="font-bold text-sm" style={{ color: "var(--text-primary)" }}>البحث في الرسائل</h3>
      </div>

      {/* Search input */}
      <div className="p-4 flex-shrink-0">
        <div className="relative">
          <input
            autoFocus
            className="input-base pr-10"
            placeholder="ابحث في المحادثة..."
            value={query}
            onChange={(e) => handleInput(e.target.value)}
          />
          <span className="absolute right-3 top-1/2 -translate-y-1/2 text-sm"
            style={{ color: "var(--text-muted)" }}>
            🔍
          </span>
        </div>
      </div>

      {/* Results */}
      <div className="flex-1 overflow-y-auto">
        {loading && (
          <div className="flex justify-center py-8">
            <div className="w-6 h-6 rounded-full border-2 border-transparent animate-spin"
              style={{ borderTopColor: "var(--primary)" }} />
          </div>
        )}

        {!loading && searched && results.length === 0 && (
          <div className="text-center py-12">
            <p className="text-2xl mb-2">🔍</p>
            <p className="text-sm" style={{ color: "var(--text-muted)" }}>
              لا توجد نتائج لـ "{query}"
            </p>
          </div>
        )}

        {!loading && !searched && (
          <div className="text-center py-12 px-4">
            <p className="text-2xl mb-2">💬</p>
            <p className="text-sm" style={{ color: "var(--text-muted)" }}>
              اكتب كلمة للبحث عنها في الرسائل
            </p>
          </div>
        )}

        {results.map((msg) => {
          const isOwn = msg.sender?.id === user?.id;
          const time = formatDistanceToNow(new Date(msg.createdAt), { locale: ar, addSuffix: true });

          return (
            <button
              key={msg._id}
              className="w-full flex gap-3 px-4 py-3 text-right transition-colors"
              style={{ borderBottom: "1px solid var(--border)" }}
              onMouseEnter={(e) => (e.currentTarget.style.background = "var(--bg-hover)")}
              onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}
              onClick={() => onMessageClick(msg._id)}
            >
              {/* Avatar */}
              {msg.sender?.profileImage ? (
                <img src={msg.sender.profileImage} alt=""
                  className="w-8 h-8 rounded-full object-cover flex-shrink-0 mt-0.5" />
              ) : (
                <div className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0 mt-0.5"
                  style={{ background: "rgba(106,50,159,0.2)", color: "var(--primary-light)" }}>
                  {msg.sender?.fullName?.charAt(0)}
                </div>
              )}

              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2 mb-0.5">
                  <span className="text-xs font-semibold" style={{ color: "var(--primary-light)" }}>
                    {isOwn ? "أنت" : msg.sender?.fullName}
                  </span>
                  <span className="text-xs flex-shrink-0" style={{ color: "var(--text-muted)" }}>{time}</span>
                </div>
                <p className="text-xs leading-relaxed" style={{ color: "var(--text-secondary)" }}>
                  {msg.type !== "text" ? (
                    <span style={{ color: "var(--text-muted)" }}>
                      {msg.type === "image" ? "📷 صورة" : msg.type === "video" ? "🎥 فيديو" : "🎙️ صوت"}
                    </span>
                  ) : (
                    highlightText(msg.text || "", query)
                  )}
                </p>
              </div>
            </button>
          );
        })}
      </div>

      {/* Results count */}
      {searched && results.length > 0 && (
        <div className="px-4 py-2 flex-shrink-0" style={{ borderTop: "1px solid var(--border)" }}>
          <p className="text-xs text-center" style={{ color: "var(--text-muted)" }}>
            {results.length} نتيجة
          </p>
        </div>
      )}
    </div>
  );
}

function highlightText(text: string, query: string) {
  if (!query.trim()) return <span>{text}</span>;
  const parts = text.split(new RegExp(`(${query})`, "gi"));
  return (
    <span>
      {parts.map((part, i) =>
        part.toLowerCase() === query.toLowerCase() ? (
          <mark key={i} style={{ background: "rgba(106,50,159,0.35)", color: "var(--text-primary)", borderRadius: 3 }}>
            {part}
          </mark>
        ) : (
          <span key={i}>{part}</span>
        )
      )}
    </span>
  );
}
