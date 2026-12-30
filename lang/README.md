# Language catalog

Read `lang/index.json` for the list of available languages. Each entry has a
BCP 47 `locale`, a short display `code`, and a native `name`. The corresponding
file is `lang/{locale}.json`, using the exact case of the locale.

Each language file has `format: 1`, the matching `locale`, and a `messages`
object keyed by the Japanese source string. Missing messages fall back to
Japanese. Keep placeholders unchanged when translating messages containing
placeholders. Add an entry to the index when publishing a new locale.
