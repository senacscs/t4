/* ==========================================================================
           SISTEMA DE ÁUDIO SINTETIZADO (WEB AUDIO API - SEM ARQUIVOS EXTERNOS)
           ========================================================================== */
const AudioEngine = {
  ctx: null,
  muted: false,

  init() {
    if (!this.ctx) {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AudioContext();
    }
    if (this.ctx.state === "suspended") {
      this.ctx.resume();
    }
  },

  playTone(freq, type, duration, vol = 0.1) {
    if (this.muted) return;
    try {
      this.init();
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, this.ctx.currentTime);

      gain.gain.setValueAtTime(vol, this.ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(
        0.001,
        this.ctx.currentTime + duration,
      );

      osc.connect(gain);
      gain.connect(this.ctx.destination);

      osc.start();
      osc.stop(this.ctx.currentTime + duration);
    } catch (e) {
      // Ignora falhas de autoplay caso ocorram
    }
  },

  hover() {
    this.playTone(520, "sine", 0.05, 0.03);
  },

  click() {
    this.playTone(680, "triangle", 0.08, 0.06);
  },

  success() {
    if (this.muted) return;
    this.playTone(523.25, "sine", 0.15, 0.1); // Dó
    setTimeout(() => this.playTone(659.25, "sine", 0.15, 0.1), 90); // Mi
    setTimeout(() => this.playTone(783.99, "sine", 0.25, 0.12), 180); // Sol
  },

  error() {
    if (this.muted) return;
    this.playTone(220, "sawtooth", 0.2, 0.12);
    setTimeout(() => this.playTone(165, "sawtooth", 0.3, 0.12), 140);
  },

  victory() {
    if (this.muted) return;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => {
      setTimeout(() => this.playTone(n, "triangle", 0.3, 0.12), i * 120);
    });
  },
};

function toggleMute() {
  AudioEngine.muted = !AudioEngine.muted;
  const btn = document.getElementById("mute-btn");
  btn.textContent = AudioEngine.muted ? "🔇" : "🔊";
  if (!AudioEngine.muted) AudioEngine.click();
}

/* ==========================================================================
           ESTADO DO JOGO E DADOS DOS 10 ENIGMAS
           ========================================================================== */
let currentLevel = 0; // 0 a 9 (10 fases)
let difficulty = "normal"; // 'normal' (3 vidas) | 'hardcore' (1 vida)
let maxLives = 3;
let lives = 3;
let totalErrors = 0;
let hintsUsed = 0;
let secondsElapsed = 0;
let timerInterval = null;
let isTransitioning = false;

// Estado específico para o Enigma 4 (Cofre de Cores)
let colorSequenceInput = [];

