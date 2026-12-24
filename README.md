# Something

Notes that remember you. For Windows and Android.

Your notes look the way you want: as **pages**, as a **pile** of colorful papers, or as **days** on one endless page. It is the same notes every time, and the papers fly from one to the other.

Hold <kbd>Ctrl</kbd> to see everything you can do.

## It remembers

While you write, the words that probably come next are already there, in grey. <kbd>Tab</kbd> takes them. Type `~` where a word won't come to you, and it finds the word.

What it knows about you is one short list, kept on your computer. Open **me** to read it, and take out what you don't like.

## Pictures and GIFs

<kbd>Ctrl</kbd> <kbd>G</kbd> finds a GIF. Put it in a line, stick it anywhere, or make it the wallpaper. Powered by GIPHY.

## With your other apps

Link the chain in the settings, and any app that speaks MCP can read your notes and write in them. It is off until you do.

## From the phone to the computer

Open **phone** in the settings of your computer, and **computer** on your phone. Both show the same three signs, you say yes on both, and from then on <kbd>Ctrl</kbd> <kbd>B</kbd> puts a note on the other one, pictures included. It goes straight there over your own Wi-Fi, a cable, or an address you type, locked with a key only those two have. No server is in between, and an older note never replaces a newer one.

## Companies in color

Write DotMoon, and it looks like DotMoon. So do a lot of other companies, but only when you mean them: an apple stays an apple. The logos belong to their companies. Most were drawn by simple-icons and gilbarbara/logos (CC0), and by theSVG, super-tiny-icons, logos-bancos-br, react-bancos, soaring-symbols, car-brand-logos, cardog-icons, xui-logos-brand, devicon, skill-icons and web3icons (MIT). Thank you.

## Your notes are yours

They are plain files in `Documents/Something`. Every other app can open them. To suggest something, the text around your cursor and your list go to our server, and so does a note you just wrote, to learn from it. The server answers and keeps none of it.

## Build it

```
cargo build --release
cd android && ./gradlew assembleRelease
```

`node tests/drive.mjs target/debug/something` uses the app the way a person would. Build it with `--features driven` first.

Built with Llama.
