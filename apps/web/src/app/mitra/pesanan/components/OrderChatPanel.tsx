"use client";

import { useEffect, useRef, useState } from "react";
import { Send, Loader2, MessageSquare } from "lucide-react";
import { createClient } from "@/utils/supabase/client";

interface OrderMessage {
  id: string;
  order_id: string;
  sender_id: string;
  sender_role: "user" | "mitra";
  message: string;
  read_at: string | null;
  created_at: string;
}

/**
 * Panel chat in-app mitra <-> pemesan untuk satu pesanan.
 * RLS `order_messages` membatasi akses hanya ke peserta pesanan, jadi komponen ini
 * aman dipakai dengan anon key + sesi login mitra.
 */
export default function OrderChatPanel({
  orderId,
  clientName,
}: {
  orderId: string;
  clientName: string;
}) {
  const supabase = createClient();
  const [messages, setMessages] = useState<OrderMessage[]>([]);
  const [myId, setMyId] = useState<string | null>(null);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    requestAnimationFrame(() => {
      if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    });
  };

  useEffect(() => {
    let active = true;

    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!active) return;
      setMyId(user?.id ?? null);

      const { data } = await supabase
        .from("order_messages")
        .select("*")
        .eq("order_id", orderId)
        .order("created_at", { ascending: true });

      if (!active) return;
      setMessages((data ?? []) as OrderMessage[]);
      setLoading(false);
      scrollToBottom();

      if (user?.id) {
        await supabase
          .from("order_messages")
          .update({ read_at: new Date().toISOString() })
          .eq("order_id", orderId)
          .neq("sender_id", user.id)
          .is("read_at", null);
      }
    })();

    const channel = supabase
      .channel(`order_messages_web:${orderId}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "order_messages", filter: `order_id=eq.${orderId}` },
        (payload) => {
          const msg = payload.new as OrderMessage;
          setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
          scrollToBottom();
        }
      )
      .subscribe();

    return () => {
      active = false;
      supabase.removeChannel(channel);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orderId]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = input.trim();
    if (!text || sending || !myId) return;

    setSending(true);
    setInput("");
    const { data, error } = await supabase
      .from("order_messages")
      .insert({ order_id: orderId, sender_id: myId, sender_role: "mitra", message: text })
      .select()
      .single();
    setSending(false);

    if (error) {
      setInput(text); // kembalikan teks agar tidak hilang
      return;
    }
    const msg = data as OrderMessage;
    setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
    scrollToBottom();
  };

  const formatTime = (iso: string) =>
    new Date(iso).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });

  return (
    <div className="flex flex-col rounded-2xl bg-white border border-gray-200 shadow-sm overflow-hidden">
      <div className="py-4 px-6 border-b border-gray-100 bg-gray-50/50 flex items-center gap-2">
        <MessageSquare size={17} className="text-brand-evergreen" />
        <h2 className="font-bold text-brand-navy text-base">Chat dengan {clientName}</h2>
      </div>

      <div ref={scrollRef} className="flex flex-col gap-2 p-5 max-h-80 overflow-y-auto bg-gray-50/40">
        {loading ? (
          <div className="flex items-center justify-center py-8 text-gray-400">
            <Loader2 size={20} className="animate-spin" />
          </div>
        ) : messages.length === 0 ? (
          <p className="text-center text-xs text-gray-400 py-8">
            Belum ada pesan. Sapa pemesan untuk mengonfirmasi detail pendampingan.
          </p>
        ) : (
          messages.map((m) => {
            const mine = m.sender_id === myId;
            return (
              <div key={m.id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
                <div
                  className={`max-w-[78%] rounded-2xl px-3.5 py-2 text-sm ${
                    mine
                      ? "bg-brand-evergreen text-white rounded-br-sm"
                      : "bg-white border border-gray-200 text-gray-700 rounded-bl-sm"
                  }`}
                >
                  <p className="whitespace-pre-wrap leading-relaxed">{m.message}</p>
                  <span className={`block text-right text-[10px] mt-1 ${mine ? "text-white/70" : "text-gray-400"}`}>
                    {formatTime(m.created_at)}
                  </span>
                </div>
              </div>
            );
          })
        )}
      </div>

      <form onSubmit={handleSend} className="flex items-end gap-2 p-4 border-t border-gray-100">
        <label htmlFor="mitra-chat-input" className="sr-only">
          Tulis pesan
        </label>
        <textarea
          id="mitra-chat-input"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              handleSend(e as unknown as React.FormEvent);
            }
          }}
          rows={1}
          maxLength={2000}
          placeholder="Tulis pesan… (Enter untuk kirim)"
          className="flex-1 resize-none rounded-xl border border-gray-200 bg-gray-50 px-3.5 py-2.5 text-sm text-gray-700 outline-none focus:border-brand-evergreen focus:bg-white transition-colors max-h-28"
        />
        <button
          type="submit"
          disabled={!input.trim() || sending}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-evergreen text-white transition-opacity disabled:opacity-40"
          aria-label="Kirim pesan"
        >
          {sending ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
        </button>
      </form>
    </div>
  );
}