const PUZZLES = [
  {
    id: 1,
    file: "enigma1.html",
    type: "choice",
    title: "Aquecimento Lógico",
    question:
      "Observe a sequência numérica abaixo e descubra qual número completa o padrão:",
    highlight:
      "2 &nbsp;→&nbsp; 4 &nbsp;→&nbsp; 8 &nbsp;→&nbsp; 16 &nbsp;→&nbsp; ?",
    hint: "Cada número é exatamente o dobro do número anterior.",
    options: [
      { text: "24", correct: false },
      { text: "32", correct: true },
      { text: "30", correct: false },
      { text: "64", correct: false },
    ],
  },
  {
    id: 2,
    file: "enigma2.html",
    type: "choice",
    title: "O Clássico da Equação",
    question: "Qual é o valor de x que satisfaz a equação 3x - 7 = 8?",
    highlight: "3x - 7 = 8",
    hint: "Passe o -7 para o outro lado somando (8 + 7 = 15) e depois divida por 3.",
    options: [
      {
        text: "x = 3",
        correct: false,
        trapMsg: "Armadilha clássica! 3(3) - 7 = 2, não 8.",
      },
      { text: "x = 5", correct: true },
      { text: "x = 15", correct: false },
      { text: "x = 1", correct: false },
    ],
  },
  {
    id: 3,
    file: "enigma3.html",
    type: "choice",
    title: "Leitura Atenta",
    question: "O pai de Maria tem 5 filhas: Lalá, Lelé, Lili, Loló e...",
    highlight: "Qual é o nome da quinta filha?",
    hint: "Não siga apenas as vogais (A, E, I, O, U). Leia as três primeiras palavras da pergunta!",
    options: [
      {
        text: "Lulú",
        correct: false,
        trapMsg: "Caiu na pegadinha das vogais! Leia o início da frase.",
      },
      { text: "Lala", correct: false },
      { text: "Maria", correct: true },
      { text: "Nenhuma", correct: false },
    ],
  },
  {
    id: 4,
    file: "enigma4.html",
    type: "color_sequence",
    title: "A Tranca Cromática",
    question:
      "Para destrancar a próxima página, pressione os botões na ordem exata da charada:",
    highlight:
      "“Siga o semáforo de baixo para cima, e por último olhe para o céu.”",
    hint: "No semáforo, embaixo fica o Verde, no meio o Amarelo e no topo o Vermelho. E o céu é Azul!",
    targetSequence: ["green", "yellow", "red", "blue"],
  },
  {
    id: 5,
    file: "enigma5.html",
    type: "text_input",
    title: "Inspecionando o Código",
    question:
      "Todo bom jogador de enigmas web sabe ler o código-fonte. Encontre a senha oculta no trecho abaixo:",
    codeSnippet: `&lt;!DOCTYPE html&gt;
&lt;html lang="pt-BR"&gt;
&lt;head&gt;
    &lt;title&gt;Página Secreta&lt;/title&gt;
    <span class="text-emerald-400">&lt;!-- A senha para enigma6.html é: 404 --&gt;</span>
&lt;/head&gt;
&lt;body&gt;
    &lt;h1&gt;Nada para ver aqui...&lt;/h1&gt;
&lt;/body&gt;
&lt;/html&gt;`,
    placeholder: "Digite a senha de 3 dígitos...",
    hint: "Olhe para a linha verde comentada dentro da tag <head>.",
    answers: ["404"],
  },
  {
    id: 6,
    file: "enigma6.html",
    type: "choice",
    title: "Fábrica de Engrenagens",
    question:
      "Se 5 máquinas levam 5 minutos para produzir 5 peças, quanto tempo 100 máquinas levam para produzir 100 peças?",
    highlight: "5 máq. = 5 min = 5 peças",
    hint: "Cada máquina trabalha ao mesmo tempo e leva 5 minutos para fazer a sua própria peça.",
    options: [
      {
        text: "100 minutos",
        correct: false,
        trapMsg: "Pense bem: as 100 máquinas trabalham juntas ao mesmo tempo!",
      },
      { text: "20 minutos", correct: false },
      { text: "5 minutos", correct: true },
      { text: "1 minuto", correct: false },
    ],
  },
  {
    id: 7,
    file: "enigma7.html",
    type: "ui_trick",
    title: "Não Confie nos Botões",
    question:
      "Para avançar desta fase, NÃO clique em nenhum dos botões abaixo. Clique no indicador do número do enigma lá no topo da tela.",
    highlight: "⚠️ Cuidado onde clica!",
    hint: "Olhe para o canto superior esquerdo da barra de status, onde está escrito 'ENIGMA 07 / 10', e clique ali!",
  },
  {
    id: 8,
    file: "enigma8.html",
    type: "text_input",
    title: "Cifra de César (+1)",
    question:
      "A palavra abaixo foi criptografada avançando 1 letra no alfabeto (A→B, B→C...). Descubra a palavra original:",
    highlight:
      "D &nbsp;-&nbsp; I &nbsp;-&nbsp; B &nbsp;-&nbsp; W &nbsp;-&nbsp; F",
    subtext: "Exemplo: 'B - P - M - B' significa 'B - O - L - A'",
    placeholder: "Digite a palavra decifrada...",
    hint: "Volte 1 letra no alfabeto para cada letra: antes de D vem C, antes de I vem H...",
    answers: ["CHAVE"],
  },
  {
    id: 9,
    file: "enigma9.html",
    type: "visual_grid",
    title: "Ilusão Geométrica",
    question:
      "Observe a figura abaixo com atenção. Quantos quadrados no total existem nesta imagem?",
    hint: "Conte os 4 quadrados pequenos individuais e não se esqueça do quadrado maior que envolve todos eles!",
    options: [
      {
        text: "4 quadrados",
        correct: false,
        trapMsg: "Olhe para a borda externa da figura inteira!",
      },
      { text: "5 quadrados", correct: true },
      { text: "6 quadrados", correct: false },
      { text: "8 quadrados", correct: false },
    ],
  },
  {
    id: 10,
    file: "enigma_final.html",
    type: "text_input",
    title: "O Teste de Memória",
    question:
      "Último passo para zerar o jogo! Você estava prestando atenção desde o começo? Qual foi o valor de X no Enigma 2?",
    highlight: "3x - 7 = 8  →  x = ?",
    placeholder: "Digite apenas o número...",
    hint: "É o número que você usou lá na segunda fase (homenagem ao código original!).",
    answers: ["5", "X=5", "X = 5"],
  },
];

