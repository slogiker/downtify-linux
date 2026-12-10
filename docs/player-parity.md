# Linux player parity preview

Click the cover in the bottom player to open the expanded Now Playing view. Switch between Lyrics and Up next, use Karaoke view for bigger lyrics, and adjust synced lyrics in 0.1-second steps while the track is open. Click a lyric to seek or an upcoming track to play it. Escape closes the view. The clock in the bottom player starts or cancels an in-session sleep timer; it pauses playback without clearing the queue. No server update is required.

This covers the player view, not complete web parity. The browser’s separate karaoke projection, podcast flow, saved links, listening statistics, equalizer, and cross-device controls are not included. The native client retains its paired and offline workflows.

Run `node --test tests/*.test.mjs` and `npm run build` from the client root before packaging.
