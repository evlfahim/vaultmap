let currentVault = "";
let currentSuggestions = [];

const $ = id => document.getElementById(id);

function toast(msg) {
  const t = $("toast");
  t.textContent = msg;
  t.classList.add("show");
  setTimeout(() => t.classList.remove("show"), 2500);
}

async function load() {
  const vault = $("vault-path").value.trim();
  if (!vault) return;
  currentVault = vault;
  const threshold = $("threshold").value || "30";
  const res = await fetch(`/api/report?vault=${encodeURIComponent(vault)}&thresholdDays=${encodeURIComponent(threshold)}`);
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    toast(`Error: ${err.error || res.status}`);
    return;
  }
  const data = await res.json();
  render(data);
}

function render(data) {
  const r = data.report;
  currentSuggestions = data.suggestions;
  $("summary").innerHTML = [
    ["Notes", r.summary.notes], ["Edges", r.summary.edges], ["Clusters", r.summary.clusters],
    ["Orphans", r.summary.orphans], ["Dead links", r.summary.deadLinks], ["Stale", r.summary.staleNotes],
    ["Suggestions", r.summary.suggestions],
  ].map(([l, n]) => `<div class="card"><div class="n">${n}</div><div class="l">${l}</div></div>`).join("");

  $("clusters").innerHTML = data.clusters.map(c => `
    <div class="cluster">
      <h3>${escapeHtml(c.label)} <span style="color:var(--muted);font-weight:400">(${c.size})</span></h3>
      <ul>${c.noteIds.map(id => `<li>${escapeHtml(id)}</li>`).join("")}</ul>
    </div>`).join("") || "<p>No clusters.</p>";

  $("actions").innerHTML = data.suggestions.map((s, i) => `
    <li class="action" data-i="${i}">
      <span class="badge ${s.kind}">${s.kind}</span>
      <div class="meta"><div class="title">${escapeHtml(s.title)}</div><div class="detail">${escapeHtml(s.detail)}</div></div>
      <button class="apply">Apply</button>
    </li>`).join("") || "<li>No suggestions.</li>";

  document.querySelectorAll(".action button.apply").forEach(btn => {
    btn.addEventListener("click", () => apply(btn));
  });

  $("details").innerHTML = `
    <div class="panel"><h3>Orphans</h3><ul>${r.orphans.map(id => `<li>${escapeHtml(id)}</li>`).join("") || "<li>None</li>"}</ul></div>
    <div class="panel"><h3>Dead links</h3><ul>${r.deadLinks.map(d => `<li>${escapeHtml(d.from)} → ${escapeHtml(d.target)} (${d.type})</li>`).join("") || "<li>None</li>"}</ul></div>
    <div class="panel"><h3>Stale notes</h3><ul>${r.staleNotes.map(s => `<li>${escapeHtml(s.id)} — ${s.ageDays}d</li>`).join("") || "<li>None</li>"}</ul></div>`;
}

async function apply(btn) {
  const li = btn.closest(".action");
  const i = Number(li.dataset.i);
  const s = currentSuggestions[i];
  if (!s) return;
  btn.disabled = true;
  const res = await fetch("/api/apply", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ vaultPath: currentVault, suggestion: s }),
  });
  const body = await res.json().catch(() => ({}));
  if (res.ok && body.ok) {
    li.classList.add("done");
    btn.textContent = "Done";
    toast(body.message);
  } else {
    btn.disabled = false;
    toast(`Failed: ${body.message || res.status}`);
  }
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, c => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;" }[c]));
}

$("vault-form").addEventListener("submit", e => { e.preventDefault(); load(); });
