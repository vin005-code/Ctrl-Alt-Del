
import { useState, useRef, useEffect, Children } from 'react'
import axios from 'axios'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter'
import {
  Bot, Send, Code2, FolderSearch, History, Play, Plus,
  Terminal, User, Loader2, Copy, Check, MessageSquare,
  MoreHorizontal, Pencil, Trash2, X
} from 'lucide-react'
import './App.css'

const API = 'http://127.0.0.1:8000/api/agent'
const STORAGE_KEY = 'ctrl-alt-del-active-session'

const monochromeTheme = {
  'code[class*="language-"]': {
    color: '#eeeeee',
    background: '#090909',
    fontFamily: 'Menlo, Monaco, monospace',
    fontSize: '13px'
  },
  'pre[class*="language-"]': {
    color: '#eeeeee',
    background: '#090909',
    margin: 0,
    padding: '16px',
    overflow: 'auto'
  },
  comment: { color: '#777777' },
  punctuation: { color: '#aaaaaa' },
  keyword: { color: '#ffffff', fontWeight: 'bold' },
  string: { color: '#cccccc' },
  function: { color: '#eeeeee' },
  number: { color: '#bbbbbb' },
  operator: { color: '#999999' },
  boolean: { color: '#ffffff' },
  className: { color: '#dddddd' }
}


// MARKDOWN CODE BLOCK

function MarkdownCodeBlock({ children, className }) {
  const [copied, setCopied] = useState(false)

  const language = className?.replace('language-', '') || 'text'
  const code = String(children).replace(/\n$/, '')

  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(code)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {
      setCopied(false)
    }
  }

  return (
    <div className="markdown-code">
      <div className="code-toolbar">
        <span>{language}</span>
        <button type="button" onClick={copyCode}>
          {copied ? <Check size={14} /> : <Copy size={14} />}
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>

      <SyntaxHighlighter
        language={language === 'text' ? 'plaintext' : language}
        style={monochromeTheme}
        PreTag="div"
      >
        {code}
      </SyntaxHighlighter>
    </div>
  )
}


// MARKDOWN MESSAGE

function MarkdownMessage({ content }) {
  return (
    <div className="markdown-content">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          pre({ children }) {
            const child = Children.toArray(children)[0]

            if (child?.props) {
              return (
                <MarkdownCodeBlock className={child.props.className}>
                  {child.props.children}
                </MarkdownCodeBlock>
              )
            }

            return <pre>{children}</pre>
          },
          code({ className, children, ...props }) {
            return (
              <code className={className || 'inline-code'} {...props}>
                {children}
              </code>
            )
          }
        }}
      >
        {content || ''}
      </ReactMarkdown>
    </div>
  )
}


// MAIN APP

