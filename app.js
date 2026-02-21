/* ============================================================
   SOTARO CRAFT 99  -  app.js
   九九バトルゲーム：ゲームロジック全体
   ============================================================ */

/* ============================================================
   CONFIG  -  ゲームパラメータ定数
   将来の難易度調整はここを変えるだけでOK
   ============================================================ */
const CONFIG = {
  heroMaxHP:          100,   // 主人公の最大HP
  heroDamageTaken:    12,    // 不正解 / 時間切れ時に受けるダメージ
  baseDamage:         10,    // 正解時の基礎ダメージ（敵へ）
  speedBonusMax:      15,    // 速さボーナスの最大値
  initialTimeLimit:   6.0,   // 最初の制限時間（秒）
  minTimeLimit:       2.5,   // 制限時間の下限（秒）
  timeLimitDecrement: 0.15,  // 正解ごとに短縮される時間（秒）
  enemyBaseHP:        60,    // 敵HP基礎値（stage=1 → 60+12=72）
  enemyHPPerStage:    12,    // ステージごとの敵HP増分
  healOnKill:         15,    // 敵撃破時の主人公HP回復量
};

/* ============================================================
   STATE  -  ゲーム全体の状態を一元管理するオブジェクト
   「状態を読む→状態を変える→UIに反映」のサイクルで動作
   ============================================================ */
const state = {
  phase:         'idle',
  heroHP:        CONFIG.heroMaxHP,
  heroMaxHP:     CONFIG.heroMaxHP,
  enemyHP:       0,
  enemyMaxHP:    0,
  stage:         1,
  streak:        0,
  maxStreak:     0,
  timeLimit:     CONFIG.initialTimeLimit,
  remainingTime: CONFIG.initialTimeLimit,
  currentQ:      { a: 0, b: 0 },
  lastQ:         { a: -1, b: -1 },
  animFrame:     null,
  timerStart:    null,
};

/* ============================================================
   DOM  -  よく使う要素への参照をまとめてキャッシュ
   ============================================================ */
const dom = {
  heroHPBar:       document.getElementById('hero-hp-bar'),
  heroHPText:      document.getElementById('hero-hp-text'),
  enemyHPBar:      document.getElementById('enemy-hp-bar'),
  enemyHPText:     document.getElementById('enemy-hp-text'),
  questionText:    document.getElementById('question-text'),
  answerInput:     document.getElementById('answer-input'),
  stageDisplay:    document.getElementById('stage-display'),
  streakDisplay:   document.getElementById('streak-display'),
  timerDisplay:    document.getElementById('timer-display'),
  timerBar:        document.getElementById('timer-bar'),
  overlay:         document.getElementById('overlay'),
  overlayTitle:    document.getElementById('overlay-title'),
  overlayBody:     document.getElementById('overlay-body'),
  overlayBtn:      document.getElementById('overlay-btn'),
  enemyDownBanner: document.getElementById('enemy-down-banner'),
  damageLayer:     document.getElementById('damage-layer'),
  heroSprite:      document.getElementById('hero-sprite'),
  enemySprite:     document.getElementById('enemy-sprite'),
  enemyName:       document.getElementById('enemy-name'),
};

/* ============================================================
   ゲームライフサイクル
   ============================================================ */

function startGame() {
  state.phase        = 'playing';
  state.heroHP       = CONFIG.heroMaxHP;
  state.heroMaxHP    = CONFIG.heroMaxHP;
  state.stage        = 1;
  state.streak       = 0;
  state.maxStreak    = 0;
  state.timeLimit    = CONFIG.initialTimeLimit;
  state.lastQ        = { a: -1, b: -1 };

  dom.overlay.classList.add('hidden');
  dom.enemyDownBanner.classList.remove('active');

  spawnEnemy();
  generateQuestion();
  startTimer();

  dom.answerInput.value = '';
  dom.answerInput.focus();
}

function spawnEnemy() {
  state.enemyMaxHP = CONFIG.enemyBaseHP + state.stage * CONFIG.enemyHPPerStage;
  state.enemyHP    = state.enemyMaxHP;
  dom.enemyName.textContent = `ST.${state.stage} MONSTER`;
  updateUI();
}

