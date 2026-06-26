import { useState, useEffect, useRef } from 'react';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import { useCall } from '../context/CallContext';
import api from '../utils/api';
import {
  Send, ArrowLeft, Loader2, Smile, Phone, Video,
  Edit3, Trash2, CheckCircle2, Paperclip, X, Download,
  FileText, Film, Music, Archive, File as FileIconLucide, Mic,
} from 'lucide-react';

const REACTIONS = ['👍', '❤️', '😂', '😮', '😢', '👎'];
const MAX_FILE_SIZE = 25 * 1024 * 1024; // 25 MB

// ── Helpers ──────────────────────────────────────────────────────
const isImage = (mimeType) => mimeType?.startsWith('image/');
const isVideo = (mimeType) => mimeType?.startsWith('video/');
const isAudio = (mimeType) => mimeType?.startsWith('audio/');

const FileIcon = ({ mimeType, className = 'h-5 w-5' }) => {
  if (isVideo(mimeType)) return <Film className={className} />;
  if (isAudio(mimeType)) return <Music className={className} />;
  if (mimeType?.includes('zip') || mimeType?.includes('rar') || mimeType?.includes('tar'))
    return <Archive className={className} />;
  if (mimeType?.includes('pdf') || mimeType?.includes('document') || mimeType?.includes('text'))
    return <FileText className={className} />;
  return <FileIconLucide className={className} />;
};

const formatFileSize = (bytes) => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

