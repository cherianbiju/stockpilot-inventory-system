import React, { useCallback, useEffect, useMemo, useState } from "react";
import axios from "axios";
import "./App.css";

const apiBaseUrl = (process.env.REACT_APP_API_URL || "http://localhost:8000").replace(/\/+$/, "");
const api = axios.create({ baseURL: apiBaseUrl });
const navItems = [
  ["dashboard", "▦", "Dashboard"], ["products", "□", "Products"],
  ["stock-in", "↙", "Stock-in"], ["stock-out", "↗", "Stock-out"], ["history", "◷", "Stock history"],
];

function Spinner({ small = false }) {
  return <span className={`spinner ${small ? "spinner-small" : ""}`} aria-hidden="true" />;
}

function LoadingIndicator({ label }) {
  return <div className="loading-indicator" role="status"><Spinner />{label}</div>;
}

function App() {
  const [page, setPage] = useState("dashboard");
  const [products, setProducts] = useState([]);
  const [movements, setMovements] = useState([]);
  const [inventoryLoading, setInventoryLoading] = useState(true);
  const [movementsLoading, setMovementsLoading] = useState(true);
  const [productSaving, setProductSaving] = useState(null);
  const [deletingProductId, setDeletingProductId] = useState(null);
  const [stockSubmitting, setStockSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [query, setQuery] = useState("");
  const [editId, setEditId] = useState(null);
  const [viewProduct, setViewProduct] = useState(null);
  const [productForm, setProductForm] = useState({ id: "", name: "", description: "", price: "", quantity: "" });
  const [stockForm, setStockForm] = useState({ product_id: "", quantity: "", description: "" });

  const loadData = useCallback(async () => {
    const fetchInventory = async () => {
      setInventoryLoading(true);
      try {
        const response = await api.get("/products");
        setProducts(response.data);
        return { data: response.data };
      } catch (e) {
        return { error: e.response?.data?.detail || "Could not load inventory. Check that the API is running." };
      } finally {
        setInventoryLoading(false);
      }
    };
    const fetchMovements = async () => {
      setMovementsLoading(true);
      try {
        const response = await api.get("/stock/movements");
        setMovements(response.data);
        return { data: response.data };
      } catch (e) {
        return { error: e.response?.data?.detail || "Could not load inventory. Check that the API is running." };
      } finally {
        setMovementsLoading(false);
      }
    };

    const [productResult, movementResult] = await Promise.all([fetchInventory(), fetchMovements()]);
    const fetchError = productResult.error || movementResult.error;
    setError(fetchError || "");
    return productResult.data ?? null;
  }, []);
  const dataLoading = inventoryLoading || movementsLoading;
  useEffect(() => { loadData(); }, [loadData]);

  const totalUnits = products.reduce((sum, p) => sum + Number(p.quantity || 0), 0);
  const lowStock = products.filter((p) => Number(p.quantity) <= 5);
  const availableProducts = products.filter((p) => Number(p.quantity) > 0).length;
  const visibleProducts = useMemo(() => products.filter((p) => `${p.id} ${p.name} ${p.description}`.toLowerCase().includes(query.toLowerCase())), [products, query]);
  const productName = (id) => products.find((p) => p.id === Number(id))?.name || `Product #${id}`;
  const toast = (text, isError = false) => { setNotice(text); if (isError) setError(text); else setError(""); window.setTimeout(() => setNotice(""), 4000); };

  const resetProduct = () => { setProductForm({ id: "", name: "", description: "", price: "", quantity: "" }); setEditId(null); };
  const submitProduct = async (event) => {
    event.preventDefault();
    const payload = { ...productForm, id: Number(productForm.id), price: Number(productForm.price), quantity: Number(productForm.quantity) };
    const action = editId ? "update" : "add";
    setProductSaving(action);
    try {
      if (editId) await api.put(`/products/${editId}`, payload); else await api.post("/products", payload);
      toast(editId ? "Product updated successfully." : "Product created successfully."); resetProduct(); await loadData();
    } catch (e) { toast(e.response?.data?.detail || e.response?.data?.error || "Could not save product.", true); }
    finally { setProductSaving(null); }
  };
  const editProduct = (p) => { setEditId(p.id); setProductForm({ id: p.id, name: p.name, description: p.description || "", price: p.price, quantity: p.quantity }); window.scrollTo({ top: 0, behavior: "smooth" }); };
  const deleteProduct = async (p) => {
    if (!window.confirm(`Delete ${p.name}?`)) return;
    setDeletingProductId(p.id);
    try { await api.delete(`/products/${p.id}`); toast("Product deleted."); await loadData(); }
    catch (e) { toast(e.response?.data?.detail || "Could not delete product.", true); }
    finally { setDeletingProductId(null); }
  };
  const submitStock = async (event) => {
    event.preventDefault();
    const isIn = page === "stock-in";
    const quantity = Number(stockForm.quantity);
    const selected = products.find((p) => p.id === Number(stockForm.product_id));
    if (!selected) return toast("Select a product first.", true);
    if (!Number.isInteger(quantity) || quantity <= 0) return toast("Enter a whole number greater than zero.", true);
    if (!isIn && quantity > selected.quantity) return toast(`Only ${selected.quantity} units are available.`, true);
    setStockSubmitting(true);
    try {
      const response = await api.post(isIn ? "/stock/in" : "/stock/out", { ...stockForm, product_id: Number(stockForm.product_id), quantity });
      setStockForm({ product_id: stockForm.product_id, quantity: "", description: "" });
      const refreshedProducts = await loadData();
      const productStillExists = refreshedProducts?.some((product) => product.id === selected.id);
      const confirmation = isIn && response.data.current_stock !== undefined
        ? ` Stock is now ${response.data.current_stock}.`
        : "";
      toast(productStillExists
        ? `${isIn ? "Stock-in" : "Stock-out"} recorded for ${selected.name}.${confirmation}`
        : `The transaction was recorded, but ${selected.name} could not be found in the refreshed product list.`, !productStillExists);
    } catch (e) { toast(e.response?.data?.detail || "Could not record stock movement.", true); await loadData(); }
    finally { setStockSubmitting(false); }
  };

  const pageTitle = navItems.find(([key]) => key === page)?.[2] || "Dashboard";
  const renderMovements = (rows) => rows.length ? <div className="table-scroll"><table className="data-table"><thead><tr><th>Product</th><th>Movement</th><th>Quantity</th><th>Date & time</th><th>Description</th></tr></thead><tbody>{rows.map((m) => <tr key={m.id}><td><strong>{m.product_name || productName(m.product_id)}</strong><small>ID {m.product_id}</small></td><td><span className={`movement-pill ${m.movement_type === "STOCK_IN" ? "in" : "out"}`}>{m.movement_type === "STOCK_IN" ? "↓ Stock-in" : "↑ Stock-out"}</span></td><td className="quantity-cell">{m.movement_type === "STOCK_IN" ? "+" : "−"}{m.quantity}</td><td>{new Date(m.timestamp).toLocaleString()}</td><td className="description-cell">{m.description || "—"}</td></tr>)}</tbody></table></div> : <div className="empty-state"><span>◷</span><strong>No stock movements yet</strong><p>Stock transactions will appear here once recorded.</p></div>;
  const renderProductTable = () => <div className="table-scroll"><table className="data-table product-table"><thead><tr><th>Product</th><th>Description</th><th>Unit price</th><th>Available stock</th><th>Actions</th></tr></thead><tbody>{visibleProducts.map((p) => <tr key={p.id}><td><strong>{p.name}</strong><small>ID · {p.id}</small></td><td className="description-cell">{p.description || "—"}</td><td>${Number(p.price).toFixed(2)}</td><td><span className={`stock-badge ${p.quantity <= 5 ? "low" : ""}`}>{p.quantity} units{p.quantity <= 5 ? " · Low" : ""}</span></td><td><div className="actions"><button className="link-button" onClick={() => setViewProduct(p)}>View</button><button className="link-button" onClick={() => editProduct(p)}>Edit</button><button className="link-button danger" onClick={() => deleteProduct(p)} disabled={deletingProductId !== null}>{deletingProductId === p.id ? <><Spinner small />Deleting...</> : "Delete"}</button></div></td></tr>)}{visibleProducts.length === 0 && <tr><td colSpan="5" className="table-empty">No products match your search.</td></tr>}</tbody></table></div>;

  return <div className="shell">
    <aside className="sidebar"><div className="brand"><span className="brand-mark">S</span><span>Stock<span className="brand-light">Pilot</span></span></div><div className="workspace-label">WORKSPACE</div><nav>{navItems.map(([key, icon, label]) => <button key={key} onClick={() => { if ((key === "stock-in" || key === "stock-out") && key !== page) setStockForm({ product_id: "", quantity: "", description: "" }); setPage(key); setError(""); }} className={`nav-link ${page === key ? "active" : ""}`}><span className="nav-icon">{icon}</span>{label}{key === "stock-in" && <span className="nav-dot green" />}{key === "stock-out" && <span className="nav-dot red" />}</button>)}</nav></aside>
    <main className="main-area"><header className="topbar"><div className="breadcrumb">Workspace <span>/</span> <strong>{pageTitle}</strong></div><div className="topbar-right"><span className="live-dot" /> Live inventory <button className="avatar">SP</button></div></header>
      <div className="page-content"><div className="page-heading"><div><p className="eyebrow">INVENTORY OVERVIEW</p><h1>{page === "dashboard" ? "Good inventory starts here." : pageTitle}</h1><p className="subheading">{page === "dashboard" ? "Keep your products moving and your stock in view." : page === "products" ? "Manage your catalog and keep product details up to date." : page === "history" ? "A complete record of stock changes across your products." : page === "stock-in" ? "Add received goods to your available inventory." : "Record sales or removals from available inventory."}</p></div><button className="refresh-button" onClick={loadData} disabled={dataLoading}>{dataLoading ? <><Spinner small /><span>Refreshing...</span></> : <>↻ <span>Refresh</span></>}</button></div>
      {error && <div className="alert error-alert">{error}<button onClick={() => setError("")}>×</button></div>}{notice && !error && <div className="alert success-alert">✓ {notice}</div>}
      <>
        {page === "dashboard" && <><div className="stat-grid dashboard-stats"><article className="stat-card"><div className="stat-top"><span className="stat-icon indigo">□</span><span className="stat-caption">CATALOG</span></div><strong>{products.length}</strong><p>Total products</p><span className="stat-foot">Products in your catalog</span></article><article className="stat-card"><div className="stat-top"><span className="stat-icon blue">▤</span><span className="stat-caption">ON HAND</span></div><strong>{totalUnits.toLocaleString()}</strong><p>Total stock units</p><span className="stat-foot">Across all products</span></article><article className="stat-card"><div className="stat-top"><span className="stat-icon amber">!</span><span className="stat-caption">NEEDS ATTENTION</span></div><strong>{lowStock.length}</strong><p>Low-stock products</p><span className="stat-foot">At or below 5 units</span></article><article className="stat-card"><div className="stat-top"><span className="stat-icon green">✓</span><span className="stat-caption">IN STOCK</span></div><strong>{availableProducts}</strong><p>Available products</p><span className="stat-foot">Products with at least 1 unit</span></article></div><section className="panel dashboard-products"><div className="panel-heading"><div><h2>Product stock</h2><p>Product ID, name, and current quantity</p></div><button className="text-action" onClick={() => setPage("products")}>Manage products →</button></div>{inventoryLoading ? <LoadingIndicator label="Loading inventory..." /> : products.length ? <div className="dashboard-product-list">{products.map((product) => <div className="dashboard-product-row" key={product.id}><span className="dashboard-product-id">#{product.id}</span><strong>{product.name}</strong><span className={`stock-badge ${product.quantity <= 5 ? "low" : ""}`}>{product.quantity} units</span></div>)}</div> : <div className="empty-compact">No products have been added yet.</div>}</section></>}
        {page === "products" && <><section className="panel product-form-panel"><div className="panel-heading"><div><h2>{editId ? "Edit product" : "Add a product"}</h2><p>{editId ? "Update the product details below." : "Create a new item in your inventory."}</p></div></div><form onSubmit={submitProduct} className="product-form"><label>Product ID<input type="number" value={productForm.id} disabled={!!editId} onChange={(e) => setProductForm({ ...productForm, id: e.target.value })} required /></label><label>Product name<input value={productForm.name} onChange={(e) => setProductForm({ ...productForm, name: e.target.value })} required /></label><label>Description<input value={productForm.description} onChange={(e) => setProductForm({ ...productForm, description: e.target.value })} /></label><label>Unit price<input type="number" min="0" step="0.01" value={productForm.price} onChange={(e) => setProductForm({ ...productForm, price: e.target.value })} required /></label><label>Starting stock<input type="number" min="0" value={productForm.quantity} onChange={(e) => setProductForm({ ...productForm, quantity: e.target.value })} required /></label><div className="form-actions"><button className="primary-button" type="submit" disabled={productSaving !== null}>{productSaving ? <><Spinner small />{productSaving === "update" ? "Updating..." : "Adding..."}</> : editId ? "Save changes" : "+ Add product"}</button>{editId && <button className="secondary-button" type="button" onClick={resetProduct} disabled={productSaving !== null}>Cancel</button>}</div></form></section><section className="panel"><div className="panel-heading product-toolbar"><div><h2>All products <span className="inline-count">{products.length}</span></h2><p>Browse and manage your catalog</p></div><input className="search-input" placeholder="Search products…" value={query} onChange={(e) => setQuery(e.target.value)} /></div>{inventoryLoading ? <LoadingIndicator label="Loading products..." /> : renderProductTable()}</section></>}
        {(page === "stock-in" || page === "stock-out") && <div className="transaction-layout"><section className={`panel transaction-panel ${page === "stock-in" ? "in-panel" : "out-panel"}`}><div className="transaction-icon">{page === "stock-in" ? "↓" : "↑"}</div><h2>{page === "stock-in" ? "Receive stock" : "Remove stock"}</h2><p className="transaction-intro">{page === "stock-in" ? "Record incoming inventory and update the available quantity." : "Record stock sold or removed from your inventory."}</p><form onSubmit={submitStock} className="transaction-form"><label>Product<select value={stockForm.product_id} onChange={(e) => setStockForm({ ...stockForm, product_id: e.target.value })} required><option value="">{inventoryLoading ? "Loading products..." : "Select a product"}</option>{products.map((p) => <option value={p.id} key={p.id}>{p.name} · {p.quantity} available</option>)}</select></label>{page === "stock-out" && stockForm.product_id && <div className="available-stock">Available stock <strong>{products.find((p) => p.id === Number(stockForm.product_id))?.quantity ?? 0} units</strong></div>}<label>Quantity<input type="number" min="1" step="1" placeholder="Enter quantity" value={stockForm.quantity} onChange={(e) => setStockForm({ ...stockForm, quantity: e.target.value })} required /></label><label>Description <span className="optional">Optional</span><textarea rows="3" placeholder="Add a note about this movement…" value={stockForm.description} onChange={(e) => setStockForm({ ...stockForm, description: e.target.value })} /></label><button className={`primary-button wide ${page === "stock-in" ? "green-button" : "red-button"}`} type="submit" disabled={!products.length || inventoryLoading || stockSubmitting}>{stockSubmitting ? <><Spinner small />{page === "stock-in" ? "Adding stock..." : "Removing stock..."}</> : page === "stock-in" ? "↓  Confirm stock-in" : "↑  Confirm stock-out"}</button></form></section></div>}
        {page === "history" && <section className="panel"><div className="panel-heading"><div><h2>Movement history</h2><p>{movements.length} recorded stock {movements.length === 1 ? "movement" : "movements"}</p></div><div className="history-legend"><span><i className="legend-dot in-dot" />Stock-in</span><span><i className="legend-dot out-dot" />Stock-out</span></div></div>{movementsLoading ? <LoadingIndicator label="Loading stock history..." /> : renderMovements(movements)}</section>}
      </>
      <footer className="page-footer"><span>StockPilot <span className="footer-separator">·</span> Inventory management</span></footer></div>
      {viewProduct && <div className="modal-backdrop" onClick={() => setViewProduct(null)}><section className="product-modal" role="dialog" aria-modal="true" aria-labelledby="product-modal-title" onClick={(e) => e.stopPropagation()}><button className="modal-close" aria-label="Close" onClick={() => setViewProduct(null)}>×</button><p className="eyebrow">PRODUCT DETAILS · #{viewProduct.id}</p><h2 id="product-modal-title">{viewProduct.name}</h2><p className="modal-description">{viewProduct.description || "No description provided."}</p><div className="modal-facts"><div><span>Unit price</span><strong>${Number(viewProduct.price).toFixed(2)}</strong></div><div><span>Available stock</span><strong>{viewProduct.quantity} units</strong></div></div><button className="primary-button" onClick={() => { setViewProduct(null); editProduct(viewProduct); }}>Edit product</button></section></div>}
    </main>
  </div>;
}

export default App;
