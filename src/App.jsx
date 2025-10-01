import React, { useEffect, useRef, useState, lazy, Suspense, memo, useCallback, useMemo } from "react";
import { Send, Eye, EyeOff, User, Mail, Lock, Plus, MessageSquare, Menu, X, Edit3, Trash2, ChevronDown, ChevronLeft, ChevronRight, LogOut, Settings, UserCircle, Paperclip, FileText } from "lucide-react";
import { db } from './supabase';
import { useAuth } from './hooks/useAuth.jsx';
import { ThemeProvider } from './hooks/useTheme';
import { usePerformance, useComponentPerformance } from './hooks/usePerformance';
import AuthScreen from './components/AuthScreen';
import openaiService from './services/openai';
import AuthGate from './components/AuthGate'


// Import remark-gfm directly to avoid preset errors
import remarkGfm from 'remark-gfm';
const Logo = () => (
  <img src="src\assests\logo.jpg" alt="Company Logo" className="h-10 w-auto" />
);
// Lazy load heavy components
const ReactMarkdown = lazy(() => import('react-markdown'));
const ProfileSettingsModal = lazy(() => import('./components/ProfileSettingsModal'));
const PreferencesModal = lazy(() => import('./components/PreferencesModal'));

const DUMMY_CREDENTIALS = { email: "judicialgpt@gmail.com", password: "demo123" };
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
          className={`w-8 h-8 rounded-full flex items-center justify-center text-white text-sm font-semibold ${user?.profile_picture_url ? 'hidden' : ''
            }`}
          style={{ backgroundColor: 'rgb(33, 50, 87)' }}
        >
          {getInitials(user?.name || user?.email || 'User')}
        </div>
        <div className="hidden md:block text-left">
          <div className="text-sm font-medium text-black dark:text-gray-200">
            {user?.name || 'User'}
          </div>
          <div className="text-xs text-black dark:text-gray-200">
            {user?.email || 'No email'}
          </div>
        </div>
        <ChevronDown className={`h-4 w-4 text-gray-500 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''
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
                className={`w-10 h-10 rounded-full flex items-center justify-center text-white font-semibold ${user?.profile_picture_url ? 'hidden' : ''
                  }`}
                style={{ backgroundColor: 'rgb(33, 50, 87)' }}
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

// --- Chat Sidebar ---
const ChatSidebar = memo(function ChatSidebar({ conversations, currentConversationId, onSelectConversation, onNewChat, onDeleteConversation, onClearAll, onRenameConversation, isOpen, onToggle, user }) {
  const [editingId, setEditingId] = useState(null);
  const [editTitle, setEditTitle] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const renderCount = useComponentPerformance('ChatSidebar');

  const filteredConversations = useMemo(() => {
    return conversations.filter(conversation =>
      conversation.title.toLowerCase().includes(searchQuery.toLowerCase())
    );
  }, [searchQuery, conversations]);

  function handleEditStart(conversation) {
    setEditingId(conversation.id);
    setEditTitle(conversation.title);
  }

  function handleEditSave(conversationId) {
    const trimmed = editTitle.trim();
    if (trimmed) {
      onRenameConversation?.(conversationId, trimmed);
    }
    setEditingId(null);
    setEditTitle("");
  }

  function handleEditCancel() {
    setEditingId(null);
    setEditTitle("");
  }

  return (
    <>
      <div
        className={`fixed inset-0 bg-gray-500/50 z-40 lg:hidden transition-opacity duration-300 ease-out ${isOpen ? 'opacity-50' : 'opacity-0 pointer-events-none'
          }`}
      />
      <div
        className={`fixed inset-y-0 left-0 z-50 w-80 bg-white text-gray-800 transform transition-all duration-300 ease-out shadow-2xl lg:shadow-none border-r border-gray-300 ${isOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
      >
        <div className="flex flex-col h-full">
          <div className="p-4 border-b border-gray-300">
            <div className="flex items-center justify-between mb-4">
              <link rel="icon" type="image/png" href="src\assests\official logo.png" />
              <Logo />
              <h2 className="text-lg font-semibold text-gray-800">Judicial GPT</h2>
              <button
                onClick={onToggle}
                className="p-2 hover:bg-gray-200 rounded-full transition-colors duration-200"
                title={isOpen ? 'Collapse sidebar' : 'Expand sidebar'}
                aria-label={isOpen ? 'Collapse sidebar' : 'Expand sidebar'}
              >
                {isOpen ? (
                  <ChevronLeft className="h-5 w-5 text-gray-600" />
                ) : (
                  <ChevronRight className="h-5 w-5 text-gray-600" />
                )}
              </button>
            </div>
            <button
              onClick={onNewChat}
              className="w-full flex items-center gap-3 px-3 py-2 bg-gray-100 text-gray-800 hover:bg-gray-200 rounded-lg transition-colors duration-200 font-medium"
            >
              <Plus className="h-4 w-4 text-gray-600" />
              <span>New chat</span>
            </button>
          </div>
          <div className="relative px-4 mb-4">
            <input
              type="text"
              placeholder="Search conversations"
              className="w-full px-4 py-2 bg-gray-100 text-gray-800 rounded-lg border border-gray-300 focus:ring-2 focus:ring-gray-400 focus:outline-none placeholder-gray-500"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
          <div className="flex-1 overflow-y-auto p-2">
            {filteredConversations.map((conversation) => (
              <div
                key={conversation.id}
                className={`group relative mb-1 rounded-lg transition-colors duration-200 ${conversation.id === currentConversationId
                  ? 'bg-gray-100 border border-gray-300'
                  : 'hover:bg-gray-200'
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
                      className="w-full bg-gray-100 text-gray-800 px-2 py-1 rounded text-sm focus:outline-none focus:ring-2 focus:ring-gray-400 border border-gray-300"
                      autoFocus
                    />
                  </div>
                ) : (
                  <button
                    onClick={() => onSelectConversation(conversation.id)}
                    className="w-full text-left p-3 flex items-center gap-3"
                  >
                    <MessageSquare className="h-4 w-4 flex-shrink-0 text-gray-600" />
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-medium text-gray-800 truncate">
                        {conversation.title}
                      </div>
                      <div className="text-xs text-gray-600 truncate">
                        {new Date(conversation.createdAt).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </div>
                    </div>
                  </button>
                )}
                {editingId !== conversation.id && (
                  <div className="absolute right-2 bottom-0.5 transform -translate-y-1/4 opacity-0 group-hover:opacity-100 transition-opacity duration-200 flex gap-1">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleEditStart(conversation);
                      }}
                      className="p-1 hover:bg-gray-300 rounded"
                      title="Edit title"
                    >
                      <Edit3 className="h-3 w-3 text-gray-600" />
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteConversation(conversation.id);
                      }}
                      className="p-1 hover:bg-gray-300 rounded"
                      title="Delete chat"
                    >
                      <Trash2 className="h-3 w-3 text-gray-600" />
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
          <div className="p-4 border-t border-gray-300">
            <div className="flex items-center justify-between">
              <div className="text-xs text-gray-600">
                {filteredConversations.length} conversation{filteredConversations.length !== 1 ? 's' : ''}
              </div>
              <button
                onClick={onClearAll}
                className="text-xs text-gray-600 hover:text-gray-700"
              >
                Clear all
              </button>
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
  const [selectedFile, setSelectedFile] = useState(null);
  const [isProcessingPDF, setIsProcessingPDF] = useState(false);
  const fileInputRef = useRef(null);
  const endRef = useRef(null);

  const renderCount = useComponentPerformance('ChatView');
  const memoizedMessages = useMemo(() => {
    return conversation?.messages || [];
  }, [conversation?.messages]);

  useEffect(() => {
    if (conversation?.messages) {
      endRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [conversation?.messages]);

  const handleFileSelect = async (event) => {
    const file = event.target.files[0];
    if (file && file.type === 'application/pdf') {
      setSelectedFile(file);
      setIsProcessingPDF(true);
      setTimeout(() => {
        setIsProcessingPDF(false);
      }, 1500);
    } else if (file) {
      alert('Please select a PDF file only.');
      event.target.value = '';
    }
  };

  const clearSelectedFile = () => {
    setSelectedFile(null);
    setValue("");
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const triggerFileSelect = () => {
    fileInputRef.current?.click();
  };

  const handleSend = async () => {
    if (selectedFile) {
      setIsProcessingPDF(true);
      try {
        const pdfContent = await openaiService.readPDFContent(selectedFile);
        const userQuestion = value.replace(`📄 ${selectedFile.name} selected - `, '').trim() || "Please explain what's in this PDF document.";
        const displayMessage = `📄 Uploaded PDF: ${selectedFile.name}\n\n ${userQuestion}`;
        const enhancedMessage = `PDF Content from "${selectedFile.name}":\n\n${pdfContent}\n\nUser Question: ${userQuestion}`;
        onSend(enhancedMessage, setValue, displayMessage);
        setSelectedFile(null);
        if (fileInputRef.current) {
          fileInputRef.current.value = '';
        }
      } catch (error) {
        console.error('PDF processing failed:', error);
        const errorMessage = `❌ Failed to process PDF "${selectedFile.name}": ${error.message}`;
        onSend(errorMessage, setValue);
        setSelectedFile(null);
        if (fileInputRef.current) {
          fileInputRef.current.value = '';
        }
      } finally {
        setIsProcessingPDF(false);
      }
    } else if (value.trim()) {
      onSend(value, setValue);
    }
  };

  return (
    <div className="flex-1 flex flex-col h-full bg-white">
      <div className="p-4 border-b border-gray-300 bg-white text-gray-800 flex items-center justify-between flex-shrink-0">
        <div className="flex-1">
          <h1 className="font-semibold text-gray-800">
            {conversation?.title || 'New Chat'}
          </h1>
          <p className="text-sm text-gray-600">
            {memoizedMessages.length} message{memoizedMessages.length !== 1 ? 's' : ''}
          </p>
        </div>
        <UserProfileDropdown user={user} onLogout={onLogout} />
      </div>
      <div className="flex-1 overflow-y-auto p-4">
        {memoizedMessages.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-center">
            <MessageSquare className="h-12 w-12 text-gray-600 mb-4" />
            <h2 className="text-xl font-semibold text-gray-700 mb-2">
              {`How can I help${user?.name ? `, ${user.name}` : ''}?`}
            </h2>
            <p className="text-gray-600">Type a message or upload a PDF to start.</p>
          </div>
        ) : (
          <div className="max-w-3xl mx-auto space-y-4">
            {memoizedMessages.map((m, i) => (
              <div
                key={i}
                className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[80%] px-4 py-2 rounded-lg ${m.role === 'user'
                    ? 'bg-gray-200 text-gray-800'
                    : 'bg-gray-100 text-gray-700'
                    }`}
                >
                  <Suspense fallback={<div className="animate-pulse bg-gray-300 h-4 rounded"></div>}>
                    <ReactMarkdown
                      remarkPlugins={[remarkGfm]}
                      className="prose prose-sm max-w-none text-gray-700"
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
      <div className="p-4 border-t border-gray-300 bg-white flex-shrink-0">
        <div className="max-w-3xl mx-auto">
          {selectedFile && (
            <div className="mb-3 p-2 bg-gray-100 border border-gray-300 rounded-lg flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FileText className="h-4 w-4 text-gray-600" />
                <span className="text-sm text-gray-700">
                  {selectedFile.name} ({(selectedFile.size / 1024 / 1024).toFixed(2)} MB)
                </span>
                {isProcessingPDF && (
                  <div className="animate-spin h-4 w-4 border-2 border-gray-600 border-t-transparent rounded-full"></div>
                )}
              </div>
              <button
                onClick={clearSelectedFile}
                className="text-gray-600 hover:text-gray-800"
                title="Remove file"
                disabled={isProcessingPDF}
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )}
          <div className="flex gap-2 items-center">
            <button
              onClick={triggerFileSelect}
              className="p-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors"
              title="Attach PDF"
              disabled={isProcessingPDF}
            >
              <Paperclip className="h-5 w-5 text-gray-600" />
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,application/pdf"
              onChange={handleFileSelect}
              className="hidden"
            />
            <textarea
              value={value}
              onChange={(e) => setValue(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleSend();
                }
              }}
              placeholder={selectedFile ? `Ask about ${selectedFile.name}...` : 'Type a message...'}
              className="flex-1 px-4 py-2 bg-gray-100 text-gray-800 border border-gray-300 rounded-lg focus:ring-2 focus:ring-gray-400 focus:outline-none placeholder-gray-500 resize-none disabled:opacity-50"
              rows={1}
              style={{ minHeight: '40px', maxHeight: '100px' }}
              disabled={isProcessingPDF}
            />
            <button
              onClick={handleSend}
              disabled={(!value.trim() && !selectedFile) || isProcessingPDF}
              className={`p-2 rounded-lg transition-colors ${(value.trim() || selectedFile) && !isProcessingPDF
                ? 'bg-gray-200 text-gray-800 hover:bg-gray-300'
                : 'bg-gray-200 text-gray-500 cursor-not-allowed'
                }`}
            >
              {isProcessingPDF ? (
                <div className="animate-spin h-5 w-5 border-2 border-gray-600 border-t-transparent rounded-full"></div>
              ) : (
                <Send className="h-5 w-5 text-gray-600" />
              )}
            </button>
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
  const [sidebarOpen, setSidebarOpen] = useState(true);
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

  const handleSend = useCallback(async (message, setValue, displayMessage = null) => {
    if (!message.trim() || !currentConversationId || !user) return;

    const conversation = conversations.find(c => c.id === currentConversationId);
    if (!conversation) return;

    // Clear input
    setValue("");

    // Add user message (use displayMessage for chat display, full message for AI processing)
    const userMessage = {
      role: "user",
      content: displayMessage || message, // Show displayMessage in chat if provided
      created_at: new Date().toISOString()
    };

    // Save user message to database (save the display version)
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

    // If this is the first message in the conversation, set the title immediately from it
    try {
      if (conversation.messages.length === 0) {
        const firstLine = (displayMessage || message).split('\n')[0].trim();
        const initialTitle = firstLine.length > 60 ? firstLine.slice(0, 60) + '…' : firstLine;
        if (initialTitle) {
          // Persist to DB
          await db.updateConversation(currentConversationId, { title: initialTitle });
          // Update local state immediately
          setConversations(prev => prev.map(c =>
            c.id === currentConversationId ? { ...c, title: initialTitle } : c
          ));
        }
      }
    } catch (titleError) {
      console.error('Failed to set initial title from first message:', titleError);
    }

    // Generate and add assistant response
    try {
      // Prepare messages for OpenAI (use full message content for AI processing)
      const conversationMessages = [...conversation.messages, {
        role: "user",
        content: message, // Use full message content for AI processing
        created_at: new Date().toISOString()
      }];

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

      // Do not auto-generate or overwrite the title here; it's set immediately above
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

    // Fixed: Remove 'model' field as it doesn't exist in the database
    const newConversation = {
      title: "New Chat"
      // Removed 'model' field - this was causing the database error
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

      // Add model field here for UI purposes only (not stored in database)
      const conversationWithMessages = {
        ...createdConv,
        messages: [],
        model: "gpt-4o-mini" // Add this for UI display, but it's not stored in DB
      };

      setConversations(prev => [conversationWithMessages, ...prev]);
      setCurrentConversationId(createdConv.id);

      // Save new conversation to localStorage
      if (userId) {
        localStorage.setItem(`lastConversationId_${userId}`, createdConv.id);
        console.log('💾 Saved new conversation ID to localStorage:', createdConv.id);
      }

      // Do not auto-close sidebar; leave control to the fixed toggle button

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

  const handleRenameConversation = useCallback(async (conversationId, newTitle) => {
    try {
      const { error } = await db.updateConversation(conversationId, { title: newTitle });
      if (error) {
        console.error('Error renaming conversation:', error);
        return;
      }
      setConversations(prev => prev.map(c => c.id === conversationId ? { ...c, title: newTitle } : c));
    } catch (e) {
      console.error('Unexpected error renaming conversation:', e);
    }
  }, []);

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
    } catch (error) {
      console.error('Error signing out:', error);
    }
  }, [signOut, user]);

  if (isLoading) {
    console.log('🔄 App: Showing initial loading screen - isLoading:', isLoading);
    return (
      <ThemeProvider>
        <div className="h-screen w-full flex items-center justify-center bg-gray-50 dark:bg-gray-900">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
            <p className="text-gray-600 dark:text-gray-300">Loading...</p>
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-2">Initial load: {isLoading ? 'Loading' : 'Done'}</p>
          </div>
        </div>
      </ThemeProvider>
    );
  }

  if (loadingError && user) {
    return (
      <ThemeProvider>
        <div className="h-screen w-full flex items-center justify-center bg-gray-50 dark:bg-gray-900">
          <div className="text-center max-w-md p-6 bg-white dark:bg-gray-800 rounded-xl shadow-lg">
            <div className="text-red-500 text-5xl mb-4">⚠️</div>
            <h2 className="text-xl font-bold text-gray-800 dark:text-white mb-2">Error Loading Data</h2>
            <p className="text-gray-600 dark:text-gray-300 mb-4">{loadingError}</p>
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
        <div className="h-screen w-full flex items-center justify-center bg-gray-50 dark:bg-gray-900">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
            <p className="text-gray-600 dark:text-gray-300">
              {authLoading ? 'Authenticating...' : 'Loading your data...'}
            </p>
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-2">Auth: {authLoading ? 'Loading' : 'Done'} | Data: {isLoading ? 'Loading' : 'Done'}</p>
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
      <div className="h-screen w-full flex bg-gray-50 dark:bg-gray-900">
        {/* Show the opener arrow only when sidebar is closed */}
        {!sidebarOpen && (
          <button
            onClick={handleToggleSidebar}
            aria-label="Open sidebar"
            title="Open sidebar"
            className="fixed left-2 top-1/2 -translate-y-1/2 z-50 p-2 rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 shadow hover:bg-gray-100 dark:hover:bg-gray-700"
          >
            <ChevronRight className="h-5 w-5 text-gray-900 dark:text-white" />
          </button>
        )}
        <ChatSidebar
          conversations={conversations}
          currentConversationId={currentConversationId}
          onSelectConversation={handleSelectConversation}
          onNewChat={() => handleNewChat(user?.id)}
          onDeleteConversation={handleDeleteConversation}
          onRenameConversation={handleRenameConversation}
          onClearAll={async () => {
            try {
              const ids = conversations.map(c => c.id);
              for (const id of ids) {
                await db.deleteConversation(id);
              }
              setConversations([]);
              setCurrentConversationId(null);
            } catch (e) {
              console.error('Failed to clear all conversations', e);
            }
          }}
          isOpen={sidebarOpen}
          onToggle={handleToggleSidebar}
          user={user}
        />
        <div className={`flex-1 flex flex-col min-w-0 transition-all duration-300 ${sidebarOpen ? 'lg:ml-80' : 'ml-0'}`}>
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