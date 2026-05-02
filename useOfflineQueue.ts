"use client";
import { useState, useEffect, useCallback, useRef } from "react";
import { messagesAPI } from "@/lib/api";
import { useChatStore } from "@/store/chatStore";
import { useAuthStore } from "@/store/authStore";
import { Message } from "@/types";
import toast from "react-hot-toast";

interface QueuedMessage {
  id: string;
  groupId: string;
  text: string;
  queuedAt: number;
}

const QUEUE_KEY = "teamchat_offline_queue";

export const useOfflineQueue = () => {
  const [isOnline, setIsOnline] = useState(true);
  const [queueSize, setQueueSize] = useState(0);
  const { user } = useAuthStore();
  const { addMessage, updateGroupLastMessage } = useChatStore();
  const syncingRef = useRef(false);

  // Load queue from localStorage
  const getQueue = useCallback((): QueuedMessage[] => {
    try {
      return JSON.parse(localStorage.getItem(QUEUE_KEY) || "[]");
    } catch {
      return [];
    }
  }, []);

  const saveQueue = useCallback((queue: QueuedMessage[]) => {
    localStorage.setItem(QUEUE_KEY, JSON.stringify(queue));
    setQueueSize(queue.length);
  }, []);

  // Add message to offline queue
  const enqueue = useCallback((groupId: string, text: string): string => {
    const id = `offline_${Date.now()}_${Math.random().toString(36).slice(2)}`;
    const queue = getQueue();
    queue.push({ id, groupId, text, queuedAt: Date.now() });
    saveQueue(queue);

    // Show optimistic message in UI
    if (user) {
      const optimistic: Message = {
        _id: id,
        group: groupId,
        sender: user as any,
        type: "text",
        text,
        attachment: null,
        replyTo: null,
        reactions: [],
        seenBy: [],
        isEdited: false,
        editedAt: null,
        isDeleted: false,
        deletedAt: null,
        isPinned: false,
        createdAt: new Date().toISOString(),
        _pending: true,
      };
      addMessage(groupId, optimistic);
    }

    return id;
  }, [getQueue, saveQueue, user, addMessage]);

  // Sync all queued messages when back online
  const syncQueue = useCallback(async () => {
    if (syncingRef.current) return;
    const queue = getQueue();
    if (queue.length === 0) return;

    syncingRef.current = true;
    toast.loading("جارٍ إرسال الرسائل المؤجلة...", { id: "sync" });

    let successCount = 0;
    const remaining: QueuedMessage[] = [];

    for (const item of queue) {
      try {
        const { data } = await messagesAPI.send(item.groupId, { text: item.text });
        const msg: Message = data.data.message;

        // Replace optimistic message with real one
        const { updateMessage } = useChatStore.getState();
        updateMessage(item.groupId, item.id, {
          ...msg,
          _pending: false,
        });
        updateGroupLastMessage(item.groupId, msg);
        successCount++;
      } catch {
        remaining.push(item);
      }
    }

    saveQueue(remaining);
    syncingRef.current = false;

    if (successCount > 0) {
      toast.success(`تم إرسال ${successCount} رسالة مؤجلة ✅`, { id: "sync" });
    } else {
      toast.dismiss("sync");
    }
  }, [getQueue, saveQueue, updateGroupLastMessage]);

  // Monitor online/offline status
  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      toast.success("عاد الاتصال بالإنترنت 🌐");
      syncQueue();
    };

    const handleOffline = () => {
      setIsOnline(false);
      toast("لا يوجد اتصال بالإنترنت — ستُرسل رسائلك فور عودة الاتصال", {
        icon: "📶",
        duration: 4000,
      });
    };

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    setIsOnline(navigator.onLine);
    setQueueSize(getQueue().length);

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, [syncQueue, getQueue]);

  return { isOnline, queueSize, enqueue, syncQueue };
};
