// gera as imagens do perfil a partir dos dados do github
// uso: METRICS_TOKEN=... node scripts/cartoes.mjs
import { writeFileSync, readFileSync, mkdirSync } from "node:fs"

const utilizador = "devTinany"
const pasta = "cartoes"

// cores do portfolio
const cor = {
  fundo: "#07090a", cartao: "#0d1213", linha: "#1c2426",
  texto: "#ece8df", texto2: "#9ba39f", texto3: "#626b67",
  ouro: "#d9b25a", ouroEscuro: "#b78d30", verde: "#3fae8c", verdeClaro: "#7fd1b5"
}
const sans = "'Segoe UI', Ubuntu, 'Helvetica Neue', Arial, sans-serif"
const serifa = "Georgia, 'Times New Roman', serif"
const mono = "Consolas, 'SFMono-Regular', 'Liberation Mono', monospace"

const consulta = `query($login: String!) {
  user(login: $login) {
    createdAt
    followers { totalCount }
    contributionsCollection {
      totalCommitContributions
      restrictedContributionsCount
      contributionCalendar { totalContributions weeks { contributionDays { date contributionCount } } }
    }
    repositories(ownerAffiliations: OWNER, isFork: false, first: 100) {
      totalCount
      nodes { name stargazerCount languages(first: 10, orderBy: { field: SIZE, direction: DESC }) { edges { size node { name } } } }
    }
  }
}`

async function buscar() {
  // para testar o desenho sem chave
  if (process.env.DADOS) return JSON.parse(readFileSync(process.env.DADOS, "utf8"))
  const chave = process.env.METRICS_TOKEN
  if (!chave) throw new Error("falta a METRICS_TOKEN")
  const resposta = await fetch("https://api.github.com/graphql", {
    method: "POST",
    headers: { Authorization: `bearer ${chave}`, "Content-Type": "application/json", "User-Agent": "cartoes-perfil" },
    body: JSON.stringify({ query: consulta, variables: { login: utilizador } })
  })
  const json = await resposta.json()
  if (!resposta.ok || json.errors) throw new Error(JSON.stringify(json.errors || json))
  return json.data.user
}

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c])
const num = (n) => n.toLocaleString("en-US")

// contas a partir do calendario
function contas(user) {
  const dias = user.contributionsCollection.contributionCalendar.weeks.flatMap((w) => w.contributionDays)
  let melhor = 0, seguidos = 0
  for (const d of dias) { seguidos = d.contributionCount > 0 ? seguidos + 1 : 0; melhor = Math.max(melhor, seguidos) }
  // a sequencia atual nao se perde so porque hoje ainda nao houve commit
  let atual = 0
  for (let i = dias.length - 1; i >= 0; i--) {
    if (dias[i].contributionCount > 0) atual++
    else if (i === dias.length - 1) continue
    else break
  }
  const maior = dias.reduce((a, d) => (d.contributionCount > a.contributionCount ? d : a), dias[0])
  const ativos = dias.filter((d) => d.contributionCount > 0).length

  const tamanhos = {}
  for (const r of user.repositories.nodes)
    for (const e of r.languages.edges) tamanhos[e.node.name] = (tamanhos[e.node.name] || 0) + e.size
  const total = Object.values(tamanhos).reduce((a, b) => a + b, 0) || 1
  const linguas = Object.entries(tamanhos).sort((a, b) => b[1] - a[1]).slice(0, 5)
    .map(([nome, t]) => ({ nome, pct: (t / total) * 100 }))

  return {
    dias, melhor, atual, maior, ativos, linguas,
    total: user.contributionsCollection.contributionCalendar.totalContributions,
    commits: user.contributionsCollection.totalCommitContributions,
    repos: user.repositories.totalCount,
    estrelas: user.repositories.nodes.reduce((a, r) => a + r.stargazerCount, 0)
  }
}

const estiloBase = `
  .t { font-family: ${sans}; }
  .s { font-family: ${serifa}; }
  .m { font-family: ${mono}; }
  .sobe { opacity: 0; animation: sobe .9s cubic-bezier(.22,1,.36,1) forwards; }
  @keyframes sobe { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: none; } }
  @media (prefers-reduced-motion: reduce) { * { animation: none !important; opacity: 1 !important; } }`

