import type { Board, Cookie, CookieType, PowerUpType } from './gameTypes'

const COOKIE_TYPES: CookieType[] = ['chocolate-chip', 'oat', 'peanut-butter', 'double-chocolate', 'energy']
const BOARD_SIZE = 8

let idCounter = 0
function newId() {
  return `cookie-${++idCounter}-${Math.random().toString(36).slice(2, 7)}`
}

function randomCookieType(): CookieType {
  return COOKIE_TYPES[Math.floor(Math.random() * COOKIE_TYPES.length)]
}

export function createCookie(type?: CookieType, powerUp: PowerUpType = null): Cookie {
  return {
    id: newId(),
    type: type ?? randomCookieType(),
    powerUp,
    isMatched: false,
    isFalling: false,
    isNew: false,
  }
}

export function createBoard(): Board {
  let board: Board
  do {
    board = Array.from({ length: BOARD_SIZE }, () =>
      Array.from({ length: BOARD_SIZE }, () => createCookie())
    )
  } while (findMatches(board).length > 0)
  return board
}

export function cloneBoard(board: Board): Board {
  return board.map(row => row.map(cell => cell ? { ...cell } : null))
}

interface Match {
  cells: [number, number][]
  type: CookieType
  length: number
  shape: 'horizontal' | 'vertical' | 'L' | 'T' | 'plus'
}

export function findMatches(board: Board): Match[] {
  const matched = new Set<string>()
  const matches: Match[] = []

  // Find horizontal matches
  for (let r = 0; r < BOARD_SIZE; r++) {
    let c = 0
    while (c < BOARD_SIZE) {
      const cookie = board[r][c]
      if (!cookie) { c++; continue }
      let end = c + 1
      while (end < BOARD_SIZE && board[r][end]?.type === cookie.type) end++
      if (end - c >= 3) {
        const cells: [number, number][] = []
        for (let i = c; i < end; i++) cells.push([r, i])
        matches.push({ cells, type: cookie.type, length: end - c, shape: 'horizontal' })
      }
      c = end
    }
  }

  // Find vertical matches
  for (let c = 0; c < BOARD_SIZE; c++) {
    let r = 0
    while (r < BOARD_SIZE) {
      const cookie = board[r][c]
      if (!cookie) { r++; continue }
      let end = r + 1
      while (end < BOARD_SIZE && board[end][c]?.type === cookie.type) end++
      if (end - r >= 3) {
        const cells: [number, number][] = []
        for (let i = r; i < end; i++) cells.push([i, c])
        matches.push({ cells, type: cookie.type, length: end - r, shape: 'vertical' })
      }
      r = end
    }
  }

  // Detect L/T/Plus shapes by finding overlapping matches
  for (let i = 0; i < matches.length; i++) {
    for (let j = i + 1; j < matches.length; j++) {
      if (matches[i].type !== matches[j].type) continue
      const cellsI = new Set(matches[i].cells.map(([r, c]) => `${r},${c}`))
      const overlap = matches[j].cells.filter(([r, c]) => cellsI.has(`${r},${c}`))
      if (overlap.length > 0 && matches[i].shape !== matches[j].shape) {
        const totalCells = matches[i].length + matches[j].length - overlap.length
        const shape = totalCells >= 5 ? 'plus' : 'L'
        matches[i].shape = shape
        matches[j].shape = shape
      }
    }
  }

  // Deduplicate by cell
  const result: Match[] = []
  for (const match of matches) {
    const key = match.cells.map(([r, c]) => `${r},${c}`).sort().join('|')
    if (!matched.has(key)) {
      matched.add(key)
      result.push(match)
    }
  }

  return result
}

export function determinePowerUp(match: Match): PowerUpType {
  if (match.shape === 'plus' || match.shape === 'L' || match.shape === 'T') return 'energy-blast'
  if (match.length >= 5) return 'super-cookie'
  if (match.length === 4) return 'cookie-crumble'
  return null
}