/* ==========================================================================
           CONTROLE DE TELAS E FLUXO DO JOGO
           ========================================================================== */
function selectDifficulty(mode) {
  AudioEngine.click();
  difficulty = mode;
  const btnNormal = document.getElementById("mode-normal");
  const btnHardcore = document.getElementById("mode-hardcore");

  if (mode === "normal") {
    btnNormal.className =
      "p-4 rounded-2xl border-2 border-cyan-500 bg-cyan-500/10 text-left transition";
    btnHardcore.className =
      "p-4 rounded-2xl border-2 border-slate-700 bg-slate-800/50 hover:border-purple-500/60 text-left transition";
    maxLives = 3;
  } else {
    btnHardcore.className =
      "p-4 rounded-2xl border-2 border-red-500 bg-red-500/10 text-left transition";
    btnNormal.className =
      "p-4 rounded-2xl border-2 border-slate-700 bg-slate-800/50 hover:border-cyan-500/60 text-left transition";
    maxLives = 1;
  }
}

function startGame() {
  AudioEngine.init();
  AudioEngine.success();

  currentLevel = 0;
  lives = maxLives;
  totalErrors = 0;
  hintsUsed = 0;
  secondsElapsed = 0;
  isTransitioning = false;

  document.getElementById("start-screen").classList.add("hidden");
  document.getElementById("gameover-screen").classList.add("hidden");
  document.getElementById("victory-screen").classList.add("hidden");

  document.getElementById("game-header").classList.remove("hidden");
  document.getElementById("progress-wrapper").classList.remove("hidden");
  document.getElementById("puzzle-screen").classList.remove("hidden");

  updateHUD();
  startTimer();
  renderPuzzle();
}

function resetToStart() {
  AudioEngine.click();
  stopTimer();
  stopConfetti();
  document.getElementById("game-header").classList.add("hidden");
  document.getElementById("progress-wrapper").classList.add("hidden");
  document.getElementById("puzzle-screen").classList.add("hidden");
  document.getElementById("gameover-screen").classList.add("hidden");
  document.getElementById("victory-screen").classList.add("hidden");
  document.getElementById("start-screen").classList.remove("hidden");
}

function startTimer() {
  stopTimer();
  updateTimerDisplay();
  timerInterval = setInterval(() => {
    secondsElapsed++;
    updateTimerDisplay();
  }, 1000);
}

function stopTimer() {
  if (timerInterval) {
    clearInterval(timerInterval);
    timerInterval = null;
  }
}

function updateTimerDisplay() {
  const mins = String(Math.floor(secondsElapsed / 60)).padStart(2, "0");
  const secs = String(secondsElapsed % 60).padStart(2, "0");
  document.getElementById("timer-display").textContent = `${mins}:${secs}`;
}