// banner do topo: nome, frase e uma esfera de pontos que cintila
function banner() {
  const L = 1200, A = 380
  const pontos = []
  const n = 900, cx = 930, cy = 190, raio = 150
  const inclina = 0.35
  for (let i = 0; i < n; i++) {
    const y = 1 - (i / (n - 1)) * 2
    const r = Math.sqrt(1 - y * y)
    const th = i * Math.PI * (3 - Math.sqrt(5))
    const x = Math.cos(th) * r, z = Math.sin(th) * r
    // inclina a esfera para se ver de cima
    const y2 = y * Math.cos(inclina) - z * Math.sin(inclina)
    const z2 = y * Math.sin(inclina) + z * Math.cos(inclina)
    const onda = 1 + 0.06 * Math.sin(th * 3 + y * 5)
    const px = cx + x * raio * onda, py = cy + y2 * raio * onda
    const perto = (z2 + 1) / 2
    const tam = (0.6 + perto * 1.5).toFixed(2)
    const tom = i % 5 === 0 ? cor.verde : cor.ouro
    const op = (0.15 + perto * 0.85).toFixed(2)
    pontos.push(`<circle class="p p${i % 6}" cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="${tam}" fill="${tom}" opacity="${op}"/>`)
  }
  const poeira = Array.from({ length: 60 }, (_, i) => {
    const x = (i * 197.3) % L, y = (i * 83.7) % A
    return `<circle class="p p${i % 6}" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="0.8" fill="${cor.texto3}"/>`
  }).join("")

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${L}" height="${A}" viewBox="0 0 ${L} ${A}" role="img" aria-label="Garciano Tinany, full stack developer">
<style>${estiloBase}
  .p { animation: brilha 4s ease-in-out infinite; }
  .p1 { animation-delay: -.7s } .p2 { animation-delay: -1.4s } .p3 { animation-delay: -2.1s } .p4 { animation-delay: -2.8s } .p5 { animation-delay: -3.5s }
  @keyframes brilha { 0%,100% { opacity: inherit; } 50% { opacity: .15; } }
  .esfera { animation: flutua 8s ease-in-out infinite; transform-origin: 930px 190px; }
  @keyframes flutua { 0%,100% { transform: translateY(0) rotate(0deg); } 50% { transform: translateY(-8px) rotate(4deg); } }
  .ponto { animation: pulsa 2s ease-out infinite; transform-origin: 75px 82px; }
  @keyframes pulsa { 0% { opacity: .9; transform: scale(1); } 100% { opacity: 0; transform: scale(3); } }
  .linha { stroke-dasharray: 520; stroke-dashoffset: 520; animation: risca 1.6s .6s cubic-bezier(.22,1,.36,1) forwards; }
  @keyframes risca { to { stroke-dashoffset: 0; } }
</style>
<defs>
  <radialGradient id="luz" cx="930" cy="190" r="260" gradientUnits="userSpaceOnUse">
    <stop offset="0" stop-color="${cor.ouro}" stop-opacity=".16"/><stop offset="1" stop-color="${cor.ouro}" stop-opacity="0"/>
  </radialGradient>
  <linearGradient id="borda" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="${cor.ouro}" stop-opacity=".45"/><stop offset=".5" stop-color="${cor.linha}"/><stop offset="1" stop-color="${cor.verde}" stop-opacity=".35"/>
  </linearGradient>
</defs>
<rect x=".5" y=".5" width="${L - 1}" height="${A - 1}" rx="20" fill="${cor.fundo}" stroke="url(#borda)"/>
<rect width="${L}" height="${A}" rx="20" fill="url(#luz)"/>
${poeira}
<g class="esfera">${pontos.join("")}</g>

<g class="sobe" style="animation-delay:.1s">
  <rect x="56" y="64" width="232" height="36" rx="18" fill="${cor.cartao}" stroke="${cor.linha}"/>
  <circle class="ponto" cx="75" cy="82" r="4" fill="${cor.verde}"/>
  <circle cx="75" cy="82" r="4" fill="${cor.verde}"/>
  <text x="90" y="87" class="m" font-size="12" letter-spacing="1.5" fill="${cor.texto2}">OPEN TO REMOTE WORK</text>
</g>
<g class="sobe" style="animation-delay:.25s">
  <text x="54" y="178" class="t" font-size="64" font-weight="600" letter-spacing="-2" fill="${cor.texto}">Garciano <tspan class="s" font-style="italic" font-weight="400" fill="${cor.ouro}" letter-spacing="-1">Tinany</tspan></text>
</g>
<path class="linha" d="M56 206 H560" stroke="${cor.ouroEscuro}" stroke-width="1.2"/>
<g class="sobe" style="animation-delay:.45s">
  <text x="56" y="248" class="t" font-size="22" fill="${cor.texto}">Full stack developer, Luanda, Angola</text>
  <text x="56" y="282" class="t" font-size="17" fill="${cor.texto2}">I build complete web systems, from the database to the interface.</text>
</g>
<g class="sobe" style="animation-delay:.65s">
  <text x="56" y="330" class="m" font-size="12" letter-spacing="2" fill="${cor.texto3}">NEXT.JS  ·  REACT  ·  TYPESCRIPT  ·  NODE.JS  ·  EXPRESS  ·  MYSQL</text>
</g>
</svg>`
}

// moldura comum aos cartoes
function cartao(L, A, titulo, corpo, extraEstilo = "") {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${L}" height="${A}" viewBox="0 0 ${L} ${A}" role="img" aria-label="${esc(titulo)}">
<style>${estiloBase}${extraEstilo}</style>
<rect x=".5" y=".5" width="${L - 1}" height="${A - 1}" rx="16" fill="${cor.fundo}" stroke="${cor.linha}"/>
<text x="28" y="44" class="m" font-size="12" letter-spacing="2" fill="${cor.texto3}">${esc(titulo.toUpperCase())}</text>
${corpo}
</svg>`
}

