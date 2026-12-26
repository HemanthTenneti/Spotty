/** Real songs through Spotify's embed player. Spotify's script loads only after the first press of a play or music button. */
interface Controller { loadUri(uri: string): void; play(): void; pause(): void; restart(): void; addListener(e: string, f: (x: { data: { isPaused: boolean; position: number; duration: number; playingURI?: string } }) => void): void }
interface Api { createController(el: HTMLElement, o: object, cb: (c: Controller) => void): void }
declare global { interface Window { onSpotifyIframeApiReady?: (a: Api) => void } }

export class Music {
  on = false; playing = false; now = '';
  private ctl?: Controller; private loading = false; private wait = 0;
  constructor(private box: HTMLElement, private title: (id: string) => string) {
    box.innerHTML = `<div class="host"></div><p><a>Open in Spotify</a><span role="status"></span><button type="button" data-close>Close</button></p>`;
  }
  /** Change song. An empty id is silence. Short waits stop a fast scroll from loading every song on the way. */
  cue(id: string, delay = 350) {
    if (id === this.now) return;
    this.now = id; clearTimeout(this.wait);
    if (!id) { this.ctl?.pause(); this.playing = false; this.show(false); return; }
    this.wait = window.setTimeout(() => this.start(id), delay);
  }
  stop() { this.on = false; this.cue(''); }
  private show(v: boolean) { this.box.classList.toggle('on', v); this.box.inert = !v; }
  private note(t: string) { this.box.querySelector('[role=status]')!.textContent = t; }
  private start(id: string) {
    this.show(true); this.box.querySelector('a')!.href = `spotify:track:${id}`; this.box.setAttribute('aria-label', `Spotify player: ${this.title(id)}`);
    if (this.ctl) { this.ctl.loadUri(`spotify:track:${id}`); this.ctl.play(); return; }
    if (this.loading) return; // the newest song is picked up once the player is ready
    this.loading = true; this.note('Loading');
    window.onSpotifyIframeApiReady = api => api.createController(this.box.querySelector<HTMLElement>('.host')!, { uri: `spotify:track:${this.now || id}`, width: 320, height: 80 }, c => {
      let first = true;
      c.addListener('ready', () => { if (!first) return; first = false; this.ctl = c; this.note(''); if (this.now) { if (this.now !== id) c.loadUri(`spotify:track:${this.now}`); c.play(); } });
      let ended = false;
      c.addListener('playback_update', e => {
        // At the end of a preview Spotify stops at position = duration and still reports isPaused: false.
        const { isPaused, position, duration } = e.data, end = duration > 0 && position >= duration - 50;
        this.playing = !!this.now && !isPaused && !end;
        if (end && !ended && this.on && this.now) c.restart(); // previews last 30 seconds, so go round again
        ended = end;
      });
    });
    const s = document.createElement('script'); s.src = 'https://open.spotify.com/embed/iframe-api/v1'; s.async = true;
    s.onerror = () => { this.loading = false; this.now = ''; s.remove(); this.note('Spotify is offline'); };
    document.head.append(s);
  }
}