function updateHUD() {
  // Atualiza indicador de nível
  const levelBadge = document.getElementById("level-badge");
  const numFormatted = String(currentLevel + 1).padStart(2, "0");
  levelBadge.textContent = `ENIGMA ${numFormatted} / ${PUZZLES.length}`;

  // Comportamento especial do Enigma 7 (clicar no topo)
  if (PUZZLES[currentLevel].type === "ui_trick") {
    levelBadge.classList.add(
      "cursor-pointer",
      "hover:text-emerald-400",
      "underline",
      "decoration-dotted",
    );
    levelBadge.onclick = () => handleSuccess();
  } else {
    levelBadge.classList.remove(
      "cursor-pointer",
      "hover:text-emerald-400",
      "underline",
      "decoration-dotted",
    );
    levelBadge.onclick = null;
  }

  // Atualiza barra de progresso
  const pct = ((currentLevel + 1) / PUZZLES.length) * 100;
  document.getElementById("progress-bar").style.width = `${pct}%`;

  // Atualiza corações de vida
  const livesContainer = document.getElementById("lives-container");
  livesContainer.innerHTML = "";
  for (let i = 0; i < maxLives; i++) {
    const heart = document.createElement("span");
    heart.className = "text-base sm:text-lg transition-transform duration-300";
    if (i < lives) {
      heart.textContent = "❤️";
    } else {
      heart.textContent = "🖤";
      heart.classList.add("opacity-40", "scale-90");
    }
    livesContainer.appendChild(heart);
  }
}

function showHint() {
  AudioEngine.click();
  const hintBox = document.getElementById("hint-box");
  const hintText = document.getElementById("hint-text");
  if (hintBox.classList.contains("hidden")) {
    hintsUsed++;
    hintText.textContent = PUZZLES[currentLevel].hint;
    hintBox.classList.remove("hidden");
  }
}

/* ==========================================================================
           RENDERIZAÇÃO DOS ENIGMAS
           ========================================================================== */