function App() {
  const [activeTab, setActiveTab] = useState('chat')

  const [prompt, setPrompt] = useState('')
  const [messages, setMessages] = useState([])
  const [sessionId, setSessionId] = useState(null)

  const [chats, setChats] = useState([])
  const [chatMenuId, setChatMenuId] = useState(null)
  const [editingChatId, setEditingChatId] = useState(null)
  const [editingTitle, setEditingTitle] = useState('')

  const [loading, setLoading] = useState(false)
  const [loadingChats, setLoadingChats] = useState(true)

  const [code, setCode] = useState(
    "print('Hello from Ctrl+Alt+Del!')"
  )
  const [execution, setExecution] = useState(null)

  const [projectPath, setProjectPath] = useState('Ctrl-Alt-Del')
  const [projectResult, setProjectResult] = useState(null)

  const [history, setHistory] = useState([])
  const [tasks, setTasks] = useState([])

  const messagesEndRef = useRef(null)


  // SCROLL TO LATEST MESSAGE

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({
      behavior: 'smooth',
      block: 'end'
    })
  }, [messages, loading])


  // LOAD ALL SAVED CHATS

  const refreshChats = async () => {
    try {
      const response = await axios.get(`${API}/chats`)
      const savedChats = response.data.chats || []
      setChats(savedChats)
      return savedChats
    } catch (error) {
      console.error('Could not load chats:', error)
      return []
    }
  }


  // RENAME CHAT

  const startRenameChat = (chat) => {
    setEditingChatId(chat.session_id)
    setEditingTitle(chat.title || '')
    setChatMenuId(null)
  }

  const saveChatRename = async (id) => {
    const title = editingTitle.trim()

    if (!title) {
      alert('Chat title cannot be empty.')
      return
    }

    try {
      const response = await axios.put(
        `${API}/chats/${encodeURIComponent(id)}`,
        { title }
      )

      if (response.data.status !== 'success') {
        throw new Error(
          response.data.message || 'Could not rename chat.'
        )
      }

      setEditingChatId(null)
      setEditingTitle('')
      await refreshChats()
    } catch (error) {
      alert(
        error.response?.data?.message ||
        error.message ||
        'Could not rename chat.'
      )
    }
  }


  // DELETE CHAT

  const removeChat = async (chat) => {
    const confirmed = window.confirm(
      `Delete "${chat.title || 'New Chat'}"? This will permanently delete its messages.`
    )

    if (!confirmed) return

    try {
      const response = await axios.delete(
        `${API}/chats/${encodeURIComponent(chat.session_id)}`
      )

      if (response.data.status !== 'success') {
        throw new Error(
          response.data.message || 'Could not delete chat.'
        )
      }

      if (sessionId === chat.session_id) {
        setSessionId(null)
        setMessages([])
        setPrompt('')
        setHistory([])
        setProjectResult(null)
        localStorage.removeItem(STORAGE_KEY)
      }

      setChatMenuId(null)
      setEditingChatId(null)

      await refreshChats()
    } catch (error) {
      alert(
        error.response?.data?.message ||
        error.message ||
        'Could not delete chat.'
      )
    }
  }


  // LOAD ONE CONVERSATION

  const openChat = async (id) => {
    if (!id || loading) return

    setLoading(true)
    setActiveTab('chat')
    setPrompt('')
    setSessionId(id)

    localStorage.setItem(STORAGE_KEY, id)

    try {
      const response = await axios.get(
        `${API}/history/${encodeURIComponent(id)}`
      )

      setMessages(response.data.messages || [])
    } catch (error) {
      console.error('Could not load conversation:', error)
      setMessages([])
    } finally {
      setLoading(false)
    }
  }


  // RESTORE LAST CHAT AFTER REFRESH

  useEffect(() => {
    const restoreLastChat = async () => {
      setLoadingChats(true)

      try {
        const savedChats = await refreshChats()

        if (savedChats.length === 0) {
          setSessionId(null)
          setMessages([])
          localStorage.removeItem(STORAGE_KEY)
          return
        }

        const storedSession = localStorage.getItem(STORAGE_KEY)

        const selectedChat =
          savedChats.find(
            chat => chat.session_id === storedSession
          ) || savedChats[0]

        await openChat(selectedChat.session_id)
      } catch (error) {
        console.error('Could not restore chat:', error)
      } finally {
        setLoadingChats(false)
      }
    }

    restoreLastChat()
  }, [])


  // NEW CHAT

  const newChat = () => {
    setMessages([])
    setSessionId(null)
    setPrompt('')
    setHistory([])
    setProjectResult(null)
    setEditingChatId(null)
    setChatMenuId(null)

    localStorage.removeItem(STORAGE_KEY)

    setActiveTab('chat')
  }


  // SEND MESSAGE

  const sendMessage = async () => {
    if (!prompt.trim() || loading) return

    const userPrompt = prompt.trim()
    setPrompt('')

    setMessages(previous => [
      ...previous,
      {
        role: 'user',
        content: userPrompt
      }
    ])

    setLoading(true)

    try {
      const response = await axios.post(`${API}/ask`, {
        prompt: userPrompt,
        project_path: projectPath,
        session_id: sessionId
      })

      const data = response.data

      if (data.session_id) {
        setSessionId(data.session_id)
        localStorage.setItem(STORAGE_KEY, data.session_id)
      }

      const answer =
        data.response ||
        data.result?.ai_analysis ||
        data.result?.message ||
        JSON.stringify(data.result || data, null, 2)

      setMessages(previous => [
        ...previous,
        {
          role: 'assistant',
          content: answer
        }
      ])

      await refreshChats()
    } catch (error) {
      setMessages(previous => [
        ...previous,
        {
          role: 'assistant',
          content:
            error.response?.data?.detail ||
            'Could not connect to the backend. Make sure FastAPI is running on port 8000.'
        }
      ])
    } finally {
      setLoading(false)
    }
  }


  // CODE EXECUTION

  const runCode = async () => {
    if (loading) return

    setLoading(true)
    setExecution(null)

    try {
      const response = await axios.post(`${API}/execute`, {
        code
      }, {
        timeout: 30000
      })

      setExecution(response.data)
    } catch (error) {
      setExecution({
        success: false,
        output: '',
        error: error.code === 'ECONNABORTED'
          ? 'Code execution timed out. Check that Docker is running, then try again.'
          : error.response?.data?.detail || error.message
      })
    } finally {
      setLoading(false)
    }
  }


  // PROJECT ANALYSIS

  const analyzeProject = async () => {
    if (loading || !projectPath.trim()) return

    setLoading(true)
    setProjectResult(null)

    try {
      const response = await axios.post(`${API}/ask`, {
        prompt: 'Analyze my project',
        project_path: projectPath,
        session_id: sessionId
      })

      const data = response.data

      if (data.session_id) {
        setSessionId(data.session_id)
        localStorage.setItem(STORAGE_KEY, data.session_id)
      }

      setProjectResult(
        data.result?.ai_analysis ||
        data.response ||
        data.result?.message ||
        JSON.stringify(data, null, 2)
      )

      await refreshChats()
    } catch (error) {
      setProjectResult(
        error.response?.data?.detail ||
        'Could not analyze the project. Check that the backend and n8n are running.'
      )
    } finally {
      setLoading(false)
    }
  }


  // CONVERSATION HISTORY

  const loadHistory = async () => {
    if (!sessionId) {
      setHistory([])
      return
    }

    setLoading(true)

    try {
      const response = await axios.get(
        `${API}/history/${encodeURIComponent(sessionId)}`
      )

      setHistory(response.data.messages || [])
    } catch {
      setHistory([])
    } finally {
      setLoading(false)
    }
  }


  // AGENT TASKS

  const loadTasks = async () => {
    setLoading(true)

    try {
      const response = await axios.get(`${API}/tasks`)
      setTasks(response.data.tasks || [])
    } catch {
      setTasks([])
    } finally {
      setLoading(false)
    }
  }


  // NAVIGATION

  const changeTab = (tab) => {
    setActiveTab(tab)

    if (tab === 'history') loadHistory()
    if (tab === 'tasks') loadTasks()
  }


  // USER INTERFACE

  return (
    <div className="app">

      {/* SIDEBAR */}

      <aside className="sidebar">

        <div className="brand">
          <div className="brand-icon">
            <Bot size={22} />
          </div>
          <span>Ctrl+Alt+Del</span>
        </div>

        <button className="new-chat-button" onClick={newChat}>
          <Plus size={17} />
          New Chat
        </button>


        {/* NAVIGATION */}

        <div className="nav-section">

          <p className="nav-heading">WORKSPACE</p>

          <button
            className={activeTab === 'chat' ? 'nav-item active' : 'nav-item'}
            onClick={() => changeTab('chat')}
          >
            <Bot size={18} />
            AI Assistant
          </button>

          <button
            className={activeTab === 'execute' ? 'nav-item active' : 'nav-item'}
            onClick={() => changeTab('execute')}
          >
            <Code2 size={18} />
            Code Execution
          </button>

          <button
            className={activeTab === 'analysis' ? 'nav-item active' : 'nav-item'}
            onClick={() => changeTab('analysis')}
          >
            <FolderSearch size={18} />
            Project Analysis
          </button>

          <p className="nav-heading secondary-heading">
            MANAGEMENT
          </p>

          <button
            className={activeTab === 'history' ? 'nav-item active' : 'nav-item'}
            onClick={() => changeTab('history')}
          >
            <History size={18} />
            Conversation History
          </button>

          <button
            className={activeTab === 'tasks' ? 'nav-item active' : 'nav-item'}
            onClick={() => changeTab('tasks')}
          >
            <Terminal size={18} />
            Agent Tasks
          </button>

        </div>


        {/* SAVED CONVERSATIONS */}

        <div className="saved-chats">

          <div className="saved-chats-heading">
            <span>YOUR CHATS</span>

            <button
              type="button"
              title="Refresh conversations"
              onClick={refreshChats}
            >
              <History size={14} />
            </button>
          </div>

          <div className="saved-chats-list">

            {loadingChats ? (
              <p className="chat-list-message">
                Loading conversations...
              </p>
            ) : chats.length > 0 ? (

              chats.map(chat => (

                <div
                  key={chat.session_id}
                  className={
                    sessionId === chat.session_id && activeTab === 'chat'
                      ? 'saved-chat-row selected'
                      : 'saved-chat-row'
                  }
                >

                  {editingChatId === chat.session_id ? (

                    <div className="saved-chat-rename">
                      <input
                        autoFocus
                        value={editingTitle}
                        maxLength={100}
                        onChange={event => setEditingTitle(event.target.value)}
                        onKeyDown={event => {
                          if (event.key === 'Enter') {
                            saveChatRename(chat.session_id)
                          }

                          if (event.key === 'Escape') {
                            setEditingChatId(null)
                          }
                        }}
                      />

                      <button
                        type="button"
                        title="Save title"
                        onClick={() => saveChatRename(chat.session_id)}
                      >
                        <Check size={14} />
                      </button>

                      <button
                        type="button"
                        title="Cancel rename"
                        onClick={() => setEditingChatId(null)}
                      >
                        <X size={14} />
                      </button>
                    </div>

                  ) : (

                    <>
                      <button
                        type="button"
                        className="saved-chat-item"
                        onClick={() => openChat(chat.session_id)}
                        title={chat.title}
                        disabled={loading}
                      >
                        <MessageSquare size={15} />
                        <span>{chat.title || 'New Chat'}</span>
                      </button>

                      <div className="saved-chat-actions">

                        <button
                          type="button"
                          title="Chat options"
                          aria-label={`Options for ${chat.title || 'chat'}`}
                          onClick={() => setChatMenuId(
                            chatMenuId === chat.session_id
                              ? null
                              : chat.session_id
                          )}
                        >
                          <MoreHorizontal size={17} />
                        </button>

                        {chatMenuId === chat.session_id && (

                          <div className="saved-chat-menu">

                            <button
                              type="button"
                              onClick={() => startRenameChat(chat)}
                            >
                              <Pencil size={14} />
                              Rename
                            </button>

                            <button
                              type="button"
                              onClick={() => removeChat(chat)}
                            >
                              <Trash2 size={14} />
                              Delete
                            </button>

                          </div>

                        )}

                      </div>
                    </>

                  )}

                </div>

              ))

            ) : (

              <p className="chat-list-message">
                No saved conversations yet.
              </p>

            )}

          </div>

        </div>


        {/* SIDEBAR FOOTER */}

        <div className="sidebar-bottom">
          <div className="status-indicator">
            <span className="status-dot" />
            Local Agent
          </div>
          <p>Powered by Ollama</p>
        </div>

      </aside>


      {/* MAIN CONTENT */}

      <main className="main">

        <header className="topbar">

          <div>
            <h2>
              {{
                chat: 'AI Assistant',
                execute: 'Code Execution',
                analysis: 'Project Analysis',
                history: 'Conversation History',
                tasks: 'Agent Tasks'
              }[activeTab]}
            </h2>

            <p>Your local AI coding workspace</p>
          </div>

          <div className="topbar-status">
            <span className="status-dot" />
            System Ready
          </div>

        </header>


        <section className="content">


          {/* CHAT PAGE */}

          {activeTab === 'chat' && (

            <div className="chat-layout">

              <div className="messages">

                {messages.length === 0 && (

                  <div className="welcome">
                    <div className="welcome-icon">
                      <Bot size={34} />
                    </div>

                    <h1>How can I help you code?</h1>

                    <p>
                      Ask coding questions, debug errors, or analyze your project.
                    </p>
                  </div>

                )}

                {messages.map((message, index) => (

                  <div
                    className={`message-row ${message.role}`}
                    key={message.id || index}
                  >

                    <div className="message-avatar">
                      {message.role === 'user'
                        ? <User size={17} />
                        : <Bot size={17} />}
                    </div>

                    <div className="message-body">

                      <span className="message-author">
                        {message.role === 'user' ? 'You' : 'Assistant'}
                      </span>

                      <MarkdownMessage content={message.content} />

                    </div>

                  </div>

                ))}

                {loading && (
                  <div className="loading-message">
                    <Loader2 size={18} className="spin" />
                    <span>Thinking...</span>
                  </div>
                )}

                <div ref={messagesEndRef} />

              </div>


              {/* MESSAGE INPUT */}

              <div className="chat-composer">

                <textarea
                  value={prompt}
                  onChange={event => setPrompt(event.target.value)}
                  onKeyDown={event => {
                    if (event.key === 'Enter' && !event.shiftKey) {
                      event.preventDefault()
                      sendMessage()
                    }
                  }}
                  placeholder="Ask your coding question..."
                  rows={2}
                />

                <button
                  className="send-button"
                  onClick={sendMessage}
                  disabled={!prompt.trim() || loading}
                >
                  <Send size={18} />
                </button>

              </div>

              <p className="composer-note">
                Ctrl+Alt+Del can help with coding and technology-related questions.
              </p>

            </div>

          )}


          {/* CODE EXECUTION PAGE */}

          {activeTab === 'execute' && (

            <div className="tool-page">

              <div className="tool-heading">

                <div>
                  <h1>Code Execution</h1>
                  <p>Run Python code inside an isolated Docker container.</p>
                </div>

                <button
                  className="primary-button"
                  onClick={runCode}
                  disabled={loading}
                >
                  {loading
                    ? <Loader2 size={16} className="spin" />
                    : <Play size={16} />}

                  Run Code
                </button>

              </div>


              <div className="editor-panel">

                <div className="panel-header">
                  <span>main.py</span>
                  <span>Python</span>
                </div>

                <textarea
                  className="code-editor"
                  value={code}
                  onChange={event => setCode(event.target.value)}
                  spellCheck="false"
                />

              </div>


              <div className="output-panel">

                <div className="panel-header">

                  <span>
                    <Terminal size={15} />
                    Output
                  </span>

                  {execution && (
                    <span>
                      {execution.success ? 'Completed' : 'Failed'}
                    </span>
                  )}

                </div>

                {execution ? (

                  <pre className="execution-output">
                    {execution.output || execution.error || 'No output'}
                  </pre>

                ) : (

                  <p className="empty-output">
                    Run your code to see the output here.
                  </p>

                )}

              </div>

            </div>

          )}


          {/* PROJECT ANALYSIS PAGE */}

          {activeTab === 'analysis' && (

            <div className="tool-page">

              <div className="tool-heading">
                <div>
                  <h1>Project Analysis</h1>
                  <p>
                    Analyze your project using the local AI agent and n8n workflow.
                  </p>
                </div>
              </div>


              <div className="input-panel">

                <label>Project path</label>

                <input
                  value={projectPath}
                  onChange={event => setProjectPath(event.target.value)}
                  placeholder="Enter project folder path"
                />

                <button
                  className="primary-button"
                  onClick={analyzeProject}
                  disabled={loading || !projectPath.trim()}
                >
                  {loading
                    ? <Loader2 size={16} className="spin" />
                    : <FolderSearch size={16} />}

                  Analyze Project
                </button>

              </div>


              {projectResult && (

                <div className="result-panel">

                  <div className="panel-header">
                    <span>Analysis Report</span>
                  </div>

                  <MarkdownMessage content={projectResult} />

                </div>

              )}

            </div>

          )}


          {/* CONVERSATION HISTORY PAGE */}

          {activeTab === 'history' && (

            <div className="tool-page">

              <div className="tool-heading">

                <div>
                  <h1>Conversation History</h1>
                  <p>Messages from your current conversation session.</p>
                </div>

                <button
                  className="secondary-button"
                  onClick={loadHistory}
                >
                  <History size={16} />
                  Refresh
                </button>

              </div>


              {history.length > 0 ? (

                <div className="history-list">

                  {history.map((item, index) => (

                    <div className="history-item" key={item.id || index}>

                      <strong>{item.role || 'Message'}</strong>

                      <MarkdownMessage
                        content={item.content || item.message || ''}
                      />

                    </div>

                  ))}

                </div>

              ) : (

                <div className="empty-state">
                  <History size={30} />
                  <h3>No conversation history</h3>
                  <p>Start a conversation to see messages here.</p>
                </div>

              )}

            </div>

          )}


          {/* AGENT TASKS PAGE */}

          {activeTab === 'tasks' && (

            <div className="tool-page">

              <div className="tool-heading">

                <div>
                  <h1>Agent Tasks</h1>
                  <p>View tasks recorded by your local agent.</p>
                </div>

                <button
                  className="secondary-button"
                  onClick={loadTasks}
                >
                  <History size={16} />
                  Refresh
                </button>

              </div>


              {tasks.length > 0 ? (

                <div className="task-list">

                  {tasks.map((task, index) => (

                    <div className="task-item" key={task.id || index}>

                      <div>
                        <strong>
                          {task.title || task.description || task.task_type || 'Agent Task'}
                        </strong>

                        <p>{task.status || 'Unknown status'}</p>
                      </div>

                    </div>

                  ))}

                </div>

              ) : (

                <div className="empty-state">
                  <Terminal size={30} />
                  <h3>No tasks available</h3>
                  <p>Tasks created by the agent will appear here.</p>
                </div>

              )}

            </div>

          )}

        </section>

      </main>

    </div>
  )
}

export default App
