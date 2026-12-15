import { $, icon } from "./common.js";
import { guideList, lookupModels } from "./discovery.js";

function link(url, label) {
  const a = document.createElement("a");
  a.href = url;
  a.target = "_blank";
  a.rel = "noopener noreferrer";
  a.textContent = label + " ↗";
  return a;
}
function viewer(place, src, title) {
  const frame = document.createElement("iframe");
  frame.title = title;
  frame.referrerPolicy = "no-referrer";
  frame.allow = "fullscreen; xr-spatial-tracking";
  frame.allowFullscreen = true;
  frame.src = src;
  place.replaceChildren(frame);
}
function menu(target, options, choose) {
  target.replaceChildren(
    ...options.map((item, i) => new Option(item.name, String(i))),
  );
  target.onchange = () => choose(options[+target.value]);
  target.hidden = options.length < 2;
  choose(options[0]);
}
function message(el, msg) {
  const p = document.createElement("p");
  p.textContent = msg;
  el.replaceChildren(p);
}

export function showOnline(
  root,
  row,
  back,
  unconfirmed = false,
  photo = false,
) {
  const { name, slug } = row;
  const ctrl = new AbortController();
  const live = () =>
    !ctrl.signal.aborted && root.isConnected && root.contains(host);
  const host = document.createElement("section");
  host.className = "sourceView";
  root.replaceChildren(host);
  host.innerHTML = `
 <button id="backFinder">${icon("back")} All products</button>
 <h2></h2>
 <p class="sourceNote"></p>
 <div class="sourceColumns">
 <section><h3>3D model <small>Sketchfab</small></h3>
 <select id="chooseModel" aria-label="Choose a 3D model" hidden></select>
 <div id="modelFrame" class="sourceFrame" aria-live="polite"><p>Searching for a matching 3D model…</p></div>
 <div class="sourceLinks" id="modelOrigin"></div>
 </section>
 <section><h3>Repair guides <small>iFixit</small></h3>
 <select id="chooseGuide" aria-label="Choose an iFixit guide" hidden></select>
 <div id="guideFrame" class="sourceFrame"></div>
 <div class="sourceLinks" id="guideOrigin"></div>
 </section>
 </div>`;
  host.querySelector("h2").textContent =
    (unconfirmed ? "Possible match · " : photo ? "Photo match · " : "") + name;
  const note = host.querySelector(".sourceNote");
  note.textContent =
    "Compare the model and guide with your device before starting. Community models can differ from the real parts.";
  $("backFinder").onclick = back;
  const encoded = encodeURIComponent(name);
  const guides = guideList(row);
  const device = slug
    ? "https://www.ifixit.com/Device/" + slug
    : "https://www.ifixit.com/Search?query=" + encoded;
  const guideOrigin = $("guideOrigin");
  function openGuides() {
    if (guides.length) {
      menu($("chooseGuide"), guides, (guide) => {
        viewer(
          $("guideFrame"),
          "https://www.ifixit.com/Guide/Embed/" + guide.id,
          guide.name,
        );
        guideOrigin.replaceChildren(
          link(
            guide.href,
            guides.length === 1 ? guide.name : "Open full guide",
          ),
          link(device, "Device page"),
        );
      });
    } else {
      message(
        $("guideFrame"),
        slug
          ? "No individual steps indexed for this model. Check the device page for newer guides."
          : "No exact guide in the index. Try the brand and model printed on the label.",
      );
      guideOrigin.replaceChildren(
        link(device, slug ? "Check device page" : "Search iFixit"),
      );
    }
  }
  if (unconfirmed) {
    message(
      $("guideFrame"),
      "Compare the shape and controls with your item before opening this guide.",
    );
    const confirm = document.createElement("button");
    confirm.className = "primary";
    confirm.textContent = "This is my model";
    confirm.onclick = () => {
      host.querySelector("h2").textContent = name;
      openGuides();
    };
    $("guideFrame").append(confirm);
  } else openGuides();
  const timeout = setTimeout(() => ctrl.abort(), 16000);
  const browse = () =>
    link(
      "https://sketchfab.com/search?type=models&q=" + encoded,
      "Browse Sketchfab",
    );
  const frame = $("modelFrame"),
    origin = $("modelOrigin");
  origin.append(browse());
  lookupModels(name, ctrl.signal)
    .then((models) => {
      if (!live()) return;
      if (!models.length) {
        message(
          frame,
          "No close 3D match. Try a shorter product name or use the scan tools below.",
        );
        return;
      }
      menu($("chooseModel"), models, (m) => {
        viewer(
          frame,
          "https://sketchfab.com/models/" + m.id + "/embed?autostart=1",
          m.name,
        );
        origin.replaceChildren(
          link(
            "https://sketchfab.com/models/" + m.id,
            m.name + " · " + m.author,
          ),
        );
      });
    })
    .catch(() => {
      if (host.isConnected && root.contains(host))
        message(
          frame,
          "The 3D search is unavailable. Open Sketchfab directly or try again.",
        );
    })
    .finally(() => clearTimeout(timeout));
  return {
    abort() {
      clearTimeout(timeout);
      ctrl.abort();
      host.remove();
    },
  };
}
