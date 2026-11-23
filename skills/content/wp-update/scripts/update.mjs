#!/usr/bin/env node

import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { isEntryPoint } from "#lib/cli.mjs";
import { findPostBySlug, wpRequest } from "#lib/wp-client.mjs";
import { resolveWpConfig } from "#lib/wp-config.mjs";

const POST_FIELDS = new Set([
  "title",
  "content",
  "excerpt",
  "status",
  "slug",
  "date",
  "featured_media",
  "categories",
  "tags",
]);

const YOAST_FIELDS = new Set([
  "seo_title",
  "meta_description",
  "focus_keyphrase",
  "canonical",
  "is_cornerstone",
  "noindex",
  "nofollow",
  "noimageindex",
  "noarchive",
  "nosnippet",
  "open_graph_title",
  "open_graph_description",
  "twitter_title",
  "twitter_description",
  "schema_page_type",
  "schema_article_type",
]);

const POST_STATUSES = new Set(["draft", "publish", "pending", "private", "future"]);
const YOAST_BOOLEAN_FIELDS = new Set([
  "is_cornerstone",
  "nofollow",
  "noimageindex",
  "noarchive",
  "nosnippet",
]);
const YOAST_NULLABLE_BOOLEAN_FIELDS = new Set(["noindex"]);
const YOAST_TEXT_FIELDS = new Set([...YOAST_FIELDS].filter((field) => !YOAST_BOOLEAN_FIELDS.has(field) && !YOAST_NULLABLE_BOOLEAN_FIELDS.has(field)));
const YOAST_ABILITY = "yoast-seo/update-post-seo-data";

const USAGE =
  "Usage: node scripts/update.mjs --config site.json --file article-update.json [--id <wp_id>] [--dry-run] [--out result.json]";

function parseArgs(argv) {
  const options = {};
  for (let index = 0; index < argv.length; index += 1) {
    const flag = argv[index];
    if (flag === "--dry-run") {
      options.dryRun = true;
      continue;
    }
    if (["--config", "--file", "--id", "--out"].includes(flag)) {
      const value = argv[index + 1];
      if (!value || value.startsWith("--")) throw new Error(`Missing value for ${flag}.`);
      options[flag.slice(2)] = value;
      index += 1;
      continue;
    }
    throw new Error(`Unknown argument: ${flag}.`);
  }
  return options;
}

function readJson(path, label) {
  try {
    return JSON.parse(readFileSync(resolve(path), "utf8").replace(/^\uFEFF/, ""));
  } catch (error) {
    throw new Error(`Cannot read ${label} ${path}: ${error.message}`);
  }
}

function requireRecord(value, label) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error(`${label} must be a JSON object.`);
  }
  return value;
}

function validateFields(input, allowed, label) {
  const fields = requireRecord(input, label);
  const unknown = Object.keys(fields).filter((field) => !allowed.has(field));
  if (unknown.length > 0) throw new Error(`${label} contains unsupported fields: ${unknown.join(", ")}.`);
  if (Object.keys(fields).length === 0) throw new Error(`${label} must contain at least one field.`);
  return fields;
}

function validatePostFields(input) {
  const fields = validateFields(input, POST_FIELDS, "post");
  if ("status" in fields && !POST_STATUSES.has(fields.status)) {
    throw new Error(`post.status must be one of: ${[...POST_STATUSES].join(", ")}.`);
  }
  for (const field of ["title", "content", "excerpt", "slug", "date"]) {
    if (field in fields && typeof fields[field] !== "string") {
      throw new Error(`post.${field} must be a string.`);
    }
  }
  if ("featured_media" in fields && (!Number.isSafeInteger(fields.featured_media) || fields.featured_media < 0)) {
    throw new Error("post.featured_media must be a non-negative integer.");
  }
  for (const field of ["categories", "tags"]) {
    if (
      field in fields &&
      (!Array.isArray(fields[field]) ||
        fields[field].some((id) => !Number.isSafeInteger(id) || id < 1))
    ) {
      throw new Error(`post.${field} must be an array of positive integer IDs.`);
    }
  }
  return fields;
}

function validateYoastFields(input) {
  const fields = validateFields(input, YOAST_FIELDS, "yoast");
  for (const field of YOAST_BOOLEAN_FIELDS) {
    if (field in fields && typeof fields[field] !== "boolean") {
      throw new Error(`yoast.${field} must be a boolean.`);
    }
  }
  for (const field of YOAST_NULLABLE_BOOLEAN_FIELDS) {
    if (field in fields && fields[field] !== null && typeof fields[field] !== "boolean") {
      throw new Error(`yoast.${field} must be a boolean or null.`);
    }
  }
  for (const field of YOAST_TEXT_FIELDS) {
    if (field in fields && fields[field] !== null && typeof fields[field] !== "string") {
      throw new Error(`yoast.${field} must be a string or null.`);
    }
  }
  return fields;
}

