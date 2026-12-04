import { useMemo, useState } from 'react'
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  closestCenter,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from '@dnd-kit/core'
import { CSS } from '@dnd-kit/utilities'
import {
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameDay,
  isSameMonth,
  parseISO,
  startOfMonth,
  startOfWeek,
  subMonths,
} from 'date-fns'
import {
  ArrowRight,
  BookOpen,
  CalendarDays,
  Camera,
  ChartNoAxesCombined,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  CircleAlert,
  Clock3,
  Edit3,
  Flame,
  Grid2X2,
  ImagePlus,
  Layers3,
  LayoutList,
  Library,
  MoreHorizontal,
  NotebookText,
  Plus,
  RotateCcw,
  Ruler,
  Search,
  Settings2,
  Sparkles,
  Trash2,
  WandSparkles,
  Weight,
  X,
} from 'lucide-react'
import './App.css'
import { Modal } from './components/Modal'
import { PieceArt } from './components/PieceArt'
import {
  clayBodies,
  firings,
  glazes,
  initialLogEntries,
  initialPieces,
  initialShelves,
  piecePalette,
  shelfPalette,
  testTiles,
  todayKey,
} from './data'
import {
  pieceTypeLabels,
  stageLabels,
  type AppTab,
  type CeramicStage,
  type LogActivity,
  type LogEntry,
  type Measurements,
  type Piece,
  type PieceType,
  type ProgressDraft,
  type ShelfDefinition,
} from './types'

const tabItems: Array<{
  id: AppTab
  label: string
  icon: typeof Layers3
}> = [
  { id: 'pieces', label: 'Pieces', icon: Layers3 },
  { id: 'logbook', label: 'Logbook', icon: BookOpen },
  { id: 'library', label: 'Library', icon: Library },
  { id: 'firings', label: 'Firings', icon: Flame },
  { id: 'insights', label: 'Insights', icon: ChartNoAxesCombined },
]

const stageOptions: CeramicStage[] = [
  'wet',
  'leather-hard',
  'bone-dry',
  'bisque-fired',
  'glaze-applied',
  'glaze-fired',
  'failed',
]

const pieceTypes = Object.keys(pieceTypeLabels) as PieceType[]

const uid = (prefix: string) =>
  `${prefix}-${Date.now()}-${Math.random().toString(16).slice(2)}`

const prototypeToday = parseISO(`${todayKey}T12:00:00`)

const formatLongDate = (date: string) =>
  format(parseISO(`${date}T12:00:00`), 'EEEE, MMMM d')

const getDisplayName = (piece: Piece) => piece.customName || piece.autoName

const getStatusForStage = (stage: CeramicStage): Piece['status'] => {
  if (stage === 'failed') return 'failed'
  if (stage === 'glaze-fired') return 'finished'
  return 'wip'
}

const getDefaultStage = (
  shelf: ShelfDefinition | undefined,
  current: CeramicStage,
) => {
  if (!shelf) return current
  if (shelf.stageIds.includes(current)) return current
  return shelf.stageIds[0] ?? current
}

