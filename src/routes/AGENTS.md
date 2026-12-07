# Routes

- The main menu (`_authenticated/_app.tsx`) is a fixed bottom bar on phones and a row under the logo from `md` up, with every section always visible; the header must not get `backdrop-filter`, which would trap the fixed bar. Why: the owner rejected a "Mais" menu.
