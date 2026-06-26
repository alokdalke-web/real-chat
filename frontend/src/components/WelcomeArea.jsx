import React from 'react';
import { MessageSquare, ShieldCheck, Zap } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const WelcomeArea = () => {
  const { authUser } = useAuth();

  return (
    <div className="flex h-full w-full flex-col items-center justify-center bg-slate-900 px-6 text-center">
      {/* Icon Graphic */}
      <div className="relative mb-6 flex h-24 w-24 items-center justify-center rounded-3xl bg-indigo-600/10 text-indigo-500 shadow-inner">
        <MessageSquare className="h-12 w-12 animate-pulse" />
        <span className="absolute -top-1 -right-1 flex h-4 w-4">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75"></span>
          <span className="relative inline-flex h-4 w-4 rounded-full bg-emerald-500"></span>
        </span>
      </div>

      {/* Greeting */}
      <h2 className="text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
        Welcome, <span className="bg-gradient-to-r from-indigo-400 to-blue-400 bg-clip-text text-transparent">{authUser?.username}</span>!
      </h2>
      <p className="mt-3 max-w-md text-base text-slate-400">
        Select a conversation from the sidebar or search for friends to start chatting in real time.
      </p>

      {/* Feature Badges */}
      <div className="mt-10 grid grid-cols-2 gap-4 max-w-lg">
        <div className="flex flex-col items-center rounded-2xl border border-slate-800 bg-slate-950/40 p-4">
          <Zap className="mb-2 h-6 w-6 text-indigo-400" />
          <h3 className="text-sm font-semibold text-white">Real-Time Delivery</h3>
          <p className="mt-1 text-xs text-slate-500">Powered by Socket.IO for instant delivery</p>
        </div>
        <div className="flex flex-col items-center rounded-2xl border border-slate-800 bg-slate-950/40 p-4">
          <ShieldCheck className="mb-2 h-6 w-6 text-indigo-400" />
          <h3 className="text-sm font-semibold text-white">Secure Chats</h3>
          <p className="mt-1 text-xs text-slate-500">Protected using secure JWT authentication</p>
        </div>
      </div>
    </div>
  );
};

export default WelcomeArea;
