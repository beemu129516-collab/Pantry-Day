"use client";

import { useEffect, useState, type FormEvent } from "react";
import { AlertCircle, ArrowDown, ArrowUp, Check, ChevronDown, CircleHelp, Clock3, Leaf, Plus, Search, Trash2, X } from "lucide-react";

type Category = "Produce" | "Dairy & eggs" | "Pantry" | "Meat & seafood" | "Bakery" | "Other";
type PantryItem = {
  id: string;
  name: string;
  category: Category;
  quantity: number;
  unit: string;
  expiresOn: string;
  location: string;
  updatedAt: string;
};
type Filter = "all" | "soon" | "low" | "empty";

const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";
const categories: Category[] = ["Produce", "Dairy & eggs", "Pantry", "Meat & seafood", "Bakery", "Other"];

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const response = await fetch(`${apiUrl}${path}`, {
    ...options,
    headers: { "Content-Type": "application/json", ...options?.headers },
  });
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    const detail = body?.details?.join(" ") ?? body?.error;
    throw new Error(detail || "The pantry service could not complete that request.");
  }
  return response.status === 204 ? (undefined as T) : response.json();
}

function daysUntil(date: string): number {
  const expiry = new Date(`${date}T00:00:00`);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.round((expiry.getTime() - today.getTime()) / 86_400_000);
}

function expiryLabel(date: string): string {
  const days = daysUntil(date);
  if (days < 0) return `Expired ${Math.abs(days)}d ago`;
  if (days === 0) return "Today";
  if (days === 1) return "Tomorrow";
  if (days <= 7) return `In ${days} days`;
  return new Intl.DateTimeFormat("en", { month: "short", day: "numeric" }).format(new Date(`${date}T12:00:00`));
}

