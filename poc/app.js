// SFEX POC — Journey editor.
//
// Domain terms come from GLOSSARY.md. A Journey owns one JourneyProfile plus a
// library of SegmentProfiles and a library of TrainCharacteristics. The
// JourneyProfile's route is an ordered sequence of SegmentProfileReferences,
// each of which points at one SegmentProfile and may carry one
// TrainCharacteristicsRef. SPs and TCs are defined per journey, so renaming a
// definition flows through every reference that points at it.

/** @typedef {{ id: string, name: string, lengthMeters: number | null }} SegmentProfile */
/** @typedef {{ id: string, name: string, trainType: string }} TrainCharacteristics */
/** @typedef {{ id: string, segmentProfileId: string, trainCharacteristicsRefId: string | null }} SegmentProfileReference */
/** @typedef {{ id: string, name: string, segmentProfileReferences: SegmentProfileReference[] }} JourneyProfile */
/** @typedef {{ name: string, journeyProfile: JourneyProfile, segmentProfiles: SegmentProfile[], trainCharacteristics: TrainCharacteristics[] }} Journey */

// ---------------------------------------------------------------------------
// Store
// ---------------------------------------------------------------------------

const nextId = (() => {
  let n = 0;
  return (prefix) => `${prefix}-${++n}`;
})();

/** @returns {Journey} */
function seedJourney() {
  const sp1 = { id: nextId("sp"), name: "Bern — Thun", lengthMeters: 31000 };
  const sp2 = { id: nextId("sp"), name: "Thun — Spiez", lengthMeters: 11500 };
  const sp3 = { id: nextId("sp"), name: "Spiez — Interlaken Ost", lengthMeters: 19000 };

  const tc1 = { id: nextId("tc"), name: "RABe 515 — full load", trainType: "EMU" };
  const tc2 = { id: nextId("tc"), name: "RABe 515 — reduced load", trainType: "EMU" };

  const spr = (sp, tc = null) => ({
    id: nextId("spr"),
    segmentProfileId: sp.id,
    trainCharacteristicsRefId: tc ? tc.id : null,
  });

  return {
    name: "IC 61 — Bern to Interlaken Ost (test fixture)",
    segmentProfiles: [sp1, sp2, sp3],
    trainCharacteristics: [tc1, tc2],
    journeyProfile: {
      id: nextId("jp"),
      name: "JP 2025-01",
      segmentProfileReferences: [spr(sp1, tc1), spr(sp2), spr(sp3, tc2)],
    },
  };
}

/** @type {Journey} */
let journey = seedJourney();
const subscribers = new Set();
const notify = () => subscribers.forEach((fn) => fn());

