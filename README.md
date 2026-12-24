# Something

Notes that remember you. For Windows and Android.

Your notes look the way you want: as **pages**, as a **pile** of colorful papers, or as **days** on one endless page. It is the same notes every time, and the papers fly from one to the other.

Hold <kbd>Ctrl</kbd> to see everything you can do.

## Your notes are yours

They are plain files in `Documents/Something`. Every other app can open them.

## Build it

```
cargo build --release
```

`node tests/drive.mjs target/debug/something` uses the app the way a person would. Build it with `--features driven` first.
