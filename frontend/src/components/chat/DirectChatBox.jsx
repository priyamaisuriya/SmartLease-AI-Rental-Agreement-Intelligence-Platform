import React, { useEffect, useRef, useState, useMemo } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import {
  MessageSquare,
  Send,
  Search,
  User,
  Building,
  Phone,
  Mail,
  Check,
  CheckCheck,
  ArrowLeft,
  RefreshCw,
  Plus,
  X,
  ExternalLink,
  Sparkles,
  MessageCircle,
  Paperclip,
  Image as ImageIcon,
  FileText,
  Download,
} from 'lucide-react';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';

const API_ORIGIN = import.meta.env.VITE_API_URL || 'http://localhost:5000';

const formatFileSize = (bytes) => {
  if (!bytes || bytes < 1024) return `${bytes || 0} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

const resolveAttachmentUrl = (url) => {
  if (!url) return '';
  if (url.startsWith('http') || url.startsWith('blob:')) return url;
  return `${API_ORIGIN}${url}`;
};

const ChatUserAvatar = ({ src, name, initials, className = 'w-10 h-10 text-xs' }) => {
  const [failedSrc, setFailedSrc] = useState(null);
  const resolved = resolveAttachmentUrl(src);

  if (resolved && failedSrc !== resolved) {
    return (
      <img
        src={resolved}
        alt={name || 'User'}
        onError={() => setFailedSrc(resolved)}
        className={`${className} rounded-full object-cover`}
      />
    );
  }

  return <span>{initials}</span>;
};

const TENANT_QUICK_REPLIES = [
  'Hello! Is this property still available for rent?',
  'Can I schedule a visit to inspect the property?',
  'Could you please clarify the maintenance charges?',
  'I have submitted the rental request, please review.',
  'When can we proceed with signing the agreement?',
  'Thank you for the quick update!',
];

const LANDLORD_QUICK_REPLIES = [
  'Hello! Yes, the property is currently available.',
  'Sure, when would you like to schedule a visit?',
  'I have reviewed and accepted your rental request.',
  'Please check the lease agreement terms and conditions.',
  'The monthly maintenance is included in the quoted rent.',
  'Let me know if you need any further information.',
];

const DirectChatBox = ({ currentRole = 'tenant' }) => {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  const [conversations, setConversations] = useState([]);
  const [activeConversation, setActiveConversation] = useState(null);
  const [messages, setMessages] = useState([]);
  const [inputText, setInputText] = useState('');

  const [loadingConversations, setLoadingConversations] = useState(true);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [sending, setSending] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');

  // Contacts modal state for "New Chat"
  const [contactsModalOpen, setContactsModalOpen] = useState(false);
  const [contacts, setContacts] = useState([]);
  const [loadingContacts, setLoadingContacts] = useState(false);

  // Mobile view toggle (conversation list vs chat message view)
  const [mobileChatOpen, setMobileChatOpen] = useState(false);

  const messagesEndRef = useRef(null);
  const pollIntervalRef = useRef(null);
  const photoInputRef = useRef(null);
  const fileInputRef = useRef(null);

  const [selectedAttachment, setSelectedAttachment] = useState(null);

  const myUserId = user?._id || user?.id;

  const quickReplies = currentRole === 'landlord' ? LANDLORD_QUICK_REPLIES : TENANT_QUICK_REPLIES;

  // ----------------------------------------------------
  // SCROLL TO BOTTOM
  // ----------------------------------------------------
  const scrollToBottom = (smooth = true) => {
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({
        behavior: smooth ? 'smooth' : 'auto',
      });
    }
  };

  // ----------------------------------------------------
  // FETCH ALL CONVERSATIONS
  // ----------------------------------------------------
  const fetchConversations = async (silent = false) => {
    try {
      if (!silent) setLoadingConversations(true);
      const res = await api.get('/chat/conversations');
      const list = res.data?.conversations || [];
      setConversations(list);
      return list;
    } catch (err) {
      console.error('Failed to load conversations:', err);
      return [];
    } finally {
      if (!silent) setLoadingConversations(false);
    }
  };

  // ----------------------------------------------------
  // FETCH MESSAGES FOR ACTIVE CONVERSATION
  // ----------------------------------------------------
  const fetchMessages = async (convId, silent = false) => {
    if (!convId) return;
    try {
      if (!silent) setLoadingMessages(true);
      const res = await api.get(`/chat/conversations/${convId}/messages`);
      const newMessages = res.data?.messages || [];

      setMessages((prev) => {
        if (
          newMessages.length !== prev.length ||
          (newMessages.length > 0 &&
            prev.length > 0 &&
            newMessages[newMessages.length - 1]._id !== prev[prev.length - 1]._id)
        ) {
          setTimeout(() => scrollToBottom(true), 50);
        }
        return newMessages;
      });

      // Update unread count in conversations list
      setConversations((prev) =>
        prev.map((c) => (c._id === convId ? { ...c, unreadCount: 0 } : c))
      );
    } catch (err) {
      console.error('Failed to load messages:', err);
    } finally {
      if (!silent) setLoadingMessages(false);
    }
  };

  // ----------------------------------------------------
  // INITIAL LOAD & QUERY PARAMS HANDLER
  // ----------------------------------------------------
  useEffect(() => {
    let isMounted = true;

    const init = async () => {
      const list = await fetchConversations();
      if (!isMounted) return;

      const convParam = searchParams.get('conversation');
      const recipientParam = searchParams.get('recipient');
      const propertyParam = searchParams.get('property');
      const rentalParam = searchParams.get('rental');

      if (convParam) {
        const found = list.find((c) => c._id === convParam);
        if (found) {
          setActiveConversation(found);
          setMobileChatOpen(true);
          await fetchMessages(found._id);
        } else {
          try {
            const res = await api.get(`/chat/conversations/${convParam}/messages`);
            if (res.data?.conversation) {
              setActiveConversation(res.data.conversation);
              setMobileChatOpen(true);
              setMessages(res.data.messages || []);
            }
          } catch (e) {
            console.error('Could not load param conversation:', e);
          }
        }
      } else if (recipientParam) {
        try {
          const res = await api.post('/chat/conversations', {
            recipientId: recipientParam,
            propertyId: propertyParam || undefined,
            rentalId: rentalParam || undefined,
          });
          const createdOrFound = res.data?.conversation;
          if (createdOrFound) {
            setActiveConversation(createdOrFound);
            setMobileChatOpen(true);
            await fetchConversations(true);
            await fetchMessages(createdOrFound._id);
          }
        } catch (e) {
          console.error('Failed to initiate conversation from query param:', e);
        }
      } else if (list.length > 0 && !activeConversation) {
        setActiveConversation(list[0]);
        await fetchMessages(list[0]._id);
      }
    };

    init();

    return () => {
      isMounted = false;
    };
  }, []);

  // ----------------------------------------------------
  // AUTO-POLL FOR REAL-TIME MESSAGE UPDATES (EVERY 3.5s)
  // ----------------------------------------------------
  useEffect(() => {
    if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);

    pollIntervalRef.current = setInterval(() => {
      if (activeConversation?._id) {
        fetchMessages(activeConversation._id, true);
      }
      fetchConversations(true);
    }, 3500);

    return () => {
      if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
    };
  }, [activeConversation?._id]);

  // ----------------------------------------------------
  // ATTACHMENT HANDLERS
  // ----------------------------------------------------
  const clearSelectedAttachment = () => {
    if (selectedAttachment?.previewUrl) {
      URL.revokeObjectURL(selectedAttachment.previewUrl);
    }
    setSelectedAttachment(null);
  };

  const handleAttachmentSelect = (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (file.size > 10 * 1024 * 1024) {
      alert('File size must be 10 MB or less.');
      return;
    }

    if (selectedAttachment?.previewUrl) {
      URL.revokeObjectURL(selectedAttachment.previewUrl);
    }

    const isImage = file.type.startsWith('image/');
    const previewUrl = isImage ? URL.createObjectURL(file) : null;

    setSelectedAttachment({
      file,
      previewUrl,
      isImage,
    });
  };

  // ----------------------------------------------------
  // SELECT A CONVERSATION
  // ----------------------------------------------------
  const handleSelectConversation = (conv) => {
    clearSelectedAttachment();
    setActiveConversation(conv);
    setMobileChatOpen(true);
    fetchMessages(conv._id);
    api.patch(`/chat/conversations/${conv._id}/read`).catch(() => {});
  };

  // ----------------------------------------------------
  // SEND MESSAGE
  // ----------------------------------------------------
  const handleSendMessage = async (customText = null) => {
    const isQuickReply = typeof customText === 'string';
    const textToSend = isQuickReply ? customText : inputText;
    const attachmentToSend = isQuickReply ? null : selectedAttachment;

    if ((!textToSend.trim() && !attachmentToSend) || !activeConversation?._id || sending) {
      return;
    }

    const trimmed = textToSend.trim();
    if (!isQuickReply) {
      setInputText('');
    }

    // Optimistic message
    const tempId = 'temp-' + Date.now();
    const optimisticMsg = {
      _id: tempId,
      conversation: activeConversation._id,
      sender: {
        _id: myUserId,
        name: user?.name || 'You',
        role: currentRole,
      },
      recipient: activeConversation.otherParticipant,
      text: trimmed,
      ...(attachmentToSend
        ? {
            attachment: {
              url: attachmentToSend.previewUrl || '',
              originalName: attachmentToSend.file.name,
              mimeType: attachmentToSend.file.type,
              size: attachmentToSend.file.size,
              kind: attachmentToSend.isImage ? 'image' : 'file',
            },
          }
        : {}),
      read: false,
      createdAt: new Date().toISOString(),
      isOptimistic: true,
    };

    setMessages((prev) => [...prev, optimisticMsg]);
    setTimeout(() => scrollToBottom(true), 20);

    try {
      setSending(true);
      let res;

      if (attachmentToSend) {
        const formData = new FormData();
        formData.append('attachment', attachmentToSend.file);
        if (trimmed) {
          formData.append('text', trimmed);
        }
        res = await api.post(
          `/chat/conversations/${activeConversation._id}/messages`,
          formData
        );
        clearSelectedAttachment();
      } else {
        res = await api.post(
          `/chat/conversations/${activeConversation._id}/messages`,
          { text: trimmed }
        );
      }

      const serverMsg = res.data?.message;
      const previewLabel =
        res.data?.conversation?.lastMessage ||
        trimmed ||
        (attachmentToSend?.isImage ? '📷 Photo' : `📎 ${attachmentToSend?.file?.name || 'Attachment'}`);

      if (serverMsg) {
        setMessages((prev) =>
          prev.map((m) => (m._id === tempId ? serverMsg : m))
        );
      }

      setActiveConversation((prev) => ({
        ...prev,
        lastMessage: previewLabel,
        lastMessageAt: new Date().toISOString(),
      }));

      setConversations((prev) =>
        prev.map((c) =>
          c._id === activeConversation._id
            ? {
                ...c,
                lastMessage: previewLabel,
                lastMessageAt: new Date().toISOString(),
              }
            : c
        )
      );
    } catch (err) {
      console.error('Failed to send message:', err);
      setMessages((prev) => prev.filter((m) => m._id !== tempId));
      alert(err.response?.data?.message || 'Failed to send message.');
    } finally {
      setSending(false);
    }
  };

  // ----------------------------------------------------
  // LOAD CONTACTS FOR "NEW CHAT" MODAL
  // ----------------------------------------------------
  const handleOpenContactsModal = async () => {
    setContactsModalOpen(true);
    setLoadingContacts(true);
    try {
      const res = await api.get('/chat/contacts');
      setContacts(res.data?.contacts || []);
    } catch (err) {
      console.error('Failed to load contacts:', err);
    } finally {
      setLoadingContacts(false);
    }
  };

  const handleStartChatWithContact = async (contact) => {
    try {
      const res = await api.post('/chat/conversations', {
        recipientId: contact.user?._id,
        propertyId: contact.property?._id,
        rentalId: contact.rentalId,
      });

      const conversation = res.data?.conversation;
      if (conversation) {
        setContactsModalOpen(false);
        setActiveConversation(conversation);
        setMobileChatOpen(true);
        await fetchConversations(true);
        await fetchMessages(conversation._id);
      }
    } catch (err) {
      console.error('Failed to start chat:', err);
      alert('Could not start conversation with this contact.');
    }
  };

  // ----------------------------------------------------
  // FORMATTING HELPERS
  // ----------------------------------------------------
  const formatTime = (dateStr) => {
    if (!dateStr) return '';
    const date = new Date(dateStr);
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  const formatDateHeader = (dateStr) => {
    if (!dateStr) return '';
    const date = new Date(dateStr);
    const today = new Date();
    const yesterday = new Date();
    yesterday.setDate(today.getDate() - 1);

    if (date.toDateString() === today.toDateString()) return 'Today';
    if (date.toDateString() === yesterday.toDateString()) return 'Yesterday';
    return date.toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: date.getFullYear() !== today.getFullYear() ? 'numeric' : undefined,
    });
  };

  const getInitials = (name = '') => {
    if (!name) return 'U';
    const parts = name.trim().split(' ');
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    return name.slice(0, 2).toUpperCase();
  };

  // ----------------------------------------------------
  // FILTER CONVERSATIONS
  // ----------------------------------------------------
  const filteredConversations = useMemo(() => {
    if (!searchTerm.trim()) return conversations;
    const term = searchTerm.toLowerCase();
    return conversations.filter((c) => {
      const name = c.otherParticipant?.name?.toLowerCase() || '';
      const email = c.otherParticipant?.email?.toLowerCase() || '';
      const propTitle = c.property?.title?.toLowerCase() || '';
      const lastMsg = c.lastMessage?.toLowerCase() || '';
      return (
        name.includes(term) ||
        email.includes(term) ||
        propTitle.includes(term) ||
        lastMsg.includes(term)
      );
    });
  }, [conversations, searchTerm]);

  // Group messages by date
  const groupedMessages = useMemo(() => {
    const groups = [];
    let currentDate = null;
    let currentGroup = [];

    messages.forEach((msg) => {
      const dateKey = new Date(msg.createdAt).toDateString();
      if (dateKey !== currentDate) {
        if (currentGroup.length > 0) {
          groups.push({ date: currentDate, messages: currentGroup });
        }
        currentDate = dateKey;
        currentGroup = [msg];
      } else {
        currentGroup.push(msg);
      }
    });

    if (currentGroup.length > 0) {
      groups.push({ date: currentDate, messages: currentGroup });
    }

    return groups;
  }, [messages]);

  const otherUser = activeConversation?.otherParticipant;
  const activeProperty = activeConversation?.property;

  return (
    <div className="fade-in w-full max-w-full min-w-0 overflow-hidden">
      {/* HEADER BAR */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h1 className="text-xl sm:text-2xl font-display font-bold text-ink truncate">
              {currentRole === 'landlord' ? 'Tenant Communication' : 'Landlord Direct Chat'}
            </h1>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-gold/15 text-gold-soft border border-gold/30 shrink-0">
              Live Direct
            </span>
          </div>
          <p className="text-xs sm:text-sm text-ink-muted mt-0.5 truncate">
            {currentRole === 'landlord'
              ? 'Message directly with your prospective and active tenants in real time.'
              : 'Communicate directly with property landlords regarding listings and lease agreements.'}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={() => {
              if (activeConversation?._id) fetchMessages(activeConversation._id, false);
              fetchConversations(false);
            }}
            title="Refresh messages"
            className="p-2 bg-white border border-border rounded-xl text-ink-muted hover:text-ink hover:bg-paper transition-all shadow-2xs"
          >
            <RefreshCw className="w-4 h-4" />
          </button>

          <button
            onClick={handleOpenContactsModal}
            className="flex items-center gap-2 px-3.5 py-2 bg-gradient-to-r from-ink-dark to-[#101a2e] text-white rounded-xl text-xs sm:text-sm font-medium hover:opacity-90 shadow-sm transition-all"
          >
            <Plus className="w-4 h-4 text-gold" />
            <span>New Chat</span>
          </button>
        </div>
      </div>

      {/* CHAT CONTAINER */}
      <div className="w-full min-w-0 max-w-full bg-white border border-border rounded-2xl shadow-sm overflow-hidden flex flex-col lg:flex-row h-[calc(100vh-215px)] min-h-[520px] max-h-[760px]">
        {/* ====================================================
            LEFT COLUMN: CONVERSATION LIST
        ==================================================== */}
        <div
          className={`w-full lg:w-[320px] xl:w-[350px] shrink-0 border-r border-border flex flex-col bg-[#fcfbfa] h-full min-w-0 ${
            mobileChatOpen ? 'hidden lg:flex' : 'flex'
          }`}
        >
          {/* Search Bar */}
          <div className="p-3 border-b border-border bg-white shrink-0">
            <div className="relative">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted pointer-events-none" />
              <input
                type="text"
                placeholder={
                  currentRole === 'landlord'
                    ? 'Search tenants or properties...'
                    : 'Search landlords or properties...'
                }
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-9 pr-7 py-2 text-xs bg-paper border border-border rounded-xl focus:outline-none focus:ring-1 focus:ring-gold focus:border-gold transition-all"
              />
              {searchTerm && (
                <button
                  onClick={() => setSearchTerm('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-ink-muted hover:text-ink"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Conversations Scrollable List */}
          <div className="flex-1 overflow-y-auto divide-y divide-border/60 scroll-thin min-w-0">
            {loadingConversations ? (
              <div className="p-8 text-center text-xs text-ink-muted">
                <RefreshCw className="w-5 h-5 mx-auto mb-2 animate-spin text-gold" />
                Loading conversations...
              </div>
            ) : filteredConversations.length === 0 ? (
              <div className="p-8 text-center">
                <div className="w-12 h-12 rounded-full bg-gold/10 text-gold flex items-center justify-center mx-auto mb-3">
                  <MessageCircle className="w-6 h-6" />
                </div>
                <h3 className="font-semibold text-ink text-sm">No conversations yet</h3>
                <p className="text-xs text-ink-muted mt-1 max-w-xs mx-auto">
                  {currentRole === 'landlord'
                    ? 'Start a chat with one of your tenants or respond to prospective inquiries.'
                    : 'Contact a landlord from any property listing or your booked rentals.'}
                </p>
                <button
                  onClick={handleOpenContactsModal}
                  className="mt-4 px-3 py-1.5 text-xs bg-ink-dark text-white rounded-lg font-medium hover:bg-black transition-all"
                >
                  Start New Chat
                </button>
              </div>
            ) : (
              filteredConversations.map((conv) => {
                const other = conv.otherParticipant;
                const prop = conv.property;
                const isSelected = activeConversation?._id === conv._id;
                const unread = conv.unreadCount || 0;

                return (
                  <div
                    key={conv._id}
                    onClick={() => handleSelectConversation(conv)}
                    className={`p-3.5 cursor-pointer transition-all flex items-start gap-3 hover:bg-white/80 ${
                      isSelected
                        ? 'bg-gold/10 border-l-[3.5px] border-gold shadow-2xs'
                        : 'bg-transparent border-l-[3.5px] border-transparent'
                    }`}
                  >
                    {/* Avatar */}
                    <div className="relative shrink-0">
                      <div className="w-10 h-10 rounded-full bg-gradient-to-br from-ink-dark to-[#1d2b45] text-white flex items-center justify-center font-bold text-xs shadow-inner overflow-hidden">
                        <ChatUserAvatar
                          src={other?.profileImage}
                          name={other?.name}
                          initials={getInitials(other?.name)}
                          className="w-full h-full"
                        />
                      </div>
                      <span className="w-2.5 h-2.5 bg-good-500 rounded-full border-2 border-white absolute bottom-0 right-0"></span>
                    </div>

                    {/* Details */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-1 mb-1">
                        <div className="flex items-center gap-1.5 min-w-0 truncate">
                          <span className="font-semibold text-xs sm:text-sm text-ink truncate">
                            {other?.name || 'User'}
                          </span>
                          <span
                            className={`text-[9.5px] px-1.5 py-0.2 rounded font-medium shrink-0 ${
                              other?.role === 'landlord'
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-blue-100 text-blue-800'
                            }`}
                          >
                            {other?.role === 'landlord' ? 'Landlord' : 'Tenant'}
                          </span>
                        </div>
                        <span className="text-[10px] text-ink-muted shrink-0">
                          {formatTime(conv.lastMessageAt)}
                        </span>
                      </div>

                      {/* Property badge if present */}
                      {prop?.title && (
                        <div className="flex items-center gap-1 text-[11px] text-ink-muted mb-1 truncate">
                          <Building className="w-3 h-3 shrink-0 text-gold" />
                          <span className="truncate">{prop.title}</span>
                        </div>
                      )}

                      {/* Message preview */}
                      <div className="flex items-center justify-between gap-1">
                        <p className="text-xs text-ink-muted/80 truncate">
                          {conv.lastMessage ||
                            (currentRole === 'tenant'
                              ? 'Tap to chat with landlord'
                              : 'Tap to chat with tenant')}
                        </p>
                        {unread > 0 && (
                          <span className="shrink-0 px-1.5 py-0.5 rounded-full bg-[#C1443C] text-white text-[9.5px] font-bold">
                            {unread}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* ====================================================
            RIGHT COLUMN: ACTIVE CHAT WINDOW
        ==================================================== */}
        <div
          className={`flex-1 min-w-0 flex flex-col bg-[#f8f9fa] h-full overflow-hidden ${
            mobileChatOpen ? 'flex' : 'hidden lg:flex'
          }`}
        >
          {activeConversation ? (
            <>
              {/* CHAT TOPBAR */}
              <div className="w-full min-w-0 p-3 sm:px-5 border-b border-border bg-white flex items-center justify-between gap-3 shadow-2xs shrink-0">
                <div className="flex items-center gap-3 min-w-0">
                  {/* Mobile Back Button */}
                  <button
                    onClick={() => setMobileChatOpen(false)}
                    className="p-1.5 -ml-1 text-ink-muted hover:text-ink lg:hidden rounded-lg hover:bg-paper"
                  >
                    <ArrowLeft className="w-5 h-5" />
                  </button>

                  {/* Avatar */}
                  <div className="w-10 h-10 rounded-full bg-gradient-to-br from-ink-dark to-[#1d2b45] text-white flex items-center justify-center font-bold text-xs shrink-0 overflow-hidden">
                    <ChatUserAvatar
                      src={otherUser?.profileImage}
                      name={otherUser?.name}
                      initials={getInitials(otherUser?.name)}
                      className="w-full h-full"
                    />
                  </div>

                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h2 className="font-bold text-sm sm:text-base text-ink truncate">
                        {otherUser?.name || 'Chat'}
                      </h2>
                      <span
                        className={`text-[10px] px-2 py-0.5 rounded-full font-medium shrink-0 ${
                          otherUser?.role === 'landlord'
                            ? 'bg-amber-100 text-amber-800 border border-amber-200'
                            : 'bg-blue-100 text-blue-800 border border-blue-200'
                        }`}
                      >
                        {otherUser?.role === 'landlord' ? 'Landlord' : 'Tenant'}
                      </span>
                    </div>

                    <div className="flex items-center gap-3 text-xs text-ink-muted mt-0.5 truncate">
                      {otherUser?.phone && (
                        <a
                          href={`tel:${otherUser.phone}`}
                          className="hover:text-good-600 flex items-center gap-1 shrink-0"
                          title="Call"
                        >
                          <Phone className="w-3 h-3 text-good-600" />
                          <span>{otherUser.phone}</span>
                        </a>
                      )}
                      {otherUser?.email && (
                        <a
                          href={`mailto:${otherUser.email}`}
                          className="hover:text-signal-600 hidden sm:flex items-center gap-1 truncate"
                          title="Email"
                        >
                          <Mail className="w-3 h-3 text-signal-600" />
                          <span className="truncate">{otherUser.email}</span>
                        </a>
                      )}
                    </div>
                  </div>
                </div>

                {/* Property Context Card Badge */}
                {activeProperty && (
                  <div className="hidden md:flex items-center gap-2 px-3 py-1.5 bg-paper border border-border rounded-xl shrink-0 max-w-[260px]">
                    <Building className="w-4 h-4 text-gold shrink-0" />
                    <div className="text-left text-xs min-w-0">
                      <p className="font-semibold text-ink leading-tight truncate">
                        {activeProperty.title}
                      </p>
                      {activeProperty.monthlyRent && (
                        <p className="text-[10.5px] text-ink-muted">
                          ₹{Number(activeProperty.monthlyRent).toLocaleString('en-IN')}/mo
                        </p>
                      )}
                    </div>
                    {currentRole === 'tenant' ? (
                      <Link
                        to={`/properties/${activeProperty._id}`}
                        target="_blank"
                        className="text-gold hover:text-ink p-1 shrink-0 ml-1"
                        title="View Property"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                      </Link>
                    ) : (
                      <Link
                        to={`/landlord/properties/${activeProperty._id}`}
                        target="_blank"
                        className="text-gold hover:text-ink p-1 shrink-0 ml-1"
                        title="View Property"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                      </Link>
                    )}
                  </div>
                )}
              </div>

              {/* MESSAGES SCROLL AREA */}
              <div className="w-full min-w-0 flex-1 overflow-y-auto p-4 sm:p-5 space-y-4 scroll-thin">
                {loadingMessages ? (
                  <div className="h-full flex flex-col items-center justify-center py-12 text-center text-xs text-ink-muted">
                    <RefreshCw className="w-5 h-5 mx-auto mb-2 animate-spin text-gold" />
                    Loading conversation...
                  </div>
                ) : messages.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center p-6 text-center my-auto">
                    <div className="w-14 h-14 rounded-2xl bg-gold/15 text-gold flex items-center justify-center mx-auto mb-3 border border-gold/30 shadow-2xs">
                      <MessageSquare className="w-7 h-7" />
                    </div>
                    <p className="font-semibold text-ink text-sm sm:text-base">
                      Start of conversation with {otherUser?.name || 'this user'}
                    </p>
                    <p className="text-xs text-ink-muted mt-1 max-w-sm mx-auto">
                      Say hello or choose one of the suggested quick prompts below to begin!
                    </p>
                  </div>
                ) : (
                  groupedMessages.map((group, gIdx) => (
                    <div key={gIdx} className="space-y-3">
                      {/* Date separator */}
                      <div className="flex items-center justify-center my-3">
                        <span className="text-[11px] font-medium text-ink-muted bg-white/90 border border-border px-3 py-1 rounded-full shadow-2xs">
                          {formatDateHeader(group.date)}
                        </span>
                      </div>

                      {/* Messages in this date */}
                      {group.messages.map((msg) => {
                        const isMine =
                          msg.sender?._id === myUserId ||
                          msg.sender === myUserId ||
                          msg.isOptimistic;

                        return (
                          <div
                            key={msg._id}
                            className={`flex items-end gap-2 ${
                              isMine ? 'justify-end' : 'justify-start'
                            }`}
                          >
                            {/* Avatar for received message */}
                            {!isMine && (
                              <div className="w-7 h-7 rounded-full bg-ink-dark text-white flex items-center justify-center text-[10px] font-bold shrink-0 mb-1 overflow-hidden">
                                <ChatUserAvatar
                                  src={msg.sender?.profileImage || otherUser?.profileImage}
                                  name={msg.sender?.name || otherUser?.name}
                                  initials={getInitials(msg.sender?.name || otherUser?.name)}
                                  className="w-full h-full"
                                />
                              </div>
                            )}

                            {/* Message Bubble */}
                            <div
                              className={`max-w-[85%] sm:max-w-[70%] rounded-2xl px-4 py-2.5 text-xs sm:text-sm shadow-2xs ${
                                isMine
                                  ? 'bg-gradient-to-r from-ink-dark to-[#162540] text-[#EDEBE3] rounded-br-xs'
                                  : 'bg-white text-ink border border-border rounded-bl-xs'
                              }`}
                            >
                              {msg.attachment?.url && (
                                <div className={msg.text ? 'mb-2' : ''}>
                                  {msg.attachment.kind === 'image' || msg.attachment.mimeType?.startsWith('image/') ? (
                                    <a
                                      href={resolveAttachmentUrl(msg.attachment.url)}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="block overflow-hidden rounded-xl"
                                    >
                                      <img
                                        src={resolveAttachmentUrl(msg.attachment.url)}
                                        alt={msg.attachment.originalName || 'Uploaded photo'}
                                        className="max-h-60 w-auto rounded-xl object-cover border border-black/10"
                                      />
                                    </a>
                                  ) : (
                                    <a
                                      href={resolveAttachmentUrl(msg.attachment.url)}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      download={msg.attachment.originalName || true}
                                      className={`flex items-center gap-2.5 rounded-xl px-3 py-2 border transition-colors ${
                                        isMine
                                          ? 'bg-white/10 border-white/15 text-[#EDEBE3] hover:bg-white/15'
                                          : 'bg-paper border-border text-ink hover:bg-gray-100'
                                      }`}
                                    >
                                      <FileText className="w-4 h-4 shrink-0 text-gold" />
                                      <div className="min-w-0 flex-1">
                                        <p className="text-xs font-medium truncate">
                                          {msg.attachment.originalName || 'Document'}
                                        </p>
                                        {msg.attachment.size ? (
                                          <p className={`text-[10px] ${isMine ? 'text-gray-300' : 'text-ink-muted'}`}>
                                            {formatFileSize(msg.attachment.size)}
                                          </p>
                                        ) : null}
                                      </div>
                                      <Download className="w-4 h-4 shrink-0 opacity-80" />
                                    </a>
                                  )}
                                </div>
                              )}

                              {msg.text && (
                                <p className="leading-relaxed whitespace-pre-wrap break-words">
                                  {msg.text}
                                </p>
                              )}

                              <div
                                className={`flex items-center justify-end gap-1 mt-1 text-[10px] ${
                                  isMine ? 'text-gray-300' : 'text-ink-muted'
                                }`}
                              >
                                <span>{formatTime(msg.createdAt)}</span>
                                {isMine && (
                                  <span>
                                    {msg.read ? (
                                      <CheckCheck className="w-3.5 h-3.5 text-gold inline" />
                                    ) : (
                                      <Check className="w-3.5 h-3.5 text-gray-400 inline" />
                                    )}
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ))
                )}
                <div ref={messagesEndRef} />
              </div>

              {/* QUICK REPLIES CHIPS */}
              <div className="w-full min-w-0 px-4 py-2 bg-white/80 border-t border-border overflow-x-auto flex items-center gap-2 scroll-thin shrink-0">
                <span className="text-[11px] font-semibold text-ink-muted shrink-0 flex items-center gap-1">
                  <Sparkles className="w-3 h-3 text-gold" />
                  Quick:
                </span>
                {quickReplies.map((reply, rIdx) => (
                  <button
                    key={rIdx}
                    onClick={() => handleSendMessage(reply)}
                    disabled={sending}
                    className="whitespace-nowrap shrink-0 text-xs px-3 py-1 bg-paper border border-border hover:border-gold hover:bg-gold/10 text-ink rounded-full transition-all text-left truncate max-w-[260px] cursor-pointer"
                  >
                    {reply}
                  </button>
                ))}
              </div>

              {/* MESSAGE INPUT BAR */}
              <div className="w-full min-w-0 p-3 sm:p-4 bg-white border-t border-border shrink-0">
                {selectedAttachment && (
                  <div className="mb-2.5 flex items-center justify-between gap-3 rounded-xl border border-border bg-paper px-3 py-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      {selectedAttachment.isImage && selectedAttachment.previewUrl ? (
                        <img
                          src={selectedAttachment.previewUrl}
                          alt={selectedAttachment.file.name}
                          className="h-10 w-10 rounded-lg object-cover border border-border shrink-0"
                        />
                      ) : (
                        <div className="h-10 w-10 rounded-lg bg-gold/15 text-gold flex items-center justify-center shrink-0">
                          <FileText className="w-5 h-5" />
                        </div>
                      )}
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-ink truncate">
                          {selectedAttachment.file.name}
                        </p>
                        <p className="text-[11px] text-ink-muted">
                          {formatFileSize(selectedAttachment.file.size)}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={clearSelectedAttachment}
                      className="p-1 text-ink-muted hover:text-ink rounded-lg hover:bg-white cursor-pointer"
                      title="Remove attachment"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                )}

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleSendMessage();
                  }}
                  className="flex items-center gap-2 w-full min-w-0"
                >
                  <input
                    ref={photoInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif"
                    onChange={handleAttachmentSelect}
                    className="hidden"
                  />
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".pdf,.doc,.docx,.txt,.csv,.xls,.xlsx"
                    onChange={handleAttachmentSelect}
                    className="hidden"
                  />

                  <button
                    type="button"
                    onClick={() => photoInputRef.current?.click()}
                    disabled={sending}
                    className="shrink-0 p-2.5 rounded-xl border border-border bg-paper text-ink-muted hover:text-ink hover:border-gold transition-colors disabled:opacity-40 cursor-pointer"
                    title="Upload photo"
                  >
                    <ImageIcon className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={sending}
                    className="shrink-0 p-2.5 rounded-xl border border-border bg-paper text-ink-muted hover:text-ink hover:border-gold transition-colors disabled:opacity-40 cursor-pointer"
                    title="Upload file"
                  >
                    <Paperclip className="w-4 h-4" />
                  </button>

                  <input
                    type="text"
                    value={inputText}
                    onChange={(e) => setInputText(e.target.value)}
                    placeholder={`Type a message to ${otherUser?.name || 'user'}... (Press Enter to send)`}
                    disabled={sending}
                    className="flex-1 min-w-0 bg-paper border border-border rounded-xl px-4 py-2.5 text-xs sm:text-sm text-ink placeholder-ink-muted focus:outline-none focus:ring-1 focus:ring-gold focus:border-gold transition-all"
                  />

                  <button
                    type="submit"
                    disabled={(!inputText.trim() && !selectedAttachment) || sending}
                    className="shrink-0 px-4 py-2.5 bg-gradient-to-r from-ink-dark to-[#101a2e] text-white rounded-xl font-medium text-xs sm:text-sm flex items-center gap-2 hover:opacity-90 disabled:opacity-40 disabled:cursor-not-allowed shadow-xs transition-all cursor-pointer"
                  >
                    <span>Send</span>
                    <Send className="w-4 h-4 text-gold" />
                  </button>
                </form>
              </div>
            </>
          ) : (
            /* EMPTY STATE: NO CONVERSATION SELECTED */
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center my-auto">
              <div className="w-16 h-16 rounded-2xl bg-gold/10 text-gold flex items-center justify-center mb-4 shadow-sm border border-gold/20">
                <MessageSquare className="w-8 h-8" />
              </div>
              <h2 className="text-lg font-bold text-ink">Select a Conversation</h2>
              <p className="text-xs sm:text-sm text-ink-muted mt-1.5 max-w-sm">
                Choose an existing chat thread from the left or click &quot;New Chat&quot; to message a{' '}
                {currentRole === 'landlord' ? 'tenant' : 'landlord'}.
              </p>
              <button
                onClick={handleOpenContactsModal}
                className="mt-5 px-4 py-2 bg-gradient-to-r from-ink-dark to-[#101a2e] text-white rounded-xl text-xs sm:text-sm font-medium hover:opacity-90 transition-all flex items-center gap-2 shadow-sm cursor-pointer"
              >
                <Plus className="w-4 h-4 text-gold" />
                <span>Start New Chat</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* ====================================================
          MODAL: START NEW CHAT (CONTACTS PICKER)
      ==================================================== */}
      {contactsModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-border rounded-2xl shadow-xl w-full max-w-lg overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            {/* Modal Header */}
            <div className="p-4 sm:p-5 border-b border-border flex items-center justify-between bg-paper/40">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-gold/10 text-gold flex items-center justify-center">
                  <User className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-bold text-ink text-sm sm:text-base">
                    {currentRole === 'landlord' ? 'Chat with a Tenant' : 'Chat with a Landlord'}
                  </h3>
                  <p className="text-xs text-ink-muted">
                    Select a contact to begin a direct conversation
                  </p>
                </div>
              </div>
              <button
                onClick={() => setContactsModalOpen(false)}
                className="p-1.5 text-ink-muted hover:text-ink rounded-lg hover:bg-paper cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-4 max-h-[60vh] overflow-y-auto divide-y divide-border/60 scroll-thin">
              {loadingContacts ? (
                <div className="py-8 text-center text-xs text-ink-muted">
                  <RefreshCw className="w-5 h-5 mx-auto mb-2 animate-spin text-gold" />
                  Loading available contacts...
                </div>
              ) : contacts.length === 0 ? (
                <div className="py-8 text-center">
                  <p className="text-sm font-semibold text-ink">No contacts found</p>
                  <p className="text-xs text-ink-muted mt-1 max-w-xs mx-auto">
                    {currentRole === 'landlord'
                      ? 'You do not have any tenant bookings or inquiries yet.'
                      : 'You do not have any property inquiries or bookings yet. Browse available properties to contact landlords.'}
                  </p>
                  {currentRole === 'tenant' && (
                    <Link
                      to="/properties"
                      onClick={() => setContactsModalOpen(false)}
                      className="mt-3 inline-block px-3 py-1.5 bg-ink text-white rounded-lg text-xs font-medium"
                    >
                      Find Properties
                    </Link>
                  )}
                </div>
              ) : (
                contacts.map((contact, idx) => {
                  const targetUser = contact.user;
                  const targetProp = contact.property;

                  return (
                    <div
                      key={idx}
                      onClick={() => handleStartChatWithContact(contact)}
                      className="p-3.5 rounded-xl hover:bg-paper/70 cursor-pointer flex items-center justify-between gap-3 transition-colors"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-full bg-ink-dark text-white flex items-center justify-center font-bold text-xs shrink-0 overflow-hidden">
                          <ChatUserAvatar
                            src={targetUser?.profileImage}
                            name={targetUser?.name}
                            initials={getInitials(targetUser?.name)}
                            className="w-full h-full"
                          />
                        </div>

                        <div className="min-w-0 text-left">
                          <p className="font-semibold text-xs sm:text-sm text-ink truncate">
                            {targetUser?.name || 'User'}
                          </p>
                          <p className="text-[11px] text-ink-muted truncate">
                            {targetUser?.email || targetUser?.phone || contact.relationship}
                          </p>
                          {targetProp?.title && (
                            <p className="text-[10.5px] text-gold font-medium truncate flex items-center gap-1 mt-0.5">
                              <Building className="w-3 h-3 shrink-0" />
                              <span>{targetProp.title}</span>
                            </p>
                          )}
                        </div>
                      </div>

                      <button className="px-3 py-1.5 bg-gold/15 text-gold hover:bg-gold/25 border border-gold/30 rounded-lg text-xs font-semibold shrink-0 transition-colors cursor-pointer">
                        Chat
                      </button>
                    </div>
                  );
                })
              )}
            </div>

            {/* Modal Footer */}
            <div className="p-3 border-t border-border bg-paper/20 text-right">
              <button
                onClick={() => setContactsModalOpen(false)}
                className="px-4 py-2 border border-border text-ink rounded-lg text-xs font-medium hover:bg-paper transition-all cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default DirectChatBox;