function targetIdFrom(options, update) {
  const rawId = options.id ?? update.wp_id;
  if (rawId === undefined || rawId === null || rawId === "") return null;
  const id = Number(rawId);
  if (!Number.isSafeInteger(id) || id < 1) throw new Error("Post ID must be a positive integer.");
  return id;
}

function wpJsonBase(baseUrl) {
  const base = String(baseUrl).replace(/\/+$/, "");
  return base.endsWith("/wp-json") ? base : `${base}/wp-json`;
}

async function requestYoastAbility(baseUrl, auth, method, body) {
  const path = method === "GET" ? YOAST_ABILITY : `${YOAST_ABILITY}/run`;
  const response = await fetch(`${wpJsonBase(baseUrl)}/wp-abilities/v1/abilities/${path}`, {
    method,
    headers: {
      Authorization: auth,
      Accept: "application/json",
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  if (!response.ok) {
    const detail = (await response.text().catch(() => "")).replace(/\s+/g, " ").trim();
    const suffix = detail ? `: ${detail}` : "";
    throw new Error(`Yoast ability request failed: ${response.status} ${response.statusText}${suffix}`);
  }
  return response.json();
}

async function resolvePost(baseUrl, auth, update, id) {
  const slug = typeof update.slug === "string" ? update.slug : "";
  let post = null;
  if (id) {
    post = await wpRequest(baseUrl, `posts/${id}?context=edit`, { auth });
  } else if (slug) {
    post = await findPostBySlug(baseUrl, auth, slug);
  } else {
    throw new Error("Identify the existing post with wp_id or slug.");
  }
  if (!post?.id) throw new Error("No existing post matched the supplied ID or slug. No post was created.");
  if (slug && post.slug !== slug) {
    throw new Error(`Post ID ${post.id} has slug "${post.slug}", not the supplied slug "${slug}".`);
  }
  return post;
}

function emit(value, out) {
  const json = `${JSON.stringify(value, null, 2)}\n`;
  if (out) {
    writeFileSync(resolve(out), json, "utf8");
    console.error(`Wrote ${out}`);
  } else {
    process.stdout.write(json);
  }
}

export async function run(argv = process.argv.slice(2)) {
  let options;
  try {
    options = parseArgs(argv);
    if (!options.config || !options.file) throw new Error(`Pass --config and --file. ${USAGE}`);

    const update = requireRecord(readJson(options.file, "update"), "Update file");
    const unknown = Object.keys(update).filter((field) => !["wp_id", "slug", "post", "yoast"].includes(field));
    if (unknown.length > 0) throw new Error(`Update file contains unsupported fields: ${unknown.join(", ")}.`);
    const id = targetIdFrom(options, update);
    const slug = typeof update.slug === "string" && update.slug.trim() ? update.slug : null;
    const postFields = update.post === undefined ? null : validatePostFields(update.post);
    const yoastFields = update.yoast === undefined ? null : validateYoastFields(update.yoast);
    if (!postFields && !yoastFields) throw new Error("Provide a non-empty post object, a yoast object, or both.");
    const config = readJson(options.config, "config");
    const { baseUrl, authType, authHeader } = resolveWpConfig(config);

    if (options.dryRun) {
      emit(
        {
          dryRun: true,
          baseUrl,
          authType,
          target: id ? { wp_id: id, ...(slug ? { expectedSlug: slug } : {}) } : { slug },
          changes: {
            ...(postFields ? { post: postFields } : {}),
            ...(yoastFields ? { yoast: yoastFields } : {}),
          },
        },
        null,
      );
      return;
    }

    const existing = await resolvePost(baseUrl, authHeader, update, id);
    if (yoastFields) await requestYoastAbility(baseUrl, authHeader, "GET");

    let postResult = null;
    if (postFields) {
      postResult = await wpRequest(baseUrl, `posts/${existing.id}`, {
        method: "POST",
        auth: authHeader,
        body: postFields,
      });
    }

    let yoastResult = null;
    if (yoastFields) {
      try {
        yoastResult = await requestYoastAbility(baseUrl, authHeader, "POST", {
          input: { post_id: existing.id, ...yoastFields },
        });
      } catch (error) {
        if (postResult) {
          throw new Error(`Post ${existing.id} fields were updated, but Yoast fields failed: ${error.message}`);
        }
        throw error;
      }
    }

    const result = {
      id: existing.id,
      slug: postResult?.slug ?? existing.slug,
      link: postResult?.link ?? existing.link,
      ...(postResult ? { post: { updatedFields: Object.keys(postFields), status: postResult.status } } : {}),
      ...(yoastResult ? { yoast: yoastResult } : {}),
    };
    emit(result, options.out);
    return result;
  } catch (error) {
    console.error(String(error?.message ?? error).replace(/[\r\n]+/g, " "));
    process.exitCode = 1;
    return null;
  }
}

if (isEntryPoint(import.meta.url)) await run();

export default run;