function App() {
  const [activeTab, setActiveTab] = useState<AppTab>('pieces')
  const [pieces, setPieces] = useState<Piece[]>(initialPieces)
  const [shelves, setShelves] = useState<ShelfDefinition[]>(initialShelves)
  const [logEntries, setLogEntries] =
    useState<LogEntry[]>(initialLogEntries)
  const [quickAddOpen, setQuickAddOpen] = useState(false)
  const [newPieceOpen, setNewPieceOpen] = useState(false)
  const [manageShelvesOpen, setManageShelvesOpen] = useState(false)
  const [selectedPieceId, setSelectedPieceId] = useState<string>()
  const [editingPieceId, setEditingPieceId] = useState<string>()
  const [progressDraft, setProgressDraft] = useState<ProgressDraft>()
  const [selectedLogDate, setSelectedLogDate] = useState<string>()
  const [toast, setToast] = useState<string>()

  const selectedPiece = pieces.find((piece) => piece.id === selectedPieceId)
  const editingPiece = pieces.find((piece) => piece.id === editingPieceId)
  const progressPiece = pieces.find(
    (piece) => piece.id === progressDraft?.pieceId,
  )
  const selectedLog = logEntries.find(
    (entry) => entry.date === selectedLogDate,
  )

  const showToast = (message: string) => {
    setToast(message)
    window.setTimeout(() => setToast(undefined), 2600)
  }

  const addActivityToToday = (activity: LogActivity) => {
    setLogEntries((current) => {
      const existing = current.find((entry) => entry.date === todayKey)
      if (existing) {
        return current.map((entry) =>
          entry.id === existing.id
            ? {
                ...entry,
                status: 'draft',
                activities: [...entry.activities, activity],
              }
            : entry,
        )
      }

      return [
        {
          id: uid('log'),
          date: todayKey,
          title: 'Studio day',
          notes: '',
          status: 'draft',
          activities: [activity],
        },
        ...current,
      ]
    })
  }

  const createPieces = (input: {
    type: PieceType
    quantity: number
    batchName?: string
    clay?: string
    photoUrl?: string
  }) => {
    const firstShelf = shelves[0]
    if (!firstShelf) return

    const maxSequence = pieces
      .filter((piece) => piece.type === input.type)
      .reduce((max, piece) => Math.max(max, piece.sequence), 0)
    const batchId = input.quantity > 1 ? uid('batch') : undefined
    const created = Array.from({ length: input.quantity }, (_, index) => {
      const sequence = maxSequence + index + 1
      const [color, accent] =
        piecePalette[(maxSequence + index) % piecePalette.length]
      const autoName = `${pieceTypeLabels[input.type]} ${String(
        sequence,
      ).padStart(3, '0')}`

      return {
        id: `${input.type}-${sequence}-${Date.now()}`,
        sequence,
        autoName,
        type: input.type,
        shelfId: firstShelf.id,
        stage: firstShelf.stageIds[0] ?? ('wet' as const),
        status: 'wip' as const,
        clay: input.clay || undefined,
        photoUrl: input.photoUrl,
        batchId,
        batchName: input.batchName || undefined,
        daysInStage: 0,
        color,
        accent,
        tags: [],
        measurements: {},
        history: [
          {
            id: uid('event'),
            date: todayKey,
            title: 'Created',
            detail:
              input.quantity > 1 && input.batchName
                ? `Part of ${input.batchName}`
                : 'Added to the studio',
            stage: firstShelf.stageIds[0] ?? ('wet' as const),
            shelfId: firstShelf.id,
          },
        ],
      } satisfies Piece
    })

    setPieces((current) => [...created, ...current])
    addActivityToToday({
      id: uid('activity'),
      type: 'created',
      title:
        created.length === 1
          ? `Created ${created[0].autoName}`
          : `Created ${created.length} ${pieceTypeLabels[
              input.type
            ].toLowerCase()} pieces`,
      detail:
        input.clay || input.batchName
          ? [input.batchName, input.clay].filter(Boolean).join(' · ')
          : 'Starting details can be added at any time.',
      time: format(new Date(), 'h:mm a'),
      pieceIds: created.map((piece) => piece.id),
    })
    setNewPieceOpen(false)
    setQuickAddOpen(false)
    showToast(
      created.length === 1
        ? `${created[0].autoName} added to ${firstShelf.name}`
        : `${created.length} pieces added to ${firstShelf.name}`,
    )
  }

  const saveProgress = (input: {
    pieceId: string
    shelfId: string
    stage: CeramicStage
    note: string
    measurements: Measurements
    photoUrl?: string
  }) => {
    const piece = pieces.find((candidate) => candidate.id === input.pieceId)
    const destination = shelves.find((shelf) => shelf.id === input.shelfId)
    if (!piece || !destination) return

    const event = {
      id: uid('event'),
      date: todayKey,
      title: stageLabels[input.stage],
      detail: input.note || `Moved to ${destination.name}`,
      stage: input.stage,
      shelfId: input.shelfId,
      measurements: input.measurements,
    }

    setPieces((current) =>
      current.map((candidate) =>
        candidate.id === piece.id
          ? {
              ...candidate,
              shelfId: input.shelfId,
              stage: input.stage,
              status: getStatusForStage(input.stage),
              daysInStage: 0,
              photoUrl: input.photoUrl || candidate.photoUrl,
              measurements: {
                ...candidate.measurements,
                ...input.measurements,
              },
              history: [...candidate.history, event],
            }
          : candidate,
      ),
    )

    addActivityToToday({
      id: uid('activity'),
      type:
        input.stage === 'glaze-applied'
          ? 'glaze'
          : input.stage === 'glaze-fired'
            ? 'firing'
            : 'progress',
      title: `${getDisplayName(piece)} · ${stageLabels[input.stage]}`,
      detail: input.note || `Moved to ${destination.name}.`,
      time: format(new Date(), 'h:mm a'),
      pieceIds: [piece.id],
    })
    setProgressDraft(undefined)
    showToast(`${getDisplayName(piece)} updated`)
  }

  const savePieceDetails = (input: {
    pieceId: string
    customName?: string
    clay?: string
    batchName?: string
    tags: string[]
    photoUrl?: string
  }) => {
    setPieces((current) =>
      current.map((piece) =>
        piece.id === input.pieceId
          ? {
              ...piece,
              customName: input.customName,
              clay: input.clay,
              batchName: input.batchName,
              tags: input.tags,
              photoUrl: input.photoUrl || piece.photoUrl,
            }
          : piece,
      ),
    )
    setEditingPieceId(undefined)
    setSelectedPieceId(input.pieceId)
    showToast('Details saved — no progress logged')
  }

  const renameShelf = (id: string, name: string) => {
    setShelves((current) =>
      current.map((shelf) => (shelf.id === id ? { ...shelf, name } : shelf)),
    )
  }

  const addShelf = () => {
    setShelves((current) => [
      ...current,
      {
        id: uid('shelf'),
        name: `Shelf ${current.length + 1}`,
        color: shelfPalette[current.length % shelfPalette.length],
        stageIds: ['wet'],
      },
    ])
  }

  const moveShelf = (id: string, direction: -1 | 1) => {
    setShelves((current) => {
      const index = current.findIndex((shelf) => shelf.id === id)
      const nextIndex = index + direction
      if (index < 0 || nextIndex < 0 || nextIndex >= current.length) {
        return current
      }
      const reordered = [...current]
      const [shelf] = reordered.splice(index, 1)
      reordered.splice(nextIndex, 0, shelf)
      return reordered
    })
  }

  const removeShelf = (id: string, destinationId: string) => {
    if (shelves.length <= 1 || id === destinationId) return
    setPieces((current) =>
      current.map((piece) =>
        piece.shelfId === id
          ? { ...piece, shelfId: destinationId, daysInStage: 0 }
          : piece,
      ),
    )
    setShelves((current) => current.filter((shelf) => shelf.id !== id))
    showToast('Shelf removed and pieces moved safely')
  }

  const updateLog = (id: string, updates: Partial<LogEntry>) => {
    setLogEntries((current) =>
      current.map((entry) =>
        entry.id === id ? { ...entry, ...updates } : entry,
      ),
    )
  }

  const openTodayLog = () => {
    const today = logEntries.find((entry) => entry.date === todayKey)
    if (today) {
      setSelectedLogDate(today.date)
    } else {
      const newEntry: LogEntry = {
        id: uid('log'),
        date: todayKey,
        title: 'Studio day',
        notes: '',
        status: 'draft',
        activities: [],
      }
      setLogEntries((current) => [newEntry, ...current])
      setSelectedLogDate(todayKey)
    }
  }

  const renderTab = () => {
    if (activeTab === 'pieces') {
      return (
        <PiecesView
          pieces={pieces}
          shelves={shelves}
          entries={logEntries}
          onOpenPiece={setSelectedPieceId}
          onLogProgress={(pieceId, destinationShelfId) =>
            setProgressDraft({ pieceId, destinationShelfId })
          }
          onOpenTodayLog={openTodayLog}
          onManageShelves={() => setManageShelvesOpen(true)}
          onNewPiece={() => setNewPieceOpen(true)}
        />
      )
    }
    if (activeTab === 'logbook') {
      return (
        <LogbookView
          entries={logEntries}
          pieces={pieces}
          onOpenEntry={setSelectedLogDate}
        />
      )
    }
    if (activeTab === 'library') return <LibraryView pieces={pieces} />
    if (activeTab === 'firings')
      return <FiringsView pieces={pieces} onOpenPiece={setSelectedPieceId} />
    return <InsightsView pieces={pieces} shelves={shelves} />
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <Brand />
        <nav className="sidebar-nav" aria-label="Primary navigation">
          {tabItems.map(({ id, label, icon: Icon }) => (
            <button
              type="button"
              key={id}
              className={`sidebar-nav__item ${
                activeTab === id ? 'is-active' : ''
              }`}
              onClick={() => setActiveTab(id)}
            >
              <Icon size={20} strokeWidth={1.8} />
              <span>{label}</span>
            </button>
          ))}
        </nav>
        <button
          type="button"
          className="primary-button sidebar-add"
          onClick={() => setQuickAddOpen(true)}
        >
          <Plus size={18} />
          Add to studio
        </button>
        <div className="sidebar-footer">
          <div className="avatar">EP</div>
          <div>
            <strong>My studio</strong>
            <span>
              <span className="sync-dot" /> Prototype saved locally
            </span>
          </div>
        </div>
      </aside>

      <main className="main-content">
        <header className="mobile-header">
          <Brand />
          <button
            type="button"
            className="icon-button"
            aria-label="More options"
          >
            <MoreHorizontal size={22} />
          </button>
        </header>
        {renderTab()}
      </main>

      <nav className="bottom-nav" aria-label="Primary navigation">
        {tabItems.map(({ id, label, icon: Icon }) => (
          <button
            type="button"
            key={id}
            className={activeTab === id ? 'is-active' : ''}
            onClick={() => setActiveTab(id)}
          >
            <Icon size={21} strokeWidth={1.8} />
            <span>{label}</span>
          </button>
        ))}
      </nav>

      <button
        type="button"
        className="floating-add"
        onClick={() => setQuickAddOpen(true)}
        aria-label="Add to studio"
      >
        <Plus size={24} />
      </button>

      {quickAddOpen && (
        <QuickAddModal
          onClose={() => setQuickAddOpen(false)}
          onNewPiece={() => {
            setQuickAddOpen(false)
            setNewPieceOpen(true)
          }}
          onLogWork={() => {
            setQuickAddOpen(false)
            const firstWip = pieces.find((piece) => piece.status === 'wip')
            if (firstWip) setProgressDraft({ pieceId: firstWip.id })
          }}
          onOpenLog={() => {
            setQuickAddOpen(false)
            setActiveTab('logbook')
            openTodayLog()
          }}
          onPlaceholder={(label) => {
            setQuickAddOpen(false)
            showToast(`${label} is represented in this prototype`)
          }}
        />
      )}

      {newPieceOpen && (
        <NewPieceModal
          clayOptions={clayBodies.map((clay) => clay.name)}
          onClose={() => setNewPieceOpen(false)}
          onCreate={createPieces}
        />
      )}

      {selectedPiece && (
        <PieceDetailModal
          piece={selectedPiece}
          shelves={shelves}
          onClose={() => setSelectedPieceId(undefined)}
          onEditDetails={() => {
            setSelectedPieceId(undefined)
            setEditingPieceId(selectedPiece.id)
          }}
          onLogProgress={() => {
            setSelectedPieceId(undefined)
            setProgressDraft({ pieceId: selectedPiece.id })
          }}
        />
      )}

      {editingPiece && (
        <EditPieceModal
          piece={editingPiece}
          clayOptions={clayBodies.map((clay) => clay.name)}
          onClose={() => {
            setEditingPieceId(undefined)
            setSelectedPieceId(editingPiece.id)
          }}
          onSave={savePieceDetails}
        />
      )}

      {progressDraft && progressPiece && (
        <ProgressModal
          piece={progressPiece}
          shelves={shelves}
          initialDestinationId={progressDraft.destinationShelfId}
          onClose={() => setProgressDraft(undefined)}
          onSave={saveProgress}
        />
      )}

      {manageShelvesOpen && (
        <ManageShelvesModal
          shelves={shelves}
          pieces={pieces}
          onClose={() => setManageShelvesOpen(false)}
          onRename={renameShelf}
          onAdd={addShelf}
          onMove={moveShelf}
          onRemove={removeShelf}
        />
      )}

      {selectedLog && (
        <LogDetailModal
          entry={selectedLog}
          pieces={pieces}
          onClose={() => setSelectedLogDate(undefined)}
          onUpdate={(updates) => updateLog(selectedLog.id, updates)}
          onOpenPiece={(pieceId) => {
            setSelectedLogDate(undefined)
            setSelectedPieceId(pieceId)
          }}
        />
      )}

      {toast && (
        <div className="toast" role="status">
          <CheckCircle2 size={18} />
          {toast}
        </div>
      )}
    </div>
  )
}

function Brand() {
  return (
    <div className="brand" aria-label="Piece of Mine">
      <div className="brand-mark" aria-hidden="true">
        <span />
        <span />
        <span />
      </div>
      <span>
        Piece<span>of</span>Mine
      </span>
    </div>
  )
}

