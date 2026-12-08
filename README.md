# lamplight

A small pixel-art study room you can share with other people. Make a little avatar, pick a place (library, school, café or park), sit in an empty seat and get to work next to whoever else is there.

![lamplight park in the rain](docs/preview.png)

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

## Run it locally

```bash
npm install
npm start
```

Then open http://localhost:3000. To test multiplayer, open a second browser or an incognito window.

## Deploy for free

1. Push this repo to GitHub
2. Create a free Postgres database on [Neon](https://neon.tech) and copy its connection string
3. On [Render](https://render.com), choose **New → Blueprint** and pick this repo (it reads `render.yaml`)
4. Paste the Neon string into `DATABASE_URL` and deploy

Without `DATABASE_URL` the app falls back to SQLite. That works, but Render's free disk is wiped on every restart, so streaks wouldn't survive. Free Render instances also go to sleep after about 15 minutes with no traffic, so the first visit after that takes a few seconds to load.

## Project layout

```
server.js          rooms, seats, presence, streak minutes
db.js              tiny SQL layer (sqlite or postgres)
public/
  index.html
  css/style.css
  fonts/           Pixelify Sans + Silkscreen (OFL)
  js/app.js        lobby, room UI, timer, calendar, tasks
  js/pixel.js      palette, 3x5 font, avatar + NPC sprites
  js/rooms.js      the four rooms
  js/scene.js      draw loop, scaling, NPC walking, seat clicks
  js/weather.js    rain, storm, snow, live weather
  js/audio.js      generated music, ambience and weather sounds
```

## License

Code is MIT. The fonts in `public/fonts` are under the SIL Open Font License.
