<script lang="ts">
  import { goto } from '$app/navigation';
  import { authStore } from '$lib/stores/auth';
  import { errorMessage } from '$lib/utils';
  import AuthCard from '$lib/components/AuthCard.svelte';

  let username = '';
  let email = '';
  let password = '';
  let error = '';
  let loading = false;

  async function handleRegister() {
    error = '';
    loading = true;
    try {
      await authStore.register(username, email, password);
      goto('/chat');
    } catch (e: unknown) {
      error = errorMessage(e, 'Registration failed');
    } finally {
      loading = false;
    }
  }
</script>

<AuthCard title="Create account" subtitle="Start chatting in seconds">
  <form on:submit|preventDefault={handleRegister}>
    <div class="auth-field">
      <label for="username">Username</label>
      <input
        id="username"
        type="text"
        bind:value={username}
        placeholder="cooluser"
        required
        minlength="3"
        maxlength="30"
        autocomplete="username"
      />
    </div>
    <div class="auth-field">
      <label for="email">Email</label>
      <input
        id="email"
        type="email"
        bind:value={email}
        placeholder="you@example.com"
        required
        autocomplete="email"
      />
    </div>
    <div class="auth-field">
      <label for="password">Password</label>
      <input
        id="password"
        type="password"
        bind:value={password}
        placeholder="••••••••"
        required
        minlength="6"
        autocomplete="new-password"
      />
    </div>

    {#if error}
      <div class="auth-error">{error}</div>
    {/if}

    <button type="submit" class="btn-primary" disabled={loading}>
      {loading ? 'Creating account…' : 'Create account'}
    </button>
  </form>

  <p class="auth-switch-link">
    Already have an account? <a href="/login">Sign in</a>
  </p>
</AuthCard>
