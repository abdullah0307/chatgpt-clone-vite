import React, { useEffect, useRef, useState, lazy, Suspense, memo, useCallback, useMemo } from "react";
import { Send, Eye, EyeOff, User, Mail, Lock, Plus, MessageSquare, Menu, X, Edit3, Trash2, ChevronDown, LogOut, Settings, UserCircle } from "lucide-react";
import { db } from './supabase';
import { useAuth } from './hooks/useAuth.jsx';
import { ThemeProvider } from './hooks/useTheme';
import { usePerformance, useComponentPerformance } from './hooks/usePerformance';
import AuthScreen from './components/AuthScreen';
import openaiService from './services/openai';

// Import remark-gfm directly to avoid preset errors
import remarkGfm from 'remark-gfm';

// Lazy load heavy components
const ReactMarkdown = lazy(() => import('react-markdown'));
const ProfileSettingsModal = lazy(() => import('./components/ProfileSettingsModal'));
const PreferencesModal = lazy(() => import('./components/PreferencesModal'));

const DUMMY_CREDENTIALS = { email: "demo@trendzact.com", password: "demo123" };
function uid() {
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}

async function generateAssistantReply(messages) {
  try {
    const response = await openaiService.sendMessage(messages);
    return response.content;
  } catch (error) {
    console.error('Failed to generate AI response:', error);
    return 'Sorry, I encountered an error while processing your message. Please try again.';
  }
}

async function generateChatTitle(firstMessage) {
  try {
    return await openaiService.generateChatTitle(firstMessage);
  } catch (error) {
    console.error('Failed to generate chat title:', error);
    return firstMessage.length > 30 ? firstMessage.substring(0, 30) + "..." : firstMessage;
  }
}

