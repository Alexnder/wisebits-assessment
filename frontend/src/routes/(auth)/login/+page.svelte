<script lang="ts">
  import { goto } from '$app/navigation';
  import { authStore } from '$lib/stores/auth';
  import { errorMessage } from '$lib/utils';
  import AuthCard from '$lib/components/AuthCard.svelte';

  let email = '';
  let password = '';
  let error = '';
  let loading = false;

  async function handleLogin() {
    error = '';
    loading = true;
    try {
      await authStore.login(email, password);
      goto('/chat');
    } catch (e: unknown) {
      error = errorMessage(e, 'Login failed');
    } finally {
      loading = false;
    }
  }
</script>

<AuthCard title="Welcome back" subtitle="Sign in to your account">
  <form on:submit|preventDefault={handleLogin}>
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
        autocomplete="current-password"
      />
    </div>

    {#if error}
      <div class="auth-error">{error}</div>
    {/if}

    <button type="submit" class="btn-primary" disabled={loading}>
      {loading ? 'Signing in…' : 'Sign in'}
    </button>
  </form>

  <p class="auth-switch-link">
    Don't have an account? <a href="/register">Register</a>
  </p>
</AuthCard>