function renderPuzzle() {
  const puzzle = PUZZLES[currentLevel];
  const contentDiv = document.getElementById("puzzle-content");
  const feedbackBanner = document.getElementById("feedback-banner");
  const hintBox = document.getElementById("hint-box");

  // Reseta estados visuais da fase
  hintBox.classList.add("hidden");
  feedbackBanner.classList.add("hidden");
  document.getElementById("file-name-tag").textContent = `📄 ${puzzle.file}`;
  colorSequenceInput = [];

  // Reinicia animação do bloco
  contentDiv.classList.remove("animate-stage");
  void contentDiv.offsetWidth;
  contentDiv.classList.add("animate-stage");

  let html = `
                <h2 class="text-xl sm:text-2xl font-bold text-white mb-2">${puzzle.title}</h2>
                <p class="text-slate-300 text-sm sm:text-base leading-relaxed mb-6">${puzzle.question}</p>
            `;

  if (puzzle.highlight) {
    html += `
                    <div class="my-6 p-4 sm:p-5 rounded-2xl bg-slate-950/90 border border-slate-800 text-center font-mono-code text-lg sm:text-2xl font-bold text-cyan-400 neon-text-cyan tracking-wide">
                        ${puzzle.highlight}
                    </div>
                `;
  }

  if (puzzle.subtext) {
    html += `<p class="text-xs text-slate-400 text-center font-mono-code -mt-3 mb-6">${puzzle.subtext}</p>`;
  }

  // Renderiza de acordo com a mecânica do enigma
  if (puzzle.type === "choice") {
    html += `<div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5 mt-4">`;
    puzzle.options.forEach((opt, idx) => {
      const letter = String.fromCharCode(65 + idx);
      html += `
                        <button onmouseenter="AudioEngine.hover()" onclick="checkChoice(${idx})" 
                            class="option-btn p-4 rounded-2xl bg-slate-800/70 border border-slate-700 text-left flex items-center gap-3.5 group">
                            <span class="w-8 h-8 rounded-lg bg-slate-900 border border-slate-700 group-hover:border-cyan-400 group-hover:text-cyan-400 font-mono-code font-bold text-sm flex items-center justify-center transition">
                                ${letter}
                            </span>
                            <span class="font-semibold text-slate-100 text-base">${opt.text}</span>
                        </button>
                    `;
    });
    html += `</div>`;
  } else if (puzzle.type === "color_sequence") {
    html += `
                    <div class="flex flex-col items-center">
                        <!-- Indicador de pinos pressionados -->
                        <div class="flex gap-3 mb-6" id="sequence-dots">
                            <span class="w-4 h-4 rounded-full bg-slate-800 border border-slate-600"></span>
                            <span class="w-4 h-4 rounded-full bg-slate-800 border border-slate-600"></span>
                            <span class="w-4 h-4 rounded-full bg-slate-800 border border-slate-600"></span>
                            <span class="w-4 h-4 rounded-full bg-slate-800 border border-slate-600"></span>
                        </div>
                        <div class="grid grid-cols-2 sm:grid-cols-4 gap-4 w-full max-w-md">
                            <button onclick="pressColor('red')" class="h-20 rounded-2xl bg-red-500 hover:bg-red-400 active:scale-95 transition shadow-lg shadow-red-500/30 font-bold text-white border-2 border-red-300/40">
                                Vermelho
                            </button>
                            <button onclick="pressColor('blue')" class="h-20 rounded-2xl bg-blue-500 hover:bg-blue-400 active:scale-95 transition shadow-lg shadow-blue-500/30 font-bold text-white border-2 border-blue-300/40">
                                Azul
                            </button>
                            <button onclick="pressColor('green')" class="h-20 rounded-2xl bg-emerald-500 hover:bg-emerald-400 active:scale-95 transition shadow-lg shadow-emerald-500/30 font-bold text-white border-2 border-emerald-300/40">
                                Verde
                            </button>
                            <button onclick="pressColor('yellow')" class="h-20 rounded-2xl bg-amber-400 hover:bg-amber-300 active:scale-95 transition shadow-lg shadow-amber-400/30 font-bold text-slate-950 border-2 border-amber-200/60">
                                Amarelo
                            </button>
                        </div>
                    </div>
                `;
  } else if (puzzle.type === "text_input") {
    if (puzzle.codeSnippet) {
      html += `
                        <pre class="p-4 mb-6 rounded-2xl bg-slate-950 border border-slate-800 font-mono-code text-xs sm:text-sm text-slate-300 overflow-x-auto leading-relaxed">${puzzle.codeSnippet}</pre>
                    `;
    }
    html += `
                    <form onsubmit="checkTextInput(event)" class="flex flex-col sm:flex-row gap-3 mt-4">
                        <input type="text" id="text-answer-input" autocomplete="off" placeholder="${puzzle.placeholder}"
                            class="flex-1 px-4 py-3.5 rounded-2xl bg-slate-950 border border-slate-700 focus:border-cyan-400 focus:outline-none text-white font-mono-code text-base">
                        <button type="submit" class="px-7 py-3.5 rounded-2xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold transition shadow-lg shadow-cyan-500/20">
                            Verificar ↵
                        </button>
                    </form>
                `;
  } else if (puzzle.type === "ui_trick") {
    html += `
                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5 mt-4">
                        <button onmouseenter="AudioEngine.hover()" onclick="handleMistake('Eu avisei para NÃO clicar nos botões abaixo!')" 
                            class="option-btn p-4 rounded-2xl bg-emerald-500/20 border border-emerald-500/50 text-emerald-300 font-bold text-center">
                            Avançar para Enigma 08 ➔
                        </button>
                        <button onmouseenter="AudioEngine.hover()" onclick="handleMistake('Armadilha! Leia o enunciado novamente.')" 
                            class="option-btn p-4 rounded-2xl bg-slate-800/70 border border-slate-700 text-slate-300 font-bold text-center">
                            Próxima Fase ➔
                        </button>
                    </div>
                `;
  } else if (puzzle.type === "visual_grid") {
    html += `
                    <div class="flex justify-center my-6">
                        <svg width="160" height="160" viewBox="0 0 160 160" class="rounded-xl bg-slate-950 p-3 border border-slate-800">
                            <rect x="10" y="10" width="140" height="140" fill="none" stroke="#06b6d4" stroke-width="4" rx="4"/>
                            <line x1="80" y1="10" x2="80" y2="150" stroke="#06b6d4" stroke-width="4"/>
                            <line x1="10" y1="80" x2="150" y2="80" stroke="#06b6d4" stroke-width="4"/>
                        </svg>
                    </div>
                    <div class="grid grid-cols-2 gap-3.5">
                `;
    puzzle.options.forEach((opt, idx) => {
      html += `
                        <button onmouseenter="AudioEngine.hover()" onclick="checkChoice(${idx})" 
                            class="option-btn p-3.5 rounded-2xl bg-slate-800/70 border border-slate-700 text-center font-semibold text-slate-100">
                            ${opt.text}
                        </button>
                    `;
    });
    html += `</div>`;
  }

  contentDiv.innerHTML = html;

  // Foca automaticamente no input se houver
  if (puzzle.type === "text_input") {
    setTimeout(() => {
      const inp = document.getElementById("text-answer-input");
      if (inp) inp.focus();
    }, 100);
  }
}