// --- User Profile Dropdown ---
function UserProfileDropdown({ user, onLogout }) {
  const [isOpen, setIsOpen] = useState(false);
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [showPreferencesModal, setShowPreferencesModal] = useState(false);
  const dropdownRef = useRef(null);

  useEffect(() => {
    function handleClickOutside(event) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    }

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Updated getInitials function with null safety
  function getInitials(name) {
    if (!name || typeof name !== 'string') {
      return 'U'; // Default fallback
    }
    return name
      .split(' ')
      .map(word => word && word[0] ? word[0] : '')
      .join('')
      .toUpperCase()
      .slice(0, 2) || 'U';
  }

  // Render nothing if user is null/undefined
  if (!user) {
    return <div style={{ display: 'none' }} />;
  }

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-gray-100 transition-colors duration-200"
      >
        {user?.profile_picture_url ? (
          <img 
            src={user.profile_picture_url} 
            alt="Profile" 
            className="w-8 h-8 rounded-full object-cover border-2 border-gray-200"
            onError={(e) => {
              e.target.style.display = 'none';
              e.target.nextSibling.style.display = 'flex';
            }}
          />
        ) : null}
        <div 
          className={`w-8 h-8 bg-gradient-to-r from-blue-600 to-cyan-600 rounded-full flex items-center justify-center text-white text-sm font-semibold ${
            user?.profile_picture_url ? 'hidden' : ''
          }`}
        >
          {getInitials(user?.name || user?.email || 'User')}
        </div>
        <div className="hidden md:block text-left">
          <div className="text-sm font-medium text-gray-900">
            {user?.name || 'User'}
          </div>
          <div className="text-xs text-gray-500">
            {user?.email || 'No email'}
          </div>
        </div>
        <ChevronDown className={`h-4 w-4 text-gray-500 transition-transform duration-200 ${
          isOpen ? 'rotate-180' : ''
        }`} />
      </button>

      {isOpen && (
        <div className="absolute right-0 mt-2 w-64 bg-white rounded-xl shadow-lg border border-gray-200 py-2 z-50">
          {/* User Info */}
          <div className="px-4 py-3 border-b border-gray-100">
            <div className="flex items-center gap-3">
              {user?.profile_picture_url ? (
                <img 
                  src={user.profile_picture_url} 
                  alt="Profile" 
                  className="w-10 h-10 rounded-full object-cover border-2 border-gray-200"
                  onError={(e) => {
                    e.target.style.display = 'none';
                    e.target.nextSibling.style.display = 'flex';
                  }}
                />
              ) : null}
              <div 
                className={`w-10 h-10 bg-gradient-to-r from-blue-600 to-cyan-600 rounded-full flex items-center justify-center text-white font-semibold ${
                  user?.profile_picture_url ? 'hidden' : ''
                }`}
              >
                {getInitials(user?.name || user?.email || 'User')}
              </div>
              <div className="flex-1 min-w-0">
                <div className="font-medium text-gray-900 truncate">
                  {user?.name || 'User'}
                </div>
                <div className="text-sm text-gray-500 truncate">
                  {user?.email || 'No email'}
                </div>
              </div>
            </div>
          </div>

          {/* Menu Items */}
          <div className="py-1">
            <button 
              onClick={() => {
                setShowProfileModal(true);
                setIsOpen(false);
              }}
              className="w-full flex items-center gap-3 px-4 py-2 text-sm text-gray-700 hover:bg-gray-50 transition-colors duration-200"
            >
              <UserCircle className="h-4 w-4" />
              <span>Profile Settings</span>
            </button>
            <button 
              onClick={() => {
                setShowPreferencesModal(true);
                setIsOpen(false);
              }}
              className="w-full flex items-center gap-3 px-4 py-2 text-sm text-gray-700 hover:bg-gray-50 transition-colors duration-200"
            >
              <Settings className="h-4 w-4" />
              <span>Preferences</span>
            </button>
          </div>

          <div className="border-t border-gray-100 py-1">
            <button
              onClick={() => {
                setIsOpen(false);
                onLogout();
              }}
              className="w-full flex items-center gap-3 px-4 py-2 text-sm text-red-600 hover:bg-red-50 transition-colors duration-200"
            >
              <LogOut className="h-4 w-4" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      )}
      
      {/* Modals */}
      <Suspense fallback={null}>
            <ProfileSettingsModal
              isOpen={showProfileModal}
              onClose={() => setShowProfileModal(false)}
            />
            <PreferencesModal
              isOpen={showPreferencesModal}
              onClose={() => setShowPreferencesModal(false)}
            />
          </Suspense>
    </div>
  );
}

// --- Enhanced Login/Signup Screen with Supabase ---

