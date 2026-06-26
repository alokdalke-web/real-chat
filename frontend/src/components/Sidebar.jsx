import  { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import api from '../utils/api';
import { Search, LogOut, User, Loader2, Pin, Archive, Bell,  MessageCircle } from 'lucide-react';
import ProfileEditModal from './ProfileEditModal';

const Sidebar = ({ selectedUser, setSelectedUser }) => {
  const [users, setUsers] = useState([]);
  const [conversations, setConversations] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [showArchived, setShowArchived] = useState(false);
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);

  const { authUser, logout } = useAuth();
  const { onlineUsers, notifications } = useSocket();

  const fetchConversations = async () => {
    setLoading(true);
    try {
      const response = await api.get('/chats');
      setConversations(response.data || []);
    } catch (error) {
      console.error('Error fetching conversations:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchUsers = async () => {
    setLoading(true);
    try {
      const response = await api.get(`/users?search=${encodeURIComponent(search)}`);
      setUsers(response.data);
    } catch (error) {
      console.error('Error fetching sidebar users:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (search.trim()) {
      fetchUsers();
    } else {
      fetchConversations();
    }
  }, [search, showArchived]);

  const updateConversation = async (conversationId, action) => {
    try {
      const endpoint = action === 'pin' ? `/chats/${conversationId}/pin` : `/chats/${conversationId}/archive`;
      await api.patch(endpoint);
      fetchConversations();
    } catch (error) {
      console.error(`Error ${action}ing conversation:`, error);
    }
  };

  const filteredConversations = conversations.filter((conversation) => {
    return showArchived ? conversation.isArchived : !conversation.isArchived;
  });

  const pinnedConversations = filteredConversations.filter((conversation) => conversation.isPinned);
  const recentConversations = filteredConversations.filter((conversation) => !conversation.isPinned);

  const renderConversationItem = (conversation) => {
    const otherUser = conversation.otherUser;
    const isOnline = onlineUsers.includes(otherUser?._id);
    const isSelected = selectedUser?._id === otherUser?._id;

    return (
      <div
        key={conversation._id}
        onClick={() => setSelectedUser(otherUser)}
        className={`flex w-full items-center gap-3 rounded-xl p-3 text-left transition duration-200 cursor-pointer ${isSelected ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-500/20' : 'hover:bg-slate-800/50 text-slate-300'
          }`}
      >
        <div className="relative shrink-0">
          <img
            src={otherUser?.profilePic || `https://avatar.iran.liara.run/username?username=${otherUser?.username}`}
            alt={otherUser?.username}
            className={`h-11 w-11 rounded-full border bg-slate-800 object-cover ${isSelected ? 'border-indigo-300' : 'border-slate-800'
              }`}
          />
          {isOnline && (
            <span className="absolute bottom-0 right-0 h-3.5 w-3.5 rounded-full bg-emerald-500 border-2 border-slate-900"></span>
          )}
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <p className={`text-sm font-semibold truncate ${isSelected ? 'text-white' : 'text-slate-200'}`}>
              {otherUser?.username}
            </p>
            {conversation.unreadCount > 0 && (
              <span className="rounded-full bg-emerald-500 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.26em] text-slate-950">
                {conversation.unreadCount}
              </span>
            )}
          </div>
          <p className={`text-xs truncate ${isSelected ? 'text-indigo-200' : 'text-slate-400'}`}>
            {conversation.lastMessage?.messageText || 'No messages yet'}
          </p>
        </div>

        <div className="flex flex-col items-end gap-1">
          <button
            onClick={(event) => {
              event.stopPropagation();
              updateConversation(conversation._id, 'pin');
            }}
            className="rounded-full p-2 text-slate-400 hover:text-indigo-300"
            title={conversation.isPinned ? 'Unpin' : 'Pin'}
          >
            <Pin className="h-4 w-4" />
          </button>
          <button
            onClick={(event) => {
              event.stopPropagation();
              updateConversation(conversation._id, 'archive');
            }}
            className="rounded-full p-2 text-slate-400 hover:text-indigo-300"
            title={conversation.isArchived ? 'Restore chat' : 'Archive chat'}
          >
            <Archive className="h-4 w-4" />
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="flex h-full flex-col bg-slate-900/60 text-white backdrop-blur-xl">
      <div className="flex items-center justify-between border-b border-slate-800/80 p-4 gap-3">
        <button
          onClick={() => setIsProfileModalOpen(true)}
          className="flex items-center gap-3 flex-1 rounded-lg hover:bg-slate-800/50 transition p-2"
          title="Edit profile"
        >
          <div className="relative">
            <img
              src={authUser?.profilePic || `https://avatar.iran.liara.run/username?username=${authUser?.username}`}
              alt="Profile"
              className="h-10 w-10 rounded-full border border-slate-700 bg-slate-800 object-cover"
            />
            <span className="absolute bottom-0 right-0 h-3 w-3 rounded-full bg-emerald-500 border-2 border-slate-900"></span>
          </div>
          <div>
            <h2 className="text-sm font-semibold tracking-wide truncate max-w-35">
              {authUser?.username}
            </h2>
            <p className="text-xs text-slate-400 truncate max-w-35">{authUser?.email}</p>
          </div>
        </button>

        <div className="flex items-center gap-2">
          <button
            title={notifications.length ? `${notifications.length} unread notifications` : 'Notifications'}
            className="relative flex h-9 w-9 items-center justify-center rounded-xl bg-slate-800/60 hover:bg-slate-700 text-slate-300 border border-slate-700/60 transition duration-200"
          >
            <Bell className="h-4 w-4" />
            {notifications.length > 0 && (
              <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1.5 text-[10px] font-semibold text-white">
                {notifications.length}
              </span>
            )}
          </button>
          <button
            onClick={logout}
            title="Sign Out"
            className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-800/60 hover:bg-rose-500/10 hover:text-rose-400 border border-slate-700/60 hover:border-rose-500/20 transition duration-200 cursor-pointer"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="p-4">
        <div className="relative">
          <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-slate-500">
            <Search className="h-4 w-4" />
          </span>
          <input
            type="text"
            placeholder="Search conversations..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full rounded-xl border border-slate-800 bg-slate-950/40 py-2.5 pl-10 pr-4 text-sm placeholder-slate-500 outline-hidden transition duration-200 focus:border-indigo-500 focus:bg-slate-950/80 focus:ring-1 focus:ring-indigo-500"
          />
        </div>
      </div>

      <div className="flex items-center justify-between gap-2 border-t border-slate-800/80 px-4 py-3 text-xs uppercase tracking-[0.3em] text-slate-500">
        <span>{showArchived ? 'Archived Chats' : 'Recent Chats'}</span>
        <button
          onClick={() => setShowArchived((prev) => !prev)}
          className="rounded-full bg-slate-800/70 px-3 py-1 text-slate-300 transition hover:bg-slate-700"
        >
          {showArchived ? 'Show Active' : 'Show Archived'}
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-2 pb-4">
        {loading ? (
          <div className="flex flex-col items-center justify-center py-10 text-slate-500">
            <Loader2 className="h-6 w-6 animate-spin text-indigo-500" />
            <span className="mt-2 text-xs">Loading chats...</span>
          </div>
        ) : search.trim() ? (
          users.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-10 text-center text-slate-500">
              <User className="h-8 w-8 opacity-40 mb-2" />
              <span className="text-sm">No contacts found</span>
            </div>
          ) : (
            <div className="space-y-1">
              {users.map((user) => {
                const isOnline = onlineUsers.includes(user._id);
                const isSelected = selectedUser?._id === user._id;

                return (
                  <button
                    key={user._id}
                    onClick={() => setSelectedUser(user)}
                    className={`flex w-full items-center gap-3 rounded-xl p-3 text-left transition duration-200 cursor-pointer ${isSelected
                      ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-500/20'
                      : 'hover:bg-slate-800/50 text-slate-300'
                      }`}
                  >
                    <div className="relative shrink-0">
                      <img
                        src={user.profilePic || `https://avatar.iran.liara.run/username?username=${user.username}`}
                        alt={user.username}
                        className={`h-11 w-11 rounded-full border bg-slate-800 object-cover ${isSelected ? 'border-indigo-300' : 'border-slate-800'
                          }`}
                      />
                      {isOnline && (
                        <span className="absolute bottom-0 right-0 h-3.5 w-3.5 rounded-full bg-emerald-500 border-2 border-slate-900"></span>
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className={`text-sm font-semibold truncate ${isSelected ? 'text-white' : 'text-slate-200'}`}>
                        {user.username}
                      </p>
                      <p className={`text-xs truncate ${isSelected ? 'text-indigo-200' : 'text-slate-400'}`}>
                        Click to send a message
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          )
        ) : conversations.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-10 text-center text-slate-500">
            <MessageCircle className="h-8 w-8 opacity-40 mb-2" />
            <span className="text-sm">No conversations yet</span>
          </div>
        ) : (
          <div className="space-y-2">
            {pinnedConversations.length > 0 && (
              <div className="space-y-1">
                <div className="px-2 text-[10px] uppercase tracking-[0.3em] text-slate-500">Pinned</div>
                {pinnedConversations.map(renderConversationItem)}
              </div>
            )}
            <div className="space-y-1">
              {recentConversations.map(renderConversationItem)}
            </div>
          </div>
        )}
      </div>

      <ProfileEditModal
        isOpen={isProfileModalOpen}
        onClose={() => setIsProfileModalOpen(false)}
        onProfileUpdate={() => fetchConversations()}
      />
    </div>
  );
};

export default Sidebar;
