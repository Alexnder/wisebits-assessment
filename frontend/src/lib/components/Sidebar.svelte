<script lang="ts">
  import { onMount, onDestroy } from 'svelte';
  import { goto } from '$app/navigation';
  import { authStore } from '$lib/stores/auth';
  import { api } from '$lib/api';
  import {
    conversations,
    loadConversations,
    createConversation,
    addConversation,
    unreadCounts,
    type Conversation,
    type User,
  } from '$lib/stores/conversations';
  import { getSocket, socketConnected } from '$lib/stores/socket';
  import { usersWithStories } from '$lib/stores/stories';
  import StoriesBar from './StoriesBar.svelte';
  import { uppercaseFirst, formatTime, getOtherParticipant, errorMessage } from '$lib/utils';

  export let activeConversationId: string | undefined = undefined;

  type Panel = 'conversations' | 'users';
  let activePanel: Panel = 'conversations';

  let users: User[] = [];
  let userSearch = '';
  let onlyWithStories = false;
  let loadingUsers = false;

  $: displayedUsers = onlyWithStories
    ? users.filter((u) => $usersWithStories.has(u._id))
    : users;
  let loadingConvs = true;
  let error = '';

  let searchDebounce: ReturnType<typeof setTimeout>;
  $: {
    clearTimeout(searchDebounce);
    searchDebounce = setTimeout(() => fetchUsers(userSearch), 300);
  }

  function attachListener() {
    const socket = getSocket();
    if (!socket) return;
    socket.off('new_conversation');
    socket.on('new_conversation', (conv: Conversation) => {
      addConversation(conv);
    });
  }

  onMount(async () => {
    loadingConvs = true;
    try {
      await loadConversations();
    } catch {
      // Auth errors are handled by the layout redirect; ignore here.
    } finally {
      loadingConvs = false;
    }
    attachListener();
  });

  // Re-attach on reconnect.
  $: if ($socketConnected) {
    attachListener();
  }

  onDestroy(() => {
    getSocket()?.off('new_conversation');
  });

  async function fetchUsers(search = '') {
    if (activePanel !== 'users') {
      return;
    }
    loadingUsers = true;
    error = '';
    try {
      const query = search.trim() ? `?search=${encodeURIComponent(search.trim())}` : '';
      users = await api.get<User[]>(`/users${query}`);
    } catch (e: unknown) {
      error = errorMessage(e, 'Failed to load users');
    } finally {
      loadingUsers = false;
    }
  }

  async function switchToUsers() {
    activePanel = 'users';
    await fetchUsers(userSearch);
  }

  async function startChat(userId: string) {
    try {
      const conv = await createConversation(userId);
      activePanel = 'conversations';
      goto(`/chat/${conv._id}`);
    } catch (e: unknown) {
      error = errorMessage(e, 'Failed to start chat');
    }
  }
</script>

