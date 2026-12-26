# Spotty

Seven years of one person's Spotify listening, told as a 3D story you scroll through. Every dot is one real play, with its song, date and time.

    npm install
    npm run dev:share   # http://127.0.0.1:5173

- `src/world.ts` draws every play as one GPU point cloud with nine formations.
- `src/story.ts` holds the chapters, copy and camera moves. `src/motion.ts` handles smooth scrolling and headlines with GSAP.
- `src/music.ts` plays each chapter's songs through Spotify's embed player.
- `src/dots.ts` picks the dots to name, and `src/fluid.ts` draws their liquid labels.
- `src/archive.ts` is the searchable record at the end.

## Data

`share/` holds the published copy. `scripts/build_data.py` makes it from a Spotify export kept outside this repo, leaves the private parts out, and stops if any of them reach the output. `npm run build` can only use this copy.

Times are India time. A play counts from 30 seconds, and hours include everything. The site contacts Spotify only after you press “Play as film”, “Music off” or a play button. Spotify decides whether you hear full songs or 30-second previews.
