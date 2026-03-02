<script lang="ts">
  import { onMount, onDestroy } from 'svelte';
  import { afterNavigate } from '$app/navigation';
  import { authStore } from '$lib/stores/auth';
  import {
    conversations,
    messages,
    loadingMessages,
    loadConversations,
    loadMessages,
    addMessage,
    clearUnread,
    activeConversationId,
    type Conversation,
    type Message,
  } from '$lib/stores/conversations';
  import { sendSocketMessage, socketConnected, getSocket } from '$lib/stores/socket';
  import Sidebar from '$lib/components/Sidebar.svelte';
  import { uppercaseFirst, formatTime, getOtherParticipant, errorMessage } from '$lib/utils';

  let messageInput = '';
  let error = '';
  let messagesContainer: HTMLDivElement;
  let messageTextarea: HTMLTextAreaElement;
  let currentConv: Conversation | null = null;
  let activeId = '';

  function attachMessageListener() {
    const socket = getSocket();
    if (!socket) {
      return;
    }
    socket.off('new_message');
    socket.on('new_message', (msg: Message) => {
      addMessage(msg);
    });
  }

  async function switchTo(id: string) {
    if (!id || id === activeId) {
      return;
    }
    activeId = id;
    activeConversationId.set(id);
    messageInput = '';
    error = '';
    clearUnread(id);

    try {
      const convs = await loadConversations();
      currentConv = convs.find((c) => c._id === id) ?? null;
      await loadMessages(id);
      attachMessageListener();
      messageTextarea?.focus();
    } catch (e: unknown) {
      error = errorMessage(e, 'Failed to load messages');
    }
  }

  onMount(() => {
    const id = window.location.pathname.split('/').pop() ?? '';
    switchTo(id);
  });

  // Handle navigating between conversations without a full remount.
  afterNavigate(({ to }) => {
    const id = to?.params?.id ?? '';
    switchTo(id);
  });

  $: if ($socketConnected && activeId) {
    attachMessageListener();
  }

  // Keep currentConv in sync when the conversations store updates.
  $: if (activeId) {
    currentConv = $conversations.find((c) => c._id === activeId) ?? currentConv;
  }

  onDestroy(() => {
    activeConversationId.set('');
    getSocket()?.off('new_message');
  });

  function scrollToBottom() {
    if (messagesContainer) {
      requestAnimationFrame(() => {
        messagesContainer.scrollTop = messagesContainer.scrollHeight;
      });
    }
  }

  // Scroll to bottom whenever the messages list changes.
  $: if ($messages) {
    scrollToBottom();
  }

  function sendMessage() {
    const content = messageInput.trim();
    if (!content) {
      return;
    }
    if (!$socketConnected) return;
    messageInput = '';
    sendSocketMessage(activeId, content);
  }

  function handleKeydown(e: KeyboardEvent) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  }

</script>

