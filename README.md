# lamplight

A small pixel-art study room you can share with other people. Make a little avatar, pick a place (library, school, café or park), sit in an empty seat and get to work next to whoever else is there.

![Lamplight preview](public/docs/preview.png)


## What's in it

- **Live presence**: see how many people are studying right now, and who is in each room
- **Pixel avatars**: a few hair styles, outfits and colours, plus glasses
- **Four rooms**: each has its own NPCs (a librarian, a teacher, a barista, a jogger...). Only real people get a name tag
- **Weather**: clear, rain, storm or snow. On "Live", everyone in the same room sees the same sky, and it changes every 20 minutes. Lightning comes with thunder, rain falls on the windows (or on everything in the park), and puddles ripple
- **Sounds**: lo-fi, piano or ambient music. You can adjust crowd, page turns and typing, plus the weather sounds (rain, thunder, wind, birds or crickets). The café adds cups and cutlery. Indoors the weather sounds muffled, in the park it doesn't. There are no audio files: everything is made with the Web Audio API
- **Focus timer**: 25/5, 50/10 or 90/20. Your dot turns green while you focus
- **Streaks + calendar**: sit for 10+ minutes in a day to keep your streak going
- **Tasks**: a simple to-do list that stays in your browser
- **No accounts**: no passwords, no email. Your computer is remembered by a device id (with your IP as a fallback), along with your name, avatar and streak

## About the pixel art

The rooms are drawn on a 320x180 canvas and only ever scaled up by whole numbers, so every pixel stays the same size. All colours come from one fixed palette in `public/js/pixel.js`, with no gradients or blur. Sprites are placed pixel by pixel in code.

## Stack

Plain HTML, CSS and JavaScript on the front end. Node.js with Express and Socket.io on the back end. SQL for storage (SQLite locally, Postgres in production). No frameworks and no build step.


## License

Code is MIT. The fonts in `public/fonts` are under the SIL Open Font License.