// Commands expose the only ways the UI mutates the journey. Mirrors the
// state-ownership rule in docs/agents/frontend-architecture.md: the UI calls
// commands, never touches state objects directly.
const commands = {
  renameJourney(name) {
    journey = { ...journey, name };
    notify();
  },

  // -- Segment Profile library --------------------------------------------
  addSegmentProfile({ name, lengthMeters }) {
    const sp = { id: nextId("sp"), name, lengthMeters };
    journey = { ...journey, segmentProfiles: [...journey.segmentProfiles, sp] };
    notify();
  },
  renameSegmentProfile(id, name) {
    journey = {
      ...journey,
      segmentProfiles: journey.segmentProfiles.map((sp) =>
        sp.id === id ? { ...sp, name } : sp
      ),
    };
    notify();
  },
  deleteSegmentProfile(id) {
    if (countSprReferencesTo(id) > 0) {
      throw new Error("Segment Profile is still referenced from the route.");
    }
    journey = {
      ...journey,
      segmentProfiles: journey.segmentProfiles.filter((sp) => sp.id !== id),
    };
    notify();
  },

  // -- Train Characteristics library --------------------------------------
  addTrainCharacteristics({ name, trainType }) {
    const tc = { id: nextId("tc"), name, trainType };
    journey = { ...journey, trainCharacteristics: [...journey.trainCharacteristics, tc] };
    notify();
  },
  deleteTrainCharacteristics(id) {
    if (countTcRefReferencesTo(id) > 0) {
      throw new Error("Train Characteristics is still referenced from the route.");
    }
    journey = {
      ...journey,
      trainCharacteristics: journey.trainCharacteristics.filter((tc) => tc.id !== id),
    };
    notify();
  },

  // -- Route (JourneyProfile.segmentProfileReferences) --------------------
  appendSegmentProfileReference(segmentProfileId) {
    const spr = { id: nextId("spr"), segmentProfileId, trainCharacteristicsRefId: null };
    journey = {
      ...journey,
      journeyProfile: {
        ...journey.journeyProfile,
        segmentProfileReferences: [...journey.journeyProfile.segmentProfileReferences, spr],
      },
    };
    notify();
  },
  changeSegmentProfileReferenceTarget(sprId, segmentProfileId) {
    journey = {
      ...journey,
      journeyProfile: {
        ...journey.journeyProfile,
        segmentProfileReferences: journey.journeyProfile.segmentProfileReferences.map((spr) =>
          spr.id === sprId ? { ...spr, segmentProfileId } : spr
        ),
      },
    };
    notify();
  },
  setTrainCharacteristicsRef(sprId, trainCharacteristicsRefId) {
    journey = {
      ...journey,
      journeyProfile: {
        ...journey.journeyProfile,
        segmentProfileReferences: journey.journeyProfile.segmentProfileReferences.map((spr) =>
          spr.id === sprId ? { ...spr, trainCharacteristicsRefId } : spr
        ),
      },
    };
    notify();
  },
  moveSegmentProfileReference(sprId, delta) {
    const list = journey.journeyProfile.segmentProfileReferences;
    const i = list.findIndex((s) => s.id === sprId);
    const j = i + delta;
    if (i === -1 || j < 0 || j >= list.length) return;
    const next = list.slice();
    [next[i], next[j]] = [next[j], next[i]];
    journey = {
      ...journey,
      journeyProfile: { ...journey.journeyProfile, segmentProfileReferences: next },
    };
    notify();
  },
  removeSegmentProfileReference(sprId) {
    journey = {
      ...journey,
      journeyProfile: {
        ...journey.journeyProfile,
        segmentProfileReferences: journey.journeyProfile.segmentProfileReferences.filter(
          (s) => s.id !== sprId
        ),
      },
    };
    notify();
  },
};

// Selectors ---------------------------------------------------------------

const countSprReferencesTo = (segmentProfileId) =>
  journey.journeyProfile.segmentProfileReferences.filter(
    (spr) => spr.segmentProfileId === segmentProfileId
  ).length;

const countTcRefReferencesTo = (tcId) =>
  journey.journeyProfile.segmentProfileReferences.filter(
    (spr) => spr.trainCharacteristicsRefId === tcId
  ).length;

const findSegmentProfile = (id) =>
  journey.segmentProfiles.find((sp) => sp.id === id) ?? null;
const findTrainCharacteristics = (id) =>
  journey.trainCharacteristics.find((tc) => tc.id === id) ?? null;

// ---------------------------------------------------------------------------
// XML export
// ---------------------------------------------------------------------------
//
// SFERA's real XML shape is defined by the UIC XSD. The repo rule in
// docs/agents/sfera-spec.md is to keep the XSD unmodified and not to
// reproduce spec text. The exporter below is a POC: element names come from
// GLOSSARY.md (Journey, JourneyProfile, SegmentProfile,
// SegmentProfileReference, TrainCharacteristics, TrainCharacteristicsRef),
// not from IRS 90940. Mapping this onto conformant SFERA messages is a
// separate piece of work tied to the real schemas.

const xmlEscape = (value) =>
  String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");

