import { useState, useRef } from "react";

const API = "/api";

export function useChat() {
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(false);

  const ask = async (question, city, lat, lon) => {
    const userMsg = { role: "user", text: question };
    setMessages((prev) => [...prev, userMsg]);
    setLoading(true);
    try {
      const res = await fetch(`${API}/ask`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question, city, lat, lon }),
      });
      const data = await res.json();
      const botMsg = {
        role: "assistant",
        text: res.ok ? data.answer : `Error: ${data.error}`,
      };
      setMessages((prev) => [...prev, botMsg]);
    } catch (err) {
      setMessages((prev) => [...prev, { role: "assistant", text: `Error: ${err.message}` }]);
    } finally {
      setLoading(false);
    }
  };

  return { messages, loading, ask };
}
