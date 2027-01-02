# Buildiful® World integration

Boxophone Bops v1.0.2 uses the canonical Buildiful® World SDK v1.0.0 under its existing `boxophone-bops` identity. The SDK is included under the repository's MIT license and loaded before the adapter and app. No analytics event payloads are changed.

## Save checkpoints

- Starting a real song records play, without a score or award.
- Only a finished chart with at least one matched note writes performance records. Ending or abandoning a song, free piano play, and unattended charts do not award completion.
- Best score is scoped to the chosen song and speed. Longest consecutive matching-note streak is scoped to speed. Both are higher-is-better. Full-melody achievements are unique by song, at any speed. Perfect performances require each chart note to be judged perfect and no wrong notes.
- Playing again retains prior better scores and achievements. The adapter queues writes and the Your World link waits for pending saves on ordinary same-tab clicks.
- No historical scores exist to migrate from the previous version. Unfinished songs are not resumed from backups.

## Local verification

Run the test commands in README. For the live browser check:

1. Serve a parent directory containing the World dashboard at `world/` and this game at `boxophone-bops/` via a single local HTTP server.
2. In a fresh browser profile, visit the game without starting. Verify the World does not show any saved play from the visit.
3. Start and end a song. Check the local dashboard: the first-play date is recorded but there is no completed performance score.
4. Finish a played song and inspect the score, streak and earned achievements. Choose another speed and verify a separate record. Play a worse round and verify the best stays unchanged.
5. Verify the World link opens in the same tab in production (for localhost, navigate to the local World address manually). Export a JSON backup and certificate, then import the backup into a fresh browser profile.
6. Check desktop and mobile layouts, keyboard and physical MIDI controls, touch piano, volume, analytics consent and storage-failure behavior.

The original game engine, songs, synthesized piano audio, MIDI mappings, official assets, dark theme and analytics module are retained.
