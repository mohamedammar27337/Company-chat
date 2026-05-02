"use client";
import { Group, User } from "@/types";
import { useAuthStore } from "@/store/authStore";
import { groupsAPI } from "@/lib/api";
import { useChatStore } from "@/store/chatStore";
import { formatDistanceToNow } from "date-fns";
import { ar } from "date-fns/locale";
import toast from "react-hot-toast";

interface Props {
  group: Group;
  onClose: () => void;
}

export default function MembersPanel({ group, onClose }: Props) {
  const { user } = useAuthStore();
  const { updateGroup } = useChatStore();
  const isAdmin = user?.role === "admin";

  const online = group.members?.filter((m) => m.isOnline) || [];
  const offline = group.members?.filter((m) => !m.isOnline) || [];

  const handleRemove = async (memberId: string, memberName: string) => {
    if (!confirm(`إزالة ${memberName} من المجموعة؟`)) return;
    try {
      await groupsAPI.removeMember(group._id, memberId);
      updateGroup(group._id, {
        members: group.members?.filter((m) => m.id !== memberId),
      });
      toast.success(`تمت إزالة ${memberName}`);
    } catch {
      toast.error("فشل في إزالة العضو");
    }
  };

  return (
    <div
      className="flex flex-col h-full"
      style={{ background: "var(--bg-secondary)", borderLeft: "1px solid var(--border)", width: "100%", maxWidth: 300 }}
    >
      {/* Header */}
      <div className="flex items-center gap-3 px-4 py-3 flex-shrink-0"
        style={{ borderBottom: "1px solid var(--border)" }}>
        <button onClick={onClose} className="btn-ghost p-1.5">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
            <path d="M18 6L6 18M6 6l12 12" />
          </svg>
        </button>
        <div>
          <h3 className="font-bold text-sm" style={{ color: "var(--text-primary)" }}>
            الأعضاء ({group.members?.length || 0})
          </h3>
          <p className="text-xs" style={{ color: "var(--text-muted)" }}>
            {online.length} متصل الآن
          </p>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto py-2">
        {/* Online */}
        {online.length > 0 && (
          <div className="mb-2">
            <p className="px-4 py-2 text-xs font-semibold uppercase tracking-wider"
              style={{ color: "var(--text-muted)" }}>
              متصل — {online.length}
            </p>
            {online.map((member) => (
              <MemberRow
                key={member.id}
                member={member}
                isAdmin={isAdmin}
                isSelf={member.id === user?.id}
                onRemove={() => handleRemove(member.id, member.fullName)}
              />
            ))}
          </div>
        )}

        {/* Offline */}
        {offline.length > 0 && (
          <div>
            <p className="px-4 py-2 text-xs font-semibold uppercase tracking-wider"
              style={{ color: "var(--text-muted)" }}>
              غير متصل — {offline.length}
            </p>
            {offline.map((member) => (
              <MemberRow
                key={member.id}
                member={member}
                isAdmin={isAdmin}
                isSelf={member.id === user?.id}
                onRemove={() => handleRemove(member.id, member.fullName)}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function MemberRow({ member, isAdmin, isSelf, onRemove }: {
  member: User;
  isAdmin: boolean;
  isSelf: boolean;
  onRemove: () => void;
}) {
  const lastSeenText = member.lastSeen
    ? formatDistanceToNow(new Date(member.lastSeen), { locale: ar, addSuffix: true })
    : null;

  return (
    <div className="group flex items-center gap-3 px-4 py-2.5 transition-colors"
      style={{ cursor: "default" }}
      onMouseEnter={(e) => (e.currentTarget.style.background = "var(--bg-hover)")}
      onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}>

      {/* Avatar */}
      <div className="relative flex-shrink-0">
        {member.profileImage ? (
          <img src={member.profileImage} alt="" className="w-8 h-8 rounded-full object-cover" />
        ) : (
          <div className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold"
            style={{ background: "rgba(106,50,159,0.2)", color: "var(--primary-light)" }}>
            {member.fullName?.charAt(0)}
          </div>
        )}
        {member.isOnline && (
          <div className="absolute bottom-0 left-0 w-2.5 h-2.5 rounded-full bg-emerald-500"
            style={{ outline: "2px solid var(--bg-secondary)" }} />
        )}
      </div>

      {/* Info */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-1.5">
          <p className="text-sm font-medium truncate" style={{ color: "var(--text-primary)" }}>
            {member.fullName}
            {isSelf && <span className="text-xs mr-1" style={{ color: "var(--text-muted)" }}>(أنت)</span>}
          </p>
          {member.role === "admin" && (
            <span className="text-xs">👑</span>
          )}
        </div>
        <p className="text-xs truncate" style={{ color: "var(--text-muted)" }}>
          {member.isOnline ? (
            <span style={{ color: "#10b981" }}>متصل الآن</span>
          ) : lastSeenText ? (
            `آخر ظهور ${lastSeenText}`
          ) : (
            member.jobTitle
          )}
        </p>
      </div>

      {/* Remove btn (admin only, not self, not other admin) */}
      {isAdmin && !isSelf && member.role !== "admin" && (
        <button
          className="opacity-0 group-hover:opacity-100 transition-opacity p-1.5 rounded-lg"
          style={{ color: "#ef4444" }}
          onMouseEnter={(e) => (e.currentTarget.style.background = "rgba(239,68,68,0.1)")}
          onMouseLeave={(e) => (e.currentTarget.style.background = "transparent")}
          onClick={onRemove}
          title="إزالة من المجموعة"
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
            <path d="M18 6L6 18M6 6l12 12" />
          </svg>
        </button>
      )}
    </div>
  );
}
