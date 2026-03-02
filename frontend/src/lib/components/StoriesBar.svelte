<script lang="ts">
  import { onMount, onDestroy, tick } from 'svelte';
  import { api, UPLOADS_URL } from '$lib/api';
  import { uppercaseFirst, errorMessage } from '$lib/utils';
  import { getSocket, socketConnected } from '$lib/stores/socket';
  import { stories, type Story } from '$lib/stores/stories';

  let viewingStory: Story | null = null;
  let recording = false;
  let mediaRecorder: MediaRecorder | null = null;
  let recordedChunks: Blob[] = [];
  let recordingTime = 0;
  let recordingInterval: ReturnType<typeof setInterval>;
  let stream: MediaStream | null = null;
  let previewVideo: HTMLVideoElement;
  let uploading = false;
  let error = '';

  function attachListener() {
    const socket = getSocket();
    if (!socket) return;
    socket.off('new_story');
    socket.on('new_story', (story: Story) => {
      stories.update((list: Story[]) =>
        list.find((s) => s._id === story._id) ? list : [story, ...list],
      );
    });
  }

  onMount(async () => {
    await loadStories();
    attachListener();
  });

  $: if ($socketConnected) {
    attachListener();
  }

  onDestroy(() => {
    getSocket()?.off('new_story');
  });

  async function loadStories() {
    try {
      stories.set(await api.get<Story[]>('/stories'));
    } catch {}
  }

  async function startRecording() {
    error = '';
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
      recordedChunks = [];
      recordingTime = 0;

      recording = true;
      await tick();

      previewVideo.srcObject = stream;
      await previewVideo.play();

      mediaRecorder = new MediaRecorder(stream);
      mediaRecorder.ondataavailable = (e) => {
        if (e.data.size > 0) recordedChunks.push(e.data);
      };
      mediaRecorder.onstop = handleRecordingStop;
      mediaRecorder.start();

      recordingInterval = setInterval(() => {
        recordingTime++;
        if (recordingTime >= 15) stopRecording();
      }, 1000);
    } catch {
      error = 'Camera access denied';
      recording = false;
      stream?.getTracks().forEach((t) => t.stop());
      stream = null;
    }
  }

  function stopRecording() {
    clearInterval(recordingInterval);
    mediaRecorder?.stop();
    stream?.getTracks().forEach((t) => t.stop());
    recording = false;
  }

  async function handleRecordingStop() {
    if (recordedChunks.length === 0) return;
    uploading = true;
    try {
      const blob = new Blob(recordedChunks, { type: 'video/webm' });
      const formData = new FormData();
      formData.append('video', blob, 'story.webm');
      await api.postForm<Story>('/stories', formData);
    } catch (e: unknown) {
      error = errorMessage(e, 'Upload failed');
    } finally {
      uploading = false;
    }
  }

  let videoError = false;
  let videoLoading = false;

  function viewStory(story: Story) {
    viewingStory = story;
    videoError = false;
    videoLoading = true;
  }

  function closeViewer() {
    viewingStory = null;
    videoError = false;
    videoLoading = false;
  }


</script>