export function applyMatches(board: Board, matches: Match[]): { board: Board; score: number; powerUps: { row: number; col: number; type: PowerUpType }[] } {
  const newBoard = cloneBoard(board)
  const powerUps: { row: number; col: number; type: PowerUpType }[] = []
  let score = 0

  for (const match of matches) {
    const baseScore = match.cells.length * 30
    score += baseScore

    const powerUp = determinePowerUp(match)

    for (const [r, c] of match.cells) {
      if (newBoard[r][c]) {
        newBoard[r][c]!.isMatched = true
      }
    }

    // Place power-up at center of match
    if (powerUp) {
      const midCell = match.cells[Math.floor(match.cells.length / 2)]
      powerUps.push({ row: midCell[0], col: midCell[1], type: powerUp })
    }
  }

  return { board: newBoard, score, powerUps }
}

export function activatePowerUp(board: Board, row: number, col: number): { board: Board; score: number } {
  const cookie = board[row][col]
  if (!cookie?.powerUp) return { board, score: 0 }

  const newBoard = cloneBoard(board)
  let score = 0

  switch (cookie.powerUp) {
    case 'cookie-crumble': {
      // Clear row OR column (random)
      const clearRow = Math.random() > 0.5
      if (clearRow) {
        for (let c = 0; c < BOARD_SIZE; c++) {
          if (newBoard[row][c]) { newBoard[row][c]!.isMatched = true; score += 50 }
        }
      } else {
        for (let r = 0; r < BOARD_SIZE; r++) {
          if (newBoard[r][col]) { newBoard[r][col]!.isMatched = true; score += 50 }
        }
      }
      break
    }
    case 'super-cookie': {
      // Clear 3x3 area
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          const nr = row + dr, nc = col + dc
          if (nr >= 0 && nr < BOARD_SIZE && nc >= 0 && nc < BOARD_SIZE && newBoard[nr][nc]) {
            newBoard[nr][nc]!.isMatched = true
            score += 40
          }
        }
      }
      break
    }
    case 'energy-blast': {
      // Clear cross pattern
      for (let i = 0; i < BOARD_SIZE; i++) {
        if (newBoard[row][i]) { newBoard[row][i]!.isMatched = true; score += 45 }
        if (newBoard[i][col]) { newBoard[i][col]!.isMatched = true; score += 45 }
      }
      break
    }
  }

  return { board: newBoard, score }
}

export function clearMatched(board: Board): Board {
  return board.map(row => row.map(cell => (cell?.isMatched ? null : cell)))
}

export function applyGravity(board: Board): Board {
  const newBoard = cloneBoard(board)
  for (let c = 0; c < BOARD_SIZE; c++) {
    let writeRow = BOARD_SIZE - 1
    for (let r = BOARD_SIZE - 1; r >= 0; r--) {
      if (newBoard[r][c] !== null) {
        if (r !== writeRow) {
          newBoard[writeRow][c] = { ...newBoard[r][c]!, isFalling: true }
          newBoard[r][c] = null
        }
        writeRow--
      }
    }
  }
  return newBoard
}

export function fillEmpty(board: Board): Board {
  const newBoard = cloneBoard(board)
  for (let r = 0; r < BOARD_SIZE; r++) {
    for (let c = 0; c < BOARD_SIZE; c++) {
      if (newBoard[r][c] === null) {
        newBoard[r][c] = { ...createCookie(), isNew: true }
      }
    }
  }
  return newBoard
}

export function swapCells(board: Board, r1: number, c1: number, r2: number, c2: number): Board {
  const newBoard = cloneBoard(board)
  const tmp = newBoard[r1][c1]
  newBoard[r1][c1] = newBoard[r2][c2]
  newBoard[r2][c2] = tmp
  return newBoard
}

export function areAdjacent(r1: number, c1: number, r2: number, c2: number): boolean {
  return (Math.abs(r1 - r2) === 1 && c1 === c2) || (r1 === r2 && Math.abs(c1 - c2) === 1)
}

export function hasValidMoves(board: Board): boolean {
  for (let r = 0; r < BOARD_SIZE; r++) {
    for (let c = 0; c < BOARD_SIZE; c++) {
      if (c + 1 < BOARD_SIZE) {
        const swapped = swapCells(board, r, c, r, c + 1)
        if (findMatches(swapped).length > 0) return true
      }
      if (r + 1 < BOARD_SIZE) {
        const swapped = swapCells(board, r, c, r + 1, c)
        if (findMatches(swapped).length > 0) return true
      }
    }
  }
  return false
}