// --- Chat History Sidebar ---
const ChatSidebar = memo(function ChatSidebar({ conversations, currentConversationId, onSelectConversation, onNewChat, onDeleteConversation, isOpen, onToggle }) {
  const [editingId, setEditingId] = useState(null);
  const [editTitle, setEditTitle] = useState("");
  
  // Performance monitoring
  const renderCount = useComponentPerformance('ChatSidebar');

  function handleEditStart(conversation) {
    setEditingId(conversation.id);
    setEditTitle(conversation.title);
  }

  function handleEditSave(conversationId) {
    setEditingId(null);
    setEditTitle("");
  }

  function handleEditCancel() {
    setEditingId(null);
    setEditTitle("");
  }

  return (
    <>
      {/* Backdrop with smooth fade animation */}
      <div 
        className={`fixed inset-0 bg-black z-40 lg:hidden transition-opacity duration-300 ease-out ${
          isOpen ? 'opacity-50' : 'opacity-0 pointer-events-none'
        }`}
        onClick={onToggle}
      />
      
      <div className={`fixed lg:relative inset-y-0 left-0 z-50 w-80 bg-gray-900 text-white transform transition-all duration-300 ease-out shadow-2xl lg:shadow-none border-r border-gray-700 lg:border-r-0 ${
        isOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
      }`}>
        <div className="flex flex-col h-full">
          <div className="p-4 border-b border-gray-700">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold">Chat History</h2>
              <button
                onClick={onToggle}
                className="lg:hidden p-1 hover:bg-gray-700 rounded"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <button
              onClick={onNewChat}
              className="w-full flex items-center gap-3 px-3 py-2 bg-gray-800 hover:bg-gray-700 rounded-lg transition-colors duration-200"
            >
              <Plus className="h-4 w-4" />
              <span>New Chat</span>
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-2">
            {conversations.map((conversation) => (
              <div
                key={conversation.id}
                className={`group relative mb-1 rounded-lg transition-colors duration-200 ${
                  conversation.id === currentConversationId
                    ? 'bg-gray-700'
                    : 'hover:bg-gray-800'
                }`}
              >
                {editingId === conversation.id ? (
                  <div className="p-3">
                    <input
                      type="text"
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') handleEditSave(conversation.id);
                        if (e.key === 'Escape') handleEditCancel();
                      }}
                      onBlur={() => handleEditSave(conversation.id)}
                      className="w-full bg-gray-600 text-white px-2 py-1 rounded text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                      autoFocus
                    />
                  </div>
                ) : (
                  <button
                    onClick={() => onSelectConversation(conversation.id)}
                    className="w-full text-left p-3 flex items-center gap-3"
                  >
                    <MessageSquare className="h-4 w-4 flex-shrink-0" />
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-medium truncate">
                        {conversation.title}
                      </div>
                      <div className="text-xs text-gray-400 truncate">
                        {new Date(conversation.createdAt).toLocaleDateString()}
                      </div>
                    </div>
                  </button>
                )}
                
                {editingId !== conversation.id && (
                  <div className="absolute right-2 top-1/2 transform -translate-y-1/2 opacity-0 group-hover:opacity-100 transition-opacity duration-200 flex gap-1">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleEditStart(conversation);
                      }}
                      className="p-1 hover:bg-gray-600 rounded"
                      title="Edit title"
                    >
                      <Edit3 className="h-3 w-3" />
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteConversation(conversation.id);
                      }}
                      className="p-1 hover:bg-red-600 rounded"
                      title="Delete chat"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>

          <div className="p-4 border-t border-gray-700">
            <div className="text-xs text-gray-400">
              {conversations.length} conversation{conversations.length !== 1 ? 's' : ''}
            </div>
          </div>
        </div>
      </div>
    </>
  );
});

