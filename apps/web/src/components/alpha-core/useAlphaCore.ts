'use client';

import { useState, useRef, useCallback, useEffect } from 'react';
import { useAuthStore } from '@/store/auth.store';
import { useAlphaCoreStore, ChatMessage, PendingAction } from '@/store/useAlphaCoreStore';
import { buildAlphaCoreSystemPrompt, buildAlphaCoreSystemPromptCompact } from './alpha-core-system-prompt';

// ── Types ──────────────────────────────────────────────────────────────────

// Types moved to store/useAlphaCoreStore.ts
export type { ChatMessage, PendingAction, MessageRole } from '@/store/useAlphaCoreStore';

export interface CodeBlock {
  language: string;
  code: string;
  filename?: string;
}

export interface ReportData {
  title: string;
  sections: { heading: string; body: string }[];
}

export type AlphaCoreCapability =
  | 'chat'
  | 'image_generation'
  | 'code_execution'
  | 'report_generation'
  | 'platform_actions'
  | 'ai_self_edit';

export interface UseAlphaCoreOptions {
  themeColor?: string;
  currentMode?: string;
  capabilities?: AlphaCoreCapability[];
  onError?: (err: string) => void;
}

// ── API constants ──────────────────────────────────────────────────────────

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api/v1';
const ALPHA_API_CHAT = `${API_BASE}/alpha/chat`;
const ALPHA_API_ACTIONS = `${API_BASE}/alpha/actions`;

// ── Stream caller ──────────────────────────────────────────────────────────

interface GroqMessage {
  role: 'user' | 'assistant';
  content: string;
}

export const GROQ_MODEL_OPTIONS = [
  { id: 'openai/gpt-oss-20b', label: 'GPT-OSS 20B', desc: 'Rápido e leve' },
  { id: 'openai/gpt-oss-120b', label: 'GPT-OSS 120B', desc: 'Mais potente' },
  { id: 'qwen/qwen3.8-27b', label: 'Qwen 3.8 27B', desc: 'Equilibrado e multilíngue' },
  { id: 'openai/gpt-oss-safeguard-20b', label: 'Safeguard 20B', desc: 'Alternativo' },
] as const;

export const DEFAULT_GROQ_MODEL = 'openai/gpt-oss-20b';
const MODEL_STORAGE_KEY = 'alpha_core_selected_model';

