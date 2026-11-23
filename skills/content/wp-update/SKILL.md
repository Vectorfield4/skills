---
name: wp-update
description: "Updates an existing WordPress article and optional Yoast SEO fields through the WordPress REST API. Uses the same site config and environment-backed credentials as wp-publish. Never creates posts. Triggers: wp-update, update WordPress article, edit published article, update Yoast metadata, обновить статью в WordPress, изменить опубликованную статью, обновить SEO-поля статьи."
---

# WordPress update

Update an existing WordPress post. Use the project's `wp-site.json` or another caller-supplied config. Resolve credentials with `#lib/wp-config.mjs`. Never print credentials.

## Input

Pass a JSON file with one post identifier and at least one update group:

```json
{
  "wp_id": 359,
  "slug": "article-slug",
  "post": {
    "title": "Updated post title",
    "content": "<p>Updated article body.</p>",
    "excerpt": "Short summary"
  },
  "yoast": {
    "seo_title": "Updated SEO title",
    "meta_description": "Updated search description",
    "focus_keyphrase": "robotics"
  }
}
```

Use `wp_id` when the project article frontmatter has it. Otherwise use `slug`. When both are present, the script checks that they refer to the same post. `--id` overrides `wp_id` and still checks a supplied slug.

`post` accepts only fields supplied in the file. Supported fields are `title`, `content`, `excerpt`, `status`, `slug`, `date`, `featured_media`, `categories` and `tags`. Omitted fields stay unchanged. Omit `status` to preserve the post's current publication state.

`yoast` accepts `seo_title`, `meta_description`, `focus_keyphrase`, `canonical`, `is_cornerstone`, `noindex`, `nofollow`, `noimageindex`, `noarchive`, `nosnippet`, `open_graph_title`, `open_graph_description`, `twitter_title`, `twitter_description`, `schema_page_type` and `schema_article_type`. Only supplied fields change. Use `null` only where the Yoast ability accepts it to clear a custom value.

## Run

Run from the project directory. Pass absolute paths when the config or input lives elsewhere.

```bash
node scripts/update.mjs --config <site.json> --file <article-update.json> [--id <wp_id>] [--dry-run] [--out <result.json>]
```

The script uses the same config format as `wp-publish`, including environment-variable references such as `{ "keyName": "HELLOROBOT_APP_PASSWORD" }`. Do not put passwords in JSON or command-line arguments.

`--dry-run` prints the target selector and exact fields it would send. It makes no network request. A real run first reads the target post, refuses a missing post, and never falls back to creation. Yoast fields require WordPress 6.9 or later and the Yoast `update-post-seo-data` ability. If the input contains both post fields and Yoast fields, the script updates the post first and Yoast second. WordPress does not make those two requests atomic; if the second request fails, the error reports that the post fields already changed.

The script prints a compact result summary. `--out` writes that summary as JSON. Dry-run output always goes to stdout.

## Constraints

- Update one existing post per run. Do not create, publish, draft or trash a post unless `post.status` explicitly requests a supported status.
- Identify posts by ID or slug, never by title search.
- Never invent article text, SEO values, tags or category IDs. Send only values supplied by the caller.
- Do not update Yoast's generated scores or rendered fields. They are read-only output.
- Use the Yoast ability for Yoast fields. The Yoast metadata REST endpoint is read-only.
- Keep requests on the WordPress REST API and load shared code through `#lib/*`.
- On failure, print one error line and return a non-zero exit code.

## References

- [WordPress posts REST API](https://developer.wordpress.org/rest-api/reference/posts/)
- [WordPress Abilities API REST endpoints](https://developer.wordpress.org/apis/abilities-api/rest-api-endpoints/)
- [Yoast post SEO data abilities](https://developer.yoast.com/features/yoast-seo-abilities/posts-seo-data/)