/* ==========================================================================
           VALIDAÇÃO DE RESPOSTAS
           ========================================================================== */
function checkChoice(index) {
  if (isTransitioning) return;
  const puzzle = PUZZLES[currentLevel];
  const selected = puzzle.options[index];

  if (selected.correct) {
    handleSuccess();
  } else {
    handleMistake(
      selected.trapMsg || "Resposta incorreta! Tente analisar novamente.",
    );
  }
}

function pressColor(color) {
  if (isTransitioning) return;
  AudioEngine.click();
  const puzzle = PUZZLES[currentLevel];
  colorSequenceInput.push(color);

  // Atualiza bolinhas visuais
  const dots = document.getElementById("sequence-dots").children;
  const colorMap = {
    red: "bg-red-500 border-red-300",
    blue: "bg-blue-500 border-blue-300",
    green: "bg-emerald-500 border-emerald-300",
    yellow: "bg-amber-400 border-amber-200",
  };

  const idx = colorSequenceInput.length - 1;
  if (dots[idx]) {
    dots[idx].className =
      `w-4 h-4 rounded-full border ${colorMap[color]} scale-125 transition`;
  }

  // Verifica se o passo atual está correto
  if (colorSequenceInput[idx] !== puzzle.targetSequence[idx]) {
    setTimeout(() => {
      colorSequenceInput = [];
      Array.from(dots).forEach((d) => {
        d.className =
          "w-4 h-4 rounded-full bg-slate-800 border border-slate-600 transition";
      });
      handleMistake("Sequência errada! A tranca foi resetada.");
    }, 200);
    return;
  }

  // Se completou os 4 passos certos
  if (colorSequenceInput.length === puzzle.targetSequence.length) {
    handleSuccess();
  }
}

function checkTextInput(event) {
  event.preventDefault();
  if (isTransitioning) return;
  const input = document.getElementById("text-answer-input");
  const val = input.value.trim().toUpperCase();
  if (!val) return;

  const puzzle = PUZZLES[currentLevel];
  if (puzzle.answers.includes(val)) {
    handleSuccess();
  } else {
    input.value = "";
    handleMistake("Código incorreto! Verifique os detalhes e tente de novo.");
  }
}

function handleSuccess() {
  if (isTransitioning) return;
  isTransitioning = true;
  AudioEngine.success();

  const banner = document.getElementById("feedback-banner");
  banner.className =
    "mt-6 p-3.5 rounded-xl text-center font-semibold text-sm bg-emerald-500/15 border border-emerald-500/40 text-emerald-300";
  banner.textContent = "✅ Resposta Correta! Carregando próxima página...";
  banner.classList.remove("hidden");

  setTimeout(() => {
    currentLevel++;
    isTransitioning = false;

    if (currentLevel >= PUZZLES.length) {
      triggerVictory();
    } else {
      updateHUD();
      renderPuzzle();
    }
  }, 850);
}

