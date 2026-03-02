<script lang="ts">
  import { onMount } from 'svelte';
  import { goto } from '$app/navigation';
  import { authStore } from '$lib/stores/auth';

  onMount(() => {
    const unsub = authStore.subscribe((user) => {
      if (!user) {
        goto('/login');
      }
    });
    return unsub;
  });
</script>

<slot />
