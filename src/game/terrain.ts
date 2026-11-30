// Le relief des alentours : les montagnes, et les portes fermées, que les armées ne peuvent pas
// traverser. Une armée qui ne peut pas aller tout droit les contourne par le plus court chemin : il
// passe d'un coin de montagne à l'autre, comme sur une carte routière dont les carrefours seraient les
// coins des montagnes.
//
// La carte compte des centaines de montagnes et des milliers de coins. Pour aller vite :
// - les montagnes sont rangées par cases d'une grille (`gridOf`), et une question (ce point est-il
//   dans une montagne ? ce trait en traverse-t-il une ?) ne regarde que celles des cases concernées ;
// - deux coins ne sont reliés que si le trait qui les joint longe la montagne à chacun de ses deux bouts
//   (`tangent`) : c'est la seule façon dont un plus court chemin passe par un coin, et cela écarte
//   presque toutes les paires avant même de regarder si le trait est dégagé ;
// - la recherche du chemin (A*) part du départ et se dirige vers l'arrivée, sans explorer toute la carte.
//
// Ce fichier ne fait que de la géométrie : ce sont les règles qui disent quelles montagnes comptent.
// Tous les calculs sont des additions, multiplications, divisions et racines carrées, qui donnent le
// même résultat dans tous les navigateurs : tout le monde trouve le même chemin.

import type { Point } from './config.ts'

/** Une montagne : un polygone, ses coins dans l'ordre (sans répéter le premier). */
export type Polygon = Point[]

/** La taille de la carte : aucun chemin n'en sort (on ne fait pas le tour d'une montagne par-delà le bord). */
export interface Bounds {
  width: number
  height: number
}

/** Les chemins passent à cette distance des coins des montagnes, pour ne pas les frôler. */
const MARGIN = 10

function dist(a: Point, b: Point): number {
  // Math.sqrt, et pas Math.hypot : il donne le même résultat sur tous les navigateurs.
  const dx = a.x - b.x
  const dy = a.y - b.y
  return Math.sqrt(dx * dx + dy * dy)
}

/** De quel côté de la droite (o, a) se trouve b : positif d'un côté, négatif de l'autre, 0 dessus. */
function side(o: Point, a: Point, b: Point): number {
  return (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x)
}

/** Les segments [a, b] et [c, d] se croisent-ils franchement (et pas seulement en se touchant) ? */
function crosses(a: Point, b: Point, c: Point, d: Point): boolean {
  const s1 = side(c, d, a)
  const s2 = side(c, d, b)
  const s3 = side(a, b, c)
  const s4 = side(a, b, d)
  return ((s1 > 0 && s2 < 0) || (s1 < 0 && s2 > 0)) && ((s3 > 0 && s4 < 0) || (s3 < 0 && s4 > 0))
}

/** Le point est-il à l'intérieur du polygone ? */
export function inside(point: Point, polygon: Polygon): boolean {
  let result = false
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const a = polygon[i]
    const b = polygon[j]
    if (a.y > point.y !== b.y > point.y && point.x < ((b.x - a.x) * (point.y - a.y)) / (b.y - a.y) + a.x) {
      result = !result
    }
  }
  return result
}

/** Le cadre d'un polygone : pour écarter vite ceux qu'un point ou un segment ne peut pas toucher. */
interface Box {
  minX: number
  minY: number
  maxX: number
  maxY: number
}

const boxes = new WeakMap<Polygon, Box>()

function boxOf(polygon: Polygon): Box {
  let box = boxes.get(polygon)
  if (!box) {
    box = { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity }
    for (const p of polygon) {
      if (p.x < box.minX) box.minX = p.x
      if (p.y < box.minY) box.minY = p.y
      if (p.x > box.maxX) box.maxX = p.x
      if (p.y > box.maxY) box.maxY = p.y
    }
    boxes.set(polygon, box)
  }
  return box
}

function inBox(box: Box, point: Point): boolean {
  return point.x >= box.minX && point.x <= box.maxX && point.y >= box.minY && point.y <= box.maxY
}

