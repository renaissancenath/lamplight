# lamplight

A small pixel-art study room you can share with other people. Make a little avatar, pick a place (library, school, café or park), sit in an empty seat and get to work next to whoever else is there.


**Live:** https://lamplight-tprr.onrender.com


![Lamplight preview](public/docs/preview.png)


## What's in it

- **Live presence**: see how many people are studying right now, and who is in each room
- **Pixel avatars**: a few hair styles, outfits and colours, plus glasses
- **Four rooms**: each has its own NPCs (a librarian, a teacher, a barista, a jogger...). Only real people get a name tag
- **Weather**: Weather that changes every 20 minutes (rain, storm, snow, clear), shared by everyone in the room
- **Sounds**: Lo-fi or piano music, plus background sounds like rain, typing and café cups, all adjustable
- **Focus timer**: 25/5, 50/10 or 90/20. Your dot turns green while you focus
- **Streaks + calendar**: sit for 10+ minutes in a day to keep your streak going
- **Tasks**: a simple to-do list 
- **No accounts**: no passwords, no email. Your computer is remembered by a device id, along with your name, avatar and streak

## About the pixel art

The rooms are drawn on a 320x180 canvas and only ever scaled up by whole numbers, so every pixel stays the same size. All colours come from one fixed palette in `public/js/pixel.js`, with no gradients or blur. Sprites are placed pixel by pixel in code.

## Built with

JavaScript, HTML, CSS, Node.js, Express, Socket.IO and SQL
