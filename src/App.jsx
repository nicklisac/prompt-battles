import { useState, useEffect, useCallback, useRef } from 'react';
import { joinRoomChannel, generateRoomCode, generatePlayerId, generatePlayerName } from './supabase';
import { useLLM } from './hooks/useLLM';
import { getModeForRound } from './utils/modes';
import { generateChallenge } from './utils/promptGenerator';
import { tallyVotes, findTie, generateTiebreakerPrompt, parseTiebreakerResponse } from './utils/scoring';
import { PROVIDERS, getProviderById } from './utils/providers';
import { useSavedConfigs } from './hooks/useSavedConfigs';

const PHASES = { LOBBY: 'lobby', TASK: 'task', PROMPTING: 'prompting', PROCESSING: 'processing', RESULTS: 'results', VOTING: 'voting', SCORES: 'scores', FINISHED: 'finished' };

// Extract room code from URL path (e.g., /ABC123 or /join/ABC123)
function roomCodeFromUrl() {
  const segments = window.location.pathname.split('/').filter(Boolean);
  for (const seg of segments) {
    if (/^[A-Z0-9]{6}$/i.test(seg)) return seg.toUpperCase();
  }
  return null;
}

export default function App() {
  const [screen, setScreen] = useState('home');
  const [roomCode, setRoomCode] = useState(() => roomCodeFromUrl() || '');
  const [endpoint, setEndpoint] = useState(() => localStorage.getItem('pb_endpoint') || 'http://localhost:1234/v1');
  const [apiKey, setApiKey] = useState(() => localStorage.getItem('pb_apikey') || '');
  const [modelName, setModelName] = useState(() => localStorage.getItem('pb_model') || '');
  const [enableThinking, setEnableThinking] = useState(() => localStorage.getItem('pb_thinking') !== 'false');
  const [maxCompletionTokens, setMaxCompletionTokens] = useState(() => Number(localStorage.getItem('pb_max_tokens')) || 4000);
  const [reasoningEffort, setReasoningEffort] = useState(() => localStorage.getItem('pb_reasoning_effort') || 'low');
  const [playerName, setPlayerName] = useState('');
  const [endpointVerified, setEndpointVerified] = useState(false);
  const [testingEndpoint, setTestingEndpoint] = useState(false);
  const [testError, setTestError] = useState('');

  const [selectedProvider, setSelectedProvider] = useState(null);
  const [showModelSearch, setShowModelSearch] = useState(false);
  const [availableModels, setAvailableModels] = useState([]);
  const [searchingModels, setSearchingModels] = useState(false);
  const { configs, saveConfig, deleteConfig, fetchModels } = useSavedConfigs();

  useEffect(() => { localStorage.setItem('pb_endpoint', endpoint); }, [endpoint]);
  useEffect(() => { localStorage.setItem('pb_apikey', apiKey); }, [apiKey]);
  useEffect(() => { localStorage.setItem('pb_model', modelName); }, [modelName]);
  useEffect(() => { localStorage.setItem('pb_thinking', enableThinking); }, [enableThinking]);
  useEffect(() => { localStorage.setItem('pb_max_tokens', maxCompletionTokens); }, [maxCompletionTokens]);
  useEffect(() => { localStorage.setItem('pb_reasoning_effort', reasoningEffort); }, [reasoningEffort]);

  // Auto-navigate to join screen if URL contains room code
  useEffect(() => {
    if (roomCodeFromUrl()) {
      setScreen('join');
    }
  }, []);
  
  const [room, setRoom] = useState(null);
  const [players, setPlayers] = useState([]);
  const [currentPlayer, setCurrentPlayer] = useState(null);
  const [phase, setPhase] = useState(PHASES.LOBBY);
  const [mode, setMode] = useState(null);
  const [challenge, setChallenge] = useState('');
  const [seedWords, setSeedWords] = useState([]);
  const [prompt, setPrompt] = useState('');
  const [timeLeft, setTimeLeft] = useState(60);
  const [results, setResults] = useState([]);
  const [votes, setVotes] = useState([]);
  const [scores, setScores] = useState([]);
  const [leaderboard, setLeaderboard] = useState([]);
  const [round, setRound] = useState(0);
  const [totalRounds] = useState(3);
  const [processingProgress, setProcessingProgress] = useState(0);
  const [processingStatus, setProcessingStatus] = useState('');
  const [showTask, setShowTask] = useState(false);
  const [promptSubmitted, setPromptSubmitted] = useState(false);
  const [generatingChallenge, setGeneratingChallenge] = useState(false);
  
  const channelRef = useRef(null);
  const processPromptsRef = useRef(null);
  const currentPlayerRef = useRef(currentPlayer);
  const applyMessageRef = useRef(null);
  const modeRef = useRef(mode);
  const processingRef = useRef(false);
  const broadcastRef = useRef(null);
  const roomRef = useRef(room);
  const playersRef = useRef(players);
  const { callLLM } = useLLM();

  useEffect(() => {
    currentPlayerRef.current = currentPlayer;
  }, [currentPlayer]);

  useEffect(() => {
    modeRef.current = mode;
  }, [mode]);

  useEffect(() => {
    roomRef.current = room;
  }, [room]);

  useEffect(() => {
    playersRef.current = players;
  }, [players]);
  
  // Store for round data
  const roundDataRef = useRef({ prompts: {}, results: {}, votes: [], gameScores: {}, processed: new Set() });
  
  const handleSubmitPromptRef = useRef(null);
  useEffect(() => {
    handleSubmitPromptRef.current = handleSubmitPrompt;
  });

  // Timer for prompting phase
  useEffect(() => {
    if (phase !== PHASES.PROMPTING) return;
    if (timeLeft <= 0) {
      if (handleSubmitPromptRef.current) handleSubmitPromptRef.current();
      if (currentPlayer?.isHost && processPromptsRef.current) processPromptsRef.current();
      return;
    }
    const timer = setInterval(() => setTimeLeft(p => p - 1), 1000);
    return () => clearInterval(timer);
  }, [phase, timeLeft, currentPlayer]);
  
  // Apply message state changes
  function applyMessage(message, cp) {
    const cur = cp || currentPlayerRef.current;
    switch (message.type) {
      case 'host:announce':
        setRoom({ code: message.roomCode, hostEndpoint: message.endpoint, hostModel: message.modelName, status: 'lobby' });
        if (!cur?.isHost) setPlayers(prev => [...prev, message.player]);
        break;
      case 'player:join':
        setPlayers(prev => prev.find(p => p.id === message.player.id) ? prev : [...prev, message.player]);
        // Host: send room info and player list back to the joining player
        if (cur?.isHost && message.senderId !== cur.id) {
          const r = roomRef.current;
          if (r && broadcastRef.current) {
            const currentPlayers = playersRef.current;
            const updatedPlayers = currentPlayers.find(p => p.id === message.player.id)
              ? currentPlayers
              : [...currentPlayers, message.player];
            broadcastRef.current({
              type: 'player:welcome',
              roomCode: r.code,
              endpoint: r.hostEndpoint,
              modelName: r.hostModel,
              players: updatedPlayers,
            });
          }
        }
        break;
      case 'player:welcome':
        setRoom({ code: message.roomCode, hostEndpoint: message.endpoint, hostModel: message.modelName, status: 'lobby' });
        if (!cur?.isHost) {
          setPlayers(message.players);
        }
        break;
      case 'player:leave':
        setPlayers(prev => prev.filter(p => p.id !== message.playerId));
        break;
      case 'game:start':
        processingRef.current = false;
        setPhase(PHASES.TASK);
        setMode(message.mode);
        setChallenge(message.challenge);
        setSeedWords(message.seedWords);
        setRound(message.round);
        setPrompt('');
        roundDataRef.current.prompts = {};
        roundDataRef.current.results = {};
        roundDataRef.current.votes = [];
        roundDataRef.current.processed = new Set();
        setTimeout(() => setShowTask(true), 500);
        break;
      case 'round:prompting':
        setPhase(PHASES.PROMPTING);
        setTimeLeft(60);
        setShowTask(false);
        setPromptSubmitted(false);
        setPrompt('');
        break;
      case 'prompt:submit':
        if (cur?.isHost) {
          roundDataRef.current.prompts[message.playerId] = message.prompt;
          const submittedCount = Object.keys(roundDataRef.current.prompts).length;
          if (submittedCount >= playersRef.current.length) {
            if (processPromptsRef.current) processPromptsRef.current();
          }
        }
        break;
      case 'round:processing':
        setPhase(PHASES.PROCESSING);
        setProcessingProgress(0);
        setProcessingStatus('');
        break;
      case 'processing:progress':
        setProcessingProgress(message.progress || 0);
        if (message.status || message.message) {
          setProcessingStatus(message.status || message.message);
        }
        break;
      case 'round:result':
        roundDataRef.current.results[message.playerId] = message;
        setResults(prev => {
          const existing = prev.findIndex(r => r.playerId === message.playerId);
          if (existing >= 0) { const u = [...prev]; u[existing] = message; return u; }
          return [...prev, message];
        });
        if (message.progress) {
          setProcessingProgress(message.progress);
        }
        break;
      case 'round:results-ready':
        setPhase(PHASES.RESULTS);
        break;
      case 'round:voting':
        setPhase(PHASES.VOTING);
        break;
      case 'vote:cast': {
        const existingRefIdx = roundDataRef.current.votes.findIndex(v => v.voterId === message.voterId);
        if (existingRefIdx >= 0) {
          roundDataRef.current.votes[existingRefIdx] = message;
        } else {
          roundDataRef.current.votes.push(message);
        }
        setVotes(prev => {
          const existing = prev.findIndex(v => v.voterId === message.voterId);
          if (existing >= 0) { const u = [...prev]; u[existing] = message; return u; }
          return [...prev, message];
        });
        break;
      }
      case 'round:scores':
        setPhase(PHASES.SCORES);
        setScores(message.scores);
        break;
      case 'round:next':
        processingRef.current = false;
        setRound(message.round);
        setPhase(PHASES.TASK);
        setMode(message.mode);
        setChallenge(message.challenge);
        setSeedWords(message.seedWords);
        setResults([]);
        setVotes([]);
        setPrompt('');
        setShowTask(false);
        roundDataRef.current.prompts = {};
        roundDataRef.current.results = {};
        roundDataRef.current.votes = [];
        roundDataRef.current.processed = new Set();
        setTimeout(() => setShowTask(true), 500);
        break;
      case 'game:end':
        setPhase(PHASES.FINISHED);
        setLeaderboard(message.leaderboard);
        break;
      default: break;
    }
  }

  // Keep ref fresh
  useEffect(() => {
    applyMessageRef.current = applyMessage;
  });

  // Handle incoming Supabase messages
  const handleMessage = useCallback((message) => {
    if (!message) return;
    if (message.type === 'prompt:submit' && message.senderId === currentPlayer?.id) return;
    if (message.type === 'player:join' && message.senderId === currentPlayer?.id) return;
    if (applyMessageRef.current) applyMessageRef.current(message, currentPlayer);
  }, [currentPlayer]);
  
  // Broadcast message
  const broadcast = useCallback((message) => {
    if (channelRef.current) channelRef.current.broadcast({ ...message, senderId: currentPlayer?.id });
  }, [currentPlayer]);

  useEffect(() => {
    broadcastRef.current = broadcast;
  }, [broadcast]);

  // Generate challenge for a round and broadcast it
  const generateAndBroadcastChallenge = async (roundNum) => {
    const m = getModeForRound(roundNum);
    setGeneratingChallenge(true);
    try {
      const { words, challenge: ch } = await generateChallenge(
        m.id, room.hostEndpoint, room.hostModel, room.hostApiKey
      );
      setGeneratingChallenge(false);
      const startMsg = { type: 'game:start', round: roundNum, mode: m, challenge: ch, seedWords: words };
      applyMessageRef.current(startMsg);
      broadcast(startMsg);

      setTimeout(() => {
        const promptingMsg = { type: 'round:prompting' };
        applyMessageRef.current(promptingMsg);
        broadcast(promptingMsg);
      }, 4000);
    } catch (err) {
      setGeneratingChallenge(false);
      console.error('Failed to generate challenge:', err);
      alert('Failed to generate challenge. Make sure your LLM is running and try again.');
    }
  };
  
  // Test LLM connection
  const handleTestEndpoint = async () => {
    if (!endpoint || !modelName) return;
    setTestingEndpoint(true);
    setTestError('');
    try {
      await callLLM(
        endpoint,
        modelName,
        'You are a helpful assistant.',
        'Say "OK" in one word.',
        apiKey,
        enableThinking,
        { maxCompletionTokens, reasoningEffort, apiFormat: selectedProvider?.apiFormat || 'openai', apiKeyInQuery: selectedProvider?.apiKeyInQuery }
      );
      setEndpointVerified(true);
      setTestError('');
    } catch (err) {
      setEndpointVerified(false);
      setTestError(err.message || 'Connection failed');
    } finally {
      setTestingEndpoint(false);
    }
  };

  // Create room as host
  const handleCreateRoom = () => {
    if (!endpoint || !modelName) return;
    const code = generateRoomCode();
    const player = { id: generatePlayerId(), name: generatePlayerName(), isHost: true };
    setCurrentPlayer(player);
    setRoom({
      code,
      hostEndpoint: endpoint,
      hostModel: modelName,
      hostApiKey: apiKey,
      hostApiFormat: selectedProvider?.apiFormat || 'openai',
      hostApiKeyInQuery: selectedProvider?.apiKeyInQuery || false,
      hostEnableThinking: enableThinking,
      hostMaxCompletionTokens: maxCompletionTokens,
      hostReasoningEffort: reasoningEffort,
      status: 'lobby'
    });
    setPlayers([player]);
    setPhase(PHASES.LOBBY);

    const channel = joinRoomChannel(code, handleMessage);
    channel.subscribe(player, () => {
      channel.broadcast({ type: 'host:announce', roomCode: code, endpoint, modelName, player, senderId: player.id });
    });
    channelRef.current = channel;

    setScreen('game');
  };
  
  // Join room as player
  const handleJoinRoom = () => {
    if (!roomCode || !playerName) return;
    const code = roomCode.toUpperCase();

    // Check for existing player session in this room
    const storedKey = `pb_player_${code}`;
    const stored = JSON.parse(localStorage.getItem(storedKey) || 'null');
    const player = stored && stored.name === playerName
      ? { id: stored.id, name: playerName, isHost: false }
      : { id: generatePlayerId(), name: playerName, isHost: false };

    localStorage.setItem(storedKey, JSON.stringify({ id: player.id, name: playerName }));
    setCurrentPlayer(player);
    setPlayers([player]);
    setPhase(PHASES.LOBBY);

    const channel = joinRoomChannel(code, handleMessage);
    channel.subscribe(player, () => {
      channel.broadcast({ type: 'player:join', player, senderId: player.id });
    });
    channelRef.current = channel;

    setScreen('game');
  };
  
  // Host: Start game
  const handleStartGame = () => {
    roundDataRef.current.gameScores = {};
    for (const p of players) roundDataRef.current.gameScores[p.id] = 0;
    generateAndBroadcastChallenge(1);
  };

  // Host: Play again
  const handlePlayAgain = () => {
    setScores([]);
    setLeaderboard([]);
    setResults([]);
    setVotes([]);
    setPrompt('');
    roundDataRef.current.gameScores = {};
    for (const p of players) roundDataRef.current.gameScores[p.id] = 0;
    generateAndBroadcastChallenge(1);
  };
  
  // Host: Send a single prompt to the LLM
  const processSinglePrompt = useCallback(async (playerId, playerName, playerPrompt, getProgress) => {
    if (!currentPlayer?.isHost) return;
    if (roundDataRef.current.processed.has(playerId)) return;
    roundDataRef.current.processed.add(playerId);

    const currentMode = modeRef.current;

    if (phase !== PHASES.PROCESSING) {
      setPhase(PHASES.PROCESSING);
      broadcast({ type: 'round:processing' });
    }

    const maxAttempts = 3;
    let finalResponse = null;

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        const rawResponse = await callLLM(
          room.hostEndpoint,
          room.hostModel,
          currentMode.systemPrompt,
          playerPrompt,
          room.hostApiKey,
          room.hostEnableThinking,
          {
            maxCompletionTokens: room.hostMaxCompletionTokens,
            reasoningEffort: room.hostReasoningEffort,
            apiFormat: room.hostApiFormat || 'openai',
            apiKeyInQuery: room.hostApiKeyInQuery || false,
          }
        );

        if (!rawResponse || typeof rawResponse !== 'string' || !rawResponse.trim()) {
          throw new Error('Empty response received from model');
        }

        const trimmed = rawResponse.trim();
        if (currentMode?.renderMode === 'svg' && !trimmed.includes('<svg')) {
          throw new Error('Malformed SVG output (missing <svg tag)');
        }
        if (currentMode?.renderMode === 'html' && !trimmed.includes('<')) {
          throw new Error('Malformed HTML output (missing HTML tags)');
        }

        finalResponse = trimmed;
        break;
      } catch (err) {
        console.warn(`[Retry Debug] Prompt attempt ${attempt}/${maxAttempts} failed for ${playerName}: ${err.message}`);
        if (attempt < maxAttempts) {
          console.log(`[Retry Debug] Retrying in 1 second for ${playerName}...`);
          await new Promise(resolve => setTimeout(resolve, 1000));
        }
      }
    }

    if (!finalResponse) {
      console.error(`[Retry Debug] All ${maxAttempts} attempts failed for ${playerName}`);
      finalResponse = '[Error: Model failed to respond after 3 attempts]';
    }

    const result = { playerId, playerName, prompt: playerPrompt, response: finalResponse, renderMode: currentMode.renderMode };

    const progress = getProgress ? getProgress() : 0;
    if (progress > 0) {
      result.progress = progress;
      setProcessingProgress(progress);
    }

    roundDataRef.current.results[playerId] = result;
    setResults(prev => {
      const existing = prev.findIndex(r => r.playerId === playerId);
      if (existing >= 0) { const u = [...prev]; u[existing] = result; return u; }
      return [...prev, result];
    });
    broadcast({ type: 'round:result', ...result });

    // Check if all prompts are done
    const submitted = playersRef.current.filter(p => roundDataRef.current.prompts[p.id]);
    const completedCount = Object.keys(roundDataRef.current.results).length;
    if (completedCount >= submitted.length && submitted.length > 0) {
      broadcast({ type: 'round:results-ready' });
      setPhase(PHASES.RESULTS);
    }

    return result;
  }, [currentPlayer, room, phase, broadcast, callLLM]);

  const processSingleRef = useRef(null);
  useEffect(() => {
    processSingleRef.current = processSinglePrompt;
  }, [processSinglePrompt]);

  // Host: Process all prompts
  const processPrompts = useCallback(async () => {
    if (!currentPlayer?.isHost) return;
    if (processingRef.current) return;
    processingRef.current = true;

    setPhase(PHASES.PROCESSING);
    broadcast({ type: 'round:processing' });

    await new Promise(resolve => setTimeout(resolve, 500));

    const prompts = roundDataRef.current.prompts;
    const playerPrompts = playersRef.current.filter(p => prompts[p.id]).map(p => ({ playerId: p.id, playerName: p.name, prompt: prompts[p.id] }));

    if (playerPrompts.length === 0) {
      const currentMode = modeRef.current;
      const placeholders = playersRef.current.map(p => ({
        playerId: p.id,
        playerName: p.name,
        prompt: '[No prompt submitted]',
        response: 'No prompt was submitted for this round.',
        renderMode: currentMode?.renderMode || 'text'
      }));

      for (const result of placeholders) {
        roundDataRef.current.results[result.playerId] = result;
        setResults(prev => {
          const existing = prev.findIndex(r => r.playerId === result.playerId);
          if (existing >= 0) { const u = [...prev]; u[existing] = result; return u; }
          return [...prev, result];
        });
        broadcast({ type: 'round:result', ...result });
      }

      setProcessingProgress(100);
      broadcast({ type: 'round:results-ready' });
      setPhase(PHASES.RESULTS);
      return;
    }

    let completedCount = 0;
    const totalPrompts = playerPrompts.length;
    setProcessingProgress(0);
    setProcessingStatus('');

    await Promise.all(
      playerPrompts.map(({ playerId, playerName, prompt: pp }, index) => {
        const playerLabel = String.fromCharCode(65 + index);
        return processSinglePrompt(playerId, playerName, pp, () => {
          completedCount++;
          const percentage = Math.round((completedCount / totalPrompts) * 100);
          const statusText = `Processing Player ${playerLabel}'s prompt...`;
          setProcessingStatus(statusText);
          broadcast({
            type: 'processing:progress',
            current: completedCount,
            total: totalPrompts,
            progress: percentage,
            status: statusText,
            message: statusText,
            player: `Player ${playerLabel}`
          });
          return percentage;
        });
      })
    );

    if (playerPrompts.length > 0) {
      broadcast({ type: 'round:results-ready' });
      setPhase(PHASES.RESULTS);
    }
  }, [currentPlayer, room, broadcast, callLLM, processSinglePrompt]);

  useEffect(() => {
    processPromptsRef.current = processPrompts;
  }, [processPrompts]);
  
  // Player: Submit prompt
  const handleSubmitPrompt = () => {
    if (!prompt.trim() || promptSubmitted) return;
    setPromptSubmitted(true);
    const trimmed = prompt.trim();
    broadcast({ type: 'prompt:submit', playerId: currentPlayer.id, prompt: trimmed });

    if (currentPlayer?.isHost) {
      roundDataRef.current.prompts[currentPlayer.id] = trimmed;
      const submittedCount = Object.keys(roundDataRef.current.prompts).length;
      if (submittedCount >= players.length) {
        if (processPromptsRef.current) processPromptsRef.current();
      }
    }
  };
  
  // Host: Start voting
  const handleStartVoting = () => {
    setPhase(PHASES.VOTING);
    broadcast({ type: 'round:voting' });
  };
  
  // Player: Cast vote
  const handleCastVote = (targetPlayerId) => {
    if (players.length > 1 && targetPlayerId === currentPlayer.id) return;
    const vote = { voterId: currentPlayer.id, voterName: currentPlayer.name, targetPlayerId, round };
    const existingRefIdx = roundDataRef.current.votes.findIndex(v => v.voterId === currentPlayer.id);
    if (existingRefIdx >= 0) {
      roundDataRef.current.votes[existingRefIdx] = vote;
    } else {
      roundDataRef.current.votes.push(vote);
    }
    setVotes(prev => {
      const existing = prev.findIndex(v => v.voterId === currentPlayer.id);
      if (existing >= 0) { const u = [...prev]; u[existing] = vote; return u; }
      return [...prev, vote];
    });
    broadcast({ type: 'vote:cast', ...vote });
  };
  
  // Host: Calculate scores
  const handleCalculateScores = async () => {
    const roundScores = tallyVotes(roundDataRef.current.votes, players.map(p => p.id));
    const tie = findTie(roundScores);
    
    if (tie) {
      const tiedSubmissions = Object.values(roundDataRef.current.results).filter(r => tie.includes(r.playerId));
      try {
        const maxAttempts = 3;
        let modelResponse = null;
        for (let attempt = 1; attempt <= maxAttempts; attempt++) {
          try {
            const raw = await callLLM(
              room.hostEndpoint, room.hostModel,
              'You are a judge. Be decisive.',
              generateTiebreakerPrompt({ description: challenge }, tiedSubmissions),
              room.hostApiKey, room.hostEnableThinking,
              { maxCompletionTokens: room.hostMaxCompletionTokens, reasoningEffort: room.hostReasoningEffort, apiFormat: room.hostApiFormat || 'openai', apiKeyInQuery: room.hostApiKeyInQuery || false }
            );
            if (raw && raw.trim()) {
              modelResponse = raw;
              break;
            }
            throw new Error('Empty tiebreaker response');
          } catch (err) {
            console.warn(`[Tiebreaker Retry] Attempt ${attempt}/${maxAttempts} failed: ${err.message}`);
            if (attempt < maxAttempts) {
              await new Promise(resolve => setTimeout(resolve, 1000));
            }
          }
        }
        if (!modelResponse) throw new Error('Model failed tiebreaker after 3 attempts');
        const tieWinner = parseTiebreakerResponse(modelResponse, tie);
        roundScores[tieWinner]++;
      } catch (err) {
        console.error('Tiebreaker failed:', err);
        roundScores[tie[Math.floor(Math.random() * tie.length)]]++;
      }
    }
    
    const newScores = { ...roundDataRef.current.gameScores };
    for (const [pid, score] of Object.entries(roundScores)) newScores[pid] = (newScores[pid] || 0) + score;
    roundDataRef.current.gameScores = newScores;
    
    const scoresWithNames = players.map(p => ({ playerId: p.id, playerName: p.name, roundScore: roundScores[p.id] || 0, totalScore: newScores[p.id] || 0 }));
    setScores(scoresWithNames);
    broadcast({ type: 'round:scores', scores: scoresWithNames });
    setPhase(PHASES.SCORES);
  };
  
  // Host: Next round or end
  const handleNextRound = () => {
    if (round >= totalRounds) {
      const finalLeaderboard = players.map(p => ({ playerName: p.name, totalScore: roundDataRef.current.gameScores[p.id] || 0 })).sort((a, b) => b.totalScore - a.totalScore);
      const endMsg = { type: 'game:end', leaderboard: finalLeaderboard };
      applyMessageRef.current(endMsg);
      broadcast(endMsg);
    } else {
      roundDataRef.current.prompts = {};
      roundDataRef.current.results = {};
      roundDataRef.current.votes = [];
      roundDataRef.current.processed = new Set();
      generateAndBroadcastChallenge(round + 1);
    }
  };
  
  // Leave room
  const handleLeave = () => {
    if (channelRef.current) {
      broadcast({ type: 'player:leave', playerId: currentPlayer?.id });
      channelRef.current.unsubscribe();
      channelRef.current = null;
    }
    // Clear stored player session for this room
    if (room?.code) {
      localStorage.removeItem(`pb_player_${room.code}`);
    }
    setRoom(null); setPlayers([]); setCurrentPlayer(null); setPhase(PHASES.LOBBY);
    setScreen('home'); setPrompt(''); setResults([]); setVotes([]); setScores([]); setLeaderboard([]);
  };
  
  const isHost = currentPlayer?.isHost;
  
  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900">
      {screen === 'home' && <HomeScreen onCreate={() => setScreen('create')} onJoin={() => setScreen('join')} />}
      {screen === 'create' && (
        <CreateScreen
          endpoint={endpoint} setEndpoint={setEndpoint}
          apiKey={apiKey} setApiKey={setApiKey}
          modelName={modelName} setModelName={setModelName}
          enableThinking={enableThinking} setEnableThinking={setEnableThinking}
          maxCompletionTokens={maxCompletionTokens} setMaxCompletionTokens={setMaxCompletionTokens}
          reasoningEffort={reasoningEffort} setReasoningEffort={setReasoningEffort}
          selectedProvider={selectedProvider} setSelectedProvider={setSelectedProvider}
          showModelSearch={showModelSearch} setShowModelSearch={setShowModelSearch}
          availableModels={availableModels} setAvailableModels={setAvailableModels}
          searchingModels={searchingModels} setSearchingModels={setSearchingModels}
          configs={configs} saveConfig={saveConfig} deleteConfig={deleteConfig} fetchModels={fetchModels}
          setEndpointVerified={setEndpointVerified}
          onCreate={handleCreateRoom} onBack={() => setScreen('home')}
          onTest={handleTestEndpoint} testing={testingEndpoint} verified={endpointVerified} testError={testError}
        />
      )}
      {screen === 'join' && <JoinScreen roomCode={roomCode} setRoomCode={setRoomCode} playerName={playerName} setPlayerName={setPlayerName} onJoin={handleJoinRoom} onBack={() => setScreen('home')} />}
      {screen === 'game' && room && (
        <GameScreen
          room={room} players={players} currentPlayer={currentPlayer} phase={phase}
          mode={mode} challenge={challenge} seedWords={seedWords}
          prompt={prompt} setPrompt={setPrompt} timeLeft={timeLeft} results={results} votes={votes}
          scores={scores} leaderboard={leaderboard} round={round} totalRounds={totalRounds}
          processingProgress={processingProgress} processingStatus={processingStatus} showTask={showTask} promptSubmitted={promptSubmitted}
          generatingChallenge={generatingChallenge}
          isHost={isHost} onStartGame={handleStartGame} onPlayAgain={handlePlayAgain} onSubmitPrompt={handleSubmitPrompt}
          onCastVote={handleCastVote} onStartVoting={handleStartVoting} onCalculateScores={handleCalculateScores}
          onNextRound={handleNextRound} onLeave={handleLeave}
        />
      )}
    </div>
  );
}

