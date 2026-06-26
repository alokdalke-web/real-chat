import React from 'react';
import { X, User as UserIcon } from 'lucide-react';

const UserProfileModal = ({ isOpen, onClose, user }) => {
  if (!isOpen || !user) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
      <div className="w-full max-w-sm rounded-2xl bg-slate-900 shadow-2xl overflow-hidden border border-slate-700/50">
        {/* Header section with cover/color */}
        <div className="relative h-32 bg-gradient-to-r from-indigo-600 to-purple-600">
          <button
            onClick={onClose}
            className="absolute top-4 right-4 rounded-full bg-black/20 p-2 text-white hover:bg-black/40 transition backdrop-blur-md"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Profile Info */}
        <div className="relative px-6 pb-8 text-center -mt-16">
          <img
            src={user.profilePic || `https://avatar.iran.liara.run/username?username=${user.username}`}
            alt={user.username}
            className="h-32 w-32 rounded-full border-4 border-slate-900 object-cover mx-auto bg-slate-800"
          />
          
          <h2 className="mt-4 text-2xl font-bold text-white tracking-wide">
            {user.username}
          </h2>
          
          {user.email && (
            <p className="mt-1 text-sm text-slate-400">
              {user.email}
            </p>
          )}

          <div className="mt-6 rounded-xl bg-slate-800/50 p-4 border border-slate-700/50 text-left">
            <h3 className="text-xs font-semibold text-indigo-400 uppercase tracking-wider mb-2 flex items-center gap-2">
              <UserIcon className="h-4 w-4" /> About
            </h3>
            <p className="text-slate-300 text-sm leading-relaxed">
              {user.bio || 'Hey there! I am using RealtimeChat.'}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default UserProfileModal;
