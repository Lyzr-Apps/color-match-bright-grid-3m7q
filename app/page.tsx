'use client'

import { useState, useRef, useCallback } from 'react'
import { callAIAgent } from '@/lib/aiAgent'
import { useLyzrAgentEvents } from '@/lib/lyzrAgentEvents'
import { AgentActivityPanel } from '@/components/AgentActivityPanel'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Switch } from '@/components/ui/switch'
import { VscDiff, VscNewFile, VscCloudDownload, VscFile, VscCheck, VscClose, VscLightbulb, VscEye, VscEyeClosed } from 'react-icons/vsc'
import { FiUpload, FiLoader, FiAlertCircle, FiX, FiEdit3, FiPlus, FiMinus, FiRefreshCw } from 'react-icons/fi'

// ───────────────── Constants ─────────────────

const AGENT_ID = '69949a47ac510d1e97a7ed4f'

const ACCEPTED_EXTENSIONS = ['.js', '.py', '.ts', '.tsx', '.html', '.css', '.json', '.txt', '.java', '.cpp', '.go', '.rb', '.rs', '.md', '.yaml', '.yml', '.xml', '.sh', '.sql', '.php']

const THEME_VARS: React.CSSProperties = {
  '--background': '70 10% 12%',
  '--foreground': '60 30% 96%',
  '--card': '70 10% 16%',
  '--card-foreground': '60 30% 96%',
  '--popover': '70 10% 20%',
  '--popover-foreground': '60 30% 96%',
  '--primary': '52 100% 62%',
  '--primary-foreground': '70 10% 10%',
  '--secondary': '70 10% 22%',
  '--secondary-foreground': '60 30% 96%',
  '--accent': '80 80% 50%',
  '--accent-foreground': '70 10% 10%',
  '--destructive': '338 95% 55%',
  '--destructive-foreground': '60 30% 96%',
  '--muted': '70 10% 26%',
  '--muted-foreground': '50 6% 58%',
  '--border': '70 8% 22%',
  '--input': '70 8% 28%',
  '--ring': '80 76% 53%',
  '--radius': '0rem',
} as React.CSSProperties

// ───────────────── Types ─────────────────

interface DiffSummary {
  total_lines_original: number
  total_lines_modified: number
  additions: number
  deletions: number
  modifications: number
  detected_language: string
}

interface DiffLine {
  line_number_original: number
  line_number_modified: number
  type: 'unchanged' | 'added' | 'deleted' | 'modified'
  original_content: string
  modified_content: string
}

interface DiffResult {
  summary: DiffSummary
  diff_lines: DiffLine[]
  suggestion: string
}

// ───────────────── Helpers ─────────────────