function HomeScreen({ onCreate, onJoin }) {
  return (
    <div className="flex flex-col items-center justify-center min-h-screen px-4">
      <div className="text-center animate-fade-in">
        <h1 className="text-6xl md:text-8xl font-bold bg-gradient-to-r from-purple-400 via-pink-400 to-red-400 bg-clip-text text-transparent mb-4">Prompt Battle</h1>
        <p className="text-xl text-slate-300 mb-12 max-w-md mx-auto">A party game where your prompt is your weapon. Same model, same challenge — best prompt wins.</p>
        <div className="flex flex-col sm:flex-row gap-4 justify-center">
          <button onClick={onCreate} className="px-8 py-4 bg-gradient-to-r from-purple-600 to-pink-600 rounded-xl text-xl font-semibold hover:from-purple-500 hover:to-pink-500 transition-all transform hover:scale-105 shadow-lg shadow-purple-500/25">Create Game</button>
          <button onClick={onJoin} className="px-8 py-4 bg-slate-800 border-2 border-slate-600 rounded-xl text-xl font-semibold hover:border-purple-500 hover:text-purple-400 transition-all">Join Game</button>
        </div>
      </div>
    </div>
  );
}

function CreateScreen({
  endpoint, setEndpoint,
  apiKey, setApiKey,
  modelName, setModelName,
  enableThinking, setEnableThinking,
  maxCompletionTokens, setMaxCompletionTokens,
  reasoningEffort, setReasoningEffort,
  selectedProvider, setSelectedProvider,
  showModelSearch, setShowModelSearch,
  availableModels, setAvailableModels,
  searchingModels, setSearchingModels,
  configs, saveConfig, deleteConfig, fetchModels,
  setEndpointVerified,
  onCreate, onBack, onTest, testing, verified, testError
}) {
  useEffect(() => {
    if (!selectedProvider && endpoint) {
      const match = PROVIDERS.find(p => p.defaultEndpoint && p.defaultEndpoint === endpoint);
      if (match) setSelectedProvider(match);
    }
  }, [endpoint, selectedProvider, setSelectedProvider]);

  const handleSelectProvider = (provider) => {
    setSelectedProvider(provider);
    if (provider.defaultEndpoint) setEndpoint(provider.defaultEndpoint);
    if (setEndpointVerified) setEndpointVerified(false);
    setShowModelSearch(false);
    setAvailableModels([]);
  };

  const handleSelectConfig = (config) => {
    if (config.endpoint !== undefined) setEndpoint(config.endpoint);
    if (config.apiKey !== undefined) setApiKey(config.apiKey);
    if (config.modelName !== undefined) setModelName(config.modelName);
    if (config.maxTokens !== undefined) setMaxCompletionTokens(config.maxTokens);
    if (config.reasoningEffort !== undefined) setReasoningEffort(config.reasoningEffort);
    if (config.enableThinking !== undefined) setEnableThinking(config.enableThinking);
    if (config.providerId) {
      const prov = getProviderById(config.providerId);
      setSelectedProvider(prov);
      // Override provider's apiFormat if config has its own
      if (config.apiFormat && prov) {
        prov.apiFormat = config.apiFormat;
      }
    }
    if (setEndpointVerified) setEndpointVerified(false);
    setShowModelSearch(false);
    setAvailableModels([]);
  };

  const handleFetchModels = async () => {
    if (!endpoint) return;
    setSearchingModels(true);
    try {
      const list = await fetchModels(endpoint, apiKey);
      setAvailableModels(list);
      setShowModelSearch(true);
    } catch {
      setAvailableModels([]);
      setShowModelSearch(true);
    } finally {
      setSearchingModels(false);
    }
  };

  const handleSaveConfig = () => {
    const defaultName = selectedProvider
      ? `${selectedProvider.name} Config`
      : (modelName ? `${modelName} Config` : 'My LLM Config');
    const name = window.prompt('Enter a name for this configuration:', defaultName);
    if (name && name.trim()) {
      saveConfig({
        id: Date.now().toString(),
        name: name.trim(),
        providerId: selectedProvider?.id || 'custom',
        apiFormat: selectedProvider?.apiFormat || 'openai',
        apiKeyInQuery: selectedProvider?.apiKeyInQuery || false,
        endpoint,
        apiKey,
        modelName,
        maxTokens: maxCompletionTokens,
        reasoningEffort,
        enableThinking,
      });
    }
  };

  const showApiKey = !selectedProvider || selectedProvider.needsApiKey || selectedProvider.id === 'custom';

  return (
    <div className="flex flex-col items-center justify-center min-h-screen px-4 py-8">
      <div className="w-full max-w-xl animate-fade-in space-y-6">
        <h2 className="text-3xl font-bold text-center mb-6">Create Game</h2>

        {/* 1. Quick Start / Saved Configurations */}
        <div className="bg-slate-800/60 border border-purple-500/30 rounded-xl p-4 shadow-lg">
          <h3 className="text-sm font-semibold text-purple-300 uppercase tracking-wider mb-3 flex items-center gap-2">
            <span>⚡</span> Quick Start
          </h3>
          {configs && configs.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {configs.map(config => {
                const prov = getProviderById(config.providerId);
                return (
                  <div
                    key={config.id}
                    onClick={() => handleSelectConfig(config)}
                    className="group relative flex items-center justify-between p-3 bg-purple-950/40 border border-purple-500/40 hover:border-purple-400 rounded-lg cursor-pointer transition-all hover:bg-purple-900/40"
                  >
                    <div className="min-w-0 pr-6">
                      <div className="text-sm font-medium text-purple-200 truncate flex items-center gap-1.5">
                        <span>{prov?.icon || '⚙️'}</span>
                        <span className="truncate">Quick Start: {config.name}</span>
                      </div>
                      <div className="text-xs text-purple-300/70 truncate mt-0.5">
                        {config.modelName || config.endpoint || 'Default'}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        deleteConfig(config.id);
                      }}
                      title="Delete configuration"
                      className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-slate-400 hover:text-red-400 hover:bg-red-500/10 rounded transition-all"
                    >
                      🗑️
                    </button>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="text-sm text-slate-500 italic">No saved configs yet</p>
          )}
        </div>

        {/* 2. Provider Selector */}
        <div>
          <label className="block text-sm font-medium text-slate-300 mb-2">Select Provider</label>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            {PROVIDERS.map(p => {
              const isSelected = selectedProvider?.id === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => handleSelectProvider(p)}
                  className={`flex flex-col text-left p-3 rounded-xl border transition-all ${
                    isSelected
                      ? 'border-purple-500 bg-purple-900/30 shadow-md shadow-purple-500/10'
                      : 'border-slate-700 bg-slate-800/50 hover:border-slate-500 hover:bg-slate-800'
                  }`}
                >
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-lg">{p.icon}</span>
                    <span className="font-semibold text-sm text-white truncate">{p.name}</span>
                  </div>
                  <p className="text-xs text-slate-400 line-clamp-1 mb-2">{p.description}</p>
                  <div className="mt-auto flex flex-col gap-1">
                    <span className={`text-[10px] px-2 py-0.5 rounded-full w-fit font-medium ${
                      p.needsApiKey
                        ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                        : 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                    }`}>
                      {p.needsApiKey ? 'API Key Required' : 'No Key Needed'}
                    </span>
                    {p.corsNote && (
                      <p className="text-[10px] text-amber-300/80 leading-tight mt-0.5">{p.corsNote}</p>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* 3. Endpoint URL */}
        <div>
          <label className="block text-sm font-medium text-slate-300 mb-2">LLM Endpoint URL</label>
          <input
            type="text"
            value={endpoint}
            onChange={e => {
              setEndpoint(e.target.value);
              if (setEndpointVerified) setEndpointVerified(false);
            }}
            placeholder="http://localhost:1234/v1"
            className="w-full px-4 py-3 bg-slate-800 border border-slate-600 rounded-lg text-white placeholder-slate-500 focus:outline-none focus:border-purple-500"
          />
          <p className="text-xs text-slate-500 mt-1">OpenAI-compatible API (LM Studio, Ollama, OpenAI, etc.)</p>
        </div>

        {/* 4. API Key */}
        {showApiKey && (
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-2">
              API Key {selectedProvider?.needsApiKey && <span className="text-amber-400">*</span>}
            </label>
            <input
              type="password"
              value={apiKey}
              onChange={e => setApiKey(e.target.value)}
              placeholder="sk-... (for cloud endpoints)"
              className="w-full px-4 py-3 bg-slate-800 border border-slate-600 rounded-lg text-white placeholder-slate-500 focus:outline-none focus:border-purple-500"
            />
            <p className="text-xs text-slate-500 mt-1">
              {selectedProvider?.needsApiKey ? 'Required for this cloud provider.' : 'Leave blank for local LLMs.'}
            </p>
          </div>
        )}

        {/* 5. Model Name & Search */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <label className="block text-sm font-medium text-slate-300">Model Name</label>
            <button
              type="button"
              onClick={handleFetchModels}
              disabled={!endpoint || searchingModels}
              className="text-xs px-3 py-1 bg-purple-900/50 hover:bg-purple-800/50 border border-purple-500/30 text-purple-300 rounded-lg disabled:opacity-50 transition-all flex items-center gap-1 cursor-pointer"
            >
              <span>{searchingModels ? '⏳' : '🔍'}</span>
              <span>{searchingModels ? 'Fetching Models...' : 'Fetch Models'}</span>
            </button>
          </div>
          <input
            type="text"
            value={modelName}
            onChange={e => {
              setModelName(e.target.value);
              if (setEndpointVerified) setEndpointVerified(false);
            }}
            placeholder="e.g., gpt-4o, llama-3.1-8b"
            className="w-full px-4 py-3 bg-slate-800 border border-slate-600 rounded-lg text-white placeholder-slate-500 focus:outline-none focus:border-purple-500"
          />

          {/* Fetched Models List */}
          {showModelSearch && (
            <div className="mt-2 p-3 bg-slate-800/90 border border-slate-700 rounded-lg max-h-48 overflow-y-auto space-y-1">
              <div className="flex items-center justify-between text-xs text-slate-400 mb-1 border-b border-slate-700 pb-1">
                <span>Available Models ({availableModels.length}):</span>
                <button
                  type="button"
                  onClick={() => setShowModelSearch(false)}
                  className="hover:text-white"
                >
                  ✕ Close
                </button>
              </div>
              {availableModels.length > 0 ? (
                availableModels.map((m, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      setModelName(m);
                      if (setEndpointVerified) setEndpointVerified(false);
                      setShowModelSearch(false);
                    }}
                    className={`w-full text-left px-2.5 py-1.5 rounded text-xs truncate transition-all ${
                      modelName === m
                        ? 'bg-purple-600 text-white font-medium'
                        : 'text-slate-300 hover:bg-slate-700'
                    }`}
                  >
                    {m}
                  </button>
                ))
              ) : (
                <p className="text-xs text-slate-500 py-2 text-center">No models found or endpoint unreachable</p>
              )}
            </div>
          )}

          {/* Popular Models Suggestions */}
          {selectedProvider?.popularModels?.length > 0 && (
            <div className="mt-2.5">
              <span className="text-xs text-slate-400">Popular models: </span>
              <div className="flex flex-wrap gap-1.5 mt-1">
                {selectedProvider.popularModels.map(pm => (
                  <button
                    key={pm}
                    type="button"
                    onClick={() => {
                      setModelName(pm);
                      if (setEndpointVerified) setEndpointVerified(false);
                    }}
                    className={`text-xs px-2.5 py-1 rounded-full border transition-all ${
                      modelName === pm
                        ? 'bg-purple-600 border-purple-500 text-white'
                        : 'bg-slate-800/80 border-slate-700 text-slate-300 hover:border-purple-500/50 hover:text-white'
                    }`}
                  >
                    {pm}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* 6. Parameters */}
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-2">Max Tokens</label>
            <input
              type="number"
              value={maxCompletionTokens}
              onChange={e => setMaxCompletionTokens(Number(e.target.value) || 4000)}
              placeholder="4000"
              min={100}
              max={32000}
              className="w-full px-4 py-3 bg-slate-800 border border-slate-600 rounded-lg text-white placeholder-slate-500 focus:outline-none focus:border-purple-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-2">Reasoning Effort</label>
            <select
              value={reasoningEffort}
              onChange={e => setReasoningEffort(e.target.value)}
              className="w-full px-4 py-3 bg-slate-800 border border-slate-600 rounded-lg text-white placeholder-slate-500 focus:outline-none focus:border-purple-500"
            >
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
            </select>
          </div>
        </div>

        <label className="flex items-center gap-3 cursor-pointer">
          <input
            type="checkbox"
            checked={enableThinking}
            onChange={e => setEnableThinking(e.target.checked)}
            className="w-4 h-4 rounded bg-slate-700 border-slate-600 text-purple-600 focus:ring-purple-500"
          />
          <span className="text-sm text-slate-300">Enable thinking (reasoning models)</span>
        </label>

        {/* 7. Save Configuration & Test Connection */}
        <div className="flex flex-col sm:flex-row gap-3">
          <button
            type="button"
            onClick={handleSaveConfig}
            className="flex-1 px-4 py-3 bg-slate-800 border border-purple-500/40 hover:border-purple-500 text-purple-300 rounded-lg font-semibold transition-all flex items-center justify-center gap-2"
          >
            <span>💾</span> Save Configuration
          </button>
          <button
            type="button"
            onClick={onTest}
            disabled={testing || !endpoint || !modelName}
            className="flex-1 px-4 py-3 bg-slate-700 border border-slate-600 rounded-lg font-semibold disabled:opacity-50 disabled:cursor-not-allowed hover:bg-slate-600 transition-all"
          >
            {testing ? 'Testing...' : 'Test Connection'}
          </button>
        </div>

        {verified && <p className="text-center text-sm text-green-400">Connection successful!</p>}
        {testError && <p className="text-center text-sm text-red-400">{testError}</p>}

        {/* 8. Bottom Buttons */}
        <div className="flex gap-3 pt-2">
          <button
            type="button"
            onClick={onBack}
            className="flex-1 px-4 py-3 bg-slate-800 border border-slate-600 rounded-lg hover:border-slate-500 transition-all"
          >
            Back
          </button>
          <button
            type="button"
            onClick={onCreate}
            disabled={!verified}
            className="flex-1 px-4 py-3 bg-gradient-to-r from-purple-600 to-pink-600 rounded-lg font-semibold disabled:opacity-50 disabled:cursor-not-allowed hover:from-purple-500 hover:to-pink-500 transition-all"
          >
            Create
          </button>
        </div>

        {/* 9. Game Format Footer */}
        <div className="mt-8 bg-slate-800/50 rounded-xl p-4">
          <p className="text-sm font-semibold text-slate-300 mb-2">Game Format (3 rounds):</p>
          <div className="space-y-1 text-xs text-slate-400">
            <p>Round 1: <span className="text-purple-300">🎨 SVG Art</span> — Animal-themed illustrations</p>
            <p>Round 2: <span className="text-purple-300">✍️ Silly Poetry</span> — Poems for a type of person</p>
            <p>Round 3: <span className="text-purple-300">🌐 Web App</span> — Tiny interactive apps</p>
          </div>
        </div>
      </div>
    </div>
  );
}

function JoinScreen({ roomCode, setRoomCode, playerName, setPlayerName, onJoin, onBack }) {
  return (
    <div className="flex flex-col items-center justify-center min-h-screen px-4">
      <div className="w-full max-w-md animate-fade-in">
        <h2 className="text-3xl font-bold text-center mb-8">Join Game</h2>
        <div className="space-y-6">
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-2">Room Code</label>
            <input type="text" value={roomCode} onChange={e => setRoomCode(e.target.value.toUpperCase())} placeholder="X7K9M2" maxLength={6} className="w-full px-4 py-3 bg-slate-800 border border-slate-600 rounded-lg text-white placeholder-slate-500 focus:outline-none focus:border-purple-500 text-center text-2xl tracking-widest font-mono" />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-2">Your Name</label>
            <input type="text" value={playerName} onChange={e => setPlayerName(e.target.value)} placeholder="Enter your name" maxLength={20} className="w-full px-4 py-3 bg-slate-800 border border-slate-600 rounded-lg text-white placeholder-slate-500 focus:outline-none focus:border-purple-500" />
          </div>
          <div className="flex gap-3 pt-4">
            <button onClick={onBack} className="flex-1 px-4 py-3 bg-slate-800 border border-slate-600 rounded-lg hover:border-slate-500 transition-all">Back</button>
            <button onClick={onJoin} disabled={!roomCode || !playerName} className="flex-1 px-4 py-3 bg-gradient-to-r from-purple-600 to-pink-600 rounded-lg font-semibold disabled:opacity-50 disabled:cursor-not-allowed hover:from-purple-500 hover:to-pink-500 transition-all">Join</button>
          </div>
        </div>
      </div>
    </div>
  );
}

function GameScreen({ room, players, currentPlayer, phase, mode, challenge, seedWords, prompt, setPrompt, timeLeft, results, votes, scores, leaderboard, round, totalRounds, processingProgress, processingStatus, showTask, promptSubmitted, generatingChallenge, isHost, onStartGame, onPlayAgain, onSubmitPrompt, onCastVote, onStartVoting, onCalculateScores, onNextRound, onLeave }) {
  return (
    <div className="min-h-screen px-4 py-6">
      <div className="max-w-4xl mx-auto flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold bg-gradient-to-r from-purple-400 to-pink-400 bg-clip-text text-transparent">Prompt Battle</h1>
          <p className="text-sm text-slate-400">Room: <span className="font-mono text-purple-400">{room.code}</span> {currentPlayer && `• ${currentPlayer.name}`}</p>
        </div>
        <button onClick={onLeave} className="px-3 py-1 text-sm bg-slate-800 border border-slate-600 rounded-lg hover:border-red-500 hover:text-red-400 transition-all">Leave</button>
      </div>
      <div className="max-w-4xl mx-auto">
        {phase === PHASES.LOBBY && <LobbyPhase players={players} currentPlayer={currentPlayer} isHost={isHost} onStartGame={onStartGame} roomCode={room.code} />}
        {phase === PHASES.TASK && showTask && mode && <TaskDisplay mode={mode} challenge={challenge} seedWords={seedWords} round={round} totalRounds={totalRounds} />}
        {phase === PHASES.PROMPTING && <PromptingPhase mode={mode} challenge={challenge} prompt={prompt} setPrompt={setPrompt} timeLeft={timeLeft} onSubmit={onSubmitPrompt} promptSubmitted={promptSubmitted} />}
        {phase === PHASES.PROCESSING && <ProcessingPhase progress={processingProgress} status={processingStatus} isHost={isHost} />}
        {phase === PHASES.RESULTS && <ResultsPhase results={results} isHost={isHost} onStartVoting={onStartVoting} />}
        {phase === PHASES.VOTING && <VotingPhase results={results} currentPlayer={currentPlayer} votes={votes} onCastVote={onCastVote} onCalculateScores={onCalculateScores} isHost={isHost} players={players} />}
        {phase === PHASES.SCORES && <ScoresPhase scores={scores} round={round} totalRounds={totalRounds} isHost={isHost} onNextRound={onNextRound} />}
        {phase === PHASES.FINISHED && <FinishedPhase leaderboard={leaderboard} isHost={isHost} onPlayAgain={onPlayAgain} generatingChallenge={generatingChallenge} />}
      </div>
    </div>
  );
}

function LobbyPhase({ players, currentPlayer, isHost, onStartGame, roomCode }) {
  const joinUrl = `${window.location.origin}/${roomCode}`;
  const handleCopyLink = () => {
    navigator.clipboard.writeText(joinUrl).then(() => alert('Link copied!')).catch(() => {});
  };

  return (
    <div className="animate-fade-in">
      <div className="text-center mb-8">
        <h2 className="text-3xl font-bold mb-2">Lobby</h2>
        <p className="text-slate-400">Share this code or link with players</p>
      </div>
      <div className="flex justify-center mb-4">
        <div className="bg-slate-800 border-2 border-purple-500 rounded-xl px-8 py-4 animate-pulse-glow">
          <span className="text-4xl font-mono font-bold tracking-widest bg-gradient-to-r from-purple-400 to-pink-400 bg-clip-text text-transparent">{roomCode}</span>
        </div>
      </div>
      <div className="flex justify-center mb-8">
        <button onClick={handleCopyLink} className="text-sm text-purple-400 hover:text-purple-300 underline transition-colors">
          📋 Copy join link: {joinUrl}
        </button>
      </div>
      <div className="bg-slate-800/50 rounded-xl p-6 mb-6">
        <h3 className="text-lg font-semibold mb-4">Players ({players.length})</h3>
        <div className="space-y-2">
          {players.map(p => (
            <div key={p.id} className={`flex items-center justify-between p-3 rounded-lg ${p.isHost ? 'bg-purple-900/30 border border-purple-500/30' : 'bg-slate-700/30'}`}>
              <div className="flex items-center gap-3">
                <div className={`w-3 h-3 rounded-full ${p.isHost ? 'bg-purple-400' : 'bg-green-400'}`} />
                <span>{p.name}</span>
                {p.isHost && <span className="text-xs text-purple-400">HOST</span>}
              </div>
            </div>
          ))}
        </div>
      </div>
      {isHost && players.length >= 1 && (
        <div className="text-center">
          <button onClick={onStartGame} className="px-8 py-4 bg-gradient-to-r from-green-600 to-emerald-600 rounded-xl text-xl font-semibold hover:from-green-500 hover:to-emerald-500 transition-all transform hover:scale-105 shadow-lg shadow-green-500/25">Start Game</button>
        </div>
      )}
      {isHost && players.length === 1 && <p className="text-center text-slate-500">You're the only player. Start to play solo, or wait for friends to join.</p>}
      {!isHost && <p className="text-center text-slate-500">Waiting for host to start...</p>}
    </div>
  );
}

function TaskDisplay({ mode, challenge, seedWords, round, totalRounds }) {
  return (
    <div className="animate-fade-in text-center py-16">
      <div className="text-sm text-slate-400 mb-4">Round {round} of {totalRounds}</div>
      <div className="inline-block px-4 py-2 bg-purple-900/50 border border-purple-500/30 rounded-full text-purple-300 text-sm mb-6">
        {mode.icon} {mode.name}
      </div>
      {seedWords && seedWords.length > 0 && (
        <div className="mb-4">
          <span className="text-xs text-slate-500 uppercase tracking-wider">Inspired by</span>
          <div className="flex items-center justify-center gap-2 mt-1">
            {seedWords.map((w, i) => (
              <span key={i} className="px-3 py-1 bg-slate-800 border border-slate-600 rounded-full text-sm text-slate-300 italic">{w}</span>
            ))}
          </div>
        </div>
      )}
      <h2 className="text-3xl md:text-4xl font-bold mb-4">{challenge}</h2>
      <p className="text-slate-400">Get ready to write your prompt...</p>
    </div>
  );
}

function PromptingPhase({ mode, challenge, prompt, setPrompt, timeLeft, onSubmit, promptSubmitted }) {
  const handleSubmit = (e) => { e.preventDefault(); onSubmit(); };
  return (
    <div className="animate-fade-in">
      <div className="text-center mb-6">
        <div className={`text-6xl font-bold mb-2 ${timeLeft <= 10 ? 'text-red-400 animate-pulse' : 'text-white'}`}>{timeLeft}</div>
        <p className="text-slate-400">seconds remaining</p>
      </div>
      <div className="bg-slate-800/50 rounded-xl p-4 mb-6 text-center">
        <div className="text-xs text-purple-400 mb-1">{mode?.icon} {mode?.name}</div>
        <p className="text-lg font-semibold">{challenge}</p>
      </div>
      <form onSubmit={handleSubmit}>
        <textarea value={prompt} onChange={e => setPrompt(e.target.value)} placeholder="Write your prompt here..." rows={4} className="w-full px-4 py-3 bg-slate-800 border border-slate-600 rounded-lg text-white placeholder-slate-500 focus:outline-none focus:border-purple-500 resize-none mb-4" disabled={timeLeft <= 0 || promptSubmitted} />
        <button type="submit" disabled={!prompt.trim() || timeLeft <= 0 || promptSubmitted} className="w-full px-6 py-3 bg-gradient-to-r from-purple-600 to-pink-600 rounded-lg font-semibold disabled:opacity-50 disabled:cursor-not-allowed hover:from-purple-500 hover:to-pink-500 transition-all">
          {promptSubmitted ? 'Prompt Submitted ✓' : 'Submit Prompt'}
        </button>
      </form>
    </div>
  );
}

function ProcessingPhase({ progress, status, isHost }) {
  return (
    <div className="animate-fade-in text-center py-16">
      <div className="text-6xl mb-6">🧠</div>
      <h2 className="text-2xl font-bold mb-4">{isHost ? 'Processing Prompts...' : 'Waiting for Host...'}</h2>
      <p className="text-slate-400 mb-8">{status || (isHost ? 'Sending prompts to the model' : 'The host is processing everyone\'s prompts')}</p>
      <div className="max-w-md mx-auto">
        <div className="h-2 bg-slate-700 rounded-full overflow-hidden">
          <div className="h-full bg-gradient-to-r from-purple-500 to-pink-500 transition-all duration-500" style={{ width: `${progress}%` }} />
        </div>
        <p className="text-sm text-slate-500 mt-2">{Math.round(progress)}%</p>
      </div>
    </div>
  );
}

function ResultsPhase({ results, isHost, onStartVoting }) {
  return (
    <div className="animate-fade-in">
      <h2 className="text-2xl font-bold text-center mb-6">Results</h2>
      <div className="space-y-6 mb-8">
        {results.map((result, index) => (
          <div key={result.playerId} className="bg-slate-800/50 rounded-xl p-6 border border-slate-700">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <span className="px-2 py-1 bg-purple-900/50 rounded text-sm font-mono">Player {String.fromCharCode(65 + index)}</span>
              </div>
              <button
                onClick={() => downloadResult(result, index)}
                title="Download result"
                className="px-2.5 py-1 bg-slate-700/50 hover:bg-slate-700 border border-slate-600 rounded text-xs text-slate-300 hover:text-white transition-all flex items-center gap-1 cursor-pointer"
              >
                <span>↓</span>
                <span>Download</span>
              </button>
            </div>
            <div className="mb-3">
              <div className="text-xs text-slate-500 mb-1">Prompt:</div>
              <p className="text-sm text-slate-300 italic">"{result.prompt}"</p>
            </div>
            <div>
              <div className="text-xs text-slate-500 mb-1">Output:</div>
              {renderResult(result)}
            </div>
          </div>
        ))}
      </div>
      {isHost && results.length > 0 && (
        <div className="text-center">
          <button onClick={onStartVoting} className="px-8 py-4 bg-gradient-to-r from-purple-600 to-pink-600 rounded-xl text-xl font-semibold hover:from-purple-500 hover:to-pink-500 transition-all transform hover:scale-105">Start Voting</button>
        </div>
      )}
    </div>
  );
}

function VotingPhase({ results, currentPlayer, votes, onCastVote, onCalculateScores, isHost, players }) {
  const myVote = votes.find(v => v.voterId === currentPlayer?.id)?.targetPlayerId;
  const eligibleVoters = players;
  return (
    <div className="animate-fade-in">
      <h2 className="text-2xl font-bold text-center mb-2">Vote!</h2>
      <p className="text-center text-slate-400 mb-6">Pick your favorite (cannot vote for yourself)</p>
      <div className="space-y-4 mb-8">
        {results.map((result, index) => {
          const isSelf = players.length > 1 && result.playerId === currentPlayer?.id;
          const isSelected = myVote === result.playerId;
          return (
            <div key={result.playerId} onClick={() => !isSelf && onCastVote(result.playerId)}
              className={`w-full text-left p-4 rounded-xl border-2 transition-all ${isSelf ? 'border-slate-700 opacity-50 cursor-not-allowed' : isSelected ? 'border-purple-500 bg-purple-900/20 cursor-pointer' : 'border-slate-700 hover:border-purple-400 bg-slate-800/50 cursor-pointer'}`}>
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <span className="px-2 py-1 bg-purple-900/50 rounded text-sm font-mono">Player {String.fromCharCode(65 + index)}</span>
                  {isSelf && <span className="text-xs text-slate-500">(you)</span>}
                  {isSelected && <span className="text-xs text-purple-400">✓ voted</span>}
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    downloadResult(result, index);
                  }}
                  title="Download result"
                  className="px-2.5 py-1 bg-slate-700/50 hover:bg-slate-700 border border-slate-600 rounded text-xs text-slate-300 hover:text-white transition-all flex items-center gap-1 cursor-pointer"
                >
                  <span>↓</span>
                  <span>Download</span>
                </button>
              </div>
              <div className="text-xs text-slate-500 truncate">{getResultLabel(result.response)}</div>
            </div>
          );
        })}
      </div>
      <div className="text-center mb-4"><span className="text-slate-400">{votes.length} of {eligibleVoters.length} votes cast</span></div>
      {isHost && (votes.length >= eligibleVoters.length || players.length === 1) && (
        <div className="text-center">
          <button onClick={onCalculateScores} className="px-8 py-4 bg-gradient-to-r from-green-600 to-emerald-600 rounded-xl text-xl font-semibold hover:from-green-500 hover:to-emerald-500 transition-all transform hover:scale-105">Calculate Scores</button>
        </div>
      )}
      {!isHost && <p className="text-center text-slate-500">Waiting for all players to vote...</p>}
    </div>
  );
}

function ScoresPhase({ scores, round, totalRounds, isHost, onNextRound }) {
  const sortedScores = [...scores].sort((a, b) => b.roundScore - a.roundScore);
  return (
    <div className="animate-fade-in">
      <h2 className="text-2xl font-bold text-center mb-6">Round {round} Scores</h2>
      <div className="space-y-3 mb-8">
        {sortedScores.map((score, index) => (
          <div key={score.playerId} className={`flex items-center justify-between p-4 rounded-xl ${index === 0 ? 'bg-gradient-to-r from-yellow-900/30 to-amber-900/30 border border-yellow-500/30' : 'bg-slate-800/50 border border-slate-700'}`}>
            <div className="flex items-center gap-3">
              <span className="text-2xl">{index === 0 ? '👑' : index === 1 ? '🥈' : index === 2 ? '🥉' : '#'}</span>
              <span className="font-semibold">{score.playerName}</span>
            </div>
            <div className="text-right">
              <div className="text-lg font-bold text-purple-400">+{score.roundScore}</div>
              <div className="text-xs text-slate-500">Total: {score.totalScore}</div>
            </div>
          </div>
        ))}
      </div>
      {isHost && (
        <div className="text-center">
          <button onClick={onNextRound} className="px-8 py-4 bg-gradient-to-r from-purple-600 to-pink-600 rounded-xl text-xl font-semibold hover:from-purple-500 hover:to-pink-500 transition-all transform hover:scale-105">
            {round >= totalRounds ? 'See Final Results' : 'Next Round'}
          </button>
        </div>
      )}
      {!isHost && <p className="text-center text-slate-500">{round >= totalRounds ? 'Game over!' : 'Waiting for next round...'}</p>}
    </div>
  );
}

function FinishedPhase({ leaderboard, isHost, onPlayAgain, generatingChallenge }) {
  const sorted = [...leaderboard].sort((a, b) => b.totalScore - a.totalScore);
  return (
    <div className="animate-fade-in text-center py-8">
      <div className="text-6xl mb-6">🏆</div>
      <h2 className="text-3xl font-bold mb-2">Game Over!</h2>
      <p className="text-slate-400 mb-8">Final Leaderboard</p>
      <div className="space-y-4 max-w-md mx-auto mb-8">
        {sorted.map((entry, index) => (
          <div key={index} className={`flex items-center justify-between p-4 rounded-xl ${index === 0 ? 'bg-gradient-to-r from-yellow-900/30 to-amber-900/30 border-2 border-yellow-500/50' : 'bg-slate-800/50 border border-slate-700'}`}>
            <div className="flex items-center gap-3">
              <span className="text-3xl">{index === 0 ? '👑' : index === 1 ? '🥈' : index === 2 ? '🥉' : `${index + 1}.`}</span>
              <span className="font-semibold text-lg">{entry.playerName}</span>
            </div>
            <div className="text-2xl font-bold text-purple-400">{entry.totalScore}</div>
          </div>
        ))}
      </div>
      {isHost && (
        <div className="text-center">
          <button
            onClick={onPlayAgain}
            disabled={generatingChallenge}
            className="px-8 py-4 bg-gradient-to-r from-purple-600 to-pink-600 rounded-xl text-xl font-semibold hover:from-purple-500 hover:to-pink-500 transition-all transform hover:scale-105 shadow-lg shadow-purple-500/25 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {generatingChallenge ? 'Generating New Game...' : 'Play Again'}
          </button>
        </div>
      )}
      {!isHost && <p className="text-center text-slate-500">Waiting for host to start a new game...</p>}
    </div>
  );
}

function isSvgResult(response) {
  return response.trim().startsWith('<svg') || response.trim().startsWith('<?xml');
}

function downloadResult(result, index) {
  const mode = result.renderMode || 'text';
  const response = result.response || '';
  const cleanContent = response.startsWith('```')
    ? response.replace(/^```(\w*)\s*/i, '').replace(/\s*```$/i, '').trim()
    : response;

  let ext = 'txt';
  let mimeType = 'text/plain';

  if (mode === 'svg' || isSvgResult(response)) {
    ext = 'svg';
    mimeType = 'image/svg+xml';
  } else if (mode === 'html' || cleanContent.startsWith('<!DOCTYPE') || cleanContent.startsWith('<html')) {
    ext = 'html';
    mimeType = 'text/html';
  }

  const filename = `result-player-${String.fromCharCode(65 + (index ?? 0))}.${ext}`;
  const blob = new Blob([cleanContent], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function sanitizeSvg(html) {
  const parser = new DOMParser();
  const doc = parser.parseFromString(html, 'text/html');
  const svg = doc.querySelector('svg');
  if (!svg) return null;
  svg.querySelectorAll('*').forEach(el => {
    Array.from(el.attributes).forEach(attr => {
      if (attr.name.startsWith('on') || attr.value.includes('javascript:')) {
        el.removeAttribute(attr.name);
      }
    });
  });
  svg.querySelectorAll('script').forEach(s => s.remove());
  return svg.outerHTML;
}

function HtmlIframeRender({ html }) {
  return (
    <iframe
      className="html-result"
      title="LLM HTML output"
      srcDoc={html}
      sandbox="allow-scripts"
      frameBorder="0"
      style={{ width: 400, height: 600, borderRadius: '0.5rem' }}
    />
  );
}

function renderResult(result) {
  const mode = result.renderMode || 'text';
  const response = result.response || '';

  if (mode === 'html') {
    const cleaned = response.startsWith('```')
      ? response.replace(/^```(\w*)\s*/i, '').replace(/\s*```$/i, '').trim()
      : response.trim();
    if (cleaned.startsWith('<!DOCTYPE') || cleaned.startsWith('<html') || cleaned.startsWith('<div')) {
      return <HtmlIframeRender html={cleaned} />;
    }
    return <div className="bg-white text-slate-900 rounded-lg p-4 whitespace-pre-wrap">{response}</div>;
  }

  if (mode === 'svg' || isSvgResult(response)) {
    const safe = sanitizeSvg(response);
    if (safe) return <div className="svg-result" dangerouslySetInnerHTML={{ __html: safe }} />;
    return <div className="bg-white text-slate-900 rounded-lg p-4 whitespace-pre-wrap">{response}</div>;
  }

  return <div className="bg-white text-slate-900 rounded-lg p-4 whitespace-pre-wrap">{response}</div>;
}

function getResultLabel(response) {
  if (isSvgResult(response)) return '🎨 SVG Art';
  if (response.startsWith('<!DOCTYPE') || response.startsWith('<html')) return '🌐 Web App';
  return response.substring(0, 100) + '...';
}
