<script lang="ts">
  import { goto } from '$app/navigation';
  import { onMount } from 'svelte';
  import { authStore } from '$lib/stores/auth';

  onMount(() => {
    authStore.init();
    const unsub = authStore.subscribe((user) => {
      if (user) {
        goto('/chat');
      } else {
        goto('/login');
      }
    });
    return unsub;
  });
</script>
