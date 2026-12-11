# Book engine cache version

`CACHE_BUST` in `book.js` and all `?v=` on `web/book/index.html` for:

- `engine/book.js`
- `engine/narration.js`
- `engine/book.css`
- linked anim CSS used by the book shell

must stay **identical** (currently `b215`).

When changing book/narration/css behavior or JSON schema that browsers may cache via query on fetches inside `book.js`, bump that single token everywhere above.
