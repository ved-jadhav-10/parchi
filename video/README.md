# video/: the product film

Two silent films of 26 s, 1080p, 30 fps, English and Hindi, built with Remotion from real captures of the app. They live in `public/film/` (`parchi-en.mp4`, `parchi-hi.mp4`, `poster-en.jpg`, `poster-hi.jpg`). This folder has its own `package.json`; the app imports nothing from it.

## Rebuild
```
npx vite build && npx vite preview --port 5611 --strictPort   # repo root: the app the capture reads, at /#list
cd video && npm ci
npm run capture        # public/textures/ and src/layout.json (both git-ignored); needs Microsoft Edge
npm run studio         # preview and scrub; set the lang prop to en or hi
npm run render         # both films and posters into ../public/film
npm run sheet -- ../public/film/parchi-en.mp4 out/sheet-en.jpg
npm run stills -- 80 300   # single frames of both languages into out/qa/
```
Capture again after any change to the app's screens or data: the film must only show what the app shows.

## Shots
| Shot | Seconds | What it shows | Caption (English) |
|---|---|---|---|
| Hero | 0.0 to 3.0 | Indigo, scribble, the sample slip rises | Know what is in the medicines you take. |
| Type | 3.0 to 8.2 | The four names typed into the real field, then the list | Type the name on the strip. |
| Contents and side effects | 8.2 to 12.4 | Dolo 650, then Sinarest: contents, then side effects | See what is inside. / And the side effects to watch for. |
| Taken together | 12.4 to 15.6 | Both findings | See what to ask your doctor about. |
| Ayurveda | 15.6 to 17.3 | Ashwagandha: botanical name and compounds | Ayurvedic products too. |
| Scan | 17.3 to 20.7 | A made-up bill read, each name ticked | Or scan a bill. You confirm every name. |
| Promise | 20.7 to 22.5 | The control that keeps the list on the device | Your list stays on your device. |
| Outro | 22.5 to 26.0 | Slip mark and wordmark | Check your own parchi. / Not medical advice. Ask your doctor or pharmacist. |

All words the film adds are in `src/strings.ts`, both languages; shot lengths are in `src/timeline.ts`. Colours come from `src/tokens.ts`, copied from the app's tokens. The slip in the opening is drawn in `src/shots/Slip.tsx`; everything after it is a capture. The bill in the scan shot is made up in `scripts/capture.mjs`.

## No sound
The films have no audio track: the licence of the earlier film's music could not be confirmed. Keep it that way unless a track with a clear licence is added.

## Licence note
Remotion is free for individuals and for companies of up to 3 people; larger companies need a company licence: https://www.remotion.dev/docs/license/pricing.md
