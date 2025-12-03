import React, { useState, useEffect } from "react";
import { supabase } from "../../lib/supabase";
import { NavLink, useLocation } from "react-router";
import { ArrowLeftToLine } from "lucide-react";

function UserEntries() {
  const location = useLocation();
  const email = location.state?.email;

  const [userEntries, setUserEntries] = useState([]);
  const [chatMessages, setChatMessages] = useState([]);
  const [sendingMessage, setSendingMessage] = useState(false);
  const [loadingUserData, setLoadingUserData] = useState(false);
  const [selectedUserId, setSelectedUserId] = useState(null);
  const [message, setMessage] = useState("");
  const [userStatus, setUserStatus] = useState("");

  useEffect(() => {
    if (email) loadUserEntries(email);
  }, [email]);

  const loadUserEntries = async (email) => {
    setLoadingUserData(true);
    try {
      const { data: userData, error: userError } = await supabase
        .from("users")
        .select("id, status")
        .eq("email", email)
        .single();

      if (userError || !userData?.id) {
        console.error("User not found");
        setLoadingUserData(false);
        return;
      }

      setSelectedUserId(userData.id);
      setUserStatus(userData.status);

      const { data: entries, error: entriesError } = await supabase
        .from("diary_entries")
        .select("*")
        .eq("user_id", userData.id)
        .order("created_at", { ascending: false });

      if (entriesError) throw entriesError;
      setUserEntries(entries || []);

      const { data: messages, error: messagesError } = await supabase
        .from("chat_messages")
        .select("*")
        .eq("user_id", userData.id)
        .order("created_at", { ascending: true });

      if (messagesError) throw messagesError;
      setChatMessages(messages || []);
    } catch (err) {
      console.error("Error loading user data:", err.message || err);
    } finally {
      setLoadingUserData(false);
    }
  };

  const handleSendMessage = async () => {
    if (!message.trim() || !selectedUserId) return;
    setSendingMessage(true);

    try {
      const { data, error } = await supabase
        .from("chat_messages")
        .insert({ user_id: selectedUserId, sender: "admin", message })
        .select("*");

      if (error) throw error;

      setChatMessages((prev) => [
        ...prev,
        {
          id: data?.[0]?.id || crypto.randomUUID(),
          sender: "admin",
          message,
          created_at: new Date().toISOString(),
        },
      ]);

      setMessage("");
    } catch (err) {
      console.error("Error sending message:", err.message || err);
    } finally {
      setSendingMessage(false);
    }
  };

  const detectSensitiveContent = (text) => {
    const badWords = ["fuck you", "badword2", "offensive"];
    return badWords.some((word) => text?.toLowerCase().includes(word));
  };

  const hasSensitiveContent = userEntries.some((entry) =>
    detectSensitiveContent(entry.content)
  );

  const handleBanUser = async () => {
    if (!selectedUserId) return;
    try {
      const { error: updateError } = await supabase
        .from("users")
        .update({ status: "banned" })
        .eq("id", selectedUserId);

      if (updateError) throw updateError;

      const { error: banError } = await supabase
        .from("banned_users")
        .insert({ user_id: selectedUserId, reason: "Sensitive content detected" });

      if (banError) throw banError;

      alert("User has been banned for sensitive content.");
      setUserStatus("banned");
    } catch (err) {
      console.error("Error banning user:", err.message || err);
      alert("Failed to ban user.");
    }
  };

  if (!email) return <p>No user selected. Go back and select a user.</p>;

  return (
    <div className="min-h-screen bg-gradient-to-br from-pink-600 via-violet-600 to-pink-700 p-6 rounded-xl shadow-md">
      <NavLink to="/portal">
        <ArrowLeftToLine size={35} />
      </NavLink>
      <h2 className="text-2xl font-bold mb-4 mt-5">{email}'s Entries</h2>

      {loadingUserData ? (
        <p>Loading...</p>
      ) : (
        <>
          {hasSensitiveContent && userStatus !== "banned" && (
            <button
              onClick={handleBanUser}
              className="mb-4 bg-red-600 text-white px-4 py-2 rounded-lg"
            >
              Ban User (Sensitive Content Detected)
            </button>
          )}
          {userStatus === "banned" && (
            <p className="mb-4 text-red-600 font-semibold">
              This user is banned.
            </p>
          )}

          {userEntries.length > 0 ? (
            userEntries.map((entry) => (
              <div key={entry.id || crypto.randomUUID()} className="border p-3 rounded-lg mb-3 bg-white/50">
                <p className="text-black-800 text-xl">{entry.content || "-"}</p>
                <p className="text-xs text-black-500">
                  {entry.created_at ? new Date(entry.created_at).toLocaleString() : "-"}
                </p>
              </div>
            ))
          ) : (
            <p>No diary entries found.</p>
          )}

      

        </>
      )}
    </div>
  );
}

export default UserEntries;
