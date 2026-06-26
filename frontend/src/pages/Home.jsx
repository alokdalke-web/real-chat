import React, { useState } from 'react';
import Sidebar from '../components/Sidebar';
import ChatArea from '../components/ChatArea';
import WelcomeArea from '../components/WelcomeArea';

const Home = () => {
  const [selectedUser, setSelectedUser] = useState(null);

  return (
    <div className="flex h-screen w-screen bg-slate-950 overflow-hidden">
      {/* Sidebar Panel */}
      <div className="w-full md:w-80 lg:w-96 shrink-0 border-r border-slate-800/80 bg-slate-900/40">
        <Sidebar selectedUser={selectedUser} setSelectedUser={setSelectedUser} />
      </div>

      {/* Main Chat Panel */}
      <div className="hidden md:flex flex-1 h-full min-w-0 bg-slate-900">
        {selectedUser ? (
          <ChatArea selectedUser={selectedUser} />
        ) : (
          <WelcomeArea />
        )}
      </div>

      {/* Mobile Modal Overlay for active conversation */}
      {selectedUser && (
        <div className="fixed inset-0 z-50 flex md:hidden h-full w-full bg-slate-900">
          <ChatArea selectedUser={selectedUser} onBack={() => setSelectedUser(null)} />
        </div>
      )}
    </div>
  );
};

export default Home;
