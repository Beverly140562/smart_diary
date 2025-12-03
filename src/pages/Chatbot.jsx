import React, { useState, useEffect, useRef } from "react";
import { Send, MessageCircle, X } from "lucide-react";
import { supabase } from "../lib/supabase";
import { analyzeEntry } from "../lib/ai"; 

export default function ChatBot() {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [user, setUser] = useState(null);
  const messagesEndRef = useRef(null);


  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  const fetchUser = async () => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) return console.warn("No user logged in");

    const { data: userData } = await supabase
      .from("users")
      .select("*")
      .eq("id", session.user.id)
      .single();

    setUser(userData);
  };

  useEffect(() => {
    fetchUser();
  }, []);

  useEffect(scrollToBottom, [messages]);

  const generateAIReply = async (userMessage) => {
    try {
      const result = await analyzeEntry(userMessage, "user"); 
      return result.summary || "Thanks for your message!";
    } catch (err) {
      console.error("AI reply error:", err);
      return "Oops! I couldn't generate a reply right now.";
    }
  };

  const sendMessage = async () => {
    if (!input.trim() || !user) return;

    const { data: userMsg } = await supabase
      .from("chat_messages")
      .insert([{ user_id: user.id, sender: "user", message: input }])
      .select("*");

    setMessages((prev) => [...prev, ...userMsg]);
    const userInput = input;
    setInput("");

    const aiReplyText = await generateAIReply(userInput);

    const { data: aiMsg } = await supabase
      .from("chat_messages")
      .insert([{ user_id: user.id, sender: "ai", message: aiReplyText }])
      .select("*");

    setMessages((prev) => [...prev, ...aiMsg]);
  };

  return (
    <div className="w-full">
      <button
        onClick={() => setOpen(true)}
        className="flex items-center gap-2 bg-pink-600 text-white px-4 py-2 rounded-lg hover:bg-pink-700 w-full"
      >
        <MessageCircle size={20} />
        Chat with Smart Diary AI
      </button>

      {open && (
        <div className="fixed bottom-4 right-4 bg-white shadow-xl w-96 h-120 rounded-xl flex flex-col p-3 z-50 border">

          <div className="flex justify-between items-center border-b pb-2">
            <h2 className="font-bold text-lg text-pink-700">Smart Diary AI</h2>
            <button onClick={() => setOpen(false)} className="text-red-500 hover:text-red-700">
              <X size={22} />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto space-y-2 p-2 mt-2">
            {messages.map((msg, i) => (
              <div
                key={i}
                className={`p-2 rounded-lg max-w-[75%] ${
                  msg.sender === "user" ? "ml-auto bg-pink-100" : "mr-auto bg-purple-100"
                }`}
              >
                <strong>{msg.sender === "user" ? "You" : "AI"}: </strong>
                {msg.message}
              </div>
            ))}
            <div ref={messagesEndRef}></div>
          </div>

          <div className="flex gap-2 mt-2">
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              className="flex-1 border rounded-lg px-2 py-1"
              placeholder="Type a message..."
              onKeyDown={(e) => e.key === "Enter" && sendMessage()}
            />
            <button
              onClick={sendMessage}
              className="bg-pink-600 text-white p-2 rounded-lg hover:bg-pink-700"
            >
              <Send size={18} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
