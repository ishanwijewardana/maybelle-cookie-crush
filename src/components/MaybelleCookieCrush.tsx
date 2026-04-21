import { useState, useEffect, useCallback, useRef } from 'react'
import type { Board, Cookie, GamePhase, Level } from '@/lib/gameTypes'
import {
  COOKIE_EMOJIS, COOKIE_BG, POWERUP_EMOJIS, LEVELS,
} from '@/lib/gameTypes'
import {
  createBoard, createCookie, findMatches, applyMatches, clearMatched,
  applyGravity, fillEmpty, swapCells, areAdjacent,
  hasValidMoves, activatePowerUp,
} from '@/lib/gameLogic'

const THEME_STYLES = {
  '2pm-office': {
    bg: 'from-slate-800 via-blue-900 to-slate-900',
    accent: 'bg-blue-500',
    panel: 'bg-slate-800/80 border-blue-500/30',
    text: 'text-blue-300',
    emoji: '💼',
    tagline: 'Stay awake, stay crunchy.',
  },
  'school-pickup': {
    bg: 'from-orange-800 via-amber-700 to-yellow-800',
    accent: 'bg-orange-500',
    panel: 'bg-amber-900/80 border-orange-400/30',
    text: 'text-orange-200',
    emoji: '🎒',
    tagline: 'Quick, before the bell rings!',
  },
  'evening-sofa': {
    bg: 'from-purple-900 via-indigo-900 to-slate-900',
    accent: 'bg-purple-500',
    panel: 'bg-purple-900/80 border-purple-400/30',
    text: 'text-purple-200',
    emoji: '🛋️',
    tagline: 'Cozy crumbles, earned.',
  },
}