const xmlAttrs = (attrs) =>
  Object.entries(attrs)
    .filter(([, v]) => v !== null && v !== undefined)
    .map(([k, v]) => `${k}="${xmlEscape(v)}"`)
    .join(" ");

function serializeJourneyToXml(j) {
  const lines = [];
  const indent = (depth, line) => lines.push("  ".repeat(depth) + line);

  lines.push('<?xml version="1.0" encoding="UTF-8"?>');
  lines.push(
    "<!-- SFEX POC export. Element names come from the SFEX glossary, not from IRS 90940. -->"
  );
  indent(0, `<Journey ${xmlAttrs({ name: j.name })}>`);

  indent(1, "<SegmentProfiles>");
  for (const sp of j.segmentProfiles) {
    indent(
      2,
      `<SegmentProfile ${xmlAttrs({
        id: sp.id,
        name: sp.name,
        lengthMeters: sp.lengthMeters,
      })}/>`
    );
  }
  indent(1, "</SegmentProfiles>");

  indent(1, "<TrainCharacteristicsList>");
  for (const tc of j.trainCharacteristics) {
    indent(
      2,
      `<TrainCharacteristics ${xmlAttrs({
        id: tc.id,
        name: tc.name,
        trainType: tc.trainType,
      })}/>`
    );
  }
  indent(1, "</TrainCharacteristicsList>");

  indent(
    1,
    `<JourneyProfile ${xmlAttrs({ id: j.journeyProfile.id, name: j.journeyProfile.name })}>`
  );
  for (const spr of j.journeyProfile.segmentProfileReferences) {
    const sprAttrs = xmlAttrs({ id: spr.id, segmentProfileId: spr.segmentProfileId });
    if (spr.trainCharacteristicsRefId) {
      indent(2, `<SegmentProfileReference ${sprAttrs}>`);
      indent(
        3,
        `<TrainCharacteristicsRef ${xmlAttrs({
          trainCharacteristicsId: spr.trainCharacteristicsRefId,
        })}/>`
      );
      indent(2, "</SegmentProfileReference>");
    } else {
      indent(2, `<SegmentProfileReference ${sprAttrs}/>`);
    }
  }
  indent(1, "</JourneyProfile>");

  indent(0, "</Journey>");
  return lines.join("\n") + "\n";
}

function slugify(value) {
  return (
    value
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "journey"
  );
}

function downloadJourneyXml() {
  const xml = serializeJourneyToXml(journey);
  const blob = new Blob([xml], { type: "application/xml" });
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement("a"), {
    href: url,
    download: `${slugify(journey.name)}.xml`,
  });
  document.body.append(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
  showToast("Downloaded journey as XML.", "success");
}

// ---------------------------------------------------------------------------
// Rendering helpers
// ---------------------------------------------------------------------------

/** Create an element with attributes, event listeners and children. */
function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (value == null || value === false) continue;
    if (key === "class") el.className = value;
    else if (key === "style" && typeof value === "object") Object.assign(el.style, value);
    else if (key.startsWith("on") && typeof value === "function") {
      el.addEventListener(key.slice(2).toLowerCase(), value);
    } else if (value === true) el.setAttribute(key, "");
    else el.setAttribute(key, String(value));
  }
  for (const child of children.flat()) {
    if (child == null || child === false) continue;
    el.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
  return el;
}

function showToast(message, type = "info") {
  const slot = document.getElementById("toast-slot");
  const note = h("sbb-notification", { type, "disable-animation": false }, message);
  slot.append(note);
  setTimeout(() => note.remove(), 4000);
}

// ---------------------------------------------------------------------------
// Views
// ---------------------------------------------------------------------------