// --- Chat View ---
const ChatView = memo(function ChatView({ conversation, onSend, onToggleSidebar, user, onLogout }) {
  const [value, setValue] = useState("");
  const endRef = useRef(null);
  
  // Performance monitoring
  const renderCount = useComponentPerformance('ChatView');
  
  // Memoize messages to prevent unnecessary re-renders
  const memoizedMessages = useMemo(() => {
    return conversation?.messages || [];
  }, [conversation?.messages]);

  useEffect(() => {
    if (conversation?.messages) {
      endRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [conversation?.messages]);

  // Handle case when conversation is not loaded yet
  if (!conversation) {
    return (
      <div className="flex-1 flex flex-col h-full">
        {/* Enhanced Chat Header with User Profile - FIXED */}
        <div className="p-4 border-b bg-white flex items-center justify-between flex-shrink-0">
          <div className="flex items-center gap-3">
            <button
              onClick={onToggleSidebar}
              className="lg:hidden p-2 hover:bg-gray-100 rounded-lg transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
              aria-label="Toggle chat history"
            >
              <Menu className="h-5 w-5 text-gray-700" />
            </button>
            <div className="flex-1">
              <h1 className="font-semibold text-gray-900">Select a conversation</h1>
              <p className="text-sm text-gray-500">Choose from sidebar or create new</p>
            </div>
          </div>
          
          {/* User Profile Section */}
          <UserProfileDropdown user={user} onLogout={onLogout} />
        </div>

        {/* Messages - SCROLLABLE AREA */}
        <div className="flex-1 overflow-y-auto min-h-0">
          <div className="flex items-center justify-center h-full">
            <div className="text-center">
              <MessageSquare className="h-12 w-12 text-gray-400 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-gray-900 mb-2">No conversation selected</h3>
              <p className="text-gray-500">Select a conversation from the sidebar or create a new one to start chatting.</p>
            </div>
          </div>
        </div>

        {/* Input Area - FIXED */}
        <div className="p-4 border-t bg-white flex-shrink-0">
          <div className="max-w-4xl mx-auto">
            <div className="flex gap-3 items-end">
              <div className="flex-1 relative">
                <textarea
                  value={value}
                  onChange={(e) => setValue(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      onSend(value, setValue);
                    }
                  }}
                  placeholder="Type a message..."
                  className="w-full px-4 py-3 border border-gray-300 rounded-2xl focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed transition-colors duration-200"
                />
              </div>
              <button
                onClick={() => onSend(value, setValue)}
                disabled={!value.trim()}
                className="px-4 py-3 bg-blue-600 text-white rounded-2xl hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors duration-200"
              >
                <Send className="h-5 w-5" />
              </button>
            </div>
            <div className="mt-2 text-xs text-gray-500 text-center">
              Press Enter to send, Shift+Enter for new line
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col h-full">
      {/* Enhanced Chat Header with User Profile - FIXED */}
      <div className="p-4 border-b bg-white flex items-center justify-between flex-shrink-0">
        <div className="flex items-center gap-3">
          <button
            onClick={onToggleSidebar}
            className="lg:hidden p-2 hover:bg-gray-100 rounded-lg transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
            aria-label="Toggle chat history"
          >
            <Menu className="h-5 w-5 text-gray-700" />
          </button>
          <div className="flex-1">
            <h1 className="font-semibold text-gray-900">{conversation?.title}</h1>
            <p className="text-sm text-gray-500">{conversation?.model}</p>
          </div>
        </div>
        
        {/* User Profile Section */}
        <UserProfileDropdown user={user} onLogout={onLogout} />
      </div>

      {/* Messages - SCROLLABLE AREA */}
      <div className="flex-1 overflow-y-auto min-h-0">
        {!conversation?.messages || conversation.messages.filter((m) => m.role !== "system").length === 0 ? (
          <div className="flex items-center justify-center h-full">
            <div className="text-center">
              <MessageSquare className="h-12 w-12 text-gray-400 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-gray-900 mb-2">Start a conversation</h3>
              <p className="text-gray-500">Type a message below to begin chatting.</p>
            </div>
          </div>
        ) : (
          <div className="p-4 space-y-6">
            {memoizedMessages.filter((m) => m.role !== "system").map((m, idx) => (
              <div key={idx} className={`flex ${m.role === "assistant" ? "justify-start" : "justify-end"}`}>
                <div className={`max-w-3xl px-4 py-3 rounded-2xl ${
                  m.role === "assistant" 
                    ? "bg-gray-100 text-gray-900" 
                    : "bg-blue-600 text-white"
                }`}>
                  <Suspense fallback={<div className="animate-pulse bg-gray-200 h-4 rounded"></div>}>
                    <ReactMarkdown 
                      remarkPlugins={[remarkGfm]}
                      className="prose prose-sm max-w-none"
                    >
                      {m.content}
                    </ReactMarkdown>
                  </Suspense>
                </div>
              </div>
            ))}
            <div ref={endRef} />
          </div>
        )}
      </div>

      {/* Input Area - FIXED */}
      <div className="p-4 border-t bg-white flex-shrink-0">
        <div className="max-w-4xl mx-auto">
          <div className="flex gap-3 items-end">
            <div className="flex-1 relative">
              <textarea
                value={value}
                onChange={(e) => setValue(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    onSend(value, setValue);
                  }
                }}
                placeholder="Type a message..."
                className="w-full px-4 py-3 border border-gray-300 rounded-2xl focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed transition-colors duration-200"
              />
            </div>
            <button
              onClick={() => onSend(value, setValue)}
              disabled={!value.trim()}
              className="px-4 py-3 bg-blue-600 text-white rounded-2xl hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors duration-200"
            >
              <Send className="h-5 w-5" />
            </button>
          </div>
          <div className="mt-2 text-xs text-gray-500 text-center">
            Press Enter to send, Shift+Enter for new line
          </div>
        </div>
      </div>
    </div>
  );
});

// --- Main App ---
export default function App() {
  const { user, loading: authLoading, signOut } = useAuth();
  const [conversations, setConversations] = useState([]);
  const [currentConversationId, setCurrentConversationId] = useState(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  
  // Debug logging for state changes
  console.log('🎯 App render - user:', !!user, 'authLoading:', authLoading, 'isLoading:', isLoading, 'conversations:', conversations.length);

  const [loadingError, setLoadingError] = useState(null);
  
  // Performance monitoring
  const { metrics, measureAsyncOperation } = usePerformance();
  const renderCount = useComponentPerformance('App');

  // Load user conversations when user is authenticated
  useEffect(() => {
    console.log('🔄 App useEffect triggered - user:', !!user, 'authLoading:', authLoading, 'isLoading:', isLoading);
    
    async function loadUserData() {
      if (user) {
        console.log('👤 User authenticated, starting data load for user:', user.id);
        try {
          console.log('📊 Starting conversation fetch...');
          // Load conversations only (without messages)
          const { data: conversationsData, error: conversationsError } = await measureAsyncOperation(
            () => db.getUserConversations(user.id),
            'Load user conversations'
          );
          console.log('📊 Conversation fetch completed. Data:', conversationsData?.length || 0, 'conversations, Error:', !!conversationsError);
          
          if (conversationsError) {
            console.error('❌ Error loading conversations:', conversationsError);
            setLoadingError('Failed to load conversations');
          } else {
            console.log('✅ Conversations loaded successfully, processing...');
            // Set conversations without messages initially
            const conversationsWithoutMessages = (conversationsData || []).map(conv => ({
              ...conv,
              messages: [] // Empty initially - will be loaded on demand
            }));
            
            setConversations(conversationsWithoutMessages);
            console.log('📝 Conversations set in state:', conversationsWithoutMessages.length);
            
            // Check for saved conversation ID in localStorage
            const savedConversationId = localStorage.getItem(`lastConversationId_${user.id}`);
            let targetConversation = null;
            
            if (conversationsWithoutMessages.length > 0) {
              // Try to find the saved conversation, fallback to first conversation
              if (savedConversationId) {
                targetConversation = conversationsWithoutMessages.find(conv => conv.id === savedConversationId);
                console.log('💾 Saved conversation found:', !!targetConversation, 'ID:', savedConversationId);
              }
              
              // If no saved conversation or saved one doesn't exist, use first conversation
              if (!targetConversation) {
                targetConversation = conversationsWithoutMessages[0];
                console.log('📝 Using first conversation as fallback:', targetConversation.id);
              }
              
              console.log('💬 Loading messages for target conversation:', targetConversation.id);
              setCurrentConversationId(targetConversation.id);
              
              // Load messages for the target conversation only
              try {
                const { data: messagesData } = await measureAsyncOperation(
                  () => db.getConversationMessages(targetConversation.id),
                  'Load current conversation messages'
                );
                console.log('💬 Messages loaded for conversation:', targetConversation.id, 'Count:', messagesData?.length || 0);
                
                setConversations(prev => prev.map(conv => 
                  conv.id === targetConversation.id 
                    ? { ...conv, messages: messagesData || [] }
                    : conv
                ));
              } catch (error) {
                console.error(`❌ Error loading messages for conversation ${targetConversation.id}:`, error);
              }
            } else {
              console.log('🆕 No conversations found, creating new chat...');
              // Create a new conversation if none exist
              handleNewChat(user.id);
            }
          }
        } catch (error) {
          console.error('❌ Error loading user data:', error);
          setLoadingError('Failed to load user data');
        } finally {
          console.log('✅ Setting isLoading to false - data load complete');
          setIsLoading(false);
        }
      } else if (!authLoading) {
        console.log('🚫 No user and auth not loading, setting isLoading to false');
        // If no user and auth is not loading, set isLoading to false
        setIsLoading(false);
      }
    }
    
    if (user) {
      console.log('🚀 Calling loadUserData...');
      loadUserData();
    } else if (!authLoading) {
      console.log('🚫 No user, auth not loading - setting isLoading to false directly');
      setIsLoading(false);
    } else {
      console.log('⏳ Waiting for auth to complete...');
    }
  }, [user, authLoading, measureAsyncOperation]);

  const loadUserConversations = useCallback(async (userId) => {
    try {
      setLoadingError(null); // Clear any previous errors
      
      // Improved error handling for conversation fetch
      let conversations = [];
      let error = null;
      
      try {
        const response = await db.getUserConversations(userId);
        conversations = response?.data || [];
        error = response?.error;
      } catch (fetchError) {
        console.error('Error fetching conversations:', fetchError);
        setLoadingError('Failed to fetch conversations: ' + fetchError.message);
        setConversations([]);
        setCurrentConversationId(null);
        return;
      }
      
      if (error) {
        console.error('Error loading conversations:', error);
        setLoadingError('Failed to load conversations: ' + error.message);
        // Set empty conversations instead of returning early
        setConversations([]);
        return;
      }

      if (conversations && conversations.length > 0) {
        try {
          // Only load messages for the first conversation initially (lazy loading)
          const firstConversation = conversations[0];
          const messagesResponse = await db.getConversationMessages(firstConversation.id);
          
          const conversationsWithMessages = conversations.map((conv, index) => ({
            ...conv,
            messages: index === 0 ? (messagesResponse?.data || []) : [] // Only load first conversation messages
          }));
          
          setConversations(conversationsWithMessages);
          setCurrentConversationId(firstConversation.id);
        } catch (messagesError) {
          console.error('Error loading conversation messages:', messagesError);
          // Set conversations without messages
          setConversations(conversations.map(conv => ({ ...conv, messages: [] })));
          if (conversations.length > 0) {
            setCurrentConversationId(conversations[0].id);
          }
          setLoadingError('Some conversation messages could not be loaded.');
        }
      } else {
        // Just set empty conversations - don't create a new chat automatically
        setConversations([]);
        setCurrentConversationId(null);
      }
    } catch (error) {
      console.error('Error loading user conversations:', error);
      // Set empty conversations on error
      setConversations([]);
      setCurrentConversationId(null);
      setLoadingError('Failed to load conversations: ' + error.message);
    }
  }, []);

  const handleSend = useCallback(async (message, setValue) => {
    if (!message.trim() || !currentConversationId || !user) return;

    const conversation = conversations.find(c => c.id === currentConversationId);
    if (!conversation) return;

    // Clear input
    setValue("");

    // Add user message
    const userMessage = {
      role: "user",
      content: message,
      created_at: new Date().toISOString()
    };

    // Save user message to database
    await db.createMessage(currentConversationId, userMessage);

    // Update local state
    const updatedConversations = conversations.map(c => {
      if (c.id === currentConversationId) {
        return {
          ...c,
          messages: [...c.messages, userMessage]
        };
      }
      return c;
    });
    setConversations(updatedConversations);

    // Generate and add assistant response
    try {
      // Prepare messages for OpenAI (include conversation history)
      const conversationMessages = [...conversation.messages, userMessage];
      
      const assistantContent = await generateAssistantReply(conversationMessages);
      
      const assistantMessage = {
        role: "assistant",
        content: assistantContent,
        created_at: new Date().toISOString()
      };

      // Save assistant message to database
      await db.createMessage(currentConversationId, assistantMessage);

      // Update local state
      setConversations(prev => prev.map(c => {
        if (c.id === currentConversationId) {
          return {
            ...c,
            messages: [...c.messages, assistantMessage]
          };
        }
        return c;
      }));

      // Update conversation title if it's the first message
      if (conversation.messages.length === 0) {
        const newTitle = await generateChatTitle(message);
        await db.updateConversation(currentConversationId, { title: newTitle });
        
        setConversations(prev => prev.map(c => {
          if (c.id === currentConversationId) {
            return { ...c, title: newTitle };
          }
          return c;
        }));
      }
    } catch (error) {
      console.error('Error generating assistant response:', error);
      
      // Add error message to conversation
      const errorMessage = {
        role: "assistant",
        content: "Sorry, I encountered an error while processing your message. Please try again.",
        created_at: new Date().toISOString()
      };
      
      // Save error message to database
      await db.createMessage(currentConversationId, errorMessage);
      
      // Update local state
      setConversations(prev => prev.map(c => {
        if (c.id === currentConversationId) {
          return {
            ...c,
            messages: [...c.messages, errorMessage]
          };
        }
        return c;
      }));
    }
  }, [conversations, currentConversationId, user]);

  const handleNewChat = useCallback(async (userId = user?.id) => {
    console.log('🆕 Creating new chat - user:', !!user, 'userId:', userId, 'user.id:', user?.id);
    
    if (!userId) {
      console.error('❌ Cannot create conversation: User ID is missing');
      setLoadingError('Authentication required to create conversations');
      return;
    }

    // Verify authentication state before creating conversation
    if (!user) {
      console.error('❌ Cannot create conversation: User object is missing');
      setLoadingError('Please sign in to create conversations');
      return;
    }

    const newConversation = {
      title: "New Chat",
      model: "gpt-4o-mini"
    };

    try {
      console.log('🔄 Attempting to create conversation with userId:', userId);
      const { data: createdConv, error } = await db.createConversation(userId, newConversation);
      if (error) {
        console.error('Error creating conversation:', error);
        
        // Handle specific RLS policy errors
        if (error.message?.includes('RLS') || error.message?.includes('policy')) {
          setLoadingError('Database access denied. Please check your permissions or contact support.');
        } else if (error.message?.includes('auth')) {
          setLoadingError('Authentication error. Please sign in again.');
        } else {
          setLoadingError('Failed to create new conversation: ' + error.message);
        }
        return;
      }

      const conversationWithMessages = {
        ...createdConv,
        messages: []
      };

      setConversations(prev => [conversationWithMessages, ...prev]);
      setCurrentConversationId(createdConv.id);
      
      // Save new conversation to localStorage
      if (userId) {
        localStorage.setItem(`lastConversationId_${userId}`, createdConv.id);
        console.log('💾 Saved new conversation ID to localStorage:', createdConv.id);
      }
      
      setSidebarOpen(false);
      
      // Clear any previous errors on success
      setLoadingError(null);
    } catch (error) {
      console.error('Error creating new chat:', error);
      setLoadingError('Unexpected error creating conversation');
    }
  }, [user]);

  const handleSelectConversation = useCallback(async (conversationId) => {
    const conversation = conversations.find(c => c.id === conversationId);
    
    // Lazy load messages if not already loaded
    if (conversation && conversation.messages.length === 0) {
      try {
        const messagesResponse = await measureAsyncOperation(
          () => db.getConversationMessages(conversationId),
          `Load messages for conversation ${conversationId}`
        );
        
        setConversations(prev => prev.map(c => 
          c.id === conversationId 
            ? { ...c, messages: messagesResponse?.data || [] }
            : c
        ));
      } catch (error) {
        console.error(`Error loading messages for conversation ${conversationId}:`, error);
      }
    }
    
    // Save selected conversation to localStorage
    if (user?.id) {
      localStorage.setItem(`lastConversationId_${user.id}`, conversationId);
      console.log('💾 Saved conversation ID to localStorage:', conversationId);
    }
    
    setCurrentConversationId(conversationId);
    setSidebarOpen(false);
  }, [conversations, measureAsyncOperation, user]);

  const handleDeleteConversation = useCallback(async (conversationId) => {
    if (conversations.length <= 1) return;
    
    try {
      const { error } = await db.deleteConversation(conversationId);
      if (error) {
        console.error('Error deleting conversation:', error);
        return;
      }

      setConversations(prev => prev.filter(c => c.id !== conversationId));
      
      if (conversationId === currentConversationId) {
        const remainingConversations = conversations.filter(c => c.id !== conversationId);
        setCurrentConversationId(remainingConversations[0]?.id);
      }
    } catch (error) {
      console.error('Error deleting conversation:', error);
    }
  }, [conversations, currentConversationId]);

  const handleToggleSidebar = useCallback(async () => {
    setSidebarOpen(!sidebarOpen);
  }, [sidebarOpen]);

  const handleLogout = useCallback(async () => {
    try {
      // Clear saved conversation from localStorage
      if (user?.id) {
        localStorage.removeItem(`lastConversationId_${user.id}`);
        console.log('🗑️ Cleared saved conversation ID from localStorage');
      }
      
      await signOut();
      setConversations([]);
      setCurrentConversationId(null);
      setSidebarOpen(false);
    } catch (error) {
      console.error('Error signing out:', error);
    }
  }, [signOut, user]);

  if (isLoading) {
    console.log('🔄 App: Showing initial loading screen - isLoading:', isLoading);
    return (
      <ThemeProvider>
        <div className="h-screen w-full flex items-center justify-center bg-gray-50">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
            <p className="text-gray-600">Loading...</p>
            <p className="text-xs text-gray-500 mt-2">Initial load: {isLoading ? 'Loading' : 'Done'}</p>
          </div>
        </div>
      </ThemeProvider>
    );
  }
  
  if (loadingError && user) {
    return (
      <ThemeProvider>
        <div className="h-screen w-full flex items-center justify-center bg-gray-50">
          <div className="text-center max-w-md p-6 bg-white rounded-xl shadow-lg">
            <div className="text-red-500 text-5xl mb-4">⚠️</div>
            <h2 className="text-xl font-bold text-gray-800 mb-2">Error Loading Data</h2>
            <p className="text-gray-600 mb-4">{loadingError}</p>
            <button 
              onClick={() => window.location.reload()} 
              className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
            >
              Refresh Page
            </button>
          </div>
        </div>
      </ThemeProvider>
    );
  }

  // Show auth screen if user is not authenticated and auth is not loading
  if (!user && !authLoading) {
    console.log('🔐 App: Showing auth screen - no user authenticated');
    return (
      <ThemeProvider>
        <AuthScreen />
      </ThemeProvider>
    );
  }

  // Show loading screen if auth is still loading or user exists but app data is loading
  if (authLoading || (user && isLoading)) {
    console.log('🔄 App: Showing auth/data loading screen - authLoading:', authLoading, 'user && isLoading:', user && isLoading);
    return (
      <ThemeProvider>
        <div className="h-screen w-full flex items-center justify-center bg-gray-50">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
            <p className="text-gray-600">
              {authLoading ? 'Authenticating...' : 'Loading your data...'}
            </p>
            <p className="text-xs text-gray-500 mt-2">Auth: {authLoading ? 'Loading' : 'Done'} | Data: {isLoading ? 'Loading' : 'Done'}</p>
          </div>
        </div>
      </ThemeProvider>
    );
  }

  // Only render main UI when user is authenticated and data is loaded
  if (!user) {
    console.log('🔐 App: Final auth check - showing auth screen');
    return (
      <ThemeProvider>
        <AuthScreen />
      </ThemeProvider>
    );
  }
  
  console.log('✅ App: Rendering main app interface');

  const currentConversation = conversations.find(c => c.id === currentConversationId);

  return (
    <ThemeProvider>
      <div className="h-screen w-full flex bg-gray-50">
        <ChatSidebar
          conversations={conversations}
          currentConversationId={currentConversationId}
          onSelectConversation={handleSelectConversation}
          onNewChat={() => handleNewChat()}
          onDeleteConversation={handleDeleteConversation}
          isOpen={sidebarOpen}
          onToggle={handleToggleSidebar}
        />
        <div className="flex-1 flex flex-col min-w-0">
          <ChatView 
            conversation={currentConversation} 
            onSend={handleSend}
            onToggleSidebar={handleToggleSidebar}
            user={user}
            onLogout={handleLogout}
          />
        </div>
      </div>
    </ThemeProvider>
  );
}
