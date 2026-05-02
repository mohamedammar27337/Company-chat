"use client";
import { useEffect, useRef, useCallback } from "react";
import api from "@/lib/api";
import { useAuthStore } from "@/store/authStore";
import { useChatStore } from "@/store/chatStore";
import { useNotifications } from "./useNotifications";
import { Message } from "@/types";

export const usePushNotifications = () => {
  const { user } = useAuthStore();
  const { notify } = useNotifications();
  const registeredRef = useRef(false);

  // Register service worker + subscribe to push
  const registerPush = useCallback(async () => {
    if (typeof window === "undefined") return;
    if (!("serviceWorker" in navigator) || !("PushManager" in window)) return;
    if (registeredRef.current) return;

    try {
      // Register SW
      const reg = await navigator.serviceWorker.register("/sw.js", { scope: "/" });
      await navigator.serviceWorker.ready;

      // Request permission
      const permission = await Notification.requestPermission();
      if (permission !== "granted") return;

      // Get VAPID key from server
      const { data } = await api.get("/push/vapid-public-key");
      if (!data.data?.publicKey) {
        // No VAPID key configured — skip (dev mode)
        return;
      }

      // Subscribe to push
      const subscription = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(data.data.publicKey) as any,
      });

      // Send subscription to server
      await api.post("/push/subscribe", {
        subscription: subscription.toJSON(),
        userAgent: navigator.userAgent,
      });

      registeredRef.current = true;
    } catch (err) {
      // Silent fail — push is optional
      console.debug("Push registration skipped:", err);
    }
  }, []);

  // Listen for new messages and show browser notification
  const handleNewMessage = useCallback(
    (message: Message) => {
      if (!user) return;
      const senderId = message.sender?.id || (message.sender as any)?._id;
      if (senderId === user.id) return; // Don't notify for own messages

      const senderName = message.sender?.fullName || "رسالة جديدة";
      const body =
        message.type === "image"
          ? "📷 أرسل صورة"
          : message.type === "video"
          ? "🎥 أرسل فيديو"
          : message.type === "audio"
          ? "🎙️ رسالة صوتية"
          : message.text || "رسالة جديدة";

      notify(senderName, body, message.group as string);
    },
    [user, notify]
  );

  useEffect(() => {
    if (!user) return;
    registerPush();
  }, [user, registerPush]);

  return { handleNewMessage };
};

// Convert VAPID public key from base64 to Uint8Array
function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}