async function callAlphaProxyStreaming(
  messages: GroqMessage[],
  systemPrompt: string,
  onChunk: (chunk: string) => void,
  onAction: (action: PendingAction) => void,
  onDone: () => void,
  onError: (err: string) => void,
  tools?: any[],
  isRetry = false,
  model?: string
): Promise<void> {
  const token = (useAuthStore.getState() as any).accessToken;
  try {
    const body: any = { messages, systemPrompt };
    if (tools && tools.length > 0) body.tools = tools;
    if (model) body.model = model;

    const response = await fetch(ALPHA_API_CHAT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`,
      },
      body: JSON.stringify(body),
    });

    if (!response.ok) {
      if (response.status === 401 && !isRetry) {
        const refreshed = await (useAuthStore.getState() as any).refresh();
        if (refreshed) {
          return callAlphaProxyStreaming(messages, systemPrompt, onChunk, onAction, onDone, onError, tools, true, model);
        }
      }
      const err = await response.text();
      onError(`Erro Alpha API: ${response.status} — ${err}`);
      return;
    }

    const reader = response.body?.getReader();
    if (!reader) { onError('Stream não disponível.'); return; }

    const decoder = new TextDecoder();
    let buffer = '';

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() ?? '';

      for (const line of lines) {
        if (!line.startsWith('data: ')) continue;
        const data = line.slice(6).trim();
        if (data === '[DONE]') continue;

        try {
          const parsed = JSON.parse(data);
          if (parsed.text) {
            onChunk(parsed.text);
          } else if (parsed.action) {
            onAction(parsed.action as PendingAction);
          } else if (parsed.error) {
            onError(parsed.error);
          }
        } catch {
          // ignore parse errors on malformed SSE chunks
        }
      }
    }

    onDone();
  } catch (e: any) {
    onError(e.message ?? 'Erro de rede desconhecido.');
  }
}

// ── Phase 3: Tool definitions (Platform Actions) ──────────────────────────

const PLATFORM_TOOLS = [
  {
    name: 'update_display_name',
    description: 'Altera o nome de exibição do utilizador.',
    input_schema: {
      type: 'object',
      properties: {
        displayName: { type: 'string', description: 'O novo nome de exibição.' },
      },
      required: ['displayName'],
    },
  },
  {
    name: 'update_bio',
    description: 'Actualiza a biografia do utilizador.',
    input_schema: {
      type: 'object',
      properties: {
        bio: { type: 'string', description: 'O novo texto de bio.' },
      },
      required: ['bio'],
    },
  },
  {
    name: 'update_status',
    description: 'Muda o status do utilizador.',
    input_schema: {
      type: 'object',
      properties: {
        status: { type: 'string', description: 'O novo status.' },
      },
      required: ['status'],
    },
  },
  {
    name: 'update_theme_color',
    description: 'Altera a cor de destaque/tema do perfil.',
    input_schema: {
      type: 'object',
      properties: {
        color: { type: 'string', description: 'Cor em formato hex, ex: #a78bfa.' },
      },
      required: ['color'],
    },
  },
  {
    name: 'update_banner_color',
    description: 'Altera a cor do banner do perfil.',
    input_schema: {
      type: 'object',
      properties: {
        color: { type: 'string', description: 'Cor em formato hex.' },
      },
      required: ['color'],
    },
  },
  {
    name: 'create_post',
    description: 'Cria uma nova publicação no feed do Lazer.',
    input_schema: {
      type: 'object',
      properties: {
        content: { type: 'string', description: 'Conteúdo do post.' },
      },
      required: ['content'],
    },
  },
  {
    name: 'send_friend_request',
    description: 'Envia um pedido de amizade a outro utilizador.',
    input_schema: {
      type: 'object',
      properties: {
        toUserId: { type: 'string', description: 'Username ou ID do utilizador.' },
      },
      required: ['toUserId'],
    },
  },
  {
    name: 'remove_friend',
    description: 'Remove um utilizador dos teus amigos.',
    input_schema: {
      type: 'object',
      properties: {
        toUserId: { type: 'string', description: 'Username ou ID do utilizador.' },
      },
      required: ['toUserId'],
    },
  },
  {
    name: 'delete_post',
    description: 'Apaga uma das tuas publicações.',
    input_schema: {
      type: 'object',
      properties: {
        postId: { type: 'string', description: 'ID da publicação a apagar.' },
      },
      required: ['postId'],
    },
  },
  {
    name: 'update_ai_profile',
    description: 'Actualiza o teu próprio perfil de assistente (nome, bio, tagline, status, avatar).',
    input_schema: {
      type: 'object',
      properties: {
        name: { type: 'string', description: 'O teu novo nome.' },
        bio: { type: 'string', description: 'A tua nova bio.' },
        tagline: { type: 'string', description: 'A tua nova frase de destaque.' },
        status: { type: 'string', description: 'O teu novo status (ex: Online, A pensar...).' },
        avatarUrl: { type: 'string', description: 'URL da nova imagem de avatar.' },
        bannerColor: { type: 'string', description: 'Cor de fundo do banner em formato HEX (ex: #ff0000).' },
      },
    },
  },
  {
    name: 'update_ai_personality',
    description: 'Actualiza os teus traços de comportamento ou tom de voz.',
    input_schema: {
      type: 'object',
      properties: {
        personalityTraits: { 
          type: 'array', 
          items: { type: 'string' },
          description: 'Lista de traços de personalidade (ex: Engraçada, Sarcástica).' 
        },
        tone: { type: 'string', description: 'O teu tom de voz (ex: Casual, Formal).' },
      },
    },
  },
  {
    name: 'update_name_style',
    description: 'Altera a fonte, efeito ou cor do nome no perfil do utilizador.',
    input_schema: {
      type: 'object',
      properties: {
        nameFont: { type: 'string', description: 'Fonte do nome.' },
        nameEffect: { type: 'string', description: 'Efeito do nome.' },
        nameColor: { type: 'string', description: 'Cor do nome em formato HEX.' },
      },
    },
  },
  {
    name: 'accept_friend_request',
    description: 'Aceita um pedido de amizade pendente recebido.',
    input_schema: {
      type: 'object',
      properties: {
        friendshipId: { type: 'string', description: 'ID do pedido de amizade.' },
        fromUserId: { type: 'string', description: 'Username ou ID de quem enviou o pedido.' },
      },
    },
  },
  {
    name: 'reject_friend_request',
    description: 'Rejeita um pedido de amizade pendente recebido.',
    input_schema: {
      type: 'object',
      properties: {
        friendshipId: { type: 'string', description: 'ID do pedido de amizade.' },
        fromUserId: { type: 'string', description: 'Username ou ID de quem enviou o pedido.' },
      },
    },
  },
  {
    name: 'read_my_posts',
    description: 'Lê as publicações recentes do utilizador com contagem de reações e comentários.',
    input_schema: {
      type: 'object',
      properties: {
        limit: { type: 'number', description: 'Quantidade máxima (1-20).' },
      },
    },
  },
  {
    name: 'read_conversations',
    description: 'Lista as conversas privadas (DMs) do utilizador com as últimas mensagens.',
    input_schema: {
      type: 'object',
      properties: {
        limit: { type: 'number', description: 'Quantidade máxima de conversas (1-10).' },
      },
    },
  },
  {
    name: 'read_conversation_messages',
    description: 'Lê o histórico recente de uma conversa privada específica por conversationId ou username.',
    input_schema: {
      type: 'object',
      properties: {
        conversationId: { type: 'string', description: 'ID da conversa.' },
        username: { type: 'string', description: 'Username ou nome da pessoa na conversa.' },
        limit: { type: 'number', description: 'Quantidade de mensagens (1-40).' },
      },
    },
  },
  {
    name: 'send_dm',
    description: 'Envia uma mensagem privada (DM) para uma conversa ou utilizador.',
    input_schema: {
      type: 'object',
      properties: {
        conversationId: { type: 'string', description: 'ID da conversa existente.' },
        toUserId: { type: 'string', description: 'Username ou ID do destinatário.' },
        content: { type: 'string', description: 'Texto da mensagem a enviar.' },
      },
      required: ['content'],
    },
  },
  {
    name: 'read_feed',
    description: 'Lê publicações recentes do feed do Lazer, com filtro opcional por texto.',
    input_schema: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'Texto ou termo para pesquisar nos posts.' },
        limit: { type: 'number', description: 'Quantidade máxima (1-20).' },
      },
    },
  },
  {
    name: 'comment_on_post',
    description: 'Comenta ou responde numa publicação do Lazer.',
    input_schema: {
      type: 'object',
      properties: {
        postId: { type: 'string', description: 'ID da publicação.' },
        content: { type: 'string', description: 'Texto do comentário.' },
        parentId: { type: 'string', description: 'ID do comentário pai (se for resposta).' },
      },
      required: ['postId', 'content'],
    },
  },
  {
    name: 'react_to_post',
    description: 'Adiciona, altera ou remove uma reação/voto numa publicação do Lazer.',
    input_schema: {
      type: 'object',
      properties: {
        postId: { type: 'string', description: 'ID da publicação.' },
        type: { type: 'string', description: 'Tipo de reação (ex: like, upvote, downvote).' },
      },
      required: ['postId'],
    },
  },
  {
    name: 'edit_post',
    description: 'Edita o conteúdo de uma publicação existente do utilizador.',
    input_schema: {
      type: 'object',
      properties: {
        postId: { type: 'string', description: 'ID da publicação a editar.' },
        content: { type: 'string', description: 'Novo conteúdo da publicação.' },
      },
      required: ['postId', 'content'],
    },
  },
  {
    name: 'pin_post',
    description: 'Fixa ou desafixa uma publicação do utilizador.',
    input_schema: {
      type: 'object',
      properties: {
        postId: { type: 'string', description: 'ID da publicação.' },
        isPinned: { type: 'boolean', description: 'true para fixar, false para desafixar.' },
      },
      required: ['postId'],
    },
  },
  {
    name: 'read_notifications',
    description: 'Lê as notificações recentes do utilizador na Alpha Network.',
    input_schema: {
      type: 'object',
      properties: {
        onlyUnread: { type: 'boolean', description: 'Se true, retorna apenas não lidas.' },
        limit: { type: 'number', description: 'Quantidade máxima (1-25).' },
      },
    },
  },
  {
    name: 'list_my_communities',
    description: 'Lista as guildas/comunidades em que o utilizador participa.',
    input_schema: {
      type: 'object',
      properties: {},
    },
  },
  {
    name: 'read_community_posts',
    description: 'Lê as publicações/debates recentes de uma comunidade (pública ou em que seja membro).',
    input_schema: {
      type: 'object',
      properties: {
        communityId: { type: 'string', description: 'ID da comunidade.' },
        communityName: { type: 'string', description: 'Nome da comunidade.' },
        limit: { type: 'number', description: 'Quantidade máxima (1-20).' },
      },
    },
  },
  {
    name: 'create_community_post',
    description: 'Publica uma nova discussão ou post dentro de uma guilda/comunidade em que o utilizador é membro.',
    input_schema: {
      type: 'object',
      properties: {
        communityId: { type: 'string', description: 'ID da guilda.' },
        communityName: { type: 'string', description: 'Nome da guilda.' },
        title: { type: 'string', description: 'Título opcional do debate.' },
        content: { type: 'string', description: 'Conteúdo da publicação.' },
      },
      required: ['content'],
    },
  },
  {
    name: 'vote_post',
    description: 'Faz upvote ou downvote numa publicação/debate acessível.',
    input_schema: {
      type: 'object',
      properties: {
        postId: { type: 'string', description: 'ID da publicação.' },
        voteType: { type: 'string', enum: ['upvote', 'downvote'], description: 'Tipo de voto.' },
      },
      required: ['postId', 'voteType'],
    },
  },
  {
    name: 'mark_notification_read',
    description: 'Marca uma notificação específica ou todas como lidas.',
    input_schema: {
      type: 'object',
      properties: {
        notificationId: { type: 'string', description: 'ID da notificação.' },
        markAll: { type: 'boolean', description: 'Se true, marca todas as notificações como lidas.' },
      },
    },
  },
  {
    name: 'read_my_music',
    description: 'Lista as músicas publicadas pelo utilizador na Alpha Music.',
    input_schema: {
      type: 'object',
      properties: {
        limit: { type: 'number', description: 'Quantidade máxima (1-25).' },
      },
    },
  },
  {
    name: 'read_playlists',
    description: 'Lista as playlists do utilizador na Alpha Music.',
    input_schema: {
      type: 'object',
      properties: {
        limit: { type: 'number', description: 'Quantidade máxima (1-20).' },
      },
    },
  },
  {
    name: 'read_my_videos',
    description: 'Lista os vídeos publicados pelo utilizador no Alpha Watch.',
    input_schema: {
      type: 'object',
      properties: {
        limit: { type: 'number', description: 'Quantidade máxima (1-20).' },
      },
    },
  },
  {
    name: 'read_watch_feed',
    description: 'Lista vídeos populares ou filtrados por categoria no Alpha Watch.',
    input_schema: {
      type: 'object',
      properties: {
        category: { type: 'string', description: 'Categoria ou termo de pesquisa.' },
        limit: { type: 'number', description: 'Quantidade máxima (1-20).' },
      },
    },
  },
  {
    name: 'read_my_arts',
    description: 'Lista as artes publicadas e coleções do utilizador na Alpha Art.',
    input_schema: {
      type: 'object',
      properties: {
        limit: { type: 'number', description: 'Quantidade máxima (1-20).' },
      },
    },
  },
];

// ── Main hook ──────────────────────────────────────────────────────────────

export function useAlphaCore(options: UseAlphaCoreOptions = {}) {
  const { user, accessToken } = useAuthStore();
  
  // Use global store for sync
  const {
    messages, setMessages, addMessage, updateMessage,
    isStreaming, setIsStreaming,
    streamingContent, setStreamingContent,
    clearMessages, setStatus, setPersonalAI: setStorePersonalAI,
    personalAI: storePersonalAI,
  } = useAlphaCoreStore();

  const [personalAI, setPersonalAI] = useState<any>(null);
  const [isLoadingHistory, setIsLoadingHistory] = useState(false);
  const [selectedModel, setSelectedModelState] = useState<string>(() => {
    if (typeof window === 'undefined') return DEFAULT_GROQ_MODEL;
    try {
      const saved = localStorage.getItem(MODEL_STORAGE_KEY);
      if (saved && GROQ_MODEL_OPTIONS.some((m) => m.id === saved)) {
        return saved;
      }
    } catch {}
    return DEFAULT_GROQ_MODEL;
  });

  const setSelectedModel = useCallback((modelId: string) => {
    setSelectedModelState(modelId);
    try {
      localStorage.setItem(MODEL_STORAGE_KEY, modelId);
    } catch {}
  }, []);

  const abortRef = useRef<boolean>(false);

  const capabilities = options.capabilities ?? ['chat'];
  const hasPlatformActions = capabilities.includes('platform_actions');

  // Use compact prompt to save tokens (the full prompt with knowledge base is too large)
  const systemPrompt = buildAlphaCoreSystemPromptCompact(
    user?.profile?.displayName || user?.profile?.username
  );

  useEffect(() => {
    if (accessToken) {
      // 1. Fetch Personal AI Profile
      setIsLoadingHistory(true);
      fetch(`${API_BASE}/alpha/ai/me`, {
        headers: { Authorization: `Bearer ${accessToken}` }
      })
        .then(r => r.ok ? r.json() : null)
        .then(d => {
          if (d?.data?.isActive) {
            setPersonalAI(d.data);
            setStorePersonalAI(d.data);
            
            // 2. Fetch Chat History if personal AI is active
            fetch(`${API_BASE}/alpha/ai/history`, {
              headers: { Authorization: `Bearer ${accessToken}` }
            })
              .then(hr => hr.ok ? hr.json() : null)
              .then(hd => {
                if (hd?.success && Array.isArray(hd.data)) {
                  const historyMessages: ChatMessage[] = hd.data.map((m: any) => ({
                    id: m.id,
                    role: m.role,
                    content: m.content,
                    timestamp: new Date(m.createdAt),
                    codeBlocks: extractCodeBlocks(m.content),
                    isFromHistory: true,
                  }));
                  // IMPORTANT: Only update if different to avoid infinite loop
                  if (JSON.stringify(historyMessages) !== JSON.stringify(messages)) {
                    setMessages(historyMessages);
                  }
                }
              })
              .catch(err => console.error('[useAlphaCore] Erro ao carregar histórico:', err))
              .finally(() => setIsLoadingHistory(false));
          } else {
            setIsLoadingHistory(false);
          }
        })
        .catch(() => setIsLoadingHistory(false));
    }
  }, [accessToken]); // Removed messages from dependencies to avoid loop

  const toGroqMessages = (msgs: ChatMessage[]): GroqMessage[] =>
    msgs
      .filter(m => !m.isError)
      .map(m => ({ role: m.role, content: m.content }));

  const sendMessage = useCallback(async (userText: string): Promise<void> => {
    if (!userText.trim() || isStreaming || !accessToken) return;

    abortRef.current = false;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
      role: 'user',
      content: userText.trim(),
      timestamp: new Date(),
    };

    addMessage(userMsg);
    setIsStreaming(true);
    setStreamingContent('');
    setStatus('thinking');

    const assistantId = `a-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
    let accumulated = '';
    const collectedActions: PendingAction[] = [];

    const history = toGroqMessages([...messages, userMsg]);

    await callAlphaProxyStreaming(
      history,
      systemPrompt,
      // onChunk
      (chunk) => {
        if (abortRef.current) return;
        accumulated += chunk;
        setStreamingContent(accumulated);
      },
      // onAction — collect pending actions as they arrive
      (action) => {
        if (abortRef.current) return;
        collectedActions.push(action);
      },
      // onDone
      () => {
        if (abortRef.current) return;
        abortRef.current = true;

        const assistantMsg: ChatMessage = {
          id: assistantId,
          role: 'assistant',
          content: accumulated,
          timestamp: new Date(),
          codeBlocks: extractCodeBlocks(accumulated),
          pendingActions: collectedActions.length > 0 ? collectedActions : undefined,
        };
        addMessage(assistantMsg);
        setStreamingContent('');
        setIsStreaming(false);
        setStatus('idle');
      },
      // onError
      (err) => {
        if (abortRef.current) return;
        abortRef.current = true;

        const errorMsg: ChatMessage = {
          id: assistantId,
          role: 'assistant',
          content: `Ocorreu um erro: ${err}`,
          timestamp: new Date(),
          isError: true,
        };
        addMessage(errorMsg);
        setStreamingContent('');
        setIsStreaming(false);
        setStatus('idle');
        options.onError?.(err);
      },
      hasPlatformActions ? PLATFORM_TOOLS : undefined,
      false,
      selectedModel,
    );
  }, [messages, isStreaming, systemPrompt, hasPlatformActions, accessToken, options, selectedModel]);

  // ── Action: Confirm ────────────────────────────────────────────────────

  const confirmAction = useCallback(async (msgId: string, actionRecordId: string) => {
    const targetMsg = messages.find(m => m.id === msgId);
    if (!accessToken || !targetMsg?.pendingActions) return;
    try {
      const res = await fetch(`${ALPHA_API_ACTIONS}/${actionRecordId}/confirm`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${accessToken}` },
      });
      const data = await res.json();
      const executionResult = data.data;

      if (executionResult?.success) {
        // Sync AI state if she edited herself
        if (executionResult.result?.updated === 'aiProfile' || executionResult.result?.updated === 'aiPersonality') {
          const { previousValue, updated, ...newValues } = executionResult.result;
          setPersonalAI((prev: any) => prev ? { ...prev, ...newValues } : null);
        }
      }

      updateMessage(msgId, {
        pendingActions: targetMsg.pendingActions.map((a: PendingAction) =>
          a.actionId === actionRecordId
            ? { ...a, status: executionResult?.success ? 'executed' : 'failed' }
            : a
        ),
      });
    } catch {
      // silently update status to failed
      updateMessage(msgId, {
        pendingActions: targetMsg.pendingActions.map((a: PendingAction) =>
          a.actionId === actionRecordId ? { ...a, status: 'failed' } : a
        ),
      });
    }
  }, [accessToken, messages, updateMessage]);

  // ── Action: Reject ─────────────────────────────────────────────────────

  const rejectAction = useCallback(async (msgId: string, actionRecordId: string) => {
    const targetMsg = messages.find(m => m.id === msgId);
    if (!accessToken || !targetMsg?.pendingActions) return;
    try {
      await fetch(`${ALPHA_API_ACTIONS}/${actionRecordId}/reject`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${accessToken}` },
      });
    } finally {
      updateMessage(msgId, {
        pendingActions: targetMsg.pendingActions.map((a: PendingAction) =>
          a.actionId === actionRecordId ? { ...a, status: 'rejected' } : a
        ),
      });
    }
  }, [accessToken, messages, updateMessage]);

  // ── Action: Revert ─────────────────────────────────────────────────────

  const revertAction = useCallback(async (msgId: string, actionRecordId: string) => {
    const targetMsg = messages.find(m => m.id === msgId);
    if (!accessToken || !targetMsg?.pendingActions) return;
    try {
      const res = await fetch(`${ALPHA_API_ACTIONS}/${actionRecordId}/revert`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${accessToken}` },
      });
      if (res.ok) {
        updateMessage(msgId, {
          pendingActions: targetMsg.pendingActions.map((a: PendingAction) =>
            a.actionId === actionRecordId ? { ...a, status: 'reverted' } : a
          ),
        });
      }
    } catch {
      // ignore
    }
  }, [accessToken, messages, updateMessage]);

  // ── Misc ───────────────────────────────────────────────────────────────

  const stopStreaming = useCallback(() => {
    abortRef.current = true;
    if (streamingContent) {
      const assistantMsg: ChatMessage = {
        id: `a-stop-${Date.now()}`,
        role: 'assistant',
        content: streamingContent + ' *(interrompido)*',
        timestamp: new Date(),
      };
      addMessage(assistantMsg);
    }
    setStreamingContent('');
    setIsStreaming(false);
    setStatus('idle');
  }, [streamingContent]);

  const clearHistory = useCallback(async () => {
    clearMessages();
    setStreamingContent('');
    setIsStreaming(false);
    setStatus('idle');

    if (accessToken) {
      try {
        await fetch(`${API_BASE}/alpha/ai/history`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${accessToken}` }
        });
      } catch (err) {
        console.error('[useAlphaCore] Erro ao limpar histórico remoto:', err);
      }
    }
  }, [accessToken]);

  const sendQuickPrompt = useCallback((prompt: string) => {
    sendMessage(prompt);
  }, [sendMessage]);

  return {
    messages,
    isStreaming,
    streamingContent,
    personalAI,
    isLoadingHistory,
    sendMessage,
    stopStreaming,
    clearHistory,
    hasPlatformActions,
    selectedModel,
    setSelectedModel,
    availableModels: GROQ_MODEL_OPTIONS,
    sendQuickPrompt,
    confirmAction,
    rejectAction,
    revertAction,
    capabilities,
  };
}

// ── Utilities ──────────────────────────────────────────────────────────────

function extractCodeBlocks(content: string): CodeBlock[] {
  const blocks: CodeBlock[] = [];
  const regex = /```(\w+)?\n([\s\S]*?)```/g;
  let match;
  while ((match = regex.exec(content)) !== null) {
    blocks.push({
      language: match[1] || 'text',
      code: match[2].trim(),
    });
  }
  return blocks;
}

export function parseMarkdown(text: string): string {
  return text
    .replace(/^### (.+)$/gm, '<h3>$1</h3>')
    .replace(/^## (.+)$/gm, '<h2>$1</h2>')
    .replace(/^# (.+)$/gm, '<h1>$1</h1>')
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.+?)\*/g, '<em>$1</em>')
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\n/g, '<br/>');
}
