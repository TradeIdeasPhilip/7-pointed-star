# 7 Pointed Star

I'm testing a lot of animation ideas.

These are mostly centered around a Fourier decomposition of every Euler circuit of both types of 7 pointed star inscribed in a circle.
![Sample with a reference image and a Fourier decomposition in progress for each of 3 circuits](./Three%20Circuits.png)

These were inspired by some previous work with [5 pointed stars](https://youtu.be/ykN3wYOBq40?si=7nOXabaagJu1KtLz) and with [6 pointed stars](https://youtube.com/playlist?list=PLJNSFdg--j7frNYLnOyVen1Rb7SjHRd3C&si=pSwW5QVjUE84d0fP).
My current work on this project can be found in [this playlist](https://youtube.com/playlist?list=PLdCEqqsXo_DY&si=nZ2F2eHji2JkeRly).

## Short Term Goals

I'm producing about one YouTube short per day just to try different things.

## Ongoing Goals

I'm working out the kinks in [my video production library](https://github.com/TradeIdeasPhilip/canvas-recorder-lib).
I feel like I'm getting close to version 1.0.
I just need to keep shaking out the last few bugs and missing features.

## Long Term Goals

I'd like to produce at least one long form, high quality video on the topic.
Maybe a best of collection from all of the experiments.

## Fourier Morphing

I moved those experiments from the [showcase](https://github.com/TradeIdeasPhilip/canvas-recorder-lib/tree/master/test-project/src/showcase) into this project.
There is a lot of overlap.
In particular, this project added the ability to use multiple colors in a single Fourier decomposition.

When things settle down this can become a standard component in the library.

## Sounds

The sound samples in [public/sounds/](public/sounds/) come from the [Versilian Community Sample Library](https://github.com/sgossner/VCSL), by Versilian Studios, under CC0.
Thank you!
[Its README](public/sounds/README.md) lists each file, where it came from, and a short credit for the screen.
The other sounds are synthesized with the Web Audio API, in [src/fourier-sounds.ts](src/fourier-sounds.ts).