// resumo com os numeros principais
function resumo(c) {
  const itens = [
    [num(c.total), "contributions in the last year"],
    [num(c.commits), "commits in the last year"],
    [`${c.atual} days`, "current streak"],
    [`${c.melhor} days`, "best streak"],
    [num(c.repos), "public repositories"],
    [num(c.ativos), "active days"]
  ]
  const corpo = itens.map(([valor, rotulo], i) => {
    const x = 28 + (i % 2) * 270, y = 104 + Math.floor(i / 2) * 82
    const destaque = i === 0 ? cor.ouro : cor.texto
    return `<g class="sobe" style="animation-delay:${(0.1 + i * 0.08).toFixed(2)}s">
  <text x="${x}" y="${y}" class="s" font-size="40" fill="${destaque}">${esc(valor)}</text>
  <text x="${x}" y="${y + 24}" class="t" font-size="13" fill="${cor.texto2}">${esc(rotulo)}</text>
</g>`
  }).join("")
  return cartao(560, 340, "GitHub activity", corpo + `<path d="M28 72 H532" stroke="${cor.linha}"/>`)
}

// linguagens mais usadas, com barra
function linguas(c) {
  const tons = [cor.ouro, cor.verde, cor.texto, cor.verdeClaro, cor.ouroEscuro]
  let x = 28
  const larg = 504
  const barra = c.linguas.map((l, i) => {
    const w = Math.max(2, (l.pct / 100) * larg - 3)
    const r = `<rect x="${x.toFixed(1)}" y="92" width="${w.toFixed(1)}" height="12" rx="3" fill="${tons[i]}" class="cresce" style="animation-delay:${(0.2 + i * 0.1).toFixed(1)}s"/>`
    x += w + 3
    return r
  }).join("")
  const lista = c.linguas.map((l, i) => {
    const y = 152 + i * 34
    return `<g class="sobe" style="animation-delay:${(0.3 + i * 0.08).toFixed(2)}s">
  <circle cx="34" cy="${y - 5}" r="5" fill="${tons[i]}"/>
  <text x="50" y="${y}" class="t" font-size="16" fill="${cor.texto}">${esc(l.nome)}</text>
  <text x="532" y="${y}" class="m" font-size="14" text-anchor="end" fill="${cor.texto2}">${l.pct.toFixed(1)}%</text>
  <path d="M28 ${y + 13} H532" stroke="${cor.linha}"/>
</g>`
  }).join("")
  const anima = `
  .cresce { transform-box: fill-box; transform-origin: left; transform: scaleX(0); animation: cresce 1s cubic-bezier(.22,1,.36,1) forwards; }
  @keyframes cresce { to { transform: scaleX(1); } }`
  return cartao(560, 340, "Languages", `<path d="M28 72 H532" stroke="${cor.linha}"/>` + barra + lista, anima)
}

