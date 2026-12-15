// The label never becomes a network parameter. Only select from public names.
export const norm = (value) =>
  value
    .normalize("NFKD")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
const flat = (s) => norm(s).replaceAll(" ", "");
function display(s) {
  try {
    return decodeURIComponent(s.replace(/[+_]/g, " ")).trim();
  } catch {
    return s;
  }
}
let library;
export function directory() {
  if (library) return library;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 15000);
  return (library = fetch("assets/repair-links.json", { signal: ctrl.signal })
    .then(async (r) => {
      if (!r.ok) throw Error();

      return prepareRows(await r.json());
    })
    .catch((e) => {
      library = null;
      throw e;
    })
    .finally(() => clearTimeout(timer)));
}
export function prepareRows(data) {
  return data.map(([slug, guides]) => {
    const name = display(slug),
      key = norm(name);
    return { name, slug, key, code: flat(name), guides };
  });
}
export function suggestions(rows, query) {
  const key = norm(query),
    value = flat(query);
  if (value.length < 3) return [];
  const tokens = key.split(" ");
  const ranked = [];
  for (const row of rows) {
    let strength = 0;
    if (row.code === value) strength = 8;
    else if (row.code.startsWith(value)) strength = 5;
    else if (row.code.endsWith(value)) strength = 4;
    else if (value.length >= 5 && row.code.includes(value)) strength = 3;
    else if (
      tokens.length > 1 &&
      tokens.every((t) => row.key.split(" ").includes(t))
    )
      strength = 2;
    if (strength)
      ranked.push([
        row,
        strength * 100 +
          Math.min(12, row.guides.length) -
          row.code.length * 0.4,
      ]);
  }
  return ranked
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map((pair) => pair[0]);
}
export function fromLabel(rows, raw) {
  const text = " " + norm(raw.slice(0, 1600)) + " ";
  const hits = rows.filter(
    (r) =>
      (r.guides.length || /\d/.test(r.key)) &&
      r.code.length >= 6 &&
      (r.key.includes(" ") || /\d/.test(r.key)) &&
      text.includes(" " + r.key + " "),
  );
  // Don't route "Phone 9 Ultra" to "Phone 9" if the suffix is missing from the index.
  if (!hits.length) {
    // Label readers often separate the manufacturer and model across lines.
    // Only accept a whole, distinctive mixed model code with one public name.
    const codes = (
      raw.toLowerCase().match(/\b[a-z0-9]+(?:-[a-z0-9]+)*\b/g) || []
    )
      .map(flat)
      .filter((x) => x.length >= 6 && /[a-z]/.test(x) && /\d/.test(x));
    if (!codes.length) return [];
    const choices = rows.filter((r) =>
      codes.some((code) => r.code.endsWith(code)),
    );
    if (choices.length === 1) return choices;
    return [];
  }
  return hits
    .filter(
      (r) =>
        !hits.some(
          (t) => t !== r && (" " + t.key + " ").includes(" " + r.key + " "),
        ) &&
        !/^(?:pro|plus|max|lite|oled|ultra|mini|se|slim|series|xl|\d{1,3})(?: |$)/.test(
          text.split(" " + r.key + " ")[1],
        ),
    )
    .slice(0, 5);
}
export function photoChoices(rows, vector, refs) {
  const ranked = refs
    .map(([slug, ref]) => [slug, ref.reduce((s, a, i) => s + a * vector[i], 0)])
    .sort((a, b) => b[1] - a[1]);
  if (!ranked.length || ranked[0][1] < 0.63) return [];
  return ranked
    .slice(0, 5)
    .filter(([, score]) => score >= ranked[0][1] - 0.085)
    .map(([slug]) => rows.find((r) => r.slug === slug))
    .filter(Boolean);
}
export function allowedName(name) {
  return (
    name.length <= 72 &&
    flat(name).length >= 3 &&
    /[a-z]/i.test(name) &&
    !/[\/@?#=:\\]|\d{12}|\b(serial|imei|password|mac address|s n|email|pin|gun|guns|firearm|rifle|pistol|shotgun|airsoft|revolver|ammo|glock|weapon|grenade|knife|crossbow|taser|handgun|carbine|sword|paintball)\b/i.test(
      name,
    )
  );
}
const brands =
  /^(?:microsoft|sony|valve|google|apple|logitech|nintendo|samsung|canon|dyson) /;
