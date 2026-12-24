#!/usr/bin/env node
/**
 * Build feed.xml from data/models.json.
 * Node.js only; no third-party packages.
 */

import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const MODELS_PATH = join(ROOT, "data", "models.json");
const FEED_PATH = join(ROOT, "feed.xml");
const SITE_URL = "https://lim792.github.io/ai-model-tracker/";
const FEED_URL = "https://lim792.github.io/ai-model-tracker/feed.xml";
const MAX_ITEMS = 50;

function escapeXml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

function formatTokens(value) {
  if (value == null || Number.isNaN(Number(value))) return null;
  const n = Number(value);
  if (n >= 1_000_000 && n % 1_000_000 === 0) return `${n / 1_000_000}M`;
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1).replace(/\.0$/, "")}M`;
  if (n >= 1_000 && n % 1_000 === 0) return `${n / 1_000}K`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1).replace(/\.0$/, "")}K`;
  return String(n);
}

function formatUsd(value) {
  if (value == null || Number.isNaN(Number(value))) return null;
  const n = Number(value);
  if (n === 0) return "$0";
  const rounded = Math.round(n * 10000) / 10000;
  if (Math.round(rounded * 100) / 100 === rounded) return `$${rounded.toFixed(2)}`;
  if (Math.round(rounded * 1000) / 1000 === rounded) return `$${rounded.toFixed(3)}`;
  return `$${rounded.toFixed(4)}`;
}

function formatPrice(pricing) {
  if (!pricing || typeof pricing !== "object") return "Price not published";
  const unit = pricing.unit ? ` ${pricing.unit}` : "";
  const input = formatUsd(pricing.input_usd);
  const output = formatUsd(pricing.output_usd);
  if (input && output) return `${input} input / ${output} output${unit}`;
  if (output) return `${output}${unit}`;
  if (input) return `${input}${unit}`;
  if (pricing.unit) return `Price listed ${pricing.unit}; figures not published`;
  return "Price not published";
}

function rfc822Date(isoDate) {
  const date = isoDate ? new Date(`${isoDate}T00:00:00Z`) : new Date();
  if (Number.isNaN(date.getTime())) return new Date().toUTCString();
  return date.toUTCString();
}

function compareNewestFirst(a, b) {
  const dateCmp = String(b.release_date || "").localeCompare(String(a.release_date || ""));
  if (dateCmp !== 0) return dateCmp;
  const addedCmp = String(b.added || "").localeCompare(String(a.added || ""));
  if (addedCmp !== 0) return addedCmp;
  return String(a.id || "").localeCompare(String(b.id || ""));
}

function itemDescription(model) {
  const context = formatTokens(model.context_window_tokens);
  const parts = [
    `Type: ${model.type || "Unknown"}.`,
    `Maker: ${model.maker || "Unknown"}.`,
    `Price: ${formatPrice(model.pricing)}.`,
    `Context: ${context ? `${context} tokens` : "not published"}.`,
  ];
  if (model.summary) parts.push(model.summary);
  return parts.join(" ");
}

function lastBuildDate(models) {
  const stamps = models
    .map((model) => model.added || model.release_date)
    .filter(Boolean)
    .sort();
  const latest = stamps.at(-1);
  return latest ? rfc822Date(latest) : null;
}

function buildFeed(models) {
  const latest = [...models].sort(compareNewestFirst).slice(0, MAX_ITEMS);
  const lastBuild = lastBuildDate(models);
  const itemsXml = latest
    .map((model) => {
      const title = `${model.name || "Untitled model"} (${model.maker || "Unknown maker"})`;
      const link = model.source_url || SITE_URL;
      const guid = model.id || link;
      return [
        "    <item>",
        `      <title>${escapeXml(title)}</title>`,
        `      <link>${escapeXml(link)}</link>`,
        `      <guid isPermaLink="false">${escapeXml(guid)}</guid>`,
        `      <pubDate>${escapeXml(rfc822Date(model.release_date))}</pubDate>`,
        `      <category>${escapeXml(model.type || "Unknown")}</category>`,
        `      <description>${escapeXml(itemDescription(model))}</description>`,
        "    </item>",
      ].join("\n");
    })
    .join("\n");

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">',
    "  <channel>",
    "    <title>AI Model Tracker</title>",
    `    <link>${escapeXml(SITE_URL)}</link>`,
    "    <description>New AI models across text, voice, image and video, with prices and specs</description>",
    "    <language>en-gb</language>",
    lastBuild ? `    <lastBuildDate>${escapeXml(lastBuild)}</lastBuildDate>` : null,
    `    <atom:link href="${escapeXml(FEED_URL)}" rel="self" type="application/rss+xml"/>`,
    itemsXml,
    "  </channel>",
    "</rss>",
    "",
  ]
    .filter((line) => line != null && line !== "")
    .join("\n");
}

function main() {
  const raw = readFileSync(MODELS_PATH, "utf8");
  const models = JSON.parse(raw);
  if (!Array.isArray(models)) {
    throw new Error("data/models.json must be a JSON array");
  }
  const xml = buildFeed(models);
  writeFileSync(FEED_PATH, xml, "utf8");
  console.log(`Wrote ${FEED_PATH} with ${Math.min(models.length, MAX_ITEMS)} item(s).`);
}

main();
