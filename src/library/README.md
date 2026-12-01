# Vocabulary library

Every set in the app's built-in library is one file in this folder, filed
by where it appears in the menu on the home page:

```
src/library/<language>/<stage>/<module>/<set>.json
```

- **language**: `french`, `spanish` or `italian`
- **stage**: `year-7`, `year-8`, `year-9`, `gcse` or `a-level`
- **module**: any folder name, shown as written. A leading number only sets
  the order and isn't shown, so `02 Module 2 - Mi vida` appears as
  "Module 2 - Mi vida" and sorts before `10 Module 10 …`.
- **set**: a set exported from the app with the **Export** button on the
  home page. A leading number in the file name sets its order in the module.

## Adding sets

1. Make the set in the app (or import it), then click **Export**.
2. Put the exported `.json` file in the right folder, creating the module
   folder if it's new.
3. Run `npm test`: it fails with the file's path and the reason if anything
   is misfiled or isn't a valid export.
4. Commit and push. The site redeploys with the new sets.

Every module with more than one set automatically gets an **All vocab**
set at the end, combining its sets without repeats. There's no need to
add one, though a module can have its own `99 All vocab.json` if you want
something different, and that is used instead.

Exported files carry an ID for each word pair. The app ignores them and
numbers the pairs itself, so they can be left in or taken out.

The name shown for a set is its title from the export, with any context
before the first colon dropped: "Spanish GCSE Module 6: A comprar" shows as
"A comprar", since the menu already says Spanish, GCSE and the module.

Avoid `?` and `#` in file and folder names, as they break the build.

Library sets are read-only in the app. Teachers can play them straight
from the menu, or use **Copy to edit** to make their own copy under My sets.
