import { EVENTS, receive, send, type MusicAction, type MusicState } from "./bridge";

/**
 * The music player as seen from the hub window: it mirrors what the main
 * window plays and sends the buttons back there.
 */
class RemoteMusic {
  title = $state("");
  artist = $state("");
  playing = $state(false);
  source = $state<"local" | "youtube">("local");
  /** 0..1, pulses while music plays; drives furniture animation. */
  level = $state(0);

  /** Starts mirroring; call once when the hub window opens. */
  async connect() {
    await receive<MusicState>(EVENTS.musicState, (s) => {
      this.title = s.title;
      this.artist = s.artist;
      this.playing = s.playing;
      this.source = s.source;
    });
    send(EVENTS.musicAsk);
  }

  toggle = () => this.control("toggle");
  next = () => this.control("next");
  previous = () => this.control("previous");
  openYoutube = () => this.control("youtube");

  /** Same beat as the real player, so the room dances in time. */
  tick(time: number) {
    const beat = Math.max(0, Math.sin(time * 0.0075)) ** 4;
    this.level = this.playing ? 0.25 + 0.75 * beat : 0;
  }

  private control(action: MusicAction) {
    send(EVENTS.musicControl, action);
  }
}

export const remoteMusic = new RemoteMusic();
