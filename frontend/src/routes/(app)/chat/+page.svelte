<script lang="ts">
  import Sidebar from '$lib/components/Sidebar.svelte';
</script>

<div class="chat-layout">
  <Sidebar />

  <main class="empty-state">
    <div class="empty-content">
      <svg width="64" height="64" viewBox="0 0 40 40" fill="none">
        <rect width="40" height="40" rx="12" fill="rgba(108,99,255,0.15)"/>
        <path d="M10 14h20M10 20h14M10 26h10" stroke="#6c63ff" stroke-width="2.5" stroke-linecap="round"/>
      </svg>
      <h2>Select a conversation</h2>
      <p>Choose from your existing chats or go to Users to start a new one.</p>
    </div>
  </main>
</div>

<style>
  .chat-layout {
    display: flex;
    height: 100vh;
    overflow: hidden;
  }

  .empty-state {
    flex: 1;
    display: flex;
    align-items: center;
    justify-content: center;
    background: var(--bg);
  }

  .empty-content {
    text-align: center;
    max-width: 320px;
    padding: 2rem;
  }

  .empty-content h2 {
    margin: 1.25rem 0 0.5rem;
    font-size: 1.25rem;
    font-weight: 600;
  }

  .empty-content p {
    color: var(--text-muted);
    font-size: 0.9rem;
    line-height: 1.6;
  }
</style>
