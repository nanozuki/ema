<script lang="ts">
  let { data } = $props();
</script>

<svelte:head>
  <title>Exodus 媒体艺术赏 - 尚未受邀</title>
</svelte:head>

<div class="bg-overlay py-8 px-6 -mx-6 mid:mx-0 flex flex-col gap-y-4">
  <p class="text-xl font-serif font-bold leading-normal">尚未受邀</p>
  <p class="text-subtle leading-normal">
    {data.name}，你的账号还没有参与提名和投票的权限。请从邀请链接进入，或查看活动发布信息。
  </p>
  <p><a href="/" class="text-pine">返回首页</a></p>
</div>