/** Le segment [a, b] traverse-t-il ce polygone ? */
function blocks(polygon: Polygon, a: Point, b: Point): boolean {
  const box = boxOf(polygon)
  if (Math.max(a.x, b.x) < box.minX || Math.min(a.x, b.x) > box.maxX) return false
  if (Math.max(a.y, b.y) < box.minY || Math.min(a.y, b.y) > box.maxY) return false
  for (let i = 0; i < polygon.length; i++) {
    if (crosses(a, b, polygon[i], polygon[(i + 1) % polygon.length])) return true
  }
  // Un segment qui passe par deux coins, ou qui est tout entier dedans, ne croise aucun bord : son milieu le dit.
  return inside({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, polygon)
}

// --- Les montagnes rangées par cases ---

/** Le côté d'une case de la grille où l'on range les montagnes. */
const CELL = 500
/** En dessous de ce nombre de montagnes, on les regarde toutes, une à une : la grille ne ferait pas gagner de temps. */
const FEW = 16

/** Les montagnes d'un même tableau, rangées par case : chacune dans toutes les cases que touche son cadre. */
interface Grid {
  boxes: Box[]
  cells: Map<number, number[]>
  /** Pour ne regarder chaque montagne qu'une fois par question (le numéro de la question). */
  seen: Uint32Array
  question: number
}

const grids = new WeakMap<Polygon[], Grid>()

function cellKey(i: number, j: number): number {
  return (i + 4096) * 16384 + (j + 4096)
}

function gridOf(polygons: Polygon[]): Grid {
  let grid = grids.get(polygons)
  if (!grid) {
    const cells = new Map<number, number[]>()
    const all = polygons.map(boxOf)
    all.forEach((box, p) => {
      for (let j = Math.floor(box.minY / CELL); j <= Math.floor(box.maxY / CELL); j++) {
        for (let i = Math.floor(box.minX / CELL); i <= Math.floor(box.maxX / CELL); i++) {
          const key = cellKey(i, j)
          const list = cells.get(key)
          if (list) list.push(p)
          else cells.set(key, [p])
        }
      }
    })
    grid = { boxes: all, cells, seen: new Uint32Array(polygons.length), question: 0 }
    grids.set(polygons, grid)
  }
  return grid
}

/** Une nouvelle question à la grille : aucune montagne n'a encore été regardée. */
function ask(grid: Grid): number {
  grid.question++
  if (grid.question >= 0xffffffff) {
    grid.seen.fill(0)
    grid.question = 1
  }
  return grid.question
}

/**
 * Les cases que traverse le segment [a, b], de a vers b (en suivant le segment d'une case à la
 * suivante). `visit` dit, en rendant true, qu'il n'est plus utile de continuer.
 */
function visitCells(a: Point, b: Point, visit: (key: number) => boolean): void {
  let i = Math.floor(a.x / CELL)
  let j = Math.floor(a.y / CELL)
  const dx = b.x - a.x
  const dy = b.y - a.y
  const stepI = dx > 0 ? 1 : -1
  const stepJ = dy > 0 ? 1 : -1
  // La part du segment (de 0 à 1) parcourue avant de passer dans la case voisine, de côté ou en hauteur.
  const deltaX = dx === 0 ? Infinity : CELL / Math.abs(dx)
  const deltaY = dy === 0 ? Infinity : CELL / Math.abs(dy)
  let nextX = dx === 0 ? Infinity : (dx > 0 ? (i + 1) * CELL - a.x : a.x - i * CELL) / Math.abs(dx)
  let nextY = dy === 0 ? Infinity : (dy > 0 ? (j + 1) * CELL - a.y : a.y - j * CELL) / Math.abs(dy)
  for (;;) {
    if (visit(cellKey(i, j))) return
    if (Math.min(nextX, nextY) > 1) return
    if (nextX < nextY) {
      nextX += deltaX
      i += stepI
    } else {
      nextY += deltaY
      j += stepJ
    }
  }
}

/** Le point est-il dans l'un de ces polygones ? */
export function insideAny(point: Point, polygons: Polygon[]): boolean {
  if (polygons.length < FEW) return polygons.some((polygon) => inBox(boxOf(polygon), point) && inside(point, polygon))
  const grid = gridOf(polygons)
  const list = grid.cells.get(cellKey(Math.floor(point.x / CELL), Math.floor(point.y / CELL)))
  return list !== undefined && list.some((p) => inBox(grid.boxes[p], point) && inside(point, polygons[p]))
}

/** Peut-on aller tout droit de `a` à `b`, sans traverser de montagne ? */
export function clear(a: Point, b: Point, polygons: Polygon[]): boolean {
  if (polygons.length < FEW) return polygons.every((polygon) => !blocks(polygon, a, b))
  const grid = gridOf(polygons)
  const question = ask(grid)
  let blocked = false
  visitCells(a, b, (key) => {
    const list = grid.cells.get(key)
    if (!list) return false
    for (const p of list) {
      if (grid.seen[p] === question) continue
      grid.seen[p] = question
      if (blocks(polygons[p], a, b)) {
        blocked = true
        return true
      }
    }
    return false
  })
  return !blocked
}

/** La longueur d'un chemin. */
export function routeLength(route: Point[]): number {
  let length = 0
  for (let i = 1; i < route.length; i++) length += dist(route[i - 1], route[i])
  return length
}

/** Où l'on se trouve après avoir parcouru `step` le long du chemin (au bout, s'il est plus court). */
export function walk(route: Point[], step: number): Point {
  let left = step
  for (let i = 1; i < route.length; i++) {
    const from = route[i - 1]
    const to = route[i]
    const length = dist(from, to)
    if (left < length) {
      const t = left / length
      return { x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t }
    }
    left -= length
  }
  return { ...route[route.length - 1] }
}

// --- Le plus court chemin ---

/** Un coin saillant d'une montagne, poussé un peu vers l'extérieur (`point`), et ses deux voisins sur le bord de la montagne. */
interface Corner {
  point: Point
  before: Point
  after: Point
}

/** Les coins par où passer, et lesquels se voient deux à deux (avec la distance qui les sépare). */
interface Graph {
  corners: Corner[]
  links: { to: number; length: number }[][]
}

const graphs = new WeakMap<Polygon[], Graph>()

/**
 * Les coins saillants des montagnes, poussés un peu vers l'extérieur : c'est par là que passent les
 * chemins. Un coin rentrant ne sert jamais de détour ; un coin enfoui dans une autre montagne non plus.
 */
function cornersOf(polygons: Polygon[], bounds?: Bounds): Corner[] {
  const result: Corner[] = []
  for (const polygon of polygons) {
    // Le sens dans lequel le polygone tourne, pour savoir quels coins sont saillants.
    let area = 0
    for (let i = 0; i < polygon.length; i++) area += side({ x: 0, y: 0 }, polygon[i], polygon[(i + 1) % polygon.length])
    const turn = Math.sign(area)
    for (let i = 0; i < polygon.length; i++) {
      const before = polygon[(i + polygon.length - 1) % polygon.length]
      const corner = polygon[i]
      const after = polygon[(i + 1) % polygon.length]
      if (Math.sign(side(before, corner, after)) !== turn) continue
      // Vers l'extérieur : à l'opposé de la moyenne des deux côtés qui partent de ce coin.
      const u = dist(before, corner) || 1
      const v = dist(after, corner) || 1
      const ox = (corner.x - before.x) / u + (corner.x - after.x) / v
      const oy = (corner.y - before.y) / u + (corner.y - after.y) / v
      const norm = Math.sqrt(ox * ox + oy * oy) || 1
      const point = { x: corner.x + (ox / norm) * MARGIN, y: corner.y + (oy / norm) * MARGIN }
      const onMap = !bounds || (point.x >= 0 && point.x <= bounds.width && point.y >= 0 && point.y <= bounds.height)
      if (onMap && !insideAny(point, polygons)) result.push({ point, before, after })
    }
  }
  return result
}

/**
 * Un trait qui part de ce coin vers `toward` longe-t-il sa montagne, au lieu d'y entrer ? (Ses deux
 * voisins sont du même côté du trait.) Un plus court chemin qui passe par un coin le contourne ainsi.
 */
function tangent(corner: Corner, toward: Point): boolean {
  const s1 = side(corner.point, toward, corner.before)
  const s2 = side(corner.point, toward, corner.after)
  return (s1 >= 0 && s2 >= 0) || (s1 <= 0 && s2 <= 0)
}

/** Les coins d'un tableau de montagnes, et les liens entre ceux qui se voient en se longeant (calculés une fois). */
function graphOf(polygons: Polygon[], bounds?: Bounds): Graph {
  let graph = graphs.get(polygons)
  if (!graph) {
    const corners = cornersOf(polygons, bounds)
    const links: Graph['links'] = corners.map(() => [])
    for (let i = 0; i < corners.length; i++) {
      const a = corners[i]
      for (let j = i + 1; j < corners.length; j++) {
        const b = corners[j]
        if (!tangent(a, b.point) || !tangent(b, a.point) || !clear(a.point, b.point, polygons)) continue
        const length = dist(a.point, b.point)
        links[i].push({ to: j, length })
        links[j].push({ to: i, length })
      }
    }
    graph = { corners, links }
    graphs.set(polygons, graph)
  }
  return graph
}

/**
 * Une file où l'on reprend toujours l'élément le plus prometteur (la plus petite valeur, et à égalité
 * le plus petit numéro : la recherche se déroule partout de la même façon).
 */
class Queue {
  private values: number[] = []
  private nodes: number[] = []

  get size(): number {
    return this.nodes.length
  }

  private before(a: number, b: number): boolean {
    return this.values[a] < this.values[b] || (this.values[a] === this.values[b] && this.nodes[a] < this.nodes[b])
  }

  private swap(a: number, b: number): void {
    ;[this.values[a], this.values[b]] = [this.values[b], this.values[a]]
    ;[this.nodes[a], this.nodes[b]] = [this.nodes[b], this.nodes[a]]
  }

  push(value: number, node: number): void {
    this.values.push(value)
    this.nodes.push(node)
    let i = this.nodes.length - 1
    while (i > 0) {
      const parent = (i - 1) >> 1
      if (!this.before(i, parent)) break
      this.swap(i, parent)
      i = parent
    }
  }

  pop(): number {
    const top = this.nodes[0]
    const lastValue = this.values.pop()!
    const lastNode = this.nodes.pop()!
    if (this.nodes.length > 0) {
      this.values[0] = lastValue
      this.nodes[0] = lastNode
      let i = 0
      for (;;) {
        const left = 2 * i + 1
        const right = left + 1
        let best = i
        if (left < this.nodes.length && this.before(left, best)) best = left
        if (right < this.nodes.length && this.before(right, best)) best = right
        if (best === i) break
        this.swap(i, best)
        i = best
      }
    }
    return top
  }
}

/**
 * Le plus court chemin de `from` à `to` qui ne traverse aucune montagne (`polygons`) ni aucun des
 * `blockers` (des portes fermées : elles barrent un passage sans offrir de coin à contourner) : [from,
 * …coins, to], ou null si aucun chemin n'y mène. Une armée qui se trouverait dans une montagne (une
 * vieille partie, d'avant ce relief) en sort tout droit. (Pour un même tableau de montagnes, les coins
 * et leurs liens sont calculés une fois : `bounds` doit donc rester le même.)
 */
export function findRoute(from: Point, to: Point, polygons: Polygon[], bounds?: Bounds, blockers: Polygon[] = []): Point[] | null {
  const free = (a: Point, b: Point) => clear(a, b, polygons) && clear(a, b, blockers)
  if ((polygons.length === 0 && blockers.length === 0) || free(from, to) || insideAny(from, polygons) || insideAny(from, blockers)) {
    return [{ ...from }, { ...to }]
  }
  if (insideAny(to, polygons) || insideAny(to, blockers)) return null
  const { corners, links } = graphOf(polygons, bounds)
  // A* : les coins, puis le départ (n) et l'arrivée (n + 1). La distance à vol d'oiseau jusqu'à
  // l'arrivée ne surestime jamais le chemin qui reste : le premier chemin trouvé est le plus court.
  const n = corners.length
  const start = n
  const goal = n + 1
  const best = new Float64Array(n + 2).fill(Infinity)
  const previous = new Int32Array(n + 2).fill(-1)
  const done = new Uint8Array(n + 2)
  const queue = new Queue()
  best[start] = 0
  for (let i = 0; i < n; i++) {
    const corner = corners[i]
    if (!tangent(corner, from) || !free(from, corner.point)) continue
    best[i] = dist(from, corner.point)
    previous[i] = start
    queue.push(best[i] + dist(corner.point, to), i)
  }
  while (queue.size > 0) {
    const current = queue.pop()
    if (done[current]) continue
    if (current === goal) break
    done[current] = 1
    const corner = corners[current]
    // De ce coin, voit-on l'arrivée ?
    if (tangent(corner, to) && free(corner.point, to)) {
      const total = best[current] + dist(corner.point, to)
      if (total < best[goal]) {
        best[goal] = total
        previous[goal] = current
        queue.push(total, goal)
      }
    }
    for (const { to: next, length } of links[current]) {
      if (done[next]) continue
      const total = best[current] + length
      if (total >= best[next]) continue
      if (blockers.length > 0 && !clear(corner.point, corners[next].point, blockers)) continue
      best[next] = total
      previous[next] = current
      queue.push(total + dist(corners[next].point, to), next)
    }
  }
  if (previous[goal] < 0) return null
  const route: Point[] = [{ ...to }]
  for (let i = previous[goal]; i !== start && i >= 0; i = previous[i]) route.unshift({ ...corners[i].point })
  route.unshift({ ...from })
  return route
}
