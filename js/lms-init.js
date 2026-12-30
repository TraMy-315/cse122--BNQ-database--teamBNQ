document.addEventListener("DOMContentLoaded", async () => {
  bindGlobalEvents();
  initWalkthrough();
  if (standaloneMode) activateStandaloneMode();
  const route = location.pathname;
  if (await loadBootstrap({ initial: true })) BNQLms.applyInitialRoute(route);
}, { once: true });
