// gera as imagens do perfil a partir dos dados do github
// uso: METRICS_TOKEN=... node scripts/cartoes.mjs
import { writeFileSync, readFileSync, mkdirSync } from "node:fs"

const utilizador = "devTinany"
const pasta = "cartoes"

// cores do portfolio verde
const cor = {
  fundo: "#0a0f0d", cartao: "#111a15", linha: "#1f2b24",
  texto: "#e8efe6", texto2: "#9fb0a4", texto3: "#5f6f64",
  ouro: "#a7f432", ouroEscuro: "#7fbf1f", verde: "#5fa04e", verdeClaro: "#cdf98a",
  azul: "#6cb6ff"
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

// o meu avatar em cartoon, o mesmo do portfolio
const avatar = readFileSync(new URL("./avatar.svg", import.meta.url), "utf8")
const estiloAvatar = `
  .av { fill: none; stroke: #1a0f08; stroke-width: 2.5; stroke-linecap: round; stroke-linejoin: round; }
  .so-boca-alegre { opacity: 1; }
  .so-mao-e { animation: tecla .2s steps(1) infinite; }
  .so-mao-d { animation: tecla .2s steps(1) infinite .1s; }
  @keyframes tecla { 0% { transform: translateY(-3px); } 50% { transform: none; } }
  .so-luz { animation: luz .5s steps(2) infinite; }
  @keyframes luz { 0% { opacity: .03; } 100% { opacity: .09; } }
  .so-palpebra { transform-box: fill-box; transform-origin: top; animation: pisca 4.5s infinite; }
  @keyframes pisca { 0%, 92%, 100% { transform: scaleY(.6); } 95% { transform: scaleY(2.3); } }
`

// predios de pixeis com janelas acesas, para o fundo
function cidade(L, base, semente, alturaMax) {
  let x = 0, k = semente, out = "", n = 0
  const aleatorio = () => { k = (k * 9301 + 49297) % 233280; return k / 233280 }
  while (x < L) {
    const w = 34 + Math.floor(aleatorio() * 46), h = 30 + Math.floor(aleatorio() * alturaMax)
    out += `<rect x="${x}" y="${base - h}" width="${w - 4}" height="${h}" fill="#0f1712"/>`
    for (let jy = base - h + 8; jy < base - 8; jy += 12)
      for (let jx = x + 6; jx < x + w - 10; jx += 10)
        if (aleatorio() > 0.72) {
          // so uma em cada seis janelas pisca, para o cartao nao pesar no telemovel
          const j = Math.floor(aleatorio() * 4)
          const classe = n++ % 6 === 0 ? ` class="janela j${j}"` : ""
          out += `<rect${classe} x="${jx}" y="${jy}" width="4" height="5" fill="${cor.ouro}" opacity=".55"/>`
        }
    x += w
  }
  return out
}
const estiloCidade = `
  .janela { animation: acende 5s steps(1) infinite; }
  .j1 { animation-delay: -1.2s } .j2 { animation-delay: -2.5s } .j3 { animation-delay: -3.7s }
  @keyframes acende { 0%, 70% { opacity: .55; } 71%, 85% { opacity: .1; } 86%, 100% { opacity: .55; } }`

// grelha suave como a do portfolio
const grelha = (id) => `<pattern id="${id}" width="40" height="40" patternUnits="userSpaceOnUse"><path d="M40 0 H0 V40" fill="none" stroke="${cor.ouro}" stroke-opacity=".05"/></pattern>`

// banner do topo: o terminal, o nome e o avatar a escrever no portatil com o cafe ao lado
function banner() {
  const L = 1200, A = 400
  const pontos = Array.from({ length: 70 }, (_, i) => {
    const x = (i * 197.3) % L, y = (i * 61.7) % 300
    // so alguns pontos brilham, os outros ficam parados
    const classe = i % 5 === 0 ? ` class="p p${i % 4}"` : ""
    return `<circle${classe} cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${i % 7 === 0 ? 1.6 : 0.9}" fill="${i % 5 === 0 ? cor.ouro : cor.texto3}"/>`
  }).join("")

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${L}" height="${A}" viewBox="0 0 ${L} ${A}" role="img" aria-label="Garciano Tinany, full stack developer">
<style>${estiloBase}${estiloAvatar}${estiloCidade}
  .p { animation: brilha 4s ease-in-out infinite; }
  .p1 { animation-delay: -1s } .p2 { animation-delay: -2s } .p3 { animation-delay: -3s }
  @keyframes brilha { 0%,100% { opacity: 1; } 50% { opacity: .2; } }
  .cursor { animation: cursor 1s steps(1) infinite; }
  @keyframes cursor { 50% { opacity: 0; } }
  .boneco { animation: flutua 5s ease-in-out infinite; }
  .vapor { animation: vapor 2.4s ease-in-out infinite; opacity: 0; }
  .v2 { animation-delay: .8s } .v3 { animation-delay: 1.6s }
  @keyframes vapor { 0% { opacity: 0; transform: translateY(8px); } 40% { opacity: .9; } 100% { opacity: 0; transform: translateY(-14px); } }
  @keyframes flutua { 0%,100% { transform: translateY(0); } 50% { transform: translateY(-6px); } }
</style>
<defs>
  ${grelha("grelha")}
  <radialGradient id="luz" cx="930" cy="200" r="300" gradientUnits="userSpaceOnUse">
    <stop offset="0" stop-color="${cor.ouro}" stop-opacity=".14"/><stop offset="1" stop-color="${cor.ouro}" stop-opacity="0"/>
  </radialGradient>
  <clipPath id="moldura"><rect width="${L}" height="${A}" rx="20"/></clipPath>
</defs>
<g clip-path="url(#moldura)">
  <rect width="${L}" height="${A}" fill="${cor.fundo}"/>
  <rect width="${L}" height="${A}" fill="url(#grelha)"/>
  <rect width="${L}" height="${A}" fill="url(#luz)"/>
  ${pontos}
  <circle cx="720" cy="64" r="24" fill="${cor.ouro}" opacity=".9"/>
  <circle cx="711" cy="57" r="24" fill="${cor.fundo}"/>
  <g>${cidade(L, A, 7, 70)}</g>
  <rect y="${A - 4}" width="${L}" height="4" fill="${cor.ouro}" opacity=".7"/>
</g>
<rect x=".5" y=".5" width="${L - 1}" height="${A - 1}" rx="20" fill="none" stroke="${cor.ouro}" stroke-opacity=".45"/>

<g class="sobe" style="animation-delay:.1s">
  <rect x="56" y="50" width="290" height="36" rx="8" fill="${cor.cartao}" stroke="${cor.linha}"/>
  <text x="74" y="74" class="m" font-size="15" font-weight="700"><tspan fill="${cor.ouro}">root@garcianotinany</tspan><tspan fill="${cor.texto}">:</tspan><tspan fill="${cor.azul}">~/github</tspan><tspan fill="${cor.texto}">#</tspan></text>
  <rect class="cursor" x="320" y="60" width="9" height="17" fill="${cor.ouro}"/>
</g>
<g class="sobe" style="animation-delay:.25s">
  <text x="52" y="178" class="t" font-size="76" font-weight="900" letter-spacing="-2" fill="${cor.texto}">Garciano <tspan fill="${cor.ouro}">Tinany</tspan></text>
</g>
<g class="sobe" style="animation-delay:.4s">
  <text x="56" y="224" class="t" font-size="22" fill="${cor.texto}">Full stack developer</text>
  <text x="56" y="256" class="t" font-size="17" fill="${cor.texto2}">I build web systems from the database to the screen people use.</text>
</g>
<g class="sobe" style="animation-delay:.55s">
  <text x="56" y="300" class="m" font-size="13" letter-spacing="1.5" fill="${cor.texto3}">next.js · react · node.js · express · mysql</text>
</g>

<g class="boneco">
  <svg x="790" y="78" width="250" height="224" viewBox="0 -4 170 152" overflow="visible"><g class="av">${avatar}</g></svg>
</g>
<!-- o cafe quente ao lado do portatil -->
<g class="sobe" style="animation-delay:.8s">
  <g fill="none" stroke="#d9e4dc" stroke-width="3" stroke-linecap="round">
    <path class="vapor" d="M1050 238 q-7 -10 0 -20 q7 -10 0 -20"/>
    <path class="vapor v2" d="M1064 234 q-7 -10 0 -20 q7 -10 0 -20"/>
    <path class="vapor v3" d="M1078 238 q-7 -10 0 -20 q7 -10 0 -20"/>
  </g>
  <ellipse cx="1064" cy="299" rx="46" ry="6" fill="#55655c"/>
  <path d="M1084 262 q20 0 20 14 q0 14 -20 14" fill="none" stroke="#1a0f08" stroke-width="5"/>
  <path d="M1084 262 q20 0 20 14 q0 14 -20 14" fill="none" stroke="#eef1ea" stroke-width="2.5"/>
  <rect x="1040" y="246" width="48" height="50" rx="7" fill="#eef1ea" stroke="#1a0f08" stroke-width="3"/>
  <rect x="1041.5" y="262" width="45" height="7" fill="${cor.ouro}"/>
  <ellipse cx="1064" cy="247" rx="22" ry="4" fill="#4a2c18"/>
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

  // do verde escuro ao verde vivo, conforme a quantidade
  const topos = ["#16201a", "#2c4a14", "#4c7a1a", "#7fbf1f", "#a7f432"]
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