<aside class="sidebar">
  <!-- Header -->
  <div class="sidebar-header">
    <div class="brand">
      <svg width="28" height="28" viewBox="0 0 40 40" fill="none">
        <rect width="40" height="40" rx="10" fill="#6c63ff"/>
        <path d="M10 14h20M10 20h14M10 26h10" stroke="white" stroke-width="2.5" stroke-linecap="round"/>
      </svg>
      <span>ChatApp</span>
    </div>
    <div class="header-right">
      {#if $authStore}
        <span class="current-user">@{$authStore.username}</span>
      {/if}
      <button
        class="logout-btn"
        aria-label="Logout"
        on:click={() => { authStore.logout(); goto('/login'); }}
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
          <path d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>
      </button>
    </div>
  </div>

  <StoriesBar />

  <!-- Panel tabs -->
  <div class="tabs">
    <button
      class="tab"
      class:active={activePanel === 'conversations'}
      on:click={() => { activePanel = 'conversations'; }}
    >
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none">
        <path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
      </svg>
      Chats
    </button>
    <button
      class="tab"
      class:active={activePanel === 'users'}
      on:click={switchToUsers}
    >
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none">
        <path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2M9 11a4 4 0 100-8 4 4 0 000 8zM23 21v-2a4 4 0 00-3-3.87M16 3.13a4 4 0 010 7.75" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
      </svg>
      Users
    </button>
  </div>

  <!-- Conversations panel -->
  {#if activePanel === 'conversations'}
    <div class="panel-content">
      {#if loadingConvs}
        <p class="hint">Loading…</p>
      {:else if $conversations.length === 0}
        <p class="hint">No conversations yet.<br/>Go to Users to start chatting.</p>
      {:else}
        {#each $conversations as conv (conv._id)}
          {@const other = getOtherParticipant(conv.participants, $authStore?.id ?? '')}
          {@const unread = $unreadCounts.get(conv._id) ?? 0}
          <a
            href="/chat/{conv._id}"
            class="row conv-row"
            class:active={conv._id === activeConversationId}
            class:has-unread={unread > 0}
          >
            <div class="avatar">{uppercaseFirst(other?.username)}</div>
            <div class="row-info">
              <div class="row-top">
                <span class="row-name">{other?.username ?? 'Unknown'}</span>
                <div class="row-top-right">
                  {#if unread > 0}
                    <span class="unread-badge">{unread > 99 ? '99+' : unread}</span>
                  {:else if conv.lastMessage}
                    <span class="time">{formatTime(conv.lastMessage.createdAt)}</span>
                  {/if}
                </div>
              </div>
              <span class="last-msg" class:last-msg-unread={unread > 0}>
                {conv.lastMessage?.content ?? 'No messages yet'}
              </span>
            </div>
          </a>
        {/each}
      {/if}
    </div>
  {/if}

  <!-- Users panel -->
  {#if activePanel === 'users'}
    <div class="user-search-box">
      <div class="user-search-input-wrap">
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" class="user-search-icon">
        <circle cx="11" cy="11" r="8" stroke="currentColor" stroke-width="2"/>
        <path d="m21 21-4.35-4.35" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
      </svg>
      <input
        type="text"
        placeholder="Search by username…"
        bind:value={userSearch}
      />
      </div>
      <button
        class="refresh-btn"
        aria-label="Refresh users"
        on:click={() => fetchUsers(userSearch)}
        disabled={loadingUsers}
      >
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" class:spinning={loadingUsers}>
          <path d="M23 4v6h-6M1 20v-6h6" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
          <path d="M3.51 9a9 9 0 0114.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0020.49 15" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>
      </button>
    </div>
    <label class="stories-filter">
      <input type="checkbox" bind:checked={onlyWithStories} />
      <span class="stories-filter-label">
        <span class="stories-filter-dot"></span>
        Only users with stories
      </span>
    </label>
    <div class="panel-content">
      {#if loadingUsers}
        <p class="hint">Loading…</p>
      {:else if error}
        <p class="hint" style="color: var(--danger)">{error}</p>
      {:else if displayedUsers.length === 0}
        <p class="hint">
          {#if onlyWithStories}
            No users with active stories.
          {:else if userSearch}
            No users match your search.
          {:else}
            No other users found.
          {/if}
        </p>
      {:else}
        {#each displayedUsers as user (user._id)}
          <button class="row" on:click={() => startChat(user._id)}>
            <div class="avatar" class:avatar-has-story={$usersWithStories.has(user._id)}>
              {uppercaseFirst(user.username)}
              {#if $usersWithStories.has(user._id)}
                <span class="story-dot" title="Has an active story"></span>
              {/if}
            </div>
            <div class="row-info">
              <div class="row-top">
                <span class="row-name">{user.username}</span>
                {#if $usersWithStories.has(user._id)}
                  <span class="story-badge">● story</span>
                {/if}
              </div>
              <span class="row-sub">{user.email}</span>
            </div>
          </button>
        {/each}
      {/if}
    </div>
  {/if}

</aside>

<style>
  .sidebar {
    width: 300px;
    flex-shrink: 0;
    background: var(--bg-2);
    border-right: 1px solid var(--border);
    display: flex;
    flex-direction: column;
    overflow: hidden;
  }

  .sidebar-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0.875rem 1rem 0.75rem;
    border-bottom: 1px solid var(--border);
  }

  .brand {
    display: flex;
    align-items: center;
    gap: 0.625rem;
    font-weight: 700;
    font-size: 1.125rem;
  }

  .header-right {
    display: flex;
    align-items: center;
    gap: 0.5rem;
  }

  .current-user {
    font-size: 0.8rem;
    font-weight: 600;
    color: var(--accent);
    background: rgba(108, 99, 255, 0.12);
    padding: 0.2rem 0.5rem;
    border-radius: 20px;
    max-width: 90px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .logout-btn {
    background: none;
    border: none;
    color: var(--text-muted);
    padding: 0.375rem;
    border-radius: var(--radius-sm);
    display: flex;
    transition: color 0.2s, background 0.2s;
  }

  .logout-btn:hover {
    color: var(--danger);
    background: rgba(255, 77, 109, 0.1);
  }

  /* Tabs */
  .tabs {
    display: flex;
    border-bottom: 1px solid var(--border);
  }

  .tab {
    flex: 1;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 0.375rem;
    padding: 0.625rem 0;
    background: none;
    border: none;
    color: var(--text-muted);
    font-size: 0.875rem;
    font-weight: 500;
    cursor: pointer;
    border-bottom: 2px solid transparent;
    transition: color 0.15s, border-color 0.15s;
  }

  .tab:hover {
    color: var(--text);
  }

  .tab.active {
    color: var(--accent);
    border-bottom-color: var(--accent);
  }

  .refresh-btn {
    background: none;
    border: none;
    color: var(--text-muted);
    padding: 0.25rem;
    border-radius: var(--radius-sm);
    display: flex;
    transition: color 0.2s, background 0.2s;
  }

  .refresh-btn:hover:not(:disabled) {
    color: var(--accent);
    background: rgba(108, 99, 255, 0.1);
  }

  .refresh-btn:disabled {
    opacity: 0.4;
    cursor: not-allowed;
  }

  @keyframes spin {
    to { transform: rotate(360deg); }
  }

  .spinning {
    animation: spin 0.7s linear infinite;
  }

  /* User search */
  .user-search-box {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    padding: 0.5rem 0.75rem;
    border-bottom: 1px solid var(--border);
  }

  .user-search-input-wrap {
    position: relative;
    flex: 1;
  }

  .user-search-icon {
    position: absolute;
    left: 0.75rem;
    top: 50%;
    transform: translateY(-50%);
    color: var(--text-muted);
    pointer-events: none;
  }

  .user-search-box input {
    width: 100%;
    background: var(--bg-3);
    border: 1px solid var(--border);
    border-radius: 16px;
    padding: 0.4rem 0.75rem 0.4rem 2rem;
    color: var(--text);
    outline: none;
    font-size: 0.8125rem;
    transition: border-color 0.2s;
  }

  .user-search-box input:focus {
    border-color: var(--accent);
  }

  /* Panel content */
  .panel-content {
    flex: 1;
    overflow-y: auto;
    padding: 0.375rem 0;
  }

  .hint {
    color: var(--text-muted);
    font-size: 0.875rem;
    padding: 1.5rem 1rem;
    text-align: center;
    line-height: 1.6;
  }

  /* Rows */
  .row {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    padding: 0.625rem 1rem;
    text-decoration: none;
    color: var(--text);
    border: none;
    background: none;
    width: 100%;
    text-align: left;
    cursor: pointer;
    transition: background 0.15s;
  }

  .row:hover {
    background: var(--bg-3);
    text-decoration: none;
  }

  .conv-row.active {
    background: rgba(108, 99, 255, 0.15);
    border-left: 3px solid var(--accent);
  }

  .avatar {
    width: 40px;
    height: 40px;
    border-radius: 50%;
    background: linear-gradient(135deg, var(--accent), #a78bfa);
    display: flex;
    align-items: center;
    justify-content: center;
    font-weight: 700;
    font-size: 0.9375rem;
    color: white;
    flex-shrink: 0;
  }

  .row-info {
    flex: 1;
    min-width: 0;
  }

  .row-top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 0.1rem;
  }

  .row-name {
    font-weight: 600;
    font-size: 0.9rem;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .row-sub, .last-msg {
    font-size: 0.8rem;
    color: var(--text-muted);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    display: block;
  }

  .row-top-right {
    display: flex;
    align-items: center;
    flex-shrink: 0;
    margin-left: 0.375rem;
  }

  .time {
    font-size: 0.7rem;
    color: var(--text-muted);
  }

  .unread-badge {
    min-width: 18px;
    height: 18px;
    padding: 0 5px;
    border-radius: 9px;
    background: var(--accent);
    color: white;
    font-size: 0.65rem;
    font-weight: 700;
    display: flex;
    align-items: center;
    justify-content: center;
    line-height: 1;
  }

  .last-msg-unread {
    color: var(--text);
    font-weight: 500;
  }

  .has-unread .row-name {
    font-weight: 700;
  }

  .avatar {
    position: relative;
  }

  .avatar-has-story {
    border: 2px solid var(--accent);
    box-shadow: 0 0 0 2px var(--bg-2), 0 0 0 4px var(--accent);
  }

  .story-dot {
    position: absolute;
    bottom: -1px;
    right: -1px;
    width: 10px;
    height: 10px;
    border-radius: 50%;
    background: var(--accent);
    border: 2px solid var(--bg-2);
  }

  .story-badge {
    font-size: 0.65rem;
    color: var(--accent);
    font-weight: 600;
    flex-shrink: 0;
    margin-left: 0.25rem;
    letter-spacing: 0.02em;
  }

  .stories-filter {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    padding: 0.4rem 1rem 0.5rem;
    cursor: pointer;
    user-select: none;
  }

  .stories-filter input[type='checkbox'] {
    appearance: none;
    width: 15px;
    height: 15px;
    border: 2px solid var(--border);
    border-radius: 4px;
    background: var(--bg-3);
    cursor: pointer;
    flex-shrink: 0;
    position: relative;
    transition: background 0.15s, border-color 0.15s;
  }

  .stories-filter input[type='checkbox']:checked {
    background: var(--accent);
    border-color: var(--accent);
  }

  .stories-filter input[type='checkbox']:checked::after {
    content: '';
    position: absolute;
    left: 2px;
    top: -1px;
    width: 5px;
    height: 9px;
    border: 2px solid white;
    border-top: none;
    border-left: none;
    transform: rotate(45deg);
  }

  .stories-filter-label {
    display: flex;
    align-items: center;
    gap: 0.375rem;
    font-size: 0.8rem;
    color: var(--text-muted);
    transition: color 0.15s;
  }

  .stories-filter:has(input:checked) .stories-filter-label {
    color: var(--accent);
  }

  .stories-filter-dot {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: var(--accent);
    flex-shrink: 0;
  }

</style>