function JourneyMeta() {
  const nameField = h("sbb-form-field", { "floating-label": true },
    h("label", { slot: "label" }, "Journey name"),
    h("input", {
      type: "text",
      value: journey.name,
      onchange: (e) => commands.renameJourney(e.target.value),
    })
  );

  const stats = h("div", { class: "journey-meta__stats" },
    h("sbb-title", { level: "6", "visual-level": "6", style: "margin:0" },
      `${journey.journeyProfile.segmentProfileReferences.length} segment references · ` +
      `${journey.segmentProfiles.length} segment profiles · ` +
      `${journey.trainCharacteristics.length} train characteristics`
    ),
    h("sbb-secondary-button", {
      size: "m",
      "icon-name": "download-small",
      onclick: downloadJourneyXml,
    }, "Download XML")
  );

  return h("section", { class: "journey-meta" }, nameField, stats);
}

function RouteView() {
  const section = h("section");
  section.append(
    h("sbb-title", { level: "3", "visual-level": "4", class: "section-title" },
      "Route — JourneyProfile"
    )
  );

  if (journey.journeyProfile.segmentProfileReferences.length === 0) {
    section.append(
      h("p", { class: "empty-hint" },
        "No references yet. Add one below to build the route."
      )
    );
  } else {
    section.append(
      h("ol", { class: "route-list" },
        journey.journeyProfile.segmentProfileReferences.map((spr, idx) =>
          RouteItem(spr, idx)
        )
      )
    );
  }

  section.append(h("sbb-divider", { style: "margin-block: var(--sbb-spacing-fixed-4x)" }));
  section.append(AddReferenceForm());
  return section;
}

function RouteItem(spr, idx) {
  const sp = findSegmentProfile(spr.segmentProfileId);
  const tc = spr.trainCharacteristicsRefId
    ? findTrainCharacteristics(spr.trainCharacteristicsRefId)
    : null;

  const spSelect = h("sbb-select", {
    value: spr.segmentProfileId,
    onchange: (e) => commands.changeSegmentProfileReferenceTarget(spr.id, e.target.value),
  },
    journey.segmentProfiles.map((candidate) =>
      h("sbb-option", { value: candidate.id }, candidate.name)
    )
  );

  const spField = h("sbb-form-field", {},
    h("label", { slot: "label" }, "Segment Profile"),
    spSelect,
  );

  const tcSelect = h("sbb-select", {
    value: spr.trainCharacteristicsRefId ?? "",
    placeholder: "No change",
    onchange: (e) =>
      commands.setTrainCharacteristicsRef(spr.id, e.target.value || null),
  },
    h("sbb-option", { value: "" }, "— No change"),
    journey.trainCharacteristics.map((candidate) =>
      h("sbb-option", { value: candidate.id }, candidate.name)
    )
  );

  const tcField = h("sbb-form-field", {},
    h("label", { slot: "label" }, "Train Characteristics Ref"),
    tcSelect,
  );

  const card = h("sbb-card", { color: "milk" },
    h("div", { class: "route-item__body" },
      spField,
      tcField,
      tc && h("sbb-chip-label", {},
        tc.trainType + " · " + tc.name
      ),
      !sp && h("sbb-notification", { type: "error", readonly: true },
        "This reference points at a Segment Profile that no longer exists."
      ),
    )
  );

  const actions = h("div", { class: "route-item__actions" },
    h("sbb-mini-button", {
      "icon-name": "arrow-long-up-small",
      "aria-label": "Move earlier in route",
      disabled: idx === 0 ? true : undefined,
      onclick: () => commands.moveSegmentProfileReference(spr.id, -1),
    }),
    h("sbb-mini-button", {
      "icon-name": "arrow-long-down-small",
      "aria-label": "Move later in route",
      disabled:
        idx === journey.journeyProfile.segmentProfileReferences.length - 1
          ? true
          : undefined,
      onclick: () => commands.moveSegmentProfileReference(spr.id, 1),
    }),
    h("sbb-mini-button", {
      "icon-name": "trash-small",
      "aria-label": "Remove reference from route",
      onclick: () => commands.removeSegmentProfileReference(spr.id),
    })
  );

  return h("li", { class: "route-item" },
    h("div", { class: "route-item__index" }, String(idx + 1)),
    card,
    actions
  );
}