function getLanguage(filename: string): string {
  const ext = filename.split('.').pop()?.toLowerCase()
  const langMap: Record<string, string> = {
    js: 'JavaScript', ts: 'TypeScript', tsx: 'TypeScript React',
    py: 'Python', java: 'Java', cpp: 'C++', go: 'Go',
    rb: 'Ruby', rs: 'Rust', html: 'HTML', css: 'CSS',
    json: 'JSON', md: 'Markdown', yaml: 'YAML', yml: 'YAML',
    xml: 'XML', sh: 'Shell', sql: 'SQL', php: 'PHP', txt: 'Plain Text'
  }
  return langMap[ext || ''] || 'Unknown'
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

function renderMarkdown(text: string) {
  if (!text) return null
  return (
    <div className="space-y-2">
      {text.split('\n').map((line, i) => {
        if (line.startsWith('### ')) return <h4 key={i} className="font-semibold text-sm mt-3 mb-1">{line.slice(4)}</h4>
        if (line.startsWith('## ')) return <h3 key={i} className="font-semibold text-base mt-3 mb-1">{line.slice(3)}</h3>
        if (line.startsWith('# ')) return <h2 key={i} className="font-bold text-lg mt-4 mb-2">{line.slice(2)}</h2>
        if (line.startsWith('- ') || line.startsWith('* ')) return <li key={i} className="ml-4 list-disc text-sm">{formatInline(line.slice(2))}</li>
        if (/^\d+\.\s/.test(line)) return <li key={i} className="ml-4 list-decimal text-sm">{formatInline(line.replace(/^\d+\.\s/, ''))}</li>
        if (!line.trim()) return <div key={i} className="h-1" />
        return <p key={i} className="text-sm">{formatInline(line)}</p>
      })}
    </div>
  )
}

function formatInline(text: string) {
  const parts = text.split(/\*\*(.*?)\*\*/g)
  if (parts.length === 1) return text
  return parts.map((part, i) =>
    i % 2 === 1 ? <strong key={i} className="font-semibold">{part}</strong> : part
  )
}

// ───────────────── Sample Data ─────────────────

const SAMPLE_DIFF_RESULT: DiffResult = {
  summary: {
    total_lines_original: 25,
    total_lines_modified: 28,
    additions: 5,
    deletions: 2,
    modifications: 3,
    detected_language: 'JavaScript'
  },
  diff_lines: [
    { line_number_original: 1, line_number_modified: 1, type: 'unchanged', original_content: "const express = require('express');", modified_content: "const express = require('express');" },
    { line_number_original: 2, line_number_modified: 2, type: 'unchanged', original_content: "const app = express();", modified_content: "const app = express();" },
    { line_number_original: 3, line_number_modified: 3, type: 'added', original_content: '', modified_content: "const cors = require('cors');" },
    { line_number_original: 4, line_number_modified: 4, type: 'added', original_content: '', modified_content: "const helmet = require('helmet');" },
    { line_number_original: 5, line_number_modified: 5, type: 'unchanged', original_content: '', modified_content: '' },
    { line_number_original: 6, line_number_modified: 6, type: 'modified', original_content: 'const port = 3000;', modified_content: 'const port = process.env.PORT || 3000;' },
    { line_number_original: 7, line_number_modified: 7, type: 'unchanged', original_content: '', modified_content: '' },
    { line_number_original: 8, line_number_modified: 8, type: 'added', original_content: '', modified_content: 'app.use(cors());' },
    { line_number_original: 9, line_number_modified: 9, type: 'added', original_content: '', modified_content: 'app.use(helmet());' },
    { line_number_original: 10, line_number_modified: 10, type: 'modified', original_content: "app.use(express.json());", modified_content: "app.use(express.json({ limit: '10mb' }));" },
    { line_number_original: 11, line_number_modified: 11, type: 'unchanged', original_content: '', modified_content: '' },
    { line_number_original: 12, line_number_modified: 12, type: 'unchanged', original_content: "app.get('/', (req, res) => {", modified_content: "app.get('/', (req, res) => {" },
    { line_number_original: 13, line_number_modified: 13, type: 'modified', original_content: "  res.send('Hello World');", modified_content: "  res.json({ status: 'ok', version: '2.0' });" },
    { line_number_original: 14, line_number_modified: 14, type: 'unchanged', original_content: '});', modified_content: '});' },
    { line_number_original: 15, line_number_modified: 15, type: 'unchanged', original_content: '', modified_content: '' },
    { line_number_original: 16, line_number_modified: 16, type: 'deleted', original_content: '// TODO: remove this', modified_content: '' },
    { line_number_original: 17, line_number_modified: 17, type: 'deleted', original_content: 'console.log("debug mode");', modified_content: '' },
    { line_number_original: 18, line_number_modified: 18, type: 'unchanged', original_content: '', modified_content: '' },
    { line_number_original: 19, line_number_modified: 19, type: 'added', original_content: '', modified_content: "app.use((err, req, res, next) => {" },
    { line_number_original: 20, line_number_modified: 20, type: 'added', original_content: '', modified_content: "  console.error(err.stack);" },
    { line_number_original: 21, line_number_modified: 21, type: 'added', original_content: '', modified_content: "  res.status(500).json({ error: 'Internal Server Error' });" },
    { line_number_original: 22, line_number_modified: 22, type: 'added', original_content: '', modified_content: '});' },
    { line_number_original: 23, line_number_modified: 23, type: 'unchanged', original_content: '', modified_content: '' },
    { line_number_original: 24, line_number_modified: 24, type: 'unchanged', original_content: 'app.listen(port, () => {', modified_content: 'app.listen(port, () => {' },
    { line_number_original: 25, line_number_modified: 25, type: 'unchanged', original_content: "  console.log(`Server running on port ${port}`);", modified_content: "  console.log(`Server running on port ${port}`);" },
    { line_number_original: 26, line_number_modified: 26, type: 'unchanged', original_content: '});', modified_content: '});' },
  ],
  suggestion: 'Consider using environment variables for all configuration values, not just the port. Also, add a **graceful shutdown handler** using `process.on("SIGTERM")` to cleanly close connections. The addition of `cors` and `helmet` middleware is a good security improvement.'
}

// ───────────────── Sub-Components ─────────────────

function FileDropZone({ label, file, onFileSelect, icon }: {
  label: string
  file: File | null
  onFileSelect: (file: File) => void
  icon: 'original' | 'modified'
}) {
  const [isDragOver, setIsDragOver] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setIsDragOver(true)
  }, [])

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setIsDragOver(false)
  }, [])

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setIsDragOver(false)
    const droppedFile = e.dataTransfer.files[0]
    if (droppedFile) onFileSelect(droppedFile)
  }, [onFileSelect])

  const handleInputChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files?.[0]
    if (selected) onFileSelect(selected)
  }, [onFileSelect])

  return (
    <div className="flex-1">
      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onClick={() => inputRef.current?.click()}
        className={`border-2 border-dashed p-6 flex flex-col items-center justify-center cursor-pointer transition-colors min-h-[180px] ${isDragOver ? 'border-[hsl(52_100%_62%)] bg-[hsl(52_100%_62%/0.05)]' : 'border-border hover:border-muted-foreground'}`}
      >
        <input
          ref={inputRef}
          type="file"
          accept={ACCEPTED_EXTENSIONS.join(',')}
          onChange={handleInputChange}
          className="hidden"
        />
        {file ? (
          <div className="flex flex-col items-center gap-2 text-center">
            <VscFile className="w-8 h-8 text-[hsl(52_100%_62%)]" />
            <span className="font-mono text-sm text-foreground truncate max-w-[200px]">{file.name}</span>
            <div className="flex items-center gap-2 flex-wrap justify-center">
              <Badge className="bg-secondary text-secondary-foreground text-xs rounded-none">{formatFileSize(file.size)}</Badge>
              <Badge className="bg-[hsl(80_80%_50%/0.15)] text-[hsl(80_76%_53%)] border-[hsl(80_76%_53%/0.3)] text-xs rounded-none">{getLanguage(file.name)}</Badge>
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-3 text-center">
            <FiUpload className="w-8 h-8 text-muted-foreground" />
            <div>
              <p className="text-sm font-medium text-foreground">{label}</p>
              <p className="text-xs text-muted-foreground mt-1">Drag & drop or click to browse</p>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

function DiffLineRow({ line, index, isRightPanel, isEditing, editValue, onEditStart, onEditChange, onEditSave, onEditCancel, onSuggestFix, isSuggesting, showUnchanged }: {
  line: DiffLine
  index: number
  isRightPanel: boolean
  isEditing: boolean
  editValue: string
  onEditStart: () => void
  onEditChange: (val: string) => void
  onEditSave: () => void
  onEditCancel: () => void
  onSuggestFix: () => void
  isSuggesting: boolean
  showUnchanged: boolean
}) {
  if (line.type === 'unchanged' && !showUnchanged) return null

  const content = isRightPanel ? (line.modified_content ?? '') : (line.original_content ?? '')
  const lineNum = isRightPanel ? (line.line_number_modified ?? 0) : (line.line_number_original ?? 0)

  // Determine if this line should be shown on this side
  if (!isRightPanel && line.type === 'added') {
    return (
      <div className="flex items-stretch min-h-[28px] bg-[hsl(80_76%_53%/0.05)]">
        <div className="w-12 flex-shrink-0 text-right pr-2 py-0.5 text-xs font-mono text-muted-foreground select-none border-r border-border" />
        <div className="flex-1 px-3 py-0.5 font-mono text-xs" />
      </div>
    )
  }

  if (isRightPanel && line.type === 'deleted') {
    return (
      <div className="flex items-stretch min-h-[28px] bg-[hsl(338_95%_55%/0.05)]">
        <div className="w-12 flex-shrink-0 text-right pr-2 py-0.5 text-xs font-mono text-muted-foreground select-none border-r border-border" />
        <div className="flex-1 px-3 py-0.5 font-mono text-xs" />
      </div>
    )
  }

  let bgClass = ''
  let gutterColor = ''
  let gutterBorder = 'border-r border-border'

  if (line.type === 'added') {
    bgClass = 'bg-[hsl(80_76%_53%/0.1)]'
    gutterColor = 'border-l-[3px] border-l-[hsl(80_76%_53%)]'
  } else if (line.type === 'deleted') {
    bgClass = 'bg-[hsl(338_95%_55%/0.1)]'
    gutterColor = 'border-l-[3px] border-l-[hsl(338_95%_55%)]'
  } else if (line.type === 'modified') {
    bgClass = 'bg-[hsl(52_100%_62%/0.08)]'
    gutterColor = 'border-l-[3px] border-l-[hsl(52_100%_62%)]'
  }

  if (isEditing && isRightPanel) {
    return (
      <div className={`flex items-stretch min-h-[28px] ${bgClass} ${gutterColor}`}>
        <div className={`w-12 flex-shrink-0 text-right pr-2 py-0.5 text-xs font-mono text-muted-foreground select-none ${gutterBorder}`}>
          {lineNum > 0 ? lineNum : ''}
        </div>
        <div className="flex-1 flex items-center gap-1 px-1 py-0.5">
          <input
            type="text"
            value={editValue}
            onChange={(e) => onEditChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') onEditSave()
              if (e.key === 'Escape') onEditCancel()
            }}
            className="flex-1 bg-[hsl(70_8%_28%)] text-foreground font-mono text-xs px-2 py-0.5 border border-[hsl(80_76%_53%)] outline-none rounded-none"
            autoFocus
          />
          <button onClick={onEditSave} className="p-0.5 text-[hsl(80_76%_53%)] hover:text-[hsl(80_76%_63%)]"><VscCheck className="w-4 h-4" /></button>
          <button onClick={onEditCancel} className="p-0.5 text-muted-foreground hover:text-foreground"><VscClose className="w-4 h-4" /></button>
        </div>
      </div>
    )
  }

  return (
    <div
      className={`flex items-stretch min-h-[28px] group ${bgClass} ${gutterColor} ${isRightPanel && line.type !== 'unchanged' ? 'cursor-pointer hover:bg-[hsl(70_10%_20%)]' : ''}`}
      onClick={isRightPanel && line.type !== 'unchanged' ? onEditStart : undefined}
    >
      <div className={`w-12 flex-shrink-0 text-right pr-2 py-0.5 text-xs font-mono text-muted-foreground select-none ${gutterBorder}`}>
        {lineNum > 0 ? lineNum : ''}
      </div>
      <div className="flex-1 flex items-center">
        <pre className="flex-1 px-3 py-0.5 font-mono text-xs whitespace-pre overflow-hidden text-foreground">
          {line.type === 'added' && <span className="text-[hsl(80_76%_53%)] mr-1 select-none">+</span>}
          {line.type === 'deleted' && <span className="text-[hsl(338_95%_55%)] mr-1 select-none">-</span>}
          {line.type === 'modified' && <span className="text-[hsl(52_100%_62%)] mr-1 select-none">~</span>}
          {content}
        </pre>
        {isRightPanel && line.type === 'modified' && (
          <button
            onClick={(e) => { e.stopPropagation(); onSuggestFix() }}
            disabled={isSuggesting}
            className="hidden group-hover:flex items-center gap-1 px-2 py-0.5 mr-2 text-xs bg-[hsl(80_80%_50%/0.15)] text-[hsl(80_76%_53%)] hover:bg-[hsl(80_80%_50%/0.25)] transition-colors flex-shrink-0"
          >
            {isSuggesting ? <FiLoader className="w-3 h-3 animate-spin" /> : <VscLightbulb className="w-3 h-3" />}
            <span>Fix</span>
          </button>
        )}
      </div>
    </div>
  )
}

function SkeletonLoader() {
  return (
    <div className="flex flex-1 gap-0 border border-border">
      {[0, 1].map((side) => (
        <div key={side} className={`flex-1 ${side === 0 ? 'border-r border-border' : ''}`}>
          <div className="p-3 border-b border-border">
            <div className="h-4 w-32 bg-muted animate-pulse" />
          </div>
          <div className="p-2 space-y-1">
            {Array.from({ length: 18 }).map((_, i) => (
              <div key={i} className="flex items-center gap-2">
                <div className="w-8 h-4 bg-muted animate-pulse" />
                <div className="h-4 bg-muted animate-pulse" style={{ width: `${30 + ((i * 37) % 60)}%` }} />
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}

function AgentInfoBar({ activeAgentId }: { activeAgentId: string | null }) {
  const isActive = activeAgentId === AGENT_ID
  return (
    <div className="flex items-center gap-3 px-4 py-2 bg-card border border-border">
      <div className={`w-2 h-2 ${isActive ? 'bg-[hsl(80_76%_53%)] animate-pulse' : 'bg-muted-foreground'}`} />
      <span className="font-mono text-xs text-foreground">Diff Analysis Agent</span>
      <span className="text-xs text-muted-foreground">|</span>
      <span className="font-mono text-xs text-muted-foreground">{AGENT_ID}</span>
      <Badge className={`text-xs rounded-none ml-auto ${isActive ? 'bg-[hsl(80_80%_50%/0.15)] text-[hsl(80_76%_53%)] border-[hsl(80_76%_53%/0.3)]' : 'bg-secondary text-muted-foreground'}`}>
        {isActive ? 'Active' : 'Idle'}
      </Badge>
    </div>
  )
}

// ───────────────── Main Page ─────────────────

export default function Page() {
  // File state
  const [originalFile, setOriginalFile] = useState<File | null>(null)
  const [modifiedFile, setModifiedFile] = useState<File | null>(null)
  const [originalContent, setOriginalContent] = useState<string>('')
  const [modifiedContent, setModifiedContent] = useState<string>('')

  // Diff state
  const [diffResult, setDiffResult] = useState<DiffResult | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Edit state
  const [editingLine, setEditingLine] = useState<number | null>(null)
  const [editedLines, setEditedLines] = useState<Record<number, string>>({})
  const [editValue, setEditValue] = useState<string>('')

  // Suggestion state
  const [suggestingLine, setSuggestingLine] = useState<number | null>(null)
  const [suggestion, setSuggestion] = useState<string | null>(null)
  const [suggestionLineIndex, setSuggestionLineIndex] = useState<number | null>(null)

  // View state
  const [showUnchanged, setShowUnchanged] = useState(true)
  const [showSampleData, setShowSampleData] = useState(false)
  const [showActivityPanel, setShowActivityPanel] = useState(false)

  // Session & agent activity
  const [sessionId, setSessionId] = useState<string | null>(null)
  const [activeAgentId, setActiveAgentId] = useState<string | null>(null)

  const agentActivity = useLyzrAgentEvents(sessionId)

  // Scroll sync refs
  const leftPanelRef = useRef<HTMLDivElement>(null)
  const rightPanelRef = useRef<HTMLDivElement>(null)
  const isSyncing = useRef(false)

  // Derived data
  const activeDiff = showSampleData && !diffResult ? SAMPLE_DIFF_RESULT : diffResult
  const diffLines = Array.isArray(activeDiff?.diff_lines) ? activeDiff.diff_lines : []
  const summary = activeDiff?.summary

  // ───── File Handling ─────

  const handleFileSelect = useCallback((file: File, side: 'original' | 'modified') => {
    const reader = new FileReader()
    reader.onload = (e) => {
      const text = e.target?.result as string
      if (side === 'original') {
        setOriginalFile(file)
        setOriginalContent(text)
      } else {
        setModifiedFile(file)
        setModifiedContent(text)
      }
    }
    reader.readAsText(file)
  }, [])

  // ───── Compare Files ─────

  const handleCompare = useCallback(async () => {
    if (!originalContent || !modifiedContent) return

    setIsLoading(true)
    setError(null)
    setDiffResult(null)
    setEditedLines({})
    setEditingLine(null)
    setSuggestion(null)
    setSuggestionLineIndex(null)
    setActiveAgentId(AGENT_ID)
    agentActivity.setProcessing(true)

    try {
      const message = `Compare these two code files and provide a detailed line-by-line diff analysis.

Original File (${originalFile?.name ?? 'original.txt'}):
\`\`\`
${originalContent}
\`\`\`

Modified File (${modifiedFile?.name ?? 'modified.txt'}):
\`\`\`
${modifiedContent}
\`\`\`

Analyze every line and classify each as: unchanged, added, deleted, or modified. Return the complete structured diff.`

      const result = await callAIAgent(message, AGENT_ID)

      if (result?.session_id) {
        setSessionId(result.session_id)
      }

      let parsed = result?.response?.result
      if (typeof parsed === 'string') {
        try { parsed = JSON.parse(parsed) } catch { /* keep as-is */ }
      }

      if (parsed && typeof parsed === 'object') {
        const dr: DiffResult = {
          summary: {
            total_lines_original: parsed?.summary?.total_lines_original ?? 0,
            total_lines_modified: parsed?.summary?.total_lines_modified ?? 0,
            additions: parsed?.summary?.additions ?? 0,
            deletions: parsed?.summary?.deletions ?? 0,
            modifications: parsed?.summary?.modifications ?? 0,
            detected_language: parsed?.summary?.detected_language ?? getLanguage(originalFile?.name ?? ''),
          },
          diff_lines: Array.isArray(parsed?.diff_lines) ? parsed.diff_lines : [],
          suggestion: parsed?.suggestion ?? '',
        }
        setDiffResult(dr)
      } else {
        setError('Unexpected response format from the agent. Please try again.')
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred during comparison.')
    } finally {
      setIsLoading(false)
      setActiveAgentId(null)
      agentActivity.setProcessing(false)
    }
  }, [originalContent, modifiedContent, originalFile, modifiedFile, agentActivity])

  // ───── Suggest Fix ─────

  const handleSuggestFix = useCallback(async (line: DiffLine, index: number) => {
    setSuggestingLine(index)
    setActiveAgentId(AGENT_ID)

    try {
      const lang = summary?.detected_language ?? getLanguage(originalFile?.name ?? '')
      const message = `Suggest a fix for this code line. Context:
Original: ${line.original_content ?? ''}
Modified: ${line.modified_content ?? ''}
Language: ${lang}
Provide a concise code suggestion.`

      const result = await callAIAgent(message, AGENT_ID)

      let parsed = result?.response?.result
      if (typeof parsed === 'string') {
        try { parsed = JSON.parse(parsed) } catch { /* keep as-is */ }
      }

      const suggestionText = typeof parsed === 'string'
        ? parsed
        : parsed?.suggestion ?? result?.response?.message ?? 'No suggestion available.'

      setSuggestion(suggestionText)
      setSuggestionLineIndex(index)
    } catch {
      setSuggestion('Failed to get suggestion.')
      setSuggestionLineIndex(index)
    } finally {
      setSuggestingLine(null)
      setActiveAgentId(null)
    }
  }, [summary, originalFile])

  // ───── Accept Suggestion ─────

  const acceptSuggestion = useCallback(() => {
    if (suggestionLineIndex !== null && suggestion) {
      setEditedLines(prev => ({ ...prev, [suggestionLineIndex]: suggestion }))
      setSuggestion(null)
      setSuggestionLineIndex(null)
    }
  }, [suggestionLineIndex, suggestion])

  const dismissSuggestion = useCallback(() => {
    setSuggestion(null)
    setSuggestionLineIndex(null)
  }, [])

  // ───── Edit Line ─────

  const startEditing = useCallback((index: number, currentContent: string) => {
    setEditingLine(index)
    setEditValue(editedLines[index] ?? currentContent)
  }, [editedLines])

  const saveEdit = useCallback(() => {
    if (editingLine !== null) {
      setEditedLines(prev => ({ ...prev, [editingLine]: editValue }))
      setEditingLine(null)
    }
  }, [editingLine, editValue])

  const cancelEdit = useCallback(() => {
    setEditingLine(null)
  }, [])

  // ───── Download Edited File ─────

  const downloadEditedFile = useCallback(() => {
    if (!activeDiff) return
    const lines = diffLines
      .filter(l => l.type !== 'deleted')
      .map((l, i) => editedLines[i] !== undefined ? editedLines[i] : (l.modified_content ?? ''))
    const content = lines.join('\n')
    const blob = new Blob([content], { type: 'text/plain' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = modifiedFile?.name ?? 'edited-file.txt'
    a.click()
    URL.revokeObjectURL(url)
  }, [activeDiff, diffLines, editedLines, modifiedFile])

  // ───── New Comparison ─────

  const resetAll = useCallback(() => {
    setOriginalFile(null)
    setModifiedFile(null)
    setOriginalContent('')
    setModifiedContent('')
    setDiffResult(null)
    setIsLoading(false)
    setError(null)
    setEditingLine(null)
    setEditedLines({})
    setEditValue('')
    setSuggestingLine(null)
    setSuggestion(null)
    setSuggestionLineIndex(null)
    setShowSampleData(false)
  }, [])

  // ───── Synchronized Scrolling ─────

  const handleScroll = useCallback((source: 'left' | 'right') => {
    if (isSyncing.current) return
    isSyncing.current = true
    const sourceRef = source === 'left' ? leftPanelRef : rightPanelRef
    const targetRef = source === 'left' ? rightPanelRef : leftPanelRef
    if (sourceRef.current && targetRef.current) {
      targetRef.current.scrollTop = sourceRef.current.scrollTop
    }
    requestAnimationFrame(() => { isSyncing.current = false })
  }, [])

  // ───── View States ─────

  const hasFiles = originalFile !== null && modifiedFile !== null
  const hasDiff = activeDiff !== null
  const totalChanges = (summary?.additions ?? 0) + (summary?.deletions ?? 0) + (summary?.modifications ?? 0)
  const noDifferences = hasDiff && totalChanges === 0

  return (
    <div style={THEME_VARS} className="min-h-screen bg-background text-foreground flex flex-col font-sans">
      {/* ───── Header ───── */}
      <header className="flex items-center justify-between px-4 py-2 bg-card border-b border-border flex-shrink-0">
        <div className="flex items-center gap-2">
          <VscDiff className="w-5 h-5 text-[hsl(52_100%_62%)]" />
          <h1 className="font-mono font-bold text-base text-foreground tracking-tight">CodeDiff Tracker</h1>
        </div>

        <div className="flex items-center gap-2">
          {!isLoading && hasFiles && !hasDiff && (
            <Button
              onClick={handleCompare}
              className="bg-[hsl(52_100%_62%)] text-[hsl(70_10%_10%)] font-bold font-mono text-xs hover:bg-[hsl(52_100%_52%)] rounded-none h-8 px-4"
            >
              <VscDiff className="w-4 h-4 mr-1" /> Compare Files
            </Button>
          )}

          {isLoading && (
            <Button disabled className="bg-[hsl(52_100%_62%/0.5)] text-[hsl(70_10%_10%)] font-mono text-xs rounded-none h-8 px-4">
              <FiLoader className="w-4 h-4 mr-1 animate-spin" /> Comparing...
            </Button>
          )}

          {hasDiff && (
            <Button
              onClick={downloadEditedFile}
              variant="outline"
              className="font-mono text-xs rounded-none h-8 px-3 border-border text-foreground hover:bg-secondary"
            >
              <VscCloudDownload className="w-4 h-4 mr-1" /> Download
            </Button>
          )}

          {(hasFiles || hasDiff) && (
            <Button
              onClick={resetAll}
              variant="outline"
              className="font-mono text-xs rounded-none h-8 px-3 border-border text-foreground hover:bg-secondary"
            >
              <VscNewFile className="w-4 h-4 mr-1" /> New
            </Button>
          )}

          <div className="flex items-center gap-2 ml-3 pl-3 border-l border-border">
            <label className="text-xs text-muted-foreground font-mono cursor-pointer select-none" htmlFor="sample-toggle">Sample</label>
            <Switch
              id="sample-toggle"
              checked={showSampleData}
              onCheckedChange={setShowSampleData}
              className="data-[state=checked]:bg-[hsl(52_100%_62%)] rounded-none"
            />
          </div>
        </div>
      </header>

      {/* ───── Error Banner ───── */}
      {error && (
        <div className="flex items-center gap-2 px-4 py-2 bg-[hsl(338_95%_55%/0.12)] border-b border-[hsl(338_95%_55%/0.3)]">
          <FiAlertCircle className="w-4 h-4 text-[hsl(338_95%_55%)] flex-shrink-0" />
          <span className="text-xs text-[hsl(338_95%_55%)] font-mono flex-1">{error}</span>
          <button onClick={() => setError(null)} className="text-[hsl(338_95%_55%)] hover:text-foreground"><FiX className="w-4 h-4" /></button>
        </div>
      )}

      {/* ───── Main Content ───── */}
      <div className="flex flex-1 overflow-hidden">
        <div className="flex flex-col flex-1 overflow-hidden">
          {/* ───── Upload View ───── */}
          {!hasDiff && !isLoading && (
            <div className="flex-1 flex flex-col items-center justify-center p-6 gap-6">
              <div className="text-center mb-2">
                <h2 className="font-mono text-lg font-bold text-foreground mb-1">Upload Two Files to Compare</h2>
                <p className="text-xs text-muted-foreground font-mono">Select an original and modified version of a code file</p>
              </div>
              <div className="flex gap-4 w-full max-w-3xl">
                <FileDropZone
                  label="Original File"
                  file={originalFile}
                  onFileSelect={(f) => handleFileSelect(f, 'original')}
                  icon="original"
                />
                <FileDropZone
                  label="Modified File"
                  file={modifiedFile}
                  onFileSelect={(f) => handleFileSelect(f, 'modified')}
                  icon="modified"
                />
              </div>
              {hasFiles && (
                <Button
                  onClick={handleCompare}
                  className="bg-[hsl(52_100%_62%)] text-[hsl(70_10%_10%)] font-bold font-mono text-sm hover:bg-[hsl(52_100%_52%)] rounded-none h-10 px-8 mt-2"
                >
                  <VscDiff className="w-5 h-5 mr-2" /> Compare Files
                </Button>
              )}
              {!hasFiles && showSampleData && (
                <div className="text-center mt-2">
                  <p className="text-xs text-muted-foreground font-mono mb-2">Sample data mode active -- showing sample diff below</p>
                </div>
              )}
            </div>
          )}

          {/* ───── Loading Skeleton ───── */}
          {isLoading && (
            <div className="flex-1 flex flex-col p-4">
              <SkeletonLoader />
            </div>
          )}

          {/* ───── Diff View ───── */}
          {hasDiff && !isLoading && (
            <div className="flex flex-col flex-1 overflow-hidden">
              {/* No Differences */}
              {noDifferences && (
                <div className="flex-1 flex items-center justify-center">
                  <div className="text-center">
                    <VscCheck className="w-12 h-12 text-[hsl(80_76%_53%)] mx-auto mb-3" />
                    <p className="font-mono text-sm text-foreground">No differences found</p>
                    <p className="text-xs text-muted-foreground mt-1">Files are identical</p>
                  </div>
                </div>
              )}

              {/* Diff Panels */}
              {!noDifferences && (
                <div className="flex flex-1 overflow-hidden border-t border-border">
                  {/* Left Panel - Original */}
                  <div className="flex-1 flex flex-col border-r border-border overflow-hidden">
                    <div className="flex items-center gap-2 px-3 py-2 bg-card border-b border-border flex-shrink-0">
                      <VscFile className="w-4 h-4 text-muted-foreground" />
                      <span className="font-mono text-xs text-foreground truncate">{originalFile?.name ?? 'Original'}</span>
                      <Badge className="bg-[hsl(338_95%_55%/0.12)] text-[hsl(338_95%_55%)] text-[10px] rounded-none ml-auto">
                        {summary?.total_lines_original ?? 0} lines
                      </Badge>
                    </div>
                    <div
                      ref={leftPanelRef}
                      onScroll={() => handleScroll('left')}
                      className="flex-1 overflow-auto"
                    >
                      {diffLines.map((line, i) => {
                        if (line.type === 'unchanged' && !showUnchanged) return null
                        return (
                          <DiffLineRow
                            key={`left-${i}`}
                            line={line}
                            index={i}
                            isRightPanel={false}
                            isEditing={false}
                            editValue=""
                            onEditStart={() => {}}
                            onEditChange={() => {}}
                            onEditSave={() => {}}
                            onEditCancel={() => {}}
                            onSuggestFix={() => {}}
                            isSuggesting={false}
                            showUnchanged={showUnchanged}
                          />
                        )
                      })}
                    </div>
                  </div>

                  {/* Right Panel - Modified */}
                  <div className="flex-1 flex flex-col overflow-hidden">
                    <div className="flex items-center gap-2 px-3 py-2 bg-card border-b border-border flex-shrink-0">
                      <FiEdit3 className="w-4 h-4 text-muted-foreground" />
                      <span className="font-mono text-xs text-foreground truncate">{modifiedFile?.name ?? 'Modified'}</span>
                      <Badge className="bg-[hsl(80_76%_53%/0.12)] text-[hsl(80_76%_53%)] text-[10px] rounded-none ml-auto">
                        {summary?.total_lines_modified ?? 0} lines
                      </Badge>
                    </div>
                    <div
                      ref={rightPanelRef}
                      onScroll={() => handleScroll('right')}
                      className="flex-1 overflow-auto relative"
                    >
                      {diffLines.map((line, i) => {
                        if (line.type === 'unchanged' && !showUnchanged) return null
                        const displayContent = editedLines[i] ?? line.modified_content ?? ''

                        return (
                          <div key={`right-${i}`} className="relative">
                            <DiffLineRow
                              line={editedLines[i] !== undefined ? { ...line, modified_content: editedLines[i] } : line}
                              index={i}
                              isRightPanel={true}
                              isEditing={editingLine === i}
                              editValue={editValue}
                              onEditStart={() => startEditing(i, displayContent)}
                              onEditChange={setEditValue}
                              onEditSave={saveEdit}
                              onEditCancel={cancelEdit}
                              onSuggestFix={() => handleSuggestFix(line, i)}
                              isSuggesting={suggestingLine === i}
                              showUnchanged={showUnchanged}
                            />
                            {/* Suggestion Popover */}
                            {suggestionLineIndex === i && suggestion !== null && (
                              <div className="absolute left-16 top-full z-50 w-[400px] bg-[hsl(70_10%_20%)] border border-border p-3 shadow-lg">
                                <div className="flex items-center gap-2 mb-2">
                                  <VscLightbulb className="w-4 h-4 text-[hsl(52_100%_62%)]" />
                                  <span className="font-mono text-xs font-bold text-foreground">Suggestion</span>
                                </div>
                                <pre className="font-mono text-xs text-foreground bg-[hsl(70_10%_12%)] p-2 mb-3 whitespace-pre-wrap break-words border border-border">
                                  {suggestion}
                                </pre>
                                <div className="flex gap-2">
                                  <Button
                                    onClick={acceptSuggestion}
                                    className="bg-[hsl(80_80%_50%/0.2)] text-[hsl(80_76%_53%)] hover:bg-[hsl(80_80%_50%/0.3)] font-mono text-xs rounded-none h-7 px-3"
                                  >
                                    <VscCheck className="w-3 h-3 mr-1" /> Accept
                                  </Button>
                                  <Button
                                    onClick={dismissSuggestion}
                                    variant="ghost"
                                    className="text-muted-foreground font-mono text-xs rounded-none h-7 px-3 hover:text-foreground"
                                  >
                                    Dismiss
                                  </Button>
                                </div>
                              </div>
                            )}
                          </div>
                        )
                      })}
                    </div>
                  </div>
                </div>
              )}

              {/* ───── Suggestion Card (overall) ───── */}
              {activeDiff?.suggestion && (
                <div className="border-t border-border bg-card px-4 py-3 flex-shrink-0">
                  <div className="flex items-start gap-2">
                    <VscLightbulb className="w-4 h-4 text-[hsl(52_100%_62%)] mt-0.5 flex-shrink-0" />
                    <div className="text-foreground text-xs">
                      {renderMarkdown(activeDiff.suggestion)}
                    </div>
                  </div>
                </div>
              )}

              {/* ───── Status Bar ───── */}
              <div className="flex items-center justify-between px-4 py-2 bg-[hsl(70_10%_10%)] border-t border-border flex-shrink-0">
                <div className="flex items-center gap-3 font-mono text-xs text-muted-foreground">
                  <span>{(summary?.total_lines_original ?? 0) + (summary?.total_lines_modified ?? 0)} lines compared</span>
                  <span className="text-border">|</span>
                  <span className="flex items-center gap-1">
                    <FiPlus className="w-3 h-3 text-[hsl(80_76%_53%)]" />
                    <span className="text-[hsl(80_76%_53%)]">{summary?.additions ?? 0}</span>
                  </span>
                  <span className="flex items-center gap-1">
                    <FiMinus className="w-3 h-3 text-[hsl(338_95%_55%)]" />
                    <span className="text-[hsl(338_95%_55%)]">{summary?.deletions ?? 0}</span>
                  </span>
                  <span className="flex items-center gap-1">
                    <FiRefreshCw className="w-3 h-3 text-[hsl(52_100%_62%)]" />
                    <span className="text-[hsl(52_100%_62%)]">{summary?.modifications ?? 0}</span>
                  </span>
                </div>

                <div className="flex items-center gap-3">
                  {summary?.detected_language && (
                    <Badge className="bg-[hsl(261_100%_75%/0.15)] text-[hsl(261_100%_75%)] text-[10px] rounded-none border-[hsl(261_100%_75%/0.3)]">
                      {summary.detected_language}
                    </Badge>
                  )}
                  <div className="flex items-center gap-2">
                    <label className="text-[10px] text-muted-foreground font-mono cursor-pointer select-none" htmlFor="unchanged-toggle">
                      {showUnchanged ? 'Hide' : 'Show'} unchanged
                    </label>
                    <Switch
                      id="unchanged-toggle"
                      checked={showUnchanged}
                      onCheckedChange={setShowUnchanged}
                      className="h-4 w-8 data-[state=checked]:bg-[hsl(52_100%_62%)] rounded-none [&>span]:h-3 [&>span]:w-3 [&>span]:data-[state=checked]:translate-x-4"
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ───── Show sample diff below upload when sample is on and no diff yet ───── */}
          {showSampleData && !diffResult && !isLoading && (
            <div className="flex flex-col flex-1 overflow-hidden border-t border-border">
              {/* Diff Panels for sample data */}
              <div className="flex flex-1 overflow-hidden">
                {/* Left Panel */}
                <div className="flex-1 flex flex-col border-r border-border overflow-hidden">
                  <div className="flex items-center gap-2 px-3 py-2 bg-card border-b border-border flex-shrink-0">
                    <VscFile className="w-4 h-4 text-muted-foreground" />
                    <span className="font-mono text-xs text-foreground">server.js (original)</span>
                    <Badge className="bg-[hsl(338_95%_55%/0.12)] text-[hsl(338_95%_55%)] text-[10px] rounded-none ml-auto">25 lines</Badge>
                  </div>
                  <div className="flex-1 overflow-auto">
                    {SAMPLE_DIFF_RESULT.diff_lines.map((line, i) => (
                      <DiffLineRow
                        key={`sample-left-${i}`}
                        line={line}
                        index={i}
                        isRightPanel={false}
                        isEditing={false}
                        editValue=""
                        onEditStart={() => {}}
                        onEditChange={() => {}}
                        onEditSave={() => {}}
                        onEditCancel={() => {}}
                        onSuggestFix={() => {}}
                        isSuggesting={false}
                        showUnchanged={true}
                      />
                    ))}
                  </div>
                </div>

                {/* Right Panel */}
                <div className="flex-1 flex flex-col overflow-hidden">
                  <div className="flex items-center gap-2 px-3 py-2 bg-card border-b border-border flex-shrink-0">
                    <FiEdit3 className="w-4 h-4 text-muted-foreground" />
                    <span className="font-mono text-xs text-foreground">server.js (modified)</span>
                    <Badge className="bg-[hsl(80_76%_53%/0.12)] text-[hsl(80_76%_53%)] text-[10px] rounded-none ml-auto">28 lines</Badge>
                  </div>
                  <div className="flex-1 overflow-auto">
                    {SAMPLE_DIFF_RESULT.diff_lines.map((line, i) => (
                      <DiffLineRow
                        key={`sample-right-${i}`}
                        line={line}
                        index={i}
                        isRightPanel={true}
                        isEditing={false}
                        editValue=""
                        onEditStart={() => {}}
                        onEditChange={() => {}}
                        onEditSave={() => {}}
                        onEditCancel={() => {}}
                        onSuggestFix={() => {}}
                        isSuggesting={false}
                        showUnchanged={true}
                      />
                    ))}
                  </div>
                </div>
              </div>

              {/* Sample Suggestion */}
              <div className="border-t border-border bg-card px-4 py-3 flex-shrink-0">
                <div className="flex items-start gap-2">
                  <VscLightbulb className="w-4 h-4 text-[hsl(52_100%_62%)] mt-0.5 flex-shrink-0" />
                  <div className="text-foreground text-xs">
                    {renderMarkdown(SAMPLE_DIFF_RESULT.suggestion)}
                  </div>
                </div>
              </div>

              {/* Sample Status Bar */}
              <div className="flex items-center justify-between px-4 py-2 bg-[hsl(70_10%_10%)] border-t border-border flex-shrink-0">
                <div className="flex items-center gap-3 font-mono text-xs text-muted-foreground">
                  <span>53 lines compared</span>
                  <span className="text-border">|</span>
                  <span className="flex items-center gap-1"><FiPlus className="w-3 h-3 text-[hsl(80_76%_53%)]" /><span className="text-[hsl(80_76%_53%)]">5</span></span>
                  <span className="flex items-center gap-1"><FiMinus className="w-3 h-3 text-[hsl(338_95%_55%)]" /><span className="text-[hsl(338_95%_55%)]">2</span></span>
                  <span className="flex items-center gap-1"><FiRefreshCw className="w-3 h-3 text-[hsl(52_100%_62%)]" /><span className="text-[hsl(52_100%_62%)]">3</span></span>
                </div>
                <Badge className="bg-[hsl(261_100%_75%/0.15)] text-[hsl(261_100%_75%)] text-[10px] rounded-none border-[hsl(261_100%_75%/0.3)]">JavaScript</Badge>
              </div>
            </div>
          )}
        </div>

        {/* ───── Agent Activity Side Panel ───── */}
        {showActivityPanel && (
          <div className="w-80 border-l border-border flex-shrink-0 overflow-hidden">
            <AgentActivityPanel
              isConnected={agentActivity.isConnected}
              events={agentActivity.events}
              thinkingEvents={agentActivity.thinkingEvents}
              lastThinkingMessage={agentActivity.lastThinkingMessage}
              activeAgentId={agentActivity.activeAgentId}
              activeAgentName={agentActivity.activeAgentName}
              isProcessing={agentActivity.isProcessing}
              className="h-full rounded-none border-none"
            />
          </div>
        )}
      </div>

      {/* ───── Agent Info Footer ───── */}
      <div className="flex items-center gap-2 border-t border-border flex-shrink-0">
        <div className="flex-1">
          <AgentInfoBar activeAgentId={activeAgentId} />
        </div>
        <button
          onClick={() => setShowActivityPanel(prev => !prev)}
          className="flex items-center gap-1 px-3 py-2 bg-card border-l border-border text-xs font-mono text-muted-foreground hover:text-foreground transition-colors"
        >
          {showActivityPanel ? <VscEyeClosed className="w-4 h-4" /> : <VscEye className="w-4 h-4" />}
          <span>Activity</span>
          {agentActivity.isConnected && <div className="w-1.5 h-1.5 bg-[hsl(80_76%_53%)] animate-pulse ml-1" />}
        </button>
      </div>
    </div>
  )
}