function PageHeader({
  eyebrow,
  title,
  subtitle,
  actions,
}: {
  eyebrow: string
  title: string
  subtitle: string
  actions?: React.ReactNode
}) {
  return (
    <div className="page-header">
      <div>
        <p className="eyebrow">{eyebrow}</p>
        <h1>{title}</h1>
        <p className="page-subtitle">{subtitle}</p>
      </div>
      {actions && <div className="page-actions">{actions}</div>}
    </div>
  )
}

function PiecesView({
  pieces,
  shelves,
  entries,
  onOpenPiece,
  onLogProgress,
  onOpenTodayLog,
  onManageShelves,
  onNewPiece,
}: {
  pieces: Piece[]
  shelves: ShelfDefinition[]
  entries: LogEntry[]
  onOpenPiece: (id: string) => void
  onLogProgress: (pieceId: string, destinationShelfId?: string) => void
  onOpenTodayLog: () => void
  onManageShelves: () => void
  onNewPiece: () => void
}) {
  const [scope, setScope] = useState<'wip' | 'finished' | 'all'>('wip')
  const [display, setDisplay] = useState<'shelf' | 'list'>('shelf')
  const [query, setQuery] = useState('')
  const [activeDragId, setActiveDragId] = useState<string>()
  const todayEntry = entries.find((entry) => entry.date === todayKey)

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(TouchSensor, {
      activationConstraint: { delay: 350, tolerance: 8 },
    }),
    useSensor(KeyboardSensor),
  )

  const visiblePieces = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase()
    return pieces.filter((piece) => {
      const matchesScope =
        scope === 'all' ||
        (scope === 'wip' && piece.status === 'wip') ||
        (scope === 'finished' && piece.status !== 'wip')
      const matchesQuery =
        !normalizedQuery ||
        [
          piece.autoName,
          piece.customName,
          piece.clay,
          piece.glaze,
          ...piece.tags,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase()
          .includes(normalizedQuery)
      return matchesScope && matchesQuery
    })
  }, [pieces, query, scope])

  const handleDragStart = (event: DragStartEvent) => {
    setActiveDragId(String(event.active.id))
  }

  const handleDragEnd = (event: DragEndEvent) => {
    const pieceId = String(event.active.id)
    const destinationShelfId = event.over ? String(event.over.id) : undefined
    setActiveDragId(undefined)
    if (!destinationShelfId) return
    const piece = pieces.find((candidate) => candidate.id === pieceId)
    if (!piece || piece.shelfId === destinationShelfId) return
    onLogProgress(pieceId, destinationShelfId)
  }

  const activePiece = pieces.find((piece) => piece.id === activeDragId)

  return (
    <div className="page">
      <PageHeader
        eyebrow="Your studio"
        title="Pieces"
        subtitle={`${pieces.filter((piece) => piece.status === 'wip').length} works in progress · ${format(
          prototypeToday,
          'EEEE, MMMM d',
        )}`}
        actions={
          <>
            <button
              type="button"
              className="secondary-button"
              onClick={onManageShelves}
            >
              <Settings2 size={17} />
              Shelves
            </button>
            <button type="button" className="primary-button" onClick={onNewPiece}>
              <Plus size={17} />
              New piece
            </button>
          </>
        }
      />

      <button
        type="button"
        className="today-card"
        onClick={onOpenTodayLog}
      >
        <span className="today-card__date">
          <span>{format(prototypeToday, 'd')}</span>
          {format(prototypeToday, 'MMM')}
        </span>
        <span className="today-card__copy">
          <span className="eyebrow">
            {todayEntry ? 'Today’s studio log' : 'Start today’s studio log'}
          </span>
          <strong>
            {todayEntry
              ? `${todayEntry.activities.length} ${
                  todayEntry.activities.length === 1 ? 'activity' : 'activities'
                } recorded`
              : 'Your first action will start it automatically'}
          </strong>
          <span>
            {todayEntry?.notes ||
              'Add a general note, then keep working from your shelves.'}
          </span>
        </span>
        <span className="today-card__action">
          {todayEntry ? 'Continue' : 'Open'}
          <ArrowRight size={18} />
        </span>
      </button>

      <div className="toolbar">
        <div className="segmented-control" aria-label="Piece scope">
          {(['wip', 'finished', 'all'] as const).map((value) => (
            <button
              type="button"
              key={value}
              className={scope === value ? 'is-active' : ''}
              onClick={() => setScope(value)}
            >
              {value === 'wip'
                ? 'In progress'
                : value[0].toUpperCase() + value.slice(1)}
            </button>
          ))}
        </div>
        <label className="search-field">
          <Search size={17} />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search clay, glaze, tag…"
            aria-label="Search pieces"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Clear search"
            >
              <X size={15} />
            </button>
          )}
        </label>
        <div className="view-toggle" aria-label="Piece view">
          <button
            type="button"
            className={display === 'shelf' ? 'is-active' : ''}
            onClick={() => setDisplay('shelf')}
            aria-label="Shelf view"
          >
            <Grid2X2 size={17} />
          </button>
          <button
            type="button"
            className={display === 'list' ? 'is-active' : ''}
            onClick={() => setDisplay('list')}
            aria-label="List view"
          >
            <LayoutList size={17} />
          </button>
        </div>
      </div>

      {display === 'shelf' ? (
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragStart={handleDragStart}
          onDragCancel={() => setActiveDragId(undefined)}
          onDragEnd={handleDragEnd}
        >
          <div className="shelf-stack">
            {shelves.map((shelf) => (
              <StudioShelf
                key={shelf.id}
                shelf={shelf}
                pieces={visiblePieces.filter(
                  (piece) => piece.shelfId === shelf.id,
                )}
                onOpenPiece={onOpenPiece}
                onLogProgress={onLogProgress}
              />
            ))}
          </div>
          <DragOverlay>
            {activePiece && (
              <div className="drag-overlay-piece">
                <PieceArt piece={activePiece} />
                <strong>{getDisplayName(activePiece)}</strong>
              </div>
            )}
          </DragOverlay>
        </DndContext>
      ) : (
        <PieceList
          pieces={visiblePieces}
          shelves={shelves}
          onOpenPiece={onOpenPiece}
          onLogProgress={onLogProgress}
        />
      )}

      {visiblePieces.length === 0 && (
        <div className="empty-state">
          <Sparkles size={24} />
          <h3>No pieces match this view</h3>
          <p>Try a different filter, or add a new piece to your first shelf.</p>
          <button type="button" className="primary-button" onClick={onNewPiece}>
            <Plus size={17} />
            New piece
          </button>
        </div>
      )}
    </div>
  )
}

function StudioShelf({
  shelf,
  pieces,
  onOpenPiece,
  onLogProgress,
}: {
  shelf: ShelfDefinition
  pieces: Piece[]
  onOpenPiece: (id: string) => void
  onLogProgress: (pieceId: string) => void
}) {
  const { isOver, setNodeRef } = useDroppable({ id: shelf.id })

  return (
    <section
      ref={setNodeRef}
      className={`studio-shelf ${isOver ? 'is-over' : ''}`}
      style={{ '--shelf-color': shelf.color } as React.CSSProperties}
    >
      <header className="studio-shelf__header">
        <div>
          <span className="shelf-dot" />
          <h2>{shelf.name}</h2>
          <span>{pieces.length}</span>
        </div>
        <span className="studio-shelf__hint">
          {pieces.length ? 'Long-press to move' : 'Drop a piece here'}
        </span>
      </header>
      <div className="studio-shelf__scene">
        <div className="studio-shelf__pieces">
          {pieces.map((piece) => (
            <DraggablePiece
              key={piece.id}
              piece={piece}
              onOpen={() => onOpenPiece(piece.id)}
              onLogProgress={() => onLogProgress(piece.id)}
            />
          ))}
          {pieces.length === 0 && (
            <div className="shelf-empty">
              <span />
              <p>Nothing resting here yet</p>
            </div>
          )}
        </div>
        <div className="wood-shelf" aria-hidden="true" />
      </div>
    </section>
  )
}

function DraggablePiece({
  piece,
  onOpen,
  onLogProgress,
}: {
  piece: Piece
  onOpen: () => void
  onLogProgress: () => void
}) {
  const { attributes, listeners, setNodeRef, transform, isDragging } =
    useDraggable({
      id: piece.id,
    })

  return (
    <div className={`shelf-piece-wrap ${isDragging ? 'is-dragging' : ''}`}>
      <button
        ref={setNodeRef}
        type="button"
        className="shelf-piece"
        style={{ transform: CSS.Translate.toString(transform) }}
        onClick={onOpen}
        {...listeners}
        {...attributes}
        aria-label={`Open ${getDisplayName(piece)}, ${stageLabels[piece.stage]}`}
      >
        {piece.daysInStage >= 6 && piece.status === 'wip' && (
          <span className="aging-badge" title={`${piece.daysInStage} days here`}>
            {piece.daysInStage}d
          </span>
        )}
        {piece.status === 'failed' && (
          <span className="failed-badge" title="Failed piece">
            <CircleAlert size={13} />
          </span>
        )}
        <PieceArt piece={piece} className="shelf-piece__art" />
        <span className="shelf-piece__label">
          <strong>{getDisplayName(piece)}</strong>
          <small>{stageLabels[piece.stage]}</small>
        </span>
      </button>
      <button
        type="button"
        className="piece-quick-action"
        onClick={onLogProgress}
        aria-label={`Log progress for ${getDisplayName(piece)}`}
      >
        <Edit3 size={13} />
      </button>
    </div>
  )
}

