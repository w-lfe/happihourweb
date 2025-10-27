(() => {
  const SUPABASE_URL = "https://tnkffpdarwvyrgtcmimb.supabase.co";
  const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InRua2ZmcGRhcnd2eXJndGNtaW1iIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTgwNzc5NDEsImV4cCI6MjA3MzY1Mzk0MX0.Db1supuxxEEngxI0MX3IImRAS9W8ColwZDO7j0CWeLA";
  const PROJECT_REF = "tnkffpdarwvyrgtcmimb";
  const REMEMBER_KEY = "hh-auth-remember";
  const STORAGE_KEY = `sb-${PROJECT_REF}-auth-token`;
  const GAME_ID = 'pong';

  const canvas = document.getElementById('pong-canvas');
  if (!canvas || !canvas.getContext) {
    console.warn('[pong] canvas unavailable');
    return;
  }
  if (!window.supabase) {
    console.warn('[pong] Supabase library missing');
    return;
  }

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    console.warn('[pong] canvas context unavailable');
    return;
  }

  const startBtn = document.getElementById('pong-start');
  const resetBtn = document.getElementById('pong-reset');
  const exitBtn = document.getElementById('pong-exit');
  const playerScoreEl = document.getElementById('pong-player-score');
  const opponentScoreEl = document.getElementById('pong-opponent-score');
  const playerLabelEl = document.getElementById('pong-player-label');
  const opponentLabelEl = document.getElementById('pong-opponent-label');
  const connectionEl = document.getElementById('pong-connection');
  const statusEl = document.getElementById('pong-status');
  const scoreboardEl = document.querySelector('.pong-scoreboard');

  const WIDTH = canvas.width;
  const HEIGHT = canvas.height;
  const PADDLE_WIDTH = 14;
  const PADDLE_HEIGHT = 72;
  const BALL_RADIUS = 12;
  const MAX_SCORE = 7;
  const BASE_BALL_SPEED = 320;
  const BALL_SPEED_LIMIT = 620;
  const EDGE_MARGIN = 12;
  const BROADCAST_INTERVAL = 50;

  const params = new URLSearchParams(window.location.search);
  const rawMatchId = params.get('match');
  const matchId = rawMatchId ? rawMatchId.trim() : '';
  const roleParam = (params.get('role') || params.get('as') || '').toLowerCase();
  const isHost = roleParam === 'host';
  const expiresParam = params.get('expires');
  const inviteExpiresAtNumeric = expiresParam ? Number(expiresParam) : NaN;
  const inviteExpiryMs = Number.isFinite(inviteExpiresAtNumeric) && inviteExpiresAtNumeric > 0
    ? inviteExpiresAtNumeric
    : (expiresParam ? Date.parse(expiresParam) : null);

  const hostPaddle = { x: 30, y: (HEIGHT - PADDLE_HEIGHT) / 2, width: PADDLE_WIDTH, height: PADDLE_HEIGHT, speed: 380 };
  const guestPaddle = { x: WIDTH - 30 - PADDLE_WIDTH, y: (HEIGHT - PADDLE_HEIGHT) / 2, width: PADDLE_WIDTH, height: PADDLE_HEIGHT, speed: 380 };
  const ball = { x: WIDTH / 2, y: HEIGHT / 2, vx: 0, vy: 0 };

  let score = { host: 0, guest: 0 };
  let statusMessage = 'Press Start to play.';
  let connectionMessage = matchId ? 'Connecting...' : 'Challenge a friend from your Friends list to start a match.';
  let currentBallSpeed = BASE_BALL_SPEED;
  let gameState = 'idle';
  let lastPointBy = null;
  let winner = null;

  let currentUser = null;
  let currentUserName = '';
  let channel = null;
  let channelJoined = false;
  let opponentConnected = false;
  let hostName = isHost ? 'You' : 'Host';
  let guestName = isHost ? 'Opponent' : 'You';
  let hostAuthId = null;
  let guestAuthId = null;
  let matchRecorded = false;
  let lastBroadcastTimestamp = 0;
  let lastPointerSend = 0;
  let inviteExpired = false;
  let inviteCountdownInterval = null;
  const displayNameCache = new Map();

  function stopInviteCountdown() {
    if (inviteCountdownInterval) {
      clearInterval(inviteCountdownInterval);
      inviteCountdownInterval = null;
    }
  }

  function formatInviteRemaining(ms) {
    const totalSeconds = Math.max(0, Math.floor(ms / 1000));
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    if (minutes > 0) {
      return `${minutes}m ${seconds.toString().padStart(2, '0')}s`;
    }
    return `${seconds}s`;
  }

  function handleInviteExpired(broadcast = false) {
    if (inviteExpired) return;
    inviteExpired = true;
    stopInviteCountdown();
    clearCountdown();
    stopLoop();
    gameState = 'expired';
    setStatus('Invite expired.');
    setConnection('This match invite expired. Send a new challenge to play again.');
    disableControls(true);
    updateControls();
    if (broadcast && channel) {
      channel.send({
        type: 'broadcast',
        event: 'state',
        payload: {
          match_id: matchId,
          gameState: 'expired',
          statusMessage: 'Invite expired.',
          connectionMessage: 'This match invite expired before it was accepted.'
        },
      }).catch(() => {});
    }
  }

  function startInviteCountdown() {
    if (!inviteExpiryMs || inviteExpired) return;
    const tick = () => {
      if (inviteExpired) return;
      const remaining = inviteExpiryMs - Date.now();
      if (remaining <= 0) {
        handleInviteExpired(isHost);
        return;
      }
      if (gameState === 'running' || gameState === 'ended') return;
      const label = formatInviteRemaining(remaining);
      const base = isHost
        ? (opponentConnected
          ? `${guestName || 'Your friend'} is connected. Invite expires in ${label}.`
          : `Waiting for your friend to join. Invite expires in ${label}.`)
        : (opponentConnected
          ? `Connected with ${hostName || 'Host'}. Invite expires in ${label}.`
          : `Waiting for host. Invite expires in ${label}.`);
      setConnection(base);
    };
    tick();
    stopInviteCountdown();
    inviteCountdownInterval = window.setInterval(tick, 1000);
  }

  let pointerActive = false;
  let pointerId = null;

  let localMoveUp = false;
  let localMoveDown = false;
  let localPointerTarget = null;

  let remoteMoveUp = false;
  let remoteMoveDown = false;
  let remotePointerTarget = null;

  let animationId = null;
  let betweenTimer = null;
  let lastFrameTime = performance.now();

  if (!matchId) {
    setConnection(connectionMessage);
    disableControls(true);
    draw();
    return;
  }

  if (inviteExpiryMs && inviteExpiryMs <= Date.now()) {
    inviteExpired = true;
    gameState = 'expired';
    setStatus('Invite expired.');
    setConnection('This match invite expired. Send a new challenge to play again.');
    disableControls(true);
    draw();
    return;
  }

  const client = createClient();
  if (!client) {
    setConnection('Unable to reach the game service right now.');
    disableControls(true);
    draw();
    return;
  }

  attachEventListeners();
  bootstrap();

  function cleanText(value) {
    if (typeof value === 'string') return value.trim();
    if (value === null || value === undefined) return '';
    return String(value).trim();
  }

  function resolveUserName(user) {
    if (!user) return 'Player';
    const meta = user.user_metadata || {};
    const full = cleanText(meta.full_name);
    if (full) return full;
    const first = cleanText(meta.first_name);
    const last = cleanText(meta.last_name);
    if (first || last) return `${first} ${last}`.trim();
    const email = cleanText(user.email);
    if (email) return email.split('@')[0];
    return 'Player';
  }

  function displayNameFromProfile(profile, fallback = 'Player') {
    if (!profile) return fallback;
    const parts = [cleanText(profile.first_name), cleanText(profile.last_name)].filter(Boolean);
    if (parts.length) return parts.join(' ').trim();
    const username = cleanText(profile.username);
    if (username) return username.startsWith('@') ? username : `@${username}`;
    return fallback;
  }

  async function resolveProfileDisplayName(authId, fallback = 'Player') {
    const key = cleanText(authId);
    if (!key) return fallback;
    if (displayNameCache.has(key)) {
      return displayNameCache.get(key);
    }
    try {
      const { data, error } = await client
        .from('users')
        .select('first_name,last_name,username')
        .eq('auth_id', key)
        .maybeSingle();
      if (error) {
        console.warn('[pong] failed to resolve display name', error);
        displayNameCache.set(key, fallback);
        return fallback;
      }
      const resolved = displayNameFromProfile(data, fallback);
      displayNameCache.set(key, resolved);
      return resolved;
    } catch (err) {
      console.warn('[pong] unexpected error resolving display name', err);
      displayNameCache.set(key, fallback);
      return fallback;
    }
  }

  function getRememberPreference() {
    try {
      return localStorage.getItem(REMEMBER_KEY) !== 'false';
    } catch (_) {
      return true;
    }
  }

  function createClient() {
    const remember = getRememberPreference();
    let storage = window.sessionStorage;
    try {
      storage = remember ? window.localStorage : window.sessionStorage;
    } catch (_) {
      storage = window.sessionStorage;
    }
    return window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        storage,
        storageKey: STORAGE_KEY,
      },
    });
  }

  async function bootstrap() {
    try {
      const { data: { session }, error } = await client.auth.getSession();
      if (error) throw error;
      if (!session?.user) {
        const next = encodeURIComponent(window.location.pathname + window.location.search);
        window.location.href = `auth.html?next=${next}`;
        return;
      }
      currentUser = session.user;
      currentUserName = resolveUserName(currentUser);
      if (isHost) {
        hostAuthId = currentUser.id;
        hostName = await resolveProfileDisplayName(hostAuthId, currentUserName || 'You');
      } else {
        guestAuthId = currentUser.id;
        guestName = await resolveProfileDisplayName(guestAuthId, currentUserName || 'You');
      }
      refreshLabels();
      refreshScoreUI();
      await setupRealtime();
      startInviteCountdown();
    } catch (error) {
      console.error('[pong] bootstrap failed', error);
      setConnection('We could not start the match. Refresh and try again.');
      disableControls(true);
    }
  }

  async function setupRealtime() {
    channel = client.channel(`pong-match-${matchId}`, {
      config: {
        presence: { key: currentUser.id },
        broadcast: { ack: false },
      },
    });

    channel
      .on('presence', { event: 'sync' }, handlePresenceSync)
      .on('presence', { event: 'join' }, handlePresenceSync)
      .on('presence', { event: 'leave' }, handlePresenceSync)
      .on('broadcast', { event: 'input' }, ({ payload }) => {
        if (isHost) handleRemoteInput(payload);
      })
      .on('broadcast', { event: 'state' }, ({ payload }) => {
        if (!isHost) handleStateMessage(payload);
      });

    const { error } = await channel.subscribe(async (status) => {
      if (status === 'SUBSCRIBED') {
        channelJoined = true;
        await channel.track({
          role: isHost ? 'host' : 'guest',
          name: currentUserName,
          match_id: matchId,
          auth_id: currentUser.id,
        });
        handlePresenceSync();
        if (isHost) {
          setConnection('Waiting for your friend to join the match...');
          setStatus('Press Start to play.');
          updateControls();
          broadcastState(true);
        } else {
          setConnection('Waiting for host to start the match.');
          setStatus('Waiting for host to start the match.');
          updateControls();
        }
      }
    });

    if (error) {
      console.error('[pong] channel subscribe failed', error);
      setConnection('Could not join the match. Please refresh.');
      disableControls(true);
      return;
    }

    window.addEventListener('beforeunload', () => {
      try {
        channel?.unsubscribe();
      } catch (_) {
        /* noop */
      }
    });
  }

  function handlePresenceSync() {
    if (!channel) return;
    const state = channel.presenceState();
    let hostMeta = null;
    let guestMeta = null;
    Object.values(state).forEach((entries) => {
      entries.forEach((entry) => {
        if (entry.match_id !== matchId) return;
        if (entry.role === 'host') hostMeta = entry;
        if (entry.role === 'guest') guestMeta = entry;
      });
    });

    if (inviteExpired) {
      setConnection('This match invite expired. Send a new challenge to play again.');
      updateControls();
      return;
    }

    if (hostMeta) {
      hostName = cleanText(hostMeta.name) || hostName;
      hostAuthId = cleanText(hostMeta.auth_id) || hostAuthId;
      if (hostAuthId) {
        resolveProfileDisplayName(hostAuthId, hostName || 'Host').then((resolved) => {
          if (resolved && resolved !== hostName) {
            hostName = resolved;
            refreshLabels();
            refreshScoreUI();
          }
        });
      }
    }
    if (guestMeta) {
      guestName = cleanText(guestMeta.name) || guestName;
      guestAuthId = cleanText(guestMeta.auth_id) || guestAuthId;
      if (guestAuthId) {
        resolveProfileDisplayName(guestAuthId, guestName || 'Guest').then((resolved) => {
          if (resolved && resolved !== guestName) {
            guestName = resolved;
            refreshLabels();
            refreshScoreUI();
          }
        });
      }
    }
    refreshLabels();
    refreshScoreUI();

    const wasConnected = opponentConnected;
    opponentConnected = Boolean(hostMeta) && Boolean(guestMeta);
    if (opponentConnected) {
      stopInviteCountdown();
    } else if (!inviteExpired) {
      startInviteCountdown();
    }

    if (isHost) {
      if (opponentConnected) {
        setConnection(`${guestName || 'Opponent'} is connected! Press Start when you're ready.`);
        updateControls();
        broadcastState(true);
      } else {
        setConnection('Waiting for your friend to join the match...');
        if (wasConnected) broadcastState(true);
        updateControls();
      }
    } else {
      if (hostMeta) {
        setConnection(`${hostName || 'Host'} is online. Waiting for them to start the match.`);
      } else {
        setConnection('Waiting for host to join the match...');
      }
      updateControls();
    }
  }

  function setStatus(message) {
    statusMessage = message;
    if (statusEl) statusEl.textContent = message;
    refreshAria();
  }

  function setConnection(message) {
    connectionMessage = message;
    if (connectionEl) connectionEl.textContent = message;
    refreshAria();
  }

  function refreshScoreUI() {
    const playerScore = isHost ? score.host : score.guest;
    const opponentScore = isHost ? score.guest : score.host;
    if (playerScoreEl) playerScoreEl.textContent = String(playerScore);
    if (opponentScoreEl) opponentScoreEl.textContent = String(opponentScore);
    refreshAria();
  }

  function refreshLabels() {
    const hostLabel = hostName || 'Host';
    const guestLabel = guestName || 'Guest';
    if (playerLabelEl) playerLabelEl.textContent = isHost ? hostLabel : guestLabel;
    if (opponentLabelEl) opponentLabelEl.textContent = isHost ? guestLabel : hostLabel;
  }

  function refreshAria() {
    if (!scoreboardEl) return;
    const yourName = isHost ? (hostName || 'Host') : (guestName || 'Guest');
    const oppName = isHost ? (guestName || 'Guest') : (hostName || 'Host');
    const yourScore = isHost ? score.host : score.guest;
    const oppScore = isHost ? score.guest : score.host;
    const label = `Score: ${yourName} ${yourScore}, ${oppName} ${oppScore}. ${connectionMessage} ${statusMessage}`;
    scoreboardEl.setAttribute('aria-label', label);
  }

  function disableControls(all = false) {
    if (startBtn) {
      startBtn.disabled = true;
      startBtn.textContent = all ? 'Unavailable' : startBtn.textContent || 'Start';
    }
    if (resetBtn) resetBtn.disabled = true;
    if (exitBtn) exitBtn.disabled = false;
  }

  function updateControls() {
    if (startBtn) {
      if (inviteExpired) {
        startBtn.disabled = true;
        startBtn.textContent = 'Expired';
      } else if (!isHost) {
        startBtn.disabled = true;
        startBtn.textContent = opponentConnected ? 'Waiting for host...' : 'Waiting...';
      } else if (!opponentConnected) {
        startBtn.disabled = true;
        startBtn.textContent = 'Waiting...';
      } else if (gameState === 'running') {
        startBtn.disabled = true;
        startBtn.textContent = 'Playing...';
      } else if (gameState === 'paused') {
        startBtn.disabled = false;
        startBtn.textContent = 'Resume';
      } else if (gameState === 'countdown') {
        startBtn.disabled = true;
        startBtn.textContent = 'Get ready...';
      } else if (gameState === 'ended') {
        startBtn.disabled = false;
        startBtn.textContent = 'Rematch';
      } else {
        startBtn.disabled = false;
        startBtn.textContent = 'Start';
      }
    }
    
    if (exitBtn) {
      exitBtn.disabled = false;
      exitBtn.textContent = (gameState === 'running' || gameState === 'countdown') ? 'Exit Match' : 'Exit';
    }
  }

  function clampPaddle(paddle) {
    if (paddle.y < EDGE_MARGIN) paddle.y = EDGE_MARGIN;
    if (paddle.y + paddle.height > HEIGHT - EDGE_MARGIN) {
      paddle.y = HEIGHT - EDGE_MARGIN - paddle.height;
    }
  }

  function movePaddleToward(paddle, targetCenter, delta) {
    const center = paddle.y + paddle.height / 2;
    const diff = targetCenter - center;
    if (Math.abs(diff) < 0.5) return;
    const maxStep = paddle.speed * delta;
    if (Math.abs(diff) <= maxStep) {
      paddle.y += diff;
    } else {
      paddle.y += Math.sign(diff) * maxStep;
    }
    clampPaddle(paddle);
  }

  function resetPositions(direction = Math.random() > 0.5 ? 1 : -1, launch = false) {
    hostPaddle.y = (HEIGHT - hostPaddle.height) / 2;
    guestPaddle.y = (HEIGHT - guestPaddle.height) / 2;
    ball.x = WIDTH / 2;
    ball.y = HEIGHT / 2;
    ball.vx = 0;
    ball.vy = 0;
    currentBallSpeed = BASE_BALL_SPEED;
    if (launch) launchBall(direction);
  }

  function launchBall(direction) {
    currentBallSpeed = BASE_BALL_SPEED;
    const angle = (Math.random() * Math.PI) / 3 - Math.PI / 6;
    ball.vx = Math.cos(angle) * currentBallSpeed * direction;
    ball.vy = Math.sin(angle) * currentBallSpeed;
  }

  function clearCountdown() {
    if (betweenTimer) {
      window.clearTimeout(betweenTimer);
      betweenTimer = null;
    }
  }

  function stopLoop() {
    if (animationId) {
      cancelAnimationFrame(animationId);
      animationId = null;
    }
  }

  function transitionTo(nextState) {
    if (!isHost) return;
    if (nextState !== 'running') stopLoop();
    gameState = nextState;
    updateControls();
    if (gameState === 'running') {
      stopInviteCountdown();
      lastFrameTime = performance.now();
      animationId = requestAnimationFrame(loop);
    } else {
      draw();
    }
    broadcastState(true);
  }

  function startGame() {
    if (!isHost || !channelJoined) return;
    if (inviteExpired) {
      setStatus('Invite expired.');
      setConnection('This match invite expired. Send a new challenge to play again.');
      return;
    }
    if (!opponentConnected) {
      setStatus('Still waiting for your friend to connect.');
      broadcastState(true);
      return;
    }
    if (gameState === 'running' || gameState === 'countdown') return;
    clearCountdown();
    if (gameState === 'paused') {
      setStatus('Back in action.');
      transitionTo('running');
      return;
    }
    matchRecorded = false;
    score.host = 0;
    score.guest = 0;
    winner = null;
    lastPointBy = null;
    refreshScoreUI();
    resetPositions(Math.random() > 0.5 ? 1 : -1, false);
    setStatus('Get ready!');
    transitionTo('countdown');
    betweenTimer = window.setTimeout(() => {
      setStatus('Volley!');
      resetPositions(lastPointBy === 'host' ? -1 : 1, true);
      transitionTo('running');
    }, 1000);
  }

  function pauseGame(reason = 'Paused.') {
    if (!isHost || gameState !== 'running') return;
    setStatus(reason);
    transitionTo('paused');
  }

  function resetGame() {
    if (!isHost) return;
    clearCountdown();
    stopLoop();
    matchRecorded = false;
    score.host = 0;
    score.guest = 0;
    winner = null;
    lastPointBy = null;
    refreshScoreUI();
    resetPositions();
    setStatus('Match reset. Press Start to play.');
    gameState = 'idle';
    updateControls();
    broadcastState(true);
    draw();
  }

  function handlePoint(who) {
    score[who] += 1;
    refreshScoreUI();
    lastPointBy = who;
    resetPositions(who === 'host' ? -1 : 1, false);
    if (score[who] >= MAX_SCORE) {
      winner = who;
      const name = who === 'host' ? (hostName || 'Host') : (guestName || 'Guest');
      setStatus(`${name} wins the round!`);
      gameState = 'ended';
      recordMatchResult(who);
      updateControls();
      broadcastState(true);
      draw();
      return;
    }
    const scorer = who === 'host' ? (hostName || 'Host') : (guestName || 'Guest');
    setStatus(`${scorer} scored!`);
    transitionTo('countdown');
    clearCountdown();
    betweenTimer = window.setTimeout(() => {
      setStatus('Volley!');
      resetPositions(who === 'host' ? -1 : 1, true);
      transitionTo('running');
    }, 950);
  }

  function updateHostGame(delta) {
    if (localPointerTarget !== null) {
      movePaddleToward(hostPaddle, localPointerTarget, delta);
    } else if (localMoveUp !== localMoveDown) {
      hostPaddle.y += (localMoveUp ? -1 : 1) * hostPaddle.speed * delta;
      clampPaddle(hostPaddle);
    }

    if (remotePointerTarget !== null) {
      movePaddleToward(guestPaddle, remotePointerTarget, delta);
    } else if (remoteMoveUp !== remoteMoveDown) {
      guestPaddle.y += (remoteMoveUp ? -1 : 1) * guestPaddle.speed * delta;
      clampPaddle(guestPaddle);
    }

    ball.x += ball.vx * delta;
    ball.y += ball.vy * delta;

    if (ball.y - BALL_RADIUS <= EDGE_MARGIN) {
      ball.y = EDGE_MARGIN + BALL_RADIUS;
      ball.vy *= -1;
    } else if (ball.y + BALL_RADIUS >= HEIGHT - EDGE_MARGIN) {
      ball.y = HEIGHT - EDGE_MARGIN - BALL_RADIUS;
      ball.vy *= -1;
    }

    if (ball.x < -BALL_RADIUS * 2) {
      handlePoint('guest');
      return;
    }
    if (ball.x > WIDTH + BALL_RADIUS * 2) {
      handlePoint('host');
      return;
    }

    bounceOffPaddle(hostPaddle, true);
    bounceOffPaddle(guestPaddle, false);
  }

  function bounceOffPaddle(paddle, isHostSide) {
    const paddleLeft = paddle.x;
    const paddleRight = paddle.x + paddle.width;
    const overlapsHorizontally = isHostSide
      ? !(ball.x - BALL_RADIUS > paddleRight || ball.x < paddleLeft)
      : !(ball.x + BALL_RADIUS < paddleLeft || ball.x > paddleRight);
    if (!overlapsHorizontally) return;

    const overlapsVertically = !(ball.y + BALL_RADIUS < paddle.y || ball.y - BALL_RADIUS > paddle.y + paddle.height);
    if (!overlapsVertically) return;

    if (isHostSide) {
      ball.x = paddleRight + BALL_RADIUS;
    } else {
      ball.x = paddleLeft - BALL_RADIUS;
    }
    const intersect = (ball.y - (paddle.y + paddle.height / 2)) / (paddle.height / 2);
    const clamped = Math.max(-1, Math.min(1, intersect));
    const angle = clamped * (Math.PI / 3);
    const direction = isHostSide ? 1 : -1;
    const currentVelocity = Math.min(Math.hypot(ball.vx, ball.vy) * 1.05 + 12, BALL_SPEED_LIMIT);
    currentBallSpeed = currentVelocity;
    ball.vx = Math.cos(angle) * currentVelocity * direction;
    ball.vy = Math.sin(angle) * currentVelocity;
  }

  function loop(timestamp) {
    if (gameState !== 'running') {
      animationId = null;
      return;
    }
    const delta = Math.min((timestamp - lastFrameTime) / 1000, 0.02);
    lastFrameTime = timestamp;
    updateHostGame(delta);
    draw();
    broadcastState();
    if (gameState === 'running') {
      animationId = requestAnimationFrame(loop);
    }
  }

  function broadcastState(force = false) {
    if (!isHost || !channelJoined) return;
    const now = performance.now();
    if (!force && now - lastBroadcastTimestamp < BROADCAST_INTERVAL) return;
    lastBroadcastTimestamp = now;
    channel.send({
      type: 'broadcast',
      event: 'state',
      payload: {
        match_id: matchId,
        timestamp: Date.now(),
        ball: { x: ball.x, y: ball.y, vx: ball.vx, vy: ball.vy },
        host: { y: hostPaddle.y },
        guest: { y: guestPaddle.y },
        score: { host: score.host, guest: score.guest },
        statusMessage,
        connectionMessage,
        gameState,
        hostName,
        guestName,
      },
    }).catch((err) => {
      console.warn('[pong] broadcast failed', err);
    });
  }

  function handleRemoteInput(message) {
    if (!message || message.match_id !== matchId) return;
    if (message.gameState === 'expired') {
      handleInviteExpired(false);
      return;
    }
    if (message.sender_id && message.sender_id === currentUser?.id) return;
    if (message.kind === 'keyboard') {
      remoteMoveUp = Boolean(message.move_up);
      remoteMoveDown = Boolean(message.move_down);
      if (remoteMoveUp || remoteMoveDown) remotePointerTarget = null;
    } else if (message.kind === 'pointer') {
      if (typeof message.pointer_ratio === 'number') {
        const ratio = Math.max(0, Math.min(1, message.pointer_ratio));
        remotePointerTarget = EDGE_MARGIN + (HEIGHT - EDGE_MARGIN * 2) * ratio;
      } else {
        remotePointerTarget = null;
      }
    }
  }

  function handleStateMessage(message) {
    if (!message || message.match_id !== matchId) return;
    if (typeof message.host?.y === 'number') hostPaddle.y = message.host.y;
    if (typeof message.guest?.y === 'number') guestPaddle.y = message.guest.y;
    if (message.ball) {
      if (typeof message.ball.x === 'number') ball.x = message.ball.x;
      if (typeof message.ball.y === 'number') ball.y = message.ball.y;
      if (typeof message.ball.vx === 'number') ball.vx = message.ball.vx;
      if (typeof message.ball.vy === 'number') ball.vy = message.ball.vy;
    }
    if (message.score) {
      if (typeof message.score.host === 'number') score.host = message.score.host;
      if (typeof message.score.guest === 'number') score.guest = message.score.guest;
      refreshScoreUI();
    }
    if (typeof message.hostName === 'string') hostName = message.hostName || hostName;
    if (typeof message.guestName === 'string') guestName = message.guestName || guestName;
    refreshLabels();
    if (typeof message.statusMessage === 'string') {
      statusMessage = message.statusMessage;
      if (statusEl) statusEl.textContent = statusMessage;
    }
    if (typeof message.connectionMessage === 'string') {
      connectionMessage = message.connectionMessage;
      if (connectionEl) connectionEl.textContent = connectionMessage;
    }
    if (typeof message.gameState === 'string') gameState = message.gameState;
    updateControls();
    draw();
  }

  function recordMatchResult(winnerKey) {
    if (!isHost || matchRecorded) return;
    if (!hostAuthId || !guestAuthId) {
      console.warn('[pong] unable to record match result, missing participant ids');
      return;
    }
    matchRecorded = true;
    const winnerAuth = winnerKey === 'host' ? hostAuthId : guestAuthId;
    const loserAuth = winnerKey === 'host' ? guestAuthId : hostAuthId;

    Promise.all([
      resolveProfileDisplayName(hostAuthId, hostName || 'Host'),
      resolveProfileDisplayName(guestAuthId, guestName || 'Guest'),
      resolveProfileDisplayName(winnerAuth, winnerKey === 'host' ? hostName || 'Host' : guestName || 'Guest'),
      resolveProfileDisplayName(loserAuth, winnerKey === 'host' ? guestName || 'Guest' : hostName || 'Host')
    ]).then(([finalHostName, finalGuestName, winnerDisplay, loserDisplay]) => {
      hostName = finalHostName;
      guestName = finalGuestName;
      refreshLabels();
      refreshScoreUI();
      broadcastState(true);
      client
        .from('game_matches')
        .insert([{
          match_id: matchId,
          game: GAME_ID,
          host_auth_id: hostAuthId,
          guest_auth_id: guestAuthId,
          winner_auth_id: winnerAuth,
          loser_auth_id: loserAuth,
          host_name: finalHostName,
          guest_name: finalGuestName,
          winner_name: winnerDisplay,
          loser_name: loserDisplay,
          host_score: score.host,
          guest_score: score.guest
        }])
        .then(({ error }) => {
          if (error) console.warn('[pong] failed to record match result', error);
        });
    });
  }
  function sendInput(payload) {
    if (!channelJoined || !channel) return;
    const message = {
      match_id: matchId,
      sender_id: currentUser?.id,
      ...payload,
    };
    channel.send({ type: 'broadcast', event: 'input', payload: message }).catch(() => {
      /* ignore */
    });
  }

  function sendPointer(ratio) {
    const now = Date.now();
    if (now - lastPointerSend < 40) return;
    lastPointerSend = now;
    sendInput({ kind: 'pointer', pointer_ratio: typeof ratio === 'number' ? ratio : null });
  }

  function handleKey(down, key) {
    const isUp = key === 'ArrowUp' || key === 'w' || key === 'W';
    const isDown = key === 'ArrowDown' || key === 's' || key === 'S';
    if (!isUp && !isDown) return false;
    if (isHost) {
      if (isUp) localMoveUp = down;
      if (isDown) localMoveDown = down;
    } else {
      if (isUp) localMoveUp = down;
      if (isDown) localMoveDown = down;
      sendInput({ kind: 'keyboard', move_up: localMoveUp, move_down: localMoveDown });
    }
    return true;
  }

  function applyPointerEvent(event, isActive) {
    const rect = canvas.getBoundingClientRect();
    const offsetY = event.clientY - rect.top;
    const ratio = Math.max(0, Math.min(1, offsetY / rect.height));
    const targetCenter = EDGE_MARGIN + (HEIGHT - EDGE_MARGIN * 2) * ratio;
    if (isHost) {
      localPointerTarget = targetCenter;
      movePaddleToward(hostPaddle, targetCenter, 0);
    } else {
      localPointerTarget = targetCenter;
      movePaddleToward(guestPaddle, targetCenter, 0);
      sendPointer(ratio);
    }
    if (!isActive && !isHost) {
      sendPointer(null);
    }
    draw();
  }

  function pointerDown(event) {
    pointerActive = true;
    pointerId = event.pointerId;
    canvas.setPointerCapture(pointerId);
    applyPointerEvent(event, true);
    event.preventDefault();
  }

  function pointerMove(event) {
    if (!pointerActive || event.pointerId !== pointerId) return;
    applyPointerEvent(event, true);
    event.preventDefault();
  }

  function pointerEnd(event) {
    if (pointerActive && event.pointerId === pointerId) {
      pointerActive = false;
      try {
        canvas.releasePointerCapture(pointerId);
      } catch (_) {
        /* noop */
      }
      pointerId = null;
      const isLocalHost = isHost;
      localPointerTarget = null;
      applyPointerEvent(event, false);
      if (!isLocalHost) {
        sendPointer(null);
      }
      event.preventDefault();
    }
  }

  function attachEventListeners() {
    window.addEventListener('keydown', (event) => {
      if (handleKey(true, event.key)) {
        event.preventDefault();
      } else if (event.key === ' ') {
        event.preventDefault();
        if (isHost) {
          if (gameState === 'running') {
            pauseGame('Paused.');
          } else {
            startGame();
          }
        }
      }
    });

    window.addEventListener('keyup', (event) => {
      if (handleKey(false, event.key)) event.preventDefault();
    });

    canvas.addEventListener('pointerdown', pointerDown);
    canvas.addEventListener('pointermove', pointerMove);
    canvas.addEventListener('pointerup', pointerEnd);
    canvas.addEventListener('pointerleave', pointerEnd);
    canvas.addEventListener('pointercancel', pointerEnd);

    if (startBtn) {
      startBtn.addEventListener('click', () => {
        if (isHost) startGame();
      });
    }

    if (resetBtn) {
      resetBtn.addEventListener('click', () => {
        if (isHost) resetGame();
      });
    }

    if (exitBtn) {
      exitBtn.addEventListener('click', () => {
        window.location.href = 'happi-hour.html';
      });
    }

    document.addEventListener('visibilitychange', () => {
      if (isHost && document.hidden && gameState === 'running') {
        pauseGame('Paused while you were away.');
      }
    });
    window.addEventListener('blur', () => {
      if (isHost && gameState === 'running') {
        pauseGame('Paused while you were away.');
      }
    });
  }

  function draw() {
    ctx.clearRect(0, 0, WIDTH, HEIGHT);
    const gradient = ctx.createLinearGradient(0, 0, WIDTH, HEIGHT);
    gradient.addColorStop(0, 'rgba(36,18,9,0.95)');
    gradient.addColorStop(1, 'rgba(12,6,3,0.95)');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);

    ctx.strokeStyle = 'rgba(255,249,237,0.14)';
    ctx.lineWidth = 2;
    ctx.setLineDash([10, 16]);
    ctx.beginPath();
    ctx.moveTo(WIDTH / 2, EDGE_MARGIN);
    ctx.lineTo(WIDTH / 2, HEIGHT - EDGE_MARGIN);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = 'rgba(255,249,237,0.92)';
    ctx.fillRect(hostPaddle.x, hostPaddle.y, hostPaddle.width, hostPaddle.height);
    ctx.fillRect(guestPaddle.x, guestPaddle.y, guestPaddle.width, guestPaddle.height);

    ctx.beginPath();
    ctx.fillStyle = '#f7c440';
    ctx.arc(ball.x, ball.y, BALL_RADIUS, 0, Math.PI * 2);
    ctx.fill();
  }

  draw();
})();

















