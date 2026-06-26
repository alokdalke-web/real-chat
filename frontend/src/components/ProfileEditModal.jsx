import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import api from '../utils/api';
import { X, Upload } from 'lucide-react';

const ProfileEditModal = ({ isOpen, onClose, onProfileUpdate }) => {
  const { authUser, setAuthUser } = useAuth();
  const [username, setUsername] = useState(authUser?.username || '');
  const [bio, setBio] = useState(authUser?.bio || '');
  const [profilePic, setProfilePic] = useState(authUser?.profilePic || '');
  const [previewPic, setPreviewPic] = useState(authUser?.profilePic || '');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const handleImageChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      if (file.size > 5 * 1024 * 1024) {
        setError('Image size must be less than 5MB');
        return;
      }

      const reader = new FileReader();
      reader.onloadend = () => {
        setPreviewPic(reader.result);
        setProfilePic(reader.result);
        setError('');
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setSuccess('');

    try {
      const response = await api.patch('/users/profile', {
        username: username.trim(),
        profilePic,
        bio: bio.trim(),
      });

      setAuthUser(response.data);
      setSuccess('Profile updated successfully!');
      setTimeout(() => {
        onClose();
        if (onProfileUpdate) onProfileUpdate();
      }, 1500);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to update profile');
    } finally {
      setLoading(false);
    }
  };

  const handleCancel = () => {
    setUsername(authUser?.username || '');
    setPreviewPic(authUser?.profilePic || '');
    setProfilePic(authUser?.profilePic || '');
    setError('');
    setSuccess('');
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-2xl bg-slate-900 p-6 shadow-2xl">
        <div className="mb-6 flex items-center justify-between">
          <h2 className="text-xl font-bold text-white">Edit Profile</h2>
          <button
            onClick={handleCancel}
            className="rounded-lg p-1 hover:bg-slate-800 transition"
          >
            <X className="h-6 w-6 text-slate-400" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Profile Picture Section */}
          <div className="flex flex-col items-center gap-4">
            <div className="relative h-24 w-24">
              <img
                src={previewPic || `https://avatar.iran.liara.run/username?username=${username}`}
                alt="Profile"
                className="h-24 w-24 rounded-full border-2 border-indigo-500 object-cover"
              />
              <label
                htmlFor="imageInput"
                className="absolute bottom-0 right-0 flex h-8 w-8 items-center justify-center rounded-full bg-indigo-600 cursor-pointer hover:bg-indigo-700 transition"
              >
                <Upload className="h-4 w-4 text-white" />
                <input
                  id="imageInput"
                  type="file"
                  accept="image/*"
                  onChange={handleImageChange}
                  className="hidden"
                />
              </label>
            </div>
            <p className="text-xs text-slate-400">Max 5MB</p>
          </div>

          {/* Username Input */}
          <div>
            <label className="block text-sm font-semibold text-slate-300 mb-2">
              Username
            </label>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Enter your username"
              className="w-full rounded-lg border border-slate-700 bg-slate-950/40 px-4 py-2.5 text-white placeholder-slate-500 outline-hidden transition focus:border-indigo-500 focus:bg-slate-950/80 focus:ring-1 focus:ring-indigo-500"
              minLength={2}
              maxLength={50}
              required
            />
          </div>

          {/* Bio Input */}
          <div>
            <label className="block text-sm font-semibold text-slate-300 mb-2">
              Bio
            </label>
            <textarea
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Tell everyone a little about yourself"
              className="w-full rounded-lg border border-slate-700 bg-slate-950/40 px-4 py-2.5 text-white placeholder-slate-500 outline-hidden transition focus:border-indigo-500 focus:bg-slate-950/80 focus:ring-1 focus:ring-indigo-500 min-h-[80px] resize-none"
              maxLength={100}
            />
          </div>

          {/* Email Display (Read-only) */}
          <div>
            <label className="block text-sm font-semibold text-slate-300 mb-2">
              Email
            </label>
            <input
              type="email"
              value={authUser?.email || ''}
              disabled
              className="w-full rounded-lg border border-slate-700 bg-slate-950/40 px-4 py-2.5 text-slate-500 cursor-not-allowed"
            />
            <p className="mt-1 text-xs text-slate-500">Email cannot be changed</p>
          </div>

          {/* Error Message */}
          {error && (
            <div className="rounded-lg bg-red-500/10 border border-red-500/20 p-3">
              <p className="text-sm text-red-400">{error}</p>
            </div>
          )}

          {/* Success Message */}
          {success && (
            <div className="rounded-lg bg-emerald-500/10 border border-emerald-500/20 p-3">
              <p className="text-sm text-emerald-400">{success}</p>
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex gap-3 pt-4">
            <button
              type="button"
              onClick={handleCancel}
              className="flex-1 rounded-lg border border-slate-700 bg-slate-800/50 px-4 py-2.5 font-semibold text-slate-300 hover:bg-slate-800 transition"
              disabled={loading}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="flex-1 rounded-lg bg-indigo-600 px-4 py-2.5 font-semibold text-white hover:bg-indigo-700 transition disabled:opacity-50 disabled:cursor-not-allowed"
              disabled={loading}
            >
              {loading ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default ProfileEditModal;