function PieceList({
  pieces,
  shelves,
  onOpenPiece,
  onLogProgress,
}: {
  pieces: Piece[]
  shelves: ShelfDefinition[]
  onOpenPiece: (id: string) => void
  onLogProgress: (pieceId: string) => void
}) {
  return (
    <div className="piece-list">
      {pieces.map((piece) => (
        <article key={piece.id} className="piece-list__row">
          <button type="button" onClick={() => onOpenPiece(piece.id)}>
            <PieceArt piece={piece} className="piece-list__art" />
            <span>
              <strong>{getDisplayName(piece)}</strong>
              <small>
                {piece.clay || 'Clay not added'} · {stageLabels[piece.stage]}
              </small>
            </span>
          </button>
          <span
            className="status-chip"
            style={{
              '--chip-color':
                shelves.find((shelf) => shelf.id === piece.shelfId)?.color ??
                '#777',
            } as React.CSSProperties}
          >
            {shelves.find((shelf) => shelf.id === piece.shelfId)?.name}
          </span>
          <button
            type="button"
            className="secondary-button secondary-button--compact"
            onClick={() => onLogProgress(piece.id)}
          >
            Log progress
          </button>
        </article>
      ))}
    </div>
  )
}

function LogbookView({
  entries,
  pieces,
  onOpenEntry,
}: {
  entries: LogEntry[]
  pieces: Piece[]
  onOpenEntry: (date: string) => void
}) {
  const [mode, setMode] = useState<'diary' | 'calendar'>('diary')
  const [month, setMonth] = useState(() => startOfMonth(prototypeToday))

  const sortedEntries = [...entries].sort((a, b) =>
    b.date.localeCompare(a.date),
  )

  return (
    <div className="page">
      <PageHeader
        eyebrow="Your process"
        title="Logbook"
        subtitle="The story of your studio, organized by the days you worked."
        actions={
          <div className="segmented-control">
            <button
              type="button"
              className={mode === 'diary' ? 'is-active' : ''}
              onClick={() => setMode('diary')}
            >
              <NotebookText size={16} />
              Diary
            </button>
            <button
              type="button"
              className={mode === 'calendar' ? 'is-active' : ''}
              onClick={() => setMode('calendar')}
            >
              <CalendarDays size={16} />
              Calendar
            </button>
          </div>
        }
      />

      {mode === 'diary' ? (
        <div className="diary-layout">
          <div className="diary-intro">
            <span className="eyebrow">Automatic, not another chore</span>
            <h2>Every studio action becomes part of the day.</h2>
            <p>
              Piece updates, glaze notes, photos, and firings collect here as
              you work. Add an overall note only when it helps.
            </p>
          </div>
          <div className="diary-list">
            {sortedEntries.map((entry) => (
              <DiaryCard
                key={entry.id}
                entry={entry}
                pieces={pieces}
                onOpen={() => onOpenEntry(entry.date)}
              />
            ))}
          </div>
        </div>
      ) : (
        <CalendarView
          month={month}
          entries={entries}
          onPrevious={() => setMonth((current) => subMonths(current, 1))}
          onNext={() => setMonth((current) => addMonths(current, 1))}
          onToday={() => setMonth(startOfMonth(prototypeToday))}
          onOpenDate={onOpenEntry}
        />
      )}
    </div>
  )
}

function DiaryCard({
  entry,
  pieces,
  onOpen,
}: {
  entry: LogEntry
  pieces: Piece[]
  onOpen: () => void
}) {
  const entryPieces = Array.from(
    new Set(entry.activities.flatMap((activity) => activity.pieceIds)),
  )
    .map((id) => pieces.find((piece) => piece.id === id))
    .filter(Boolean) as Piece[]

  return (
    <button type="button" className="diary-card" onClick={onOpen}>
      <span className="diary-card__date">
        <strong>{format(parseISO(`${entry.date}T12:00:00`), 'd')}</strong>
        <span>{format(parseISO(`${entry.date}T12:00:00`), 'MMM')}</span>
      </span>
      <span className="diary-card__body">
        <span className="diary-card__title">
          <span>
            <strong>{entry.title || 'Studio day'}</strong>
            <small>
              {entry.location || 'Studio'} · {entry.activities.length}{' '}
              activities
            </small>
          </span>
          <span
            className={`entry-status entry-status--${entry.status}`}
          >
            {entry.status}
          </span>
        </span>
        {entry.notes && <span className="diary-card__note">{entry.notes}</span>}
        <span className="activity-preview">
          {entry.activities.slice(0, 3).map((activity) => (
            <span key={activity.id}>
              <span className={`activity-icon activity-icon--${activity.type}`}>
                {activity.type === 'firing' ? (
                  <Flame size={13} />
                ) : activity.type === 'glaze' ? (
                  <Sparkles size={13} />
                ) : activity.type === 'note' ? (
                  <NotebookText size={13} />
                ) : (
                  <Check size={13} />
                )}
              </span>
              <span>
                <strong>{activity.title}</strong>
                <small>{activity.time}</small>
              </span>
            </span>
          ))}
        </span>
      </span>
      <span className="diary-card__pieces">
        {entryPieces.slice(0, 4).map((piece) => (
          <PieceArt
            key={piece.id}
            piece={piece}
            className="diary-piece-thumb"
            decorative
          />
        ))}
      </span>
      <ChevronRight size={19} />
    </button>
  )
}

function CalendarView({
  month,
  entries,
  onPrevious,
  onNext,
  onToday,
  onOpenDate,
}: {
  month: Date
  entries: LogEntry[]
  onPrevious: () => void
  onNext: () => void
  onToday: () => void
  onOpenDate: (date: string) => void
}) {
  const days = eachDayOfInterval({
    start: startOfWeek(startOfMonth(month)),
    end: endOfWeek(endOfMonth(month)),
  })

  return (
    <section className="calendar-card">
      <header className="calendar-header">
        <div>
          <p className="eyebrow">Studio activity</p>
          <h2>{format(month, 'MMMM yyyy')}</h2>
        </div>
        <div>
          <button type="button" className="text-button" onClick={onToday}>
            Today
          </button>
          <button
            type="button"
            className="icon-button"
            onClick={onPrevious}
            aria-label="Previous month"
          >
            <ChevronLeft size={19} />
          </button>
          <button
            type="button"
            className="icon-button"
            onClick={onNext}
            aria-label="Next month"
          >
            <ChevronRight size={19} />
          </button>
        </div>
      </header>
      <div className="calendar-weekdays" aria-hidden="true">
        {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day) => (
          <span key={day}>{day}</span>
        ))}
      </div>
      <div className="calendar-grid">
        {days.map((day) => {
          const key = format(day, 'yyyy-MM-dd')
          const entry = entries.find((candidate) => candidate.date === key)
          const isToday = isSameDay(day, prototypeToday)
          return (
            <button
              type="button"
              key={key}
              disabled={!entry}
              className={[
                !isSameMonth(day, month) ? 'is-outside' : '',
                entry ? 'has-entry' : '',
                isToday ? 'is-today' : '',
              ]
                .filter(Boolean)
                .join(' ')}
              onClick={() => entry && onOpenDate(key)}
              aria-label={`${format(day, 'MMMM d')}${
                entry ? `, ${entry.activities.length} activities` : ''
              }`}
            >
              <span>{format(day, 'd')}</span>
              {entry && (
                <span className="calendar-activity">
                  <strong>{entry.activities.length}</strong>
                  <span>
                    {entry.activities.slice(0, 3).map((activity) => (
                      <i key={activity.id} />
                    ))}
                  </span>
                  <small>{entry.title || 'Studio day'}</small>
                </span>
              )}
            </button>
          )
        })}
      </div>
    </section>
  )
}

