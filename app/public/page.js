// The page of a customer. It asks for news and changes only the upper part, so nobody loses what they are writing.
(() => {
  if (!document.querySelector("[data-live]")) return;
  setInterval(async () => {
    if (document.hidden) return;
    try {
      const answer = await fetch(location.pathname);
      if (!answer.ok) return;
      const next = new DOMParser().parseFromString(await answer.text(), "text/html");
      const [old, live] = [document.querySelector("[data-live]"), next.querySelector("[data-live]")];
      if (!live || old.innerHTML === live.innerHTML) return;
      // When the work is done, there are new parts: the report and the stars.
      if (next.querySelector("#thanks") && !document.querySelector("#thanks")) { if (!document.querySelector("textarea")?.value) location.reload(); return; }
      old.replaceWith(live);
    } catch { /* The next time. */ }
  }, 15000);
})();
