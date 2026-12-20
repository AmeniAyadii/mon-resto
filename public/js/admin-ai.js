(function attachAdminAi(root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.AdminAiDashboard = api;
}(globalThis, () => {
  function createLoader(request) {
    let inFlight = null;
    return {
      open() {
        if (inFlight) return inFlight;
        const pending = Promise.resolve().then(() => request('GET', '/admin/ai/predictions'));
        inFlight = pending;
        return pending.finally(() => {
          if (inFlight === pending) inFlight = null;
        });
      },
    };
  }
  return { createLoader };
}));