function LibraryView({ pieces }: { pieces: Piece[] }) {
  const [section, setSection] = useState<'clay' | 'glazes' | 'tiles'>('clay')

  return (
    <div className="page">
      <PageHeader
        eyebrow="Materials & results"
        title="Library"
        subtitle="Reusable knowledge, connected back to every piece that produced it."
      />
      <div className="segmented-control library-segments">
        <button
          type="button"
          className={section === 'clay' ? 'is-active' : ''}
          onClick={() => setSection('clay')}
        >
          Clay bodies
        </button>
        <button
          type="button"
          className={section === 'glazes' ? 'is-active' : ''}
          onClick={() => setSection('glazes')}
        >
          Glazes
        </button>
        <button
          type="button"
          className={section === 'tiles' ? 'is-active' : ''}
          onClick={() => setSection('tiles')}
        >
          Test tiles
        </button>
      </div>

      {section === 'clay' && (
        <div className="library-grid">
          {clayBodies.map((clay) => (
            <article className="material-card" key={clay.id}>
              <div
                className="material-swatch material-swatch--clay"
                style={{ '--swatch': clay.color } as React.CSSProperties}
              >
                <span />
              </div>
              <div className="material-card__body">
                <p className="eyebrow">
                  {clay.maker} · {clay.type}
                </p>
                <h2>{clay.name}</h2>
                <div className="material-stats">
                  <span>
                    <small>Firing</small>
                    Cone {clay.cone}
                  </span>
                  <span>
                    <small>Measured shrinkage</small>
                    {clay.shrinkage}%
                  </span>
                  <span>
                    <small>Absorption</small>
                    {clay.absorption}%
                  </span>
                </div>
                <p>{clay.notes}</p>
                <span className="linked-count">
                  {
                    pieces.filter((piece) => piece.clay?.includes(clay.name))
                      .length
                  }{' '}
                  linked pieces
                </span>
              </div>
            </article>
          ))}
        </div>
      )}

      {section === 'glazes' && (
        <div className="library-grid">
          {glazes.map((glaze) => (
            <article className="material-card" key={glaze.id}>
              <div
                className="material-swatch material-swatch--glaze"
                style={{ '--swatch': glaze.color } as React.CSSProperties}
              >
                <span />
              </div>
              <div className="material-card__body">
                <p className="eyebrow">
                  {glaze.maker} · Cone {glaze.cone}
                </p>
                <h2>{glaze.name}</h2>
                <div className="tag-row">
                  <span className="tag">{glaze.finish}</span>
                  {glaze.foodSafe && <span className="tag">Food safe</span>}
                </div>
                <p>{glaze.notes}</p>
                <span className="linked-count">
                  {
                    pieces.filter((piece) =>
                      piece.glaze?.includes(glaze.name),
                    ).length
                  }{' '}
                  linked pieces
                </span>
              </div>
            </article>
          ))}
        </div>
      )}

      {section === 'tiles' && (
        <div className="tile-grid">
          {testTiles.map((tile) => (
            <article className="test-tile-card" key={tile.id}>
              <div className="test-tile-visual">
                {tile.colors.map((color, index) => (
                  <span
                    key={color}
                    style={{
                      background: color,
                      height: `${38 - index * 6}%`,
                    }}
                  />
                ))}
              </div>
              <div>
                <p className="eyebrow">
                  Cone {tile.cone} · {tile.atmosphere}
                </p>
                <h2>{tile.label}</h2>
                <p>{tile.clay}</p>
                <span className="linked-count">{tile.glaze}</span>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  )
}

function FiringsView({
  pieces,
  onOpenPiece,
}: {
  pieces: Piece[]
  onOpenPiece: (id: string) => void
}) {
  return (
    <div className="page">
      <PageHeader
        eyebrow="Kiln room"
        title="Firings"
        subtitle="Loads, schedules, witness cones, and the pieces that came out."
        actions={
          <button type="button" className="primary-button">
            <Plus size={17} />
            New firing
          </button>
        }
      />
      <div className="firing-list">
        {firings.map((firing) => {
          const loadPieces = firing.pieceIds
            .map((id) => pieces.find((piece) => piece.id === id))
            .filter(Boolean) as Piece[]
          return (
            <article className="firing-card" key={firing.id}>
              <div className={`firing-icon firing-icon--${firing.status}`}>
                <Flame size={23} />
              </div>
              <div className="firing-card__main">
                <div className="firing-card__title">
                  <div>
                    <p className="eyebrow">
                      {formatLongDate(firing.date)} · {firing.kiln}
                    </p>
                    <h2>{firing.title}</h2>
                  </div>
                  <span
                    className={`entry-status entry-status--${firing.status}`}
                  >
                    {firing.status}
                  </span>
                </div>
                <div className="firing-meta">
                  <span>
                    <small>Target</small>
                    Cone {firing.cone}
                  </span>
                  <span>
                    <small>Atmosphere</small>
                    {firing.atmosphere}
                  </span>
                  <span>
                    <small>Load</small>
                    {loadPieces.length} pieces
                  </span>
                </div>
                <p>{firing.note}</p>
                <div className="firing-pieces">
                  {loadPieces.map((piece) => (
                    <button
                      type="button"
                      key={piece.id}
                      onClick={() => onOpenPiece(piece.id)}
                      title={getDisplayName(piece)}
                    >
                      <PieceArt piece={piece} decorative />
                    </button>
                  ))}
                </div>
              </div>
              <ChevronRight size={20} />
            </article>
          )
        })}
      </div>
    </div>
  )
}

function InsightsView({
  pieces,
  shelves,
}: {
  pieces: Piece[]
  shelves: ShelfDefinition[]
}) {
  const bMixPieces = pieces.filter((piece) =>
    piece.clay?.includes('B-Mix'),
  )
  const aging = pieces
    .filter((piece) => piece.status === 'wip')
    .sort((a, b) => b.daysInStage - a.daysInStage)
    .slice(0, 4)

  return (
    <div className="page">
      <PageHeader
        eyebrow="Patterns over time"
        title="Insights"
        subtitle="Useful signals from the data you already capture while working."
        actions={
          <button type="button" className="secondary-button">
            Export data
          </button>
        }
      />
      <div className="insight-hero-grid">
        <article className="insight-card insight-card--featured">
          <p className="eyebrow">B-Mix 5 · total shrinkage</p>
          <div className="metric-row">
            <strong>12.4%</strong>
            <span>Across {Math.max(bMixPieces.length, 4)} measured pieces</span>
          </div>
          <div className="shrinkage-visual">
            <div>
              <span style={{ width: '100%' }} />
              <small>Wet · 100%</small>
            </div>
            <div>
              <span style={{ width: '94%' }} />
              <small>Bone-dry · 94%</small>
            </div>
            <div>
              <span style={{ width: '87.6%' }} />
              <small>Fired · 87.6%</small>
            </div>
          </div>
          <p>
            To finish at 10 cm, make the wet dimension approximately{' '}
            <strong>11.4 cm</strong>.
          </p>
        </article>
        <article className="insight-card">
          <p className="eyebrow">This month</p>
          <strong className="big-metric">18</strong>
          <span>pieces moved forward</span>
          <div className="mini-bars">
            {[48, 71, 56, 92, 75, 86, 64].map((height, index) => (
              <span key={index} style={{ height: `${height}%` }} />
            ))}
          </div>
        </article>
        <article className="insight-card">
          <p className="eyebrow">Finished successfully</p>
          <strong className="big-metric">92%</strong>
          <span>One recorded loss in the last 12 pieces</span>
          <div className="success-ring">
            <span>11 / 12</span>
          </div>
        </article>
      </div>

      <div className="insight-lower-grid">
        <article className="insight-card">
          <div className="section-heading">
            <div>
              <p className="eyebrow">Needs attention</p>
              <h2>Waiting in the studio</h2>
            </div>
            <Clock3 size={20} />
          </div>
          <div className="aging-list">
            {aging.map((piece) => (
              <div key={piece.id}>
                <PieceArt piece={piece} decorative />
                <span>
                  <strong>{getDisplayName(piece)}</strong>
                  <small>
                    {
                      shelves.find((shelf) => shelf.id === piece.shelfId)
                        ?.name
                    }{' '}
                    · {piece.daysInStage} days
                  </small>
                </span>
                {piece.daysInStage >= 6 && <span>Check</span>}
              </div>
            ))}
          </div>
        </article>
        <article className="insight-card">
          <div className="section-heading">
            <div>
              <p className="eyebrow">Most reliable combination</p>
              <h2>Floating Blue on B-Mix</h2>
            </div>
            <Sparkles size={20} />
          </div>
          <div className="glaze-result-strip">
            {['#2d5870', '#547f8d', '#d2a95d', '#406b79'].map((color) => (
              <span key={color} style={{ background: color }} />
            ))}
          </div>
          <p>
            Four successful results at cone 6 oxidation. Best results used
            three brushed coats and a slow cool.
          </p>
          <button type="button" className="text-button">
            View linked test tiles <ArrowRight size={15} />
          </button>
        </article>
      </div>
    </div>
  )
}

function QuickAddModal({
  onClose,
  onNewPiece,
  onLogWork,
  onOpenLog,
  onPlaceholder,
}: {
  onClose: () => void
  onNewPiece: () => void
  onLogWork: () => void
  onOpenLog: () => void
  onPlaceholder: (label: string) => void
}) {
  return (
    <Modal
      title="Add to your studio"
      eyebrow="Quick add"
      onClose={onClose}
      size="small"
    >
      <div className="quick-add-grid">
        <button type="button" onClick={onLogWork}>
          <span>
            <Edit3 size={21} />
          </span>
          <strong>Log work</strong>
          <small>Update a piece already on your shelf</small>
        </button>
        <button type="button" onClick={onNewPiece}>
          <span>
            <Plus size={21} />
          </span>
          <strong>New piece or batch</strong>
          <small>Start with only a piece type</small>
        </button>
        <button type="button" onClick={() => onPlaceholder('New firing')}>
          <span>
            <Flame size={21} />
          </span>
          <strong>New firing</strong>
          <small>Build a kiln load and add pieces</small>
        </button>
        <button type="button" onClick={onOpenLog}>
          <span>
            <NotebookText size={21} />
          </span>
          <strong>Studio note</strong>
          <small>Add a general note to today’s log</small>
        </button>
      </div>
    </Modal>
  )
}

function NewPieceModal({
  clayOptions,
  onClose,
  onCreate,
}: {
  clayOptions: string[]
  onClose: () => void
  onCreate: (input: {
    type: PieceType
    quantity: number
    batchName?: string
    clay?: string
    photoUrl?: string
  }) => void
}) {
  const [type, setType] = useState<PieceType>('mug')
  const [quantity, setQuantity] = useState(1)
  const [batchName, setBatchName] = useState('')
  const [clay, setClay] = useState('')
  const [photoUrl, setPhotoUrl] = useState<string>()

  const handlePhoto = (file?: File) => {
    if (!file) return
    setPhotoUrl(URL.createObjectURL(file))
  }

  return (
    <Modal
      title={quantity > 1 ? 'New batch' : 'New piece'}
      eyebrow="Start simple"
      onClose={onClose}
      size="large"
      footer={
        <>
          <button type="button" className="text-button" onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className="primary-button"
            onClick={() =>
              onCreate({
                type,
                quantity,
                batchName: batchName.trim() || undefined,
                clay: clay || undefined,
                photoUrl,
              })
            }
          >
            <Check size={17} />
            {quantity > 1 ? `Create ${quantity} pieces` : 'Create piece'}
          </button>
        </>
      }
    >
      <div className="new-piece-layout">
        <section>
          <div className="field-heading">
            <div>
              <span>1</span>
              <div>
                <strong>What are you making?</strong>
                <small>This is the only required choice.</small>
              </div>
            </div>
          </div>
          <div className="piece-type-grid">
            {pieceTypes.map((pieceType) => (
              <button
                type="button"
                key={pieceType}
                className={type === pieceType ? 'is-active' : ''}
                onClick={() => setType(pieceType)}
              >
                <PieceArt
                  type={pieceType}
                  className="piece-type-art"
                  decorative
                />
                <span>{pieceTypeLabels[pieceType]}</span>
              </button>
            ))}
          </div>
        </section>
        <aside className="new-piece-options">
          <div className="piece-preview">
            <span className="eyebrow">Shelf preview</span>
            <PieceArt
              type={type}
              className="piece-preview__art"
              decorative
              style={photoUrl ? { display: 'none' } : undefined}
            />
            {photoUrl && (
              <img src={photoUrl} alt="Uploaded piece preview" />
            )}
            <strong>
              {pieceTypeLabels[type]}{' '}
              <span>{quantity > 1 ? `× ${quantity}` : 'next ID'}</span>
            </strong>
            <small>
              {photoUrl
                ? 'Prototype preview · automatic cutout follows in production'
                : 'Uses the type silhouette until you add a photo'}
            </small>
          </div>
          <label className="form-field">
            <span>Quantity</span>
            <div className="quantity-control">
              <button
                type="button"
                onClick={() => setQuantity((value) => Math.max(1, value - 1))}
                aria-label="Decrease quantity"
              >
                −
              </button>
              <strong>{quantity}</strong>
              <button
                type="button"
                onClick={() => setQuantity((value) => Math.min(24, value + 1))}
                aria-label="Increase quantity"
              >
                +
              </button>
            </div>
          </label>
          {quantity > 1 && (
            <label className="form-field">
              <span>Set or series name <small>optional</small></span>
              <input
                value={batchName}
                onChange={(event) => setBatchName(event.target.value)}
                placeholder="Morning mug set"
              />
            </label>
          )}
          <label className="form-field">
            <span>Clay body <small>optional</small></span>
            <select value={clay} onChange={(event) => setClay(event.target.value)}>
              <option value="">Add later</option>
              {clayOptions.map((option) => (
                <option key={option}>{option}</option>
              ))}
            </select>
          </label>
          <label className="upload-field">
            <ImagePlus size={19} />
            <span>
              <strong>Add a photo</strong>
              <small>Original is always kept</small>
            </span>
            <input
              type="file"
              accept="image/*"
              onChange={(event) => handlePhoto(event.target.files?.[0])}
            />
          </label>
          {photoUrl && (
            <div className="cutout-status">
              <WandSparkles size={17} />
              <span>
                <strong>Cutout step previewed</strong>
                <small>Crop, retry, and fallback controls come next.</small>
              </span>
              <button
                type="button"
                className="icon-button"
                onClick={() => setPhotoUrl(undefined)}
                aria-label="Remove photo"
              >
                <RotateCcw size={16} />
              </button>
            </div>
          )}
        </aside>
      </div>
    </Modal>
  )
}

function ProgressModal({
  piece,
  shelves,
  initialDestinationId,
  onClose,
  onSave,
}: {
  piece: Piece
  shelves: ShelfDefinition[]
  initialDestinationId?: string
  onClose: () => void
  onSave: (input: {
    pieceId: string
    shelfId: string
    stage: CeramicStage
    note: string
    measurements: Measurements
    photoUrl?: string
  }) => void
}) {
  const initialShelfId = initialDestinationId ?? piece.shelfId
  const [shelfId, setShelfId] = useState(initialShelfId)
  const initialShelf = shelves.find((shelf) => shelf.id === initialShelfId)
  const [stage, setStage] = useState<CeramicStage>(
    getDefaultStage(initialShelf, piece.stage),
  )
  const [note, setNote] = useState('')
  const [weight, setWeight] = useState(
    piece.measurements.weight?.toString() ?? '',
  )
  const [height, setHeight] = useState(
    piece.measurements.height?.toString() ?? '',
  )
  const [diameter, setDiameter] = useState(
    piece.measurements.diameter?.toString() ?? '',
  )
  const [photoUrl, setPhotoUrl] = useState<string>()

  const changeShelf = (nextShelfId: string) => {
    setShelfId(nextShelfId)
    setStage(
      getDefaultStage(
        shelves.find((shelf) => shelf.id === nextShelfId),
        stage,
      ),
    )
  }

  return (
    <Modal
      title={`Log progress · ${getDisplayName(piece)}`}
      eyebrow="Today’s studio log"
      onClose={onClose}
      size="large"
      footer={
        <>
          <button type="button" className="text-button" onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className="primary-button"
            onClick={() =>
              onSave({
                pieceId: piece.id,
                shelfId,
                stage,
                note: note.trim(),
                measurements: {
                  weight: weight ? Number(weight) : undefined,
                  height: height ? Number(height) : undefined,
                  diameter: diameter ? Number(diameter) : undefined,
                },
                photoUrl,
              })
            }
          >
            <Check size={17} />
            Save to log
          </button>
        </>
      }
    >
      <div className="progress-layout">
        <aside className="progress-piece-card">
          <PieceArt piece={piece} />
          <strong>{getDisplayName(piece)}</strong>
          <span>{piece.clay || 'Clay body not added'}</span>
          <div className="progress-route">
            <span>
              {
                shelves.find((candidate) => candidate.id === piece.shelfId)
                  ?.name
              }
            </span>
            <ArrowRight size={15} />
            <strong>
              {shelves.find((candidate) => candidate.id === shelfId)?.name}
            </strong>
          </div>
        </aside>
        <section className="progress-form">
          <div className="form-row">
            <label className="form-field">
              <span>Shelf</span>
              <select
                value={shelfId}
                onChange={(event) => changeShelf(event.target.value)}
              >
                {shelves.map((shelf) => (
                  <option key={shelf.id} value={shelf.id}>
                    {shelf.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="form-field">
              <span>Ceramic substage</span>
              <select
                value={stage}
                onChange={(event) =>
                  setStage(event.target.value as CeramicStage)
                }
              >
                {stageOptions.map((option) => (
                  <option key={option} value={option}>
                    {stageLabels[option]}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="measurement-grid">
            <label className="metric-field">
              <Weight size={18} />
              <span>
                <small>Weight</small>
                <input
                  type="number"
                  inputMode="decimal"
                  value={weight}
                  onChange={(event) => setWeight(event.target.value)}
                  placeholder="—"
                />
                <em>g</em>
              </span>
            </label>
            <label className="metric-field">
              <Ruler size={18} />
              <span>
                <small>Height</small>
                <input
                  type="number"
                  inputMode="decimal"
                  value={height}
                  onChange={(event) => setHeight(event.target.value)}
                  placeholder="—"
                />
                <em>cm</em>
              </span>
            </label>
            <label className="metric-field">
              <Ruler size={18} />
              <span>
                <small>Diameter</small>
                <input
                  type="number"
                  inputMode="decimal"
                  value={diameter}
                  onChange={(event) => setDiameter(event.target.value)}
                  placeholder="—"
                />
                <em>cm</em>
              </span>
            </label>
          </div>
          <label className="form-field">
            <span>Studio note <small>optional</small></span>
            <textarea
              rows={4}
              value={note}
              onChange={(event) => setNote(event.target.value)}
              placeholder="What changed? What should you remember next time?"
            />
          </label>
          <label className="photo-capture-field">
            {photoUrl ? (
              <img src={photoUrl} alt="New progress preview" />
            ) : (
              <Camera size={25} />
            )}
            <span>
              <strong>{photoUrl ? 'Photo ready' : 'Add progress photo'}</strong>
              <small>Camera-first on a phone · original kept</small>
            </span>
            <input
              type="file"
              accept="image/*"
              capture="environment"
              onChange={(event) => {
                const file = event.target.files?.[0]
                if (file) setPhotoUrl(URL.createObjectURL(file))
              }}
            />
          </label>
          <div className="automatic-log-note">
            <NotebookText size={18} />
            <span>
              <strong>This will appear in today’s diary automatically.</strong>
              <small>No second logbook entry is needed.</small>
            </span>
          </div>
        </section>
      </div>
    </Modal>
  )
}

function EditPieceModal({
  piece,
  clayOptions,
  onClose,
  onSave,
}: {
  piece: Piece
  clayOptions: string[]
  onClose: () => void
  onSave: (input: {
    pieceId: string
    customName?: string
    clay?: string
    batchName?: string
    tags: string[]
    photoUrl?: string
  }) => void
}) {
  const [customName, setCustomName] = useState(piece.customName ?? '')
  const [clay, setClay] = useState(piece.clay ?? '')
  const [batchName, setBatchName] = useState(piece.batchName ?? '')
  const [tags, setTags] = useState(piece.tags.join(', '))
  const [photoUrl, setPhotoUrl] = useState<string>()

  return (
    <Modal
      title={`Edit details · ${piece.autoName}`}
      eyebrow="Piece metadata"
      onClose={onClose}
      size="medium"
      footer={
        <>
          <button type="button" className="text-button" onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className="primary-button"
            onClick={() =>
              onSave({
                pieceId: piece.id,
                customName: customName.trim() || undefined,
                clay: clay || undefined,
                batchName: batchName.trim() || undefined,
                tags: tags
                  .split(',')
                  .map((tag) => tag.trim())
                  .filter(Boolean),
                photoUrl,
              })
            }
          >
            <Check size={17} />
            Save details
          </button>
        </>
      }
    >
      <div className="metadata-edit-note">
        <Edit3 size={19} />
        <span>
          <strong>This changes the piece record only.</strong>
          <small>
            It will not move a shelf, add a timeline event, or appear in the
            daily logbook.
          </small>
        </span>
      </div>

      <div className="edit-details-layout">
        <div className="edit-piece-preview">
          <PieceArt
            piece={photoUrl ? { ...piece, photoUrl } : piece}
            className="edit-piece-preview__art"
          />
          <strong>{customName.trim() || piece.autoName}</strong>
          <small>{piece.autoName} remains the stable piece ID</small>
        </div>

        <div className="edit-details-form">
          <label className="form-field">
            <span>Display name <small>optional</small></span>
            <input
              value={customName}
              onChange={(event) => setCustomName(event.target.value)}
              placeholder={piece.autoName}
            />
          </label>
          <label className="form-field">
            <span>Clay body <small>optional</small></span>
            <select value={clay} onChange={(event) => setClay(event.target.value)}>
              <option value="">Not added</option>
              {piece.clay && !clayOptions.includes(piece.clay) && (
                <option value={piece.clay}>{piece.clay}</option>
              )}
              {clayOptions.map((option) => (
                <option key={option}>{option}</option>
              ))}
            </select>
          </label>
          <label className="form-field">
            <span>Set or series <small>optional</small></span>
            <input
              value={batchName}
              onChange={(event) => setBatchName(event.target.value)}
              placeholder="Morning mug set"
            />
          </label>
          <label className="form-field">
            <span>Tags <small>comma-separated</small></span>
            <input
              value={tags}
              onChange={(event) => setTags(event.target.value)}
              placeholder="handled, daily ware"
            />
          </label>
          <label className="upload-field">
            <ImagePlus size={19} />
            <span>
              <strong>Replace shelf image</strong>
              <small>
                Updates the piece portrait without logging studio progress
              </small>
            </span>
            <input
              type="file"
              accept="image/*"
              onChange={(event) => {
                const file = event.target.files?.[0]
                if (file) setPhotoUrl(URL.createObjectURL(file))
              }}
            />
          </label>
        </div>
      </div>
    </Modal>
  )
}

function PieceDetailModal({
  piece,
  shelves,
  onClose,
  onEditDetails,
  onLogProgress,
}: {
  piece: Piece
  shelves: ShelfDefinition[]
  onClose: () => void
  onEditDetails: () => void
  onLogProgress: () => void
}) {
  const firstMeasurement = piece.history.find(
    (event) => event.measurements?.height || event.measurements?.diameter,
  )?.measurements
  const currentMeasurement = piece.measurements
  const shrinkage =
    firstMeasurement?.diameter && currentMeasurement.diameter
      ? (
          ((firstMeasurement.diameter - currentMeasurement.diameter) /
            firstMeasurement.diameter) *
          100
        ).toFixed(1)
      : undefined

  return (
    <Modal
      title={getDisplayName(piece)}
      eyebrow={piece.autoName}
      onClose={onClose}
      size="large"
      footer={
        <>
          <button type="button" className="text-button" onClick={onClose}>
            Close
          </button>
          <button
            type="button"
            className="secondary-button"
            onClick={onEditDetails}
          >
            <Edit3 size={17} />
            Edit details
          </button>
          <button
            type="button"
            className="primary-button"
            onClick={onLogProgress}
          >
            <Edit3 size={17} />
            Log progress
          </button>
        </>
      }
    >
      <div className="piece-detail-layout">
        <aside className="piece-portrait">
          <div className="piece-portrait__stage">
            <PieceArt piece={piece} />
            <div className="mini-wood-shelf" />
          </div>
          <div className="piece-portrait__meta">
            <span
              className="status-chip"
              style={{
                '--chip-color':
                  shelves.find((shelf) => shelf.id === piece.shelfId)?.color ??
                  '#777',
              } as React.CSSProperties}
            >
              {shelves.find((shelf) => shelf.id === piece.shelfId)?.name}
            </span>
            <span className="tag">{stageLabels[piece.stage]}</span>
            {piece.clay && <span className="tag">{piece.clay}</span>}
          </div>
          {piece.glaze && (
            <div className="detail-callout">
              <Sparkles size={17} />
              <span>
                <small>Glaze</small>
                <strong>{piece.glaze}</strong>
              </span>
            </div>
          )}
          {piece.batchName && (
            <div className="detail-callout">
              <Layers3 size={17} />
              <span>
                <small>Set / series</small>
                <strong>{piece.batchName}</strong>
              </span>
            </div>
          )}
        </aside>
        <section className="piece-detail-main">
          <div className="detail-section">
            <div className="section-heading">
              <div>
                <p className="eyebrow">Measurements</p>
                <h3>Current dimensions</h3>
              </div>
              {shrinkage && (
                <span className="shrinkage-pill">{shrinkage}% smaller</span>
              )}
            </div>
            <div className="detail-metrics">
              <span>
                <Weight size={17} />
                <small>Weight</small>
                <strong>
                  {piece.measurements.weight
                    ? `${piece.measurements.weight} g`
                    : '—'}
                </strong>
              </span>
              <span>
                <Ruler size={17} />
                <small>Height</small>
                <strong>
                  {piece.measurements.height
                    ? `${piece.measurements.height} cm`
                    : '—'}
                </strong>
              </span>
              <span>
                <Ruler size={17} />
                <small>Diameter</small>
                <strong>
                  {piece.measurements.diameter
                    ? `${piece.measurements.diameter} cm`
                    : '—'}
                </strong>
              </span>
            </div>
          </div>
          <div className="detail-section">
            <div className="section-heading">
              <div>
                <p className="eyebrow">Piece history</p>
                <h3>Stage timeline</h3>
              </div>
              <span>{piece.history.length} entries</span>
            </div>
            <div className="timeline">
              {[...piece.history].reverse().map((event, index) => (
                <article key={event.id}>
                  <span className="timeline-marker">
                    {index === 0 ? <Check size={13} /> : null}
                  </span>
                  <div>
                    <header>
                      <strong>{event.title}</strong>
                      <time>{formatLongDate(event.date)}</time>
                    </header>
                    {event.detail && <p>{event.detail}</p>}
                    {event.measurements && (
                      <div className="timeline-measurements">
                        {event.measurements.weight && (
                          <span>{event.measurements.weight} g</span>
                        )}
                        {event.measurements.height && (
                          <span>{event.measurements.height} cm high</span>
                        )}
                        {event.measurements.diameter && (
                          <span>{event.measurements.diameter} cm wide</span>
                        )}
                      </div>
                    )}
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>
      </div>
    </Modal>
  )
}

function ManageShelvesModal({
  shelves,
  pieces,
  onClose,
  onRename,
  onAdd,
  onMove,
  onRemove,
}: {
  shelves: ShelfDefinition[]
  pieces: Piece[]
  onClose: () => void
  onRename: (id: string, name: string) => void
  onAdd: () => void
  onMove: (id: string, direction: -1 | 1) => void
  onRemove: (id: string, destinationId: string) => void
}) {
  const [removingId, setRemovingId] = useState<string>()
  const [destinationId, setDestinationId] = useState<string>()

  const beginRemove = (id: string) => {
    const fallback = shelves.find((shelf) => shelf.id !== id)
    setRemovingId(id)
    setDestinationId(fallback?.id)
  }

  return (
    <Modal
      title="Arrange your shelves"
      eyebrow="Flexible studio"
      onClose={onClose}
      size="medium"
      footer={
        <>
          <span className="footer-note">At least one shelf always remains.</span>
          <button type="button" className="primary-button" onClick={onClose}>
            Done
          </button>
        </>
      }
    >
      <p className="modal-intro">
        Shelves are visual groups. Your precise ceramic substage stays separate
        for analytics, even when you rename or rearrange these.
      </p>
      <div className="shelf-manager">
        {shelves.map((shelf, index) => {
          const count = pieces.filter(
            (piece) => piece.shelfId === shelf.id,
          ).length
          const isRemoving = removingId === shelf.id
          return (
            <div className="shelf-manager__row" key={shelf.id}>
              <span
                className="shelf-manager__color"
                style={{ background: shelf.color }}
              />
              <label>
                <span className="sr-only">Shelf name</span>
                <input
                  value={shelf.name}
                  onChange={(event) => onRename(shelf.id, event.target.value)}
                />
                <small>{count} pieces</small>
              </label>
              <div className="shelf-manager__actions">
                <button
                  type="button"
                  className="icon-button"
                  onClick={() => onMove(shelf.id, -1)}
                  disabled={index === 0}
                  aria-label={`Move ${shelf.name} up`}
                >
                  <ChevronUp size={17} />
                </button>
                <button
                  type="button"
                  className="icon-button"
                  onClick={() => onMove(shelf.id, 1)}
                  disabled={index === shelves.length - 1}
                  aria-label={`Move ${shelf.name} down`}
                >
                  <ChevronDown size={17} />
                </button>
                <button
                  type="button"
                  className="icon-button icon-button--danger"
                  onClick={() => beginRemove(shelf.id)}
                  disabled={shelves.length === 1}
                  aria-label={`Remove ${shelf.name}`}
                >
                  <Trash2 size={17} />
                </button>
              </div>
              {isRemoving && (
                <div className="shelf-remove-confirm">
                  <span>
                    Move {count} {count === 1 ? 'piece' : 'pieces'} to
                  </span>
                  <select
                    value={destinationId}
                    onChange={(event) => setDestinationId(event.target.value)}
                  >
                    {shelves
                      .filter((candidate) => candidate.id !== shelf.id)
                      .map((candidate) => (
                        <option key={candidate.id} value={candidate.id}>
                          {candidate.name}
                        </option>
                      ))}
                  </select>
                  <button
                    type="button"
                    className="danger-button"
                    disabled={!destinationId}
                    onClick={() => {
                      if (destinationId) {
                        onRemove(shelf.id, destinationId)
                        setRemovingId(undefined)
                      }
                    }}
                  >
                    Move & remove
                  </button>
                  <button
                    type="button"
                    className="text-button"
                    onClick={() => setRemovingId(undefined)}
                  >
                    Cancel
                  </button>
                </div>
              )}
            </div>
          )
        })}
      </div>
      <button type="button" className="add-shelf-button" onClick={onAdd}>
        <Plus size={17} />
        Add shelf
      </button>
    </Modal>
  )
}

function LogDetailModal({
  entry,
  pieces,
  onClose,
  onUpdate,
  onOpenPiece,
}: {
  entry: LogEntry
  pieces: Piece[]
  onClose: () => void
  onUpdate: (updates: Partial<LogEntry>) => void
  onOpenPiece: (pieceId: string) => void
}) {
  return (
    <Modal
      title={entry.title || 'Studio day'}
      eyebrow={formatLongDate(entry.date)}
      onClose={onClose}
      size="large"
      footer={
        <>
          <span className="footer-note">
            Piece activity is saved whether this entry is draft or complete.
          </span>
          <button
            type="button"
            className={
              entry.status === 'complete'
                ? 'secondary-button'
                : 'primary-button'
            }
            onClick={() =>
              onUpdate({
                status: entry.status === 'complete' ? 'draft' : 'complete',
              })
            }
          >
            {entry.status === 'complete' ? (
              <>
                <RotateCcw size={17} /> Reopen
              </>
            ) : (
              <>
                <Check size={17} /> Finish session
              </>
            )}
          </button>
        </>
      }
    >
      <div className="log-detail-layout">
        <aside className="log-detail-notes">
          <label className="form-field">
            <span>Session title</span>
            <input
              value={entry.title || ''}
              onChange={(event) => onUpdate({ title: event.target.value })}
              placeholder="Open studio"
            />
          </label>
          <label className="form-field">
            <span>Location</span>
            <input
              value={entry.location || ''}
              onChange={(event) => onUpdate({ location: event.target.value })}
              placeholder="Home studio"
            />
          </label>
          <label className="form-field">
            <span>Overall note</span>
            <textarea
              rows={8}
              value={entry.notes}
              onChange={(event) => onUpdate({ notes: event.target.value })}
              placeholder="What stood out today?"
            />
          </label>
          <label className="photo-capture-field photo-capture-field--compact">
            <ImagePlus size={21} />
            <span>
              <strong>Add a day photo</strong>
              <small>Studio setup, kiln, tools, or inspiration</small>
            </span>
            <input type="file" accept="image/*" />
          </label>
        </aside>
        <section className="log-activity-list">
          <div className="section-heading">
            <div>
              <p className="eyebrow">Built automatically</p>
              <h3>Studio activity</h3>
            </div>
            <span>{entry.activities.length} entries</span>
          </div>
          {entry.activities.length === 0 ? (
            <div className="empty-state empty-state--compact">
              <NotebookText size={22} />
              <h3>No activity yet</h3>
              <p>Your first piece update will appear here automatically.</p>
            </div>
          ) : (
            entry.activities.map((activity) => (
              <article key={activity.id}>
                <span className={`activity-icon activity-icon--${activity.type}`}>
                  {activity.type === 'firing' ? (
                    <Flame size={15} />
                  ) : activity.type === 'glaze' ? (
                    <Sparkles size={15} />
                  ) : activity.type === 'note' ? (
                    <NotebookText size={15} />
                  ) : (
                    <Check size={15} />
                  )}
                </span>
                <div>
                  <header>
                    <strong>{activity.title}</strong>
                    <time>{activity.time}</time>
                  </header>
                  <p>{activity.detail}</p>
                  {activity.pieceIds.length > 0 && (
                    <div className="activity-pieces">
                      {activity.pieceIds.map((pieceId) => {
                        const piece = pieces.find(
                          (candidate) => candidate.id === pieceId,
                        )
                        return piece ? (
                          <button
                            type="button"
                            key={piece.id}
                            onClick={() => onOpenPiece(piece.id)}
                          >
                            <PieceArt piece={piece} decorative />
                            {getDisplayName(piece)}
                          </button>
                        ) : null
                      })}
                    </div>
                  )}
                </div>
              </article>
            ))
          )}
        </section>
      </div>
    </Modal>
  )
}

export default App