function AddReferenceForm() {
  let selectedId = journey.segmentProfiles[0]?.id ?? "";

  const select = h("sbb-select", {
    value: selectedId,
    onchange: (e) => {
      selectedId = e.target.value;
    },
  },
    journey.segmentProfiles.map((sp) =>
      h("sbb-option", { value: sp.id }, sp.name)
    )
  );

  const field = h("sbb-form-field", {},
    h("label", { slot: "label" }, "Segment Profile"),
    select,
  );

  const addButton = h("sbb-button", {
    "icon-name": "plus-small",
    disabled: journey.segmentProfiles.length === 0 ? true : undefined,
    onclick: () => {
      if (!selectedId) return;
      commands.appendSegmentProfileReference(selectedId);
      showToast("Appended Segment Profile Reference.", "success");
    },
  }, "Add to route");

  return h("div", { class: "library-form library-form--wide" },
    h("sbb-title", { level: "6", "visual-level": "6", style: "margin:0" },
      "Append reference"
    ),
    field,
    addButton
  );
}

function SegmentProfilesView() {
  const section = h("section");
  section.append(
    h("sbb-title", { level: "3", "visual-level": "4", class: "section-title" },
      "Segment Profiles"
    )
  );
  section.append(
    h("p", { class: "empty-hint" },
      "A Segment Profile defines a section of track. Each occurrence in the route is a separate Segment Profile Reference."
    )
  );
  section.append(AddSegmentProfileForm());

  if (journey.segmentProfiles.length === 0) {
    section.append(h("p", { class: "empty-hint" }, "No Segment Profiles defined."));
    return section;
  }

  section.append(
    h("ul", { class: "library-list" },
      journey.segmentProfiles.map((sp) => {
        const refs = countSprReferencesTo(sp.id);
        return h("li", {},
          h("sbb-card", { color: "milk" },
            h("div", { class: "library-item" },
              h("sbb-form-field", {},
                h("label", { slot: "label" }, "Name"),
                h("input", {
                  type: "text",
                  value: sp.name,
                  onchange: (e) => commands.renameSegmentProfile(sp.id, e.target.value),
                }),
              ),
              h("div", { class: "library-item__meta" },
                sp.lengthMeters != null
                  ? `${sp.lengthMeters.toLocaleString()} m`
                  : "Length not set"
              ),
              h("div", { class: "library-item__ref-count" },
                `Referenced ${refs} time${refs === 1 ? "" : "s"} in the route`
              ),
              h("sbb-secondary-button", {
                size: "s",
                disabled: refs > 0 ? true : undefined,
                "icon-name": "trash-small",
                onclick: () => {
                  try {
                    commands.deleteSegmentProfile(sp.id);
                  } catch (e) {
                    showToast(e.message, "error");
                  }
                },
              }, "Delete")
            )
          )
        );
      })
    )
  );
  return section;
}

function AddSegmentProfileForm() {
  let name = "";
  let length = "";
  const nameInput = h("input", {
    type: "text",
    placeholder: "e.g. Interlaken Ost — Brienz",
    oninput: (e) => (name = e.target.value),
  });
  const lengthInput = h("input", {
    type: "number",
    min: "0",
    placeholder: "Length in metres",
    oninput: (e) => (length = e.target.value),
  });
  const button = h("sbb-button", {
    "icon-name": "plus-small",
    onclick: () => {
      if (!name.trim()) {
        showToast("Give the Segment Profile a name first.", "error");
        return;
      }
      commands.addSegmentProfile({
        name: name.trim(),
        lengthMeters: length ? Number(length) : null,
      });
      showToast("Added Segment Profile.", "success");
    },
  }, "Add");
  return h("div", { class: "library-form" },
    h("sbb-form-field", {},
      h("label", { slot: "label" }, "Name"),
      nameInput,
    ),
    h("sbb-form-field", {},
      h("label", { slot: "label" }, "Length (m)"),
      lengthInput,
    ),
    h("div"), // spacer for the fourth grid column
    button
  );
}

