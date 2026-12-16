import { useEffect, useRef, useState } from 'react'
import { Heart, Pause, Play, Repeat, Shuffle, SkipBack, SkipForward } from 'lucide-react'
import { IconButton, Slider } from '@prism-glass/react'
import cover from '../../../assets/afterglow.png'
import blue from '../../../assets/wave.png'
import pink from '../../../assets/bloom.png'

const tracks = [
  { name: 'Afterglow', artist: 'Luna Park', image: cover, duration: 224, root: 146.83 },
  { name: 'Ocean Eyes', artist: 'Kai North', image: blue, duration: 198, root: 123.47 },
  { name: 'In Bloom', artist: 'Luna Park', image: pink, duration: 246, root: 164.81 },
]
const stamp = (s: number) => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0')

// A small original, seekable ambient score. Schedule chords on the audio
// clock rather than on rendering frames. Recreate the graph on seek.
function score(ctx: AudioContext, root: number, offset: number) {
  const bus = ctx.createGain()
  bus.connect(ctx.destination)
  let beat = Math.floor(offset / 1.5)
  const start = ctx.currentTime - offset
  function fill() {
    while (start + beat * 1.5 < ctx.currentTime + 3) {
      const base = root * 2 ** ([0, -5, 3, -2][Math.floor(beat / 4) % 4]! / 12)
      const now = Math.max(ctx.currentTime, start + beat * 1.5)
      for (const ratio of [1, 1.5, 2, [3, 2.5, 2.25, 4][beat % 4]!]) {
        const osc = ctx.createOscillator(),
          gain = ctx.createGain()
        osc.frequency.value = base * ratio
        osc.connect(gain)
        gain.connect(bus)
        gain.gain.setValueAtTime(0, now)
        gain.gain.linearRampToValueAtTime(0.085 / Math.sqrt(ratio), now + 0.18)
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 4)
        osc.start(now)
        osc.stop(now + 4)
      }
      beat++
    }
  }
  fill()
  const timer = setInterval(fill, 800)
  return () => {
    clearInterval(timer)
    bus.gain.setTargetAtTime(0, ctx.currentTime, 0.015)
    setTimeout(() => bus.disconnect(), 120)
  }
}
export function Player() {
  const [index, setIndex] = useState(0),
    [playing, setPlaying] = useState(false),
    [elapsed, setElapsed] = useState(83)
  const [repeat, setRepeat] = useState(false),
    [shuffle, setShuffle] = useState(false),
    [likes, setLikes] = useState<number[]>([])
  const ctx = useRef<AudioContext | null>(null),
    seek = useRef(83)
  const [revision, reset] = useState(0)
  const track = tracks[index]!,
    liked = likes.includes(index)
  function jump(time: number) {
    seek.current = time
    setElapsed(time)
    reset((r) => r + 1)
  }
  function change(dir: number) {
    setIndex((i) => (i + tracks.length + (shuffle && Math.random() < 0.5 ? -dir : dir)) % tracks.length)
    jump(0)
  }
  useEffect(
    () => () => {
      void ctx.current?.close()
      ctx.current = null
    },
    [],
  )
  useEffect(() => {
    const audio = ctx.current
    if (!playing || !audio) return
    const start = audio.currentTime - seek.current
    const stop = score(audio, track.root, seek.current)
    const timer = setInterval(() => {
      seek.current = audio.currentTime - start
      setElapsed(seek.current)
    }, 200)
    return () => {
      clearInterval(timer)
      stop()
    }
  }, [playing, revision, track])
  useEffect(() => {
    if (elapsed >= track.duration) repeat ? jump(0) : change(1)
  }, [elapsed, track])
  return (
    <div className="music">
      <div className="line">
        <img alt="" className="cover" src={track.image} draggable={false} />
        <div className="track">
          <strong>{track.name}</strong>
          <span>{track.artist}</span>
        </div>
        <IconButton
          aria-label="Favorite"
          aria-pressed={liked}
          onClick={() => setLikes(liked ? likes.filter((i) => i !== index) : [...likes, index])}
        >
          <Heart size={25} fill={liked ? 'currentColor' : 'none'} />
        </IconButton>
      </div>
      <Slider label="Playback position" value={elapsed} max={track.duration} onChange={jump} />
      <div className="times">
        <span>{stamp(elapsed)}</span>
        <span>{stamp(track.duration)}</span>
      </div>
      <div className="line transport">
        <IconButton aria-label="Shuffle" aria-pressed={shuffle} onClick={() => setShuffle(!shuffle)}>
          <Shuffle size={20} />
        </IconButton>
        <IconButton aria-label="Previous track" onClick={() => change(-1)}>
          <SkipBack fill="currentColor" size={27} />
        </IconButton>
        <IconButton
          className="play"
          aria-label={playing ? 'Pause' : 'Play'}
          onClick={() => {
            ctx.current ??= new AudioContext()
            void ctx.current.resume()
            setPlaying(!playing)
          }}
        >
          {playing ? <Pause fill="currentColor" size={26} /> : <Play fill="currentColor" size={26} />}
        </IconButton>
        <IconButton aria-label="Next track" onClick={() => change(1)}>
          <SkipForward fill="currentColor" size={27} />
        </IconButton>
        <IconButton aria-label="Repeat" aria-pressed={repeat} onClick={() => setRepeat(!repeat)}>
          <Repeat size={21} />
        </IconButton>
      </div>
    </div>
  )
}
