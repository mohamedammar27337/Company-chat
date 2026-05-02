"use client";
import { useState, useRef, useCallback, useEffect } from "react";
import { useDropzone } from "react-dropzone";
import { messagesAPI } from "@/lib/api";
import { useChatStore } from "@/store/chatStore";
import { useAuthStore } from "@/store/authStore";
import { getSocket } from "@/lib/socket";
import { Group, Message } from "@/types";
import toast from "react-hot-toast";
import clsx from "clsx";

interface Props { group: Group; }

export default function MessageInput({ group }: Props) {
  const { user } = useAuthStore();
  const { addMessage, updateGroupLastMessage } = useChatStore();

  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [recordingTime, setRecordingTime] = useState(0);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [previewFile, setPreviewFile] = useState<{ file: File; url: string; type: string } | null>(null);
  const [showEmoji, setShowEmoji] = useState(false);

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const recordingTimerRef = useRef<NodeJS.Timeout | null>(null);
  const typingTimerRef = useRef<NodeJS.Timeout | null>(null);

  const isLocked = group.isLocked && user?.role !== "admin";

  // ── Auto-resize textarea ───────────────────────────────────────────────────
  const autoResize = () => {
    const el = textareaRef.current;
    if (el) {
      el.style.height = "auto";
      el.style.height = Math.min(el.scrollHeight, 120) + "px";
    }
  };

  // ── Typing indicator ───────────────────────────────────────────────────────
  const emitTyping = useCallback(() => {
    const socket = getSocket();
    socket.emit("typing:start", { groupId: group._id });

    if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
    typingTimerRef.current = setTimeout(() => {
      socket.emit("typing:stop", { groupId: group._id });
    }, 2000);
  }, [group._id]);

  // ── Send text message ──────────────────────────────────────────────────────
  const handleSend = async () => {
    if ((!text.trim() && !previewFile) || sending) return;

    setSending(true);
    getSocket().emit("typing:stop", { groupId: group._id });

    try {
      let response;

      if (previewFile) {
        const fd = new FormData();
        fd.append("file", previewFile.file);
        if (text.trim()) fd.append("text", text.trim());

        response = await messagesAPI.send(group._id, fd);
        setPreviewFile(null);
        URL.revokeObjectURL(previewFile.url);
      } else {
        response = await messagesAPI.send(group._id, { text: text.trim() });
      }

      const msg: Message = response.data.data.message;
      addMessage(group._id, msg);
      updateGroupLastMessage(group._id, msg);
      setText("");
      autoResize();
    } catch (err: any) {
      toast.error(err.response?.data?.message || "فشل في إرسال الرسالة");
    } finally {
      setSending(false);
      setUploadProgress(null);
    }
  };

  // ── File drop ──────────────────────────────────────────────────────────────
  const onDrop = useCallback((acceptedFiles: File[]) => {
    const file = acceptedFiles[0];
    if (!file) return;

    const maxSize = 50 * 1024 * 1024;
    if (file.size > maxSize) { toast.error("حجم الملف كبير جداً (الحد الأقصى 50 MB)"); return; }

    const url = URL.createObjectURL(file);
    const type = file.type.startsWith("image/") ? "image"
      : file.type.startsWith("video/") ? "video"
      : file.type.startsWith("audio/") ? "audio"
      : "file";

    setPreviewFile({ file, url, type });
  }, []);

  const { getRootProps, getInputProps, isDragActive, open: openFilePicker } = useDropzone({
    onDrop,
    noClick: true,
    noKeyboard: true,
    accept: {
      "image/*": [], "video/*": [], "audio/*": [],
    },
  });

  // ── Voice recording ────────────────────────────────────────────────────────
  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      audioChunksRef.current = [];

      recorder.ondataavailable = (e) => audioChunksRef.current.push(e.data);
      recorder.onstop = async () => {
        const blob = new Blob(audioChunksRef.current, { type: "audio/webm" });
        const file = new File([blob], `voice-${Date.now()}.webm`, { type: "audio/webm" });
        stream.getTracks().forEach((t) => t.stop());
        setIsRecording(false);
        setRecordingTime(0);

        // Auto-send voice note
        const fd = new FormData();
        fd.append("file", file);
        setSending(true);
        try {
          const { data } = await messagesAPI.send(group._id, fd);
          addMessage(group._id, data.data.message);
          updateGroupLastMessage(group._id, data.data.message);
          toast.success("تم إرسال الرسالة الصوتية");
        } catch { toast.error("فشل في إرسال الرسالة الصوتية"); }
        finally { setSending(false); }
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsRecording(true);

      recordingTimerRef.current = setInterval(() => {
        setRecordingTime((t) => {
          if (t >= 119) { stopRecording(); return 0; }
          return t + 1;
        });
      }, 1000);
    } catch {
      toast.error("لا يمكن الوصول إلى الميكروفون");
    }
  };

  const stopRecording = () => {
    if (recordingTimerRef.current) clearInterval(recordingTimerRef.current);
    if (mediaRecorderRef.current?.state === "recording") {
      mediaRecorderRef.current.stop();
    }
  };

  const cancelRecording = () => {
    if (recordingTimerRef.current) clearInterval(recordingTimerRef.current);
    if (mediaRecorderRef.current?.state === "recording") {
      mediaRecorderRef.current.stream.getTracks().forEach((t) => t.stop());
      mediaRecorderRef.current.ondataavailable = null;
      mediaRecorderRef.current.stop();
    }
    setIsRecording(false);
    setRecordingTime(0);
    toast("تم إلغاء التسجيل", { icon: "🎙️" });
  };

  const formatTime = (s: number) =>
    `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;

  if (isLocked) {
    return (
      <div className="flex items-center justify-center gap-2 px-4 py-3 flex-shrink-0"
        style={{ background: "var(--bg-secondary)", borderTop: "1px solid var(--border)" }}>
        <span>🔒</span>
        <span className="text-sm" style={{ color: "var(--text-muted)" }}>
          المجموعة مقفلة — لا يمكن إرسال رسائل
        </span>
      </div>
    );
  }

  return (
    <div
      {...getRootProps()}
      className={clsx(
        "flex-shrink-0 transition-colors duration-200",
        isDragActive && "ring-2 ring-inset"
      )}
      style={{
        background: "var(--bg-secondary)",
        borderTop: "1px solid var(--border)",
      }}
    >
      <input {...getInputProps()} />

      {/* Drag overlay */}
      {isDragActive && (
        <div className="absolute inset-0 z-50 flex items-center justify-center rounded-lg"
          style={{ background: "rgba(106,50,159,0.15)", border: "2px dashed var(--primary)" }}>
          <p className="text-lg font-bold" style={{ color: "var(--primary-light)" }}>
            أفلت الملف هنا
          </p>
        </div>
      )}

      {/* File preview */}
      {previewFile && (
        <div className="px-4 pt-3">
          <div className="rounded-xl p-3 flex items-center gap-3"
            style={{ background: "var(--bg-tertiary)", border: "1px solid var(--border)" }}>
            {previewFile.type === "image" ? (
              <img src={previewFile.url} alt="" className="w-12 h-12 rounded-lg object-cover" />
            ) : (
              <div className="w-12 h-12 rounded-lg flex items-center justify-center text-2xl"
                style={{ background: "rgba(106,50,159,0.15)" }}>
                {previewFile.type === "video" ? "🎥" : "🎵"}
              </div>
            )}
            <div className="flex-1 min-w-0">
              <p className="text-xs font-medium truncate" style={{ color: "var(--text-primary)" }}>
                {previewFile.file.name}
              </p>
              <p className="text-xs" style={{ color: "var(--text-muted)" }}>
                {(previewFile.file.size / 1024 / 1024).toFixed(1)} MB
              </p>
            </div>
            <button onClick={() => { URL.revokeObjectURL(previewFile.url); setPreviewFile(null); }}
              className="w-7 h-7 rounded-full flex items-center justify-center text-sm"
              style={{ background: "rgba(239,68,68,0.15)", color: "#f87171" }}>
              ✕
            </button>
          </div>
          {uploadProgress !== null && (
            <div className="mt-2 rounded-full h-1 overflow-hidden" style={{ background: "var(--bg-tertiary)" }}>
              <div className="h-full rounded-full transition-all duration-200"
                style={{ width: `${uploadProgress}%`, background: "var(--primary)" }} />
            </div>
          )}
        </div>
      )}

      {/* Recording UI */}
      {isRecording ? (
        <div className="flex items-center gap-3 px-4 py-3">
          <div className="w-3 h-3 rounded-full bg-red-500 animate-pulse" />
          <span className="text-sm font-mono" style={{ color: "var(--text-primary)" }} dir="ltr">
            {formatTime(recordingTime)}
          </span>
          <div className="flex-1 flex items-center gap-1">
            {[...Array(20)].map((_, i) => (
              <div key={i} className="flex-1 rounded-full bg-red-400 opacity-60"
                style={{ height: `${Math.random() * 20 + 4}px`, animationDelay: `${i * 0.05}s` }} />
            ))}
          </div>
          <button onClick={cancelRecording} className="btn-ghost p-2 text-red-400" title="إلغاء">
            ✕
          </button>
          <button onClick={stopRecording}
            className="w-9 h-9 rounded-full flex items-center justify-center text-white"
            style={{ background: "var(--primary)" }}
            title="إرسال">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="white">
              <path d="M2 21l21-9L2 3v7l15 2-15 2v7z" />
            </svg>
          </button>
        </div>
      ) : (
        /* Normal input row */
        <div className="flex items-end gap-2 p-3">
          {/* Attach file */}
          <button onClick={openFilePicker} className="btn-ghost p-2 flex-shrink-0" title="إرفاق ملف">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
              <path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48" />
            </svg>
          </button>

          {/* Emoji */}
          <div className="relative">
            <button onClick={() => setShowEmoji(!showEmoji)} className="btn-ghost p-2 flex-shrink-0" title="إيموجي">
              😊
            </button>
            {showEmoji && (
              <>
                <div className="fixed inset-0 z-10" onClick={() => setShowEmoji(false)} />
                <div className="absolute bottom-full mb-2 right-0 z-20 animate-scale-in rounded-2xl overflow-hidden"
                  style={{ border: "1px solid var(--border)", boxShadow: "0 8px 32px rgba(0,0,0,0.4)" }}>
                  <div className="grid grid-cols-8 gap-1 p-3"
                    style={{ background: "var(--bg-secondary)", maxWidth: "280px" }}>
                    {["😀","😂","🥰","😎","🤔","👍","❤️","🔥","🎉","💪","✅","🙏","😮","🤣","💯","⭐","🎯","💡","📢","🎬"].map((e) => (
                      <button key={e} className="text-xl p-1 hover:scale-125 transition-transform rounded"
                        onClick={() => { setText((t) => t + e); setShowEmoji(false); textareaRef.current?.focus(); }}>
                        {e}
                      </button>
                    ))}
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Textarea */}
          <textarea
            ref={textareaRef}
            rows={1}
            className="flex-1 input-base resize-none py-2.5 text-sm leading-relaxed"
            placeholder="اكتب رسالة..."
            value={text}
            onChange={(e) => { setText(e.target.value); autoResize(); emitTyping(); }}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); handleSend(); }
            }}
            style={{ minHeight: "42px", maxHeight: "120px" }}
          />

          {/* Send / Record */}
          {text.trim() || previewFile ? (
            <button
              className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 transition-all active:scale-90"
              style={{ background: "linear-gradient(135deg,#7c3db5,#6a329f)", boxShadow: "0 4px 12px rgba(106,50,159,0.4)" }}
              onClick={handleSend}
              disabled={sending}
            >
              {sending ? (
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
              ) : (
                <svg width="16" height="16" viewBox="0 0 24 24" fill="white">
                  <path d="M2 21l21-9L2 3v7l15 2-15 2v7z" />
                </svg>
              )}
            </button>
          ) : (
            <button
              className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 transition-all active:scale-90"
              style={{ background: "var(--bg-tertiary)", border: "1px solid var(--border)" }}
              onMouseDown={startRecording}
              title="تسجيل رسالة صوتية"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}
                style={{ color: "var(--text-secondary)" }}>
                <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z" />
                <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
                <line x1="12" y1="19" x2="12" y2="23" />
                <line x1="8" y1="23" x2="16" y2="23" />
              </svg>
            </button>
          )}
        </div>
      )}
    </div>
  );
}