function handleMistake(customMessage) {
  AudioEngine.error();
  totalErrors++;
  lives--;
  updateHUD();

  const container = document.getElementById("game-container");
  container.classList.remove("animate-shake");
  void container.offsetWidth;
  container.classList.add("animate-shake");

  if (lives <= 0) {
    isTransitioning = true;
    setTimeout(() => {
      isTransitioning = false;
      triggerGameOver(customMessage);
    }, 600);
  } else {
    const banner = document.getElementById("feedback-banner");
    banner.className =
      "mt-6 p-3.5 rounded-xl text-center font-semibold text-sm bg-red-500/15 border border-red-500/40 text-red-300";
    banner.textContent = `❌ ${customMessage} (-1 vida)`;
    banner.classList.remove("hidden");
  }
}

function triggerGameOver(reason) {
  stopTimer();
  document.getElementById("game-header").classList.add("hidden");
  document.getElementById("progress-wrapper").classList.add("hidden");
  document.getElementById("puzzle-screen").classList.add("hidden");

  const reasonEl = document.getElementById("gameover-reason");
  reasonEl.textContent =
    reason +
    " Como suas vidas acabaram, você foi redirecionado de volta ao início.";

  document.getElementById("gameover-screen").classList.remove("hidden");
}

function triggerVictory() {
  stopTimer();
  AudioEngine.victory();
  startConfetti();

  document.getElementById("game-header").classList.add("hidden");
  document.getElementById("progress-wrapper").classList.add("hidden");
  document.getElementById("puzzle-screen").classList.add("hidden");
  document.getElementById("victory-screen").classList.remove("hidden");

  // Estatísticas finais
  document.getElementById("final-time").textContent =
    document.getElementById("timer-display").textContent;
  document.getElementById("final-errors").textContent = totalErrors;

  let rank = "Mestre Supremo";
  if (totalErrors === 0 && hintsUsed === 0) rank = "Gênio Absoluto";
  else if (totalErrors <= 2) rank = "Detetive Lógico";
  else rank = "Sobrevivente";

  document.getElementById("final-rank").textContent = rank;
}

/* ==========================================================================
           EFEITO VISUAL DE CONFETES NA VITÓRIA
           ========================================================================== */
let confettiAnimationId = null;
function startConfetti() {
  const canvas = document.getElementById("confetti-canvas");
  const ctx = canvas.getContext("2d");
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;

  const colors = ["#06b6d4", "#8b5cf6", "#10b981", "#f59e0b", "#ec4899"];
  const particles = Array.from({ length: 90 }, () => ({
    x: Math.random() * canvas.width,
    y: Math.random() * canvas.height - canvas.height,
    r: Math.random() * 6 + 3,
    d: Math.random() * 2 + 1.5,
    color: colors[Math.floor(Math.random() * colors.length)],
    tilt: Math.random() * 10 - 10,
  }));

  function draw() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    particles.forEach((p) => {
      ctx.beginPath();
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x, p.y, p.r, p.r * 1.6);
      p.y += p.d;
      p.x += Math.sin(p.y * 0.03) * 1.2;
      if (p.y > canvas.height) {
        p.y = -10;
        p.x = Math.random() * canvas.width;
      }
    });
    confettiAnimationId = requestAnimationFrame(draw);
  }
  draw();
}

function stopConfetti() {
  if (confettiAnimationId) {
    cancelAnimationFrame(confettiAnimationId);
    confettiAnimationId = null;
  }
  const canvas = document.getElementById("confetti-canvas");
  const ctx = canvas.getContext("2d");
  ctx.clearRect(0, 0, canvas.width, canvas.height);
}

window.addEventListener("resize", () => {
  const canvas = document.getElementById("confetti-canvas");
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
});
