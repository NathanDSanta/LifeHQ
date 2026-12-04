// Runs inside the YouTube Music window. It reports what is playing to LifeHQ
// and lets LifeHQ press play, pause, next and previous. It reads nothing else.
(() => {
  if (!location.hostname.endsWith("music.youtube.com")) return;
  const text = (selector) => document.querySelector(selector)?.textContent?.trim() ?? "";
  const video = () => document.querySelector("video");
  const click = (selector) => document.querySelector(selector)?.click();

  window.__lifehqControl = (action) => {
    const v = video();
    if (action === "next") return click(".next-button");
    if (action === "previous") return click(".previous-button");
    if (!v) return;
    if (action === "play" || (action === "toggle" && v.paused)) v.play();
    else v.pause();
  };

  let last = "";
  setInterval(() => {
    const v = video();
    const state = {
      title: text(".title.ytmusic-player-bar"),
      artist: text(".byline.ytmusic-player-bar").split("•")[0].trim(),
      playing: !!v && !v.paused,
    };
    const json = JSON.stringify(state);
    if (json === last || !window.__TAURI_INTERNALS__) return;
    last = json;
    window.__TAURI_INTERNALS__.invoke("plugin:event|emit", {
      event: "youtube-state",
      payload: state,
    });
  }, 1000);
})();
