import { writable, derived } from 'svelte/store';

export interface StoryAuthor {
  _id: string;
  username: string;
}

export interface Story {
  _id: string;
  author: StoryAuthor;
  videoUrl: string;
  expiresAt: string;
}

const expiryTimers = new Map<string, ReturnType<typeof setTimeout>>();

function scheduleExpiry(story: Story, remove: (id: string) => void) {
  const msUntilExpiry = new Date(story.expiresAt).getTime() - Date.now();
  if (msUntilExpiry <= 0) return;
  const timer = setTimeout(() => {
    expiryTimers.delete(story._id);
    remove(story._id);
  }, msUntilExpiry);
  expiryTimers.set(story._id, timer);
}

function cancelAllTimers() {
  expiryTimers.forEach((t) => clearTimeout(t));
  expiryTimers.clear();
}

function createStoriesStore() {
  const { subscribe, set, update } = writable<Story[]>([]);

  const remove = (id: string) => update((list) => list.filter((s) => s._id !== id));

  return {
    subscribe,
    set(newStories: Story[]) {
      cancelAllTimers();
      set(newStories);
      for (const story of newStories) {
        scheduleExpiry(story, remove);
      }
    },
    update(fn: (stories: Story[]) => Story[]) {
      update((prev) => {
        const next = fn(prev);
        for (const story of next) {
          if (!expiryTimers.has(story._id)) {
            scheduleExpiry(story, remove);
          }
        }
        return next;
      });
    },
  };
}

export const stories = createStoriesStore();

/** Set of user IDs that currently have an active story. */
export const usersWithStories = derived(stories, ($stories) =>
  new Set($stories.map((s) => s.author._id)),
);
