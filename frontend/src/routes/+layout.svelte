<script lang="ts">
  import '../app.css';
  import { onMount } from 'svelte';
  import { authStore } from '$lib/stores/auth';
  import { connectSocket, disconnectSocket } from '$lib/stores/socket';

  // Runs synchronously so authStore is populated before any child mounts.
  authStore.init();

  onMount(() => {
    const unsub = authStore.subscribe((user) => {
      if (user) {
        const token = localStorage.getItem('token');
        if (token) connectSocket(token);
      } else {
        disconnectSocket();
      }
    });
    return unsub;
  });
</script>

<slot />