function dateInputValue(): string {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

export default function Home() {
  const [items, setItems] = useState<PantryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [category, setCategory] = useState("All categories");
  const [search, setSearch] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [workingId, setWorkingId] = useState("");
  async function loadItems() {
    setLoading(true);
    try {
      setItems(await request<PantryItem[]>("/api/items"));
      setError("");
    } catch (issue) {
      setError(issue instanceof Error ? issue.message : "Unable to connect to the pantry service.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let active = true;
    request<PantryItem[]>("/api/items")
      .then((data) => {
        if (active) {
          setItems(data);
          setError("");
        }
      })
      .catch((issue: unknown) => {
        if (active) setError(issue instanceof Error ? issue.message : "Unable to connect to the pantry service.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const inStock = items.filter((item) => item.quantity > 0);
  const expiring = inStock.filter((item) => daysUntil(item.expiresOn) <= 3);
  const lowStock = inStock.filter((item) => item.quantity <= 2);
  const visibleItems = items.filter((item) => {
    const matchesSearch = `${item.name} ${item.location} ${item.category}`.toLowerCase().includes(search.toLowerCase());
    const matchesCategory = category === "All categories" || item.category === category;
    const matchesFilter = filter === "all"
      || (filter === "soon" && item.quantity > 0 && daysUntil(item.expiresOn) <= 3)
      || (filter === "low" && item.quantity > 0 && item.quantity <= 2)
      || (filter === "empty" && item.quantity === 0);
    return matchesSearch && matchesCategory && matchesFilter;
  });
  const urgentItems = [...expiring].sort((a, b) => a.expiresOn.localeCompare(b.expiresOn)).slice(0, 4);

  async function changeQuantity(item: PantryItem, quantity: number) {
    setWorkingId(item.id);
    try {
      const updated = await request<PantryItem>(`/api/items/${item.id}`, {
        method: "PATCH",
        body: JSON.stringify({ quantity }),
      });
      setItems((current) => current.map((entry) => entry.id === item.id ? updated : entry));
      setError("");
    } catch (issue) {
      setError(issue instanceof Error ? issue.message : "Could not update quantity.");
    } finally {
      setWorkingId("");
    }
  }

  async function removeItem(item: PantryItem) {
    setWorkingId(item.id);
    try {
      await request<void>(`/api/items/${item.id}`, { method: "DELETE" });
      setItems((current) => current.filter((entry) => entry.id !== item.id));
      setError("");
    } catch (issue) {
      setError(issue instanceof Error ? issue.message : "Could not remove the item.");
    } finally {
      setWorkingId("");
    }
  }

  async function addItem(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    const form = new FormData(event.currentTarget);
    const newItem = {
      name: String(form.get("name")),
      category: String(form.get("category")) as Category,
      quantity: Number(form.get("quantity")),
      unit: String(form.get("unit")),
      expiresOn: String(form.get("expiresOn")),
      location: String(form.get("location")),
    };
    try {
      const created = await request<PantryItem>("/api/items", { method: "POST", body: JSON.stringify(newItem) });
      setItems((current) => [...current, created].sort((a, b) => a.expiresOn.localeCompare(b.expiresOn)));
      setShowForm(false);
      setError("");
    } catch (issue) {
      setError(issue instanceof Error ? issue.message : "Could not add that item.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <a className="brand" href="#home" aria-label="Pantry Day home"><span className="brand-icon"><Leaf size={19} /></span><span>pantry<span className="brand-light">day</span></span></a>
        <div className="topbar-right"><span className="today-label">A little less waste, every day.</span><button className="icon-button help-button" title="About Pantry Day" aria-label="About Pantry Day"><CircleHelp size={18} /></button><span className="avatar" aria-label="Your pantry">Y</span></div>
      </header>

      <div className="app-layout" id="home">
        <aside className="sidebar">
          <p className="side-label">YOUR KITCHEN</p>
          <button className={`nav-item ${filter === "all" ? "nav-active" : ""}`} onClick={() => setFilter("all")}><span className="nav-mark pantry-mark"><Leaf size={16} /></span>Pantry<span className="nav-count">{inStock.length}</span></button>
          <button className={`nav-item ${filter === "soon" ? "nav-active" : ""}`} onClick={() => setFilter("soon")}><span className="nav-mark soon-mark"><Clock3 size={16} /></span>Use soon<span className="nav-count">{expiring.length}</span></button>
          <button className={`nav-item ${filter === "low" ? "nav-active" : ""}`} onClick={() => setFilter("low")}><span className="nav-mark low-mark"><ArrowDown size={16} /></span>Running low<span className="nav-count">{lowStock.length}</span></button>
          <button className={`nav-item ${filter === "empty" ? "nav-active" : ""}`} onClick={() => setFilter("empty")}><span className="nav-mark empty-mark"><Check size={16} /></span>Used up<span className="nav-count">{items.filter((item) => item.quantity === 0).length}</span></button>
          <div className="sidebar-note"><span className="note-spark">✳</span><p>Good food deserves<br />to be eaten.</p><span>Small steps add up.</span></div>
          <span className="sidebar-foot">PANTRY DAY · 2026</span>
        </aside>

        <main className="main-content">
          <div className="page-heading">
            <div><p className="eyebrow">YOUR KITCHEN, AT A GLANCE</p><h1>Your pantry<span className="heading-period">.</span></h1><p className="subheading">A clear view of what you have and what to enjoy next.</p></div>
            <button className="add-button" onClick={() => setShowForm(true)}><Plus size={17} strokeWidth={2.2} />Add an item</button>
          </div>

          {error && <div className="error-banner" role="alert"><AlertCircle size={17} /><span>{error}</span><button onClick={() => void loadItems()} aria-label="Retry"><ArrowUp size={15} /> Retry</button></div>}

          <section className="stats-grid" aria-label="Pantry summary">
            <article className="stat-card stat-green"><div className="stat-top"><span>IN YOUR PANTRY</span><span className="stat-icon"><Leaf size={17} /></span></div><div className="stat-number">{loading ? "—" : inStock.length}<span> items</span></div><p>across your kitchen</p></article>
            <article className="stat-card stat-peach"><div className="stat-top"><span>USE IN THE NEXT 3 DAYS</span><span className="stat-icon"><Clock3 size={17} /></span></div><div className="stat-number">{loading ? "—" : expiring.length}<span> items</span></div><p>{expiring.length ? "A little love goes a long way" : "Nothing urgent on the horizon"}</p></article>
            <article className="stat-card stat-lilac"><div className="stat-top"><span>RUNNING LOW</span><span className="stat-icon"><ArrowDown size={17} /></span></div><div className="stat-number">{loading ? "—" : lowStock.length}<span> items</span></div><p>2 or fewer left</p></article>
          </section>

          <section className="pantry-section">
            <div className="section-heading"><div><div className="section-title-line"><h2>Everything on hand</h2><span className="item-total">{visibleItems.length}</span></div><p>Keep track of the good stuff.</p></div><button className="text-button" onClick={() => { setFilter("all"); setCategory("All categories"); setSearch(""); }}>Reset view <ChevronDown size={14} /></button></div>
            <div className="toolbar">
              <label className="search-box"><Search size={16} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search your pantry" aria-label="Search your pantry" />{search && <button className="clear-search" onClick={() => setSearch("")} aria-label="Clear search"><X size={14} /></button>}</label>
              <label className="category-select"><span className="sr-only">Filter by category</span><select value={category} onChange={(event) => setCategory(event.target.value)}><option>All categories</option>{categories.map((entry) => <option key={entry}>{entry}</option>)}</select><ChevronDown size={14} /></label>
            </div>
            <div className="filter-tabs" role="group" aria-label="Filter pantry items">
              {([ ["all", "All items"], ["soon", "Use soon"], ["low", "Running low"], ["empty", "Used up"] ] as [Filter, string][]).map(([key, label]) => <button key={key} className={filter === key ? "filter-tab selected-tab" : "filter-tab"} onClick={() => setFilter(key)}>{label}{key === "soon" && expiring.length > 0 && <span className="tab-dot" />}</button>)}
            </div>

            <div className="table-wrap">
              <table>
                <thead><tr><th>ITEM</th><th>QUANTITY</th><th>BEST BEFORE</th><th>STORED IN</th><th><span className="sr-only">Actions</span></th></tr></thead>
                <tbody>
                  {loading && <tr><td className="empty-state" colSpan={5}>Gathering your pantry...</td></tr>}
                  {!loading && visibleItems.map((item) => {
                    const days = daysUntil(item.expiresOn);
                    const urgency = item.quantity === 0 ? "expired" : days <= 1 ? "urgent" : days <= 3 ? "soon" : "fresh";
                    return <tr key={item.id}>
                      <td><div className="item-name"><span className={`category-dot dot-${item.category.toLowerCase().split(" ")[0].replace("&", "")}`} /><div><strong>{item.name}</strong><span>{item.category}</span></div></div></td>
                      <td><div className="quantity-control"><button title={`Decrease ${item.name}`} aria-label={`Decrease ${item.name}`} disabled={workingId === item.id || item.quantity === 0} onClick={() => void changeQuantity(item, item.quantity - 1)}><span aria-hidden="true">−</span></button><span>{item.quantity} <small>{item.unit}</small></span><button title={`Increase ${item.name}`} aria-label={`Increase ${item.name}`} disabled={workingId === item.id} onClick={() => void changeQuantity(item, item.quantity + 1)}><span aria-hidden="true">+</span></button></div></td>
                      <td><span className={`expiry-pill expiry-${urgency}`}><span />{item.quantity === 0 ? "Used up" : expiryLabel(item.expiresOn)}</span></td>
                      <td className="location-cell">{item.location}</td>
                      <td><button className="row-action" title={`Remove ${item.name}`} aria-label={`Remove ${item.name}`} disabled={workingId === item.id} onClick={() => void removeItem(item)}><Trash2 size={15} /></button></td>
                    </tr>;
                  })}
                  {!loading && visibleItems.length === 0 && <tr><td className="empty-state" colSpan={5}><span className="empty-illustration"><Leaf size={22} /></span><strong>{items.length ? "Nothing matches this view" : "Your pantry is ready for its first item"}</strong><span>{items.length ? "Try a different search or filter." : "Add something you already have at home."}</span>{!items.length && <button className="inline-add" onClick={() => setShowForm(true)}><Plus size={15} /> Add an item</button>}</td></tr>}
                </tbody>
              </table>
            </div>
            <div className="table-footer"><span>Showing {visibleItems.length} of {items.length} pantry items</span><span><span className="live-dot" /> Up to date</span></div>
          </section>

          <aside className="use-next-panel"><div className="use-next-copy"><span className="panel-icon"><Clock3 size={17} /></span><div><h2>A little nudge</h2><p>{urgentItems.length ? "These are happiest on your plate soon." : "Your pantry is looking lovely and fresh."}</p></div></div>{urgentItems.length > 0 && <div className="urgent-list">{urgentItems.slice(0, 3).map((item) => <button className="urgent-item" key={item.id} onClick={() => setFilter("soon")}><span>{item.name}</span><span>{expiryLabel(item.expiresOn)} <ArrowUp size={12} /></span></button>)}</div>}<div className="panel-bottom"><span>Every ingredient has a story.</span><span className="tiny-leaves">✳ &nbsp; ✳ &nbsp; ✳</span></div></aside>
        </main>
      </div>

      {showForm && <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setShowForm(false); }}><section className="item-modal" role="dialog" aria-modal="true" aria-labelledby="modal-title"><div className="modal-heading"><div><span className="modal-eyebrow">A PLACE FOR THE GOOD STUFF</span><h2 id="modal-title">Add to your pantry</h2></div><button className="icon-button modal-close" onClick={() => setShowForm(false)} aria-label="Close dialog"><X size={19} /></button></div><form onSubmit={addItem}><label className="form-field full-field"><span>Item name</span><input name="name" placeholder="e.g. Fresh basil" required maxLength={70} autoFocus /></label><div className="form-row"><label className="form-field"><span>Category</span><select name="category" defaultValue="Produce">{categories.map((entry) => <option key={entry}>{entry}</option>)}</select></label><label className="form-field"><span>Quantity</span><input name="quantity" type="number" min="1" max="9999" defaultValue="1" required /></label></div><div className="form-row"><label className="form-field"><span>Unit</span><input name="unit" placeholder="pcs, bags, jars..." required maxLength={20} /></label><label className="form-field"><span>Best before</span><input name="expiresOn" type="date" defaultValue={dateInputValue()} required /></label></div><label className="form-field full-field"><span>Stored in</span><input name="location" placeholder="e.g. Fridge, top shelf" required maxLength={40} /></label>{error && <p className="form-error" role="alert">{error}</p>}<div className="modal-actions"><button type="button" className="cancel-button" onClick={() => setShowForm(false)}>Cancel</button><button type="submit" className="add-button" disabled={saving}>{saving ? "Adding..." : <><Plus size={16} /> Add item</>}</button></div></form></section></div>}
    </div>
  );
}