export default function MaybelleCookieCrush() {
  const [board, setBoard] = useState<Board>(() => createBoard())
  const [score, setScore] = useState(0)
  const [moves, setMoves] = useState(30)
  const [level, setLevel] = useState<Level>(LEVELS[0])
  const [highScore, setHighScore] = useState(() => {
    try { return parseInt(localStorage.getItem('mcc-highscore') ?? '0') } catch { return 0 }
  })
  const [phase, setPhase] = useState<GamePhase>('idle')
  const [selected, setSelected] = useState<[number, number] | null>(null)
  const [combo, setCombo] = useState(0)
  const [comboText, setComboText] = useState<string | null>(null)
  const [timeLeft, setTimeLeft] = useState<number | null>(null)
  const [showLevelComplete, setShowLevelComplete] = useState(false)
  const [showGameOver, setShowGameOver] = useState(false)
  const [showLevelSelect, setShowLevelSelect] = useState(false)
  const [soundEnabled, setSoundEnabled] = useState(true)
  const [animatingCells, setAnimatingCells] = useState<Set<string>>(new Set())
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const phaseRef = useRef(phase)
  phaseRef.current = phase

  const playSound = useCallback((type: 'match' | 'swap' | 'powerup' | 'combo' | 'complete') => {
    if (!soundEnabled) return
    try {
      const ctx = new AudioContext()
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.connect(gain)
      gain.connect(ctx.destination)
      const freqMap = { match: 440, swap: 330, powerup: 880, combo: 660, complete: 520 }
      const durMap = { match: 0.1, swap: 0.08, powerup: 0.3, combo: 0.2, complete: 0.5 }
      osc.frequency.setValueAtTime(freqMap[type], ctx.currentTime)
      if (type === 'complete') {
        osc.frequency.setValueAtTime(520, ctx.currentTime)
        osc.frequency.setValueAtTime(660, ctx.currentTime + 0.15)
        osc.frequency.setValueAtTime(880, ctx.currentTime + 0.3)
      }
      gain.gain.setValueAtTime(0.15, ctx.currentTime)
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + durMap[type])
      osc.start(ctx.currentTime)
      osc.stop(ctx.currentTime + durMap[type])
    } catch { /* audio not supported */ }
  }, [soundEnabled])

  const processBoard = useCallback(async (currentBoard: Board, currentScore: number, comboCount: number) => {
    const matches = findMatches(currentBoard)
    if (matches.length === 0) {
      setBoard(currentBoard)
      setPhase('idle')
      setCombo(0)
      if (!hasValidMoves(currentBoard)) {
        setTimeout(() => {
          setBoard(createBoard())
        }, 500)
      }
      return
    }

    playSound(comboCount > 1 ? 'combo' : 'match')

    if (comboCount > 1) {
      setComboText(`🔥 ${comboCount}x COMBO!`)
      setTimeout(() => setComboText(null), 1500)
    }

    // Highlight matched cells
    const matchedCells = new Set(matches.flatMap(m => m.cells.map(([r, c]) => `${r},${c}`)))
    setAnimatingCells(matchedCells)

    const { board: matchedBoard, score: matchScore, powerUps } = applyMatches(currentBoard, matches)
    const comboBonus = comboCount > 1 ? matchScore * (comboCount - 1) * 0.5 : 0
    const totalScore = currentScore + matchScore + Math.floor(comboBonus)

    await delay(350)
    setAnimatingCells(new Set())

    // Activate power-ups that were created
    let finalBoard = clearMatched(matchedBoard)

    // Place power-up cookies at cleared positions
    for (const { row, col, type } of powerUps) {
      if (finalBoard[row][col] === null && type) {
        finalBoard[row][col] = { ...createCookie(undefined, type), isNew: true }
      }
    }

    setPhase('falling')
    const afterGravity = applyGravity(finalBoard)
    await delay(200)

    setPhase('filling')
    const afterFill = fillEmpty(afterGravity)
    setBoard(afterFill)
    setScore(totalScore)
    setCombo(comboCount + 1)

    await delay(300)
    processBoard(afterFill, totalScore, comboCount + 1)
  }, [playSound])

  const handleCellClick = useCallback((row: number, col: number) => {
    if (phase !== 'idle' && phase !== 'selecting') return
    if (moves <= 0) return

    const cookie = board[row][col]
    if (!cookie) return

    if (selected === null) {
      setSelected([row, col])
      setPhase('selecting')
      return
    }

    const [selRow, selCol] = selected

    // Click on power-up to activate it
    if (cookie.powerUp && row === selRow && col === selCol) {
      setSelected(null)
      setPhase('matching')
      const { board: pwBoard, score: pwScore } = activatePowerUp(board, row, col)
      playSound('powerup')
      setMoves(m => m - 1)
      processBoard(clearMatched(pwBoard), score + pwScore, 0)
      return
    }

    if (row === selRow && col === selCol) {
      setSelected(null)
      setPhase('idle')
      return
    }

    if (!areAdjacent(selRow, selCol, row, col)) {
      setSelected([row, col])
      return
    }

    // Attempt swap
    const swapped = swapCells(board, selRow, selCol, row, col)
    const matches = findMatches(swapped)

    setSelected(null)

    if (matches.length === 0) {
      // Invalid swap - bounce back
      playSound('swap')
      setBoard(swapped)
      setTimeout(() => setBoard(board), 300)
      return
    }

    playSound('swap')
    setMoves(m => m - 1)
    setPhase('matching')
    processBoard(swapped, score, 0)
  }, [phase, board, selected, moves, score, processBoard, playSound])

  // Level timer
  useEffect(() => {
    if (level.timeLimit && phase === 'idle') {
      if (timeLeft === null) setTimeLeft(level.timeLimit)
    }
  }, [level, phase, timeLeft])

  useEffect(() => {
    if (timeLeft === null) return
    if (timerRef.current) clearInterval(timerRef.current)
    if (timeLeft <= 0) {
      handleGameOver()
      return
    }
    timerRef.current = setInterval(() => {
      setTimeLeft(t => {
        if (t === null || t <= 1) { clearInterval(timerRef.current!); return 0 }
        return t - 1
      })
    }, 1000)
    return () => { if (timerRef.current) clearInterval(timerRef.current) }
  }, [timeLeft])

  // Check win/lose conditions
  useEffect(() => {
    if (phase !== 'idle') return
    if (score >= level.targetScore) {
      playSound('complete')
      setTimeout(() => setShowLevelComplete(true), 400)
    } else if (moves <= 0 && score < level.targetScore) {
      setTimeout(() => handleGameOver(), 400)
    }
  }, [phase, score, moves, level])

  function handleGameOver() {
    setShowGameOver(true)
    const newHigh = Math.max(score, highScore)
    setHighScore(newHigh)
    try { localStorage.setItem('mcc-highscore', String(newHigh)) } catch {}
  }

  function startLevel(lvl: Level) {
    setLevel(lvl)
    setBoard(createBoard())
    setScore(0)
    setMoves(lvl.moves)
    setSelected(null)
    setPhase('idle')
    setCombo(0)
    setComboText(null)
    setShowLevelComplete(false)
    setShowGameOver(false)
    setShowLevelSelect(false)
    setTimeLeft(lvl.timeLimit ?? null)
    if (timerRef.current) clearInterval(timerRef.current)
  }

  function nextLevel() {
    const nextIdx = LEVELS.findIndex(l => l.id === level.id) + 1
    if (nextIdx < LEVELS.length) {
      startLevel(LEVELS[nextIdx])
    } else {
      startLevel(LEVELS[0])
    }
  }

  const theme = THEME_STYLES[level.theme]

  return (
    <div className={`min-h-screen bg-gradient-to-br ${theme.bg} flex flex-col items-center justify-start p-4 relative overflow-hidden`}>
      {/* Background decoration */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        {['🍪', '🌾', '🥜', '🍫', '⚡'].map((e, i) => (
          <div
            key={i}
            className="absolute text-4xl opacity-5 animate-pulse"
            style={{
              left: `${10 + i * 20}%`,
              top: `${5 + (i % 3) * 30}%`,
              animationDelay: `${i * 0.7}s`,
              animationDuration: `${3 + i}s`,
            }}
          >
            {e}
          </div>
        ))}
      </div>

      {/* Header */}
      <div className="w-full max-w-lg mb-4 relative z-10">
        <div className="text-center mb-2">
          <h1 className="text-2xl font-black text-white tracking-tight">
            🍪 Maybelle Cookie Crush
          </h1>
          <p className={`text-xs ${theme.text} font-medium`}>{theme.emoji} {theme.tagline}</p>
        </div>

        {/* Stats bar */}
        <div className={`grid grid-cols-3 gap-2 p-3 rounded-2xl border backdrop-blur-sm ${theme.panel}`}>
          <StatBox label="Score" value={score.toLocaleString()} highlight={score >= level.targetScore * 0.7} />
          <StatBox label={level.timeLimit ? 'Time' : 'Moves'} value={level.timeLimit ? formatTime(timeLeft ?? level.timeLimit) : String(moves)} highlight={moves <= 5 || (timeLeft !== null && timeLeft <= 10)} />
          <StatBox label="Target" value={level.targetScore.toLocaleString()} />
        </div>

        {/* Level info + controls */}
        <div className="flex items-center justify-between mt-2 px-1">
          <button
            onClick={() => setShowLevelSelect(true)}
            className="text-xs text-white/60 hover:text-white transition-colors"
          >
            Level {level.id}: {level.name}
          </button>
          <div className="flex gap-2">
            <button
              onClick={() => setSoundEnabled(s => !s)}
              className="text-xs text-white/60 hover:text-white transition-colors"
              title="Toggle sound"
            >
              {soundEnabled ? '🔊' : '🔇'}
            </button>
            <button
              onClick={() => startLevel(level)}
              className="text-xs text-white/60 hover:text-white transition-colors"
              title="Restart level"
            >
              🔄
            </button>
          </div>
        </div>

        {/* Score progress bar */}
        <div className="mt-2 h-1.5 bg-white/10 rounded-full overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-500 ${theme.accent}`}
            style={{ width: `${Math.min(100, (score / level.targetScore) * 100)}%` }}
          />
        </div>
      </div>

      {/* Combo text */}
      {comboText && (
        <div className="absolute top-32 left-1/2 -translate-x-1/2 z-50 text-2xl font-black text-yellow-300 animate-bounce pointer-events-none">
          {comboText}
        </div>
      )}

      {/* Game Board */}
      <div className="relative">
        <div
          className="grid gap-1 p-3 rounded-3xl bg-black/30 backdrop-blur-sm border border-white/10 shadow-2xl"
          style={{ gridTemplateColumns: `repeat(8, minmax(0, 1fr))` }}
        >
          {board.map((row, r) =>
            row.map((cookie, c) => (
              <CookieCell
                key={`${r}-${c}-${cookie?.id ?? 'empty'}`}
                cookie={cookie}
                row={r}
                col={c}
                isSelected={selected?.[0] === r && selected?.[1] === c}
                isAnimating={animatingCells.has(`${r},${c}`)}
                onClick={handleCellClick}
              />
            ))
          )}
        </div>

        {/* Overlay for processing */}
        {(phase === 'matching' || phase === 'falling' || phase === 'filling') && (
          <div className="absolute inset-0 rounded-3xl" />
        )}
      </div>

      {/* Cookie legend */}
      <div className="mt-4 flex gap-3 flex-wrap justify-center">
        {(['chocolate-chip', 'oat', 'peanut-butter', 'double-chocolate', 'energy'] as const).map(type => (
          <div key={type} className="flex items-center gap-1 text-white/60 text-xs">
            <span>{COOKIE_EMOJIS[type]}</span>
          </div>
        ))}
      </div>

      {/* Power-up legend */}
      <div className="mt-2 flex gap-4 text-xs text-white/40">
        <span>💥 Row/Col clear</span>
        <span>⭐ Area clear</span>
        <span>🌟 Cross clear</span>
      </div>

      {/* High score */}
      <div className="mt-3 text-xs text-white/30">
        Best: {highScore.toLocaleString()}
      </div>

      {/* Level Select Modal */}
      {showLevelSelect && (
        <Modal onClose={() => setShowLevelSelect(false)}>
          <h2 className="text-xl font-black text-white mb-4">Select Level</h2>
          <div className="grid grid-cols-2 gap-3">
            {LEVELS.map(lvl => {
              const lvlTheme = THEME_STYLES[lvl.theme]
              return (
                <button
                  key={lvl.id}
                  onClick={() => startLevel(lvl)}
                  className={`p-3 rounded-xl border text-left transition-all hover:scale-105 ${lvlTheme.panel} border-white/20`}
                >
                  <div className="text-2xl mb-1">{lvlTheme.emoji}</div>
                  <div className="text-white font-bold text-sm">Level {lvl.id}</div>
                  <div className="text-white/60 text-xs">{lvl.name}</div>
                  <div className="text-white/40 text-xs mt-1">
                    {lvl.targetScore.toLocaleString()} pts · {lvl.moves} moves
                    {lvl.timeLimit ? ` · ${formatTime(lvl.timeLimit)}` : ''}
                  </div>
                </button>
              )
            })}
          </div>
        </Modal>
      )}

      {/* Level Complete Modal */}
      {showLevelComplete && (
        <Modal onClose={() => setShowLevelComplete(false)}>
          <div className="text-center">
            <div className="text-6xl mb-3">🎉</div>
            <h2 className="text-2xl font-black text-white mb-1">Level Complete!</h2>
            <p className="text-white/60 mb-4">
              You scored <span className="text-yellow-300 font-bold">{score.toLocaleString()}</span> points
            </p>
            <div className="flex gap-3 justify-center">
              <button
                onClick={nextLevel}
                className="px-6 py-2 bg-yellow-400 hover:bg-yellow-300 text-black font-bold rounded-full transition-colors"
              >
                Next Level →
              </button>
              <button
                onClick={() => startLevel(level)}
                className="px-4 py-2 bg-white/10 hover:bg-white/20 text-white rounded-full transition-colors"
              >
                Replay
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* Game Over Modal */}
      {showGameOver && (
        <Modal onClose={() => setShowGameOver(false)}>
          <div className="text-center">
            <div className="text-6xl mb-3">😔</div>
            <h2 className="text-2xl font-black text-white mb-1">Out of {level.timeLimit ? 'Time' : 'Moves'}!</h2>
            <p className="text-white/60 mb-1">
              Score: <span className="text-white font-bold">{score.toLocaleString()}</span>
            </p>
            <p className="text-white/40 text-sm mb-4">
              Target was {level.targetScore.toLocaleString()} pts
            </p>
            <div className="flex gap-3 justify-center">
              <button
                onClick={() => startLevel(level)}
                className="px-6 py-2 bg-amber-400 hover:bg-amber-300 text-black font-bold rounded-full transition-colors"
              >
                Try Again
              </button>
              <button
                onClick={() => { setShowGameOver(false); setShowLevelSelect(true) }}
                className="px-4 py-2 bg-white/10 hover:bg-white/20 text-white rounded-full transition-colors"
              >
                Change Level
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  )
}

function StatBox({ label, value, highlight }: { label: string; value: string; highlight?: boolean }) {
  return (
    <div className="text-center">
      <div className={`text-lg font-black transition-colors ${highlight ? 'text-red-400' : 'text-white'}`}>
        {value}
      </div>
      <div className="text-white/40 text-xs uppercase tracking-wider">{label}</div>
    </div>
  )
}

interface CookieCellProps {
  cookie: Cookie | null
  row: number
  col: number
  isSelected: boolean
  isAnimating: boolean
  onClick: (row: number, col: number) => void
}

function CookieCell({ cookie, row, col, isSelected, isAnimating, onClick }: CookieCellProps) {
  if (!cookie) {
    return <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl" />
  }

  const bg = COOKIE_BG[cookie.type]
  const emoji = cookie.powerUp ? POWERUP_EMOJIS[cookie.powerUp] : COOKIE_EMOJIS[cookie.type]

  return (
    <button
      onClick={() => onClick(row, col)}
      className={`
        w-9 h-9 sm:w-10 sm:h-10 rounded-xl text-lg
        flex items-center justify-center
        transition-all duration-150 select-none
        ${bg}
        ${isSelected ? 'scale-110 ring-2 ring-white ring-offset-1 ring-offset-transparent shadow-lg shadow-white/20' : 'hover:scale-105 hover:brightness-110'}
        ${isAnimating ? 'animate-ping opacity-75' : ''}
        ${cookie.isNew ? 'animate-bounce' : ''}
        ${cookie.isFalling ? 'transition-transform' : ''}
        shadow-md active:scale-95
      `}
      aria-label={`${cookie.type} cookie`}
    >
      <span className="drop-shadow-sm leading-none">{emoji}</span>
    </button>
  )
}

function Modal({ children, onClose }: { children: React.ReactNode; onClose: () => void }) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        className="bg-slate-900 border border-white/10 rounded-3xl p-6 max-w-sm w-full shadow-2xl"
        onClick={e => e.stopPropagation()}
      >
        {children}
      </div>
    </div>
  )
}

function formatTime(seconds: number): string {
  const m = Math.floor(seconds / 60)
  const s = seconds % 60
  return `${m}:${s.toString().padStart(2, '0')}`
}

function delay(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms))
}
