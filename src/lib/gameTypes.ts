export type CookieType = 'chocolate-chip' | 'oat' | 'peanut-butter' | 'double-chocolate' | 'energy'

export type PowerUpType = 'cookie-crumble' | 'super-cookie' | 'energy-blast' | null

export interface Cookie {
  id: string
  type: CookieType
  powerUp: PowerUpType
  isMatched: boolean
  isFalling: boolean
  isNew: boolean
}

export type Board = (Cookie | null)[][]

export type LevelTheme = '2pm-office' | 'school-pickup' | 'evening-sofa'

export type ObjectiveType = 'score' | 'clear' | 'timed'

export interface LevelObjective {
  type: ObjectiveType
  target: number
  current: number
}

export interface Level {
  id: number
  name: string
  theme: LevelTheme
  moves: number
  timeLimit?: number
  objective: LevelObjective
  targetScore: number
}

export type GamePhase = 'idle' | 'selecting' | 'swapping' | 'matching' | 'falling' | 'filling' | 'combo' | 'game-over' | 'level-complete'

export interface GameState {
  board: Board
  score: number
  moves: number
  level: Level
  phase: GamePhase
  selectedCell: [number, number] | null
  combo: number
  highScore: number
}

export const COOKIE_EMOJIS: Record<CookieType, string> = {
  'chocolate-chip': '🍪',
  'oat': '🌾',
  'peanut-butter': '🥜',
  'double-chocolate': '🍫',
  'energy': '⚡',
}

export const COOKIE_COLORS: Record<CookieType, string> = {
  'chocolate-chip': 'from-amber-700 to-amber-500',
  'oat': 'from-yellow-600 to-yellow-400',
  'peanut-butter': 'from-orange-700 to-orange-500',
  'double-chocolate': 'from-stone-800 to-stone-600',
  'energy': 'from-violet-600 to-violet-400',
}

export const COOKIE_BG: Record<CookieType, string> = {
  'chocolate-chip': 'bg-amber-600',
  'oat': 'bg-yellow-500',
  'peanut-butter': 'bg-orange-600',
  'double-chocolate': 'bg-stone-700',
  'energy': 'bg-violet-500',
}

export const POWERUP_EMOJIS: Record<NonNullable<PowerUpType>, string> = {
  'cookie-crumble': '💥',
  'super-cookie': '⭐',
  'energy-blast': '🌟',
}

export const LEVELS: Level[] = [
  {
    id: 1,
    name: '2PM Office Slump',
    theme: '2pm-office',
    moves: 30,
    objective: { type: 'score', target: 1000, current: 0 },
    targetScore: 1000,
  },
  {
    id: 2,
    name: 'School Pickup Rush',
    theme: 'school-pickup',
    moves: 25,
    objective: { type: 'score', target: 2500, current: 0 },
    targetScore: 2500,
  },
  {
    id: 3,
    name: 'Evening Sofa Cravings',
    theme: 'evening-sofa',
    moves: 20,
    timeLimit: 120,
    objective: { type: 'timed', target: 120, current: 0 },
    targetScore: 4000,
  },
  {
    id: 4,
    name: '2PM Office Slump II',
    theme: '2pm-office',
    moves: 28,
    objective: { type: 'score', target: 6000, current: 0 },
    targetScore: 6000,
  },
  {
    id: 5,
    name: 'School Pickup Rush II',
    theme: 'school-pickup',
    moves: 22,
    objective: { type: 'score', target: 9000, current: 0 },
    targetScore: 9000,
  },
  {
    id: 6,
    name: 'Evening Sofa Cravings II',
    theme: 'evening-sofa',
    moves: 18,
    timeLimit: 90,
    objective: { type: 'timed', target: 90, current: 0 },
    targetScore: 12000,
  },
]