/* ============================================================
   問題生成
   ============================================================ */

function generateQuestion() {
  let a, b;
  let tries = 0;
  do {
    a = Math.floor(Math.random() * 9) + 1;
    b = Math.floor(Math.random() * 9) + 1;
    tries++;
  } while (
    a === state.lastQ.a &&
    b === state.lastQ.b &&
    tries < 10
  );

  state.currentQ = { a, b };
  state.lastQ    = { a, b };
  dom.questionText.textContent = `${a} × ${b} = ?`;
}

/* ============================================================
   タイマー
   ============================================================ */

function startTimer() {
  stopTimer();
  state.timerStart    = Date.now();
  state.remainingTime = state.timeLimit;

  function tick() {
    if (state.phase !== 'playing') return;

    const elapsed = (Date.now() - state.timerStart) / 1000;
    state.remainingTime = Math.max(0, state.timeLimit - elapsed);

    dom.timerDisplay.textContent = state.remainingTime.toFixed(1);
    const ratio = state.remainingTime / state.timeLimit;
    dom.timerBar.style.width = (ratio * 100) + '%';

    if (ratio > 0.5) {
      dom.timerBar.style.background = '#4CAF50';
    } else if (ratio > 0.25) {
      dom.timerBar.style.background = '#FF9800';
    } else {
      dom.timerBar.style.background = '#F44336';
    }

    if (state.remainingTime <= 0) {
      onTimeout();
    } else {
      state.animFrame = requestAnimationFrame(tick);
    }
  }

  state.animFrame = requestAnimationFrame(tick);
}

function stopTimer() {
  if (state.animFrame !== null) {
    cancelAnimationFrame(state.animFrame);
    state.animFrame = null;
  }
}

function onTimeout() {
  stopTimer();
  state.streak = 0;
  dealDamageToHero(CONFIG.heroDamageTaken);

  if (state.phase === 'playing') {
    generateQuestion();
    startTimer();
    dom.answerInput.value = '';
    dom.answerInput.focus();
  }
}

/* ============================================================
   回答処理
   ============================================================ */

function submitAnswer() {
  if (state.phase !== 'playing') return;

  const raw = dom.answerInput.value.trim();
  if (raw === '') return;

  const input   = parseInt(raw, 10);
  const correct = state.currentQ.a * state.currentQ.b;

  dom.answerInput.value = '';

  if (!isNaN(input) && input === correct) {
    onCorrectAnswer();
  } else {
    onWrongAnswer();
  }

  dom.answerInput.focus();
}

function onCorrectAnswer() {
  stopTimer();

  state.streak++;
  if (state.streak > state.maxStreak) {
    state.maxStreak = state.streak;
  }

  const speedBonus = Math.floor(
    (state.remainingTime / state.timeLimit) * CONFIG.speedBonusMax
  );
  const damage = CONFIG.baseDamage + speedBonus;

  flashQuestion(true);
  dealDamageToEnemy(damage);

  state.timeLimit = Math.max(
    CONFIG.minTimeLimit,
    state.timeLimit - CONFIG.timeLimitDecrement
  );

  if (state.phase === 'playing') {
    generateQuestion();
    startTimer();
  }
}

function onWrongAnswer() {
  stopTimer();
  state.streak = 0;

  flashQuestion(false);
  dealDamageToHero(CONFIG.heroDamageTaken);

  if (state.phase === 'playing') {
    generateQuestion();
    startTimer();
  }
}

function flashQuestion(isCorrect) {
  const cls = isCorrect ? 'flash-correct' : 'flash-wrong';
  dom.questionText.classList.add(cls);
  setTimeout(() => dom.questionText.classList.remove(cls), 280);
}

/* ============================================================
   バトル処理
   ============================================================ */

function dealDamageToEnemy(amount) {
  state.enemyHP = Math.max(0, state.enemyHP - amount);
  showDamageNumber(dom.enemySprite, amount, false);
  triggerShake(dom.enemySprite);
  updateUI();

  if (state.enemyHP <= 0) {
    onEnemyDefeated();
  }
}

