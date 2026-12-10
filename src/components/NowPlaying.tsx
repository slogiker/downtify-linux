import { useEffect, useRef, useState } from "react";
import { artFor, fmtDuration, Track } from "../api";
import { loadLyrics, SongLyrics } from "../lyrics";
import { usePlayer, usePlayerProgress } from "../player/usePlayer";
import { SLEEP_MINUTES } from "../player/sleepTimer";
import { SyncedLines } from "./LyricsView";
import { NextIcon, PauseFillIcon, PlayFillIcon, PrevIcon } from "./Icons";

export function NowPlaying({ mode, onClose }: { mode: "player" | "timer"; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    return () => { if (el.open) el.close(); };
  }, []);
  const { current } = usePlayer();
  return (
    <dialog ref={dialog} className={`np-dialog np-${mode}`} aria-labelledby="np-title"
      onCancel={(event) => { event.preventDefault(); onClose(); }}>
      <header className="np-header">
        <h2 id="np-title">{mode === "player" ? "Now Playing" : "Sleep timer"}</h2>
        <button autoFocus className="ghost" onClick={onClose}>Close</button>
      </header>
      {mode === "timer" ? <SleepControls /> : current ? <Stage track={current} /> : <p className="hint">Start a song to see it here.</p>}
    </dialog>
  );
}

function SleepControls() {
  const { player, sleepDeadline } = usePlayer();
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (sleepDeadline === null) return;
    setNow(Date.now());
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [sleepDeadline]);
  return (
    <section className="np-sleep" aria-label="Sleep timer controls">
      <p>{sleepDeadline === null ? "Pause playback after:" : `Pausing in ${fmtDuration(Math.max(1, Math.ceil((sleepDeadline - now) / 1000)))}`}</p>
      <div className="np-timers">
        {SLEEP_MINUTES.map((minutes) => <button key={minutes} onClick={() => player.startSleepTimer(minutes)}>{minutes} min</button>)}
        {sleepDeadline !== null && <button className="ghost" onClick={() => player.cancelSleepTimer()}>Cancel timer</button>}
      </div>
    </section>
  );
}

function Stage({ track }: { track: Track }) {
  const { player, playing, queue, order, cursor } = usePlayer();
  const { position, duration } = usePlayerProgress();
  const [lyrics, setLyrics] = useState<{ id: string; data?: SongLyrics }>({ id: "" });
  const [brokenCover, setBrokenCover] = useState("");
  const [karaoke, setKaraoke] = useState(false);
  const [view, setView] = useState<"lyrics" | "queue">("lyrics");
  const [timing, setTiming] = useState({ id: "", tenths: 0 });
  const tenths = timing.id === track.id ? timing.tenths : 0;
  const cover = (track.has_cover || track.online?.cover) && brokenCover !== track.id ? artFor(track, 600) : "";
  useEffect(() => {
    let alive = true;
    loadLyrics(track).then((data) => { if (alive) setLyrics({ id: track.id, data }); })
      .catch(() => { if (alive) setLyrics({ id: track.id }); });
    return () => { alive = false; };
  }, [track.id]);
  const data = lyrics.id === track.id ? lyrics.data : undefined;
  return (
    <>
      {cover && <img className="np-backdrop" src={cover} alt="" aria-hidden="true" />}
      <div className={`np-stage${karaoke ? " np-karaoke" : ""}`}>
        <section className="np-track" aria-label="Current track">
          {cover ? <img className="np-cover" src={cover} alt="" onError={() => setBrokenCover(track.id)} /> : <div className="np-cover np-cover-empty" aria-hidden="true">♫</div>}
          <h3>{track.title || track.file}</h3>
          <p>{[track.artist, track.album].filter(Boolean).join(" · ")}</p>
          <div className="np-transport">
            <button className="icon" aria-label="Previous track" onClick={() => player.previous()}><PrevIcon /></button>
            <button className="icon big" aria-label={playing ? "Pause" : "Play"} onClick={() => player.toggle()}>{playing ? <PauseFillIcon /> : <PlayFillIcon />}</button>
            <button className="icon" aria-label="Next track" onClick={() => player.next()}><NextIcon /></button>
          </div>
          <div className="pb-seek">
            <span className="pb-time">{fmtDuration(position)}</span>
            <input aria-label="Playback position" type="range" min={0} step={0.5} max={duration || 0} value={Math.min(position, duration || 0)} disabled={!duration} onChange={(e) => player.seek(Number(e.target.value))} />
            <span className="pb-time">{fmtDuration(duration)}</span>
          </div>
        </section>
        <section className="np-lyrics" aria-label={view === "lyrics" ? "Lyrics" : "Up next"}>
          <div className="np-lyric-toolbar">
            <div className="np-timers" role="group" aria-label="Now Playing panels">
              <button aria-pressed={view === "lyrics"} onClick={() => setView("lyrics")}>Lyrics</button>
              <button aria-pressed={view === "queue"} onClick={() => { setView("queue"); setKaraoke(false); }}>Up next</button>
            </div>
            {view === "lyrics" && <button aria-pressed={karaoke} onClick={() => setKaraoke(!karaoke)}>Karaoke view</button>}
          </div>
          {view === "queue" ? (
            order.length <= cursor + 1 ? <p className="hint">Nothing queued after this song.</p> :
            <ol className="np-up-next">
              {order.slice(cursor + 1).map((index) => <li key={index}>
                <button onClick={() => player.playQueueIndex(index)}><strong>{queue[index].title || queue[index].file}</strong><span>{queue[index].artist}</span></button>
              </li>)}
            </ol>
          ) : data?.lines.length ? <>
            <div className="np-offset">
              <button onClick={() => setTiming({ id: track.id, tenths: tenths - 1 })} disabled={tenths <= -50} aria-label="Show lyrics earlier">−</button>
              <button onClick={() => setTiming({ id: track.id, tenths: 0 })} title="Reset lyrics timing">{tenths > 0 ? "+" : ""}{(tenths / 10).toFixed(1)} s</button>
              <button onClick={() => setTiming({ id: track.id, tenths: tenths + 1 })} disabled={tenths >= 50} aria-label="Show lyrics later">+</button>
            </div>
            <SyncedLines key={track.id} lyrics={data} onSeek={(t) => player.seek(t)} offset={tenths / 10} />
          </> : lyrics.id !== track.id ? <p role="status">Looking for lyrics…</p> : data?.plain.trim() ?
            <div className="lyrics-plain">{data.plain}</div> : <p role="status">{data ? "No lyrics found for this song." : "Couldn’t load lyrics."}</p>}
        </section>
      </div>
    </>
  );
}
