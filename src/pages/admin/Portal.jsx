import React, { useEffect, useState } from "react";
import { LogOut } from "lucide-react";
import { supabase } from "../../lib/supabase";
import { useNavigate } from "react-router";
import { analyzeEntry } from "../../lib/ai";
import { PDFDownloadLink } from "@react-pdf/renderer";
import { DiaryReportDocument } from "../../pdfTemplates/DiaryReportDocument";
import combineEntriesByUser from "./combineEntriesByUser";

export default function Portal() {
  const navigate = useNavigate();

  const [user, setUser] = useState(null);
  const [diaryEntries, setDiaryEntries] = useState([]);
  const [filteredEntries, setFilteredEntries] = useState([]);
  const [banReports, setBanReports] = useState([]);
  const [loadingEntries, setLoadingEntries] = useState(false);
  const [analyzedEntries, setAnalyzedEntries] = useState([]); 
  const [loadingAnalysis, setLoadingAnalysis] = useState(false);

  const [searchTerm, setSearchTerm] = useState("");
  const [filterStatus, setFilterStatus] = useState("all");

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => setUser(data.user));
  }, []);

  const fetchDiaryEntries = async () => {
    setLoadingEntries(true);
    try {
      const { data, error } = await supabase
        .from("diary_entries")
        .select("*, users!inner(email, status)")
        .order("created_at", { ascending: false });
      if (error) throw error;
      setDiaryEntries(data || []);
      setFilteredEntries(data || []);
    } finally {
      setLoadingEntries(false);
    }
  };

  const fetchBanReports = async () => {
    try {
      const { data, error } = await supabase
        .from("banned_users")
        .select(`
          id,
          user_id,
          reason,
          created_at,
          users(email)
        `)
        .order("created_at", { ascending: false });
      if (error) throw error;
      setBanReports(data || []);
    } catch (err) {
      console.error("Error fetching ban reports:", err.message || err);
    }
  };

  useEffect(() => {
    fetchDiaryEntries();
    fetchBanReports();
  }, []);

  useEffect(() => {
    let filtered = diaryEntries;
    if (searchTerm) {
      const lower = searchTerm.toLowerCase();
      filtered = filtered.filter(
        (e) =>
          e.users?.email?.toLowerCase().includes(lower) ||
          e.content?.toLowerCase().includes(lower)
      );
    }
    if (filterStatus !== "all") {
      filtered = filtered.filter((e) => e.users?.status === filterStatus);
    }
    setFilteredEntries(filtered);
  }, [searchTerm, filterStatus, diaryEntries]);

  const uniqueEmails = [
    ...new Set(filteredEntries.map((e) => e.users?.email).filter(Boolean)),
  ];

  const handleLogout = async () => {
    await supabase.auth.signOut();
    window.location.href = "/signup";
  };

  const goToEntries = (email) => {
    if (!email) return;
    navigate("/entries", { state: { email } });
  };

  const handleBanUser = async (userId) => {
    if (!userId) return;
    const reason = window.prompt("Enter reason for banning this user:");
    if (!reason?.trim()) return alert("Ban cancelled. Reason is required.");

    try {
      await supabase.from("users").update({ status: "banned" }).eq("id", userId);
      await supabase.from("banned_users").insert({ user_id: userId, reason });
      alert("User banned successfully.");
      fetchDiaryEntries();
      fetchBanReports();
    } catch (err) {
      console.error(err);
      alert("Failed to ban user.");
    }
  };

  const handleUnbanUser = async (userId) => {
    if (!userId) return;
    try {
      await supabase.from("users").update({ status: "active" }).eq("id", userId);
      await supabase.from("banned_users").delete().eq("user_id", userId);
      alert("User unbanned successfully.");
      fetchDiaryEntries();
      fetchBanReports();
    } catch (err) {
      console.error(err);
      alert("Failed to unban user.");
    }
  };

  const handleAnalyzeAll = async () => {
  if (!filteredEntries || filteredEntries.length === 0) return;

  setLoadingAnalysis(true);

  try {
    const combinedEntries = combineEntriesByUser(filteredEntries);

    const results = {};

    for (const email in combinedEntries) {
      const content = combinedEntries[email];

const analysis = await analyzeEntry(content, user.role); 

      results[email] = {
        summary: analysis.summary,
        negative: analysis.negative,
      };

      const userId = filteredEntries.find((e) => e.users?.email === email)?.user_id;
      if (!userId) continue;

      const { error } = await supabase
        .from("diary_summaries")
        .upsert({
          user_id: userId,
          summary: analysis.summary,
          negative: analysis.negative,
        });

      if (error) console.error(`Failed to save summary for ${email}:`, error);
    }

    setAnalyzedEntries(results);
    console.log("All users analyzed and saved:", results);
    alert("All users analyzed and saved successfully!");
  } catch (err) {
    console.error("Error analyzing all users:", err);
    alert("Failed to analyze users. Check console for details.");
  } finally {
    setLoadingAnalysis(false);
  }
};


  const detectSensitiveContent = (text) => {
    const badWords = ["fuck you", "shit", "ugly"];
    return badWords.some((word) => text?.toLowerCase().includes(word));
  };

  if (!user) return <p className="min-h-screen bg-gradient-to-br from-pink-600 via-violet-600 to-pink-700 text-center bottom-5 text-2xl ">Loading session...</p>;
  if (loadingEntries) return <p className="min-h-screen bg-gradient-to-br from-pink-600 via-violet-600 to-pink-700 text-center bottom-5 text-2xl">Loading entries...</p>;

  return (
    <div className="min-h-screen bg-gradient-to-br from-pink-600 via-violet-600 to-pink-700 p-6">
      <div className="max-w-7xl mx-auto mb-8">
        <div className="flex justify-between items-center mb-6">
          <h1 className="text-4xl font-bold text-black">Admin Diary Dashboard</h1>
          <button
            onClick={handleLogout}
            className="flex items-center gap-2 bg-pink-800 text-white px-6 py-3 rounded-xl"
          >
            <LogOut className="w-5 h-5" /> Logout
          </button>
        </div>

        {/* Users List */}
        <div className="bg-white p-6 rounded-xl shadow-md mb-6">
          <h2 className="text-2xl font-bold mb-3">Emails ({uniqueEmails.length})</h2>
          {uniqueEmails.map((email) => {
            const userEntries = filteredEntries.filter((e) => e.users?.email === email);
            const hasSensitive = userEntries.some((entry) =>
              detectSensitiveContent(entry.content)
            );
            const userStatus = userEntries[0]?.users?.status;
            const userId = userEntries[0]?.user_id;

            return (
              <div key={email} className="flex justify-between items-center mb-2">
                <button
                  onClick={() => goToEntries(email)}
                  className={`flex-1 text-left p-4 border rounded-lg hover:bg-amber-50 ${
                    userStatus === "banned" ? "bg-gray-200 line-through" : ""
                  }`}
                >
                  {email} {userStatus === "banned" && "(BANNED)"}
                </button>

                {userStatus === "banned" && userId ? (
                  <button
                    onClick={() => handleUnbanUser(userId)}
                    className="ml-2 bg-pink-600 text-white px-3 py-1 rounded"
                  >
                    Unban
                  </button>
                ) : (
                  hasSensitive && userId && (
                    <button
                      onClick={() => handleBanUser(userId)}
                      className="ml-2 bg-red-600 text-white px-3 py-1 rounded"
                    >
                      Ban
                    </button>
                  )
                )}
              </div>
            );
          })}
        </div>

        {/* Ban Reports */}
        <div className="bg-white p-6 rounded-xl shadow-md">
          <h2 className="text-2xl font-bold mb-3">Ban Reports ({banReports.length})</h2>
          {banReports.length > 0 ? (
            <div className="space-y-3 max-h-96 overflow-y-auto">
              {banReports.map((ban) => (
                <div key={ban.id} className="border p-3 rounded-lg flex justify-between">
                  <div>
                    <p className="font-semibold">{ban.users?.email || "Unknown User"}</p>
                    <p className="text-gray-600 text-sm">{ban.reason}</p>
                  </div>
                  <div className="text-gray-500 text-xs">
                    {ban.created_at ? new Date(ban.created_at).toLocaleString() : "-"}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p>No bans yet.</p>
          )}
        </div>

        {/* Display analyzed entries */}
        
        <button
  onClick={handleAnalyzeAll}
  disabled={loadingAnalysis}
  className="bg-pink-600 text-white px-4 py-2 rounded mt-10 hover:bg-pink-700 transition"
>
  {loadingAnalysis ? "Analyzing..." : "Analyze All Entries"}
</button>

{Object.keys(analyzedEntries).length > 0 && (
  <div className="mt-6">
    <PDFDownloadLink
      document={<DiaryReportDocument analyzedEntries={analyzedEntries} />}
      fileName="DiaryReport.pdf"
      className="px-4 py-2 bg-pink-600 text-white rounded-lg hover:bg-pink-700 transition"
    >
      {({ loading }) => (loading ? "Generating PDF..." : "Download Full Report")}
    </PDFDownloadLink>
  </div>
)}



      </div>
    </div>
  );
}