// calendario 3d dos ultimos 6 meses
function calendario(c) {
  const dias = c.dias.slice(-26 * 7)
  const semanas = []
  for (let i = 0; i < dias.length; i += 7) semanas.push(dias.slice(i, i + 7))
  const max = Math.max(1, ...dias.map((d) => d.contributionCount))
  const s = 18, c1 = s * Math.cos(Math.PI / 6), t1 = s * Math.sin(Math.PI / 6)
  const ox = 60, oy = 380, alto = 56

  // verde escuro ate dourado, conforme a quantidade
  const topos = ["#151c1d", "#1f5c4a", "#2f8a6c", "#3fae8c", "#d9b25a"]
  const escurece = (hex, f) => "#" + [1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * f).toString(16).padStart(2, "0")).join("")
  const nivel = (n) => (n === 0 ? 0 : Math.min(4, 1 + Math.floor((Math.log(1 + n) / Math.log(1 + max)) * 3.999)))
  const f = (v) => v.toFixed(1)

  // as semanas sobem para a direita e os dias descem para a direita
  const cubos = []
  semanas.forEach((sem, w) => sem.forEach((d, k) => {
    const n = d.contributionCount
    const h = n === 0 ? 2 : 5 + (Math.log(1 + n) / Math.log(1 + max)) * alto
    const x = ox + (w + k) * c1
    const y = oy + (k - w) * t1
    const t = topos[nivel(n)]
    const topo = `M${f(x)},${f(y - h)} L${f(x + c1)},${f(y - t1 - h)} L${f(x + 2 * c1)},${f(y - h)} L${f(x + c1)},${f(y + t1 - h)}Z`
    const esq = `M${f(x)},${f(y - h)} L${f(x + c1)},${f(y + t1 - h)} L${f(x + c1)},${f(y + t1)} L${f(x)},${f(y)}Z`
    const dir = `M${f(x + c1)},${f(y + t1 - h)} L${f(x + 2 * c1)},${f(y - h)} L${f(x + 2 * c1)},${f(y)} L${f(x + c1)},${f(y + t1)}Z`
    const atraso = (w * 0.03).toFixed(2)
    cubos.push({ ordem: (k - w) * 100 + w, svg: `<g class="cubo" style="animation-delay:${atraso}s"><path d="${esq}" fill="${escurece(t, 0.7)}"/><path d="${dir}" fill="${escurece(t, 0.5)}"/><path d="${topo}" fill="${t}"/></g>` })
  }))
  cubos.sort((a, b) => a.ordem - b.ordem)

  const fim = new Date(dias[dias.length - 1].date + "T00:00:00Z")
  const inicio = new Date(dias[0].date + "T00:00:00Z")
  const mes = (d) => d.toLocaleString("en-US", { month: "short", year: "numeric", timeZone: "UTC" })
  const maior = new Date(c.maior.date + "T00:00:00Z").toLocaleString("en-US", { day: "numeric", month: "short", timeZone: "UTC" })
  const somaPeriodo = dias.reduce((a, d) => a + d.contributionCount, 0)

  const lado = [
    [num(somaPeriodo), "contributions in this period"],
    [`${c.maior.contributionCount}`, `best day, on ${maior}`],
    [`${c.melhor} days`, "best streak this year"]
  ].map(([v, r], i) => `<g class="sobe" style="animation-delay:${(0.4 + i * 0.1).toFixed(1)}s">
  <text x="880" y="${170 + i * 84}" class="s" font-size="38" fill="${i === 0 ? cor.ouro : cor.texto}">${esc(v)}</text>
  <text x="880" y="${194 + i * 84}" class="t" font-size="13" fill="${cor.texto2}">${esc(r)}</text>
</g>`).join("")

  const legenda = topos.map((t, i) => `<rect x="${880 + i * 22}" y="${426}" width="16" height="16" rx="3" fill="${t}"/>`).join("")
  const anima = `
  .cubo { opacity: 0; animation: cai .7s cubic-bezier(.22,1,.36,1) forwards; }
  @keyframes cai { from { opacity: 0; transform: translateY(-14px); } to { opacity: 1; transform: none; } }`

  return cartao(1200, 470, `Contributions · ${mes(inicio)} to ${mes(fim)}`,
    `<path d="M28 72 H1172" stroke="${cor.linha}"/>` + cubos.map((c) => c.svg).join("") + lado +
    `<text x="880" y="416" class="m" font-size="11" letter-spacing="1.5" fill="${cor.texto3}">LESS</text>${legenda}<text x="996" y="439" class="m" font-size="11" letter-spacing="1.5" fill="${cor.texto3}">MORE</text>`,
    anima)
}

const user = await buscar()
const c = contas(user)
mkdirSync(pasta, { recursive: true })
writeFileSync(`${pasta}/banner.svg`, banner())
writeFileSync(`${pasta}/resumo.svg`, resumo(c))
writeFileSync(`${pasta}/linguas.svg`, linguas(c))
writeFileSync(`${pasta}/calendario.svg`, calendario(c))
console.log(`feito: ${c.total} contribuicoes, sequencia ${c.atual}/${c.melhor}, ${c.linguas.map((l) => l.nome).join(", ")}`)
