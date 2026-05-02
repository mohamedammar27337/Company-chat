"use client";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuthStore } from "@/store/authStore";
import { adminAPI, invitesAPI, groupsAPI } from "@/lib/api";
import { Analytics, User, InviteLink } from "@/types";
import toast from "react-hot-toast";
import clsx from "clsx";

type Tab = "analytics" | "users" | "invites" | "groups";

export default function AdminPage() {
  const router = useRouter();
  const { user } = useAuthStore();
  const [tab, setTab] = useState<Tab>("analytics");
  const [analytics, setAnalytics] = useState<Analytics | null>(null);
  const [users, setUsers] = useState<User[]>([]);
  const [invites, setInvites] = useState<InviteLink[]>([]);
  const [loading, setLoading] = useState(false);
  const [userSearch, setUserSearch] = useState("");
  const [showCreateGroup, setShowCreateGroup] = useState(false);
  const [showCreateInvite, setShowCreateInvite] = useState(false);

  useEffect(() => {
    if (user?.role !== "admin") { router.replace("/chat"); return; }
    loadAnalytics();
  }, [user]);

  useEffect(() => {
    if (tab === "users") loadUsers();
    if (tab === "invites") loadInvites();
  }, [tab]);

  const loadAnalytics = async () => {
    try {
      const { data } = await adminAPI.analytics();
      setAnalytics(data.data);
    } catch { toast.error("فشل في تحميل الإحصائيات"); }
  };

  const loadUsers = async () => {
    setLoading(true);
    try {
      const { data } = await adminAPI.listUsers({ search: userSearch });
      setUsers(data.data.users);
    } catch { toast.error("فشل في تحميل المستخدمين"); }
    finally { setLoading(false); }
  };

  const loadInvites = async () => {
    setLoading(true);
    try {
      const { data } = await invitesAPI.list();
      setInvites(data.data.invites);
    } catch { toast.error("فشل في تحميل الروابط"); }
    finally { setLoading(false); }
  };

  const handleStatusChange = async (userId: string, status: string) => {
    try {
      await adminAPI.updateStatus(userId, status);
      toast.success(status === "active" ? "تم تفعيل الحساب" : "تم تعليق الحساب");
      loadUsers();
    } catch { toast.error("فشل في تحديث الحالة"); }
  };

  const handleRevokeInvite = async (id: string) => {
    try {
      await invitesAPI.revoke(id);
      toast.success("تم إلغاء الرابط");
      loadInvites();
    } catch { toast.error("فشل في إلغاء الرابط"); }
  };

  const tabs: { key: Tab; label: string; icon: string }[] = [
    { key: "analytics", label: "الإحصائيات", icon: "📊" },
    { key: "users", label: "المستخدمون", icon: "👥" },
    { key: "invites", label: "الدعوات", icon: "🔗" },
    { key: "groups", label: "المجموعات", icon: "💬" },
  ];

  return (
    <div className="min-h-screen" style={{ background: "var(--bg-primary)" }}>
      {/* Header */}
      <header
        className="flex items-center gap-4 px-6 py-4 sticky top-0 z-10"
        style={{ background: "var(--bg-secondary)", borderBottom: "1px solid var(--border)" }}
      >
        <button
          onClick={() => router.push("/chat")}
          className="btn-ghost p-2"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
            <path d="M19 12H5M12 19l-7-7 7-7" />
          </svg>
        </button>
        <div>
          <h1 className="text-lg font-bold" style={{ color: "var(--text-primary)" }}>
            لوحة التحكم
          </h1>
          <p className="text-xs" style={{ color: "var(--text-muted)" }}>
            مرحباً {user?.fullName} 👑
          </p>
        </div>
      </header>

      {/* Tabs */}
      <div
        className="flex gap-1 px-4 py-3 sticky top-[65px] z-10 overflow-x-auto"
        style={{ background: "var(--bg-secondary)", borderBottom: "1px solid var(--border)" }}
      >
        {tabs.map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={clsx(
              "flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium flex-shrink-0 transition-all",
              tab === t.key
                ? "text-white"
                : "hover:opacity-80"
            )}
            style={
              tab === t.key
                ? { background: "linear-gradient(135deg,#7c3db5,#6a329f)" }
                : { color: "var(--text-secondary)", background: "var(--bg-tertiary)" }
            }
          >
            <span>{t.icon}</span>
            <span>{t.label}</span>
          </button>
        ))}
      </div>

      {/* Content */}
      <div className="p-4 md:p-6 max-w-5xl mx-auto">

        {/* ─── Analytics Tab ─────────────────────────────────────────────── */}
        {tab === "analytics" && analytics && (
          <div className="space-y-6 animate-fade-in">
            {/* Stats Grid */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <StatCard icon="👥" label="إجمالي الأعضاء" value={analytics.users.total} color="#6a329f" />
              <StatCard icon="🟢" label="نشط اليوم" value={analytics.users.activeToday} color="#10b981" />
              <StatCard icon="🆕" label="هذا الأسبوع" value={analytics.users.newThisWeek} color="#3b82f6" />
              <StatCard icon="🔗" label="دعوات مستخدمة" value={analytics.invites.used} color="#f59e0b" />
            </div>

            {/* User status breakdown */}
            <div className="rounded-2xl p-5"
              style={{ background: "var(--bg-secondary)", border: "1px solid var(--border)" }}>
              <h3 className="font-bold mb-4" style={{ color: "var(--text-primary)" }}>حالة الحسابات</h3>
              <div className="grid grid-cols-3 gap-4">
                <StatusBar label="نشط" value={analytics.users.active} total={analytics.users.total} color="#10b981" />
                <StatusBar label="معلق" value={analytics.users.suspended} total={analytics.users.total} color="#ef4444" />
                <StatusBar label="قيد المراجعة" value={analytics.users.pending} total={analytics.users.total} color="#f59e0b" />
              </div>
            </div>

            {/* Top members */}
            {analytics.topMembers.length > 0 && (
              <div className="rounded-2xl p-5"
                style={{ background: "var(--bg-secondary)", border: "1px solid var(--border)" }}>
                <h3 className="font-bold mb-4" style={{ color: "var(--text-primary)" }}>🏆 الأكثر نشاطاً</h3>
                <div className="space-y-3">
                  {analytics.topMembers.map((member, i) => (
                    <div key={member.id} className="flex items-center gap-3">
                      <span className="w-6 text-sm font-bold text-center" style={{ color: "var(--text-muted)" }}>
                        {i + 1}
                      </span>
                      <Avatar user={member} size={36} />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold truncate" style={{ color: "var(--text-primary)" }}>
                          {member.fullName}
                        </p>
                        <p className="text-xs truncate" style={{ color: "var(--text-muted)" }}>
                          {member.jobTitle}
                        </p>
                      </div>
                      <div className="text-left">
                        <p className="text-sm font-bold" style={{ color: "var(--primary-light)" }}>
                          {member.messageCount.toLocaleString("ar-EG")}
                        </p>
                        <p className="text-xs" style={{ color: "var(--text-muted)" }}>رسالة</p>
                      </div>
                      {member.isOnline && (
                        <div className="w-2 h-2 rounded-full bg-emerald-500" />
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Invites summary */}
            <div className="rounded-2xl p-5"
              style={{ background: "var(--bg-secondary)", border: "1px solid var(--border)" }}>
              <h3 className="font-bold mb-3" style={{ color: "var(--text-primary)" }}>🔗 ملخص الدعوات</h3>
              <div className="grid grid-cols-3 gap-4 text-center">
                <div>
                  <p className="text-2xl font-bold" style={{ color: "var(--text-primary)" }}>
                    {analytics.invites.total}
                  </p>
                  <p className="text-xs" style={{ color: "var(--text-muted)" }}>إجمالي</p>
                </div>
                <div>
                  <p className="text-2xl font-bold" style={{ color: "#10b981" }}>
                    {analytics.invites.used}
                  </p>
                  <p className="text-xs" style={{ color: "var(--text-muted)" }}>مستخدمة</p>
                </div>
                <div>
                  <p className="text-2xl font-bold" style={{ color: "#f59e0b" }}>
                    {analytics.invites.pending}
                  </p>
                  <p className="text-xs" style={{ color: "var(--text-muted)" }}>فعّالة</p>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ─── Users Tab ─────────────────────────────────────────────────── */}
        {tab === "users" && (
          <div className="space-y-4 animate-fade-in">
            <div className="flex gap-3">
              <input
                className="input-base flex-1"
                placeholder="🔍 البحث بالاسم أو الهاتف..."
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && loadUsers()}
              />
              <button className="btn-primary px-4" onClick={loadUsers}>بحث</button>
            </div>

            {loading ? (
              <div className="space-y-3">
                {[...Array(4)].map((_, i) => (
                  <div key={i} className="skeleton h-16 rounded-xl" />
                ))}
              </div>
            ) : (
              <div className="space-y-2">
                {users.map((u) => (
                  <div
                    key={u.id}
                    className="flex items-center gap-3 p-4 rounded-xl"
                    style={{ background: "var(--bg-secondary)", border: "1px solid var(--border)" }}
                  >
                    <div className="relative">
                      <Avatar user={u} size={40} />
                      {u.isOnline && (
                        <div className="absolute bottom-0 left-0 w-3 h-3 rounded-full bg-emerald-500 ring-2"
                          style={{ outline: "2px solid var(--bg-secondary)" }} />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold" style={{ color: "var(--text-primary)" }}>
                        {u.fullName}
                      </p>
                      <p className="text-xs" style={{ color: "var(--text-muted)" }}>
                        {u.jobTitle} · <span dir="ltr">{u.phone}</span>
                      </p>
                    </div>
                    <StatusBadge status={u.status || "active"} />
                    <div className="flex gap-2">
                      {u.status !== "active" && (
                        <button
                          className="text-xs px-3 py-1.5 rounded-lg font-medium transition-colors"
                          style={{ background: "rgba(16,185,129,0.1)", color: "#10b981", border: "1px solid rgba(16,185,129,0.2)" }}
                          onClick={() => handleStatusChange(u.id, "active")}
                        >
                          تفعيل
                        </button>
                      )}
                      {u.status !== "suspended" && (
                        <button
                          className="text-xs px-3 py-1.5 rounded-lg font-medium transition-colors"
                          style={{ background: "rgba(239,68,68,0.1)", color: "#ef4444", border: "1px solid rgba(239,68,68,0.2)" }}
                          onClick={() => handleStatusChange(u.id, "suspended")}
                        >
                          تعليق
                        </button>
                      )}
                    </div>
                  </div>
                ))}
                {users.length === 0 && (
                  <div className="text-center py-12" style={{ color: "var(--text-muted)" }}>
                    لا يوجد مستخدمون
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* ─── Invites Tab ───────────────────────────────────────────────── */}
        {tab === "invites" && (
          <div className="space-y-4 animate-fade-in">
            <button className="btn-primary" onClick={() => setShowCreateInvite(true)}>
              + إنشاء رابط دعوة جديد
            </button>

            {loading ? (
              <div className="space-y-3">
                {[...Array(3)].map((_, i) => <div key={i} className="skeleton h-20 rounded-xl" />)}
              </div>
            ) : (
              <div className="space-y-3">
                {invites.map((inv) => (
                  <div
                    key={inv.id}
                    className="p-4 rounded-xl"
                    style={{ background: "var(--bg-secondary)", border: "1px solid var(--border)" }}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <span className={clsx(
                            "text-xs px-2 py-0.5 rounded-full font-medium",
                            inv.isUsed ? "bg-blue-500/10 text-blue-400"
                            : inv.isRevoked ? "bg-red-500/10 text-red-400"
                            : new Date() > new Date(inv.expiresAt) ? "bg-gray-500/10 text-gray-400"
                            : "bg-emerald-500/10 text-emerald-400"
                          )}>
                            {inv.isUsed ? "مستخدم" : inv.isRevoked ? "ملغي"
                              : new Date() > new Date(inv.expiresAt) ? "منتهي" : "فعّال"}
                          </span>
                          {inv.lockedToPhone && (
                            <span className="text-xs" style={{ color: "var(--text-muted)" }}>
                              🔒 {inv.lockedToPhone}
                            </span>
                          )}
                        </div>
                        <p className="text-xs font-mono truncate" style={{ color: "var(--text-muted)" }} dir="ltr">
                          {inv.url}
                        </p>
                        {inv.note && (
                          <p className="text-xs mt-1" style={{ color: "var(--text-secondary)" }}>
                            {inv.note}
                          </p>
                        )}
                        <p className="text-xs mt-1" style={{ color: "var(--text-muted)" }}>
                          ينتهي: {new Date(inv.expiresAt).toLocaleString("ar-EG")}
                        </p>
                        {inv.usedBy && (
                          <p className="text-xs mt-1" style={{ color: "var(--text-secondary)" }}>
                            استخدمه: {(inv.usedBy as any).fullName}
                          </p>
                        )}
                      </div>
                      <div className="flex gap-2 flex-shrink-0">
                        <button
                          className="text-xs px-3 py-1.5 rounded-lg transition-colors"
                          style={{ background: "var(--bg-tertiary)", color: "var(--text-secondary)" }}
                          onClick={() => { navigator.clipboard.writeText(inv.url); toast.success("تم نسخ الرابط"); }}
                        >
                          نسخ
                        </button>
                        {inv.isValid && (
                          <button
                            className="text-xs px-3 py-1.5 rounded-lg"
                            style={{ background: "rgba(239,68,68,0.1)", color: "#ef4444" }}
                            onClick={() => handleRevokeInvite(inv.id)}
                          >
                            إلغاء
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
                {invites.length === 0 && (
                  <div className="text-center py-12" style={{ color: "var(--text-muted)" }}>
                    لا توجد روابط دعوة بعد
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* ─── Groups Tab ────────────────────────────────────────────────── */}
        {tab === "groups" && (
          <div className="space-y-4 animate-fade-in">
            <button className="btn-primary" onClick={() => setShowCreateGroup(true)}>
              + إنشاء مجموعة جديدة
            </button>
          </div>
        )}
      </div>

      {/* ─── Create Invite Modal ────────────────────────────────────────── */}
      {showCreateInvite && (
        <CreateInviteModal
          onClose={() => setShowCreateInvite(false)}
          onCreated={() => { loadInvites(); setShowCreateInvite(false); }}
        />
      )}

      {/* ─── Create Group Modal ─────────────────────────────────────────── */}
      {showCreateGroup && (
        <CreateGroupModal
          onClose={() => setShowCreateGroup(false)}
          onCreated={() => { setShowCreateGroup(false); router.push("/chat"); }}
        />
      )}
    </div>
  );
}

// ─── Sub-components ───────────────────────────────────────────────────────────

function StatCard({ icon, label, value, color }: { icon: string; label: string; value: number; color: string }) {
  return (
    <div className="rounded-2xl p-4"
      style={{ background: "var(--bg-secondary)", border: "1px solid var(--border)" }}>
      <div className="text-2xl mb-1">{icon}</div>
      <p className="text-2xl font-bold" style={{ color }}>{value.toLocaleString("ar-EG")}</p>
      <p className="text-xs mt-0.5" style={{ color: "var(--text-muted)" }}>{label}</p>
    </div>
  );
}

function StatusBar({ label, value, total, color }: { label: string; value: number; total: number; color: string }) {
  const pct = total > 0 ? Math.round((value / total) * 100) : 0;
  return (
    <div>
      <div className="flex justify-between mb-1">
        <span className="text-xs" style={{ color: "var(--text-secondary)" }}>{label}</span>
        <span className="text-xs font-bold" style={{ color }}>{value}</span>
      </div>
      <div className="h-2 rounded-full overflow-hidden" style={{ background: "var(--bg-tertiary)" }}>
        <div className="h-full rounded-full transition-all duration-500" style={{ width: `${pct}%`, background: color }} />
      </div>
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const configs: Record<string, { label: string; color: string; bg: string }> = {
    active: { label: "نشط", color: "#10b981", bg: "rgba(16,185,129,0.1)" },
    suspended: { label: "معلق", color: "#ef4444", bg: "rgba(239,68,68,0.1)" },
    pending: { label: "معلق الموافقة", color: "#f59e0b", bg: "rgba(245,158,11,0.1)" },
  };
  const c = configs[status] || configs.active;
  return (
    <span className="text-xs px-2 py-0.5 rounded-full font-medium flex-shrink-0"
      style={{ color: c.color, background: c.bg }}>
      {c.label}
    </span>
  );
}

function Avatar({ user, size }: { user: Partial<User>; size: number }) {
  return user.profileImage ? (
    <img src={user.profileImage} alt="" className="rounded-full object-cover flex-shrink-0"
      style={{ width: size, height: size }} />
  ) : (
    <div className="rounded-full flex items-center justify-center font-bold flex-shrink-0"
      style={{ width: size, height: size, background: "rgba(106,50,159,0.2)", color: "var(--primary-light)", fontSize: size * 0.4 }}>
      {user.fullName?.charAt(0)}
    </div>
  );
}

function CreateInviteModal({ onClose, onCreated }: { onClose: () => void; onCreated: () => void }) {
  const [phone, setPhone] = useState("");
  const [note, setNote] = useState("");
  const [hours, setHours] = useState("24");
  const [loading, setLoading] = useState(false);
  const [created, setCreated] = useState<{ url: string } | null>(null);

  const handleCreate = async () => {
    setLoading(true);
    try {
      const { data } = await invitesAPI.create({
        lockedToPhone: phone || undefined,
        note: note || undefined,
        expiresInHours: parseInt(hours) || 24,
      });
      setCreated(data.data.invite);
      toast.success("تم إنشاء رابط الدعوة");
      onCreated();
    } catch (err: any) {
      toast.error(err.response?.data?.message || "فشل في الإنشاء");
    } finally { setLoading(false); }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: "rgba(0,0,0,0.7)", backdropFilter: "blur(8px)" }}>
      <div className="w-full max-w-md rounded-2xl p-6 animate-scale-in"
        style={{ background: "var(--bg-secondary)", border: "1px solid var(--border)", boxShadow: "0 25px 60px rgba(0,0,0,0.5)" }}>
        <h2 className="text-lg font-bold mb-5" style={{ color: "var(--text-primary)" }}>
          🔗 إنشاء رابط دعوة
        </h2>

        {created ? (
          <div className="space-y-4">
            <div className="rounded-xl p-4 text-center"
              style={{ background: "rgba(106,50,159,0.08)", border: "1px solid rgba(106,50,159,0.2)" }}>
              <p className="text-sm font-medium mb-2" style={{ color: "var(--text-primary)" }}>تم إنشاء الرابط ✅</p>
              <p className="text-xs font-mono break-all" style={{ color: "var(--text-secondary)" }} dir="ltr">
                {created.url}
              </p>
            </div>
            <button className="btn-primary w-full"
              onClick={() => { navigator.clipboard.writeText(created.url); toast.success("تم نسخ الرابط"); }}>
              نسخ الرابط
            </button>
            <button className="btn-ghost w-full" onClick={onClose}>إغلاق</button>
          </div>
        ) : (
          <div className="space-y-4">
            <div>
              <label className="block text-xs font-medium mb-1.5" style={{ color: "var(--text-secondary)" }}>
                تقييد برقم هاتف (اختياري)
              </label>
              <input className="input-base" placeholder="+201012345678" dir="ltr"
                value={phone} onChange={(e) => setPhone(e.target.value)} />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1.5" style={{ color: "var(--text-secondary)" }}>
                مدة الصلاحية (ساعات)
              </label>
              <select className="input-base" value={hours} onChange={(e) => setHours(e.target.value)}>
                <option value="1">ساعة واحدة</option>
                <option value="24">24 ساعة</option>
                <option value="72">3 أيام</option>
                <option value="168">أسبوع</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1.5" style={{ color: "var(--text-secondary)" }}>
                ملاحظة (اختياري)
              </label>
              <input className="input-base" placeholder="مثلاً: دعوة للمصور الجديد"
                value={note} onChange={(e) => setNote(e.target.value)} />
            </div>
            <div className="flex gap-3 pt-2">
              <button className="btn-primary flex-1" onClick={handleCreate} disabled={loading}>
                {loading ? "جارٍ الإنشاء..." : "إنشاء الرابط"}
              </button>
              <button className="btn-ghost flex-1" onClick={onClose}>إلغاء</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function CreateGroupModal({ onClose, onCreated }: { onClose: () => void; onCreated: () => void }) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [icon, setIcon] = useState("💬");
  const [addAll, setAddAll] = useState(true);
  const [loading, setLoading] = useState(false);

  const ICONS = ["💬", "📢", "🎬", "📸", "🎵", "⚡", "🌟", "🔥", "📋", "🎯"];

  const handleCreate = async () => {
    if (!name.trim()) return toast.error("اسم المجموعة مطلوب");
    setLoading(true);
    try {
      await groupsAPI.create({ name, description, icon, addAllMembers: addAll });
      toast.success(`تم إنشاء مجموعة "${name}" بنجاح`);
      onCreated();
    } catch (err: any) {
      toast.error(err.response?.data?.message || "فشل في إنشاء المجموعة");
    } finally { setLoading(false); }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: "rgba(0,0,0,0.7)", backdropFilter: "blur(8px)" }}>
      <div className="w-full max-w-md rounded-2xl p-6 animate-scale-in"
        style={{ background: "var(--bg-secondary)", border: "1px solid var(--border)", boxShadow: "0 25px 60px rgba(0,0,0,0.5)" }}>
        <h2 className="text-lg font-bold mb-5" style={{ color: "var(--text-primary)" }}>
          💬 إنشاء مجموعة جديدة
        </h2>

        <div className="space-y-4">
          {/* Icon picker */}
          <div>
            <label className="block text-xs font-medium mb-2" style={{ color: "var(--text-secondary)" }}>
              أيقونة المجموعة
            </label>
            <div className="flex gap-2 flex-wrap">
              {ICONS.map((ic) => (
                <button
                  key={ic}
                  onClick={() => setIcon(ic)}
                  className="w-10 h-10 rounded-xl text-xl transition-all"
                  style={{
                    background: icon === ic ? "rgba(106,50,159,0.2)" : "var(--bg-tertiary)",
                    border: `2px solid ${icon === ic ? "var(--primary)" : "transparent"}`,
                  }}
                >
                  {ic}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium mb-1.5" style={{ color: "var(--text-secondary)" }}>
              اسم المجموعة *
            </label>
            <input className="input-base" placeholder="مثلاً: الفريق الإبداعي"
              value={name} onChange={(e) => setName(e.target.value)} />
          </div>

          <div>
            <label className="block text-xs font-medium mb-1.5" style={{ color: "var(--text-secondary)" }}>
              وصف المجموعة (اختياري)
            </label>
            <input className="input-base" placeholder="وصف مختصر للمجموعة..."
              value={description} onChange={(e) => setDescription(e.target.value)} />
          </div>

          <label className="flex items-center gap-3 cursor-pointer">
            <input type="checkbox" checked={addAll} onChange={(e) => setAddAll(e.target.checked)}
              className="w-4 h-4 rounded" style={{ accentColor: "var(--primary)" }} />
            <span className="text-sm" style={{ color: "var(--text-secondary)" }}>
              إضافة جميع الأعضاء النشطين تلقائياً
            </span>
          </label>

          <div className="flex gap-3 pt-2">
            <button className="btn-primary flex-1" onClick={handleCreate} disabled={loading}>
              {loading ? "جارٍ الإنشاء..." : "إنشاء المجموعة"}
            </button>
            <button className="btn-ghost flex-1" onClick={onClose}>إلغاء</button>
          </div>
        </div>
      </div>
    </div>
  );
}