function TrainCharacteristicsView() {
  const section = h("section");
  section.append(
    h("sbb-title", { level: "3", "visual-level": "4", class: "section-title" },
      "Train Characteristics"
    )
  );
  section.append(
    h("p", { class: "empty-hint" },
      "A Train Characteristics definition belongs to this journey. The route attaches a Train Characteristics Ref to a Segment Profile Reference wherever the properties change."
    )
  );
  section.append(AddTrainCharacteristicsForm());

  if (journey.trainCharacteristics.length === 0) {
    section.append(
      h("p", { class: "empty-hint" }, "No Train Characteristics defined.")
    );
    return section;
  }

  section.append(
    h("ul", { class: "library-list" },
      journey.trainCharacteristics.map((tc) => {
        const refs = countTcRefReferencesTo(tc.id);
        return h("li", {},
          h("sbb-card", { color: "milk" },
            h("div", { class: "library-item" },
              h("sbb-title", { level: "6", "visual-level": "6", style: "margin:0" },
                tc.name
              ),
              h("div", { class: "library-item__meta" }, "Type: " + tc.trainType),
              h("div", { class: "library-item__ref-count" },
                `Attached as Train Characteristics Ref at ${refs} point${refs === 1 ? "" : "s"}`
              ),
              h("sbb-secondary-button", {
                size: "s",
                disabled: refs > 0 ? true : undefined,
                "icon-name": "trash-small",
                onclick: () => {
                  try {
                    commands.deleteTrainCharacteristics(tc.id);
                  } catch (e) {
                    showToast(e.message, "error");
                  }
                },
              }, "Delete")
            )
          )
        );
      })
    )
  );
  return section;
}

function AddTrainCharacteristicsForm() {
  let name = "";
  let trainType = "EMU";
  const nameInput = h("input", {
    type: "text",
    placeholder: "e.g. RABe 511 — 4-car",
    oninput: (e) => (name = e.target.value),
  });
  const typeSelect = h("sbb-select", {
    value: trainType,
    onchange: (e) => (trainType = e.target.value),
  },
    ["EMU", "DMU", "Locomotive-hauled"].map((t) =>
      h("sbb-option", { value: t }, t)
    )
  );
  const button = h("sbb-button", {
    "icon-name": "plus-small",
    onclick: () => {
      if (!name.trim()) {
        showToast("Give the Train Characteristics a name first.", "error");
        return;
      }
      commands.addTrainCharacteristics({ name: name.trim(), trainType });
      showToast("Added Train Characteristics.", "success");
    },
  }, "Add");
  return h("div", { class: "library-form" },
    h("sbb-form-field", {},
      h("label", { slot: "label" }, "Name"),
      nameInput,
    ),
    h("sbb-form-field", {},
      h("label", { slot: "label" }, "Train type"),
      typeSelect,
    ),
    h("div"),
    button
  );
}

// ---------------------------------------------------------------------------
// Shell
// ---------------------------------------------------------------------------

function render() {
  const root = document.getElementById("app");
  root.replaceChildren(
    JourneyMeta(),
    h("sbb-divider"),
    h("sbb-tab-group", { "initial-selected-index": 0 },
      h("sbb-tab-label", {}, "Route"),
      h("sbb-tab", {}, RouteView()),
      h("sbb-tab-label", {},
        "Segment Profiles",
      ),
      h("sbb-tab", {}, SegmentProfilesView()),
      h("sbb-tab-label", {}, "Train Characteristics"),
      h("sbb-tab", {}, TrainCharacteristicsView()),
    )
  );
}

subscribers.add(render);
document.addEventListener("DOMContentLoaded", render);
