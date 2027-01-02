# Boxophone Bops

Play falling piano notes, follow the rhythm and see how accurately you can finish each melody. Built by Buildiful®.

## Play

Choose a song and speed, then select Play. After a five-beat count-in, play each note as it reaches the white line. A matching note held early can count once at the line; release and play again for repeated notes. The round lasts for the selected melody, not a fixed time limit.

- Computer keyboard: A–G play natural notes. Hold `=` for sharp or `-` for flat. Digits 1–7 select octaves; `[` and `]` shift octave. Space sustains notes.
- Mouse or touch: tap or drag across the piano keys. Multiple independent contacts are supported.
- MIDI: connect a compatible controller in a supported browser on HTTPS or localhost. Independent octave ranges for two controllers are optional.
- Score starts at 100; each late, missed or wrong note deducts 0.3, rounded to a whole number and capped at 99 if any mistake occurs. The perfect window is ±190 ms; late hits are accepted up to 420 ms after the target. An early-held matching note is judged at the line and cannot score twice. The game clock pauses while the document is hidden.

## Run locally

No build step, dependencies, accounts or external recordings are required. From this directory:

```sh
python3 -m http.server 8000
```

Open `http://localhost:8000/`. For publication, place this directory's contents at the root of the `boxophone-bops` GitHub Pages repository and enable Pages. The game uses local static assets and the original procedural piano engine from Boxophone.

## Songs and licensing

Twelve simplified single-line arrangements of public-domain melodies are included. Some are familiar themes or refrains rather than the complete original multi-section composition. See [SONGS.md](SONGS.md) for credits. Source code and original note charts are MIT-licensed; official branding is excluded as described in [TRADEMARKS.md](TRADEMARKS.md).

## Buildiful® World

Boxophone Bops automatically records genuine play starts and completed performances in your local [Buildiful® World](https://buildiful.github.io/world/). The best score for each song and speed, longest streak at each speed, and earned achievements are preserved. Hitting every note earns a song-specific full-melody achievement; a perfect performance requires every note to be judged perfect without wrong notes. Unattended or abandoned songs earn no completed-performance records.

The previous release did not store scores, so there is no historical progress to migrate. World backups preserve best records and achievements rather than resuming a song in progress. Export a JSON backup from Your World to transfer progress between browsers or devices. Storage access may be unavailable, in which case the game continues without saving.

## Analytics and privacy

Buildiful Analytics v2.1.0 is included unchanged. Only allowlisted basic feature events are used; no song selections, scores, note inputs or controller identifiers are attached. The analytics module is disabled on localhost and nonofficial hosts. The Privacy link is always available. Legacy analytics event IDs are retained for historical reporting continuity. See [ANALYTICS.md](ANALYTICS.md) and [privacy.html](privacy.html). Google Analytics property settings and applicable regional policies still require independent review by the maintainer.

## Tests

Run `node tests/round-test.cjs`, `node tests/app-test.cjs`, `node tests/analytics-test.cjs`, `node --test tests/world-test.cjs` and `node tests/world-app-test.cjs`. The app test uses a simulated DOM and clock. Manual checks: touch and MIDI input, audio volume and release, all songs, retry and end, screen sizes, and the deployed consent experience. See [WORLD-INTEGRATION.md](WORLD-INTEGRATION.md) for the World verification checklist.
