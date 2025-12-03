import React, { useState, useEffect } from "react";
import { supabase } from "../lib/supabase";
import { BookHeart, Camera, CircleChevronLeft, Loader2, LogOut, SendToBack, SquarePen } from "lucide-react";
import { NavLink } from "react-router";

export default function SideBar() {
  const [user, setUser] = useState(null);
  const [userName, setUserName] = useState("");
  const [avatarUrl, setAvatarUrl] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [isEditingName, setIsEditingName] = useState(false);
  const [entries, setEntries] = useState([]);

  useEffect(() => {
    const loadUser = async () => {
      const { data: authData } = await supabase.auth.getUser();
      if (!authData?.user) return;
      setUser(authData.user);

      const { data: userData, error } = await supabase
        .from("users")
        .select("first_name, image")
        .eq("id", authData.user.id)
        .single();

      if (error) return console.error("Error fetching user:", error.message);
      if (userData) {
        setUserName(userData.first_name || "");
        setAvatarUrl(userData.image || null);
      }
    };

    loadUser();
  }, []);

  useEffect(() => {
    if (!user) return;

    const loadEntries = async () => {
      const { data, error } = await supabase
        .from("diary_entries")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false });

      if (error) return console.error("Error fetching entries:", error.message);
      if (data) setEntries(data);
    };

    loadEntries();
  }, [user]);

  const uploadAvatar = async (e) => {
    try {
      setUploading(true);
      const file = e.target.files[0];
      if (!file || !user) return;

      const fileExt = file.name.split(".").pop();
      const fileName = `${user.id}.${fileExt}`;
      const filePath = `avatars/${fileName}`;

      const { error: uploadError } = await supabase.storage
        .from("profile-pictures")
        .upload(filePath, file, { upsert: true });

      if (uploadError) throw uploadError;

      const { data: publicUrlData } = supabase.storage
        .from("profile-pictures")
        .getPublicUrl(filePath);

      let url = publicUrlData.publicUrl;
      url += `?t=${Date.now()}`; 

      const { error: dbError } = await supabase.from("users").upsert({
        id: user.id,
        image: url,
        updated_at: new Date(),
      });

      if (dbError) throw dbError;

      setAvatarUrl(url);

      e.target.value = null;
    } catch (error) {
      console.error("Upload error:", error.message || error);
    } finally {
      setUploading(false);
    }
  };

  const saveName = async () => {
    if (!userName.trim() || !user) return;

    const { error } = await supabase.from("users").upsert({
      id: user.id,
      first_name: userName,
    });

    if (error) return console.error("Error updating name:", error.message);

    setIsEditingName(false);
  };

  return (
    <div className="w-full md:w-80 bg-gradient-to-br from-pink-600 via-violet-600 to-pink-700 shadow-lg p-6 md:p-8 flex flex-col items-center md:h-full">
      <label htmlFor="avatar-upload" className="cursor-pointer relative">
        {avatarUrl ? (
          <img
            src={avatarUrl}
            alt="Avatar"
            className="w-45 h-45 md:w-50 md:h-50 rounded-full object-cover shadow"
          />
        ) : (
          <div className="w-45 h-45 md:w-50 md:h-50 bg-gradient-to-br from-purple-400 to-blue-500 rounded-full 
                          flex items-center justify-center text-white text-4xl md:text-5xl font-bold">
            {userName ? userName.charAt(0).toUpperCase() : <Loader2 className="w-10 h-10 animate-spin text-black text-center"/>}
          </div>
        )}
        <div className="absolute bottom-1 right-2 text-black p-2 bg-gray-300 rounded-full">
         <Camera size={30} className="stroke-gray-300 fill-black"/> 
        </div>
      </label>

      <input
        id="avatar-upload"
        type="file"
        accept="image/*"
        onChange={uploadAvatar}
        className="hidden"
      />

      {uploading && <p className="text-xs text-gray-500 mt-2">Uploading...</p>}

      {/* Username Section */}
      <div className="text-center mt-4 w-full">
        {isEditingName ? (
          <div className="flex gap-2">
            <input
              type="text"
              value={userName}
              onChange={(e) => setUserName(e.target.value)}
              className="flex-1 px-4 py-2 border border-gray-300 rounded-lg"
            />
            <button
              onClick={saveName}
              className="bg-blue-500 text-white px-4 py-2 rounded-lg hover:bg-blue-600 transition"
            >
              Save
            </button>
          </div>
        ) : (
          <div className="flex flex-col items-center">
            <h2 className="text-xl md:text-2xl font-bold text-gray-800">
              {userName || <Loader2 className="w-10 h-10 animate-spin text-black text-center"/>}
            </h2>
            <button
              onClick={() => setIsEditingName(true)}
              className="text-pink-500 hover:text-pink-600 text-sm mt-1"
            >
              <SquarePen />
            </button>
          </div>
        )}
      </div>

      {/* Diary Count */}
      <div className="mt-6 w-full">
        <h3 className="flex text-center text-xl font-bold text-pink-800 mb-6 gap-2 md:text-left">
          <BookHeart size={35} className="fill-pink-800 text-white" />My Diary
        </h3>
        <div className="bg-purple-100 rounded-lg p-4 text-center">
          <p className="text-3xl font-bold text-pink-800">{entries.length}</p>
          <p className="text-sm text-gray-600">Total Entries</p>
        </div>
        
      </div>
      <NavLink to="/"> 
      <CircleChevronLeft size={45} className="fill-pink-800 text-white fixed bottom-4 left-4"/>
      </NavLink>
    </div>
  );
}
