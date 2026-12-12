# Sounds

One-shot samples for `src/fourier-sounds.ts`.
Everything in `public/` is published twice, in the git repo and on GitHub Pages, so only CC0 or freely redistributable files go here.

## Credits

Every file here comes from the **[Versilian Community Sample Library](https://github.com/sgossner/VCSL)** (VCSL), by Versilian Studios, under **CC0 1.0**.
Public domain:  no credit required, but it's given anyway.

## On screen

A description for the top of the screen and the source for the bottom, short enough for a phone.

| File | Top | Bottom |
| --- | --- | --- |
| `bass-drum.flac` | Bass drum | Versilian Community Sample Library (CC0) |
| `crash-cymbal.flac` | Crash cymbal | Versilian Community Sample Library (CC0) |
| `finger-cymbals.flac` | Finger cymbals | Versilian Community Sample Library (CC0) |
| `glockenspiel-c6.flac` | Glockenspiel | Versilian Community Sample Library (CC0) |
| `gong.flac` | Gong | Versilian Community Sample Library (CC0) |
| `marimba-c5.flac` | Marimba | Versilian Community Sample Library (CC0) |
| `triangle.flac` | Triangle | Versilian Community Sample Library (CC0) |
| `tubular-bell-a5.flac` | Tubular bell | Versilian Community Sample Library (CC0) |
| `woodblock.flac` | Woodblock | Versilian Community Sample Library (CC0) |

The synthesized voices in `src/fourier-sounds.ts` use no files:

| Voice | Top | Bottom |
| --- | --- | --- |
| `bell` | Bell | Synthesized with Web Audio |
| `drum` | Drum | Synthesized with Web Audio |
| `cymbal808` | Cymbal, the 808's recipe | Synthesized with Web Audio |
| `chip` | 8-bit arpeggios | Synthesized with Web Audio |
| `glide` | Swoops | Synthesized with Web Audio |
| `whoosh` | Risers and downers | Synthesized with Web Audio |
| `shepard` | Shepard tones:  the endless staircase | Synthesized with Web Audio |
| `hum`, `tone` | Sine waves | Synthesized with Web Audio |

For a mix of both:  "Sounds:  Versilian Community Sample Library (CC0) and Web Audio".

## The files

| File | From VCSL | Pitch, measured | Length |
| --- | --- | --- | --- |
| `bass-drum.flac` | `Membranophones/Struck Membranophones/Bass Drum 1/BDrumNew_hit_v5_rr1_Sum.wav` | | 2.0 s |
| `crash-cymbal.flac` | `Idiophones/Struck Idiophones/Clash Cymbals 1/cymbal_crash1_mf1.wav` | | 8.5 s |
| `finger-cymbals.flac` | `Idiophones/Struck Idiophones/Finger Cymbals/Fing_Cymb.wav` | | 6.3 s |
| `glockenspiel-c6.flac` | `Idiophones/Struck Idiophones/Glockenspiel/glock_loud_C5_01.wav` | C6, 1046.5 Hz | 5.7 s |
| `gong.flac` | `Idiophones/Struck Idiophones/Gong 2/hit_light1.mp3` | | 3.8 s |
| `marimba-c5.flac` | `Idiophones/Struck Idiophones/Marimba/Marimba_hit_Outrigger_C4_med_01.wav` | C5, 523.25 Hz | 2.0 s |
| `triangle.flac` | `Idiophones/Struck Idiophones/Triangles/Triangle6_HitM_v1_rr1_Mid.wav` | | 0.9 s |
| `tubular-bell-a5.flac` | `Idiophones/Struck Idiophones/Tubular Bells 2/TB_hit_A4_v2_1.wav` | A5, 880 Hz | 7.8 s |
| `woodblock.flac` | `Idiophones/Struck Idiophones/Woodblock/wood_click_mp.wav` | | 0.5 s |

**The names here use the pitch each one sounds,** measured with an FFT.  VCSL's file names are an octave lower:  they put middle C at C3.

## How they were made

Each file was mixed to mono (the average of the channels, as the library does), resampled to 48 kHz, and normalized to a peak of -1 dBFS.
The silence before the hit was trimmed, so the attack is within 2 ms of the start and a hit lands on the beat.
The tail was trimmed below -60 dB, with a 0.4 s fade.

FLAC, because it's lossless and adds no delay.  MP3 and AAC pad the start by 25 to 45 ms, and `decodeAudioData()` ignores an MP4's edit list.

```bash
MONO="pan=mono|c0=0.5*c0+0.5*c1,aresample=48000"
TRIM="silenceremove=start_periods=1:start_threshold=-40dB:start_silence=0.002,areverse,silenceremove=start_periods=1:start_threshold=-60dB,afade=t=in:curve=qsin:d=0.4,areverse"
# The gain is -1 dB minus the peak that `ffmpeg -i in.wav -af "$MONO,volumedetect" -f null -` reports.
ffmpeg -i in.wav -af "$MONO,volume=${gain}dB,$TRIM" -ar 48000 -ac 1 -sample_fmt s16 -compression_level 12 out.flac
```
