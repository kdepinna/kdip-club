# club.kdip.co

dipCloud: Kdip's one-page home. Static, served by GitHub Pages at https://club.kdip.co.

- `index.html`: the whole page. Everything that changes week to week lives in the `CONFIG` block at the top of the script:
  - `TRACK_URL` + `TRACK_PUBLIC`: this week's VIP drop. The SoundCloud player only shows once the track is public; until then the cover card links out.
  - `FORM_ACTION` + `FIELDS`: the Google Form `formResponse` URL and its `entry.N` ids, so signups happen on the page.
  - `DOWNLOAD_URL`: Drive link revealed after signup.
  - `PLAYLIST_ID`: Spotify playlist (Good Drums vol. 01).
- `just-dip-art.webp`: Just Dip (Club Mix) cover art for the VIP drop card.
- `*_r0-8.webp`: smiley sprite atlas rows. `smoke.webp`: drifting smoke strip. `keep-going.jpg`: Keep Going EP art.
- `CNAME`: custom domain for Pages.

Embeds (SoundCloud, Spotify) and the on-page signup only run on kdip.co / kdip.org, *.pages.dev, *.github.io and localhost.