export function rankModels(name, results) {
  const q = norm(name).replace(/ model$/, "");
  const short = q.replace(brands, "");
  const wanted = flat(short.length >= 5 ? short : q);
  const choices = [];
  for (const model of results) {
    if (
      !/^[a-f0-9]{32}$/i.test(model.uid) ||
      typeof model.name !== "string" ||
      model.isAgeRestricted !== false ||
      model.faceCount < 10
    )
      continue;
    const title = norm(model.name);
    if (!allowedName(model.name)) continue;
    if (
      /\b(?:fanart|diorama|concept|skin|holder|stand|wall mount|phone case|prop|character|charger|mockup|toy|cover|dock|accessory|accessories|case|bundle|custom|stylized|scene|adapter|replacement|keychain|flap|lid|mount|bin|buttons|sticker|lightbox|sleeve|shell|keyboard|display stand|battery|grip|protector|headphone stand|decals)\b/.test(
        title.replace(q, ""),
      )
    )
      continue;
    if (!flat(title).includes(wanted)) continue;
    if (
      /\b(controller|gamepad|joystick|remote|dock|headset|joy con)\b/.test(
        title.replace(q, ""),
      )
    )
      continue;
    // Revision and edition tokens must agree in both directions.
    const extraTitle = flat(title).includes(flat(q))
      ? title
      : title.replace(brands, "");
    const extras = flat(extraTitle).replace(flat(q), "").replace(wanted, "");
    if (
      /\d/.test(extras.replace("3d", "")) ||
      /^(?:a|s|e|x|xl|t|fe|z|u|sp)$/.test(extras)
    )
      continue;
    // Also catch joined suffixes followed by extra words, e.g. "Pixel 7a phone".
    const revision = title.match(/\b\d+(?:a|s|e|x|xl|t|fe|z)\b/g) ?? [];
    if (revision.some((code) => !q.split(" ").includes(code))) continue;
    const variants =
      /\b(?:oled|lite|slim|pro|plus|max|ultra|mini|xl|se|edge|fe|digital|elite|wireless|wired)\b/g;
    if (
      (title.match(variants) || []).sort().join() !==
      (q.match(variants) || []).sort().join()
    )
      continue;
    const exact = flat(title) === flat(q) || flat(title) === wanted;
    const score =
      (exact ? 50 : 0) +
      (/\b(?:exploded|disassembly|teardown)\b/.test(title) ? 80 : 0) +
      Math.log1p(model.likeCount || 0) -
      Math.max(0, model.faceCount - 200000) / 20000;
    choices.push({
      id: model.uid,
      name: model.name,
      author:
        model.user?.displayName ||
        model.user?.username ||
        "Sketchfab contributor",
      score,
    });
  }
  return choices.sort((a, b) => b.score - a.score).slice(0, 6);
}
export async function lookupModels(name, signal) {
  if (!allowedName(name)) return [];
  const query = name.replace(/ model$/i, "");
  const url = new URL("https://api.sketchfab.com/v3/search");
  url.search = new URLSearchParams({
    type: "models",
    q: query,
    count: "24",
    restricted: "false",
  });
  const r = await fetch(url, {
    signal,
    credentials: "omit",
    referrerPolicy: "no-referrer",
  });
  if (!r.ok) throw Error();
  const { results } = await r.json();
  if (!Array.isArray(results)) throw Error();
  return rankModels(name, results);
}
export function guideList(row) {
  const priority = (title) =>
    /disassembl|opening /i.test(title)
      ? 0
      : /back cover|rear panel|rear case|back panel|outer shell|back housing|outer case|faceplate|upper case|front cover/i.test(
            title,
          )
        ? 1
        : /screen replacement|ear pads replacement/i.test(title)
          ? 2
          : /teardown/i.test(title)
            ? 5
            : /battery replacement/i.test(title)
              ? 3
              : 4;
  return row.guides
    .map((path) => {
      const [slug, id] = path.split("/");
      const name = display(slug);
      return {
        name,
        id,
        href: "https://www.ifixit.com/Guide/" + path,
        rank: priority(name),
      };
    })
    .filter((g) => /^\d+$/.test(g.id))
    .filter(
      (g) =>
        !/\b(power brick|charge kit|accessory kit|charging dock)\b/i.test(
          g.name.replace(row.name, ""),
        ),
    )
    .sort((a, b) => a.rank - b.rank || a.name.localeCompare(b.name));
}