function dealDamageToHero(amount) {
  state.heroHP = Math.max(0, state.heroHP - amount);
  showDamageNumber(dom.heroSprite, amount, true);
  triggerShake(dom.heroSprite);
  updateUI();

  if (state.heroHP <= 0) {
    onGameOver();
  }
}

function healHero(amount) {
  state.heroHP = Math.min(state.heroMaxHP, state.heroHP + amount);
  updateUI();
}

function triggerShake(el) {
  el.classList.remove('shake');
  void el.offsetWidth;
  el.classList.add('shake');
  setTimeout(() => el.classList.remove('shake'), 400);
}

/* ============================================================
   イベント：敵撃破 / ゲームオーバー
   ============================================================ */

function onEnemyDefeated() {
  stopTimer();
  state.phase = 'enemy_down';

  healHero(CONFIG.healOnKill);
  updateUI();

  dom.enemyDownBanner.classList.remove('active');
  void dom.enemyDownBanner.offsetWidth;
  dom.enemyDownBanner.classList.add('active');

  setTimeout(() => {
    dom.enemyDownBanner.classList.remove('active');
    state.stage++;
    state.phase = 'playing';
    spawnEnemy();
    generateQuestion();
    startTimer();
    dom.answerInput.value = '';
    dom.answerInput.focus();
  }, 1500);
}

function onGameOver() {
  stopTimer();
  state.phase = 'gameover';
  updateUI();

  dom.overlayTitle.textContent = 'GAME OVER';
  dom.overlayBody.innerHTML =
    `到達ステージ：<strong style="color:#FFD700">${state.stage}</strong><br>` +
    `最大コンボ　：<strong style="color:#FFD700">${state.maxStreak}</strong>`;
  dom.overlayBtn.textContent = 'もういちど！';
  dom.overlay.classList.remove('hidden');
}

/* ============================================================
   UI 更新
   ============================================================ */

function updateUI() {
  const heroRatio = state.heroHP / state.heroMaxHP;
  dom.heroHPBar.style.width = (heroRatio * 100) + '%';
  dom.heroHPText.textContent = `${state.heroHP}/${state.heroMaxHP}`;
  dom.heroHPBar.style.background =
    heroRatio > 0.5  ? '#4CAF50' :
    heroRatio > 0.25 ? '#FF9800' : '#F44336';

  const enemyRatio = state.enemyHP / state.enemyMaxHP;
  dom.enemyHPBar.style.width = (enemyRatio * 100) + '%';
  dom.enemyHPText.textContent = `${state.enemyHP}/${state.enemyMaxHP}`;

  dom.stageDisplay.textContent  = state.stage;
  dom.streakDisplay.textContent = state.streak;
}

function showDamageNumber(targetEl, amount, isHero) {
  const layerRect  = dom.damageLayer.getBoundingClientRect();
  const targetRect = targetEl.getBoundingClientRect();

  const el = document.createElement('div');
  el.className   = `damage-number ${isHero ? 'damage-hero' : 'damage-enemy'}`;
  el.textContent = `-${amount}`;

  const x = targetRect.left - layerRect.left + targetRect.width  / 2;
  const y = targetRect.top  - layerRect.top  + targetRect.height / 4;

  el.style.left = x + 'px';
  el.style.top  = y + 'px';

  dom.damageLayer.appendChild(el);
  setTimeout(() => el.remove(), 950);
}

/* ============================================================
   イベントリスナー
   ============================================================ */

dom.answerInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    e.preventDefault();
    submitAnswer();
  }
});

document.getElementById('submit-btn').addEventListener('click', () => {
  submitAnswer();
});

dom.overlayBtn.addEventListener('click', () => {
  startGame();
});

/* ============================================================
   エントリーポイント
   ============================================================ */
(function init() {
  dom.overlayTitle.textContent = 'Sotaro craft 99';
  dom.overlayBody.innerHTML =
    '九九バトルゲーム！<br>答えを素早く入力して<br>モンスターを倒せ！';
  dom.overlayBtn.textContent = 'スタート！';
  dom.overlay.classList.remove('hidden');
})();