// ── Attachment bubble (inside message) ───────────────────────────
const AttachmentBubble = ({ attachment, isMe }) => {
  const handleDownload = () => {
    const a = document.createElement('a');
    a.href = attachment.url;
    a.download = attachment.fileName;
    a.click();
  };

  if (isImage(attachment.mimeType)) {
    return (
      <div className="mt-1 max-w-xs overflow-hidden rounded-xl">
        <img
          src={attachment.url}
          alt={attachment.fileName}
          className="w-full cursor-pointer rounded-xl object-cover"
          onClick={handleDownload}
          title="Click to download"
        />
        <div className={`mt-1 flex items-center justify-between text-[10px] ${isMe ? 'text-indigo-200' : 'text-slate-400'}`}>
          <span className="truncate max-w-[160px]">{attachment.fileName}</span>
          <button onClick={handleDownload} className="ml-2 flex items-center gap-1 hover:opacity-80">
            <Download className="h-3 w-3" />
          </button>
        </div>
      </div>
    );
  }

  if (isVideo(attachment.mimeType)) {
    return (
      <div className="mt-1 max-w-xs overflow-hidden rounded-xl">
        <video src={attachment.url} controls className="w-full rounded-xl" />
        <div className={`mt-1 text-[10px] ${isMe ? 'text-indigo-200' : 'text-slate-400'}`}>
          {attachment.fileName} · {formatFileSize(attachment.size)}
        </div>
      </div>
    );
  }

  if (isAudio(attachment.mimeType)) {
    return (
      <div className="mt-1 max-w-xs">
        <audio src={attachment.url} controls className="w-full" />
        <div className={`mt-1 text-[10px] ${isMe ? 'text-indigo-200' : 'text-slate-400'}`}>
          {attachment.fileName} · {formatFileSize(attachment.size)}
        </div>
      </div>
    );
  }

  return (
    <button
      onClick={handleDownload}
      className={`mt-1 flex items-center gap-3 rounded-xl border px-3 py-2.5 transition hover:opacity-80 ${
        isMe
          ? 'border-indigo-400/30 bg-indigo-700/40 text-indigo-100'
          : 'border-slate-700 bg-slate-700/60 text-slate-200'
      }`}
    >
      <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${isMe ? 'bg-indigo-500/30' : 'bg-slate-600'}`}>
        <FileIcon mimeType={attachment.mimeType} />
      </div>
      <div className="flex flex-col items-start text-left">
        <span className="max-w-[160px] truncate text-xs font-medium">{attachment.fileName}</span>
        <span className={`text-[10px] ${isMe ? 'text-indigo-300' : 'text-slate-400'}`}>{formatFileSize(attachment.size)}</span>
      </div>
      <Download className="ml-1 h-4 w-4 shrink-0 opacity-70" />
    </button>
  );
};

// ── Call Log bubble ───────────────────────────────────────────────
const CallLogBubble = ({ log, authUserId }) => {
  const isMine = log.initiatedBy === authUserId;
  const isVid = log.callType === 'video';
  const formatDuration = (secs) => {
    if (!secs || secs === 0) return null;
    const m = Math.floor(secs / 60), s = secs % 60;
    return m > 0 ? `${m}m ${s}s` : `${s}s`;
  };
  const timeLabel = new Date(log.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const duration = formatDuration(log.duration);
  const Icon = isVid ? Video : Phone;
  return (
    <div className="flex justify-center my-2">
      <div className="flex items-center gap-2 rounded-full bg-slate-800/70 border border-slate-700/50 px-4 py-2 text-xs text-slate-400">
        <Icon className={`h-3.5 w-3.5 ${isMine ? 'text-indigo-400' : 'text-emerald-400'}`} />
        <span className="font-medium text-slate-300">
          {isMine ? 'Outgoing' : 'Incoming'} {isVid ? 'Video' : 'Voice'} Call
        </span>
        {duration ? <span className="text-slate-500">· {duration}</span> : <span className="text-rose-400/80">· Not answered</span>}
        <span className="text-slate-600">· {timeLabel}</span>
      </div>
    </div>
  );
};

// ── File preview chip before sending ─────────────────────────────
const FilePreviewChip = ({ file, onRemove }) => (
  <div className="flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-xs text-slate-300">
    {isImage(file.type)
      ? <img src={URL.createObjectURL(file)} alt="" className="h-8 w-8 rounded-lg object-cover" />
      : <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-700"><FileIcon mimeType={file.type} className="h-4 w-4" /></div>
    }
    <div className="flex flex-col">
      <span className="max-w-[150px] truncate font-medium">{file.name}</span>
      <span className="text-slate-500">{formatFileSize(file.size)}</span>
    </div>
    <button onClick={onRemove} className="ml-1 rounded-full p-0.5 hover:bg-slate-700">
      <X className="h-3.5 w-3.5" />
    </button>
  </div>
);

// ── Main ChatArea ─────────────────────────────────────────────────
import UserProfileModal from './UserProfileModal';

const ChatArea = ({ selectedUser, onBack }) => {
  const [messages, setMessages] = useState([]);
  const [callLogs, setCallLogs] = useState([]);
  const [inputText, setInputText] = useState('');
  const [pendingFile, setPendingFile] = useState(null);
  const [fileError, setFileError] = useState('');
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [editingMessageId, setEditingMessageId] = useState(null);
  const [editText, setEditText] = useState('');
  const [notification, setNotification] = useState(null);
  const [isTyping, setIsTyping] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [recordingDuration, setRecordingDuration] = useState(0);
  const [isOtherUserRecording, setIsOtherUserRecording] = useState(false);
  const [isProfileOpen, setIsProfileOpen] = useState(false);

  const { authUser } = useAuth();
  const { socket, onlineUsers } = useSocket();
  const { startCall } = useCall();
  const messagesEndRef = useRef(null);
  const fileInputRef = useRef(null);
  const typingTimeoutRef = useRef(null);
  const mediaRecorderRef = useRef(null);
  const audioChunksRef = useRef([]);
  const recordingTimerRef = useRef(null);

  const isOnline = onlineUsers.includes(selectedUser._id);

  const fetchMessages = async () => {
    setLoading(true);
    try {
      const response = await api.get(`/messages/${selectedUser._id}`);
      setMessages(response.data);
    } catch (error) {
      console.error('Error fetching messages:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!selectedUser) return;
    fetchMessages();
    setCallLogs([]);
    setPendingFile(null);
    setFileError('');
  }, [selectedUser._id]);

  useEffect(() => {
    if (!socket) return;
    const handleNewMessage = (newMessage) => {
      if (newMessage.senderId === selectedUser._id) {
        setMessages((prev) => [...prev, newMessage]);
        api.post('/messages/mark-read', { messageIds: [newMessage._id] }).catch(console.error);
      } else {
        setNotification('New message received');
      }
    };
    const handleMessageUpdated = (updated) =>
      setMessages((prev) => prev.map((m) => (m._id === updated._id ? updated : m)));
    const handleMessageDeleted = ({ messageId }) =>
      setMessages((prev) => prev.map((m) => m._id === messageId ? { ...m, deleted: true, deletedAt: new Date().toISOString() } : m));
    const handleMessageReaction = ({ messageId, reactions }) =>
      setMessages((prev) => prev.map((m) => m._id === messageId ? { ...m, reactions } : m));
    const handleMessageRead = ({ messageIds }) =>
      setMessages((prev) => prev.map((m) => messageIds.includes(m._id) ? { ...m, status: 'read' } : m));
    const handleCallLog = (log) => {
      const otherUserId = log.from === authUser._id ? log.to : log.from;
      if (otherUserId === selectedUser._id || log.from === selectedUser._id)
        setCallLogs((prev) => [...prev, { ...log, id: Date.now() }]);
    };
    const handleTyping = ({ from }) => {
      if (from === selectedUser._id) setIsTyping(true);
    };
    const handleStopTyping = ({ from }) => {
      if (from === selectedUser._id) setIsTyping(false);
    };
    const handleRecordingAudio = ({ from }) => {
      if (from === selectedUser._id) setIsOtherUserRecording(true);
    };
    const handleStoppedRecordingAudio = ({ from }) => {
      if (from === selectedUser._id) setIsOtherUserRecording(false);
    };

    socket.on('newMessage', handleNewMessage);
    socket.on('messageUpdated', handleMessageUpdated);
    socket.on('messageDeleted', handleMessageDeleted);
    socket.on('messageReaction', handleMessageReaction);
    socket.on('messageRead', handleMessageRead);
    socket.on('incomingCallLog', handleCallLog);
    socket.on('userTyping', handleTyping);
    socket.on('userStoppedTyping', handleStopTyping);
    socket.on('userRecordingAudio', handleRecordingAudio);
    socket.on('userStoppedRecordingAudio', handleStoppedRecordingAudio);
    return () => {
      socket.off('newMessage', handleNewMessage);
      socket.off('messageUpdated', handleMessageUpdated);
      socket.off('messageDeleted', handleMessageDeleted);
      socket.off('messageReaction', handleMessageReaction);
      socket.off('messageRead', handleMessageRead);
      socket.off('incomingCallLog', handleCallLog);
      socket.off('userTyping', handleTyping);
      socket.off('userStoppedTyping', handleStopTyping);
      socket.off('userRecordingAudio', handleRecordingAudio);
      socket.off('userStoppedRecordingAudio', handleStoppedRecordingAudio);
    };
  }, [socket, selectedUser._id]);

  useEffect(() => {
    return () => {
      if (recordingTimerRef.current) clearInterval(recordingTimerRef.current);
    };
  }, []);

  useEffect(() => { messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages, callLogs, loading]);
  useEffect(() => {
    if (!notification) return;
    const t = setTimeout(() => setNotification(null), 3000);
    return () => clearTimeout(t);
  }, [notification]);

  const handleFileSelect = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';
    if (file.size > MAX_FILE_SIZE) {
      setFileError(`File too large. Max 25 MB (this file is ${formatFileSize(file.size)})`);
      return;
    }
    setFileError('');
    setPendingFile(file);
  };

  const readFileAsDataURL = (file) =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });

  const handleSendMessage = async (e) => {
    e.preventDefault();
    if ((!inputText.trim() && !pendingFile) || sending) return;
    setSending(true);
    try {
      let attachment = undefined;
      if (pendingFile) {
        const dataUrl = await readFileAsDataURL(pendingFile);
        attachment = {
          fileName: pendingFile.name,
          mimeType: pendingFile.type || 'application/octet-stream',
          size: pendingFile.size,
          url: dataUrl,
        };
      }
      const payload = {};
      if (inputText.trim()) payload.messageText = inputText.trim();
      if (attachment) payload.attachment = attachment;

      const response = await api.post(`/messages/send/${selectedUser._id}`, payload);
      setMessages((prev) => [...prev, response.data]);
      setInputText('');
      setPendingFile(null);
      if (socket) socket.emit('stopTyping', { to: selectedUser._id });
    } catch (error) {
      console.error('Failed to send message:', error);
      setNotification('Failed to send. Please try again.');
    } finally {
      setSending(false);
    }
  };

  const handleInputChange = (e) => {
    setInputText(e.target.value);
    if (socket) {
      socket.emit('typing', { to: selectedUser._id });
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
      typingTimeoutRef.current = setTimeout(() => {
        socket.emit('stopTyping', { to: selectedUser._id });
      }, 2000);
    }
  };

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;
      audioChunksRef.current = [];

      mediaRecorder.ondataavailable = (e) => {
        if (e.data.size > 0) audioChunksRef.current.push(e.data);
      };

      mediaRecorder.onstop = () => {
        const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        const file = new File([audioBlob], `Voice_Note_${Date.now()}.webm`, { type: 'audio/webm' });
        setPendingFile(file);
        stream.getTracks().forEach(track => track.stop());
      };

      mediaRecorder.start();
      setIsRecording(true);
      setRecordingDuration(0);
      recordingTimerRef.current = setInterval(() => {
        setRecordingDuration(prev => prev + 1);
      }, 1000);

      if (socket) socket.emit('recordingAudio', { to: selectedUser._id });
    } catch (err) {
      console.error("Failed to start recording", err);
      setNotification("Microphone access denied or error occurred.");
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
      clearInterval(recordingTimerRef.current);
      if (socket) socket.emit('stopRecordingAudio', { to: selectedUser._id });
    }
  };

  const cancelRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.onstop = () => {
        mediaRecorderRef.current.stream.getTracks().forEach(track => track.stop());
      };
      mediaRecorderRef.current.stop();
      setIsRecording(false);
      clearInterval(recordingTimerRef.current);
      if (socket) socket.emit('stopRecordingAudio', { to: selectedUser._id });
    }
  };

  const formatDuration = (seconds) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

  const startEditingMessage = (message) => { setEditingMessageId(message._id); setEditText(message.messageText); };
  const handleSaveEdit = async () => {
    if (!editText.trim()) return;
    try {
      const response = await api.patch(`/messages/edit/${editingMessageId}`, { messageText: editText.trim() });
      setMessages((prev) => prev.map((m) => m._id === response.data._id ? response.data : m));
      setEditingMessageId(null); setEditText('');
    } catch (error) { console.error('Failed to edit message:', error); }
  };
  const handleDeleteMessage = async (messageId) => {
    try {
      const response = await api.delete(`/messages/${messageId}`);
      setMessages((prev) => prev.map((m) => m._id === response.data._id ? response.data : m));
    } catch (error) { console.error('Failed to delete message:', error); }
  };
  const handleUndoMessage = async (messageId) => {
    try {
      const response = await api.post(`/messages/${messageId}/undo`);
      setMessages((prev) => prev.map((m) => m._id === response.data._id ? response.data : m));
    } catch (error) { console.error('Failed to undo message:', error); }
  };
  const handleReact = async (messageId, reaction) => {
    try {
      const response = await api.post(`/messages/${messageId}/reaction`, { reaction });
      setMessages((prev) => prev.map((m) => m._id === response.data.messageId ? { ...m, reactions: response.data.reactions } : m));
    } catch (error) { console.error('Failed to react:', error); }
  };

  const renderReactions = (reactions) => {
    if (!reactions?.length) return null;
    const grouped = reactions.reduce((acc, r) => { acc[r.reaction] = (acc[r.reaction] || 0) + 1; return acc; }, {});
    return (
      <div className="mt-2 flex flex-wrap gap-2">
        {Object.entries(grouped).map(([reaction, count]) => (
          <div key={reaction} className="flex items-center gap-1 rounded-full bg-slate-800/80 px-2 py-1 text-xs text-slate-200">
            <span>{reaction}</span><span>{count}</span>
          </div>
        ))}
      </div>
    );
  };

  const renderStatus = (message) => {
    if (message.deleted) return <span className="text-[10px] text-slate-500">Deleted</span>;
    if (message.senderId !== authUser._id) return null;
    if (message.status === 'read') return <span className="text-[10px] text-emerald-300 flex items-center gap-1"><CheckCircle2 className="h-3.5 w-3.5" /> Read</span>;
    if (message.status === 'delivered') return <span className="text-[10px] text-slate-400">Delivered</span>;
    return <span className="text-[10px] text-slate-500">Sent</span>;
  };

  const timeline = [
    ...messages.map((m) => ({ ...m, _kind: 'message', _sortKey: new Date(m.createdAt).getTime() })),
    ...callLogs.map((l) => ({ ...l, _kind: 'callLog', _sortKey: new Date(l.timestamp).getTime() })),
  ].sort((a, b) => a._sortKey - b._sortKey);

  const canSend = (inputText.trim() || pendingFile) && !sending && !loading;

  return (
    <div className="flex h-full w-full flex-col bg-slate-900">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-slate-800/80 bg-slate-900/60 p-4 backdrop-blur-xl">
          <div className="flex items-center gap-3 cursor-pointer hover:bg-slate-800/50 p-1.5 -ml-1.5 rounded-xl transition" onClick={() => setIsProfileOpen(true)}>
          {onBack && (
            <button onClick={(e) => { e.stopPropagation(); onBack(); }} className="mr-1 flex h-8 w-8 items-center justify-center rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white transition duration-200">
              <ArrowLeft className="h-5 w-5" />
            </button>
          )}
          <div className="relative">
            <img
              src={selectedUser.profilePic || `https://avatar.iran.liara.run/username?username=${selectedUser.username}`}
              alt={selectedUser.username}
              className="h-10 w-10 rounded-full border border-slate-700 bg-slate-800 object-cover"
            />
            {isOnline && <span className="absolute bottom-0 right-0 h-3 w-3 rounded-full bg-emerald-500 border-2 border-slate-900"></span>}
          </div>
          <div>
            <h2 className="text-sm font-semibold tracking-wide text-white">{selectedUser.username}</h2>
            <p className="text-xs text-slate-400">{isOnline ? <span className="text-emerald-400 font-medium">Online</span> : 'Offline'}</p>
          </div>
        </div>
        {isOnline && (
          <div className="flex items-center gap-2">
            <button onClick={() => startCall(selectedUser, 'audio')} className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-800/80 hover:bg-indigo-500/10 hover:text-indigo-400 border border-slate-700/60 transition duration-200 cursor-pointer" title="Voice Call">
              <Phone className="h-5 w-5" />
            </button>
            <button onClick={() => startCall(selectedUser, 'video')} className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-800/80 hover:bg-emerald-500/10 hover:text-emerald-400 border border-slate-700/60 transition duration-200 cursor-pointer" title="Video Call">
              <Video className="h-5 w-5" />
            </button>
          </div>
        )}
      </div>

      {/* Timeline */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {loading ? (
          <div className="flex h-full flex-col items-center justify-center text-slate-500">
            <Loader2 className="h-8 w-8 animate-spin text-indigo-500" />
            <span className="mt-2 text-sm font-medium">Loading conversation...</span>
          </div>
        ) : timeline.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center text-center text-slate-500">
            <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-slate-800 text-slate-400">
              <Smile className="h-6 w-6" />
            </div>
            <p className="text-sm font-semibold text-slate-400">Say hello to {selectedUser.username}!</p>
            <p className="mt-1 text-xs text-slate-500">Send a message or share a file to start the conversation.</p>
          </div>
        ) : (
          timeline.map((item) => {
            if (item._kind === 'callLog')
              return <CallLogBubble key={`log-${item.id}`} log={item} authUserId={authUser._id} />;

            const message = item;
            const isMe = message.senderId === authUser._id;
            const messageTime = new Date(message.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
            const isEditing = editingMessageId === message._id;
            const canUndo = isMe && message.deleted;

            return (
              <div key={message._id} className={`flex items-end gap-2.5 ${isMe ? 'justify-end' : 'justify-start'}`}>
                {!isMe && (
                  <img src={selectedUser.profilePic || `https://avatar.iran.liara.run/username?username=${selectedUser.username}`} alt="avatar" className="h-7 w-7 rounded-full bg-slate-800 object-cover" />
                )}
                <div className="group relative flex flex-col max-w-[70%] md:max-w-[60%]">
                  <div className={`relative rounded-2xl px-4 py-2.5 text-sm leading-relaxed shadow-sm ${isMe ? 'bg-indigo-600 text-white rounded-br-none' : 'bg-slate-800 text-slate-100 rounded-bl-none'}`}>
                    {isEditing ? (
                      <textarea value={editText} onChange={(e) => setEditText(e.target.value)} className="min-h-20 w-full resize-none rounded-xl border border-slate-700 bg-slate-950/90 p-3 text-sm text-white outline-none" />
                    ) : message.deleted ? (
                      <span className="italic text-slate-400">This message was deleted</span>
                    ) : (
                      <>
                        {message.messageText && (
                          <span>{message.messageText}{message.edited && <span className="ml-2 text-[10px] text-slate-300">(edited)</span>}</span>
                        )}
                        {message.attachment && <AttachmentBubble attachment={message.attachment} isMe={isMe} />}
                      </>
                    )}

                    {isEditing && (
                      <div className="mt-3 flex items-center gap-2">
                        <button onClick={handleSaveEdit} className="rounded-full bg-emerald-500 px-3 py-1 text-xs font-semibold text-slate-950 transition hover:bg-emerald-400">Save</button>
                        <button onClick={() => setEditingMessageId(null)} className="rounded-full bg-slate-700 px-3 py-1 text-xs font-semibold text-slate-200 transition hover:bg-slate-600">Cancel</button>
                      </div>
                    )}

                    {!isEditing && isMe && !message.deleted && (
                      <div className="absolute right-2 top-2 hidden items-center gap-2 rounded-full bg-slate-950/90 px-2 py-1 text-slate-300 shadow-lg group-hover:flex">
                        {message.messageText && !message.attachment && (
                          <button onClick={() => startEditingMessage(message)} title="Edit" className="rounded-full p-1 hover:bg-slate-800"><Edit3 className="h-4 w-4" /></button>
                        )}
                        <button onClick={() => handleDeleteMessage(message._id)} title="Delete" className="rounded-full p-1 hover:bg-slate-800"><Trash2 className="h-4 w-4" /></button>
                      </div>
                    )}

                    {!isEditing && canUndo && (
                      <button onClick={() => handleUndoMessage(message._id)} className="mt-3 rounded-full bg-amber-500/15 px-3 py-1 text-xs font-semibold text-amber-300 transition hover:bg-amber-500/20">
                        Undo delete
                      </button>
                    )}
                  </div>

                  {message.reactions?.length > 0 && renderReactions(message.reactions)}

                  <div className={`mt-1 flex items-center gap-1.5 text-[10px] text-slate-500 ${isMe ? 'justify-end' : 'justify-start'}`}>
                    <span>{messageTime}</span>
                    {isMe && renderStatus(message)}
                  </div>

                  {!isEditing && !message.deleted && (
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      {REACTIONS.map((emoji) => (
                        <button key={emoji} type="button" onClick={() => handleReact(message._id, emoji)} className="rounded-full bg-slate-800/90 px-2 py-1 text-sm transition hover:bg-slate-700">
                          {emoji}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            );
          })
        )}
        
        {isTyping && !isOtherUserRecording && (
          <div className="flex items-end gap-2.5 justify-start">
            <img src={selectedUser.profilePic || `https://avatar.iran.liara.run/username?username=${selectedUser.username}`} alt="avatar" className="h-7 w-7 rounded-full bg-slate-800 object-cover" />
            <div className="relative rounded-2xl px-4 py-3 text-sm leading-relaxed shadow-sm bg-slate-800 text-slate-100 rounded-bl-none flex items-center gap-1">
              <span className="flex gap-1 items-center h-4">
                <span className="h-1.5 w-1.5 rounded-full bg-slate-400 animate-bounce" style={{ animationDelay: '0ms' }}></span>
                <span className="h-1.5 w-1.5 rounded-full bg-slate-400 animate-bounce" style={{ animationDelay: '150ms' }}></span>
                <span className="h-1.5 w-1.5 rounded-full bg-slate-400 animate-bounce" style={{ animationDelay: '300ms' }}></span>
              </span>
            </div>
          </div>
        )}

        {isOtherUserRecording && (
          <div className="flex items-end gap-2.5 justify-start">
            <img src={selectedUser.profilePic || `https://avatar.iran.liara.run/username?username=${selectedUser.username}`} alt="avatar" className="h-7 w-7 rounded-full bg-slate-800 object-cover" />
            <div className="relative rounded-2xl px-4 py-2 text-sm leading-relaxed shadow-sm bg-slate-800/80 text-rose-400 rounded-bl-none flex items-center gap-2 border border-rose-500/20">
              <div className="flex items-center gap-1.5">
                <span className="relative flex h-2.5 w-2.5">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-rose-500"></span>
                </span>
                <span className="text-xs font-medium tracking-wide">Recording audio...</span>
              </div>
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* File preview strip */}
      {(pendingFile || fileError) && (
        <div className="border-t border-slate-800/60 bg-slate-900/80 px-4 pt-3 pb-0">
          {fileError && (
            <p className="mb-2 text-xs text-rose-400 flex items-center gap-1.5">
              <X className="h-3.5 w-3.5" /> {fileError}
            </p>
          )}
          {pendingFile && (
            <FilePreviewChip file={pendingFile} onRemove={() => { setPendingFile(null); setFileError(''); }} />
          )}
        </div>
      )}

      {/* Input bar */}
      <div className="border-t border-slate-800/80 bg-slate-900/60 p-4">
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*,video/*,audio/*,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.zip,.rar,.tar,.gz"
          className="hidden"
          onChange={handleFileSelect}
        />
        <form onSubmit={handleSendMessage} className="flex items-center gap-2">
          {!isRecording && (
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={loading || sending}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-slate-700/60 bg-slate-800/80 text-slate-400 hover:bg-slate-700 hover:text-white transition duration-200 disabled:opacity-40"
              title="Attach file or photo"
            >
              <Paperclip className="h-5 w-5" />
            </button>
          )}

          {isRecording ? (
            <div className="flex-1 flex items-center justify-between rounded-xl border border-rose-500/40 bg-rose-500/10 py-2.5 px-4 h-11">
              <div className="flex items-center gap-3">
                <div className="h-2.5 w-2.5 rounded-full bg-rose-500 animate-pulse shadow-[0_0_8px_rgba(244,63,94,0.6)]"></div>
                <span className="text-sm font-medium text-rose-400 tracking-wider font-mono">
                  {formatDuration(recordingDuration)}
                </span>
              </div>
              <div className="flex items-center gap-3">
                <button type="button" onClick={cancelRecording} className="text-xs font-semibold text-slate-400 hover:text-slate-200 transition">Cancel</button>
                <button type="button" onClick={stopRecording} className="rounded-full bg-rose-500 px-3 py-1 text-xs font-semibold text-white shadow-lg shadow-rose-500/20 hover:bg-rose-600 transition duration-200">
                  Stop
                </button>
              </div>
            </div>
          ) : (
            <input
              type="text"
              placeholder={pendingFile ? 'Add a caption (optional)…' : 'Type a message…'}
              value={inputText}
              onChange={handleInputChange}
              disabled={loading}
              className="flex-1 rounded-xl border border-slate-800 bg-slate-950/40 py-3 px-4 text-sm text-white placeholder-slate-500 outline-none transition duration-200 focus:border-indigo-500 focus:bg-slate-950/80 focus:ring-1 focus:ring-indigo-500 disabled:opacity-50 h-11"
            />
          )}

          {!isRecording && (
            <button
              type="button"
              onClick={startRecording}
              disabled={loading || sending || pendingFile || inputText.trim().length > 0}
              className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl transition duration-200 ${
                inputText.trim().length === 0 && !pendingFile
                  ? 'bg-slate-800/80 text-slate-400 hover:bg-slate-700 hover:text-rose-400 border border-slate-700/60'
                  : 'opacity-0 w-0 overflow-hidden ml-[-8px]'
              }`}
              title="Record Voice Note"
            >
              <Mic className="h-5 w-5" />
            </button>
          )}

          <button
            type="submit"
            disabled={!canSend}
            className={`flex h-11 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-lg shadow-indigo-500/20 hover:bg-indigo-500 transition-all duration-200 disabled:pointer-events-none disabled:opacity-40 cursor-pointer ${
              inputText.trim().length > 0 || pendingFile ? 'w-11 opacity-100' : 'w-0 opacity-0 overflow-hidden ml-[-8px]'
            }`}
          >
            {sending ? <Loader2 className="h-5 w-5 animate-spin" /> : <Send className="h-5 w-5 translate-x-px -translate-y-px" />}
          </button>
        </form>
      </div>

      {notification && (
        <div className="absolute bottom-24 right-6 rounded-3xl bg-slate-800/95 px-4 py-3 text-sm text-slate-100 shadow-2xl shadow-slate-950/40">
          {notification}
        </div>
      )}
      
      <UserProfileModal
        isOpen={isProfileOpen}
        onClose={() => setIsProfileOpen(false)}
        user={selectedUser}
      />
    </div>
  );
};

export default ChatArea;