<div class="stories-section">
  <div class="stories-scroll">
    <!-- Add story button -->
    <button class="story-item add-story" on:click={startRecording} disabled={recording || uploading}>
      <div class="story-avatar add-avatar">
        {#if uploading}
          <span class="spinner"></span>
        {:else}
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
            <path d="M12 5v14M5 12h14" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/>
          </svg>
        {/if}
      </div>
      <span class="story-name">Your story</span>
    </button>

    {#each $stories as story (story._id)}
      <button class="story-item" on:click={() => viewStory(story)}>
        <div class="story-avatar has-story">
          <span class="avatar-letter">{uppercaseFirst(story.author.username)}</span>
        </div>
        <span class="story-name">{story.author.username}</span>
      </button>
    {/each}
  </div>

  {#if error}
    <p class="error-text">{error}</p>
  {/if}
</div>

<!-- Recording modal -->
{#if recording}
  <div class="modal-overlay" role="dialog" aria-modal="true">
    <div class="modal recording-modal">
      <div class="recording-header">
        <span class="rec-badge">● REC {recordingTime}s / 15s</span>
        <button class="close-btn" on:click={stopRecording}>Stop & Upload</button>
      </div>
      <!-- svelte-ignore a11y-media-has-caption -->
      <video bind:this={previewVideo} class="preview-video" muted playsinline></video>
      <div class="progress-bar">
        <div class="progress-fill" style="width: {(recordingTime / 15) * 100}%"></div>
      </div>
    </div>
  </div>
{/if}

<!-- Story viewer -->
{#if viewingStory}
  <div class="modal-overlay" on:click={closeViewer} on:keydown={(e) => e.key === 'Escape' && closeViewer()} role="dialog" aria-modal="true" tabindex="-1">
    <div class="modal story-viewer" on:click|stopPropagation on:keydown|stopPropagation role="presentation">
      <div class="viewer-header">
        <div class="viewer-author">
          <div class="viewer-avatar">{uppercaseFirst(viewingStory.author.username)}</div>
          <span>{viewingStory.author.username}</span>
        </div>
        <button class="close-btn" on:click={closeViewer}>✕</button>
      </div>
      <div class="video-wrapper">
        {#if videoError}
          <div class="video-error">
            <svg width="32" height="32" viewBox="0 0 24 24" fill="none">
              <circle cx="12" cy="12" r="10" stroke="currentColor" stroke-width="1.5"/>
              <path d="M12 8v4M12 16h.01" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
            </svg>
            <span>Failed to load video</span>
          </div>
        {:else}
          {#if videoLoading}
            <div class="video-loading">
              <span class="spinner"></span>
            </div>
          {/if}
          <!-- svelte-ignore a11y-media-has-caption -->
          <video
            src="{UPLOADS_URL}{viewingStory.videoUrl}"
            class="story-video"
            class:hidden={videoLoading}
            autoplay
            controls
            playsinline
            on:loadeddata={() => { videoLoading = false; }}
            on:error={() => { videoError = true; videoLoading = false; }}
          ></video>
        {/if}
      </div>
    </div>
  </div>
{/if}

<style>
  .stories-section {
    padding: 0.75rem 0;
    border-bottom: 1px solid var(--border);
  }

  .stories-scroll {
    display: flex;
    gap: 1rem;
    padding: 0 1rem;
    overflow-x: auto;
    scrollbar-width: none;
  }

  .stories-scroll::-webkit-scrollbar {
    display: none;
  }

  .story-item {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.375rem;
    background: none;
    border: none;
    color: var(--text);
    cursor: pointer;
    flex-shrink: 0;
  }

  .story-avatar {
    width: 52px;
    height: 52px;
    border-radius: 50%;
    display: flex;
    align-items: center;
    justify-content: center;
    background: var(--bg-3);
    border: 2px solid var(--border);
    font-size: 1.25rem;
    font-weight: 600;
    color: var(--text);
    transition: transform 0.15s;
  }

  .story-item:hover .story-avatar {
    transform: scale(1.05);
  }

  .add-avatar {
    border: 2px dashed var(--accent);
    color: var(--accent);
  }

  .has-story {
    border: 2px solid var(--accent);
    background: linear-gradient(135deg, var(--bg-3), var(--bg-2));
  }

  .avatar-letter {
    font-size: 1.25rem;
    font-weight: 700;
    color: var(--accent);
  }

  .story-name {
    font-size: 0.7rem;
    color: var(--text-muted);
    max-width: 56px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .spinner {
    width: 20px;
    height: 20px;
    border: 2px solid var(--border);
    border-top-color: var(--accent);
    border-radius: 50%;
    animation: spin 0.8s linear infinite;
    display: inline-block;
  }

  @keyframes spin {
    to { transform: rotate(360deg); }
  }

  .error-text {
    color: var(--danger);
    font-size: 0.75rem;
    padding: 0 1rem;
    margin-top: 0.25rem;
  }

  .modal-overlay {
    position: fixed;
    inset: 0;
    background: rgba(0,0,0,0.8);
    display: flex;
    align-items: center;
    justify-content: center;
    z-index: 100;
    backdrop-filter: blur(4px);
  }

  .modal {
    background: var(--bg-2);
    border: 1px solid var(--border);
    border-radius: var(--radius);
    overflow: hidden;
    width: 90%;
    max-width: 420px;
    box-shadow: var(--shadow);
  }

  .recording-header, .viewer-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0.75rem 1rem;
    background: var(--bg-3);
  }

  .rec-badge {
    color: var(--danger);
    font-weight: 600;
    font-size: 0.875rem;
  }

  .close-btn {
    background: var(--accent);
    color: white;
    border: none;
    border-radius: var(--radius-sm);
    padding: 0.375rem 0.75rem;
    font-size: 0.875rem;
    font-weight: 500;
  }

  .close-btn:hover {
    background: var(--accent-hover);
  }

  .video-wrapper {
    position: relative;
    width: 100%;
    aspect-ratio: 9/16;
    max-height: 70vh;
    background: #000;
    display: flex;
    align-items: center;
    justify-content: center;
  }

  .preview-video, .story-video {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }

  .story-video.hidden {
    visibility: hidden;
  }

  .video-loading {
    position: absolute;
    inset: 0;
    display: flex;
    align-items: center;
    justify-content: center;
  }

  .video-error {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.75rem;
    color: var(--text-muted);
    font-size: 0.875rem;
    padding: 2rem;
  }

  .progress-bar {
    height: 4px;
    background: var(--bg-3);
  }

  .progress-fill {
    height: 100%;
    background: var(--danger);
    transition: width 1s linear;
  }

  .viewer-author {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    font-weight: 600;
  }

  .viewer-avatar {
    width: 32px;
    height: 32px;
    border-radius: 50%;
    background: var(--accent);
    display: flex;
    align-items: center;
    justify-content: center;
    font-weight: 700;
    font-size: 0.875rem;
    color: white;
  }
</style>
