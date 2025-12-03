import React, { useState, useEffect, useRef } from 'react';
import { Plus, Edit2, Trash2, Save, X, BookHeart, Smile, Bell, BellDot } from 'lucide-react';
import { supabase } from '../lib/supabase';
import SideBar from './SideBar';
import theme1 from '../assets/theme1.jpg';
import theme2 from '../assets/theme2.jpg';
import theme3 from '../assets/theme3.jpg';
import theme4 from '../assets/theme4.jpg';
import toast from 'react-hot-toast';
import ChatBot from './Chatbot';

export default function Landing() {
  const [user, setUser] = useState(null);
  const [entries, setEntries] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [isNotifOpen, setIsNotifOpen] = useState(false);
  const [currentEntry, setCurrentEntry] = useState({
    id: null,
    title: '',
    content: '',
    date: '',
    mood: '',
    font: 'font-sans',
    background: null,
  });
  const [isEditing, setIsEditing] = useState(false);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [showThemePicker, setShowThemePicker] = useState(false);
  const [expandedId, setExpandedId] = useState(null);

  const emojiPicker = useRef(null);
  const themePickerRef = useRef(null);

  const themes = [theme1, theme2, theme3, theme4];

  const hasUnread = notifications.some((n) => !n.is_read);


  useEffect(() => {
    const init = async () => {
      const { data: { user: authUser } } = await supabase.auth.getUser();
      if (!authUser) return;

      const { data: userProfile, error: profileError } = await supabase
        .from('users')
        .select('status')
        .eq('id', authUser.id)
        .single();

      if (profileError) setUser(authUser);
      else setUser({ ...authUser, status: userProfile.status });

      await loadEntries(authUser.id);
      await loadNotifications(authUser.id);
      subscribeToNotifications(authUser.id);
    };

    init();
  }, []);

  const loadEntries = async (userId) => {
    if (!userId) return;
    const { data, error } = await supabase
      .from('diary_entries')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });

    if (!error) setEntries(data || []);
  };


  const loadNotifications = async (userId) => {
    if (!userId) return;
    const { data, error } = await supabase
      .from('banned_users')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });

    if (!error) setNotifications(data || []);
  };


  let channelRef = useRef(null);

  const subscribeToNotifications = (userId) => {
    if (!userId) return;

    const channel = supabase
      .channel(`notifications_user_${userId}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'banned_users', filter: `user_id=eq.${userId}` },
        (payload) => {
          setNotifications((prev) => [payload.new, ...prev]);
          toast.success(payload.new.reason);
        }
      )
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'banned_users', filter: `user_id=eq.${userId}` },
        (payload) => {
          setNotifications((prev) =>
            prev.map((n) => (n.id === payload.new.id ? payload.new : n))
          );
        }
      )
      .on(
        'postgres_changes',
        { event: 'DELETE', schema: 'public', table: 'banned_users', filter: `user_id=eq.${userId}` },
        (payload) => {
          setNotifications((prev) => prev.filter((n) => n.id !== payload.old.id));
        }
      )
      .subscribe();

    channelRef.current = channel;
  };

  useEffect(() => {
    return () => {
      if (channelRef.current) {
        supabase.removeChannel(channelRef.current);
        channelRef.current = null;
      }
    };
  }, []);

  const markAsRead = async (notifId) => {
    try {
      await supabase.from('banned_users').update({ is_read: true }).eq('id', notifId);
      setNotifications((prev) =>
        prev.map((n) => (n.id === notifId ? { ...n, is_read: true } : n))
      );
    } catch (err) {
      console.error(err);
      toast.error('Failed to mark notification as read');
    }
  };

  const markAllRead = async () => {
    const unreadIds = notifications.filter((n) => !n.is_read).map((n) => n.id);
    if (unreadIds.length === 0) return;

    const { error } = await supabase
      .from('banned_users')
      .update({ is_read: true })
      .in('id', unreadIds);

    if (!error) {
      setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
      toast.success("All notifications marked as read");
    }
  };

  const toggleExpand = (id) => setExpandedId(expandedId === id ? null : id);

  const insertSticker = (sticker) => {
    const textarea = document.getElementById('entryContent');
    if (!textarea) return;
    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const newText =
      currentEntry.content.substring(0, start) +
      sticker +
      currentEntry.content.substring(end);
    setCurrentEntry({ ...currentEntry, content: newText });

    setTimeout(() => {
      textarea.selectionStart = textarea.selectionEnd = start + sticker.length;
      textarea.focus();
    }, 0);

    setShowEmojiPicker(false);
  };

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (emojiPicker.current && !emojiPicker.current.contains(event.target)) {
        setShowEmojiPicker(false);
      }
      if (themePickerRef.current && !themePickerRef.current.contains(event.target)) {
        setShowThemePicker(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSaveEntry = async () => {
    if (!currentEntry.title.trim() || !currentEntry.content.trim() || !user) {
      toast.error("Title, content, and user are required");
      return;
    }

    if (user.status === 'banned') {
      toast.error("You cannot post while banned.");
      return;
    }

    const entryData = {
      title: currentEntry.title,
      content: currentEntry.content,
      date: currentEntry.date || new Date().toLocaleDateString(),
      mood: currentEntry.mood || null,
      font: currentEntry.font || 'font-sans',
      background: currentEntry.background || '/assets/default-bg.jpg',
      user_id: user.id,
    };

    try {
      let res;
      if (isEditing && currentEntry.id) {
        res = await supabase.from('diary_entries').update(entryData).eq('id', currentEntry.id).select();
      } else {
        res = await supabase.from('diary_entries').insert(entryData).select();
      }

      if (res.error) {
        toast.error("Failed to save entry");
        return;
      }

      loadEntries(user.id);
      setCurrentEntry({
        id: null,
        title: '',
        content: '',
        date: '',
        mood: '',
        font: 'font-sans',
        background: null,
      });
      setIsEditing(false);
    } catch (err) {
      toast.error("Unexpected error saving entry");
      console.error(err);
    }
  };

  const handleEditEntry = (entry) => {
    setCurrentEntry(entry);
    setIsEditing(true);
  };

  const handleDeleteEntry = async (id) => {
    if (!user) return;
    try {
      const { error } = await supabase.from('diary_entries').delete().eq('id', id);
      if (error) throw error;
      toast.success("Entry deleted successfully");
      loadEntries(user.id);
    } catch (err) {
      console.error(err);
      toast.error("Failed to delete entry");
    }
  };

  return (
    <div className="flex flex-col md:flex-row h-screen bg-gradient-to-br from-pink-600 via-violet-600 to-pink-700 overflow-hidden">
      <SideBar />
      <div className="flex-1 p-4 sm:p-6 md:p-8 overflow-y-auto">
        <div className="max-w-4xl mx-auto">
          {/* Header */}
          <div className="flex items-center justify-between mb-6 md:mb-8">
            <h1 className="flex items-center text-3xl md:text-4xl font-bold text-pink-800 gap-3">
              <BookHeart size={32} className="fill-pink-800 text-white" /> My Diary
            </h1>

            {/* Notification bell */}
            <div className="relative">
              <button
                className="relative p-2 hover:bg-white/70 rounded-full"
                onClick={() => setIsNotifOpen(!isNotifOpen)}
              >
                <Bell size={30} className="text-pink-700" />
                {hasUnread && (
                  <span className="absolute top-2 right-2 w-4 h-4 bg-green-500 rounded-full border-2 border-white"></span>
                )}
              </button>


              {isNotifOpen && (
                <div className="absolute right-0 w-80 bg-white border shadow-lg rounded-lg z-50">
                  <div className="flex justify-between p-2 border-b">
                    <strong>Notifications</strong>
                    <button
                      onClick={markAllRead}
                      className="text-sm hover:bg-gray-100 px-2 py-1 rounded"
                    >
                      Mark all read
                    </button>
                  </div>

                  <div className="max-h-64 overflow-auto">
                    {notifications.length === 0 ? (
                      <p className="text-center p-3 text-gray-500">No notifications</p>
                    ) : (
                      notifications.map((n) => (
                        <div
                          key={n.id}
                          className={`p-3 border-b flex justify-between ${
                            n.is_read ? '' : 'bg-purple-50'
                          }`}
                        >
                          <div>
                            <p className="font-semibold">{n.reason}</p>
                            <p className="text-xs text-gray-500">
                              {new Date(n.created_at).toLocaleString()}
                            </p>
                          </div>
                          {!n.is_read && (
                            <button
                              className="text-xs bg-purple-100 px-2 py-1 rounded"
                              onClick={() => markAsRead(n.id)}
                            >
                              Mark read
                            </button>
                          )}
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Entry Form */}
          <div className="bg-white rounded-lg shadow-md p-4 sm:p-6 mb-8">
            <input
              type="text"
              value={currentEntry.title}
              onChange={(e) =>
                setCurrentEntry({ ...currentEntry, title: e.target.value })
              }
              placeholder="Title Diary"
              className="w-full px-3 py-2 sm:px-4 sm:py-3 text-lg sm:text-xl font-semibold border-b-2 border-gray-200 focus:border-purple-500 outline-none mb-3 sm:mb-4"
              disabled={user?.status === 'banned'}
            />

            <textarea
              id="entryContent"
              value={currentEntry.content}
              onChange={(e) =>
                setCurrentEntry({ ...currentEntry, content: e.target.value })
              }
              placeholder="Write your thoughts here..."
              className="w-full px-3 py-2 sm:px-4 sm:py-3 text-lg border border-gray-200 rounded-lg focus:border-purple-500 outline-none resize-none mb-3"
              rows="5"
              disabled={user?.status === 'banned'}
            />

            {/* Emoji & Theme Pickers */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-3">
              <div className="relative flex items-center gap-3">
                <select
                  value={currentEntry.mood}
                  onChange={(e) =>
                    setCurrentEntry({ ...currentEntry, mood: e.target.value })
                  }
                  className="border px-3 py-1 rounded-lg hover:bg-pink-200 transition"
                >
                  <option value="">Select Mood</option>
                  <option value="😊 Happy">😊 Happy</option>
                  <option value="😢 Sad">😢 Sad</option>
                  <option value="🤩 Excited">🤩 Excited</option>
                  <option value="😡 Angry">😡 Angry</option>
                </select>

                <button
                  onClick={() => setShowThemePicker(!showThemePicker)}
                  className="text-base px-3 py-1 border rounded-lg hover:bg-pink-200 transition"
                >
                  Choose Theme
                </button>

                {showThemePicker && (
                  <div
                    ref={themePickerRef}
                    className="absolute top-10 left-0 flex gap-2 p-2 bg-white border rounded-lg shadow-lg z-50"
                  >
                    {themes.map((theme, idx) => (
                      <button
                        key={idx}
                        onClick={() => {
                          setCurrentEntry({ ...currentEntry, background: theme });
                          setShowThemePicker(false);
                        }}
                        className="w-12 h-12 rounded-lg overflow-hidden border hover:border-purple-500 transition"
                        style={{
                          backgroundImage: `url(${theme})`,
                          backgroundSize: 'cover',
                          backgroundPosition: 'center',
                        }}
                      />
                    ))}
                  </div>
                )}

                <button
                  onClick={() => setShowEmojiPicker(!showEmojiPicker)}
                  className="text-base pl-2"
                >
                  <Smile size={35} className="fill-yellow-400 text-white" />
                </button>

                {showEmojiPicker && (
                  <div
                    ref={emojiPicker}
                    className="absolute top-10 left-0 flex flex-wrap gap-2 bg-white border p-2 rounded-lg shadow-lg z-50 overflow-y-auto max-h-48 w-100 scrollbar-hide"
                  >
                    {['😊','😂','❤️','😍','🎉','👍','😢','😡','🤔','😴','🌟','🎈','🌈','☀️','🌙','⭐','💖','💕','💪','🙏','✨','🔥','🌸','🌺','🎊'].map((emoji) => (
                      <button
                        key={emoji}
                        onClick={() => insertSticker(emoji)}
                        className="text-2xl p-1 hover:bg-purple-100 rounded transition"
                      >
                        {emoji}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex flex-row gap-3 mt-2 sm:mt-0">
                <button
                  onClick={handleSaveEntry}
                  className="flex items-center justify-center gap-2 bg-purple-100 text-black px-6 py-2 rounded-lg hover:bg-pink-200 transition"
                >
                  <Save size={18} /> {isEditing ? 'Update' : 'Save'}
                </button>

                {isEditing && (
                  <button
                    onClick={() => {
                      setCurrentEntry({
                        id: null,
                        title: '',
                        content: '',
                        date: '',
                        mood: '',
                        font: 'font-sans',
                        background: null,
                      });
                      setIsEditing(false);
                    }}
                    className="flex items-center justify-center gap-2 bg-gray-500 text-black px-6 py-2 rounded-lg hover:bg-gray-600 transition"
                  >
                    <X size={18} /> Cancel
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Entries */}
          <div className="space-y-4">
            {entries.length === 0 ? (
              <div className="text-center py-12 text-gray-500">
                <Plus size={48} className="mx-auto mb-4 opacity-50" />
                <p>No entries yet. Start writing your first diary entry!</p>
              </div>
            ) : (
              entries.map((entry) => (
                <div
                  key={entry.id}
                  className={`rounded-lg shadow-md p-4 hover:shadow-lg transition ${entry.font}`}
                  style={{
                    backgroundImage: `url(${entry.background || '/assets/default-bg.jpg'})`,
                    backgroundSize: 'cover',
                    backgroundPosition: 'center',
                  }}
                >
                  <div className="flex justify-between items-center mb-2">
                    <button
                      onClick={() => toggleExpand(entry.id)}
                      className="text-lg md:text-2xl font-bold px-2 py-1 rounded-lg hover:bg-pink-50 text-black transition"
                    >
                      {entry.title}
                    </button>

                    <div className="flex gap-2 items-center">
                      {entry.mood && <span className="text-2xl font-bold">{entry.mood}</span>}
                      <button
                        onClick={() => handleEditEntry(entry)}
                        className="p-2 text-blue-500 hover:bg-blue-50 rounded-lg transition"
                      >
                        <Edit2 size={25} />
                      </button>
                      <button
                        onClick={() => handleDeleteEntry(entry.id)}
                        className="p-2 text-red-500 hover:bg-red-50 rounded-lg transition"
                      >
                        <Trash2 size={25} />
                      </button>
                    </div>
                  </div>

                  {expandedId === entry.id && (
                    <div className="mt-3">
                      <p className="m-5 text-3xl bg-white/60 p-2 rounded-lg">
                        {entry.content}
                      </p>
                      <p className="text-lg">{entry.date}</p>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Chatbot */}
      <div className="fixed bottom-4 right-4 z-50">
        <ChatBot />
      </div>
    </div>
  );
}
