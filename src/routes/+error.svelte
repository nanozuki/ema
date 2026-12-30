<script>
  import { page } from '$app/state';

  // Only errors this app raises carry a title; an unexpected one has just SvelteKit's message.
  let title = $derived(page.error?.title ?? '出错了');
</script>

<svelte:head>
  <title>Exodus 媒体艺术赏-{title}</title>
</svelte:head>

<h1 class="text-3xl font-bold font-serif leading-normal">{title}</h1>
<p class="text-xl text-subtle leading-normal">{page.error?.message}</p>
{#if page.error?.stack}<p class="text-subtle font-monospace">{page.error?.stack}</p>{/if}
