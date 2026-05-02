"use client";
import { useEffect } from "react";
import { useParams } from "next/navigation";
import { useChatStore } from "@/store/chatStore";
import { messagesAPI } from "@/lib/api";
import ChatHeader from "@/components/chat/ChatHeader";
import MessageList from "@/components/chat/MessageList";
import MessageInput from "@/components/chat/MessageInput";
import PinnedMessages from "@/components/chat/PinnedMessages";
import toast from "react-hot-toast";

export default function GroupChatPage() {
  const params = useParams();
  const groupId = params.groupId as string;

  const { setActiveGroup, setMessages, setLoadingMessages, groups } = useChatStore();
  const group = groups.find((g) => g._id === groupId);

  useEffect(() => {
    setActiveGroup(groupId);
    loadMessages();

    return () => setActiveGroup(null);
  }, [groupId]);

  const loadMessages = async () => {
    setLoadingMessages(true);
    try {
      const { data } = await messagesAPI.list(groupId, undefined, 40);
      setMessages(groupId, data.data.messages, data.data.hasMore);
    } catch {
      toast.error("فشل في تحميل الرسائل");
    } finally {
      setLoadingMessages(false);
    }
  };

  if (!group) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <div className="w-8 h-8 rounded-full border-2 border-transparent animate-spin"
          style={{ borderTopColor: "var(--primary)" }} />
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full">
      <ChatHeader group={group} />
      {group.pinnedMessages?.length > 0 && <PinnedMessages group={group} />}
      <MessageList group={group} />
      <MessageInput group={group} />
    </div>
  );
}