<div class="chat-layout">
  <Sidebar activeConversationId={activeId} />

  <main class="chat-main">
    {#if currentConv}
      {@const other = getOtherParticipant(currentConv.participants, $authStore?.id ?? '')}
      <div class="chat-header">
        <div class="chat-avatar">{uppercaseFirst(other?.username)}</div>
        <div>
          <div class="chat-username">{other?.username ?? 'Unknown'}</div>
        </div>
      </div>
    {:else}
      <div class="chat-header">
        <div class="chat-username">Loading…</div>
      </div>
    {/if}

    <div class="messages-container" bind:this={messagesContainer}>
      {#if $loadingMessages}
        <div class="no-messages"><p>Loading…</p></div>
      {:else if error}
        <div class="no-messages error-state">
          <svg width="32" height="32" viewBox="0 0 24 24" fill="none">
            <circle cx="12" cy="12" r="10" stroke="currentColor" stroke-width="1.5"/>
            <path d="M12 8v4M12 16h.01" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
          </svg>
          <p>{error}</p>
        </div>
      {:else if $messages.length === 0}
        <div class="no-messages"><p>No messages yet. Say hello!</p></div>
      {:else}
        {#each $messages as msg (msg._id)}
          {@const isMe = msg.sender._id === $authStore?.id}
          <div class="message-wrapper" class:mine={isMe}>
            {#if !isMe}
              <div class="msg-avatar">{uppercaseFirst(msg.sender.username)}</div>
            {/if}
            <div class="message" class:mine={isMe}>
              <div class="msg-content">{msg.content}</div>
              <div class="msg-time">{formatTime(msg.createdAt)}</div>
            </div>
          </div>
        {/each}
      {/if}
    </div>

    {#if !error && !$socketConnected}
      <div class="error-banner">Not connected — messages may not send</div>
    {/if}

    <div class="message-input-area">
      <textarea
        bind:this={messageTextarea}
        bind:value={messageInput}
        on:keydown={handleKeydown}
        placeholder="Type a message… (Enter to send)"
        rows="1"
        disabled={!$socketConnected}
      ></textarea>
      <button
        class="send-btn"
        aria-label="Send message"
        on:click={sendMessage}
        disabled={!messageInput.trim() || !$socketConnected}
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
          <path d="M22 2L11 13M22 2L15 22L11 13M22 2L2 9L11 13" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>
      </button>
    </div>
  </main>
</div>

<style>
  .chat-layout {
    display: flex;
    height: 100vh;
    overflow: hidden;
  }

  .chat-main {
    flex: 1;
    display: flex;
    flex-direction: column;
    overflow: hidden;
    background: var(--bg);
  }

  .chat-header {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    padding: 0.875rem 1.25rem;
    border-bottom: 1px solid var(--border);
    background: var(--bg-2);
  }

  .chat-avatar {
    width: 40px;
    height: 40px;
    border-radius: 50%;
    background: linear-gradient(135deg, var(--accent), #a78bfa);
    display: flex;
    align-items: center;
    justify-content: center;
    font-weight: 700;
    color: white;
    font-size: 1rem;
  }

  .chat-username {
    font-weight: 600;
    font-size: 1rem;
  }

  .messages-container {
    flex: 1;
    overflow-y: auto;
    padding: 1rem 1.25rem 1.5rem;
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
  }

  .no-messages {
    flex: 1;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 0.75rem;
    color: var(--text-muted);
    font-size: 0.9rem;
  }

  .error-state {
    color: var(--danger);
  }


  .message-wrapper {
    display: flex;
    align-items: flex-end;
    gap: 0.5rem;
  }

  .message-wrapper.mine {
    flex-direction: row-reverse;
  }

  .msg-avatar {
    width: 28px;
    height: 28px;
    border-radius: 50%;
    background: linear-gradient(135deg, var(--accent), #a78bfa);
    display: flex;
    align-items: center;
    justify-content: center;
    font-weight: 700;
    font-size: 0.75rem;
    color: white;
    flex-shrink: 0;
  }

  .message {
    max-width: 65%;
    background: var(--bg-3);
    border: 1px solid var(--border);
    border-radius: 16px 16px 16px 4px;
    padding: 0.625rem 0.875rem;
  }

  .message.mine {
    background: var(--accent);
    border-color: var(--accent);
    border-radius: 16px 16px 4px 16px;
  }

  .msg-content {
    font-size: 0.9375rem;
    line-height: 1.5;
    word-break: break-word;
  }

  .message.mine .msg-content { color: white; }

  .msg-time {
    font-size: 0.6875rem;
    color: var(--text-muted);
    margin-top: 0.25rem;
    text-align: right;
  }

  .message.mine .msg-time { color: rgba(255,255,255,0.7); }

  .error-banner {
    background: rgba(255, 77, 109, 0.1);
    border-top: 1px solid rgba(255, 77, 109, 0.3);
    color: var(--danger);
    padding: 0.5rem 1.25rem;
    font-size: 0.875rem;
  }

  .message-input-area {
    display: flex;
    align-items: flex-end;
    gap: 0.75rem;
    padding: 1rem 1.25rem;
    border-top: 1px solid var(--border);
    background: var(--bg-2);
  }

  textarea {
    flex: 1;
    background: var(--bg-3);
    border: 1px solid var(--border);
    border-radius: 20px;
    padding: 0.625rem 1rem;
    color: var(--text);
    outline: none;
    resize: none;
    max-height: 120px;
    line-height: 1.5;
    transition: border-color 0.2s;
  }

  textarea:focus { border-color: var(--accent); }

  .send-btn {
    width: 42px;
    height: 42px;
    border-radius: 50%;
    background: var(--accent);
    border: none;
    color: white;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    transition: background 0.2s, transform 0.15s, opacity 0.2s;
  }

  .send-btn:hover:not(:disabled) {
    background: var(--accent-hover);
    transform: scale(1.05);
  }

  .send-btn:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }
</style>
